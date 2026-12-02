import {
  AIModelSynthesis,
  FractalMetrics,
  ModelMetrics,
  PracticalTradingPlaybook,
  QuantumRegimePoint,
  StockQuote,
  TacticalWeights,
  StochasticDivergenceDiagnosis,
  TurtleMetrics,
} from '../types';
import { calculateTurtleMetrics } from './turtleEngine';

interface ModelSynthesisInput {
  symbol: string;
  quote: StockQuote;
  lastClose: number;
  horizon: number;
  llmMetrics: ModelMetrics;
  hqmmMetrics: ModelMetrics;
  helmholtzMetrics?: ModelMetrics;
  winner: 'LLM' | 'HQMM' | 'HELMHOLTZ' | 'VAE' | 'Tie';
  pctImprovement: number;
  llmTestPredictions: number[];
  hqmmTestPredictions: number[];
  helmholtzTestPredictions?: number[];
  testPrices: number[];
  llmFuturePredictions: number[];
  llmFutureLower: number[];
  llmFutureUpper: number[];
  hqmmFuturePredictions: number[];
  hqmmFutureLower: number[];
  hqmmFutureUpper: number[];
  helmholtzFuturePredictions?: number[];
  helmholtzFutureLower?: number[];
  helmholtzFutureUpper?: number[];
  ensembleFuturePredictions?: number[];
  ensembleWeights?: {
    llm: number;
    hqmm: number;
    vae: number;
  };
  freeEnergy?: number;
  surpriseFactor?: number;
  thermodynamicRegime?: string;
  fractal: FractalMetrics;
  quantumRegimes: QuantumRegimePoint[];
  tacticalWeights?: TacticalWeights;
  turtleMetrics?: TurtleMetrics;
}

const safeN = (v: any, d = 0): number => (typeof v === 'number' && !isNaN(v) ? v : d);
const safeFixed = (v: any, digits = 2, d = '0.00'): string => (typeof v === 'number' && !isNaN(v) ? v.toFixed(digits) : d);

/**
 * Deterministic quantitative synthesis engine that generates high-fidelity operational playbooks
 * and cross-model comparison when Gemini API is in fallback or to guarantee instant baseline metrics.
 */
export function buildDeterministicAISynthesis(input: ModelSynthesisInput): AIModelSynthesis {
  const {
    symbol,
    quote,
    lastClose: rawLastClose,
    horizon: rawHorizon,
    llmMetrics,
    hqmmMetrics,
    winner = 'LLM',
    pctImprovement = 0,
    llmFuturePredictions = [],
    hqmmFuturePredictions = [],
    fractal,
    quantumRegimes = [],
  } = input;

  const lastClose = safeN(rawLastClose, safeN(quote?.currentPrice, safeN(quote?.price, 100)));
  const horizon = safeN(rawHorizon, 14);
  const currency = quote?.currency || 'USD';
  const lastRegime = (quantumRegimes && quantumRegimes.length > 0)
    ? quantumRegimes[quantumRegimes.length - 1]
    : {
        bullishProb: 0.5,
        bearishProb: 0.5,
        transitionProb: 0.2,
        vonNeumannEntropy: 0.5,
        dominantRegime: 'Bullish',
      };

  // Tactical Weights Extraction (defaults to balanced committee with Turtle integration)
  const tw = input.tacticalWeights;
  const wLLM = safeN(tw?.weightTimeLLM, 0.5);
  const wHQMM = safeN(tw?.weightQuantumHQMM, 0.5);
  const wTurtle = safeN(tw?.weightTurtleSystem, 0.20);
  const wFractal = safeN(tw?.weightFractalHurst, 1.0);
  const wTechnical = safeN(tw?.weightTechnicalMomentum, 1.0);
  const entropyCutoff = safeN(tw?.entropyThreshold, 0.65);
  const bullThreshold = safeN(tw?.bullishConvictionThreshold, 0.012);
  const bearThreshold = safeN(tw?.bearishDefenseThreshold, -0.010);

  // Calculate Turtle Metrics (Dennis & Eckhardt rules: N = 20-day ATR, Donchian 20/55)
  const turtle = input.turtleMetrics || calculateTurtleMetrics(
    quote?.history || [],
    10000,
    1.0,
    fractal?.hurstExponent,
    quantumRegimes
  );

  // Forecast Trajectories (Tri-Ensemble: Time-LLM + HQMM + VAE Temporal)
  const llmEnd = llmFuturePredictions[llmFuturePredictions.length - 1] ?? lastClose;
  const hqmmEnd = hqmmFuturePredictions[hqmmFuturePredictions.length - 1] ?? lastClose;
  const vaeFuture = input.helmholtzFuturePredictions || [];
  const hasVAE = vaeFuture.length > 0;
  const vaeEnd = hasVAE ? (vaeFuture[vaeFuture.length - 1] ?? lastClose) : lastClose;
  const ensFuture = input.ensembleFuturePredictions || [];
  const hasEnsemble = ensFuture.length > 0;
  const ensEnd = hasEnsemble ? (ensFuture[ensFuture.length - 1] ?? lastClose) : lastClose;

  const llmReturn = lastClose > 0 ? (llmEnd - lastClose) / lastClose : 0;
  const hqmmReturn = lastClose > 0 ? (hqmmEnd - lastClose) / lastClose : 0;
  const vaeReturn = lastClose > 0 ? (vaeEnd - lastClose) / lastClose : 0;
  const ensembleChartReturn = lastClose > 0 ? (ensEnd - lastClose) / lastClose : 0;

  // Weighted consensus return aligned with the chart's Ensemble Ponderado
  let avgReturn = (llmReturn * wLLM) + (hqmmReturn * wHQMM);
  if (hasEnsemble) {
    avgReturn = ensembleChartReturn;
  } else if (hasVAE) {
    const ew = input.ensembleWeights;
    if (ew && (ew.llm + ew.hqmm + ew.vae) > 0) {
      const ewSum = ew.llm + ew.hqmm + ew.vae;
      avgReturn = (llmReturn * (ew.llm / ewSum)) + (hqmmReturn * (ew.hqmm / ewSum)) + (vaeReturn * (ew.vae / ewSum));
    } else {
      const twoSum = Math.max(0.01, wLLM + wHQMM);
      const effWLLM = (wLLM / twoSum) * 0.8;
      const effWHQMM = (wHQMM / twoSum) * 0.8;
      avgReturn = (llmReturn * effWLLM) + (hqmmReturn * effWHQMM) + (vaeReturn * 0.2);
    }
  }

  // Measure direction agreement across active models
  const activeReturns = hasVAE ? [llmReturn, hqmmReturn, vaeReturn] : [llmReturn, hqmmReturn];
  const posCount = activeReturns.filter((r) => r >= 0).length;
  const negCount = activeReturns.length - posCount;
  const sameDirection = posCount === activeReturns.length || negCount === activeReturns.length;
  const returnDiff = Math.max(...activeReturns) - Math.min(...activeReturns);
  const llmHqmmSameDir = (llmReturn >= 0 && hqmmReturn >= 0) || (llmReturn < 0 && hqmmReturn < 0);

  let modelAgreementLevel: 'Alto Consenso' | 'Divergencia Moderada' | 'Conflicto de Modelos' = 'Alto Consenso';
  let agreementScore = 85;

  if (sameDirection && returnDiff < 0.04) {
    modelAgreementLevel = 'Alto Consenso';
    agreementScore = Math.round(92 - returnDiff * 160);
  } else if (sameDirection || (hasVAE && (posCount === 2 || negCount === 2) && llmHqmmSameDir)) {
    modelAgreementLevel = 'Divergencia Moderada';
    agreementScore = Math.round(74 - returnDiff * 110);
  } else if (hasVAE && (posCount === 2 || negCount === 2)) {
    // 2-vs-1 directional split (e.g. Time-LLM & VAE bullish while HQMM bearish)
    modelAgreementLevel = 'Conflicto de Modelos';
    agreementScore = Math.max(32, Math.round(56 - returnDiff * 90));
  } else {
    modelAgreementLevel = 'Conflicto de Modelos';
    agreementScore = Math.max(25, Math.round(50 - returnDiff * 150));
  }
  agreementScore = Math.max(20, Math.min(98, agreementScore));

  // Technical & Macro Context Extraction (1-month momentum & moving averages)
  const historyPrices: number[] = (quote?.history || []).map((h) => h.close);
  const currentPrice = lastClose > 0 ? lastClose : historyPrices[historyPrices.length - 1] || 1;

  let return1Month = 0;
  let isBelowSMA20 = false;
  let isBelowSMA50 = false;
  let rsiValue = quote?.rsi || 50;

  if (historyPrices.length >= 20) {
    const p20 = historyPrices[Math.max(0, historyPrices.length - 20)];
    return1Month = (currentPrice - p20) / p20;
    const sma20 = historyPrices.slice(-20).reduce((a, b) => a + b, 0) / 20;
    isBelowSMA20 = currentPrice < sma20;
  }
  if (historyPrices.length >= 50) {
    const sma50 = historyPrices.slice(-50).reduce((a, b) => a + b, 0) / 50;
    isBelowSMA50 = currentPrice < sma50;
  }

  if (!quote?.rsi && historyPrices.length >= 15) {
    const changes: number[] = [];
    for (let i = historyPrices.length - 14; i < historyPrices.length; i++) {
      changes.push(historyPrices[i] - historyPrices[i - 1]);
    }
    const gains = changes.filter((c) => c > 0).reduce((a, b) => a + b, 0);
    const losses = Math.abs(changes.filter((c) => c < 0).reduce((a, b) => a + b, 0));
    const rs = losses === 0 ? 100 : gains / losses;
    rsiValue = Number((100 - 100 / (1 + rs)).toFixed(1));
  }

  // Determine Directional Accuracies & Calibrated Confidence Score beforehand
  const llmDirAcc = safeN(llmMetrics?.directionalAccuracy, 55);
  const hqmmDirAcc = safeN(hqmmMetrics?.directionalAccuracy, 55);
  const rawModelConf = (llmDirAcc * wLLM) + (hqmmDirAcc * wHQMM);
  const regimeConviction = Math.round(Math.max(lastRegime.bullishProb, lastRegime.bearishProb) * 100);
  const blendedConfidence = Math.round(
    0.40 * rawModelConf +
    0.35 * regimeConviction +
    0.25 * agreementScore
  );
  const weightedConfidence = Math.max(45, Math.min(95, blendedConfidence));

  // Determine Operational Signal based on combined returns, Hurst regime, Quantum Regime, and Macro/Monthly context
  let actionSignal: PracticalTradingPlaybook['actionSignal'] = 'MANTENER / NEUTRAL';
  let actionSignalType: PracticalTradingPlaybook['actionSignalType'] = 'neutral';
  let strategyType: PracticalTradingPlaybook['strategyType'] = 'Gestión de Rango / Esperar';

  const hurstExp = safeN(fractal?.hurstExponent, 0.5);
  const fractalDim = safeN(fractal?.fractalDimension, 1.4);
  const volExp = safeN(fractal?.volatilityScalingExponent, hurstExp);
  const fractalRegime = fractal?.regime || 'Random Walk';

  const isHurstPersistent = hurstExp > (0.50 + 0.02 / Math.max(0.3, wFractal));
  const isHurstAntiPersistent = hurstExp < (0.50 - 0.02 / Math.max(0.3, wFractal));

  const bullProb = safeN(lastRegime.bullishProb, 0.5);
  const bearProb = safeN(lastRegime.bearishProb, 0.5);
  const dominantRegime = lastRegime.dominantRegime;

  // Identify Bearish vs Bullish Market Reality modulated by Technical and Fractal weights
  // Requires solid regime conviction instead of 50/50 noise
  const isBearishTrend =
    (dominantRegime === 'Bearish' && bearProb >= (0.54 / Math.max(0.3, wTechnical))) ||
    bearProb >= (0.58 / Math.max(0.3, wTechnical)) ||
    (return1Month < (-0.035 / Math.max(0.3, wTechnical)) && isBelowSMA20 && isBelowSMA50) ||
    (avgReturn < bearThreshold && isBelowSMA20 && bearProb > 0.52);

  const isBullishTrend =
    !isBearishTrend &&
    dominantRegime === 'Bullish' &&
    bullProb >= (0.50 / Math.max(0.3, wTechnical)) &&
    avgReturn > bullThreshold &&
    (!isBelowSMA20 || return1Month > 0);

  const isEnsembleMateriallyBullish = avgReturn > 0.010;

  if (isBearishTrend) {
    // In a bearish regime/month, NEVER issue blanket BUY recommendations.
    // Equally, if the forward Tri-Ensemble (chart projection) is materially bullish (> +1.0%),
    // NEVER issue VENTA / COBERTURA directly into a projected rally; reflect the conflict via REVERSIÓN or MANTENER / NEUTRAL.
    if (rsiValue < 35 && isHurstAntiPersistent) {
      actionSignal = 'REVERSIÓN A LA MEDIA';
      actionSignalType = 'reversion';
      strategyType = 'Mean-Reversion (Reversión a la Media)';
    } else if (isEnsembleMateriallyBullish) {
      actionSignal = 'MANTENER / NEUTRAL';
      actionSignalType = 'neutral';
      strategyType = 'Gestión de Rango / Esperar';
    } else if (
      weightedConfidence >= 48 &&
      avgReturn <= 0.005 &&
      (avgReturn < -0.015 || bearProb >= 0.56 || (isHurstPersistent && return1Month < -0.03))
    ) {
      actionSignal = 'VENTA / COBERTURA';
      actionSignalType = 'bearish';
      strategyType = 'Trend-Following (Seguimiento de Tendencia)';
    } else {
      actionSignal = 'MANTENER / NEUTRAL';
      actionSignalType = 'neutral';
      strategyType = 'Gestión de Rango / Esperar';
    }
  } else if (isBullishTrend) {
    if (avgReturn > 0.025 && bullProb >= 0.55 && isHurstPersistent && !isBelowSMA20 && weightedConfidence >= 50) {
      actionSignal = 'COMPRA FUERTE (BULLISH)';
      actionSignalType = 'bullish';
      strategyType = 'Trend-Following (Seguimiento de Tendencia)';
    } else if (avgReturn > 0.012 && bullProb >= 0.48 && rsiValue < 70 && weightedConfidence >= 45) {
      actionSignal = 'COMPRA TÁCTICA';
      actionSignalType = 'bullish';
      strategyType = isHurstAntiPersistent
        ? 'Mean-Reversion (Reversión a la Media)'
        : 'Breakout de Consolidación';
    } else {
      actionSignal = 'MANTENER / NEUTRAL';
      actionSignalType = 'neutral';
      strategyType = 'Gestión de Rango / Esperar';
    }
  } else {
    // Neutral / Lateral / Volatile transition
    if (weightedConfidence >= 50 && avgReturn < -0.020 && bearProb > 0.55 && isBelowSMA20) {
      actionSignal = 'VENTA / COBERTURA';
      actionSignalType = 'bearish';
      strategyType = 'Trend-Following (Seguimiento de Tendencia)';
    } else if (weightedConfidence >= 45 && avgReturn > 0.018 && bullProb > 0.50 && !isBelowSMA20) {
      actionSignal = 'COMPRA TÁCTICA';
      actionSignalType = 'bullish';
      strategyType = 'Breakout de Consolidación';
    } else if (rsiValue < 35 && isHurstAntiPersistent) {
      actionSignal = 'REVERSIÓN A LA MEDIA';
      actionSignalType = 'reversion';
      strategyType = 'Mean-Reversion (Reversión a la Media)';
    } else {
      actionSignal = 'MANTENER / NEUTRAL';
      actionSignalType = 'neutral';
      strategyType = 'Gestión de Rango / Esperar';
    }
  }

  // Calculate Precision Entry Zone, Stop Loss & Take Profits
  const volatilityBand = lastClose * (0.015 + (volExp - 0.5) * 0.02);
  const entryMin = Number((lastClose - volatilityBand * 0.4).toFixed(2));
  const entryMax = Number((lastClose + volatilityBand * 0.4).toFixed(2));

  let stopLoss = 0;
  let stopLossReason = '';
  let takeProfit1 = 0;
  let takeProfit2 = 0;

  if (actionSignalType === 'bullish') {
    stopLoss = Number((lastClose - volatilityBand * 1.5).toFixed(2));
    stopLossReason = `Bajo el umbral de difusión fractal τ^${safeFixed(hurstExp, 3)} y soporte técnico del modelo.`;
    const minBullTarget = lastClose + (lastClose - stopLoss) * 1.35;
    const consensusBullTarget = lastClose * (1 + Math.max(0.018, avgReturn));
    const conservativeBullTarget = Math.min(llmEnd, hqmmEnd);
    takeProfit1 = Number(
      Math.max(
        minBullTarget,
        consensusBullTarget,
        conservativeBullTarget > lastClose ? conservativeBullTarget : minBullTarget
      ).toFixed(2)
    );
    takeProfit2 = Number(Math.max(takeProfit1 * 1.025, Math.max(llmEnd, hqmmEnd)).toFixed(2));
  } else if (actionSignalType === 'bearish') {
    stopLoss = Number((lastClose + volatilityBand * 1.5).toFixed(2));
    stopLossReason = `Sobre la banda de resistencia fractal y límite superior de coherencia cuántica.`;
    const minBearTarget = lastClose - (stopLoss - lastClose) * 1.35;
    const consensusBearTarget = lastClose * (1 + Math.min(-0.018, avgReturn));
    const conservativeBearTarget = Math.max(llmEnd, hqmmEnd);
    takeProfit1 = Number(
      Math.min(
        minBearTarget,
        consensusBearTarget,
        conservativeBearTarget < lastClose ? conservativeBearTarget : minBearTarget
      ).toFixed(2)
    );
    takeProfit2 = Number(Math.min(takeProfit1 * 0.975, Math.min(llmEnd, hqmmEnd)).toFixed(2));
  } else {
    // Range / Reversion
    stopLoss = Number((lastClose - volatilityBand * 1.2).toFixed(2));
    stopLossReason = `Límite de ruptura de rango estocástico (pérdida de reversión a la media).`;
    takeProfit1 = Number((lastClose + volatilityBand * 1.5).toFixed(2));
    takeProfit2 = Number((lastClose + volatilityBand * 2.2).toFixed(2));
  }

  const riskDistance = Math.abs(lastClose - stopLoss);
  const rewardDistance = Math.abs(takeProfit1 - lastClose);
  const rr = riskDistance > 0 ? (rewardDistance / riskDistance).toFixed(1) : '2.0';
  const riskRewardRatio = `1 : ${rr}`;

  // Position Sizing based on Agreement & Von Neumann Entropy with calibrated threshold
  let positionSizing: PracticalTradingPlaybook['positionSizing'] = '50-70% (Exposición Moderada)';
  let sizingReason = '';

  const LOG2_3 = Math.log2(3);
  const entropyBits = safeN(lastRegime.vonNeumannEntropy, 0.5 * LOG2_3);
  const entropyNorm = Number(Math.min(1, Math.max(0, entropyBits / LOG2_3)).toFixed(3));
  const isSuperpositionActive = entropyNorm > entropyCutoff;
  const hasModelConflict = modelAgreementLevel === 'Conflicto de Modelos';
  const stochasticDistance = Number((entropyNorm - entropyCutoff).toFixed(3));

  let divergenceType: StochasticDivergenceDiagnosis['divergenceType'] = 'Convergencia Coherente';
  let stochasticComparison = '';
  let contextualInterpretation = '';

  if (hasModelConflict && isSuperpositionActive) {
    divergenceType = 'Divergencia Dual Extrema';
    stochasticComparison = `Conflicto de Modelos + Superposición Estocástica: S_norm = ${safeFixed(entropyNorm, 2)} (${safeFixed(entropyBits, 2)} bits) > ${entropyCutoff.toFixed(2)}`;
    contextualInterpretation = `Divergencia crítica: existe desacuerdo en la trayectoria proyectada entre Time-LLM y HQMM y, simultáneamente, la entropía normalizada de la matriz cuántica de densidad ρ(t) supera el umbral estocástico crítico (${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits > ${entropyCutoff.toFixed(2)}), denotando decoherencia cuántica y máxima indeterminación.`;
  } else if (hasModelConflict) {
    divergenceType = 'Divergencia Ortogonal de Modelos (Baja Entropía)';
    stochasticComparison = `Divergencia de Modelos en Régimen Ordenado: S_norm = ${safeFixed(entropyNorm, 2)} (${safeFixed(entropyBits, 2)} bits) vs. Umbral Crítico S* = ${entropyCutoff.toFixed(2)}`;
    contextualInterpretation = `Divergencia Ortogonal de Modelos: La baja entropía normalizada de Von Neumann (S_norm = ${safeFixed(entropyNorm, 2)} ≤ ${entropyCutoff.toFixed(2)}, ${safeFixed(entropyBits, 2)} bits) valida que el mercado NO está en ruido estocástico aleatorio, sino en un estado puro con dirección definida. La discrepancia entre Time-LLM y HQMM obedece a una bifurcación analítica estructural en el horizonte temporal, lo que prescribe prudencia y contención del riesgo táctico.`;
  } else if (isSuperpositionActive) {
    divergenceType = 'Superposición Estocástica Crítica (Alta Entropía)';
    stochasticComparison = `Superposición Estocástica: S_norm = ${safeFixed(entropyNorm, 2)} (${safeFixed(entropyBits, 2)} bits) > ${entropyCutoff.toFixed(2)}`;
    contextualInterpretation = `Superposición estocástica activa: Aunque los modelos no presentan conflicto polarizado, la entropía cuántica normalizada de Von Neumann rebasa el umbral crítico (${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits > ${entropyCutoff.toFixed(2)}), advirtiendo dispersión de amplitudes de probabilidad y elevado riesgo de falsos breakouts.`;
  } else {
    divergenceType = 'Convergencia Coherente';
    stochasticComparison = `Convergencia Coherente: S_norm = ${safeFixed(entropyNorm, 2)} (${safeFixed(entropyBits, 2)} bits) ≤ ${entropyCutoff.toFixed(2)}`;
    contextualInterpretation = `Convergencia y coherencia cuántica: Fuerte alineación entre modelos predictivos en un entorno de baja entropía estocástica (S_norm = ${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits), confirmando estabilidad de régimen.`;
  }

  const stochasticDivergenceDiagnosis: StochasticDivergenceDiagnosis = {
    currentEntropy: entropyNorm,
    entropyThreshold: entropyCutoff,
    isSuperpositionActive,
    hasModelConflict,
    divergenceType,
    stochasticComparison,
    contextualInterpretation,
    stochasticDistance,
  };

  if (modelAgreementLevel === 'Alto Consenso' && entropyNorm < (entropyCutoff - 0.10) && winner !== 'Tie') {
    positionSizing = '100% (Posición Estándar)';
    sizingReason = `Convergencia alta entre Time-LLM (${Math.round(wLLM * 100)}%) y HQMM (${Math.round(wHQMM * 100)}%) con baja entropía cuántica normalizada (${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits frente al umbral crítico ${entropyCutoff.toFixed(2)}), confirmando un régimen puro y reduciendo el riesgo de dispersión.`;
  } else if (modelAgreementLevel === 'Conflicto de Modelos' || entropyNorm > entropyCutoff) {
    positionSizing = '25-30% (Exposición Táctica Reducida)';
    if (modelAgreementLevel === 'Conflicto de Modelos' && entropyNorm > entropyCutoff) {
      sizingReason = `Divergencia Dual Crítica: Desacuerdo de modelos y régimen de alta superposición estocástica (S_norm = ${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits > ${entropyCutoff.toFixed(2)}). Se recomienda prudencia máxima o esperar confirmación.`;
    } else if (modelAgreementLevel === 'Conflicto de Modelos') {
      sizingReason = `Divergencia Ortogonal de Modelos: Desacuerdo predictivo Time-LLM vs. HQMM evaluado frente al umbral estocástico (S_norm = ${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits vs. S* = ${entropyCutoff.toFixed(2)}). Al ser S_norm ≤ ${entropyCutoff.toFixed(2)}, el sistema diagnostica estados puros pero con trayectorias bifurcadas; se aconseja prudencia y exposición reducida.`;
    } else {
      sizingReason = `Régimen de alta superposición estocástica y dispersión cuántica (S_norm = ${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits > ${entropyCutoff.toFixed(2)}). A pesar del consenso de modelos, la elevada entropía exige cautela táctica.`;
    }
  } else {
    positionSizing = '50-70% (Exposición Moderada)';
    sizingReason = `Consenso moderado (${agreementScore}%) con control de riesgo fractal (S_norm = ${safeFixed(entropyNorm, 2)} / ${safeFixed(entropyBits, 2)} bits frente a umbral ${entropyCutoff.toFixed(2)}). Exposición calculada para absorber fluctuaciones intermedias.`;
  }

  // Turtle Unit Position Sizing (Dennis & Eckhardt rules: 1 Unit = (Capital * 1% Risk) / N)
  let maxTurtleUnits = 2;
  if (positionSizing === '100% (Posición Estándar)') {
    maxTurtleUnits = 4; // Max allowed by Turtle rules with +0.5N pyramiding (4% account risk limit)
  } else if (positionSizing === '50-70% (Exposición Moderada)') {
    maxTurtleUnits = 2; // Moderate 2 units (2% account risk limit)
  } else if (positionSizing === '25-30% (Exposición Táctica Reducida)') {
    maxTurtleUnits = 1; // Defensive 1 unit (1% account risk limit)
  } else {
    maxTurtleUnits = 0;
  }

  // Check if position should be short (bearish committee or short breakout)
  const isBearishTurtle = actionSignalType === 'bearish' ||
    turtle.breakoutS1Status === 'SHORT_BREAKOUT' ||
    turtle.breakoutS2Status === 'SHORT_BREAKOUT';

  const turtleStopLoss = isBearishTurtle ? turtle.initialStopLossShort : turtle.initialStopLossLong;
  const turtleStopLossPct = lastClose > 0 ? Number(((Math.abs(lastClose - turtleStopLoss) / lastClose) * 100).toFixed(2)) : 0;
  const activePyramidSteps = isBearishTurtle
    ? (turtle.pyramidStepsShort && turtle.pyramidStepsShort.length > 0 ? turtle.pyramidStepsShort : turtle.pyramidStepsLong)
    : turtle.pyramidStepsLong;

  // Enrich sizing reason with Dennis & Eckhardt N volatility unit breakdown
  sizingReason += ` [Regla Tortugas: N = ${currency} ${turtle.n.toFixed(2)} (${turtle.nPct.toFixed(2)}% ATR20) → 1 Unidad = ${turtle.suggestedUnitShares} acc. (riesgo $${turtle.unitRiskAmount.toFixed(0)}), máx. ${maxTurtleUnits} Unidades (Stop 2N ${isBearishTurtle ? 'Corto' : 'Largo'}: ${turtleStopLoss.toFixed(2)} ${currency})]`;

  // Build Turtle Integration Object
  const turtleIntegration = {
    n: turtle.n,
    nPct: turtle.nPct,
    breakoutS1Status: turtle.breakoutS1Status,
    breakoutS2Status: turtle.breakoutS2Status,
    hybridSignal: turtle.hybridSignal,
    hybridReason: turtle.hybridReason,
    stopLoss2N: turtleStopLoss,
    stopLoss2NPct: turtleStopLossPct,
    suggestedUnitShares: turtle.suggestedUnitShares,
    suggestedUnitValue: turtle.suggestedUnitValue,
    unitRiskAmount: turtle.unitRiskAmount,
    maxUnitsRecommended: maxTurtleUnits,
    maxAccountRiskPct: maxTurtleUnits * 1.0,
    pyramidSteps: activePyramidSteps,
    channel20High: turtle.donchian20High,
    channel20Low: turtle.donchian20Low,
    channel55High: turtle.donchian55High,
    channel55Low: turtle.donchian55Low,
    distanceTo20HighPct: turtle.distanceTo20HighPct,
    distanceTo20LowPct: turtle.distanceTo20LowPct,
    alignmentWithCommittee: (actionSignalType === 'bullish' && turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA') ||
                            (actionSignalType === 'bearish' && turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA')
                              ? ('ALINEADA_CON_COMITE' as const)
                              : turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                              ? ('CONTRARIA_O_FILTRADA' as const)
                              : ('NEUTRAL_EN_RANGO' as const),
    tacticalVerdict: turtle.hybridReason,
  };

  const llmMse = safeN(llmMetrics?.mse, 1.0);
  const hqmmMse = safeN(hqmmMetrics?.mse, 1.0);

  const calibratedWeightsObj: TacticalWeights = {
    weightTimeLLM: Number(wLLM.toFixed(2)),
    weightQuantumHQMM: Number(wHQMM.toFixed(2)),
    weightTurtleSystem: Number(wTurtle.toFixed(2)),
    weightFractalHurst: Number(wFractal.toFixed(2)),
    weightTechnicalMomentum: Number(wTechnical.toFixed(2)),
    entropyThreshold: Number(entropyCutoff.toFixed(2)),
    bullishConvictionThreshold: Number(bullThreshold.toFixed(3)),
    bearishDefenseThreshold: Number(bearThreshold.toFixed(3)),
    isCalibrated: Boolean(tw?.isCalibrated),
    calibrationReason: tw?.calibrationReason || (tw?.isCalibrated
      ? `Pesos auto-calibrados recursivamente: ${Math.round(wLLM * 100)}% LLM / ${Math.round(wHQMM * 100)}% HQMM / ${Math.round(wTurtle * 100)}% Tortugas con factor fractal ${wFractal.toFixed(2)}x.`
      : `Ponderación del Comité Táctico (50% LLM, 50% HQMM, 20% Tortugas, 1.0x filtros técnicos).`),
    turtleSignalSummary: `Sistema Tortugas: S1 ${turtle.breakoutS1Status === 'LONG_BREAKOUT' ? 'Ruptura Alcista 20d' : turtle.breakoutS1Status === 'SHORT_BREAKOUT' ? 'Ruptura Bajista 20d' : 'En Canal'} / S2 ${turtle.breakoutS2Status === 'LONG_BREAKOUT' ? 'Ruptura Alcista 55d' : turtle.breakoutS2Status === 'SHORT_BREAKOUT' ? 'Ruptura Bajista 55d' : 'En Canal'} · Señal: ${turtle.hybridSignal} · N=${turtle.n.toFixed(2)} (${turtle.nPct.toFixed(1)}%)`,
  };

  const operationalPlaybook: PracticalTradingPlaybook = {
    actionSignal,
    actionSignalType,
    confidenceScore: Math.max(35, Math.min(96, weightedConfidence)),
    timeHorizonDays: horizon,
    entryZone: { min: entryMin, max: entryMax },
    stopLoss,
    stopLossReason,
    takeProfit1,
    takeProfit2,
    riskRewardRatio,
    strategyType,
    positionSizing,
    sizingReason,
    tacticalWeights: calibratedWeightsObj,
    stochasticDivergenceDiagnosis,
    turtleIntegration,
    invalidationCriteria: [
      `Cierre diario con pérdida del nivel de stop loss (${stopLoss} ${currency}).`,
      `Aumento de la entropía cuántica normalizada por encima de ${Math.min(0.85, entropyCutoff + 0.15).toFixed(2)} (${(Math.min(0.85, entropyCutoff + 0.15) * LOG2_3).toFixed(2)} bits) indicando caos estocástico.`,
      `Ruptura contraria del régimen fractal: pérdida de la autocorrelación de Hurst calculada.`,
    ],
    confirmationTriggers: [
      `Superación con volumen del nivel ${actionSignalType === 'bullish' ? entryMax : entryMin} ${currency}.`,
      `Coherencia en la dirección del modelo dominante (${wLLM >= wHQMM ? 'Time-LLM' : 'HQMM'}) durante las primeras 48h hábiles.`,
      `Mantenimiento de la probabilidad del régimen dominante por encima del 55%.`,
    ],
  };

  const isRegimeVsEnsembleConflict = isBearishTrend && isEnsembleMateriallyBullish && actionSignalType === 'neutral';
  const ensemblePctStr = `${avgReturn >= 0 ? '+' : ''}${(avgReturn * 100).toFixed(2)}%`;

  const executiveSummary = isRegimeVsEnsembleConflict
    ? `Evaluación conjunta en ${symbol}: El Tri-Ensemble ponderado proyecta un rebote hacia ${safeFixed(hasEnsemble ? ensEnd : lastClose * (1 + avgReturn), 2)} ${currency} (${ensemblePctStr} a ${horizon}d), impulsado por ${llmReturn > 0 ? 'Time-LLM' : 'VAE Temporal'}, pero el régimen cuántico HQMM (${Math.round(bearProb * 100)}% bajista) y las medias móviles siguen presionadas tras las caídas recientes. Ante este conflicto estructural (${modelAgreementLevel.toLowerCase()}, convergencia ${agreementScore}%), el Comité adopta MANTENER / NEUTRAL a la espera de confirmación sobre la SMA20.`
    : `Evaluación conjunta de modelos en ${symbol}: Time-LLM (backtest MSE: ${safeFixed(llmMse, 4)}, DirAcc: ${llmDirAcc}%) y Quantum HQMM (MSE: ${safeFixed(hqmmMse, 4)}, DirAcc: ${hqmmDirAcc}%) muestran un estado de ${modelAgreementLevel.toLowerCase()} con una puntuación de convergencia del ${agreementScore}%. El marco fractal de Mandelbrot calibra un exponente de Hurst H = ${safeFixed(hurstExp, 3)} (${fractalRegime}), lo que ${isHurstPersistent ? 'favorece estrategias de continuidad direccional' : isHurstAntiPersistent ? 'sugiere aprovechar retrocesos hacia la media' : 'aconseja una estricta delimitación de riesgos por paseo aleatorio'}.`;

  const performanceComparisonReasoning = winner === 'LLM'
    ? `Time-LLM superó a Quantum HQMM con una reducción de error del ${pctImprovement}% en la ventana de test. La red neuronal profunda capturó con mayor eficacia el momentum temporal y la estructura autoregresiva de las cotizaciones, mientras que HQMM experimentó un ligero sobre-suavizado en los cambios bruscos de fase.`
    : winner === 'HQMM'
    ? `Quantum HQMM aventajó a Time-LLM con una mejora del ${pctImprovement}% en MSE. La modulación de matrices de densidad cuánticas permitió absorber mejor las transiciones de volatilidad sin sobre-ajuste, reconociendo el régimen subyacente con precisión superior.`
    : `Empate técnico entre Time-LLM y Quantum HQMM: ambos capturan la trayectoria con métricas de error muy similares en la ventana de validación fuera de muestra.`;

  const compVerdict = fractal?.modelComparison?.comparativeVerdict || 'Validación de estructura fractal completada.';
  const fractalCrossValidation = `La serie exhibe dimensión fractal D = ${safeFixed(fractalDim, 3)} y memoria de escala τ^${safeFixed(volExp, 3)}. ${compVerdict}`;

  const modelReliabilityVerdict = isRegimeVsEnsembleConflict
    ? `Conflicto régimen-proyección en ${symbol}: aunque el Ensemble ponderado anticipa recuperación (${ensemblePctStr}), HQMM mantiene régimen bajista (${Math.round(bearProb * 100)}%). Se evita emitir VENTA / COBERTURA contra el vector del Ensemble y se recomienda esperar confirmación técnica antes de abrir largos.`
    : winner === 'LLM'
    ? `Para la operativa actual en ${symbol}, se aconseja priorizar los objetivos direccionales de Time-LLM como eje principal de la tesis (mayor precisión empírica en el backtest), utilizando las probabilidades de régimen de HQMM y la entropía de Von Neumann como filtro de seguridad contra falsas rupturas.`
    : `Se recomienda utilizar la trayectoria de Quantum HQMM como referencia cuantitativa principal para niveles de pivote y dispersión (menor error histórico reciente), complementando con los catalizadores contextuales provistos por Time-LLM.`;

  const rawBullScen = Math.max(5, safeN(lastRegime.bullishProb, 0.4) * 100);
  const rawBearScen = Math.max(5, safeN(lastRegime.bearishProb, 0.3) * 100);
  const rawTransScen = Math.max(15, safeN(lastRegime.transitionProb, 0.3) * 100);
  const scenProbSum = rawBullScen + rawBearScen + rawTransScen || 100;
  let bullProbInt = Math.round((rawBullScen / scenProbSum) * 100);
  let bearProbInt = Math.round((rawBearScen / scenProbSum) * 100);
  let baseProbInt = 100 - bullProbInt - bearProbInt;
  if (baseProbInt < 10) {
    const deficit = 10 - baseProbInt;
    baseProbInt = 10;
    if (bullProbInt >= bearProbInt) bullProbInt -= deficit;
    else bearProbInt -= deficit;
  }

  const maxModelTarget = hasVAE ? Math.max(llmEnd, hqmmEnd, vaeEnd) : Math.max(llmEnd, hqmmEnd);
  const minModelTarget = hasVAE ? Math.min(llmEnd, hqmmEnd, vaeEnd) : Math.min(llmEnd, hqmmEnd);
  const bullTargetScen = Number(Math.max(maxModelTarget, lastClose * 1.04, actionSignalType === 'bullish' ? takeProfit2 : lastClose * 1.04).toFixed(2));
  const bearTargetScen = Number(Math.min(minModelTarget, lastClose * 0.96, actionSignalType === 'bearish' ? takeProfit2 : lastClose * 0.96).toFixed(2));
  const baseTargetScen = Number(
    (actionSignalType === 'bullish' || actionSignalType === 'bearish'
      ? takeProfit1
      : lastClose * (1 + avgReturn)
    ).toFixed(2)
  );

  return {
    executiveSummary,
    modelAgreementLevel,
    agreementScore,
    llmStrengthsWeaknesses: {
      strengths: 'Capacidad sobresaliente para capturar patrones de momentum, inercias autoregresivas multiescala e incorporar el contexto macro/sectorial en las bandas de confianza.',
      weaknesses: 'Sensibilidad a cambios de régimen abruptos sin volumen suficiente; tendencia a extrapolar tendencias en activos de alta alternancia estocástica.',
    },
    hqmmStrengthsWeaknesses: {
      strengths: 'Riguroso filtrado de ruido mediante estados cuánticos entrelazados; cuantificación formal de la incertidumbre a través de la entropía de Von Neumann.',
      weaknesses: 'Riesgo de sobre-suavizado en rupturas violentas impulsadas por noticias discretas o catalizadores fundamentales extraordinarios.',
    },
    helmholtzStrengthsWeaknesses: {
      strengths: 'Inferencia variacional continua con regularización ELBO y reparameterization trick; modelado probabilístico de la incertidumbre epistémica y detección de anomalías latentes mediante divergencia KL.',
      weaknesses: 'Sensibilidad al hiperparámetro beta si no se aplica annealing adecuado; riesgo de suavizado si el prior gaussiano domina excesivamente la función de pérdida.',
    },
    performanceComparisonReasoning,
    fractalCrossValidation,
    operationalPlaybook,
    modelReliabilityVerdict,
    scenarioAnalysis: {
      bullishScenario: {
        probability: bullProbInt,
        target: bullTargetScen,
        catalyst: 'Consolidación sobre soportes clave y absorción institucional con expansión del régimen de persistencia.',
      },
      bearishScenario: {
        probability: bearProbInt,
        target: bearTargetScen,
        riskFactor: 'Pérdida de la media móvil base e incremento súbito en la tasa de transición de estados hacia fase bajista.',
      },
      baseCase: {
        probability: baseProbInt,
        target: baseTargetScen,
        description: `Evolución dentro de las bandas de Mandelbrot convergiendo hacia el objetivo central estimado en ${baseTargetScen} ${currency}.`,
      },
    },
  };
}

/**
 * Builds the AI prompt and JSON schema specifically dedicated to cross-model synthesis and operational execution.
 */
export function buildAISynthesisPrompt(input: ModelSynthesisInput): string {
  const {
    symbol,
    quote,
    lastClose: rawLastClose,
    horizon: rawHorizon,
    llmMetrics,
    hqmmMetrics,
    winner = 'LLM',
    pctImprovement = 0,
    llmFuturePredictions = [],
    hqmmFuturePredictions = [],
    fractal,
    quantumRegimes = [],
  } = input;

  const lastClose = safeN(rawLastClose, safeN(quote?.currentPrice, safeN(quote?.price, 100)));
  const horizon = safeN(rawHorizon, 14);
  const lastRegime = (quantumRegimes && quantumRegimes.length > 0)
    ? quantumRegimes[quantumRegimes.length - 1]
    : {
        bullishProb: 0.5,
        bearishProb: 0.5,
        transitionProb: 0.2,
        vonNeumannEntropy: 0.5,
        dominantRegime: 'Bullish',
      };

  const llmFinal = llmFuturePredictions[llmFuturePredictions.length - 1] ?? lastClose;
  const hqmmFinal = hqmmFuturePredictions[hqmmFuturePredictions.length - 1] ?? lastClose;
  const helmholtzFinal = input.helmholtzFuturePredictions && input.helmholtzFuturePredictions.length > 0
    ? input.helmholtzFuturePredictions[input.helmholtzFuturePredictions.length - 1]
    : lastClose;
  const ensembleFinal = input.ensembleFuturePredictions && input.ensembleFuturePredictions.length > 0
    ? input.ensembleFuturePredictions[input.ensembleFuturePredictions.length - 1]
    : Number(((llmFinal + hqmmFinal + helmholtzFinal) / 3).toFixed(2));

  const llmPctChange = lastClose > 0 ? (((llmFinal - lastClose) / lastClose) * 100).toFixed(2) : '0.00';
  const hqmmPctChange = lastClose > 0 ? (((hqmmFinal - lastClose) / lastClose) * 100).toFixed(2) : '0.00';
  const helmholtzPctChange = lastClose > 0 ? (((helmholtzFinal - lastClose) / lastClose) * 100).toFixed(2) : '0.00';
  const ensemblePctChange = lastClose > 0 ? (((ensembleFinal - lastClose) / lastClose) * 100).toFixed(2) : '0.00';

  const llmHurst = safeN(fractal?.modelComparison?.llmHurst, 0.5);
  const hqmmHurst = safeN(fractal?.modelComparison?.hqmmHurst, 0.5);
  const helmholtzHurst = safeN(fractal?.modelComparison?.helmholtzHurst, 0.5);
  const llmFidelity = safeN(fractal?.modelComparison?.llmFidelityScore, 80);
  const hqmmFidelity = safeN(fractal?.modelComparison?.hqmmFidelityScore, 80);
  const helmholtzFidelity = safeN(fractal?.modelComparison?.helmholtzFidelityScore, 80);
  const fractalWinner = fractal?.modelComparison?.fractalWinner || winner;
  const comparativeVerdict = fractal?.modelComparison?.comparativeVerdict || 'Estructura fractal consistente.';

  return `You are a Senior Quantitative Portfolio Manager and AI Trading Strategist.
Perform an exhaustive comparative analysis across THREE distinct advanced machine learning models evaluated on ${symbol} (${quote?.name || symbol}), currency ${quote?.currency || 'USD'}:

=== MODEL 1: Time-LLM (Gemini Neural Autoregressive Model) ===
- Holdout Backtest MSE: ${safeN(llmMetrics?.mse, 0)}
- RMSE: ${safeN(llmMetrics?.rmse, 0)}, MAE: ${safeN(llmMetrics?.mae, 0)}, MAPE: ${safeN(llmMetrics?.mape, 0)}%
- Directional Accuracy: ${safeN(llmMetrics?.directionalAccuracy, 50)}%
- ${horizon}-day Future Target: ${llmFinal} (${llmPctChange}%)
- Fractal Hurst Fidelity: ${llmFidelity}% (H = ${llmHurst})

=== MODEL 2: Quantum HQMM (Hidden Quantum Markov Model) ===
- Holdout Backtest MSE: ${safeN(hqmmMetrics?.mse, 0)}
- RMSE: ${safeN(hqmmMetrics?.rmse, 0)}, MAE: ${safeN(hqmmMetrics?.mae, 0)}, MAPE: ${safeN(hqmmMetrics?.mape, 0)}%
- Directional Accuracy: ${safeN(hqmmMetrics?.directionalAccuracy, 50)}%
- ${horizon}-day Future Target: ${hqmmFinal} (${hqmmPctChange}%)
- Fractal Hurst Fidelity: ${hqmmFidelity}% (H = ${hqmmHurst})
- Quantum Regime State: Bullish ${(safeN(lastRegime.bullishProb, 0.5) * 100).toFixed(1)}%, Bearish ${(safeN(lastRegime.bearishProb, 0.5) * 100).toFixed(1)}%, Von Neumann Entropy: ${safeFixed(lastRegime.vonNeumannEntropy, 3)}

=== MODEL 3: Autoencoder Variacional Temporal (Temporal VAE con Regularización ELBO) ===
- Holdout Backtest MSE: ${safeN(input.helmholtzMetrics?.mse, safeN(hqmmMetrics?.mse, 0))}
- RMSE: ${safeN(input.helmholtzMetrics?.rmse, safeN(hqmmMetrics?.rmse, 0))}, Directional Accuracy: ${safeN(input.helmholtzMetrics?.directionalAccuracy, 55)}%
- ${horizon}-day Future Target: ${helmholtzFinal} (${helmholtzPctChange}%)
- Fractal Hurst Fidelity: ${helmholtzFidelity}% (H = ${helmholtzHurst})
- Variational ELBO State: Reconstruction Loss = ${safeFixed(input.freeEnergy, 4)}, Latent Anomaly Factor: ${safeFixed(input.surpriseFactor, 2)} (${input.thermodynamicRegime || 'Manifold Estable'})

=== TRI-ENSEMBLE PONDERADO (CHART MoE PROJECTION) ===
- ${horizon}-day Ensemble Target: ${ensembleFinal} (${ensemblePctChange}%)

=== BACKTEST WINNER ===
Winner: ${winner} with a ${pctImprovement}% advantage in Mean Squared Error.
Fractal Winner: ${fractalWinner} (${comparativeVerdict})

=== MANDELBROT FRACTAL BENCHMARK ===
Empirical Hurst H: ${safeN(fractal?.hurstExponent, 0.5)} (${fractal?.regime || 'Random Walk'}). Dimension D: ${safeN(fractal?.fractalDimension, 1.4)}.

=== YOUR MISSION ===
1. Cross-Model Triangulation: Compare the behavior, strengths, and weaknesses of Time-LLM vs Quantum HQMM vs VAE Temporal. Explain why the winning model outperformed in this specific regime.
2. Degree of Model Agreement: Assess whether the three models are in high consensus, 2-to-1 divergence, or direct conflict.
3. PRACTICAL OPERATIONAL CONCLUSIONS & TRADING PLAYBOOK:
   Provide an exact, actionable quantitative playbook for a trader:
   - Specific Action Signal: one of 'COMPRA FUERTE (BULLISH)', 'COMPRA TÁCTICA', 'MANTENER / NEUTRAL', 'VENTA / COBERTURA', 'REVERSIÓN A LA MEDIA'
   - DIRECTIONAL CONSISTENCY RULE: If the Tri-Ensemble Ponderado ${horizon}-day projection is materially positive (> +1.0%) while HQMM quantum regime or recent price trend is bearish, DO NOT recommend 'VENTA / COBERTURA'; use 'MANTENER / NEUTRAL' (or 'REVERSIÓN A LA MEDIA' if anti-persistent oversold) and explain the conflict between the forward Ensemble recovery and the bearish HQMM regime.
   - Specific numeric Entry Zone [min, max] around current price ${lastClose}
   - Stop Loss price with explicit technical / fractal rationale
   - Take Profit 1 (conservative) & Take Profit 2 (extended)
   - Risk/Reward ratio string (e.g. "1 : 2.4")
   - Strategy Type: 'Trend-Following (Seguimiento de Tendencia)', 'Mean-Reversion (Reversión a la Media)', 'Breakout de Consolidación', or 'Gestión de Rango / Esperar'
   - Recommended Position Sizing based on tri-model agreement, quantum entropy, and VAE reconstruction anomaly (e.g. 100%, 50-70%, 25-30%, or 0%) with clear justification
   - 3 Invalidation Criteria (what negates the trade before or at stop)
   - 3 Confirmation Triggers (what confirms the entry thesis)
   - Clear rule on which model the trader should trust more under the current market conditions.
4. Scenario Analysis: Bullish, Bearish, and Base Case with numerical probability percentages and target levels.

Ensure all text is in professional, fluent Spanish for financial and trading audiences. Return your answer strictly in the requested JSON structure.`;
}
