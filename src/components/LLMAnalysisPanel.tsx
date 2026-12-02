import React from 'react';
import { LLMAnalysis, StockQuote } from '../types';
import { Sparkles, Compass, AlertTriangle, ShieldCheck, TrendingUp, Layers } from 'lucide-react';
import { formatCurrency } from '../lib/indicators';
import { translateToFinancialSpanish, translateListToFinancialSpanish } from '../lib/financialSpanish';

interface LLMAnalysisPanelProps {
  analysis: LLMAnalysis;
  quote: StockQuote;
}

export const LLMAnalysisPanel: React.FC<LLMAnalysisPanelProps> = ({ analysis, quote }) => {
  if (!analysis) return null;
  const summarySpanish = translateToFinancialSpanish(analysis.summary || 'Proyección temporal generada mediante modelo autoregresivo.');
  const trendReasoningSpanish = translateToFinancialSpanish(analysis.trendReasoning || 'El análisis muestra una estructura fractal adaptativa.');
  const macroCatalystsSpanish = translateListToFinancialSpanish(analysis.macroCatalysts || []);
  const riskAssessmentSpanish = translateToFinancialSpanish(analysis.riskAssessment || 'Dispersión de retornos acorde a la volatilidad histórica.');
  return (
    <div className="bg-slate-900/90 border border-slate-800/80 rounded-xl p-4 sm:p-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              Análisis Estructural de Series Temporales (Time-LLM)
            </h3>
            <p className="text-xs text-slate-400">
              Descomposición de tendencia, momentum autoregresivo y razonamiento contextual
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-950/70 border border-slate-800/80 px-3 py-1.5 rounded-lg text-xs font-mono">
          <span className="text-slate-400">Puntuación Confianza:</span>
          <span className="font-bold text-emerald-400 tabular-nums">{analysis.confidenceScore}/100</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Trend Reasoning & Summary */}
        <div className="md:col-span-2 space-y-3">
          <div className="bg-slate-950/50 border border-slate-800/70 rounded-lg p-3.5">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-1.5">
              <Compass className="h-3.5 w-3.5 text-cyan-400" />
              Diagnóstico de Serie Temporal y Trayectoria
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed font-sans mb-3">
              {summarySpanish}
            </p>
            <div className="text-xs text-slate-400 leading-relaxed border-t border-slate-800/70 pt-2.5">
              <strong className="text-slate-200">Razonamiento Autoregresivo: </strong>
              {trendReasoningSpanish}
            </div>
          </div>

          {/* Macro Catalysts */}
          <div className="bg-slate-950/50 border border-slate-800/70 rounded-lg p-3.5">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-2">
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              Catalizadores Macroeconómicos e Inercia Sectorial
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {macroCatalystsSpanish.map((cat, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                  <span>{cat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Column: Support / Resistance & Risk */}
        <div className="space-y-3">
          {/* Support & Resistance Levels */}
          <div className="bg-slate-950/50 border border-slate-800/70 rounded-lg p-3.5">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-2.5">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              Niveles Clave de Cotización
            </h4>

            <div className="space-y-2">
              <div>
                <span className="text-[10px] uppercase font-mono text-rose-400 font-semibold block mb-1">
                  Resistencias Proyectadas
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.supportResistance.resistance.map((resLevel, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded text-xs font-mono font-bold tabular-nums bg-rose-500/10 text-rose-300 border border-rose-500/20"
                    >
                      {formatCurrency(resLevel, quote.currency)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/60">
                <span className="text-[10px] uppercase font-mono text-emerald-400 font-semibold block mb-1">
                  Soportes Proyectados
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.supportResistance.support.map((supLevel, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded text-xs font-mono font-bold tabular-nums bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                    >
                      {formatCurrency(supLevel, quote.currency)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Risk Evaluation */}
          <div className="bg-slate-950/50 border border-slate-800/70 rounded-lg p-3.5">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              Evaluación de Riesgo y Dispersión
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              {riskAssessmentSpanish}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
