import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Activity,
  Info,
  ChevronDown,
  ChevronUp,
  BarChart2,
  Target,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { StockPricePoint } from '../types';
import { calculate30dVolatilityAlert } from '../lib/indicators';

interface VolatilityAlertCardProps {
  history: StockPricePoint[];
  symbol: string;
}

export const VolatilityAlertCard: React.FC<VolatilityAlertCardProps> = ({
  history,
  symbol,
}) => {
  // Threshold multiplier state (default 1.35 = +35% above moving average)
  const [thresholdMultiplier, setThresholdMultiplier] = useState<number>(1.35);
  const [showChartDetails, setShowChartDetails] = useState<boolean>(false);

  // Compute volatility alert metrics
  const analysis = useMemo(() => {
    return calculate30dVolatilityAlert(history, thresholdMultiplier, 45);
  }, [history, thresholdMultiplier]);

  const {
    current30dVol,
    movingAvgVol,
    ratio,
    spreadPct,
    isCritical,
    isElevated,
    percentile30d,
    historyVolPoints,
    recommendation,
    diagnosis,
  } = analysis;

  // Adaptive initial state: if risk is elevated or critical, expand; if normal, compact by default to avoid clutter
  const [isExpanded, setIsExpanded] = useState<boolean>(() => isCritical || isElevated);

  // Visual styling based on risk level
  const statusStyles = useMemo(() => {
    if (isCritical) {
      return {
        badgeBg: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        cardBorder: 'border-rose-500/40 bg-slate-900/80',
        icon: <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />,
        title: 'Alerta Crítica: Shock de Volatilidad',
        accentText: 'text-rose-400',
        barGradient: 'from-amber-500 via-rose-500 to-rose-600',
      };
    }
    if (isElevated) {
      return {
        badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        cardBorder: 'border-amber-500/40 bg-slate-900/80',
        icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />,
        title: 'Alerta Moderada: Expansión de Volatilidad',
        accentText: 'text-amber-400',
        barGradient: 'from-cyan-500 via-amber-500 to-amber-600',
      };
    }
    return {
      badgeBg: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
      cardBorder: 'border-slate-800/80 bg-slate-900/70',
      icon: <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />,
      title: 'Régimen Normal: Volatilidad Controlada',
      accentText: 'text-emerald-400',
      barGradient: 'from-cyan-500 via-emerald-500 to-emerald-600',
    };
  }, [isCritical, isElevated]);

  // Position on threshold gauge (0% to 100%, where 50% is 1.0x ratio, 75% is threshold, 100% is 2.0x)
  const gaugePosition = useMemo(() => {
    const clamped = Math.max(0.5, Math.min(2.0, ratio));
    return ((clamped - 0.5) / 1.5) * 100;
  }, [ratio]);

  const thresholdMarkerPosition = useMemo(() => {
    const clamped = Math.max(0.5, Math.min(2.0, thresholdMultiplier));
    return ((clamped - 0.5) / 1.5) * 100;
  }, [thresholdMultiplier]);

  return (
    <div
      id="volatility-risk-alert-card"
      className={`border rounded-2xl p-4 sm:p-5 shadow-sm backdrop-blur-sm transition-all ${statusStyles.cardBorder}`}
    >
      {/* Top Header & Alert Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800/60">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
            {statusStyles.icon}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm sm:text-base font-mono font-bold text-slate-100">
                Riesgo de Volatilidad Histórica (HV30)
              </span>
              <span className="text-xs font-mono font-semibold text-slate-300">· {symbol}</span>
              <span
                className={`text-xs sm:text-sm px-2.5 py-1 rounded-md font-mono font-bold border ${statusStyles.badgeBg}`}
              >
                {statusStyles.title}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">
              Dispersión anualizada a 30 días comparada contra su media móvil histórica suavizada.
            </p>
          </div>
        </div>

        {/* Right Action Controls: Presets and Expander */}
        <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold text-xs px-1.5 hidden sm:inline">Umbral:</span>
            {[
              { label: '+20%', val: 1.20 },
              { label: '+35%', val: 1.35 },
              { label: '+50%', val: 1.50 },
            ].map((preset) => (
              <button
                key={preset.label}
                onClick={() => setThresholdMultiplier(preset.val)}
                className={`px-2 py-1 rounded-lg transition cursor-pointer text-xs font-mono font-bold ${
                  thresholdMultiplier === preset.val
                    ? 'bg-slate-800 text-cyan-300 border border-slate-700'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
            title={isExpanded ? 'Contraer monitor de riesgo' : 'Expandir monitor de riesgo'}
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* If Collapsed, show compact 1-line executive risk readout */}
      {!isExpanded && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm font-mono bg-slate-950/60 rounded-xl p-3 mt-2.5 border border-slate-800/80 text-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              HV30: <strong className="text-white font-black tabular-nums">{current30dVol.toFixed(1)}%</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              SMA: <strong className="text-slate-200 font-bold tabular-nums">{movingAvgVol.toFixed(1)}%</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Ratio: <strong className={`tabular-nums font-black ${statusStyles.accentText}`}>{ratio.toFixed(2)}x ({spreadPct >= 0 ? `+${spreadPct}%` : `${spreadPct}%`})</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300 font-medium truncate max-w-xs">{diagnosis}</span>
          </div>
          <button
            onClick={() => setIsExpanded(true)}
            className="text-xs sm:text-sm text-cyan-400 hover:text-cyan-300 font-bold cursor-pointer"
          >
            Ver Termómetro & Curva →
          </button>
        </div>
      )}

      {isExpanded && (
        <>
          {/* Main Quantitative Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 my-3.5">
            {/* Metric 1 */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between">
              <div>
                <div className="text-xs sm:text-sm text-slate-200 font-bold flex items-center justify-between font-mono">
                  <span>Volatilidad 30D (HV30)</span>
                  <Activity className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-white mt-1.5 tabular-nums">
                  {current30dVol.toFixed(1)}%
                </div>
              </div>
              <div className="text-xs text-slate-300 mt-1 font-mono font-medium">
                Anualizada (base 252d)
              </div>
            </div>

            {/* Metric 2 */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between">
              <div>
                <div className="text-xs sm:text-sm text-slate-200 font-bold flex items-center justify-between font-mono">
                  <span>Media Móvil (SMA)</span>
                  <BarChart2 className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-slate-100 mt-1.5 tabular-nums">
                  {movingAvgVol.toFixed(1)}%
                </div>
              </div>
              <div className="text-xs text-slate-300 mt-1 font-mono font-medium">
                Línea base histórica
              </div>
            </div>

            {/* Metric 3 */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between">
              <div>
                <div className="text-xs sm:text-sm text-slate-200 font-bold flex items-center justify-between font-mono">
                  <span>Ratio de Aceleración</span>
                  <TrendingUp className={`w-4 h-4 ${statusStyles.accentText}`} />
                </div>
                <div className={`text-2xl sm:text-3xl font-black font-mono mt-1.5 tabular-nums ${statusStyles.accentText}`}>
                  {ratio.toFixed(2)}x
                </div>
              </div>
              <div className="text-xs font-mono mt-1 flex items-center gap-1.5 font-bold">
                <span className={spreadPct >= 0 ? statusStyles.accentText : 'text-slate-300'}>
                  {spreadPct >= 0 ? `+${spreadPct}%` : `${spreadPct}%`}
                </span>
                <span className="text-slate-300 font-medium">vs media</span>
              </div>
            </div>

            {/* Metric 4 */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between">
              <div>
                <div className="text-xs sm:text-sm text-slate-200 font-bold flex items-center justify-between font-mono">
                  <span>Percentil Histórico</span>
                  <Target className="w-4 h-4 text-purple-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-purple-300 mt-1.5 tabular-nums">
                  P-{percentile30d}
                </div>
              </div>
              <div className="text-xs text-slate-300 mt-1 font-mono font-medium">
                {percentile30d >= 80 ? 'Quintil superior' : percentile30d <= 25 ? 'Comprimida' : 'Dispersión estándar'}
              </div>
            </div>
          </div>

          {/* Visual Risk Continuum Gauge */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs sm:text-sm font-mono">
              <div className="flex items-center gap-2.5">
                <span className="text-slate-200 font-bold">Termómetro de Riesgo:</span>
                <span className={`text-sm sm:text-base font-black tabular-nums ${statusStyles.accentText}`}>
                  {ratio.toFixed(2)}x ({spreadPct >= 0 ? `+${spreadPct}%` : `${spreadPct}%`})
                </span>
              </div>
              <div className="text-xs sm:text-sm text-slate-300 font-medium">
                Umbral Crítico: <strong className="text-white font-bold tabular-nums text-sm">{thresholdMultiplier.toFixed(2)}x</strong>
              </div>
            </div>

            {/* Multi-zone Track Bar */}
            <div className="relative h-3 w-full rounded-full bg-slate-900 border border-slate-800 overflow-visible">
              <div
                className={`h-full rounded-full transition-all duration-300 bg-gradient-to-r ${statusStyles.barGradient}`}
                style={{ width: `${Math.min(100, Math.max(5, gaugePosition))}%` }}
              />

              {/* Threshold reference line marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-rose-400 z-10 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                style={{ left: `${thresholdMarkerPosition}%` }}
                title={`Umbral Crítico: ${thresholdMultiplier.toFixed(2)}x`}
              >
                <div className="w-2.5 h-2.5 bg-rose-500 rounded-full border border-white -mt-0.5" />
              </div>

              {/* Current pointer needle */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none transition-all duration-300 z-20"
                style={{ left: `${gaugePosition}%` }}
              >
                <div className="w-4 h-4 rounded-full bg-white border-2 border-slate-900 shadow-md" />
              </div>
            </div>

            {/* Track Zone Labels */}
            <div className="flex justify-between items-center text-xs font-mono font-semibold text-slate-300 pt-1">
              <span>0.5x (Baja)</span>
              <span>1.0x (Normal)</span>
              <span>1.15x (Alerta)</span>
              <span className="text-rose-400 font-bold">{thresholdMultiplier.toFixed(2)}x (Crítico)</span>
              <span>2.0x (Shock)</span>
            </div>
          </div>

          {/* Operational Risk Diagnosis & Recommendation */}
          <div className="mt-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 w-full">
                <div className="text-slate-100 leading-relaxed font-sans text-xs sm:text-sm">
                  <strong className="text-cyan-300 font-mono font-bold text-sm">Diagnóstico: </strong>
                  {diagnosis}
                </div>
                <div className="text-slate-100 leading-relaxed font-sans text-xs sm:text-sm pt-1.5 border-t border-slate-800/70">
                  <strong className={`${statusStyles.accentText} font-mono font-bold text-sm`}>Recomendación: </strong>
                  {recommendation}
                </div>
              </div>
            </div>
          </div>

          {/* Collapsible Chart Details Toggle */}
          <div className="mt-3 pt-2.5 border-t border-slate-800/60 flex items-center justify-between">
            <button
              onClick={() => setShowChartDetails((prev) => !prev)}
              className="flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold text-cyan-400 hover:text-cyan-300 transition cursor-pointer"
            >
              <span>{showChartDetails ? 'Ocultar Curva Histórica de Volatilidad' : 'Ver Evolución Histórica de Volatilidad 30D vs Media'}</span>
              {showChartDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <span className="text-xs font-mono font-medium text-slate-300">
              {historyVolPoints.length} sesiones
            </span>
          </div>

          {/* Historical Volatility Sparkline Chart */}
          {showChartDetails && historyVolPoints.length > 5 && (
            <div className="mt-2 pt-2 border-t border-slate-800/60 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-semibold">
                  Curvas de Volatilidad Diaria Realizada vs Media Móvil ({symbol}):
                </span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="flex items-center gap-1 text-cyan-400">
                    <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> Volatilidad 30D
                  </span>
                  <span className="flex items-center gap-1 text-indigo-400">
                    <span className="w-2.5 h-0.5 bg-indigo-400 inline-block" /> Media Móvil
                  </span>
                </div>
              </div>

              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={historyVolPoints}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      stroke="#334155"
                      tickFormatter={(val) => {
                        const parts = String(val).split('-');
                        return parts.length >= 3 ? `${parts[1]}/${parts[2]}` : String(val);
                      }}
                    />
                    <YAxis
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      stroke="#334155"
                      domain={['auto', 'auto']}
                      tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const pt = payload[0].payload as { date: string; vol30d: number; volMA: number; ratio: number };
                          const spread = ((pt.ratio - 1) * 100).toFixed(1);
                          return (
                            <div className="bg-slate-900 border border-slate-700 p-2.5 rounded-xl text-xs font-mono shadow-xl space-y-1">
                              <div className="font-bold text-white border-b border-slate-800 pb-1">
                                Sesión: {pt.date}
                              </div>
                              <div className="text-cyan-400 flex justify-between gap-4">
                                <span>Volatilidad 30D:</span>
                                <strong>{pt.vol30d.toFixed(1)}%</strong>
                              </div>
                              <div className="text-indigo-300 flex justify-between gap-4">
                                <span>Media Móvil:</span>
                                <strong>{pt.volMA.toFixed(1)}%</strong>
                              </div>
                              <div className="text-slate-300 flex justify-between gap-4 border-t border-slate-800/80 pt-1">
                                <span>Ratio Aceleración:</span>
                                <strong className={Number(pt.ratio) >= thresholdMultiplier ? 'text-rose-400' : 'text-emerald-400'}>
                                  {pt.ratio.toFixed(2)}x ({Number(spread) >= 0 ? `+${spread}%` : `${spread}%`})
                                </strong>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="vol30d"
                      stroke="#22d3ee"
                      strokeWidth={2}
                      dot={false}
                      name="Volatilidad 30D"
                    />
                    <Line
                      type="monotone"
                      dataKey="volMA"
                      stroke="#818cf8"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      dot={false}
                      name="Media Móvil"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
