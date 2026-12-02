import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Flame,
  RefreshCw,
  Search,
  ExternalLink,
  Sparkles,
  AlertCircle,
  Plus,
  Check,
  Building2,
  Globe2,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { MARKET_INDICES } from '../data/marketIndices';
import { MarketIndexDefinition, ScannedTickerResult } from '../types';
import { QuantitativeAnalysisTable } from './QuantitativeAnalysisTable';

interface IndexScannerViewProps {
  onSelectTickerForDashboard: (symbol: string) => void;
  onSelectTickerForSimulation?: (symbol: string) => void;
  onAddToPortfolio: (ticker: ScannedTickerResult) => void;
  isInPortfolio: (symbol: string) => boolean;
  currentRange?: string;
  currentHorizon?: number;
  currentTestSize?: number;
}

export const IndexScannerView: React.FC<IndexScannerViewProps> = ({
  onSelectTickerForDashboard,
  onSelectTickerForSimulation,
  onAddToPortfolio,
  isInPortfolio,
  currentRange = '6mo',
  currentHorizon = 14,
  currentTestSize = 10,
}) => {
  const [selectedIndexId, setSelectedIndexId] = useState<string>('ibex35');
  const [cacheByIndex, setCacheByIndex] = useState<Record<string, ScannedTickerResult[]>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const currentIndex = MARKET_INDICES.find((idx) => idx.id === selectedIndexId) || MARKET_INDICES[0];
  const currentScannedData = cacheByIndex[selectedIndexId] || [];
  const scanRequestIdRef = useRef(0);
  const scanAbortRef = useRef<AbortController | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scanCurrentIndex = useCallback(
    async (indexDef: MarketIndexDefinition = currentIndex, forceRefresh = false) => {
      if (!forceRefresh && cacheByIndex[indexDef.id]?.length > 0) {
        return;
      }

      const reqId = ++scanRequestIdRef.current;
      scanAbortRef.current?.abort();
      const controller = new AbortController();
      scanAbortRef.current = controller;

      setIsLoading(true);
      setError(null);
      setScanProgress(15);

      try {
        const symbols = indexDef.constituents.map((c) => c.symbol);
        setScanProgress(35);

        const response = await fetch('/api/stocks/scan-batch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            symbols,
            range: currentRange || '6mo',
            horizon: currentHorizon || 14,
            testSize: currentTestSize || 10,
            forceRefresh,
          }),
        });

        if (reqId !== scanRequestIdRef.current) return;
        setScanProgress(75);

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.error || `Error ${response.status}: No se pudo escanear el índice ${indexDef.name}`);
        }

        const results: ScannedTickerResult[] = await response.json();
        if (reqId !== scanRequestIdRef.current) return;
        
        // Enrich with sector metadata from the constituent list
        const enrichedResults = results.map((item) => {
          const matched = indexDef.constituents.find((c) => c.symbol === item.symbol);
          return {
            ...item,
            sector: matched?.sector || item.sector,
            indexOrigin: indexDef.name,
          };
        });

        setScanProgress(100);
        setCacheByIndex((prev) => ({
          ...prev,
          [indexDef.id]: enrichedResults,
        }));
      } catch (err: any) {
        if (reqId !== scanRequestIdRef.current || err?.name === 'AbortError') return;
        console.warn(`Scan error for index ${indexDef.name}:`, err);
        setError(err.message || `No fue posible completar el escaneo del índice ${indexDef.name}.`);
      } finally {
        if (reqId === scanRequestIdRef.current) {
          setIsLoading(false);
          if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
          progressTimerRef.current = setTimeout(() => setScanProgress(0), 400);
        }
      }
    },
    [currentIndex, cacheByIndex, currentRange, currentHorizon, currentTestSize]
  );

  useEffect(() => {
    return () => {
      scanRequestIdRef.current++;
      scanAbortRef.current?.abort();
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    };
  }, []);

  // Clear cached index scans when global range/horizon/testSize changes so Escáner stays synced with Dashboard
  const lastScannerParamsRef = useRef<string>(`${currentRange || '6mo'}_${currentHorizon || 14}_${currentTestSize || 10}`);
  useEffect(() => {
    const paramsKey = `${currentRange || '6mo'}_${currentHorizon || 14}_${currentTestSize || 10}`;
    if (lastScannerParamsRef.current !== paramsKey) {
      lastScannerParamsRef.current = paramsKey;
      setCacheByIndex({});
    }
  }, [currentRange, currentHorizon, currentTestSize]);

  // Auto scan when selected index changes and is not yet cached
  useEffect(() => {
    if (!cacheByIndex[selectedIndexId]) {
      scanCurrentIndex(currentIndex);
    }
  }, [selectedIndexId, currentIndex, cacheByIndex, scanCurrentIndex]);

  const handleSelectIndex = (idxId: string) => {
    setSelectedIndexId(idxId);
  };

  const handleAddAllToPortfolio = () => {
    if (currentScannedData.length === 0) return;
    currentScannedData.forEach((item) => {
      if (!isInPortfolio(item.symbol)) {
        onAddToPortfolio(item);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Index Switcher Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-tight">Escáner Cuantitativo de Índices</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  8 Índices Globales
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-purple-400" /> Auto-Calibración 3MO &amp; Backtest
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                Escanea los componentes de los índices más representativos del mercado mundial. Cada activo es sometido al
                optimizador recursivo estocástico en una ventana de 3 meses (3MO): se determinan el estado Comprado o Vendido,
                se re-ponderan los pesos de la recomendación táctica (SL, TP1, TP2) y se presentan con su métrica de simulación empírica (Profit Factor, Win Rate y Alpha).
              </p>
            </div>
          </div>

          {/* Scan Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => scanCurrentIndex(currentIndex, true)}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300 hover:from-amber-300 hover:to-orange-300 transition-all shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Escaneando Índice...' : `Re-Escanear ${currentIndex.name}`}</span>
            </button>
          </div>
        </div>

        {/* 2. Horizontal Index Navigation Buttons */}
        <div className="border-t border-slate-800/80 pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {MARKET_INDICES.map((idx) => {
              const isSelected = idx.id === selectedIndexId;
              const hasCached = (cacheByIndex[idx.id]?.length || 0) > 0;

              return (
                <button
                  key={idx.id}
                  onClick={() => handleSelectIndex(idx.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer select-none flex flex-col justify-between ${
                    isSelected
                      ? 'bg-amber-950/50 border-amber-500/40 text-amber-300 shadow-sm shadow-amber-500/20 ring-1 ring-amber-500/30'
                      : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="text-base leading-none">{idx.flag}</span>
                    {hasCached && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Datos escaneados en caché" />
                    )}
                  </div>
                  <div className="mt-2">
                    <div className="font-bold text-xs truncate">{idx.shortName}</div>
                    <div className="text-[10px] text-slate-400 truncate">{idx.country}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Selected Index Info & Batch Action */}
        <div className="border-t border-slate-800/60 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-mono text-slate-300 font-semibold flex items-center gap-1.5">
              <span>{currentIndex.flag}</span>
              <span>{currentIndex.name}</span>
              <span className="text-[11px] text-slate-500">({currentIndex.benchmarkSymbol})</span>
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400">{currentIndex.constituents.length} valores seguidos</span>
          </div>

          {currentScannedData.length > 0 && (
            <button
              onClick={handleAddAllToPortfolio}
              className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Añadir todos a Mi Cartera</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar when scanning */}
      {isLoading && scanProgress > 0 && (
        <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300 transition-all duration-300"
            style={{ width: `${scanProgress}%` }}
          />
        </div>
      )}

      {/* Error alert */}
      {error && (
        <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 flex items-center justify-between text-rose-200 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => scanCurrentIndex(currentIndex, true)}
            className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 rounded font-mono text-xs cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && currentScannedData.length === 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-10 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-amber-500/20 border-t-amber-400 animate-spin" />
          <div className="text-sm font-mono font-semibold text-slate-200">
            Escaneando componentes de {currentIndex.name} ({currentIndex.country})...
          </div>
          <div className="text-xs text-slate-400 max-w-md">
            Extrayendo series bursátiles de Yahoo Finance, evaluando precisión MSE en ventana holdout y calculando exponente de Hurst.
          </div>
        </div>
      )}

      {/* Main Sortable Analysis Table */}
      {currentScannedData.length > 0 && (
        <QuantitativeAnalysisTable
          data={currentScannedData}
          onSelectTickerForDashboard={onSelectTickerForDashboard}
          onSelectTickerForSimulation={onSelectTickerForSimulation}
          onAddToPortfolio={onAddToPortfolio}
          isInPortfolio={isInPortfolio}
          isPortfolioTable={false}
          sourceTitle={currentIndex.name.replace(/\s+/g, '_')}
          emptyMessage={`No hay resultados disponibles para el índice ${currentIndex.name}.`}
        />
      )}
    </div>
  );
};
