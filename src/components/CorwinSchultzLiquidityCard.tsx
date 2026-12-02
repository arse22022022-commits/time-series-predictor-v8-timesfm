import React, { useState, useMemo } from 'react';
import {
  Droplets,
  ShieldCheck,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronUp,
  Activity,
  Zap,
  TrendingUp,
  Compass,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { StockQuote, StockPricePoint, CorwinSchultzAnalysis } from '../types';
import { calculateCorwinSchultzSpread, formatCurrency } from '../lib/indicators';

interface CorwinSchultzLiquidityCardProps {
  quote: StockQuote;
  history?: StockPricePoint[];
  targetProfitPct?: number;
  stopLossPct?: number;
  hurstExponent?: number;
  onNavigateToManual?: () => void;
}

export const CorwinSchultzLiquidityCard: React.FC<CorwinSchultzLiquidityCardProps> = ({
  quote,
  history,
  targetProfitPct = 5.0,
  stopLossPct = 3.5,
  hurstExponent,
  onNavigateToManual,
}) => {
  const [showMathDetails, setShowMathDetails] = useState(false);

  // Compute or extract analysis
  const effectiveHistory = useMemo(() => {
    if (history && history.length > 0) return history;
    if (quote?.history && quote.history.length > 0) return quote.history;
    return [];
  }, [history, quote]);

  const analysis: CorwinSchultzAnalysis = useMemo(() => {
    return calculateCorwinSchultzSpread(
      effectiveHistory,
      quote.currentPrice,
      Math.abs(targetProfitPct) || 5.0
    );
  }, [effectiveHistory, quote.currentPrice, targetProfitPct]);

  // Color mappings based on liquidity tier
  const tierConfig = useMemo(() => {
    switch (analysis.liquidityTier) {
      case 'Alta Liquidez (Institucional)':
        return {
          textColor: 'text-emerald-400',
          bgColor: 'bg-emerald-500/15',
          borderColor: 'border-emerald-500/40',
          glowColor: 'shadow-emerald-500/15',
          badgeText: 'Alta Liquidez (Institucional)',
          badgeIcon: ShieldCheck,
          accentBar: 'bg-emerald-500',
        };
      case 'Liquidez Normal / Fricción Moderada':
        return {
          textColor: 'text-cyan-400',
          bgColor: 'bg-cyan-500/15',
          borderColor: 'border-cyan-500/40',
          glowColor: 'shadow-cyan-500/15',
          badgeText: 'Liquidez Normal (Fricción Moderada)',
          badgeIcon: Activity,
          accentBar: 'bg-cyan-500',
        };
      case 'Baja Liquidez / Alerta de Horquilla':
        return {
          textColor: 'text-amber-400',
          bgColor: 'bg-amber-500/15',
          borderColor: 'border-amber-500/40',
          glowColor: 'shadow-amber-500/15',
          badgeText: 'Baja Liquidez (Alerta de Horquilla)',
          badgeIcon: AlertTriangle,
          accentBar: 'bg-amber-500',
        };
      case 'Iliquidez Severa':
      default:
        return {
          textColor: 'text-rose-400',
          bgColor: 'bg-rose-500/15',
          borderColor: 'border-rose-500/40',
          glowColor: 'shadow-rose-500/15',
          badgeText: 'Iliquidez Severa',
          badgeIcon: AlertTriangle,
          accentBar: 'bg-rose-500',
        };
    }
  }, [analysis.liquidityTier]);

  const TierIcon = tierConfig.badgeIcon;

  // Mini-chart coordinate computations with enhanced dimensions
  const chartPoints = useMemo(() => {
    const pts = analysis.historyPoints;
    if (!pts || pts.length < 2) return null;

    const values = pts.map((p) => p.spreadPct);
    const minVal = Math.max(0, Math.min(...values) * 0.8);
    const maxVal = Math.max(0.3, Math.max(...values) * 1.2);
    const range = maxVal - minVal || 1;

    const width = 400;
    const height = 75;
    const padding = 8;

    const pointsStr = pts
      .map((p, idx) => {
        const x = padding + (idx / (pts.length - 1)) * (width - padding * 2);
        const y = height - padding - ((p.spreadPct - minVal) / range) * (height - padding * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const lastPt = pts[pts.length - 1];
    const lastX = width - padding;
    const lastY = height - padding - ((lastPt.spreadPct - minVal) / range) * (height - padding * 2);

    return {
      pointsStr,
      lastX,
      lastY,
      minVal: minVal.toFixed(2),
      maxVal: maxVal.toFixed(2),
      pts,
    };
  }, [analysis.historyPoints]);

  return (
    <div
      id="seccion-corwin-schultz"
      className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-7 shadow-2xl backdrop-blur-md space-y-6 relative overflow-hidden"
    >
      {/* Decorative top glowing accent */}
      <div className={`absolute top-0 left-0 right-0 h-1.5 ${tierConfig.accentBar} opacity-90`} />

      {/* 1. Header & Badges */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-500/40 shadow-sm">
              <Droplets className="h-4 w-4 text-cyan-400" />
              Microestructura &amp; Liquidez
            </span>
            <span className="text-sm font-mono font-semibold text-slate-300">
              Corwin-Schultz (Journal of Finance, 2012)
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            Estimador de Spread Implícito Bid-Ask (High-Low)
          </h3>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-4xl">
            Aísla el coste de fricción de horquilla a partir de las oscilaciones diarias de máximos y mínimos sin requerir datos de Nivel 2.
          </p>
        </div>

        {/* Right Badges */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm sm:text-base font-bold font-mono ${tierConfig.bgColor} ${tierConfig.textColor} ${tierConfig.borderColor} shadow-md`}
          >
            <TierIcon className="h-5 w-5" />
            <span>{tierConfig.badgeText}</span>
          </div>

          <div className="px-4 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-sm font-mono text-slate-200 flex items-center gap-2 shadow-inner">
            <span className="text-slate-400 font-semibold">Score:</span>
            <span className={`text-base font-extrabold ${tierConfig.textColor}`}>{analysis.liquidityScore}/100</span>
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Grid (Enlarged numbers, high contrast, readable subtitles) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Metric 1: Spread Implícito CS */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-2 hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm sm:text-base font-bold text-slate-200">Spread Implícito (S)</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 uppercase">
              1-WAY
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl sm:text-4xl font-black font-mono tracking-tight ${tierConfig.textColor}`}>
              {analysis.currentSpreadPct.toFixed(2)}%
            </span>
          </div>
          <div className="text-xs sm:text-sm font-mono text-slate-300 flex items-center flex-wrap gap-1.5 pt-0.5">
            <span className="text-slate-400 font-medium">Media 20d:</span>
            <strong className="text-white font-bold">{analysis.spread20dMeanPct.toFixed(2)}%</strong>
            {analysis.spreadChangePct !== 0 && (
              <span className={`font-bold px-1.5 py-0.2 rounded text-xs ${analysis.spreadChangePct > 0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'}`}>
                {analysis.spreadChangePct > 0 ? `+${analysis.spreadChangePct}%` : `${analysis.spreadChangePct}%`}
              </span>
            )}
          </div>
        </div>

        {/* Metric 2: Fricción Total */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-2 hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm sm:text-base font-bold text-slate-200">Fricción Total</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 uppercase">
              Ida + Vuelta
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-white">
              {analysis.roundtripCostPct.toFixed(2)}%
            </span>
          </div>
          <div className="text-xs sm:text-sm font-mono text-slate-300 pt-0.5">
            <span className="text-slate-400 font-medium">Coste:</span> <strong className="text-white font-bold">{formatCurrency(analysis.roundtripCostNominal, quote.currency)}</strong> <span className="text-slate-400">/ acción</span>
          </div>
        </div>

        {/* Metric 3: Edge Ratio vs TP */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-2 hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm sm:text-base font-bold text-slate-200">Edge / Fricción</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 uppercase">
              TP / (2·S)
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl sm:text-4xl font-black font-mono tracking-tight ${
              analysis.edgeRatio >= 6 ? 'text-emerald-400' : analysis.edgeRatio >= 3 ? 'text-cyan-400' : 'text-rose-400'
            }`}>
              {analysis.edgeRatio.toFixed(1)}x
            </span>
          </div>
          <div className="pt-0.5">
            <span className={`inline-block px-2.5 py-1 rounded-md text-xs sm:text-sm font-mono font-bold ${
              analysis.edgeRatio >= 6
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : analysis.edgeRatio >= 3
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
            }`}>
              {analysis.edgeVerdict}
            </span>
          </div>
        </div>

        {/* Metric 4: Colchón Anti-Barrido SL */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-2 hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm sm:text-base font-bold text-slate-200">Colchón Stop-Loss</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 uppercase">
              Anti-Hunting
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-amber-300">
              +{formatCurrency(analysis.suggestedStopLossBuffer, quote.currency)}
            </span>
          </div>
          <div className="text-xs sm:text-sm font-mono text-slate-300 pt-0.5">
            <span className="text-slate-400 font-medium">Margen de seguridad:</span> <strong className="text-white font-bold">1.5 × S</strong>
          </div>
        </div>
      </div>

      {/* 3. Dictamen Cuantitativo y Diagnóstico Integral */}
      <div className={`p-5 sm:p-6 rounded-xl border ${tierConfig.borderColor} ${tierConfig.bgColor} space-y-4 shadow-sm`}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className={`h-5 w-5 ${tierConfig.textColor}`} />
            <span className={`text-sm sm:text-base font-extrabold font-mono uppercase tracking-wider ${tierConfig.textColor}`}>
              Dictamen de Microestructura y Viabilidad Operativa
            </span>
          </div>
          <div className="text-sm font-mono text-slate-200 bg-slate-900/90 px-3 py-1 rounded-lg border border-slate-800">
            Ticker Activo: <strong className="text-white font-bold">{quote.symbol}</strong>
          </div>
        </div>

        <p className="text-sm sm:text-base text-slate-100 leading-relaxed font-normal">
          {analysis.dictamen}
        </p>

        {/* Synergy with Fractal Hurst and Breakouts */}
        <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="flex items-start gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
            <TrendingUp className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-sm font-bold text-slate-100 block">Sinergia con Hurst Fractal:</span>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-normal">
                {hurstExponent !== undefined
                  ? hurstExponent > 0.55
                    ? `Con H = ${hurstExponent.toFixed(3)} (inercia tendencial), el spread contenido de ${analysis.currentSpreadPct.toFixed(2)}% confirma que los movimientos están respaldados por liquidez institucional continua.`
                    : hurstExponent < 0.45
                    ? `Con H = ${hurstExponent.toFixed(3)} (reversión), las órdenes deben colocarse en límites de rango con orden Limit para capturar el spread a favor.`
                    : `Con H = ${hurstExponent.toFixed(3)} (paseo aleatorio), se desaconsejan operaciones de alta rotación por erosión acumulada de fricción.`
                  : 'Fricción compatible con la estructura fractal activa.'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
            <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-sm font-bold text-slate-100 block">Validación de Rupturas Donchian:</span>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-normal">
                {analysis.breakoutViability === 'Validada por Libro Denso'
                  ? `Estado: ${analysis.breakoutViability}. El libro tiene profundidad suficiente para absorber órdenes a mercado en caso de breakout de canales Donchian.`
                  : analysis.breakoutViability === 'Precaución por Horquilla'
                  ? `Estado: ${analysis.breakoutViability}. Posible trampa de liquidez en rupturas agresivas. Exigir confirmación por volumen antes de entrar.`
                  : `Estado: ${analysis.breakoutViability}. Altísimo riesgo de falso breakout por retirada de contrapartidas.`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Mini Timeline Chart: 30-Day Spread Evolution */}
      {chartPoints && (
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 text-sm">
            <span className="font-mono font-bold text-slate-200 flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              Evolución del Spread Implícito CS (Últimas 30 Sesiones)
            </span>
            <div className="flex items-center gap-3 text-xs sm:text-sm font-mono text-slate-300">
              <span>Mínimo: <strong className="text-white font-bold">{chartPoints.minVal}%</strong></span>
              <span className="text-slate-600">•</span>
              <span>Máximo: <strong className="text-white font-bold">{chartPoints.maxVal}%</strong></span>
            </div>
          </div>

          {/* SVG Sparkline */}
          <div className="w-full overflow-hidden pt-1">
            <svg
              viewBox="0 0 400 75"
              className="w-full h-20 stroke-current text-cyan-400"
              preserveAspectRatio="none"
            >
              {/* Reference 20d mean line */}
              <line
                x1="8"
                y1="37"
                x2="392"
                y2="37"
                stroke="#334155"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              {/* Main curve */}
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartPoints.pointsStr}
              />
              {/* Highlight last point */}
              <circle
                cx={chartPoints.lastX}
                cy={chartPoints.lastY}
                r="4.5"
                className="fill-cyan-300 stroke-slate-950"
                strokeWidth="2"
              />
            </svg>
          </div>
          <div className="flex items-center justify-between text-xs sm:text-sm font-mono text-slate-300 pt-1">
            <span className="font-semibold">{chartPoints.pts[0]?.date || 'Inicio'}</span>
            <span className="text-slate-400 font-medium">Comportamiento dinámico de la horquilla Bid/Ask implícita</span>
            <span className="font-semibold">{chartPoints.pts[chartPoints.pts.length - 1]?.date || 'Última'}</span>
          </div>
        </div>
      )}

      {/* 5. Mathematical Decomposition & Expandable Intuition */}
      <div className="pt-1">
        <button
          onClick={() => setShowMathDetails((prev) => !prev)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-950/80 hover:bg-slate-950 border border-slate-800 text-sm font-mono text-slate-200 hover:text-white transition cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Info className="h-4 w-4 text-cyan-400" />
            <span className="font-bold">Desglose de Parámetros Matemáticos Corwin-Schultz (β, γ, α)</span>
          </span>
          <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
            <span>{showMathDetails ? 'Ocultar' : 'Ver Detalles'}</span>
            {showMathDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {showMathDetails && (
          <div className="mt-3.5 p-5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono space-y-4 animate-fadeIn">
            <div className="text-slate-200 font-sans leading-relaxed text-sm sm:text-base">
              El estimador Corwin-Schultz se basa en que los máximos diarios <span className="text-cyan-300 font-bold font-mono">(High)</span> están dominados por transacciones iniciadas por compradores en el <strong className="text-white">Ask</strong>, mientras que los mínimos diarios <span className="text-rose-300 font-bold font-mono">(Low)</span> están dominados por vendedores agresivos en el <strong className="text-white">Bid</strong>.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-slate-300 font-bold block text-sm">Varianza 1 Día (β)</span>
                <span className="text-cyan-300 text-lg sm:text-xl font-black font-mono block">{analysis.beta.toFixed(6)}</span>
                <span className="text-xs font-mono text-slate-400 block pt-0.5">[ln(H1/L1)]² + [ln(H2/L2)]²</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-slate-300 font-bold block text-sm">Varianza 2 Días (γ)</span>
                <span className="text-amber-300 text-lg sm:text-xl font-black font-mono block">{analysis.gamma.toFixed(6)}</span>
                <span className="text-xs font-mono text-slate-400 block pt-0.5">[ln(H_max / L_min)]²</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-slate-300 font-bold block text-sm">Factor Spread (α)</span>
                <span className="text-emerald-300 text-lg sm:text-xl font-black font-mono block">{analysis.alpha.toFixed(6)}</span>
                <span className="text-xs font-mono text-slate-400 block pt-0.5">(√2β - √β)/c - √(γ/c)</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/95 border border-slate-800 text-xs sm:text-sm text-slate-100 font-mono space-y-2">
              <div>• Constante de escala: <strong className="text-cyan-300">c = 3 - 2·√2 ≈ 0.1715729</strong></div>
              <div>• Fórmula de Spread: <strong className="text-emerald-300">S = 2·(e^α - 1) / (1 + e^α) = {analysis.currentSpreadPct.toFixed(3)}%</strong></div>
            </div>

            {onNavigateToManual && (
              <div className="pt-2 flex justify-end">
                <button
                  onClick={onNavigateToManual}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300 underline font-sans cursor-pointer"
                >
                  <span>Consultar formulación y demostración completa en el Manual Técnico</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
