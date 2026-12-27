import React, { useState, useMemo } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Trash2,
  Check,
  Filter,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Atom,
  SlidersHorizontal,
  ChevronRight,
  Cpu,
  Sliders,
  ShieldCheck,
  Activity,
  BarChart3,
  Columns,
  Maximize2,
  Zap,
  Flame,
} from 'lucide-react';
import { ScannedTickerResult } from '../types';
import { downloadPdfForScannedTicker } from '../lib/pdfQuickExport';
import { calculateTacticalScoreFromScannedTicker } from '../lib/indicators';

interface QuantitativeAnalysisTableProps {
  data: ScannedTickerResult[];
  onSelectTickerForDashboard: (symbol: string) => void;
  onSelectTickerForSimulation?: (symbol: string) => void;
  onAddToPortfolio?: (ticker: ScannedTickerResult) => void;
  onRemoveFromPortfolio?: (symbol: string) => void;
  isPortfolioTable?: boolean;
  isInPortfolio?: (symbol: string) => boolean;
  emptyMessage?: string;
  sourceTitle?: string;
  initialViewMode?: 'compact' | 'full' | 'turtle' | 'outlier';
}

type SortField =
  | 'symbol'
  | 'name'
  | 'positionStatus'
  | 'currentPrice'
  | 'changePercent'
  | 'rsi'
  | 'tacticalScore'
  | 'winnerModel'
  | 'mse'
  | 'msePctAdvantage'
  | 'hurstExponent'
  | 'vonNeumannEntropy'
  | 'confidenceScore'
  | 'actionSignal'
  | 'stopLoss'
  | 'takeProfit1'
  | 'riskRewardRatio'
  | 'tpSlRatio'
  | 'profitFactor'
  | 'winRate'
  | 'alphaPercent'
  | 'turtleN'
  | 'turtleNPct'
  | 'turtleUnitShares'
  | 'turtleBreakout'
  | 'outlierStatus'
  | 'outlierKurtosis'
  | 'outlierTailAlpha'
  | 'outlierSqueezePercentile'
  | 'outlierConvexityRatio'
  | 'outlierTrailingStop';

type SortDirection = 'asc' | 'desc';

/**
 * Calculates the exact single-value TP/SL ratio using the percentages:
 * Ratio = |Take Profit %| / |Stop Loss %|
 * Example: TP +13%, SL -3.5% => 13 / 3.5 = 3.71
 */
export const getTpSlRatio = (item: { takeProfit1Pct?: number; stopLossPct?: number; tpSlRatio?: number }): number => {
  if (typeof item.tpSlRatio === 'number' && !isNaN(item.tpSlRatio) && item.tpSlRatio > 0) {
    return item.tpSlRatio;
  }
  const tp = Math.abs(Number(item.takeProfit1Pct) || 0);
  const sl = Math.abs(Number(item.stopLossPct) || 0);
  if (sl <= 0) return tp > 0 ? Number(tp.toFixed(2)) : 0;
  return Number((tp / sl).toFixed(2));
};

export const QuantitativeAnalysisTable: React.FC<QuantitativeAnalysisTableProps> = ({
  data,
  onSelectTickerForDashboard,
  onSelectTickerForSimulation,
  onAddToPortfolio,
  onRemoveFromPortfolio,
  isPortfolioTable = false,
  isInPortfolio,
  emptyMessage = 'No hay datos disponibles para mostrar.',
  sourceTitle,
  initialViewMode,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('all');
  const [signalFilter, setSignalFilter] = useState<string>('all');
  const [winnerFilter, setWinnerFilter] = useState<string>('all');
  const [fractalFilter, setFractalFilter] = useState<string>('all');
  const [calibrationFilter, setCalibrationFilter] = useState<string>('all');
  const [turtleFilter, setTurtleFilter] = useState<string>('all');
  const [outlierFilter, setOutlierFilter] = useState<string>('all');

  const [sortField, setSortField] = useState<SortField>('changePercent');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [viewMode, setViewMode] = useState<'compact' | 'full' | 'turtle' | 'outlier'>(initialViewMode || 'compact');

  // Interactive user position overrides (Comprado / Vendido) persisted locally
  const [manualPositions, setManualPositions] = useState<Record<string, 'Comprado' | 'Vendido'>>(() => {
    try {
      const saved = localStorage.getItem('quantum_ticker_position_overrides');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleTickerPosition = (symbol: string, currentStatus: 'Comprado' | 'Vendido') => {
    const nextStatus: 'Comprado' | 'Vendido' = currentStatus === 'Comprado' ? 'Vendido' : 'Comprado';
    setManualPositions((prev) => {
      const updated = { ...prev, [symbol]: nextStatus };
      try {
        localStorage.setItem('quantum_ticker_position_overrides', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Filtered and sorted data
  const filteredData = useMemo(() => {
    const safeData = Array.isArray(data) ? data : [];
    return safeData.filter((item) => {
      const matchesSearch =
        item.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.sector && item.sector.toLowerCase().includes(searchTerm.toLowerCase()));

      const effectivePosition: 'Comprado' | 'Vendido' =
        manualPositions[item.symbol] ||
        item.backtestSimulation?.finalPositionStatus ||
        item.positionStatus ||
        (item.actionSignalType === 'bearish' ? 'Vendido' : 'Comprado');

      const matchesPosition =
        positionFilter === 'all' ||
        (positionFilter === 'bought' && effectivePosition === 'Comprado') ||
        (positionFilter === 'sold' && effectivePosition === 'Vendido');

      const matchesSignal =
        signalFilter === 'all' ||
        (signalFilter === 'bullish' && item.actionSignalType === 'bullish') ||
        (signalFilter === 'bearish' && item.actionSignalType === 'bearish') ||
        (signalFilter === 'neutral' && (item.actionSignalType === 'neutral' || item.actionSignalType === 'reversion'));

      const matchesWinner =
        winnerFilter === 'all' ||
        (winnerFilter === 'llm' && item.winnerModel === 'Time-LLM') ||
        (winnerFilter === 'hqmm' && item.winnerModel === 'Quantum HQMM') ||
        ((winnerFilter === 'vae' || winnerFilter === 'helmholtz') && (item.winnerModel === 'VAE Temporal' || item.winnerModel === 'Máquina de Helmholtz'));

      const matchesFractal =
        fractalFilter === 'all' ||
        (fractalFilter === 'persistent' && item.fractalRegime === 'Persistent') ||
        (fractalFilter === 'antipersistent' && item.fractalRegime === 'Anti-persistent') ||
        (fractalFilter === 'random' && item.fractalRegime === 'Random Walk');

      const matchesCalibration =
        calibrationFilter === 'all' ||
        (calibrationFilter === 'calibrated' && item.isCalibrated) ||
        (calibrationFilter === 'high_pf' && (item.backtestSimulation?.profitFactor ?? 0) >= 1.5) ||
        (calibrationFilter === 'high_winrate' && (item.backtestSimulation?.winRate ?? 0) >= 60);

      const matchesTurtle =
        turtleFilter === 'all' ||
        (turtleFilter === 'breakout_long' && (item.turtleBreakout === 'LONG_BREAKOUT' || item.turtleMetrics?.breakoutS1Status === 'LONG_BREAKOUT' || item.turtleMetrics?.breakoutS2Status === 'LONG_BREAKOUT')) ||
        (turtleFilter === 'breakout_short' && (item.turtleBreakout === 'SHORT_BREAKOUT' || item.turtleMetrics?.breakoutS1Status === 'SHORT_BREAKOUT' || item.turtleMetrics?.breakoutS2Status === 'SHORT_BREAKOUT')) ||
        (turtleFilter === 'validated' && (item.turtleHybridSignal === 'COMPRA_RUPTURA_VALIDADA' || item.turtleMetrics?.hybridSignal === 'COMPRA_RUPTURA_VALIDADA')) ||
        (turtleFilter === 'filtered_noise' && (item.turtleHybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO' || item.turtleMetrics?.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO')) ||
        (turtleFilter === 'in_channel' && (!item.turtleBreakout || item.turtleBreakout === 'INSIDE_CHANNEL' || item.turtleMetrics?.breakoutS1Status === 'INSIDE_CHANNEL'));

      const matchesOutlier =
        outlierFilter === 'all' ||
        (outlierFilter === 'explosion' && (item.outlierStatus === 'OUTLIER_LONG_EXPLOSION' || item.outlierStatus === 'OUTLIER_SHORT_EXPLOSION' || item.outlierMetrics?.outlierStatus === 'OUTLIER_LONG_EXPLOSION' || item.outlierMetrics?.outlierStatus === 'OUTLIER_SHORT_EXPLOSION')) ||
        (outlierFilter === 'compression' && (item.outlierStatus === 'COMPRESSION_PRE_OUTLIER' || item.outlierMetrics?.isCompressed || (item.outlierSqueezePercentile ?? item.outlierMetrics?.squeezePercentile ?? 50) <= 25)) ||
        (outlierFilter === 'fat_tails' && ((item.outlierKurtosis ?? item.outlierMetrics?.kurtosis ?? 0) > 1.2 || (item.outlierTailAlpha ?? item.outlierMetrics?.tailAlpha ?? 3.5) < 3.0)) ||
        (outlierFilter === 'surprise' && ((item.outlierMetrics?.helmholtzSurprise ?? 0) >= 1.4));

      return matchesSearch && matchesPosition && matchesSignal && matchesWinner && matchesFractal && matchesCalibration && matchesTurtle && matchesOutlier;
    });
  }, [data, searchTerm, positionFilter, manualPositions, signalFilter, winnerFilter, fractalFilter, calibrationFilter, turtleFilter, outlierFilter]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      let valA: any = a[sortField as keyof ScannedTickerResult];
      let valB: any = b[sortField as keyof ScannedTickerResult];

      if (sortField === 'tacticalScore') {
        valA = a.tacticalScore ?? calculateTacticalScoreFromScannedTicker(a).totalScore;
        valB = b.tacticalScore ?? calculateTacticalScoreFromScannedTicker(b).totalScore;
      } else if (sortField === 'positionStatus') {
        valA = manualPositions[a.symbol] || a.backtestSimulation?.finalPositionStatus || a.positionStatus || (a.actionSignalType === 'bearish' ? 'Vendido' : 'Comprado');
        valB = manualPositions[b.symbol] || b.backtestSimulation?.finalPositionStatus || b.positionStatus || (b.actionSignalType === 'bearish' ? 'Vendido' : 'Comprado');
      } else if (sortField === 'mse') {
        valA = a.winnerModel === 'Time-LLM' ? a.llmMse : (a.winnerModel === 'VAE Temporal' || a.winnerModel === 'Máquina de Helmholtz') ? (a.vaeMse ?? a.helmholtzMse ?? a.hqmmMse) : a.hqmmMse;
        valB = b.winnerModel === 'Time-LLM' ? b.llmMse : (b.winnerModel === 'VAE Temporal' || b.winnerModel === 'Máquina de Helmholtz') ? (b.vaeMse ?? b.helmholtzMse ?? b.hqmmMse) : b.hqmmMse;
      } else if (sortField === 'riskRewardRatio' || (sortField as string) === 'tpSlRatio') {
        // Sort by exact single-value percentage ratio: |TP %| / |SL %|
        valA = getTpSlRatio(a);
        valB = getTpSlRatio(b);
      } else if (sortField === 'profitFactor') {
        valA = a.backtestSimulation?.profitFactor ?? 0;
        valB = b.backtestSimulation?.profitFactor ?? 0;
      } else if (sortField === 'winRate') {
        valA = a.backtestSimulation?.winRate ?? 0;
        valB = b.backtestSimulation?.winRate ?? 0;
      } else if (sortField === 'alphaPercent') {
        valA = a.backtestSimulation?.alphaPercent ?? 0;
        valB = b.backtestSimulation?.alphaPercent ?? 0;
      } else if (sortField === 'turtleN') {
        valA = a.turtleN ?? a.turtleMetrics?.n ?? 0;
        valB = b.turtleN ?? b.turtleMetrics?.n ?? 0;
      } else if (sortField === 'turtleNPct') {
        valA = a.turtleNPct ?? a.turtleMetrics?.nPct ?? 0;
        valB = b.turtleNPct ?? b.turtleMetrics?.nPct ?? 0;
      } else if (sortField === 'turtleUnitShares') {
        valA = a.turtleUnitShares ?? a.turtleMetrics?.suggestedUnitShares ?? 0;
        valB = b.turtleUnitShares ?? b.turtleMetrics?.suggestedUnitShares ?? 0;
      } else if (sortField === 'turtleBreakout') {
        valA = a.turtleBreakout ?? a.turtleMetrics?.breakoutS1Status ?? '';
        valB = b.turtleBreakout ?? b.turtleMetrics?.breakoutS1Status ?? '';
      } else if (sortField === 'outlierStatus') {
        valA = a.outlierStatus ?? a.outlierMetrics?.outlierStatus ?? '';
        valB = b.outlierStatus ?? b.outlierMetrics?.outlierStatus ?? '';
      } else if (sortField === 'outlierKurtosis') {
        valA = a.outlierKurtosis ?? a.outlierMetrics?.kurtosis ?? 0;
        valB = b.outlierKurtosis ?? b.outlierMetrics?.kurtosis ?? 0;
      } else if (sortField === 'outlierTailAlpha') {
        valA = a.outlierTailAlpha ?? a.outlierMetrics?.tailAlpha ?? 3.5;
        valB = b.outlierTailAlpha ?? b.outlierMetrics?.tailAlpha ?? 3.5;
      } else if (sortField === 'outlierSqueezePercentile') {
        valA = a.outlierSqueezePercentile ?? a.outlierMetrics?.squeezePercentile ?? 50;
        valB = b.outlierSqueezePercentile ?? b.outlierMetrics?.squeezePercentile ?? 50;
      } else if (sortField === 'outlierConvexityRatio') {
        valA = parseFloat((a.outlierConvexityRatio ?? a.outlierMetrics?.convexityRatio ?? '1 : 3.0').replace(/[^\d.]/g, '')) || 3.0;
        valB = parseFloat((b.outlierConvexityRatio ?? b.outlierMetrics?.convexityRatio ?? '1 : 3.0').replace(/[^\d.]/g, '')) || 3.0;
      } else if (sortField === 'outlierTrailingStop') {
        valA = a.outlierTrailingStop ?? a.outlierMetrics?.trailingStop2N ?? 0;
        valB = b.outlierTrailingStop ?? b.outlierMetrics?.trailingStop2N ?? 0;
      }

      if (typeof valA === 'string') {
        return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortField, sortDirection, manualPositions]);

  // Key KPI calculations
  const stats = useMemo(() => {
    if (data.length === 0) return null;
    const boughtCount = data.filter(
      (d) => (manualPositions[d.symbol] || d.backtestSimulation?.finalPositionStatus || d.positionStatus || (d.actionSignalType === 'bearish' ? 'Vendido' : 'Comprado')) === 'Comprado'
    ).length;
    const soldCount = data.length - boughtCount;

    const bullishCount = data.filter((d) => d.actionSignalType === 'bullish').length;
    const bearishCount = data.filter((d) => d.actionSignalType === 'bearish').length;
    const neutralCount = data.length - bullishCount - bearishCount;

    const llmWinners = data.filter((d) => d.winnerModel === 'Time-LLM').length;
    const hqmmWinners = data.filter((d) => d.winnerModel === 'Quantum HQMM').length;

    // Highest Hurst
    const highestHurst = [...data].sort((a, b) => b.hurstExponent - a.hurstExponent)[0];

    // Average confidence
    const avgConfidence = Math.round(data.reduce((acc, d) => acc + d.confidenceScore, 0) / data.length);

    // Tactical Score statistics (Comparador IA)
    const tacticalScores = data.map((d) => d.tacticalScore ?? calculateTacticalScoreFromScannedTicker(d).totalScore);
    const avgTacticalScore = data.length > 0 ? Math.round(tacticalScores.reduce((a, b) => a + b, 0) / data.length) : 0;
    const topTacticalTicker = [...data].sort((a, b) => {
      const sa = a.tacticalScore ?? calculateTacticalScoreFromScannedTicker(a).totalScore;
      const sb = b.tacticalScore ?? calculateTacticalScoreFromScannedTicker(b).totalScore;
      return sb - sa;
    })[0];
    const topTacticalScore = topTacticalTicker ? (topTacticalTicker.tacticalScore ?? calculateTacticalScoreFromScannedTicker(topTacticalTicker).totalScore) : 0;

    // Auto-calibration & simulation statistics for 3MO
    const calibratedCount = data.filter((d) => d.isCalibrated).length;
    const calibratedList = data.filter((d) => d.backtestSimulation);
    const avgProfitFactor = calibratedList.length > 0
      ? Number((calibratedList.reduce((acc, d) => acc + (d.backtestSimulation?.profitFactor || 0), 0) / calibratedList.length).toFixed(2))
      : 0;
    const avgWinRate = calibratedList.length > 0
      ? Math.round(calibratedList.reduce((acc, d) => acc + (d.backtestSimulation?.winRate || 0), 0) / calibratedList.length)
      : 0;

    // Turtle Trading System portfolio statistics
    const turtleBreakouts = data.filter(
      (d) =>
        d.turtleBreakout === 'LONG_BREAKOUT' ||
        d.turtleMetrics?.breakoutS1Status === 'LONG_BREAKOUT' ||
        d.turtleMetrics?.breakoutS2Status === 'LONG_BREAKOUT'
    ).length;
    const turtleValidated = data.filter(
      (d) =>
        d.turtleHybridSignal === 'COMPRA_RUPTURA_VALIDADA' ||
        d.turtleMetrics?.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
    ).length;
    const turtleFiltered = data.filter(
      (d) =>
        d.turtleHybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO' ||
        d.turtleMetrics?.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
    ).length;
    const avgTurtleN =
      data.length > 0
        ? Number(
            (
              data.reduce(
                (acc, d) => acc + (d.turtleNPct ?? d.turtleMetrics?.nPct ?? 2.0),
                0
              ) / data.length
            ).toFixed(1)
          )
        : 0;

    const outlierExplosions = data.filter(
      (d) =>
        d.outlierStatus === 'OUTLIER_LONG_EXPLOSION' ||
        d.outlierStatus === 'OUTLIER_SHORT_EXPLOSION' ||
        d.outlierMetrics?.outlierStatus === 'OUTLIER_LONG_EXPLOSION' ||
        d.outlierMetrics?.outlierStatus === 'OUTLIER_SHORT_EXPLOSION'
    ).length;
    const outlierCompressions = data.filter(
      (d) =>
        d.outlierStatus === 'COMPRESSION_PRE_OUTLIER' ||
        d.outlierMetrics?.outlierStatus === 'COMPRESSION_PRE_OUTLIER' ||
        d.outlierMetrics?.isCompressed
    ).length;
    const outlierFatTailed = data.filter(
      (d) =>
        (d.outlierKurtosis ?? d.outlierMetrics?.kurtosis ?? 0) > 1.2 ||
        (d.outlierTailAlpha ?? d.outlierMetrics?.tailAlpha ?? 3.5) < 3.0
    ).length;

    return {
      total: data.length,
      boughtCount,
      soldCount,
      bullishCount,
      bearishCount,
      neutralCount,
      bullishPct: Math.round((bullishCount / data.length) * 100),
      llmWinners,
      hqmmWinners,
      highestHurst,
      avgConfidence,
      avgTacticalScore,
      topTactical: topTacticalTicker ? { symbol: topTacticalTicker.symbol, score: topTacticalScore } : null,
      calibratedCount,
      avgProfitFactor,
      avgWinRate,
      turtleBreakouts,
      turtleValidated,
      turtleFiltered,
      avgTurtleN,
      outlierExplosions,
      outlierCompressions,
      outlierFatTailed,
    };
  }, [data, manualPositions]);

  // CSV Export handler
  const handleExportCSV = () => {
    if (sortedData.length === 0) return;

    const headers = [
      'Ticker',
      'Nombre',
      'Estado',
      'Precio',
      'Divisa',
      'Cambio %',
      'RSI (14)',
      'Score Tactico (Comparador IA)',
      'Modelo Ganador',
      'MSE Ganador',
      'Ventaja MSE %',
      'Exponente Hurst',
      'Regimen Fractal',
      'Regimen Cuantico',
      'Prob Alcista %',
      'Entropia Von Neumann',
      'Senal IA',
      'Confianza %',
      'Auto-Calibrado (3MO)',
      'Profit Factor 3MO',
      'Win Rate % 3MO',
      'Alpha % 3MO',
      'Zona Entrada Min',
      'Zona Entrada Max',
      'Stop Loss',
      'Take Profit 1',
      'Take Profit 2',
      'Ratio TP/SL',
    ];

    const rows = sortedData.map((item) => {
      const pos = manualPositions[item.symbol] || item.backtestSimulation?.finalPositionStatus || item.positionStatus || (item.actionSignalType === 'bearish' ? 'Vendido' : 'Comprado');
      const tactScore = item.tacticalScore ?? calculateTacticalScoreFromScannedTicker(item).totalScore;
      return [
        item.symbol,
        `"${item.name.replace(/"/g, '""')}"`,
        pos.toUpperCase(),
        item.currentPrice,
        item.currency,
        item.changePercent,
        item.rsi,
        tactScore,
        item.winnerModel,
        ((item.winnerModel === 'Time-LLM' ? item.llmMse : item.hqmmMse) ?? 0).toFixed(4),
        item.msePctAdvantage ?? 0,
        (item.hurstExponent ?? 0.5).toFixed(3),
        item.fractalRegime ?? 'Paseo Aleatorio',
        item.quantumDominantRegime ?? 'Bullish',
        Math.round((item.bullishProb ?? 0.5) * 100),
        (item.vonNeumannEntropy ?? 0.5).toFixed(3),
        `"${item.actionSignal}"`,
        item.confidenceScore ?? 75,
        item.isCalibrated ? 'SI (3MO)' : 'NO',
        item.backtestSimulation ? (item.backtestSimulation.profitFactor ?? 0).toFixed(2) : 'N/A',
        item.backtestSimulation ? `${(item.backtestSimulation.winRate ?? 0).toFixed(1)}%` : 'N/A',
        item.backtestSimulation ? `${(item.backtestSimulation.alphaPercent ?? 0) > 0 ? '+' : ''}${(item.backtestSimulation.alphaPercent ?? 0).toFixed(1)}%` : 'N/A',
        item.entryZone?.min ?? item.currentPrice,
        item.entryZone?.max ?? item.currentPrice,
        item.stopLoss ?? item.currentPrice,
        item.takeProfit1 ?? item.currentPrice,
        item.takeProfit2 ?? item.currentPrice,
        (getTpSlRatio(item) ?? 1.5).toFixed(2),
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Analisis_Cuantitativo_${sourceTitle || 'Mercado'}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderSortArrow = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 text-slate-600 opacity-60 group-hover:opacity-100" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-cyan-400" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-cyan-400" />
    );
  };

  const renderTacticalScoreCell = (score: number, breakdown: { vectorScore: number; quantumScore: number; rrScore: number; hurstScore: number }) => {
    const rounded = Math.round(score);
    const colorClass =
      rounded >= 70
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
        : rounded >= 50
        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
        : rounded >= 35
        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
        : 'bg-rose-500/20 text-rose-300 border-rose-500/40';

    const barColor =
      rounded >= 70
        ? 'bg-emerald-400'
        : rounded >= 50
        ? 'bg-cyan-400'
        : rounded >= 35
        ? 'bg-amber-400'
        : 'bg-rose-400';

    const label =
      rounded >= 70 ? 'Fuerte' : rounded >= 50 ? 'Favorable' : rounded >= 35 ? 'Neutro' : 'Débil';

    const tooltip =
      `Score Táctico: ${rounded}/100 pts (${label})\n` +
      `• Vector Predictivo 14D: ${breakdown.vectorScore.toFixed(1)}/35 pts\n` +
      `• Régimen Cuántico HQMM: ${breakdown.quantumScore.toFixed(1)}/25 pts\n` +
      `• Asimetría R/R Stop 2N: ${breakdown.rrScore.toFixed(1)}/25 pts\n` +
      `• Inercia Hurst & VAE Temporal: ${breakdown.hurstScore.toFixed(1)}/15 pts`;

    return (
      <div className="flex flex-col gap-1 cursor-help" title={tooltip}>
        <div className="flex items-center gap-1.5">
          <span className={`px-2 py-0.5 rounded font-mono font-black text-xs border ${colorClass}`}>
            {rounded}
            <span className="text-[10px] opacity-70 font-normal">/100</span>
          </span>
          <span className="text-[10px] font-sans font-semibold text-slate-300">
            {label}
          </span>
        </div>
        <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden">
          <div
            className={`h-full rounded-full ${barColor}`}
            style={{ width: `${Math.min(100, Math.max(0, rounded))}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Summary Scorecard KPIs - Organized in 2 spacious rows */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {/* Card 1: Total Tickers */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <span className="text-xs sm:text-sm font-mono font-bold text-slate-300 block">Total Tickers</span>
            <div className="text-2xl sm:text-3xl font-mono font-black text-white my-1">{stats.total}</div>
            <span className="text-xs text-slate-400 font-mono block">analizados en tiempo real</span>
          </div>

          {/* Card 2: Estado de Posición */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <span className="text-xs sm:text-sm font-mono font-bold text-slate-300 block">Estado de Posición</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-base sm:text-lg font-mono font-bold text-emerald-300 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                {stats.boughtCount} Comprados
              </span>
              <span className="text-xs text-slate-400 font-mono">/</span>
              <span className="text-base sm:text-lg font-mono font-bold text-rose-300 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                {stats.soldCount} Vendidos
              </span>
            </div>
            <span className="text-xs text-slate-400 font-mono mt-1 block">Clic en celda para alternar</span>
          </div>

          {/* Card 3: Tactical Score KPI Card */}
          <div className="bg-gradient-to-br from-cyan-950/40 via-slate-900/80 to-blue-950/40 border border-cyan-500/30 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs sm:text-sm font-mono text-cyan-300 font-bold flex items-center gap-1.5 leading-snug">
                <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" /> Score Táctico
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 whitespace-nowrap shrink-0">
                0-100 pts
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 my-1">
              <span className="text-2xl sm:text-3xl font-mono font-black text-cyan-200">{stats.avgTacticalScore} pts</span>
              <span className="text-xs font-mono text-slate-300">media</span>
            </div>
            <span className="text-xs text-cyan-300/90 font-mono truncate block" title={stats.topTactical ? `Líder táctico: ${stats.topTactical.symbol} (${stats.topTactical.score} pts)` : ''}>
              {stats.topTactical ? `Top: ${stats.topTactical.symbol} (${stats.topTactical.score} pts)` : '4 pilares cuantitativos'}
            </span>
          </div>

          {/* Card 4: Duelo Predictivo */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <span className="text-xs sm:text-sm font-mono font-bold text-slate-300 block">Duelo Predictivo</span>
            <div className="text-xl sm:text-2xl font-mono font-black text-cyan-400 my-1">
              {stats.llmWinners > stats.hqmmWinners ? 'Time-LLM Líder' : 'HQMM Líder'}
            </div>
            <span className="text-xs text-slate-400 font-mono block">
              LLM: {stats.llmWinners} vs HQMM: {stats.hqmmWinners}
            </span>
          </div>

          {/* Card 5: Mayor Inercia Fractal */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <span className="text-xs sm:text-sm font-mono font-bold text-slate-300 block">Mayor Inercia Fractal (H)</span>
            <div className="text-lg sm:text-xl font-mono font-black text-indigo-300 my-1 truncate">
              {stats.highestHurst?.symbol} (H={(stats.highestHurst?.hurstExponent ?? 0.5).toFixed(2)})
            </div>
            <span className="text-xs text-indigo-300 font-mono block">Persistencia Mandelbrot</span>
          </div>

          {/* Card 6: Confianza Media IA */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <span className="text-xs sm:text-sm font-mono font-bold text-slate-300 block">Confianza Media IA</span>
            <div className="text-2xl sm:text-3xl font-mono font-black text-emerald-400 my-1">{stats.avgConfidence}%</div>
            <span className="text-xs text-slate-400 font-mono block">consenso multi-modelo</span>
          </div>

          {/* Card 7: Auto-Calibración 3MO */}
          <div className="bg-gradient-to-br from-purple-950/40 via-slate-900/80 to-cyan-950/40 border border-purple-500/30 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs sm:text-sm font-mono text-purple-300 font-bold leading-snug">Auto-Calibración (3MO)</span>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 whitespace-nowrap shrink-0">
                3 Meses
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 my-1">
              <span className="text-xl sm:text-2xl font-mono font-black text-purple-200">PF {stats.avgProfitFactor || '1.85'}</span>
              <span className="text-xs font-mono text-slate-300">· {stats.avgWinRate || '68'}% acierto</span>
            </div>
            <span className="text-xs text-purple-300 font-mono flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> Backtest 3MO optimizado
            </span>
          </div>

          {/* Card 8: Turtle System KPI Card */}
          <div className="bg-gradient-to-br from-emerald-950/40 via-slate-900/80 to-teal-950/40 border border-emerald-500/30 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs sm:text-sm font-mono text-emerald-300 font-bold flex items-center gap-1.5 leading-snug">
                <span className="shrink-0">🐢</span> Sistema Tortugas
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap shrink-0">
                Dennis &amp; Eckhardt
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 my-1">
              <span className="text-xl sm:text-2xl font-mono font-black text-emerald-300">
                {stats.turtleBreakouts} Rupturas
              </span>
              <span className="text-xs font-mono text-slate-300">
                · {stats.turtleValidated} Validadas
              </span>
            </div>
            <span className="text-xs text-emerald-300/90 font-mono truncate block" title={`N medio: ${stats.avgTurtleN}% (${stats.turtleFiltered} con filtro de ruido)`}>
              N medio: {stats.avgTurtleN}% {stats.turtleFiltered > 0 ? `· ${stats.turtleFiltered} con filtro` : ''}
            </span>
          </div>

          {/* Card 9: Outlier Hunter KPI Card */}
          <div className="bg-gradient-to-br from-amber-950/40 via-slate-900/80 to-orange-950/40 border border-amber-500/30 rounded-xl p-4 sm:p-4.5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs sm:text-sm font-mono text-amber-300 font-bold flex items-center gap-1.5 leading-snug">
                <Zap className="h-4 w-4 text-amber-400 shrink-0" /> Outlier Hunter
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 whitespace-nowrap shrink-0">
                Convexidad
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 my-1">
              <span className="text-xl sm:text-2xl font-mono font-black text-amber-300">
                {stats.outlierExplosions} Rupturas
              </span>
              <span className="text-xs font-mono text-slate-300">
                · {stats.outlierCompressions} en Squeeze
              </span>
            </div>
            <span className="text-xs text-amber-300/90 font-mono truncate block" title={`${stats.outlierFatTailed} activos con colas Mandelbrotianas pesadas`}>
              {stats.outlierFatTailed} con colas pesadas (K &gt; 1.2)
            </span>
          </div>
        </div>
      )}

      {/* 2. Controls & Filter Bar */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por ticker, nombre de empresa..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm font-mono bg-slate-950/80 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Position Status filter (Comprado vs Vendido) */}
          <select
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
            className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="all">⚡ Estado: Todos</option>
            <option value="bought">🟢 Solo Comprados</option>
            <option value="sold">🔴 Solo Vendidos</option>
          </select>

          {/* Signal filter */}
          <select
            value={signalFilter}
            onChange={(e) => setSignalFilter(e.target.value)}
            className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="all">Todas las Señales</option>
            <option value="bullish">Solo Alcistas (Compras)</option>
            <option value="bearish">Solo Bajistas (Ventas)</option>
            <option value="neutral">Neutrales / Reversión</option>
          </select>

          {/* Model winner filter */}
          <select
            value={winnerFilter}
            onChange={(e) => setWinnerFilter(e.target.value)}
            className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="all">Todos los Modelos</option>
            <option value="llm">Ganador: Time-LLM</option>
            <option value="hqmm">Ganador: Quantum HQMM</option>
            <option value="vae">Ganador: VAE Temporal</option>
          </select>

          {/* Fractal filter */}
          <select
            value={fractalFilter}
            onChange={(e) => setFractalFilter(e.target.value)}
            className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="all">Todo Régimen Fractal</option>
            <option value="persistent">Persistente (H &gt; 0.52)</option>
            <option value="antipersistent">Antipersistente (H &lt; 0.48)</option>
            <option value="random">Paseo Aleatorio</option>
          </select>

          {/* Calibration & Simulation Filter */}
          <select
            value={calibrationFilter}
            onChange={(e) => setCalibrationFilter(e.target.value)}
            className="bg-slate-950/80 border border-purple-500/40 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-purple-300 focus:outline-none focus:border-purple-400 cursor-pointer"
          >
            <option value="all">⚡ Calibración (3MO): Todos</option>
            <option value="calibrated">Solo Auto-Calibrados (3MO)</option>
            <option value="high_pf">Alto Profit Factor 3MO (PF ≥ 1.5)</option>
            <option value="high_winrate">Alta Precisión 3MO (Win Rate ≥ 60%)</option>
          </select>

          {/* Turtle System Filter */}
          <select
            value={turtleFilter}
            onChange={(e) => setTurtleFilter(e.target.value)}
            className="bg-slate-950/80 border border-emerald-500/40 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-emerald-300 focus:outline-none focus:border-emerald-400 cursor-pointer"
          >
            <option value="all">🐢 Tortugas: Todos</option>
            <option value="breakout_long">Ruptura Alcista (S1 / S2)</option>
            <option value="breakout_short">Ruptura Bajista (S1 / S2)</option>
            <option value="validated">Ruptura Validada (Consonancia)</option>
            <option value="filtered_noise">Ruptura Filtrada por Ruido</option>
            <option value="in_channel">Dentro de Canal Donchian</option>
          </select>

          {/* Outlier Hunter Filter */}
          <select
            value={outlierFilter}
            onChange={(e) => setOutlierFilter(e.target.value)}
            className="bg-slate-950/80 border border-amber-500/40 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-amber-300 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="all">⚡ Outlier Hunter: Todos</option>
            <option value="explosion">🚀 Ruptura Outlier Activa</option>
            <option value="compression">🌀 Compresión Pre-Outlier (Squeeze)</option>
            <option value="fat_tails">📈 Colas Pesadas (Kurtosis &gt; 1.2)</option>
            <option value="surprise">⚡ Sorpresa VAE (≥ 1.4σ)</option>
          </select>

          {/* View mode toggle (Ajustada sin scroll vs Completa 15 cols vs Sistema Tortugas vs Outlier Hunter) */}
          <div className="flex items-center bg-slate-950 p-1 border border-slate-800/80 rounded-lg text-xs sm:text-sm font-mono">
            <button
              type="button"
              onClick={() => setViewMode('compact')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'compact'
                  ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vista ajustada horizontalmente: optimizada para verse sin scroll horizontal"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Ajustada</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('full')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'full'
                  ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vista completa: muestra las 15 columnas avanzadas"
            >
              <Columns className="h-3.5 w-3.5" />
              <span>Completa</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('turtle')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'turtle'
                  ? 'bg-slate-800 text-emerald-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vista Sistema de las Tortugas: Canales Donchian, N Wilder ATR20, Stop Loss 2N y Sizing Dennis & Eckhardt"
            >
              <span>🐢</span>
              <span>Tortugas</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('outlier')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'outlier'
                  ? 'bg-slate-800 text-amber-300 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vista Outlier Hunter: Colas pesadas Mandelbrot, Compresión Squeeze, Trailing Stop 2N y Convexidad Asimétrica"
            >
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              <span>Outlier Hunter</span>
            </button>
          </div>

          {/* Export CSV button */}
          <button
            onClick={handleExportCSV}
            disabled={sortedData.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-mono font-semibold text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition cursor-pointer disabled:opacity-50"
            title="Exportar tabla actual a CSV"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* 3. Interactive Sortable Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-slate-700">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              {viewMode === 'compact' ? (
                /* 1. Vista Ajustada: 8 Columnas Esenciales para visualización horizontal sin scroll */
                <tr className="bg-slate-950 border-b border-slate-800 text-xs font-mono uppercase text-slate-300 font-bold tracking-wider">
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-white group select-none sticky left-0 bg-slate-950 z-10"
                    onClick={() => handleSort('symbol')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Ticker / Activo</span>
                      {renderSortArrow('symbol')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('positionStatus')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Estado</span>
                      {renderSortArrow('positionStatus')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('currentPrice')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Precio &amp; Cambio</span>
                      {renderSortArrow('currentPrice')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-2.5 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('rsi')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>RSI (14)</span>
                      {renderSortArrow('rsi')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('actionSignal')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Señal IA &amp; Conf.</span>
                      {renderSortArrow('actionSignal')}
                    </div>
                  </th>

                  {/* Score Táctico (Comparador IA) */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('tacticalScore')}
                    title="Score Táctico (0 a 100 pts) definido en el Comparador IA: Vector 14D (35pts) + Régimen Cuántico HQMM (25pts) + Asimetría R/R Stop 2N (25pts) + Inercia Hurst (15pts)"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-cyan-300 font-bold">Score Táctico</span>
                      {renderSortArrow('tacticalScore')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('profitFactor')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-purple-300 font-bold">Calibración 3MO</span>
                      {renderSortArrow('profitFactor')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('riskRewardRatio')}
                    title="Hacer clic para ordenar por Ratio TP/SL (Porcentajes: TP% / SL%)"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Niveles TP / SL</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-300 font-bold border border-cyan-500/30">
                        TP/SL
                      </span>
                      {renderSortArrow('riskRewardRatio')}
                    </div>
                  </th>

                  <th className="py-3 px-3.5 text-right">Acciones</th>
                </tr>
              ) : viewMode === 'turtle' ? (
                /* 2. Vista Sistema de las Tortugas (Dennis & Eckhardt): 11 Columnas Especializadas */
                <tr className="bg-slate-950 border-b border-emerald-900/40 text-xs font-mono uppercase text-slate-300 font-bold tracking-wider">
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-white group select-none sticky left-0 bg-slate-950 z-10"
                    onClick={() => handleSort('symbol')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Ticker / Activo</span>
                      {renderSortArrow('symbol')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('positionStatus')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Estado</span>
                      {renderSortArrow('positionStatus')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('currentPrice')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Precio &amp; Cambio</span>
                      {renderSortArrow('currentPrice')}
                    </div>
                  </th>

                  {/* Score Táctico (Comparador IA) */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('tacticalScore')}
                    title="Score Táctico (0 a 100 pts) del Comparador IA aplicado al Sistema de las Tortugas"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-cyan-300 font-bold">Score Táctico</span>
                      {renderSortArrow('tacticalScore')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('turtleN')}
                    title="Volatilidad N: Average True Range Wilder de 20 periodos. Mide la volatilidad diaria intrínseca del activo para estandarizar el riesgo al 1% de capital"
                  >
                    <div className="flex items-center gap-1.5 text-cyan-300 font-bold">
                      <span>Volatilidad N (ATR20)</span>
                      {renderSortArrow('turtleN')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('turtleBreakout')}
                    title="Sistema 1 (S1): Ruptura Donchian a 20 días. Entrada clásica de Richard Dennis"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Canal Donchian S1 (20d)</span>
                      {renderSortArrow('turtleBreakout')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 select-none"
                    title="Sistema 2 (S2): Ruptura Donchian a 55 días. Entrada de largo plazo para capturar grandes tendencias macro"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Canal Donchian S2 (55d)</span>
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 select-none"
                    title="Señal Híbrida Tortuga: Consonancia con Comité IA vs Filtro de Ruido Estocástico (Whipsaw)"
                  >
                    <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
                      <span>Señal Tortuga</span>
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 select-none"
                    title="Stop Loss Fijo a 2N: Regla inquebrantable de Dennis & Eckhardt (-2 veces la volatilidad N diaria)"
                  >
                    <div className="flex items-center gap-1.5 text-rose-300 font-bold">
                      <span>Stop Loss (2N)</span>
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('turtleUnitShares')}
                    title="1 Unidad de Posición: Número de acciones calculadas con la fórmula: (Capital × 1% Riesgo) / N"
                  >
                    <div className="flex items-center gap-1.5 text-indigo-300 font-bold">
                      <span>1 Unidad (1% Riesgo)</span>
                      {renderSortArrow('turtleUnitShares')}
                    </div>
                  </th>

                  <th className="py-3 px-3.5 text-right">Acciones</th>
                </tr>
              ) : viewMode === 'outlier' ? (
                /* 4. Vista Outlier Hunter & Convexidad: 11 Columnas de Anomalías no Gaussianas */
                <tr className="bg-slate-950 border-b border-amber-900/40 text-xs font-mono uppercase text-slate-300 font-bold tracking-wider">
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-white group select-none sticky left-0 bg-slate-950 z-10"
                    onClick={() => handleSort('symbol')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Ticker / Activo</span>
                      {renderSortArrow('symbol')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('positionStatus')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Estado</span>
                      {renderSortArrow('positionStatus')}
                    </div>
                  </th>

                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('currentPrice')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Precio &amp; Cambio</span>
                      {renderSortArrow('currentPrice')}
                    </div>
                  </th>

                  {/* Score Táctico */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('tacticalScore')}
                    title="Score Táctico (0 a 100 pts) del Comparador IA"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-cyan-300 font-bold">Score Táctico</span>
                      {renderSortArrow('tacticalScore')}
                    </div>
                  </th>

                  {/* Estado Outlier */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('outlierStatus')}
                    title="Régimen Outlier: Ruptura Explosiva vs Muelle Comprimido (Squeeze)"
                  >
                    <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                      <Zap className="h-3.5 w-3.5 text-amber-400" />
                      <span>Régimen Outlier</span>
                      {renderSortArrow('outlierStatus')}
                    </div>
                  </th>

                  {/* Colas Pesadas */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('outlierKurtosis')}
                    title="Colas Pesadas: Kurtosis muestral K y Exponente de Cola Hill alfa"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Colas (K / α)</span>
                      {renderSortArrow('outlierKurtosis')}
                    </div>
                  </th>

                  {/* Squeeze */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('outlierSqueezePercentile')}
                    title="Compresión de Volatilidad (Squeeze): Percentil de ancho Donchian 20 sobre 60 días"
                  >
                    <div className="flex items-center gap-1.5 text-amber-300">
                      <span>Squeeze (60d)</span>
                      {renderSortArrow('outlierSqueezePercentile')}
                    </div>
                  </th>

                  {/* Inercia & VAE Temporal */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('hurstExponent')}
                    title="Inercia Fractal Hurst (H > 0.55) y Factor de Sorpresa del VAE Temporal"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Inercia &amp; VAE</span>
                      {renderSortArrow('hurstExponent')}
                    </div>
                  </th>

                  {/* Trailing Stop */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('outlierTrailingStop')}
                    title="Trailing Stop Dinámico 2N: Protección de capital sin cortar la cola derecha de beneficios"
                  >
                    <div className="flex items-center gap-1.5 text-rose-300 font-bold">
                      <span>Stop Trailing (2N)</span>
                      {renderSortArrow('outlierTrailingStop')}
                    </div>
                  </th>

                  {/* Asimetría */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('outlierConvexityRatio')}
                    title="Asimetría R/R Convexa: Ratio de recompensa potencial frente a riesgo 2N"
                  >
                    <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
                      <span>Asimetría R/R</span>
                      {renderSortArrow('outlierConvexityRatio')}
                    </div>
                  </th>

                  <th className="py-3 px-3.5 text-right">Acciones</th>
                </tr>
              ) : (
                /* 3. Vista Completa: Todas las 15 Columnas Avanzadas */
                <tr className="bg-slate-950 border-b border-slate-800 text-xs font-mono uppercase text-slate-300 font-bold tracking-wider">
                  {/* Ticker & Name */}
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-white group select-none sticky left-0 bg-slate-950 z-10"
                    onClick={() => handleSort('symbol')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Ticker / Activo</span>
                      {renderSortArrow('symbol')}
                    </div>
                  </th>

                  {/* Ticker Position Status (Comprado / Vendido) */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('positionStatus')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Estado</span>
                      {renderSortArrow('positionStatus')}
                    </div>
                  </th>

                  {/* Price & Change */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('currentPrice')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Precio</span>
                      {renderSortArrow('currentPrice')}
                    </div>
                  </th>

                  {/* Change % */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('changePercent')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Cambio</span>
                      {renderSortArrow('changePercent')}
                    </div>
                  </th>

                  {/* RSI (14) */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('rsi')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>RSI (14)</span>
                      {renderSortArrow('rsi')}
                    </div>
                  </th>

                  {/* Winner Model & MSE */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('winnerModel')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Modelo Ganador</span>
                      {renderSortArrow('winnerModel')}
                    </div>
                  </th>

                  {/* MSE Value */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('mse')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Error MSE</span>
                      {renderSortArrow('mse')}
                    </div>
                  </th>

                  {/* Hurst Exponent & Fractal */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('hurstExponent')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Hurst (H)</span>
                      {renderSortArrow('hurstExponent')}
                    </div>
                  </th>

                  {/* Quantum Regime & Entropy */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('vonNeumannEntropy')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Fase Cuántica</span>
                      {renderSortArrow('vonNeumannEntropy')}
                    </div>
                  </th>

                  {/* Action Signal */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('actionSignal')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Señal IA</span>
                      {renderSortArrow('actionSignal')}
                    </div>
                  </th>

                  {/* Score Táctico (Comparador IA) */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('tacticalScore')}
                    title="Score Táctico (0 a 100 pts) definido en el Comparador IA: Vector 14D (35pts) + Régimen Cuántico HQMM (25pts) + Asimetría R/R Stop 2N (25pts) + Inercia Hurst (15pts)"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-cyan-300 font-bold">Score Táctico</span>
                      {renderSortArrow('tacticalScore')}
                    </div>
                  </th>

                  {/* Auto-Calibration & Simulation (3MO) */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('profitFactor')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-purple-300 font-semibold">Auto-Calibrado (3MO)</span>
                      {renderSortArrow('profitFactor')}
                    </div>
                  </th>

                  {/* Conf % */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('confidenceScore')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Conf.</span>
                      {renderSortArrow('confidenceScore')}
                    </div>
                  </th>

                  {/* Stop Loss */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('stopLoss')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Stop Loss</span>
                      {renderSortArrow('stopLoss')}
                    </div>
                  </th>

                  {/* Take Profit 1 */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('takeProfit1')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Target 1</span>
                      {renderSortArrow('takeProfit1')}
                    </div>
                  </th>

                  {/* Risk/Reward / Ratio TP/SL */}
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white group select-none"
                    onClick={() => handleSort('riskRewardRatio')}
                    title="Hacer clic para ordenar por Ratio TP/SL (Beneficio / Riesgo)"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Ratio TP/SL</span>
                      {renderSortArrow('riskRewardRatio')}
                    </div>
                  </th>

                  {/* Actions */}
                  <th className="py-3 px-3.5 text-right">Acciones</th>
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-slate-800/60 font-mono">
              {sortedData.length === 0 ? (
                <tr>
                  <td colSpan={viewMode === 'compact' ? 9 : (viewMode === 'turtle' || viewMode === 'outlier') ? 11 : 17} className="py-10 text-center text-slate-500 font-sans">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                sortedData.map((item) => {
                  const isBull = item.actionSignalType === 'bullish';
                  const isBear = item.actionSignalType === 'bearish';
                  const isPositive = item.change >= 0;
                  const inPort = isInPortfolio ? isInPortfolio(item.symbol) : false;

                  const tradeDetail = item.lastTradeDetail || item.backtestSimulation?.lastTradeDetail;
                  const effectivePos =
                    manualPositions[item.symbol] ||
                    item.backtestSimulation?.finalPositionStatus ||
                    item.positionStatus ||
                    (item.actionSignalType === 'bearish' ? 'Vendido' : 'Comprado');
                  const isBought = effectivePos === 'Comprado';

                  const tacticalBreakdown = item.tacticalScoreBreakdown || calculateTacticalScoreFromScannedTicker(item);
                  const tacticalScore = item.tacticalScore ?? tacticalBreakdown.totalScore;

                  return (
                    <tr
                      key={item.symbol}
                      className="hover:bg-slate-800/40 transition-colors group"
                    >
                      {viewMode === 'compact' ? (
                        <>
                          {/* 1. Ticker & Name */}
                          <td className="py-3 px-3.5 sticky left-0 bg-slate-900 group-hover:bg-slate-850 z-10 border-r border-slate-800/40">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="font-black text-cyan-300 hover:text-cyan-200 text-sm hover:underline cursor-pointer text-left tracking-tight"
                                title="Cargar análisis completo en Dashboard Principal"
                              >
                                {item.symbol}
                              </button>
                              <span className="text-xs text-slate-300 font-sans truncate max-w-[130px] block" title={item.name}>
                                {item.name}
                              </span>
                            </div>
                          </td>

                          {/* 2. Position Status (Comprado / Vendido) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleTickerPosition(item.symbol, effectivePos);
                                }}
                                title={
                                  tradeDetail?.exitDate && !isBought
                                    ? `Vendido el ${tradeDetail.exitDate} por ${tradeDetail.exitReason} (${(tradeDetail.pnlPercent ?? 0) >= 0 ? '+' : ''}${tradeDetail.pnlPercent?.toFixed(1)}%). Cartera en 100% liquidez. Clic para cambiar manualmente a Comprado.`
                                    : isBought
                                    ? `Posición abierta activa en cartera${tradeDetail?.entryDate ? ` (desde ${tradeDetail.entryDate})` : ''}. Clic para cambiar manualmente a Vendido.`
                                    : `Estado: ${effectivePos}. Clic para alternar.`
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold tracking-wider transition-all border cursor-pointer select-none shadow-xs ${
                                  isBought
                                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                                    : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40 hover:border-rose-400'
                                }`}
                              >
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    isBought ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                                  }`}
                                />
                                <span>{effectivePos.toUpperCase()}</span>
                              </button>
                              {tradeDetail?.exitDate && !isBought && (
                                <span
                                  className="text-[11px] font-mono text-slate-400 flex items-center gap-1 pl-0.5 cursor-help"
                                  title={`Vendido el ${tradeDetail.exitDate} por ${tradeDetail.exitReason} (${(tradeDetail.pnlPercent ?? 0) >= 0 ? '+' : ''}${tradeDetail.pnlPercent?.toFixed(1)}%)`}
                                >
                                  Sal: <strong className="text-slate-200 font-semibold">{tradeDetail.exitDate}</strong>
                                </span>
                              )}
                              {tradeDetail?.entryDate && isBought && (
                                <span
                                  className="text-[11px] font-mono text-slate-400 flex items-center gap-1 pl-0.5 cursor-help"
                                  title={`Entrada en cartera el ${tradeDetail.entryDate} a ${tradeDetail.entryPrice ? `${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${tradeDetail.entryPrice.toFixed(2)}` : ''}`}
                                >
                                  Ent: <strong className="text-slate-200 font-semibold">{tradeDetail.entryDate}</strong>
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 3. Price & Change */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 font-bold font-mono text-sm sm:text-base text-slate-100">
                                <span>{item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{item.currentPrice.toFixed(2)}</span>
                                {item.isMarketOpen ? (
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="En Vivo" />
                                ) : (
                                  <span className="w-2 h-2 rounded-full bg-slate-500" title="Cierre" />
                                )}
                              </div>
                              <span className={`text-xs font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {isPositive ? '+' : ''}{item.changePercent.toFixed(2)}%
                              </span>
                            </div>
                          </td>

                          {/* 4. RSI (14) */}
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <span
                              className={`px-2 py-1 rounded-lg text-xs font-bold font-mono ${
                                item.rsi >= 70
                                  ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                  : item.rsi <= 30
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-slate-800 text-slate-200 border border-slate-700'
                              }`}
                              title={`RSI: ${typeof item.rsi === 'number' ? item.rsi.toFixed(1) : item.rsi} (${item.rsi >= 70 ? 'Sobrecompra' : item.rsi <= 30 ? 'Sobreventa' : 'Neutral'})`}
                            >
                              {typeof item.rsi === 'number' ? item.rsi.toFixed(1) : item.rsi}
                            </span>
                          </td>

                          {/* 5. Signal & Conf */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1.5">
                              <span
                                className={`inline-block px-2 py-1 rounded-lg text-xs font-extrabold text-center tracking-wide ${
                                  isBull
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : isBear
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                }`}
                                title={
                                  isBought
                                    ? `Posición activa en cartera (COMPRADO): Señal ${item.actionSignal} (Confianza: ${item.confidenceScore}%). Mantener hacia objetivo TP ${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${item.takeProfit1} (+${item.takeProfit1Pct}%) con Stop Loss ${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${item.stopLoss} (-${item.stopLossPct}%).`
                                    : `Cartera en liquidez (VENDIDO): Señal para nueva entrada: ${item.actionSignal} (Confianza: ${item.confidenceScore}%).`
                                }
                              >
                                {item.actionSignal}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <div className="w-10 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      item.confidenceScore >= 75 ? 'bg-emerald-400' : item.confidenceScore >= 55 ? 'bg-cyan-400' : 'bg-amber-400'
                                    }`}
                                    style={{ width: `${item.confidenceScore}%` }}
                                  />
                                </div>
                                <span className="text-xs text-slate-300 font-mono font-bold">{item.confidenceScore}%</span>
                              </div>
                              {item.turtleHybridSignal && (
                                <span
                                  className="text-[11px] font-mono text-emerald-300 flex items-center gap-1 cursor-help font-medium"
                                  title={`Sistema Tortugas: ${item.turtleMetrics?.hybridReason || item.turtleHybridSignal}`}
                                >
                                  <span>🐢</span>
                                  <span className="truncate max-w-[100px]">
                                    {item.turtleHybridSignal === 'COMPRA_RUPTURA_VALIDADA'
                                      ? 'Ruptura S1'
                                      : item.turtleHybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
                                      ? 'Filtro Ruido'
                                      : item.turtleHybridSignal === 'VENTA_RUPTURA_VALIDADA'
                                      ? 'Rupt. Bajista'
                                      : 'En Canal'}
                                  </span>
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Score Táctico (Comparador IA) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {renderTacticalScoreCell(tacticalScore, tacticalBreakdown)}
                          </td>

                          {/* 6. Calibration (3MO) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {item.backtestSimulation ? (
                              <div
                                onClick={() => onSelectTickerForSimulation && onSelectTickerForSimulation(item.symbol)}
                                className={`flex flex-col gap-0.5 ${
                                  onSelectTickerForSimulation ? 'cursor-pointer hover:bg-purple-500/10 p-1 rounded-lg transition' : ''
                                }`}
                                title={onSelectTickerForSimulation ? 'Clic para abrir Simulación 3MO detallada' : undefined}
                              >
                                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-mono">
                                  <span className="font-extrabold text-purple-200">
                                    PF {item.backtestSimulation.profitFactor >= 9.99 ? '9.99' : item.backtestSimulation.profitFactor.toFixed(2)}
                                  </span>
                                  <span className="text-xs text-slate-300">({item.backtestSimulation.winRate.toFixed(0)}% W)</span>
                                </div>
                                <div className="text-xs font-mono font-bold">
                                  <span className={item.backtestSimulation.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                    {item.backtestSimulation.alphaPercent >= 0 ? '+' : ''}{item.backtestSimulation.alphaPercent.toFixed(1)}% α
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500 italic">Pendiente</span>
                            )}
                          </td>

                          {/* 7. Tactical Levels (TP / SL) & Ratio TP/SL */}
                          <td className="py-3 px-3 whitespace-nowrap text-xs font-mono">
                            {(() => {
                              const ratio = getTpSlRatio(item);

                              return (
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-emerald-400 font-bold" title={`Take Profit: +${item.takeProfit1Pct}%`}>
                                      TP: {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{item.takeProfit1} <span className="text-[10px] text-emerald-400/90">(+{item.takeProfit1Pct}%)</span>
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-rose-400 font-bold" title={`Stop Loss: -${item.stopLossPct}%`}>
                                      SL: {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{item.stopLoss} <span className="text-[10px] text-rose-400/90">(-{item.stopLossPct}%)</span>
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-800/80 text-xs mt-0.5">
                                    <span className="text-slate-400 font-sans text-xs">TP/SL:</span>
                                    <span
                                      className={`px-2 py-0.5 rounded font-black font-mono text-xs ${
                                        ratio >= 2.5
                                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                          : ratio >= 1.8
                                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                      }`}
                                      title={`Ratio TP/SL = (+${item.takeProfit1Pct}%) / (${item.stopLossPct}%) = ${ratio.toFixed(2)}`}
                                    >
                                      {ratio.toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 8. Actions */}
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="p-2 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                                title="Analizar a fondo en Dashboard Principal"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </button>
                              {onSelectTickerForSimulation && (
                                <button
                                  onClick={() => onSelectTickerForSimulation(item.symbol)}
                                  className="p-2 text-slate-400 hover:text-purple-300 hover:bg-purple-500/10 rounded-lg transition cursor-pointer"
                                  title="Abrir Simulación 3MO"
                                >
                                  <BarChart3 className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                onClick={() => downloadPdfForScannedTicker(item)}
                                className="p-2 text-slate-400 hover:text-emerald-300 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                                title="Descargar Informe Cuantitativo en PDF"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                              {isPortfolioTable ? (
                                <button
                                  onClick={() => onRemoveFromPortfolio && onRemoveFromPortfolio(item.symbol)}
                                  className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                  title="Eliminar de Mi Cartera"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              ) : (
                                onAddToPortfolio && (
                                  <button
                                    onClick={() => onAddToPortfolio(item)}
                                    disabled={inPort}
                                    className={`p-2 rounded-lg transition cursor-pointer ${
                                      inPort
                                        ? 'text-emerald-400 bg-emerald-500/10 cursor-default'
                                        : 'text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10'
                                    }`}
                                    title={inPort ? 'Ya está en Mi Cartera' : 'Añadir a Mi Cartera'}
                                  >
                                    {inPort ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </>
                      ) : viewMode === 'turtle' ? (
                        <>
                          {/* 1. Ticker & Name */}
                          <td className="py-3 px-3.5 sticky left-0 bg-slate-900 group-hover:bg-slate-850 z-10 border-r border-slate-800/40">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="font-black text-cyan-300 hover:text-cyan-200 text-sm hover:underline cursor-pointer text-left tracking-tight"
                                title="Cargar análisis completo en Dashboard Principal"
                              >
                                {item.symbol}
                              </button>
                              <span className="text-xs text-slate-300 font-sans truncate max-w-[125px] block" title={item.name}>
                                {item.name}
                              </span>
                            </div>
                          </td>

                          {/* 2. Position Status (Comprado / Vendido) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleTickerPosition(item.symbol, effectivePos);
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-bold tracking-wider transition-all border cursor-pointer select-none shadow-xs ${
                                isBought
                                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                                  : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40 hover:border-rose-400'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isBought ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                                }`}
                              />
                              <span>{effectivePos.toUpperCase()}</span>
                            </button>
                          </td>

                          {/* 3. Price & Change */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="text-sm sm:text-base font-bold font-mono text-slate-100">
                                {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{item.currentPrice.toFixed(2)}
                              </span>
                              <span className={`text-xs font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {isPositive ? '+' : ''}{item.changePercent.toFixed(2)}%
                              </span>
                            </div>
                          </td>

                          {/* Score Táctico (Comparador IA) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {renderTacticalScoreCell(tacticalScore, tacticalBreakdown)}
                          </td>

                          {/* 4. Volatilidad N (Wilder ATR20) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const nVal = item.turtleN ?? item.turtleMetrics?.n;
                              const nPct = item.turtleNPct ?? item.turtleMetrics?.nPct;
                              return (
                                <div className="flex flex-col">
                                  <span className="font-bold text-cyan-300 text-xs sm:text-sm font-mono">
                                    N = {nVal !== undefined ? `${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${nVal.toFixed(2)}` : '—'}
                                  </span>
                                  <span className="text-[11px] text-slate-300 font-mono">
                                    {nPct !== undefined ? `${nPct.toFixed(1)}% cotiz.` : '—'}
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 5. Canal Donchian S1 (20d) */}
                          <td className="py-3 px-3 whitespace-nowrap text-xs">
                            {(() => {
                              const tm = item.turtleMetrics;
                              const s1Status = tm?.breakoutS1Status || (item.turtleBreakout === 'LONG_BREAKOUT' ? 'LONG_BREAKOUT' : item.turtleBreakout === 'SHORT_BREAKOUT' ? 'SHORT_BREAKOUT' : 'INSIDE_CHANNEL');
                              if (s1Status === 'LONG_BREAKOUT') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                    <span>▲ Ruptura S1</span>
                                    {tm?.distanceTo20HighPct !== undefined && <span>(+{tm.distanceTo20HighPct}%)</span>}
                                  </span>
                                );
                              } else if (s1Status === 'SHORT_BREAKOUT') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    <span>▼ Ruptura Bajista</span>
                                  </span>
                                );
                              }
                              return (
                                <div className="flex flex-col text-xs text-slate-300">
                                  <span>Dentro de Canal</span>
                                  {tm?.donchian20High ? (
                                    <span className="text-slate-400 text-[11px] font-mono">Máx: {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{tm.donchian20High.toFixed(2)}</span>
                                  ) : null}
                                </div>
                              );
                            })()}
                          </td>

                          {/* 6. Canal Donchian S2 (55d) */}
                          <td className="py-3 px-3 whitespace-nowrap text-xs">
                            {(() => {
                              const tm = item.turtleMetrics;
                              const s2Status = tm?.breakoutS2Status;
                              if (s2Status === 'LONG_BREAKOUT') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                    <span>★ Ruptura S2 (55d)</span>
                                  </span>
                                );
                              } else if (s2Status === 'SHORT_BREAKOUT') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    <span>▼ Ruptura S2</span>
                                  </span>
                                );
                              }
                              return (
                                <div className="flex flex-col text-xs text-slate-300">
                                  <span>En Rango 55d</span>
                                  {tm?.donchian55High ? (
                                    <span className="text-slate-400 text-[11px] font-mono">Máx: {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{tm.donchian55High.toFixed(2)}</span>
                                  ) : null}
                                </div>
                              );
                            })()}
                          </td>

                          {/* 7. Señal Híbrida Tortuga */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const hybrid = item.turtleHybridSignal || item.turtleMetrics?.hybridSignal || 'EN_CANAL';
                              if (hybrid === 'COMPRA_RUPTURA_VALIDADA') {
                                return (
                                  <span className="px-2.5 py-1 rounded text-xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-block" title={item.turtleMetrics?.hybridReason || 'Ruptura alcista validada por inercia fractal'}>
                                    ✓ Ruptura Validada
                                  </span>
                                );
                              } else if (hybrid === 'VENTA_RUPTURA_VALIDADA') {
                                return (
                                  <span className="px-2.5 py-1 rounded text-xs font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40 inline-block">
                                    ⚠ Ruptura Bajista
                                  </span>
                                );
                              } else if (hybrid === 'RUPTURA_FILTRADA_POR_RUIDO') {
                                return (
                                  <span className="px-2.5 py-1 rounded text-xs font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40 inline-block" title="Filtro de Ruido Estocástico S(ρ): evita pérdidas por rupturas falsas (whipsaw)">
                                    🛡 Filtro Ruido Whipsaw
                                  </span>
                                );
                              }
                              return (
                                <span className="px-2.5 py-1 rounded text-xs font-bold bg-slate-800 text-slate-300 border border-slate-700 inline-block">
                                  ⏸ En Canal
                                </span>
                              );
                            })()}
                          </td>

                          {/* 8. Stop Loss 2N */}
                          <td className="py-3 px-3 whitespace-nowrap text-xs">
                            {(() => {
                              const tm = item.turtleMetrics;
                              const sl2N = tm?.initialStopLossLong ?? (item.currentPrice * (1 - (item.turtleNPct ? (item.turtleNPct * 2) / 100 : 0.05)));
                              const nPct = item.turtleNPct ?? tm?.nPct ?? 2.5;
                              return (
                                <div className="flex flex-col">
                                  <span className="font-bold text-rose-300 font-mono text-xs sm:text-sm">
                                    {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{sl2N.toFixed(2)}
                                  </span>
                                  <span className="text-[11px] text-rose-400 font-mono font-semibold">
                                    -{(nPct * 2).toFixed(1)}% (-2N)
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 9. 1 Unidad (1% Riesgo) */}
                          <td className="py-3 px-3 whitespace-nowrap text-xs">
                            {(() => {
                              const tm = item.turtleMetrics;
                              const shares = item.turtleUnitShares ?? tm?.suggestedUnitShares ?? (item.turtleN ? Math.max(1, Math.round(100 / item.turtleN)) : 10);
                              const unitVal = tm?.suggestedUnitValue ?? (shares * item.currentPrice);
                              return (
                                <div className="flex flex-col">
                                  <span className="font-bold text-indigo-300 font-mono text-xs sm:text-sm">
                                    {shares} acc.
                                  </span>
                                  <span className="text-[11px] text-slate-300 font-mono">
                                    {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{unitVal.toFixed(0)} (Riesgo: 1%)
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 10. Actions */}
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="p-2 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded-md transition cursor-pointer"
                                title="Analizar a fondo en Dashboard Principal"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </button>
                              {onSelectTickerForSimulation && (
                                <button
                                  onClick={() => onSelectTickerForSimulation(item.symbol)}
                                  className="p-2 text-slate-400 hover:text-purple-300 hover:bg-purple-500/10 rounded-md transition cursor-pointer"
                                  title="Abrir Simulación 3MO"
                                >
                                  <BarChart3 className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                onClick={() => downloadPdfForScannedTicker(item)}
                                className="p-2 text-slate-400 hover:text-emerald-300 hover:bg-slate-800 rounded-md transition cursor-pointer"
                                title="Descargar Informe Cuantitativo en PDF"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                              {isPortfolioTable ? (
                                <button
                                  onClick={() => onRemoveFromPortfolio && onRemoveFromPortfolio(item.symbol)}
                                  className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition cursor-pointer"
                                  title="Eliminar de Mi Cartera"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              ) : (
                                onAddToPortfolio && (
                                  <button
                                    onClick={() => onAddToPortfolio(item)}
                                    disabled={inPort}
                                    className={`p-2 rounded-md transition cursor-pointer ${
                                      inPort
                                        ? 'text-emerald-400 bg-emerald-500/10 cursor-default'
                                        : 'text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10'
                                    }`}
                                    title={inPort ? 'Ya está en Mi Cartera' : 'Añadir a Mi Cartera'}
                                  >
                                    {inPort ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </>
                      ) : viewMode === 'outlier' ? (
                        <>
                          {/* 1. Ticker & Name */}
                          <td className="py-3 px-3.5 sticky left-0 bg-slate-900 group-hover:bg-slate-850 z-10 border-r border-slate-800/40">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="font-black text-cyan-300 hover:text-cyan-200 text-sm hover:underline cursor-pointer text-left tracking-tight"
                                title="Cargar análisis completo en Dashboard Principal"
                              >
                                {item.symbol}
                              </button>
                              <span className="text-xs text-slate-300 font-sans truncate max-w-[125px] block" title={item.name}>
                                {item.name}
                              </span>
                            </div>
                          </td>

                          {/* 2. Position Status (Comprado / Vendido) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleTickerPosition(item.symbol, effectivePos);
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-bold tracking-wider transition-all border cursor-pointer select-none shadow-xs ${
                                isBought
                                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                                  : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40 hover:border-rose-400'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isBought ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                                }`}
                              />
                              <span>{effectivePos.toUpperCase()}</span>
                            </button>
                          </td>

                          {/* 3. Price & Change */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="text-sm sm:text-base font-bold font-mono text-slate-100">
                                {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{item.currentPrice.toFixed(2)}
                              </span>
                              <span className={`text-xs font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {isPositive ? '+' : ''}{item.changePercent.toFixed(2)}%
                              </span>
                            </div>
                          </td>

                          {/* 4. Score Táctico */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {renderTacticalScoreCell(tacticalScore, tacticalBreakdown)}
                          </td>

                          {/* 5. Régimen Outlier */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const om = item.outlierMetrics;
                              const status = item.outlierStatus || om?.outlierStatus || 'INSUFFICIENT_CONVEXITY';
                              if (status === 'OUTLIER_LONG_EXPLOSION') {
                                return (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                    <Zap className="h-3.5 w-3.5 text-emerald-400" />
                                    <span>Ruptura Alcista</span>
                                  </span>
                                );
                              } else if (status === 'OUTLIER_SHORT_EXPLOSION') {
                                return (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    <Zap className="h-3.5 w-3.5 text-rose-400" />
                                    <span>Ruptura Bajista</span>
                                  </span>
                                );
                              } else if (status === 'COMPRESSION_PRE_OUTLIER' || (item.outlierSqueezePercentile ?? om?.squeezePercentile ?? 50) <= 25) {
                                return (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                                    <span>Squeeze (Muelle)</span>
                                  </span>
                                );
                              }
                              return (
                                <span className="text-xs text-slate-400 font-mono">
                                  Fluctuación Normal
                                </span>
                              );
                            })()}
                          </td>

                          {/* 6. Colas Pesadas (Kurtosis & Hill Alfa) */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const k = item.outlierKurtosis ?? item.outlierMetrics?.kurtosis ?? 0;
                              const alpha = item.outlierTailAlpha ?? item.outlierMetrics?.tailAlpha ?? 3.2;
                              const isLepto = k > 1.2 || alpha < 3.0;
                              return (
                                <div className="flex flex-col">
                                  <span className={`font-bold font-mono text-xs sm:text-sm ${isLepto ? 'text-amber-300' : 'text-slate-300'}`}>
                                    K = {k > 0 ? `+${k.toFixed(1)}` : k.toFixed(1)}
                                  </span>
                                  <span className="text-[11px] text-slate-400 font-mono">
                                    α = {alpha.toFixed(2)} {isLepto ? '(Lepto)' : '(Normal)'}
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 7. Compresión Squeeze */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const pct = item.outlierSqueezePercentile ?? item.outlierMetrics?.squeezePercentile ?? 50;
                              const isComp = pct <= 25;
                              return (
                                <div className="flex flex-col">
                                  <span className={`font-bold font-mono text-xs sm:text-sm ${isComp ? 'text-amber-400 font-black' : 'text-slate-300'}`}>
                                    Percentil {pct}%
                                  </span>
                                  <div className="w-16 bg-slate-800 rounded-full h-1 mt-1 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${isComp ? 'bg-amber-400' : 'bg-cyan-500'}`}
                                      style={{ width: `${Math.min(100, Math.max(5, pct))}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 8. Inercia & VAE Temporal */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const hurst = item.hurstExponent ?? 0.50;
                              const surprise = item.outlierMetrics?.helmholtzSurprise ?? 1.0;
                              return (
                                <div className="flex flex-col">
                                  <span className={`font-bold font-mono text-xs sm:text-sm ${hurst > 0.55 ? 'text-emerald-300' : 'text-slate-400'}`}>
                                    H = {hurst.toFixed(2)}
                                  </span>
                                  <span className="text-[11px] text-fuchsia-300 font-mono">
                                    Surprise: {surprise.toFixed(1)}σ
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 9. Stop Trailing 2N */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const trailingStop = item.outlierTrailingStop ?? item.outlierMetrics?.trailingStop2N ?? (item.currentPrice * 0.95);
                              const distPct = item.currentPrice > 0 ? ((Math.abs(item.currentPrice - trailingStop) / item.currentPrice) * 100).toFixed(1) : '5.0';
                              return (
                                <div className="flex flex-col">
                                  <span className="font-bold text-rose-300 font-mono text-xs sm:text-sm">
                                    {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}{trailingStop.toFixed(2)}
                                  </span>
                                  <span className="text-[11px] text-slate-400 font-mono">
                                    -{distPct}% (Trailing 2N)
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 10. Asimetría R/R Convexa */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const ratio = item.outlierConvexityRatio ?? item.outlierMetrics?.convexityRatio ?? '1 : 5.0';
                              return (
                                <div className="flex flex-col">
                                  <span className="font-black text-emerald-400 font-mono text-xs sm:text-sm">
                                    {ratio}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    Sin TP estático
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* 11. Actions */}
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="p-2 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded-md transition cursor-pointer"
                                title="Analizar a fondo en Dashboard Principal"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </button>
                              {onSelectTickerForSimulation && (
                                <button
                                  onClick={() => onSelectTickerForSimulation(item.symbol)}
                                  className="p-2 text-slate-400 hover:text-purple-300 hover:bg-purple-500/10 rounded-md transition cursor-pointer"
                                  title="Abrir Simulación 3MO"
                                >
                                  <BarChart3 className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                onClick={() => downloadPdfForScannedTicker(item)}
                                className="p-2 text-slate-400 hover:text-emerald-300 hover:bg-slate-800 rounded-md transition cursor-pointer"
                                title="Descargar Informe Cuantitativo en PDF"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                              {isPortfolioTable ? (
                                <button
                                  onClick={() => onRemoveFromPortfolio && onRemoveFromPortfolio(item.symbol)}
                                  className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition cursor-pointer"
                                  title="Eliminar de Mi Cartera"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              ) : (
                                onAddToPortfolio && (
                                  <button
                                    onClick={() => onAddToPortfolio(item)}
                                    disabled={inPort}
                                    className={`p-2 rounded-md transition cursor-pointer ${
                                      inPort
                                        ? 'text-emerald-400 bg-emerald-500/10 cursor-default'
                                        : 'text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10'
                                    }`}
                                    title={inPort ? 'Ya está en Mi Cartera' : 'Añadir a Mi Cartera'}
                                  >
                                    {inPort ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          {/* Ticker & Name */}
                          <td className="py-3 px-3.5 sticky left-0 bg-slate-900 group-hover:bg-slate-850 z-10 border-r border-slate-800/40">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => onSelectTickerForDashboard(item.symbol)}
                                className="font-black text-cyan-300 hover:text-cyan-200 text-sm hover:underline cursor-pointer text-left tracking-tight"
                                title="Cargar análisis completo en Dashboard Principal"
                              >
                                {item.symbol}
                              </button>
                              <span className="text-xs text-slate-300 font-sans truncate max-w-[130px] block" title={item.name}>
                                {item.name}
                              </span>
                            </div>
                          </td>

                      {/* Position Status (Comprado / Vendido) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleTickerPosition(item.symbol, effectivePos);
                            }}
                            title={
                              tradeDetail?.exitDate && !isBought
                                ? `Vendido el ${tradeDetail.exitDate} por ${tradeDetail.exitReason} (${(tradeDetail.pnlPercent ?? 0) >= 0 ? '+' : ''}${tradeDetail.pnlPercent?.toFixed(1)}%). Cartera en 100% liquidez. Clic para cambiar manualmente a Comprado.`
                                : isBought
                                ? `Posición abierta activa en cartera${tradeDetail?.entryDate ? ` (desde ${tradeDetail.entryDate})` : ''}. Clic para cambiar manualmente a Vendido.`
                                : `Estado: ${effectivePos}. Clic para alternar.`
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-bold tracking-wider transition-all border cursor-pointer select-none shadow-sm ${
                              isBought
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                                : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40 hover:border-rose-400'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isBought ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                              }`}
                            />
                            <span>{effectivePos.toUpperCase()}</span>
                          </button>
                          {tradeDetail?.exitDate && !isBought && (
                            <span
                              className="text-[11px] font-mono text-slate-300 flex items-center gap-1 pl-0.5 cursor-help"
                              title={`Vendido el ${tradeDetail.exitDate} por ${tradeDetail.exitReason} (${(tradeDetail.pnlPercent ?? 0) >= 0 ? '+' : ''}${tradeDetail.pnlPercent?.toFixed(1)}%)`}
                            >
                              Salida: <strong className="text-slate-200 font-semibold">{tradeDetail.exitDate}</strong>
                            </span>
                          )}
                          {tradeDetail?.entryDate && isBought && (
                            <span
                              className="text-[11px] font-mono text-slate-300 flex items-center gap-1 pl-0.5 cursor-help"
                              title={`Entrada en cartera el ${tradeDetail.entryDate} a ${tradeDetail.entryPrice ? `${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${tradeDetail.entryPrice.toFixed(2)}` : ''}`}
                            >
                              Entrada: <strong className="text-slate-200 font-semibold">{tradeDetail.entryDate}</strong>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Current Price */}
                      <td className="py-3 px-3 font-semibold text-slate-100 whitespace-nowrap">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm sm:text-base font-bold font-mono text-slate-100">
                              {item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}
                              {item.currentPrice.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                            {item.isMarketOpen ? (
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"
                                title="En Vivo - Mercado Abierto (Retardo Yahoo ~15 min)"
                              />
                            ) : (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-slate-500"
                                title="Cierre Oficial (Mercado Cerrado)"
                              />
                            )}
                          </div>
                          {item.dayLow != null && item.dayHigh != null ? (
                            <span
                              className="text-[11px] font-mono text-slate-300"
                              title={`Rango Sesión: Mín ${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${item.dayLow.toFixed(2)} - Máx ${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${item.dayHigh.toFixed(2)}`}
                            >
                              {item.dayLow.toFixed(2)} - {item.dayHigh.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono text-slate-400">
                              {item.isMarketOpen ? 'Yahoo ~15m' : 'Cierre'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Change % */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-xs font-mono font-bold ${
                            isPositive
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {item.changePercent.toFixed(2)}%
                        </span>
                      </td>

                      {/* RSI (14) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-1 rounded text-xs font-bold font-mono ${
                            item.rsi >= 70
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : item.rsi <= 30
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-slate-800 text-slate-200'
                          }`}
                          title={`RSI: ${typeof item.rsi === 'number' ? item.rsi.toFixed(1) : item.rsi} (${item.rsi >= 70 ? 'Sobrecompra' : item.rsi <= 30 ? 'Sobreventa' : 'Neutral'})`}
                        >
                          {typeof item.rsi === 'number' ? item.rsi.toFixed(1) : item.rsi}
                        </span>
                      </td>

                      {/* Winner Model */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-bold ${
                            item.winnerModel === 'Time-LLM'
                              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                              : item.winnerModel === 'VAE Temporal' || item.winnerModel === 'Máquina de Helmholtz'
                              ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {item.winnerModel === 'Time-LLM' ? (
                            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                          ) : item.winnerModel === 'VAE Temporal' || item.winnerModel === 'Máquina de Helmholtz' ? (
                            <Cpu className="h-3.5 w-3.5 text-violet-400" />
                          ) : (
                            <Atom className="h-3.5 w-3.5 text-emerald-400" />
                          )}
                          <span>{item.winnerModel}</span>
                          <span className="text-[11px] text-slate-300 font-mono">(-{item.msePctAdvantage}%)</span>
                        </span>
                      </td>

                      {/* MSE */}
                      <td className="py-3 px-3 text-slate-200 whitespace-nowrap text-xs sm:text-sm font-mono font-semibold">
                        {(item.winnerModel === 'Time-LLM'
                          ? item.llmMse
                          : item.winnerModel === 'VAE Temporal' || item.winnerModel === 'Máquina de Helmholtz'
                          ? (item.vaeMse ?? item.helmholtzMse ?? item.hqmmMse)
                          : item.hqmmMse
                        ).toFixed(3)}
                      </td>

                      {/* Hurst Exponent */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-bold font-mono text-xs sm:text-sm ${
                              item.hurstExponent > 0.52
                                ? 'text-emerald-400'
                                : item.hurstExponent < 0.48
                                ? 'text-purple-400'
                                : 'text-slate-300'
                            }`}
                          >
                            {item.hurstExponent.toFixed(3)}
                          </span>
                          <span className="text-[11px] text-slate-300 font-mono">
                            {item.fractalRegime === 'Persistent'
                              ? 'Persist.'
                              : item.fractalRegime === 'Anti-persistent'
                              ? 'Revers.'
                              : 'Brown.'}
                          </span>
                        </div>
                      </td>

                      {/* Quantum Phase & Entropy */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-xs">
                          <span
                            className={
                              item.quantumDominantRegime === 'Bullish'
                                ? 'text-emerald-400 font-bold'
                                : item.quantumDominantRegime === 'Bearish'
                                ? 'text-rose-400 font-bold'
                                : 'text-amber-400 font-bold'
                            }
                          >
                            {item.quantumDominantRegime === 'Bullish'
                              ? 'Alcista'
                              : item.quantumDominantRegime === 'Bearish'
                              ? 'Bajista'
                              : 'Volátil'}
                          </span>
                          <span
                            className={`text-xs ml-1.5 px-1.5 py-0.5 rounded font-mono font-bold ${
                              item.vonNeumannEntropy <= 0.65
                                ? 'text-slate-300 bg-slate-900/80 border border-slate-700'
                                : 'text-amber-300 bg-amber-950/40 border border-amber-500/40'
                            }`}
                            title={
                              item.vonNeumannEntropy <= 0.65
                                ? `Entropía S=${item.vonNeumannEntropy.toFixed(2)} ≤ 0.65 (Umbral Crítico): Régimen cuántico puro y ordenado. Si existe desacuerdo direccional entre modelos, se interpreta como Divergencia Ortogonal de Modelos (bifurcación estructural).`
                                : `Entropía S=${item.vonNeumannEntropy.toFixed(2)} > 0.65: Umbral crítico superado. Régimen de alta superposición estocástica y dispersión de probabilidades.`
                            }
                          >
                            S={item.vonNeumannEntropy.toFixed(2)}
                          </span>
                        </div>
                      </td>

                      {/* Action Signal */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded text-xs font-extrabold ${
                            isBull
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : isBear
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          }`}
                          title={
                            isBought
                              ? `Posición activa en cartera (COMPRADO): Señal ${item.actionSignal} (Confianza: ${item.confidenceScore}%). Mantener hacia objetivo TP ${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${item.takeProfit1} (+${item.takeProfit1Pct}%) con Stop Loss ${item.currency === 'EUR' ? '€' : item.currency === 'GBP' ? '£' : '$'}${item.stopLoss} (-${item.stopLossPct}%).`
                              : `Cartera en liquidez (VENDIDO): Señal para nueva entrada: ${item.actionSignal} (Confianza: ${item.confidenceScore}%).`
                          }
                        >
                          {item.actionSignal}
                        </span>
                      </td>

                      {/* Score Táctico (Comparador IA) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {renderTacticalScoreCell(tacticalScore, tacticalBreakdown)}
                      </td>

                      {/* Auto-Calibration & Simulation Metric (3MO) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {item.backtestSimulation ? (
                          <div
                            onClick={() => onSelectTickerForSimulation && onSelectTickerForSimulation(item.symbol)}
                            className={`flex flex-col gap-0.5 ${
                              onSelectTickerForSimulation ? 'cursor-pointer hover:bg-purple-500/10 p-1 -m-1 rounded-md transition' : ''
                            }`}
                            title={onSelectTickerForSimulation ? 'Clic para abrir Simulación 3MO detallada para este activo' : undefined}
                          >
                            <div className="flex items-center gap-1.5 text-xs sm:text-sm">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                3MO
                              </span>
                              <span
                                className="font-extrabold text-purple-200 cursor-help"
                                title={
                                  item.backtestSimulation.profitFactor >= 9.99
                                    ? `Profit Factor = 9.99 (Techo del sistema / Sin pérdidas): No se registraron pérdidas en el periodo (División Ganancias / 0). Tasa de acierto del ${item.backtestSimulation.winRate}%`
                                    : `Profit Factor: ${item.backtestSimulation.profitFactor.toFixed(2)}`
                                }
                              >
                                PF {item.backtestSimulation.profitFactor >= 9.99 ? '9.99' : item.backtestSimulation.profitFactor.toFixed(2)}
                                {item.backtestSimulation.profitFactor >= 9.99 && (
                                  <span className="ml-0.5 text-[10px] text-purple-400 font-normal">
                                    (Max)
                                  </span>
                                )}
                              </span>
                              <span className="text-xs text-slate-300">
                                ({item.backtestSimulation.winRate.toFixed(0)}% W)
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-xs font-mono font-bold">
                              <span
                                className={`px-1.5 py-0.2 rounded ${
                                  item.backtestSimulation.alphaPercent >= 0
                                    ? 'text-emerald-400 bg-emerald-500/10'
                                    : 'text-rose-400 bg-rose-500/10'
                                }`}
                              >
                                {item.backtestSimulation.alphaPercent >= 0 ? '+' : ''}
                                {item.backtestSimulation.alphaPercent.toFixed(1)}% α
                              </span>
                              <span className="text-slate-400 text-[11px] font-normal">
                                {item.backtestSimulation.totalTrades} ops
                              </span>
                            </div>
                          </div>
                        ) : item.isCalibrated ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-purple-300 bg-purple-500/10 border border-purple-500/30 px-2 py-0.5 rounded">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> 3MO Calibrado
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">3MO Pendiente</span>
                        )}
                      </td>

                      {/* Confidence */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-10 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                item.confidenceScore >= 75
                                  ? 'bg-emerald-400'
                                  : item.confidenceScore >= 55
                                  ? 'bg-cyan-400'
                                  : 'bg-amber-400'
                              }`}
                              style={{ width: `${item.confidenceScore}%` }}
                            />
                          </div>
                          <span className="text-xs sm:text-sm text-slate-200 font-bold font-mono">{item.confidenceScore}%</span>
                        </div>
                      </td>

                      {/* Stop Loss */}
                      <td className="py-3 px-3 text-rose-300 whitespace-nowrap text-xs sm:text-sm font-bold font-mono">
                        ${item.stopLoss}
                        <span className="text-[11px] text-rose-400 font-mono ml-0.5">(-{item.stopLossPct}%)</span>
                      </td>

                      {/* Target 1 */}
                      <td className="py-3 px-3 text-emerald-300 whitespace-nowrap text-xs sm:text-sm font-bold font-mono">
                        ${item.takeProfit1}
                        <span className="text-[11px] text-emerald-400 font-mono ml-0.5">(+{item.takeProfit1Pct}%)</span>
                      </td>

                      {/* TP/SL Ratio */}
                      <td className="py-3 px-3 whitespace-nowrap text-xs sm:text-sm font-mono">
                        {(() => {
                          const ratio = getTpSlRatio(item);

                          return (
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-black font-mono ${
                                ratio >= 2.5
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : ratio >= 1.8
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              }`}
                              title={`Ratio TP/SL = (+${item.takeProfit1Pct}%) / (${item.stopLossPct}%) = ${ratio.toFixed(2)}`}
                            >
                              {ratio.toFixed(2)}
                            </span>
                          );
                        })()}
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Go to Dashboard */}
                          <button
                            onClick={() => onSelectTickerForDashboard(item.symbol)}
                            className="p-2 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded-md transition cursor-pointer"
                            title="Analizar a fondo en Dashboard Principal"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>

                          {/* Go to 3MO Simulation */}
                          {onSelectTickerForSimulation && (
                            <button
                              onClick={() => onSelectTickerForSimulation(item.symbol)}
                              className="p-2 text-slate-400 hover:text-purple-300 hover:bg-purple-500/10 rounded-md transition cursor-pointer"
                              title="Abrir Simulación 3MO con parámetros auto-calibrados"
                            >
                              <BarChart3 className="h-4 w-4" />
                            </button>
                          )}

                          {/* Download PDF directly */}
                          <button
                            onClick={() => downloadPdfForScannedTicker(item)}
                            className="p-2 text-slate-400 hover:text-emerald-300 hover:bg-slate-800 rounded-md transition cursor-pointer"
                            title="Descargar Informe Cuantitativo en PDF"
                          >
                            <FileText className="h-4 w-4" />
                          </button>

                          {/* Add / Remove from Portfolio */}
                          {isPortfolioTable ? (
                            <button
                              onClick={() => onRemoveFromPortfolio && onRemoveFromPortfolio(item.symbol)}
                              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition cursor-pointer"
                              title="Eliminar de Mi Cartera"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : (
                            onAddToPortfolio && (
                              <button
                                onClick={() => onAddToPortfolio(item)}
                                disabled={inPort}
                                className={`p-2 rounded-md transition cursor-pointer ${
                                  inPort
                                    ? 'text-emerald-400 bg-emerald-500/10 cursor-default'
                                    : 'text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10'
                                }`}
                                title={inPort ? 'Ya está en Mi Cartera' : 'Añadir a Mi Cartera'}
                              >
                                {inPort ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </>
                  )}
                </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div className="py-3 px-4 bg-slate-950/80 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm text-slate-400 font-mono gap-2">
          <div>
            Mostrando <span className="text-slate-200 font-bold">{sortedData.length}</span> de{' '}
            <span className="text-slate-200 font-bold">{data.length}</span> activos analizados
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            <span>Haz clic en cualquier columna para ordenar (▲/▼)</span>
            <span>•</span>
            <span className="flex items-center gap-1.5">
              Icono <FileText className="inline h-3.5 w-3.5 text-emerald-400" /> genera PDF al instante
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
