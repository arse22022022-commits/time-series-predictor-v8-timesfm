import React, { useState } from 'react';
import {
  Compass,
  GitBranch,
  TrendingUp,
  RotateCcw,
  Sparkles,
  Info,
  ShieldAlert,
  ArrowRight,
  Atom,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { FractalMetrics } from '../types';

interface FractalMomentumGaugeProps {
  fractal: FractalMetrics;
  symbol: string;
  range?: string;
  onScrollToDetailedFractal?: () => void;
}

export const FractalMomentumGauge: React.FC<FractalMomentumGaugeProps> = ({
  fractal,
  symbol,
  range,
  onScrollToDetailedFractal,
}) => {
  const [activeTab, setActiveTab] = useState<'diagnosis' | 'models' | 'thresholds'>('diagnosis');
  const [showInfoModal, setShowInfoModal] = useState(false);

  const H = fractal.hurstExponent;
  const D = fractal.fractalDimension;
  const comparison = fractal.modelComparison;

  // Calculate rotation angle for semi-circle gauge:
  // H ranges from 0.20 (-90 deg) to 0.80 (+90 deg), center is H = 0.50 (0 deg)
  const minH = 0.20;
  const maxH = 0.80;
  const clampedH = Math.max(minH, Math.min(maxH, H));
  const angleDeg = ((clampedH - 0.50) / 0.30) * 90; // -90 deg to +90 deg

  // Model comparison angles
  const llmH = comparison?.llmHurst;
  const hqmmH = comparison?.hqmmHurst;
  const llmAngle = llmH != null ? ((Math.max(minH, Math.min(maxH, llmH)) - 0.50) / 0.30) * 90 : null;
  const hqmmAngle = hqmmH != null ? ((Math.max(minH, Math.min(maxH, hqmmH)) - 0.50) / 0.30) * 90 : null;

  // Hurst distance from pure random walk (0.50)
  const deltaHurst = Number((H - 0.50).toFixed(3));
  const isTrending = H > 0.53;
  const isMeanReverting = H < 0.47;
  const isRandomWalk = !isTrending && !isMeanReverting;

  // Long memory autocorrelation: C = 2^(2H - 1) - 1
  const longMemoryCorrelation = Number((Math.pow(2, 2 * H - 1) - 1).toFixed(3));

  // Determine current active zone
  let activeZoneName = 'Browniano / Paseo Aleatorio';
  let activeZoneColor = 'text-cyan-400';
  let activeZoneBg = 'bg-cyan-500/10 border-cyan-500/20';
  let operationalGuidance = '';

  if (H >= 0.62) {
    activeZoneName = 'Super-Persistencia (Tendencia Fuerte)';
    activeZoneColor = 'text-purple-400';
    activeZoneBg = 'bg-purple-500/15 border-purple-500/30';
    operationalGuidance =
      'Fuerte memoria tendencial de largo alcance. Las rupturas técnicas tienen alta probabilidad de continuidad. Favorable para mantener posiciones ganadoras (Trend-Following).';
  } else if (H > 0.53) {
    activeZoneName = 'Inercia Tendencial (Efecto Joseph)';
    activeZoneColor = 'text-emerald-400';
    activeZoneBg = 'bg-emerald-500/15 border-emerald-500/30';
    operationalGuidance =
      'El precio exhibe persistencia estadística superior al azar (H > 0.53). Las rachas pasadas influyen positivamente en el futuro. Evitar operaciones contra-tendencia agresivas.';
  } else if (H < 0.47) {
    activeZoneName = 'Reversión a la Media (Efecto Noé)';
    activeZoneColor = 'text-amber-400';
    activeZoneBg = 'bg-amber-500/15 border-amber-500/30';
    operationalGuidance =
      'Dinámica antipersistente: tras movimientos rápidos al alza o a la baja, el precio tiende a corregir hacia la media. Favorable para osciladores de sobrecompra/sobreventa.';
  } else {
    activeZoneName = 'Régimen Cuasi-Browniano (Azar / H=0.50)';
    activeZoneColor = 'text-cyan-400';
    activeZoneBg = 'bg-cyan-500/10 border-cyan-500/20';
    operationalGuidance =
      'El activo se comporta con eficiencia débil sin memoria direccional duradera. El ruido estocástico predomina; ceñir stops y evitar sobre-operar.';
  }

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                Indicador de Momentum Fractal
              </h3>
              <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${activeZoneBg} ${activeZoneColor}`}>
                {activeZoneName}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Evaluación de inercia y persistencia de tendencia vs reversión a la media (H=0.50) en {symbol}
              {range && (
                <span className="ml-1.5 font-mono text-[10px] text-cyan-300 bg-cyan-950/80 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                  Ventana {range.toUpperCase()}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* View Switcher Controls */}
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs font-mono">
            <button
              onClick={() => setActiveTab('diagnosis')}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                activeTab === 'diagnosis'
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Diagnóstico
            </button>
            <button
              onClick={() => setActiveTab('models')}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                activeTab === 'models'
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Modelos IA
            </button>
            <button
              onClick={() => setActiveTab('thresholds')}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                activeTab === 'thresholds'
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Umbrales
            </button>
          </div>

          <button
            onClick={() => setShowInfoModal(!showInfoModal)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
            title="Ver fundamentos matemáticos de Hurst"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Gauge & Diagnostics Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Left Side: Semi-Circular Speedometer Gauge (5 Columns) */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl relative">
          <svg viewBox="0 0 280 160" className="w-full max-w-[280px] overflow-visible select-none">
            <defs>
              {/* Arc Zone Gradients */}
              <linearGradient id="gaugeZoneGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="40%" stopColor="#06b6d4" />
                <stop offset="50%" stopColor="#38bdf8" />
                <stop offset="70%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>

              {/* Shadow filter for needle */}
              <filter id="gaugeShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.6" />
              </filter>
            </defs>

            {/* Background Arc Track */}
            <path
              d="M 25 140 A 115 115 0 0 1 255 140"
              fill="none"
              stroke="#1e293b"
              strokeWidth="20"
              strokeLinecap="round"
            />

            {/* Colored Metric Gradient Arc */}
            <path
              d="M 25 140 A 115 115 0 0 1 255 140"
              fill="none"
              stroke="url(#gaugeZoneGradient)"
              strokeWidth="18"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />

            {/* Subtle Divider Ticks */}
            {/* H = 0.50 Center Marker (0 deg) */}
            <line
              x1="140"
              y1="25"
              x2="140"
              y2="10"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeDasharray="2 2"
            />
            <text
              x="140"
              y="6"
              textAnchor="middle"
              className="text-[9px] font-mono fill-cyan-400 font-bold"
            >
              H=0.50 (Azar)
            </text>

            {/* H = 0.20 Left Edge */}
            <text x="25" y="156" textAnchor="start" className="text-[9px] font-mono fill-amber-400">
              0.20
            </text>

            {/* H = 0.80 Right Edge */}
            <text x="255" y="156" textAnchor="end" className="text-[9px] font-mono fill-purple-400">
              0.80
            </text>

            {/* Model Comparison Tick: Time-LLM */}
            {llmAngle != null && (
              <g transform={`rotate(${llmAngle} 140 140)`}>
                <line x1="140" y1="20" x2="140" y2="34" stroke="#c084fc" strokeWidth="2.5" />
                <circle cx="140" cy="18" r="2.5" fill="#c084fc" />
              </g>
            )}

            {/* Model Comparison Tick: Quantum HQMM */}
            {hqmmAngle != null && (
              <g transform={`rotate(${hqmmAngle} 140 140)`}>
                <line x1="140" y1="20" x2="140" y2="34" stroke="#f59e0b" strokeWidth="2.5" />
                <circle cx="140" cy="18" r="2.5" fill="#f59e0b" />
              </g>
            )}

            {/* Main Animated Needle (Market Actual) */}
            <g
              transform={`rotate(${angleDeg} 140 140)`}
              className="transition-transform duration-700 ease-out"
              filter="url(#gaugeShadow)"
            >
              {/* Needle pointer */}
              <polygon
                points="137,140 140,24 143,140"
                fill="#ffffff"
              />
              <line x1="140" y1="140" x2="140" y2="24" stroke="#38bdf8" strokeWidth="1.5" />
            </g>

            {/* Needle Pivot Hub */}
            <circle cx="140" cy="140" r="14" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
            <circle cx="140" cy="140" r="6" fill="#38bdf8" />
          </svg>

          {/* Large Digital Readout */}
          <div className="flex flex-col items-center mt-[-10px]">
            <div className="flex items-baseline gap-1.5 font-mono">
              <span className="text-3xl font-black text-white tracking-tight">
                {H.toFixed(3)}
              </span>
              <span className={`text-xs font-bold ${deltaHurst >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                ({deltaHurst >= 0 ? '+' : ''}{deltaHurst})
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
              Dimensión Fractal: <strong className="text-slate-200">D = {D.toFixed(3)}</strong>
            </div>
          </div>
        </div>

        {/* Right Side: Tabbed Quantitative Insights (7 Columns) */}
        <div className="lg:col-span-7 space-y-3">
          {/* TAB 1: DIAGNÓSTICO TÁCTICO */}
          {activeTab === 'diagnosis' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono text-slate-400 uppercase tracking-wider text-[11px]">
                    Dictamen de Persistencia
                  </span>
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    Autocorrelación C = {longMemoryCorrelation}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed font-sans">
                  {operationalGuidance}
                </p>
              </div>

              {/* 3 Metrics Micro-Grid */}
              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Desviación H=0.50</div>
                  <div className={`text-sm font-bold mt-0.5 ${deltaHurst >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {deltaHurst >= 0 ? `+${deltaHurst}` : deltaHurst}
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Difusión τ^H</div>
                  <div className="text-sm font-bold text-cyan-300 mt-0.5">
                    {H > 0.50 ? 'Superdifusiva' : 'Subdifusiva'}
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Estrategia Óptima</div>
                  <div className="text-xs font-bold text-purple-300 mt-0.5 truncate">
                    {isTrending ? 'Trend-Following' : isMeanReverting ? 'Mean-Reversion' : 'Paseo Aleatorio'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: COMPARATIVA DE MODELOS IA */}
          {activeTab === 'models' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs font-mono space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="text-slate-400">Modelo Cuantitativo</span>
                  <span className="text-slate-400">Exponente H</span>
                  <span className="text-slate-400">Desviación |ΔH|</span>
                </div>

                {/* Real Market */}
                <div className="flex items-center justify-between text-cyan-300">
                  <span className="font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    Mercado Real
                  </span>
                  <strong>{H.toFixed(3)}</strong>
                  <span className="text-slate-500 font-sans text-[11px]">Referencia</span>
                </div>

                {/* Time-LLM */}
                {comparison && (
                  <div className="flex items-center justify-between text-purple-300">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-400" />
                      Time-LLM (Gemini)
                    </span>
                    <strong>{comparison.llmHurst.toFixed(3)}</strong>
                    <span className="text-slate-400 text-[11px]">|ΔH| = {comparison.llmHurstError.toFixed(3)}</span>
                  </div>
                )}

                {/* Quantum HQMM */}
                {comparison && (
                  <div className="flex items-center justify-between text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      Quantum HQMM
                    </span>
                    <strong>{comparison.hqmmHurst.toFixed(3)}</strong>
                    <span className="text-slate-400 text-[11px]">|ΔH| = {comparison.hqmmHurstError.toFixed(3)}</span>
                  </div>
                )}
              </div>

              {comparison && (
                <div className="text-[11px] text-slate-400 font-sans">
                  Ganador de fidelidad fractal: <strong className="text-white">{comparison.fractalWinner}</strong> (precisión de escala multitemporal).
                </div>
              )}
            </div>
          )}

          {/* TAB 3: UMBRALES FRACTALES */}
          {activeTab === 'thresholds' && (
            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between p-2 rounded-lg bg-purple-950/20 border border-purple-500/30 text-purple-200">
                <span>H &gt; 0.60: Fuerte Persistencia</span>
                <span className="text-[10px] text-slate-400">Tendencia sólida y prolongada</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-950/20 border border-emerald-500/30 text-emerald-200">
                <span>0.53 &lt; H ≤ 0.60: Efecto Joseph</span>
                <span className="text-[10px] text-slate-400">Inercia tendencial moderada</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-cyan-950/20 border border-cyan-500/30 text-cyan-200">
                <span>0.47 ≤ H ≤ 0.53: Browniano (Azar)</span>
                <span className="text-[10px] text-slate-400">Paseo aleatorio sin memoria</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-amber-950/20 border border-amber-500/30 text-amber-200">
                <span>H &lt; 0.47: Efecto Noé</span>
                <span className="text-[10px] text-slate-400">Reversión a la media acelerada</span>
              </div>
            </div>
          )}

          {/* Quick link to detailed fractal section and backtest */}
          {onScrollToDetailedFractal && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80">
              <button
                onClick={onScrollToDetailedFractal}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-mono transition flex items-center gap-1 cursor-pointer"
              >
                <span>Curvas ln(R/S) vs ln(τ)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => {
                  onScrollToDetailedFractal();
                  setTimeout(() => {
                    const btn = document.getElementById('btn-tab-fractal-backtest');
                    if (btn) btn.click();
                  }, 120);
                }}
                className="text-xs text-indigo-300 hover:text-indigo-200 bg-indigo-950/60 border border-indigo-500/30 px-2.5 py-1 rounded-lg font-mono transition flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="h-3.5 w-3.5 text-cyan-400" />
                <span>Backtest Histórico de Hurst →</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Theoretical Modal / Drawer */}
      {showInfoModal && (
        <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/30 text-xs text-slate-300 space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between text-indigo-300 font-bold">
            <span className="flex items-center gap-1.5">
              <Compass className="h-4 w-4" />
              <span>Fundamentos del Exponente de Hurst (H)</span>
            </span>
            <button onClick={() => setShowInfoModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
              ✕
            </button>
          </div>
          <p className="leading-relaxed">
            Formulado por Harold Edwin Hurst (1951) y adaptado a las finanzas por Benoît Mandelbrot. Describe la ley de escala temporal del rango re-escalado:
          </p>
          <div className="p-2 rounded bg-slate-900 font-mono text-[11px] text-cyan-300">
            ln(R/S) = H × ln(τ) + constante · Dimensión Fractal D = 2 - H
          </div>
          <ul className="space-y-1 list-disc list-inside text-slate-400 text-[11px]">
            <li><strong>H = 0.50:</strong> Movimiento browniano estándar (paseo aleatorio, retornos i.i.d.).</li>
            <li><strong>H &gt; 0.50 (Efecto José):</strong> Persistencia con memoria de largo plazo (rachas y tendencias).</li>
            <li><strong>H &lt; 0.50 (Efecto Noé):</strong> Antipersistencia y reversión rápida a la media (zigzags frecuentes).</li>
          </ul>
        </div>
      )}
    </div>
  );
};
