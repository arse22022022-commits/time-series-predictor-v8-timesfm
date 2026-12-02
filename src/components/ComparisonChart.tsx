import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  Brush,
} from 'recharts';
import { ForecastPoint, StockQuote, HQMMKeyLevel } from '../types';
import { formatCurrency } from '../lib/indicators';
import { calculateDonchianChannels } from '../lib/turtleEngine';
import { Eye, EyeOff, Layers, Sparkles, Atom, ZoomIn, Target, Calendar, Cpu } from 'lucide-react';

interface ComparisonChartProps {
  data: ForecastPoint[];
  quote: StockQuote;
  testStartDate?: string;
  futureStartDate?: string;
  keyLevels?: HQMMKeyLevel[];
}

export const ComparisonChart: React.FC<ComparisonChartProps> = ({
  data = [],
  quote,
  testStartDate,
  futureStartDate,
  keyLevels,
}) => {
  const [showLLM, setShowLLM] = useState(true);
  const [showHQMM, setShowHQMM] = useState(true);
  const [showHelmholtz, setShowHelmholtz] = useState(true);
  const [showTimesFM, setShowTimesFM] = useState(true);
  const [showEnsemble, setShowEnsemble] = useState(true);
  const [showBands, setShowBands] = useState(true);
  const [showHQMMLevels, setShowHQMMLevels] = useState(true);
  const [showDonchian, setShowDonchian] = useState(false);
  const [showBrush, setShowBrush] = useState(false);
  const [timeZoom, setTimeZoom] = useState<'all' | '1mo' | '3mo' | '6mo'>('all');

  // Filter data according to client-side quick zoom while always keeping test & future windows
  const filteredData = React.useMemo(() => {
    if (!data || !Array.isArray(data) || data.length === 0) return [];
    if (timeZoom === 'all') return data;
    const testOrFutureIdx = data.findIndex((d) => d.isTestWindow || d.isFuture);
    const histPoints = testOrFutureIdx > 0 ? data.slice(0, testOrFutureIdx) : data;
    const nonHistPoints = testOrFutureIdx > 0 ? data.slice(testOrFutureIdx) : [];

    const keepCount = timeZoom === '1mo' ? 22 : timeZoom === '3mo' ? 66 : 130;
    const slicedHist = histPoints.slice(-keepCount);
    return [...slicedHist, ...nonHistPoints];
  }, [data, timeZoom]);

  // Compute Donchian channels across historical data
  const donchianMap = React.useMemo(() => {
    const history = quote.history || [];
    if (history.length === 0) return new Map<string, { d20U: number; d20L: number; d55U: number; d55L: number }>();
    const d20 = calculateDonchianChannels(history, 20);
    const d55 = calculateDonchianChannels(history, 55);
    const map = new Map<string, { d20U: number; d20L: number; d55U: number; d55L: number }>();
    for (let i = 0; i < history.length; i++) {
      map.set(history[i].date, {
        d20U: d20.upper[i] ?? 0,
        d20L: d20.lower[i] ?? 0,
        d55U: d55.upper[i] ?? 0,
        d55L: d55.lower[i] ?? 0,
      });
    }
    return map;
  }, [quote.history]);

  // Enrich chart data with continuous fractal cone bands [lower, upper] and Donchian channels
  const enrichedData = React.useMemo(() => {
    // Locate boundary between historical/backtest and future points
    const firstFutureIdx = filteredData.findIndex((d) => d.isFuture);
    const lastHistIdx = firstFutureIdx > 0 ? firstFutureIdx - 1 : -1;
    const anchorPrice =
      lastHistIdx >= 0
        ? (filteredData[lastHistIdx].actual ?? quote.currentPrice ?? quote.price)
        : (quote.currentPrice ?? quote.price ?? 100);

    return filteredData.map((d, idx) => {
      const dLevels = donchianMap.get(d.date);
      const donchian20Upper = dLevels && dLevels.d20U > 0 ? dLevels.d20U : null;
      const donchian20Lower = dLevels && dLevels.d20L > 0 ? dLevels.d20L : null;
      const donchian55Upper = dLevels && dLevels.d55U > 0 ? dLevels.d55U : null;
      const donchian55Lower = dLevels && dLevels.d55L > 0 ? dLevels.d55L : null;

      // Connect at the transition point so the cone originates smoothly from the last close
      if (idx === lastHistIdx && anchorPrice != null) {
        return {
          ...d,
          donchian20Upper,
          donchian20Lower,
          donchian55Upper,
          donchian55Lower,
          llmLower: anchorPrice,
          llmUpper: anchorPrice,
          hqmmLower: anchorPrice,
          hqmmUpper: anchorPrice,
          helmholtzLower: anchorPrice,
          helmholtzUpper: anchorPrice,
          timesfmLower: anchorPrice,
          timesfmUpper: anchorPrice,
          ensembleLower: anchorPrice,
          ensembleUpper: anchorPrice,
          llmBand: [anchorPrice, anchorPrice] as [number, number],
          hqmmBand: [anchorPrice, anchorPrice] as [number, number],
          helmholtzBand: [anchorPrice, anchorPrice] as [number, number],
          ensembleBand: [anchorPrice, anchorPrice] as [number, number],
        };
      }

      const hasLlmBand = d.isFuture && d.llmLower != null && d.llmUpper != null;
      const hasHqmmBand = d.isFuture && d.hqmmLower != null && d.hqmmUpper != null;
      const hasHelmBand = d.isFuture && d.helmholtzLower != null && d.helmholtzUpper != null;
      const hasEnsBand = d.isFuture && d.ensembleLower != null && d.ensembleUpper != null;

      return {
        ...d,
        donchian20Upper,
        donchian20Lower,
        donchian55Upper,
        donchian55Lower,
        llmBand: hasLlmBand ? ([d.llmLower!, d.llmUpper!] as [number, number]) : undefined,
        hqmmBand: hasHqmmBand ? ([d.hqmmLower!, d.hqmmUpper!] as [number, number]) : undefined,
        helmholtzBand: hasHelmBand ? ([d.helmholtzLower!, d.helmholtzUpper!] as [number, number]) : undefined,
        ensembleBand: hasEnsBand ? ([d.ensembleLower!, d.ensembleUpper!] as [number, number]) : undefined,
      };
    });
  }, [filteredData, quote, donchianMap]);

  // Compute min and max for Y-Axis padding
  const allValues: number[] = [];
  enrichedData.forEach((d) => {
    if (d.actual != null) allValues.push(d.actual);
    if (showLLM && d.llmPredicted != null) allValues.push(d.llmPredicted);
    if (showHQMM && d.hqmmPredicted != null) allValues.push(d.hqmmPredicted);
    if (showHelmholtz && d.helmholtzPredicted != null) allValues.push(d.helmholtzPredicted);
    if (showTimesFM && d.timesfmPredicted != null) allValues.push(d.timesfmPredicted);
    if (showEnsemble && d.ensemblePredicted != null) allValues.push(d.ensemblePredicted);
    if (showDonchian) {
      if (d.donchian20Upper != null) allValues.push(d.donchian20Upper);
      if (d.donchian20Lower != null) allValues.push(d.donchian20Lower);
    }
    if (showBands) {
      if (showLLM && d.llmLower != null) allValues.push(d.llmLower);
      if (showLLM && d.llmUpper != null) allValues.push(d.llmUpper);
      if (showHQMM && d.hqmmLower != null) allValues.push(d.hqmmLower);
      if (showHQMM && d.hqmmUpper != null) allValues.push(d.hqmmUpper);
      if (showHelmholtz && d.helmholtzLower != null) allValues.push(d.helmholtzLower);
      if (showHelmholtz && d.helmholtzUpper != null) allValues.push(d.helmholtzUpper);
      if (showTimesFM && d.timesfmLower != null) allValues.push(d.timesfmLower);
      if (showTimesFM && d.timesfmUpper != null) allValues.push(d.timesfmUpper);
    }
  });

  const minVal = allValues.length ? Math.min(...allValues) : 100;
  const maxVal = allValues.length ? Math.max(...allValues) : 200;
  const yDomain = [
    Number((minVal * 0.96).toFixed(1)),
    Number((maxVal * 1.04).toFixed(1)),
  ];

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;

    const point: ForecastPoint = payload[0]?.payload;
    if (!point) return null;

    const actual = point.actual;
    const llm = point.llmPredicted;
    const hqmm = point.hqmmPredicted;
    const helm = point.helmholtzPredicted;
    const tfm = point.timesfmPredicted;
    const ens = point.ensemblePredicted;

    return (
      <div className="bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-xs font-mono min-w-[260px]">
        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
          <span className="text-slate-300 font-bold">{label}</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
              point.isFuture
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : point.isTestWindow
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
            }`}
          >
            {point.isFuture ? 'Proyección Futura' : point.isTestWindow ? 'Ventana Test MSE' : 'Histórico Real'}
          </span>
        </div>

        <div className="space-y-1.5">
          {actual != null && (
            <div className="flex items-center justify-between text-slate-200">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="h-2 w-2 rounded-full bg-cyan-400 inline-block" />
                Precio Real:
              </span>
              <span className="font-bold">{formatCurrency(actual, quote.currency)}</span>
            </div>
          )}

          {ens != null && (
            <div className="flex items-center justify-between text-slate-100 bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-500/30">
              <span className="flex items-center gap-1.5 text-indigo-300 font-semibold">
                <span className="h-2 w-2 rounded-full bg-indigo-400 inline-block" />
                Ensemble Óptimo:
              </span>
              <span className="font-bold text-indigo-200">{formatCurrency(ens, quote.currency)}</span>
            </div>
          )}

          {llm != null && (
            <div className="flex items-center justify-between text-slate-200">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400 inline-block" />
                Predicción LLM:
              </span>
              <span className="font-bold">{formatCurrency(llm, quote.currency)}</span>
            </div>
          )}

          {hqmm != null && (
            <div className="flex items-center justify-between text-slate-200">
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="h-2 w-2 rounded-full bg-amber-400 inline-block" />
                Predicción HQMM:
              </span>
              <span className="font-bold">{formatCurrency(hqmm, quote.currency)}</span>
            </div>
          )}

          {helm != null && (
            <div className="flex items-center justify-between text-slate-200">
              <span className="flex items-center gap-1.5 text-violet-400">
                <span className="h-2 w-2 rounded-full bg-violet-400 inline-block" />
                Predicción VAE Temporal:
              </span>
              <span className="font-bold">{formatCurrency(helm, quote.currency)}</span>
            </div>
          )}

          {tfm != null && (
            <div className="flex items-center justify-between text-slate-200">
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="h-2 w-2 rounded-full bg-rose-400 inline-block" />
                Predicción TimesFM 3.0:
              </span>
              <span className="font-bold">{formatCurrency(tfm, quote.currency)}</span>
            </div>
          )}

          {showDonchian && point.donchian20Upper != null && (
            <div className="pt-1.5 border-t border-slate-800 space-y-1 text-[11px]">
              <div className="flex items-center justify-between text-amber-300">
                <span className="flex items-center gap-1">🐢 Donchian 20d Techo:</span>
                <span className="font-bold">{formatCurrency(point.donchian20Upper, quote.currency)}</span>
              </div>
              {point.donchian20Lower != null && (
                <div className="flex items-center justify-between text-amber-400/80">
                  <span className="flex items-center gap-1">🐢 Donchian 20d Suelo:</span>
                  <span className="font-bold">{formatCurrency(point.donchian20Lower, quote.currency)}</span>
                </div>
              )}
            </div>
          )}

          {/* Error comparisons if test window */}
          {point.isTestWindow && actual != null && (
            <div className="pt-2 border-t border-slate-800 space-y-1 text-[11px]">
              {ens != null && (
                <div className="flex justify-between text-indigo-300 font-semibold">
                  <span>Error Ensemble (Δ):</span>
                  <span>
                    {(ens - actual > 0 ? '+' : '') + (ens - actual).toFixed(2)} ({(((ens - actual) / actual) * 100).toFixed(2)}%)
                  </span>
                </div>
              )}
              {llm != null && (
                <div className="flex justify-between text-slate-400">
                  <span>Error LLM (Δ):</span>
                  <span className={Math.abs(llm - actual) < 1 ? 'text-emerald-400' : 'text-slate-300'}>
                    {(llm - actual > 0 ? '+' : '') + (llm - actual).toFixed(2)} ({(((llm - actual) / actual) * 100).toFixed(2)}%)
                  </span>
                </div>
              )}
              {hqmm != null && (
                <div className="flex justify-between text-slate-400">
                  <span>Error HQMM (Δ):</span>
                  <span className={Math.abs(hqmm - actual) < 1 ? 'text-emerald-400' : 'text-slate-300'}>
                    {(hqmm - actual > 0 ? '+' : '') + (hqmm - actual).toFixed(2)} ({(((hqmm - actual) / actual) * 100).toFixed(2)}%)
                  </span>
                </div>
              )}
              {helm != null && (
                <div className="flex justify-between text-slate-400">
                  <span>Error VAE Temporal (Δ):</span>
                  <span className={Math.abs(helm - actual) < 1 ? 'text-violet-400' : 'text-slate-300'}>
                    {(helm - actual > 0 ? '+' : '') + (helm - actual).toFixed(2)} ({(((helm - actual) / actual) * 100).toFixed(2)}%)
                  </span>
                </div>
              )}
              {tfm != null && (
                <div className="flex justify-between text-slate-400">
                  <span>Error TimesFM 3.0 (Δ):</span>
                  <span className={Math.abs(tfm - actual) < 1 ? 'text-rose-400' : 'text-slate-300'}>
                    {(tfm - actual > 0 ? '+' : '') + (tfm - actual).toFixed(2)} ({(((tfm - actual) / actual) * 100).toFixed(2)}%)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Confidence Intervals if future */}
          {point.isFuture && (
            <div className="pt-2 border-t border-slate-800 space-y-1.5 text-[10px]">
              {showBands && point.ensembleLower != null && point.ensembleUpper != null && (
                <div className="flex items-center justify-between bg-indigo-950/40 border border-indigo-500/30 px-2 py-1 rounded">
                  <span className="text-indigo-300 font-semibold">Banda 95% Ensemble:</span>
                  <span className="text-indigo-200 font-bold">
                    {formatCurrency(point.ensembleLower, quote.currency)} — {formatCurrency(point.ensembleUpper, quote.currency)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800/80 rounded-xl p-4 sm:p-5 shadow-sm">
      {/* Chart Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/80">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <span>Gráfica Predictiva Comparativa: Serie Temporal vs Proyecciones</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cotización Real • Validación Holdout (Test MSE) • Proyecciones Futuras (Ensemble, LLM y HQMM)
          </p>
        </div>

        {/* View toggles & Quick Zoom */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Quick Zoom Filters */}
          <div className="flex items-center bg-slate-950/90 p-0.5 rounded-lg border border-slate-800 text-[11px] font-mono mr-1">
            {(['1mo', '3mo', '6mo', 'all'] as const).map((z) => (
              <button
                key={z}
                onClick={() => setTimeZoom(z)}
                className={`px-2 py-0.5 rounded transition cursor-pointer ${
                  timeZoom === z
                    ? 'bg-slate-800 text-cyan-300 font-bold border border-slate-700/80'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {z === '1mo' ? '1M' : z === '3mo' ? '3M' : z === '6mo' ? '6M' : 'Todo'}
              </button>
            ))}
          </div>

          {/* Toggle Ensemble */}
          <button
            id="toggle-ensemble-series"
            onClick={() => setShowEnsemble(!showEnsemble)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showEnsemble
                ? 'bg-slate-950 text-indigo-300 border-indigo-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${showEnsemble ? 'bg-indigo-400' : 'bg-slate-600'}`} />
            <span>Ensemble</span>
          </button>

          {/* Toggle LLM */}
          <button
            id="toggle-llm-series"
            onClick={() => setShowLLM(!showLLM)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showLLM
                ? 'bg-slate-950 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${showLLM ? 'bg-emerald-400' : 'bg-slate-600'}`} />
            <span>LLM</span>
          </button>

          {/* Toggle HQMM */}
          <button
            id="toggle-hqmm-series"
            onClick={() => setShowHQMM(!showHQMM)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showHQMM
                ? 'bg-slate-950 text-amber-300 border-amber-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${showHQMM ? 'bg-amber-400' : 'bg-slate-600'}`} />
            <span>HQMM</span>
          </button>

          {/* Toggle VAE Temporal */}
          <button
            id="toggle-vae-series"
            onClick={() => setShowHelmholtz(!showHelmholtz)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showHelmholtz
                ? 'bg-slate-950 text-violet-300 border-violet-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
            title="Mostrar u ocultar predicciones del VAE Temporal con regularización variacional"
          >
            <span className={`h-2 w-2 rounded-full ${showHelmholtz ? 'bg-violet-400' : 'bg-slate-600'}`} />
            <span>VAE Temporal</span>
          </button>

          {/* Toggle TimesFM 3.0 */}
          <button
            id="toggle-timesfm-series"
            onClick={() => setShowTimesFM(!showTimesFM)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showTimesFM
                ? 'bg-slate-950 text-rose-300 border-rose-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
            title="Mostrar u ocultar proyección zero-shot de Google TimesFM 3.0 (PyTorch 330M)"
          >
            <span className={`h-2 w-2 rounded-full ${showTimesFM ? 'bg-rose-400' : 'bg-slate-600'}`} />
            <span>TimesFM 3.0</span>
          </button>

          {/* Toggle Confidence Bands */}
          <button
            id="toggle-confidence-bands"
            onClick={() => setShowBands(!showBands)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showBands
                ? 'bg-slate-950 text-slate-300 border-slate-700'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
          >
            <Layers className="h-3 w-3 text-slate-400" />
            <span>Bandas 95%</span>
          </button>

          {/* Toggle HQMM Levels */}
          {keyLevels && keyLevels.length > 0 && (
            <button
              id="toggle-hqmm-levels-lines"
              onClick={() => setShowHQMMLevels(!showHQMMLevels)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
                showHQMMLevels
                  ? 'bg-slate-950 text-amber-300 border-amber-500/40'
                  : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
              }`}
              title="Mostrar u ocultar líneas de niveles clave R1, S1 y Pivote HQMM"
            >
              <Atom className="h-3 w-3 text-amber-400" />
              <span>Niveles HQMM</span>
            </button>
          )}

          {/* Toggle Donchian Channels (Tortugas) */}
          <button
            id="toggle-donchian-series"
            onClick={() => setShowDonchian(!showDonchian)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showDonchian
                ? 'bg-slate-950 text-amber-300 border-amber-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800 line-through opacity-60'
            }`}
            title="Mostrar u ocultar Canales de Donchian 20d (Sistema de las Tortugas)"
          >
            <span role="img" aria-label="turtle">🐢</span>
            <span>Donchian 20d</span>
          </button>

          {/* Toggle Brush/Zoom Slider */}
          <button
            id="toggle-zoom-slider"
            onClick={() => setShowBrush(!showBrush)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer border ${
              showBrush
                ? 'bg-slate-950 text-cyan-300 border-cyan-500/40'
                : 'bg-slate-950/40 text-slate-500 border-slate-800'
            }`}
          >
            <ZoomIn className="h-3 w-3 text-cyan-400" />
            <span>Slider Zoom</span>
          </button>
        </div>
      </div>

      {/* Main Chart Canvas */}
      <div className="h-[380px] sm:h-[440px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={enrichedData} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
            <defs>
              {/* Gradient for Historical Area */}
              <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
              </linearGradient>

              {/* High-Contrast Vibrant Gradient for LLM 95% Future Band */}
              <linearGradient id="llmBandGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.45} />
                <stop offset="50%" stopColor="#059669" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#047857" stopOpacity={0.22} />
              </linearGradient>

              {/* High-Contrast Vibrant Gradient for HQMM 95% Future Band */}
              <linearGradient id="hqmmBandGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.45} />
                <stop offset="50%" stopColor="#d97706" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#b45309" stopOpacity={0.22} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} vertical={false} />

            <XAxis
              dataKey="date"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: '#334155' }}
              minTickGap={24}
              tickFormatter={(str) => {
                const parts = str.split('-');
                return parts.length === 3 ? `${parts[1]}/${parts[2]}` : str;
              }}
            />

            <YAxis
              domain={yDomain}
              stroke="#64748b"
              fontSize={11}
              orientation="right"
              tickLine={false}
              axisLine={{ stroke: '#334155' }}
              tickFormatter={(v) => `${v}`}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Test Window Background Reference Area */}
            {testStartDate && futureStartDate && (
              <ReferenceArea
                {...({
                  x1: testStartDate,
                  x2: futureStartDate,
                  fill: '#f59e0b',
                  fillOpacity: 0.07,
                  stroke: '#f59e0b',
                  strokeDasharray: '3 3',
                } as any)}
              />
            )}

            {/* Future Projection Background Reference Area (Subtle so bands stand out clearly) */}
            {futureStartDate && (
              <ReferenceArea
                {...({
                  x1: futureStartDate,
                  fill: '#8b5cf6',
                  fillOpacity: 0.03,
                  stroke: '#8b5cf6',
                  strokeDasharray: '3 3',
                  strokeOpacity: 0.35,
                } as any)}
              />
            )}

            {/* Divider line between Test Window and Future Projection */}
            {futureStartDate && (
              <ReferenceLine
                x={futureStartDate}
                stroke="#a855f7"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                label={{
                  value: 'Hoy / Inicio Futuro',
                  fill: '#c084fc',
                  fontSize: 10,
                  position: 'top',
                }}
              />
            )}

            {/* HQMM Key Horizontal Levels Reference Lines (R1, S1, Pivote) */}
            {showHQMMLevels && keyLevels && keyLevels.length > 0 && (
              <>
                {keyLevels.map((lvl) => {
                  const isR1 = lvl.shortName === 'R1';
                  const isS1 = lvl.shortName === 'S1';
                  const isP = lvl.shortName === 'P';
                  if (!isR1 && !isS1 && !isP) return null;

                  const strokeColor = isR1 ? '#10b981' : isS1 ? '#f43f5e' : '#38bdf8';
                  const labelText = `${lvl.shortName} HQMM (${formatCurrency(lvl.price, quote.currency)})`;

                  return (
                    <ReferenceLine
                      key={lvl.id}
                      y={lvl.price}
                      stroke={strokeColor}
                      strokeWidth={lvl.isCrossed ? 1.75 : 1}
                      strokeDasharray={lvl.isCrossed ? '3 2' : '4 4'}
                      label={{
                        value: labelText,
                        fill: strokeColor,
                        fontSize: 10,
                        position: 'right',
                      }}
                    />
                  );
                })}
              </>
            )}

            {/* Highlighted 95% Confidence Band Areas (Bounded between Lower and Upper) */}
            {showBands && showLLM && (
              <Area
                type="monotone"
                dataKey="llmBand"
                stroke="#10b981"
                strokeWidth={1.2}
                strokeOpacity={0.6}
                fill="url(#llmBandGradient)"
                name="Banda 95% LLM"
                isAnimationActive={false}
              />
            )}

            {showBands && showHQMM && (
              <Area
                type="monotone"
                dataKey="hqmmBand"
                stroke="#f59e0b"
                strokeWidth={1.2}
                strokeOpacity={0.6}
                fill="url(#hqmmBandGradient)"
                name="Banda 95% HQMM"
                isAnimationActive={false}
              />
            )}

            {/* Crisp Upper & Lower Boundary Contour Lines for LLM */}
            {showBands && showLLM && (
              <>
                <Line
                  type="monotone"
                  dataKey="llmUpper"
                  stroke="#34d399"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Superior LLM (95%)"
                />
                <Line
                  type="monotone"
                  dataKey="llmLower"
                  stroke="#34d399"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Inferior LLM (95%)"
                />
              </>
            )}

            {/* Crisp Upper & Lower Boundary Contour Lines for HQMM */}
            {showBands && showHQMM && (
              <>
                <Line
                  type="monotone"
                  dataKey="hqmmUpper"
                  stroke="#fbbf24"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Superior HQMM (95%)"
                />
                <Line
                  type="monotone"
                  dataKey="hqmmLower"
                  stroke="#fbbf24"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Inferior HQMM (95%)"
                />
              </>
            )}

            {/* Crisp Upper & Lower Boundary Contour Lines for VAE Temporal */}
            {showBands && showHelmholtz && (
              <>
                <Line
                  type="monotone"
                  dataKey="helmholtzUpper"
                  stroke="#c084fc"
                  strokeWidth={1.75}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Superior VAE (95%)"
                />
                <Line
                  type="monotone"
                  dataKey="helmholtzLower"
                  stroke="#c084fc"
                  strokeWidth={1.75}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Inferior VAE (95%)"
                />
              </>
            )}

            {/* Ground Truth Historical Price Line */}
            <Area
              type="monotone"
              dataKey="actual"
              stroke="#06b6d4"
              strokeWidth={2.5}
              fill="url(#actualGradient)"
              name="Cotización Real"
              dot={false}
              activeDot={{ r: 5, fill: '#22d3ee', stroke: '#083344', strokeWidth: 2 }}
            />

            {/* Ensemble Stacking Prediction Line (Weighted optimal synthesis) */}
            {showEnsemble && (
              <Line
                type="monotone"
                dataKey="ensemblePredicted"
                stroke="#818cf8"
                strokeWidth={3}
                name="Predicción Ensemble"
                dot={{ r: 3, fill: '#6366f1' }}
                activeDot={{ r: 6, fill: '#a5b4fc', stroke: '#312e81', strokeWidth: 2 }}
              />
            )}

            {/* LLM Prediction Line (Backtest + Future) */}
            {showLLM && (
              <Line
                type="monotone"
                dataKey="llmPredicted"
                stroke="#10b981"
                strokeWidth={2}
                strokeDasharray="4 4"
                name="Modelo LLM"
                dot={{ r: 2, fill: '#10b981' }}
                activeDot={{ r: 4, fill: '#34d399', stroke: '#064e3b', strokeWidth: 2 }}
              />
            )}

            {/* HQMM Prediction Line (Backtest + Future) */}
            {showHQMM && (
              <Line
                type="monotone"
                dataKey="hqmmPredicted"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="2 2"
                name="Modelo HQMM"
                dot={{ r: 2, fill: '#f59e0b' }}
                activeDot={{ r: 4, fill: '#fbbf24', stroke: '#451a03', strokeWidth: 2 }}
              />
            )}

            {/* Temporal VAE Prediction Line (Backtest + Future) */}
            {showHelmholtz && (
              <Line
                type="monotone"
                dataKey="helmholtzPredicted"
                stroke="#a855f7"
                strokeWidth={2.2}
                strokeDasharray="3 3"
                name="VAE Temporal (Variacional)"
                dot={{ r: 2, fill: '#a855f7' }}
                activeDot={{ r: 5, fill: '#d8b4fe', stroke: '#581c87', strokeWidth: 2 }}
              />
            )}

            {/* Google TimesFM 3.0 Prediction Line & Quantile Bounds (P10-P90) */}
            {showBands && showTimesFM && (
              <>
                <Line
                  type="monotone"
                  dataKey="timesfmUpper"
                  stroke="#fb7185"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Superior TimesFM 3.0 (P90)"
                />
                <Line
                  type="monotone"
                  dataKey="timesfmLower"
                  stroke="#fb7185"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                  name="Límite Inferior TimesFM 3.0 (P10)"
                />
              </>
            )}
            {showTimesFM && (
              <Line
                type="monotone"
                dataKey="timesfmPredicted"
                stroke="#f43f5e"
                strokeWidth={2.2}
                strokeDasharray="5 2"
                name="Google TimesFM 3.0"
                dot={{ r: 2, fill: '#f43f5e' }}
                activeDot={{ r: 5, fill: '#fda4af', stroke: '#881337', strokeWidth: 2 }}
              />
            )}

            {/* Donchian Channels (Tortugas) */}
            {showDonchian && (
              <>
                <Line
                  type="stepAfter"
                  dataKey="donchian20Upper"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  name="Donchian 20d Techo (Ruptura Long)"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="stepAfter"
                  dataKey="donchian20Lower"
                  stroke="#d97706"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  name="Donchian 20d Suelo (Ruptura Short)"
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            )}

            {/* Interactive Brush Slider if enabled */}
            {showBrush && (
              <Brush
                dataKey="date"
                height={30}
                stroke="#38bdf8"
                fill="#0f172a"
                travellerWidth={10}
                tickFormatter={(str) => {
                  const parts = str.split('-');
                  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : str;
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Chart Legend & Context Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 font-mono">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 inline-block" />
            <span className="text-slate-200">Cotización Real</span>
          </span>

          {showEnsemble && (
            <span className="flex items-center gap-1.5 font-mono">
              <span className="h-1 w-3.5 bg-indigo-400 rounded inline-block" />
              <span className="text-indigo-300 font-semibold">Ensemble Ponderado</span>
            </span>
          )}

          <span className="flex items-center gap-1.5 font-mono">
            <span className="h-0.5 w-3 border-t-2 border-dashed border-emerald-400 inline-block" />
            <span className="text-emerald-300">LLM Time-Series</span>
          </span>

          <span className="flex items-center gap-1.5 font-mono">
            <span className="h-0.5 w-3 border-t-2 border-dotted border-amber-400 inline-block" />
            <span className="text-amber-300">HQMM Cuántico</span>
          </span>

          <span className="flex items-center gap-1.5 font-mono">
            <span className="h-0.5 w-3 border-t-2 border-dashed border-violet-400 inline-block" />
            <span className="text-violet-300">VAE Temporal</span>
          </span>

          <span className="flex items-center gap-1.5 font-mono">
            <span className="h-0.5 w-3 border-t-2 border-dashed border-rose-400 inline-block" />
            <span className="text-rose-300">TimesFM 3.0 (Google)</span>
          </span>

          {showBands && (
            <span className="flex items-center gap-1.5 font-mono">
              <span className="h-2 w-3 rounded-sm bg-purple-500/30 border border-purple-400/50 inline-block" />
              <span className="text-purple-300">Bandas de Confianza 95%</span>
            </span>
          )}

          <span className="flex items-center gap-1.5 font-mono">
            <span className="h-2 w-2 rounded bg-purple-500/40 inline-block" />
            <span>Zona Proyección Futura</span>
          </span>
        </div>

        <div className="text-[11px] font-mono text-slate-500">
          Validación: Ventana holdout con precios reales cerrados
        </div>
      </div>
    </div>
  );
};

