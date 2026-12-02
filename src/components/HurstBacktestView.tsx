import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Area,
} from 'recharts';
import {
  Activity,
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Shuffle,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Layers,
  ArrowRight,
  Flame,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { StockPricePoint } from '../types';
import { runHurstHistoricalBacktest, HurstBacktestResult, HurstRegimeType } from '../lib/hurstBacktest';
import { formatCurrency } from '../lib/indicators';

interface HurstBacktestViewProps {
  pricePoints: StockPricePoint[];
  symbol: string;
  currency?: string;
  range?: string;
  globalHurst?: number;
  onNavigateToTurtleTrading?: () => void;
}

export const HurstBacktestView: React.FC<HurstBacktestViewProps> = ({
  pricePoints,
  symbol,
  currency = 'USD',
  range = '3mo',
  globalHurst,
  onNavigateToTurtleTrading,
}) => {
  const totalBars = pricePoints.length;

  // Configuration States
  const [rollingWindow, setRollingWindow] = useState<number>(() => {
    return Math.max(15, Math.min(30, Math.floor(totalBars * 0.35)));
  });
  const [trendingThreshold, setTrendingThreshold] = useState<number>(0.55);
  const [meanReversionThreshold, setMeanReversionThreshold] = useState<number>(0.45);
  const [activePreset, setActivePreset] = useState<'sensible' | 'standard' | 'macro' | 'fullRange' | 'custom'>('standard');
  const [isControlsOpen, setIsControlsOpen] = useState<boolean>(true);
  const [selectedRegimeFilter, setSelectedRegimeFilter] = useState<'all' | 'Trending' | 'Mean-Reverting' | 'Random-Walk'>('all');
  const [showTheoryGuide, setShowTheoryGuide] = useState<boolean>(false);

  // Run Backtest with reactive memoization
  const backtestResult: HurstBacktestResult = useMemo(() => {
    return runHurstHistoricalBacktest(pricePoints, symbol, {
      rollingWindow,
      trendingThreshold,
      meanReversionThreshold,
    });
  }, [pricePoints, symbol, rollingWindow, trendingThreshold, meanReversionThreshold]);

  const { timeline, periods, transitions, stats } = backtestResult;

  // Global Structural Hurst (calculated over the entire historical range)
  const effectiveGlobalHurst = globalHurst ?? stats.fullRangeHurst;
  const effectiveGlobalRegime: HurstRegimeType =
    effectiveGlobalHurst >= trendingThreshold
      ? 'Trending'
      : effectiveGlobalHurst <= meanReversionThreshold
      ? 'Mean-Reverting'
      : 'Random-Walk';

  // Preset Handlers
  const handleApplyPreset = (preset: 'sensible' | 'standard' | 'macro' | 'fullRange') => {
    setActivePreset(preset);
    if (preset === 'sensible') {
      setRollingWindow(Math.max(14, Math.min(20, Math.floor(totalBars * 0.25))));
      setTrendingThreshold(0.53);
      setMeanReversionThreshold(0.47);
    } else if (preset === 'standard') {
      setRollingWindow(Math.max(15, Math.min(30, Math.floor(totalBars * 0.35))));
      setTrendingThreshold(0.55);
      setMeanReversionThreshold(0.45);
    } else if (preset === 'macro') {
      setRollingWindow(Math.max(25, Math.min(50, Math.floor(totalBars * 0.55))));
      setTrendingThreshold(0.56);
      setMeanReversionThreshold(0.44);
    } else if (preset === 'fullRange') {
      setRollingWindow(Math.max(15, totalBars - 1));
      setTrendingThreshold(0.55);
      setMeanReversionThreshold(0.45);
    }
  };

  const handleResetDefaults = () => {
    handleApplyPreset('standard');
  };

  // Filter periods by regime if selected
  const filteredPeriods = useMemo(() => {
    const safePeriods = Array.isArray(periods) ? periods : [];
    if (selectedRegimeFilter === 'all') return safePeriods;
    return safePeriods.filter((p) => p.regime === selectedRegimeFilter);
  }, [periods, selectedRegimeFilter]);

  // Helpers for regime colors
  const getRegimeColor = (regime: HurstRegimeType) => {
    if (regime === 'Trending') return 'text-emerald-400 bg-emerald-950/40 border-emerald-500/40';
    if (regime === 'Mean-Reverting') return 'text-amber-400 bg-amber-950/40 border-amber-500/40';
    return 'text-cyan-400 bg-cyan-950/40 border-cyan-500/40';
  };

  const getRegimeBadge = (regime: HurstRegimeType) => {
    if (regime === 'Trending') return 'Persistente (Tendencial)';
    if (regime === 'Mean-Reverting') return 'Anti-persistente (Reversión)';
    return 'Paseo Aleatorio (Ruido)';
  };

  return (
    <div className="space-y-5" id="hurst-historical-backtest-panel">
      {/* 1. Header & Summary Navigation */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 shrink-0">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white font-mono">
                  Backtest Histórico del Exponente de Hurst ({symbol})
                </h3>
                {/* Dual Horizon Badges */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${getRegimeColor(stats.currentRegime)}`}
                    title={`Hurst rodante calculado sobre la ventana móvil local de las últimas ${rollingWindow} barras`}
                  >
                    Rodante Reciente (W = {rollingWindow}d): H = {stats.currentHurst.toFixed(3)} ({stats.currentRegime === 'Trending' ? 'Tendencial' : stats.currentRegime === 'Mean-Reverting' ? 'Reversión' : 'Paseo Aleatorio'})
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${getRegimeColor(effectiveGlobalRegime)} bg-slate-900/80`}
                    title={`Hurst estructural evaluado sobre todo el rango temporal completo (${range.toUpperCase()}, ${totalBars} barras)`}
                  >
                    Macro Global ({range.toUpperCase()}): H = {effectiveGlobalHurst.toFixed(3)} ({effectiveGlobalRegime === 'Trending' ? 'Tendencial' : effectiveGlobalRegime === 'Mean-Reverting' ? 'Reversión' : 'Paseo Aleatorio'})
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Evaluación fractal continua en ventana deslizante para mapear transiciones entre persistencia tendencial y reversión a la media
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              onClick={() => setShowTheoryGuide(!showTheoryGuide)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-indigo-300 bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/30 transition cursor-pointer flex items-center gap-1.5"
            >
              <Info className="h-3.5 w-3.5" />
              <span>{showTheoryGuide ? 'Ocultar Guía' : 'Guía Teórica'}</span>
            </button>
            <button
              onClick={() => setIsControlsOpen((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition cursor-pointer flex items-center gap-1.5"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
              <span>{isControlsOpen ? 'Ocultar Parámetros' : 'Ajustar Parámetros'}</span>
              {isControlsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Multiscale Horizon Clarification Card */}
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-indigo-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-500/20 text-cyan-300 shrink-0 mt-0.5">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <div className="text-white font-bold flex flex-wrap items-center gap-2">
                <span>Diagnóstico Multiescala de Hurst en {symbol}</span>
                <span className="text-[10px] text-cyan-300 font-normal bg-cyan-950/60 border border-cyan-500/30 px-1.5 py-0.2 rounded">
                  Horizonte Macro vs Micro
                </span>
              </div>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                A nivel <strong>Estructural Macro ({range.toUpperCase()}, {totalBars} velas)</strong>, {symbol} presenta memoria{' '}
                {effectiveGlobalHurst >= 0.53 ? 'persistente tendencial (Efecto Joseph)' : effectiveGlobalHurst <= 0.47 ? 'anti-persistente (Efecto Noé)' : 'browniana'}{' '}
                con <strong>H = {effectiveGlobalHurst.toFixed(3)}</strong>. Sin embargo, en la <strong>ventana rodante reciente (últimas {rollingWindow} velas)</strong>, la microestructura ha oscilado con régimen{' '}
                <strong>{stats.currentRegime === 'Mean-Reverting' ? 'anti-persistente de reversión a la media' : stats.currentRegime === 'Trending' ? 'tendencial' : 'browniano'} (H = {stats.currentHurst.toFixed(3)})</strong>.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-stretch md:self-auto justify-between md:justify-end border-t md:border-t-0 pt-2 md:pt-0 border-slate-800 text-[11px]">
            <div className="text-center px-2 py-1 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400">Macro ({range.toUpperCase()})</div>
              <div className="font-bold text-white">H = {effectiveGlobalHurst.toFixed(3)}</div>
            </div>
            <span className="text-slate-500">vs</span>
            <div className="text-center px-2 py-1 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400">Rodante ({rollingWindow}d)</div>
              <div className={`font-bold ${stats.currentHurst >= 0.55 ? 'text-emerald-400' : stats.currentHurst <= 0.45 ? 'text-amber-400' : 'text-cyan-400'}`}>
                H = {stats.currentHurst.toFixed(3)}
              </div>
            </div>
          </div>
        </div>

        {/* Theoretical Framework Collapsible */}
        {showTheoryGuide && (
          <div className="p-4 rounded-xl bg-slate-900/90 border border-indigo-500/30 text-xs text-slate-300 space-y-2.5 animate-fadeIn">
            <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              <span>Fundamentos del Backtest de Memoria Fractal (Benoît Mandelbrot & H.E. Hurst)</span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              El exponente de Hurst <strong>no es una constante fija</strong> en los activos financieros, sino una
              propiedad estocástica dinámica que fluctúa a medida que el mercado alterna entre fases de asimilación
              de información, euforia/pánico (persistencia direccional) y consolidaciones en rango (anti-persistencia).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-slate-950 border border-emerald-500/30 space-y-1">
                <div className="text-emerald-400 font-bold flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>H &gt; {trendingThreshold.toFixed(2)}: Persistencia (Efecto Joseph)</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  Autocorrelación positiva de largo plazo. Los movimientos continúan en la misma dirección. Es el entorno idóneo para <strong>estrategias de seguimiento de tendencia</strong> (Turtle Trading, rupturas de Donchian, cruces de medias).
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-amber-500/30 space-y-1">
                <div className="text-amber-400 font-bold flex items-center gap-1.5">
                  <TrendingDown className="h-3.5 w-3.5" />
                  <span>H &lt; {meanReversionThreshold.toFixed(2)}: Anti-persistencia (Efecto Noé)</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  Autocorrelación negativa acelerada. Las rupturas fallan sistemáticamente. Es el entorno idóneo para <strong>estrategias de reversión a la media</strong> (comprar sobreventa RSI, vender bandas superiores, scalping en rango).
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-cyan-500/30 space-y-1">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5">
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>{meanReversionThreshold.toFixed(2)} ≤ H ≤ {trendingThreshold.toFixed(2)}: Ruido Browniano</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  Ausencia de ventaja estadística predictiva. Incrementos estocásticos independientes (paseo aleatorio gaussiano). Se recomienda <strong>preservar capital o reducir exposición</strong>.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 2. Interactive Controls & Presets */}
        {isControlsOpen && (
          <div className="space-y-4 pt-1">
            {/* Presets Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                <span className="text-slate-400 text-xs mr-1 font-bold">Presets de Calibración:</span>
                <button
                  onClick={() => handleApplyPreset('sensible')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                    activePreset === 'sensible'
                      ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  🚀 Sensible (Ventana Corta 20d)
                </button>
                <button
                  onClick={() => handleApplyPreset('standard')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                    activePreset === 'standard'
                      ? 'bg-indigo-500 text-white font-bold shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  ⚖️ Mandelbrot Estándar (30d)
                </button>
                <button
                  onClick={() => handleApplyPreset('macro')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                    activePreset === 'macro'
                      ? 'bg-purple-500 text-white font-bold shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  🏛️ Institucional Macro (50d)
                </button>
                <button
                  onClick={() => handleApplyPreset('fullRange')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                    activePreset === 'fullRange'
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                  title={`Calcular sobre todas las ${totalBars} velas del horizonte macro (${range.toUpperCase()})`}
                >
                  🌐 Rango Completo ({range.toUpperCase()} / {totalBars}d)
                </button>
              </div>

              <button
                onClick={handleResetDefaults}
                className="text-xs font-mono text-slate-400 hover:text-cyan-300 flex items-center gap-1 transition cursor-pointer"
                title="Restablecer valores originales"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Restablecer</span>
              </button>
            </div>

            {/* Sliders Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Slider 1: Rolling Window */}
              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-200 font-bold">Ventana Deslizante (W):</span>
                  <span className="text-cyan-400 font-bold bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded">
                    {rollingWindow} barras (~{Math.round(rollingWindow / 21)} meses)
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={Math.min(70, totalBars - 6)}
                  step={1}
                  value={rollingWindow}
                  onChange={(e) => {
                    setRollingWindow(Number(e.target.value));
                    setActivePreset('custom');
                  }}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Longitud del lookback para calcular el exponente R/S en cada instante histórico.
                </p>
              </div>

              {/* Slider 2: Trending Threshold */}
              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-200 font-bold">Umbral Tendencial (H ≥):</span>
                  <span className="text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
                    H ≥ {trendingThreshold.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.51}
                  max={0.65}
                  step={0.01}
                  value={trendingThreshold}
                  onChange={(e) => {
                    setTrendingThreshold(Number(e.target.value));
                    setActivePreset('custom');
                  }}
                  className="w-full accent-emerald-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Por encima de este valor se valida la memoria persistente de largo alcance.
                </p>
              </div>

              {/* Slider 3: Mean Reversion Threshold */}
              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-200 font-bold">Umbral Reversión (H ≤):</span>
                  <span className="text-amber-400 font-bold bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded">
                    H ≤ {meanReversionThreshold.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={0.49}
                  step={0.01}
                  value={meanReversionThreshold}
                  onChange={(e) => {
                    setMeanReversionThreshold(Number(e.target.value));
                    setActivePreset('custom');
                  }}
                  className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Por debajo de este valor predomina la anti-persistencia y la reversión a la media.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 3. Live Scorecard & Alpha Banner */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
          {/* Card 1: Time in Trend */}
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono">
              <span>Tiempo Tendencial</span>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="text-xl font-mono font-bold text-emerald-400">
              {stats.pctTimeTrending}%
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Efecto Joseph ({stats.avgTrendingDurationBars}d prom.)
            </div>
          </div>

          {/* Card 2: Time in Reversion */}
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono">
              <span>Tiempo Reversión</span>
              <TrendingDown className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="text-xl font-mono font-bold text-amber-400">
              {stats.pctTimeMeanReverting}%
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Efecto Noé ({stats.avgMeanRevertingDurationBars}d prom.)
            </div>
          </div>

          {/* Card 3: Time in Noise */}
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono">
              <span>Tiempo Browniano</span>
              <Shuffle className="h-3.5 w-3.5 text-cyan-400" />
            </div>
            <div className="text-xl font-mono font-bold text-cyan-400">
              {stats.pctTimeRandomWalk}%
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Ruido neutro (H ≈ 0.50)
            </div>
          </div>

          {/* Card 4: Total Transitions */}
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono">
              <span>Transiciones de Fase</span>
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            </div>
            <div className="text-xl font-mono font-bold text-purple-300">
              {stats.countTransitions}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Duración media: {stats.avgRegimeDurationBars} días
            </div>
          </div>

          {/* Card 5: Strategy Alpha vs Buy & Hold */}
          <div className="col-span-2 lg:col-span-1 p-3.5 rounded-xl bg-gradient-to-br from-indigo-950/60 to-slate-900 border border-indigo-500/40 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono">
              <span>Alpha vs Buy & Hold</span>
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
            </div>
            <div className={`text-xl font-mono font-bold ${stats.alphaVsBuyAndHoldPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {stats.alphaVsBuyAndHoldPct >= 0 ? `+${stats.alphaVsBuyAndHoldPct}%` : `${stats.alphaVsBuyAndHoldPct}%`}
            </div>
            <div className="text-[10px] text-slate-300 font-mono flex items-center justify-between">
              <span>Estrat: {stats.adaptiveStrategyReturnPct}%</span>
              <span>B&H: {stats.buyAndHoldReturnPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Synchronized Visual Charts */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-6">
        {/* Upper Chart: Historical Price & Regime Highlighting */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <span>1. Curva de Precios & Zonas de Régimen Fractal</span>
                <span className="text-[10px] font-mono font-normal text-slate-400">
                  (Puntos coloreados según persistencia activa en esa fecha)
                </span>
              </h4>
              <p className="text-xs text-slate-400">
                Observa cómo los periodos en verde capturan rachas tendenciales y los ámbar identifican fases de reversión lateral
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Tendencial (H ≥ {trendingThreshold.toFixed(2)})
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Reversión (H ≤ {meanReversionThreshold.toFixed(2)})
              </span>
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" /> Ruido Browniano
              </span>
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={timeline} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  stroke="#334155"
                  minTickGap={25}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  stroke="#334155"
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => formatCurrency(v, currency)}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const pt = payload[0].payload as (typeof timeline)[0];
                      return (
                        <div className="bg-slate-900/95 border border-slate-700 p-3.5 rounded-xl text-xs shadow-2xl space-y-1.5 font-mono max-w-xs">
                          <div className="font-bold text-white border-b border-slate-800 pb-1 flex justify-between gap-4">
                            <span>Fecha: {pt.date}</span>
                            <span className="text-cyan-400">{formatCurrency(pt.price, currency)}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Exponente Hurst:</span>
                            <strong className="text-white">H = {pt.hurst.toFixed(3)}</strong>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Régimen Activo:</span>
                            <span className={`px-2 py-0.2 rounded text-[11px] font-bold border ${getRegimeColor(pt.regime)}`}>
                              {getRegimeBadge(pt.regime)}
                            </span>
                          </div>
                          {pt.isTransition && (
                            <div className="mt-1 pt-1 border-t border-slate-800 text-[11px] text-purple-300 font-bold bg-purple-950/40 p-1.5 rounded">
                              <div>🔄 {pt.transitionType}</div>
                              <div className="text-[10px] text-slate-300 font-normal mt-0.5">
                                {pt.transitionDescription}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                {/* Base price path */}
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  dot={false}
                  name="Precio de Cierre"
                />
                {/* Highlight dots for Trending bars */}
                <Line
                  type="monotone"
                  dataKey="trendingZonePrice"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#10b981' }}
                  activeDot={{ r: 6, fill: '#34d399' }}
                  name="Fase Tendencial"
                />
                {/* Highlight dots for Mean Reversion bars */}
                <Line
                  type="monotone"
                  dataKey="meanRevertingZonePrice"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#f59e0b' }}
                  activeDot={{ r: 6, fill: '#fbbf24' }}
                  name="Fase Reversión"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lower Chart: Continuous Rolling Hurst Exponent & Transition Bands */}
        <div className="space-y-3 pt-4 border-t border-slate-800/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <span>2. Serie Temporal del Exponente de Hurst H(t) & Transiciones de Fase</span>
                <span className="text-[10px] font-mono font-bold text-indigo-400 bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-500/30">
                  Ventana W = {rollingWindow}d
                </span>
              </h4>
              <p className="text-xs text-slate-400">
                La línea discontinua H = 0.50 separa el universo de Mandelbrot entre persistencia y anti-persistencia
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="text-emerald-400">--- Umbral Tendencia ({trendingThreshold.toFixed(2)})</span>
              <span className="text-slate-400">--- Ruido Browniano (0.50)</span>
              <span className="text-amber-400">--- Umbral Reversión ({meanReversionThreshold.toFixed(2)})</span>
            </div>
          </div>

          <div className="h-56 sm:h-64 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={timeline} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  stroke="#334155"
                  minTickGap={25}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  stroke="#334155"
                  domain={[0.25, 0.85]}
                  ticks={[0.3, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7, 0.8]}
                  tickFormatter={(v) => v.toFixed(2)}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const pt = payload[0].payload as (typeof timeline)[0];
                      return (
                        <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl text-xs shadow-2xl space-y-1 font-mono">
                          <div className="font-bold text-white border-b border-slate-800 pb-1 flex justify-between gap-4">
                            <span>{pt.date}</span>
                            <span className="text-cyan-400 font-bold">H = {pt.hurst.toFixed(3)}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Dimensión Fractal D:</span>
                            <strong className="text-emerald-300">{pt.fractalDimension.toFixed(3)}</strong>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Régimen:</span>
                            <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold border ${getRegimeColor(pt.regime)}`}>
                              {getRegimeBadge(pt.regime)}
                            </span>
                          </div>
                          {pt.isTransition && (
                            <div className="text-[10px] text-purple-300 font-bold pt-1 border-t border-slate-800">
                              ⚡ Transición Detectada: {pt.transitionType}
                            </div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />

                {/* Reference Lines for Regimes */}
                <ReferenceLine
                  y={trendingThreshold}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{ value: `Tendencial (H ≥ ${trendingThreshold})`, fill: '#10b981', fontSize: 10, position: 'insideTopRight' }}
                />
                <ReferenceLine
                  y={0.5}
                  stroke="#64748b"
                  strokeDasharray="2 2"
                  strokeWidth={1.5}
                  label={{ value: 'Paseo Aleatorio (H = 0.50)', fill: '#94a3b8', fontSize: 10, position: 'insideBottomRight' }}
                />
                <ReferenceLine
                  y={meanReversionThreshold}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{ value: `Reversión (H ≤ ${meanReversionThreshold})`, fill: '#f59e0b', fontSize: 10, position: 'insideBottomRight' }}
                />

                {/* Shaded Area for Trending persistence */}
                <Area
                  type="monotone"
                  dataKey="hurstAboveTrending"
                  fill="#10b981"
                  fillOpacity={0.15}
                  stroke="none"
                />

                {/* Shaded Area for Mean-Reverting anti-persistence */}
                <Area
                  type="monotone"
                  dataKey="hurstBelowMeanReverting"
                  fill="#f59e0b"
                  fillOpacity={0.15}
                  stroke="none"
                />

                {/* Main Hurst Line */}
                <Line
                  type="monotone"
                  dataKey="hurst"
                  stroke="#818cf8"
                  strokeWidth={2.5}
                  dot={(props: any) => {
                    const { cx, cy, payload } = props;
                    if (payload.isTransition) {
                      return (
                        <circle
                          key={`dot-trans-${payload.date}`}
                          cx={cx}
                          cy={cy}
                          r={5}
                          fill="#c084fc"
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                      );
                    }
                    return null;
                  }}
                  activeDot={{ r: 7, fill: '#a855f7' }}
                  name="Exponente Hurst H(t)"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5. Regime Transitions Chronology & Tactical Playbook */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-white font-mono">
                Cronología de Eventos de Transición de Régimen ({transitions.length} Detectadas)
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Puntos de inflexión fractal donde la microestructura de {symbol} cambió de naturaleza estocástica
              </p>
            </div>
          </div>

          {onNavigateToTurtleTrading && (
            <button
              onClick={onNavigateToTurtleTrading}
              className="text-xs font-mono font-bold text-cyan-300 hover:text-cyan-200 bg-cyan-950/50 border border-cyan-500/30 px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
            >
              <span>Validar con Reglas Turtle</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {transitions.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-xs font-mono">
            No se detectaron cambios de régimen bruscos en la ventana seleccionada con los umbrales actuales.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {transitions.map((trans) => (
              <div
                key={trans.id}
                className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-white flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        <span>{trans.date}</span>
                      </span>
                      <span className="text-xs font-mono text-cyan-400 font-semibold">
                        {formatCurrency(trans.price, currency)}
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-purple-300 font-mono">
                      {trans.title}
                    </h5>
                  </div>

                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 ${getRegimeColor(trans.toRegime)}`}>
                    H: {trans.hurstBefore.toFixed(2)} ➔ {trans.hurstAfter.toFixed(2)}
                  </span>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {trans.description}
                </p>

                <div className="pt-2 border-t border-slate-800/80 flex items-start gap-2 text-[11px] font-mono text-emerald-300 bg-emerald-950/20 p-2 rounded-lg border border-emerald-500/20">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-400">Playbook Táctico: </span>
                    <span>{trans.actionablePlaybook}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. Regime Period Breakdown Table */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-white font-mono">
                Desglose Paramétrico de Periodos y Rendimientos por Régimen
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Rendimiento del activo, persistencia media y duración de cada ciclo fractal
              </p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs font-mono">
            {(['all', 'Trending', 'Mean-Reverting', 'Random-Walk'] as const).map((reg) => (
              <button
                key={reg}
                onClick={() => setSelectedRegimeFilter(reg)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono transition cursor-pointer ${
                  selectedRegimeFilter === reg
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {reg === 'all'
                  ? 'Todos'
                  : reg === 'Trending'
                  ? 'Tendencial'
                  : reg === 'Mean-Reverting'
                  ? 'Reversión'
                  : 'Browniano'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/90 text-slate-400 text-[11px] uppercase border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Régimen Fractal</th>
                <th className="py-2.5 px-3">Periodo (Inicio ➔ Fin)</th>
                <th className="py-2.5 px-3">Duración</th>
                <th className="py-2.5 px-3">Hurst Prom.</th>
                <th className="py-2.5 px-3">Rango Hurst [Min, Max]</th>
                <th className="py-2.5 px-3">Precio Inicio ➔ Fin</th>
                <th className="py-2.5 px-3 text-right">Rendimiento Activo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredPeriods.map((period, idx) => (
                <tr key={period.id} className="hover:bg-slate-900/60 transition">
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getRegimeColor(period.regime)}`}>
                      {getRegimeBadge(period.regime)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 font-bold">
                    {period.startDate} ➔ {period.endDate}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {period.durationBars} días
                  </td>
                  <td className="py-2.5 px-3 font-bold text-white">
                    H = {period.avgHurst.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                    [{period.minHurst.toFixed(2)}, {period.maxHurst.toFixed(2)}]
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {formatCurrency(period.startPrice, currency)} ➔ {formatCurrency(period.endPrice, currency)}
                  </td>
                  <td className={`py-2.5 px-3 text-right font-bold text-sm ${period.priceReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {period.priceReturnPct >= 0 ? `+${period.priceReturnPct.toFixed(2)}%` : `${period.priceReturnPct.toFixed(2)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
