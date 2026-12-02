import React from 'react';
import {
  Atom,
  Activity,
  Droplets,
  Cpu,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { StockQuote, HQMMKeyLevel } from '../types';
import {
  calculate30dVolatilityAlert,
  calculateCorwinSchultzSpread,
} from '../lib/indicators';
import { HQMMDetectionSummary } from '../lib/hqmmLevelsDetector';

interface DashboardRiskStripProps {
  quote: StockQuote;
  detectionSummary: HQMMDetectionSummary;
  onOpenTacticalSection: (targetId?: string) => void;
  onOpenNotificationsModal: () => void;
  onOpenVaeTab: () => void;
}

export const DashboardRiskStrip: React.FC<DashboardRiskStripProps> = ({
  quote,
  detectionSummary,
  onOpenTacticalSection,
  onOpenNotificationsModal,
  onOpenVaeTab,
}) => {
  const history = quote.history || [];

  const volSummary = React.useMemo(() => {
    if (history.length < 15) return null;
    return calculate30dVolatilityAlert(history, 1.35, 45);
  }, [history]);

  const spreadSummary = React.useMemo(() => {
    if (history.length < 3) return null;
    return calculateCorwinSchultzSpread(history, quote.currentPrice, 5.0);
  }, [history, quote.currentPrice]);

  const levels: HQMMKeyLevel[] = Array.isArray(detectionSummary?.levels)
    ? detectionSummary.levels
    : [];
  const r1 = levels.find((l) => l.shortName === 'R1');
  const s1 = levels.find((l) => l.shortName === 'S1');
  const isR1Crossed = r1 && quote.currentPrice >= r1.price;
  const isS1Crossed = s1 && quote.currentPrice <= s1.price;

  const alertsCount = detectionSummary?.notifications?.length || 0;
  const hasCritical =
    detectionSummary?.hasCriticalAlerts || Boolean(volSummary?.isCritical);
  const hasElevated = Boolean(volSummary?.isElevated) || alertsCount > 0;

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
        hasCritical
          ? 'bg-rose-950/25 border-rose-500/40'
          : hasElevated
          ? 'bg-slate-900/80 border-amber-500/30'
          : 'bg-slate-900/60 border-slate-800/80'
      }`}
    >
      {/* Left: 3 scannable real-time diagnostic signals */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono">
        {/* 1. HQMM Levels & Alerts */}
        <button
          type="button"
          onClick={() =>
            alertsCount > 0
              ? onOpenNotificationsModal()
              : onOpenTacticalSection('hqmm-visual-notifications-banner')
          }
          className="inline-flex items-center gap-2 text-left hover:text-white transition cursor-pointer group"
          title="Ver niveles cuánticos y alertas HQMM"
        >
          <Atom
            className={`h-4 w-4 shrink-0 ${
              isR1Crossed
                ? 'text-emerald-400'
                : isS1Crossed || detectionSummary.hasCriticalAlerts
                ? 'text-rose-400'
                : 'text-cyan-400'
            }`}
          />
          <span className="text-slate-400 font-medium">HQMM:</span>
          <span
            className={`font-semibold tabular-nums ${
              isR1Crossed
                ? 'text-emerald-300'
                : isS1Crossed || detectionSummary.hasCriticalAlerts
                ? 'text-rose-300'
                : 'text-slate-100 group-hover:text-cyan-300'
            }`}
          >
            {isR1Crossed
              ? `Ruptura R1 (+${r1?.distancePercent}%)`
              : isS1Crossed
              ? `Bajo S1 (${s1?.distancePercent}%)`
              : 'Bandas en equilibrio'}
          </span>
          {alertsCount > 0 && (
            <span className="text-slate-400 tabular-nums">
              · {alertsCount} alerta{alertsCount > 1 ? 's' : ''}
            </span>
          )}
        </button>

        <span className="hidden sm:inline text-slate-700" aria-hidden="true">
          |
        </span>

        {/* 2. 30D Realized Volatility */}
        {volSummary && (
          <>
            <button
              type="button"
              onClick={() => onOpenTacticalSection('volatility-risk-alert-card')}
              className="inline-flex items-center gap-2 text-left hover:text-white transition cursor-pointer group"
              title="Inspeccionar riesgo de volatilidad HV30"
            >
              {volSummary.isCritical ? (
                <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
              ) : volSummary.isElevated ? (
                <Activity className="h-4 w-4 text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              )}
              <span className="text-slate-400 font-medium">Vol 30D:</span>
              <span
                className={`font-semibold tabular-nums ${
                  volSummary.isCritical
                    ? 'text-rose-300'
                    : volSummary.isElevated
                    ? 'text-amber-300'
                    : 'text-slate-100 group-hover:text-cyan-300'
                }`}
              >
                {volSummary.current30dVol.toFixed(1)}%
              </span>
              <span className="text-slate-400 tabular-nums">
                ({volSummary.ratio.toFixed(2)}x{' '}
                {volSummary.isCritical
                  ? 'Shock'
                  : volSummary.isElevated
                  ? 'Elevada'
                  : 'Normal'}
                )
              </span>
            </button>

            <span className="hidden sm:inline text-slate-700" aria-hidden="true">
              |
            </span>
          </>
        )}

        {/* 3. Corwin-Schultz Spread */}
        {spreadSummary && (
          <>
            <button
              type="button"
              onClick={() => onOpenTacticalSection('seccion-corwin-schultz')}
              className="inline-flex items-center gap-2 text-left hover:text-white transition cursor-pointer group"
              title="Ver análisis de liquidez y spread implícito Corwin-Schultz"
            >
              <Droplets className="h-4 w-4 text-cyan-400 shrink-0" />
              <span className="text-slate-400 font-medium">Spread CS:</span>
              <span
                className={`font-semibold tabular-nums ${
                  spreadSummary.currentSpreadPct <= 0.2
                    ? 'text-emerald-300'
                    : spreadSummary.currentSpreadPct <= 0.4
                    ? 'text-cyan-300'
                    : 'text-amber-300'
                }`}
              >
                {spreadSummary.currentSpreadPct.toFixed(2)}%
              </span>
            </button>

            <span className="hidden md:inline text-slate-700" aria-hidden="true">
              |
            </span>
          </>
        )}

        {/* 4. Temporal VAE shortcut */}
        <button
          type="button"
          onClick={onOpenVaeTab}
          className="hidden md:inline-flex items-center gap-1.5 text-slate-300 hover:text-violet-300 transition cursor-pointer"
          title="Abrir espacio latente y cota ELBO del VAE Temporal"
        >
          <Cpu className="h-3.5 w-3.5 text-violet-400 shrink-0" />
          <span className="font-semibold">VAE Temporal</span>
        </button>
      </div>

      {/* Right: Direct navigation to Tactical & Risk workspace */}
      <button
        type="button"
        onClick={() => onOpenTacticalSection()}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
          hasCritical
            ? 'bg-rose-500/20 text-rose-200 border-rose-500/40 hover:bg-rose-500/30'
            : hasElevated
            ? 'bg-amber-500/15 text-amber-200 border-amber-500/35 hover:bg-amber-500/25'
            : 'bg-slate-800/80 text-slate-200 border-slate-700/80 hover:bg-slate-800 hover:text-cyan-300'
        }`}
      >
        <span>
          {hasCritical
            ? 'Revisar alertas críticas'
            : 'Abrir Táctica y Riesgo'}
        </span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
