import React, { useState } from 'react';
import {
  Bell,
  X,
  TrendingUp,
  TrendingDown,
  Atom,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Filter,
  Volume2,
  VolumeX,
  ExternalLink,
} from 'lucide-react';
import { HQMMVisualNotification } from '../types';
import { formatCurrency } from '../lib/indicators';

interface HQMMNotificationsCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSymbol: string;
  currentNotifications: HQMMVisualNotification[];
  portfolioNotifications?: HQMMVisualNotification[];
  onSelectSymbol?: (symbol: string) => void;
}

export const HQMMNotificationsCenterModal: React.FC<HQMMNotificationsCenterModalProps> = ({
  isOpen,
  onClose,
  currentSymbol,
  currentNotifications,
  portfolioNotifications = [],
  onSelectSymbol,
}) => {
  const [filterScope, setFilterScope] = useState<'current' | 'all'>('current');
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'critical' | 'breakout' | 'other'>('all');
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  if (!isOpen) return null;

  const safeCurrent = Array.isArray(currentNotifications) ? currentNotifications : [];
  const safePortfolio = Array.isArray(portfolioNotifications) ? portfolioNotifications : [];
  const rawList = filterScope === 'current'
    ? safeCurrent
    : [...safeCurrent, ...safePortfolio.filter((p) => p.symbol !== currentSymbol)];

  // Deduplicate by ID
  const uniqueMap = new Map<string, HQMMVisualNotification>();
  rawList.forEach((item) => {
    uniqueMap.set(item.id, item);
  });
  const uniqueList: HQMMVisualNotification[] = Array.from(uniqueMap.values());

  const filteredNotifications = uniqueList
    .filter((n) => !dismissedIds.includes(n.id))
    .filter((n) => {
      if (filterSeverity === 'critical') return n.severity === 'critical';
      if (filterSeverity === 'breakout') return n.type === 'breakout_resistance' || n.type === 'breakdown_support';
      if (filterSeverity === 'other') return n.severity !== 'critical' && n.type !== 'breakout_resistance' && n.type !== 'breakdown_support';
      return true;
    });

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => [...prev, id]);
  };

  const handleDismissAll = () => {
    setDismissedIds(uniqueList.map((n) => n.id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/30 text-cyan-300">
              <Bell className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white font-mono">
                  Centro de Notificaciones Cuánticas (HQMM)
                </h3>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {filteredNotifications.length}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitor en tiempo real de cruces de soportes, resistencias y bandas cuánticas.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scope & Filter Toolbar */}
        <div className="p-3 border-b border-slate-800 bg-slate-900/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-1.5 bg-slate-950/70 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setFilterScope('current')}
              className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                filterScope === 'current'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Activo Actual ({currentSymbol})
            </button>
            <button
              onClick={() => setFilterScope('all')}
              className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                filterScope === 'all'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos / Cartera
            </button>
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setFilterSeverity('all')}
              className={`px-2 py-1 rounded-md text-[11px] transition cursor-pointer ${
                filterSeverity === 'all' ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => setFilterSeverity('critical')}
              className={`px-2 py-1 rounded-md text-[11px] transition cursor-pointer ${
                filterSeverity === 'critical' ? 'bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Críticas
            </button>
            <button
              onClick={() => setFilterSeverity('breakout')}
              className={`px-2 py-1 rounded-md text-[11px] transition cursor-pointer ${
                filterSeverity === 'breakout' ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rupturas R1/S1
            </button>
            <button
              onClick={() => setFilterSeverity('other')}
              className={`px-2 py-1 rounded-md text-[11px] transition cursor-pointer ${
                filterSeverity === 'other' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Entropía / Pivote
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1 divide-y divide-slate-800/40">
          {filteredNotifications.length > 0 ? (
            filteredNotifications.map((notif) => {
              const isBreakout = notif.type === 'breakout_resistance';
              const isBreakdown = notif.type === 'breakdown_support';
              const isCritical = notif.severity === 'critical';

              return (
                <div
                  key={notif.id}
                  className={`pt-2.5 first:pt-0 rounded-xl p-3 border font-mono transition ${
                    isBreakout
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-100'
                      : isBreakdown || isCritical
                      ? 'bg-rose-950/20 border-rose-500/30 text-rose-100'
                      : 'bg-slate-950/40 border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-white border border-slate-700">
                        {notif.symbol}
                      </span>

                      <div className="flex items-center gap-1 font-bold text-xs text-white">
                        {isBreakout ? (
                          <TrendingUp className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        ) : isBreakdown ? (
                          <TrendingDown className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        ) : isCritical ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        ) : (
                          <Atom className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        )}
                        <span>{notif.title}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">{notif.dateStr}</span>
                      <button
                        onClick={() => handleDismiss(notif.id)}
                        className="p-1 text-slate-500 hover:text-slate-300 rounded cursor-pointer"
                        title="Descartar"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-300 mb-2 leading-relaxed">
                    {notif.message}
                  </p>

                  <div className="bg-slate-950/70 rounded-lg p-2 border border-slate-800 text-[10px] flex items-center justify-between gap-2">
                    <div>
                      <span className="text-cyan-400 font-bold">Implicación: </span>
                      <span className="text-slate-300">{notif.tacticalImplication}</span>
                    </div>

                    {onSelectSymbol && notif.symbol !== currentSymbol && (
                      <button
                        onClick={() => {
                          onSelectSymbol(notif.symbol);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-bold text-[10px] shrink-0 cursor-pointer"
                      >
                        <span>Abrir {notif.symbol}</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-slate-400 flex flex-col items-center justify-center space-y-2">
              <ShieldCheck className="h-8 w-8 text-emerald-400" />
              <p className="text-xs font-mono">No hay notificaciones activas con los filtros seleccionados.</p>
              <p className="text-[11px] text-slate-500">
                Los activos monitoreados se encuentran cotizando dentro de sus rangos estocásticos de equilibrio.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs font-mono">
          {filteredNotifications.length > 0 ? (
            <button
              onClick={handleDismissAll}
              className="text-slate-400 hover:text-slate-200 underline cursor-pointer"
            >
              Descartar todas ({filteredNotifications.length})
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">Sistema en estado óptimo</span>
          )}

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
