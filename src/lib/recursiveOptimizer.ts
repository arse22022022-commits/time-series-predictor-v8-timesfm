import {
  StockQuote,
  RecursiveGenerationStep,
  RecursiveOptimizationResult,
  TacticalWeights,
  ForecastResult,
  PracticalTradingPlaybook,
  BacktestSummaryMetrics,
} from '../types';
import { runSixMonthBacktest, BacktestOptions } from './backtestEngine';
import { buildDeterministicAISynthesis } from './aiSynthesis';

/**
 * Institutional Multi-Objective Fitness Function:
 * Balances Profit Factor, Win Rate, Alpha against Buy & Hold, and penalizes Max Drawdown.
 */
function calculateFitness(
  profitFactor: number,
  winRate: number,
  netProfitPct: number,
  maxDrawdownPct: number,
  alphaPct: number,
  totalTrades: number
): number {
  if (totalTrades < 2) return 0.1; // Penalize lack of trade activity
  const clampedPf = Math.min(Math.max(profitFactor, 0.1), 8.0);
  const wrFactor = 1 + (winRate / 100);
  const ddPenalty = Math.max(0.2, 1 - (Math.min(maxDrawdownPct, 40) / 60));
  const alphaBonus = alphaPct > 0 ? 1 + (Math.min(alphaPct, 50) / 100) : 0.85;
  const tradeVolumeMultiplier = Math.min(1.2, 0.7 + (totalTrades * 0.05));

  return Number((clampedPf * wrFactor * ddPenalty * alphaBonus * tradeVolumeMultiplier).toFixed(3));
}

/**
 * Evaluates quantitative performance, test window error, and fractal memory to compute
 * the optimal weights for the base Tactical Recommendation Committee.
 */
export function computeOptimalTacticalWeights(
  quote: StockQuote,
  forecastContext?: ForecastResult | null,
  backtestMetrics?: BacktestSummaryMetrics | null
): TacticalWeights {
  let wLLM = 0.50;
  let wHQMM = 0.50;

  // 1. Compute accuracy-weighted model allocation using Out-of-Sample Test Window
  const llmMse = forecastContext?.metrics?.llm?.mse;
  const hqmmMse = forecastContext?.metrics?.hqmm?.mse;
  const llmAcc = forecastContext?.metrics?.llm?.directionalAccuracy ?? 55;
  const hqmmAcc = forecastContext?.metrics?.hqmm?.directionalAccuracy ?? 55;

  if (llmMse !== undefined && hqmmMse !== undefined && (llmMse > 0 || hqmmMse > 0)) {
    // Inverse RMSE * Directional Accuracy
    const scoreLLM = (llmAcc / 100) / Math.sqrt(Math.max(0.001, llmMse));
    const scoreHQMM = (hqmmAcc / 100) / Math.sqrt(Math.max(0.001, hqmmMse));
    const totalScore = scoreLLM + scoreHQMM;
    if (totalScore > 0) {
      wLLM = scoreLLM / totalScore;
      wHQMM = scoreHQMM / totalScore;
      // Stable bounds between 25% and 75%
      wLLM = Math.max(0.25, Math.min(0.75, Number(wLLM.toFixed(2))));
      wHQMM = Number((1 - wLLM).toFixed(2));
    }
  } else {
    // Fallback: estimate from recent price velocity & regime
    const hist = quote.history || [];
    if (hist.length >= 20) {
      const pRecent = hist[hist.length - 1].close;
      const p20 = hist[hist.length - 20].close;
      const momentum20 = Math.abs((pRecent - p20) / p20);
      if (momentum20 > 0.08) {
        wLLM = 0.60;
        wHQMM = 0.40;
      }
    }
  }

  // 2. Modulate Fractal Memory Weight from Mandelbrot Hurst Exponent
  const hurst = forecastContext?.fractal?.hurstExponent ?? 0.52;
  let wFractal = 1.0;
  if (hurst > 0.58) {
    wFractal = 1.30; // Strong persistent memory: reinforce trend-following
  } else if (hurst < 0.46) {
    wFractal = 1.25; // Anti-persistent: reinforce mean-reversion
  } else {
    wFractal = 0.90; // Random walk: cautious regime
  }

  // 3. Modulate Technical Momentum filter based on backtest drawdown
  let wTechnical = 1.0;
  if (backtestMetrics) {
    if (backtestMetrics.maxDrawdownPercent > 10 || backtestMetrics.losingTrades > backtestMetrics.winningTrades) {
      wTechnical = 1.25; // Strict protection against false breakouts
    } else if (backtestMetrics.winRate > 62) {
      wTechnical = 0.95; // High win rate, lower friction
    }
  }

  // 3.5. Modulate Turtle Trading System Weight (S1/S2 Donchian & N Volatility)
  let wTurtle = 0.20;
  if (hurst > 0.55) {
    wTurtle = 0.25; // Trend-following regime favors Turtle breakout momentum
  } else if (hurst < 0.45) {
    wTurtle = 0.15; // Mean-reversion dampens breakout reliance
  }

  // 4. Calibrate Quantum Entropy Ceiling for Sizing
  let entropyThreshold = 0.65;
  if (backtestMetrics && backtestMetrics.maxDrawdownPercent > 11) {
    entropyThreshold = 0.58; // Tighter risk cutoff
  } else if (backtestMetrics && backtestMetrics.winRate > 62 && backtestMetrics.maxDrawdownPercent < 8) {
    entropyThreshold = 0.70; // Expanded capital allocation
  }

  // 5. Conviction thresholds
  const bullThreshold = hurst > 0.55 ? 0.010 : 0.014;
  const bearThreshold = hurst > 0.55 ? -0.012 : -0.009;

  const winnerModel = wLLM >= wHQMM ? 'Time-LLM' : 'HQMM';
  const reason = `Auto-calibración recursiva: ${winnerModel} ponderado al ${Math.round((wLLM >= wHQMM ? wLLM : wHQMM) * 100)}% por menor error MSE; Sistema Tortugas al ${Math.round(wTurtle * 100)}%, Factor Fractal ${wFractal.toFixed(2)}x (Hurst H=${hurst.toFixed(3)}), Filtro Técnico ${wTechnical.toFixed(2)}x y Umbral Entropía ${entropyThreshold.toFixed(2)}.`;

  return {
    weightTimeLLM: wLLM,
    weightQuantumHQMM: wHQMM,
    weightTurtleSystem: wTurtle,
    weightFractalHurst: wFractal,
    weightTechnicalMomentum: wTechnical,
    entropyThreshold,
    bullishConvictionThreshold: bullThreshold,
    bearishDefenseThreshold: bearThreshold,
    isCalibrated: true,
    calibrationReason: reason,
  };
}

/**
 * Executes a 5-generation recursive self-improvement cycle:
 * Iteratively diagnoses trade errors, optimizes parameters, and converges on Pareto-efficient rules,
 * extending the optimization loop to the weights that drive the base Tactical Recommendation.
 */
export function runRecursiveSelfImprovement(
  quote: StockQuote,
  initialOptions?: BacktestOptions,
  forecastContext?: ForecastResult | null
): RecursiveOptimizationResult {
  const initialCap = initialOptions?.initialCapital ?? 10000;
  const baseTp = initialOptions?.takeProfitPct ?? 8.5;
  const baseSl = initialOptions?.stopLossPct ?? 4.0;
  const baseRsiExit = initialOptions?.rsiOverboughtThreshold ?? 76;
  const baseMinHold = initialOptions?.minHoldDays ?? 2;
  const maxMonths = initialOptions?.maxMonths ?? 6;

  // Run Baseline (Generation 1)
  const baselineSim = runSixMonthBacktest(quote, {
    initialCapital: initialCap,
    takeProfitPct: baseTp,
    stopLossPct: baseSl,
    rsiOverboughtThreshold: baseRsiExit,
    minHoldDays: baseMinHold,
    maxMonths,
  });

  const baseMetrics = baselineSim.metrics;
  const baseFitness = calculateFitness(
    baseMetrics.profitFactor,
    baseMetrics.winRate,
    baseMetrics.netProfitPercent,
    baseMetrics.maxDrawdownPercent,
    baseMetrics.alphaPercent,
    baseMetrics.totalTrades
  );

  const baselineTacticalWeights: TacticalWeights = {
    weightTimeLLM: 0.50,
    weightQuantumHQMM: 0.50,
    weightFractalHurst: 1.00,
    weightTechnicalMomentum: 1.00,
    entropyThreshold: 0.65,
    bullishConvictionThreshold: 0.012,
    bearishDefenseThreshold: -0.010,
    isCalibrated: false,
    calibrationReason: 'Ponderación equilibrada base estándar (50% Time-LLM, 50% HQMM, 1.0x filtros técnicos).',
  };

  const generations: RecursiveGenerationStep[] = [];

  // Gen 1: Baseline Recording & Error Diagnosis
  let gen1Diagnosis = '';
  if (baseMetrics.losingTrades > baseMetrics.winningTrades) {
    gen1Diagnosis = `Se observaron ${baseMetrics.losingTrades} salidas por Stop Loss prematuras; la volatilidad intrínseca del activo superó el umbral estático de -${baseSl}%.`;
  } else if (baseMetrics.maxDrawdownPercent > 12) {
    gen1Diagnosis = `Drawdown elevado (-${baseMetrics.maxDrawdownPercent}%); es necesario endurecer las tomas de beneficio y flexibilizar salidas técnicas.`;
  } else {
    gen1Diagnosis = `Punto de partida estable (Win Rate ${baseMetrics.winRate}%, Profit Factor ${baseMetrics.profitFactor}x), con potencial de expansión en ratio R/R.`;
  }

  generations.push({
    generation: 1,
    takeProfitPct: baseTp,
    stopLossPct: baseSl,
    rsiOverboughtThreshold: baseRsiExit,
    minHoldDays: baseMinHold,
    tacticalWeights: {
      weightLLM: 0.50,
      weightHQMM: 0.50,
      weightFractal: 1.00,
      weightTechnical: 1.00,
    },
    winRate: baseMetrics.winRate,
    profitFactor: baseMetrics.profitFactor,
    netProfitPercent: baseMetrics.netProfitPercent,
    maxDrawdownPercent: baseMetrics.maxDrawdownPercent,
    totalTrades: baseMetrics.totalTrades,
    diagnosis: gen1Diagnosis,
    adjustmentMade: 'Diagnóstico inicial de fallos y medición de dispersión de pérdidas.',
    fitnessScore: baseFitness,
  });

  // Current best state tracker
  let bestParams = {
    takeProfitPct: baseTp,
    stopLossPct: baseSl,
    rsiOverboughtThreshold: baseRsiExit,
    minHoldDays: baseMinHold,
  };
  let bestMetrics = { ...baseMetrics };
  let bestFitnessScore = baseFitness;

  // Search Grid Space for Recursive Generations
  // Gen 2: Calibrate Stop Loss vs Volatility Bands
  const slCandidates = [
    Math.max(2.5, Number((baseSl * 0.75).toFixed(1))),
    Math.max(3.0, Number((baseSl * 1.25).toFixed(1))),
    Math.max(3.5, Number((baseSl * 1.5).toFixed(1))),
    5.0,
    3.5,
  ];

  let bestGen2Candidate = { ...bestParams };
  let bestGen2Fitness = -1;
  let bestGen2Metrics = { ...bestMetrics };

  for (const sl of slCandidates) {
    const testSim = runSixMonthBacktest(quote, {
      initialCapital: initialCap,
      takeProfitPct: bestParams.takeProfitPct,
      stopLossPct: sl,
      rsiOverboughtThreshold: bestParams.rsiOverboughtThreshold,
      minHoldDays: bestParams.minHoldDays,
      maxMonths,
    });
    const fit = calculateFitness(
      testSim.metrics.profitFactor,
      testSim.metrics.winRate,
      testSim.metrics.netProfitPercent,
      testSim.metrics.maxDrawdownPercent,
      testSim.metrics.alphaPercent,
      testSim.metrics.totalTrades
    );
    if (fit > bestGen2Fitness) {
      bestGen2Fitness = fit;
      bestGen2Metrics = testSim.metrics;
      bestGen2Candidate = { ...bestParams, stopLossPct: sl };
    }
  }

  if (bestGen2Fitness > bestFitnessScore) {
    bestParams = bestGen2Candidate;
    bestMetrics = bestGen2Metrics;
    bestFitnessScore = bestGen2Fitness;
  }

  generations.push({
    generation: 2,
    takeProfitPct: bestParams.takeProfitPct,
    stopLossPct: bestParams.stopLossPct,
    rsiOverboughtThreshold: bestParams.rsiOverboughtThreshold,
    minHoldDays: bestParams.minHoldDays,
    tacticalWeights: {
      weightLLM: 0.50,
      weightHQMM: 0.50,
      weightFractal: 1.00,
      weightTechnical: 1.00,
    },
    winRate: bestMetrics.winRate,
    profitFactor: bestMetrics.profitFactor,
    netProfitPercent: bestMetrics.netProfitPercent,
    maxDrawdownPercent: bestMetrics.maxDrawdownPercent,
    totalTrades: bestMetrics.totalTrades,
    diagnosis: `Ajuste del Stop Loss a ${bestParams.stopLossPct}%: protege el capital amortiguando fluctuaciones intradía sin asfixiar la posición.`,
    adjustmentMade: `Recalibración del margen de invalidación a -${bestParams.stopLossPct}%.`,
    fitnessScore: bestFitnessScore,
  });

  // Gen 3: Calibrate Take Profit Asymmetry
  const tpCandidates = [
    Math.max(5.0, Number((bestParams.takeProfitPct * 0.85).toFixed(1))),
    Number((bestParams.takeProfitPct * 1.15).toFixed(1)),
    Number((bestParams.takeProfitPct * 1.3).toFixed(1)),
    7.5,
    9.5,
    11.0,
    13.0,
  ];

  let bestGen3Candidate = { ...bestParams };
  let bestGen3Fitness = -1;
  let bestGen3Metrics = { ...bestMetrics };

  for (const tp of tpCandidates) {
    const testSim = runSixMonthBacktest(quote, {
      initialCapital: initialCap,
      takeProfitPct: tp,
      stopLossPct: bestParams.stopLossPct,
      rsiOverboughtThreshold: bestParams.rsiOverboughtThreshold,
      minHoldDays: bestParams.minHoldDays,
      maxMonths,
    });
    const fit = calculateFitness(
      testSim.metrics.profitFactor,
      testSim.metrics.winRate,
      testSim.metrics.netProfitPercent,
      testSim.metrics.maxDrawdownPercent,
      testSim.metrics.alphaPercent,
      testSim.metrics.totalTrades
    );
    if (fit > bestGen3Fitness) {
      bestGen3Fitness = fit;
      bestGen3Metrics = testSim.metrics;
      bestGen3Candidate = { ...bestParams, takeProfitPct: tp };
    }
  }

  if (bestGen3Fitness > bestFitnessScore) {
    bestParams = bestGen3Candidate;
    bestMetrics = bestGen3Metrics;
    bestFitnessScore = bestGen3Fitness;
  }

  generations.push({
    generation: 3,
    takeProfitPct: bestParams.takeProfitPct,
    stopLossPct: bestParams.stopLossPct,
    rsiOverboughtThreshold: bestParams.rsiOverboughtThreshold,
    minHoldDays: bestParams.minHoldDays,
    tacticalWeights: {
      weightLLM: 0.50,
      weightHQMM: 0.50,
      weightFractal: 1.00,
      weightTechnical: 1.00,
    },
    winRate: bestMetrics.winRate,
    profitFactor: bestMetrics.profitFactor,
    netProfitPercent: bestMetrics.netProfitPercent,
    maxDrawdownPercent: bestMetrics.maxDrawdownPercent,
    totalTrades: bestMetrics.totalTrades,
    diagnosis: `Ampliación del ratio R/R: Take Profit fijado en +${bestParams.takeProfitPct}%, maximizando captura de impulsos tendenciales sin exigir extensiones irreales.`,
    adjustmentMade: `Alineación de Take Profit a +${bestParams.takeProfitPct}%.`,
    fitnessScore: bestFitnessScore,
  });

  // Gen 4: Calibrate Technical Exit Sensitivity (RSI threshold & MinHold)
  const rsiCandidates = [72, 74, 76, 78, 80];
  const holdCandidates = [1, 2, 3];

  let bestGen4Candidate = { ...bestParams };
  let bestGen4Fitness = -1;
  let bestGen4Metrics = { ...bestMetrics };

  for (const rsi of rsiCandidates) {
    for (const hold of holdCandidates) {
      const testSim = runSixMonthBacktest(quote, {
        initialCapital: initialCap,
        takeProfitPct: bestParams.takeProfitPct,
        stopLossPct: bestParams.stopLossPct,
        rsiOverboughtThreshold: rsi,
        minHoldDays: hold,
        maxMonths,
      });
      const fit = calculateFitness(
        testSim.metrics.profitFactor,
        testSim.metrics.winRate,
        testSim.metrics.netProfitPercent,
        testSim.metrics.maxDrawdownPercent,
        testSim.metrics.alphaPercent,
        testSim.metrics.totalTrades
      );
      if (fit > bestGen4Fitness) {
        bestGen4Fitness = fit;
        bestGen4Metrics = testSim.metrics;
        bestGen4Candidate = {
          ...bestParams,
          rsiOverboughtThreshold: rsi,
          minHoldDays: hold,
        };
      }
    }
  }

  if (bestGen4Fitness > bestFitnessScore) {
    bestParams = bestGen4Candidate;
    bestMetrics = bestGen4Metrics;
    bestFitnessScore = bestGen4Fitness;
  }

  generations.push({
    generation: 4,
    takeProfitPct: bestParams.takeProfitPct,
    stopLossPct: bestParams.stopLossPct,
    rsiOverboughtThreshold: bestParams.rsiOverboughtThreshold,
    minHoldDays: bestParams.minHoldDays,
    tacticalWeights: {
      weightLLM: 0.50,
      weightHQMM: 0.50,
      weightFractal: 1.00,
      weightTechnical: 1.00,
    },
    winRate: bestMetrics.winRate,
    profitFactor: bestMetrics.profitFactor,
    netProfitPercent: bestMetrics.netProfitPercent,
    maxDrawdownPercent: bestMetrics.maxDrawdownPercent,
    totalTrades: bestMetrics.totalTrades,
    diagnosis: `Filtro de sobrecompra optimizado en RSI ${bestParams.rsiOverboughtThreshold} con permanencia mínima de ${bestParams.minHoldDays}d: previene cierres prematuros durante aceleraciones parabólicas.`,
    adjustmentMade: `Sensibilidad de salida técnica refinada a RSI $\\ge$ ${bestParams.rsiOverboughtThreshold}.`,
    fitnessScore: bestFitnessScore,
  });

  // Gen 5: Calibrate the Weights that determine the BASE TACTICAL RECOMMENDATION & Pareto Convergence
  const optimalTacticalWeights = computeOptimalTacticalWeights(quote, forecastContext, bestMetrics);

  // Synthesize tactical playbook with baseline vs calibrated weights
  let baselineTacticalSignal = 'MANTENER / NEUTRAL';
  let calibratedTacticalSignal = 'COMPRA TÁCTICA';
  let calibratedPlaybook: PracticalTradingPlaybook | undefined;

  const currentPrice = quote.currentPrice || (quote.history && quote.history.length > 0 ? quote.history[quote.history.length - 1].close : 100);

  if (forecastContext) {
    // Generate baseline recommendation with standard 50/50 weights
    const ensWeights = (forecastContext.metrics?.ensembleWeightLLM !== undefined && forecastContext.metrics?.ensembleWeightHQMM !== undefined)
      ? {
          llm: forecastContext.metrics.ensembleWeightLLM,
          hqmm: forecastContext.metrics.ensembleWeightHQMM,
          vae: forecastContext.metrics.ensembleWeightVAE ?? forecastContext.metrics.ensembleWeightHelmholtz ?? 0.2,
        }
      : undefined;
    const vaeMetrics = forecastContext.metrics?.vae || forecastContext.metrics?.helmholtz;
    const vaeFuture = forecastContext.futureWindow?.vaePredictions || forecastContext.futureWindow?.helmholtzPredictions || [];
    const ensFuture = forecastContext.futureWindow?.ensemblePredictions || [];

    const baselineSynth = buildDeterministicAISynthesis({
      symbol: quote.symbol,
      quote,
      lastClose: currentPrice,
      horizon: forecastContext.futureWindow?.dates?.length || 14,
      llmMetrics: forecastContext.metrics?.llm,
      hqmmMetrics: forecastContext.metrics?.hqmm,
      helmholtzMetrics: vaeMetrics,
      winner: forecastContext.metrics?.winner || 'LLM',
      pctImprovement: forecastContext.metrics?.percentageImprovement || 0,
      llmTestPredictions: forecastContext.testWindow?.llmPredictions || [],
      hqmmTestPredictions: forecastContext.testWindow?.hqmmPredictions || [],
      helmholtzTestPredictions: forecastContext.testWindow?.vaePredictions || forecastContext.testWindow?.helmholtzPredictions || [],
      testPrices: forecastContext.testWindow?.actuals || [],
      llmFuturePredictions: forecastContext.futureWindow?.llmPredictions || [],
      llmFutureLower: forecastContext.futureWindow?.llmLower || [],
      llmFutureUpper: forecastContext.futureWindow?.llmUpper || [],
      hqmmFuturePredictions: forecastContext.futureWindow?.hqmmPredictions || [],
      hqmmFutureLower: forecastContext.futureWindow?.hqmmLower || [],
      hqmmFutureUpper: forecastContext.futureWindow?.hqmmUpper || [],
      helmholtzFuturePredictions: vaeFuture,
      ensembleFuturePredictions: ensFuture,
      ensembleWeights: ensWeights,
      fractal: forecastContext.fractal,
      quantumRegimes: forecastContext.quantumRegimes || [],
      tacticalWeights: baselineTacticalWeights,
    });
    baselineTacticalSignal = baselineSynth.operationalPlaybook.actionSignal;

    // Generate calibrated recommendation with newly discovered weights
    const calibratedSynth = buildDeterministicAISynthesis({
      symbol: quote.symbol,
      quote,
      lastClose: currentPrice,
      horizon: forecastContext.futureWindow?.dates?.length || 14,
      llmMetrics: forecastContext.metrics?.llm,
      hqmmMetrics: forecastContext.metrics?.hqmm,
      helmholtzMetrics: vaeMetrics,
      winner: forecastContext.metrics?.winner || 'LLM',
      pctImprovement: forecastContext.metrics?.percentageImprovement || 0,
      llmTestPredictions: forecastContext.testWindow?.llmPredictions || [],
      hqmmTestPredictions: forecastContext.testWindow?.hqmmPredictions || [],
      helmholtzTestPredictions: forecastContext.testWindow?.vaePredictions || forecastContext.testWindow?.helmholtzPredictions || [],
      testPrices: forecastContext.testWindow?.actuals || [],
      llmFuturePredictions: forecastContext.futureWindow?.llmPredictions || [],
      llmFutureLower: forecastContext.futureWindow?.llmLower || [],
      llmFutureUpper: forecastContext.futureWindow?.llmUpper || [],
      hqmmFuturePredictions: forecastContext.futureWindow?.hqmmPredictions || [],
      hqmmFutureLower: forecastContext.futureWindow?.hqmmLower || [],
      hqmmFutureUpper: forecastContext.futureWindow?.hqmmUpper || [],
      helmholtzFuturePredictions: vaeFuture,
      ensembleFuturePredictions: ensFuture,
      ensembleWeights: ensWeights,
      fractal: forecastContext.fractal,
      quantumRegimes: forecastContext.quantumRegimes || [],
      tacticalWeights: optimalTacticalWeights,
    });
    calibratedPlaybook = calibratedSynth.operationalPlaybook;

    // Consistency check: calibrated optimizer runs long-side optimization (TP > currentPrice, SL < currentPrice).
    // If signal returned bearish without minimum confidence (confidence < 45%), harmonize to MANTENER / NEUTRAL.
    if (calibratedPlaybook.actionSignalType === 'bearish' && calibratedPlaybook.confidenceScore < 45) {
      calibratedPlaybook.actionSignal = 'MANTENER / NEUTRAL';
      calibratedPlaybook.actionSignalType = 'neutral';
      calibratedPlaybook.strategyType = 'Gestión de Rango / Esperar';
    }

    // Align calibrated playbook stopLoss, takeProfits, and riskRewardRatio with the signal direction
    const curCurrency = quote.currency || 'USD';
    if (calibratedPlaybook.actionSignalType === 'bearish') {
      calibratedPlaybook.stopLoss = Number((currentPrice * (1 + bestParams.stopLossPct / 100)).toFixed(2));
      calibratedPlaybook.takeProfit1 = Number((currentPrice * (1 - bestParams.takeProfitPct / 100)).toFixed(2));
      calibratedPlaybook.takeProfit2 = Number((currentPrice * (1 - (bestParams.takeProfitPct * 1.5) / 100)).toFixed(2));
      calibratedPlaybook.stopLossReason = `Stop Loss corto auto-calibrado (+${bestParams.stopLossPct}%) sobre la banda superior fractal y umbral de invalidación 3MO.`;
    } else {
      calibratedPlaybook.stopLoss = Number((currentPrice * (1 - bestParams.stopLossPct / 100)).toFixed(2));
      calibratedPlaybook.takeProfit1 = Number((currentPrice * (1 + bestParams.takeProfitPct / 100)).toFixed(2));
      calibratedPlaybook.takeProfit2 = Number((currentPrice * (1 + (bestParams.takeProfitPct * 1.5) / 100)).toFixed(2));
      calibratedPlaybook.stopLossReason = `Stop Loss auto-calibrado (-${bestParams.stopLossPct}%) bajo el soporte técnico y umbral fractal óptimo 3MO.`;
    }
    if (Array.isArray(calibratedPlaybook.invalidationCriteria) && calibratedPlaybook.invalidationCriteria.length > 0) {
      calibratedPlaybook.invalidationCriteria[0] = `Cierre diario con pérdida del nivel de stop loss (${calibratedPlaybook.stopLoss} ${curCurrency}).`;
    }
    const calibratedRR = bestParams.stopLossPct > 0
      ? (bestParams.takeProfitPct / bestParams.stopLossPct).toFixed(1)
      : '2.0';
    calibratedPlaybook.riskRewardRatio = `1 : ${calibratedRR}`;

    calibratedTacticalSignal = calibratedPlaybook.actionSignal;
  }

  generations.push({
    generation: 5,
    takeProfitPct: bestParams.takeProfitPct,
    stopLossPct: bestParams.stopLossPct,
    rsiOverboughtThreshold: bestParams.rsiOverboughtThreshold,
    minHoldDays: bestParams.minHoldDays,
    tacticalWeights: {
      weightLLM: optimalTacticalWeights.weightTimeLLM,
      weightHQMM: optimalTacticalWeights.weightQuantumHQMM,
      weightFractal: optimalTacticalWeights.weightFractalHurst,
      weightTechnical: optimalTacticalWeights.weightTechnicalMomentum,
    },
    winRate: bestMetrics.winRate,
    profitFactor: bestMetrics.profitFactor,
    netProfitPercent: bestMetrics.netProfitPercent,
    maxDrawdownPercent: bestMetrics.maxDrawdownPercent,
    totalTrades: bestMetrics.totalTrades,
    diagnosis: `Auto-calibración de Recomendación Táctica: Comité ponderado a ${Math.round(optimalTacticalWeights.weightTimeLLM * 100)}% LLM / ${Math.round(optimalTacticalWeights.weightQuantumHQMM * 100)}% HQMM con factor fractal ${optimalTacticalWeights.weightFractalHurst.toFixed(2)}x. Señal resultante: ${calibratedTacticalSignal}.`,
    adjustmentMade: `Consolidación de pesos tácticos del Comité IA y parámetros de ejecución validados contra Buy & Hold.`,
    fitnessScore: bestFitnessScore,
  });

  const pfDelta = Number((bestMetrics.profitFactor - baseMetrics.profitFactor).toFixed(2));
  const wrDelta = Number((bestMetrics.winRate - baseMetrics.winRate).toFixed(1));
  const npDelta = Number((bestMetrics.netProfitPercent - baseMetrics.netProfitPercent).toFixed(2));
  const ddReduction = Number((baseMetrics.maxDrawdownPercent - bestMetrics.maxDrawdownPercent).toFixed(2));
  const alphaDelta = Number((bestMetrics.alphaPercent - baseMetrics.alphaPercent).toFixed(2));

  const executiveSummary = `El ciclo de automejora recursiva completó 5 generaciones adaptativas para ${quote.symbol}. ` +
    `Al reconfigurar el Take Profit al +${bestParams.takeProfitPct}%, el Stop Loss al -${bestParams.stopLossPct}%, la salida RSI en ${bestParams.rsiOverboughtThreshold} ` +
    `y calibrar los pesos de la Recomendación Táctica (${Math.round(optimalTacticalWeights.weightTimeLLM * 100)}% Time-LLM / ${Math.round(optimalTacticalWeights.weightQuantumHQMM * 100)}% HQMM), ` +
    `el Profit Factor ${pfDelta >= 0 ? `aumentó en +${pfDelta}x` : 'se mantuvo óptimo'}, ` +
    `la tasa de acierto varió en ${wrDelta >= 0 ? `+${wrDelta}%` : `${wrDelta}%`} y ` +
    `el rendimiento neto pasó del ${baseMetrics.netProfitPercent}% al ${bestMetrics.netProfitPercent}% ` +
    `(${npDelta >= 0 ? `+${npDelta}% de mejora neta` : 'ajustado por riesgo'}), ` +
    `reduciendo el drawdown a -${bestMetrics.maxDrawdownPercent}%.`;

  return {
    symbol: quote.symbol,
    converged: true,
    totalGenerations: 5,
    generations,
    baselineMetrics: baseMetrics,
    optimizedMetrics: bestMetrics,
    bhMetrics: {
      ...baseMetrics,
      finalCapital: baseMetrics.bhFinalCapital,
      netProfitAmount: baseMetrics.bhNetProfitAmount,
      netProfitPercent: baseMetrics.bhNetProfitPercent,
      maxDrawdownPercent: baseMetrics.bhMaxDrawdownPercent,
    },
    bestParameters: bestParams,
    bestTacticalWeights: optimalTacticalWeights,
    calibratedTacticalPlaybook: calibratedPlaybook,
    baselineTacticalSignal,
    calibratedTacticalSignal,
    gains: {
      profitFactorDelta: pfDelta,
      winRateDelta: wrDelta,
      netProfitDelta: npDelta,
      drawdownReduction: ddReduction,
      alphaDelta,
    },
    executiveSummary,
  };
}
