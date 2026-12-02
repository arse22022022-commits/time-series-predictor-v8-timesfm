import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Briefcase,
  Plus,
  RefreshCw,
  Trash2,
  Sparkles,
  Layers,
  AlertCircle,
  FolderHeart,
  TrendingUp,
  TrendingDown,
  Sliders,
  Atom,
  ChevronRight,
  Bell,
  Grid,
  List,
  GitBranch,
  ShieldCheck,
  ShieldAlert,
  Scale,
  Target,
  Activity,
  ExternalLink,
  BarChart3,
  FileText,
  Zap,
  Check,
  Star,
  Bookmark,
} from 'lucide-react';
import { ScannedTickerResult } from '../types';
import { QuantitativeAnalysisTable } from './QuantitativeAnalysisTable';
import { FractalCorrelationMatrix } from './FractalCorrelationMatrix';
import { detectMultiTickerHQMMAlerts } from '../lib/hqmmLevelsDetector';
import { formatCurrency } from '../lib/indicators';
import { downloadPdfForScannedTicker } from '../lib/pdfQuickExport';

interface PortfolioViewProps {
  onSelectTickerForDashboard: (symbol: string) => void;
  onSelectTickerForSimulation?: (symbol: string) => void;
  portfolioSymbols: string[];
  onAddSymbol: (symbol: string) => void;
  onRemoveSymbol: (symbol: string) => void;
  onResetPortfolio: (symbols: string[]) => void;
  currentRange?: string;
  currentHorizon?: number;
  currentTestSize?: number;
}

const PRESET_PORTFOLIOS = [
  {
    name: 'Ibex 35 Blue Chips 🇪🇸',
    symbols: ['SAN.MC', 'BBVA.MC', 'ITX.MC', 'IBE.MC', 'TEF.MC', 'REP.MC', 'CABK.MC'],
  },
  {
    name: 'Titanes Tecnológicos & IA 🤖',
    symbols: ['NVDA', 'MSFT', 'AAPL', 'AMZN', 'GOOGL', 'META', 'TSLA'],
  },
  {
    name: 'Banca Europea 🏦',
    symbols: ['SAN.MC', 'BBVA.MC', 'BNP.PA', 'ISP.MI', 'DBK.DE', 'CABK.MC'],
  },
  {
    name: 'Calidad & Dividendos 💎',
    symbols: ['IBE.MC', 'JNJ', 'PG', 'KO', 'MCD', 'ELE.MC'],
  },
];

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  onSelectTickerForDashboard,
  onSelectTickerForSimulation,
  portfolioSymbols,
  onAddSymbol,
  onRemoveSymbol,
  onResetPortfolio,
  currentRange = '6mo',
  currentHorizon = 14,
  currentTestSize = 10,
}) => {
  const [newTickerInput, setNewTickerInput] = useState('');
  const [analyzedData, setAnalyzedData] = useState<ScannedTickerResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portfolioSubTab, setPortfolioSubTab] = useState<'table' | 'turtle_system' | 'fractal_matrix'>('table');
  const [turtlePortfolioCapital, setTurtlePortfolioCapital] = useState<number>(50000);
  const [turtleRiskPerUnit, setTurtleRiskPerUnit] = useState<number>(1.0);
  const [turtleSystemS1S2, setTurtleSystemS1S2] = useState<'S1' | 'S2'>('S1');
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string | null>(null);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Custom preset "Mi Cartera" state for quick restoration after exploring other presets
  const [savedCustomPreset, setSavedCustomPreset] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('quantum_ts_preset_mi_cartera');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load custom preset from localStorage', e);
    }
    return portfolioSymbols.length > 0
      ? portfolioSymbols
      : ['SAN.MC', 'BBVA.MC', 'ITX.MC', 'NVDA', 'AAPL', 'MSFT'];
  });
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  // If localStorage had no preset saved yet, save initial symbols so "Mi Cartera" is ready immediately
  useEffect(() => {
    try {
      const existing = localStorage.getItem('quantum_ts_preset_mi_cartera');
      if (!existing && portfolioSymbols.length > 0) {
        localStorage.setItem('quantum_ts_preset_mi_cartera', JSON.stringify(portfolioSymbols));
      }
    } catch (e) {
      // ignore
    }
  }, []);

  const handleSaveAsMiCartera = () => {
    if (portfolioSymbols.length === 0) return;
    try {
      localStorage.setItem('quantum_ts_preset_mi_cartera', JSON.stringify(portfolioSymbols));
      setSavedCustomPreset([...portfolioSymbols]);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 3000);
    } catch (err) {
      console.warn('Error saving custom preset:', err);
    }
  };

  const isViewingMiCartera = useMemo(() => {
    if (portfolioSymbols.length !== savedCustomPreset.length) return false;
    const setA = new Set(portfolioSymbols);
    return savedCustomPreset.every((s) => setA.has(s));
  }, [portfolioSymbols, savedCustomPreset]);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const portfolioReqIdRef = React.useRef(0);
  const portfolioAbortRef = React.useRef<AbortController | null>(null);
  const refreshedTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      portfolioReqIdRef.current++;
      portfolioAbortRef.current?.abort();
      if (refreshedTimerRef.current) clearTimeout(refreshedTimerRef.current);
    };
  }, []);

  const runPortfolioAnalysis = useCallback(async (symbolsToScan = portfolioSymbols, forceRefresh = false) => {
    const reqId = ++portfolioReqIdRef.current;
    portfolioAbortRef.current?.abort();

    if (symbolsToScan.length === 0) {
      setAnalyzedData([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    portfolioAbortRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/stocks/scan-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          symbols: symbolsToScan,
          range: currentRange || '6mo',
          horizon: currentHorizon || 14,
          testSize: currentTestSize || 10,
          forceRefresh,
        }),
      });

      if (reqId !== portfolioReqIdRef.current) return;

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Error ${response.status}: No se pudo analizar la cartera`);
      }

      const results: ScannedTickerResult[] = await response.json();
      if (reqId !== portfolioReqIdRef.current) return;

      setAnalyzedData(results);
      const timeStr = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastUpdatedTime(timeStr);

      if (forceRefresh) {
        setJustRefreshed(true);
        setCooldownSeconds(5);
        if (refreshedTimerRef.current) clearTimeout(refreshedTimerRef.current);
        refreshedTimerRef.current = setTimeout(() => setJustRefreshed(false), 3000);
      }
    } catch (err: any) {
      if (reqId !== portfolioReqIdRef.current || err?.name === 'AbortError') return;
      console.warn('Portfolio scan error:', err);
      setError(err.message || 'Error al conectar con el motor cuantitativo.');
    } finally {
      if (reqId === portfolioReqIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [portfolioSymbols, currentRange, currentHorizon, currentTestSize]);

  // Initial load & automatic re-sync whenever global range/horizon/testSize changes
  const lastParamsKeyRef = React.useRef<string>(`${currentRange || '6mo'}_${currentHorizon || 14}_${currentTestSize || 10}`);
  useEffect(() => {
    const paramsKey = `${currentRange || '6mo'}_${currentHorizon || 14}_${currentTestSize || 10}`;
    const paramsChanged = lastParamsKeyRef.current !== paramsKey;
    if (paramsChanged) {
      lastParamsKeyRef.current = paramsKey;
    }
    if (portfolioSymbols.length > 0 && (analyzedData.length === 0 || paramsChanged)) {
      runPortfolioAnalysis(portfolioSymbols);
    }
  }, [currentRange, currentHorizon, currentTestSize, portfolioSymbols.length, analyzedData.length, runPortfolioAnalysis]);

  const handleAddTicker = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTickerInput.trim().toUpperCase();
    if (clean && !portfolioSymbols.includes(clean)) {
      onAddSymbol(clean);
      setNewTickerInput('');
      // Trigger update
      runPortfolioAnalysis([...portfolioSymbols, clean]);
    }
  };

  const handleApplyPreset = (presetSymbols: string[]) => {
    onResetPortfolio(presetSymbols);
    runPortfolioAnalysis(presetSymbols);
  };

  const handleRemove = (sym: string) => {
    onRemoveSymbol(sym);
    setAnalyzedData((prev) => prev.filter((item) => item.symbol !== sym));
  };

  const turtleStats = useMemo(() => {
    if (analyzedData.length === 0) return null;

    const longBreakouts = analyzedData.filter(
      (d) =>
        d.turtleBreakout === 'LONG_BREAKOUT' ||
        d.turtleMetrics?.breakoutS1Status === 'LONG_BREAKOUT' ||
        d.turtleMetrics?.breakoutS2Status === 'LONG_BREAKOUT'
    );
    const shortBreakouts = analyzedData.filter(
      (d) =>
        d.turtleBreakout === 'SHORT_BREAKOUT' ||
        d.turtleMetrics?.breakoutS1Status === 'SHORT_BREAKOUT' ||
        d.turtleMetrics?.breakoutS2Status === 'SHORT_BREAKOUT'
    );
    const validatedBreakouts = analyzedData.filter(
      (d) =>
        d.turtleHybridSignal === 'COMPRA_RUPTURA_VALIDADA' ||
        d.turtleMetrics?.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
    );
    const noiseFilteredBreakouts = analyzedData.filter(
      (d) =>
        d.turtleHybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO' ||
        d.turtleMetrics?.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
    );
    const insideChannel = analyzedData.filter(
      (d) =>
        (!d.turtleBreakout || d.turtleBreakout === 'INSIDE_CHANNEL') &&
        d.turtleMetrics?.breakoutS1Status !== 'LONG_BREAKOUT' &&
        d.turtleMetrics?.breakoutS1Status !== 'SHORT_BREAKOUT'
    );

    const avgN = Number(
      (
        analyzedData.reduce(
          (acc, d) => acc + (d.turtleN ?? d.turtleMetrics?.n ?? (d.currentPrice * 0.025)),
          0
        ) / analyzedData.length
      ).toFixed(2)
    );

    const avgNPct = Number(
      (
        analyzedData.reduce(
          (acc, d) => acc + (d.turtleNPct ?? d.turtleMetrics?.nPct ?? 2.5),
          0
        ) / analyzedData.length
      ).toFixed(1)
    );

    const unitRiskAmount = (turtlePortfolioCapital * turtleRiskPerUnit) / 100;

    return {
      total: analyzedData.length,
      longBreakouts: longBreakouts.length,
      shortBreakouts: shortBreakouts.length,
      validatedBreakouts: validatedBreakouts.length,
      noiseFilteredBreakouts: noiseFilteredBreakouts.length,
      insideChannel: insideChannel.length,
      avgN,
      avgNPct,
      unitRiskAmount,
    };
  }, [analyzedData, turtlePortfolioCapital, turtleRiskPerUnit]);

  return (
    <div className="space-y-6">
      {/* 1. Header & Portfolio Management Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shrink-0">
              <Briefcase className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl font-bold text-white tracking-tight">Mi Cartera Cuantitativa</h2>
                <span className="px-2.5 py-1 rounded-full text-xs sm:text-sm font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  {portfolioSymbols.length} activos
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-purple-400" /> Auto-Calibrada 3MO &amp; Simulada
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-2 max-w-3xl leading-relaxed">
                Selecciona y gestiona los tickers de tu cartera personalizada. Todos los activos son optimizados recursivamente a 3 meses (3MO)
                (5 generaciones con cuadrícula de hiperparámetros) para calibrar los pesos del playbook táctico (SL, TP1, TP2), identificar
                si el activo está Comprado o Vendido, y simular su backtest con Profit Factor, Win Rate y Alpha empírico.
              </p>
            </div>
          </div>

          {/* Action button & Last Updated Indicator */}
          <div className="flex flex-col items-end gap-2 shrink-0">
            <button
              onClick={() => runPortfolioAnalysis(portfolioSymbols, true)}
              disabled={isLoading || portfolioSymbols.length === 0 || cooldownSeconds > 0}
              className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all shadow-md cursor-pointer ${
                justRefreshed
                  ? 'bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                  : cooldownSeconds > 0
                  ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                  : 'text-slate-950 bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 shadow-cyan-500/20 disabled:opacity-50'
              }`}
              title="Actualizar cotizaciones a demanda con los datos más recientes de Yahoo Finance (retardo legal ~15 min)"
            >
              {justRefreshed ? (
                <>
                  <Check className="h-4.5 w-4.5 text-slate-950" />
                  <span>¡Cartera Sincronizada!</span>
                </>
              ) : (
                <>
                  <RefreshCw className={`h-4.5 w-4.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>
                    {isLoading
                      ? 'Actualizando Cartera...'
                      : cooldownSeconds > 0
                      ? `Sincronizado (${cooldownSeconds}s)`
                      : 'Actualizar a Demanda'}
                  </span>
                </>
              )}
            </button>

            {lastUpdatedTime && (
              <span className="text-xs font-mono text-slate-400 font-medium">
                Última sincronización: {lastUpdatedTime}
              </span>
            )}
          </div>
        </div>

        {/* 2. Ticker Selector & Quick Presets */}
        <div className="border-t border-slate-800/80 pt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Add input form */}
          <form onSubmit={handleAddTicker} className="flex items-center gap-2.5 max-w-md w-full">
            <input
              type="text"
              value={newTickerInput}
              onChange={(e) => setNewTickerInput(e.target.value)}
              placeholder="Añadir ticker (ej. BBVA.MC, AAPL, SAN.MC)"
              className="flex-1 px-4 py-2.5 text-sm font-mono font-bold bg-slate-950/90 border border-slate-700/80 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
            />
            <button
              type="submit"
              disabled={!newTickerInput.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 transition disabled:opacity-40 cursor-pointer shadow-xs"
            >
              <Plus className="h-4.5 w-4.5" />
              <span>Añadir</span>
            </button>
          </form>

          {/* Presets */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
            <span className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider shrink-0 mr-1">
              Carteras Preset:
            </span>

            {/* 1. Mi Cartera Preset Button (Recuperar cartera personalizada) */}
            <button
              type="button"
              onClick={() => handleApplyPreset(savedCustomPreset)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-xl transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 shadow-sm ${
                isViewingMiCartera
                  ? 'bg-amber-500/25 text-amber-300 border border-amber-500/60 ring-1 ring-amber-400/40'
                  : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 border border-amber-500/40 hover:border-amber-400/60'
              }`}
              title={`Cargar tu cartera personalizada 'Mi Cartera' (${savedCustomPreset.length} activos)`}
            >
              <Star className={`h-3.5 w-3.5 ${isViewingMiCartera ? 'fill-amber-400 text-amber-400' : 'text-amber-300'}`} />
              <span>⭐ Mi Cartera ({savedCustomPreset.length})</span>
            </button>

            {/* Carteras Preset estándar del sistema */}
            {PRESET_PORTFOLIOS.map((preset) => {
              const isCurrentPreset =
                portfolioSymbols.length === preset.symbols.length &&
                preset.symbols.every((s) => portfolioSymbols.includes(s));
              return (
                <button
                  key={preset.name}
                  onClick={() => handleApplyPreset(preset.symbols)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition whitespace-nowrap cursor-pointer ${
                    isCurrentPreset
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-200 hover:text-white bg-slate-950/80 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Active Tickers Chips & Botón Guardar en Mi Cartera */}
        <div className="border-t border-slate-800/80 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider">
              Activos en Cartera ({portfolioSymbols.length}):
            </span>
            {portfolioSymbols.map((sym) => (
              <span
                key={sym}
                className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl text-xs sm:text-sm font-mono font-bold bg-slate-950 text-cyan-300 border border-cyan-500/40 shadow-xs group"
              >
                <button
                  onClick={() => onSelectTickerForDashboard(sym)}
                  className="hover:underline cursor-pointer tracking-tight"
                  title="Ver en Dashboard"
                >
                  {sym}
                </button>
                <button
                  onClick={() => handleRemove(sym)}
                  className="text-slate-400 hover:text-rose-400 p-0.5 rounded transition cursor-pointer font-bold"
                  title={`Eliminar ${sym} de mi cartera`}
                >
                  ×
                </button>
              </span>
            ))}

            {portfolioSymbols.length > 0 && (
              <button
                onClick={() => {
                  onResetPortfolio([]);
                  setAnalyzedData([]);
                }}
                className="text-xs font-mono font-bold text-slate-400 hover:text-rose-400 underline ml-2 cursor-pointer"
              >
                Vaciar cartera
              </button>
            )}
          </div>

          {/* Botón para guardar / actualizar la lista activa en el preset "Mi Cartera" */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveAsMiCartera}
              disabled={portfolioSymbols.length === 0}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-mono font-bold transition cursor-pointer shadow-sm disabled:opacity-40 disabled:cursor-not-allowed ${
                savedFeedback
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                  : isViewingMiCartera
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25'
                  : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border border-amber-500/50'
              }`}
              title="Guarda los activos actuales de tu cartera en el preset 'Mi Cartera' para recuperarla en cualquier momento tras explorar otros presets"
            >
              {savedFeedback ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>✓ ¡Guardado en "Mi Cartera"!</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4 text-amber-400" />
                  <span>
                    {isViewingMiCartera
                      ? 'Actualizar "Mi Cartera"'
                      : 'Guardar Activos en "Mi Cartera"'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 flex items-center justify-between text-rose-200 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => runPortfolioAnalysis()}
            className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 rounded font-mono text-xs cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-8 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
          <div className="text-sm font-mono font-semibold text-slate-200">
            Escaneando activos de tu cartera con modelos Time-LLM & HQMM...
          </div>
          <div className="text-xs text-slate-400 max-w-md">
            Calculando matrices de correlación fractal, error cuadrático medio en ventana holdout y señales operativas.
          </div>
        </div>
      )}

      {/* Multi-ticker HQMM Level Crosses in Portfolio */}
      {analyzedData.length > 0 && (() => {
        const alerts = detectMultiTickerHQMMAlerts(analyzedData);
        if (alerts.length === 0) return null;

        return (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-sm sm:text-base font-mono font-bold text-white">
                <Atom className="h-5 w-5 text-cyan-400 animate-pulse" />
                <span>Alertas Visuales HQMM en Cartera ({alerts.length})</span>
              </div>
              <span className="text-xs font-mono text-slate-300">
                Cruces de resistencia R1 / soporte S1 cuánticos
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  onClick={() => onSelectTickerForDashboard(alert.symbol)}
                  className={`p-4 rounded-xl border text-sm font-mono cursor-pointer transition hover:scale-[1.01] flex flex-col justify-between ${
                    alert.severity === 'critical'
                      ? 'bg-rose-950/30 border-rose-500/50 text-rose-200 hover:bg-rose-950/40'
                      : 'bg-emerald-950/30 border-emerald-500/50 text-emerald-200 hover:bg-emerald-950/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-black text-white px-2.5 py-0.5 rounded bg-slate-950 text-xs sm:text-sm border border-slate-700">
                        {alert.symbol}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded font-bold ${
                        alert.type === 'breakout_resistance'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      }`}>
                        {alert.levelName}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-3 font-medium">
                      {alert.message}
                    </p>
                  </div>
                  <div className="text-xs font-bold text-cyan-300 flex items-center justify-between pt-2 border-t border-slate-800/80 font-sans">
                    <span>Ver gráfico y niveles cuánticos</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Executive Turtle Ribbon for Portfolio */}
      {turtleStats && analyzedData.length > 0 && (
        <div className="bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4 bg-gradient-to-r from-emerald-950/20 via-slate-900 to-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-bold text-xl select-none">
                🐢
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold font-mono text-white flex items-center gap-2">
                    Sistema de las Tortugas en Cartera
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Dennis &amp; Eckhardt
                    </span>
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  Normalización de riesgo por volatilidad N (Wilder ATR20), rupturas Donchian (S1 20d / S2 55d) y dimensionamiento de unidades.
                </p>
              </div>
            </div>

            <button
              onClick={() => setPortfolioSubTab('turtle_system')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-mono font-bold transition flex items-center gap-2 cursor-pointer shadow-sm ${
                portfolioSubTab === 'turtle_system'
                  ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/20'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              <span>Ver Sizing &amp; Posiciones Tortugas</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* 5 Quick Metric Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs sm:text-sm font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 sm:p-3.5">
              <span className="text-xs font-bold text-slate-300 block mb-1">Rupturas Alcistas (S1/S2)</span>
              <span className="text-base sm:text-lg font-black text-emerald-300">
                {turtleStats.longBreakouts} / {turtleStats.total} activos
              </span>
              <span className="text-xs text-slate-400 block mt-1">Nivel Donchian superado</span>
            </div>

            <div className="bg-slate-950/80 border border-emerald-500/40 rounded-xl p-3 sm:p-3.5 bg-emerald-950/15">
              <span className="text-xs text-emerald-300 block mb-1 font-bold">Rupturas Validadas</span>
              <span className="text-base sm:text-lg font-black text-emerald-200">
                {turtleStats.validatedBreakouts} validadas
              </span>
              <span className="text-xs text-emerald-400/90 block mt-1">Consonancia Comité IA</span>
            </div>

            <div className="bg-slate-950/80 border border-amber-500/40 rounded-xl p-3 sm:p-3.5 bg-amber-950/15">
              <span className="text-xs text-amber-300 block mb-1 font-bold">Filtro de Ruido (Whipsaw)</span>
              <span className="text-base sm:text-lg font-black text-amber-200">
                {turtleStats.noiseFilteredBreakouts} filtradas
              </span>
              <span className="text-xs text-amber-400/90 block mt-1">Protección de capital</span>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 sm:p-3.5">
              <span className="text-xs font-bold text-slate-300 block mb-1">Volatilidad N Media</span>
              <span className="text-base sm:text-lg font-black text-cyan-300">
                {turtleStats.avgNPct}% cotización
              </span>
              <span className="text-xs text-slate-400 block mt-1">ATR20 de la cartera</span>
            </div>

            <div className="bg-slate-950/80 border border-indigo-500/40 rounded-xl p-3 sm:p-3.5 bg-indigo-950/15">
              <span className="text-xs text-indigo-300 block mb-1 font-bold">Riesgo 1 Unidad (1%)</span>
              <span className="text-base sm:text-lg font-black text-indigo-200">
                ${turtleStats.unitRiskAmount.toFixed(0)} / posición
              </span>
              <span className="text-xs text-slate-300 block mt-1">Sobre ${turtlePortfolioCapital.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tab view switcher */}
      {analyzedData.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-2 rounded-xl">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-slate-400 pl-2">Vista de Cartera:</span>
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
              <button
                onClick={() => setPortfolioSubTab('table')}
                className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                  portfolioSubTab === 'table'
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Tabla Cuantitativa</span>
              </button>
              <button
                onClick={() => setPortfolioSubTab('turtle_system')}
                className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                  portfolioSubTab === 'turtle_system'
                    ? 'bg-emerald-500 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🐢</span>
                <span>Sistema Tortugas (Sizing)</span>
                {turtleStats && turtleStats.longBreakouts > 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 ml-1 border border-emerald-500/30">
                    {turtleStats.longBreakouts}
                  </span>
                )}
              </button>
              <button
                onClick={() => setPortfolioSubTab('fractal_matrix')}
                className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                  portfolioSubTab === 'fractal_matrix'
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
                <span>Matriz Fractal D3 &amp; Clusters</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 ml-1">
                  D3
                </span>
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-400 pr-2 hidden md:block font-mono">
            {portfolioSubTab === 'table'
              ? 'Métricas de modelos, señales y simulación 3MO'
              : portfolioSubTab === 'turtle_system'
              ? 'Rupturas Donchian S1/S2, Volatilidad N y Dimensionamiento Dennis & Eckhardt'
              : 'Detección de clusters por exponente de Hurst y autocorrelación'}
          </div>
        </div>
      )}

      {/* Main Sortable Analysis Table OR Turtle Portfolio View OR Fractal Correlation Matrix */}
      {analyzedData.length > 0 ? (
        portfolioSubTab === 'fractal_matrix' ? (
          <FractalCorrelationMatrix
            assets={analyzedData}
            onSelectTickerForDashboard={onSelectTickerForDashboard}
            onSelectTickerForSimulation={onSelectTickerForSimulation}
          />
        ) : portfolioSubTab === 'turtle_system' ? (
          <div className="space-y-6">
            {/* 1. Portfolio Capital Management & Position Sizing Control Bar */}
            <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold text-xl select-none">
                    🐢
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold font-mono text-white flex items-center gap-2">
                      Gestión de Capital &amp; Dimensionamiento de Posición (Position Sizing) en Cartera
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        1 Unidad = (Capital × Riesgo%) / N
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Normalización matemática de Dennis &amp; Eckhardt: cada posición en cartera arriesga exactamente la misma cuantía monetaria ({formatCurrency((turtlePortfolioCapital * turtleRiskPerUnit) / 100, 'USD')}), adaptando las acciones a la volatilidad real N (Wilder ATR20).
                    </p>
                  </div>
                </div>

                {/* S1 vs S2 Toggle */}
                <div className="bg-slate-950/80 p-1 rounded-xl border border-slate-800 flex items-center gap-1 self-start md:self-auto font-mono text-xs">
                  <button
                    onClick={() => setTurtleSystemS1S2('S1')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      turtleSystemS1S2 === 'S1'
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Sistema 1 (20d)
                  </button>
                  <button
                    onClick={() => setTurtleSystemS1S2('S2')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      turtleSystemS1S2 === 'S2'
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Sistema 2 (55d)
                  </button>
                </div>
              </div>

              {/* Sizing Parameters Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                {/* Capital selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400">Capital Asignado a Cartera:</span>
                  <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs font-mono">
                    {[10000, 25000, 50000, 100000, 250000].map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => setTurtlePortfolioCapital(cap)}
                        className={`px-2.5 py-1 rounded transition cursor-pointer ${
                          turtlePortfolioCapital === cap
                            ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ${cap >= 1000 ? `${cap / 1000}k` : cap}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Risk % per Unit */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400">Riesgo por Unidad (1 Unit):</span>
                  <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs font-mono">
                    {[0.5, 1.0, 1.5, 2.0].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTurtleRiskPerUnit(r)}
                        className={`px-2 py-1 rounded transition cursor-pointer ${
                          turtleRiskPerUnit === r
                            ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {r}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Unit Risk Value Display */}
                <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-indigo-500/30 text-xs font-mono text-indigo-300 flex items-center gap-2">
                  <span className="text-slate-400">Riesgo Monetario Máx/Unidad:</span>
                  <span className="font-bold text-sm text-indigo-200">
                    {formatCurrency((turtlePortfolioCapital * turtleRiskPerUnit) / 100, 'USD')}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Grid of Turtle Cards for each asset in portfolio */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {analyzedData.map((item) => {
                const tm = item.turtleMetrics;
                const price = item.currentPrice;
                const curr = item.currency || 'USD';
                const nVal = item.turtleN ?? tm?.n ?? (price * 0.025);
                const nPct = item.turtleNPct ?? tm?.nPct ?? 2.5;

                const isS1 = turtleSystemS1S2 === 'S1';
                const breakoutStatus = isS1
                  ? tm?.breakoutS1Status || (item.turtleBreakout === 'LONG_BREAKOUT' ? 'LONG_BREAKOUT' : item.turtleBreakout === 'SHORT_BREAKOUT' ? 'SHORT_BREAKOUT' : 'INSIDE_CHANNEL')
                  : tm?.breakoutS2Status || 'INSIDE_CHANNEL';

                const isShort = breakoutStatus === 'SHORT_BREAKOUT' || item.actionSignalType === 'bearish';
                const isLong = !isShort && breakoutStatus === 'LONG_BREAKOUT';

                const donchianHigh = isS1 ? tm?.donchian20High : tm?.donchian55High;
                const donchianLow = isS1 ? tm?.donchian20Low : tm?.donchian55Low;

                const hybridSignal = item.turtleHybridSignal || tm?.hybridSignal || 'EN_CANAL';

                // Dennis & Eckhardt position sizing formula: Unit = (Capital * Risk%) / N
                const unitRisk = (turtlePortfolioCapital * turtleRiskPerUnit) / 100;
                const unitShares = Math.max(1, Math.floor(unitRisk / Math.max(0.01, nVal)));
                const unitVal = unitShares * price;

                // Stop loss 2N (Dennis: +2N above for short, -2N below for long)
                const sl2N = isShort ? (price + (2 * nVal)) : (price - (2 * nVal));
                const sl2NPct = Number(((2 * nVal / price) * 100).toFixed(1));

                // Position status
                const isBought = item.positionStatus === 'Comprado';

                return (
                  <div
                    key={item.symbol}
                    className={`bg-slate-900/90 border rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition hover:border-slate-700 shadow-lg ${
                      isLong && hybridSignal === 'COMPRA_RUPTURA_VALIDADA' && !isShort
                        ? 'border-emerald-500/50 bg-gradient-to-b from-emerald-950/20 to-slate-900/90'
                        : isShort
                        ? 'border-rose-500/40 bg-gradient-to-b from-rose-950/20 to-slate-900/90'
                        : hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                        ? 'border-amber-500/40 bg-gradient-to-b from-amber-950/20 to-slate-900/90'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Card Header: Ticker, Price, Position Status */}
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                        <div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => onSelectTickerForDashboard(item.symbol)}
                              className="text-base font-bold text-cyan-300 hover:text-cyan-200 hover:underline cursor-pointer font-mono"
                              title="Abrir en Dashboard"
                            >
                              {item.symbol}
                            </button>
                            <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-slate-800 text-slate-300">
                              {curr}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                              isBought
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}>
                              {item.positionStatus?.toUpperCase() || 'COMPRADO'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 truncate max-w-[180px]" title={item.name}>
                            {item.name}
                          </p>
                        </div>

                        <div className="text-right font-mono">
                          <div className="text-base font-bold text-white">
                            {formatCurrency(price, curr)}
                          </div>
                          <div className={`text-xs font-semibold ${item.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {item.change >= 0 ? '+' : ''}{item.changePercent.toFixed(2)}%
                          </div>
                        </div>
                      </div>

                      {/* Donchian Channel & Breakout Status */}
                      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                        <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2">
                          <span className="text-[10px] text-slate-400 block mb-0.5">
                            {isS1 ? 'Canal S1 (20d)' : 'Canal S2 (55d)'}
                          </span>
                          <div className="text-xs font-bold text-slate-200">
                            {breakoutStatus === 'LONG_BREAKOUT' ? (
                              <span className="text-emerald-400 font-bold flex items-center gap-1">
                                <span>▲ Ruptura Alcista</span>
                              </span>
                            ) : breakoutStatus === 'SHORT_BREAKOUT' ? (
                              <span className="text-rose-400 font-bold flex items-center gap-1">
                                <span>▼ Ruptura Bajista</span>
                              </span>
                            ) : (
                              <span className="text-slate-400">Dentro de Canal</span>
                            )}
                          </div>
                          {donchianHigh && donchianLow ? (
                            <span className="text-[10px] text-slate-500 block mt-0.5">
                              {isShort ? `Suelo: ${formatCurrency(donchianLow, curr)}` : `Techo: ${formatCurrency(donchianHigh, curr)}`}
                            </span>
                          ) : null}
                        </div>

                        <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2">
                          <span className="text-[10px] text-slate-400 block mb-0.5">Volatilidad N (Wilder)</span>
                          <div className="text-xs font-bold text-cyan-300">
                            N = {formatCurrency(nVal, curr)}
                          </div>
                          <span className="text-[10px] text-slate-500 block mt-0.5">
                            {nPct.toFixed(1)}% cotización
                          </span>
                        </div>
                      </div>

                      {/* Hybrid Tactical Signal */}
                      <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-slate-400">Señal Híbrida Tortuga:</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : hybridSignal === 'VENTA_RUPTURA_VALIDADA'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}>
                            {hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                              ? '✓ Ruptura Validada'
                              : hybridSignal === 'VENTA_RUPTURA_VALIDADA'
                              ? '⚠ Ruptura Bajista'
                              : hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                              ? '🛡 Filtro de Ruido (Whipsaw)'
                              : '⏸ En Canal Donchian'}
                          </span>
                        </div>
                        {tm?.hybridReason && (
                          <p className="text-[11px] text-slate-400 leading-snug font-sans">
                            {tm.hybridReason}
                          </p>
                        )}
                      </div>

                      {/* Stop Loss & Sizing Metrics */}
                      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                        <div className="bg-slate-950/80 border border-rose-900/30 rounded-lg p-2 bg-rose-950/10">
                          <span className="text-[10px] text-rose-400 block mb-0.5 font-bold">
                            {isShort ? 'Stop Loss 2N Corto' : 'Stop Loss 2N Largo'}
                          </span>
                          <span className="text-xs font-bold text-rose-300">
                            {formatCurrency(sl2N, curr)}
                          </span>
                          <span className="text-[10px] text-rose-400/80 block mt-0.5">
                            Distancia: {isShort ? '+' : '-'}{sl2NPct}% ({isShort ? '+2N' : '-2N'})
                          </span>
                        </div>

                        <div className="bg-slate-950/80 border border-indigo-500/30 rounded-lg p-2 bg-indigo-950/10">
                          <span className="text-[10px] text-indigo-400 block mb-0.5 font-bold">1 Unidad Tortuga</span>
                          <span className="text-xs font-bold text-indigo-300">
                            {unitShares} acciones
                          </span>
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            Valor: {formatCurrency(unitVal, curr)}
                          </span>
                        </div>
                      </div>

                      {/* Pyramiding Steps */}
                      <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2 space-y-1 font-mono text-[10px]">
                        <span className="text-slate-400 block font-semibold">
                          {isShort ? 'Escalones de Piramidación en Corto (-0.5N):' : 'Escalones de Piramidación (+0.5N):'}
                        </span>
                        <div className="grid grid-cols-4 gap-1 text-center pt-0.5">
                          {[1, 2, 3, 4].map((u) => {
                            const entryLvl = isShort
                              ? price - ((u - 1) * 0.5 * nVal)
                              : price + ((u - 1) * 0.5 * nVal);
                            const stopLvl = isShort
                              ? entryLvl + (2 * nVal)
                              : entryLvl - (2 * nVal);
                            return (
                              <div key={u} className="bg-slate-900 p-1 rounded border border-slate-800">
                                <span className="text-slate-500 block">U{u}</span>
                                <span className="text-slate-200 font-bold block">{formatCurrency(entryLvl, curr)}</span>
                                <span className="text-rose-400/80 block text-[9px]">SL {formatCurrency(stopLvl, curr)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-800 font-mono text-xs">
                      <button
                        onClick={() => onSelectTickerForDashboard(item.symbol)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 transition cursor-pointer"
                        title="Ver análisis completo en Dashboard"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Dashboard</span>
                      </button>

                      {onSelectTickerForSimulation && (
                        <button
                          onClick={() => onSelectTickerForSimulation(item.symbol)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 transition cursor-pointer"
                          title="Simulación 3MO"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          <span>Simular 3MO</span>
                        </button>
                      )}

                      <button
                        onClick={() => downloadPdfForScannedTicker(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800 transition cursor-pointer"
                        title="Descargar Informe en PDF"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <QuantitativeAnalysisTable
            data={analyzedData}
            onSelectTickerForDashboard={onSelectTickerForDashboard}
            onSelectTickerForSimulation={onSelectTickerForSimulation}
            onRemoveFromPortfolio={handleRemove}
            isPortfolioTable={true}
            sourceTitle="Mi_Cartera"
            emptyMessage="No hay activos analizados en la cartera actualmente."
          />
        )
      ) : (
        !isLoading && (
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-12 text-center space-y-3">
            <FolderHeart className="h-10 w-10 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-300">Tu cartera está lista para ser analizada</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Añade tickers en el campo superior o selecciona una de las carteras predefinidas (ej. Ibex 35 o Titanes Tecnológicos) para generar la tabla con los datos más significativos del análisis cuantitativo.
            </p>
            <button
              onClick={() => handleApplyPreset(PRESET_PORTFOLIOS[0].symbols)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Cargar Ibex 35 Blue Chips</span>
            </button>
          </div>
        )
      )}
    </div>
  );
};
