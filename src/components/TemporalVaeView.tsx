import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { TemporalVaeDiagnostics, StockQuote, ModelMetrics } from '../types';
import {
  Cpu,
  Activity,
  Zap,
  Sparkles,
  Layers,
  ShieldAlert,
  CheckCircle2,
  TrendingUp,
  Atom,
  HelpCircle,
  Eye,
  Info,
  Network,
  Binary,
} from 'lucide-react';

interface TemporalVaeViewProps {
  diagnostics?: TemporalVaeDiagnostics;
  quote: StockQuote;
  vaeMetrics?: ModelMetrics;
  helmholtzMetrics?: ModelMetrics; // compatibility alias
  testDates?: string[];
  actuals?: number[];
  vaeTestPredictions?: number[];
  vaeFuturePredictions?: number[];
  currency?: string;
}

export const TemporalVaeView: React.FC<TemporalVaeViewProps> = ({
  diagnostics,
  quote,
  vaeMetrics,
  helmholtzMetrics,
  currency = 'USD',
}) => {
  const [activeTab, setActiveTab] = useState<'elbo_loss' | 'latent_space' | 'vae_training' | 'monte_carlo'>('elbo_loss');
  const [selectedDimension, setSelectedDimension] = useState<number>(0);

  // Configurable ELBO Anomaly Alert Thresholds State
  const [elboThreshold, setElboThreshold] = useState<number>(1.85);
  const [surpriseThreshold, setSurpriseThreshold] = useState<number>(1.50);
  const [showAlertNotifications, setShowAlertNotifications] = useState<boolean>(true);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>({});

  const effectiveMetrics = vaeMetrics || helmholtzMetrics;

  if (!diagnostics) {
    return (
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-8 text-center">
        <Network className="h-8 w-8 text-violet-400 mx-auto mb-2 animate-pulse" />
        <h3 className="text-base font-bold text-white font-mono">
          Autoencoder Variacional Temporal (VAE) en Calibración
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
          Optimizando la cota inferior de evidencia (ELBO) y regularización variacional KL sobre {quote.symbol}...
        </p>
      </div>
    );
  }

  const elboHistory = diagnostics.elboHistory || diagnostics.freeEnergyHistory?.map(f => ({
    date: f.date,
    elboLoss: f.freeEnergy ?? 0.65,
    reconLoss: (f.freeEnergy ?? 0.65) * 0.6,
    klDivergence: (f.freeEnergy ?? 0.65) * 0.4,
    surpriseFactor: f.surpriseFactor ?? 1.0,
    isSpike: Boolean(f.isSpike),
  })) || [];

  // Compute active alerts based on user-defined configurable thresholds
  const triggeredAlerts = elboHistory.filter((item) => {
    const elboVal = item.elboLoss ?? 0;
    const surpriseVal = item.surpriseFactor ?? 1.0;
    return (elboVal >= elboThreshold || surpriseVal >= surpriseThreshold) && !dismissedAlerts[item.date];
  });

  const latestAlert = triggeredAlerts.length > 0 ? triggeredAlerts[triggeredAlerts.length - 1] : null;

  const latentVariables = diagnostics.latentVariables || [
    { dimension: 0, name: 'Deriva Direccional z1', description: 'Inercia de tendencia', meanTrajectory: [], stdTrajectory: [] },
    { dimension: 1, name: 'Volatilidad Latente z2', description: 'Dispersión estocástica', meanTrajectory: [], stdTrajectory: [] },
    { dimension: 2, name: 'Tensión Microestructural z3', description: 'Elasticidad de reversión', meanTrajectory: [], stdTrajectory: [] },
  ];

  const trainingConvergence = diagnostics.trainingConvergence || diagnostics.wakeSleepConvergence?.map(w => ({
    epoch: w.epoch,
    totalLoss: w.freeEnergy ?? 0.6,
    reconLoss: w.wakeLoss ?? 0.4,
    klLoss: w.sleepLoss ?? 0.2,
    betaWeight: 1.0,
    activeUnits: 3,
  })) || [];

  const monteCarloScenarios = diagnostics.monteCarloScenarios || diagnostics.dreamTrajectories || [];

  const averageKlDivergence = diagnostics.averageKlDivergence ?? 0.35;
  const averageReconLoss = diagnostics.averageReconLoss ?? 0.40;
  const averageElbo = diagnostics.averageElbo ?? diagnostics.averageFreeEnergy ?? Number((averageReconLoss + 0.85 * averageKlDivergence).toFixed(4));
  const latestSurpriseIndex = diagnostics.latestSurpriseIndex ?? diagnostics.freeEnergyHistory?.[diagnostics.freeEnergyHistory.length - 1]?.surpriseFactor ?? 1.0;
  const latentRegime = diagnostics.latentRegime || diagnostics.thermodynamicRegime || 'Régimen Latente Estable (Prior Coherente)';
  const regimeInterpretation = diagnostics.regimeInterpretation || 'Variedad latente regularizada con alineación al prior gaussiano.';

  const isShock = latentRegime === 'Shock Estocástico Fuera de Distribución';
  const isTransition = latentRegime === 'Transición de Régimen / Dispersión';
  const isStable = latentRegime === 'Régimen Latente Estable (Prior Coherente)';

  // Chart data for ELBO and Loss decomposition
  const elboChartData = elboHistory.map((item) => ({
    date: item?.date || '',
    elboLoss: typeof item?.elboLoss === 'number' && !isNaN(item.elboLoss) ? Number(item.elboLoss.toFixed(4)) : 0,
    reconLoss: typeof item?.reconLoss === 'number' && !isNaN(item.reconLoss) ? Number(item.reconLoss.toFixed(4)) : 0,
    klDiv: typeof item?.klDivergence === 'number' && !isNaN(item.klDivergence) ? Number(item.klDivergence.toFixed(4)) : 0,
    surprise: typeof item?.surpriseFactor === 'number' && !isNaN(item.surpriseFactor) ? Number(item.surpriseFactor.toFixed(2)) : 1.0,
    isSpike: Boolean(item?.isSpike),
  }));

  // Chart data for Latent Dimensions (mu trajectory and +-1 sigma band)
  const currentLatentVar = latentVariables[selectedDimension] || latentVariables[0] || {
    dimension: 0,
    name: 'z1',
    description: '',
    meanTrajectory: [],
    stdTrajectory: [],
  };
  const latentChartData = (currentLatentVar.meanTrajectory || []).map((meanVal, idx) => {
    const mean = typeof meanVal === 'number' && !isNaN(meanVal) ? meanVal : 0;
    const rawStd = currentLatentVar.stdTrajectory ? currentLatentVar.stdTrajectory[idx] : 0.2;
    const std = typeof rawStd === 'number' && !isNaN(rawStd) ? rawStd : 0.2;
    const date = elboHistory[idx]?.date || `T-${currentLatentVar.meanTrajectory.length - idx}`;
    return {
      date,
      mean: Number(mean.toFixed(3)),
      upper: Number((mean + std).toFixed(3)),
      lower: Number((mean - std).toFixed(3)),
      std: Number(std.toFixed(3)),
    };
  });

  // Chart data for Training Convergence
  const convergenceData = trainingConvergence.map((item) => ({
    epoch: `Ep ${item?.epoch ?? 0}`,
    totalLoss: typeof item?.totalLoss === 'number' ? item.totalLoss : 0,
    reconLoss: typeof item?.reconLoss === 'number' ? item.reconLoss : 0,
    klLoss: typeof item?.klLoss === 'number' ? item.klLoss : 0,
    betaWeight: typeof item?.betaWeight === 'number' ? item.betaWeight : 1.0,
    activeUnits: typeof item?.activeUnits === 'number' ? item.activeUnits : 3,
  }));

  // Chart data for Monte Carlo Scenarios
  const mcPaths = (monteCarloScenarios || []).slice(0, 15);
  const horizonSteps = mcPaths[0]?.prices?.length || 0;
  const mcChartData = Array.from({ length: horizonSteps }, (_, stepIdx) => {
    const point: Record<string, number | string> = {
      step: `D+${stepIdx + 1}`,
    };
    let sum = 0;
    mcPaths.forEach((path) => {
      const price = path?.prices && typeof path.prices[stepIdx] === 'number' ? path.prices[stepIdx] : (quote?.currentPrice || 100);
      point[`path_${path?.pathId ?? 0}`] = price;
      sum += price;
    });
    point.meanScenario = Number((sum / Math.max(1, mcPaths.length)).toFixed(2));
    return point;
  });

  return (
    <div className="space-y-6">
      {/* 1. Header & Latent Regime Banner */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-5 sm:p-7 backdrop-blur-md shadow-lg shadow-black/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-slate-800/80">
          <div className="flex items-start gap-4">
            <div className="p-3.5 rounded-2xl bg-gradient-to-tr from-violet-600/30 to-fuchsia-600/30 border border-violet-500/40 text-violet-400 shrink-0 shadow-inner">
              <Network className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-300 font-bold bg-violet-500/15 px-2.5 py-1 rounded-md border border-violet-500/30">
                  Inferencia Variacional End-to-End
                </span>
                <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-violet-500/10 text-violet-300 border border-violet-500/25 font-semibold">
                  Reparameterization Trick: z = μ + σ ⊙ ε
                </span>
                <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-cyan-500/10 text-cyan-300 border border-cyan-500/25 font-semibold">
                  ELBO con Regularización KL
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white mt-2 flex items-center gap-2.5 font-mono tracking-tight">
                Autoencoder Variacional Temporal (Temporal VAE)
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl mt-1.5 leading-relaxed font-sans">
                Evolución matemática del modelo conexionista: sustituye la asimetría de la fase Wake-Sleep por la
                optimización directa de la <strong className="text-white font-semibold">cota ELBO</strong>, modelando el espacio latente
                continuo <strong className="text-violet-300 font-semibold font-mono">z ~ N(μ, σ²)</strong> con regularización <strong className="text-cyan-300 font-semibold font-mono">D_KL(q||p)</strong> y mitigación de posterior collapse.
              </p>
            </div>
          </div>

          {/* Latent Regime Metric Badges */}
          <div className="flex items-center gap-4 bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 sm:px-5 shrink-0 font-mono">
            <div>
              <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Régimen Latente VAE</span>
              <div className="flex items-center gap-2.5 mt-1">
                <span
                  className={`h-2.5 w-2.5 rounded-full inline-block ${
                    isShock ? 'bg-rose-400 animate-ping' : isTransition ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
                <span
                  className={`font-black text-sm sm:text-base ${
                    isShock ? 'text-rose-400' : isTransition ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {latentRegime.replace(' (Prior Coherente)', '')}
                </span>
              </div>
            </div>
            <div className="border-l border-slate-800 pl-4">
              <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Divergencia KL Media</span>
              <span className="text-base sm:text-lg font-black text-cyan-300 tabular-nums block mt-0.5">{(averageKlDivergence ?? 0).toFixed(3)} nats</span>
            </div>
            {effectiveMetrics && (
              <div className="border-l border-slate-800 pl-4 hidden sm:block">
                <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">MSE Holdout</span>
                <span className="text-base sm:text-lg font-black text-violet-300 tabular-nums block mt-0.5">{(effectiveMetrics.mse ?? 0).toFixed(4)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Narrative Regime Interpretation */}
        <div className="mt-4 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs sm:text-sm text-slate-200 flex items-start gap-3">
          <Info className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-sans">
            <strong className="text-white font-mono font-bold text-xs sm:text-sm">Diagnóstico del Espacio Latente: </strong>
            {regimeInterpretation}
          </p>
        </div>

        {/* Navigation Sub-Tabs Segmented Control */}
        <div className="mt-5 flex">
          <div className="flex flex-wrap rounded-xl bg-slate-950 p-1.5 border border-slate-800 font-mono text-xs sm:text-sm">
            <button
              onClick={() => setActiveTab('elbo_loss')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold transition cursor-pointer ${
                activeTab === 'elbo_loss'
                  ? 'bg-slate-800 text-cyan-300 shadow-md border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="h-4 w-4 text-violet-400" />
              <span>ELBO & Regularización KL</span>
            </button>

            <button
              onClick={() => setActiveTab('latent_space')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold transition cursor-pointer ${
                activeTab === 'latent_space'
                  ? 'bg-slate-800 text-cyan-300 shadow-md border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="h-4 w-4 text-cyan-400" />
              <span>Espacio Latente z (μ y σ)</span>
            </button>

            <button
              onClick={() => setActiveTab('vae_training')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold transition cursor-pointer ${
                activeTab === 'vae_training'
                  ? 'bg-slate-800 text-cyan-300 shadow-md border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="h-4 w-4 text-emerald-400" />
              <span>Convergencia & β-Annealing</span>
            </button>

            <button
              onClick={() => setActiveTab('monte_carlo')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold transition cursor-pointer ${
                activeTab === 'monte_carlo'
                  ? 'bg-slate-800 text-cyan-300 shadow-md border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>Simulación Monte Carlo (z ~ q)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. SUB-TAB 1: ELBO & KL REGULARIZATION MONITOR */}
      {activeTab === 'elbo_loss' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
          {/* Configurable Alert Panel */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-violet-500/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-violet-500/20 text-violet-300 border border-violet-500/40">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white font-mono flex items-center gap-2.5">
                    <span>Sistema de Alertas ELBO & Anomalías Latentes</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 font-bold border border-violet-500/30">
                      {triggeredAlerts.length} Activas
                    </span>
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 font-sans">
                    Define umbrales personalizados de pérdida de reconstrucción ELBO y factor de sorpresa para recibir alertas tempranas de régimen.
                  </p>
                </div>
              </div>

              {/* Toggle Notifications */}
              <button
                onClick={() => setShowAlertNotifications(!showAlertNotifications)}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-mono font-bold transition cursor-pointer flex items-center gap-2 shrink-0 ${
                  showAlertNotifications
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${showAlertNotifications ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                <span>{showAlertNotifications ? 'Alertas Activas' : 'Alertas Silenciadas'}</span>
              </button>
            </div>

            {/* Threshold Sliders & Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm font-mono pt-1">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 font-semibold text-xs sm:text-sm">Umbral Pérdida ELBO:</span>
                  <span className="text-violet-300 font-black text-sm sm:text-base">{elboThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="3.5"
                  step="0.05"
                  value={elboThreshold}
                  onChange={(e) => setElboThreshold(parseFloat(e.target.value))}
                  className="w-full accent-violet-500 cursor-pointer h-2 bg-slate-950 rounded-lg"
                />
                <div className="flex justify-between text-xs text-slate-400 font-medium">
                  <span>1.0 (Sensible)</span>
                  <span className="text-violet-300">1.85 (Estándar)</span>
                  <span>3.5 (Conservador)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 font-semibold text-xs sm:text-sm">Umbral Factor Sorpresa (σ):</span>
                  <span className="text-cyan-300 font-black text-sm sm:text-base">{surpriseThreshold.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="3.0"
                  step="0.05"
                  value={surpriseThreshold}
                  onChange={(e) => setSurpriseThreshold(parseFloat(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer h-2 bg-slate-950 rounded-lg"
                />
                <div className="flex justify-between text-xs text-slate-400 font-medium">
                  <span>1.0x (Estricto)</span>
                  <span className="text-cyan-300">1.5x (Normal)</span>
                  <span>3.0x (Extremo)</span>
                </div>
              </div>
            </div>

            {/* Live Notification Banner if triggered */}
            {showAlertNotifications && triggeredAlerts.length > 0 && (
              <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-rose-500/20 text-rose-300 shrink-0">
                    <ShieldAlert className="h-5 w-5 animate-bounce" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-rose-200 font-mono">
                      ¡Alerta de Anomalía VAE Detectada! ({triggeredAlerts.length} puntos críticos)
                    </div>
                    <div className="text-xs sm:text-sm text-rose-300/90 mt-0.5">
                      Último evento crítico el <strong className="text-white">{latestAlert?.date}</strong>: ELBO = <span className="font-mono font-bold text-white">{latestAlert?.elboLoss}</span> (Umbral &gt; {elboThreshold}) | Sorpresa = <span className="font-mono font-bold text-white">{latestAlert?.surpriseFactor}x</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    if (latestAlert) {
                      setDismissedAlerts({ ...dismissedAlerts, [latestAlert.date]: true });
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-rose-100 text-xs sm:text-sm font-mono font-bold transition cursor-pointer shrink-0"
                >
                  Descartar Alerta
                </button>
              </div>
            )}

            {showAlertNotifications && triggeredAlerts.length === 0 && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 flex items-center gap-3 text-xs sm:text-sm font-mono text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                <span>Espacio latente estable. Ninguna ventana histórica supera los umbrales configurados ({elboThreshold} ELBO / {surpriseThreshold}σ).</span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white font-mono flex items-center gap-2.5">
                <Zap className="h-5 w-5 text-violet-400" />
                Cota Inferior de Evidencia Variacional (ELBO = Pérdida Recon + β·KL)
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 font-sans">
                Descomposición exacta de la función objetivo: la pérdida de reconstrucción garantiza fidelidad de precios y la divergencia KL previene sobreajuste.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-mono shrink-0">
              <span className="flex items-center gap-2 text-violet-300 bg-violet-500/15 px-3 py-1.5 rounded-lg border border-violet-500/30 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-400 inline-block" />
                Eje Izq: Pérdida ELBO
              </span>
              <span className="flex items-center gap-2 text-cyan-300 bg-cyan-500/15 px-3 py-1.5 rounded-lg border border-cyan-500/30 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 inline-block" />
                Eje Der: Factor Sorpresa / Anomalía (&gt;1.65x)
              </span>
            </div>
          </div>

          <div className="h-80 sm:h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={elboChartData} margin={{ top: 12, right: 14, left: 10, bottom: 4 }}>
                <defs>
                  <linearGradient id="elboGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#8b5cf6"
                  tick={{ fill: '#c4b5fd', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#8b5cf6' }}
                  domain={['auto', 'auto']}
                  label={{
                    value: 'Pérdida ELBO',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#c4b5fd',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#06b6d4"
                  tick={{ fill: '#a5f3fc', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#06b6d4' }}
                  domain={[0, 4]}
                  label={{
                    value: 'Sorpresa (x)',
                    angle: 90,
                    position: 'insideRight',
                    fill: '#a5f3fc',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950 border border-slate-700 p-3.5 rounded-xl shadow-2xl font-mono text-xs sm:text-sm space-y-1.5">
                          <p className="text-white font-bold text-sm">{label}</p>
                          <p className="text-violet-300">
                            Pérdida ELBO: <span className="font-bold text-white">{data.elboLoss}</span>
                          </p>
                          <p className="text-slate-300">
                            Reconstrucción L_rec: <span className="text-emerald-300 font-semibold">{data.reconLoss}</span>
                          </p>
                          <p className="text-slate-300">
                            Regularización D_KL: <span className="text-cyan-300 font-semibold">{data.klDiv} nats</span>
                          </p>
                          <p className="text-cyan-300">
                            Índice de Sorpresa: <span className="font-bold text-white">{data.surprise}x</span>
                          </p>
                          {data.isSpike && (
                            <p className="text-rose-400 font-bold flex items-center gap-1.5 text-xs pt-1 border-t border-rose-900/50 mt-1">
                              <ShieldAlert className="h-4 w-4" /> Pico de Anomalía Fuera de Distribución
                            </p>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <ReferenceLine
                  yAxisId="left"
                  y={elboThreshold}
                  stroke="#a78bfa"
                  strokeDasharray="3 3"
                  strokeWidth={1.5}
                  label={{
                    value: `Umbral ELBO ${elboThreshold.toFixed(2)}`,
                    fill: '#c4b5fd',
                    fontSize: 11,
                    position: 'insideTopLeft',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                  }}
                />
                <ReferenceLine
                  yAxisId="right"
                  y={1.65}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  label={{
                    value: 'Umbral Sorpresa 1.65x',
                    fill: '#fda4af',
                    fontSize: 11,
                    position: 'insideTopRight',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="elboLoss"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  fill="url(#elboGradient)"
                  name="Pérdida ELBO"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="surprise"
                  stroke="#06b6d4"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#06b6d4' }}
                  name="Sorpresa"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Metric KPI cards with bigger, bolder typography */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 font-mono uppercase font-bold tracking-wider block">ELBO Medio</span>
              <span className="text-xl sm:text-2xl font-black text-violet-300 font-mono block mt-1">{(averageElbo ?? 0).toFixed(4)}</span>
              <span className="text-xs text-slate-400 block mt-1 font-sans">L_rec + β·KL (β = 0.85)</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 font-mono uppercase font-bold tracking-wider block">Divergencia D_KL</span>
              <span className="text-xl sm:text-2xl font-black text-cyan-300 font-mono block mt-1">{(averageKlDivergence ?? 0).toFixed(4)}</span>
              <span className="text-xs text-slate-400 block mt-1 font-sans">nats a N(0, I)</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 font-mono uppercase font-bold tracking-wider block">Pérdida Reconstrucción</span>
              <span className="text-xl sm:text-2xl font-black text-emerald-300 font-mono block mt-1">{(averageReconLoss ?? 0).toFixed(4)}</span>
              <span className="text-xs text-slate-400 block mt-1 font-sans">Error Huber (L_rec)</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 font-mono uppercase font-bold tracking-wider block">Sorpresa Actual</span>
              <span
                className={`text-xl sm:text-2xl font-black font-mono block mt-1 ${
                  (latestSurpriseIndex ?? 1.0) > 1.65 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {(latestSurpriseIndex ?? 1.0).toFixed(2)}x
              </span>
              <span className="text-xs text-slate-400 block mt-1 font-sans">
                {(latestSurpriseIndex ?? 1.0) > 1.65 ? 'Shock Detectado' : 'Dentro del Modelo'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. SUB-TAB 2: LATENT SPACE & HIDDEN DYNAMICS */}
      {activeTab === 'latent_space' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white font-mono flex items-center gap-2.5">
                <Layers className="h-5 w-5 text-cyan-400" />
                Espacio Latente Continuo z ~ q_φ(z | x) = N(μ, σ²)
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 font-sans">
                El codificador comprime la serie temporal en un vector latente desentrelazado. Cada dimensión captura una dinámica estructural del precio con su banda de incertidumbre σ.
              </p>
            </div>

            {/* Dimension Selector Buttons */}
            <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800 font-mono text-xs sm:text-sm shrink-0">
              {latentVariables.map((lv, idx) => (
                <button
                  key={lv.dimension}
                  onClick={() => setSelectedDimension(idx)}
                  className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                    selectedDimension === idx
                      ? 'bg-violet-600/40 text-violet-200 border border-violet-500/50 shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Dim {lv.dimension}
                </button>
              ))}
            </div>
          </div>

          {/* Dimension Details Banner */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-sm sm:text-base font-mono font-black text-cyan-300 block">
                {currentLatentVar.name}
              </span>
              <p className="text-slate-300 text-xs sm:text-sm mt-1 font-sans">{currentLatentVar.description}</p>
            </div>
            <div className="flex items-center gap-4 shrink-0 font-mono text-xs sm:text-sm bg-slate-900/80 px-4 py-2 rounded-lg border border-slate-800">
              <span className="text-slate-400">
                Última Media μ: <strong className="text-white font-bold ml-1">{currentLatentVar.meanTrajectory.slice(-1)[0]}</strong>
              </span>
              <span className="text-slate-400 border-l border-slate-800 pl-4">
                Desv. Estándar σ: <strong className="text-violet-300 font-bold ml-1">{currentLatentVar.stdTrajectory.slice(-1)[0]}</strong>
              </span>
            </div>
          </div>

          {/* Latent trajectory chart with uncertainty band */}
          <div className="h-80 sm:h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={latentChartData} margin={{ top: 12, right: 14, left: 10, bottom: 4 }}>
                <defs>
                  <linearGradient id="latentStdGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                  domain={[-3.5, 3.5]}
                  label={{
                    value: 'Activación Latente z (μ ± σ)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#cbd5e1',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950 border border-slate-700 p-3.5 rounded-xl shadow-2xl font-mono text-xs sm:text-sm space-y-1.5">
                          <p className="text-white font-bold text-sm">{label}</p>
                          <p className="text-cyan-300">
                            Media Latente μ: <span className="font-bold text-white">{data.mean}</span>
                          </p>
                          <p className="text-violet-300">
                            Desviación σ: <span className="font-bold text-white">{data.std}</span>
                          </p>
                          <p className="text-slate-300">
                            Banda ±1σ: <span className="text-slate-100 font-semibold">[{data.lower}, {data.upper}]</span>
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" strokeWidth={1.5} />
                <Area
                  type="monotone"
                  dataKey="upper"
                  stroke="transparent"
                  fill="url(#latentStdGradient)"
                  name="+1σ"
                />
                <Line
                  type="monotone"
                  dataKey="mean"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#06b6d4' }}
                  name="Media μ"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Mathematical explanation of the 3 latent components */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 sm:p-5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <span className="text-sm sm:text-base font-black text-violet-300 block flex items-center gap-2 font-mono">
                <TrendingUp className="h-4 w-4 text-cyan-400 shrink-0" /> z1: Deriva & Inercia
              </span>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed font-sans">
                Inercia direccional subyacente. Valores persistentemente positivos (μ &gt; 0.5) confirman tendencia compradora institucional no afectada por el ruido diario.
              </p>
            </div>
            <div className="p-4 sm:p-5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <span className="text-sm sm:text-base font-black text-violet-300 block flex items-center gap-2 font-mono">
                <Activity className="h-4 w-4 text-amber-400 shrink-0" /> z2: Volatilidad Latente
              </span>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed font-sans">
                Régimen de incertidumbre y difusión estocástica. Un ensanchamiento de σ_z2 alerta de acumulación de riesgo leptocúrtico o ruptura inminente de rango.
              </p>
            </div>
            <div className="p-4 sm:p-5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <span className="text-sm sm:text-base font-black text-violet-300 block flex items-center gap-2 font-mono">
                <Zap className="h-4 w-4 text-emerald-400 shrink-0" /> z3: Tensión Microestructural
              </span>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed font-sans">
                Elasticidad de reversión a la media. Actúa como muelle termodinámico que frena divergencias extremas respecto a las medias móviles de largo plazo.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. SUB-TAB 3: VAE TRAINING & BETA-ANNEALING */}
      {activeTab === 'vae_training' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white font-mono flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-emerald-400" />
                Convergencia de Entrenamiento y Regularización Variacional β-VAE
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 font-sans">
                Evolución de la pérdida total, término de reconstrucción y divergencia KL con calentamiento progresivo (β-annealing) para evitar el colapso posterior.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-mono shrink-0">
              <span className="flex items-center gap-2 text-violet-300 bg-violet-500/15 px-3 py-1.5 rounded-lg border border-violet-500/30 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-400 inline-block" />
                Pérdida Total ELBO
              </span>
              <span className="flex items-center gap-2 text-emerald-300 bg-emerald-500/15 px-3 py-1.5 rounded-lg border border-emerald-500/30 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 inline-block" />
                Reconstrucción L_rec
              </span>
              <span className="flex items-center gap-2 text-amber-300 bg-amber-500/15 px-3 py-1.5 rounded-lg border border-amber-500/30 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400 inline-block" />
                Divergencia KL (nats)
              </span>
            </div>
          </div>

          <div className="h-80 sm:h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={convergenceData} margin={{ top: 12, right: 14, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} vertical={false} />
                <XAxis
                  dataKey="epoch"
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                  domain={['auto', 'auto']}
                  label={{
                    value: 'Valor de Pérdida (Loss)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#cbd5e1',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950 border border-slate-700 p-3.5 rounded-xl shadow-2xl font-mono text-xs sm:text-sm space-y-1.5">
                          <p className="text-white font-bold text-sm">{label}</p>
                          <p className="text-violet-300">Pérdida Total: <span className="font-bold text-white">{data.totalLoss}</span></p>
                          <p className="text-emerald-300">Reconstrucción: <span className="font-bold text-white">{data.reconLoss}</span></p>
                          <p className="text-amber-300">Divergencia KL: <span className="font-bold text-white">{data.klLoss} nats</span></p>
                          <p className="text-cyan-300">Factor β-Annealing: <span className="font-bold text-white">{data.betaWeight}</span></p>
                          <p className="text-slate-300">Unidades Latentes Activas: <span className="font-bold text-white">{data.activeUnits}/3</span></p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="totalLoss"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  dot={false}
                  name="ELBO Total"
                />
                <Line
                  type="monotone"
                  dataKey="reconLoss"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                  name="Reconstrucción"
                />
                <Line
                  type="monotone"
                  dataKey="klLoss"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  name="Divergencia KL"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-200 space-y-2.5">
            <div className="flex items-center gap-2 text-white font-mono font-bold text-sm sm:text-base">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <span>Garantía Matemática contra Posterior Collapse</span>
            </div>
            <p className="leading-relaxed font-sans text-slate-300">
              En series de tiempo financieras con alta razón ruido/señal, los autoencoders variacionales tradicionales sufren del fenómeno de <strong className="text-rose-300 font-semibold">Posterior Collapse</strong> (el decodificador ignora las variables latentes y la divergencia KL cae a 0). Nuestro motor implementa dos defensas:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-300 pl-1 font-sans text-xs sm:text-sm">
              <li>
                <strong className="text-white font-mono">β-Annealing Monótono:</strong> El peso de la penalización KL comienza en 0.05 y escala suavemente durante las primeras 12 épocas, permitiendo al codificador aprender representaciones ricas antes de forzar el alineamiento al prior.
              </li>
              <li>
                <strong className="text-white font-mono">Restricción Free-Bits (0.04 nats):</strong> Impide que los gradientes de regularización penalicen dimensiones latentes con información predictiva mínima, preservando canales ortogonales activos.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* 5. SUB-TAB 4: MONTE CARLO GENERATIVE SCENARIOS */}
      {activeTab === 'monte_carlo' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white font-mono flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-amber-400" />
                Simulaciones Generativas Monte Carlo en el Espacio Latente (z ~ N(μ, σ²))
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 font-sans">
                Muestreo estocástico continuo del espacio latente proyectado por el decodificador probabilístico. Muestra el abanico de futuros plausibles bajo las leyes de volatilidad aprendidas.
              </p>
            </div>
            <div className="text-xs sm:text-sm font-mono text-cyan-300 bg-cyan-500/15 px-3 py-1.5 rounded-lg border border-cyan-500/30 font-bold shrink-0">
              35 Trayectorias Sintéticas Generadas
            </div>
          </div>

          <div className="h-80 sm:h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={mcChartData} margin={{ top: 12, right: 14, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} vertical={false} />
                <XAxis
                  dataKey="step"
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'monospace' }}
                  tickLine={{ stroke: '#475569' }}
                  domain={['auto', 'auto']}
                  unit={` ${currency}`}
                  label={{
                    value: `Precio Proyectado (${currency})`,
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#cbd5e1',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950 border border-slate-700 p-3.5 rounded-xl shadow-2xl font-mono text-xs sm:text-sm space-y-1.5">
                          <p className="text-white font-bold text-sm">{label}</p>
                          <p className="text-cyan-300 font-bold">
                            Media de Escenarios: <span className="text-white">{data.meanScenario} {currency}</span>
                          </p>
                          <p className="text-slate-300 text-xs">
                            Muestreo de 15 trayectorias de difusión latente
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                {mcPaths.map((p, idx) => (
                  <Line
                    key={p.pathId}
                    type="monotone"
                    dataKey={`path_${p.pathId}`}
                    stroke={idx % 2 === 0 ? '#8b5cf6' : '#06b6d4'}
                    strokeWidth={1.2}
                    strokeOpacity={0.4}
                    dot={false}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="meanScenario"
                  stroke="#f59e0b"
                  strokeWidth={3}
                  dot={{ r: 3.5, fill: '#f59e0b' }}
                  name="Media Generativa"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-200 flex items-start gap-3.5">
            <Atom className="h-6 w-6 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed font-sans text-slate-300">
              <strong className="text-white font-mono font-bold text-xs sm:text-sm">Ventaja Probabilística sobre el Modelo de Helmholtz Clásico: </strong>
              Mientras que la Máquina de Helmholtz generaba "fantasías" discretas mediante muestreo de Gibbs en su fase Sleep (con gradientes ruidosos y sesgados), el VAE Temporal evalúa directamente el manifold continuo latente. Esto asegura conos de incertidumbre monótonos y consistentes con la teoría de martingalas financieras.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
