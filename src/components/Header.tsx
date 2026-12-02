import React, { useState } from 'react';
import {
  Search,
  Sparkles,
  RefreshCw,
  HelpCircle,
  Activity,
  SlidersHorizontal,
  Flame,
  Briefcase,
  BarChart3,
  Bell,
  BookOpen,
  FileDown,
  Cpu,
  ArrowLeftRight,
} from 'lucide-react';
import { AppTab } from '../types';

interface HeaderProps {
  // Navigation tabs props
  activeTab?: AppTab;
  onChangeTab?: (tab: AppTab) => void;
  portfolioCount?: number;
  isScanning?: boolean;

  // Ticker & Parameters props
  currentSymbol: string;
  onSelectSymbol: (sym: string) => void;
  range: string;
  onChangeRange: (r: string) => void;
  horizon: number;
  onChangeHorizon: (h: number) => void;
  testSize: number;
  onChangeTestSize: (s: number) => void;
  onRunForecast: () => void;
  isLoading: boolean;
  onOpenHelp: () => void;
  onScrollToReport?: () => void;
  onDownloadPDF?: () => void;

  // HQMM Visual Notifications props
  notificationsCount?: number;
  hasCriticalNotifications?: boolean;
  onOpenNotifications?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onChangeTab,
  portfolioCount = 0,
  isScanning = false,
  currentSymbol,
  onSelectSymbol,
  range,
  onChangeRange,
  horizon,
  onChangeHorizon,
  testSize,
  onChangeTestSize,
  onRunForecast,
  isLoading,
  onOpenHelp,
  onScrollToReport,
  onDownloadPDF,
  notificationsCount = 0,
  hasCriticalNotifications = false,
  onOpenNotifications,
}) => {
  const [searchInput, setSearchInput] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      onSelectSymbol(searchInput.trim().toUpperCase());
      setSearchInput('');
    }
  };

  return (
    <header className="border-b border-slate-800/80 bg-slate-950/95 backdrop-blur-md sticky top-0 z-30 shadow-md">
      {/* 1. TOP ROW: BRAND IDENTITY + MAIN TABS + UTILITY ACTIONS */}
      <div className="w-full max-w-full 2xl:max-w-[1600px] xl:max-w-[1400px] lg:max-w-[1240px] mx-auto px-3 sm:px-4 lg:px-6 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800/60">
        {/* Brand & Wordmark */}
        <div className="flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => onChangeTab?.('dashboard')}
            className="flex items-center gap-3 text-left cursor-pointer group focus:outline-none"
            title="Volver al inicio del Dashboard"
          >
            <div className="h-9 w-9 rounded-xl bg-slate-900 border border-slate-700/80 group-hover:border-cyan-500/60 flex items-center justify-center text-cyan-400 shadow-inner transition-colors">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg sm:text-xl font-black tracking-tight text-white group-hover:text-cyan-100 font-['Plus_Jakarta_Sans',sans-serif] transition-colors">
                  Quantum<span className="text-cyan-400">TS</span>
                </span>
                <span className="text-xs font-mono font-bold text-slate-300 border-l border-slate-700/80 pl-2">
                  Tri-Ensemble
                </span>
                <span className="text-xs font-mono text-slate-400 hidden sm:inline">
                  · Yahoo Finance Live
                </span>
              </div>
            </div>
          </button>

          {/* Mobile Quick Actions */}
          <div className="flex items-center gap-1.5 md:hidden">
            {onOpenNotifications && (
              <button
                id="btn-notifications-mobile"
                onClick={onOpenNotifications}
                className="relative p-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-900 transition"
                title="Alertas y Notificaciones HQMM"
                aria-label="Alertas y Notificaciones"
              >
                <Bell className={`h-5 w-5 ${hasCriticalNotifications ? 'text-rose-400' : (notificationsCount || 0) > 0 ? 'text-cyan-400' : 'text-slate-400'}`} />
                {(notificationsCount || 0) > 0 && (
                  <span className={`absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-mono font-bold ${
                    hasCriticalNotifications ? 'bg-rose-500 text-white' : 'bg-cyan-500 text-slate-950'
                  }`}>
                    {notificationsCount}
                  </span>
                )}
              </button>
            )}
            <button
              id="btn-help-mobile"
              onClick={onOpenHelp}
              className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-900 transition"
              title="Explicación Teórica de Modelos"
              aria-label="Ayuda Teórica"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Unified Top Navigation Tabs - Mayor tamaño de fuente */}
        {onChangeTab && activeTab && (
          <nav aria-label="Navegación principal" className="flex items-center gap-1.5 bg-slate-900/70 p-1.5 rounded-2xl border border-slate-800/80 overflow-x-auto scrollbar-none shadow-sm">
            {/* 1. Dashboard Principal */}
            <button
              id="tab-btn-dashboard"
              onClick={() => onChangeTab('dashboard')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Dashboard</span>
            </button>

            {/* 2. Escáner de Índices */}
            <button
              id="tab-btn-scanner"
              onClick={() => onChangeTab('scanner')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'scanner'
                  ? 'bg-slate-800 text-amber-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Flame className="h-4 w-4 text-amber-400" />
              <span>Escáner</span>
              {isScanning && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>

            {/* 3. Mi Cartera */}
            <button
              id="tab-btn-portfolio"
              onClick={() => onChangeTab('portfolio')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'portfolio'
                  ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Briefcase className="h-4 w-4" />
              <span>Mi Cartera</span>
              {portfolioCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {portfolioCount}
                </span>
              )}
            </button>

            {/* 4. Simulación & B&H */}
            <button
              id="tab-btn-simulation"
              onClick={() => onChangeTab('simulation')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'simulation'
                  ? 'bg-slate-800 text-emerald-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <BarChart3 className="h-4 w-4 text-emerald-400" />
              <span>Simulación</span>
            </button>

            {/* 5. Comparador 2 Acciones & Recomendación IA */}
            <button
              id="tab-btn-compare"
              onClick={() => onChangeTab('compare')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'compare'
                  ? 'bg-slate-800 text-indigo-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <ArrowLeftRight className="h-4 w-4 text-indigo-400" />
              <span>Comparador IA</span>
            </button>
          </nav>
        )}

        {/* Header Right Action Group: Manual en lugar de Informe PDF + Teoría */}
        <div className="hidden md:flex items-center gap-2.5">
          {/* Manual Técnico Button - Situado en lugar de Informe PDF */}
          {onChangeTab && (
            <button
              id="btn-header-manual"
              onClick={() => onChangeTab('manual')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition cursor-pointer border ${
                activeTab === 'manual'
                  ? 'bg-slate-800 text-blue-300 border-blue-500/60 shadow-sm'
                  : 'text-slate-200 hover:text-white bg-slate-900/90 hover:bg-slate-800 border-slate-700/90'
              }`}
              title="Manual de referencia técnica completo"
            >
              <BookOpen className="h-4.5 w-4.5 text-blue-400" />
              <span>Manual</span>
            </button>
          )}

          {/* Theoretical Help Button: Teoría */}
          <button
            id="btn-help-desktop"
            onClick={onOpenHelp}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm sm:text-base font-bold text-slate-200 hover:text-white bg-slate-900/90 hover:bg-slate-800 border border-slate-700/90 rounded-xl transition cursor-pointer"
            title="Fundamentos matemáticos HQMM vs LLM vs VAE Temporal"
          >
            <HelpCircle className="h-4.5 w-4.5 text-cyan-400" />
            <span>Teoría</span>
          </button>
        </div>
      </div>

      {/* 2. SECOND ROW: INSTRUMENTATION & CONTROLS TOOLBAR (ALINEADO AL INICIO DEL LADO IZQUIERDO) */}
      <div className="w-full max-w-full 2xl:max-w-[1600px] xl:max-w-[1400px] lg:max-w-[1240px] mx-auto px-3 sm:px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-start gap-3 bg-slate-950/60">
        {/* Controls, Parameters & Re-analyze Action - Alineados al inicio a la izquierda */}
        <div className="flex flex-wrap items-center justify-start gap-3 w-full sm:w-auto">
          {/* Search Input - Entrada destacada con borde brillante y efecto de pulso suave */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:flex-initial">
            <div className="relative flex items-center group rounded-xl shadow-[0_0_18px_rgba(6,182,212,0.45)] hover:shadow-[0_0_25px_rgba(6,182,212,0.65)] focus-within:shadow-[0_0_30px_rgba(6,182,212,0.85)] transition-all">
              {/* Resplandor con animación de pulso suave de fondo */}
              <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-cyan-500 via-teal-300 to-cyan-500 opacity-80 blur-[3px] animate-pulse group-focus-within:animate-none group-focus-within:opacity-100 transition-all pointer-events-none" />
              
              <div className="relative flex items-center w-full bg-slate-950 rounded-xl">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-cyan-400 group-focus-within:text-cyan-300 transition-colors pointer-events-none z-10" />
                <input
                  id="input-ticker-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar ticker (ej. ASML, NVDA)..."
                  className="w-full sm:w-64 lg:w-72 pl-10 pr-16 py-2 text-sm font-mono font-extrabold uppercase placeholder:normal-case bg-slate-950 border-2 border-cyan-400 hover:border-cyan-300 focus:border-cyan-200 rounded-xl text-white placeholder-slate-300 focus:outline-none transition-all z-0"
                />
                <button
                  type="submit"
                  id="btn-submit-search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-bold rounded-lg bg-cyan-500/25 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/60 transition cursor-pointer shadow-sm z-10"
                  title="Buscar y cargar cotización"
                >
                  <span>↵</span>
                  <span className="hidden sm:inline">Enter</span>
                </button>
              </div>
            </div>
          </form>

          {/* Unified Parameters Cluster */}
          <div className="flex items-center bg-slate-900/90 border border-slate-700/90 rounded-xl p-1 text-xs sm:text-sm font-mono shadow-sm">
            {/* Range Selector */}
            <div className="flex items-center gap-0.5">
              {['3mo', '6mo', '1y'].map((r) => (
                <button
                  key={r}
                  id={`btn-range-${r}`}
                  onClick={() => onChangeRange(r)}
                  className={`px-2.5 py-1 rounded-lg text-xs sm:text-sm font-mono font-bold transition cursor-pointer ${
                    range === r
                      ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-slate-700 mx-2" />

            {/* Horizon Selector */}
            <div className="flex items-center gap-1.5 px-2">
              <span className="text-slate-300 text-xs font-bold font-mono">Horiz:</span>
              <select
                id="select-horizon"
                value={horizon}
                onChange={(e) => onChangeHorizon(Number(e.target.value))}
                className="bg-transparent text-white font-mono font-bold text-xs sm:text-sm focus:outline-none cursor-pointer"
              >
                <option value={7} className="bg-slate-900 text-slate-100">7d</option>
                <option value={14} className="bg-slate-900 text-slate-100">14d</option>
                <option value={30} className="bg-slate-900 text-slate-100">30d</option>
              </select>
            </div>

            <div className="h-4 w-px bg-slate-700 mx-2" />

            {/* Test MSE Holdout Selector */}
            <div className="flex items-center gap-1.5 px-2">
              <span className="text-slate-300 text-xs font-bold font-mono">Test:</span>
              <select
                id="select-test-size"
                value={testSize}
                onChange={(e) => onChangeTestSize(Number(e.target.value))}
                className="bg-transparent text-white font-mono font-bold text-xs sm:text-sm focus:outline-none cursor-pointer"
              >
                <option value={7} className="bg-slate-900 text-slate-100">7d holdout</option>
                <option value={10} className="bg-slate-900 text-slate-100">10d holdout</option>
                <option value={14} className="bg-slate-900 text-slate-100">14d holdout</option>
              </select>
            </div>
          </div>

          {/* Primary Action Button */}
          <button
            id="btn-run-forecast"
            onClick={onRunForecast}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Calculando...' : 'Re-analizar'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
