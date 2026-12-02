import React, { useState } from 'react';
import {
  AIModelSynthesis,
  ForecastResult,
  PracticalTradingPlaybook,
  TacticalWeights,
} from '../types';
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  Target,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Scale,
  Compass,
  BrainCircuit,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  ShieldCheck,
  Zap,
  Award,
  Activity,
  Info,
  Sliders,
  Check,
  FileDown,
} from 'lucide-react';
import { formatCurrency } from '../lib/indicators';
import { computeOptimalTacticalWeights } from '../lib/recursiveOptimizer';
import { buildDeterministicAISynthesis } from '../lib/aiSynthesis';
import { downloadInstitutionalStockPDF } from '../lib/pdfReportGenerator';
import { calculateTurtleMetrics } from '../lib/turtleEngine';

interface AIModelSynthesisViewProps {
  synthesis: AIModelSynthesis;
  forecast: ForecastResult;
  onUpdateSynthesis?: (newSynthesis: AIModelSynthesis) => void;
}

export const AIModelSynthesisView: React.FC<AIModelSynthesisViewProps> = ({
  synthesis,
  forecast,
  onUpdateSynthesis,
}) => {
  const [activeTab, setActiveTab] = useState<'playbook' | 'model_comparison' | 'scenarios'>('playbook');
  const [riskProfile, setRiskProfile] = useState<'conservative' | 'moderate' | 'aggressive'>('moderate');
  const [isUpdating, setIsUpdating] = useState(false);
  const [currentSynthesis, setCurrentSynthesis] = useState<AIModelSynthesis>(synthesis);
  const [turtleCapital, setTurtleCapital] = useState<number>(10000);
  const [turtleRiskPct, setTurtleRiskPct] = useState<number>(1.0);

  // Sync if prop updates
  React.useEffect(() => {
    setCurrentSynthesis(synthesis);
  }, [synthesis]);

  const playbook = currentSynthesis?.operationalPlaybook;
  if (!playbook) return null;
  const currency = forecast.quote?.currency || 'USD';
  const lastClose =
    forecast.quote.currentPrice ||
    (forecast.quote as any).price ||
    (forecast.testWindow?.actuals && forecast.testWindow.actuals[forecast.testWindow.actuals.length - 1]) ||
    100;

  // Real-time Turtle Metrics (Dennis & Eckhardt rules)
  const turtle = React.useMemo(() => {
    return calculateTurtleMetrics(
      forecast.quote.history || [],
      turtleCapital,
      turtleRiskPct,
      forecast.fractal?.hurstExponent,
      forecast.quantumRegimes
    );
  }, [forecast.quote.history, turtleCapital, turtleRiskPct, forecast.fractal?.hurstExponent, forecast.quantumRegimes]);

  // Recalibrate with custom risk profile via API
  const handleRecalibrate = async (profile: 'conservative' | 'moderate' | 'aggressive') => {
    const prevProfile = riskProfile;
    setRiskProfile(profile);
    setIsUpdating(true);
    try {
      const vaeMetrics = forecast.metrics.vae || forecast.metrics.helmholtz;
      const vaeDiag = forecast.temporalVaeDiagnostics || forecast.helmholtzDiagnostics;
      const synthesisInput = {
        symbol: forecast.symbol,
        quote: forecast.quote,
        lastClose,
        horizon: forecast.futureWindow.dates.length,
        llmMetrics: forecast.metrics.llm,
        hqmmMetrics: forecast.metrics.hqmm,
        helmholtzMetrics: vaeMetrics,
        winner: forecast.metrics.winner,
        pctImprovement: forecast.metrics.percentageImprovement,
        llmTestPredictions: forecast.testWindow.llmPredictions,
        hqmmTestPredictions: forecast.testWindow.hqmmPredictions,
        helmholtzTestPredictions: forecast.testWindow.vaePredictions || forecast.testWindow.helmholtzPredictions,
        testPrices: forecast.testWindow.actuals,
        llmFuturePredictions: forecast.futureWindow.llmPredictions,
        llmFutureLower: forecast.futureWindow.llmLower,
        llmFutureUpper: forecast.futureWindow.llmUpper,
        hqmmFuturePredictions: forecast.futureWindow.hqmmPredictions,
        hqmmFutureLower: forecast.futureWindow.hqmmLower,
        hqmmFutureUpper: forecast.futureWindow.hqmmUpper,
        helmholtzFuturePredictions: forecast.futureWindow.vaePredictions || forecast.futureWindow.helmholtzPredictions,
        helmholtzFutureLower: forecast.futureWindow.vaeLower || forecast.futureWindow.helmholtzLower,
        helmholtzFutureUpper: forecast.futureWindow.vaeUpper || forecast.futureWindow.helmholtzUpper,
        ensembleFuturePredictions: forecast.futureWindow.ensemblePredictions,
        ensembleWeights: (forecast.metrics.ensembleWeightLLM !== undefined && forecast.metrics.ensembleWeightHQMM !== undefined)
          ? {
              llm: forecast.metrics.ensembleWeightLLM,
              hqmm: forecast.metrics.ensembleWeightHQMM,
              vae: forecast.metrics.ensembleWeightVAE ?? forecast.metrics.ensembleWeightHelmholtz ?? 0.2,
            }
          : undefined,
        freeEnergy: vaeDiag?.averageElbo ?? vaeDiag?.averageFreeEnergy,
        surpriseFactor: vaeDiag?.latestSurpriseIndex,
        thermodynamicRegime: vaeDiag?.latentRegime ?? vaeDiag?.thermodynamicRegime,
        fractal: forecast.fractal,
        quantumRegimes: forecast.quantumRegimes,
        turtleMetrics: forecast.turtleMetrics,
        tacticalWeights: currentSynthesis.operationalPlaybook?.tacticalWeights || forecast.tacticalWeights,
      };

      const res = await fetch('/api/stocks/ai-synthesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ synthesisInput, riskProfile: profile }),
      });

      if (res.ok) {
        const data: AIModelSynthesis = await res.json();
        setCurrentSynthesis(data);
        if (onUpdateSynthesis) onUpdateSynthesis(data);
      } else {
        setRiskProfile(prevProfile);
      }
    } catch (err) {
      setRiskProfile(prevProfile);
      console.warn('Could not recalibrate AI synthesis:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCalibrateTacticalWeights = () => {
    setIsUpdating(true);
    try {
      const optimalWeights = computeOptimalTacticalWeights(forecast.quote, forecast, null);
      const updated = buildDeterministicAISynthesis({
        symbol: forecast.quote.symbol,
        quote: forecast.quote,
        lastClose,
        horizon: forecast.futureWindow?.dates?.length || 14,
        llmMetrics: forecast.metrics.llm,
        hqmmMetrics: forecast.metrics.hqmm,
        helmholtzMetrics: forecast.metrics.vae || forecast.metrics.helmholtz,
        winner: forecast.metrics.winner,
        pctImprovement: forecast.metrics.percentageImprovement,
        llmTestPredictions: forecast.testWindow?.llmPredictions || [],
        hqmmTestPredictions: forecast.testWindow?.hqmmPredictions || [],
        helmholtzTestPredictions: forecast.testWindow?.vaePredictions || forecast.testWindow?.helmholtzPredictions || [],
        testPrices: forecast.testWindow?.actuals || [],
        llmFuturePredictions: forecast.futureWindow?.llmPredictions || [],
        llmFutureLower: forecast.futureWindow?.llmLower || [],
        llmFutureUpper: forecast.futureWindow?.llmUpper || [],
        hqmmFuturePredictions: forecast.futureWindow?.hqmmPredictions || [],
        hqmmFutureLower: forecast.futureWindow?.hqmmLower || [],
        hqmmFutureUpper: forecast.futureWindow?.hqmmUpper || [],
        helmholtzFuturePredictions: forecast.futureWindow?.vaePredictions || forecast.futureWindow?.helmholtzPredictions || [],
        ensembleFuturePredictions: forecast.futureWindow?.ensemblePredictions || [],
        ensembleWeights: (forecast.metrics.ensembleWeightLLM !== undefined && forecast.metrics.ensembleWeightHQMM !== undefined)
          ? {
              llm: forecast.metrics.ensembleWeightLLM,
              hqmm: forecast.metrics.ensembleWeightHQMM,
              vae: forecast.metrics.ensembleWeightVAE ?? forecast.metrics.ensembleWeightHelmholtz ?? 0.2,
            }
          : undefined,
        fractal: forecast.fractal,
        quantumRegimes: forecast.quantumRegimes || [],
        tacticalWeights: optimalWeights,
      });
      setCurrentSynthesis(updated);
      if (onUpdateSynthesis) onUpdateSynthesis(updated);
    } catch (err) {
      console.error('Error calibrating tactical weights:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResetTacticalWeights = () => {
    setIsUpdating(true);
    try {
      const baseWeights: TacticalWeights = {
        weightTimeLLM: 0.50,
        weightQuantumHQMM: 0.50,
        weightFractalHurst: 1.00,
        weightTechnicalMomentum: 1.00,
        entropyThreshold: 0.65,
        bullishConvictionThreshold: 0.012,
        bearishDefenseThreshold: -0.010,
        isCalibrated: false,
        calibrationReason: 'Ponderación equilibrada estándar (50% Time-LLM, 50% HQMM).',
      };
      const updated = buildDeterministicAISynthesis({
        symbol: forecast.quote.symbol,
        quote: forecast.quote,
        lastClose,
        horizon: forecast.futureWindow?.dates?.length || 14,
        llmMetrics: forecast.metrics.llm,
        hqmmMetrics: forecast.metrics.hqmm,
        helmholtzMetrics: forecast.metrics.vae || forecast.metrics.helmholtz,
        winner: forecast.metrics.winner,
        pctImprovement: forecast.metrics.percentageImprovement,
        llmTestPredictions: forecast.testWindow?.llmPredictions || [],
        hqmmTestPredictions: forecast.testWindow?.hqmmPredictions || [],
        helmholtzTestPredictions: forecast.testWindow?.vaePredictions || forecast.testWindow?.helmholtzPredictions || [],
        testPrices: forecast.testWindow?.actuals || [],
        llmFuturePredictions: forecast.futureWindow?.llmPredictions || [],
        llmFutureLower: forecast.futureWindow?.llmLower || [],
        llmFutureUpper: forecast.futureWindow?.llmUpper || [],
        hqmmFuturePredictions: forecast.futureWindow?.hqmmPredictions || [],
        hqmmFutureLower: forecast.futureWindow?.hqmmLower || [],
        hqmmFutureUpper: forecast.futureWindow?.hqmmUpper || [],
        helmholtzFuturePredictions: forecast.futureWindow?.vaePredictions || forecast.futureWindow?.helmholtzPredictions || [],
        ensembleFuturePredictions: forecast.futureWindow?.ensemblePredictions || [],
        ensembleWeights: (forecast.metrics.ensembleWeightLLM !== undefined && forecast.metrics.ensembleWeightHQMM !== undefined)
          ? {
              llm: forecast.metrics.ensembleWeightLLM,
              hqmm: forecast.metrics.ensembleWeightHQMM,
              vae: forecast.metrics.ensembleWeightVAE ?? forecast.metrics.ensembleWeightHelmholtz ?? 0.2,
            }
          : undefined,
        fractal: forecast.fractal,
        quantumRegimes: forecast.quantumRegimes || [],
        tacticalWeights: baseWeights,
      });
      setCurrentSynthesis(updated);
      if (onUpdateSynthesis) onUpdateSynthesis(updated);
    } catch (err) {
      console.error('Error resetting tactical weights:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  // Signal color & badge configuration
  const getSignalBadge = (signalType: PracticalTradingPlaybook['actionSignalType']) => {
    switch (signalType) {
      case 'bullish':
        return {
          bg: 'bg-emerald-950/30 border-emerald-500/40 text-emerald-400',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          icon: <TrendingUp className="h-6 w-6 text-emerald-400" />,
          dot: 'bg-emerald-400',
        };
      case 'bearish':
        return {
          bg: 'bg-rose-950/30 border-rose-500/40 text-rose-400',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          icon: <TrendingDown className="h-6 w-6 text-rose-400" />,
          dot: 'bg-rose-400',
        };
      case 'reversion':
        return {
          bg: 'bg-amber-950/30 border-amber-500/40 text-amber-400',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          icon: <Compass className="h-6 w-6 text-amber-400" />,
          dot: 'bg-amber-400',
        };
      default:
        return {
          bg: 'bg-slate-900 border-slate-700 text-slate-300',
          badge: 'bg-slate-800 text-slate-300 border-slate-700',
          icon: <Scale className="h-6 w-6 text-slate-400" />,
          dot: 'bg-slate-400',
        };
    }
  };

  const signalBadge = getSignalBadge(playbook.actionSignalType);

  // Return calculations for TP targets
  const calcPct = (target?: number | null) => {
    if (target == null || !lastClose || !isFinite(target) || !isFinite(lastClose)) return '0.0';
    const val = ((target - lastClose) / lastClose) * 100;
    return isFinite(val) ? val.toFixed(1) : '0.0';
  };

  const tp1Pct = calcPct(playbook?.takeProfit1);
  const tp2Pct = calcPct(playbook?.takeProfit2);
  const slPct = calcPct(playbook?.stopLoss);

  // Parse agreement status cleanly
  const rawAgreement = String(currentSynthesis.modelAgreementLevel || '');
  let agreementTitle = 'Divergencia Moderada';
  let agreementDotColor = 'bg-amber-400';
  let agreementBorder = 'border-amber-500/30 bg-amber-950/10 text-amber-300';

  if (/alto|high|elevad/i.test(rawAgreement) && !/conflict|divergen/i.test(rawAgreement)) {
    agreementTitle = 'Alto Consenso';
    agreementDotColor = 'bg-emerald-400';
    agreementBorder = 'border-emerald-500/30 bg-emerald-950/10 text-emerald-300';
  } else if (/conflict|direct conflict|opuesto|incompatib/i.test(rawAgreement)) {
    agreementTitle = 'Conflicto de Modelos';
    agreementDotColor = 'bg-rose-400';
    agreementBorder = 'border-rose-500/30 bg-rose-950/10 text-rose-300';
  }

  // Consensus explanation text
  const consensusExplanation =
    currentSynthesis.consensusReasoning ||
    (rawAgreement.length > 30 ? rawAgreement : '') ||
    (agreementTitle === 'Alto Consenso'
      ? 'Tanto Time-LLM como Quantum HQMM proyectan la misma dirección táctica, consolidando una tesis predictiva de alta convicción.'
      : agreementTitle === 'Conflicto de Modelos'
      ? 'Time-LLM y Quantum HQMM presentan discrepancias en la trayectoria prevista. Se aconseja priorizar el modelo con menor error MSE y ceñir la gestión de riesgo.'
      : 'Existe coincidencia en el sesgo general, aunque con diferencias en la amplitud y velocidad del movimiento proyectado.');

  const latestRegime = forecast.quantumRegimes?.[forecast.quantumRegimes.length - 1];
  const hurst = forecast.fractal?.hurstExponent ?? 0.5;
  const hurstDesc =
    hurst > 0.53
      ? 'Persistente (Tendencia)'
      : hurst < 0.47
      ? 'Anti-persistente (Reversión)'
      : 'Paseo Aleatorio (Browniano)';

  return (
    <section
      id="analisis-multimodelo-seccion"
      className="bg-slate-900/95 border border-slate-800/90 rounded-2xl p-5 sm:p-7 shadow-xl space-y-6"
    >
      {/* 1. Top Header Banner - Full Width, Uncrowded */}
      <div className="space-y-3 pb-5 border-b border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 border border-indigo-500/30 text-cyan-400 shadow-sm shrink-0">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Análisis Multimodelo IA (Gemini) & Conclusiones Operativas
                </h3>
                <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-cyan-300" /> Gemini Quant Engine
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Síntesis cuantitativa del comportamiento predictivo de <strong>Time-LLM</strong> vs{' '}
                <strong>Quantum HQMM</strong> cruzado con la <strong>teoría fractal de Mandelbrot</strong>{' '}
                para derivar un plan de ejecución táctico con gestión de riesgo matemática.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
            <button
              id="btn-download-synthesis-pdf"
              onClick={() => downloadInstitutionalStockPDF(forecast)}
              className="px-3 py-1.5 rounded-lg border border-slate-700/80 bg-slate-800/90 hover:bg-slate-800 text-slate-200 hover:text-white text-xs font-mono font-medium flex items-center gap-1.5 transition cursor-pointer"
              title="Descargar informe bursátil completo en PDF"
            >
              <FileDown className="h-3.5 w-3.5 text-cyan-400" />
              <span>Informe PDF</span>
            </button>

            <button
              onClick={() => handleRecalibrate(riskProfile)}
              disabled={isUpdating}
              className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white text-xs font-mono flex items-center gap-1.5 transition cursor-pointer"
              title="Recalcular síntesis con IA Gemini"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-cyan-400 ${isUpdating ? 'animate-spin' : ''}`} />
              <span>{isUpdating ? 'Recalibrando...' : 'Recalcular'}</span>
            </button>
          </div>
        </div>

        {/* 2. Executive Intelligence Strip (3 High-Impact Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          {/* Card 1: Inter-Model Agreement & Consensus */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-mono mb-2">
                <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  Consenso de Modelos
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1.5 ${agreementBorder}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${agreementDotColor}`} />
                  {agreementTitle}
                </span>
              </div>
              <div className="flex items-baseline gap-2 mb-1.5">
                <span className="text-xl font-bold font-mono text-white">
                  {currentSynthesis.agreementScore}%
                </span>
                <span className="text-xs text-slate-400 font-mono">Convergencia Cuantitativa</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-2.5">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full transition-all duration-500"
                  style={{ width: `${currentSynthesis.agreementScore}%` }}
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug line-clamp-3">
              {consensusExplanation}
            </p>
          </div>

          {/* Card 2: Empirical Backtest Winner & Precision */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-mono mb-2">
                <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  Modelo Ganador (Holdout)
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-cyan-500/30 bg-cyan-950/20 text-cyan-300 flex items-center gap-1">
                  <Award className="h-3 w-3 text-cyan-400" />
                  {forecast.metrics.winner === 'Tie' ? 'Empate' : forecast.metrics.winner}
                </span>
              </div>
              <div className="flex items-baseline gap-2 mb-1.5">
                <span className="text-xl font-bold font-mono text-cyan-300">
                  +{forecast.metrics.percentageImprovement}%
                </span>
                <span className="text-xs text-slate-400 font-mono">Ventaja en Error Cuadrático (MSE)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-slate-900/80 p-2 rounded-lg border border-slate-800/60 mb-2">
                <div>
                  <span className="text-slate-500 block text-[10px]">TIME-LLM</span>
                  <span className="text-slate-200 font-bold">MSE {(forecast.metrics?.llm?.mse ?? 0).toFixed(4)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">QUANTUM HQMM</span>
                  <span className="text-slate-200 font-bold">MSE {(forecast.metrics?.hqmm?.mse ?? 0).toFixed(4)}</span>
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center justify-between font-mono">
              <span>Precisión Direccional:</span>
              <span className="text-slate-200 font-semibold">
                LLM {forecast.metrics?.llm?.directionalAccuracy ?? 50}% vs HQMM {forecast.metrics?.hqmm?.directionalAccuracy ?? 50}%
              </span>
            </div>
          </div>

          {/* Card 3: Fractal & Quantum Physics Calibration */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-mono mb-2">
                <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  Filtro Fractal & Entropía
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-indigo-500/30 bg-indigo-950/20 text-indigo-300 flex items-center gap-1">
                  <Activity className="h-3 w-3 text-indigo-400" />
                  Mandelbrot & Quantum
                </span>
              </div>
              <div className="flex items-baseline gap-2 mb-1.5">
                <span className="text-xl font-bold font-mono text-indigo-300">
                  H = {(hurst ?? 0.5).toFixed(3)}
                </span>
                <span className="text-xs text-slate-400 font-mono">Exponente de Hurst</span>
              </div>
              <div className="text-xs font-medium text-slate-200 mb-2.5">
                {hurstDesc}
              </div>
            </div>
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">Entropía Cuántica S(ρ):</span>
              {(() => {
                const rawEntBits = latestRegime?.vonNeumannEntropy ?? (0.45 * Math.log2(3));
                const entNorm = Number(Math.min(1, Math.max(0, rawEntBits / Math.log2(3))).toFixed(3));
                const entThresh = playbook.tacticalWeights?.entropyThreshold ?? 0.65;
                const isCoherent = entNorm <= entThresh;
                return (
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-200 font-semibold">
                      {rawEntBits.toFixed(3)} bits ({entNorm.toFixed(2)} norm.)
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                        isCoherent
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                      }`}
                      title={
                        isCoherent
                          ? `Entropía normalizada S_norm ≤ ${entThresh}: Régimen de baja dispersión cuántica / estado ordenado.`
                          : `Entropía normalizada S_norm > ${entThresh}: Régimen de superposición estocástica / decoherencia activa.`
                      }
                    >
                      {isCoherent ? 'Coherente' : 'Superposición'}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs & Risk Profile Switcher Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-950/70 p-1.5 sm:p-2 rounded-xl border border-slate-800/80">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-1 lg:pb-0">
          <button
            onClick={() => setActiveTab('playbook')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'playbook'
                ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm border border-slate-700/60'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <Target className="h-3.5 w-3.5 text-cyan-400" />
            <span>Ficha Táctica & Playbook</span>
          </button>
          <button
            onClick={() => setActiveTab('model_comparison')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'model_comparison'
                ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm border border-slate-700/60'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <Scale className="h-3.5 w-3.5 text-indigo-400" />
            <span>Diagnóstico Comparativo</span>
          </button>
          <button
            onClick={() => setActiveTab('scenarios')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'scenarios'
                ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm border border-slate-700/60'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-purple-400" />
            <span>Matriz de Escenarios</span>
          </button>
        </div>

        {/* Risk profile adjuster */}
        <div className="flex items-center gap-2 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
          <span className="text-xs font-mono text-slate-400 flex items-center gap-1 shrink-0">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <span>Perfil:</span>
          </span>
          <div className="flex rounded-lg bg-slate-900/90 p-0.5 border border-slate-800 text-xs font-mono">
            <button
              disabled={isUpdating}
              onClick={() => handleRecalibrate('conservative')}
              className={`px-2.5 py-1 rounded-md transition font-medium cursor-pointer ${
                riskProfile === 'conservative'
                  ? 'bg-slate-800 text-cyan-300 font-bold border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Ajusta Stop Loss ceñido al 1.5% y sizing reducido al 25-30%"
            >
              Conservador
            </button>
            <button
              disabled={isUpdating}
              onClick={() => handleRecalibrate('moderate')}
              className={`px-2.5 py-1 rounded-md transition font-medium cursor-pointer ${
                riskProfile === 'moderate'
                  ? 'bg-slate-800 text-cyan-300 font-bold border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Equilibrio entre distancia de Stop Loss y tamaño de posición"
            >
              Moderado
            </button>
            <button
              disabled={isUpdating}
              onClick={() => handleRecalibrate('aggressive')}
              className={`px-2.5 py-1 rounded-md transition font-medium cursor-pointer ${
                riskProfile === 'aggressive'
                  ? 'bg-slate-800 text-amber-300 font-bold border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Sizing completo al 100% y objetivos de Take Profit extendidos"
            >
              Agresivo
            </button>
          </div>
        </div>
      </div>

      {/* 4. TAB 1: OPERATIONAL PLAYBOOK & TRADING EXECUTION */}
      {activeTab === 'playbook' && (
        <div className="space-y-5">
          {/* Hero Recommendation Card */}
          <div className={`p-5 rounded-2xl border ${signalBadge.bg} flex flex-col md:flex-row md:items-center justify-between gap-5`}>
            <div className="flex items-start gap-4">
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 shadow-sm shrink-0 mt-1">
                {signalBadge.icon}
              </div>
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider font-mono text-slate-400 font-semibold flex flex-wrap items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${signalBadge.dot}`} />
                  <span>RECOMENDACIÓN TÁCTICA UNIFICADA (ESCÁNER · CARTERA · DASHBOARD)</span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    {playbook.actionSignal}
                  </div>
                  {currentSynthesis.geminiOpinion && currentSynthesis.geminiOpinion.source === 'gemini' && (
                    <span
                      title={
                        currentSynthesis.geminiOpinion.agreesWithQuantitative
                          ? 'Gemini AI confirma el mismo sesgo que el motor cuantitativo unificado.'
                          : 'Segunda opinión cualitativa de Gemini AI (no sobrescribe la señal cuantitativa oficial del Escáner/Cartera).'
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${
                        currentSynthesis.geminiOpinion.agreesWithQuantitative
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>
                        Opinión Gemini: {currentSynthesis.geminiOpinion.actionSignal} ({currentSynthesis.geminiOpinion.confidenceScore}%)
                      </span>
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                  <span><strong>Estrategia:</strong> {playbook.strategyType}</span>
                  <span className="text-slate-600">•</span>
                  <span><strong>Horizonte:</strong> {playbook.timeHorizonDays} días de sesión</span>
                  <span className="text-slate-600">•</span>
                  <span
                    title="Ratio Riesgo / Beneficio (Risk/Reward): Por cada 1 unidad monetaria arriesgada hasta el Stop Loss, cuántas unidades de ganancia potencial ofrece el Take Profit 1 base."
                    className="cursor-help border-b border-dotted border-slate-600"
                  >
                    <strong>Ratio R/B:</strong>{' '}
                    <span className="text-cyan-300 font-mono font-bold">{playbook.riskRewardRatio}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex md:flex-col items-center md:items-end justify-between border-t md:border-t-0 border-slate-800/80 pt-3 md:pt-0 gap-1.5 font-mono">
              <div className="text-xs text-slate-400">Puntaje de Confianza IA</div>
              <div className="flex items-center gap-2.5">
                <div className="w-28 h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full"
                    style={{ width: `${playbook.confidenceScore}%` }}
                  />
                </div>
                <span className="text-lg font-bold text-cyan-300">{playbook.confidenceScore}%</span>
              </div>
            </div>
          </div>

          {currentSynthesis.geminiOpinion &&
            currentSynthesis.geminiOpinion.source === 'gemini' &&
            !currentSynthesis.geminiOpinion.agreesWithQuantitative &&
            currentSynthesis.geminiOpinion.divergenceReason && (
              <div className="bg-amber-950/25 border border-amber-500/35 rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-amber-100/90 leading-relaxed">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-mono font-bold text-amber-300 uppercase tracking-wider text-[11px] mb-1">
                    Justificación de discrepancia · Valoración Rápida (Cartera/Escáner) vs. Gemini AI (Dashboard)
                  </div>
                  <p>{currentSynthesis.geminiOpinion.divergenceReason}</p>
                </div>
              </div>
            )}

          {/* Ribbon: Integración del Sistema de Trading de las Tortugas en el Comité IA */}
          <div className="bg-slate-950/90 border border-emerald-500/30 rounded-xl p-3.5 space-y-2 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                  <span>🐢</span> Sistema de Trading de las Tortugas (Dennis &amp; Eckhardt)
                </span>
                <span className="text-xs font-mono text-slate-400 hidden sm:inline">
                  Integración Multidimensional en Comité IA
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-slate-400">Alineación con Comité:</span>
                <span className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
                  turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  {turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                    ? '✓ Ruptura Validada (Consonancia Alcista)'
                    : turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA'
                    ? '⚠ Ruptura Bajista Confirmada'
                    : turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                    ? '🛡 Filtro de Ruido Activo (Evita Whipsaw)'
                    : '⏸ En Canal Donchian'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono pt-1">
              <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-2">
                <span className="text-[10px] text-slate-400 block">Canal Donchian S1 (20d)</span>
                <span className="text-xs font-bold text-slate-200">
                  {turtle.breakoutS1Status === 'LONG_BREAKOUT' ? (
                    <span className="text-emerald-400">Ruptura Alcista (+{turtle.distanceTo20HighPct}%)</span>
                  ) : turtle.breakoutS1Status === 'SHORT_BREAKOUT' ? (
                    <span className="text-rose-400">Ruptura Bajista (-{turtle.distanceTo20LowPct}%)</span>
                  ) : (
                    <span className="text-slate-300">Dentro de Canal (Max: {formatCurrency(turtle.donchian20High, currency)})</span>
                  )}
                </span>
              </div>

              <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-2">
                <span className="text-[10px] text-slate-400 block">Canal Donchian S2 (55d)</span>
                <span className="text-xs font-bold text-slate-200">
                  {turtle.breakoutS2Status === 'LONG_BREAKOUT' ? (
                    <span className="text-emerald-400">Ruptura Mayor (+{turtle.distanceTo55HighPct}%)</span>
                  ) : turtle.breakoutS2Status === 'SHORT_BREAKOUT' ? (
                    <span className="text-rose-400">Ruptura Bajista (-{turtle.distanceTo55LowPct}%)</span>
                  ) : (
                    <span className="text-slate-300">Dentro de Canal (Max: {formatCurrency(turtle.donchian55High, currency)})</span>
                  )}
                </span>
              </div>

              <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-2">
                <span className="text-[10px] text-slate-400 block">Volatilidad N (Wilder ATR20)</span>
                <span className="text-xs font-bold text-cyan-300">
                  N = {formatCurrency(turtle.n, currency)}{' '}
                  <span className="text-[10px] font-normal text-slate-400">({turtle.nPct}% cotización)</span>
                </span>
              </div>

              {(() => {
                const isBearishRibbon = playbook.actionSignalType === 'bearish' ||
                  turtle.breakoutS1Status === 'SHORT_BREAKOUT' ||
                  turtle.breakoutS2Status === 'SHORT_BREAKOUT';
                const ribbonStop = isBearishRibbon ? turtle.initialStopLossShort : turtle.initialStopLossLong;
                return (
                  <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-2">
                    <span className="text-[10px] text-slate-400 block">
                      Stop Loss Turtle ({isBearishRibbon ? '+2N Corto' : '-2N Largo'})
                    </span>
                    <span className="text-xs font-bold text-rose-300">
                      {formatCurrency(ribbonStop, currency)}{' '}
                      <span className="text-[10px] font-normal text-rose-400 font-mono">
                        ({isBearishRibbon ? '+' : '-'}{(turtle.nPct * 2).toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                );
              })()}
            </div>

            <p className="text-[11px] text-slate-300 leading-snug font-sans bg-slate-900/40 p-2 rounded-lg border border-slate-800/60">
              <strong className="text-emerald-400 font-mono">Diagnóstico Táctico Tortuga:</strong> {turtle.hybridReason}
            </p>
          </div>

          {/* Tactical Committee Weights Card (Base vs Calibrated) */}
          <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-4 sm:p-5 space-y-3.5 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
                  <Scale className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold font-mono text-white flex items-center gap-2">
                    Ponderación del Comité Táctico
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                        playbook.tacticalWeights?.isCalibrated
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {playbook.tacticalWeights?.isCalibrated
                        ? 'Auto-Calibrado Recursivamente'
                        : 'Ponderación Base Estándar'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Los pesos que rigen el consenso, sizing y gatillos de la Recomendación Táctica de base.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                {playbook.tacticalWeights?.isCalibrated && (
                  <button
                    disabled={isUpdating}
                    onClick={handleResetTacticalWeights}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 transition cursor-pointer"
                  >
                    Restablecer Base
                  </button>
                )}
                <button
                  disabled={isUpdating}
                  onClick={handleCalibrateTacticalWeights}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 transition cursor-pointer shadow-sm"
                >
                  <Sliders className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Auto-Calibrar Pesos</span>
                </button>
              </div>
            </div>

            {/* Weights Breakdown Grid (6-column responsive) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs font-mono">
              <div className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-2.5">
                <span className="text-[10px] text-slate-400 block mb-0.5">Peso Time-LLM</span>
                <span className="text-base font-bold text-cyan-300">
                  {Math.round((playbook.tacticalWeights?.weightTimeLLM ?? 0.5) * 100)}%
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Direccionalidad</span>
              </div>

              <div className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-2.5">
                <span className="text-[10px] text-slate-400 block mb-0.5">Peso Quantum HQMM</span>
                <span className="text-base font-bold text-indigo-300">
                  {Math.round((playbook.tacticalWeights?.weightQuantumHQMM ?? 0.5) * 100)}%
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Regímenes Markov</span>
              </div>

              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-lg p-2.5 bg-emerald-950/10">
                <span className="text-[10px] text-emerald-400 block mb-0.5 font-bold">Sistema Tortugas</span>
                <span className="text-base font-bold text-emerald-300">
                  {Math.round((playbook.tacticalWeights?.weightTurtleSystem ?? 0.20) * 100)}%
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Donchian &amp; N ATR</span>
              </div>

              <div className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-2.5">
                <span className="text-[10px] text-slate-400 block mb-0.5">Factor Fractal Hurst</span>
                <span className="text-base font-bold text-emerald-400">
                  {(playbook.tacticalWeights?.weightFractalHurst ?? 1.0).toFixed(2)}x
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Memoria Tendencial</span>
              </div>

              <div className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-2.5">
                <span className="text-[10px] text-slate-400 block mb-0.5">Filtro Técnico</span>
                <span className="text-base font-bold text-amber-300">
                  {(playbook.tacticalWeights?.weightTechnicalMomentum ?? 1.0).toFixed(2)}x
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Filtro Momentum</span>
              </div>

              <div className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-2.5">
                <span className="text-[10px] text-slate-400 block mb-0.5">Tope Entropía S(ρ)</span>
                <span className="text-base font-bold text-slate-200">
                  {(playbook.tacticalWeights?.entropyThreshold ?? 0.65).toFixed(2)}
                </span>
                <span className="text-[9px] text-slate-500 block mt-0.5">Tope Sizing</span>
              </div>
            </div>

            {/* Explanation Note */}
            {playbook.tacticalWeights?.calibrationReason && (
              <div className="text-[11px] font-mono text-slate-300 bg-slate-900/50 border border-slate-800/60 rounded-lg p-2.5 flex items-start gap-2">
                <Activity className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
                <span>{playbook.tacticalWeights.calibrationReason}</span>
              </div>
            )}
          </div>

          {/* Pricing Execution Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Entry Zone */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span className="font-mono uppercase font-semibold text-[11px]">Zona de Entrada</span>
                <Compass className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="text-lg font-mono font-bold text-cyan-300">
                {formatCurrency(playbook.entryZone.min, currency)} - {formatCurrency(playbook.entryZone.max, currency)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-1.5">
                Última cotización: <span className="text-slate-200 font-semibold">{formatCurrency(lastClose, currency)}</span>
              </div>
            </div>

            {/* Stop Loss */}
            <div className="bg-slate-950/70 border border-rose-900/40 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-rose-400 mb-1.5">
                <span className="font-mono uppercase font-semibold text-[11px]">Stop Loss Técnico</span>
                <ShieldAlert className="h-4 w-4 text-rose-400" />
              </div>
              <div className="text-lg font-mono font-bold text-rose-300">
                {formatCurrency(playbook.stopLoss, currency)}{' '}
                <span className="text-xs font-normal text-rose-400 font-mono">
                  ({Number(slPct) > 0 ? `+${slPct}` : slPct}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                {playbook.stopLossReason}
              </div>
            </div>

            {/* Take Profit 1 */}
            <div className="bg-slate-950/70 border border-emerald-900/40 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-emerald-400 mb-1.5">
                <span className="font-mono uppercase font-semibold text-[11px]">Take Profit 1 (Base)</span>
                <Target className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-lg font-mono font-bold text-emerald-300">
                {formatCurrency(playbook.takeProfit1, currency)}{' '}
                <span className="text-xs font-normal text-emerald-400 font-mono">
                  ({Number(tp1Pct) > 0 ? `+${tp1Pct}` : tp1Pct}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                Primer umbral de convergencia de beneficios inter-modelo.
              </div>
            </div>

            {/* Take Profit 2 */}
            <div className="bg-slate-950/70 border border-emerald-900/40 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-emerald-400 mb-1.5">
                <span className="font-mono uppercase font-semibold text-[11px]">Take Profit 2 (Extensión)</span>
                <Zap className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="text-lg font-mono font-bold text-cyan-300">
                {formatCurrency(playbook.takeProfit2, currency)}{' '}
                <span className="text-xs font-normal text-cyan-400 font-mono">
                  ({Number(tp2Pct) > 0 ? `+${tp2Pct}` : tp2Pct}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                {playbook.actionSignalType === 'bearish'
                  ? 'Límite fractal inferior / aceleración bajista sostenida.'
                  : 'Límite fractal superior / aceleración de tendencia sostenida.'}
              </div>
            </div>
          </div>

          {/* Capital Sizing & Allocation Strategy */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
                <h4 className="text-xs sm:text-sm font-bold text-slate-200 uppercase tracking-wider font-mono">
                  Gestión de Capital & Dimensionamiento de Posición (Position Sizing)
                </h4>
              </div>
              <span className="px-3 py-1 rounded-lg text-xs font-mono font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                {playbook.positionSizing}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {playbook.sizingReason}
            </p>
            <div className="mt-3.5 pt-3.5 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-400">
              <div className="flex items-center gap-2 font-mono">
                <span className="text-slate-500">Inercia Fractal Hurst:</span>
                <span className="text-slate-200 font-semibold">H = {(hurst ?? 0.5).toFixed(3)}</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-slate-500">Entropía Cuántica:</span>
                <span className="text-slate-200 font-semibold">
                  S_norm = {(
                    playbook.stochasticDivergenceDiagnosis?.currentEntropy ??
                    Math.min(1, Math.max(0, (latestRegime?.vonNeumannEntropy ?? 0.45 * Math.log2(3)) / Math.log2(3)))
                  ).toFixed(3)} ({(latestRegime?.vonNeumannEntropy ?? 0.45 * Math.log2(3)).toFixed(2)} bits)
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-slate-500">Relación Riesgo / Beneficio:</span>
                <span className="text-cyan-300 font-semibold">{playbook.riskRewardRatio}</span>
              </div>
            </div>

            {/* Stochastic Divergence & Entropy Diagnosis */}
            {(() => {
              const diag = playbook.stochasticDivergenceDiagnosis;
              const fallbackEntNorm = Math.min(1, Math.max(0, (latestRegime?.vonNeumannEntropy ?? 0.5 * Math.log2(3)) / Math.log2(3)));
              const currentEntropy = diag?.currentEntropy ?? fallbackEntNorm;
              const cutoff = diag?.entropyThreshold ?? (playbook.tacticalWeights?.entropyThreshold ?? 0.65);
              const isSuper = currentEntropy > cutoff;
              const hasConflict = currentSynthesis.modelAgreementLevel === 'Conflicto de Modelos';

              const badgeColor = hasConflict && isSuper
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : hasConflict
                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                : isSuper
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

              const titleText = diag?.divergenceType ?? (
                hasConflict && isSuper
                  ? 'Divergencia Dual Extrema'
                  : hasConflict
                  ? 'Divergencia Ortogonal de Modelos (Baja Entropía)'
                  : isSuper
                  ? 'Superposición Estocástica Crítica'
                  : 'Convergencia Coherente'
              );

              return (
                <div className="mt-3.5 pt-3.5 border-t border-slate-800/80 bg-slate-900/60 -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 p-3.5 sm:p-4 rounded-b-xl space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Scale className="h-4 w-4 text-purple-400 shrink-0" />
                      <span className="text-xs font-mono font-bold text-slate-200">
                        Diagnóstico de Divergencia &amp; Umbral Estocástico S(ρ):
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${badgeColor}`}>
                      {titleText}
                    </span>
                  </div>

                  <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 text-xs font-mono flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">
                        Entropía Normalizada: <strong className="text-purple-300">{currentEntropy.toFixed(2)}</strong>
                        {latestRegime?.vonNeumannEntropy != null && (
                          <span className="text-slate-500 ml-1">({latestRegime.vonNeumannEntropy.toFixed(2)} bits)</span>
                        )}
                      </span>
                      <span className="text-slate-600">|</span>
                      <span className="text-slate-400">
                        Umbral Crítico S*: <strong className="text-amber-300">{cutoff.toFixed(2)}</strong>
                      </span>
                      <span className="text-slate-600">|</span>
                      <span className="text-slate-400">
                        Margen Cuántico: <strong className={currentEntropy <= cutoff ? 'text-emerald-400' : 'text-rose-400'}>
                          {(currentEntropy - cutoff).toFixed(2)}
                        </strong>
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {currentEntropy <= cutoff ? 'Régimen Ordenado (S_norm ≤ S*)' : 'Régimen de Superposición (S_norm > S*)'}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                    {diag?.contextualInterpretation || (
                      hasConflict
                        ? `Interpretación Cuantitativa de la Divergencia: La entropía normalizada S_norm(ρ) = ${currentEntropy.toFixed(2)} frente al umbral crítico ${cutoff.toFixed(2)} confirma un régimen ordenado sin ruido aleatorio. El desacuerdo entre Time-LLM y HQMM constituye una Divergencia Ortogonal de Modelos (bifurcación estructural en la función de onda predictiva), validando la reducción táctica de exposición al 25-30%.`
                        : `El estado estocástico de entropía normalizada S_norm(ρ) = ${currentEntropy.toFixed(2)} valida estabilidad cuántica dentro de los márgenes de calibración.`
                    )}
                  </p>
                </div>
              );
            })()}

            {/* Subsección Especializada: Dimensionamiento de Posición por Volatilidad N (Sistema de las Tortugas) */}
            <div className="mt-4 pt-4 border-t border-slate-800 space-y-3.5 bg-slate-950/90 -mx-4 sm:-mx-5 p-4 sm:p-5 rounded-b-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold">
                    🐢
                  </div>
                  <div>
                    <h5 className="text-sm sm:text-base font-bold font-mono text-white flex items-center gap-2">
                      Dimensionamiento por Volatilidad N (Regla de Dennis &amp; Eckhardt)
                      <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        1 Unidad = (Capital × {turtleRiskPct}%) / N
                      </span>
                    </h5>
                    <p className="text-xs sm:text-sm text-slate-300">
                      Normalización estocástica: el tamaño de la posición se adapta a la volatilidad real para limitar el riesgo unitario.
                    </p>
                  </div>
                </div>

                {/* Capital & Risk Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs font-mono">
                    <span className="text-xs text-slate-400 pl-1 font-semibold">Capital:</span>
                    {[10000, 25000, 50000, 100000].map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => setTurtleCapital(cap)}
                        className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                          turtleCapital === cap
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cap >= 1000 ? `${cap / 1000}k` : cap}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs font-mono">
                    <span className="text-xs text-slate-400 pl-1 font-semibold">Riesgo:</span>
                    {[0.5, 1.0, 1.5, 2.0].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTurtleRiskPct(r)}
                        className={`px-2 py-1 rounded text-xs font-bold transition cursor-pointer ${
                          turtleRiskPct === r
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {r}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4 Key Volatility Metrics Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm font-mono">
                <div className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-3.5 space-y-1">
                  <span className="text-xs text-slate-400 block font-semibold">Volatilidad N (Wilder ATR20)</span>
                  <span className="text-lg sm:text-xl font-bold text-cyan-300 block">
                    {formatCurrency(turtle.n, currency)}
                  </span>
                  <span className="text-xs text-slate-300 block">
                    {turtle.nPct}% del precio de cotización
                  </span>
                </div>

                <div className="bg-slate-900/90 border border-emerald-500/30 rounded-lg p-3.5 bg-emerald-950/10 space-y-1">
                  <span className="text-xs text-emerald-400 block font-bold">1 Unidad de Posición</span>
                  <span className="text-lg sm:text-xl font-bold text-emerald-300 block">
                    {turtle.suggestedUnitShares} acciones
                  </span>
                  <span className="text-xs text-slate-200 block">
                    Valor: {formatCurrency(turtle.suggestedUnitValue, currency)} (Riesgo: {formatCurrency(turtle.unitRiskAmount, currency)})
                  </span>
                </div>

                {(() => {
                  const isBearishSynthesis = playbook.actionSignalType === 'bearish' ||
                    turtle.breakoutS1Status === 'SHORT_BREAKOUT' ||
                    turtle.breakoutS2Status === 'SHORT_BREAKOUT';
                  const activeStop = isBearishSynthesis ? turtle.initialStopLossShort : turtle.initialStopLossLong;
                  const activeSteps = isBearishSynthesis
                    ? (turtle.pyramidStepsShort && turtle.pyramidStepsShort.length > 0 ? turtle.pyramidStepsShort : turtle.pyramidStepsLong)
                    : turtle.pyramidStepsLong;

                  return (
                    <>
                      <div className="bg-slate-900/90 border border-rose-500/30 rounded-lg p-3.5 bg-rose-950/10 space-y-1">
                        <span className="text-xs text-rose-400 block font-bold">
                          {isBearishSynthesis ? 'Stop Loss 2N Corto (Dennis)' : 'Stop Loss 2N Largo (Dennis)'}
                        </span>
                        <span className="text-lg sm:text-xl font-bold text-rose-300 block">
                          {formatCurrency(activeStop, currency)}
                        </span>
                        <span className="text-xs text-rose-400 block font-semibold">
                          Distancia exacta: {isBearishSynthesis ? '+' : '-'}{(turtle.nPct * 2).toFixed(1)}% ({isBearishSynthesis ? '+2N' : '-2N'})
                        </span>
                      </div>

                      <div className="bg-slate-900/90 border border-indigo-500/30 rounded-lg p-3.5 bg-indigo-950/10 space-y-1">
                        <span className="text-xs text-indigo-400 block font-bold">Límite Unidades Comité</span>
                        <span className="text-lg sm:text-xl font-bold text-indigo-300 block">
                          {playbook.positionSizing.includes('100%') ? 'Hasta 4 Unidades' : playbook.positionSizing.includes('50-70%') ? 'Máx. 2 Unidades' : playbook.positionSizing.includes('25-30%') ? 'Máx. 1 Unidad' : '0 Unidades'}
                        </span>
                        <span className="text-xs text-slate-300 block">
                          {playbook.positionSizing.includes('100%') ? '4% riesgo global máx.' : playbook.positionSizing.includes('50-70%') ? '2% riesgo global máx.' : '1% riesgo defensivo'}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Pyramiding Ladder Table */}
              {(() => {
                const isBearishSynthesis = playbook.actionSignalType === 'bearish' ||
                  turtle.breakoutS1Status === 'SHORT_BREAKOUT' ||
                  turtle.breakoutS2Status === 'SHORT_BREAKOUT';
                const activeSteps = isBearishSynthesis
                  ? (turtle.pyramidStepsShort && turtle.pyramidStepsShort.length > 0 ? turtle.pyramidStepsShort : turtle.pyramidStepsLong)
                  : turtle.pyramidStepsLong;

                return (
                  <div className="bg-slate-900/80 border border-slate-800 rounded-lg overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs sm:text-sm font-mono">
                      <span className="font-bold text-white">
                        {isBearishSynthesis
                          ? 'Escalón de Piramidación en Corto (-0.5N por Unidad)'
                          : 'Escalón de Piramidación de las Tortugas (+0.5N por Unidad)'}
                      </span>
                      <span className="text-xs text-slate-300">
                        {isBearishSynthesis
                          ? 'Stop Loss conjunto desciende a +2N de la última venta en corto'
                          : 'Stop Loss conjunto se sube a 2N de la última compra'}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm font-mono">
                        <thead className="bg-slate-950/80 border-b border-slate-800 text-xs uppercase text-slate-300 font-bold tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">Unidad</th>
                            <th className="py-2.5 px-3">{isBearishSynthesis ? 'Nivel Venta Corto' : 'Nivel de Entrada'}</th>
                            <th className="py-2.5 px-3">Stop Loss Dinámico</th>
                            <th className="py-2.5 px-3">Acciones Unidad</th>
                            <th className="py-2.5 px-3">Coste Acumulado</th>
                            <th className="py-2.5 px-3 text-right">Estado Comité IA</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {activeSteps.map((step, idx) => {
                            const maxAllowed = playbook.positionSizing.includes('100%') ? 4 : playbook.positionSizing.includes('50-70%') ? 2 : playbook.positionSizing.includes('25-30%') ? 1 : 0;
                            const isAuthorized = step.unitNumber <= maxAllowed;
                            const cumulativeShares = step.shares * step.unitNumber;
                            const cumulativeCost = activeSteps
                              .slice(0, step.unitNumber)
                              .reduce((acc, s) => acc + s.cost, 0);

                            return (
                              <tr
                                key={step.unitNumber}
                                className={`transition-colors ${
                                  isAuthorized ? 'bg-slate-900/40 hover:bg-slate-800/40' : 'bg-slate-950/40 opacity-50'
                                }`}
                              >
                                <td className="py-2.5 px-3 font-bold flex items-center gap-1.5 text-white">
                                  <span className={`w-2 h-2 rounded-full ${isAuthorized ? (isBearishSynthesis ? 'bg-rose-400' : 'bg-emerald-400') : 'bg-slate-600'}`} />
                                  <span>Unidad {step.unitNumber}</span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="text-white font-bold">{formatCurrency(step.entryPrice, currency)}</span>
                                  <span className="text-xs text-slate-400 ml-1.5 font-medium">
                                    {idx === 0
                                      ? '(Base)'
                                      : isBearishSynthesis
                                      ? `(-${(idx * 0.5).toFixed(1)}N)`
                                      : `(+${(idx * 0.5).toFixed(1)}N)`}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-rose-300 font-bold">
                                  {formatCurrency(step.stopLossPrice, currency)}
                                </td>
                                <td className="py-2.5 px-3 text-slate-200 font-semibold">
                                  +{step.shares} acc. <span className="text-xs text-slate-400 font-normal">({cumulativeShares} tot.)</span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-200 font-semibold">
                                  {formatCurrency(cumulativeCost, currency)}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  {isAuthorized ? (
                                    <span className={`px-2.5 py-1 rounded text-xs font-bold border ${
                                      isBearishSynthesis
                                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                    }`}>
                                      Habilitada por Régimen
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-1 rounded text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">
                                      Bloqueada por Sizing
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              <div className="text-xs sm:text-sm text-slate-300 bg-slate-900/40 p-3 rounded-lg border border-slate-800/60 leading-relaxed">
                <strong className="text-white">Fundamento Matemático de las Tortugas:</strong> Dennis &amp; Eckhardt diseñaron este sistema para que cada unidad arriesgue exactamente el {turtleRiskPct}% del capital ({formatCurrency(turtle.unitRiskAmount, currency)}), independientemente de la volatilidad del activo.{' '}
                {playbook.actionSignalType === 'bearish'
                  ? 'En fase bajista o cobertura, si la cotización cae a favor de la posición, se añaden unidades cada -0.5N descendiendo el Stop Loss conjunto (+2N), protegiendo beneficios y acotando el riesgo.'
                  : 'Si la cotización avanza a favor, se añaden unidades cada +0.5N elevando el Stop Loss de toda la posición (-2N), protegiendo las ganancias y eliminando el riesgo de ruina.'}
              </div>
            </div>
          </div>

          {/* Validation & Invalidation Criteria Double-Column */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Confirmation Triggers */}
            <div className="bg-emerald-950/15 border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Criterios de Confirmación (Disparadores de Entrada)</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                {playbook.confirmationTriggers.map((trigger, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                    <span className="leading-relaxed">{trigger}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Invalidation Criteria */}
            <div className="bg-rose-950/15 border border-rose-500/30 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Criterios de Invalidación (Salida Anticipada / Cancelación)</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                {playbook.invalidationCriteria.map((criterion, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400 mt-1.5 shrink-0" />
                    <span className="leading-relaxed">{criterion}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. TAB 2: CROSS-MODEL QUALITATIVE & QUANTITATIVE COMPARISON */}
      {activeTab === 'model_comparison' && (
        <div className="space-y-5">
          {/* Executive Summary */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 sm:p-5">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono flex items-center gap-2 mb-2">
              <Compass className="h-4 w-4 text-cyan-400" />
              <span>Resumen Ejecutivo Multimodelo (Gemini Synthesis)</span>
            </h4>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
              {currentSynthesis.executiveSummary}
            </p>
          </div>

          {/* Strengths & Weaknesses Comparison Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Time-LLM Card */}
            <div className="bg-slate-950/60 border border-emerald-500/25 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs font-bold text-slate-200 font-mono">Time-LLM (Red Neuronal)</span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-emerald-300">
                  MSE: {(forecast.metrics?.llm?.mse ?? 0).toFixed(4)} | Acc: {forecast.metrics?.llm?.directionalAccuracy ?? 50}%
                </span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-emerald-400 font-semibold font-mono text-[11px] block mb-1">
                    Fortalezas Demostradas:
                  </span>
                  <p className="text-slate-300 leading-relaxed">{currentSynthesis.llmStrengthsWeaknesses.strengths}</p>
                </div>
                <div className="pt-2 border-t border-slate-800/60">
                  <span className="text-amber-400 font-semibold font-mono text-[11px] block mb-1">
                    Vulnerabilidades / Sesgos:
                  </span>
                  <p className="text-slate-400 leading-relaxed">{currentSynthesis.llmStrengthsWeaknesses.weaknesses}</p>
                </div>
              </div>
            </div>

            {/* Quantum HQMM Card */}
            <div className="bg-slate-950/60 border border-indigo-500/25 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-indigo-400" />
                  <span className="text-xs font-bold text-slate-200 font-mono">Quantum HQMM (Markov Cuántico)</span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-indigo-300">
                  MSE: {(forecast.metrics?.hqmm?.mse ?? 0).toFixed(4)} | Acc: {forecast.metrics?.hqmm?.directionalAccuracy ?? 50}%
                </span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-indigo-400 font-semibold font-mono text-[11px] block mb-1">
                    Fortalezas Demostradas:
                  </span>
                  <p className="text-slate-300 leading-relaxed">{currentSynthesis.hqmmStrengthsWeaknesses.strengths}</p>
                </div>
                <div className="pt-2 border-t border-slate-800/60">
                  <span className="text-amber-400 font-semibold font-mono text-[11px] block mb-1">
                    Vulnerabilidades / Sesgos:
                  </span>
                  <p className="text-slate-400 leading-relaxed">{currentSynthesis.hqmmStrengthsWeaknesses.weaknesses}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Deep Performance & Fractal Cross-Validation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-4 space-y-2">
              <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-cyan-400" />
                <span>Causa Cuantitativa de la Ventaja de Precisión</span>
              </h5>
              <p className="text-xs text-slate-300 leading-relaxed">
                {currentSynthesis.performanceComparisonReasoning}
              </p>
            </div>

            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-4 space-y-2">
              <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <BrainCircuit className="h-3.5 w-3.5 text-indigo-400" />
                <span>Validación Cruzada con Geometría Fractal</span>
              </h5>
              <p className="text-xs text-slate-300 leading-relaxed">
                {currentSynthesis.fractalCrossValidation}
              </p>
            </div>
          </div>

          {/* Stochastic Divergence & Entropy Regime Analysis */}
          <div className="bg-slate-950/60 border border-purple-500/25 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-purple-400" />
                <span className="text-xs font-bold text-slate-200 font-mono uppercase tracking-wider">
                  Validación Estocástica: Entropía S(ρ) vs. Umbral Crítico S* (0.65)
                </span>
              </div>
              <span className="text-[11px] font-mono text-purple-300">
                S_norm(ρ) = {Math.min(1, Math.max(0, (latestRegime?.vonNeumannEntropy ?? 0.45 * Math.log2(3)) / Math.log2(3))).toFixed(3)} ({(latestRegime?.vonNeumannEntropy ?? 0.45 * Math.log2(3)).toFixed(2)} bits) | Umbral S* = {playbook.tacticalWeights?.entropyThreshold ?? 0.65}
              </span>
            </div>
            <div className="text-xs text-slate-300 space-y-2 leading-relaxed">
              <p>
                La comparación cuantitativa de la <strong>Entropía de Von Neumann S(ρ)</strong> frente al <strong>umbral estocástico S* = {playbook.tacticalWeights?.entropyThreshold ?? 0.65}</strong> clasifica el origen de la convergencia o divergencia entre Time-LLM y HQMM:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-800 space-y-1">
                  <div className="font-mono text-emerald-400 font-bold text-[11px]">
                    1. Régimen Ordenado (S ≤ 0.65):
                  </div>
                  <p className="text-[11px] text-slate-400">
                    La matriz cuántica ρ(t) está colapsada en estados puros. Si los modelos discrepan, se valida una <strong>Divergencia Ortogonal de Modelos</strong>: cada algoritmo tiene alta convicción matemática en su horizonte, pero con proyecciones opuestas. No es ruido; es una bifurcación analítica.
                  </p>
                </div>
                <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-800 space-y-1">
                  <div className="font-mono text-amber-400 font-bold text-[11px]">
                    2. Superposición Estocástica (S &gt; 0.65):
                  </div>
                  <p className="text-[11px] text-slate-400">
                    La entropía supera el umbral crítico de decoherencia cuántica. Las amplitudes de probabilidad se dispersan entre Bull, Bear y Volatilidad; la divergencia o vacilación obedece a indeterminación intrínseca del activo.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Model Reliability Verdict */}
          <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-indigo-950/40 via-slate-900 to-cyan-950/40 border border-indigo-500/30">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 uppercase tracking-wider font-mono mb-2">
              <ChevronRight className="h-4 w-4 text-cyan-400" />
              <span>Guía de Fiabilidad Operativa: ¿En qué modelo apoyarse hoy?</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {currentSynthesis.modelReliabilityVerdict}
            </p>
          </div>
        </div>
      )}

      {/* 6. TAB 3: SCENARIO PROBABILITIES MATRIX */}
      {activeTab === 'scenarios' && (
        <div className="space-y-4">
          <div className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Distribución de probabilidad cuantitativa para el horizonte proyectado de{' '}
            <strong>{forecast.futureWindow.dates.length} sesiones</strong>, calibrada mediante la matriz de densidad cuántica, la superposición de estados y las bandas de dispersión fractal.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Bullish Scenario */}
            <div className="bg-slate-950/80 border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
                  Escenario Alcista
                </span>
                <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {currentSynthesis.scenarioAnalysis.bullishScenario.probability}% Prob.
                </span>
              </div>
              <div className="text-2xl font-mono font-bold text-white">
                {formatCurrency(currentSynthesis.scenarioAnalysis.bullishScenario.target, currency)}
                <span className="text-xs font-normal text-emerald-400 font-mono ml-2">
                  ({Number(calcPct(currentSynthesis.scenarioAnalysis.bullishScenario.target)) > 0 ? `+${calcPct(currentSynthesis.scenarioAnalysis.bullishScenario.target)}` : calcPct(currentSynthesis.scenarioAnalysis.bullishScenario.target)}%)
                </span>
              </div>
              <div className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-slate-200">Catalizador:</strong>{' '}
                {currentSynthesis.scenarioAnalysis.bullishScenario.catalyst}
              </div>
            </div>

            {/* Base Case Scenario */}
            <div className="bg-slate-950/80 border border-indigo-500/30 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider">
                  Escenario Base (Central)
                </span>
                <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-indigo-500/20 text-cyan-300 border border-indigo-500/30">
                  {currentSynthesis.scenarioAnalysis.baseCase.probability}% Prob.
                </span>
              </div>
              <div className="text-2xl font-mono font-bold text-white">
                {formatCurrency(currentSynthesis.scenarioAnalysis.baseCase.target, currency)}
                <span className="text-xs font-normal text-cyan-400 font-mono ml-2">
                  ({Number(calcPct(currentSynthesis.scenarioAnalysis.baseCase.target)) > 0 ? `+${calcPct(currentSynthesis.scenarioAnalysis.baseCase.target)}` : calcPct(currentSynthesis.scenarioAnalysis.baseCase.target)}%)
                </span>
              </div>
              <div className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-slate-200">Descripción:</strong>{' '}
                {currentSynthesis.scenarioAnalysis.baseCase.description}
              </div>
            </div>

            {/* Bearish Scenario */}
            <div className="bg-slate-950/80 border border-rose-500/30 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-mono font-bold text-rose-400 uppercase tracking-wider">
                  Escenario Bajista
                </span>
                <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  {currentSynthesis.scenarioAnalysis.bearishScenario.probability}% Prob.
                </span>
              </div>
              <div className="text-2xl font-mono font-bold text-white">
                {formatCurrency(currentSynthesis.scenarioAnalysis.bearishScenario.target, currency)}
                <span className="text-xs font-normal text-rose-400 font-mono ml-2">
                  ({Number(calcPct(currentSynthesis.scenarioAnalysis.bearishScenario.target)) > 0 ? `+${calcPct(currentSynthesis.scenarioAnalysis.bearishScenario.target)}` : calcPct(currentSynthesis.scenarioAnalysis.bearishScenario.target)}%)
                </span>
              </div>
              <div className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-slate-200">Riesgo:</strong>{' '}
                {currentSynthesis.scenarioAnalysis.bearishScenario.riskFactor}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
