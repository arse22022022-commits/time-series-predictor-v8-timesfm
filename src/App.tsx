import React, { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import { Header } from './components/Header';
import { StockOverview } from './components/StockOverview';
import { FractalMomentumGauge } from './components/FractalMomentumGauge';
import { ComparisonChart } from './components/ComparisonChart';
import { MetricsComparisonCard } from './components/MetricsComparisonCard';
import { PerformanceHeatmap } from './components/PerformanceHeatmap';
import { FractalAnalysisView } from './components/FractalAnalysisView';
import { QuantumRegimeView } from './components/QuantumRegimeView';
import { LLMAnalysisPanel } from './components/LLMAnalysisPanel';
import { AIModelSynthesisView } from './components/AIModelSynthesisView';
import { ModelExplanationModal } from './components/ModelExplanationModal';
import { HQMMVisualNotificationsBanner } from './components/HQMMVisualNotificationsBanner';
import { HQMMNotificationsCenterModal } from './components/HQMMNotificationsCenterModal';
import { VolatilityAlertCard } from './components/VolatilityAlertCard';
import { CorwinSchultzLiquidityCard } from './components/CorwinSchultzLiquidityCard';
import { TurtleTradingPanel } from './components/TurtleTradingPanel';
import { OutlierHunterRadarCard } from './components/OutlierHunterRadarCard';
import { NewsSentimentGaugeCard } from './components/NewsSentimentGaugeCard';
import { DashboardRiskStrip } from './components/DashboardRiskStrip';
import { detectHQMMKeyLevels } from './lib/hqmmLevelsDetector';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ForecastResult, AppTab, ScannedTickerResult } from './types';
import { calculateRSI } from './lib/indicators';
import { downloadInstitutionalStockPDF } from './lib/pdfReportGenerator';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(() =>
    factory().catch((err) => {
      const msg = String(err?.message || err);
      const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(msg);
      const alreadyReloaded = sessionStorage.getItem('quantum_ts_chunk_reloaded') === '1';
      if (isChunkError && !alreadyReloaded) {
        sessionStorage.setItem('quantum_ts_chunk_reloaded', '1');
        window.location.reload();
        return new Promise<never>(() => {});
      }
      sessionStorage.removeItem('quantum_ts_chunk_reloaded');
      throw err;
    })
  );
}

const PortfolioView = lazyWithRetry(() => import('./components/PortfolioView').then((m) => ({ default: m.PortfolioView })));
const IndexScannerView = lazyWithRetry(() => import('./components/IndexScannerView').then((m) => ({ default: m.IndexScannerView })));
const TickerReportSection = lazyWithRetry(() => import('./components/TickerReportSection').then((m) => ({ default: m.TickerReportSection })));
const BacktestSimulationView = lazyWithRetry(() => import('./components/BacktestSimulationView').then((m) => ({ default: m.BacktestSimulationView })));
const TemporalVaeView = lazyWithRetry(() => import('./components/TemporalVaeView').then((m) => ({ default: m.TemporalVaeView })));
const ManualView = lazyWithRetry(() => import('./components/ManualView').then((m) => ({ default: m.ManualView })));
const StockComparisonView = lazyWithRetry(() => import('./components/StockComparisonView').then((m) => ({ default: m.StockComparisonView })));
import {
  AlertCircle,
  RefreshCw,
  Sparkles,
  Atom,
  Layers,
  BarChart3,
  Trophy,
  FileText,
  ShieldAlert,
  Newspaper,
  ArrowRight,
  ArrowLeft,
  GitBranch,
  Cpu,
} from 'lucide-react';

type DashboardSection = 'overview' | 'tactical' | 'metrics' | 'models' | 'sentiment' | 'report' | 'all';
type ModelSubSection = 'fractal' | 'hqmm' | 'llm' | 'vae' | 'all';

const DASHBOARD_SECTION_LABELS: Record<DashboardSection, string> = {
  overview: 'Resumen y Gráfica',
  tactical: 'Táctica y Riesgo',
  metrics: 'Precisión y Holdout',
  models: 'Modelos Matemáticos',
  sentiment: 'Noticias e IA',
  report: 'Informe PDF',
  all: 'Vista Completa',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({ dashboard: true });
  useEffect(() => {
    setVisitedTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
  }, [activeTab]);
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('overview');
  const [modelSubSection, setModelSubSection] = useState<ModelSubSection>('fractal');
  const [symbol, setSymbol] = useState<string>('NVDA');
  const [range, setRange] = useState<string>('6mo');
  const [horizon, setHorizon] = useState<number>(14);
  const [testSize, setTestSize] = useState<number>(10);
  const [forecastData, setForecastData] = useState<ForecastResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(false);

  // Persistent portfolio tickers
  const [portfolioSymbols, setPortfolioSymbols] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('quantum_ts_portfolio');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load portfolio from localStorage', e);
    }
    return ['SAN.MC', 'BBVA.MC', 'ITX.MC', 'NVDA', 'AAPL', 'MSFT'];
  });

  useEffect(() => {
    try {
      localStorage.setItem('quantum_ts_portfolio', JSON.stringify(portfolioSymbols));
    } catch (e) {
      console.warn('Failed to save portfolio to localStorage', e);
    }
  }, [portfolioSymbols]);

  const handleAddSymbolToPortfolio = (symOrTicker: string | ScannedTickerResult) => {
    const sym = typeof symOrTicker === 'string' ? symOrTicker : symOrTicker.symbol;
    if (!portfolioSymbols.includes(sym)) {
      setPortfolioSymbols((prev) => [...prev, sym]);
    }
  };

  const handleRemoveSymbolFromPortfolio = (sym: string) => {
    setPortfolioSymbols((prev) => prev.filter((s) => s !== sym));
  };

  const handleResetPortfolio = (symbols: string[]) => {
    setPortfolioSymbols(symbols);
  };

  const isInPortfolio = (sym: string) => portfolioSymbols.includes(sym);

  const handleSelectTickerFromTable = (newSym: string) => {
    setSymbol(newSym);
    setRange('3mo');
    setActiveTab('dashboard');
    setDashboardSection('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTickerForSimulation = (newSym: string) => {
    setSymbol(newSym);
    setActiveTab('simulation');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const forecastRequestIdRef = useRef(0);
  const forecastAbortRef = useRef<AbortController | null>(null);

  const fetchForecast = useCallback(
    async (forceRefresh = false, retryCount = 0) => {
      const reqId = ++forecastRequestIdRef.current;
      forecastAbortRef.current?.abort();

      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const controller = new AbortController();
      forecastAbortRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), 45000);
      let scheduledRetry = false;

      try {
        const response = await fetch('/api/stocks/forecast', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            symbol,
            range,
            horizon,
            testSize,
            forceRefresh,
          }),
        });
        clearTimeout(timeoutId);

        if (reqId !== forecastRequestIdRef.current) return;

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.error || `Error ${response.status}: Error al obtener datos y predicciones`);
        }

        const result: ForecastResult = await response.json();
        if (reqId !== forecastRequestIdRef.current) return;
        setForecastData(result);
      } catch (err: any) {
        clearTimeout(timeoutId);
        if (reqId !== forecastRequestIdRef.current) return;

        console.warn('Fetch forecast notice:', err?.message || err);
        const isAbort = err?.name === 'AbortError' || String(err).includes('abort');
        
        // Automatic single retry on abort or network drop
        if (isAbort && retryCount < 1) {
          scheduledRetry = true;
          console.info('Retrying forecast request after timeout...');
          setTimeout(() => {
            if (reqId === forecastRequestIdRef.current) {
              fetchForecast(false, retryCount + 1);
            }
          }, 600);
          return;
        }

        setError(
          isAbort
            ? 'Tiempo de espera superado al conectar con el servidor. Haz clic en Reintentar para volver a sincronizar.'
            : (err.message || 'No fue posible completar el análisis cuantitativo.')
        );
      } finally {
        if (!scheduledRetry && reqId === forecastRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [symbol, range, horizon, testSize]
  );

  useEffect(() => {
    fetchForecast();
    return () => {
      forecastRequestIdRef.current++;
      forecastAbortRef.current?.abort();
    };
  }, [fetchForecast]);

  // Calculate current RSI (memoized to avoid recomputing on unrelated UI renders)
  const rsiValues = useMemo(
    () => (forecastData?.historical ? calculateRSI(forecastData.historical.map((d) => d.close)) : []),
    [forecastData?.historical]
  );
  const latestRSI = rsiValues.length > 0 ? rsiValues[rsiValues.length - 1] : null;

  // Identify partition boundary dates for the chart
  const testStartDate = forecastData?.testWindow.dates?.[0];
  const futureStartDate = forecastData?.futureWindow.dates?.[0];

  // Real-time calculation of key levels & crossings detected by the HQMM model
  const detectionSummary = React.useMemo(() => {
    return detectHQMMKeyLevels(forecastData);
  }, [forecastData]);

  const navigateDashboardSection = useCallback(
    (section: DashboardSection, targetId?: string, modelSub?: ModelSubSection) => {
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
      }
      setDashboardSection(section);
      if (modelSub) {
        setModelSubSection(modelSub);
      }
      if (targetId) {
        setTimeout(() => {
          const el = document.getElementById(targetId);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 140);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeTab]
  );

  const handleChangeTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (tab === 'dashboard') {
      setDashboardSection('overview');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToReport = () => {
    navigateDashboardSection('report', 'seccion-informe-pdf');
  };

  // Derive matching companyName only when loaded forecast corresponds to the currently selected symbol
  const normalizedSelectedSymbol = symbol.trim().toUpperCase();
  const hasMatchingForecast =
    !!forecastData &&
    !error &&
    (forecastData.symbol?.trim().toUpperCase() === normalizedSelectedSymbol ||
      forecastData.quote?.symbol?.trim().toUpperCase() === normalizedSelectedSymbol);
  const sentimentCompanyName = hasMatchingForecast ? forecastData.quote.name : undefined;
  const showSentimentSection =
    dashboardSection === 'sentiment' || dashboardSection === 'all';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-cyan-500/20 selection:text-cyan-200">
      {/* 1. Header with Top Navigation Tabs and Controls Toolbar */}
      <Header
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        portfolioCount={portfolioSymbols.length}
        currentSymbol={symbol}
        onSelectSymbol={(newSym) => {
          setSymbol(newSym);
          setActiveTab('dashboard');
          setDashboardSection('overview');
        }}
        range={range}
        onChangeRange={(newRange) => setRange(newRange)}
        horizon={horizon}
        onChangeHorizon={(newHorizon) => setHorizon(newHorizon)}
        testSize={testSize}
        onChangeTestSize={(newTest) => setTestSize(newTest)}
        onRunForecast={() => fetchForecast(true)}
        isLoading={isLoading || isRefreshing}
        onOpenHelp={() => setShowHelpModal(true)}
        onScrollToReport={scrollToReport}
        onDownloadPDF={forecastData ? () => downloadInstitutionalStockPDF(forecastData) : undefined}
        notificationsCount={detectionSummary.notifications.length}
        hasCriticalNotifications={detectionSummary.hasCriticalAlerts}
        onOpenNotifications={() => setShowNotificationsModal(true)}
      />

      {/* 2. Main Container */}
      <ErrorBoundary onReset={() => fetchForecast(true)}>
        <main className="flex-1 w-full max-w-full 2xl:max-w-[1600px] xl:max-w-[1400px] lg:max-w-[1240px] mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center p-16 space-y-3">
              <RefreshCw className="h-8 w-8 text-cyan-400 animate-spin" />
              <p className="text-xs font-mono text-slate-400">Cargando módulo...</p>
            </div>
          }
        >
        {/* TAB 1: DASHBOARD PRINCIPAL (INDIVIDUAL TICKER) */}
        {activeTab === 'dashboard' && (
          <>
            {/* Error Alert */}
            {error && (
              <div className="bg-rose-950/40 border border-rose-500/50 rounded-xl p-4 flex items-center justify-between text-rose-200 text-xs sm:text-sm">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  onClick={() => fetchForecast(true)}
                  className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-lg text-xs font-mono font-medium transition cursor-pointer"
                >
                  Reintentar
                </button>
              </div>
            )}

            {/* Loading Skeleton during first fetch */}
            {isLoading && !forecastData && (
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-12 text-center flex flex-col items-center justify-center space-y-4">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
                  <Sparkles className="h-5 w-5 text-emerald-400 absolute inset-0 m-auto" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-mono">
                    Ejecutando Modelos: Time-LLM & HQMM
                  </h3>
                  <p className="text-xs text-slate-400 max-w-md mt-1">
                    Extrayendo cotizaciones de Yahoo Finance, calculando matrices de densidad cuántica y evaluando métricas MSE en ventana holdout...
                  </p>
                </div>
              </div>
            )}

            {/* Render News Sentiment Card even if forecastData failed to load */}
            {!isLoading && !forecastData && (
              <ErrorBoundary fallbackTitle="Error en Sentimiento de Noticias (Gemini AI)">
                <NewsSentimentGaugeCard symbol={symbol} />
              </ErrorBoundary>
            )}

            {/* Data View */}
            {forecastData && (
              <>
                {/* 1. Stock Overview Header (Clean Identity, Price & 4 Core KPIs) */}
                <StockOverview
                  quote={forecastData.quote}
                  latestRegime={forecastData.quantumRegimes[forecastData.quantumRegimes.length - 1]}
                  rsi={latestRSI}
                  confidenceScore={forecastData.llmAnalysis?.confidenceScore ?? forecastData.aiSynthesis?.operationalPlaybook?.confidenceScore ?? 75}
                  fractal={forecastData.fractal}
                  range={range}
                  onRefresh={() => fetchForecast(true)}
                  isRefreshing={isRefreshing}
                  keyLevels={detectionSummary.levels}
                  onDownloadPDF={() => downloadInstitutionalStockPDF(forecastData)}
                  notificationsCount={detectionSummary.notifications.length}
                  hasCriticalNotifications={detectionSummary.hasCriticalAlerts}
                  onOpenNotifications={() => setShowNotificationsModal(true)}
                  onOpenHelmholtz={() =>
                    navigateDashboardSection('models', 'seccion-modelos-matematicos', 'vae')
                  }
                  onConfigureReport={scrollToReport}
                  onScrollToNotifications={() =>
                    navigateDashboardSection('tactical', 'hqmm-visual-notifications-banner')
                  }
                  onScrollToVolatilityAlert={() =>
                    navigateDashboardSection('tactical', 'volatility-risk-alert-card')
                  }
                />

                {/* 2. Compact Unified Risk & Signals Telemetry Strip */}
                <DashboardRiskStrip
                  quote={forecastData.quote}
                  detectionSummary={detectionSummary}
                  onOpenNotificationsModal={() => setShowNotificationsModal(true)}
                  onOpenTacticalSection={(targetId) =>
                    navigateDashboardSection('tactical', targetId)
                  }
                  onOpenVaeTab={() =>
                    navigateDashboardSection('models', 'seccion-modelos-matematicos', 'vae')
                  }
                />

                {/* 3. Rational Dashboard Section Navigation */}
                <nav
                  aria-label="Secciones del Dashboard"
                  className="flex items-center justify-between gap-1.5 p-2 sm:p-2.5 bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-900 rounded-2xl border border-cyan-500/40 ring-1 ring-slate-700/40 shadow-[0_8px_28px_rgba(6,182,212,0.14)] overflow-x-auto scrollbar-none"
                >
                  <div className="flex items-center gap-1.5 min-w-max">
                    <button
                      type="button"
                      onClick={() => setDashboardSection('overview')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        dashboardSection === 'overview'
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/55 shadow-sm shadow-cyan-500/15'
                          : 'text-slate-200 bg-slate-800/45 hover:text-white hover:bg-slate-800/90 border border-slate-700/50 hover:border-slate-600'
                      }`}
                    >
                      <BarChart3 className={`h-4 w-4 shrink-0 ${dashboardSection === 'overview' ? 'text-cyan-300' : 'text-cyan-400/80'}`} />
                      <span>Resumen y Gráfica</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDashboardSection('tactical')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        dashboardSection === 'tactical'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/55 shadow-sm shadow-amber-500/15'
                          : 'text-slate-200 bg-slate-800/45 hover:text-white hover:bg-slate-800/90 border border-slate-700/50 hover:border-slate-600'
                      }`}
                    >
                      <ShieldAlert className={`h-4 w-4 shrink-0 ${dashboardSection === 'tactical' ? 'text-amber-300' : 'text-amber-400/85'}`} />
                      <span>Táctica y Riesgo</span>
                      {detectionSummary.notifications.length > 0 && (
                        <span className="text-xs sm:text-sm font-mono font-bold text-amber-300 tabular-nums">
                          ({detectionSummary.notifications.length})
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDashboardSection('metrics')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                        dashboardSection === 'metrics'
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/55 shadow-sm shadow-emerald-500/15'
                          : 'text-slate-200 bg-slate-800/45 hover:text-white hover:bg-slate-800/90 border border-slate-700/50 hover:border-slate-600'
                      }`}
                    >
                      <Trophy className={`h-4 w-4 shrink-0 ${dashboardSection === 'metrics' ? 'text-emerald-300' : 'text-emerald-400/80'}`} />
                      <span>Precisión y Holdout</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDashboardSection('models')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
                        dashboardSection === 'models'
                          ? 'bg-purple-500/20 text-purple-200 border border-purple-400/55 shadow-sm shadow-purple-500/15'
                          : 'text-slate-200 bg-slate-800/45 hover:text-white hover:bg-slate-800/90 border border-slate-700/50 hover:border-slate-600'
                      }`}
                    >
                      <Atom className={`h-4 w-4 shrink-0 ${dashboardSection === 'models' ? 'text-purple-300' : 'text-purple-400/80'}`} />
                      <span>Modelos</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDashboardSection('sentiment')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        dashboardSection === 'sentiment'
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/55 shadow-sm shadow-cyan-500/15'
                          : 'text-slate-200 bg-slate-800/45 hover:text-white hover:bg-slate-800/90 border border-slate-700/50 hover:border-slate-600'
                      }`}
                    >
                      <Newspaper className={`h-4 w-4 shrink-0 ${dashboardSection === 'sentiment' ? 'text-cyan-300' : 'text-cyan-400/80'}`} />
                      <span>Noticias e IA</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDashboardSection('report')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        dashboardSection === 'report'
                          ? 'bg-blue-500/20 text-blue-200 border border-blue-400/55 shadow-sm shadow-blue-500/15'
                          : 'text-slate-200 bg-slate-800/45 hover:text-white hover:bg-slate-800/90 border border-slate-700/50 hover:border-slate-600'
                      }`}
                    >
                      <FileText className={`h-4 w-4 shrink-0 ${dashboardSection === 'report' ? 'text-blue-300' : 'text-blue-400/80'}`} />
                      <span>Informe PDF</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pl-2 border-l border-slate-700/70 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDashboardSection('all')}
                      className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold tracking-normal transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                        dashboardSection === 'all'
                          ? 'bg-slate-700 text-white border border-slate-500 shadow-sm'
                          : 'text-slate-100 bg-slate-800/70 hover:text-white hover:bg-slate-700/80 border border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <Layers className="h-4 w-4 shrink-0 text-slate-300" />
                      <span>Vista Completa</span>
                    </button>
                  </div>
                </nav>

                {/* Subsection Breadcrumb & Direct Return Bar (shown on every non-overview subsection) */}
                {dashboardSection !== 'overview' && (
                  <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-900/75 border border-slate-800/90 rounded-xl px-4 py-2.5">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-mono">
                      <button
                        type="button"
                        onClick={() => navigateDashboardSection('overview')}
                        className="text-slate-400 hover:text-cyan-300 transition cursor-pointer font-medium"
                      >
                        Dashboard
                      </button>
                      <span className="text-slate-600" aria-hidden="true">/</span>
                      <span className="text-white font-bold">
                        {DASHBOARD_SECTION_LABELS[dashboardSection]}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateDashboardSection('overview')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Volver al inicio del Dashboard</span>
                    </button>
                  </div>
                )}

                {/* SECTION: OVERVIEW (DEFAULT) & FULL VIEW CORE */}
                {(dashboardSection === 'overview' || dashboardSection === 'all') && (
                  <div className="space-y-5">
                    {dashboardSection === 'all' && (
                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                        <h2 className="text-sm sm:text-base font-bold text-slate-200">
                          01. Gráfica Predictiva Tri-Ensemble y Síntesis IA
                        </h2>
                      </div>
                    )}

                    {/* Primary Focal Anchor: Price & Model Comparison Chart */}
                    <div id="seccion-grafica-principal">
                      <ComparisonChart
                        data={forecastData.combinedChartData}
                        quote={forecastData.quote}
                        testStartDate={testStartDate}
                        futureStartDate={futureStartDate}
                        keyLevels={detectionSummary.levels}
                      />
                    </div>

                    {/* Executive AI Multimodel Synthesis & Operational Playbook */}
                    {forecastData.aiSynthesis && (
                      <AIModelSynthesisView
                        synthesis={forecastData.aiSynthesis}
                        forecast={forecastData}
                        onUpdateSynthesis={(newSynth) => {
                          setForecastData((prev) =>
                            prev ? { ...prev, aiSynthesis: newSynth } : prev
                          );
                        }}
                      />
                    )}

                    {/* Quick Module Navigator (shown only in focused overview to guide exploration) */}
                    {dashboardSection === 'overview' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => navigateDashboardSection('tactical')}
                          className="text-left bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 rounded-xl p-4 transition cursor-pointer group flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-semibold text-amber-300">
                              Táctica y Riesgo
                            </span>
                            <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-amber-300 transition-transform group-hover:translate-x-0.5" />
                          </div>
                          <div className="text-sm font-bold text-slate-100">
                            Alertas, Tortugas y Liquidez
                          </div>
                          <div className="text-xs text-slate-400 font-mono tabular-nums">
                            {detectionSummary.notifications.length} alertas · Volatilidad HV30 · Spread CS
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => navigateDashboardSection('metrics')}
                          className="text-left bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 rounded-xl p-4 transition cursor-pointer group flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-semibold text-emerald-300">
                              Precisión y Holdout
                            </span>
                            <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-emerald-300 transition-transform group-hover:translate-x-0.5" />
                          </div>
                          <div className="text-sm font-bold text-slate-100">
                            Ganador MSE: {forecastData.metrics.winner}
                          </div>
                          <div className="text-xs text-slate-400 font-mono tabular-nums">
                            Validación {testSize}d · Mapa de calor por horizonte
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => navigateDashboardSection('models')}
                          className="text-left bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 rounded-xl p-4 transition cursor-pointer group flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-semibold text-purple-300">
                              Modelos Matemáticos
                            </span>
                            <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-purple-300 transition-transform group-hover:translate-x-0.5" />
                          </div>
                          <div className="text-sm font-bold text-slate-100">
                            Fractal, HQMM, LLM y VAE
                          </div>
                          <div className="text-xs text-slate-400 font-mono tabular-nums">
                            {forecastData.fractal
                              ? `H = ${forecastData.fractal.hurstExponent.toFixed(3)} · Entropía y ELBO`
                              : 'Descomposición cuantitativa'}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => navigateDashboardSection('sentiment')}
                          className="text-left bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 rounded-xl p-4 transition cursor-pointer group flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-semibold text-cyan-300">
                              Noticias e Informe
                            </span>
                            <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-cyan-300 transition-transform group-hover:translate-x-0.5" />
                          </div>
                          <div className="text-sm font-bold text-slate-100">
                            Sentimiento IA en Vivo
                          </div>
                          <div className="text-xs text-slate-400 font-mono">
                            Titulares Yahoo · Análisis Gemini
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* SECTION: TACTICAL & RISK */}
                {(dashboardSection === 'tactical' || dashboardSection === 'all') && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-slate-100">
                          {dashboardSection === 'all'
                            ? '02. Alertas en Tiempo Real, Riesgo y Microestructura'
                            : '01. Monitores de Alerta Cuántica y Volatilidad'}
                        </h2>
                        <p className="text-xs text-slate-400">
                          Cruces HQMM, régimen de volatilidad realizada HV30, reglas Tortuga, convexidad y spread implícito.
                        </p>
                      </div>
                    </div>

                    {/* HQMM Real-Time Visual Notifications Banner & Key Levels Monitor */}
                    <div id="hqmm-visual-notifications-banner">
                      <HQMMVisualNotificationsBanner
                        detectionSummary={detectionSummary}
                        symbol={symbol}
                        currency={forecastData.quote.currency}
                        currentPrice={forecastData.quote.currentPrice}
                        onScrollToChart={() =>
                          navigateDashboardSection('overview', 'seccion-grafica-principal')
                        }
                      />
                    </div>

                    {/* Volatility Risk Alert */}
                    <VolatilityAlertCard
                      history={
                        forecastData.quote?.history && forecastData.quote.history.length > 0
                          ? forecastData.quote.history
                          : forecastData.historical && forecastData.historical.length > 0
                          ? forecastData.historical
                          : []
                      }
                      symbol={symbol}
                    />

                    {dashboardSection === 'tactical' && (
                      <div className="pt-2 border-t border-slate-800/80">
                        <h2 className="text-sm sm:text-base font-bold text-slate-100">
                          02. Ejecución Táctica, Convexidad y Microestructura
                        </h2>
                        <p className="text-xs text-slate-400">
                          Sizing de posición por ATR (N), detección de colas pesadas y coste implícito Bid-Ask.
                        </p>
                      </div>
                    )}

                    {/* Turtle Trading Panel */}
                    <div id="seccion-turtle-trading-panel">
                      <TurtleTradingPanel
                        quote={forecastData.quote}
                        fractal={forecastData.fractal}
                        quantumRegimes={forecastData.quantumRegimes}
                        committeeSignal={forecastData.aiSynthesis?.operationalPlaybook?.actionSignal}
                        committeeSignalType={forecastData.aiSynthesis?.operationalPlaybook?.actionSignalType}
                        onNavigateToSimulation={() => {
                          setActiveTab('simulation');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      />
                    </div>

                    {/* Outlier Hunter & Convexity Radar */}
                    <div id="seccion-outlier-hunter">
                      <OutlierHunterRadarCard
                        quote={forecastData.quote}
                        outlierMetrics={forecastData.outlierMetrics}
                        fractal={forecastData.fractal}
                        helmholtz={forecastData.helmholtzDiagnostics}
                        committeeSignal={forecastData.aiSynthesis?.operationalPlaybook?.actionSignal}
                        committeeSignalType={forecastData.aiSynthesis?.operationalPlaybook?.actionSignalType}
                      />
                    </div>

                    {/* Corwin-Schultz Liquidity & Implied Spread */}
                    {(() => {
                      const curP = forecastData.quote.currentPrice || forecastData.quote.price || 0;
                      const pb = forecastData.aiSynthesis?.operationalPlaybook;
                      const dynTp1Pct =
                        pb?.takeProfit1 && curP > 0
                          ? Number((Math.abs((pb.takeProfit1 - curP) / curP) * 100).toFixed(2))
                          : forecastData.backtestSimulation?.optimalTakeProfitPct || 5.0;
                      const dynSlPct =
                        pb?.stopLoss && curP > 0
                          ? Number((Math.abs((curP - pb.stopLoss) / curP) * 100).toFixed(2))
                          : forecastData.backtestSimulation?.optimalStopLossPct || 3.5;

                      return (
                        <CorwinSchultzLiquidityCard
                          quote={forecastData.quote}
                          history={forecastData.quote.history || forecastData.historical}
                          targetProfitPct={dynTp1Pct}
                          stopLossPct={dynSlPct}
                          hurstExponent={forecastData.fractal?.hurstExponent}
                          onNavigateToManual={() => {
                            setActiveTab('manual');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        />
                      );
                    })()}
                  </div>
                )}

                {/* SECTION: METRICS & HOLDOUT */}
                {(dashboardSection === 'metrics' || dashboardSection === 'all') && (
                  <div className="space-y-5">
                    <div className="pt-2 border-t border-slate-800/80">
                      <h2 className="text-sm sm:text-base font-bold text-slate-100">
                        {dashboardSection === 'all'
                          ? '03. Precisión Empírica Holdout y Mapa de Calor'
                          : '01. Comparativa Empírica de Error (Holdout)'}
                      </h2>
                      <p className="text-xs text-slate-400">
                        Evaluación cuantitativa fuera de muestra (MSE, RMSE, MAE, MAPE) y estabilidad por régimen.
                      </p>
                    </div>

                    <MetricsComparisonCard
                      llmMetrics={forecastData.metrics.llm}
                      hqmmMetrics={forecastData.metrics.hqmm}
                      helmholtzMetrics={forecastData.metrics.helmholtz}
                      timesfmMetrics={forecastData.metrics.timesfm}
                      timesfmMode={forecastData.metrics.timesfmMode}
                      ensembleMetrics={forecastData.metrics.ensemble}
                      ensembleWeightLLM={forecastData.metrics.ensembleWeightLLM}
                      ensembleWeightHQMM={forecastData.metrics.ensembleWeightHQMM}
                      ensembleWeightHelmholtz={forecastData.metrics.ensembleWeightHelmholtz}
                      winner={forecastData.metrics.winner}
                      mseDifference={forecastData.metrics.mseDifference}
                      percentageImprovement={forecastData.metrics.percentageImprovement}
                      currency={forecastData.quote.currency}
                      testDates={forecastData.testWindow.dates}
                      actuals={forecastData.testWindow.actuals}
                      llmPredictions={forecastData.testWindow.llmPredictions}
                      hqmmPredictions={forecastData.testWindow.hqmmPredictions}
                      helmholtzPredictions={forecastData.testWindow.helmholtzPredictions}
                      timesfmPredictions={forecastData.testWindow.timesfmPredictions}
                      ensemblePredictions={forecastData.testWindow.ensemblePredictions}
                      fractal={forecastData.fractal}
                    />

                    {dashboardSection === 'metrics' && (
                      <div className="pt-2 border-t border-slate-800/80">
                        <h2 className="text-sm sm:text-base font-bold text-slate-100">
                          02. Mapa de Calor por Horizonte y Régimen
                        </h2>
                      </div>
                    )}

                    <PerformanceHeatmap forecast={forecastData} />
                  </div>
                )}

                {/* SECTION: MATHEMATICAL MODELS */}
                {(dashboardSection === 'models' || dashboardSection === 'all') && (
                  <div id="seccion-modelos-matematicos" className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-slate-100">
                          {dashboardSection === 'all'
                            ? '04. Motores Matemáticos: Fractal, HQMM, Time-LLM y VAE'
                            : 'Desglose de Motores Matemáticos'}
                        </h2>
                        <p className="text-xs text-slate-400">
                          Selecciona un modelo para inspeccionar sus parámetros sin saturar la pantalla.
                        </p>
                      </div>

                      {dashboardSection === 'models' && (
                        <div className="flex items-center gap-1 p-1 bg-slate-900/80 rounded-xl border border-slate-800 text-xs font-mono overflow-x-auto scrollbar-none shrink-0">
                          <button
                            type="button"
                            onClick={() => setModelSubSection('fractal')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                              modelSubSection === 'fractal'
                                ? 'bg-slate-800 text-indigo-300 font-semibold border border-slate-700/70'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <GitBranch className="h-3.5 w-3.5" />
                            <span>Fractal (Hurst)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setModelSubSection('hqmm')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                              modelSubSection === 'hqmm'
                                ? 'bg-slate-800 text-cyan-300 font-semibold border border-slate-700/70'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Atom className="h-3.5 w-3.5" />
                            <span>Cuántico HQMM</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setModelSubSection('llm')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                              modelSubSection === 'llm'
                                ? 'bg-slate-800 text-emerald-300 font-semibold border border-slate-700/70'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Time-LLM</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setModelSubSection('vae')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                              modelSubSection === 'vae'
                                ? 'bg-slate-800 text-violet-300 font-semibold border border-slate-700/70'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Cpu className="h-3.5 w-3.5" />
                            <span>VAE Temporal</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setModelSubSection('all')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                              modelSubSection === 'all'
                                ? 'bg-slate-800 text-slate-100 font-semibold border border-slate-700/70'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Layers className="h-3.5 w-3.5" />
                            <span>Ver los 4</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Fractal Momentum & Analysis */}
                    {(dashboardSection === 'all' ||
                      modelSubSection === 'fractal' ||
                      modelSubSection === 'all') &&
                      forecastData.fractal && (
                        <div className="space-y-4">
                          <FractalMomentumGauge
                            fractal={forecastData.fractal}
                            symbol={symbol}
                            range={range}
                            onScrollToDetailedFractal={() => {
                              const el = document.getElementById('fractal-analysis-section');
                              if (el) el.scrollIntoView({ behavior: 'smooth' });
                            }}
                          />
                          <div id="fractal-analysis-section">
                            <FractalAnalysisView
                              fractal={forecastData.fractal}
                              symbol={forecastData.quote.symbol}
                              currency={forecastData.quote.currency}
                              range={range}
                              historicalPrices={
                                forecastData.quote?.history && forecastData.quote.history.length > 0
                                  ? forecastData.quote.history.map((h) => h.close)
                                  : forecastData.historical && forecastData.historical.length > 0
                                  ? forecastData.historical.map((h) => h.close)
                                  : forecastData.combinedChartData
                                  ? forecastData.combinedChartData
                                      .filter((c) => c.actual != null)
                                      .map((c) => c.actual as number)
                                  : []
                              }
                              historicalBars={
                                forecastData.quote?.history && forecastData.quote.history.length > 0
                                  ? forecastData.quote.history
                                  : forecastData.historical && forecastData.historical.length > 0
                                  ? forecastData.historical
                                  : []
                              }
                              onOpenPortfolioMatrix={() => {
                                setActiveTab('portfolio');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              onNavigateToTurtleTrading={() =>
                                navigateDashboardSection('tactical', 'seccion-turtle-trading-panel')
                              }
                            />
                          </div>
                        </div>
                      )}

                    {/* Quantum Decomposition: Regimes and Von Neumann Entropy */}
                    {(dashboardSection === 'all' ||
                      modelSubSection === 'hqmm' ||
                      modelSubSection === 'all') && (
                      <QuantumRegimeView regimes={forecastData.quantumRegimes} />
                    )}

                    {/* Qualitative & Quantitative Time-LLM Analysis */}
                    {(dashboardSection === 'all' ||
                      modelSubSection === 'llm' ||
                      modelSubSection === 'all') &&
                      forecastData.llmAnalysis && (
                        <LLMAnalysisPanel
                          analysis={forecastData.llmAnalysis}
                          quote={forecastData.quote}
                        />
                      )}

                    {/* Temporal VAE & Variational ELBO Landscape */}
                    {(dashboardSection === 'all' ||
                      modelSubSection === 'vae' ||
                      modelSubSection === 'all') && (
                      <TemporalVaeView
                        diagnostics={
                          forecastData.temporalVaeDiagnostics || forecastData.helmholtzDiagnostics
                        }
                        quote={forecastData.quote}
                        vaeMetrics={forecastData.metrics.vae || forecastData.metrics.helmholtz}
                        testDates={forecastData.testWindow.dates}
                        actuals={forecastData.testWindow.actuals}
                        vaeTestPredictions={
                          forecastData.testWindow.vaePredictions ||
                          forecastData.testWindow.helmholtzPredictions
                        }
                        vaeFuturePredictions={
                          forecastData.futureWindow.vaePredictions ||
                          forecastData.futureWindow.helmholtzPredictions
                        }
                        currency={forecastData.quote.currency}
                      />
                    )}
                  </div>
                )}

                {/* SECTION: NEWS SENTIMENT (Kept mounted for instant tab switching without re-fetching) */}
                <div className={showSentimentSection ? 'space-y-4' : 'hidden'}>
                  <div className="pt-2 border-t border-slate-800/80">
                    <h2 className="text-sm sm:text-base font-bold text-slate-100">
                      {dashboardSection === 'all'
                        ? '05. Sentimiento de Noticias e Impacto Mediático'
                        : 'Sentimiento de Noticias e Impacto Mediático (Gemini AI)'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Titulares financieros recientes, polaridad semántica y factores catalizadores.
                    </p>
                  </div>
                  <ErrorBoundary fallbackTitle="Error en Sentimiento de Noticias (Gemini AI)">
                    <NewsSentimentGaugeCard
                      symbol={symbol}
                      companyName={sentimentCompanyName}
                    />
                  </ErrorBoundary>
                </div>

                {/* SECTION: INSTITUTIONAL REPORT */}
                {(dashboardSection === 'report' || dashboardSection === 'all') && (
                  <div className="space-y-4">
                    <div className="pt-2 border-t border-slate-800/80">
                      <h2 className="text-sm sm:text-base font-bold text-slate-100">
                        {dashboardSection === 'all'
                          ? '06. Informe Bursátil Institucional (PDF)'
                          : 'Configuración y Descarga del Informe Bursátil (PDF)'}
                      </h2>
                      <p className="text-xs text-slate-400">
                        Personaliza secciones y exporta el dossier técnico completo del activo.
                      </p>
                    </div>
                    <div id="seccion-informe-pdf">
                      <TickerReportSection forecast={forecastData} />
                    </div>
                  </div>
                )}

                {/* Bottom Subsection Return Bar (guarantees 1-click return after scrolling any subsection) */}
                {dashboardSection !== 'overview' && (
                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-mono text-slate-400">
                      {DASHBOARD_SECTION_LABELS[dashboardSection]} · {symbol}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateDashboardSection('overview')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-bold text-cyan-300 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-500/40 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Volver al inicio del Dashboard</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* TAB 2: ESCÁNER DE ÍNDICES (preservado en caché tras primera visita) */}
        {visitedTabs.scanner && (
          <div className={activeTab === 'scanner' ? '' : 'hidden'}>
            <IndexScannerView
              onSelectTickerForDashboard={handleSelectTickerFromTable}
              onSelectTickerForSimulation={handleSelectTickerForSimulation}
              onAddToPortfolio={handleAddSymbolToPortfolio}
              isInPortfolio={isInPortfolio}
              currentRange={range}
              currentHorizon={horizon}
              currentTestSize={testSize}
            />
          </div>
        )}

        {/* TAB 3: MI CARTERA (preservada en caché tras primera visita) */}
        {visitedTabs.portfolio && (
          <div className={activeTab === 'portfolio' ? '' : 'hidden'}>
            <PortfolioView
              onSelectTickerForDashboard={handleSelectTickerFromTable}
              onSelectTickerForSimulation={handleSelectTickerForSimulation}
              portfolioSymbols={portfolioSymbols}
              onAddSymbol={handleAddSymbolToPortfolio}
              onRemoveSymbol={handleRemoveSymbolFromPortfolio}
              onResetPortfolio={handleResetPortfolio}
              currentRange={range}
              currentHorizon={horizon}
              currentTestSize={testSize}
            />
          </div>
        )}

        {/* TAB 4: SIMULACIÓN 6 MESES & COMPARATIVA B&H */}
        {activeTab === 'simulation' && (
          <BacktestSimulationView
            quote={forecastData?.quote ?? null}
            forecastData={forecastData}
            currentSymbol={symbol}
            onSelectSymbol={(newSym) => {
              setSymbol(newSym);
            }}
            onUpdateTacticalPlaybook={(calibratedWeights, newPlaybook) => {
              setForecastData((prev) => {
                if (!prev || !prev.aiSynthesis) return prev;
                return {
                  ...prev,
                  aiSynthesis: {
                    ...prev.aiSynthesis,
                    operationalPlaybook: newPlaybook || {
                      ...prev.aiSynthesis.operationalPlaybook,
                      tacticalWeights: calibratedWeights,
                    },
                  },
                };
              });
            }}
            currency={forecastData?.quote?.currency || 'USD'}
          />
        )}

        {/* TAB 5: COMPARADOR 2 ACCIONES & RECOMENDACIÓN IA */}
        {activeTab === 'compare' && (
          <StockComparisonView
            initialSymbolA={symbol}
            initialSymbolB=""
            onSelectTickerForDashboard={handleSelectTickerFromTable}
            onSelectTickerForSimulation={handleSelectTickerForSimulation}
            onAddToPortfolio={handleAddSymbolToPortfolio}
            isInPortfolio={isInPortfolio}
            currentRange={range}
          />
        )}

        {/* TAB 6: AUTOENCODER VARIACIONAL TEMPORAL (VAE) */}
        {(activeTab === 'vae' || activeTab === 'helmholtz') && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-2.5">
              <button
                type="button"
                onClick={() => navigateDashboardSection('overview')}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono font-bold text-cyan-300 hover:text-cyan-200 transition cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver al Dashboard</span>
              </button>
              <span className="text-xs font-mono text-slate-400">
                Autoencoder Variacional Temporal (VAE) · {symbol}
              </span>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center p-16 space-y-4">
                <RefreshCw className="h-10 w-10 text-violet-400 animate-spin" />
                <p className="text-sm font-mono text-slate-400">
                  Optimizando Cota ELBO y espacio latente del VAE Temporal para {symbol}...
                </p>
              </div>
            ) : forecastData ? (
              <div className="space-y-6">
                <StockOverview
                  quote={forecastData.quote}
                  latestRegime={forecastData.quantumRegimes[forecastData.quantumRegimes.length - 1]}
                  rsi={latestRSI}
                  confidenceScore={forecastData.llmAnalysis?.confidenceScore ?? forecastData.aiSynthesis?.operationalPlaybook?.confidenceScore ?? 75}
                  fractal={forecastData.fractal}
                  range={range}
                  onRefresh={() => fetchForecast(true)}
                  isRefreshing={isRefreshing}
                  keyLevels={detectionSummary.levels}
                  onDownloadPDF={() => downloadInstitutionalStockPDF(forecastData)}
                  notificationsCount={detectionSummary.notifications.length}
                  hasCriticalNotifications={detectionSummary.hasCriticalAlerts}
                  onOpenNotifications={() => setShowNotificationsModal(true)}
                  onConfigureReport={scrollToReport}
                  onScrollToNotifications={() =>
                    navigateDashboardSection('tactical', 'hqmm-visual-notifications-banner')
                  }
                  onScrollToVolatilityAlert={() =>
                    navigateDashboardSection('tactical', 'volatility-risk-alert-card')
                  }
                />
                <TemporalVaeView
                  diagnostics={forecastData.temporalVaeDiagnostics || forecastData.helmholtzDiagnostics}
                  quote={forecastData.quote}
                  vaeMetrics={forecastData.metrics.vae || forecastData.metrics.helmholtz}
                  testDates={forecastData.testWindow.dates}
                  actuals={forecastData.testWindow.actuals}
                  vaeTestPredictions={forecastData.testWindow.vaePredictions || forecastData.testWindow.helmholtzPredictions}
                  vaeFuturePredictions={forecastData.futureWindow.vaePredictions || forecastData.futureWindow.helmholtzPredictions}
                  currency={forecastData.quote.currency}
                />
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-400">
                No hay datos disponibles para calcular el VAE Temporal.
              </div>
            )}
          </div>
        )}

        {/* TAB 6: MANUAL DE REFERENCIA TÉCNICA Y OPERATIVA */}
        {activeTab === 'manual' && (
          <ManualView
            onBackToDashboard={() => navigateDashboardSection('overview')}
          />
        )}
        </Suspense>
        </main>
      </ErrorBoundary>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-4 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-cyan-400 font-semibold">QuantumTS</span>
            <span>•</span>
            <span>Yahoo Finance API Feed</span>
            <span>•</span>
            <span>Gemini LLM Time-Series Reasoner</span>
            <span>•</span>
            <span>Hidden Quantum Markov Model</span>
            <span>•</span>
            <span>Análisis Fractal R/S (Hurst)</span>
          </div>
          <div className="font-mono text-[11px] text-slate-500">
            Métricas de Precisión: MSE | RMSE | MAE | MAPE | Fidelidad Fractal |ΔH|
          </div>
        </div>
      </footer>

      {/* Educational & Theoretical Modal */}
      <ModelExplanationModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        onOpenFullManual={() => {
          setShowHelpModal(false);
          setActiveTab('manual');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* HQMM Notifications Center Modal */}
      <HQMMNotificationsCenterModal
        isOpen={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        currentSymbol={symbol}
        currentNotifications={detectionSummary.notifications}
        onSelectSymbol={(newSym) => {
          setSymbol(newSym);
          navigateDashboardSection('overview');
        }}
      />
    </div>
  );
}
