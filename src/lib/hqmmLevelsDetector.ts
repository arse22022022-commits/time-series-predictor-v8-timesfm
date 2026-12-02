import { ForecastResult, HQMMKeyLevel, HQMMVisualNotification, ScannedTickerResult } from '../types';
import { calculateDonchianChannels } from './turtleEngine';

export type { HQMMKeyLevel, HQMMVisualNotification };

/**
 * Detects key price levels computed by the Hidden Quantum Markov Model (HQMM):
 * - R2: Extended Fractal Quantum Resistance (Ceiling of dispersion)
 * - R1: Immediate Quantum Upper Boundary (Upper Coherence Band e^+1.96*sigma*tau^H)
 * - P: Central Quantum Drift Pivot (Operator evolution expectation)
 * - S1: Immediate Quantum Lower Boundary (Lower Coherence Band e^-1.96*sigma*tau^H)
 * - S2: Critical Fractal Quantum Support (Floor of dispersion)
 *
 * It also detects whether the current price has crossed or is actively testing these levels,
 * emitting structured visual notifications for the Dashboard.
 */

export interface HQMMDetectionSummary {
  levels: HQMMKeyLevel[];
  notifications: HQMMVisualNotification[];
  hasCriticalAlerts: boolean;
  hasCrossedLevels: boolean;
  dominantStatus: 'breakout' | 'breakdown' | 'testing' | 'normal';
}

export function detectHQMMKeyLevels(forecast: ForecastResult | null): HQMMDetectionSummary {
  if (!forecast || !forecast.quote) {
    return {
      levels: [],
      notifications: [],
      hasCriticalAlerts: false,
      hasCrossedLevels: false,
      dominantStatus: 'normal',
    };
  }

  const { symbol, quote, futureWindow, historical, quantumRegimes } = forecast;
  const currentPrice = quote.currentPrice || 0;
  const currency = quote.currency || 'EUR';
  const currencySymbol = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency;

  // Previous reference price (either previous close or previous bar close)
  const prevClose =
    quote.previousClose && quote.previousClose > 0
      ? quote.previousClose
      : historical && historical.length >= 2
      ? historical[historical.length - 2].close
      : currentPrice - (quote.change || 0);

  const hqmmUpper = futureWindow?.hqmmUpper || [];
  const hqmmLower = futureWindow?.hqmmLower || [];
  const hqmmPreds = futureWindow?.hqmmPredictions || [];

  // Key Levels derivation
  const r1Price = hqmmUpper.length > 0 ? Number(hqmmUpper[0].toFixed(2)) : Number((currentPrice * 1.025).toFixed(2));
  const r2Price = hqmmUpper.length > 0 ? Number(Math.max(...hqmmUpper.slice(0, 5)).toFixed(2)) : Number((currentPrice * 1.05).toFixed(2));
  const pPrice = hqmmPreds.length > 0 ? Number(hqmmPreds[0].toFixed(2)) : Number(currentPrice.toFixed(2));
  const s1Price = hqmmLower.length > 0 ? Number(hqmmLower[0].toFixed(2)) : Number((currentPrice * 0.975).toFixed(2));
  const s2Price = hqmmLower.length > 0 ? Number(Math.min(...hqmmLower.slice(0, 5)).toFixed(2)) : Number((currentPrice * 0.95).toFixed(2));

  // Build Key Levels Array
  const levels: HQMMKeyLevel[] = [
    {
      id: 'r2',
      shortName: 'R2',
      name: 'Resistencia Cuántica Fractal (Techo)',
      type: 'resistance',
      price: r2Price,
      description: 'Límite superior de dispersión multi-paso con escalado fractal Mandelbrot (τ^H).',
      distancePercent: Number((((currentPrice - r2Price) / r2Price) * 100).toFixed(2)),
      isCrossed: currentPrice >= r2Price,
      crossDirection: currentPrice >= r2Price ? 'bullish' : null,
      proximityStatus:
        currentPrice >= r2Price
          ? 'crossed_above'
          : Math.abs(currentPrice - r2Price) / r2Price <= 0.01
          ? 'testing'
          : 'normal',
    },
    {
      id: 'r1',
      shortName: 'R1',
      name: 'Resistencia Cuántica Inmediata (Banda Superior)',
      type: 'resistance',
      price: r1Price,
      description: 'Banda superior de coherencia cuántica (95% IC) estimada por la matriz de densidad.',
      distancePercent: Number((((currentPrice - r1Price) / r1Price) * 100).toFixed(2)),
      isCrossed: currentPrice >= r1Price,
      crossDirection: currentPrice >= r1Price ? 'bullish' : null,
      proximityStatus:
        currentPrice >= r1Price
          ? 'crossed_above'
          : Math.abs(currentPrice - r1Price) / r1Price <= 0.012
          ? 'testing'
          : 'normal',
    },
    {
      id: 'p',
      shortName: 'P',
      name: 'Pivote Cuántico Central (Deriva UρU†)',
      type: 'pivot',
      price: pPrice,
      description: 'Trayectoria central esperada bajo la evolución unitaria de estados superpuestos.',
      distancePercent: Number((((currentPrice - pPrice) / pPrice) * 100).toFixed(2)),
      isCrossed: (prevClose < pPrice && currentPrice >= pPrice) || (prevClose > pPrice && currentPrice <= pPrice),
      crossDirection: currentPrice >= pPrice ? 'bullish' : 'bearish',
      proximityStatus:
        currentPrice >= pPrice
          ? 'crossed_above'
          : 'crossed_below',
    },
    {
      id: 's1',
      shortName: 'S1',
      name: 'Soporte Cuántico Inmediato (Banda Inferior)',
      type: 'support',
      price: s1Price,
      description: 'Banda inferior de coherencia cuántica (95% IC) estimada por la matriz de densidad.',
      distancePercent: Number((((currentPrice - s1Price) / s1Price) * 100).toFixed(2)),
      isCrossed: currentPrice <= s1Price,
      crossDirection: currentPrice <= s1Price ? 'bearish' : null,
      proximityStatus:
        currentPrice <= s1Price
          ? 'crossed_below'
          : Math.abs(currentPrice - s1Price) / s1Price <= 0.012
          ? 'testing'
          : 'normal',
    },
    {
      id: 's2',
      shortName: 'S2',
      name: 'Soporte Cuántico Crítico (Suelo)',
      type: 'support',
      price: s2Price,
      description: 'Límite inferior de dispersión multi-paso con escalado fractal Mandelbrot (τ^H).',
      distancePercent: Number((((currentPrice - s2Price) / s2Price) * 100).toFixed(2)),
      isCrossed: currentPrice <= s2Price,
      crossDirection: currentPrice <= s2Price ? 'bearish' : null,
      proximityStatus:
        currentPrice <= s2Price
          ? 'crossed_below'
          : Math.abs(currentPrice - s2Price) / s2Price <= 0.01
          ? 'testing'
          : 'normal',
    },
  ];

  const notifications: HQMMVisualNotification[] = [];
  const now = Date.now();
  const dateStr = new Date(now).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  // 1. Check R1 (Resistencia Cuántica Inmediata)
  if (currentPrice >= r1Price) {
    const isNewCross = prevClose < r1Price;
    const diffPct = Number((((currentPrice - r1Price) / r1Price) * 100).toFixed(2));
    notifications.push({
      id: `${symbol}-r1-breakout-${now}`,
      symbol,
      timestamp: now,
      dateStr,
      title: isNewCross ? '¡Ruptura Alcista de Resistencia Cuántica!' : 'Cotización sobre Resistencia Cuántica',
      message: `${symbol} cotiza en ${currencySymbol}${currentPrice}, superando la Resistencia Cuántica R1 (${currencySymbol}${r1Price}) por un +${diffPct}%.`,
      severity: isNewCross ? 'high' : 'medium',
      type: 'breakout_resistance',
      levelName: 'Resistencia Cuántica R1',
      levelPrice: r1Price,
      currentPrice,
      distancePercent: diffPct,
      tacticalImplication: 'Expansión de volatilidad alcista fuera de la banda cuántica. Se activa señal de aceleración o toma táctica de beneficios si la entropía aumenta.',
    });
  } else if (currentPrice >= r1Price * 0.988) {
    const distPct = Number((((r1Price - currentPrice) / r1Price) * 100).toFixed(2));
    notifications.push({
      id: `${symbol}-r1-test-${now}`,
      symbol,
      timestamp: now,
      dateStr,
      title: 'Aproximación a Resistencia Cuántica R1',
      message: `${symbol} (${currencySymbol}${currentPrice}) se aproxima a solo ${distPct}% de la Resistencia Cuántica R1 (${currencySymbol}${r1Price}).`,
      severity: 'info',
      type: 'test_level',
      levelName: 'Resistencia Cuántica R1',
      levelPrice: r1Price,
      currentPrice,
      distancePercent: -distPct,
      tacticalImplication: 'Zona crítica de rechazo u oscilación. Monitorear si el volumen y el régimen cuántico confirman el breakout.',
    });
  }

  // 2. Check S1 (Soporte Cuántico Inmediato)
  if (currentPrice <= s1Price) {
    const isNewCross = prevClose > s1Price;
    const diffPct = Number((((s1Price - currentPrice) / s1Price) * 100).toFixed(2));
    notifications.push({
      id: `${symbol}-s1-breakdown-${now}`,
      symbol,
      timestamp: now,
      dateStr,
      title: isNewCross ? '¡Perforación Bajista de Soporte Cuántico!' : 'Cotización bajo Soporte Cuántico',
      message: `${symbol} cotiza en ${currencySymbol}${currentPrice}, perforando el Soporte Cuántico S1 (${currencySymbol}${s1Price}) por un -${diffPct}%.`,
      severity: 'critical',
      type: 'breakdown_support',
      levelName: 'Soporte Cuántico S1',
      levelPrice: s1Price,
      currentPrice,
      distancePercent: -diffPct,
      tacticalImplication: 'Riesgo de aceleración bajista tras perder la banda de coherencia cuántica. Considerar activación de coberturas o respetar el Stop Loss.',
    });
  } else if (currentPrice <= s1Price * 1.012) {
    const distPct = Number((((currentPrice - s1Price) / s1Price) * 100).toFixed(2));
    notifications.push({
      id: `${symbol}-s1-test-${now}`,
      symbol,
      timestamp: now,
      dateStr,
      title: 'Zona de Test de Soporte Cuántico S1',
      message: `${symbol} (${currencySymbol}${currentPrice}) se encuentra a solo +${distPct}% del Soporte Cuántico S1 (${currencySymbol}${s1Price}).`,
      severity: 'medium',
      type: 'test_level',
      levelName: 'Soporte Cuántico S1',
      levelPrice: s1Price,
      currentPrice,
      distancePercent: distPct,
      tacticalImplication: 'Zona de absorción de compras o rebote por reversión a la media estocástica. Vigilar soporte.',
    });
  }

  // 3. Check Central Pivot (P) Crosses
  if (prevClose < pPrice && currentPrice >= pPrice) {
    notifications.push({
      id: `${symbol}-pivot-cross-bull-${now}`,
      symbol,
      timestamp: now,
      dateStr,
      title: 'Cruce Alcista del Pivote Cuántico',
      message: `${symbol} ha cruzado al alza el eje de deriva central del modelo HQMM (${currencySymbol}${pPrice}).`,
      severity: 'info',
      type: 'cross_pivot',
      levelName: 'Pivote Central HQMM',
      levelPrice: pPrice,
      currentPrice,
      distancePercent: Number((((currentPrice - pPrice) / pPrice) * 100).toFixed(2)),
      tacticalImplication: 'Cambio de sesgo intradiario a favor del vector de estado alcista.',
    });
  } else if (prevClose > pPrice && currentPrice <= pPrice) {
    notifications.push({
      id: `${symbol}-pivot-cross-bear-${now}`,
      symbol,
      timestamp: now,
      dateStr,
      title: 'Cruce Bajista del Pivote Cuántico',
      message: `${symbol} ha perforado a la baja el eje de deriva central del modelo HQMM (${currencySymbol}${pPrice}).`,
      severity: 'medium',
      type: 'cross_pivot',
      levelName: 'Pivote Central HQMM',
      levelPrice: pPrice,
      currentPrice,
      distancePercent: Number((((currentPrice - pPrice) / pPrice) * 100).toFixed(2)),
      tacticalImplication: 'Debilitamiento intradiario: el precio cae por debajo de la trayectoria de coherencia esperada.',
    });
  }

  // 4. Quantum Decoherence / Von Neumann Entropy Spike Alert
  const latestRegime = quantumRegimes && quantumRegimes.length > 0
    ? quantumRegimes[quantumRegimes.length - 1]
    : null;

  if (latestRegime) {
    const entropyBits = latestRegime.vonNeumannEntropy;
    const entropyNorm = Math.min(1, Math.max(0, entropyBits / Math.log2(3)));

    // Dispara si supera el umbral crítico: 0.85 normalizado (equivalente a 1.35 bits)
    if (entropyNorm >= 0.85) {
      notifications.push({
        id: `${symbol}-decoherence-${now}`,
        symbol,
        timestamp: now,
        dateStr,
        title: 'Alerta de Decoherencia Cuántica (Alta Entropía)',
        message: `Entropía de Von Neumann S = ${entropyBits.toFixed(2)} bits (umbral crítico: 0.85 normalizado ≡ 1.35 bits). La matriz de densidad muestra alta superposición estocástica.`,
        severity: 'high',
        type: 'decoherence',
        levelName: 'Umbral Crítico S > 0.85 (1.35 bits)',
        levelPrice: 0.85,
        currentPrice,
        distancePercent: 0,
        tacticalImplication: 'Elevada probabilidad de oscilaciones imprevistas o falso breakout. Mantener tamaño de posición reducido.',
      });
    }

    // 5. Quantum State Dominance / Collapse
    const isHighEntropyCoexisting = entropyNorm >= 0.85 || entropyBits >= 1.35;

    if (latestRegime.bearishProb >= 0.60) {
      notifications.push({
        id: `${symbol}-state-collapse-bear-${now}`,
        symbol,
        timestamp: now,
        dateStr,
        title: 'Colapso de Estado Cuántico Bajista',
        message: isHighEntropyCoexisting
          ? `Probabilidad del estado Bearish en ${Math.round(latestRegime.bearishProb * 100)}% en régimen ${latestRegime.dominantRegime} con alta dispersión estocástica.`
          : `Probabilidad del estado Bearish en ${Math.round(latestRegime.bearishProb * 100)}% con régimen dominante ${latestRegime.dominantRegime}.`,
        severity: 'critical',
        type: 'state_collapse',
        levelName: 'Régimen Bajista P(Bear) ≥ 60%',
        levelPrice: latestRegime.bearishProb,
        currentPrice,
        distancePercent: 0,
        tacticalImplication: 'Presión vendedora confirmada por la función de onda cuántica. Priorizar protección de capital.',
      });
    } else if (latestRegime.bullishProb >= 0.65) {
      notifications.push({
        id: `${symbol}-state-collapse-bull-${now}`,
        symbol,
        timestamp: now,
        dateStr,
        title: 'Impulso Cuántico Alcista Dominante',
        message: isHighEntropyCoexisting
          ? `Probabilidad del estado Bullish en ${Math.round(latestRegime.bullishProb * 100)}% en coexistencia con alta dispersión/entropía (S = ${entropyBits.toFixed(2)} bits).`
          : `Probabilidad del estado Bullish en ${Math.round(latestRegime.bullishProb * 100)}% con baja entropía relativa y alta coherencia.`,
        severity: 'high',
        type: 'state_collapse',
        levelName: 'Régimen Alcista P(Bull) ≥ 65%',
        levelPrice: latestRegime.bullishProb,
        currentPrice,
        distancePercent: 0,
        tacticalImplication: isHighEntropyCoexisting
          ? 'Vector alcista dominante pero en entorno de alta dispersión cuántica. Precaución con volatilidad y falsos breakouts.'
          : 'Alineación constructiva de estados cuánticos a favor de la tendencia.',
      });
    }
  }

  // 6. Turtle Trading Donchian Breakout Check (Sistema 1 & 2)
  const hist = (historical && historical.length > 0) ? historical : quote.history || [];
  if (hist.length >= 20) {
    const d20 = calculateDonchianChannels(hist, 20);
    const d55 = calculateDonchianChannels(hist, 55);
    const lastD20High = d20.upper[hist.length - 1];
    const lastD55High = d55.upper[hist.length - 1];
    const hurst = forecast.fractal?.hurstExponent ?? 0.5;

    if (lastD20High && currentPrice >= lastD20High) {
      const isPersistent = hurst > 0.54;
      const diffPct = Number((((currentPrice - lastD20High) / lastD20High) * 100).toFixed(2));
      notifications.push({
        id: `${symbol}-turtle-donchian20-breakout-${now}`,
        symbol,
        timestamp: now,
        dateStr,
        title: isPersistent ? '🐢 Ruptura Donchian 20d Confirmada (Tortugas)' : '🐢 Ruptura Donchian 20d (Alerta de Ruido)',
        message: `${symbol} ha roto al alza el Máximo de 20 días (${currencySymbol}${lastD20High.toFixed(2)}) cotizando en ${currencySymbol}${currentPrice.toFixed(2)} (+${diffPct}%). Hurst H=${hurst.toFixed(2)} (${isPersistent ? 'Tendencia Persistente' : 'Régimen Antipersistente'}).`,
        severity: isPersistent ? 'high' : 'medium',
        type: 'turtle_breakout',
        levelName: 'Canal Donchian 20d (Sistema 1)',
        levelPrice: lastD20High,
        currentPrice,
        distancePercent: diffPct,
        tacticalImplication: isPersistent
          ? 'Criterio de Entrada S1 de las Tortugas cumplido con confirmación fractal. Proyectar posición en Unidades (1% riesgo) con piramidación a +0.5N y Stop 2N.'
          : 'Filtro Fractal activado: Exponente de Hurst bajo advierte contra falso breakout (whipsaw). Se recomienda cautela o reducción de unidad.',
      });
    } else if (lastD55High && currentPrice >= lastD55High) {
      const diffPct = Number((((currentPrice - lastD55High) / lastD55High) * 100).toFixed(2));
      notifications.push({
        id: `${symbol}-turtle-donchian55-breakout-${now}`,
        symbol,
        timestamp: now,
        dateStr,
        title: '🐢 Ruptura Donchian 55d (Tortugas Sistema 2)',
        message: `${symbol} supera el Máximo de 55 días (${currencySymbol}${lastD55High.toFixed(2)}). Entrada sistemática S2 de largo plazo activada (+${diffPct}%).`,
        severity: 'high',
        type: 'turtle_breakout',
        levelName: 'Canal Donchian 55d (Sistema 2)',
        levelPrice: lastD55High,
        currentPrice,
        distancePercent: diffPct,
        tacticalImplication: 'Ruptura mayor de 55 días. Entrada sin filtro de trade anterior según las reglas de Dennis & Eckhardt. Stop loss a 2N.',
      });
    }
  }

  const hasCriticalAlerts = notifications.some((n) => n.severity === 'critical');
  const hasCrossedLevels = levels.some((l) => l.isCrossed);

  let dominantStatus: HQMMDetectionSummary['dominantStatus'] = 'normal';
  if (currentPrice >= r1Price) dominantStatus = 'breakout';
  else if (currentPrice <= s1Price) dominantStatus = 'breakdown';
  else if (levels.some((l) => l.proximityStatus === 'testing')) dominantStatus = 'testing';

  return {
    levels,
    notifications,
    hasCriticalAlerts,
    hasCrossedLevels,
    dominantStatus,
  };
}

/**
 * Detects crossed levels across multiple scanned tickers (e.g. in index or portfolio)
 */
export function detectMultiTickerHQMMAlerts(tickers: ScannedTickerResult[]): HQMMVisualNotification[] {
  const allNotifications: HQMMVisualNotification[] = [];
  const now = Date.now();
  const dateStr = new Date(now).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  for (const item of tickers) {
    const currentPrice = item.currentPrice;
    const currency = item.currency || 'EUR';
    const currencySymbol = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency;

    // Use exact HQMM coherence bands (matching Dashboard's detectHQMMKeyLevels); safe fallback if absent
    const r1 =
      typeof item.hqmmR1 === 'number' && isFinite(item.hqmmR1)
        ? item.hqmmR1
        : Number((currentPrice * 1.025).toFixed(2));
    const s1 =
      typeof item.hqmmS1 === 'number' && isFinite(item.hqmmS1)
        ? item.hqmmS1
        : (item.stopLoss > 0 && item.stopLoss < currentPrice ? item.stopLoss : Number((currentPrice * 0.975).toFixed(2)));

    if (currentPrice >= r1) {
      allNotifications.push({
        id: `${item.symbol}-r1-alert-${now}`,
        symbol: item.symbol,
        timestamp: now,
        dateStr,
        title: `Ruptura de Resistencia Cuántica en ${item.symbol}`,
        message: `${item.symbol} cotiza a ${currencySymbol}${currentPrice}, superando la zona de resistencia cuántica (${currencySymbol}${r1}).`,
        severity: 'high',
        type: 'breakout_resistance',
        levelName: 'Resistencia Cuántica R1',
        levelPrice: r1,
        currentPrice,
        distancePercent: Number((((currentPrice - r1) / r1) * 100).toFixed(2)),
        tacticalImplication: 'Expansión de volatilidad alcista detectada por el modelo HQMM.',
      });
    } else if (currentPrice <= s1) {
      allNotifications.push({
        id: `${item.symbol}-s1-alert-${now}`,
        symbol: item.symbol,
        timestamp: now,
        dateStr,
        title: `Perforación de Soporte Cuántico en ${item.symbol}`,
        message: `${item.symbol} cotiza a ${currencySymbol}${currentPrice}, por debajo del nivel de protección cuántica (${currencySymbol}${s1}).`,
        severity: 'critical',
        type: 'breakdown_support',
        levelName: 'Soporte Cuántico S1',
        levelPrice: s1,
        currentPrice,
        distancePercent: Number((((s1 - currentPrice) / s1) * 100).toFixed(2)),
        tacticalImplication: 'Perforación bajista: riesgo de activación de Stop Loss.',
      });
    }

    if (item.vonNeumannEntropy) {
      const entropyBits = item.vonNeumannEntropy;
      const entropyNorm = Math.min(1, Math.max(0, entropyBits / Math.log2(3)));

      if (entropyNorm >= 0.85) {
        allNotifications.push({
          id: `${item.symbol}-entropy-alert-${now}`,
          symbol: item.symbol,
          timestamp: now,
          dateStr,
          title: `Pico de Entropía Cuántica en ${item.symbol}`,
          message: `Entropía de Von Neumann S = ${entropyBits.toFixed(2)} bits (umbral crítico: 0.85 normalizado ≡ 1.35 bits). Estado cuántico en alta decoherencia.`,
          severity: 'medium',
          type: 'decoherence',
          levelName: 'Entropía S > 0.85 (1.35 bits)',
          levelPrice: 0.85,
          currentPrice,
          distancePercent: 0,
          tacticalImplication: 'Reducir tamaño de posición a exposición táctica reducida.',
        });
      }
    }
  }

  return allNotifications;
}
