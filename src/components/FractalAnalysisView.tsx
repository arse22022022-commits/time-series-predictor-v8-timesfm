import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Activity,
  GitBranch,
  Cpu,
  Brain,
  Zap,
  Info,
  Scale,
  Award,
  TrendingUp,
  ShieldCheck,
  Compass,
  Layers,
  ArrowRight,
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { FractalMetrics, RSScalePoint, StockPricePoint } from '../types';
import { computeHurstAndFractal } from '../lib/fractal';
import { FractalMomentumGauge } from './FractalMomentumGauge';
import { HurstBacktestView } from './HurstBacktestView';

interface FractalAnalysisViewProps {
  fractal: FractalMetrics;
  symbol: string;
  currency?: string;
  range?: string;
  historicalPrices?: number[];
  historicalBars?: StockPricePoint[];
  initialTab?: 'comparison' | 'fundamentals' | 'backtest';
  onOpenPortfolioMatrix?: () => void;
  onNavigateToTurtleTrading?: () => void;
}

export const FractalAnalysisView: React.FC<FractalAnalysisViewProps> = ({
  fractal,
  symbol,
  currency = 'USD',
  range = '3mo',
  historicalPrices,
  historicalBars,
  initialTab = 'comparison',
  onOpenPortfolioMatrix,
  onNavigateToTurtleTrading,
}) => {
  const [activeTab, setActiveTab] = useState<'comparison' | 'fundamentals' | 'backtest'>(initialTab);
  const [showTheoreticalModal, setShowTheoreticalModal] = useState(false);

  const {
    hurstExponent,
    fractalDimension,
    regime,
    regimeDescription,
    rSquared,
    volatilityScalingExponent,
    rsPoints,
    modelComparison,
  } = fractal;

  // Total available daily bars in price series
  const totalAvailableBars = historicalPrices && historicalPrices.length >= 15 ? historicalPrices.length : 125;

  // Memoized historical bars for continuous rolling backtests
  const effectivePricePoints: StockPricePoint[] = useMemo(() => {
    if (historicalBars && historicalBars.length >= 10) {
      return historicalBars;
    }
    if (historicalPrices && historicalPrices.length >= 10) {
      const today = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      return historicalPrices.map((p, idx) => {
        const ts = today - (historicalPrices.length - 1 - idx) * dayMs;
        const d = new Date(ts).toISOString().split('T')[0];
        return {
          date: d,
          timestamp: ts,
          open: p,
          high: p,
          low: p,
          close: p,
          volume: 100000,
        };
      });
    }
    return [];
  }, [historicalBars, historicalPrices]);

  // Interactive Calibration Panel States
  const [windowSize, setWindowSize] = useState<number>(totalAvailableBars);
  const [minTau, setMinTau] = useState<number>(6);
  const [maxTauPercent, setMaxTauPercent] = useState<number>(75);
  const [applyBiasCorrection, setApplyBiasCorrection] = useState<boolean>(true);
  const [isControlPanelOpen, setIsControlPanelOpen] = useState<boolean>(true);

  // Sync window size when historical prices length updates
  useEffect(() => {
    if (historicalPrices && historicalPrices.length >= 15) {
      setWindowSize(historicalPrices.length);
    }
  }, [historicalPrices?.length]);

  // Real-time recalculation of Hurst via computeHurstAndFractal
  const liveFractal = useMemo(() => {
    if (historicalPrices && historicalPrices.length >= 15) {
      return computeHurstAndFractal(historicalPrices, {
        windowSize,
        minTau,
        maxTauPercent,
        applyBiasCorrection,
      });
    }
    return null;
  }, [historicalPrices, windowSize, minTau, maxTauPercent, applyBiasCorrection]);

  const isParamCustomized =
    windowSize !== totalAvailableBars || minTau !== 6 || maxTauPercent !== 75 || !applyBiasCorrection;

  // Active calibrated metrics (real-time or baseline)
  const activeHurst = liveFractal ? liveFractal.hurstExponent : hurstExponent;
  const activeRegime = liveFractal ? liveFractal.regime : regime;
  const activeRegimeDescription = liveFractal ? liveFractal.regimeDescription : regimeDescription;
  const activeFractalDimension = liveFractal ? liveFractal.fractalDimension : fractalDimension;
  const activeVolatilityScaling = liveFractal ? liveFractal.volatilityScalingExponent : volatilityScalingExponent;
  const activeRSquared = liveFractal ? liveFractal.rSquared : rSquared;
  const activeRsPoints = liveFractal ? liveFractal.rsPoints : rsPoints;
  const activeSlope = liveFractal ? liveFractal.slope : hurstExponent;

  const handleResetDefaults = () => {
    setWindowSize(totalAvailableBars);
    setMinTau(6);
    setMaxTauPercent(75);
    setApplyBiasCorrection(true);
  };

  // Percentage position on the 0 to 1 gauge for the asset
  const gaugePercent = Math.min(100, Math.max(0, activeHurst * 100));

  const getRegimeColor = () => {
    if (activeRegime === 'Persistent') return 'text-emerald-400 border-emerald-500/30 bg-emerald-950/30';
    if (activeRegime === 'Anti-Persistent') return 'text-amber-400 border-amber-500/30 bg-amber-950/30';
    return 'text-cyan-400 border-cyan-500/30 bg-cyan-950/30';
  };

  const getRegimeBadge = () => {
    if (activeRegime === 'Persistent') return 'Persistencia Fractal (Efecto Joseph)';
    if (activeRegime === 'Anti-Persistent') return 'Anti-persistencia (Efecto Noé)';
    return 'Movimiento Browniano (Paseo Aleatorio)';
  };

  const isLLMWinner = modelComparison.fractalWinner === 'LLM';
  const isHQMMWinner = modelComparison.fractalWinner === 'HQMM';

  // Live points merged into multiscale comparison chart if calibrated
  const liveComparisonData = useMemo(() => {
    const basePoints = (!liveFractal || !isParamCustomized)
      ? modelComparison.rsComparisonPoints
      : (() => {
          const liveMap = new Map<number, RSScalePoint>(liveFractal.rsPoints.map((p) => [p.tau, p]));
          return modelComparison.rsComparisonPoints.map((item) => {
            const match = liveMap.get(item.tau);
            if (match) {
              return {
                ...item,
                actualLogRS: match.logRS,
                theoreticalLogRS: match.theoreticalLogRS,
              };
            }
            return item;
          });
        })();

    return basePoints.map((pt) => ({
      ...pt,
      scaleLabel: `τ=${pt.tau}d`,
    }));
  }, [liveFractal, isParamCustomized, modelComparison.rsComparisonPoints]);

  // Formatted data points for univariate chart with readable scale labels
  const formattedActivePoints = useMemo(() => {
    return activeRsPoints.map((pt) => ({
      ...pt,
      scaleLabel: `τ=${pt.tau}d`,
    }));
  }, [activeRsPoints]);

  return (
    <div
      id="fractal-analysis-section"
      className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl backdrop-blur-sm space-y-5"
    >
      {/* Header & Sub-navigation Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-100">
                Evaluación Comparativa de la Teoría Fractal & Exponente de Hurst
              </h3>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium border ${getRegimeColor()}`}>
                {getRegimeBadge()}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparativa de fidelidad de autosimilaridad de Mandelbrot entre Time-LLM y Quantum HQMM en {symbol}
            </p>
          </div>
        </div>

        {/* View Switcher Controls */}
        <div className="flex items-center gap-2 self-start lg:self-auto">
          <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800/80 text-xs">
            <button
              id="btn-tab-fractal-comparison"
              onClick={() => setActiveTab('comparison')}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'comparison'
                  ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Evaluación Comparativa</span>
            </button>
            <button
              id="btn-tab-fractal-backtest"
              onClick={() => setActiveTab('backtest')}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'backtest'
                  ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-cyan-300" />
              <span>Backtest Histórico & Regímenes</span>
            </button>
            <button
              id="btn-tab-fractal-fundamentals"
              onClick={() => setActiveTab('fundamentals')}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'fundamentals'
                  ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Parámetros del Activo</span>
            </button>
          </div>

          {onOpenPortfolioMatrix && (
            <button
              id="btn-goto-portfolio-fractal-matrix"
              onClick={onOpenPortfolioMatrix}
              className="flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 transition-colors bg-slate-900/80 hover:bg-slate-850 px-3 py-1.5 rounded-lg border border-slate-700/70 cursor-pointer font-medium"
              title="Ver Matriz de Correlación Fractal D3 y clusters entre activos de la cartera"
            >
              <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
              <span>Matriz de Cartera D3</span>
            </button>
          )}

          <button
            id="btn-toggle-fractal-info"
            onClick={() => setShowTheoreticalModal(!showTheoreticalModal)}
            className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors bg-indigo-950/40 px-3 py-1.5 rounded-lg border border-indigo-500/30 cursor-pointer"
            title="Fundamentos matemáticos de Benoît Mandelbrot"
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fundamentos</span>
          </button>
        </div>
      </div>

      {/* Theoretical Collapsible Banner */}
      {showTheoreticalModal && (
        <div className="p-4 rounded-xl bg-slate-950/80 border border-indigo-500/30 text-xs text-slate-300 leading-relaxed space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-300 font-semibold text-sm">
              <Scale className="w-4 h-4" />
              <span>Marco Teórico: Geometría Fractal de los Mercados (Benoît Mandelbrot)</span>
            </div>
            <button
              onClick={() => setShowTheoreticalModal(false)}
              className="text-slate-400 hover:text-slate-200 text-xs"
            >
              Cerrar ✕
            </button>
          </div>
          <p>
            A diferencia de la hipótesis de mercados eficientes y los paseos aleatorios gaussianos (Black-Scholes),
            la <strong>teoría fractal</strong> postula que los precios tienen <em>memoria persistente o anti-persistente</em> y
            una dispersión que se expande a razón de $\tau^H$.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="font-semibold text-amber-400 mb-1">H &lt; 0.50 (Efecto Noé)</div>
              <p className="text-slate-400">
                Trayectorias de alta rugosidad ($D &gt; 1.50$) con reversión a la media continua. Cada variación positiva tiende a compensarse con una negativa.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="font-semibold text-cyan-400 mb-1">H = 0.50 (Movimiento Browniano)</div>
              <p className="text-slate-400">
                Independencia estocástica de incrementos. Ausencia de memoria temporal y difusión clásica raíz cuadrada de τ. Dimensión fractal D = 1.50.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="font-semibold text-emerald-400 mb-1">H &gt; 0.50 (Efecto Joseph)</div>
              <p className="text-slate-400">
                Memoria de largo alcance y autosimilaridad. Rachas direccionales con persistencia temporal y correlación C = 2^(2H-1) - 1 &gt; 0.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PANEL DE CONTROL INTERACTIVO: CALIBRACIÓN R/S & HORIZONTE EN TIEMPO REAL */}
      {/* ========================================================================= */}
      {activeTab !== 'backtest' && (
      <div className="bg-slate-950/80 border border-indigo-500/30 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
        {/* Panel Header & Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300">
              <SlidersHorizontal className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm sm:text-base font-bold text-white tracking-tight font-mono">
                  Panel de Control Interactivo · Calibración de Parámetros R/S
                </h4>
                {isParamCustomized ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
                    Modo Calibración Activo
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-900 text-slate-400 border border-slate-800">
                    Parámetros Estándar
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Ajusta manualmente la ventana de observación (N), la escala mínima (τ_min) y el sesgo para ver su impacto en tiempo real sobre la persistencia.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            {isParamCustomized && (
              <button
                onClick={handleResetDefaults}
                className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                title="Restablecer todos los parámetros por defecto"
              >
                <RotateCcw className="h-3.5 w-3.5 text-cyan-400" />
                <span>Restablecer</span>
              </button>
            )}
            <button
              onClick={() => setIsControlPanelOpen((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-indigo-300 bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/30 transition cursor-pointer flex items-center gap-1.5"
            >
              <span>{isControlPanelOpen ? 'Ocultar Controles' : 'Mostrar Controles'}</span>
              {isControlPanelOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Sliders and Controls Grid */}
        {isControlPanelOpen && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Ventana de Observación (N) */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-200 font-mono flex items-center gap-1.5">
                    <span>1. Ventana de Observación (N)</span>
                  </label>
                  <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded">
                    {windowSize} velas ({windowSize <= 35 ? '~1M' : windowSize <= 70 ? '~3M' : windowSize <= 135 ? '~6M' : '~1A'})
                  </span>
                </div>
                <input
                  type="range"
                  min={Math.min(20, totalAvailableBars)}
                  max={totalAvailableBars}
                  step={1}
                  value={windowSize}
                  onChange={(e) => setWindowSize(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                {/* Presets */}
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono pt-1">
                  <span className="text-slate-500 mr-0.5">Atajos:</span>
                  {[
                    { label: '30d (1M)', val: Math.min(30, totalAvailableBars) },
                    { label: '65d (3M)', val: Math.min(65, totalAvailableBars) },
                    { label: '125d (6M)', val: Math.min(125, totalAvailableBars) },
                    { label: 'Max', val: totalAvailableBars },
                  ].map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => setWindowSize(p.val)}
                      className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                        windowSize === p.val
                          ? 'bg-cyan-500 text-slate-950 font-bold'
                          : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 leading-tight">
                  Determina la extensión histórica analizada. Comprueba cómo una ventana corta (3M) captura inercia tendencial mientras una más amplia (6M/1A) tiende a la reversión media.
                </p>
              </div>

              {/* 2. Escala Mínima (τ_min) */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-200 font-mono flex items-center gap-1.5">
                    <span>2. Escala Mínima (τ_min)</span>
                  </label>
                  <span className="text-xs font-mono font-bold text-indigo-300 bg-indigo-950/60 border border-indigo-500/30 px-2 py-0.5 rounded">
                    τ_min = {minTau} días
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={Math.min(20, Math.floor(windowSize * 0.35))}
                  step={1}
                  value={minTau}
                  onChange={(e) => setMinTau(Number(e.target.value))}
                  className="w-full accent-indigo-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                {/* Presets */}
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono pt-1">
                  <span className="text-slate-500 mr-0.5">Escalas:</span>
                  {[4, 6, 8, 10, 14].map((t) => (
                    <button
                      key={t}
                      onClick={() => setMinTau(t)}
                      className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                        minTau === t
                          ? 'bg-indigo-500 text-slate-950 font-bold'
                          : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      τ={t}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 leading-tight">
                  Filtra el micro-ruido intradiario de ultra corto plazo. Valores más altos (τ ≥ 8) aíslan la inercia macro estructural pura sin perturbaciones de dispersión.
                </p>
              </div>

              {/* 3. Escala Máxima & Corrección de Sesgo */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-200 font-mono flex items-center gap-1.5">
                    <span>3. Cobertura τ_max & Sesgo</span>
                  </label>
                  <span className="text-xs font-mono font-bold text-purple-300 bg-purple-950/60 border border-purple-500/30 px-2 py-0.5 rounded">
                    {maxTauPercent}% de N (τ_max ≈ {Math.max(minTau + 2, Math.floor(windowSize * (maxTauPercent / 100)))}d)
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={90}
                  step={5}
                  value={maxTauPercent}
                  onChange={(e) => setMaxTauPercent(Number(e.target.value))}
                  className="w-full accent-purple-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                {/* Bias correction toggle */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                  <span className="text-[11px] text-slate-300 font-mono">Corrección Anis-Lloyd:</span>
                  <button
                    onClick={() => setApplyBiasCorrection((prev) => !prev)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition cursor-pointer ${
                      applyBiasCorrection
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                    title="Compensa la sobreestimación estadística del método R/S en muestras pequeñas (N < 200)"
                  >
                    {applyBiasCorrection ? '✓ Activa (Insesgada)' : '✗ OLS Clásico'}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 leading-tight">
                  La corrección asintótica de Peters y Anis-Lloyd evita la sobreestimación sistemática de Hurst en series financieras de longitud finita.
                </p>
              </div>
            </div>

            {/* Real-time Impact Live Status Banner */}
            <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-500/40 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-400">Impacto en Tiempo Real:</span>
                <span className="text-sm font-bold text-cyan-300 bg-cyan-950/90 px-2 py-0.5 rounded border border-cyan-500/40">
                  Hurst H = {activeHurst.toFixed(3)}
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-emerald-300 font-semibold">
                  Dimensión D = {activeFractalDimension.toFixed(3)}
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-purple-300 font-semibold">
                  R² = {activeRSquared.toFixed(3)}
                </span>
                <span className="text-slate-500">•</span>
                <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] border ${getRegimeColor()}`}>
                  {activeRegime === 'Persistent'
                    ? 'Efecto Joseph (Persistente)'
                    : activeRegime === 'Anti-Persistent'
                    ? 'Efecto Noé (Reversión)'
                    : 'Paseo Aleatorio (Browniano)'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Puntos de regresión: <strong>{activeRsPoints.length} escalas calculadas</strong>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: EVALUACIÓN COMPARATIVA DE LA TEORÍA FRACTAL (LLM vs HQMM)         */}
      {/* ========================================================================= */}
      {activeTab === 'comparison' && (
        <div className="space-y-5">
          {/* Hero Winner Banner */}
          <div
            className={`p-4 sm:p-5 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all ${
              isLLMWinner
                ? 'bg-slate-900/90 border-purple-500/30'
                : isHQMMWinner
                ? 'bg-slate-900/90 border-cyan-500/30'
                : 'bg-slate-900/90 border-slate-800'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`p-2.5 rounded-xl border shrink-0 ${
                  isLLMWinner
                    ? 'bg-purple-500/10 border-purple-500/20 text-purple-300'
                    : isHQMMWinner
                    ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300'
                    : 'bg-slate-800/80 border-slate-700/60 text-slate-300'
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
                    Veredicto de Teoría Fractal
                  </span>
                  <span className="text-slate-600">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      isLLMWinner
                        ? 'text-purple-300'
                        : isHQMMWinner
                        ? 'text-cyan-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {isLLMWinner
                      ? 'Fidelidad Superior: Time-LLM (Gemini)'
                      : isHQMMWinner
                      ? 'Fidelidad Superior: Quantum HQMM'
                      : 'Empate Técnico en Fidelidad Fractal'}
                  </span>
                </div>
                <h4 className="text-sm sm:text-base font-bold text-white leading-snug">
                  {modelComparison.comparativeVerdict}
                </h4>
                <p className="text-xs text-slate-400">
                  Evaluación multiescala del Rango Re-escalado ($R/S$), fidelidad del exponente de Hurst y preservación de la rugosidad geométrica de Mandelbrot.
                </p>
              </div>
            </div>

            {/* Side Fidelity Scores */}
            <div className="flex items-center gap-4 shrink-0 self-stretch md:self-auto justify-between md:justify-end border-t md:border-t-0 md:border-l border-slate-800 pt-3 md:pt-0 md:pl-5">
              <div className="text-right px-1">
                <div className="text-[10px] text-slate-400 font-mono">Fidelidad Time-LLM</div>
                <div className="text-lg font-mono font-bold text-purple-300 tabular-nums">
                  {modelComparison.llmFidelityScore}%
                </div>
                <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                  |ΔH|: {modelComparison.llmHurstError.toFixed(3)}
                </div>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div className="text-right px-1">
                <div className="text-[10px] text-slate-400 font-mono">Fidelidad HQMM</div>
                <div className="text-lg font-mono font-bold text-cyan-300 tabular-nums">
                  {modelComparison.hqmmFidelityScore}%
                </div>
                <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                  |ΔH|: {modelComparison.hqmmHurstError.toFixed(3)}
                </div>
              </div>
            </div>
          </div>

          {/* Multiscale Log-Log R/S Scaling Comparison Chart */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-400" />
                  <span>Curvas Multiescala de Rango Re-escalado ln(R/S) vs ln(τ)</span>
                </h4>
                <p className="text-xs text-slate-400">
                  Comparación simultánea de la ley de potencias fractal: Serie Real vs Modelo Time-LLM vs Quantum HQMM
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                <span className="flex items-center gap-1.5 text-cyan-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Real (H={activeHurst.toFixed(3)})
                </span>
                <span className="flex items-center gap-1.5 text-purple-400">
                  <span className="w-3 h-0.5 bg-purple-400 inline-block" /> Time-LLM (H={modelComparison.llmHurst.toFixed(3)})
                </span>
                <span className="flex items-center gap-1.5 text-amber-400">
                  <span className="w-3 h-0.5 bg-amber-400 inline-block" /> HQMM (H={modelComparison.hqmmHurst.toFixed(3)})
                </span>
              </div>
            </div>

            {/* Recharts Composed Chart */}
            <div className="h-64 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={liveComparisonData}
                  margin={{ top: 10, right: 15, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="scaleLabel"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    stroke="#334155"
                  />
                  <YAxis
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    stroke="#334155"
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => Number(v).toFixed(2)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const pt = payload[0].payload;
                        return (
                          <div className="bg-slate-900/95 border border-slate-700 p-3 rounded-xl text-xs shadow-2xl space-y-1 font-mono">
                            <div className="font-bold text-slate-100 border-b border-slate-800 pb-1 flex justify-between gap-4">
                              <span>Ventana τ = {pt.tau} días</span>
                              <span className="text-slate-400 font-normal">ln(τ) = {Number(pt.logTau).toFixed(3)}</span>
                            </div>
                            <div className="text-cyan-400 flex justify-between gap-4">
                              <span>Serie Real ln(R/S):</span>
                              <strong>{Number(pt.actualLogRS).toFixed(3)}</strong>
                            </div>
                            <div className="text-purple-300 flex justify-between gap-4">
                              <span>Time-LLM ln(R/S):</span>
                              <strong>{Number(pt.llmLogRS).toFixed(3)}</strong>
                            </div>
                            <div className="text-amber-300 flex justify-between gap-4">
                              <span>Quantum HQMM ln(R/S):</span>
                              <strong>{Number(pt.hqmmLogRS).toFixed(3)}</strong>
                            </div>
                            <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                              Pendiente empírica actual: H = {activeHurst.toFixed(3)}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ paddingTop: 8, fontSize: 11 }} />
                  {/* Real market empirical dots & line */}
                  <Line
                    type="monotone"
                    dataKey="actualLogRS"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    dot={{ r: 5, fill: '#22d3ee', stroke: '#0891b2', strokeWidth: 1.5 }}
                    activeDot={{ r: 7, fill: '#38bdf8' }}
                    name="Serie Real (Mercado)"
                  />
                  <Line
                    type="linear"
                    dataKey="theoreticalLogRS"
                    stroke="#22d3ee"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    dot={false}
                    name="Ajuste Real"
                  />
                  {/* Time-LLM line */}
                  <Line
                    type="linear"
                    dataKey="llmLogRS"
                    stroke="#c084fc"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#c084fc' }}
                    name="Time-LLM"
                  />
                  {/* HQMM line */}
                  <Line
                    type="linear"
                    dataKey="hqmmLogRS"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#f59e0b' }}
                    name="Quantum HQMM"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Matriz Comparativa de Teoría Fractal (Table) */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <span>Matriz Cuantitativa de Parámetros Fractales: LLM vs HQMM</span>
                </h4>
                <p className="text-xs text-slate-400">
                  Desglose paramétrico de memoria temporal, autocorrelación y desviación de escala
                </p>
              </div>
              <span className="text-[11px] font-mono bg-slate-800 text-slate-300 px-2.5 py-1 rounded-md">
                Ventana Test Holdout
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                    <th className="py-2.5 px-3">Parámetro / Métrica Fractal</th>
                    <th className="py-2.5 px-3 text-cyan-400 font-bold">Serie Real (Mercado)</th>
                    <th className="py-2.5 px-3 text-purple-400 font-bold">Time-LLM (Gemini)</th>
                    <th className="py-2.5 px-3 text-amber-400 font-bold">Quantum HQMM</th>
                    <th className="py-2.5 px-3 text-slate-200">Ventaja / Mayor Fidelidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {/* Row 1: Hurst */}
                  <tr className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-2.5 px-3 font-sans text-slate-300 font-medium">
                      Exponente de Hurst ($H$)
                      <div className="text-[10px] text-slate-500 font-mono">Persistencia de escala temporal</div>
                    </td>
                    <td className="py-2.5 px-3 text-cyan-300 font-bold text-sm">
                      {modelComparison.actualHurst.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-purple-300 text-sm">
                      {modelComparison.llmHurst.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-amber-300 text-sm">
                      {modelComparison.hqmmHurst.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      {modelComparison.llmHurstError < modelComparison.hqmmHurstError ? (
                        <span className="text-purple-300 bg-purple-950/40 border border-purple-500/30 px-2 py-0.5 rounded font-semibold text-[11px]">
                          Time-LLM (|ΔH|: {modelComparison.llmHurstError.toFixed(3)})
                        </span>
                      ) : modelComparison.hqmmHurstError < modelComparison.llmHurstError ? (
                        <span className="text-amber-300 bg-amber-950/40 border border-amber-500/30 px-2 py-0.5 rounded font-semibold text-[11px]">
                          HQMM (|ΔH|: {modelComparison.hqmmHurstError.toFixed(3)})
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Empate técnico</span>
                      )}
                    </td>
                  </tr>

                  {/* Row 2: Fractal Dimension */}
                  <tr className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-2.5 px-3 font-sans text-slate-300 font-medium">
                      Dimensión Fractal ($D = 2 - H$)
                      <div className="text-[10px] text-slate-500 font-mono">Rugosidad geométrica de la trayectoria</div>
                    </td>
                    <td className="py-2.5 px-3 text-cyan-300">
                      {modelComparison.actualFractalDimension.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-purple-300">
                      {modelComparison.llmFractalDimension.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-amber-300">
                      {modelComparison.hqmmFractalDimension.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-slate-300 text-[11px]">
                      {Math.abs(modelComparison.llmFractalDimension - modelComparison.actualFractalDimension) <=
                      Math.abs(modelComparison.hqmmFractalDimension - modelComparison.actualFractalDimension)
                        ? 'Time-LLM aproxima mejor la rugosidad'
                        : 'HQMM aproxima mejor la rugosidad'}
                    </td>
                  </tr>

                  {/* Row 3: R/S Scaling MSE */}
                  <tr className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-2.5 px-3 font-sans text-slate-300 font-medium">
                      Desviación de Escala R/S (MSE R/S)
                      <div className="text-[10px] text-slate-500 font-mono">Error cuadrático en la ley ln(R/S)</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">0.0000 (Referencia)</td>
                    <td className="py-2.5 px-3 text-purple-300">
                      {modelComparison.llmRsMSE.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-amber-300">
                      {modelComparison.hqmmRsMSE.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      {modelComparison.llmRsMSE < modelComparison.hqmmRsMSE ? (
                        <span className="text-purple-300 font-medium text-[11px]">Time-LLM ({modelComparison.llmRsMSE})</span>
                      ) : (
                        <span className="text-amber-300 font-medium text-[11px]">HQMM ({modelComparison.hqmmRsMSE})</span>
                      )}
                    </td>
                  </tr>

                  {/* Row 4: Long-Memory Correlation */}
                  <tr className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-2.5 px-3 font-sans text-slate-300 font-medium">
                      Correlación de Largo Alcance (C)
                      <div className="text-[10px] text-slate-500 font-mono">Coeficiente C = 2^(2H-1) - 1</div>
                    </td>
                    <td className="py-2.5 px-3 text-cyan-300 font-semibold">
                      {modelComparison.actualLongMemoryCorrelation > 0 ? '+' : ''}
                      {modelComparison.actualLongMemoryCorrelation.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-purple-300">
                      {modelComparison.llmLongMemoryCorrelation > 0 ? '+' : ''}
                      {modelComparison.llmLongMemoryCorrelation.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-amber-300">
                      {modelComparison.hqmmLongMemoryCorrelation > 0 ? '+' : ''}
                      {modelComparison.hqmmLongMemoryCorrelation.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-[11px] text-slate-300">
                      {modelComparison.actualLongMemoryCorrelation > 0 ? 'Persistencia positiva' : 'Reversión'}
                    </td>
                  </tr>

                  {/* Row 5: Composite Fidelity Score */}
                  <tr className="hover:bg-slate-900/50 transition-colors bg-slate-900/30">
                    <td className="py-2.5 px-3 font-sans text-slate-200 font-bold">
                      Puntuación Global de Fidelidad Fractal
                      <div className="text-[10px] text-slate-400 font-normal">Ponderación compuesta 0 - 100%</div>
                    </td>
                    <td className="py-2.5 px-3 text-cyan-400 font-bold">100%</td>
                    <td className="py-2.5 px-3 text-purple-300 font-bold text-sm">
                      {modelComparison.llmFidelityScore}%
                    </td>
                    <td className="py-2.5 px-3 text-amber-300 font-bold text-sm">
                      {modelComparison.hqmmFidelityScore}%
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <span
                        className={`px-2.5 py-1 rounded font-bold text-xs ${
                          isLLMWinner
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                            : isHQMMWinner
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {isLLMWinner ? 'Time-LLM Superior' : isHQMMWinner ? 'HQMM Superior' : 'Empate'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Diagnostic Mandelbrot Cards (4 Pillars) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card 1: Memoria a Largo Plazo */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs">
                <TrendingUp className="w-4 h-4 text-indigo-400" />
                <span>1. Preservación de Memoria Temporal (Efecto Joseph)</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {modelComparison.comparativeInsights.memoryPreservation}
              </p>
              <div className="text-[11px] text-slate-500 font-mono pt-1 border-t border-slate-800/80">
                Serie Real C: {modelComparison.actualLongMemoryCorrelation.toFixed(3)} | LLM C: {modelComparison.llmLongMemoryCorrelation.toFixed(3)} | HQMM C: {modelComparison.hqmmLongMemoryCorrelation.toFixed(3)}
              </div>
            </div>

            {/* Card 2: Rugosidad y Sobre-suavizado */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs">
                <Cpu className="w-4 h-4 text-indigo-400" />
                <span>2. Rugosidad de Trayectoria & Microestructura (Efecto Noé)</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {modelComparison.comparativeInsights.roughnessPreservation}
              </p>
              <div className="text-[11px] text-slate-500 font-mono pt-1 border-t border-slate-800/80">
                Time-LLM: {modelComparison.llmRoughnessPreservation}
              </div>
            </div>

            {/* Card 3: Difusión de Volatilidad */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs">
                <Zap className="w-4 h-4 text-indigo-400" />
                <span>3. Tasa de Difusión Estocástica de Volatilidad ($\tau^H$)</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {modelComparison.comparativeInsights.volatilityDiffusion}
              </p>
              <div className="text-[11px] text-slate-500 font-mono pt-1 border-t border-slate-800/80">
                {`Difusión fractal: τ^${hurstExponent.toFixed(3)} vs difusión clásica Browniana τ^0.50`}
              </div>
            </div>

            {/* Card 4: Recomendación Cuantitativa */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>4. Recomendación Táctica para Gestión Cuantitativa</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {modelComparison.comparativeInsights.recommendation}
              </p>
              <div className="text-[11px] text-slate-500 font-mono pt-1 border-t border-slate-800/80">
                Régimen fractal activo: {regime}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PARÁMETROS DEL ACTIVO & FUNDAMENTOS GENERALES                      */}
      {/* ========================================================================= */}
      {activeTab === 'fundamentals' && (
        <div className="space-y-5">
          {/* Fractal Momentum Gauge with live calibrated inputs */}
          <FractalMomentumGauge
            fractal={{
              ...fractal,
              hurstExponent: activeHurst,
              fractalDimension: activeFractalDimension,
              regime: activeRegime,
              regimeDescription: activeRegimeDescription,
              volatilityScalingExponent: activeVolatilityScaling,
              rSquared: activeRSquared,
              rsPoints: activeRsPoints,
            }}
            symbol={symbol}
          />

          {/* Hurst Exponent Visual Continuum Bar */}
          <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800/80 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400 font-medium flex items-center gap-1.5">
                <span>Espectro de Persistencia de Hurst (H)</span>
                {isParamCustomized && (
                  <span className="text-[10px] font-mono text-cyan-400 font-bold bg-cyan-950/80 px-1.5 py-0.2 rounded border border-cyan-500/30">
                    Calibrado en Vivo
                  </span>
                )}
              </span>
              <span className="font-mono text-slate-200 font-bold text-sm">
                H = {activeHurst.toFixed(3)}
              </span>
            </div>

            {/* Continuum Track */}
            <div className="relative h-3.5 w-full rounded-full overflow-visible bg-gradient-to-r from-amber-500 via-cyan-400 to-emerald-500 p-[1px]">
              <div className="h-full w-full rounded-full bg-slate-950/30" />
              {/* Active pointer */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none transition-all duration-300"
                style={{ left: `${gaugePercent}%` }}
              >
                <div className="w-4 h-4 rounded-full bg-white border-2 border-indigo-600 shadow-lg shadow-indigo-500/50" />
              </div>
            </div>

            {/* Labels under track */}
            <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1 font-mono">
              <span>0.0 (Anti-persistente / Reversión)</span>
              <span className="text-slate-300 font-semibold">0.50 (Browniano / Paseo Aleatorio)</span>
              <span>1.0 (Persistencia Larga / Tendencia)</span>
            </div>
          </div>

          {/* 4 Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Card 1: Hurst */}
            <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium flex items-center justify-between">
                <span>Exponente Hurst (H)</span>
                <Activity className="w-3.5 h-3.5 text-indigo-400" />
              </div>
              <div className="text-xl font-bold font-mono text-slate-100 mt-1">
                {activeHurst.toFixed(3)}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                {activeRegime === 'Persistent'
                  ? 'Efecto Joseph (Tendencia)'
                  : activeRegime === 'Anti-Persistent'
                  ? 'Efecto Noé (Reversión)'
                  : 'Paseo aleatorio clásico'}
              </div>
            </div>

            {/* Card 2: Fractal Dimension */}
            <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium flex items-center justify-between">
                <span>Dimensión Fractal (D)</span>
                <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl font-bold font-mono text-slate-100 mt-1">
                {activeFractalDimension.toFixed(3)}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Rugosidad: {activeFractalDimension < 1.5 ? 'Curva suave (D < 1.5)' : 'Curva fracturada (D > 1.5)'}
              </div>
            </div>

            {/* Card 3: Volatility Scaling Exponent */}
            <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium flex items-center justify-between">
                <span>Difusión Volatilidad (τ^H)</span>
                <Zap className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <div className="text-xl font-bold font-mono text-slate-100 mt-1">
                τ^{activeVolatilityScaling.toFixed(3)}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                vs τ^0.50 clásico Gauss
              </div>
            </div>

            {/* Card 4: R-Squared Scaling */}
            <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium flex items-center justify-between">
                <span>Bondad R/S (R²)</span>
                <Scale className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="text-xl font-bold font-mono text-slate-100 mt-1">
                {activeRSquared.toFixed(3)}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Ajuste ley de potencias R/S
              </div>
            </div>
          </div>

          {/* Univariate R/S Chart for the Asset */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold text-slate-200">
                  Regresión Lineal ln(R/S) vs ln(τ) en {symbol}
                </h4>
                <p className="text-[11px] text-slate-400">
                  La pendiente de la recta OLS determina el exponente de Hurst empírico: H = {activeHurst.toFixed(3)} (N = {windowSize} velas, τ_min = {minTau}d)
                </p>
              </div>
              <div className="flex items-center gap-3 text-[10px]">
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block" /> Datos R/S
                </span>
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-3 h-0.5 bg-indigo-400 inline-block" /> Recta de Escala
                </span>
              </div>
            </div>

            <div className="h-60 w-full pt-1">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={formattedActivePoints} margin={{ top: 10, right: 15, left: -15, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="scaleLabel"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    stroke="#334155"
                  />
                  <YAxis
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    stroke="#334155"
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => Number(v).toFixed(2)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as RSScalePoint;
                        const errorResiduo = data.logRS - data.theoreticalLogRS;
                        return (
                          <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl text-xs shadow-xl font-mono space-y-1">
                            <div className="font-bold text-white border-b border-slate-800 pb-1 flex justify-between gap-4">
                              <span>Escala τ = {data.tau} días</span>
                              <span className="text-slate-400 font-normal">ln(τ) = {Number(data.logTau).toFixed(3)}</span>
                            </div>
                            <div className="text-cyan-400 flex justify-between gap-4">
                              <span>ln(R/S) Empírico:</span>
                              <strong>{Number(data.logRS).toFixed(3)}</strong>
                            </div>
                            <div className="text-indigo-300 flex justify-between gap-4">
                              <span>R/S Ratio Natural:</span>
                              <strong>{Number(data.rs).toFixed(2)}x</strong>
                            </div>
                            <div className="text-purple-300 flex justify-between gap-4">
                              <span>Ajuste Teórico H·ln(τ):</span>
                              <strong>{Number(data.theoreticalLogRS).toFixed(3)}</strong>
                            </div>
                            <div className="text-slate-400 flex justify-between gap-4 border-t border-slate-800/80 pt-1 text-[11px]">
                              <span>Residuo OLS:</span>
                              <span className={Math.abs(errorResiduo) < 0.05 ? 'text-emerald-400' : 'text-amber-400'}>
                                {errorResiduo >= 0 ? `+${errorResiduo.toFixed(3)}` : errorResiduo.toFixed(3)}
                              </span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ paddingTop: 8, fontSize: 11 }} />
                  {/* Empirical points rendered with visible cyan dots */}
                  <Line
                    type="monotone"
                    dataKey="logRS"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    dot={{ r: 5, fill: '#22d3ee', stroke: '#0891b2', strokeWidth: 1.5 }}
                    activeDot={{ r: 7, fill: '#38bdf8' }}
                    name="Puntos Empíricos ln(R/S)"
                  />
                  {/* Theoretical OLS regression line */}
                  <Line
                    type="linear"
                    dataKey="theoreticalLogRS"
                    stroke="#818cf8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    name={`Ajuste Fractal (H = ${activeHurst.toFixed(3)})`}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Tabla Detallada de Valores Empíricos R/S */}
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between text-xs text-slate-300 font-mono">
                <span className="font-semibold text-slate-200">Tabla Numérica de Escalas R/S Calculadas:</span>
                <span className="text-slate-400 text-[11px]">
                  Ventana N = {windowSize} velas | τ_min = {minTau}d | {formattedActivePoints.length} escalas
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/80">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-900/90 text-slate-400 text-[10px] uppercase border-b border-slate-800">
                    <tr>
                      <th className="py-2 px-3">Escala (τ)</th>
                      <th className="py-2 px-3">ln(τ)</th>
                      <th className="py-2 px-3 text-cyan-400 font-bold">R/S Natural</th>
                      <th className="py-2 px-3 text-cyan-300 font-bold">ln(R/S) Empírico</th>
                      <th className="py-2 px-3 text-indigo-300 font-bold">ln(R/S) Ajuste H</th>
                      <th className="py-2 px-3 text-slate-300">Residuo (Δ)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {formattedActivePoints.map((pt) => {
                      const residuo = pt.logRS - pt.theoreticalLogRS;
                      return (
                        <tr key={pt.tau} className="hover:bg-slate-900/60 transition">
                          <td className="py-2 px-3 font-bold text-white">τ = {pt.tau} días</td>
                          <td className="py-2 px-3 text-slate-400">{Number(pt.logTau).toFixed(3)}</td>
                          <td className="py-2 px-3 text-cyan-400 font-bold">{Number(pt.rs).toFixed(2)}x</td>
                          <td className="py-2 px-3 text-cyan-300 font-bold">{Number(pt.logRS).toFixed(3)}</td>
                          <td className="py-2 px-3 text-indigo-300">{Number(pt.theoreticalLogRS).toFixed(3)}</td>
                          <td className={`py-2 px-3 font-semibold ${Math.abs(residuo) < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {residuo >= 0 ? `+${residuo.toFixed(3)}` : residuo.toFixed(3)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="text-xs text-slate-300 bg-slate-900/50 p-3 rounded-lg border border-slate-800/60 leading-relaxed">
              <strong>Diagnóstico de Régimen:</strong> {activeRegimeDescription}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: BACKTEST HISTÓRICO DE HURST & TRANSICIÓN DE REGÍMENES             */}
      {/* ========================================================================= */}
      {activeTab === 'backtest' && (
        <HurstBacktestView
          pricePoints={effectivePricePoints}
          symbol={symbol}
          currency={currency}
          range={range}
          globalHurst={activeHurst}
          onNavigateToTurtleTrading={onNavigateToTurtleTrading}
        />
      )}
    </div>
  );
};
