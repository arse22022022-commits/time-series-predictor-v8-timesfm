import React, { useState } from 'react';
import {
  Zap,
  RefreshCw,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  Award,
  ArrowRight,
  Sliders,
  ChevronDown,
  ChevronUp,
  Cpu,
  Sparkles,
  GitCompare,
  Percent,
  Check,
  Layers,
  Scale,
  Activity,
  Compass,
} from 'lucide-react';
import {
  StockQuote,
  RecursiveOptimizationResult,
  RecursiveGenerationStep,
  TacticalWeights,
  PracticalTradingPlaybook,
  ForecastResult,
} from '../types';
import { runRecursiveSelfImprovement } from '../lib/recursiveOptimizer';
import { formatCurrency } from '../lib/indicators';

interface RecursiveOptimizationPanelProps {
  quote: StockQuote;
  currentTakeProfit: number;
  currentStopLoss: number;
  onApplyParameters: (
    tp: number,
    sl: number,
    tacticalWeights?: TacticalWeights,
    calibratedPlaybook?: PracticalTradingPlaybook
  ) => void;
  forecastData?: ForecastResult | null;
  currency?: string;
}

const OPTIMIZATION_STEPS = [
  'Gen 1: Diagnóstico de fallos en Stop Loss y dispersión de volatilidad...',
  'Gen 2: Calibración adaptativa de bandas de protección fractal...',
  'Gen 3: Optimización asimétrica de Take Profit y ratio R/R...',
  'Gen 4: Poda de falsos positivos y ajuste de salida cuántica RSI...',
  'Gen 5: Auto-calibración de pesos del Comité Táctico (LLM vs HQMM vs Hurst)...',
];

export const RecursiveOptimizationPanel: React.FC<RecursiveOptimizationPanelProps> = ({
  quote,
  currentTakeProfit,
  currentStopLoss,
  onApplyParameters,
  forecastData,
  currency = 'USD',
}) => {
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [result, setResult] = useState<RecursiveOptimizationResult | null>(null);
  const [showDetailedLog, setShowDetailedLog] = useState(true);
  const [hasApplied, setHasApplied] = useState(false);

  const handleStartOptimization = () => {
    setIsOptimizing(true);
    setHasApplied(false);
    setCurrentStepIndex(0);

    // Progressive visual simulation of the 5 generations
    let step = 0;
    const interval = setInterval(() => {
      step += 1;
      if (step < OPTIMIZATION_STEPS.length) {
        setCurrentStepIndex(step);
      } else {
        clearInterval(interval);
        // Execute actual multi-generation self-improvement with tactical calibration
        try {
          const res = runRecursiveSelfImprovement(
            quote,
            {
              takeProfitPct: currentTakeProfit,
              stopLossPct: currentStopLoss,
            },
            forecastData
          );
          setResult(res);
        } catch (e) {
          console.error('Error during recursive self-improvement:', e);
        } finally {
          setIsOptimizing(false);
        }
      }
    }, 450);
  };

  const handleApply = () => {
    if (!result) return;
    onApplyParameters(
      result.bestParameters.takeProfitPct,
      result.bestParameters.stopLossPct,
      result.bestTacticalWeights,
      result.calibratedTacticalPlaybook
    );
    setHasApplied(true);
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900/90 to-cyan-950/30 border border-cyan-500/30 rounded-2xl p-5 shadow-xl shadow-black/30 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 relative z-10 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shadow-sm shadow-cyan-500/20">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-white font-mono tracking-tight">
                Motor de Auto-Mejora Recursiva
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                5 Generaciones
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Aprende iterativamente de los errores del backtest para calibrar los parámetros óptimos de {quote.symbol}.
            </p>
          </div>
        </div>

        {/* Action Trigger Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            id="btn-run-recursive-opt"
            disabled={isOptimizing}
            onClick={handleStartOptimization}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold transition shadow-md cursor-pointer ${
              isOptimizing
                ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-cyan-500/20 hover:shadow-cyan-500/40 border border-cyan-400'
            }`}
          >
            {isOptimizing ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin text-cyan-400" />
                <span>Evolucionando...</span>
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 text-slate-950" />
                <span>{result ? 'Re-optimizar Recursivamente' : 'Iniciar Auto-Calibración'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* State A: Optimizing In-Progress Display */}
      {isOptimizing && (
        <div className="py-8 space-y-4 text-center relative z-10">
          <div className="flex justify-center items-center gap-3">
            <div className="w-10 h-10 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-cyan-300" />
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-cyan-300 font-bold uppercase tracking-wider">
              {OPTIMIZATION_STEPS[currentStepIndex]}
            </div>
            <p className="text-[11px] text-slate-400 font-mono mt-1">
              Ciclo evolutivo evaluando función de fitness multiobjetivo (Profit Factor, Win Rate y Drawdown)
            </p>
          </div>
          {/* Progress bar */}
          <div className="max-w-md mx-auto w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
            <div
              className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${((currentStepIndex + 1) / OPTIMIZATION_STEPS.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* State B: Result Ready Display */}
      {result && !isOptimizing && (
        <div className="mt-5 space-y-5 relative z-10">
          {/* Executive Comparative Matrix: Baseline vs Optimized */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Metric 1: Profit Factor */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-mono text-slate-400 block mb-1">Profit Factor</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-mono text-slate-500 line-through">
                  {result.baselineMetrics.profitFactor}x
                </span>
                <span className="text-lg font-black font-mono text-cyan-300">
                  {result.optimizedMetrics.profitFactor}x
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono font-bold text-emerald-400 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                <span>
                  {result.gains.profitFactorDelta >= 0 ? '+' : ''}
                  {result.gains.profitFactorDelta}x
                </span>
              </div>
            </div>

            {/* Metric 2: Win Rate */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-mono text-slate-400 block mb-1">Tasa de Acierto</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-mono text-slate-500 line-through">
                  {result.baselineMetrics.winRate}%
                </span>
                <span className="text-lg font-black font-mono text-emerald-400">
                  {result.optimizedMetrics.winRate}%
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono font-bold text-slate-300">
                <span>
                  {result.gains.winRateDelta >= 0 ? '+' : ''}
                  {result.gains.winRateDelta}% acierto
                </span>
              </div>
            </div>

            {/* Metric 3: Net Profit */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-mono text-slate-400 block mb-1">Rendimiento Neto</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-mono text-slate-500 line-through">
                  {result.baselineMetrics.netProfitPercent}%
                </span>
                <span className="text-lg font-black font-mono text-white">
                  {result.optimizedMetrics.netProfitPercent}%
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono font-bold text-emerald-400">
                <span>
                  {result.gains.netProfitDelta >= 0 ? '+' : ''}
                  {result.gains.netProfitDelta}% neto
                </span>
              </div>
            </div>

            {/* Metric 4: Max Drawdown */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-mono text-slate-400 block mb-1">Máx. Drawdown</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-mono text-rose-400/70 line-through">
                  -{result.baselineMetrics.maxDrawdownPercent}%
                </span>
                <span className="text-lg font-black font-mono text-slate-200">
                  -{result.optimizedMetrics.maxDrawdownPercent}%
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono font-bold text-cyan-300 flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                <span>
                  {result.gains.drawdownReduction > 0 ? `-${result.gains.drawdownReduction}% riesgo` : 'Bajo control'}
                </span>
              </div>
            </div>
          </div>

          {/* Calibrated Parameters Ribbon & Apply Button */}
          <div className="bg-slate-950/90 border border-cyan-500/40 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-inner">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-cyan-400" />
                Configuración Óptima Descubierta (Backtest & Salidas)
              </span>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <div>
                  <span className="text-slate-400">Take Profit: </span>
                  <span className="font-bold text-emerald-400">+{result.bestParameters.takeProfitPct}%</span>
                </div>
                <div>
                  <span className="text-slate-400">Stop Loss: </span>
                  <span className="font-bold text-rose-400">-{result.bestParameters.stopLossPct}%</span>
                </div>
                <div>
                  <span className="text-slate-400">Gatillo RSI Salida: </span>
                  <span className="font-bold text-cyan-300">$\ge$ {result.bestParameters.rsiOverboughtThreshold}</span>
                </div>
                <div>
                  <span className="text-slate-400">Hold Mínimo: </span>
                  <span className="font-bold text-slate-200">{result.bestParameters.minHoldDays} días</span>
                </div>
              </div>
            </div>

            <button
              id="btn-apply-optimal-params"
              onClick={handleApply}
              className={`px-4 py-2.5 rounded-xl text-xs font-mono font-bold transition flex items-center gap-2 cursor-pointer shrink-0 shadow-md ${
                hasApplied
                  ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/30'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 shadow-cyan-500/20'
              }`}
            >
              {hasApplied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>¡Parámetros y Pesos Tácticos Aplicados!</span>
                </>
              ) : (
                <>
                  <Sliders className="h-4 w-4" />
                  <span>Aplicar a Simulación & Recomendación Táctica</span>
                </>
              )}
            </button>
          </div>

          {/* Calibrated Tactical Recommendation Committee Card */}
          {result.bestTacticalWeights && (
            <div className="bg-gradient-to-br from-indigo-950/40 via-slate-950 to-slate-900 border border-indigo-500/30 rounded-xl p-4 sm:p-5 space-y-4 shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-500/20 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                    <Scale className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold font-mono text-white flex items-center gap-2">
                      Auto-Calibración de la Recomendación Táctica de Base
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        Comité IA Dinámico
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-400 font-mono">
                      Ponderación adaptativa de modelos en base a su MSE empírico y memoria fractal de Mandelbrot.
                    </p>
                  </div>
                </div>

                {/* Tactical Signal Comparison Badge */}
                {result.baselineTacticalSignal && result.calibratedTacticalSignal && (
                  <div className="flex items-center gap-2 text-xs font-mono bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-lg shrink-0">
                    <div className="text-slate-500">
                      <span className="text-[10px] block uppercase text-slate-500">Señal Base (50/50):</span>
                      <span className="line-through">{result.baselineTacticalSignal}</span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-indigo-400" />
                    <div>
                      <span className="text-[10px] block uppercase text-indigo-300 font-bold">Señal Calibrada:</span>
                      <span className="font-bold text-cyan-300">{result.calibratedTacticalSignal}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Tactical Weights Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs font-mono">
                <div className="bg-slate-900/80 border border-slate-800/90 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Peso Time-LLM</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-500 line-through text-[11px]">50%</span>
                    <span className="text-base font-bold text-cyan-300">
                      {Math.round(result.bestTacticalWeights.weightTimeLLM * 100)}%
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 block mt-1">Series Temporales</span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800/90 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Peso Quantum HQMM</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-500 line-through text-[11px]">50%</span>
                    <span className="text-base font-bold text-indigo-300">
                      {Math.round(result.bestTacticalWeights.weightQuantumHQMM * 100)}%
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 block mt-1">Regímenes Ocultos</span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800/90 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Factor Fractal (Hurst)</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-500 line-through text-[11px]">1.00x</span>
                    <span className="text-base font-bold text-emerald-400">
                      {result.bestTacticalWeights.weightFractalHurst.toFixed(2)}x
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 block mt-1">Inercia de Memoria</span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800/90 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Filtro Técnico</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-500 line-through text-[11px]">1.00x</span>
                    <span className="text-base font-bold text-amber-300">
                      {result.bestTacticalWeights.weightTechnicalMomentum.toFixed(2)}x
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 block mt-1">Anti-Falsos Rompimientos</span>
                </div>

                <div className="bg-slate-900/80 border border-slate-800/90 rounded-lg p-2.5 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Umbral Entropía S(ρ)</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-slate-500 line-through text-[11px]">0.65</span>
                    <span className="text-base font-bold text-slate-200">
                      {result.bestTacticalWeights.entropyThreshold.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 block mt-1">Tope Posicionamiento</span>
                </div>
              </div>

              {/* Tactical Explanation */}
              {result.bestTacticalWeights.calibrationReason && (
                <div className="text-[11px] font-mono text-slate-300 bg-slate-900/60 border border-slate-800/80 rounded-lg p-3 flex items-start gap-2">
                  <Activity className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>{result.bestTacticalWeights.calibrationReason}</span>
                </div>
              )}
            </div>
          )}

          {/* Narrative Executive Summary */}
          <div className="text-xs font-mono text-slate-300 leading-relaxed bg-slate-900/60 border border-slate-800 rounded-xl p-3.5">
            <span className="font-bold text-cyan-300 block mb-1">Síntesis Evolutiva del Algoritmo:</span>
            {result.executiveSummary}
          </div>

          {/* Toggleable Detailed Log: Step by Step Evolutionary Generations */}
          <div>
            <button
              id="btn-toggle-evolution-log"
              onClick={() => setShowDetailedLog(!showDetailedLog)}
              className="flex items-center gap-1.5 text-xs font-mono text-slate-400 hover:text-cyan-300 transition cursor-pointer"
            >
              <span>{showDetailedLog ? 'Ocultar' : 'Ver'} Registro de las 5 Generaciones Evolutivas</span>
              {showDetailedLog ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showDetailedLog && (
              <div className="mt-3 space-y-2.5">
                {result.generations.map((gen) => (
                  <div
                    key={gen.generation}
                    className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 text-xs font-mono space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60 pb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-bold text-[10px]">
                          GEN {gen.generation}
                        </span>
                        <span className="text-slate-300 font-semibold">{gen.adjustmentMade}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-400">
                        {gen.tacticalWeights && (
                          <span className="text-[10px] text-indigo-300 font-mono bg-indigo-950/50 border border-indigo-500/30 px-1.5 py-0.5 rounded font-semibold">
                            Comité: {Math.round(gen.tacticalWeights.weightLLM * 100)}% LLM / {Math.round(gen.tacticalWeights.weightHQMM * 100)}% HQMM
                          </span>
                        )}
                        <span>
                          TP: <strong className="text-emerald-400">+{gen.takeProfitPct}%</strong>
                        </span>
                        <span>
                          SL: <strong className="text-rose-400">-{gen.stopLossPct}%</strong>
                        </span>
                        <span>
                          PF: <strong className="text-cyan-300">{gen.profitFactor}x</strong>
                        </span>
                        <span>
                          Win: <strong className="text-white">{gen.winRate}%</strong>
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 leading-normal flex items-start gap-1.5">
                      <span className="text-cyan-400 shrink-0 font-bold">Aprendizaje:</span>
                      <span>{gen.diagnosis}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* State C: Initial prompt when not yet run */}
      {!result && !isOptimizing && (
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs font-mono text-slate-400">
            <span className="text-slate-200 font-bold">¿Cómo funciona la automejora recursiva?</span> Evalúa las operaciones del
            semestre, identifica cuándo los stops fueron saltados por volatilidad o cuándo los take profits fueron demasiado ambiciosos,
            y converge en la configuración más rentable y resiliente.
          </div>
          <button
            id="btn-trigger-opt-cta"
            onClick={handleStartOptimization}
            className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-mono font-bold transition cursor-pointer shrink-0 flex items-center gap-1.5"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Ejecutar Ahora</span>
          </button>
        </div>
      )}
    </div>
  );
};
