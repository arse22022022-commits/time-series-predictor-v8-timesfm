import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Zap,
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Sliders,
  HelpCircle,
  Clock,
  Compass,
  Flame,
  Info,
  X,
  ArrowLeft,
} from 'lucide-react';
import { StockQuote, OutlierHunterMetrics, FractalMetrics, TemporalVaeDiagnostics, HelmholtzDiagnostics } from '../types';
import { formatCurrency } from '../lib/indicators';
import { computeOutlierHunterMetrics } from '../lib/outlierHunter';

interface OutlierHunterRadarCardProps {
  quote: StockQuote;
  outlierMetrics?: OutlierHunterMetrics;
  fractal?: FractalMetrics;
  vae?: TemporalVaeDiagnostics;
  helmholtz?: HelmholtzDiagnostics;
  committeeSignal?: string;
  committeeSignalType?: 'bullish' | 'bearish' | 'neutral' | 'reversion';
}

export const OutlierHunterRadarCard: React.FC<OutlierHunterRadarCardProps> = ({
  quote,
  outlierMetrics,
  fractal,
  vae,
  helmholtz,
  committeeSignal,
  committeeSignalType,
}) => {
  const [accountCapital, setAccountCapital] = useState<number>(10000);
  const [accountRiskPct, setAccountRiskPct] = useState<number>(1.0);
  const [showTheoryModal, setShowTheoryModal] = useState<boolean>(false);

  // Close modal on Escape key press and prevent background scrolling
  useEffect(() => {
    if (!showTheoryModal) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTheoryModal(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [showTheoryModal]);

  const price = quote.currentPrice || (quote as any).price || 100;
  const currency = quote.currency || 'USD';

  const surpriseVal = vae?.latestSurpriseIndex ?? helmholtz?.latestSurpriseIndex ?? 1.0;

  const metrics = React.useMemo(() => {
    if (quote.history && quote.history.length >= 20) {
      return computeOutlierHunterMetrics(
        quote.history,
        price,
        fractal?.hurstExponent ?? outlierMetrics?.hurstPersistence ?? 0.50,
        surpriseVal,
        accountCapital,
        accountRiskPct,
        committeeSignalType ?? 'neutral'
      );
    }
    return outlierMetrics ?? computeOutlierHunterMetrics(
      [],
      price,
      fractal?.hurstExponent ?? 0.50,
      surpriseVal,
      accountCapital,
      accountRiskPct,
      committeeSignalType ?? 'neutral'
    );
  }, [outlierMetrics, quote.history, price, fractal?.hurstExponent, surpriseVal, accountCapital, accountRiskPct, committeeSignalType]);

  if (!metrics) {
    return null;
  }

  const hasBreakout = metrics.breakoutDirection === 'LONG' || metrics.breakoutDirection === 'SHORT';
  const isBearishStandbyOrActive =
    metrics.breakoutDirection === 'SHORT' ||
    (metrics.breakoutDirection === 'NONE' && committeeSignalType === 'bearish');
  const isAlignedWithCommittee =
    (metrics.breakoutDirection === 'LONG' && committeeSignalType === 'bullish') ||
    (metrics.breakoutDirection === 'SHORT' && committeeSignalType === 'bearish');
  const isDivergentFromCommittee =
    (metrics.breakoutDirection === 'LONG' && committeeSignalType === 'bearish') ||
    (metrics.breakoutDirection === 'SHORT' && committeeSignalType === 'bullish');

  // Recalculate dynamic unit sizing based on interactive user capital and risk%
  const dynamicRiskBudget = accountCapital * (accountRiskPct / 100);
  const dynamicRiskPerShare = (metrics.n ?? price * 0.025) * 2;
  const dynamicShares = dynamicRiskPerShare > 0 ? Math.max(1, Math.floor(dynamicRiskBudget / dynamicRiskPerShare)) : 10;
  const dynamicPositionValue = dynamicShares * price;
  const dynamicExposurePct = Number(((dynamicPositionValue / accountCapital) * 100).toFixed(1));

  // Visual status badge
  const isLongExplosion = metrics.outlierStatus === 'OUTLIER_LONG_EXPLOSION';
  const isShortExplosion = metrics.outlierStatus === 'OUTLIER_SHORT_EXPLOSION';
  const isCompression = metrics.outlierStatus === 'COMPRESSION_PRE_OUTLIER';

  const statusBg = isLongExplosion
    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
    : isShortExplosion
    ? 'bg-rose-950/60 border-rose-500/50 text-rose-300'
    : isCompression
    ? 'bg-amber-950/60 border-amber-500/50 text-amber-300'
    : 'bg-slate-900/80 border-slate-800 text-slate-300';

  const statusDot = isLongExplosion
    ? 'bg-emerald-400'
    : isShortExplosion
    ? 'bg-rose-400'
    : isCompression
    ? 'bg-amber-400 animate-ping'
    : 'bg-slate-500';

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 backdrop-blur-md relative overflow-hidden shadow-xl">
      {/* Subtle background glow */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-amber-500/5 via-cyan-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/30 text-amber-400">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-white font-mono tracking-tight">
                Estrategia Outlier Hunter &amp; Convexidad
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Colas Pesadas Mandelbrot
              </span>
            </div>
            <p className="text-xs text-slate-400 font-sans mt-0.5">
              Detección de anomalías no gaussianas, compresión de volatilidad y captura asimétrica con Stop Trailing 2N
            </p>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-2">
          <div className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border flex items-center gap-2 ${statusBg}`}>
            <span className={`w-2 h-2 rounded-full ${statusDot}`} />
            <span>{metrics.statusLabel}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowTheoryModal(true)}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
            title="Ver teoría cuantitativa y fórmulas de Outlier Hunter"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4 Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        {/* Pilar 1: Régimen de Colas Pesadas */}
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-cyan-400" />
              1. Colas Pesadas (Kurtosis)
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${metrics.isFatTailed ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-400'}`}>
              {metrics.isFatTailed ? 'Leptocúrtica' : 'Gaussiana'}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <div>
              <span className="text-2xl font-mono font-black text-white">
                {metrics.kurtosis > 0 ? `+${metrics.kurtosis}` : metrics.kurtosis}
              </span>
              <span className="text-[11px] text-slate-500 font-mono block">Kurtosis Muestral (K)</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-mono font-bold text-amber-300">
                α = {metrics.tailAlpha}
              </span>
              <span className="text-[10px] text-slate-500 font-mono block">Índice Hill (Cola)</span>
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 leading-tight">
            {metrics.isFatTailed
              ? 'El activo presenta colas Mandelbrotianas pesadas; los eventos extremos rigen la rentabilidad.'
              : 'Distribución próxima a la normal; menor probabilidad de outliers extremos.'}
          </div>
        </div>

        {/* Pilar 2: Compresión de Volatilidad (Squeeze) */}
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
            <span className="flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-amber-400" />
              2. Compresión de Volatilidad
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${metrics.isCompressed ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse' : 'bg-slate-800 text-slate-400'}`}>
              {metrics.isCompressed ? 'Squeeze Activo' : 'Expansión'}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <div>
              <span className="text-2xl font-mono font-black text-amber-400">
                {metrics.squeezePercentile}%
              </span>
              <span className="text-[11px] text-slate-500 font-mono block">Percentil de Ancho (60d)</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-mono font-bold text-slate-300">
                {metrics.channelWidthPct}%
              </span>
              <span className="text-[10px] text-slate-500 font-mono block">Ancho Donchian 20</span>
            </div>
          </div>
          {/* Progress bar */}
          <div className="mt-2.5 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full ${metrics.isCompressed ? 'bg-amber-400' : 'bg-cyan-500'}`}
              style={{ width: `${Math.min(100, Math.max(5, metrics.squeezePercentile))}%` }}
            />
          </div>
        </div>

        {/* Pilar 3: Inercia Fractal & Sorpresa VAE */}
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
            <span className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-fuchsia-400" />
              3. Inercia &amp; VAE
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${metrics.hurstPersistence > 0.53 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : metrics.hurstPersistence < 0.47 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-400'}`}>
              {metrics.hurstPersistence > 0.53 ? 'Persistente' : metrics.hurstPersistence < 0.47 ? 'Reversión' : 'Browniano'}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <div>
              <span className="text-2xl font-mono font-black text-cyan-300">
                H = {metrics.hurstPersistence}
              </span>
              <span className="text-[11px] text-slate-500 font-mono block">Exponente Hurst</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-mono font-bold text-fuchsia-400">
                {metrics.helmholtzSurprise}σ
              </span>
              <span className="text-[10px] text-slate-500 font-mono block">Sorpresa VAE</span>
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 leading-tight">
            {metrics.hurstPersistence > 0.53
              ? 'Memoria fractal larga: el movimiento tiene inercia direccional sostenida.'
              : metrics.hurstPersistence < 0.47
              ? 'Régimen antipersistente: propensión a reversión a la media.'
              : 'Paseo aleatorio: requiere filtrar falsos amagos.'}
          </div>
        </div>

        {/* Pilar 4: Asimetría & Convexidad Teórica */}
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
            <span className="flex items-center gap-1.5">
              {isBearishStandbyOrActive ? (
                <ArrowDownRight className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />
              )}
              4. Asimetría R/R Convexa
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold border ${
              isBearishStandbyOrActive
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
            }`}>
              {isBearishStandbyOrActive
                ? (hasBreakout ? 'Convexo Bajista' : 'Sesgo Cobertura')
                : 'Convexo'}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <div>
              <span className={`text-2xl font-mono font-black ${isBearishStandbyOrActive ? 'text-rose-300' : 'text-emerald-400'}`}>
                {metrics.convexityRatio}
              </span>
              <span className="text-[11px] text-slate-500 font-mono block">Ratio P&amp;L Asimétrico</span>
            </div>
            <div className="text-right">
              <span className={`text-sm font-mono font-bold ${isBearishStandbyOrActive ? 'text-rose-300' : 'text-emerald-300'}`}>
                {isBearishStandbyOrActive ? '+' : '-'}{metrics.trailingStopDistancePct}%
              </span>
              <span className="text-[10px] text-slate-500 font-mono block">
                Stop {isBearishStandbyOrActive ? '+2N Corto' : '-2N Largo'}
              </span>
            </div>
          </div>
          <div className={`mt-2 text-[11px] leading-tight ${isBearishStandbyOrActive ? 'text-rose-200/80' : 'text-emerald-300/80'}`}>
            {hasBreakout
              ? 'Sin Take Profit estático. El stop dinámico persigue la tendencia hasta su agotamiento.'
              : isBearishStandbyOrActive
              ? 'En espera de ruptura bajista: el stop +2N protege una eventual cobertura, sin abrir largos.'
              : 'En espera de ruptura Donchian confirmada; el stop -2N se activará al romper el canal.'}
          </div>
        </div>
      </div>

      {/* Interactive Execution & Sizing Calculator */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
        {committeeSignal && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Info className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span>
                <strong className="text-slate-100">Coherencia Comité IA ({committeeSignal}) ↔ Outlier Hunter:</strong>{' '}
                {isAlignedWithCommittee
                  ? 'Ruptura Donchian y sesgo direccional del Comité coinciden plenamente.'
                  : isDivergentFromCommittee
                  ? 'Ruptura de canal opuesta al sesgo 14d del Comité IA; priorizar gestión de riesgo estricta.'
                  : 'El Comité proyecta sesgo direccional a 14 días, mientras Outlier Hunter espera fuera del canal Donchian a que confirme una ruptura con convexidad.'}
              </span>
            </div>
            <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border shrink-0 self-start sm:self-center ${
              isAlignedWithCommittee
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : isDivergentFromCommittee
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-slate-900 text-cyan-300 border-cyan-500/30'
            }`}>
              {isAlignedWithCommittee
                ? 'Alineados'
                : isDivergentFromCommittee
                ? 'Divergencia Táctica'
                : 'En Espera Condicional'}
            </span>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Tactical Playbook Guidance */}
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5" /> Dictamen Operativo Outlier Hunter:
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
              {metrics.tacticalPlaybook}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-slate-400">
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                Donchian 20 Max: <strong className="text-white">{formatCurrency(metrics.donchian20High ?? price * 1.05, currency)}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                Donchian 20 Min: <strong className="text-white">{formatCurrency(metrics.donchian20Low ?? price * 0.95, currency)}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                Volatilidad N (Wilder): <strong className="text-cyan-300">{formatCurrency(metrics.n ?? 1.0, currency)} ({metrics.nPct ?? 2.5}%)</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-rose-500/30 text-rose-300">
                Stop Trailing 2N ({isBearishStandbyOrActive ? 'Cobertura +2N' : 'Largo -2N'}):{' '}
                <strong className="text-rose-200">{formatCurrency(metrics.trailingStop2N, currency)}</strong>
              </span>
            </div>
          </div>

          {/* Right: Sizing Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 bg-slate-900/90 border border-slate-800/80 rounded-xl p-3 shrink-0">
            <div>
              <span className="text-[10px] font-mono text-slate-400 block">Capital Cuenta</span>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-xs text-slate-400 font-mono">$</span>
                <input
                  type="number"
                  value={accountCapital}
                  onChange={(e) => setAccountCapital(Math.max(1000, Number(e.target.value) || 10000))}
                  className="w-20 px-2 py-1 text-xs font-mono bg-slate-950 border border-slate-700 rounded text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <span className="text-[10px] font-mono text-slate-400 block">Riesgo / Trade</span>
              <div className="flex items-center gap-1 mt-0.5">
                <input
                  type="number"
                  step="0.5"
                  value={accountRiskPct}
                  onChange={(e) => setAccountRiskPct(Math.max(0.2, Math.min(5.0, Number(e.target.value) || 1.0)))}
                  className="w-14 px-2 py-1 text-xs font-mono bg-slate-950 border border-slate-700 rounded text-amber-300 focus:outline-none focus:border-amber-400"
                />
                <span className="text-xs text-slate-400 font-mono">%</span>
              </div>
            </div>

            <div className="pl-2 border-l border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">1 Unidad Sugerida</span>
              <div className="text-sm font-mono font-black text-emerald-400 mt-0.5">
                {dynamicShares} acc.
              </div>
              <span className="text-[9px] text-slate-500 font-mono block">
                {formatCurrency(dynamicPositionValue, currency)} ({dynamicExposurePct}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Teoría Cuantitativa Outlier Hunter montado en Portal (evita recortes de overflow y backdrop-filter) */}
      {showTheoryModal && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowTheoryModal(false)}
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-2xl w-full shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
          >
            {/* Header Fijo / Siempre Visible */}
            <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-amber-400 font-mono font-bold text-sm sm:text-base">
                <Zap className="h-5 w-5 shrink-0" />
                <span>Fundamentos de la Estrategia Outlier Hunter</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowTheoryModal(false)}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-mono font-bold transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-amber-600/30"
                  title="Cerrar y volver a Estrategia Outlier Hunter"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">← Volver a Estrategia</span>
                  <span className="sm:hidden">← Volver</span>
                  <span className="hidden md:inline-block bg-amber-950 px-1.5 py-0.5 rounded text-[10px] border border-amber-700/40">ESC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTheoryModal(false)}
                  className="p-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                  aria-label="Cerrar modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Contenido con scroll interno independiente */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
              <p>
                La estrategia <strong>Outlier Hunter</strong> parte del principio descubierto por <strong>Benoît Mandelbrot</strong> en los años 60: los mercados financieros <em>no son gaussianos</em>. Sus retornos no siguen una campana normal de Bachelier, sino leyes de potencia con colas infinitamente pesadas:
              </p>
              <div className="bg-slate-950 p-3 rounded-xl font-mono text-xs text-amber-300 border border-slate-800 text-center font-semibold">
                P(|R| &gt; x) ~ x^(-α) &nbsp;·&nbsp; Exceso de Kurtosis K &gt; 1.5 &nbsp;·&nbsp; Asimetría R/R ≥ 1:5
              </div>

              <h4 className="font-bold text-white pt-2 font-mono flex items-center gap-1.5 text-sm sm:text-base">
                <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" /> Los 4 Pilares del Sistema:
              </h4>
              <ol className="list-decimal pl-5 space-y-2.5 text-slate-300">
                <li>
                  <strong className="text-white">Colas Pesadas (Kurtosis &amp; Alfa de Hill):</strong> Se busca operar exclusivamente en activos cuya distribución leptocúrtica demuestre capacidad intrínseca de generar movimientos extremos de varias desviaciones estándar.
                </li>
                <li>
                  <strong className="text-white">Muelle de Volatilidad (Squeeze):</strong> La calma precede a la tormenta. Los grandes outliers no surgen en caos aleatorio, sino tras una compresión anómala del rango (Percentil de Ancho Donchian ≤ 25%).
                </li>
                <li>
                  <strong className="text-white">Validación de Inercia (Hurst H &gt; 0.55 &amp; VAE Temporal):</strong> La memoria de largo plazo confirma que la ruptura no es un retroceso browniano sino un flujo direccional genuino con persistencia temporal.
                </li>
                <li>
                  <strong className="text-white">Convexidad Extrema (Stop Trailing 2N):</strong> La regla sagrada: <em>"Corta las pérdidas rápido a 2N, pero NUNCA cortes una ganancia con un Take Profit estático"</em>. El stop se actualiza progresivamente acompañando el máximo favorable.
                </li>
              </ol>

              <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-3 text-amber-200 text-xs leading-relaxed">
                <strong className="text-amber-300">Expectativa Matemática Asimétrica:</strong> Un operador Outlier Hunter puede permitirse una tasa de acierto de solo el 30%-35%, ya que una sola operación exitosa de +10N compensa con creces 4 pérdidas consecutivas de -2N.
              </div>
            </div>

            {/* Footer Fijo / Destacado para Volver Inequívocamente */}
            <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900/95 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-slate-400 font-mono text-center sm:text-left">
                Presiona <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-[10px] text-slate-300">ESC</kbd> o haz clic fuera para cerrar
              </span>
              <button
                type="button"
                onClick={() => setShowTheoryModal(false)}
                className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs sm:text-sm font-mono transition cursor-pointer shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
                <span>← Volver a Estrategia Outlier Hunter</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
