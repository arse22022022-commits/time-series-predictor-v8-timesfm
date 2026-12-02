import React, { useState } from 'react';
import {
  FileText,
  Download,
  Sparkles,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Target,
  ShieldAlert,
  BarChart3,
  Atom,
  Clock,
  ChevronRight,
  RefreshCw,
  Info,
  Compass,
  TrendingUp,
  TrendingDown,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { ForecastResult, TickerAIReport, ReportType, ReportRiskProfile } from '../types';
import { compileLocalTickerReport } from '../lib/reportCompiler';
import { generateTickerPDFReport } from '../lib/pdfReportGenerator';

interface TickerReportSectionProps {
  forecast: ForecastResult;
}

export const TickerReportSection: React.FC<TickerReportSectionProps> = ({ forecast }) => {
  const [reportType, setReportType] = useState<ReportType>('institucional');
  const [riskProfile, setRiskProfile] = useState<ReportRiskProfile>('moderado');
  const [customNotes, setCustomNotes] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatedReport, setGeneratedReport] = useState<TickerAIReport>(() =>
    compileLocalTickerReport(forecast, { reportType: 'institucional', riskProfile: 'moderado' })
  );
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [generationStep, setGenerationStep] = useState<string>('');

  // Keep generatedReport in sync when forecast or parameters change
  React.useEffect(() => {
    setGeneratedReport(
      compileLocalTickerReport(forecast, { reportType, riskProfile, customNotes })
    );
  }, [forecast, reportType, riskProfile]);

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    setDownloadSuccess(null);
    setGenerationStep('Extrayendo matrices de densidad cuántica y correlación fractal...');

    try {
      // Step 1: Simulated progression for smooth feedback
      await new Promise((r) => setTimeout(r, 400));
      setGenerationStep('Ejecutando síntesis con Gemini 3.8 Flash y calibrando perfiles de riesgo...');

      // Try backend dedicated report endpoint if available, or compile locally
      let reportData: TickerAIReport;

      try {
        const { combinedChartData: _omitChartData, ...lightForecastData } = forecast;
        const resp = await fetch('/api/stocks/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            symbol: forecast.symbol,
            horizon: forecast.futureWindow.dates.length || 14,
            reportType,
            riskProfile,
            customNotes,
            forecastData: lightForecastData,
          }),
        });

        if (resp.ok) {
          const rawReport = await resp.json();
          reportData = {
            ...rawReport,
            combinedChartData: rawReport.combinedChartData || forecast.combinedChartData,
          };
        } else {
          // Fallback to local compiler
          reportData = compileLocalTickerReport(forecast, {
            reportType,
            riskProfile,
            customNotes,
          });
        }
      } catch {
        reportData = compileLocalTickerReport(forecast, {
          reportType,
          riskProfile,
          customNotes,
        });
      }

      setGenerationStep('Construyendo playbook institucional y delimitando zonas numéricas...');
      await new Promise((r) => setTimeout(r, 300));

      setGeneratedReport(reportData);
    } catch (err: any) {
      console.warn('Report generation notice:', err?.message || err);
      // Ensure we always have a report
      const fallbackReport = compileLocalTickerReport(forecast, {
        reportType,
        riskProfile,
        customNotes,
      });
      setGeneratedReport(fallbackReport);
    } finally {
      setIsGenerating(false);
      setGenerationStep('');
    }
  };

  const handleDownloadPDF = () => {
    const reportToDownload =
      generatedReport ||
      compileLocalTickerReport(forecast, {
        reportType,
        riskProfile,
        customNotes,
      });

    try {
      generateTickerPDFReport(reportToDownload, {
        forecast,
        fileName: `Informe-Institucional_${reportToDownload.symbol}_${new Date().toISOString().split('T')[0]}.pdf`,
      });
      const safeSymbol = reportToDownload.symbol.replace(/[^a-zA-Z0-9_-]/g, '');
      const dateStr = new Date().toISOString().split('T')[0];
      setDownloadSuccess(`Informe institucional descargado con éxito: Informe-Institucional_${safeSymbol}_${dateStr}.pdf`);
      setTimeout(() => setDownloadSuccess(null), 5000);
    } catch (err: any) {
      console.error('Error generating PDF:', err);
    }
  };

  const { quote, metrics } = forecast;
  const currentPrice = quote.currentPrice || quote.price || 100;
  const currency = quote.currency || 'USD';

  return (
    <section id="seccion-informe-pdf" className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6 shadow-xl relative overflow-hidden scroll-mt-20">
      {/* Ambient background glow */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 text-cyan-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Informe de Ticker IA (PDF Descargable a Demanda)
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Gemini Flash + Quantum HQMM
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Genera un memorándum cuantitativo exhaustivo para <span className="font-semibold text-slate-200">{quote.symbol}</span> con valores numéricos exactos, playbook de trading y auditoría de modelos.
              </p>
            </div>
          </div>
        </div>

        {/* Quick action button if report already generated */}
        {generatedReport && (
          <button
            onClick={handleDownloadPDF}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-xs rounded-xl border border-slate-700 shadow-sm transition cursor-pointer self-start md:self-auto"
          >
            <Download className="h-4 w-4" />
            <span>Descargar PDF ({generatedReport.symbol})</span>
          </button>
        )}
      </div>

      {/* Interactive Options Configuration Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950/70 border border-slate-800/80 rounded-xl p-4">
        {/* Option 1: Report Focus */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-slate-400 font-medium flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5 text-cyan-400" />
            <span>Enfoque del Informe:</span>
          </label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-200 font-sans focus:outline-none focus:border-cyan-500"
          >
            <option value="institucional">Dossier Institucional Completo</option>
            <option value="trading">Playbook Operativo de Trading</option>
            <option value="auditoria">Auditoría Cuantitativa de Precisión</option>
            <option value="riesgo">Gestión de Riesgo & Drawdown</option>
          </select>
          <p className="text-[10px] text-slate-500">
            {reportType === 'institucional' && 'Análisis integral: modelos, macro, fractales y trading.'}
            {reportType === 'trading' && 'Prioriza zonas de entrada, stops, targets y sizing.'}
            {reportType === 'auditoria' && 'Enfocado en métricas MSE/RMSE/MAE y divergencias.'}
            {reportType === 'riesgo' && 'Prioriza protección de capital, entropía y drawdowns.'}
          </p>
        </div>

        {/* Option 2: Risk Profile */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-slate-400 font-medium flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            <span>Perfil de Riesgo del Trader:</span>
          </label>
          <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800/80">
            {(['moderado', 'conservador', 'agresivo'] as ReportRiskProfile[]).map((prof) => (
              <button
                key={prof}
                type="button"
                onClick={() => setRiskProfile(prof)}
                className={`py-1.5 px-1 text-center rounded-md text-xs font-medium capitalize transition cursor-pointer ${
                  riskProfile === prof
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {prof}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500">
            {riskProfile === 'conservador' && 'Stop loss ajustado (1.5%) y sizing reducido al 25-30%.'}
            {riskProfile === 'moderado' && 'Calibración balanceada con ratio riesgo/beneficio 1:2+.'}
            {riskProfile === 'agresivo' && 'Sizing 100% con proyección de ganancias en TP2.'}
          </p>
        </div>

        {/* Option 3: Custom Notes & Instructions */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-slate-400 font-medium flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <span>Instrucciones Específicas (Opcional):</span>
          </label>
          <input
            type="text"
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder="Ej: Considerar volatilidad en earnings o soportes..."
            className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
          <p className="text-[10px] text-slate-500">
            Gemini incorporará este contexto al redactar las conclusiones.
          </p>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        <div className="text-xs text-slate-400 flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          <span>Activo analizado:</span>
          <span className="font-mono font-bold text-white">{quote.symbol}</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-cyan-400 tabular-nums">${currentPrice.toFixed(2)} {currency}</span>
          <span className="text-slate-600">·</span>
          <span>Horizonte: <strong className="text-slate-200 tabular-nums">{forecast.futureWindow.dates.length || 14} días</strong></span>
        </div>

        <button
          onClick={handleGenerateReport}
          disabled={isGenerating}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer shadow-md ${
            isGenerating
              ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
              : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-cyan-500/20'
          }`}
        >
          {isGenerating ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin text-slate-950" />
              <span>{generationStep || 'Generando informe con IA...'}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>{generatedReport ? 'Regenerar Informe con Gemini' : 'Generar Informe con Gemini (a Demanda)'}</span>
            </>
          )}
        </button>
      </div>

      {/* Download Notification Toast */}
      {downloadSuccess && (
        <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3 flex items-center justify-between text-emerald-300 text-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{downloadSuccess}</span>
          </div>
          <span className="text-[11px] font-mono text-emerald-400">PDF Generado</span>
        </div>
      )}

      {/* Report Preview Display */}
      {generatedReport ? (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider">
                Vista Previa del Informe
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                (ID: {generatedReport.id} • {generatedReport.generatedAt})
              </span>
            </div>
            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-lg text-xs font-mono font-semibold transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Descargar PDF Completo</span>
            </button>
          </div>

          {/* Institutional Memorandum Preview Container */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-5">
            {/* 1. Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-xl p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-slate-400">MEMORÁNDUM CUANTITATIVO</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                    {generatedReport.reportType.toUpperCase()}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                  {generatedReport.symbol} • {generatedReport.companyName}
                </h3>
                <p className="text-xs text-slate-400">
                  Precio Base: <strong className="text-white">${generatedReport.currentPrice.toFixed(2)} {generatedReport.currency}</strong> | Horizonte: <strong className="text-cyan-300">{generatedReport.horizon} días</strong> | Perfil: <strong className="capitalize text-slate-200">{generatedReport.riskProfile}</strong>
                </p>
              </div>

              {/* Action Signal Badge */}
              <div className="flex flex-col items-start sm:items-end">
                <span className="text-[10px] font-mono text-slate-400 uppercase">Señal Operativa:</span>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-bold font-mono mt-0.5 ${
                    generatedReport.playbook.actionSignalType === 'bullish'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : generatedReport.playbook.actionSignalType === 'bearish'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {generatedReport.playbook.actionSignal}
                </span>
                <span className="text-[10px] text-slate-400 mt-1">
                  Confianza: <strong className="text-white">{generatedReport.playbook.confidenceScore}%</strong>
                </span>
              </div>
            </div>

            {/* 2. Key Values Grid (Numerical Precision) */}
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Target className="h-4 w-4 text-cyan-400" />
                <h4 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wide">
                  Niveles Exactos del Playbook de Trading
                </h4>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {/* Current Price */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-[10px] font-mono text-slate-400">PRECIO ACTUAL</div>
                  <div className="text-sm font-bold font-mono text-white mt-1">
                    ${generatedReport.currentPrice.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Cotización base</div>
                </div>

                {/* Entry Zone */}
                <div className="bg-slate-900/80 border border-cyan-500/30 rounded-lg p-2.5">
                  <div className="text-[10px] font-mono text-cyan-400 font-semibold">ZONA DE ENTRADA</div>
                  <div className="text-sm font-bold font-mono text-cyan-300 mt-1">
                    ${generatedReport.playbook.entryZone.min.toFixed(2)} - ${generatedReport.playbook.entryZone.max.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-cyan-400/80 mt-0.5">Margen óptimo</div>
                </div>

                {/* Stop Loss */}
                <div className="bg-slate-900/80 border border-rose-500/30 rounded-lg p-2.5">
                  <div className="text-[10px] font-mono text-rose-400 font-semibold">STOP LOSS</div>
                  <div className="text-sm font-bold font-mono text-rose-300 mt-1">
                    ${generatedReport.playbook.stopLoss.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-rose-400/80 mt-0.5">
                    {currentPrice > 0
                      ? `${(((generatedReport.playbook.stopLoss - currentPrice) / currentPrice) * 100).toFixed(2)}%`
                      : '0.00%'}
                  </div>
                </div>

                {/* Take Profit 1 */}
                <div className="bg-slate-900/80 border border-emerald-500/30 rounded-lg p-2.5">
                  <div className="text-[10px] font-mono text-emerald-400 font-semibold">TAKE PROFIT 1</div>
                  <div className="text-sm font-bold font-mono text-emerald-300 mt-1">
                    ${generatedReport.playbook.takeProfit1.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-emerald-400/80 mt-0.5">
                    {currentPrice > 0
                      ? `+${(((generatedReport.playbook.takeProfit1 - currentPrice) / currentPrice) * 100).toFixed(2)}%`
                      : '0.00%'}
                  </div>
                </div>

                {/* Take Profit 2 */}
                <div className="bg-slate-900/80 border border-blue-500/30 rounded-lg p-2.5">
                  <div className="text-[10px] font-mono text-blue-400 font-semibold">TAKE PROFIT 2</div>
                  <div className="text-sm font-bold font-mono text-blue-300 mt-1">
                    ${generatedReport.playbook.takeProfit2.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-blue-400/80 mt-0.5">
                    {currentPrice > 0
                      ? `+${(((generatedReport.playbook.takeProfit2 - currentPrice) / currentPrice) * 100).toFixed(2)}%`
                      : '0.00%'}
                  </div>
                </div>

                {/* Risk / Reward */}
                <div className="bg-slate-900/80 border border-amber-500/30 rounded-lg p-2.5">
                  <div className="text-[10px] font-mono text-amber-400 font-semibold">RATIO R/B</div>
                  <div className="text-sm font-bold font-mono text-amber-300 mt-1">
                    {generatedReport.playbook.riskRewardRatio}
                  </div>
                  <div className="text-[10px] text-amber-400/80 mt-0.5">
                    {generatedReport.playbook.positionSizing.split(' ')[0]}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Executive Summary Narrative */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                <span className="text-xs font-mono font-bold text-slate-300 uppercase">
                  Síntesis Estratégica Ejecutiva (Gemini)
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {generatedReport.executiveSummary}
              </p>
            </div>

            {/* 4. Model Comparison Table & Quantum/Fractal Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Backtest comparison */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-300 uppercase flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-blue-400" />
                    Auditoría de Precisión (Holdout)
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    Ganador: {generatedReport.modelComparison.winner} (+{generatedReport.modelComparison.percentageImprovement}%)
                  </span>
                </div>

                <div className="space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between py-1 border-b border-slate-800/80 text-slate-400">
                    <span>Métrica</span>
                    <span>Time-LLM</span>
                    <span>Quantum HQMM</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/50 text-slate-300">
                    <span className="text-slate-400">MSE</span>
                    <span className="text-blue-400 font-bold">{generatedReport.modelComparison.llmMse.toFixed(4)}</span>
                    <span className="text-emerald-400 font-bold">{generatedReport.modelComparison.hqmmMse.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/50 text-slate-300">
                    <span className="text-slate-400">RMSE</span>
                    <span>${generatedReport.modelComparison.llmRmse.toFixed(2)}</span>
                    <span>${generatedReport.modelComparison.hqmmRmse.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-300">
                    <span className="text-slate-400">Hit Rate</span>
                    <span className="text-blue-300">{generatedReport.modelComparison.llmDirAcc}%</span>
                    <span className="text-emerald-300">{generatedReport.modelComparison.hqmmDirAcc}%</span>
                  </div>
                </div>
              </div>

              {/* Right: Quantum & Fractal Summary */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <span className="text-xs font-mono font-bold text-slate-300 uppercase flex items-center gap-1.5">
                  <Atom className="h-3.5 w-3.5 text-emerald-400" />
                  Mandelbrot Fractal & Coherencia Cuántica
                </span>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-300 border-b border-slate-800/50 pb-1.5">
                    <span className="text-slate-400">Exponente de Hurst (H):</span>
                    <span className="font-mono font-bold text-cyan-400">
                      {generatedReport.fractalSummary.hurstExponent.toFixed(3)} ({generatedReport.fractalSummary.regime})
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300 border-b border-slate-800/50 pb-1.5">
                    <span className="text-slate-400">Dimensión Fractal (D):</span>
                    <span className="font-mono text-slate-200">
                      {generatedReport.fractalSummary.fractalDimension.toFixed(3)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300 border-b border-slate-800/50 pb-1.5">
                    <span className="text-slate-400">Entropía Cuántica S(ρ):</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {generatedReport.quantumSummary.vonNeumannEntropy.toFixed(3)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Probabilidades de Fase:</span>
                    <span className="font-mono text-slate-200">
                      Alcista {(generatedReport.quantumSummary.bullishProbability * 100).toFixed(0)}% | Bajista {(generatedReport.quantumSummary.bearishProbability * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Conclusiones y Auditoría del Sistema de Trading de las Tortugas (Dennis & Eckhardt) */}
            {generatedReport.turtleSummary && (
              <div className="bg-gradient-to-br from-emerald-950/25 via-slate-900/90 to-cyan-950/25 border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-4 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                      <Compass className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs sm:text-sm font-bold font-mono text-white flex items-center gap-1.5">
                          Sistema de Trading de las Tortugas (Dennis & Eckhardt)
                        </h4>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          S1 (20d) & S2 (55d)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-mono">
                        Auditoría de rupturas Donchian, dimensionamiento por volatilidad N (ATR-20) y filtro fractal anti-whipsaw.
                      </p>
                    </div>
                  </div>

                  {/* Signal badge */}
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-bold font-mono border flex items-center gap-1.5 ${
                        generatedReport.turtleSummary.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : generatedReport.turtleSummary.hybridSignal === 'VENTA_RUPTURA_VALIDADA'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : generatedReport.turtleSummary.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {generatedReport.turtleSummary.hybridSignal === 'COMPRA_RUPTURA_VALIDADA' && <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />}
                      {generatedReport.turtleSummary.hybridSignal === 'VENTA_RUPTURA_VALIDADA' && <TrendingDown className="h-3.5 w-3.5 text-rose-400" />}
                      {generatedReport.turtleSummary.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO' && <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />}
                      {generatedReport.turtleSummary.hybridSignal === 'EN_RANGO_ESPERA' && <Clock className="h-3.5 w-3.5 text-slate-400" />}
                      <span>
                        {generatedReport.turtleSummary.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                          ? 'Ruptura Alcista Validada'
                          : generatedReport.turtleSummary.hybridSignal === 'VENTA_RUPTURA_VALIDADA'
                          ? 'Ruptura Bajista Confirmada'
                          : generatedReport.turtleSummary.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                          ? 'Filtro de Ruido Activo (Whipsaw Evitado)'
                          : 'En Canal Donchian (Esperando Gatillo)'}
                      </span>
                    </span>
                  </div>
                </div>

                {/* 4 Quantitative Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs sm:text-sm font-mono">
                  {/* Canales Donchian S1 */}
                  <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-3 space-y-1">
                    <span className="text-xs text-slate-300 block uppercase font-bold">Canal Donchian S1 (20d)</span>
                    <div className="text-base font-bold text-white mt-1">
                      ${generatedReport.turtleSummary.donchian20High.toFixed(2)} / ${generatedReport.turtleSummary.donchian20Low.toFixed(2)}
                    </div>
                    <div className="text-xs mt-1">
                      {generatedReport.turtleSummary.breakoutS1Status === 'LONG_BREAKOUT' ? (
                        <span className="text-emerald-400 font-bold">Ruptura Alcista (+{generatedReport.turtleSummary.distanceTo20HighPct.toFixed(1)}%)</span>
                      ) : generatedReport.turtleSummary.breakoutS1Status === 'SHORT_BREAKOUT' ? (
                        <span className="text-rose-400 font-bold">Ruptura Bajista (-{generatedReport.turtleSummary.distanceTo20LowPct.toFixed(1)}%)</span>
                      ) : (
                        <span className="text-slate-300">Dentro de canal (Salida: ${generatedReport.turtleSummary.donchian10ExitLow.toFixed(2)})</span>
                      )}
                    </div>
                  </div>

                  {/* Canales Donchian S2 */}
                  <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-3 space-y-1">
                    <span className="text-xs text-slate-300 block uppercase font-bold">Canal Donchian S2 (55d)</span>
                    <div className="text-base font-bold text-white mt-1">
                      ${generatedReport.turtleSummary.donchian55High.toFixed(2)} / ${generatedReport.turtleSummary.donchian55Low.toFixed(2)}
                    </div>
                    <div className="text-xs mt-1">
                      {generatedReport.turtleSummary.breakoutS2Status === 'LONG_BREAKOUT' ? (
                        <span className="text-emerald-400 font-bold">Ruptura Mayor (+{generatedReport.turtleSummary.distanceTo55HighPct.toFixed(1)}%)</span>
                      ) : generatedReport.turtleSummary.breakoutS2Status === 'SHORT_BREAKOUT' ? (
                        <span className="text-rose-400 font-bold">Ruptura Bajista (-{generatedReport.turtleSummary.distanceTo55LowPct.toFixed(1)}%)</span>
                      ) : (
                        <span className="text-slate-300">Dentro de canal (Salida: ${generatedReport.turtleSummary.donchian20ExitLow.toFixed(2)})</span>
                      )}
                    </div>
                  </div>

                  {/* Volatilidad N (Wilder ATR20) */}
                  <div className="bg-slate-900/80 border border-cyan-500/30 rounded-lg p-3 space-y-1">
                    <span className="text-xs text-cyan-400 block uppercase font-bold">Volatilidad N (ATR-20)</span>
                    <div className="text-base font-bold text-cyan-300 mt-1">
                      N = ${generatedReport.turtleSummary.n.toFixed(2)}
                    </div>
                    <div className="text-xs text-cyan-300/90 mt-1">
                      {generatedReport.turtleSummary.nPct.toFixed(2)}% cotización • Stop 2N: ${generatedReport.turtleSummary.stopLoss2N.toFixed(2)} ({generatedReport.turtleSummary.stopLossDistancePct}%)
                    </div>
                  </div>

                  {/* Dimensionamiento 1 Unidad */}
                  <div className="bg-slate-900/80 border border-amber-500/30 rounded-lg p-3 space-y-1">
                    <span className="text-xs text-amber-400 block uppercase font-bold">1 Unidad de Posición</span>
                    <div className="text-base font-bold text-amber-300 mt-1">
                      {generatedReport.turtleSummary.suggestedUnitShares} acciones
                    </div>
                    <div className="text-xs text-amber-300/90 mt-1">
                      ${generatedReport.turtleSummary.suggestedUnitValue.toFixed(0)} nominal • 1% Riesgo (${generatedReport.turtleSummary.unitRiskAmount} USD)
                    </div>
                  </div>
                </div>

                {/* Conclusiones Narrativas del Sistema */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-mono font-bold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Conclusión Operativa del Sistema de las Tortugas:</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
                    {generatedReport.turtleSummary.systemConclusions}
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs sm:text-sm font-mono text-slate-300">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-slate-300">Filtro Fractal Anti-Whipsaw:</span>
                      <span className="text-cyan-300 font-bold">{generatedReport.turtleSummary.fractalVerdict}</span>
                      <span className="text-slate-400 font-normal">({generatedReport.turtleSummary.fractalExplanation})</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-bold text-slate-300">Acción:</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs font-bold border border-slate-700">
                        {generatedReport.turtleSummary.tacticalAction}
                      </span>
                    </div>
                  </div>
                  <div className="pt-1.5 text-xs sm:text-sm text-slate-300 bg-slate-900/60 p-2.5 rounded border border-slate-800/60 font-sans leading-relaxed">
                    <strong className="text-cyan-300 font-mono font-bold">Regla de Piramidación Canónica:</strong> {generatedReport.turtleSummary.pyramidingGuide}
                  </div>
                </div>
              </div>
            )}

            {/* 6. Scenarios Preview */}
            <div>
              <div className="text-[11px] font-mono text-slate-400 font-semibold mb-2 uppercase">
                Matriz de Escenarios a 14 Días
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-lg p-3">
                  <div className="flex justify-between items-center text-xs font-bold text-emerald-400">
                    <span>Alcista</span>
                    <span>{generatedReport.scenarios.bullish.probability}%</span>
                  </div>
                  <div className="text-base font-bold font-mono text-white mt-1">
                    ${generatedReport.scenarios.bullish.target.toFixed(2)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                    {generatedReport.scenarios.bullish.catalyst}
                  </p>
                </div>

                <div className="bg-blue-950/20 border border-blue-500/30 rounded-lg p-3">
                  <div className="flex justify-between items-center text-xs font-bold text-blue-400">
                    <span>Caso Base</span>
                    <span>{generatedReport.scenarios.baseCase.probability}%</span>
                  </div>
                  <div className="text-base font-bold font-mono text-white mt-1">
                    ${generatedReport.scenarios.baseCase.target.toFixed(2)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                    {generatedReport.scenarios.baseCase.description}
                  </p>
                </div>

                <div className="bg-rose-950/20 border border-rose-500/30 rounded-lg p-3">
                  <div className="flex justify-between items-center text-xs font-bold text-rose-400">
                    <span>Bajista</span>
                    <span>{generatedReport.scenarios.bearish.probability}%</span>
                  </div>
                  <div className="text-base font-bold font-mono text-white mt-1">
                    ${generatedReport.scenarios.bearish.target.toFixed(2)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                    {generatedReport.scenarios.bearish.riskFactor}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Action in Dossier */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
              <span className="text-[11px] text-slate-500 font-mono">
                Documento estructurado con diagramación matemática y formato vectorial de alta resolución.
              </span>
              <button
                onClick={handleDownloadPDF}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/10 transition cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Descargar Informe en PDF</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Empty State before first on-demand generation */
        <div className="border border-dashed border-slate-800 rounded-xl p-8 text-center flex flex-col items-center justify-center space-y-3 bg-slate-950/40">
          <div className="w-12 h-12 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white font-mono">
              Informe Listo para Generación a Demanda
            </h4>
            <p className="text-xs text-slate-400 max-w-md mt-1">
              Selecciona el enfoque y perfil de riesgo deseados arriba y presiona <strong className="text-cyan-300">"Generar Informe con Gemini"</strong> para compilar el análisis institucional y habilitar la descarga en PDF.
            </p>
          </div>
          <button
            onClick={handleGenerateReport}
            disabled={isGenerating}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            <span>Generar Ahora para {quote.symbol}</span>
          </button>
        </div>
      )}
    </section>
  );
};
