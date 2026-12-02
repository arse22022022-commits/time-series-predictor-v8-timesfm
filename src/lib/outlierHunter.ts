import { StockPricePoint, OutlierHunterMetrics } from '../types';
import { calculateWilderN, calculateDonchianChannels } from './turtleEngine';

/**
 * Calculates Sample Kurtosis (Excess Kurtosis over Normal distribution = 0)
 * Normal = 0, Leptokurtic (fat tails) > 0, Platykurtic < 0.
 * Mandelbrotian financial markets typically exhibit excess kurtosis K in [1.5, 12.0].
 */
export function calculateSampleKurtosis(returns: number[]): number {
  if (!returns || returns.length < 8) return 0.0;

  const n = returns.length;
  const mean = returns.reduce((a, b) => a + b, 0) / n;
  
  let m2 = 0;
  let m4 = 0;
  for (let i = 0; i < n; i++) {
    const diff = returns[i] - mean;
    const diff2 = diff * diff;
    m2 += diff2;
    m4 += diff2 * diff2;
  }

  const variance = m2 / n;
  if (variance <= 1e-12) return 0.0;

  const moment4 = m4 / n;
  // Excess Kurtosis: (m4 / s^4) - 3 with finite-sample correction
  const kurtosis = (moment4 / (variance * variance)) - 3;
  return Number(kurtosis.toFixed(2));
}

/**
 * Computes Hill Estimator for Power-Law Fat-Tail Index Alpha:
 * P(|R| > x) ~ x^(-alpha)
 * As alpha -> 2.0 (Lévy-Stable regime, infinite variance), extreme outliers dominate.
 * Typical equities: alpha between 2.2 and 4.0.
 */
export function calculateTailAlpha(returns: number[], topPercent = 0.15): number {
  if (!returns || returns.length < 15) return 3.2;

  const absReturns = returns.map((r) => Math.abs(r)).filter((r) => r > 1e-6);
  if (absReturns.length < 15) return 3.2;

  absReturns.sort((a, b) => b - a); // descending
  const k = Math.max(4, Math.floor(absReturns.length * topPercent));
  const threshold = absReturns[k];

  if (threshold <= 1e-6) return 3.2;

  let sumLog = 0;
  for (let i = 0; i < k; i++) {
    sumLog += Math.log(absReturns[i] / threshold);
  }

  if (sumLog <= 1e-6) return 3.2;

  const alpha = k / sumLog;
  return Number(Math.max(1.2, Math.min(6.0, alpha)).toFixed(2));
}

/**
 * Calculates Volatility Squeeze / Coiled Spring Metric:
 * Measures whether current 20-day Donchian Channel range is compressed
 * relative to the past 60-120 days of historical volatility.
 * Percentile <= 25% indicates a tightly wound spring ready for an explosive breakout.
 */
export function calculateVolatilitySqueeze(
  history: StockPricePoint[],
  currentPrice: number
): {
  channelWidthPct: number;
  historicalPercentile: number;
  isCompressed: boolean;
  squeezeDescription: string;
} {
  if (!history || history.length < 25) {
    return {
      channelWidthPct: 5.0,
      historicalPercentile: 50,
      isCompressed: false,
      squeezeDescription: 'Datos insuficientes para cálculo de compresión.',
    };
  }

  const donchian20 = calculateDonchianChannels(history, 20);
  const widths: number[] = [];

  for (let i = 20; i < history.length; i++) {
    const up = donchian20.upper[i];
    const low = donchian20.lower[i];
    const p = history[i].close;
    if (up != null && low != null && p > 0) {
      widths.push(((up - low) / p) * 100);
    }
  }

  if (widths.length === 0) {
    return {
      channelWidthPct: 5.0,
      historicalPercentile: 50,
      isCompressed: false,
      squeezeDescription: 'Ancho de canal no disponible.',
    };
  }

  const latestWidth = widths[widths.length - 1];
  const sortedWidths = [...widths].sort((a, b) => a - b);
  const rank = sortedWidths.findIndex((w) => w >= latestWidth);
  const percentile = Math.round((Math.max(0, rank) / sortedWidths.length) * 100);

  const isCompressed = percentile <= 25;
  const squeezeDescription = isCompressed
    ? `Muelle de volatilidad fuertemente comprimido (Percentil ${percentile}%). Fase pre-outlier inminente.`
    : percentile >= 75
    ? `Volatilidad en fase de expansión alta (Percentil ${percentile}%).`
    : `Volatilidad en régimen moderado estándar (Percentil ${percentile}%).`;

  return {
    channelWidthPct: Number(latestWidth.toFixed(2)),
    historicalPercentile: percentile,
    isCompressed,
    squeezeDescription,
  };
}

/**
 * Core Outlier Hunter Quantitative Metric Computer
 * Unifies Mandelbrot tail physics, volatility squeeze, Helmholtz surprise, and asymmetric trailing stops.
 */
export function computeOutlierHunterMetrics(
  history: StockPricePoint[],
  currentPrice: number,
  hurstExponent = 0.50,
  helmholtzSurprise = 1.0,
  capital = 10000,
  riskPct = 1.0,
  preferredBias: 'bullish' | 'bearish' | 'neutral' | 'reversion' = 'neutral'
): OutlierHunterMetrics {
  const safePrice = currentPrice > 0 ? currentPrice : 100;

  if (!history || history.length < 20) {
    const isBearBias = preferredBias === 'bearish';
    return {
      kurtosis: 0.0,
      tailAlpha: 3.2,
      isFatTailed: false,
      squeezePercentile: 50,
      channelWidthPct: 5.0,
      isCompressed: false,
      helmholtzSurprise: Number(helmholtzSurprise.toFixed(2)),
      hurstPersistence: Number(hurstExponent.toFixed(3)),
      outlierStatus: 'INSUFFICIENT_CONVEXITY',
      statusLabel: 'Sin Convexidad Activa',
      convexityRatio: '1 : 2.5',
      trailingStop2N: Number((safePrice * (isBearBias ? 1.05 : 0.95)).toFixed(2)),
      trailingStopDistancePct: 5.0,
      suggestedUnitShares: 10,
      riskPerShare: Number((safePrice * 0.05).toFixed(2)),
      tacticalPlaybook: isBearBias
        ? 'Sin ruptura Donchian confirmada aún. Esperar perforación bajista del canal o compresión antes de activar cobertura.'
        : 'Esperar señal de compresión o ruptura de canal Donchian.',
      breakoutDirection: 'NONE',
      donchian20High: safePrice * 1.05,
      donchian20Low: safePrice * 0.95,
      n: safePrice * 0.025,
      nPct: 2.5,
    };
  }

  // 1. Log returns for tail kurtosis and Hill alpha
  const returns: number[] = [];
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1].close;
    const cur = history[i].close;
    if (prev > 0 && cur > 0) {
      returns.push(Math.log(cur / prev));
    }
  }

  const kurtosis = calculateSampleKurtosis(returns);
  const tailAlpha = calculateTailAlpha(returns);
  const isFatTailed = kurtosis > 1.2 || tailAlpha < 2.9;

  // 2. Volatility squeeze
  const squeeze = calculateVolatilitySqueeze(history, safePrice);

  // 3. Dennis & Eckhardt N volatility unit
  const { latestN } = calculateWilderN(history, 20);
  const n = Math.max(0.01, latestN);
  const nPct = Number(((n / safePrice) * 100).toFixed(2));

  // 4. Donchian 20 and 55 channels
  const donchian20 = calculateDonchianChannels(history, 20);
  const donchian55 = calculateDonchianChannels(history, 55);

  const curHigh20 = donchian20.upper[donchian20.upper.length - 1] ?? safePrice * 1.05;
  const curLow20 = donchian20.lower[donchian20.lower.length - 1] ?? safePrice * 0.95;
  const curHigh55 = donchian55.upper[donchian55.upper.length - 1] ?? curHigh20;
  const curLow55 = donchian55.lower[donchian55.lower.length - 1] ?? curLow20;

  // 5. Breakout detection
  const isLongBreakout = safePrice >= curHigh20;
  const isShortBreakout = safePrice <= curLow20;
  const breakoutDirection: 'LONG' | 'SHORT' | 'NONE' = isLongBreakout
    ? 'LONG'
    : isShortBreakout
    ? 'SHORT'
    : 'NONE';

  // 6. Dynamic 2N Trailing Stop (no capped take-profit)
  // Align standby trailing stop direction with committee bias when no Donchian breakout is active
  const trailingStop2NLong = Number((safePrice - 2 * n).toFixed(2));
  const trailingStop2NShort = Number((safePrice + 2 * n).toFixed(2));
  const useShortTrailing = isShortBreakout || (!isLongBreakout && preferredBias === 'bearish');
  const trailingStop2N = useShortTrailing ? trailingStop2NShort : trailingStop2NLong;
  const trailingStopDistancePct = Number(((Math.abs(safePrice - trailingStop2N) / safePrice) * 100).toFixed(2));

  // 7. Volatility Unit Sizing
  const riskBudget = capital * (riskPct / 100);
  const riskPerShare = Number((2 * n).toFixed(2));
  const suggestedUnitShares = riskPerShare > 0 ? Math.max(1, Math.floor(riskBudget / riskPerShare)) : 10;

  // 8. Theoretical Convexity Ratio (Outlier potential)
  // Since Outliers capture 6N to 14N moves with 2N risk, asymmetric payoff is between 1:3.0 and 1:8.0
  const convexityMultiplier = isFatTailed
    ? (hurstExponent > 0.58 ? 7.2 : 5.4)
    : (hurstExponent > 0.58 ? 4.8 : 3.2);
  const convexityRatio = `1 : ${convexityMultiplier.toFixed(1)}`;

  // 9. Regime Classification
  let outlierStatus: OutlierHunterMetrics['outlierStatus'] = 'INSUFFICIENT_CONVEXITY';
  let statusLabel = 'Sin Convexidad Activa';
  let tacticalPlaybook = preferredBias === 'bearish'
    ? `Sin ruptura de canal Donchian todavía (en rango entre $${curLow20.toFixed(2)} y $${curHigh20.toFixed(2)}). Outlier Hunter no activa compra larga: espera ruptura bajista < $${curLow20.toFixed(2)} para acompañar cobertura con Trailing Stop +2N ($${trailingStop2NShort.toFixed(2)}).`
    : 'Activo en fluctuación gaussiana estándar sin ruptura Donchian. Mantener filtros activos y esperar compresión o ruptura.';

  if (isLongBreakout && hurstExponent > 0.53) {
    outlierStatus = 'OUTLIER_LONG_EXPLOSION';
    statusLabel = 'Ruptura Outlier Alcista';
    tacticalPlaybook = `Ruptura alcista confirmada de Canal Donchian ($${curHigh20.toFixed(2)}). Exponente Hurst ${hurstExponent.toFixed(2)} ratifica inercia fractal. Entrada con 1 Unidad (${suggestedUnitShares} acc.), Trailing Stop dinámico a $${trailingStop2N} (-2N). ¡No fijar Take Profit, dejar correr la cola derecha!`;
  } else if (isShortBreakout && hurstExponent > 0.53) {
    outlierStatus = 'OUTLIER_SHORT_EXPLOSION';
    statusLabel = 'Ruptura Outlier Bajista';
    tacticalPlaybook = `Ruptura bajista de Canal Donchian ($${curLow20.toFixed(2)}). Shock de caída persistente con Hurst ${hurstExponent.toFixed(2)}. Posición corta/cobertura con Trailing Stop a $${trailingStop2N} (+2N).`;
  } else if (squeeze.isCompressed || helmholtzSurprise >= 1.4) {
    outlierStatus = 'COMPRESSION_PRE_OUTLIER';
    statusLabel = 'Compresión Pre-Outlier (Resorte)';
    tacticalPlaybook = preferredBias === 'bearish'
      ? `Muelle de volatilidad en compresión (Percentil ${squeeze.historicalPercentile}%, sorpresa VAE ${helmholtzSurprise.toFixed(1)}σ). Dado el sesgo bajista del Comité IA, priorizar disparo en corto/cobertura si perfora $${curLow20.toFixed(2)} (Stop +2N en $${trailingStop2NShort.toFixed(2)}); anular sesgo bajista solo si supera $${curHigh20.toFixed(2)}.`
      : `Muelle de volatilidad en compresión máxima (Percentil ${squeeze.historicalPercentile}%). Sorpresa VAE de ${helmholtzSurprise.toFixed(1)}σ. Preparar órdenes condicionales Stop de compra en $${curHigh20.toFixed(2)} y venta en $${curLow20.toFixed(2)}.`;
  } else if (isFatTailed) {
    statusLabel = 'Régimen de Colas Pesadas';
    tacticalPlaybook = preferredBias === 'bearish'
      ? `Distribución leptocúrtica (Kurtosis ${kurtosis}, Alfa ${tailAlpha}) aún dentro del rango Donchian. Sin ruptura activa: el sistema espera confirmación bajo $${curLow20.toFixed(2)} para alinear convexidad bajista con el Comité IA (Stop cobertura +2N en $${trailingStop2NShort.toFixed(2)}).`
      : `Distribución leptocúrtica con Kurtosis ${kurtosis} y Alfa ${tailAlpha}. El activo es propenso a colas Mandelbrotianas; vigilar bandas Donchian de 20 y 55 sesiones.`;
  }

  return {
    kurtosis,
    tailAlpha,
    isFatTailed,
    squeezePercentile: squeeze.historicalPercentile,
    channelWidthPct: squeeze.channelWidthPct,
    isCompressed: squeeze.isCompressed,
    vaeSurprise: Number(helmholtzSurprise.toFixed(2)),
    helmholtzSurprise: Number(helmholtzSurprise.toFixed(2)),
    hurstPersistence: Number(hurstExponent.toFixed(3)),
    outlierStatus,
    statusLabel,
    convexityRatio,
    trailingStop2N,
    trailingStopDistancePct,
    suggestedUnitShares,
    riskPerShare,
    tacticalPlaybook,
    breakoutDirection,
    donchian20High: curHigh20,
    donchian20Low: curLow20,
    donchian55High: curHigh55,
    donchian55Low: curLow55,
    n,
    nPct,
  };
}
