import React, { useState, useEffect, useCallback } from 'react';
import {
  Newspaper,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Sparkles,
  ShieldAlert,
  Zap,
  Globe,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
} from 'lucide-react';
import { NewsSentimentAnalysis, SentimentPolarity } from '../types';

interface NewsSentimentGaugeCardProps {
  symbol: string;
  companyName?: string;
}

export const NewsSentimentGaugeCard: React.FC<NewsSentimentGaugeCardProps> = ({
  symbol,
  companyName,
}) => {
  const normalizedSymbol = (symbol || '').trim().toUpperCase();
  const companyNameRef = React.useRef<string | undefined>(companyName);
  companyNameRef.current = companyName;
  const activeControllerRef = React.useRef<AbortController | null>(null);
  const requestSeqRef = React.useRef<number>(0);

  const [data, setData] = useState<NewsSentimentAnalysis | null>(null);
  const [rawHeadlines, setRawHeadlines] = useState<Array<{ title: string; publisher: string; link: string; publishedAt: string }>>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'news' | 'sources'>('summary');

  const fetchSentiment = useCallback(
    async (forceRefresh = false, retryCount = 0) => {
      if (!normalizedSymbol) {
        activeControllerRef.current?.abort();
        requestSeqRef.current += 1;
        setIsLoading(false);
        setIsRefreshing(false);
        setError('Selecciona un ticker válido para analizar sus noticias.');
        return;
      }

      // Abort any previous in-flight request (automatic or manual) before starting a new one
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;
      const mySeq = ++requestSeqRef.current;

      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 45000);

      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const currentCompanyName = companyNameRef.current?.trim();
        const requestBody: Record<string, unknown> = {
          symbol: normalizedSymbol,
          forceRefresh,
        };
        if (currentCompanyName && currentCompanyName.toUpperCase() !== normalizedSymbol) {
          requestBody.companyName = currentCompanyName;
        }

        const response = await fetch('/api/stocks/news-sentiment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(requestBody),
        });

        const rawText = await response.text();
        const contentType = response.headers.get('content-type') || '';
        let payload: any = null;
        try {
          payload = rawText ? JSON.parse(rawText) : null;
        } catch {
          payload = null;
        }

        if (requestSeqRef.current !== mySeq || controller.signal.aborted) {
          return;
        }

        if (!response.ok) {
          if (Array.isArray(payload?.rawHeadlines)) {
            setRawHeadlines(payload.rawHeadlines);
          }
          throw new Error(payload?.error || `Error ${response.status} al analizar noticias con Gemini.`);
        }

        const parsedScore = Number(payload?.sentimentScore);
        if (!payload || typeof payload !== 'object' || !Number.isFinite(parsedScore)) {
          if (contentType.includes('text/html') && retryCount < 1 && requestSeqRef.current === mySeq) {
            clearTimeout(timeoutId);
            await new Promise((resolve) => setTimeout(resolve, 1500));
            if (requestSeqRef.current === mySeq && !controller.signal.aborted) {
              return await fetchSentiment(forceRefresh, retryCount + 1);
            }
            return;
          }
          throw new Error(
            `Respuesta inesperada del servidor (HTTP ${response.status}, ${contentType || 'sin tipo'}) al analizar el sentimiento de noticias.`
          );
        }

        const normalized: NewsSentimentAnalysis = {
          ...(payload as NewsSentimentAnalysis),
          sentimentScore: parsedScore,
          keyDrivers: Array.isArray(payload.keyDrivers) ? payload.keyDrivers : [],
          riskSignals: Array.isArray(payload.riskSignals) ? payload.riskSignals : [],
          newsItems: Array.isArray(payload.newsItems) ? payload.newsItems : [],
          groundingSources: Array.isArray(payload.groundingSources) ? payload.groundingSources : [],
        };
        setRawHeadlines([]);
        setData(normalized);
      } catch (err: any) {
        if (requestSeqRef.current !== mySeq) return;
        if (err?.name === 'AbortError') {
          if (timedOut) {
            setError('Tiempo de espera agotado al analizar noticias con Gemini. Pulsa Reintentar.');
          }
          return;
        }
        setError(err?.message || 'No se pudo completar el análisis de sentimiento de noticias.');
      } finally {
        clearTimeout(timeoutId);
        if (requestSeqRef.current === mySeq) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [normalizedSymbol]
  );

  useEffect(() => {
    setData(null);
    setRawHeadlines([]);
    setError(null);
    setActiveTab('summary');
    setIsLoading(Boolean(normalizedSymbol));

    if (!normalizedSymbol) {
      setIsLoading(false);
      setError('Selecciona un ticker válido para analizar sus noticias.');
      return;
    }

    const timer = setTimeout(() => {
      fetchSentiment(false, 0);
    }, 350);

    return () => {
      clearTimeout(timer);
      requestSeqRef.current += 1;
      activeControllerRef.current?.abort();
    };
  }, [normalizedSymbol, fetchSentiment]);

  const getSentimentBadgeConfig = (sentiment: SentimentPolarity) => {
    if (sentiment === 'Bullish') {
      return {
        label: 'Bullish (Alcista)',
        shortLabel: 'BULLISH',
        badgeClass: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
        textClass: 'text-emerald-400',
        hubColor: '#10b981',
        Icon: TrendingUp,
      };
    }
    if (sentiment === 'Bearish') {
      return {
        label: 'Bearish (Bajista)',
        shortLabel: 'BEARISH',
        badgeClass: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
        textClass: 'text-rose-400',
        hubColor: '#f43f5e',
        Icon: TrendingDown,
      };
    }
    return {
      label: 'Neutral',
      shortLabel: 'NEUTRAL',
      badgeClass: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300',
      textClass: 'text-cyan-400',
      hubColor: '#38bdf8',
      Icon: Minus,
    };
  };

  const score = data?.sentimentScore ?? 0;
  const clampedScore = Math.max(-100, Math.min(100, score));
  // -100 -> -90 deg, 0 -> 0 deg, +100 -> +90 deg
  const needleAngle = (clampedScore / 100) * 90;

  const sentimentConfig = getSentimentBadgeConfig(data?.overallSentiment ?? 'Neutral');
  const SentimentIcon = sentimentConfig.Icon;

  const safeNewsItems = Array.isArray(data?.newsItems) ? data.newsItems : [];
  const safeKeyDrivers = Array.isArray(data?.keyDrivers) ? data.keyDrivers : [];
  const safeRiskSignals = Array.isArray(data?.riskSignals) ? data.riskSignals : [];
  const safeGroundingSources = Array.isArray(data?.groundingSources) ? data.groundingSources : [];

  const bullishCount = safeNewsItems.filter((n) => n?.sentiment === 'Bullish').length;
  const neutralCount = safeNewsItems.filter((n) => n?.sentiment === 'Neutral').length;
  const bearishCount = safeNewsItems.filter((n) => n?.sentiment === 'Bearish').length;
  const totalNews = Math.max(1, bullishCount + neutralCount + bearishCount);

  return (
    <div
      id="seccion-sentimiento-noticias-gemini"
      className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4"
    >
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
            <Newspaper className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                Sentimiento de Noticias Financieras (Gemini AI)
              </h3>
              {data && (
                <>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${sentimentConfig.badgeClass}`}
                  >
                    <SentimentIcon className="h-3 w-3" />
                    {sentimentConfig.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border ${
                      data.trendDirection === 'Mejora'
                        ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                        : data.trendDirection === 'Deterioro'
                        ? 'bg-rose-950/60 border-rose-500/30 text-rose-300'
                        : 'bg-slate-950/70 border-slate-700 text-slate-300'
                    }`}
                  >
                    {data.trendDirection === 'Mejora' ? (
                      <ArrowUpRight className="h-3 w-3" />
                    ) : data.trendDirection === 'Deterioro' ? (
                      <ArrowDownRight className="h-3 w-3" />
                    ) : (
                      <Activity className="h-3 w-3" />
                    )}
                    Tendencia: {data.trendDirection}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Análisis NLP en tiempo real con Google Search Grounding sobre titulares recientes de{' '}
              <strong className="text-slate-200">{normalizedSymbol}</strong>
              {companyName ? ` (${companyName})` : ''}
              {data?.analyzedAt && (
                <span className="ml-2 font-mono text-[10px] text-slate-500">
                  • Actualizado {new Date(data.analyzedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Right Header Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs font-mono">
              <button
                onClick={() => setActiveTab('summary')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-cyan-600 text-white font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Resumen
              </button>
              <button
                onClick={() => setActiveTab('news')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  activeTab === 'news'
                    ? 'bg-cyan-600 text-white font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Titulares ({safeNewsItems.length})
              </button>
              <button
                onClick={() => setActiveTab('sources')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  activeTab === 'sources'
                    ? 'bg-cyan-600 text-white font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Fuentes ({safeGroundingSources.length})
              </button>
            </div>
          )}

          <button
            onClick={() => fetchSentiment(true)}
            disabled={isLoading || isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-mono font-medium text-cyan-300 border border-slate-700/80 transition cursor-pointer"
            title="Buscar y re-evaluar las noticias más recientes"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Analizando...' : 'Actualizar'}</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && !data && (
        <div className="py-10 px-4 flex flex-col items-center justify-center text-center space-y-3 bg-slate-950/50 border border-slate-800/70 rounded-xl">
          <div className="relative">
            <div className="w-10 h-10 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
            <Sparkles className="h-4 w-4 text-cyan-300 absolute inset-0 m-auto" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-mono font-semibold text-white">
              Consultando noticias financieras recientes para {normalizedSymbol}...
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Gemini está evaluando titulares, catalizadores y tono de mercado mediante búsqueda web verificada.
            </p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <div className="space-y-3">
          <div className="bg-rose-950/35 border border-rose-500/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-200 text-xs">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-rose-100">No se pudo obtener el sentimiento de noticias</p>
                <p className="text-rose-200/80 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              onClick={() => fetchSentiment(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 font-mono font-semibold transition cursor-pointer shrink-0"
            >
              Reintentar
            </button>
          </div>

          {rawHeadlines.length > 0 && (
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Titulares recientes de Yahoo Finance (sin scoring NLP de Gemini)</span>
                <span>{rawHeadlines.length} noticias</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {rawHeadlines.map((item, idx) => (
                  <a
                    key={idx}
                    href={item.link || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-lg bg-slate-900/70 hover:bg-slate-900 border border-slate-800/80 hover:border-cyan-500/30 transition flex items-start justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono text-slate-400 mb-0.5">
                        {item.publisher} • {item.publishedAt}
                      </div>
                      <p className="text-xs text-slate-200 group-hover:text-cyan-300 line-clamp-2">
                        {item.title}
                      </p>
                    </div>
                    {item.link && (
                      <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0 mt-0.5" />
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty / Idle Fallback State */}
      {!isLoading && !error && !data && (
        <div className="py-8 px-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-950/50 border border-slate-800/70 rounded-xl text-xs text-slate-300">
          <div className="flex items-center gap-2.5">
            <Newspaper className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>
              Listo para analizar titulares recientes de <strong className="text-white">{normalizedSymbol || 'este activo'}</strong>.
            </span>
          </div>
          <button
            onClick={() => fetchSentiment(true)}
            className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-mono font-semibold transition cursor-pointer shrink-0"
          >
            Analizar Noticias
          </button>
        </div>
      )}

      {/* Main Content */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: Semi-Circular Sentiment Trend Gauge (5 cols) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-between p-4 bg-slate-950/75 border border-slate-800/80 rounded-xl">
            <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
              <span>TERMÓMETRO DE SENTIMIENTO</span>
              <span className="text-slate-300">
                Confianza: <strong className="text-cyan-300">{data.confidenceScore}/100</strong>
              </span>
            </div>

            <svg viewBox="0 0 280 165" className="w-full max-w-[280px] overflow-visible select-none my-1">
              <defs>
                <linearGradient id="newsSentimentArcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f43f5e" />
                  <stop offset="30%" stopColor="#fb923c" />
                  <stop offset="50%" stopColor="#64748b" />
                  <stop offset="70%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>

                <filter id="sentimentNeedleShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.65" />
                </filter>
              </defs>

              {/* Background Arc */}
              <path
                d="M 25 140 A 115 115 0 0 1 255 140"
                fill="none"
                stroke="#1e293b"
                strokeWidth="20"
                strokeLinecap="round"
              />

              {/* Sentiment Gradient Arc */}
              <path
                d="M 25 140 A 115 115 0 0 1 255 140"
                fill="none"
                stroke="url(#newsSentimentArcGradient)"
                strokeWidth="18"
                strokeLinecap="round"
                strokeOpacity="0.92"
              />

              {/* Neutral Center Marker (0) */}
              <line
                x1="140"
                y1="25"
                x2="140"
                y2="11"
                stroke="#94a3b8"
                strokeWidth="2"
                strokeDasharray="2 2"
              />
              <text
                x="140"
                y="7"
                textAnchor="middle"
                className="text-[9px] font-mono fill-slate-300 font-bold"
              >
                NEUTRAL (0)
              </text>

              {/* Left Edge Bearish Label */}
              <text x="20" y="158" textAnchor="start" className="text-[9px] font-mono fill-rose-400 font-semibold">
                -100 BAJISTA
              </text>

              {/* Right Edge Bullish Label */}
              <text x="260" y="158" textAnchor="end" className="text-[9px] font-mono fill-emerald-400 font-semibold">
                +100 ALCISTA
              </text>

              {/* Animated Needle */}
              <g
                transform={`rotate(${needleAngle} 140 140)`}
                className="transition-transform duration-700 ease-out"
                filter="url(#sentimentNeedleShadow)"
              >
                <polygon points="136.5,140 140,25 143.5,140" fill="#f8fafc" />
                <line x1="140" y1="140" x2="140" y2="25" stroke={sentimentConfig.hubColor} strokeWidth="1.5" />
              </g>

              {/* Hub */}
              <circle
                cx="140"
                cy="140"
                r="14"
                fill="#0f172a"
                stroke={sentimentConfig.hubColor}
                strokeWidth="3"
              />
              <circle cx="140" cy="140" r="6" fill={sentimentConfig.hubColor} />
            </svg>

            {/* Digital Readout */}
            <div className="flex flex-col items-center -mt-1">
              <div className="flex items-baseline gap-2 font-mono">
                <span className={`text-3xl font-black tracking-tight ${sentimentConfig.textClass}`}>
                  {score > 0 ? `+${score}` : score}
                </span>
                <span className="text-xs font-bold text-slate-400">/ 100</span>
              </div>
              <span className={`text-xs font-mono font-bold tracking-wider mt-0.5 ${sentimentConfig.textClass}`}>
                SESGO {sentimentConfig.shortLabel}
              </span>
            </div>

            {/* Polarity Distribution Bar */}
            <div className="w-full mt-3 pt-3 border-t border-slate-800/80 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span className="text-rose-400">Bajistas: {bearishCount}</span>
                <span className="text-slate-300">Neutrales: {neutralCount}</span>
                <span className="text-emerald-400">Alcistas: {bullishCount}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden flex">
                {bearishCount > 0 && (
                  <div
                    style={{ width: `${(bearishCount / totalNews) * 100}%` }}
                    className="bg-rose-500 h-full transition-all"
                  />
                )}
                {neutralCount > 0 && (
                  <div
                    style={{ width: `${(neutralCount / totalNews) * 100}%` }}
                    className="bg-slate-500 h-full transition-all"
                  />
                )}
                {bullishCount > 0 && (
                  <div
                    style={{ width: `${(bullishCount / totalNews) * 100}%` }}
                    className="bg-emerald-500 h-full transition-all"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Tabbed News & Drivers (7 cols) */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
            {activeTab === 'summary' && (
              <div className="space-y-3">
                {/* Executive Summary */}
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Síntesis del Flujo Informativo
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      Modelo: {data.modelUsed}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{data.executiveSummary}</p>
                </div>

                {/* Drivers vs Risk Signals */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-500/20 space-y-2">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5" />
                      Catalizadores Clave
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {safeKeyDrivers.length > 0 ? (
                        safeKeyDrivers.map((driver, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                            <span>{driver}</span>
                          </li>
                        ))
                      ) : (
                        <li className="text-slate-500 italic">Sin catalizadores destacados.</li>
                      )}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-rose-950/15 border border-rose-500/20 space-y-2">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Señales de Riesgo
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {safeRiskSignals.length > 0 ? (
                        safeRiskSignals.map((risk, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-400 mt-1.5 shrink-0" />
                            <span>{risk}</span>
                          </li>
                        ))
                      ) : (
                        <li className="text-slate-500 italic">Sin riesgos críticos reportados.</li>
                      )}
                    </ul>
                  </div>
                </div>

                {/* Top 2 Headlines Preview */}
                {safeNewsItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Titulares Más Influyentes
                      </span>
                      <button
                        onClick={() => setActiveTab('news')}
                        className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        Ver todos ({safeNewsItems.length}) →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {safeNewsItems.slice(0, 2).map((item, idx) => {
                        const cfg = getSentimentBadgeConfig(item.sentiment);
                        return (
                          <div
                            key={idx}
                            className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 mb-0.5">
                                <span className="font-semibold text-slate-300">{item.source}</span>
                                <span>•</span>
                                <span>{item.publishedAt}</span>
                              </div>
                              <p className="text-xs font-medium text-slate-100 line-clamp-1">
                                {item.headline}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${cfg.badgeClass}`}
                            >
                              {item.sentiment} ({item.impactScore > 0 ? `+${item.impactScore}` : item.impactScore})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'news' && (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {safeNewsItems.length > 0 ? (
                  safeNewsItems.map((item, idx) => {
                    const cfg = getSentimentBadgeConfig(item.sentiment);
                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-950/65 border border-slate-800/80 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-slate-100 leading-snug">
                            {item.headline}
                          </div>
                          <span
                            className={`shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${cfg.badgeClass}`}
                          >
                            {item.sentiment} {item.impactScore > 0 ? `+${item.impactScore}` : item.impactScore}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{item.summary}</p>
                        <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-slate-400">
                          <span>
                            {item.source} • {item.publishedAt}
                          </span>
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                            >
                              <span>Leer artículo</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400 bg-slate-950/50 rounded-xl border border-slate-800">
                    No se extrajeron titulares individuales en esta consulta.
                  </div>
                )}
              </div>
            )}

            {activeTab === 'sources' && (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5 mb-1">
                  <Globe className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Fuentes verificadas vía Google Search Grounding & Yahoo Finance</span>
                </div>
                {safeGroundingSources.length > 0 ? (
                  safeGroundingSources.map((src, idx) => (
                    <a
                      key={idx}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-950/65 hover:bg-slate-900 border border-slate-800/80 hover:border-cyan-500/40 transition text-xs group"
                    >
                      <span className="text-slate-200 group-hover:text-cyan-300 truncate">
                        {src.title}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0" />
                    </a>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400 bg-slate-950/50 rounded-xl border border-slate-800">
                    No hay enlaces de grounding adicionales disponibles para esta consulta.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
