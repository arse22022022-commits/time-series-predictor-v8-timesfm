import { ModelMetrics } from '../types';

/**
 * Calculates asymmetric Linex & directional-penalized financial loss.
 * In trading, overpredicting the price in a falling market (buying into a bull trap)
 * carries higher capital drawdown than underestimating an upward rally.
 * Formula: Linex component + directional misclassification penalty.
 */
export function calculateAsymmetricLoss(
  actuals: number[],
  predictions: number[],
  asymmetryParam = 1.2,
  directionalPenaltyCoeff = 1.5
): number {
  const n = Math.min(actuals.length, predictions.length);
  if (n === 0) return 0;

  let totalLoss = 0;
  for (let i = 0; i < n; i++) {
    const act = actuals[i];
    const pred = predictions[i];
    // Normalized error relative to price level
    const normFactor = act !== 0 ? Math.abs(act) : 1;
    const relDiff = (pred - act) / normFactor; // positive if overpredicted (bull trap), negative if underpredicted

    // Linex loss: L(e) = (2 / a^2) * (exp(a * e) - a * e - 1)
    // Here a > 0 penalizes over-predictions (pred > act) exponentially
    const a = asymmetryParam;
    const linex = (2 / (a * a)) * (Math.exp(Math.min(5, a * relDiff)) - a * relDiff - 1);

    // Directional penalty
    let dirPenalty = 0;
    if (i > 0) {
      const actDelta = actuals[i] - actuals[i - 1];
      const predDelta = predictions[i] - actuals[i - 1];
      if (Math.sign(actDelta) !== Math.sign(predDelta) && actDelta !== 0) {
        dirPenalty = directionalPenaltyCoeff * Math.abs(relDiff);
      }
    }

    totalLoss += linex + dirPenalty;
  }

  return Number((totalLoss / n).toFixed(4));
}

export function calculateMetrics(actuals: number[], predictions: number[]): ModelMetrics {
  const n = Math.min(actuals.length, predictions.length);
  if (n === 0) {
    return {
      mse: 0,
      rmse: 0,
      mae: 0,
      mape: 0,
      directionalAccuracy: 0,
      sampleCount: 0,
      asymmetricLoss: 0,
    };
  }

  let sumSquaredError = 0;
  let sumAbsoluteError = 0;
  let sumAbsolutePercentageError = 0;
  let correctDirectionCount = 0;
  let directionalPairs = 0;

  for (let i = 0; i < n; i++) {
    const act = actuals[i];
    const pred = predictions[i];
    const diff = act - pred;

    sumSquaredError += diff * diff;
    sumAbsoluteError += Math.abs(diff);
    if (act !== 0) {
      sumAbsolutePercentageError += Math.abs(diff / act);
    }

    if (i > 0) {
      const actDir = Math.sign(act - actuals[i - 1]);
      const predDir = Math.sign(pred - actuals[i - 1]);
      if (actDir === predDir || (actDir === 0 && predDir === 0)) {
        correctDirectionCount++;
      }
      directionalPairs++;
    }
  }

  const mse = sumSquaredError / n;
  const rmse = Math.sqrt(mse);
  const mae = sumAbsoluteError / n;
  const mape = (sumAbsolutePercentageError / n) * 100;
  const directionalAccuracy = directionalPairs > 0 ? (correctDirectionCount / directionalPairs) * 100 : 50;
  const asymmetricLoss = calculateAsymmetricLoss(actuals, predictions);

  return {
    mse: Number(mse.toFixed(4)),
    rmse: Number(rmse.toFixed(4)),
    mae: Number(mae.toFixed(4)),
    mape: Number(mape.toFixed(2)),
    directionalAccuracy: Number(directionalAccuracy.toFixed(1)),
    sampleCount: n,
    asymmetricLoss,
  };
}

export interface RiskAdjustedModelMetrics {
  modelName: string;
  cumulativeReturnPct: number;
  annualizedReturnPct: number;
  dailyVolatilityPct: number;
  annualizedVolatilityPct: number;
  downsideVolatilityPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  maxDrawdownPct: number;
  calmarRatio: number;
  winRatePct: number;
  profitFactor: number;
  dailyReturns: number[];
  equityCurve: { day: string | number; date?: string; equity: number }[];
  efficiencyScore: number; // 0 - 100
  qualityBadge: string;
}

export interface RiskAdjustedOptions {
  riskFreeRate?: number; // Annualized e.g. 0.025 (2.5%)
  mode?: 'long_short' | 'long_cash';
}

/**
 * Calculates risk-adjusted performance metrics (Sharpe, Sortino, Volatility, Max Drawdown)
 * for a model's forecasts on the holdout test window.
 */
export function calculateRiskAdjustedMetrics(
  actuals: number[],
  predictions: number[],
  modelName: string,
  testDates?: string[],
  options?: RiskAdjustedOptions
): RiskAdjustedModelMetrics {
  const n = Math.min(actuals.length, predictions.length);
  const defaultReturn: RiskAdjustedModelMetrics = {
    modelName,
    cumulativeReturnPct: 0,
    annualizedReturnPct: 0,
    dailyVolatilityPct: 0,
    annualizedVolatilityPct: 0,
    downsideVolatilityPct: 0,
    sharpeRatio: 0,
    sortinoRatio: 0,
    maxDrawdownPct: 0,
    calmarRatio: 0,
    winRatePct: 50,
    profitFactor: 1,
    dailyReturns: [],
    equityCurve: [],
    efficiencyScore: 50,
    qualityBadge: 'Neutral',
  };

  if (n < 2) return defaultReturn;

  const mode = options?.mode ?? 'long_short';
  const rfAnn = options?.riskFreeRate ?? 0.025; // 2.5% annualized risk-free rate
  const rfDaily = rfAnn / 252;

  const dailyReturns: number[] = [];
  const equityCurve: { day: string | number; date?: string; equity: number }[] = [
    { day: 0, date: testDates?.[0] ?? 'Día 0', equity: 100 },
  ];

  let currentEquity = 100;
  let runningPeak = 100;
  let maxDrawdown = 0;
  let winningDays = 0;
  let activeTradingDays = 0;
  let grossProfit = 0;
  let grossLoss = 0;

  for (let i = 1; i < n; i++) {
    const prevAct = actuals[i - 1];
    const currAct = actuals[i];
    const predCurr = predictions[i];

    if (prevAct <= 0) continue;

    const marketReturn = (currAct - prevAct) / prevAct;
    const predictedDelta = predCurr - prevAct;
    const direction = Math.sign(predictedDelta);

    let strategyReturn = 0;
    if (mode === 'long_short') {
      strategyReturn = direction !== 0 ? direction * marketReturn : 0;
    } else {
      // Long / Cash mode
      strategyReturn = direction > 0 ? marketReturn : 0;
    }

    dailyReturns.push(strategyReturn);

    currentEquity *= (1 + strategyReturn);
    if (currentEquity > runningPeak) runningPeak = currentEquity;
    const drawdown = (runningPeak - currentEquity) / runningPeak;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;

    if (strategyReturn > 0) {
      winningDays++;
      grossProfit += strategyReturn;
    } else if (strategyReturn < 0) {
      grossLoss += Math.abs(strategyReturn);
    }
    if (strategyReturn !== 0) {
      activeTradingDays++;
    }

    equityCurve.push({
      day: i,
      date: testDates?.[i] ?? `Día ${i}`,
      equity: Number(currentEquity.toFixed(2)),
    });
  }

  const k = dailyReturns.length;
  if (k === 0) return defaultReturn;

  const meanReturn = dailyReturns.reduce((sum, r) => sum + r, 0) / k;
  const variance = dailyReturns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / Math.max(1, k - 1);
  const dailyVol = Math.sqrt(variance);

  // Downside deviation (returns below daily risk-free benchmark)
  const downsideVariance = dailyReturns.reduce((sum, r) => sum + Math.pow(Math.min(0, r - rfDaily), 2), 0) / k;
  const dailyDownsideVol = Math.sqrt(downsideVariance);

  // Annualized metrics
  const annReturn = meanReturn * 252;
  const annVol = dailyVol * Math.sqrt(252);
  const annDownsideVol = dailyDownsideVol * Math.sqrt(252);

  // Sharpe Ratio: annualized excess return over volatility
  let sharpe = 0;
  if (annVol > 1e-4) {
    sharpe = (annReturn - rfAnn) / annVol;
  }
  // Safe clamping for short windows
  sharpe = Math.max(-8, Math.min(12, sharpe));

  // Sortino Ratio: penalizes only downside volatility
  let sortino = 0;
  if (annDownsideVol > 1e-4) {
    sortino = (annReturn - rfAnn) / annDownsideVol;
  } else if (annReturn > rfAnn) {
    sortino = Math.min(15, Math.max(3, sharpe * 1.8));
  }
  sortino = Math.max(-8, Math.min(15, sortino));

  const cumulativeReturnPct = Number(((currentEquity - 100)).toFixed(2));
  const maxDrawdownPct = Number((maxDrawdown * 100).toFixed(2));

  let calmar = 0;
  if (maxDrawdown > 1e-4) {
    calmar = Math.max(0, Math.min(15, annReturn / maxDrawdown));
  } else if (annReturn > 0) {
    calmar = 10;
  }

  const winRatePct = activeTradingDays > 0 ? Number(((winningDays / activeTradingDays) * 100).toFixed(1)) : 50;
  const profitFactor = grossLoss > 1e-5 ? Number((grossProfit / grossLoss).toFixed(2)) : (grossProfit > 0 ? 5.0 : 1.0);

  // Quality Badge
  let qualityBadge = 'Aceptable';
  if (sharpe >= 2.5 && sortino >= 3.0) qualityBadge = 'Excelente (Alpha Institucional)';
  else if (sharpe >= 1.5) qualityBadge = 'Fuerte / Alto Retorno';
  else if (sharpe >= 0.5) qualityBadge = 'Consistente';
  else if (sharpe >= 0) qualityBadge = 'Neutro / Moderado';
  else qualityBadge = 'Riesgo No Compensado';

  // Efficiency score 0-100
  const normalizedSharpeScore = Math.max(0, Math.min(100, Math.round(50 + sharpe * 12)));

  return {
    modelName,
    cumulativeReturnPct,
    annualizedReturnPct: Number((annReturn * 100).toFixed(2)),
    dailyVolatilityPct: Number((dailyVol * 100).toFixed(2)),
    annualizedVolatilityPct: Number((annVol * 100).toFixed(2)),
    downsideVolatilityPct: Number((annDownsideVol * 100).toFixed(2)),
    sharpeRatio: Number(sharpe.toFixed(2)),
    sortinoRatio: Number(sortino.toFixed(2)),
    maxDrawdownPct,
    calmarRatio: Number(calmar.toFixed(2)),
    winRatePct,
    profitFactor,
    dailyReturns,
    equityCurve,
    efficiencyScore: normalizedSharpeScore,
    qualityBadge,
  };
}

/**
 * Calculates Buy & Hold benchmark risk-adjusted metrics for direct comparison
 */
export function calculateBuyAndHoldRiskMetrics(
  actuals: number[],
  testDates?: string[],
  options?: RiskAdjustedOptions
): RiskAdjustedModelMetrics {
  // Buy & hold always predicts price to go up (long only)
  const syntheticPredictions = actuals.map((p, idx) => idx === 0 ? p : actuals[idx - 1] * 1.01);
  return calculateRiskAdjustedMetrics(actuals, syntheticPredictions, 'Buy & Hold (Mercado)', testDates, {
    ...options,
    mode: 'long_short', // In synthetic predictions, always positive direction => always captures actual return
  });
}

