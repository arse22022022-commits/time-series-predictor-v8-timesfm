import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Cpu,
  BarChart2,
  GitBranch,
  RefreshCw,
  FileDown,
  Sparkles,
  Bell,
} from 'lucide-react';
import { StockQuote, QuantumRegimePoint, FractalMetrics, HQMMKeyLevel } from '../types';
import { formatCurrency } from '../lib/indicators';

interface StockOverviewProps {
  quote: StockQuote;
  latestRegime?: QuantumRegimePoint;
  rsi?: number | null;
  confidenceScore?: number;
  fractal?: FractalMetrics;
  range?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  keyLevels?: HQMMKeyLevel[];
  onScrollToNotifications?: () => void;
  onScrollToVolatilityAlert?: () => void;
  onDownloadPDF?: () => void;
  notificationsCount?: number;
  hasCriticalNotifications?: boolean;
  onOpenNotifications?: () => void;
  onOpenHelmholtz?: () => void;
  onConfigureReport?: () => void;
}

export const StockOverview: React.FC<StockOverviewProps> = ({
  quote,
  latestRegime,
  rsi,
  confidenceScore,
  fractal,
  range,
  onRefresh,
  isRefreshing = false,
  onScrollToNotifications,
  onDownloadPDF,
  notificationsCount = 0,
  hasCriticalNotifications = false,
  onOpenNotifications,
  onConfigureReport,
}) => {
  const isPositive = quote.change >= 0;

  const formattedTradeTime = React.useMemo(() => {
    if (quote.regularMarketTime) {
      return new Date(quote.regularMarketTime).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (quote.lastUpdated) {
      return new Date(quote.lastUpdated).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return null;
  }, [quote.regularMarketTime, quote.lastUpdated]);

  // 52-week range positioning percentage
  let rangePercent = 50;
  if (quote.high52 && quote.low52 && quote.high52 > quote.low52) {
    rangePercent = Math.min(
      100,
      Math.max(0, ((quote.currentPrice - quote.low52) / (quote.high52 - quote.low52)) * 100)
    );
  }

  const regimeColor =
    latestRegime?.dominantRegime === 'Bullish'
      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
      : latestRegime?.dominantRegime === 'Bearish'
      ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
      : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';

  return (
    <div className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* 1. Main Quote & Summary Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Ticker, Name, Price, and Changes */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-mono">
              {quote.symbol}
            </span>
            <span className="text-sm sm:text-base font-semibold text-slate-300 truncate max-w-sm">
              {quote.name}
            </span>
            <span className="text-xs font-mono uppercase font-semibold text-slate-400">
              · {quote.currency}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight tabular-nums">
              {formatCurrency(quote.currentPrice, quote.currency)}
            </span>
            <span
              className={`inline-flex items-center text-xs sm:text-sm font-bold font-mono px-2.5 py-1 rounded-md tabular-nums ${
                isPositive
                  ? 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/30'
                  : 'text-rose-300 bg-rose-500/15 border border-rose-500/30'
              }`}
            >
              {isPositive ? (
                <TrendingUp className="h-4 w-4 mr-1 inline" />
              ) : (
                <TrendingDown className="h-4 w-4 mr-1 inline" />
              )}
              {isPositive ? '+' : ''}
              {(quote.change ?? 0).toFixed(2)} ({isPositive ? '+' : ''}
              {(quote.changePercent ?? 0).toFixed(2)}%)
            </span>

            {/* Quiet Market & Data Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-mono text-slate-400 font-medium">
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-200 font-semibold">
                {quote.isMarketOpen ? 'Mercado Abierto' : 'Cierre Oficial'}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Retardo Yahoo ~15m</span>
              {formattedTradeTime && (
                <span className="text-slate-300 font-semibold tabular-nums">({formattedTradeTime})</span>
              )}
            </div>
          </div>

          {/* Intraday Range Session */}
          {quote.dayHigh != null && quote.dayLow != null && (
            <div className="flex items-center gap-2 text-xs sm:text-sm font-mono text-slate-300 pt-0.5">
              <span className="text-slate-400 font-medium">Sesión:</span>
              <span>
                Mín: <strong className="font-bold text-white tabular-nums">{formatCurrency(quote.dayLow, quote.currency)}</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                Máx: <strong className="font-bold text-white tabular-nums">{formatCurrency(quote.dayHigh, quote.currency)}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Right: Clean Primary Utility Actions */}
        <div className="flex flex-wrap items-center gap-2 lg:justify-end shrink-0">
          {(onOpenNotifications || onScrollToNotifications) && (
            <button
              type="button"
              id="btn-stockoverview-alerts"
              onClick={() => {
                if (onOpenNotifications) {
                  onOpenNotifications();
                } else if (onScrollToNotifications) {
                  onScrollToNotifications();
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                hasCriticalNotifications
                  ? 'bg-rose-500/20 text-rose-200 border-rose-500/50 hover:bg-rose-500/30'
                  : (notificationsCount || 0) > 0
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/40 hover:bg-amber-500/25'
                  : 'bg-slate-800/90 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
              }`}
              title="Centro de Alertas y Notificaciones HQMM"
            >
              <Bell className={`h-4 w-4 ${hasCriticalNotifications ? 'text-rose-400' : (notificationsCount || 0) > 0 ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>Alertas</span>
              {(notificationsCount || 0) > 0 && (
                <span className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums ${
                  hasCriticalNotifications ? 'bg-rose-500 text-white' : 'bg-amber-500/25 text-amber-200'
                }`}>
                  {notificationsCount}
                </span>
              )}
            </button>
          )}

          {onRefresh && (
            <button
              id="btn-refresh-quote-live"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold text-slate-200 bg-slate-800/90 hover:bg-slate-800 hover:text-white border border-slate-700 transition cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              title="Actualizar cotización ahora con Yahoo Finance"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-cyan-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Actualizando' : 'Actualizar'}</span>
            </button>
          )}

          {onConfigureReport && (
            <button
              type="button"
              id="btn-stockoverview-configure"
              onClick={onConfigureReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold text-slate-200 bg-slate-800/90 hover:bg-slate-800 hover:text-cyan-300 border border-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
              title="Configurar parámetros del informe PDF institucional"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>Informe</span>
            </button>
          )}

          {onDownloadPDF && (
            <button
              id="btn-stockoverview-download-pdf"
              onClick={onDownloadPDF}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition cursor-pointer whitespace-nowrap shrink-0"
              title="Descargar informe bursátil en PDF"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Four Quantitative Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-800/60">
        {/* 1. Quantum Regime State */}
        <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-xs sm:text-sm uppercase tracking-wider text-slate-200 font-bold flex items-center gap-1.5 mb-2 font-mono">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <span>Estado HQMM</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-sm sm:text-base font-mono font-black px-3 py-1 rounded-md border ${regimeColor}`}>
                {latestRegime?.dominantRegime || 'Superposición'}
              </span>
            </div>
          </div>
          {latestRegime && (
            <div className="text-xs sm:text-sm text-slate-200 mt-2.5 font-mono font-bold tabular-nums">
              P(Bull): {((latestRegime.bullishProb ?? 0.5) * 100).toFixed(0)}% · P(Bear):{' '}
              {((latestRegime.bearishProb ?? 0.5) * 100).toFixed(0)}%
            </div>
          )}
        </div>

        {/* 2. Fractal Hurst Exponent Badge */}
        <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-xs sm:text-sm uppercase tracking-wider text-slate-200 font-bold flex items-center justify-between mb-2 font-mono">
              <span className="flex items-center gap-1.5">
                <GitBranch className="h-4 w-4 text-indigo-400" />
                <span>Memoria Fractal</span>
              </span>
              {range && (
                <span className="text-xs font-mono font-bold text-slate-200 bg-slate-800 px-2 py-0.5 rounded border border-slate-700/60">
                  {range.toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-mono font-black text-indigo-300 tabular-nums">
                {fractal ? `H = ${(fractal.hurstExponent ?? 0.5).toFixed(3)}` : 'H = 0.500'}
              </span>
            </div>
          </div>
          <div className="text-xs sm:text-sm font-mono text-slate-200 mt-2 truncate font-semibold">
            {fractal?.regime === 'Persistent'
              ? `Tendencial (D = ${(fractal.fractalDimension ?? 1.5).toFixed(2)})`
              : fractal?.regime === 'Anti-Persistent'
              ? 'Reversión a media'
              : 'Browniano (Aleatorio)'}
          </div>
        </div>

        {/* 3. RSI Momentum Indicator */}
        <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-xs sm:text-sm uppercase tracking-wider text-slate-200 font-bold flex items-center gap-1.5 mb-2 font-mono">
              <BarChart2 className="h-4 w-4 text-emerald-400" />
              <span>RSI (14 días)</span>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl sm:text-2xl font-mono font-black text-white tabular-nums">
                {rsi != null ? rsi.toFixed(1) : '52.4'}
              </span>
              <span className="text-xs sm:text-sm font-mono font-bold text-emerald-300">
                {rsi != null && rsi > 70
                  ? 'Sobrecompra'
                  : rsi != null && rsi < 30
                  ? 'Sobrevendido'
                  : 'Neutro'}
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-emerald-400 h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(0, rsi ?? 50))}%` }}
            />
          </div>
        </div>

        {/* 4. Time-LLM Model Confidence */}
        <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-xs sm:text-sm uppercase tracking-wider text-slate-200 font-bold flex items-center gap-1.5 mb-2 font-mono">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <span>Confianza LLM</span>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl sm:text-2xl font-mono font-black text-cyan-300 tabular-nums">
                {confidenceScore ?? 80}%
              </span>
              <span className="text-xs sm:text-sm font-mono font-bold text-slate-200">IC 95%</span>
            </div>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-cyan-400 h-full rounded-full transition-all"
              style={{ width: `${confidenceScore ?? 80}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. 52-Week Range Bar */}
      {quote.high52 && quote.low52 && (
        <div className="pt-2 border-t border-slate-800/60">
          <div className="flex items-center justify-between text-xs sm:text-sm font-mono text-slate-200 mb-1.5">
            <span>
              Mín 52s: <strong className="text-white font-bold text-sm sm:text-base tabular-nums">{formatCurrency(quote.low52, quote.currency)}</strong>
            </span>
            <span className="text-slate-300 font-bold">Rango Anual (52 Semanas)</span>
            <span>
              Máx 52s: <strong className="text-white font-bold text-sm sm:text-base tabular-nums">{formatCurrency(quote.high52, quote.currency)}</strong>
            </span>
          </div>
          <div className="relative w-full bg-slate-950 h-2.5 rounded-full border border-slate-800 overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-slate-800 rounded-full"
              style={{ width: '100%' }}
            />
            <div
              className="absolute top-0 bottom-0 w-3 bg-cyan-400 rounded-full -translate-x-1.5 shadow-sm shadow-cyan-400/50"
              style={{ left: `${rangePercent}%` }}
              title={`Precio Actual: ${formatCurrency(quote.currentPrice, quote.currency)}`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
