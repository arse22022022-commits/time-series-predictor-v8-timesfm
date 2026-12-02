import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { QuantumRegimePoint } from '../types';
import { Atom, Info } from 'lucide-react';

interface QuantumRegimeViewProps {
  regimes: QuantumRegimePoint[];
}

export const QuantumRegimeView: React.FC<QuantumRegimeViewProps> = ({ regimes }) => {
  if (!regimes || regimes.length === 0) return null;

  const latest = regimes[regimes.length - 1];
  const latestEntropyBits = latest.vonNeumannEntropy ?? 0;
  const latestEntropyNorm = Number(Math.min(1, Math.max(0, latestEntropyBits / Math.log2(3))).toFixed(3));
  const CRITICAL_NORM_THRESHOLD = 0.65;
  const CRITICAL_BITS_THRESHOLD = Number((CRITICAL_NORM_THRESHOLD * Math.log2(3)).toFixed(2)); // ~1.03 bits

  const CustomRegimeTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    const p = payload[0]?.payload as QuantumRegimePoint;
    if (!p) return null;

    return (
      <div className="bg-slate-900/95 border border-slate-700/80 rounded-xl p-3 shadow-xl text-xs font-mono">
        <div className="text-slate-300 font-bold border-b border-slate-800 pb-1 mb-1.5">
          {label} • {p.dominantRegime}
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-emerald-400">
            <span>P(|Bull⟩):</span>
            <span className="tabular-nums">{(p.bullishProb * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between text-rose-400">
            <span>P(|Bear⟩):</span>
            <span className="tabular-nums">{(p.bearishProb * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between text-cyan-400">
            <span>P(|Superposición⟩):</span>
            <span className="tabular-nums">{(p.transitionProb * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between text-purple-300 border-t border-slate-800 pt-1 gap-3">
            <span>Entropía Von Neumann S(ρ):</span>
            <span className="tabular-nums">
              {p.vonNeumannEntropy} bits ({Math.round(Math.min(1, Math.max(0, p.vonNeumannEntropy / Math.log2(3))) * 100)}% norm.)
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800/80 rounded-xl p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Atom className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              Descomposición Cuántica HQMM: Regímenes y Entropía de Von Neumann
            </h3>
            <p className="text-xs text-slate-400">
              Evolución de amplitudes de probabilidad en la matriz de densidad cuántica ρ(t)
            </p>
          </div>
        </div>

        {/* Current Quantum State readout */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-950/70 border border-slate-800/80 px-3 py-1.5 rounded-lg text-xs font-mono">
          <span className="text-slate-400">Estado actual:</span>
          <span className="font-bold text-amber-300">{latest.dominantRegime}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400 tabular-nums">
            S(ρ) = {latestEntropyBits} bits ({latestEntropyNorm.toFixed(2)} norm.)
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
              latestEntropyNorm <= CRITICAL_NORM_THRESHOLD
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
            }`}
            title={
              latestEntropyNorm <= CRITICAL_NORM_THRESHOLD
                ? `Entropía normalizada S_norm ≤ ${CRITICAL_NORM_THRESHOLD} (${CRITICAL_BITS_THRESHOLD} bits): Régimen cuántico puro y ordenado. Si existe discrepancia entre Time-LLM y HQMM, se diagnostica Divergencia Ortogonal de Modelos.`
                : `Entropía normalizada S_norm > ${CRITICAL_NORM_THRESHOLD} (${CRITICAL_BITS_THRESHOLD} bits): Umbral crítico superado. Régimen de alta superposición estocástica / decoherencia cuántica.`
            }
          >
            {latestEntropyNorm <= CRITICAL_NORM_THRESHOLD
              ? `S_norm ≤ ${CRITICAL_NORM_THRESHOLD} (Régimen Ordenado)`
              : `S_norm > ${CRITICAL_NORM_THRESHOLD} (Superposición)`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Regimes Probabilities Chart */}
        <div className="lg:col-span-2 bg-slate-950/40 border border-slate-800/60 rounded-lg p-3">
          <div className="text-xs font-mono font-semibold text-slate-300 mb-2 flex items-center justify-between">
            <span>Distribución de Estados Cuánticos |0⟩ (Alcista), |1⟩ (Bajista), |2⟩ (Superposición)</span>
            <span className="text-[10px] text-slate-500">Tr(ρ) = 1.0</span>
          </div>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={regimes} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="bullGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="bearGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="superGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 2" stroke="#334155" opacity={0.3} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                  minTickGap={24}
                  tickFormatter={(str) => {
                    const parts = str.split('-');
                    return parts.length === 3 ? `${parts[1]}/${parts[2]}` : str;
                  }}
                />
                <YAxis
                  domain={[0, 1]}
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <Tooltip content={<CustomRegimeTooltip />} />
                <Area
                  type="monotone"
                  dataKey="bullishProb"
                  stackId="1"
                  stroke="#10b981"
                  fill="url(#bullGrad)"
                  name="|Bull⟩"
                />
                <Area
                  type="monotone"
                  dataKey="bearishProb"
                  stackId="1"
                  stroke="#f43f5e"
                  fill="url(#bearGrad)"
                  name="|Bear⟩"
                />
                <Area
                  type="monotone"
                  dataKey="transitionProb"
                  stackId="1"
                  stroke="#06b6d4"
                  fill="url(#superGrad)"
                  name="|Superposición⟩"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Von Neumann Entropy Chart */}
        <div className="bg-slate-950/40 border border-slate-800/60 rounded-lg p-3 flex flex-col justify-between">
          <div>
            <div className="text-xs font-mono font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span>Entropía Cuántica S(ρ)</span>
              <span className="text-[10px] text-purple-400 font-mono">Desorden / Fase</span>
            </div>
            <p className="text-[11px] text-slate-400 mb-2">
              Picos de entropía indican transiciones críticas de fase de mercado y máxima incertidumbre de régimen.
            </p>
          </div>

          <div className="h-[150px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={regimes} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#334155" opacity={0.3} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  minTickGap={20}
                  tickFormatter={(str) => {
                    const parts = str.split('-');
                    return parts.length === 3 ? `${parts[1]}/${parts[2]}` : str;
                  }}
                />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                <Tooltip content={<CustomRegimeTooltip />} />
                <ReferenceLine
                  y={CRITICAL_BITS_THRESHOLD}
                  stroke="#f59e0b"
                  strokeDasharray="3 3"
                  strokeWidth={1.5}
                  label={{
                    value: `Umbral S*=${CRITICAL_BITS_THRESHOLD} bits (0.65 norm)`,
                    fill: '#f59e0b',
                    fontSize: 9,
                    position: 'insideTopRight',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="vonNeumannEntropy"
                  stroke="#c084fc"
                  strokeWidth={2}
                  dot={false}
                  name="Entropía Von Neumann"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-2 border-t border-slate-800/60 space-y-1">
            <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between">
              <span>S(ρ) = -Tr(ρ log₂ ρ) • Hilbert ℂ³</span>
              <span className="text-amber-400 font-semibold flex items-center gap-1 font-mono">
                <Info className="h-3 w-3" />
                <span>Umbral: S_norm* = 0.65 ({CRITICAL_BITS_THRESHOLD} bits)</span>
              </span>
            </div>
            <p className="text-[9px] text-slate-500 leading-snug">
              Valores <span className="text-emerald-400 font-mono">S_norm ≤ 0.65 (S ≤ {CRITICAL_BITS_THRESHOLD} bits)</span> indican alta coherencia cuántica (estados puros). Un desacuerdo de modelos con baja entropía se interpreta formalmente como <strong>Divergencia Ortogonal de Modelos</strong> (bifurcación estructural en régimen ordenado, no ruido aleatorio).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
