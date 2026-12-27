import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  Trophy,
  CheckCircle2,
  BarChart3,
  Layers,
  Target,
  Cpu,
  ShieldCheck,
  TrendingUp,
  Activity,
  Award,
  Zap,
  SlidersHorizontal,
  Info,
  Scale,
  Percent,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Calculator,
} from 'lucide-react';
import { ModelMetrics, FractalMetrics } from '../types';
import {
  calculateRiskAdjustedMetrics,
  calculateBuyAndHoldRiskMetrics,
  RiskAdjustedModelMetrics,
} from '../lib/metrics';
import { ExplainMetricsModal } from './ExplainMetricsModal';

interface MetricsComparisonCardProps {
  llmMetrics: ModelMetrics;
  hqmmMetrics: ModelMetrics;
  helmholtzMetrics?: ModelMetrics;
  timesfmMetrics?: ModelMetrics;
  timesfmMode?: 'close_only' | 'close+vol+rng';
  ensembleMetrics?: ModelMetrics;
  ensembleWeightLLM?: number;
  ensembleWeightHQMM?: number;
  ensembleWeightHelmholtz?: number;
  winner: 'LLM' | 'HQMM' | 'VAE' | 'HELMHOLTZ' | 'Tie';
  mseDifference: number;
  percentageImprovement: number;
  currency: string;
  testDates: string[];
  actuals: number[];
  llmPredictions: number[];
  hqmmPredictions: number[];
  helmholtzPredictions?: number[];
  timesfmPredictions?: number[];
  ensemblePredictions?: number[];
  fractal?: FractalMetrics;
}

export const MetricsComparisonCard: React.FC<MetricsComparisonCardProps> = ({
  llmMetrics,
  hqmmMetrics,
  helmholtzMetrics,
  timesfmMetrics,
  timesfmMode,
  ensembleMetrics,
  ensembleWeightLLM,
  ensembleWeightHQMM,
  ensembleWeightHelmholtz,
  winner,
  mseDifference,
  percentageImprovement,
  currency,
  testDates = [],
  actuals = [],
  llmPredictions = [],
  hqmmPredictions = [],
  helmholtzPredictions = [],
  timesfmPredictions = [],
  ensemblePredictions = [],
  fractal,
}) => {
  const [showTable, setShowTable] = useState(false);
  const [riskMode, setRiskMode] = useState<'long_short' | 'long_cash'>('long_short');
  const [riskFreeRate, setRiskFreeRate] = useState<number>(0.025);
  const [showRiskTheory, setShowRiskTheory] = useState<boolean>(false);
  const [riskMetricView, setRiskMetricView] = useState<'sharpe_sortino' | 'return_volatility'>('sharpe_sortino');
  const [showExplainModal, setShowExplainModal] = useState<boolean>(false);

  // Compute Risk-Adjusted Metrics (Sharpe, Sortino, Downside Deviation, Drawdown) for each model
  const { llmRisk, hqmmRisk, helmholtzRisk, timesfmRisk, ensembleRisk, buyHoldRisk, bestSharpeModel, bestSortinoModel } = useMemo(() => {
    const llm = calculateRiskAdjustedMetrics(actuals, llmPredictions, 'Time-LLM (Gemini)', testDates, {
      mode: riskMode,
      riskFreeRate,
    });
    const hqmm = calculateRiskAdjustedMetrics(actuals, hqmmPredictions, 'Quantum HQMM', testDates, {
      mode: riskMode,
      riskFreeRate,
    });
    const helm = helmholtzPredictions && helmholtzPredictions.length > 0
      ? calculateRiskAdjustedMetrics(actuals, helmholtzPredictions, 'VAE Temporal', testDates, {
          mode: riskMode,
          riskFreeRate,
        })
      : undefined;
    const tfm = timesfmPredictions && timesfmPredictions.length > 0
      ? calculateRiskAdjustedMetrics(actuals, timesfmPredictions, 'TimesFM 3.0', testDates, {
          mode: riskMode,
          riskFreeRate,
        })
      : undefined;
    const ens = ensemblePredictions && ensemblePredictions.length > 0
      ? calculateRiskAdjustedMetrics(actuals, ensemblePredictions, 'Tri-Ensemble Stacking', testDates, {
          mode: riskMode,
          riskFreeRate,
        })
      : undefined;
    const bh = calculateBuyAndHoldRiskMetrics(actuals, testDates, {
      riskFreeRate,
    });

    const candidateList = [
      { name: 'Time-LLM (Gemini)', shortName: 'LLM', color: '#10b981', metrics: llm },
      { name: 'Quantum HQMM', shortName: 'HQMM', color: '#f59e0b', metrics: hqmm },
      ...(helm ? [{ name: 'VAE Temporal', shortName: 'VAE Temporal', color: '#d946ef', metrics: helm }] : []),
      ...(tfm ? [{ name: 'TimesFM 3.0', shortName: 'TimesFM 3.0', color: '#f43f5e', metrics: tfm }] : []),
      ...(ens ? [{ name: 'Tri-Ensemble Stacking', shortName: 'Ensemble', color: '#6366f1', metrics: ens }] : []),
    ];

    const sortedBySharpe = [...candidateList].sort((a, b) => b.metrics.sharpeRatio - a.metrics.sharpeRatio);
    const sortedBySortino = [...candidateList].sort((a, b) => b.metrics.sortinoRatio - a.metrics.sortinoRatio);

    return {
      llmRisk: llm,
      hqmmRisk: hqmm,
      helmholtzRisk: helm,
      timesfmRisk: tfm,
      ensembleRisk: ens,
      buyHoldRisk: bh,
      bestSharpeModel: sortedBySharpe[0],
      bestSortinoModel: sortedBySortino[0],
    };
  }, [actuals, llmPredictions, hqmmPredictions, helmholtzPredictions, timesfmPredictions, ensemblePredictions, testDates, riskMode, riskFreeRate]);

  // Comparative Chart data array
  const riskChartData = useMemo(() => {
    return [
      {
        name: 'Time-LLM',
        sharpe: llmRisk.sharpeRatio,
        sortino: llmRisk.sortinoRatio,
        returns: llmRisk.cumulativeReturnPct,
        volatility: llmRisk.annualizedVolatilityPct,
        maxDrawdown: llmRisk.maxDrawdownPct,
        modelBrandColor: '#10b981',
      },
      {
        name: 'Quantum HQMM',
        sharpe: hqmmRisk.sharpeRatio,
        sortino: hqmmRisk.sortinoRatio,
        returns: hqmmRisk.cumulativeReturnPct,
        volatility: hqmmRisk.annualizedVolatilityPct,
        maxDrawdown: hqmmRisk.maxDrawdownPct,
        modelBrandColor: '#f59e0b',
      },
      ...(helmholtzRisk ? [{
        name: 'VAE Temporal',
        sharpe: helmholtzRisk.sharpeRatio,
        sortino: helmholtzRisk.sortinoRatio,
        returns: helmholtzRisk.cumulativeReturnPct,
        volatility: helmholtzRisk.annualizedVolatilityPct,
        maxDrawdown: helmholtzRisk.maxDrawdownPct,
        modelBrandColor: '#d946ef',
      }] : []),
      ...(timesfmRisk ? [{
        name: 'TimesFM 3.0',
        sharpe: timesfmRisk.sharpeRatio,
        sortino: timesfmRisk.sortinoRatio,
        returns: timesfmRisk.cumulativeReturnPct,
        volatility: timesfmRisk.annualizedVolatilityPct,
        maxDrawdown: timesfmRisk.maxDrawdownPct,
        modelBrandColor: '#f43f5e',
      }] : []),
      ...(ensembleRisk ? [{
        name: 'Tri-Ensemble',
        sharpe: ensembleRisk.sharpeRatio,
        sortino: ensembleRisk.sortinoRatio,
        returns: ensembleRisk.cumulativeReturnPct,
        volatility: ensembleRisk.annualizedVolatilityPct,
        maxDrawdown: ensembleRisk.maxDrawdownPct,
        modelBrandColor: '#6366f1',
      }] : []),
      {
        name: 'Buy & Hold',
        sharpe: buyHoldRisk.sharpeRatio,
        sortino: buyHoldRisk.sortinoRatio,
        returns: buyHoldRisk.cumulativeReturnPct,
        volatility: buyHoldRisk.annualizedVolatilityPct,
        maxDrawdown: buyHoldRisk.maxDrawdownPct,
        modelBrandColor: '#06b6d4',
      },
    ];
  }, [llmRisk, hqmmRisk, helmholtzRisk, ensembleRisk, buyHoldRisk]);

  const isLLMWinner = winner === 'LLM';
  const isHQMMWinner = winner === 'HQMM';
  const isHelmholtzWinner = winner === 'HELMHOLTZ' || winner === 'VAE';

  return (
    <div className="bg-slate-900/90 border border-slate-800/80 rounded-xl p-4 sm:p-5 shadow-sm">
      {/* Top Section: Winner & Comparison Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl border ${
              isLLMWinner
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : isHQMMWinner
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : isHelmholtzWinner
                ? 'bg-violet-500/10 border-violet-500/30 text-violet-400'
                : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
            }`}
          >
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
                Evaluación Tri-Modelo de Precisión Predictiva
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                Holdout Test: {llmMetrics.sampleCount} días
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
              {winner === 'Tie' ? (
                <span>Empate Técnico en Error Cuadrático Medio</span>
              ) : (
                <span>
                  Ganador en Precisión:{' '}
                  <strong
                    className={
                      isLLMWinner
                        ? 'text-emerald-400'
                        : isHQMMWinner
                        ? 'text-amber-400'
                        : 'text-violet-400'
                    }
                  >
                    {winner === 'LLM'
                      ? 'Modelo LLM (Series Temporales)'
                      : winner === 'HQMM'
                      ? 'Modelo HQMM (Markov Cuántico)'
                      : 'VAE Temporal (Variational Autoencoder)'}
                  </strong>
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {winner !== 'Tie' ? (
                <>
                  El modelo <span className="font-semibold text-slate-200">{winner}</span> obtuvo el menor MSE con una ventaja del{' '}
                  <strong className="text-cyan-300 font-mono">{percentageImprovement.toFixed(1)}%</strong> frente a sus
                  contrapartes (Δ MSE = {Math.abs(mseDifference).toFixed(3)}).
                </>
              ) : (
                'Los tres modelos demostraron un error cuadrático comparable en la ventana de prueba fuera de muestra.'
              )}
            </p>
          </div>
        </div>

        {/* Toggle Detailed Breakdown Button */}
        <button
          id="btn-toggle-metrics-breakdown"
          onClick={() => setShowTable(!showTable)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition self-start md:self-auto cursor-pointer"
        >
          <BarChart3 className="h-3.5 w-3.5 text-cyan-400" />
          <span>{showTable ? 'Ocultar Desglose Día a Día' : 'Ver Desglose Día a Día'}</span>
        </button>
      </div>

      {/* Tri-Ensemble Stacking Synthesis Bar */}
      {ensembleMetrics && (
        <div className="mt-4 p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-indigo-200 font-mono flex items-center gap-1.5">
                <span>Tri-Ensemble Stacking Óptimo</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/30 text-indigo-200 font-semibold">
                  3 Paradigmas
                </span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Ponderación inversa por MSE: <span className="text-emerald-300 font-mono font-semibold">LLM {((ensembleWeightLLM ?? 0.34) * 100).toFixed(0)}%</span> + <span className="text-amber-300 font-mono font-semibold">HQMM {((ensembleWeightHQMM ?? 0.33) * 100).toFixed(0)}%</span> + <span className="text-violet-300 font-mono font-semibold">VAE {((ensembleWeightHelmholtz ?? 0.33) * 100).toFixed(0)}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono text-xs">
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block uppercase">MSE Ensemble</span>
              <span className="text-sm font-extrabold text-indigo-300">{ensembleMetrics.mse}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block uppercase">Acierto Direccional</span>
              <span className="text-sm font-bold text-indigo-200">{ensembleMetrics.directionalAccuracy}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Model Scorecards */}
      <div className={`grid grid-cols-1 ${timesfmMetrics ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4 mt-4`}>
        {/* LLM Card */}
        <div
          className={`rounded-xl p-4 border transition-all ${
            isLLMWinner
              ? 'bg-emerald-950/20 border-emerald-500/40 shadow-md shadow-emerald-950/30'
              : 'bg-slate-950/60 border-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 inline-block" />
              <h4 className="text-sm font-bold text-white font-mono">Time-LLM (Gemini)</h4>
            </div>
            {isLLMWinner && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="h-3 w-3" /> Menor MSE
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">MSE (Error Cuadrático)</div>
              <div className="text-lg font-extrabold text-emerald-400 mt-0.5 tabular-nums">{llmMetrics.mse}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400 uppercase">RMSE</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">{currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'}{llmMetrics.rmse}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400 uppercase">MAPE</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">{llmMetrics.mape}%</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400 uppercase">Acierto Direccional</div>
              <div className="text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">{llmMetrics.directionalAccuracy}%</div>
            </div>
          </div>
        </div>

        {/* HQMM Card */}
        <div
          className={`rounded-xl p-4 border transition-all ${
            isHQMMWinner
              ? 'bg-amber-950/20 border-amber-500/40 shadow-sm'
              : 'bg-slate-950/60 border-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400 inline-block" />
              <h4 className="text-sm font-bold text-white font-mono">Quantum HQMM</h4>
            </div>
            {isHQMMWinner && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <CheckCircle2 className="h-3 w-3" /> Menor MSE
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">MSE (Error Cuadrático)</div>
              <div className="text-lg font-extrabold text-amber-400 mt-0.5 tabular-nums">{hqmmMetrics.mse}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400 uppercase">RMSE</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">{currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'}{hqmmMetrics.rmse}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400 uppercase">MAPE</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">{hqmmMetrics.mape}%</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400 uppercase">Acierto Direccional</div>
              <div className="text-sm font-bold text-amber-300 mt-0.5 tabular-nums">{hqmmMetrics.directionalAccuracy}%</div>
            </div>
          </div>
        </div>

        {/* Temporal VAE Model Card */}
        <div
          className={`rounded-xl p-4 border transition-all ${
            isHelmholtzWinner
              ? 'bg-violet-950/20 border-violet-500/40 shadow-sm'
              : 'bg-slate-950/60 border-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-400 inline-block" />
              <h4 className="text-sm font-bold text-white font-mono">VAE Temporal</h4>
            </div>
            {isHelmholtzWinner && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30">
                <CheckCircle2 className="h-3 w-3" /> Menor MSE
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">MSE (Error Cuadrático)</div>
              <div className="text-lg font-extrabold text-violet-400 mt-0.5 tabular-nums">
                {helmholtzMetrics ? helmholtzMetrics.mse : '-'}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400 uppercase">RMSE</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'}{helmholtzMetrics ? helmholtzMetrics.rmse : '-'}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
              <div className="text-[10px] text-slate-400 uppercase">MAPE</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {helmholtzMetrics ? helmholtzMetrics.mape : '-'}%
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
              <div className="text-[10px] text-slate-400 uppercase">Acierto Direccional</div>
              <div className="text-sm font-bold text-violet-300 mt-0.5 tabular-nums">
                {helmholtzMetrics ? helmholtzMetrics.directionalAccuracy : '-'}%
              </div>
            </div>
          </div>
        </div>

        {/* TimesFM 3.0 Card */}
        {timesfmMetrics && (
          <div className="rounded-xl p-4 border transition-all bg-slate-950/60 border-rose-500/30">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400 inline-block" />
                <h4 className="text-sm font-bold text-white font-mono">TimesFM 3.0</h4>
              </div>
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30"
                title="Auto-seleccionado en backtest holdout entre solo precio y precio + volumen + rango intradía"
              >
                {timesfmMode === 'close+vol+rng' ? 'Auto: Precio+Vol+Rng' : 'Auto: Solo Precio'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">MSE (Error Cuadrático)</div>
                <div className="text-lg font-extrabold text-rose-400 mt-0.5 tabular-nums">
                  {timesfmMetrics.mse}
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
                <div className="text-[10px] text-slate-400 uppercase">RMSE</div>
                <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                  {currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'}{timesfmMetrics.rmse}
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2">
                <div className="text-[10px] text-slate-400 uppercase">MAPE</div>
                <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                  {timesfmMetrics.mape}%
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 col-span-2">
                <div className="text-[10px] text-slate-400 uppercase">Acierto Direccional</div>
                <div className="text-sm font-bold text-rose-300 mt-0.5 tabular-nums">
                  {timesfmMetrics.directionalAccuracy}%
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SECCIÓN NUEVA: RENDIMIENTO AJUSTADO POR RIESGO (SHARPE & SORTINO)        */}
      {/* ========================================================================= */}
      <div className="mt-5 pt-5 border-t border-slate-800/80 space-y-4" id="seccion-riesgo-sharpe-sortino">
        {/* Header & Controls Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800/60">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-indigo-400 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm sm:text-base font-bold text-white font-mono flex items-center gap-2">
                  <span>Rendimiento Ajustado por Riesgo · Ratios de Sharpe & Sortino</span>
                </h4>
                <span className="text-slate-500 text-xs font-mono">·</span>
                <span className="text-xs font-mono text-slate-400">
                  Holdout {actuals.length} días
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Contraste cuantitativo entre rentabilidad obtenida frente a volatilidad total (Sharpe) y riesgo bajista (Sortino) de cada modelo
              </p>
            </div>
          </div>

          {/* Mode Switcher & Risk Free Rate */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
            {/* Strategy Mode Toggle */}
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs font-mono">
              <button
                onClick={() => setRiskMode('long_short')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
                  riskMode === 'long_short'
                    ? 'bg-indigo-600 text-white font-bold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Toma posición larga en previsiones alcistas y corta en bajistas (Alpha bidireccional puro)"
              >
                <span>Long / Short</span>
              </button>
              <button
                onClick={() => setRiskMode('long_cash')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
                  riskMode === 'long_cash'
                    ? 'bg-indigo-600 text-white font-bold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Toma posición larga en previsiones alcistas y se protege en liquidez (0%) en bajistas"
              >
                <span>Long / Cash</span>
              </button>
            </div>

            {/* Risk-free rate switcher */}
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300">
              <span className="text-slate-500 text-[10px]">Rf:</span>
              {[0.0, 0.025, 0.035].map((rate) => (
                <button
                  key={rate}
                  onClick={() => setRiskFreeRate(rate)}
                  className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                    riskFreeRate === rate
                      ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title={`Tasa libre de riesgo anualizada: ${(rate * 100).toFixed(1)}%`}
                >
                  {(rate * 100).toFixed(1)}%
                </button>
              ))}
            </div>

            {/* Theory Guide Toggle */}
            <button
              onClick={() => setShowRiskTheory(!showRiskTheory)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-indigo-300 bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/30 transition cursor-pointer flex items-center gap-1"
              title="Fundamentos de William Sharpe & Frank Sortino"
            >
              <Info className="h-3.5 w-3.5" />
              <span>{showRiskTheory ? 'Cerrar Guía' : 'Teoría'}</span>
            </button>

            {/* Explain Metrics & Paradox Modal Button */}
            <button
              onClick={() => setShowExplainModal(true)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold text-amber-300 bg-amber-950/40 hover:bg-amber-900/50 border border-amber-500/40 transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              title="Abrir tabla detallada de derivación matemática de Sharpe, Sortino y resolución de la paradoja del 100% Win Rate"
            >
              <Calculator className="h-3.5 w-3.5 text-amber-400" />
              <span>Desglose Métricas</span>
            </button>
          </div>
        </div>

        {/* Theoretical Framework Banner */}
        {showRiskTheory && (
          <div className="p-4 rounded-xl bg-slate-950/90 border border-indigo-500/30 text-xs text-slate-300 space-y-2.5 animate-fadeIn">
            <div className="flex items-center justify-between text-indigo-300 font-bold text-sm">
              <span className="flex items-center gap-1.5">
                <Scale className="h-4 w-4" />
                <span>Marco Teórico: Ratios de Sharpe (1966) vs Sortino (1991)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowExplainModal(true)}
                  className="text-xs font-mono text-amber-400 hover:text-amber-300 underline underline-offset-2 flex items-center gap-1 cursor-pointer"
                >
                  <Calculator className="h-3 w-3" />
                  <span>Ver Desglose Matemático & Paradoja 100% Win Rate ↗</span>
                </button>
                <button
                  onClick={() => setShowRiskTheory(false)}
                  className="text-slate-400 hover:text-white cursor-pointer text-xs ml-2"
                >
                  ✕
                </button>
              </div>
            </div>
            <p className="leading-relaxed text-slate-300">
              En evaluación cuantitativa, un modelo con menor MSE estadístico no es necesariamente el más rentable si genera
              falsas rupturas que inducen a pérdidas. Los ratios ajustados por riesgo contrastan la calidad de las señales:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-slate-900 border border-emerald-500/30 space-y-1">
                <div className="text-emerald-400 font-bold flex items-center gap-1.5 font-mono">
                  <Activity className="h-3.5 w-3.5" />
                  <span>Ratio de Sharpe = (Retorno - Rf) / Volatilidad Total</span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Penaliza la varianza total de los retornos simétricamente. Cuanto más alto sea el ratio (&gt; 1.5 es fuerte, &gt; 2.5 institucional),
                  mayor es la rentabilidad generada por cada unidad de volatilidad asumida.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-purple-500/30 space-y-1">
                <div className="text-purple-300 font-bold flex items-center gap-1.5 font-mono">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Ratio de Sortino = (Retorno - Rf) / Desviación a la Baja</span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Penaliza <strong>únicamente la volatilidad dañina de pérdidas (downside risk)</strong>. Si un modelo genera retornos
                  positivos volátiles al capturar grandes velas alcistas, Sortino <em>no lo penaliza</em>, premiando la asimetría positiva.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Hero Best Risk-Adjusted Performer Banner */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900 border border-indigo-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 shrink-0">
              <Award className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
                  Modelo Líder en Eficiencia de Riesgo
                </span>
                <span className="text-xs px-2 py-0.2 rounded font-mono font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-500/40">
                  {bestSharpeModel.name}
                </span>
              </div>
              <h5 className="text-sm sm:text-base font-bold text-white font-mono mt-0.5">
                Mayor Retorno por Unidad de Volatilidad (Sharpe = {(bestSharpeModel?.metrics?.sharpeRatio ?? 0).toFixed(2)} | Sortino = {(bestSortinoModel?.metrics?.sortinoRatio ?? 0).toFixed(2)})
              </h5>
              <p className="text-xs text-slate-300 mt-0.5">
                {bestSharpeModel?.name ?? 'Modelo Líder'} obtuvo un rendimiento holdout del{' '}
                <strong className={(bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0) >= 0 ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}>
                  {(bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0) >= 0 ? `+${bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0}%` : `${bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0}%`}
                </strong>{' '}
                frente al {(buyHoldRisk?.cumulativeReturnPct ?? 0) >= 0 ? `+${buyHoldRisk?.cumulativeReturnPct ?? 0}%` : `${buyHoldRisk?.cumulativeReturnPct ?? 0}%`} de Buy & Hold, con una volatilidad controlada del {bestSharpeModel?.metrics?.annualizedVolatilityPct ?? 0}%.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-stretch sm:self-auto justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800 font-mono text-xs">
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block uppercase">Alpha vs Buy & Hold</span>
              <span className={`text-sm font-extrabold ${((bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0) - (buyHoldRisk?.cumulativeReturnPct ?? 0)) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {((bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0) - (buyHoldRisk?.cumulativeReturnPct ?? 0)) >= 0 ? '+' : ''}
                {((bestSharpeModel?.metrics?.cumulativeReturnPct ?? 0) - (buyHoldRisk?.cumulativeReturnPct ?? 0)).toFixed(2)}%
              </span>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block uppercase">Max Drawdown</span>
              <span className="text-sm font-bold text-amber-300">
                {bestSharpeModel.metrics.maxDrawdownPct > 0 ? `-${bestSharpeModel.metrics.maxDrawdownPct}%` : '0.0%'}
              </span>
            </div>
          </div>
        </div>

        {/* Responsive Grid of Risk Scorecards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {/* Card 1: Time-LLM (Gemini) */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-emerald-500/30 space-y-2.5 hover:border-emerald-500/50 transition">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 inline-block" />
                <span className="text-xs font-bold text-white font-mono">Time-LLM</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                {llmRisk.qualityBadge}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sharpe Ratio</div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">
                  {llmRisk.sharpeRatio.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sortino Ratio</div>
                <div className="text-base font-bold text-purple-300 mt-0.5">
                  {llmRisk.sortinoRatio.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Rentabilidad</div>
                <div className={`text-xs font-bold mt-0.5 ${llmRisk.cumulativeReturnPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {llmRisk.cumulativeReturnPct >= 0 ? `+${llmRisk.cumulativeReturnPct}%` : `${llmRisk.cumulativeReturnPct}%`}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Volatilidad Anual</div>
                <div className="text-xs font-bold text-slate-200 mt-0.5">
                  {llmRisk.annualizedVolatilityPct}%
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
              <span>Max DD: <strong className="text-amber-400">{llmRisk.maxDrawdownPct > 0 ? `-${llmRisk.maxDrawdownPct}%` : '0%'}</strong></span>
              <span>Win Rate: <strong className="text-slate-200">{llmRisk.winRatePct}%</strong></span>
            </div>
          </div>

          {/* Card 2: Quantum HQMM */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-amber-500/30 space-y-2.5 hover:border-amber-500/50 transition">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400 inline-block" />
                <span className="text-xs font-bold text-white font-mono">Quantum HQMM</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold">
                {hqmmRisk.qualityBadge}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sharpe Ratio</div>
                <div className="text-base font-bold text-amber-400 mt-0.5">
                  {hqmmRisk.sharpeRatio.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sortino Ratio</div>
                <div className="text-base font-bold text-purple-300 mt-0.5">
                  {hqmmRisk.sortinoRatio.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Rentabilidad</div>
                <div className={`text-xs font-bold mt-0.5 ${hqmmRisk.cumulativeReturnPct >= 0 ? 'text-amber-300' : 'text-rose-300'}`}>
                  {hqmmRisk.cumulativeReturnPct >= 0 ? `+${hqmmRisk.cumulativeReturnPct}%` : `${hqmmRisk.cumulativeReturnPct}%`}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Volatilidad Anual</div>
                <div className="text-xs font-bold text-slate-200 mt-0.5">
                  {hqmmRisk.annualizedVolatilityPct}%
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
              <span>Max DD: <strong className="text-amber-400">{hqmmRisk.maxDrawdownPct > 0 ? `-${hqmmRisk.maxDrawdownPct}%` : '0%'}</strong></span>
              <span>Win Rate: <strong className="text-slate-200">{hqmmRisk.winRatePct}%</strong></span>
            </div>
          </div>

          {/* Card 3: Máquina de Helmholtz */}
          {/* Card 3: VAE Temporal */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-violet-500/30 space-y-2.5 hover:border-violet-500/50 transition">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-400 inline-block" />
                <span className="text-xs font-bold text-white font-mono">VAE Temporal</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-violet-500/20 text-violet-300 font-bold">
                {helmholtzRisk ? helmholtzRisk.qualityBadge : 'N/D'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sharpe Ratio</div>
                <div className="text-base font-bold text-fuchsia-400 mt-0.5">
                  {helmholtzRisk ? helmholtzRisk.sharpeRatio.toFixed(2) : '-'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sortino Ratio</div>
                <div className="text-base font-bold text-purple-300 mt-0.5">
                  {helmholtzRisk ? helmholtzRisk.sortinoRatio.toFixed(2) : '-'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Rentabilidad</div>
                <div className={`text-xs font-bold mt-0.5 ${helmholtzRisk && helmholtzRisk.cumulativeReturnPct >= 0 ? 'text-fuchsia-300' : 'text-rose-300'}`}>
                  {helmholtzRisk ? (helmholtzRisk.cumulativeReturnPct >= 0 ? `+${helmholtzRisk.cumulativeReturnPct}%` : `${helmholtzRisk.cumulativeReturnPct}%`) : '-'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Volatilidad Anual</div>
                <div className="text-xs font-bold text-slate-200 mt-0.5">
                  {helmholtzRisk ? `${helmholtzRisk.annualizedVolatilityPct}%` : '-'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
              <span>Max DD: <strong className="text-amber-400">{helmholtzRisk && helmholtzRisk.maxDrawdownPct > 0 ? `-${helmholtzRisk.maxDrawdownPct}%` : '0%'}</strong></span>
              <span>Win Rate: <strong className="text-slate-200">{helmholtzRisk ? `${helmholtzRisk.winRatePct}%` : '-'}</strong></span>
            </div>
          </div>

          {/* Card 4: Tri-Ensemble Stacking */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-indigo-500/30 space-y-2.5 hover:border-indigo-500/50 transition">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-400 inline-block" />
                <span className="text-xs font-bold text-white font-mono">Tri-Ensemble</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold">
                {ensembleRisk ? ensembleRisk.qualityBadge : 'Ensamble'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sharpe Ratio</div>
                <div className="text-base font-bold text-indigo-300 mt-0.5">
                  {ensembleRisk ? ensembleRisk.sharpeRatio.toFixed(2) : '-'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sortino Ratio</div>
                <div className="text-base font-bold text-purple-300 mt-0.5">
                  {ensembleRisk ? ensembleRisk.sortinoRatio.toFixed(2) : '-'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Rentabilidad</div>
                <div className={`text-xs font-bold mt-0.5 ${ensembleRisk && ensembleRisk.cumulativeReturnPct >= 0 ? 'text-indigo-200' : 'text-rose-300'}`}>
                  {ensembleRisk ? (ensembleRisk.cumulativeReturnPct >= 0 ? `+${ensembleRisk.cumulativeReturnPct}%` : `${ensembleRisk.cumulativeReturnPct}%`) : '-'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Volatilidad Anual</div>
                <div className="text-xs font-bold text-slate-200 mt-0.5">
                  {ensembleRisk ? `${ensembleRisk.annualizedVolatilityPct}%` : '-'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
              <span>Max DD: <strong className="text-amber-400">{ensembleRisk && ensembleRisk.maxDrawdownPct > 0 ? `-${ensembleRisk.maxDrawdownPct}%` : '0%'}</strong></span>
              <span>Win Rate: <strong className="text-slate-200">{ensembleRisk ? `${ensembleRisk.winRatePct}%` : '-'}</strong></span>
            </div>
          </div>

          {/* Card 5: Buy & Hold Benchmark */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-cyan-500/30 space-y-2.5 hover:border-cyan-500/50 transition">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 inline-block" />
                <span className="text-xs font-bold text-white font-mono">Buy & Hold</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 font-bold">
                Benchmark
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sharpe Ratio</div>
                <div className="text-base font-bold text-cyan-300 mt-0.5">
                  {buyHoldRisk.sharpeRatio.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Sortino Ratio</div>
                <div className="text-base font-bold text-purple-300 mt-0.5">
                  {buyHoldRisk.sortinoRatio.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Rentabilidad</div>
                <div className={`text-xs font-bold mt-0.5 ${buyHoldRisk.cumulativeReturnPct >= 0 ? 'text-cyan-300' : 'text-rose-300'}`}>
                  {buyHoldRisk.cumulativeReturnPct >= 0 ? `+${buyHoldRisk.cumulativeReturnPct}%` : `${buyHoldRisk.cumulativeReturnPct}%`}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Volatilidad Anual</div>
                <div className="text-xs font-bold text-slate-200 mt-0.5">
                  {buyHoldRisk.annualizedVolatilityPct}%
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
              <span>Max DD: <strong className="text-amber-400">{buyHoldRisk.maxDrawdownPct > 0 ? `-${buyHoldRisk.maxDrawdownPct}%` : '0%'}</strong></span>
              <span>Win Rate: <strong className="text-slate-200">{buyHoldRisk.winRatePct}%</strong></span>
            </div>
          </div>
        </div>

        {/* Visual Comparative Chart Section */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h5 className="text-xs font-bold text-white font-mono flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-cyan-400" />
                <span>Comparativa Visual de Eficiencia: {riskMetricView === 'sharpe_sortino' ? 'Ratios de Sharpe & Sortino' : 'Rentabilidad Acumulada (%) vs Volatilidad Anualizada (%)'}</span>
              </h5>
              <p className="text-[11px] text-slate-400">
                {riskMetricView === 'sharpe_sortino'
                  ? 'Contraste del ratio de Sharpe frente al ratio de Sortino para cada modelo en la ventana de prueba fuera de muestra.'
                  : 'Rendimiento total del capital simulado frente a la volatilidad anualizada resultante de seguir las señales de cada modelo.'}
              </p>
            </div>

            {/* Sub-view switch */}
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800/80 text-[11px] font-mono self-start sm:self-auto">
              <button
                onClick={() => setRiskMetricView('sharpe_sortino')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  riskMetricView === 'sharpe_sortino'
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sharpe & Sortino
              </button>
              <button
                onClick={() => setRiskMetricView('return_volatility')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  riskMetricView === 'return_volatility'
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Retorno vs Volatilidad
              </button>
            </div>
          </div>

          <div className="h-60 sm:h-64 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={riskChartData}
                margin={{ top: 15, right: 25, left: -15, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  stroke="#334155"
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  stroke="#334155"
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => riskMetricView === 'sharpe_sortino' ? v.toFixed(1) : `${v.toFixed(1)}%`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl text-xs font-mono shadow-2xl space-y-1.5">
                          <div className="font-bold text-white border-b border-slate-800 pb-1 flex items-center justify-between gap-4">
                            <span>{data.name}</span>
                            <span className="text-cyan-400 font-normal">{actuals.length} días holdout</span>
                          </div>
                          <div className="flex justify-between gap-4 text-emerald-400">
                            <span>Ratio de Sharpe (1ª Barra):</span>
                            <strong className="tabular-nums">{Number(data.sharpe).toFixed(2)}</strong>
                          </div>
                          <div className="flex justify-between gap-4 text-purple-300">
                            <span>Ratio de Sortino (2ª Barra):</span>
                            <strong className="tabular-nums">{Number(data.sortino).toFixed(2)}</strong>
                          </div>
                          <div className="flex justify-between gap-4 text-slate-300 pt-1 border-t border-slate-800">
                            <span>Rentabilidad Holdout:</span>
                            <strong className={`tabular-nums ${data.returns >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                              {data.returns >= 0 ? `+${data.returns}%` : `${data.returns}%`}
                            </strong>
                          </div>
                          <div className="flex justify-between gap-4 text-slate-400">
                            <span>Volatilidad Anual:</span>
                            <span className="tabular-nums">{data.volatility}%</span>
                          </div>
                          <div className="flex justify-between gap-4 text-amber-400">
                            <span>Max Drawdown:</span>
                            <span className="tabular-nums">-{data.maxDrawdown}%</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend
                  wrapperStyle={{ paddingTop: 10, fontSize: 11 }}
                  formatter={(value) => <span className="text-slate-300 px-1 font-mono text-xs">{value}</span>}
                />

                {riskMetricView === 'sharpe_sortino' ? (
                  <>
                    <ReferenceLine
                      y={1.0}
                      stroke="#64748b"
                      strokeDasharray="3 3"
                      label={{ value: 'Sharpe 1.0 (Aceptable)', fill: '#64748b', fontSize: 10, position: 'insideTopRight' }}
                    />
                    <ReferenceLine
                      y={2.0}
                      stroke="#10b981"
                      strokeDasharray="3 3"
                      label={{ value: 'Sharpe 2.0 (Excelente)', fill: '#10b981', fontSize: 10, position: 'insideTopRight' }}
                    />
                    <Bar
                      dataKey="sharpe"
                      name="Ratio de Sharpe"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="sortino"
                      name="Ratio de Sortino"
                      fill="#c084fc"
                      radius={[4, 4, 0, 0]}
                    />
                  </>
                ) : (
                  <>
                    <ReferenceLine y={0} stroke="#334155" />
                    <Bar
                      dataKey="returns"
                      name="Rentabilidad Holdout (%)"
                      fill="#38bdf8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="volatility"
                      name="Volatilidad Anualizada (%)"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                    />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Expandable Daily Residual Error Table */}
      {showTable && (
        <div className="mt-4 pt-4 border-t border-slate-800/80 overflow-x-auto">
          <h5 className="text-xs font-bold text-slate-300 font-mono mb-2 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            Tabla Comparativa de Residuos Holdout (3 Modelos)
          </h5>
          <table className="w-full text-left text-xs font-mono border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                <th className="py-2 px-3">Fecha</th>
                <th className="py-2 px-3 text-right">Cotización Real</th>
                <th className="py-2 px-3 text-right text-indigo-400">Ensemble</th>
                <th className="py-2 px-3 text-right text-emerald-400">LLM (Pred / Err²)</th>
                <th className="py-2 px-3 text-right text-amber-400">HQMM (Pred / Err²)</th>
                <th className="py-2 px-3 text-right text-violet-400">VAE Temporal (Pred / Err²)</th>
                {timesfmPredictions && timesfmPredictions.length > 0 && (
                  <th className="py-2 px-3 text-right text-rose-400">TimesFM 3.0 (Pred / Err²)</th>
                )}
                <th className="py-2 px-3 text-center">Mejor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {testDates.map((date, idx) => {
                const act = actuals[idx];
                const llm = llmPredictions[idx];
                const hqmm = hqmmPredictions[idx];
                const helm = helmholtzPredictions ? helmholtzPredictions[idx] : null;
                const tfm = timesfmPredictions && timesfmPredictions.length > 0 ? timesfmPredictions[idx] : null;
                const ens = ensemblePredictions ? ensemblePredictions[idx] : null;

                const llmSqErr = Math.pow(act - llm, 2);
                const hqmmSqErr = Math.pow(act - hqmm, 2);
                const helmSqErr = helm != null ? Math.pow(act - helm, 2) : 999999;
                const tfmSqErr = tfm != null ? Math.pow(act - tfm, 2) : 999999;

                let dayWinner = '=';
                const bestErr = Math.min(llmSqErr, hqmmSqErr, helmSqErr, tfmSqErr);
                if (bestErr === llmSqErr) dayWinner = 'LLM';
                else if (bestErr === hqmmSqErr) dayWinner = 'HQMM';
                else if (bestErr === helmSqErr) dayWinner = 'HELM';
                else if (bestErr === tfmSqErr) dayWinner = 'TFM3';

                return (
                  <tr key={date} className="hover:bg-slate-800/40 transition">
                    <td className="py-1.5 px-3 text-slate-300">{date}</td>
                    <td className="py-1.5 px-3 text-right font-bold text-cyan-300">
                      {act.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-3 text-right text-indigo-300 font-semibold">{ens != null ? ens.toFixed(2) : '-'}</td>
                    <td className="py-1.5 px-3 text-right text-slate-200">
                      {llm.toFixed(2)} <span className="text-[10px] text-emerald-400 font-mono">({llmSqErr.toFixed(2)})</span>
                    </td>
                    <td className="py-1.5 px-3 text-right text-slate-200">
                      {hqmm.toFixed(2)} <span className="text-[10px] text-amber-400 font-mono">({hqmmSqErr.toFixed(2)})</span>
                    </td>
                    <td className="py-1.5 px-3 text-right text-slate-200">
                      {helm != null ? helm.toFixed(2) : '-'} <span className="text-[10px] text-fuchsia-400 font-mono">({helm != null ? helmSqErr.toFixed(2) : '-'})</span>
                    </td>
                    {timesfmPredictions && timesfmPredictions.length > 0 && (
                      <td className="py-1.5 px-3 text-right text-slate-200">
                        {tfm != null ? tfm.toFixed(2) : '-'} <span className="text-[10px] text-rose-400 font-mono">({tfm != null ? tfmSqErr.toFixed(2) : '-'})</span>
                      </td>
                    )}
                    <td className="py-1.5 px-3 text-center">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          dayWinner === 'LLM'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : dayWinner === 'HQMM'
                            ? 'bg-amber-500/20 text-amber-300'
                            : dayWinner === 'HELM'
                            ? 'bg-fuchsia-500/20 text-fuchsia-300'
                            : dayWinner === 'TFM3'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {dayWinner}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Interactive Modal: Mathematical Explanations & 100% Win Rate Paradox */}
      <ExplainMetricsModal
        isOpen={showExplainModal}
        onClose={() => setShowExplainModal(false)}
        currentSymbol={currency === 'EUR' ? 'REP.MC / IBEX 35' : 'Activo Seleccionado'}
      />
    </div>
  );
};
