import {
  StockPricePoint,
  StockQuote,
  BacktestSimulationResult,
  BacktestTrade,
  BacktestDailyPoint,
  BacktestSummaryMetrics,
  TurtleMetrics,
  TurtlePyramidStep,
} from '../types';
import { computeHurstAndFractal } from './fractal';
import { HQMMEngine } from './hqmm';

/**
 * Calculates Wilder's True Range (TR) and smoothed ATR (N).
 * N is the heartbeat metric of the Turtle Trading system.
 */
export function calculateWilderN(
  history: StockPricePoint[],
  period = 20
): { trList: number[]; nList: (number | null)[]; latestN: number } {
  if (!history || history.length === 0) {
    return { trList: [], nList: [], latestN: 1.0 };
  }

  const trList: number[] = [];
  for (let i = 0; i < history.length; i++) {
    const cur = history[i];
    const high = cur.high || cur.close;
    const low = cur.low || cur.close;
    if (i === 0) {
      trList.push(Math.max(1e-4, high - low));
    } else {
      const prevClose = history[i - 1].close;
      const tr = Math.max(
        high - low,
        Math.abs(high - prevClose),
        Math.abs(low - prevClose)
      );
      trList.push(Math.max(1e-4, tr));
    }
  }

  const nList: (number | null)[] = [];
  if (trList.length < period) {
    // If not enough bars, return simple average so far
    const avg = trList.reduce((a, b) => a + b, 0) / trList.length;
    for (let i = 0; i < trList.length; i++) nList.push(avg);
    return { trList, nList, latestN: Number(avg.toFixed(2)) };
  }

  // Initial N is simple average of first 'period' TR values
  let currentN = trList.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = 0; i < period - 1; i++) {
    nList.push(null);
  }
  nList.push(Number(currentN.toFixed(4)));

  // Wilder's smoothing: N_t = (19 * N_{t-1} + TR_t) / 20
  for (let i = period; i < trList.length; i++) {
    currentN = (currentN * (period - 1) + trList[i]) / period;
    nList.push(Number(currentN.toFixed(4)));
  }

  const latestN = Number((nList[nList.length - 1] ?? currentN).toFixed(2));
  return { trList, nList, latestN };
}

/**
 * Calculates rolling Donchian Channels (lookback period, excluding current bar).
 * Upper channel: Highest High of previous `period` bars.
 * Lower channel: Lowest Low of previous `period` bars.
 */
export function calculateDonchianChannels(
  history: StockPricePoint[],
  period: number
): { upper: (number | null)[]; lower: (number | null)[]; center: (number | null)[] } {
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  const center: (number | null)[] = [];

  for (let i = 0; i < history.length; i++) {
    if (i < period) {
      upper.push(null);
      lower.push(null);
      center.push(null);
      continue;
    }

    // Lookback strictly across previous 'period' bars (excluding history[i])
    let maxH = -Infinity;
    let minL = Infinity;
    for (let j = 1; j <= period; j++) {
      const bar = history[i - j];
      const h = bar.high || bar.close;
      const l = bar.low || bar.close;
      if (h > maxH) maxH = h;
      if (l < minL) minL = l;
    }

    upper.push(Number(maxH.toFixed(2)));
    lower.push(Number(minL.toFixed(2)));
    center.push(Number(((maxH + minL) / 2).toFixed(2)));
  }

  return { upper, lower, center };
}

/**
 * Calculates complete Turtle metrics, unit sizing, pyramiding steps and hybrid quantum-fractal filters.
 */
export function calculateTurtleMetrics(
  history: StockPricePoint[],
  accountCapital = 10000,
  riskPercent = 1.0,
  injectedHurst?: number,
  injectedRegimes?: any[]
): TurtleMetrics {
  const fallbackPrice = history && history.length > 0 ? history[history.length - 1].close : 100;
  const currentPrice = fallbackPrice;
  const symbol = 'TICKER';

  if (!history || history.length < 5) {
    return {
      symbol,
      currentPrice,
      n: 2.0,
      nPct: 2.0,
      donchian20High: currentPrice * 1.05,
      donchian20Low: currentPrice * 0.95,
      donchian10High: currentPrice * 1.03,
      donchian10Low: currentPrice * 0.97,
      donchian55High: currentPrice * 1.08,
      donchian55Low: currentPrice * 0.92,
      donchian20ExitLow: currentPrice * 0.95,
      donchian20ExitHigh: currentPrice * 1.05,
      breakoutS1Status: 'INSIDE_CHANNEL',
      breakoutS2Status: 'INSIDE_CHANNEL',
      distanceTo20HighPct: 5.0,
      distanceTo20LowPct: -5.0,
      distanceTo55HighPct: 8.0,
      distanceTo55LowPct: -8.0,
      suggestedUnitShares: 50,
      suggestedUnitValue: 5000,
      unitRiskAmount: 100,
      pyramidStepsLong: [],
      pyramidStepsShort: [],
      initialStopLossLong: currentPrice * 0.96,
      initialStopLossShort: currentPrice * 1.04,
      fractalFilter: {
        hurstExponent: 0.5,
        isPersistent: false,
        regime: 'Random Walk',
        verdict: 'PASEO_ALEATORIO',
        explanation: 'Datos insuficientes para evaluación fractal.',
      },
      quantumFilter: {
        dominantRegime: 'Quantum Superposition',
        bullishProb: 0.5,
        bearishProb: 0.5,
        entropy: 1.0,
        isAligned: true,
        explanation: 'Sin datos cuánticos suficientes.',
      },
      hybridSignal: 'EN_RANGO_ESPERA',
      hybridReason: 'Inicializando parámetros de canal.',
    };
  }

  // 1. Calculate N (20-day ATR)
  const { latestN } = calculateWilderN(history, 20);
  const n = Math.max(0.01, latestN);
  const nPct = Number(((n / currentPrice) * 100).toFixed(2));

  // 2. Calculate Donchian 20, 10, 55
  const d20 = calculateDonchianChannels(history, 20);
  const d10 = calculateDonchianChannels(history, 10);
  const d55 = calculateDonchianChannels(history, 55);

  const lastIdx = history.length - 1;
  const d20High = d20.upper[lastIdx] ?? currentPrice * 1.03;
  const d20Low = d20.lower[lastIdx] ?? currentPrice * 0.97;
  const d10High = d10.upper[lastIdx] ?? currentPrice * 1.02;
  const d10Low = d10.lower[lastIdx] ?? currentPrice * 0.98;
  const d55High = d55.upper[lastIdx] ?? currentPrice * 1.06;
  const d55Low = d55.lower[lastIdx] ?? currentPrice * 0.94;

  // 3. Breakout Status
  const isS1Long = currentPrice >= d20High;
  const isS1Short = currentPrice <= d20Low;
  const breakoutS1Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL' = isS1Long
    ? 'LONG_BREAKOUT'
    : isS1Short
    ? 'SHORT_BREAKOUT'
    : 'INSIDE_CHANNEL';

  const isS2Long = currentPrice >= d55High;
  const isS2Short = currentPrice <= d55Low;
  const breakoutS2Status: 'LONG_BREAKOUT' | 'SHORT_BREAKOUT' | 'INSIDE_CHANNEL' = isS2Long
    ? 'LONG_BREAKOUT'
    : isS2Short
    ? 'SHORT_BREAKOUT'
    : 'INSIDE_CHANNEL';

  const distanceTo20HighPct = Number((((d20High - currentPrice) / currentPrice) * 100).toFixed(2));
  const distanceTo20LowPct = Number((((currentPrice - d20Low) / currentPrice) * 100).toFixed(2));
  const distanceTo55HighPct = Number((((d55High - currentPrice) / currentPrice) * 100).toFixed(2));
  const distanceTo55LowPct = Number((((currentPrice - d55Low) / currentPrice) * 100).toFixed(2));

  // 4. Position Sizing: 1 Unit = (Capital * RiskPct) / N
  const unitRiskAmount = Number((accountCapital * (riskPercent / 100)).toFixed(2));
  const suggestedUnitShares = Math.max(1, Math.floor(unitRiskAmount / n));
  const suggestedUnitValue = Number((suggestedUnitShares * currentPrice).toFixed(2));

  // 5. Pyramiding Steps (+0.5N increments up to 4 units) & Stop Loss (2N)
  const initialStopLossLong = Number((currentPrice - 2 * n).toFixed(2));
  const initialStopLossShort = Number((currentPrice + 2 * n).toFixed(2));

  const pyramidStepsLong: TurtlePyramidStep[] = [
    {
      unitNumber: 1,
      entryPrice: Number(currentPrice.toFixed(2)),
      stopLossPrice: Number((currentPrice - 2 * n).toFixed(2)),
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * currentPrice).toFixed(2)),
    },
    {
      unitNumber: 2,
      entryPrice: Number((currentPrice + 0.5 * n).toFixed(2)),
      stopLossPrice: Number((currentPrice + 0.5 * n - 2 * n).toFixed(2)), // = Entry - 1.5N
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * (currentPrice + 0.5 * n)).toFixed(2)),
    },
    {
      unitNumber: 3,
      entryPrice: Number((currentPrice + 1.0 * n).toFixed(2)),
      stopLossPrice: Number((currentPrice + 1.0 * n - 2 * n).toFixed(2)), // = Entry - 1.0N
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * (currentPrice + 1.0 * n)).toFixed(2)),
    },
    {
      unitNumber: 4,
      entryPrice: Number((currentPrice + 1.5 * n).toFixed(2)),
      stopLossPrice: Number((currentPrice + 1.5 * n - 2 * n).toFixed(2)), // = Entry - 0.5N
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * (currentPrice + 1.5 * n)).toFixed(2)),
    },
  ];

  const pyramidStepsShort: TurtlePyramidStep[] = [
    {
      unitNumber: 1,
      entryPrice: Number(currentPrice.toFixed(2)),
      stopLossPrice: Number((currentPrice + 2 * n).toFixed(2)),
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * currentPrice).toFixed(2)),
    },
    {
      unitNumber: 2,
      entryPrice: Number((currentPrice - 0.5 * n).toFixed(2)),
      stopLossPrice: Number((currentPrice - 0.5 * n + 2 * n).toFixed(2)),
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * (currentPrice - 0.5 * n)).toFixed(2)),
    },
    {
      unitNumber: 3,
      entryPrice: Number((currentPrice - 1.0 * n).toFixed(2)),
      stopLossPrice: Number((currentPrice - 1.0 * n + 2 * n).toFixed(2)),
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * (currentPrice - 1.0 * n)).toFixed(2)),
    },
    {
      unitNumber: 4,
      entryPrice: Number((currentPrice - 1.5 * n).toFixed(2)),
      stopLossPrice: Number((currentPrice - 1.5 * n + 2 * n).toFixed(2)),
      shares: suggestedUnitShares,
      cost: Number((suggestedUnitShares * (currentPrice - 1.5 * n)).toFixed(2)),
    },
  ];

  // 6. Fractal & Quantum Filtering
  const prices = history.map((h) => h.close);
  const hurstData = injectedHurst != null ? { hurstExponent: injectedHurst, regime: injectedHurst > 0.53 ? 'Persistent' : injectedHurst < 0.47 ? 'Anti-Persistent' : 'Brownian' } : computeHurstAndFractal(prices);
  const hurst = hurstData.hurstExponent;
  const isPersistent = hurst > 0.53;
  const isAntiPersistent = hurst < 0.47;

  let fractalVerdict: 'CONFIRMADO_PERSISTENTE' | 'ALERTA_RUIDO_WHIPSAW' | 'PASEO_ALEATORIO' = 'PASEO_ALEATORIO';
  let fractalExplanation = '';

  if (isPersistent) {
    fractalVerdict = 'CONFIRMADO_PERSISTENTE';
    fractalExplanation = `Hurst H = ${hurst.toFixed(3)} (>0.53): Estructura fractal de memoria larga persistente. Las rupturas de canal tienen alta probabilidad de desarrollar tendencias sostenidas.`;
  } else if (isAntiPersistent) {
    fractalVerdict = 'ALERTA_RUIDO_WHIPSAW';
    fractalExplanation = `Hurst H = ${hurst.toFixed(3)} (<0.47): Estructura antipersistente de reversión a la media. ALTO RIESGO de falsas rupturas ("whipsaws") al operar canales Donchian.`;
  } else {
    fractalVerdict = 'PASEO_ALEATORIO';
    fractalExplanation = `Hurst H = ${hurst.toFixed(3)} (0.47–0.53): Régimen browniano / paseo aleatorio sin memoria temporal definida. Se aconseja prudencia en rupturas Donchian.`;
  }

  // Quantum Regime Filter
  let dominantRegime = 'Neutro / Superposición';
  let bullProb = 0.5;
  let bearProb = 0.5;
  let entropy = 0.7;
  let isAligned = false;
  let quantumExplanation = '';

  if (injectedRegimes && injectedRegimes.length > 0) {
    const latestQ = injectedRegimes[injectedRegimes.length - 1];
    dominantRegime = latestQ.dominantRegime || 'Bullish';
    bullProb = latestQ.bullishProb ?? 0.5;
    bearProb = latestQ.bearishProb ?? 0.5;
    entropy = latestQ.vonNeumannEntropy ?? 0.7;
  } else {
    dominantRegime = currentPrice > d20Low + (d20High - d20Low) * 0.5 ? 'Bullish' : 'Bearish';
    bullProb = dominantRegime === 'Bullish' ? 0.6 : 0.4;
    bearProb = 1 - bullProb;
  }

  const entropyNorm = entropy / Math.log2(3);
  if (breakoutS1Status === 'LONG_BREAKOUT' || breakoutS2Status === 'LONG_BREAKOUT') {
    isAligned = bullProb >= 0.48 && entropyNorm < 0.85;
    quantumExplanation = isAligned
      ? `Régimen HQMM alineado (P_Bull: ${(bullProb * 100).toFixed(0)}%, S_norm: ${entropyNorm.toFixed(2)}): Coherencia cuántica constructiva respaldando la ruptura alcista.`
      : `Divergencia HQMM cuántica (P_Bear: ${(bearProb * 100).toFixed(0)}%, S_norm: ${entropyNorm.toFixed(2)}): Riesgo de colapso bajista post-ruptura.`;
  } else if (breakoutS1Status === 'SHORT_BREAKOUT' || breakoutS2Status === 'SHORT_BREAKOUT') {
    isAligned = bearProb >= 0.48 && entropyNorm < 0.85;
    quantumExplanation = isAligned
      ? `Régimen HQMM alineado (P_Bear: ${(bearProb * 100).toFixed(0)}%, S_norm: ${entropyNorm.toFixed(2)}): Coherencia destructiva confirmando la ruptura bajista.`
      : `Divergencia HQMM cuántica (P_Bull: ${(bullProb * 100).toFixed(0)}%, S_norm: ${entropyNorm.toFixed(2)}): Riesgo de rebote técnico.`;
  } else {
    isAligned = true;
    quantumExplanation = `Precio dentro del canal Donchian (${d20Low.toFixed(2)} - ${d20High.toFixed(2)}). Observando acumulación cuántica.`;
  }

  // Hybrid Signal
  let hybridSignal: 'COMPRA_RUPTURA_VALIDADA' | 'VENTA_RUPTURA_VALIDADA' | 'RUPTURA_FILTRADA_POR_RUIDO' | 'EN_RANGO_ESPERA' = 'EN_RANGO_ESPERA';
  let hybridReason = '';

  if (isS1Long || isS2Long) {
    if (isPersistent && isAligned) {
      hybridSignal = 'COMPRA_RUPTURA_VALIDADA';
      hybridReason = `¡Ruptura Donchian Confirmada! Superado máximo (${isS2Long ? '55d' : '20d'}) con Hurst H=${hurst.toFixed(2)} persistente y validación HQMM alcista.`;
    } else {
      hybridSignal = 'RUPTURA_FILTRADA_POR_RUIDO';
      hybridReason = `Ruptura Donchian ALCISTA detectada, pero el filtro Cuántico-Fractal la bloquea para evitar pérdidas por ruido (Hurst H=${hurst.toFixed(2)} antipersistente o divergencia cuántica).`;
    }
  } else if (isS1Short || isS2Short) {
    if (isPersistent && isAligned) {
      hybridSignal = 'VENTA_RUPTURA_VALIDADA';
      hybridReason = `Ruptura Donchian BAJISTA confirmada por Hurst H=${hurst.toFixed(2)} persistente y coherencia HQMM bajista.`;
    } else {
      hybridSignal = 'RUPTURA_FILTRADA_POR_RUIDO';
      hybridReason = `Pérdida de soporte Donchian detectada, pero filtrada como falso breakdown por régimen antipersistente.`;
    }
  } else {
    hybridSignal = 'EN_RANGO_ESPERA';
    hybridReason = `Activo dentro de los canales Donchian. Distancia a ruptura superior 20d: +${distanceTo20HighPct}%, inferior: -${distanceTo20LowPct}%.`;
  }

  return {
    symbol,
    currentPrice,
    n,
    nPct,
    donchian20High: d20High,
    donchian20Low: d20Low,
    donchian10High: d10High,
    donchian10Low: d10Low,
    donchian55High: d55High,
    donchian55Low: d55Low,
    donchian20ExitLow: d20Low,
    donchian20ExitHigh: d20High,
    breakoutS1Status,
    breakoutS2Status,
    distanceTo20HighPct,
    distanceTo20LowPct,
    distanceTo55HighPct,
    distanceTo55LowPct,
    suggestedUnitShares,
    suggestedUnitValue,
    unitRiskAmount,
    pyramidStepsLong,
    pyramidStepsShort,
    initialStopLossLong,
    initialStopLossShort,
    fractalFilter: {
      hurstExponent: hurst,
      isPersistent,
      regime: hurstData.regime,
      verdict: fractalVerdict,
      explanation: fractalExplanation,
    },
    quantumFilter: {
      dominantRegime,
      bullishProb: bullProb,
      bearishProb: bearProb,
      entropy,
      isAligned,
      explanation: quantumExplanation,
    },
    hybridSignal,
    hybridReason,
  };
}

export interface TurtleBacktestOptions {
  system: 'S1' | 'S2' | 'TURTLE_HYBRID';
  initialCapital?: number;
  riskPercent?: number;       // default 1.0 (1%)
  maxUnits?: number;          // default 4
  maxMonths?: number;         // 3 or 6
  enablePyramiding?: boolean; // default true
  pyramidIntervalN?: number;  // default 0.5 (add unit every +0.5N)
  stopLossN?: number;         // default 2.0 (2N stop)
  useHurstFilter?: boolean;   // for TURTLE_HYBRID
}

/**
 * Runs historical Turtle Trading simulation with exact rules:
 * - Position sizing by N (ATR 20)
 * - Breakouts (S1: 20d / 10d, S2: 55d / 20d)
 * - Pyramiding (+0.5N up to 4 units)
 * - Trailing stop loss (2N below latest unit fill)
 * - Optional Hybrid Quantum-Fractal filter (Hurst H > 0.54)
 */
export function runTurtleBacktest(
  quote: StockQuote,
  options: TurtleBacktestOptions
): BacktestSimulationResult {
  const initialCapital = options.initialCapital ?? 10000;
  const riskPercent = options.riskPercent ?? 1.0;
  const maxUnits = options.maxUnits ?? 4;
  const maxMonths = options.maxMonths ?? 6;
  const enablePyramiding = options.enablePyramiding ?? true;
  const pyramidIntervalN = options.pyramidIntervalN ?? 0.5;
  const stopLossN = options.stopLossN ?? 2.0;
  const isHybrid = options.system === 'TURTLE_HYBRID';
  const entryLookback = options.system === 'S2' ? 55 : 20;
  const exitLookback = options.system === 'S2' ? 20 : 10;

  const targetDays = maxMonths === 3 ? 64 : (maxMonths * 21 || 128);
  let rawHistory = quote.history || [];
  if (rawHistory.length === 0) {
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

  const sortedHistory = [...rawHistory].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // We need extra bars for Donchian lookback (at least 55 bars prior to backtest start)
  const totalAvailable = sortedHistory.length;
  const startIndex = Math.max(0, totalAvailable - targetDays);
  const data = sortedHistory.slice(startIndex);

  // Compute N across the entire sorted history
  const { nList } = calculateWilderN(sortedHistory, 20);

  // Compute Donchian channels across entire history
  const donchianEntry = calculateDonchianChannels(sortedHistory, entryLookback);
  const donchianExit = calculateDonchianChannels(sortedHistory, exitLookback);
  const donchian55 = calculateDonchianChannels(sortedHistory, 55);

  // Compute Hurst exponent
  const hurstData = computeHurstAndFractal(sortedHistory.map((d) => d.close));
  const globalHurst = hurstData.hurstExponent;

  // Active position tracker
  interface ActiveUnit {
    unitIndex: number;
    entryDate: string;
    entryPrice: number;
    shares: number;
    nAtEntry: number;
  }

  let activePosition: {
    side: 'LONG' | 'SHORT';
    units: ActiveUnit[];
    totalShares: number;
    totalCost: number;
    avgEntryPrice: number;
    stopLossPrice: number;
    firstEntryDate: string;
    lastEntryPrice: number;
    n: number;
  } | null = null;

  let currentCapital = initialCapital;
  let cumulativePnlAmount = 0;
  let lastTradeWasWinner = false; // Turtle S1 filter rule

  const trades: BacktestTrade[] = [];
  const dailyData: BacktestDailyPoint[] = [];

  const bhInitialPrice = data[0].close;

  for (let i = 0; i < data.length; i++) {
    const globalIdx = startIndex + i;
    const bar = data[i];
    const currentPrice = bar.close;
    const barHigh = bar.high || bar.close;
    const barLow = bar.low || bar.close;
    const currentN = Math.max(0.01, nList[globalIdx] ?? currentPrice * 0.02);

    const entryUpper = donchianEntry.upper[globalIdx];
    const entryLower = donchianEntry.lower[globalIdx];
    const exitLower = donchianExit.lower[globalIdx];
    const exitUpper = donchianExit.upper[globalIdx];
    const d55Upper = donchian55.upper[globalIdx];

    let dayAction: 'BUY' | 'SELL' | 'ADJUST' | undefined = undefined;
    let actionPrice: number | undefined = undefined;
    let actionNote: string | undefined = undefined;

    // 1. Check Exit for existing position
    if (activePosition) {
      let shouldExit = false;
      let exitReason = '';
      let exitPrice = currentPrice;

      if (activePosition.side === 'LONG') {
        // Stop loss triggered?
        if (barLow <= activePosition.stopLossPrice) {
          shouldExit = true;
          exitPrice = Math.min(bar.open, activePosition.stopLossPrice);
          exitReason = `Stop Loss 2N alcanzado (${activePosition.stopLossPrice.toFixed(2)})`;
        }
        // Opposite Donchian channel exit triggered?
        else if (exitLower !== null && barLow <= exitLower) {
          shouldExit = true;
          exitPrice = Math.min(bar.open, exitLower);
          exitReason = `Salida Donchian ${exitLookback}d alcanzada (${exitLower.toFixed(2)})`;
        }
      }

      if (shouldExit) {
        const exitAmount = activePosition.totalShares * exitPrice;
        const pnlAmount = exitAmount - activePosition.totalCost;
        const pnlPercent = activePosition.totalCost > 0 ? (pnlAmount / activePosition.totalCost) * 100 : 0;

        currentCapital += exitAmount;
        cumulativePnlAmount += pnlAmount;
        lastTradeWasWinner = pnlAmount > 0;

        trades.push({
          id: trades.length + 1,
          type: 'LONG',
          entryDate: activePosition.firstEntryDate,
          exitDate: bar.date,
          symbol: quote.symbol,
          entryPrice: Number(activePosition.avgEntryPrice.toFixed(2)),
          exitPrice: Number(exitPrice.toFixed(2)),
          shares: activePosition.totalShares,
          pnlPercent: Number(pnlPercent.toFixed(2)),
          pnlAmount: Number(pnlAmount.toFixed(2)),
          cumulativePnlPercent: Number((((currentCapital - initialCapital) / initialCapital) * 100).toFixed(2)),
          cumulativePnlAmount: Number(cumulativePnlAmount.toFixed(2)),
          runningCapital: Number(currentCapital.toFixed(2)),
          isWinner: pnlAmount > 0,
          isWin: pnlAmount > 0,
          exitReason,
          holdDays: Math.max(1, i),
          barsHeld: Math.max(1, i),
        } as any);

        dayAction = 'SELL';
        actionPrice = exitPrice;
        actionNote = `${exitReason} [PnL: ${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(1)}%] (${activePosition.units.length} unidades)`;
        activePosition = null;
      }
      // 2. Pyramiding: Add units if in position and price advanced by +0.5N
      else if (enablePyramiding && activePosition.units.length < maxUnits) {
        const nextPyramidPrice = activePosition.lastEntryPrice + pyramidIntervalN * activePosition.n;
        if (barHigh >= nextPyramidPrice) {
          const fillPrice = Math.max(bar.open, nextPyramidPrice);
          const unitRisk = currentCapital * (riskPercent / 100);
          const newShares = Math.max(1, Math.floor(unitRisk / activePosition.n));
          const addCost = newShares * fillPrice;

          if (currentCapital >= addCost) {
            currentCapital -= addCost;
            const newUnitsCount = activePosition.units.length + 1;
            activePosition.units.push({
              unitIndex: newUnitsCount,
              entryDate: bar.date,
              entryPrice: fillPrice,
              shares: newShares,
              nAtEntry: activePosition.n,
            });

            activePosition.totalShares += newShares;
            activePosition.totalCost += addCost;
            activePosition.avgEntryPrice = activePosition.totalCost / activePosition.totalShares;
            activePosition.lastEntryPrice = fillPrice;

            // Update trailing stop for ALL units: 2N below the new fill price
            activePosition.stopLossPrice = fillPrice - stopLossN * activePosition.n;

            dayAction = 'ADJUST';
            actionPrice = fillPrice;
            actionNote = `Piramidación Tortuga: Unidad ${newUnitsCount}/${maxUnits} a ${fillPrice.toFixed(2)} (Nuevo Stop: ${activePosition.stopLossPrice.toFixed(2)})`;
          }
        }
      }
    }

    // 3. Check New Entry if NOT in position
    if (!activePosition && entryUpper !== null) {
      let isBreakout = barHigh >= entryUpper;

      // Filter 1: Classic Turtle S1 Skip Filter (if last trade was a winner, skip S1 unless breaking 55d)
      if (isBreakout && options.system === 'S1' && lastTradeWasWinner) {
        if (d55Upper !== null && barHigh < d55Upper) {
          isBreakout = false; // Filtered out by Turtle rule
        }
      }

      // Filter 2: Hybrid Quantum-Fractal Filter (Hurst H > 0.54)
      if (isBreakout && isHybrid) {
        if (globalHurst < 0.54) {
          isBreakout = false; // Avoid choppy whipsaw
        }
      }

      if (isBreakout) {
        const fillPrice = Math.max(bar.open, entryUpper);
        const unitRisk = currentCapital * (riskPercent / 100);
        const shares = Math.max(1, Math.floor(unitRisk / currentN));
        const totalCost = shares * fillPrice;

        if (currentCapital >= totalCost) {
          currentCapital -= totalCost;
          const stopPrice = fillPrice - stopLossN * currentN;

          activePosition = {
            side: 'LONG',
            units: [
              {
                unitIndex: 1,
                entryDate: bar.date,
                entryPrice: fillPrice,
                shares,
                nAtEntry: currentN,
              },
            ],
            totalShares: shares,
            totalCost,
            avgEntryPrice: fillPrice,
            stopLossPrice: stopPrice,
            firstEntryDate: bar.date,
            lastEntryPrice: fillPrice,
            n: currentN,
          };

          dayAction = 'BUY';
          actionPrice = fillPrice;
          actionNote = `Entrada Tortuga (${options.system}): Ruptura Canal ${entryLookback}d a ${fillPrice.toFixed(2)} (Stop: ${stopPrice.toFixed(2)}, N: ${currentN.toFixed(2)})`;
        }
      }
    }

    // Daily equity calculation
    const currentHoldingValue = activePosition ? activePosition.totalShares * currentPrice : 0;
    const totalEquity = currentCapital + currentHoldingValue;
    const strategyReturn = ((totalEquity - initialCapital) / initialCapital) * 100;
    const bhReturn = bhInitialPrice > 0 ? ((currentPrice - bhInitialPrice) / bhInitialPrice) * 100 : 0;
    const bhEquity = initialCapital * (1 + bhReturn / 100);

    dailyData.push({
      date: bar.date,
      price: Number(currentPrice.toFixed(2)),
      close: Number(currentPrice.toFixed(2)),
      strategyEquity: Number(totalEquity.toFixed(2)),
      portfolioValue: Number(totalEquity.toFixed(2)),
      strategyReturnPct: Number(strategyReturn.toFixed(2)),
      strategyReturnPercent: Number(strategyReturn.toFixed(2)),
      bhEquity: Number(bhEquity.toFixed(2)),
      bhReturnPct: Number(bhReturn.toFixed(2)),
      buyAndHoldReturnPercent: Number(bhReturn.toFixed(2)),
      inPosition: activePosition !== null,
      isInPosition: activePosition !== null,
      action: dayAction,
      actionPrice,
      actionNote,
      stopLossLevel: activePosition ? Number(activePosition.stopLossPrice.toFixed(2)) : undefined,
    } as any);
  }

  // Close open position at end of backtest period for accurate accounting
  if (activePosition && data.length > 0) {
    const lastBar = data[data.length - 1];
    const finalPrice = lastBar.close;
    const exitAmount = activePosition.totalShares * finalPrice;
    const pnlAmount = exitAmount - activePosition.totalCost;
    const pnlPercent = activePosition.totalCost > 0 ? (pnlAmount / activePosition.totalCost) * 100 : 0;

    currentCapital += exitAmount;
    cumulativePnlAmount += pnlAmount;

    trades.push({
      id: trades.length + 1,
      type: 'LONG',
      entryDate: activePosition.firstEntryDate,
      exitDate: lastBar.date,
      symbol: quote.symbol,
      entryPrice: Number(activePosition.avgEntryPrice.toFixed(2)),
      exitPrice: Number(finalPrice.toFixed(2)),
      shares: activePosition.totalShares,
      pnlPercent: Number(pnlPercent.toFixed(2)),
      pnlAmount: Number(pnlAmount.toFixed(2)),
      cumulativePnlPercent: Number((((currentCapital - initialCapital) / initialCapital) * 100).toFixed(2)),
      cumulativePnlAmount: Number(cumulativePnlAmount.toFixed(2)),
      runningCapital: Number(currentCapital.toFixed(2)),
      isWinner: pnlAmount > 0,
      isWin: pnlAmount > 0,
      exitReason: `Cierre contable a final de periodo (${activePosition.units.length} unidades)`,
      holdDays: Math.max(1, data.length - 1),
      barsHeld: Math.max(1, data.length - 1),
    } as any);
  }

  // Compute summary metrics
  const totalTrades = trades.length;
  const winningTrades = trades.filter((t) => t.isWinner || (t as any).isWin);
  const losingTrades = trades.filter((t) => !t.isWinner && !(t as any).isWin);

  const winRate = totalTrades > 0 ? Number(((winningTrades.length / totalTrades) * 100).toFixed(1)) : 0;
  const grossProfit = winningTrades.reduce((sum, t) => sum + t.pnlAmount, 0);
  const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + t.pnlAmount, 0));
  const profitFactor = grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? 99.9 : 1.0;

  const totalReturnPercent = Number((((currentCapital - initialCapital) / initialCapital) * 100).toFixed(2));
  const bhTotalReturn = bhInitialPrice > 0 ? Number((((data[data.length - 1].close - bhInitialPrice) / bhInitialPrice) * 100).toFixed(2)) : 0;
  const alphaPercent = Number((totalReturnPercent - bhTotalReturn).toFixed(2));

  // Max Drawdowns
  let peakEquity = initialCapital;
  let maxDD = 0;
  for (const pt of dailyData) {
    const eq = pt.strategyEquity;
    if (eq > peakEquity) peakEquity = eq;
    const dd = peakEquity > 0 ? ((peakEquity - eq) / peakEquity) * 100 : 0;
    if (dd > maxDD) maxDD = dd;
  }

  let peakBH = bhInitialPrice;
  let maxBH_DD = 0;
  for (const pt of dailyData) {
    const pr = pt.price;
    if (pr > peakBH) peakBH = pr;
    const dd = peakBH > 0 ? ((peakBH - pr) / peakBH) * 100 : 0;
    if (dd > maxBH_DD) maxBH_DD = dd;
  }

  const avgTradePercent = totalTrades > 0 ? Number((trades.reduce((sum, t) => sum + t.pnlPercent, 0) / totalTrades).toFixed(2)) : 0;
  const avgWinPercent = winningTrades.length > 0 ? Number((winningTrades.reduce((sum, t) => sum + t.pnlPercent, 0) / winningTrades.length).toFixed(2)) : 0;
  const avgLossPercent = losingTrades.length > 0 ? Number((losingTrades.reduce((sum, t) => sum + t.pnlPercent, 0) / losingTrades.length).toFixed(2)) : 0;

  const riskRewardRealized = avgLossPercent !== 0 ? Number((Math.abs(avgWinPercent / avgLossPercent)).toFixed(2)) : 1.0;

  const inPosDays = dailyData.filter((d) => d.inPosition).length;
  const exposurePercent = dailyData.length > 0 ? Number(((inPosDays / dailyData.length) * 100).toFixed(1)) : 0;

  const tradePnlSorted = [...trades].map((t) => t.pnlPercent).sort((a, b) => a - b);
  const bestTradePercent = tradePnlSorted.length > 0 ? tradePnlSorted[tradePnlSorted.length - 1] : 0;
  const worstTradePercent = tradePnlSorted.length > 0 ? tradePnlSorted[0] : 0;

  const summaryMetrics: BacktestSummaryMetrics = {
    initialCapital,
    finalCapital: Number(currentCapital.toFixed(2)),
    netProfitAmount: Number((currentCapital - initialCapital).toFixed(2)),
    netProfitPercent: totalReturnPercent,
    bhFinalCapital: Number((initialCapital * (1 + bhTotalReturn / 100)).toFixed(2)),
    bhNetProfitAmount: Number(((initialCapital * bhTotalReturn) / 100).toFixed(2)),
    bhNetProfitPercent: bhTotalReturn,
    alphaPercent,
    totalTrades,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    winRate,
    profitFactor,
    avgTradePercent,
    avgWinPercent,
    avgLossPercent,
    riskRewardRealized,
    maxDrawdownPercent: Number(maxDD.toFixed(2)),
    bhMaxDrawdownPercent: Number(maxBH_DD.toFixed(2)),
    exposureDays: inPosDays,
    exposurePercent,
    bestTradePercent,
    worstTradePercent,
  };

  const strategyName =
    options.system === 'S1'
      ? 'Tortugas Sistema 1 (Donchian 20d / Salida 10d)'
      : options.system === 'S2'
      ? 'Tortugas Sistema 2 (Donchian 55d / Salida 20d)'
      : 'Tortuga Cuántica (Ruptura Donchian + Filtro Fractal Hurst > 0.54)';

  return {
    symbol: quote.symbol,
    companyName: quote.name,
    currency: quote.currency || 'EUR',
    startDate: data[0].date,
    endDate: data[data.length - 1].date,
    totalDays: data.length,
    trades,
    dailyData,
    metrics: summaryMetrics,
    parameters: {
      initialCapital,
      takeProfitPct: 0,
      stopLossPct: Number((stopLossN * (nList[nList.length - 1] || 1)).toFixed(2)),
      strategyName,
      enableTpSl: false,
      mode: 'signals_only',
      hurstExponent: globalHurst,
      fractalRegime: hurstData.regime,
    },
  };
}
