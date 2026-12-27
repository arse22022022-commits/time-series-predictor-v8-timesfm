export interface StockPricePoint {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockQuote {
  symbol: string;
  name: string;
  currentPrice: number;
  price?: number;
  previousClose: number;
  change: number;
  changePercent: number;
  currency: string;
  marketCap?: number;
  high52?: number;
  low52?: number;
  dayHigh?: number;
  dayLow?: number;
  peRatio?: number;
  rsi?: number;
  history: StockPricePoint[];
  lastUpdated?: string;
  regularMarketTime?: number;
  isMarketOpen?: boolean;
  marketState?: 'REGULAR' | 'CLOSED' | 'PRE' | 'POST' | string;
  exchangeName?: string;
  dataDelayNotice?: string;
}

export interface ForecastPoint {
  date: string;
  timestamp: number;
  actual?: number | null;
  llmPredicted?: number | null;
  llmLower?: number | null;
  llmUpper?: number | null;
  hqmmPredicted?: number | null;
  hqmmLower?: number | null;
  hqmmUpper?: number | null;
  vaePredicted?: number | null;
  vaeLower?: number | null;
  vaeUpper?: number | null;
  helmholtzPredicted?: number | null;
  helmholtzLower?: number | null;
  helmholtzUpper?: number | null;
  timesfmPredicted?: number | null;
  timesfmLower?: number | null;
  timesfmUpper?: number | null;
  ensemblePredicted?: number | null;
  ensembleLower?: number | null;
  ensembleUpper?: number | null;
  moeLLMWeight?: number | null;
  moeHQMMWeight?: number | null;
  moeVAEWeight?: number | null;
  moeHelmholtzWeight?: number | null;
  donchian20Upper?: number | null;
  donchian20Lower?: number | null;
  donchian55Upper?: number | null;
  donchian55Lower?: number | null;
  isTestWindow?: boolean;
  isFuture?: boolean;
}

export interface ModelMetrics {
  mse: number;
  rmse: number;
  mae: number;
  mape: number;
  directionalAccuracy: number; // percentage
  sampleCount: number;
  asymmetricLoss?: number;     // Linex & directional-penalized financial loss
}

export interface QuantumRegimePoint {
  date: string;
  bullishProb: number;
  bearishProb: number;
  transitionProb: number;
  vonNeumannEntropy: number;
  dominantRegime: 'Bullish' | 'Bearish' | 'Quantum Superposition / Volatile';
}

export interface TacticalWeights {
  weightTimeLLM: number;           // e.g. 0.65 (65%)
  weightQuantumHQMM: number;       // e.g. 0.35 (35%)
  weightTemporalVAE?: number;      // e.g. 0.30 (30% VAE Temporal)
  weightHelmholtzMachine?: number; // legacy alias
  weightTurtleSystem?: number;     // e.g. 0.20 (20% Turtle Trading rules S1/S2 Donchian & N)
  weightFractalHurst: number;      // e.g. 1.25x
  weightTechnicalMomentum: number; // e.g. 1.10x
  entropyThreshold: number;        // e.g. 0.65
  bullishConvictionThreshold: number; // e.g. 0.012
  bearishDefenseThreshold: number;    // e.g. -0.010
  isCalibrated?: boolean;
  calibrationReason?: string;
  turtleSignalSummary?: string;
}

export interface StochasticDivergenceDiagnosis {
  currentEntropy: number;
  entropyThreshold: number;
  isSuperpositionActive: boolean;
  hasModelConflict: boolean;
  divergenceType:
    | 'Convergencia Coherente'
    | 'Divergencia Ortogonal de Modelos (Baja Entropía)'
    | 'Superposición Estocástica Crítica (Alta Entropía)'
    | 'Divergencia Dual Extrema';
  stochasticComparison: string;
  contextualInterpretation: string;
  stochasticDistance: number;
}

export interface PracticalTradingPlaybook {
  actionSignal: 'COMPRA FUERTE (BULLISH)' | 'COMPRA TÁCTICA' | 'MANTENER / NEUTRAL' | 'VENTA / COBERTURA' | 'REVERSIÓN A LA MEDIA';
  actionSignalType: 'bullish' | 'bearish' | 'neutral' | 'reversion';
  confidenceScore: number; // 0-100
  timeHorizonDays: number;
  entryZone: { min: number; max: number };
  stopLoss: number;
  stopLossReason: string;
  takeProfit1: number;
  takeProfit2: number;
  riskRewardRatio: string; // e.g. "1 : 2.4"
  strategyType: 'Trend-Following (Seguimiento de Tendencia)' | 'Mean-Reversion (Reversión a la Media)' | 'Breakout de Consolidación' | 'Gestión de Rango / Esperar';
  positionSizing: '100% (Posición Estándar)' | '50-70% (Exposición Moderada)' | '25-30% (Exposición Táctica Reducida)' | '0% (Fuera de Mercado / Esperar)';
  sizingReason: string;
  invalidationCriteria: string[];
  confirmationTriggers: string[];
  tacticalWeights?: TacticalWeights;
  stochasticDivergenceDiagnosis?: StochasticDivergenceDiagnosis;
  turtleIntegration?: {
    n: number;
    nPct: number;
    breakoutS1Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
    breakoutS2Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
    hybridSignal: 'COMPRA_RUPTURA_VALIDADA' | 'VENTA_RUPTURA_VALIDADA' | 'RUPTURA_FILTRADA_POR_RUIDO' | 'EN_RANGO_ESPERA';
    hybridReason: string;
    stopLoss2N: number;
    stopLoss2NPct: number;
    suggestedUnitShares: number;
    suggestedUnitValue: number;
    unitRiskAmount: number;
    maxUnitsRecommended: number;
    maxAccountRiskPct: number;
    pyramidSteps: TurtlePyramidStep[];
    channel20High: number;
    channel20Low: number;
    channel55High: number;
    channel55Low: number;
    distanceTo20HighPct: number;
    distanceTo20LowPct: number;
    alignmentWithCommittee: 'ALINEADA_CON_COMITE' | 'CONTRARIA_O_FILTRADA' | 'NEUTRAL_EN_RANGO';
    tacticalVerdict: string;
  };
}

export interface AIModelSynthesis {
  executiveSummary: string;
  modelAgreementLevel: 'Alto Consenso' | 'Divergencia Moderada' | 'Conflicto de Modelos' | string;
  consensusReasoning?: string;
  agreementScore: number; // 0 - 100%
  llmStrengthsWeaknesses: {
    strengths: string;
    weaknesses: string;
  };
  hqmmStrengthsWeaknesses: {
    strengths: string;
    weaknesses: string;
  };
  helmholtzStrengthsWeaknesses?: {
    strengths: string;
    weaknesses: string;
  };
  performanceComparisonReasoning: string;
  fractalCrossValidation: string;
  operationalPlaybook: PracticalTradingPlaybook;
  geminiOpinion?: {
    actionSignal: string;
    actionSignalType: 'bullish' | 'bearish' | 'neutral' | 'reversion';
    confidenceScore: number;
    agreesWithQuantitative: boolean;
    source: 'gemini' | 'deterministic';
    divergenceReason?: string;
  };
  tacticalWeights?: TacticalWeights;
  modelReliabilityVerdict: string;
  scenarioAnalysis: {
    bullishScenario: { probability: number; target: number; catalyst: string };
    bearishScenario: { probability: number; target: number; riskFactor: string };
    baseCase: { probability: number; target: number; description: string };
  };
}

export interface LLMAnalysis {
  summary: string;
  trendReasoning: string;
  supportResistance: {
    support: number[];
    resistance: number[];
  };
  macroCatalysts: string[];
  riskAssessment: string;
  confidenceScore: number; // 0 to 100
}

export interface RSScalePoint {
  tau: number;
  logTau: number;
  rs: number;
  logRS: number;
  theoreticalLogRS: number;
  llmLogRS?: number;
  hqmmLogRS?: number;
  helmholtzLogRS?: number;
}

export interface FractalModelComparison {
  actualHurst: number;
  llmHurst: number;
  hqmmHurst: number;
  helmholtzHurst?: number;
  llmHurstError: number;
  hqmmHurstError: number;
  helmholtzHurstError?: number;
  actualFractalDimension: number;
  llmFractalDimension: number;
  hqmmFractalDimension: number;
  helmholtzFractalDimension?: number;
  llmRsMSE: number; // MSE of log(R/S) curve fit to actual
  hqmmRsMSE: number;
  helmholtzRsMSE?: number;
  actualLongMemoryCorrelation: number; // C = 2^(2H-1) - 1
  llmLongMemoryCorrelation: number;
  hqmmLongMemoryCorrelation: number;
  helmholtzLongMemoryCorrelation?: number;
  llmFidelityScore: number; // 0 to 100%
  hqmmFidelityScore: number;
  helmholtzFidelityScore?: number;
  llmRoughnessPreservation: string;
  hqmmRoughnessPreservation: string;
  helmholtzRoughnessPreservation?: string;
  fractalWinner: 'LLM' | 'HQMM' | 'HELMHOLTZ' | 'Tie';
  comparativeVerdict: string;
  comparativeInsights: {
    memoryPreservation: string;
    roughnessPreservation: string;
    volatilityDiffusion: string;
    recommendation: string;
  };
  rsComparisonPoints: {
    tau: number;
    logTau: number;
    actualLogRS: number;
    llmLogRS: number;
    hqmmLogRS: number;
    helmholtzLogRS?: number;
    theoreticalLogRS: number;
  }[];
}

export interface FractalMetrics {
  hurstExponent: number;
  fractalDimension: number;
  regime: 'Persistent' | 'Anti-Persistent' | 'Brownian / Random Walk';
  regimeDescription: string;
  rSquared: number;
  volatilityScalingExponent: number;
  rsPoints: RSScalePoint[];
  modelComparison: FractalModelComparison;
}

export interface TemporalVaeDiagnostics {
  elboHistory: {
    date: string;
    elboLoss: number;
    reconLoss: number;
    klDivergence: number;
    surpriseFactor: number;
    isSpike: boolean;
  }[];
  latentVariables: {
    dimension: number;
    name: string;
    description: string;
    meanTrajectory: number[];
    stdTrajectory: number[];
  }[];
  trainingConvergence: {
    epoch: number;
    totalLoss: number;
    reconLoss: number;
    klLoss: number;
    betaWeight: number;
    activeUnits: number;
  }[];
  monteCarloScenarios: {
    pathId: number;
    prices: number[];
  }[];
  averageElbo: number;
  averageKlDivergence: number;
  averageReconLoss: number;
  latestSurpriseIndex: number;
  latentRegime: 'Régimen Latente Estable (Prior Coherente)' | 'Transición de Régimen / Dispersión' | 'Shock Estocástico Fuera de Distribución';
  regimeInterpretation: string;

  // Backwards compatibility for Helmholtz views
  freeEnergyHistory?: {
    date: string;
    freeEnergy: number;
    surpriseFactor: number;
    isSpike: boolean;
  }[];
  latentCauses?: {
    layer: 1 | 2;
    name: string;
    description: string;
    activations: number[];
  }[];
  wakeSleepConvergence?: {
    epoch: number;
    wakeLoss: number;
    sleepLoss: number;
    freeEnergy: number;
    shannonEntropy?: number;
  }[];
  dreamTrajectories?: {
    pathId: number;
    prices: number[];
  }[];
  averageFreeEnergy?: number;
  thermodynamicRegime?: 'Equilibrio Estable' | 'Fluctuación Crítica' | 'Shock de No-Equilibrio';
}

export type HelmholtzDiagnostics = TemporalVaeDiagnostics;

export interface CorwinSchultzPoint {
  date: string;
  spreadPct: number; // e.g. 0.18 (%)
  beta: number;
  gamma: number;
  alpha: number;
  high: number;
  low: number;
}

export interface CorwinSchultzAnalysis {
  currentSpreadPct: number;       // e.g. 0.18 (%)
  spread20dMeanPct: number;       // e.g. 0.16 (%)
  spreadChangePct: number;        // delta vs 20d mean (%)
  roundtripCostPct: number;       // 2 * currentSpreadPct (%)
  roundtripCostNominal: number;   // In currency (e.g. €0.17)
  beta: number;                   // Single-day variance sum
  gamma: number;                  // 2-day joint window variance
  alpha: number;                  // Isolated spread parameter
  liquidityTier: 'Alta Liquidez (Institucional)' | 'Liquidez Normal / Fricción Moderada' | 'Baja Liquidez / Alerta de Horquilla' | 'Iliquidez Severa';
  liquidityScore: number;         // 0 to 100
  edgeRatio: number;              // Take Profit % / Roundtrip Spread Cost %
  edgeVerdict: 'Fricción Despreciable' | 'Fricción Aceptable' | 'Fricción Elevada' | 'Operativa Inviable';
  suggestedStopLossBuffer: number;// Nominal buffer for SL (1.5 * S_nominal)
  breakoutViability: 'Validada por Libro Denso' | 'Precaución por Horquilla' | 'Riesgo de Falso Breakout';
  dictamen: string;               // Exhaustive institutional verdict
  historyPoints: CorwinSchultzPoint[];
}

export interface ForecastResult {
  symbol: string;
  quote: StockQuote;
  historical: StockPricePoint[];
  combinedChartData: ForecastPoint[];
  testWindow: {
    dates: string[];
    actuals: number[];
    llmPredictions: number[];
    hqmmPredictions: number[];
    vaePredictions?: number[];
    helmholtzPredictions?: number[];
    timesfmPredictions?: number[];
    ensemblePredictions?: number[];
  };
  futureWindow: {
    dates: string[];
    llmPredictions: number[];
    llmLower: number[];
    llmUpper: number[];
    hqmmPredictions: number[];
    hqmmLower: number[];
    hqmmUpper: number[];
    vaePredictions?: number[];
    vaeLower?: number[];
    vaeUpper?: number[];
    helmholtzPredictions?: number[];
    helmholtzLower?: number[];
    helmholtzUpper?: number[];
    timesfmPredictions?: number[];
    timesfmLower?: number[];
    timesfmUpper?: number[];
    ensemblePredictions?: number[];
    ensembleLower?: number[];
    ensembleUpper?: number[];
  };
  metrics: {
    llm: ModelMetrics;
    hqmm: ModelMetrics;
    vae?: ModelMetrics;
    helmholtz?: ModelMetrics;
    timesfm?: ModelMetrics;
    timesfmMode?: 'close_only' | 'close+vol+rng';
    ensemble?: ModelMetrics;
    ensembleWeightLLM?: number;
    ensembleWeightHQMM?: number;
    ensembleWeightVAE?: number;
    ensembleWeightHelmholtz?: number;
    mseDifference: number; // difference between top models
    winner: 'LLM' | 'HQMM' | 'VAE' | 'HELMHOLTZ' | 'Tie';
    percentageImprovement: number;
  };
  quantumRegimes: QuantumRegimePoint[];
  llmAnalysis: LLMAnalysis;
  fractal: FractalMetrics;
  aiSynthesis: AIModelSynthesis;
  temporalVaeDiagnostics?: TemporalVaeDiagnostics;
  helmholtzDiagnostics?: HelmholtzDiagnostics;
  conformalMargin?: number;
  garmanKlassVol?: number;
  vwapDeviationPct?: number;
  corwinSchultzLiquidity?: CorwinSchultzAnalysis;
  moeGatingWeights?: {
    step: number;
    date: string;
    weightLLM: number;
    weightHQMM: number;
    weightVAE?: number;
    weightHelmholtz: number;
    dominantFactor: string;
  }[];
  isCalibrated?: boolean;
  calibrationSummary?: string;
  baselineSignal?: string;
  tacticalWeights?: TacticalWeights;
  turtleMetrics?: TurtleMetrics;
  outlierMetrics?: OutlierHunterMetrics;
  backtestSimulation?: {
    timeframe: '3MO' | '6MO';
    profitFactor: number;
    winRate: number;
    netProfitPercent: number;
    maxDrawdownPercent: number;
    alphaPercent: number;
    totalTrades: number;
    optimalTakeProfitPct: number;
    optimalStopLossPct: number;
    finalPositionStatus: 'Comprado' | 'Vendido';
    lastTradeDetail?: BacktestLastTradeDetail;
  };
  tacticalScore?: number;
  tacticalScoreBreakdown?: {
    vectorScore: number;
    quantumScore: number;
    rrScore: number;
    hurstScore: number;
  };
}

export interface BacktestLastTradeDetail {
  entryDate?: string;
  exitDate?: string;
  exitReason?: string;
  exitPrice?: number;
  entryPrice?: number;
  pnlPercent?: number;
  isStillHolding: boolean;
}

export type ReportType = 'institucional' | 'trading' | 'auditoria' | 'riesgo';
export type ReportRiskProfile = 'moderado' | 'conservador' | 'agresivo';

export interface TickerAIReport {
  id: string;
  generatedAt: string;
  symbol: string;
  companyName: string;
  currentPrice: number;
  currency: string;
  horizon: number;
  reportType: ReportType;
  riskProfile: ReportRiskProfile;
  customNotes?: string;
  
  executiveSummary: string;
  macroContextAndCatalysts: string[];
  
  playbook: PracticalTradingPlaybook;
  
  modelComparison: {
    winner: 'LLM' | 'HQMM' | 'HELMHOLTZ' | 'VAE' | 'Tie';
    percentageImprovement: number;
    llmMse: number;
    hqmmMse: number;
    helmholtzMse?: number;
    llmRmse: number;
    hqmmRmse: number;
    helmholtzRmse?: number;
    llmMae: number;
    hqmmMae: number;
    helmholtzMae?: number;
    llmMape: number;
    hqmmMape: number;
    helmholtzMape?: number;
    llmDirAcc: number;
    hqmmDirAcc: number;
    helmholtzDirAcc?: number;
    reliabilityVerdict: string;
  };
  
  fractalSummary: {
    hurstExponent: number;
    regime: string;
    fractalDimension: number;
    volatilityScaling: number;
    implicationForTrading: string;
  };
  
  quantumSummary: {
    bullishProbability: number;
    bearishProbability: number;
    transitionRisk: number;
    vonNeumannEntropy: number;
    dominantPhase: string;
    quantumVerdict: string;
  };
  
  scenarios: {
    bullish: { probability: number; target: number; catalyst: string };
    baseCase: { probability: number; target: number; description: string };
    bearish: { probability: number; target: number; riskFactor: string };
  };
  
  recommendationThesis: string;

  // Turtle Trading System conclusions & metrics integration
  turtleSummary?: TickerAITurtleSummary;
  turtleMetrics?: TurtleMetrics;

  // Extended quantitative details for high-fidelity chart & holdout breakdown in institutional PDF
  combinedChartData?: ForecastPoint[];
  testWindow?: {
    dates: string[];
    actuals: number[];
    llmPredictions: number[];
    hqmmPredictions: number[];
    ensemblePredictions?: number[];
  };
  futureWindow?: {
    dates: string[];
    llmPredictions: number[];
    llmLower?: number[];
    llmUpper?: number[];
    hqmmPredictions: number[];
    hqmmLower?: number[];
    hqmmUpper?: number[];
    ensemblePredictions?: number[];
  };
  ensembleMetrics?: ModelMetrics;
  ensembleWeights?: {
    llm: number;
    hqmm: number;
  };
  aiSynthesisFull?: AIModelSynthesis;
  keyLevels?: {
    name: string;
    price: number;
    type?: string;
  }[];
}

export interface TickerAITurtleSummary {
  n: number;
  nPct: number;
  breakoutS1Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
  breakoutS2Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
  donchian20High: number;
  donchian20Low: number;
  donchian55High: number;
  donchian55Low: number;
  donchian10ExitLow: number;
  donchian10ExitHigh: number;
  donchian20ExitLow: number;
  donchian20ExitHigh: number;
  distanceTo20HighPct: number;
  distanceTo20LowPct: number;
  distanceTo55HighPct: number;
  distanceTo55LowPct: number;
  hybridSignal: 'COMPRA_RUPTURA_VALIDADA' | 'VENTA_RUPTURA_VALIDADA' | 'RUPTURA_FILTRADA_POR_RUIDO' | 'EN_RANGO_ESPERA';
  hybridReason: string;
  stopLoss2N: number;
  stopLossDistancePct: number;
  suggestedUnitShares: number;
  suggestedUnitValue: number;
  unitRiskAmount: number;
  fractalVerdict: string;
  fractalExplanation: string;
  quantumVerdict: string;
  systemConclusions: string;
  tacticalAction: string;
  pyramidingGuide: string;
}

export type AppTab = 'dashboard' | 'scanner' | 'portfolio' | 'simulation' | 'compare' | 'vae' | 'helmholtz' | 'manual';

export interface BacktestTrade {
  id: number;
  type: 'LONG';
  entryDate: string;
  entryPrice: number;
  exitDate: string;
  exitPrice: number;
  holdDays: number;
  exitReason: 'Take Profit' | 'Stop Loss' | 'Giro Cuántico / Salida Técnica' | 'Fin de Periodo (Cierre)' | 'Cruce Bajista SMA9/21' | 'Sobrecompra RSI & Giro' | 'Pérdida de Soporte SMA21' | 'Agotamiento de Momentum' | string;
  pnlPercent: number;
  pnlAmount: number;
  cumulativePnlPercent: number;
  cumulativePnlAmount: number;
  runningCapital: number;
  isWinner: boolean;
  shares: number;
  isMarkToMarket?: boolean;
  isOpenPosition?: boolean;
  tpRollCount?: number;
}

export interface BacktestDailyPoint {
  date: string;
  price: number;
  strategyEquity: number;
  strategyReturnPct: number;
  bhEquity: number;
  bhReturnPct: number;
  inPosition: boolean;
  action?: 'BUY' | 'SELL' | 'ADJUST';
  actionPrice?: number;
  actionNote?: string;
  isMarkToMarket?: boolean;
}

export interface BacktestSummaryMetrics {
  initialCapital: number;
  finalCapital: number;
  netProfitAmount: number;
  netProfitPercent: number;
  
  bhFinalCapital: number;
  bhNetProfitAmount: number;
  bhNetProfitPercent: number;
  
  alphaPercent: number; // strategyReturn - bhReturn
  
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number; // percentage (0-100)
  
  profitFactor: number;
  avgTradePercent: number;
  avgWinPercent: number;
  avgLossPercent: number;
  riskRewardRealized: number;
  
  maxDrawdownPercent: number;
  bhMaxDrawdownPercent: number;
  
  exposureDays: number;
  exposurePercent: number;
  bestTradePercent: number;
  worstTradePercent: number;
}

export interface BacktestSimulationResult {
  symbol: string;
  companyName: string;
  currency: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  trades: BacktestTrade[];
  dailyData: BacktestDailyPoint[];
  metrics: BacktestSummaryMetrics;
  parameters: {
    initialCapital: number;
    takeProfitPct: number;
    stopLossPct: number;
    strategyName: string;
    enableTpSl?: boolean;
    mode?: 'with_tp_sl' | 'signals_only';
    hurstExponent?: number;
    fractalRegime?: string;
    avgVonNeumannEntropy?: number;
    weightTimeLLM?: number;
    weightQuantumHQMM?: number;
    rsiPeriod?: number;
    rsiOverboughtThreshold?: number;
    rsiOversoldThreshold?: number;
    smaFastPeriod?: number;
    smaSlowPeriod?: number;
  };
}

export interface RecursiveGenerationStep {
  generation: number;
  takeProfitPct: number;
  stopLossPct: number;
  rsiOverboughtThreshold: number;
  minHoldDays: number;
  tacticalWeights?: {
    weightLLM: number;
    weightHQMM: number;
    weightFractal: number;
    weightTechnical: number;
  };
  winRate: number;
  profitFactor: number;
  netProfitPercent: number;
  maxDrawdownPercent: number;
  totalTrades: number;
  diagnosis: string;
  adjustmentMade: string;
  fitnessScore: number;
}

export interface RecursiveOptimizationResult {
  symbol: string;
  converged: boolean;
  totalGenerations: number;
  generations: RecursiveGenerationStep[];
  baselineMetrics: BacktestSummaryMetrics;
  optimizedMetrics: BacktestSummaryMetrics;
  bhMetrics: BacktestSummaryMetrics;
  bestParameters: {
    takeProfitPct: number;
    stopLossPct: number;
    rsiOverboughtThreshold: number;
    minHoldDays: number;
  };
  bestTacticalWeights: TacticalWeights;
  calibratedTacticalPlaybook?: PracticalTradingPlaybook;
  baselineTacticalSignal?: string;
  calibratedTacticalSignal?: string;
  gains: {
    profitFactorDelta: number;
    winRateDelta: number;
    netProfitDelta: number;
    drawdownReduction: number;
    alphaDelta: number;
  };
  executiveSummary: string;
}

export interface ScannedTickerResult {
  symbol: string;
  name: string;
  currency: string;
  currentPrice: number;
  change: number;
  changePercent: number;
  rsi: number;
  
  // Model Comparison & Precision
  winnerModel: 'Time-LLM' | 'Quantum HQMM' | 'VAE Temporal' | 'Máquina de Helmholtz' | 'Empate';
  llmMse: number;
  hqmmMse: number;
  vaeMse?: number;
  helmholtzMse?: number;
  asymmetricLoss?: number;
  garmanKlassVol?: number;
  conformalMargin?: number;
  msePctAdvantage: number;
  llmDirAcc: number;
  hqmmDirAcc: number;
  vaeDirAcc?: number;
  helmholtzDirAcc?: number;
  elboLoss?: number;
  freeEnergy?: number;
  latentRegime?: string;
  thermodynamicRegime?: string;
  
  // Fractal Mandelbrot Metrics
  hurstExponent: number;
  fractalDimension: number;
  fractalRegime: 'Persistent' | 'Anti-Persistent' | 'Brownian / Random Walk' | 'Anti-persistent' | 'Random Walk';
  recentPrices?: number[];
  recentReturns?: number[];
  
  // Quantum Physics & HQMM
  hqmmR1?: number;
  hqmmS1?: number;
  quantumDominantRegime: 'Bullish' | 'Bearish' | 'Quantum Superposition / Volatile';
  bullishProb: number;
  bearishProb: number;
  vonNeumannEntropy: number;
  
  // Practical AI Playbook
  actionSignal: 'COMPRA FUERTE (BULLISH)' | 'COMPRA TÁCTICA' | 'MANTENER / NEUTRAL' | 'VENTA / COBERTURA' | 'REVERSIÓN A LA MEDIA';
  actionSignalType: 'bullish' | 'bearish' | 'neutral' | 'reversion';
  confidenceScore: number;
  entryZone: { min: number; max: number };
  stopLoss: number;
  stopLossPct: number;
  takeProfit1: number;
  takeProfit1Pct: number;
  takeProfit2: number;
  riskRewardRatio: string;
  tpSlRatio?: number;
  strategyType: string;
  positionSizing: string;

  // Forward-Looking Tactical Score (Comparador IA)
  tacticalScore?: number;
  tacticalScoreBreakdown?: {
    vectorScore: number;
    quantumScore: number;
    rrScore: number;
    hurstScore: number;
  };
  
  // Position status (Comprado / Vendido)
  positionStatus?: 'Comprado' | 'Vendido';
  positionStatusSource?: 'algorithmic_3mo' | 'user_manual';
  lastTradeDetail?: BacktestLastTradeDetail;

  // Recursive Self-Improvement & Simulation Calibration Results
  isCalibrated?: boolean;
  calibrationSummary?: string;
  backtestSimulation?: {
    timeframe?: '3MO' | '6MO';
    profitFactor: number;
    winRate: number;
    netProfitPercent: number;
    maxDrawdownPercent: number;
    alphaPercent: number;
    totalTrades: number;
    optimalTakeProfitPct: number;
    optimalStopLossPct: number;
    finalPositionStatus?: 'Comprado' | 'Vendido';
    lastTradeDetail?: BacktestLastTradeDetail;
  };
  tacticalWeights?: {
    weightTimeLLM: number;
    weightQuantumHQMM: number;
    weightTurtleSystem?: number;
    weightFractalHurst: number;
    weightTechnicalMomentum: number;
    entropyThreshold: number;
  };
  baselineSignal?: string;

  // Turtle Trading System
  turtleMetrics?: TurtleMetrics;
  turtleN?: number;
  turtleNPct?: number;
  turtleBreakout?: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
  turtleHybridSignal?: 'COMPRA_RUPTURA_VALIDADA' | 'VENTA_RUPTURA_VALIDADA' | 'RUPTURA_FILTRADA_POR_RUIDO' | 'EN_RANGO_ESPERA';
  turtleUnitShares?: number;

  // Outlier Hunter & Convexity Strategy
  outlierMetrics?: OutlierHunterMetrics;
  outlierStatus?: 'OUTLIER_LONG_EXPLOSION' | 'OUTLIER_SHORT_EXPLOSION' | 'COMPRESSION_PRE_OUTLIER' | 'INSUFFICIENT_CONVEXITY';
  outlierKurtosis?: number;
  outlierTailAlpha?: number;
  outlierSqueezePercentile?: number;
  outlierConvexityRatio?: string;
  outlierTrailingStop?: number;

  // Corwin-Schultz (2012) Microstructure & Liquidity
  corwinSchultzSpread?: number;
  corwinSchultzTier?: string;
  corwinSchultzLiquidity?: CorwinSchultzAnalysis;

  // Metadata
  sector?: string;
  indexOrigin?: string;
  analyzedAt: string;
  lastUpdatedTime?: string;
  regularMarketTime?: number;
  isMarketOpen?: boolean;
  marketState?: 'REGULAR' | 'CLOSED' | 'PRE' | 'POST' | string;
  dataDelayNotice?: string;
  dayHigh?: number;
  dayLow?: number;
}

export interface MarketIndexConstituent {
  symbol: string;
  name: string;
  sector: string;
}

export interface MarketIndexDefinition {
  id: string;
  name: string;
  shortName: string;
  country: string;
  flag: string;
  currency: string;
  benchmarkSymbol: string;
  description: string;
  constituents: MarketIndexConstituent[];
}

export interface PortfolioItem {
  symbol: string;
  name?: string;
  addedAt: string;
  notes?: string;
  customTarget?: number;
  customStop?: number;
}

// HQMM Visual Notification & Key Levels System
export interface HQMMKeyLevel {
  id: string;
  name: string;
  shortName: 'R2' | 'R1' | 'P' | 'S1' | 'S2';
  type: 'resistance' | 'pivot' | 'support';
  price: number;
  description: string;
  distancePercent: number; // ((currentPrice - price) / price) * 100
  isCrossed: boolean;
  crossDirection?: 'bullish' | 'bearish' | null;
  proximityStatus: 'crossed_above' | 'crossed_below' | 'testing' | 'normal';
}

export type HQMMNotificationSeverity = 'critical' | 'high' | 'medium' | 'info';

export interface HQMMVisualNotification {
  id: string;
  symbol: string;
  timestamp: number;
  dateStr: string;
  title: string;
  message: string;
  severity: HQMMNotificationSeverity;
  type: 'breakout_resistance' | 'breakdown_support' | 'cross_pivot' | 'test_level' | 'decoherence' | 'state_collapse' | 'turtle_breakout';
  levelName: string;
  levelPrice: number;
  currentPrice: number;
  distancePercent: number;
  tacticalImplication: string;
  read?: boolean;
}

export interface TurtlePyramidStep {
  unitNumber: number;
  entryPrice: number;
  stopLossPrice: number;
  shares: number;
  cost: number;
}

export interface TurtleMetrics {
  symbol: string;
  currentPrice: number;
  n: number;                     // 20-day ATR (N) in currency
  nPct: number;                  // N as % of price
  donchian20High: number;        // S1 20-day High
  donchian20Low: number;         // S1 20-day Low
  donchian10High: number;        // S1 10-day High (Short Exit)
  donchian10Low: number;         // S1 10-day Low (Long Exit)
  donchian55High: number;        // S2 55-day High
  donchian55Low: number;         // S2 55-day Low
  donchian20ExitLow: number;     // S2 20-day Low (Long Exit)
  donchian20ExitHigh: number;    // S2 20-day High (Short Exit)
  breakoutS1Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
  breakoutS2Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL';
  distanceTo20HighPct: number;
  distanceTo20LowPct: number;
  distanceTo55HighPct: number;
  distanceTo55LowPct: number;
  suggestedUnitShares: number;   // Calculated for the given account capital & risk
  suggestedUnitValue: number;
  unitRiskAmount: number;        // 1% of capital
  pyramidStepsLong: TurtlePyramidStep[];
  pyramidStepsShort: TurtlePyramidStep[];
  initialStopLossLong: number;   // Entry - 2N
  initialStopLossShort: number;  // Entry + 2N
  fractalFilter: {
    hurstExponent: number;
    isPersistent: boolean;       // H > 0.55
    regime: string;
    verdict: 'CONFIRMADO_PERSISTENTE' | 'ALERTA_RUIDO_WHIPSAW' | 'PASEO_ALEATORIO';
    explanation: string;
  };
  quantumFilter: {
    dominantRegime: string;
    bullishProb: number;
    bearishProb: number;
    entropy: number;
    isAligned: boolean;
    explanation: string;
  };
  hybridSignal: 'COMPRA_RUPTURA_VALIDADA' | 'VENTA_RUPTURA_VALIDADA' | 'RUPTURA_FILTRADA_POR_RUIDO' | 'EN_RANGO_ESPERA';
  hybridReason: string;
}

export interface FractalCluster {
  id: string;
  name: string;
  symbols: string[];
  avgHurst: number;
  avgFractalDimension: number;
  dominantRegime: 'Persistent' | 'Anti-Persistent' | 'Brownian / Random Walk';
  recommendedStrategy: string;
  description: string;
  color: string;
}

export interface FractalMatrixCell {
  sourceSymbol: string;
  targetSymbol: string;
  sourceHurst: number;
  targetHurst: number;
  hurstSimilarity: number;
  crossCorrelation: number;
  compositeFractalCoupling: number;
  sourceRegime: string;
  targetRegime: string;
  isSameCluster: boolean;
  clusterId?: string;
}

export interface OutlierHunterMetrics {
  kurtosis: number;
  tailAlpha: number;
  isFatTailed: boolean;
  squeezePercentile: number;
  channelWidthPct: number;
  isCompressed: boolean;
  vaeSurprise?: number;
  helmholtzSurprise: number;
  hurstPersistence: number;
  outlierStatus: 'OUTLIER_LONG_EXPLOSION' | 'OUTLIER_SHORT_EXPLOSION' | 'COMPRESSION_PRE_OUTLIER' | 'INSUFFICIENT_CONVEXITY';
  statusLabel: string;
  convexityRatio: string;
  trailingStop2N: number;
  trailingStopDistancePct: number;
  suggestedUnitShares: number;
  riskPerShare: number;
  tacticalPlaybook: string;
  breakoutDirection?: 'LONG' | 'SHORT' | 'NONE';
  donchian20High?: number;
  donchian20Low?: number;
  donchian55High?: number;
  donchian55Low?: number;
  n?: number;
  nPct?: number;
}

export type SentimentPolarity = 'Bullish' | 'Bearish' | 'Neutral';

export interface NewsSentimentItem {
  headline: string;
  source: string;
  publishedAt: string;
  sentiment: SentimentPolarity;
  impactScore: number; // -100 to +100
  summary: string;
  url?: string;
}

export interface NewsSentimentSource {
  title: string;
  uri: string;
}

export interface NewsSentimentAnalysis {
  symbol: string;
  companyName: string;
  analyzedAt: string;
  overallSentiment: SentimentPolarity;
  sentimentScore: number; // -100 to +100
  confidenceScore: number; // 0 to 100
  trendDirection: 'Mejora' | 'Deterioro' | 'Estable';
  executiveSummary: string;
  keyDrivers: string[];
  riskSignals: string[];
  newsItems: NewsSentimentItem[];
  groundingSources: NewsSentimentSource[];
  modelUsed: string;
}
