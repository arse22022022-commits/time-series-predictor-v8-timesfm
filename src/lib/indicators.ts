import { StockPricePoint, CorwinSchultzAnalysis, CorwinSchultzPoint, ScannedTickerResult, ForecastResult } from '../types';

export function calculateSMA(prices: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  for (let i = 0; i < prices.length; i++) {
    if (i < period - 1) {
      result.push(null);
    } else {
      let sum = 0;
      for (let j = 0; j < period; j++) {
        sum += prices[i - j];
      }
      result.push(Number((sum / period).toFixed(2)));
    }
  }
  return result;
}

export function calculateRSI(prices: number[], period = 14): (number | null)[] {
  const rsi: (number | null)[] = [null];
  if (prices.length <= period) return prices.map(() => null);

  const gains: number[] = [];
  const losses: number[] = [];

  for (let i = 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    gains.push(diff > 0 ? diff : 0);
    losses.push(diff < 0 ? -diff : 0);
  }

  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

  for (let i = 0; i < period; i++) {
    rsi.push(null);
  }

  const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  rsi.push(Number((100 - 100 / (1 + rs)).toFixed(1)));

  for (let i = period + 1; i < prices.length; i++) {
    const gain = gains[i - 1];
    const loss = losses[i - 1];
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const currentRS = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi.push(Number((100 - 100 / (1 + currentRS)).toFixed(1)));
  }

  return rsi;
}

export function formatCurrency(value?: number | null, currency = 'USD'): string {
  const symbolMap: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    GBp: '£',
    GBX: '£',
    GBx: '£',
    JPY: '¥',
  };
  const sym = symbolMap[currency] || '$';
  if (value === undefined || value === null || isNaN(Number(value)) || !isFinite(Number(value))) {
    return `${sym}0.00`;
  }
  return `${sym}${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Calculates Garman-Klass realized volatility from OHLC history.
 * Up to 8x more statistically efficient than standard close-to-close deviation.
 * sigma_GK^2 = 0.5 * ln(H/L)^2 - (2*ln(2) - 1) * ln(C/O)^2
 */
export function calculateGarmanKlassVolatility(history: StockPricePoint[]): number {
  if (!history || history.length < 5) return 0.015;

  let sumVariance = 0;
  let count = 0;
  const factor = 2 * Math.log(2) - 1;

  for (const bar of history) {
    const o = Math.max(1e-4, bar.open || bar.close);
    const h = Math.max(o, bar.high || bar.close);
    const l = Math.min(o, Math.max(1e-4, bar.low || bar.close));
    const c = Math.max(1e-4, bar.close);

    const logHL = Math.log(h / l);
    const logCO = Math.log(c / o);

    const varBar = 0.5 * Math.pow(logHL, 2) - factor * Math.pow(logCO, 2);
    sumVariance += Math.max(1e-6, varBar);
    count++;
  }

  if (count === 0) return 0.015;
  const dailyVar = sumVariance / count;
  return Number(Math.sqrt(dailyVar).toFixed(4));
}

/**
 * Calculates Volume-Weighted Average Price (VWAP) and the percentage deviation
 * of current price from VWAP.
 */
export function calculateVWAPDeviation(history: StockPricePoint[]): { vwap: number; deviationPct: number } {
  if (!history || history.length === 0) return { vwap: 100, deviationPct: 0 };

  let sumVol = 0;
  let sumPriceVol = 0;

  for (const bar of history) {
    const typicalPrice = ((bar.high || bar.close) + (bar.low || bar.close) + bar.close) / 3;
    const vol = Math.max(1, bar.volume || 1000);
    sumPriceVol += typicalPrice * vol;
    sumVol += vol;
  }

  const vwap = sumVol > 0 ? sumPriceVol / sumVol : history[history.length - 1].close;
  const lastClose = history[history.length - 1].close;
  const deviationPct = vwap > 0 ? ((lastClose - vwap) / vwap) * 100 : 0;

  return {
    vwap: Number(vwap.toFixed(2)),
    deviationPct: Number(deviationPct.toFixed(2)),
  };
}

/**
 * Computes non-parametric Split Conformal Prediction quantile margin.
 * Guarantees empirical coverage level (e.g. 90% or 95%) without assuming Gaussian normality.
 */
export function calculateConformalQuantile(residuals: number[], coverage = 0.90): number {
  if (!residuals || residuals.length === 0) return 0.035;
  const sorted = [...residuals].map((r) => Math.abs(r)).sort((a, b) => a - b);
  const n = sorted.length;
  // Conformal index: ceil((n + 1) * coverage) / n
  const targetIdx = Math.min(n - 1, Math.max(0, Math.ceil((n + 1) * coverage) - 1));
  return Number(sorted[targetIdx].toFixed(4));
}

export interface VolatilityHistoryPoint {
  date: string;
  vol30d: number; // e.g. 28.4%
  volMA: number; // e.g. 21.2%
  ratio: number;
}

export interface Volatility30dAnalysis {
  current30dVol: number; // Volatilidad actual anualizada 30d (%)
  movingAvgVol: number; // Media móvil de la volatilidad (%)
  ratio: number; // Ratio actual = current30dVol / movingAvgVol
  spreadPct: number; // Desviación en % sobre la media móvil
  isCritical: boolean; // Supera umbral crítico (ej. ratio >= 1.35)
  isElevated: boolean; // Entre 1.15 y 1.35
  riskLevel: 'LOW' | 'ELEVATED' | 'CRITICAL';
  thresholdMultiplier: number; // Multiplicador del umbral (default 1.35 = +35%)
  percentile30d: number; // Percentil histórico de la volatilidad actual (0 - 100)
  historyVolPoints: VolatilityHistoryPoint[];
  recommendation: string;
  diagnosis: string;
}

/**
 * Calculates 30-day Historical Realized Volatility (HV30) annualized,
 * tracks its moving average (SMA), and determines if volatility exceeds a critical risk threshold.
 */
export function calculate30dVolatilityAlert(
  history: StockPricePoint[],
  thresholdMultiplier = 1.35,
  maWindow = 45
): Volatility30dAnalysis {
  if (!history || history.length < 15) {
    return {
      current30dVol: 20.0,
      movingAvgVol: 20.0,
      ratio: 1.0,
      spreadPct: 0,
      isCritical: false,
      isElevated: false,
      riskLevel: 'LOW',
      thresholdMultiplier,
      percentile30d: 50,
      historyVolPoints: [],
      recommendation: 'Datos históricos insuficientes para calcular la alerta de volatilidad.',
      diagnosis: 'Volatilidad en rango basal.',
    };
  }

  // Calculate log returns: r_t = ln(P_t / P_{t-1})
  const returns: { date: string; ret: number }[] = [];
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1].close;
    const curr = history[i].close;
    if (prev > 0 && curr > 0) {
      returns.push({
        date: history[i].date,
        ret: Math.log(curr / prev),
      });
    }
  }

  const windowSize = Math.min(30, Math.max(10, Math.floor(returns.length * 0.4)));
  const rollingVols: { date: string; vol: number }[] = [];

  // Compute rolling windowSize-day annualized standard deviation
  for (let i = windowSize - 1; i < returns.length; i++) {
    const slice = returns.slice(i - windowSize + 1, i + 1);
    const mean = slice.reduce((acc, val) => acc + val.ret, 0) / windowSize;
    let sumSq = 0;
    for (const item of slice) {
      sumSq += Math.pow(item.ret - mean, 2);
    }
    const sampleVar = sumSq / Math.max(1, windowSize - 1);
    const dailyStd = Math.sqrt(sampleVar);
    // Annualized volatility in percentage (sqrt(252) trading days)
    const annualizedVol = Number((dailyStd * Math.sqrt(252) * 100).toFixed(2));
    rollingVols.push({
      date: returns[i].date,
      vol: annualizedVol,
    });
  }

  if (rollingVols.length === 0) {
    return {
      current30dVol: 22.0,
      movingAvgVol: 22.0,
      ratio: 1.0,
      spreadPct: 0,
      isCritical: false,
      isElevated: false,
      riskLevel: 'LOW',
      thresholdMultiplier,
      percentile30d: 50,
      historyVolPoints: [],
      recommendation: 'Historial insuficiente para ventana móvil.',
      diagnosis: 'Volatilidad en rango normal.',
    };
  }

  // Calculate moving average of the volatility series
  const historyVolPoints: VolatilityHistoryPoint[] = [];
  for (let i = 0; i < rollingVols.length; i++) {
    const startIdx = Math.max(0, i - maWindow + 1);
    const maSlice = rollingVols.slice(startIdx, i + 1);
    const maVal = Number(
      (maSlice.reduce((sum, item) => sum + item.vol, 0) / maSlice.length).toFixed(2)
    );
    const ptVol = rollingVols[i].vol;
    const ptRatio = Number((ptVol / Math.max(0.1, maVal)).toFixed(3));
    historyVolPoints.push({
      date: rollingVols[i].date,
      vol30d: ptVol,
      volMA: maVal,
      ratio: ptRatio,
    });
  }

  const latest = historyVolPoints[historyVolPoints.length - 1];
  const current30dVol = latest.vol30d;
  const movingAvgVol = latest.volMA;
  const ratio = Number((current30dVol / Math.max(0.1, movingAvgVol)).toFixed(3));
  const spreadPct = Number(((ratio - 1) * 100).toFixed(1));

  // Historical percentile of current volatility
  const allVols = rollingVols.map((v) => v.vol);
  const belowCount = allVols.filter((v) => v <= current30dVol).length;
  const percentile30d = Math.round((belowCount / allVols.length) * 100);

  const isCritical = ratio >= thresholdMultiplier;
  const isElevated = !isCritical && ratio >= 1.15;
  const riskLevel: 'LOW' | 'ELEVATED' | 'CRITICAL' = isCritical
    ? 'CRITICAL'
    : isElevated
    ? 'ELEVATED'
    : 'LOW';

  let diagnosis = '';
  let recommendation = '';

  if (isCritical) {
    diagnosis = `Régimen de Shock de Volatilidad: La volatilidad actual a 30 días (${current30dVol}%) supera en un ${Math.abs(spreadPct)}% su promedio móvil histórico (${movingAvgVol}%), rebasando el umbral crítico de ${((thresholdMultiplier - 1) * 100).toFixed(0)}%.`;
    recommendation = `Reducción preventiva de apalancamiento: Ensanchar márgenes de stop-loss para mitigar barridos por ruido y disminuir el tamaño de posición (sizing al 25%-50% de la asignación normal). Alta probabilidad de oscilaciones no gaussianas y expansión de colas pesadas.`;
  } else if (isElevated) {
    diagnosis = `Expansión Moderada de Volatilidad: La volatilidad de 30 días (${current30dVol}%) se sitúa un ${spreadPct}% por encima de su media móvil (${movingAvgVol}%), aproximándose a niveles de alerta.`;
    recommendation = `Monitoreo estrecho de soporte/resistencia: Se recomienda gestionar las coberturas tácticas y ajustar el trailing-stop sin forzar compras agresivas hasta que la dispersión se estabilice.`;
  } else {
    diagnosis = `Régimen de Volatilidad Estable / Comprimida: La volatilidad a 30 días (${current30dVol}%) se encuentra ${spreadPct <= 0 ? `${Math.abs(spreadPct)}% por debajo` : `alineada`} con su promedio móvil (${movingAvgVol}%).`;
    recommendation = `Condiciones operativas óptimas: Ejecución con position sizing estándar del 100% y ratios de riesgo/beneficio institucionales sin presión de deslizamiento excesivo.`;
  }

  return {
    current30dVol,
    movingAvgVol,
    ratio,
    spreadPct,
    isCritical,
    isElevated,
    riskLevel,
    thresholdMultiplier,
    percentile30d,
    historyVolPoints,
    recommendation,
    diagnosis,
  };
}

/**
 * Calculates the Corwin-Schultz (2012) High-Low Bid-Ask Spread Estimador.
 * Uses 2-day rolling High and Low prices to isolate the bid-ask spread
 * from daily continuous diffusion volatility:
 * 
 * beta  = [ln(H1/L1)]^2 + [ln(H2/L2)]^2
 * gamma = [ln(max(H1,H2) / min(L1,L2))]^2
 * alpha = (sqrt(2*beta) - sqrt(beta)) / (3 - 2*sqrt(2)) - sqrt(gamma / (3 - 2*sqrt(2)))
 * S     = 2*(exp(alpha) - 1) / (1 + exp(alpha))
 */
export function calculateCorwinSchultzSpread(
  history: StockPricePoint[],
  currentPrice?: number,
  targetProfitPct = 5.0
): CorwinSchultzAnalysis {
  const fallbackPrice = currentPrice || (history && history.length > 0 ? history[history.length - 1].close : 100);

  if (!history || history.length < 3) {
    const defaultSpread = 0.12;
    return {
      currentSpreadPct: defaultSpread,
      spread20dMeanPct: defaultSpread,
      spreadChangePct: 0,
      roundtripCostPct: Number((defaultSpread * 2).toFixed(3)),
      roundtripCostNominal: Number(((defaultSpread * 2 / 100) * fallbackPrice).toFixed(3)),
      beta: 0.0004,
      gamma: 0.0006,
      alpha: 0.0012,
      liquidityTier: 'Alta Liquidez (Institucional)',
      liquidityScore: 92,
      edgeRatio: Number((targetProfitPct / (defaultSpread * 2)).toFixed(1)),
      edgeVerdict: 'Fricción Despreciable',
      suggestedStopLossBuffer: Number((1.5 * (defaultSpread / 100) * fallbackPrice).toFixed(2)),
      breakoutViability: 'Validada por Libro Denso',
      dictamen: 'Liquidez óptima de grado institucional. Spread implícito ultra-estrecho que garantiza mínima fricción en entradas y salidas a mercado.',
      historyPoints: [],
    };
  }

  const c = 3 - 2 * Math.SQRT2; // 3 - 2*sqrt(2) ≈ 0.171572875
  const points: CorwinSchultzPoint[] = [];

  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];

    const h1 = Math.max(prev.high || prev.close, prev.close, 1e-4);
    const l1 = Math.max(1e-4, Math.min(prev.low || prev.close, prev.close));
    const h2 = Math.max(curr.high || curr.close, curr.close, 1e-4);
    const l2 = Math.max(1e-4, Math.min(curr.low || curr.close, curr.close));

    // Prevent log(1) == 0 issues by ensuring h > l
    const safeH1 = h1 <= l1 ? l1 * 1.0002 : h1;
    const safeH2 = h2 <= l2 ? l2 * 1.0002 : h2;

    const logHL1 = Math.log(safeH1 / l1);
    const logHL2 = Math.log(safeH2 / l2);

    const beta = Math.pow(logHL1, 2) + Math.pow(logHL2, 2);

    const hMax = Math.max(safeH1, safeH2);
    const lMin = Math.min(l1, l2);
    const safeHMax = hMax <= lMin ? lMin * 1.0002 : hMax;

    const gamma = Math.pow(Math.log(safeHMax / lMin), 2);

    const term1 = (Math.sqrt(2 * beta) - Math.sqrt(beta)) / c;
    const term2 = Math.sqrt(gamma / c);
    const rawAlpha = term1 - term2;

    // Standard Corwin-Schultz truncation: negative spreads truncated to 0
    const alpha = Math.max(0, rawAlpha);

    // S = 2 * (e^alpha - 1) / (1 + e^alpha)
    const expAlpha = Math.exp(alpha);
    const spreadFraction = (2 * (expAlpha - 1)) / (1 + expAlpha);
    const spreadPct = Number((spreadFraction * 100).toFixed(3));

    points.push({
      date: curr.date,
      spreadPct: isNaN(spreadPct) ? 0.05 : spreadPct,
      beta: Number(beta.toFixed(6)),
      gamma: Number(gamma.toFixed(6)),
      alpha: Number(alpha.toFixed(6)),
      high: curr.high || curr.close,
      low: curr.low || curr.close,
    });
  }

  // 20-day window or available points
  const recentWindow = points.slice(-20);
  const spread20dMeanPct = Number(
    (recentWindow.reduce((acc, p) => acc + p.spreadPct, 0) / Math.max(1, recentWindow.length)).toFixed(3)
  );

  // Latest 3 points weighted to capture immediate state without single-tick freak anomaly
  const last3 = points.slice(-3);
  const currentSpreadPct = last3.length > 0
    ? Number((last3.reduce((acc, p) => acc + p.spreadPct, 0) / last3.length).toFixed(3))
    : spread20dMeanPct;

  const latestPoint = points[points.length - 1] || { beta: 0.0004, gamma: 0.0006, alpha: 0.001 };
  const spreadChangePct = spread20dMeanPct > 0
    ? Number((((currentSpreadPct - spread20dMeanPct) / spread20dMeanPct) * 100).toFixed(1))
    : 0;

  const roundtripCostPct = Number((currentSpreadPct * 2).toFixed(3));
  const effectivePrice = currentPrice || (history[history.length - 1]?.close || 100);
  const roundtripCostNominal = Number(((roundtripCostPct / 100) * effectivePrice).toFixed(3));

  // Edge Ratio = Target Profit % / Roundtrip Spread Cost %
  const edgeRatio = roundtripCostPct > 0
    ? Number((Math.abs(targetProfitPct) / roundtripCostPct).toFixed(1))
    : 25.0;

  let edgeVerdict: 'Fricción Despreciable' | 'Fricción Aceptable' | 'Fricción Elevada' | 'Operativa Inviable';
  if (edgeRatio >= 8.0) {
    edgeVerdict = 'Fricción Despreciable';
  } else if (edgeRatio >= 4.0) {
    edgeVerdict = 'Fricción Aceptable';
  } else if (edgeRatio >= 2.0) {
    edgeVerdict = 'Fricción Elevada';
  } else {
    edgeVerdict = 'Operativa Inviable';
  }

  let liquidityTier: 'Alta Liquidez (Institucional)' | 'Liquidez Normal / Fricción Moderada' | 'Baja Liquidez / Alerta de Horquilla' | 'Iliquidez Severa';
  let liquidityScore = 80;
  let breakoutViability: 'Validada por Libro Denso' | 'Precaución por Horquilla' | 'Riesgo de Falso Breakout';

  if (currentSpreadPct <= 0.15) {
    liquidityTier = 'Alta Liquidez (Institucional)';
    liquidityScore = Math.max(88, Math.min(99, Math.round(100 - (currentSpreadPct / 0.15) * 12)));
    breakoutViability = 'Validada por Libro Denso';
  } else if (currentSpreadPct <= 0.35) {
    liquidityTier = 'Liquidez Normal / Fricción Moderada';
    liquidityScore = Math.max(65, Math.min(87, Math.round(87 - ((currentSpreadPct - 0.15) / 0.20) * 22)));
    breakoutViability = 'Validada por Libro Denso';
  } else if (currentSpreadPct <= 0.65) {
    liquidityTier = 'Baja Liquidez / Alerta de Horquilla';
    liquidityScore = Math.max(40, Math.min(64, Math.round(64 - ((currentSpreadPct - 0.35) / 0.30) * 24)));
    breakoutViability = 'Precaución por Horquilla';
  } else {
    liquidityTier = 'Iliquidez Severa';
    liquidityScore = Math.max(10, Math.min(39, Math.round(39 - ((currentSpreadPct - 0.65) / 1.0) * 29)));
    breakoutViability = 'Riesgo de Falso Breakout';
  }

  // Recommended buffer for SL
  const suggestedStopLossBuffer = Number((1.5 * (currentSpreadPct / 100) * effectivePrice).toFixed(2));

  // Construct rigorous institutional dictamen
  let dictamen = '';
  if (liquidityTier === 'Alta Liquidez (Institucional)') {
    dictamen = `Condiciones de Ejecución Óptima: El spread implícito Corwin-Schultz es de ${currentSpreadPct}% (coste de ida y vuelta: ${roundtripCostPct}%), lo que refleja un libro de órdenes profundo y dominado por creadores de mercado institucionales. Las rupturas tácticas disfrutan de una absorción limpia sin riesgo significativo de horquilla y el Edge Ratio (${edgeRatio}x sobre el TP estimado de ${targetProfitPct}%) confirma que la fricción es despreciable.`;
  } else if (liquidityTier === 'Liquidez Normal / Fricción Moderada') {
    dictamen = `Condiciones Operativas Estándar: El spread implícito se sitúa en ${currentSpreadPct}% con una media de 20 días de ${spread20dMeanPct}%. Fricción de entrada/salida asumible para estrategias de medio plazo (Edge Ratio ${edgeRatio}x). Se sugiere emplear órdenes límite o validar con volumen en rupturas intradiarias para mitigar el slippage.`;
  } else if (liquidityTier === 'Baja Liquidez / Alerta de Horquilla') {
    dictamen = `Precaución por Dilatación de Horquilla: El spread implícito asciende a ${currentSpreadPct}%, superando el umbral de confort del 0.35%. Existe un riesgo moderado de que las rupturas de máximos sean barridos por falta de contrapartida. Se aconseja añadir un colchón de ${suggestedStopLossBuffer} en el Stop Loss para evitar ejecuciones accidentales por oscilación del Bid/Ask.`;
  } else {
    dictamen = `Alerta de Iliquidez y Vacío de Libro: El spread implícito de Corwin-Schultz de ${currentSpreadPct}% es severo (fricción total ${roundtripCostPct}%). El Edge Ratio (${edgeRatio}x) indica que el coste de transacción compromete gravemente la rentabilidad esperada. Alta vulnerabilidad a trampas de mercado y deslizamiento adverso.`;
  }

  return {
    currentSpreadPct,
    spread20dMeanPct,
    spreadChangePct,
    roundtripCostPct,
    roundtripCostNominal,
    beta: latestPoint.beta,
    gamma: latestPoint.gamma,
    alpha: latestPoint.alpha,
    liquidityTier,
    liquidityScore,
    edgeRatio,
    edgeVerdict,
    suggestedStopLossBuffer,
    breakoutViability,
    dictamen,
    historyPoints: points.slice(-30), // Last 30 daily points for visualization
  };
}

export interface TacticalScoreBreakdown {
  vectorScore: number; // 0 to 35 pts
  quantumScore: number; // 0 to 25 pts
  rrScore: number;      // 0 to 25 pts
  hurstScore: number;   // 0 to 15 pts
  totalScore: number;   // 0 to 100 pts
}

/**
 * Canonical unified forward-looking Tactical Score formula (0 - 100 pts).
 * Guaranteed to produce identical, reproducible scores across Escáner, Mi Cartera, and Comparador IA.
 */
export function calculateCanonicalTacticalScore(params: {
  actionSignalType?: string;
  isBull?: boolean;
  takeProfit1Pct?: number;
  stopLossPct?: number;
  confidenceScore?: number;
  bullishProb?: number;
  vonNeumannEntropy?: number;
  hurstExponent?: number;
  vaeLatentRegime?: string;
  vaeSurpriseIndex?: number;
  isHarmonic?: boolean;
}): TacticalScoreBreakdown {
  const isBull = params.isBull ?? (params.actionSignalType === 'bullish' || (params.bullishProb ?? 0.5) >= 0.5);
  const isBear = params.actionSignalType === 'bearish' || (!isBull && (params.bullishProb ?? 0.5) < 0.45);

  const takeProfit1Pct = typeof params.takeProfit1Pct === 'number' && params.takeProfit1Pct > 0 ? params.takeProfit1Pct : 6.5;
  const stopLossPct = typeof params.stopLossPct === 'number' && params.stopLossPct > 0 ? params.stopLossPct : 4.0;

  // 1. Vector Predictivo a 14 Días (0 a 35 pts)
  const cleanProjRet = isBear ? -takeProfit1Pct : takeProfit1Pct;
  const cleanConf = Number(((params.confidenceScore ?? 75) / 100).toFixed(2));
  const scoreVector = Math.round(
    cleanProjRet >= 0
      ? Math.max(0, Math.min(35, (14 + cleanProjRet * 2.8) * (0.6 + 0.4 * cleanConf)))
      : Math.max(0, Math.min(35, 14 + cleanProjRet * 2.0))
  );

  // 2. Coherencia y Probabilidad Cuántica HQMM (0 a 25 pts)
  const pBull = Number((params.bullishProb ?? (isBull ? 0.65 : 0.35)).toFixed(3));
  const entropyBits = Number((params.vonNeumannEntropy ?? 0.65 * Math.log2(3)).toFixed(3));
  const entropyNorm = Math.min(1, Math.max(0, entropyBits / Math.log2(3)));
  const baseProb = pBull * 15;
  const coherenceBonus = entropyNorm < 0.85 ? ((0.85 - entropyNorm) / 0.85) * 10 : 0;
  const scoreQuantum = Math.round(Math.max(0, Math.min(25, baseProb + coherenceBonus)));

  // 3. Asimetría Táctica Riesgo / Recompensa (R/R vs Stop 2N) (0 a 25 pts)
  const rr = stopLossPct > 0 ? Number((takeProfit1Pct / stopLossPct).toFixed(2)) : 1.5;
  const scoreRR = Math.round(Math.max(0, Math.min(25, (rr / 2.5) * 18 + (stopLossPct <= 6.0 ? 5 : 2))));

  // 4. Inercia Fractal Hurst & VAE Temporal (0 a 15 pts)
  const hurst = Number((params.hurstExponent ?? 0.50).toFixed(3));
  let rawHurst = 6;
  if (isBull) {
    rawHurst = hurst > 0.50 ? 6 + ((hurst - 0.50) / 0.20) * 6 : 6 - ((0.50 - hurst) / 0.20) * 4;
  } else {
    rawHurst = hurst > 0.50 ? 6 - ((hurst - 0.50) / 0.20) * 5 : 6 + ((0.50 - hurst) / 0.20) * 4;
  }

  // VAE Temporal Latent Coherence Modifier (+3 pts stable, +1 pt transition, -3 pts shock)
  let vaeBonus = 0;
  if (params.vaeLatentRegime) {
    if (params.vaeLatentRegime === 'Régimen Latente Estable (Prior Coherente)') {
      vaeBonus = 3;
    } else if (params.vaeLatentRegime === 'Transición de Régimen / Dispersión') {
      vaeBonus = 1;
    } else if (params.vaeLatentRegime === 'Shock Estocástico Fuera de Distribución') {
      vaeBonus = -3;
    }
  } else if (typeof params.vaeSurpriseIndex === 'number') {
    vaeBonus = params.vaeSurpriseIndex < 1.3 ? 3 : params.vaeSurpriseIndex > 1.8 ? -3 : 1;
  } else {
    vaeBonus = params.isHarmonic ?? true ? 3 : -3;
  }

  const scoreHurst = Math.round(Math.max(0, Math.min(15, rawHurst + vaeBonus)));

  const totalScore = Math.min(100, Math.max(0, scoreVector + scoreQuantum + scoreRR + scoreHurst));

  return {
    vectorScore: scoreVector,
    quantumScore: scoreQuantum,
    rrScore: scoreRR,
    hurstScore: scoreHurst,
    totalScore,
  };
}

/**
 * Calculates the Tactical Score from a ScannedTickerResult (Escáner & Mi Cartera)
 */
export function calculateTacticalScoreFromScannedTicker(item: Partial<ScannedTickerResult>): TacticalScoreBreakdown {
  if (typeof item.tacticalScore === 'number' && !isNaN(item.tacticalScore) && item.tacticalScoreBreakdown) {
    return {
      ...item.tacticalScoreBreakdown,
      totalScore: item.tacticalScore,
    };
  }

  const isBull = item.actionSignalType === 'bullish' || (item.bullishProb ?? 0.5) >= 0.5;

  return calculateCanonicalTacticalScore({
    actionSignalType: item.actionSignalType,
    isBull,
    takeProfit1Pct: item.takeProfit1Pct,
    stopLossPct: item.stopLossPct,
    confidenceScore: item.confidenceScore,
    bullishProb: item.bullishProb,
    vonNeumannEntropy: item.vonNeumannEntropy,
    hurstExponent: item.hurstExponent,
    vaeLatentRegime: item.outlierMetrics?.helmholtzSurprise
      ? (item.outlierMetrics.helmholtzSurprise > 1.8 ? 'Shock Estocástico Fuera de Distribución' : 'Régimen Latente Estable (Prior Coherente)')
      : undefined,
    vaeSurpriseIndex: item.outlierMetrics?.helmholtzSurprise,
    isHarmonic: item.thermodynamicRegime ? !item.thermodynamicRegime.includes('Shock') : true,
  });
}

/**
 * Calculates the Tactical Score from a full ForecastResult (Dashboard & Comparador IA)
 */
export function calculateTacticalScoreFromForecast(forecast: Partial<ForecastResult>): TacticalScoreBreakdown {
  if (typeof forecast.tacticalScore === 'number' && !isNaN(forecast.tacticalScore) && forecast.tacticalScoreBreakdown) {
    return {
      ...forecast.tacticalScoreBreakdown,
      totalScore: forecast.tacticalScore,
    };
  }

  const pb = forecast.aiSynthesis?.operationalPlaybook;
  const currentPrice = forecast.quote?.currentPrice || forecast.quote?.price || 1;
  const lastRegime = forecast.quantumRegimes?.[forecast.quantumRegimes.length - 1];
  const vaeDiag = forecast.temporalVaeDiagnostics || forecast.helmholtzDiagnostics;

  const takeProfit1Pct = pb?.takeProfit1 && currentPrice > 0
    ? Number((Math.abs((pb.takeProfit1 - currentPrice) / currentPrice) * 100).toFixed(2))
    : 6.5;
  const stopLossPct = pb?.stopLoss && currentPrice > 0
    ? Number((Math.abs((currentPrice - pb.stopLoss) / currentPrice) * 100).toFixed(2))
    : 4.0;

  return calculateCanonicalTacticalScore({
    actionSignalType: pb?.actionSignalType || (lastRegime?.dominantRegime === 'Bullish' ? 'bullish' : 'neutral'),
    takeProfit1Pct,
    stopLossPct,
    confidenceScore: pb?.confidenceScore ?? (forecast.llmAnalysis?.confidenceScore ?? 75),
    bullishProb: lastRegime?.bullishProb,
    vonNeumannEntropy: lastRegime?.vonNeumannEntropy,
    hurstExponent: forecast.fractal?.hurstExponent,
    vaeLatentRegime: vaeDiag?.latentRegime,
    vaeSurpriseIndex: vaeDiag?.latestSurpriseIndex,
    isHarmonic: vaeDiag?.latentRegime ? vaeDiag.latentRegime !== 'Shock Estocástico Fuera de Distribución' : true,
  });
}

