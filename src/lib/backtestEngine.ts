import {
  StockPricePoint,
  StockQuote,
  BacktestTrade,
  BacktestDailyPoint,
  BacktestSimulationResult,
  BacktestSummaryMetrics,
  ForecastResult,
} from '../types';
import { calculateRSI, calculateSMA } from './indicators';
import { HQMMEngine } from './hqmm';
import { computeHurstAndFractal } from './fractal';

export interface BacktestOptions {
  initialCapital?: number;
  takeProfitPct?: number; // e.g. 8.0 for +8%
  stopLossPct?: number;   // e.g. 4.0 for -4%
  minHoldDays?: number;
  maxMonths?: number;
  rsiPeriod?: number;
  rsiOverboughtThreshold?: number;
  rsiOversoldThreshold?: number;
  smaFastPeriod?: number;
  smaSlowPeriod?: number;
  enableTpSl?: boolean;   // true by default; if false, operations exit ONLY by strategy signals
  mode?: 'with_tp_sl' | 'signals_only';
  forecastContext?: ForecastResult | null;
}

export type BacktestBarRecommendation = 'FUERTE_COMPRA' | 'COMPRA' | 'MANTENER' | 'VENTA';

/**
 * Evaluates the model recommendation ('FUERTE_COMPRA' | 'COMPRA' | 'MANTENER' | 'VENTA')
 * at a specific bar using the consensus of HQMM Quantum Regimes, Time-LLM velocity,
 * Fractal persistence, and technical moving averages.
 */
export function evaluateRecommendationAtBar(
  bar: StockPricePoint,
  currentRegime: any,
  current5dVelocity: number,
  currentRsi: number | null,
  currentSmaFast: number | null,
  currentSmaSlow: number | null,
  hurstExp: number,
  tacticalWeights?: any,
  thresholds?: {
    rsiOverbought?: number;
    rsiOversold?: number;
  }
): {
  recommendation: BacktestBarRecommendation;
  isBuyOrStrongBuy: boolean;
  reason: string;
} {
  const bullProb = currentRegime?.bullishProb ?? 0.5;
  const bearProb = currentRegime?.bearishProb ?? 0.5;
  const dominant = currentRegime?.dominantRegime ?? 'Neutral';
  const rsi = currentRsi ?? 50;
  const rsiOb = thresholds?.rsiOverbought ?? 78;
  const rsiOs = thresholds?.rsiOversold ?? 42;

  // 1. Condición VENTA: Colapso bajista cuántico, pérdida clara de soporte SMA lenta o fuerte aceleración negativa
  const isBearishTrend =
    bearProb >= 0.52 ||
    (dominant === 'Bearish' && bearProb > bullProb * 1.25) ||
    current5dVelocity < -0.022 ||
    (currentSmaSlow !== null && bar.close < currentSmaSlow * 0.985 && rsi < rsiOs + 4);

  if (isBearishTrend) {
    return {
      recommendation: 'VENTA',
      isBuyOrStrongBuy: false,
      reason: `Presión bajista activa (P_Bear: ${(bearProb * 100).toFixed(0)}%, Vel: ${(current5dVelocity * 100).toFixed(1)}%)`,
    };
  }

  // 2. Condición FUERTE COMPRA: Dominancia cuántica alcista sólida, inercia positiva, soporte sobre medias y RSI constructivo
  const isStrongBuy =
    (bullProb >= 0.50 || (dominant === 'Bullish' && bearProb < 0.35)) &&
    current5dVelocity >= 0.003 &&
    (currentSmaSlow === null || bar.close >= currentSmaSlow * 0.992) &&
    (currentSmaFast === null || currentSmaSlow === null || currentSmaFast >= currentSmaSlow * 0.998) &&
    rsi >= rsiOs && rsi <= rsiOb;

  if (isStrongBuy) {
    return {
      recommendation: 'FUERTE_COMPRA',
      isBuyOrStrongBuy: true,
      reason: `Fuerte impulso alcista (P_Bull: ${(bullProb * 100).toFixed(0)}%, Vel: +${(current5dVelocity * 100).toFixed(1)}%, RSI: ${rsi.toFixed(0)})`,
    };
  }

  // 3. Condición COMPRA: Sesgo alcista táctico o continuación de tendencia favorable
  const isBuy =
    bullProb >= 0.40 &&
    bearProb < 0.44 &&
    current5dVelocity >= -0.015 &&
    (currentSmaSlow === null || bar.close >= currentSmaSlow * 0.982) &&
    rsi >= Math.max(30, rsiOs - 4) && rsi <= rsiOb + 2;

  if (isBuy) {
    return {
      recommendation: 'COMPRA',
      isBuyOrStrongBuy: true,
      reason: `Señal de compra favorable (P_Bull: ${(bullProb * 100).toFixed(0)}%, RSI: ${rsi.toFixed(0)})`,
    };
  }

  // 4. MANTENER: Neutral, consolidación o sobrecompra excesiva
  return {
    recommendation: 'MANTENER',
    isBuyOrStrongBuy: false,
    reason: `Régimen neutral o consolidación/sobrecompra (P_Bull: ${(bullProb * 100).toFixed(0)}%, RSI: ${rsi.toFixed(0)})`,
  };
}

export function runSixMonthBacktest(
  quote: StockQuote,
  customOptions?: BacktestOptions
): BacktestSimulationResult {
  const initialCapital = customOptions?.initialCapital ?? 10000;
  const targetTakeProfitPct = customOptions?.takeProfitPct ?? 8.5;
  const targetStopLossPct = customOptions?.stopLossPct ?? 4.0;
  const minHoldDays = customOptions?.minHoldDays ?? 2;
  const rsiPeriod = Math.max(3, Math.min(50, customOptions?.rsiPeriod ?? 14));
  const rsiOverbought = customOptions?.rsiOverboughtThreshold ?? 76;
  const rsiOversold = customOptions?.rsiOversoldThreshold ?? 42;
  const smaFastPeriod = Math.max(2, Math.min(50, customOptions?.smaFastPeriod ?? 9));
  const smaSlowPeriod = Math.max(smaFastPeriod + 1, Math.min(120, customOptions?.smaSlowPeriod ?? 21));
  const enableTpSl = customOptions?.enableTpSl ?? (customOptions?.mode ? customOptions.mode === 'with_tp_sl' : true);
  const forecastCtx = customOptions?.forecastContext;

  // Filter historical data for the requested period (3 months ~ 64 days, 6 months ~ 128 days)
  const maxMonths = customOptions?.maxMonths ?? 6;
  const targetDays = maxMonths === 3 ? 64 : (maxMonths * 21 || 128);
  let rawHistory = quote.history || [];
  if (rawHistory.length === 0) {
    // Fallback dummy point to prevent crash
    rawHistory = [
      {
        date: new Date().toISOString().split('T')[0],
        timestamp: Date.now(),
        open: quote.currentPrice,
        high: quote.currentPrice,
        low: quote.currentPrice,
        close: quote.currentPrice,
        volume: 1000000,
      },
    ];
  }

  // Sort ascending by date/timestamp
  const sortedHistory = [...rawHistory].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Take the target trading days (approx 3 or 6 months), or all if shorter
  const countToTake = Math.min(sortedHistory.length, targetDays);
  const data: StockPricePoint[] = sortedHistory.slice(-countToTake);

  const prices = data.map((d) => d.close);
  const dates = data.map((d) => d.date);

  // 1. Compute Mandelbrot Fractal Exponent (Hurst H)
  const hurstData = computeHurstAndFractal(prices);
  const hurstExponent = forecastCtx?.fractal?.hurstExponent ?? hurstData.hurstExponent;
  const fractalRegime = forecastCtx?.fractal?.regime ?? hurstData.regime;

  // 2. Run Hidden Quantum Markov Model (HQMM) filtering through historical bars
  const hqmmEngine = new HQMMEngine();
  const hqmmAnalysis = hqmmEngine.analyzeAndForecast(prices, dates, 5, hurstExponent);
  const hqmmRegimes = data.map((d, idx) => {
    if (idx === 0) {
      return {
        date: d.date,
        bullishProb: 0.33,
        bearishProb: 0.33,
        transitionProb: 0.34,
        vonNeumannEntropy: 1.58,
        dominantRegime: 'Bullish' as const,
      };
    }
    return hqmmAnalysis.filteredRegimes[idx - 1] || {
      date: d.date,
      bullishProb: 0.33,
      bearishProb: 0.33,
      transitionProb: 0.34,
      vonNeumannEntropy: 1.58,
      dominantRegime: 'Bullish' as const,
    };
  });

  const avgEntropy = Number(
    (hqmmRegimes.reduce((sum, r) => sum + r.vonNeumannEntropy, 0) / (hqmmRegimes.length || 1)).toFixed(3)
  );

  // 3. Time-LLM Autoregressive Momentum & Model Committee Weights
  const tacticalWeights = forecastCtx?.aiSynthesis?.tacticalWeights || {
    weightTimeLLM: 0.55,
    weightQuantumHQMM: 0.45,
    weightFractalHurst: hurstExponent > 0.55 ? 1.25 : 0.95,
    weightTechnicalMomentum: 1.0,
    entropyThreshold: 0.68,
    bullishConvictionThreshold: 0.012,
    bearishDefenseThreshold: -0.010,
  };

  const rsi = calculateRSI(prices, rsiPeriod);
  const smaFast = calculateSMA(prices, smaFastPeriod);
  const smaSlow = calculateSMA(prices, smaSlowPeriod);

  const trades: BacktestTrade[] = [];
  const dailyData: BacktestDailyPoint[] = [];

  let currentCapital = initialCapital;
  let cumulativePnlAmount = 0;

  // Active position tracker
  let activePosition: {
    entryIndex: number;
    entryDate: string;
    entryPrice: number;
    takeProfitPrice: number;
    stopLossPrice: number;
    shares: number;
    capitalAtEntry: number;
    entryRegime: string;
    tpRollCount?: number;
  } | null = null;

  const bhInitialPrice = data[0].close;

  for (let i = 0; i < data.length; i++) {
    const bar = data[i];
    const prevBar = i > 0 ? data[i - 1] : bar;
    const currentRsi = rsi[i];
    const prevRsi = i > 0 ? rsi[i - 1] : currentRsi;
    const currentSmaFast = smaFast[i];
    const prevSmaFast = i > 0 ? smaFast[i - 1] : currentSmaFast;
    const currentSmaSlow = smaSlow[i];
    const prevSmaSlow = i > 0 ? smaSlow[i - 1] : currentSmaSlow;

    // Current Quantum & Model State for this bar
    const currentRegime = hqmmRegimes[i];
    const prevRegime = i > 0 ? hqmmRegimes[i - 1] : currentRegime;

    // Time-LLM Autoregressive Momentum Trajectory at bar i
    const p5 = i >= 5 ? prices[i - 5] : prices[0];
    const pPrev5 = i >= 6 ? prices[i - 6] : prices[0];
    const current5dVelocity = (bar.close - p5) / (p5 || 1);
    const prev5dVelocity = (prevBar.close - pPrev5) / (pPrev5 || 1);

    let dayAction: 'BUY' | 'SELL' | 'ADJUST' | undefined = undefined;
    let actionPrice: number | undefined = undefined;
    let actionNote: string | undefined = undefined;
    let isPeriodEndAccounting = false;

    // Check exit if in position
    if (activePosition) {
      const holdDays = i - activePosition.entryIndex;
      const currentPrice = bar.close;
      let shouldExit = false;
      let exitPrice = currentPrice;
      let exitReason: BacktestTrade['exitReason'] = 'Giro Cuántico / Salida Técnica';

      if (enableTpSl) {
        // 1. Take Profit hit (checked against bar high or close)
        if (bar.high >= activePosition.takeProfitPrice) {
          const recInfo = evaluateRecommendationAtBar(
            bar,
            currentRegime,
            current5dVelocity,
            currentRsi,
            currentSmaFast,
            currentSmaSlow,
            hurstExponent,
            tacticalWeights,
            { rsiOverbought, rsiOversold }
          );

          if (recInfo.isBuyOrStrongBuy) {
            // Criterio Adaptativo: Si la recomendación en el momento del TP es Compra o Fuerte Compra,
            // NO vendemos: mantenemos la posición abierta y recalculamos un nuevo Take Profit y Stop Loss protegido (Trailing)
            const reachedPrice = Math.min(bar.high, Math.max(bar.close, activePosition.takeProfitPrice));

            // Proyección del nuevo Take Profit (+targetTakeProfitPct desde el nivel alcanzado)
            const newTakeProfit = Number((reachedPrice * (1 + targetTakeProfitPct / 100)).toFixed(2));

            // Stop Loss Trailing Protector: Se sube para garantizar los beneficios ya obtenidos
            // Queda asegurado por encima del precio de entrada (mínimo +2.0%)
            const trailingCandidate = reachedPrice * (1 - targetStopLossPct / 100);
            const lockInProfitFloor = activePosition.entryPrice * 1.02;
            const newStopLoss = Number(Math.max(activePosition.stopLossPrice, Math.max(lockInProfitFloor, trailingCandidate)).toFixed(2));

            activePosition.tpRollCount = (activePosition.tpRollCount || 0) + 1;
            activePosition.takeProfitPrice = newTakeProfit;
            activePosition.stopLossPrice = newStopLoss;

            dayAction = 'ADJUST';
            actionPrice = reachedPrice;
            const recLabel = recInfo.recommendation === 'FUERTE_COMPRA' ? 'Fuerte Compra' : 'Compra';
            actionNote = `TP alcanzado (${reachedPrice.toFixed(2)}). NO se vende por recomendación ${recLabel}. Nuevo TP: ${newTakeProfit.toFixed(2)} · SL Trailing: ${newStopLoss.toFixed(2)}`;

            // No salimos de la posición: dejamos correr los beneficios
            shouldExit = false;
          } else {
            // Vendemos: la recomendación es Mantener o Vender
            shouldExit = true;
            exitPrice = Math.min(bar.high, Math.max(bar.open, activePosition.takeProfitPrice));
            const rollNotice = activePosition.tpRollCount && activePosition.tpRollCount > 0
              ? ` (Extendido x${activePosition.tpRollCount})`
              : '';
            const recLabel = recInfo.recommendation === 'MANTENER' ? 'Mantener' : 'Venta';
            exitReason = `Take Profit${rollNotice} (Salida por ${recLabel})`;
          }
        }
        // 2. Stop Loss hit (checked against bar low or close)
        else if (bar.low <= activePosition.stopLossPrice) {
          shouldExit = true;
          exitPrice = Math.max(bar.low, activePosition.stopLossPrice);
          exitReason = (activePosition.tpRollCount && activePosition.tpRollCount > 0)
            ? `Stop Loss Protegido (Trailing tras TP x${activePosition.tpRollCount})`
            : 'Stop Loss';
        }
      }

      // Check Strategy Parameter / Model Exit Conditions:
      // (Evaluated if not exited by TP/SL, or if TP/SL are disabled, and not on an TP adjustment bar)
      if (!shouldExit && holdDays >= minHoldDays && dayAction !== 'ADJUST') {
        const hasUnrealizedGain = currentPrice > activePosition.entryPrice * 1.02;

        // Model Signal 1: HQMM Quantum Bearish State Collapse
        // Probability of bear state dominates or sudden shift to Bearish regime
        const isHqmmBearishCollapse = (
          currentRegime.bearishProb >= 0.52 ||
          (currentRegime.dominantRegime === 'Bearish' && prevRegime.dominantRegime !== 'Bearish') ||
          (currentRegime.bearishProb > currentRegime.bullishProb * 1.35 && currentRegime.bearishProb > 0.44)
        );

        // Model Signal 2: HQMM Von Neumann Quantum Decoherence (Entropy Spike)
        // High entropy S(rho) indicates loss of quantum coherence ONLY when accompanied by loss of bullish dominance
        const entropyCutoffBits = (tacticalWeights.entropyThreshold || 0.65) * Math.log2(3);
        const isHqmmEntropySpike = (
          currentRegime.vonNeumannEntropy >= entropyCutoffBits &&
          currentRegime.bullishProb < 0.45 &&
          currentRegime.bearishProb > 0.35 &&
          holdDays >= 3
        );

        // Model Signal 3: Time-LLM Autoregressive Momentum Inflexion
        // Velocity turns negative after positive expansion
        const isTimeLlmInflexion = (
          current5dVelocity < -0.020 &&
          prev5dVelocity > 0.010 &&
          holdDays >= 2
        );

        // Model Signal 4: Mandelbrot Fractal Mean-Reversion Exhaustion
        // In anti-persistent regime (H < 0.46), extreme extension mean-reverts
        const isFractalMeanReversion = (
          hurstExponent < 0.46 &&
          currentRsi !== null && currentRsi >= 72 &&
          hasUnrealizedGain
        );

        // Technical Confirmation Filter
        const isBearishCross = (
          currentSmaFast !== null && currentSmaSlow !== null &&
          prevSmaFast !== null && prevSmaSlow !== null &&
          prevSmaFast >= prevSmaSlow && currentSmaFast < currentSmaSlow
        );
        const isSupportLoss = (
          currentSmaSlow !== null && bar.close < currentSmaSlow * 0.985 &&
          prevBar.close >= (prevSmaSlow ?? bar.close) &&
          currentRsi !== null && currentRsi < (rsiOversold + 6)
        );

        if (enableTpSl) {
          // Dynamic trailing exits under TP/SL mode:
          // Protect gains: if unrealized gain exceeds +5%, tighten exit threshold
          if (isHqmmBearishCollapse && hasUnrealizedGain) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = 'Giro Cuántico / Salida Técnica';
          } else if (isBearishCross && (currentPrice < activePosition.entryPrice * 0.995 || hasUnrealizedGain)) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = 'Giro Cuántico / Salida Técnica';
          }
        } else {
          // EXCLUSIVELY STRATEGY SIGNALS (Pure Strategy without TP/SL):
          // Exits are driven by HQMM quantum state, Time-LLM momentum, and Fractal Mandelbrot!
          if (isHqmmBearishCollapse) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = `Colapso Bajista HQMM (${Math.round(currentRegime.bearishProb * 100)}% P_Bear)`;
          } else if (isHqmmEntropySpike) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = `Pico Entropía Cuántica (S=${currentRegime.vonNeumannEntropy.toFixed(2)} HQMM)`;
          } else if (isTimeLlmInflexion) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = 'Inflexión Bajista Time-LLM';
          } else if (isFractalMeanReversion) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = `Agotamiento Fractal Hurst (H=${hurstExponent.toFixed(2)})`;
          } else if (isBearishCross) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = 'Cruce Bajista SMA9/21';
          } else if (isSupportLoss) {
            shouldExit = true;
            exitPrice = currentPrice;
            exitReason = 'Pérdida de Soporte SMA21';
          }
        }
      }

      // End of simulation period: close any open trade at the last bar's close for mark-to-market accounting
      isPeriodEndAccounting = !shouldExit && i === data.length - 1;
      if (isPeriodEndAccounting) {
        shouldExit = true;
        exitPrice = bar.close;
        exitReason = 'Fin de Periodo (Cierre)';
      }

      if (shouldExit) {
        const pnlAmount = activePosition.shares * (exitPrice - activePosition.entryPrice);
        const pnlPercent = ((exitPrice - activePosition.entryPrice) / activePosition.entryPrice) * 100;
        currentCapital += pnlAmount;
        cumulativePnlAmount += pnlAmount;
        const cumulativePnlPercent = ((currentCapital - initialCapital) / initialCapital) * 100;

        trades.push({
          id: trades.length + 1,
          type: 'LONG',
          entryDate: activePosition.entryDate,
          entryPrice: Number(activePosition.entryPrice.toFixed(2)),
          exitDate: bar.date,
          exitPrice: Number(exitPrice.toFixed(2)),
          holdDays: Math.max(1, holdDays),
          exitReason,
          pnlPercent: Number(pnlPercent.toFixed(2)),
          pnlAmount: Number(pnlAmount.toFixed(2)),
          cumulativePnlPercent: Number(cumulativePnlPercent.toFixed(2)),
          cumulativePnlAmount: Number(cumulativePnlAmount.toFixed(2)),
          runningCapital: Number(currentCapital.toFixed(2)),
          isWinner: pnlPercent > 0,
          shares: activePosition.shares,
          isMarkToMarket: isPeriodEndAccounting,
          isOpenPosition: isPeriodEndAccounting,
          tpRollCount: activePosition.tpRollCount || 0,
        });

        if (isPeriodEndAccounting) {
          // Do NOT generate an artificial SELL signal. It is an open position evaluated at mark-to-market.
          dayAction = undefined;
          actionPrice = Number(exitPrice.toFixed(2));
          actionNote = `Posición Abierta · Valoración a Cierre (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(1)}%)`;
        } else {
          dayAction = 'SELL';
          actionPrice = Number(exitPrice.toFixed(2));
          actionNote = `${exitReason} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(1)}%)`;
        }

        activePosition = null;
      }
    }

    // Check entry if NOT in position (and not the very last bar)
    if (!activePosition && i < data.length - 1) {
      // Entry Conditions (Quantum AI Ensemble: Time-LLM + HQMM + Fractal):
      // 1. HQMM Quantum State Confirmation: Bullish probability dominates or coherence is high
      const hqmmBullishSupport = (
        currentRegime.bullishProb >= 0.38 &&
        currentRegime.bearishProb < 0.45 &&
        currentRegime.vonNeumannEntropy <= 1.55
      );

      // 2. Time-LLM Autoregressive Momentum Acceleration
      const timeLlmPositiveTrajectory = current5dVelocity > -0.030;

      // Dynamic overbought ceiling respecting customOptions.rsiOverboughtThreshold and persistent trending dynamics
      const effectiveOverboughtLimit = Math.max(
        rsiOverbought ?? 76,
        (hurstExponent > 0.52 || currentRegime.bullishProb >= 0.50) ? 78 : 74
      );

      // 3. Technical & Momentum Triggers:
      // A) RSI bouncing up from low levels (below rsiOversold reversing up)
      const rsiReversal = (
        currentRsi !== null && prevRsi !== null &&
        currentRsi > prevRsi && currentRsi < 55 && prevRsi < (rsiOversold ?? 44)
      );

      // B) Bullish EMA cross (SMA Fast crossing above SMA Slow)
      const bullishCross = (
        currentSmaFast !== null && currentSmaSlow !== null &&
        prevSmaFast !== null && prevSmaSlow !== null &&
        prevSmaFast <= prevSmaSlow && currentSmaFast > currentSmaSlow
      );

      // C) Strong momentum breakout with RSI confirmation
      const momentumBreakout = (
        (currentSmaSlow !== null && bar.close > currentSmaSlow &&
         prevBar.close <= (prevSmaSlow ?? bar.close) &&
         currentRsi !== null && currentRsi >= 48 && currentRsi <= 72) ||
        (i >= 10 && bar.close >= Math.max(...prices.slice(Math.max(0, i - 10), i)) &&
         currentSmaFast !== null && bar.close > currentSmaFast && current5dVelocity > 0.008)
      );

      // D) Dip buy on pullback in persistent trend (healthy retest of SMA Fast/Slow):
      const dipBounce = (
        currentSmaSlow !== null && bar.close >= currentSmaSlow * 0.985 &&
        currentRsi !== null && currentRsi >= Math.max(30, rsiOversold - 4) && currentRsi <= 56 &&
        bar.close > bar.open &&
        (currentRegime.bullishProb >= 0.40 || hurstExponent >= 0.46)
      );

      // E) Trend Continuation & Momentum Impulse in Established Bull Market
      const trendContinuation = (
        currentSmaFast !== null && currentSmaSlow !== null &&
        currentSmaFast > currentSmaSlow &&
        bar.close > currentSmaSlow &&
        currentRsi !== null && currentRsi >= 46 && currentRsi <= effectiveOverboughtLimit &&
        (currentRegime.bullishProb >= 0.42 || currentRegime.dominantRegime === 'Bullish') &&
        currentRegime.bearishProb < 0.38 &&
        (
          (bar.close >= prevBar.close && bar.close >= bar.open && (bar.close - currentSmaFast) / currentSmaFast < 0.045) ||
          (bar.close >= Math.max(...prices.slice(Math.max(0, i - 5), i)) && current5dVelocity > 0.005)
        )
      );

      // F) Initial Inception Entry in Confirmed Bullish Regime:
      const initialBullEntry = (
        i >= 5 && i <= 20 &&
        currentSmaSlow !== null && currentSmaFast !== null &&
        bar.close > currentSmaSlow && currentSmaFast >= currentSmaSlow &&
        currentRegime.bullishProb >= 0.45 && currentRegime.bearishProb < 0.35 &&
        current5dVelocity >= -0.015 &&
        currentRsi !== null && currentRsi >= 46 && currentRsi <= effectiveOverboughtLimit
      );

      // Filters: Avoid entering if RSI is above the calibrated overbought threshold or HQMM is in confirmed Bearish collapse
      const notOverbought = currentRsi === null || currentRsi <= effectiveOverboughtLimit;
      const notBearishCrash = currentRegime.bearishProb < 0.52;

      const triggerFired = rsiReversal || bullishCross || momentumBreakout || dipBounce || trendContinuation || initialBullEntry;

      if (
        notOverbought &&
        notBearishCrash &&
        hqmmBullishSupport &&
        timeLlmPositiveTrajectory &&
        triggerFired
      ) {
        const entryPrice = bar.close;
        const tpPrice = Number((entryPrice * (1 + targetTakeProfitPct / 100)).toFixed(2));
        const slPrice = Number((entryPrice * (1 - targetStopLossPct / 100)).toFixed(2));
        const shares = Math.max(1, Math.floor(currentCapital / entryPrice));

        activePosition = {
          entryIndex: i,
          entryDate: bar.date,
          entryPrice,
          takeProfitPrice: tpPrice,
          stopLossPrice: slPrice,
          shares,
          capitalAtEntry: currentCapital,
          entryRegime: currentRegime.dominantRegime,
        };

        let triggerLabel = 'Disparo Cuántico';
        if (trendContinuation) triggerLabel = 'Continuación de Tendencia';
        else if (initialBullEntry) triggerLabel = 'Incepción Régimen Alcista';
        else if (momentumBreakout) triggerLabel = 'Ruptura de Momentum';
        else if (dipBounce) triggerLabel = 'Rebote en Corrección';
        else if (bullishCross) triggerLabel = 'Cruce Alcista SMA9/21';
        else if (rsiReversal) triggerLabel = 'Giro RSI Sobreventa';

        dayAction = 'BUY';
        actionPrice = Number(entryPrice.toFixed(2));
        actionNote = enableTpSl
          ? `Compra (${triggerLabel} · TP: $${tpPrice}, SL: $${slPrice})`
          : `Compra (${triggerLabel} · Time-LLM + HQMM ${currentRegime.dominantRegime})`;
      }
    }

    // Daily mark-to-market equity
    let dayEquity = currentCapital;
    if (activePosition) {
      const openPnl = activePosition.shares * (bar.close - activePosition.entryPrice);
      dayEquity = activePosition.capitalAtEntry + openPnl;
    }

    const dayStrategyReturnPct = ((dayEquity - initialCapital) / initialCapital) * 100;
    const dayBhEquity = initialCapital * (bar.close / bhInitialPrice);
    const dayBhReturnPct = ((bar.close - bhInitialPrice) / bhInitialPrice) * 100;

    dailyData.push({
      date: bar.date,
      price: Number(bar.close.toFixed(2)),
      strategyEquity: Number(dayEquity.toFixed(2)),
      strategyReturnPct: Number(dayStrategyReturnPct.toFixed(2)),
      bhEquity: Number(dayBhEquity.toFixed(2)),
      bhReturnPct: Number(dayBhReturnPct.toFixed(2)),
      inPosition: isPeriodEndAccounting || activePosition !== null,
      action: dayAction,
      actionPrice,
      actionNote,
      isMarkToMarket: isPeriodEndAccounting,
    });
  }

  // Calculate Comprehensive Summary Metrics
  const totalTrades = trades.length;
  const winningTrades = trades.filter((t) => t.isWinner).length;
  const losingTrades = trades.filter((t) => !t.isWinner).length;
  const winRate = totalTrades > 0 ? Number(((winningTrades / totalTrades) * 100).toFixed(1)) : 0;

  const grossGains = trades.filter((t) => t.pnlAmount > 0).reduce((acc, t) => acc + t.pnlAmount, 0);
  const grossLosses = Math.abs(trades.filter((t) => t.pnlAmount < 0).reduce((acc, t) => acc + t.pnlAmount, 0));
  const profitFactor = grossLosses > 0 ? Number((grossGains / grossLosses).toFixed(2)) : (grossGains > 0 ? 9.99 : 1.0);

  const avgTradePercent = totalTrades > 0 ? Number((trades.reduce((acc, t) => acc + t.pnlPercent, 0) / totalTrades).toFixed(2)) : 0;
  const avgWinPercent = winningTrades > 0 ? Number((trades.filter((t) => t.isWinner).reduce((acc, t) => acc + t.pnlPercent, 0) / winningTrades).toFixed(2)) : 0;
  const avgLossPercent = losingTrades > 0 ? Number((trades.filter((t) => !t.isWinner).reduce((acc, t) => acc + t.pnlPercent, 0) / losingTrades).toFixed(2)) : 0;
  const riskRewardRealized = Math.abs(avgLossPercent) > 0 ? Number((avgWinPercent / Math.abs(avgLossPercent)).toFixed(2)) : 2.0;

  const finalCapital = dailyData.length > 0 ? dailyData[dailyData.length - 1].strategyEquity : initialCapital;
  const netProfitAmount = Number((finalCapital - initialCapital).toFixed(2));
  const netProfitPercent = Number(((netProfitAmount / initialCapital) * 100).toFixed(2));

  const bhFinalCapital = dailyData.length > 0 ? dailyData[dailyData.length - 1].bhEquity : initialCapital;
  const bhNetProfitAmount = Number((bhFinalCapital - initialCapital).toFixed(2));
  const bhNetProfitPercent = Number(((bhNetProfitAmount / initialCapital) * 100).toFixed(2));

  const alphaPercent = Number((netProfitPercent - bhNetProfitPercent).toFixed(2));

  // Calculate Max Drawdown for Strategy
  let peakStrategy = initialCapital;
  let maxDdStrategy = 0;
  for (const pt of dailyData) {
    if (pt.strategyEquity > peakStrategy) {
      peakStrategy = pt.strategyEquity;
    }
    const dd = peakStrategy > 0 ? ((peakStrategy - pt.strategyEquity) / peakStrategy) * 100 : 0;
    if (dd > maxDdStrategy) {
      maxDdStrategy = dd;
    }
  }

  // Calculate Max Drawdown for Buy & Hold
  let peakBh = initialCapital;
  let maxDdBh = 0;
  for (const pt of dailyData) {
    if (pt.bhEquity > peakBh) {
      peakBh = pt.bhEquity;
    }
    const dd = peakBh > 0 ? ((peakBh - pt.bhEquity) / peakBh) * 100 : 0;
    if (dd > maxDdBh) {
      maxDdBh = dd;
    }
  }

  const exposureDays = dailyData.filter((d) => d.inPosition).length;
  const exposurePercent = dailyData.length > 0 ? Number(((exposureDays / dailyData.length) * 100).toFixed(1)) : 0;

  const bestTradePercent = trades.length > 0 ? Math.max(...trades.map((t) => t.pnlPercent)) : 0;
  const worstTradePercent = trades.length > 0 ? Math.min(...trades.map((t) => t.pnlPercent)) : 0;

  const metrics: BacktestSummaryMetrics = {
    initialCapital,
    finalCapital: Number(finalCapital.toFixed(2)),
    netProfitAmount,
    netProfitPercent,
    bhFinalCapital: Number(bhFinalCapital.toFixed(2)),
    bhNetProfitAmount,
    bhNetProfitPercent,
    alphaPercent,
    totalTrades,
    winningTrades,
    losingTrades,
    winRate,
    profitFactor,
    avgTradePercent,
    avgWinPercent,
    avgLossPercent,
    riskRewardRealized,
    maxDrawdownPercent: Number(maxDdStrategy.toFixed(2)),
    bhMaxDrawdownPercent: Number(maxDdBh.toFixed(2)),
    exposureDays,
    exposurePercent,
    bestTradePercent: Number(bestTradePercent.toFixed(2)),
    worstTradePercent: Number(worstTradePercent.toFixed(2)),
  };

  return {
    symbol: quote.symbol,
    companyName: quote.name,
    currency: quote.currency || 'USD',
    startDate: data[0]?.date || '',
    endDate: data[data.length - 1]?.date || '',
    totalDays: data.length,
    trades,
    dailyData,
    metrics,
    parameters: {
      initialCapital,
      takeProfitPct: enableTpSl ? targetTakeProfitPct : 0,
      stopLossPct: enableTpSl ? targetStopLossPct : 0,
      enableTpSl,
      mode: enableTpSl ? 'with_tp_sl' : 'signals_only',
      hurstExponent,
      fractalRegime,
      avgVonNeumannEntropy: avgEntropy,
      weightTimeLLM: tacticalWeights.weightTimeLLM,
      weightQuantumHQMM: tacticalWeights.weightQuantumHQMM,
      rsiPeriod,
      rsiOverboughtThreshold: rsiOverbought,
      rsiOversoldThreshold: rsiOversold,
      smaFastPeriod,
      smaSlowPeriod,
      strategyName: enableTpSl
        ? `Estrategia Cuántica Adaptativa (SMA ${smaFastPeriod}/${smaSlowPeriod}, RSI ${rsiPeriod} [${rsiOversold}/${rsiOverbought}], TP +${targetTakeProfitPct}% / SL -${targetStopLossPct}%)`
        : `Estrategia Pura Time-LLM & HQMM (SMA ${smaFastPeriod}/${smaSlowPeriod}, RSI ${rsiPeriod})`,
    },
  };
}
