import React, { useState, useMemo } from 'react';
import {
  StockQuote,
  FractalMetrics,
  QuantumRegimePoint,
} from '../types';
import { calculateTurtleMetrics } from '../lib/turtleEngine';
import { formatCurrency } from '../lib/indicators';
import {
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Sliders,
  DollarSign,
  Layers,
  Sparkles,
  Atom,
  HelpCircle,
  ExternalLink,
  Target,
  Clock,
  ArrowRight,
  Info,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface TurtleTradingPanelProps {
  quote: StockQuote;
  fractal?: FractalMetrics;
  quantumRegimes?: QuantumRegimePoint[];
  committeeSignal?: string;
  committeeSignalType?: 'bullish' | 'bearish' | 'neutral' | 'reversion';
  onNavigateToSimulation?: () => void;
}

export const TurtleTradingPanel: React.FC<TurtleTradingPanelProps> = ({
  quote,
  fractal,
  quantumRegimes,
  committeeSignal,
  committeeSignalType,
  onNavigateToSimulation,
}) => {
  const [accountCapital, setAccountCapital] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [activeSystemTab, setActiveSystemTab] = useState<'S1' | 'S2'>('S1');
  const [positionDirection, setPositionDirection] = useState<'AUTO' | 'LONG' | 'SHORT'>('AUTO');

  const currency = quote.currency || 'USD';
  const currentPrice = quote.currentPrice || 100;

  // Calculate Turtle Metrics in real time
  const turtle = useMemo(() => {
    return calculateTurtleMetrics(
      quote.history || [],
      accountCapital,
      riskPercent,
      fractal?.hurstExponent,
      quantumRegimes
    );
  }, [quote.history, accountCapital, riskPercent, fractal?.hurstExponent, quantumRegimes]);

  const isLongBreakout = activeSystemTab === 'S1'
    ? turtle.breakoutS1Status === 'LONG_BREAKOUT'
    : turtle.breakoutS2Status === 'LONG_BREAKOUT';

  const isShortBreakout = activeSystemTab === 'S1'
    ? turtle.breakoutS1Status === 'SHORT_BREAKOUT'
    : turtle.breakoutS2Status === 'SHORT_BREAKOUT';

  const hasBearishContext =
    committeeSignalType === 'bearish' ||
    turtle.quantumFilter.dominantRegime === 'Bearish';

  const effectiveDirection: 'LONG' | 'SHORT' = useMemo(() => {
    if (positionDirection === 'AUTO') {
      if (isShortBreakout) return 'SHORT';
      if (isLongBreakout) return 'LONG';
      return hasBearishContext ? 'SHORT' : 'LONG';
    }
    return positionDirection;
  }, [positionDirection, isShortBreakout, isLongBreakout, hasBearishContext]);

  const isShortMode = effectiveDirection === 'SHORT';
  const hasActiveDirectionalBreakout = isShortMode ? isShortBreakout : isLongBreakout;

  const donchianEntryHigh = activeSystemTab === 'S1' ? turtle.donchian20High : turtle.donchian55High;
  const donchianEntryLow = activeSystemTab === 'S1' ? turtle.donchian20Low : turtle.donchian55Low;
  const donchianExitLong = activeSystemTab === 'S1' ? turtle.donchian10Low : turtle.donchian20ExitLow;
  const donchianExitShort = activeSystemTab === 'S1' ? turtle.donchian10High : turtle.donchian20ExitHigh;
  const donchianExit = isShortMode ? donchianExitShort : donchianExitLong;

  const distHighPct = activeSystemTab === 'S1' ? turtle.distanceTo20HighPct : turtle.distanceTo55HighPct;
  const distLowPct = activeSystemTab === 'S1' ? turtle.distanceTo20LowPct : turtle.distanceTo55LowPct;

  const activePyramidSteps = isShortMode
    ? (turtle.pyramidStepsShort && turtle.pyramidStepsShort.length > 0 ? turtle.pyramidStepsShort : turtle.pyramidStepsLong)
    : turtle.pyramidStepsLong;

  const activeInitialStop = isShortMode ? turtle.initialStopLossShort : turtle.initialStopLossLong;

  return (
    <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-xl backdrop-blur-sm space-y-6">
      {/* 1. Header with Title and System Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl select-none" role="img" aria-label="turtle">🐢</span>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2">
              Sistema de Trading de las Tortugas
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono font-medium">
                Dennis & Eckhardt
              </span>
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Trend-Following clásico, normalización de riesgo por volatilidad <strong className="text-amber-300 font-mono">N (ATR-20)</strong>, piramidación a ±0.5N y filtro cuántico-fractal.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          {/* S1 vs S2 Tab Selector */}
          <div className="bg-slate-950/80 p-1 rounded-xl border border-slate-800 flex items-center gap-1">
            <button
              onClick={() => setActiveSystemTab('S1')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSystemTab === 'S1'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sistema 1 (20d / 10d)
            </button>
            <button
              onClick={() => setActiveSystemTab('S2')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSystemTab === 'S2'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sistema 2 (55d / 20d)
            </button>
          </div>

          {onNavigateToSimulation && (
            <button
              onClick={onNavigateToSimulation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 transition shadow-sm cursor-pointer shrink-0"
              title="Abrir simulación 6M de las Tortugas"
            >
              <Target className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Simular en Backtest</span>
              <span className="sm:hidden">Backtest</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Top Metric Cards: Volatility N, Channel Bounds, Current Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: N (Wilder ATR-20) */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-300 text-xs sm:text-sm">
            <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-amber-400" />
              Volatilidad N (ATR-20)
            </span>
            <span className="font-mono text-xs sm:text-sm text-amber-300 font-bold">
              {turtle.nPct}% del precio
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-300 font-mono tracking-tight">
            {formatCurrency(turtle.n, currency)}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-snug">
            Latido diario suavizado (Wilder). Stop Loss base de 2N = <strong className="text-white font-mono font-bold">{formatCurrency(turtle.n * 2, currency)}</strong>.
          </p>
        </div>

        {/* Card 2: Donchian Entry High */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-300 text-xs sm:text-sm">
            <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              Ruptura Alcista ({activeSystemTab === 'S1' ? '20d' : '55d'})
            </span>
            <span className={`font-mono text-xs sm:text-sm font-bold ${distHighPct <= 0 ? 'text-emerald-400' : 'text-slate-300'}`}>
              {distHighPct <= 0 ? '¡SUPERADO!' : `+${distHighPct}%`}
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
            {formatCurrency(donchianEntryHigh, currency)}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-snug">
            {distHighPct <= 0
              ? 'Ruptura alcista activa. Cotiza sobre el máximo Donchian.'
              : `A ${formatCurrency(Math.max(0, donchianEntryHigh - currentPrice), currency)} para activar compra larga.`}
          </p>
        </div>

        {/* Card 3: Donchian Entry Low (Ruptura Bajista) */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-300 text-xs sm:text-sm">
            <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
              <TrendingDown className="h-4 w-4 text-rose-400" />
              Ruptura Bajista ({activeSystemTab === 'S1' ? '20d' : '55d'})
            </span>
            <span className={`font-mono text-xs sm:text-sm font-bold ${distLowPct <= 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {distLowPct <= 0 ? '¡SUPERADO!' : `-${distLowPct}%`}
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
            {formatCurrency(donchianEntryLow, currency)}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-snug">
            {distLowPct <= 0
              ? 'Ruptura bajista activa. Cotiza bajo el mínimo Donchian (entrada en corto).'
              : `A ${formatCurrency(Math.max(0, currentPrice - donchianEntryLow), currency)} para perforar mínimo y entrar en corto.`}
          </p>
        </div>

        {/* Card 4: Breakout Status */}
        <div className={`border rounded-xl p-4 space-y-2 ${
          isLongBreakout
            ? 'bg-emerald-950/20 border-emerald-500/30'
            : isShortBreakout
            ? 'bg-rose-950/20 border-rose-500/30'
            : 'bg-slate-950/70 border-slate-800/80'
        }`}>
          <div className="flex items-center justify-between text-slate-300 text-xs sm:text-sm">
            <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              Estado Donchian
            </span>
            <span className="text-xs sm:text-sm font-mono text-cyan-300 font-bold">
              {activeSystemTab}
            </span>
          </div>
          <div className={`text-lg sm:text-xl font-bold tracking-tight font-mono ${
            isLongBreakout
              ? 'text-emerald-400'
              : isShortBreakout
              ? 'text-rose-400'
              : 'text-amber-300'
          }`}>
            {isLongBreakout
              ? 'Ruptura Alcista (Largo)'
              : isShortBreakout
              ? 'Ruptura Bajista (Corto)'
              : 'Dentro de Canal'}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-snug">
            {isLongBreakout
              ? `Entrada larga activa. Salida por mínimo ${activeSystemTab === 'S1' ? '10d' : '20d'}: ${formatCurrency(donchianExitLong, currency)}.`
              : isShortBreakout
              ? `Venta en corto activa. Salida por máximo ${activeSystemTab === 'S1' ? '10d' : '20d'}: ${formatCurrency(donchianExitShort, currency)}.`
              : `En consolidación. Techo: ${formatCurrency(donchianEntryHigh, currency)} · Suelo: ${formatCurrency(donchianEntryLow, currency)}.`}
          </p>
        </div>
      </div>

      {/* 3. Interactive Unit Sizing & Pyramiding Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Unit Sizing Config & Summary (5 cols) */}
        <div className="lg:col-span-5 bg-slate-950/60 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">Calculadora de Unidad</h3>
            </div>
            {/* Direction Selector: Auto / Largo / Corto */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 rounded-lg p-0.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => setPositionDirection('AUTO')}
                className={`px-2 py-0.5 rounded text-[11px] transition cursor-pointer font-medium ${
                  positionDirection === 'AUTO'
                    ? 'bg-slate-800 text-cyan-300 font-bold border border-slate-700/60'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Selección automática basada en la ruptura activa o el sesgo dominante del Comité IA"
              >
                Auto ({effectiveDirection === 'SHORT' ? 'Corto' : 'Largo'})
              </button>
              <button
                type="button"
                onClick={() => setPositionDirection('LONG')}
                className={`px-2 py-0.5 rounded text-[11px] transition cursor-pointer font-medium ${
                  positionDirection === 'LONG'
                    ? 'bg-slate-800 text-emerald-300 font-bold border border-slate-700/60'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Largo
              </button>
              <button
                type="button"
                onClick={() => setPositionDirection('SHORT')}
                className={`px-2 py-0.5 rounded text-[11px] transition cursor-pointer font-medium ${
                  positionDirection === 'SHORT'
                    ? 'bg-slate-800 text-rose-300 font-bold border border-slate-700/60'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Corto
              </button>
            </div>
          </div>

          {/* Capital Input */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <label htmlFor="capital-input" className="font-medium">Capital de la Cuenta:</label>
              <span className="font-mono font-bold text-white">{formatCurrency(accountCapital, currency)}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="capital-input"
                type="number"
                min={1000}
                step={1000}
                value={accountCapital}
                onChange={(e) => setAccountCapital(Math.max(500, Number(e.target.value) || 1000))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-white focus:outline-none focus:border-cyan-500"
              />
              <div className="flex gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setAccountCapital(10000)}
                  className="px-2 py-1 text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 rounded cursor-pointer"
                >
                  10k
                </button>
                <button
                  type="button"
                  onClick={() => setAccountCapital(50000)}
                  className="px-2 py-1 text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 rounded cursor-pointer"
                >
                  50k
                </button>
                <button
                  type="button"
                  onClick={() => setAccountCapital(100000)}
                  className="px-2 py-1 text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 rounded cursor-pointer"
                >
                  100k
                </button>
              </div>
            </div>
          </div>

          {/* Risk Percentage Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <label htmlFor="risk-slider" className="font-medium">Riesgo por Unidad (Original Dennis: 1%):</label>
              <span className="font-mono font-bold text-amber-300">{riskPercent.toFixed(1)}%</span>
            </div>
            <input
              id="risk-slider"
              type="range"
              min={0.5}
              max={2.5}
              step={0.1}
              value={riskPercent}
              onChange={(e) => setRiskPercent(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          {/* Unit Calculation Output Card */}
          <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs sm:text-sm text-slate-300 font-semibold">Tamaño de 1 Unidad:</span>
              <span className="text-lg sm:text-xl font-black text-cyan-300 font-mono">
                {turtle.suggestedUnitShares.toLocaleString()} acciones
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
              <div>
                <span className="text-slate-400 block mb-0.5">Riesgo monetario (1U):</span>
                <span className="font-mono font-bold text-slate-200">
                  {formatCurrency(turtle.unitRiskAmount, currency)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Valor nocional (1U):</span>
                <span className="font-mono font-bold text-slate-200">
                  {formatCurrency(turtle.suggestedUnitValue, currency)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">
                  Stop Loss Inicial ({isShortMode ? 'Corto +2N' : 'Largo -2N'}):
                </span>
                <span className="font-mono font-bold text-rose-400">
                  {formatCurrency(activeInitialStop, currency)} ({isShortMode ? '+2N' : '-2N'})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Pérdida máx. por Unidad:</span>
                <span className="font-mono font-bold text-rose-400">
                  {formatCurrency(turtle.suggestedUnitShares * (turtle.n * 2), currency)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-snug italic">
            "El tamaño de la unidad normaliza las fluctuaciones monetarias de cada acción para que todos los activos arriesguen exactamente lo mismo." — Richard Dennis.
          </p>
        </div>

        {/* Right: Pyramiding Scale-In Plan (7 cols) */}
        <div className="lg:col-span-7 bg-slate-950/60 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-white flex flex-wrap items-center gap-2">
              <Layers className="h-4 w-4 text-amber-400" />
              <span>
                {hasActiveDirectionalBreakout ? 'Escalones de Piramidación' : 'Plan Condicional de Piramidación'}{' '}
                {isShortMode ? 'en Corto (-0.5N)' : 'en Largo (+0.5N)'}
              </span>
              <span className={`text-xs px-2.5 py-0.5 rounded font-mono font-bold border ${
                hasActiveDirectionalBreakout
                  ? isShortMode
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-800 text-amber-200 border-amber-500/30'
              }`}>
                {hasActiveDirectionalBreakout
                  ? (isShortMode ? 'POSICIÓN CORTA ACTIVA' : 'POSICIÓN LARGA ACTIVA')
                  : (isShortMode ? 'EN RANGO · PLAN CORTO' : 'EN RANGO · PLAN LARGO')}
              </span>
            </h3>
            <span className="text-xs sm:text-sm font-mono text-slate-300">
              Trailing Stop 2N conjunto {isShortMode ? '(descendente)' : '(ascendente)'}
            </span>
          </div>

          {committeeSignal && (
            <div className={`rounded-lg px-3 py-2 text-xs border flex items-start gap-2 ${
              positionDirection !== 'AUTO' &&
              ((positionDirection === 'LONG' && committeeSignalType === 'bearish') ||
                (positionDirection === 'SHORT' && committeeSignalType === 'bullish'))
                ? 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-300'
            }`}>
              <Info className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {positionDirection !== 'AUTO' &&
                ((positionDirection === 'LONG' && committeeSignalType === 'bearish') ||
                  (positionDirection === 'SHORT' && committeeSignalType === 'bullish')) ? (
                  <>
                    <strong className="text-amber-300">Simulación manual ({isShortMode ? 'Corto' : 'Largo'}):</strong>{' '}
                    difiere del dictamen del Comité IA (<strong className="text-white">{committeeSignal}</strong>). Cambia a <strong className="text-cyan-300">Auto</strong> para alinear el plan condicional con el sesgo del Comité.
                  </>
                ) : !hasActiveDirectionalBreakout ? (
                  <>
                    <strong className="text-cyan-300">Coherencia Comité IA ({committeeSignal}):</strong>{' '}
                    el precio sigue dentro del canal Donchian (sin ruptura activa). Esta tabla muestra el plan condicional en{' '}
                    <strong className="text-white">{isShortMode ? 'corto/cobertura' : 'largo'}</strong> a la espera de que confirme ruptura {isShortMode ? `bajo ${formatCurrency(donchianEntryLow, currency)}` : `sobre ${formatCurrency(donchianEntryHigh, currency)}`}.
                  </>
                ) : (
                  <>
                    <strong className="text-emerald-300">Ruptura Donchian activa:</strong>{' '}
                    sesgo actual en <strong className="text-white">{isShortMode ? 'Corto' : 'Largo'}</strong> frente a Comité IA (<strong className="text-white">{committeeSignal}</strong>).
                  </>
                )}
              </span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-300 text-xs uppercase font-bold tracking-wider">
                  <th className="pb-2.5 font-bold">Unidad</th>
                  <th className="pb-2.5 font-bold">Condición</th>
                  <th className="pb-2.5 font-bold">{isShortMode ? 'Precio Venta Corto' : 'Precio Entrada'}</th>
                  <th className="pb-2.5 font-bold">{isShortMode ? 'Nuevo Stop (+2N)' : 'Nuevo Stop (-2N)'}</th>
                  <th className="pb-2.5 font-bold text-right">Acciones Acum.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {activePyramidSteps.map((step, idx) => {
                  const isCurrent = idx === 0;
                  const sharesAccum = turtle.suggestedUnitShares * step.unitNumber;
                  const conditionText = idx === 0
                    ? 'Entrada Base'
                    : isShortMode
                    ? `-${(idx * 0.5).toFixed(1)}N`
                    : `+${(idx * 0.5).toFixed(1)}N`;
                  return (
                    <tr key={step.unitNumber} className={`hover:bg-slate-900/50 transition ${isCurrent ? (isShortMode ? 'bg-rose-500/5' : 'bg-amber-500/5') : ''}`}>
                      <td className="py-3 font-bold text-white flex items-center gap-1.5">
                        <span className={`h-2.5 w-2.5 rounded-full ${isCurrent ? (isShortMode ? 'bg-rose-400 animate-pulse' : 'bg-amber-400 animate-pulse') : 'bg-slate-600'}`} />
                        Unidad {step.unitNumber}
                      </td>
                      <td className={`py-3 font-semibold ${idx === 0 ? 'text-slate-300' : isShortMode ? 'text-rose-300' : 'text-emerald-300'}`}>
                        {conditionText}
                      </td>
                      <td className="py-3 font-bold text-amber-300 text-sm">
                        {formatCurrency(step.entryPrice, currency)}
                      </td>
                      <td className="py-3 font-bold text-rose-400 text-sm">
                        {formatCurrency(step.stopLossPrice, currency)}
                      </td>
                      <td className="py-3 text-right font-bold text-slate-200">
                        {sharesAccum.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pyramiding Trailing Stop Note */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 text-xs sm:text-sm text-slate-200 flex items-start gap-2.5 leading-relaxed">
            <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              {isShortMode ? (
                <>
                  <strong className="text-white">Regla de Stop Trailing en Corto:</strong> En posiciones cortas, cada vez que el precio cae y se añade una nueva unidad a -0.5N, el stop loss conjunto de todas las unidades desciende automáticamente a 2N por encima del nuevo precio de venta (a +{formatCurrency(2 * turtle.n, currency)}), protegiendo las ganancias acumuladas frente a un rebote y limitando la pérdida agregada.
                </>
              ) : (
                <>
                  <strong className="text-white">Regla de Stop Trailing en Largo:</strong> Cada vez que se añade una nueva unidad a +0.5N al alza, el stop loss de <em>todas las unidades previas</em> se eleva automáticamente a 2N por debajo del nuevo precio de compra, protegiendo las ganancias y limitando la pérdida máxima agregada.
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Hybrid Quantum-Fractal Filter ("Tortuga Cuántica") */}
      <div className="bg-gradient-to-r from-slate-950 via-cyan-950/20 to-slate-950 border border-cyan-500/30 rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
              Filtro Híbrido Cuántico-Fractal: Síntesis Antiperros (Anti-Whipsaw)
            </h3>
          </div>
          <span className={`self-start sm:self-auto text-xs sm:text-sm font-mono font-bold px-3 py-1 rounded-full border ${
            turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA'
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              : turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-slate-800 text-slate-300 border-slate-700'
          }`}>
            {turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
              ? '✅ RUPTURA ALCISTA CONFIRMADA'
              : turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA'
              ? '🔻 RUPTURA BAJISTA CONFIRMADA'
              : turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
              ? '🛡️ FALSO BREAKOUT FILTRADO'
              : '⏳ ESPERA EN RANGO'}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
          {turtle.hybridReason}
        </p>

        {/* Diagnostic Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {/* Fractal Pillar */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                <Target className="h-4 w-4 text-cyan-400" />
                Validación Fractal (Mandelbrot Hurst H)
              </span>
              <span className="font-mono font-bold text-cyan-300 text-sm">
                H = {turtle.fractalFilter.hurstExponent.toFixed(2)}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-snug">
              {turtle.fractalFilter.explanation}
            </p>
          </div>

          {/* Quantum Regime Pillar */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                <Atom className="h-4 w-4 text-purple-400" />
                Validación Cuántica HQMM (Espacio de Hilbert)
              </span>
              <span className="font-mono font-bold text-purple-300 text-sm">
                {turtle.quantumFilter.dominantRegime}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-snug">
              {turtle.quantumFilter.explanation}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
