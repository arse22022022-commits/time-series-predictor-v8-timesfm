import React, { useState } from 'react';
import {
  Bell,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Atom,
  Sparkles,
  ChevronDown,
  ChevronUp,
  X,
  Volume2,
  VolumeX,
  Layers,
  ArrowRight,
  Info,
} from 'lucide-react';
import { HQMMDetectionSummary, HQMMVisualNotification, HQMMKeyLevel } from '../lib/hqmmLevelsDetector';
import { formatCurrency } from '../lib/indicators';

interface HQMMVisualNotificationsBannerProps {
  detectionSummary: HQMMDetectionSummary;
  symbol: string;
  currency: string;
  currentPrice: number;
  onSelectLevel?: (level: HQMMKeyLevel) => void;
  onScrollToChart?: () => void;
}

export const HQMMVisualNotificationsBanner: React.FC<HQMMVisualNotificationsBannerProps> = ({
  detectionSummary,
  symbol,
  currency,
  currentPrice,
  onSelectLevel,
  onScrollToChart,
}) => {
  const levels = Array.isArray(detectionSummary?.levels) ? detectionSummary.levels : [];
  const notifications = Array.isArray(detectionSummary?.notifications) ? detectionSummary.notifications : [];
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const activeNotifications = notifications.filter((n) => !dismissedIds.includes(n.id));

  // If there are active notifications, default to expanded so user sees the alert. Otherwise, default to compact.
  const [isExpanded, setIsExpanded] = useState<boolean>(() => activeNotifications.length > 0);
  const [showLevelsDetail, setShowLevelsDetail] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  // Audio notification synthesized via Web Audio API (no external file dependencies)
  const playAlertSound = (type: string) => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type.includes('breakout') || type.includes('bull')) {
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      } else if (type.includes('breakdown') || type.includes('critical')) {
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(329.63, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.09, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      } else {
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      }

      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      console.debug('Audio notification not supported or allowed', e);
    }
  };

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => [...prev, id]);
  };

  const handleDismissAll = () => {
    setDismissedIds(notifications.map((n) => n.id));
  };

  if (levels.length === 0) return null;

  const r1 = levels.find((l) => l.shortName === 'R1');
  const s1 = levels.find((l) => l.shortName === 'S1');
  const p = levels.find((l) => l.shortName === 'P');

  return (
    <div
      id="hqmm-notifications-container"
      className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-3.5 sm:p-4 shadow-sm backdrop-blur-sm transition-all space-y-3"
    >
      {/* 1. Header Bar of the HQMM Key Levels Monitor */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-cyan-400">
            <Atom className="h-5 w-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white font-mono flex items-center gap-2">
                <span>Monitor Cuántico HQMM</span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700/60">
                  {symbol}
                </span>
              </h3>
              {activeNotifications.length > 0 && (
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  {activeNotifications.length} alerta{activeNotifications.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 font-medium">
              Cruces en tiempo real sobre bandas de coherencia cuántica y pivotes estocásticos.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Audio toggle button */}
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playAlertSound('bull');
            }}
            title={soundEnabled ? 'Silenciar avisos sonoros' : 'Activar avisos sonoros'}
            className={`p-2 rounded-lg border text-xs sm:text-sm transition cursor-pointer ${
              soundEnabled
                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Toggle Levels Map */}
          <button
            type="button"
            onClick={() => {
              setShowLevelsDetail(!showLevelsDetail);
              if (!isExpanded) setIsExpanded(true);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold border transition cursor-pointer flex items-center gap-1.5 ${
              showLevelsDetail
                ? 'bg-slate-800 border-slate-700 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-200 hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4 text-cyan-400" />
            <span>Mapa de Niveles</span>
          </button>

          {/* Toggle Expand/Collapse */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
            title={isExpanded ? 'Contraer monitor' : 'Expandir monitor'}
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* If collapsed and no notifications, show compact summary strip */}
      {!isExpanded && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm font-mono bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 text-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              S1: <strong className="text-rose-400 font-bold tabular-nums">{formatCurrency(s1?.price || 0, currency)}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Pivote P: <strong className="text-cyan-400 font-bold tabular-nums">{formatCurrency(p?.price || 0, currency)}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              R1: <strong className="text-emerald-400 font-bold tabular-nums">{formatCurrency(r1?.price || 0, currency)}</strong>
            </span>
          </div>
          <button
            onClick={() => setIsExpanded(true)}
            className="text-xs sm:text-sm text-cyan-400 hover:text-cyan-300 font-bold cursor-pointer"
          >
            Ver Detalle Completo →
          </button>
        </div>
      )}

      {isExpanded && (
        <>
          {/* 2. Quick Mini-Bar of HQMM Key Levels with Live Price Pointer */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-mono">
              <div className="flex items-center gap-2">
                <span className="text-slate-300 font-medium">Cotización Actual:</span>
                <span className="text-white font-black text-base sm:text-lg tabular-nums">
                  {formatCurrency(currentPrice, currency)}
                </span>
              </div>

              {/* Status Pill */}
              <div className="flex items-center gap-2">
                {currentPrice >= (r1?.price || Infinity) ? (
                  <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-200 border border-emerald-500/40 flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" />
                    <span>SOBRE RESISTENCIA R1 (+{r1?.distancePercent}%)</span>
                  </span>
                ) : currentPrice <= (s1?.price || -Infinity) ? (
                  <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-rose-500/15 text-rose-200 border border-rose-500/40 flex items-center gap-1.5">
                    <TrendingDown className="h-3.5 w-3.5" />
                    <span>BAJO SOPORTE S1 ({s1?.distancePercent}%)</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-cyan-500/15 text-cyan-200 border border-cyan-500/30 flex items-center gap-1.5">
                    <Atom className="h-3.5 w-3.5" />
                    <span>COHERENCIA DENTRO DE BANDAS</span>
                  </span>
                )}
              </div>
            </div>

            {/* Visual Level Track Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
              {levels.map((lvl) => {
                const isSelected = lvl.isCrossed;
                const isTesting = lvl.proximityStatus === 'testing';
                const isRes = lvl.type === 'resistance';

                return (
                  <div
                    key={lvl.id}
                    onClick={() => onSelectLevel && onSelectLevel(lvl)}
                    className={`rounded-xl p-2.5 border text-xs font-mono transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? isRes
                          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-100'
                          : 'bg-rose-950/40 border-rose-500/50 text-rose-100'
                        : isTesting
                        ? 'bg-amber-950/30 border-amber-500/50 text-amber-100'
                        : 'bg-slate-900/80 border-slate-800 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="font-bold text-xs sm:text-sm px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 border border-slate-700/60">
                        {lvl.shortName}
                      </span>
                      <span
                        className={`text-[11px] sm:text-xs font-bold uppercase ${
                          isSelected
                            ? isRes
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                            : isTesting
                            ? 'text-amber-300'
                            : 'text-slate-300'
                        }`}
                      >
                        {isSelected ? (isRes ? 'Superado' : 'Perforado') : isTesting ? 'Testeando' : lvl.type}
                      </span>
                    </div>

                    <div className="text-base sm:text-lg font-black text-white mb-1 tabular-nums font-mono">
                      {formatCurrency(lvl.price, currency)}
                    </div>

                    <div className="flex items-center justify-between text-xs font-medium pt-1 border-t border-slate-800/60">
                      <span className="text-slate-300">Distancia:</span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          lvl.distancePercent > 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {lvl.distancePercent > 0 ? `+${lvl.distancePercent}%` : `${lvl.distancePercent}%`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Active Real-Time Notifications Cards */}
          {activeNotifications.length > 0 ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs sm:text-sm font-mono text-slate-300 px-0.5">
                <span className="flex items-center gap-1.5 font-bold text-slate-200">
                  <Bell className="h-4 w-4 text-cyan-400" />
                  <span>Notificaciones Visuales de Cruce Activas</span>
                </span>
                {activeNotifications.length > 1 && (
                  <button
                    onClick={handleDismissAll}
                    className="text-xs text-slate-300 hover:text-white underline cursor-pointer font-medium"
                  >
                    Descartar todas ({activeNotifications.length})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {activeNotifications.map((notif) => {
                  const isCritical = notif.severity === 'critical';
                  const isHigh = notif.severity === 'high';
                  const isBreakout = notif.type === 'breakout_resistance';
                  const isBreakdown = notif.type === 'breakdown_support';
                  const isTurtle = notif.type === 'turtle_breakout';

                  return (
                    <div
                      key={notif.id}
                      className={`relative rounded-xl p-3.5 border font-mono transition ${
                        isTurtle
                          ? 'bg-amber-950/25 border-amber-500/40 text-amber-100'
                          : isBreakout
                          ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-100'
                          : isBreakdown || isCritical
                          ? 'bg-rose-950/25 border-rose-500/40 text-rose-100'
                          : isHigh
                          ? 'bg-amber-950/25 border-amber-500/40 text-amber-100'
                          : 'bg-slate-900/90 border-slate-800 text-slate-100'
                      }`}
                    >
                      {/* Top row of card */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {isTurtle ? (
                            <span className="text-lg select-none shrink-0" role="img" aria-label="turtle">🐢</span>
                          ) : isBreakout ? (
                            <TrendingUp className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
                          ) : isBreakdown ? (
                            <TrendingDown className="h-4.5 w-4.5 text-rose-400 shrink-0" />
                          ) : isCritical ? (
                            <AlertTriangle className="h-4.5 w-4.5 text-rose-400 shrink-0" />
                          ) : (
                            <Atom className="h-4.5 w-4.5 text-cyan-400 shrink-0" />
                          )}
                          <span className="font-bold text-sm sm:text-base text-white">
                            {notif.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-slate-300 font-mono font-medium">
                            {notif.dateStr}
                          </span>
                          <button
                            onClick={() => handleDismiss(notif.id)}
                            className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                            title="Descartar notificación"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Message Body */}
                      <p className="text-xs sm:text-sm text-slate-200 mb-2.5 leading-relaxed font-medium">
                        {notif.message}
                      </p>

                      {/* Tactical Implication Tag */}
                      <div className="bg-slate-950/70 rounded-xl p-2.5 border border-slate-800/80">
                        <div className="flex items-center gap-1.5 text-cyan-300 font-bold text-xs sm:text-sm mb-1">
                          <Sparkles className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                          <span>Implicación Cuantitativa Táctica:</span>
                        </div>
                        <div className="text-slate-200 text-xs sm:text-sm leading-relaxed font-normal">
                          {notif.tacticalImplication}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/60 text-xs sm:text-sm">
                        <span className="text-slate-300 font-medium">
                          {notif.type === 'decoherence' ? (
                            <>Umbral Crítico: <strong className="text-white font-bold">S ≥ 0.85</strong></>
                          ) : notif.type === 'state_collapse' ? (
                            <>Probabilidad Cuántica: <strong className="text-white font-bold">{Math.round((notif.levelPrice <= 1 ? notif.levelPrice * 100 : notif.levelPrice))}%</strong></>
                          ) : (
                            <>Nivel: <strong className="text-white font-bold tabular-nums">{formatCurrency(notif.levelPrice, currency)}</strong></>
                          )}
                        </span>
                        {onScrollToChart && (
                          <button
                            onClick={onScrollToChart}
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer"
                          >
                            <span>Ver en Gráfica</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-slate-950/50 border border-slate-800/70 rounded-xl p-3 text-center flex items-center justify-center gap-2 text-xs sm:text-sm font-mono text-slate-300">
              <Info className="h-4 w-4 text-cyan-400 shrink-0" />
              <span>
                Bandas cuánticas equilibradas en <strong className="text-white">{symbol}</strong> ({formatCurrency(s1?.price || 0, currency)} - {formatCurrency(r1?.price || 0, currency)}).
              </span>
            </div>
          )}

          {/* 4. Detailed Levels Description Table (Toggled via "Mapa de Niveles") */}
          {showLevelsDetail && (
            <div className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-3.5 space-y-2.5 text-xs sm:text-sm font-mono">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-white flex items-center gap-2">
                  <Atom className="h-4 w-4 text-cyan-400" />
                  <span>Matriz de Niveles Cuánticos y Bandas de Dispersión (HQMM)</span>
                </h4>
                <button
                  onClick={() => setShowLevelsDetail(false)}
                  className="text-slate-300 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-300 font-semibold">
                      <th className="py-2 px-2.5">Código</th>
                      <th className="py-2 px-2.5">Nivel Cuántico</th>
                      <th className="py-2 px-2.5 text-right">Precio ({currency})</th>
                      <th className="py-2 px-2.5 text-right">Distancia</th>
                      <th className="py-2 px-2.5">Función Matemática</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs sm:text-sm">
                    {levels.map((lvl) => (
                      <tr key={lvl.id} className="hover:bg-slate-900/50">
                        <td className="py-2 px-2.5 font-bold text-cyan-300">{lvl.shortName}</td>
                        <td className="py-2 px-2.5 text-slate-100 font-medium">{lvl.name}</td>
                        <td className="py-2 px-2.5 font-black text-white text-right tabular-nums">{formatCurrency(lvl.price, currency)}</td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          <span
                            className={`font-bold ${
                              lvl.distancePercent > 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {lvl.distancePercent > 0 ? `+${lvl.distancePercent}%` : `${lvl.distancePercent}%`}
                          </span>
                        </td>
                        <td className="py-2 px-2.5 text-slate-300 text-xs font-normal">{lvl.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
