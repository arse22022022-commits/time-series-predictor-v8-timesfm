import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceDot,
  Area,
  ComposedChart,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  DollarSign,
  Percent,
  ShieldAlert,
  ShieldCheck,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Download,
  RefreshCw,
  Zap,
  Sliders,
  Award,
  BarChart3,
  Flame,
  Info,
  Target,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  StockQuote,
  BacktestSimulationResult,
  BacktestTrade,
  ForecastResult,
  TacticalWeights,
  PracticalTradingPlaybook,
} from '../types';
import { runSixMonthBacktest } from '../lib/backtestEngine';
import { runTurtleBacktest } from '../lib/turtleEngine';
import { formatCurrency } from '../lib/indicators';
import { RecursiveOptimizationPanel } from './RecursiveOptimizationPanel';

interface BacktestSimulationViewProps {
  quote: StockQuote | null;
  forecastData?: ForecastResult | null;
  currentSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  onUpdateTacticalPlaybook?: (weights: TacticalWeights, playbook?: PracticalTradingPlaybook) => void;
  currency?: string;
}

export const BacktestSimulationView: React.FC<BacktestSimulationViewProps> = ({
  quote,
  forecastData,
  currentSymbol,
  onSelectSymbol,
  onUpdateTacticalPlaybook,
  currency = 'USD',
}) => {
  // Parameters
  const [timeframe, setTimeframe] = useState<'3MO' | '6MO'>('3MO');
  const [executionMode, setExecutionMode] = useState<'with_tp_sl' | 'signals_only' | 'turtle_s1' | 'turtle_s2' | 'turtle_hybrid'>('with_tp_sl');
  const [initialCapital, setInitialCapital] = useState<number>(10000);
  const [takeProfitPct, setTakeProfitPct] = useState<number>(8.5);
  const [stopLossPct, setStopLossPct] = useState<number>(4.0);
  const [rsiPeriod, setRsiPeriod] = useState<number>(14);
  const [rsiOverboughtThreshold, setRsiOverboughtThreshold] = useState<number>(76);
  const [rsiOversoldThreshold, setRsiOversoldThreshold] = useState<number>(42);
  const [smaFastPeriod, setSmaFastPeriod] = useState<number>(9);
  const [smaSlowPeriod, setSmaSlowPeriod] = useState<number>(21);
  const [strategyPreset, setStrategyPreset] = useState<'calibrated' | 'scalping' | 'swing' | 'custom'>('calibrated');
  const [tradeFilter, setTradeFilter] = useState<'all' | 'winners' | 'losers'>('all');
  const [chartViewMode, setChartViewMode] = useState<'equity' | 'priceWithSignals'>('equity');

  // Check if forecast data has calibrated backtest simulation or tactical playbook with calibrated TP and SL
  const currentPrice = quote?.currentPrice || 0;
  const playbook = forecastData?.aiSynthesis?.operationalPlaybook;
  const calibratedTP = forecastData?.backtestSimulation?.optimalTakeProfitPct ?? (
    playbook?.takeProfit1 && currentPrice > 0
      ? Number((Math.abs((playbook.takeProfit1 - currentPrice) / currentPrice) * 100).toFixed(1))
      : null
  );
  const calibratedSL = forecastData?.backtestSimulation?.optimalStopLossPct ?? (
    playbook?.stopLoss && currentPrice > 0
      ? Number((Math.abs((currentPrice - playbook.stopLoss) / currentPrice) * 100).toFixed(1))
      : null
  );

  // Automatically synchronize parameters when ticker changes or calibration becomes available
  React.useEffect(() => {
    if (forecastData?.backtestSimulation) {
      setTakeProfitPct(forecastData.backtestSimulation.optimalTakeProfitPct);
      setStopLossPct(forecastData.backtestSimulation.optimalStopLossPct);
      if (forecastData.backtestSimulation.optimalRsiOverboughtThreshold) {
        setRsiOverboughtThreshold(forecastData.backtestSimulation.optimalRsiOverboughtThreshold);
      }
      setRsiOversoldThreshold(42);
      setRsiPeriod(14);
      setSmaFastPeriod(9);
      setSmaSlowPeriod(21);
      setStrategyPreset('calibrated');
      setTimeframe('3MO');
    } else if (calibratedTP !== null && calibratedSL !== null) {
      setTakeProfitPct(calibratedTP);
      setStopLossPct(calibratedSL);
      setStrategyPreset('calibrated');
      setTimeframe('3MO');
    }
  }, [currentSymbol, forecastData?.backtestSimulation?.optimalTakeProfitPct, forecastData?.backtestSimulation?.optimalStopLossPct]);

  // Strategy Presets handler
  const handleApplyStrategyPreset = (preset: 'calibrated' | 'scalping' | 'swing') => {
    setStrategyPreset(preset);
    if (preset === 'calibrated') {
      const defaultTP = calibratedTP ?? forecastData?.backtestSimulation?.optimalTakeProfitPct ?? 8.5;
      const defaultSL = calibratedSL ?? forecastData?.backtestSimulation?.optimalStopLossPct ?? 4.0;
      const defaultRsiOb = forecastData?.backtestSimulation?.optimalRsiOverboughtThreshold ?? 76;
      setTakeProfitPct(defaultTP);
      setStopLossPct(defaultSL);
      setRsiOverboughtThreshold(defaultRsiOb);
      setRsiOversoldThreshold(42);
      setRsiPeriod(14);
      setSmaFastPeriod(9);
      setSmaSlowPeriod(21);
    } else if (preset === 'scalping') {
      setTakeProfitPct(5.5);
      setStopLossPct(2.5);
      setRsiOverboughtThreshold(72);
      setRsiOversoldThreshold(35);
      setRsiPeriod(9);
      setSmaFastPeriod(5);
      setSmaSlowPeriod(13);
    } else if (preset === 'swing') {
      setTakeProfitPct(12.0);
      setStopLossPct(5.0);
      setRsiOverboughtThreshold(80);
      setRsiOversoldThreshold(45);
      setRsiPeriod(21);
      setSmaFastPeriod(12);
      setSmaSlowPeriod(34);
    }
  };

  // 1. Run simulation with TP/SL Protection (Tactical Model)
  const backtestWithTpSl: BacktestSimulationResult | null = useMemo(() => {
    if (!quote || !quote.history || quote.history.length === 0) return null;
    return runSixMonthBacktest(quote, {
      initialCapital,
      takeProfitPct,
      stopLossPct,
      rsiPeriod,
      rsiOverboughtThreshold,
      rsiOversoldThreshold,
      smaFastPeriod,
      smaSlowPeriod,
      maxMonths: timeframe === '3MO' ? 3 : 6,
      enableTpSl: true,
      forecastContext: forecastData,
    });
  }, [quote, initialCapital, takeProfitPct, stopLossPct, rsiPeriod, rsiOverboughtThreshold, rsiOversoldThreshold, smaFastPeriod, smaSlowPeriod, timeframe, forecastData]);

  // 2. Run simulation with Pure Strategy Signals (NO TP / NO SL, driven by Time-LLM & HQMM)
  const backtestSignalsOnly: BacktestSimulationResult | null = useMemo(() => {
    if (!quote || !quote.history || quote.history.length === 0) return null;
    return runSixMonthBacktest(quote, {
      initialCapital,
      takeProfitPct,
      stopLossPct,
      rsiPeriod,
      rsiOverboughtThreshold,
      rsiOversoldThreshold,
      smaFastPeriod,
      smaSlowPeriod,
      maxMonths: timeframe === '3MO' ? 3 : 6,
      enableTpSl: false,
      forecastContext: forecastData,
    });
  }, [quote, initialCapital, takeProfitPct, stopLossPct, rsiPeriod, rsiOverboughtThreshold, rsiOversoldThreshold, smaFastPeriod, smaSlowPeriod, timeframe, forecastData]);

  // 3. Run simulation with Turtle System 1 (20d / 10d)
  const backtestTurtleS1: BacktestSimulationResult | null = useMemo(() => {
    if (!quote || !quote.history || quote.history.length === 0) return null;
    return runTurtleBacktest(quote, {
      system: 'S1',
      initialCapital,
      maxMonths: timeframe === '3MO' ? 3 : 6,
      riskPercent: 1.0,
      enablePyramiding: true,
      pyramidIntervalN: 0.5,
      stopLossN: 2.0,
    });
  }, [quote, initialCapital, timeframe]);

  // 4. Run simulation with Turtle System 2 (55d / 20d)
  const backtestTurtleS2: BacktestSimulationResult | null = useMemo(() => {
    if (!quote || !quote.history || quote.history.length === 0) return null;
    return runTurtleBacktest(quote, {
      system: 'S2',
      initialCapital,
      maxMonths: timeframe === '3MO' ? 3 : 6,
      riskPercent: 1.0,
      enablePyramiding: true,
      pyramidIntervalN: 0.5,
      stopLossN: 2.0,
    });
  }, [quote, initialCapital, timeframe]);

  // 5. Run simulation with Hybrid Quantum-Fractal Turtle
  const backtestTurtleHybrid: BacktestSimulationResult | null = useMemo(() => {
    if (!quote || !quote.history || quote.history.length === 0) return null;
    return runTurtleBacktest(quote, {
      system: 'TURTLE_HYBRID',
      initialCapital,
      maxMonths: timeframe === '3MO' ? 3 : 6,
      riskPercent: 1.0,
      enablePyramiding: true,
      pyramidIntervalN: 0.5,
      stopLossN: 2.0,
    });
  }, [quote, initialCapital, timeframe]);

  // Active result determined by execution mode
  const backtestResult: BacktestSimulationResult | null = useMemo(() => {
    if (executionMode === 'turtle_s1') return backtestTurtleS1;
    if (executionMode === 'turtle_s2') return backtestTurtleS2;
    if (executionMode === 'turtle_hybrid') return backtestTurtleHybrid;
    if (executionMode === 'signals_only') return backtestSignalsOnly;
    return backtestWithTpSl;
  }, [executionMode, backtestWithTpSl, backtestSignalsOnly, backtestTurtleS1, backtestTurtleS2, backtestTurtleHybrid]);

  // Combined daily data for simultaneous multi-curve chart visualization
  const combinedDailyData = useMemo(() => {
    if (!backtestWithTpSl) return [];
    const signalsMap = new Map<string, { returnPct: number; equity: number }>();
    if (backtestSignalsOnly) {
      backtestSignalsOnly.dailyData.forEach((d) => {
        signalsMap.set(d.date, { returnPct: d.strategyReturnPct, equity: d.strategyEquity });
      });
    }

    const s1Map = new Map<string, { returnPct: number; equity: number }>();
    if (backtestTurtleS1) {
      backtestTurtleS1.dailyData.forEach((d) => {
        s1Map.set(d.date, { returnPct: d.strategyReturnPct, equity: d.strategyEquity });
      });
    }

    const s2Map = new Map<string, { returnPct: number; equity: number }>();
    if (backtestTurtleS2) {
      backtestTurtleS2.dailyData.forEach((d) => {
        s2Map.set(d.date, { returnPct: d.strategyReturnPct, equity: d.strategyEquity });
      });
    }

    const hybridMap = new Map<string, { returnPct: number; equity: number }>();
    if (backtestTurtleHybrid) {
      backtestTurtleHybrid.dailyData.forEach((d) => {
        hybridMap.set(d.date, { returnPct: d.strategyReturnPct, equity: d.strategyEquity });
      });
    }

    const activeSim = backtestResult || backtestWithTpSl;
    const activeDataMap = new Map(activeSim.dailyData.map((d) => [d.date, d]));

    return backtestWithTpSl.dailyData.map((d) => {
      const sig = signalsMap.get(d.date);
      const s1 = s1Map.get(d.date);
      const s2 = s2Map.get(d.date);
      const hyb = hybridMap.get(d.date);
      const activePoint = activeDataMap.get(d.date);

      return {
        ...d,
        strategyWithTpSlReturnPct: d.strategyReturnPct,
        strategyWithTpSlEquity: d.strategyEquity,
        strategySignalsOnlyReturnPct: sig ? sig.returnPct : d.strategyReturnPct,
        strategySignalsOnlyEquity: sig ? sig.equity : d.strategyEquity,
        turtleS1ReturnPct: s1 ? s1.returnPct : 0,
        turtleS1Equity: s1 ? s1.equity : d.bhEquity,
        turtleS2ReturnPct: s2 ? s2.returnPct : 0,
        turtleS2Equity: s2 ? s2.equity : d.bhEquity,
        turtleHybridReturnPct: hyb ? hyb.returnPct : 0,
        turtleHybridEquity: hyb ? hyb.equity : d.bhEquity,
        strategyReturnPct: activePoint ? activePoint.strategyReturnPct : d.strategyReturnPct,
        strategyEquity: activePoint ? activePoint.strategyEquity : d.strategyEquity,
        inPosition: activePoint ? activePoint.inPosition : d.inPosition,
        action: activePoint ? activePoint.action : undefined,
        actionPrice: activePoint ? activePoint.actionPrice : undefined,
        actionNote: activePoint ? activePoint.actionNote : undefined,
      };
    });
  }, [backtestWithTpSl, backtestSignalsOnly, backtestTurtleS1, backtestTurtleS2, backtestTurtleHybrid, backtestResult]);

  if (!quote) {
    return (
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
        <p className="text-sm text-slate-300 font-mono">No hay datos cargados para {currentSymbol}. Vuelve al Dashboard o pulsa Reintentar.</p>
      </div>
    );
  }

  if (!backtestResult) {
    return (
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
        <RefreshCw className="h-8 w-8 text-cyan-400 animate-spin mb-3" />
        <p className="text-sm text-slate-300 font-mono">Cargando serie histórica de 6 meses para {currentSymbol}...</p>
      </div>
    );
  }

  const metrics = backtestResult.metrics;
  const trades = Array.isArray(backtestResult.trades) ? backtestResult.trades : [];
  const dailyData = Array.isArray(backtestResult.dailyData) ? backtestResult.dailyData : [];
  const startDate = backtestResult.startDate;
  const endDate = backtestResult.endDate;
  const totalDays = backtestResult.totalDays;

  // Filtered trades for the log table
  const filteredTrades = trades.filter((t) => {
    if (tradeFilter === 'winners') return t.isWinner;
    if (tradeFilter === 'losers') return !t.isWinner;
    return true;
  });

  const isStrategyWinner = metrics.netProfitPercent >= metrics.bhNetProfitPercent;
  const alphaColor = metrics.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400';

  // Export CSV of trades
  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Tipo',
      'Fecha Entrada',
      'Precio Entrada',
      'Fecha Salida',
      'Precio Salida',
      'Dias',
      'Motivo Cierre',
      'Beneficio %',
      'Beneficio $',
      'Beneficio Acumulado %',
      'Beneficio Acumulado $',
      'Capital Acumulado',
    ];

    const rows = trades.map((t) => [
      t.id,
      t.type,
      t.entryDate,
      t.entryPrice,
      t.exitDate,
      t.exitPrice,
      t.holdDays,
      `"${t.exitReason}"`,
      t.pnlPercent,
      t.pnlAmount,
      t.cumulativePnlPercent,
      t.cumulativePnlAmount,
      t.runningCapital,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Backtest_${timeframe}_${quote.symbol}_trades.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Parameter Controls Toolbar */}
      <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-3 flex-wrap">
                    <span>Simulación {timeframe === '3MO' ? '3 Meses (3MO)' : '6 Meses (6MO)'}: Operaciones & B&H</span>
                    <span
                      className="text-lg sm:text-xl md:text-2xl font-mono font-black px-4 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-200 border-2 border-cyan-400 shadow-lg shadow-cyan-950/60 tracking-wider inline-flex items-center gap-2"
                      title={quote.name ? `${quote.symbol} (${quote.name})` : quote.symbol}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-xs shadow-cyan-400" />
                      {quote.symbol}
                    </span>
                    {(() => {
                      const lastTrade = trades.length > 0 ? trades[trades.length - 1] : null;
                      const isHoldingAtEnd = lastTrade?.exitReason === 'Fin de Periodo (Cierre)';
                      const isSold = trades.length > 0 && !isHoldingAtEnd;
                      const isBought = trades.length > 0 && isHoldingAtEnd;
                      if (isSold && lastTrade) {
                        return (
                          <span
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold px-3 py-1 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40"
                            title={`Posición cerrada el ${lastTrade.exitDate} por ${lastTrade.exitReason} (${lastTrade.pnlPercent >= 0 ? '+' : ''}${lastTrade.pnlPercent}%)`}
                          >
                            <span className="w-2 h-2 rounded-full bg-rose-400" />
                            VENDIDO ({lastTrade.exitDate})
                          </span>
                        );
                      }
                      if (isBought && lastTrade) {
                        return (
                          <span
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            title={`Posición activa en cartera desde el ${lastTrade.entryDate}`}
                          >
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            COMPRADO (DESDE {lastTrade.entryDate})
                          </span>
                        );
                      }
                      return (
                        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold px-3 py-1 rounded-xl bg-slate-800 text-slate-400 border border-slate-700">
                          LIQUIDEZ
                        </span>
                      );
                    })()}
                  </h1>

                  {/* Timeframe Selector Pills */}
                  <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-slate-800">
                    <button
                      type="button"
                      id="btn-sim-timeframe-3mo"
                      onClick={() => setTimeframe('3MO')}
                      className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer ${
                        timeframe === '3MO'
                          ? 'bg-purple-500 text-white shadow-sm shadow-purple-500/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      3MO (Trimestre)
                    </button>
                    <button
                      type="button"
                      id="btn-sim-timeframe-6mo"
                      onClick={() => setTimeframe('6MO')}
                      className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer ${
                        timeframe === '6MO'
                          ? 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      6MO (Semestre)
                    </button>
                  </div>

                    {/* Execution Strategy Selector */}
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                      <button
                        type="button"
                        id="btn-sim-mode-with-tpsl"
                        onClick={() => setExecutionMode('with_tp_sl')}
                        className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          executionMode === 'with_tp_sl'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Tri-Ensemble Táctico protegido con Take Profit y Stop Loss óptimos"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Tri-Ensemble (TP/SL)</span>
                      </button>
                      <button
                        type="button"
                        id="btn-sim-mode-signals-only"
                        onClick={() => setExecutionMode('signals_only')}
                        className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          executionMode === 'signals_only'
                            ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Sin Take Profit ni Stop Loss. Salidas impulsadas únicamente por el consenso IA"
                      >
                        <Target className="h-4 w-4" />
                        <span>IA Pura</span>
                      </button>
                      <button
                        type="button"
                        id="btn-sim-mode-turtle-s1"
                        onClick={() => setExecutionMode('turtle_s1')}
                        className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          executionMode === 'turtle_s1'
                            ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Tortugas Sistema 1: Ruptura de Canal Donchian 20d, salida a los 10d, sizing por N y piramidación a +0.5N"
                      >
                        <span role="img" aria-label="turtle">🐢</span>
                        <span>Tortugas S1 (20d)</span>
                      </button>
                      <button
                        type="button"
                        id="btn-sim-mode-turtle-s2"
                        onClick={() => setExecutionMode('turtle_s2')}
                        className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          executionMode === 'turtle_s2'
                            ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Tortugas Sistema 2: Ruptura de Canal Donchian 55d, salida a los 20d, sizing por N y piramidación a +0.5N"
                      >
                        <span role="img" aria-label="turtle">🐢</span>
                        <span>Tortugas S2 (55d)</span>
                      </button>
                      <button
                        type="button"
                        id="btn-sim-mode-turtle-hybrid"
                        onClick={() => setExecutionMode('turtle_hybrid')}
                        className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          executionMode === 'turtle_hybrid'
                            ? 'bg-purple-500 text-white shadow-sm shadow-purple-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Tortuga Cuántica: Ruptura Donchian validada por Exponente de Hurst H > 0.54 para filtrar whipsaws"
                      >
                        <Sparkles className="h-4 w-4 text-purple-200" />
                        <span>Tortuga Cuántica (Hurst)</span>
                      </button>
                    </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 flex items-center gap-2 flex-wrap">
                  <span className="text-slate-400 font-medium">Activo analizado:</span>
                  <span className="font-mono text-cyan-300 font-black text-sm sm:text-base px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30">
                    {quote.symbol}
                  </span>
                  {quote.name && <span className="text-slate-300 font-semibold">({quote.name})</span>}
                  <span className="text-slate-600">·</span>
                  <span>
                    Periodo: <span className="font-mono text-white font-bold">{startDate}</span> al{' '}
                    <span className="font-mono text-white font-bold">{endDate}</span> ({totalDays} sesiones bursátiles)
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Calibrated Parameters Notice & Sync Button */}
        {calibratedTP !== null && calibratedSL !== null && (
          <div className="mt-3.5 p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 flex flex-wrap items-center justify-between gap-2.5 text-xs font-mono">
            <div className="flex items-center gap-2 text-purple-200">
              <Zap className="h-4 w-4 text-purple-400 shrink-0" />
              <span>
                Parámetros Tácticos de IA para <strong>{quote.symbol}</strong>:{' '}
                <strong className="text-emerald-300">TP +{calibratedTP}%</strong> ·{' '}
                <strong className="text-rose-300">SL -{calibratedSL}%</strong>
              </span>
            </div>
            <button
              type="button"
              id="btn-sync-ai-calibration"
              onClick={() => {
                setTakeProfitPct(calibratedTP);
                setStopLossPct(calibratedSL);
                setTimeframe('3MO');
              }}
              className="px-2.5 py-1 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 text-purple-200 border border-purple-400/50 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <Zap className="h-3 w-3 text-purple-300" />
              <span>Sincronizar con Calibración IA (3MO)</span>
            </button>
          </div>
        )}

        {/* Real-Time Algorithmic Position Status Banner */}
        {(() => {
          const lastTrade = trades.length > 0 ? trades[trades.length - 1] : null;
          const isHoldingAtEnd = lastTrade?.exitReason === 'Fin de Periodo (Cierre)';
          const isSold = trades.length > 0 && !isHoldingAtEnd;
          const isBought = trades.length > 0 && isHoldingAtEnd;

          return (
            <div
              className={`mt-3.5 p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono transition-all ${
                isSold
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : isBought
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-slate-800/40 border-slate-700/60 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isSold ? 'bg-rose-400' : isBought ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tracking-wide text-slate-200">
                      ESTADO ACTUAL ({timeframe}):
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-extrabold uppercase ${
                        isSold
                          ? 'bg-rose-500/25 text-rose-300 border border-rose-500/50'
                          : isBought
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {isSold ? 'VENDIDO (EN LIQUIDEZ)' : isBought ? 'COMPRADO (POSICIÓN ACTIVA)' : 'EN LIQUIDEZ'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-sans">
                    {isSold && lastTrade && (
                      <>
                        La posición en <strong>{quote.symbol}</strong> se cerró el <strong>{lastTrade.exitDate}</strong> a <strong>{formatCurrency(lastTrade.exitPrice, currency)}</strong> por {lastTrade.exitReason} ({lastTrade.pnlPercent >= 0 ? '+' : ''}{lastTrade.pnlPercent.toFixed(1)}%). La cartera permanece 100% en liquidez.
                      </>
                    )}
                    {isBought && lastTrade && (
                      <>
                        La posición en <strong>{quote.symbol}</strong> permanece abierta en cartera desde el <strong>{lastTrade.entryDate}</strong> (precio de compra: <strong>{formatCurrency(lastTrade.entryPrice, currency)}</strong>).
                      </>
                    )}
                    {!lastTrade && (
                      <>
                        No se ejecutaron operaciones en este periodo. Capital al 100% en liquidez.
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400 font-mono">
                  Sincronizado con Escáner y Cartera
                </span>
              </div>
            </div>
          );
        })()}

        {/* Execution Mode Context Banner */}
        {executionMode === 'signals_only' ? (
          <div className="mt-3.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
            <div className="flex items-start gap-2.5">
              <Target className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-emerald-300">
                  Modo Puro Activo: Salidas Exclusivas por Parámetros de Estrategia (Sin TP ni SL)
                </span>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Las órdenes se cierran <strong>únicamente</strong> por eventos técnicos intrínsecos: cruces bajistas SMA9/21, sobrecompra extrema con giro en RSI (&gt;72), o pérdida de soportes. Los umbrales fijos de TP y SL están desactivados.
                </p>
              </div>
            </div>
            <button
              type="button"
              id="btn-switch-to-with-tpsl"
              onClick={() => setExecutionMode('with_tp_sl')}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <ShieldCheck className="h-3 w-3" />
              <span>Activar Modo con TP/SL</span>
            </button>
          </div>
        ) : (
          <div className="mt-3.5 p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2 text-cyan-200">
              <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0" />
              <span>
                Modo Táctico con TP/SL Adaptativo: <strong>Take Profit +{takeProfitPct}%</strong> (dinámico: se extiende en Compra/Fuerte Compra; se vende en Mantener/Venta) y <strong>Stop Loss -{stopLossPct}%</strong> (Trailing protector).
              </span>
            </div>
            <button
              type="button"
              id="btn-switch-to-signals-only"
              onClick={() => setExecutionMode('signals_only')}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold transition cursor-pointer flex items-center gap-1"
            >
              <Target className="h-3 w-3" />
              <span>Simular Solo Señales (Sin TP/SL) →</span>
            </button>
          </div>
        )}

        {/* Dynamic Parameter Adjustment Console */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-3.5">
          {/* Header with Quick Presets */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400 shrink-0" />
              <div>
                <span className="text-xs font-bold text-white font-mono block">
                  Ajuste de Parámetros de Estrategia en Tiempo Real
                </span>
                <span className="text-[10px] text-cyan-300/90 font-mono">
                  ⚡ Recálculo instantáneo frente a Buy & Hold al mover cualquier control
                </span>
              </div>
            </div>

            {/* Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-slate-500 font-mono font-medium hidden md:inline">Presets:</span>
              <button
                type="button"
                onClick={() => handleApplyStrategyPreset('calibrated')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer border ${
                  strategyPreset === 'calibrated'
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border-slate-800'
                }`}
                title="Valores equilibrados calibrados por el comité de IA"
              >
                ⚡ Calibrado IA
              </button>
              <button
                type="button"
                onClick={() => handleApplyStrategyPreset('scalping')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer border ${
                  strategyPreset === 'scalping'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border-slate-800'
                }`}
                title="SMA 5/13, RSI 9p (35/72), TP +5.5%, SL -2.5%"
              >
                🚀 Scalping / Impulso
              </button>
              <button
                type="button"
                onClick={() => handleApplyStrategyPreset('swing')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer border ${
                  strategyPreset === 'swing'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border-slate-800'
                }`}
                title="SMA 12/34, RSI 21p (45/80), TP +12%, SL -5%"
              >
                📈 Swing / Tendencial
              </button>
              {strategyPreset === 'custom' && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  ✎ Personalizado
                </span>
              )}
            </div>
          </div>

          {/* Grid of Strategy Parameters: 4 cards (Technical Moving Averages, RSI Oscillator, Risk TP/SL, Account Capital) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1. Medias Móviles (SMA Rápida / Lenta) */}
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-bold flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
                  Medias Móviles (SMA)
                </span>
                <span className="text-[10px] text-cyan-400 font-bold bg-cyan-500/10 px-1.5 py-0.5 rounded">
                  {smaFastPeriod}d / {smaSlowPeriod}d
                </span>
              </div>

              {/* Slider SMA Fast */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>SMA Rápida:</span>
                  <span className="text-white font-bold">{smaFastPeriod} periodos</span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="25"
                  step="1"
                  value={smaFastPeriod}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setSmaFastPeriod(val);
                    if (val >= smaSlowPeriod) setSmaSlowPeriod(val + 3);
                    setStrategyPreset('custom');
                  }}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>

              {/* Slider SMA Slow */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>SMA Lenta (Soporte):</span>
                  <span className="text-white font-bold">{smaSlowPeriod} periodos</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="60"
                  step="1"
                  value={smaSlowPeriod}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setSmaSlowPeriod(val);
                    if (val <= smaFastPeriod) setSmaFastPeriod(Math.max(2, val - 3));
                    setStrategyPreset('custom');
                  }}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                />
              </div>

              <span className="text-[10px] text-slate-500 font-mono block">
                Cruce SMA {smaFastPeriod} &gt; {smaSlowPeriod} y soporte dinámico.
              </span>
            </div>

            {/* 2. Oscilador RSI (Periodo & Umbrales) */}
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-bold flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-amber-400" />
                  Oscilador RSI
                </span>
                <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded">
                  {rsiPeriod}p [{rsiOversoldThreshold} - {rsiOverboughtThreshold}]
                </span>
              </div>

              {/* Slider RSI Period */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Periodo Wilder:</span>
                  <span className="text-white font-bold">{rsiPeriod} barras</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="28"
                  step="1"
                  value={rsiPeriod}
                  onChange={(e) => {
                    setRsiPeriod(parseInt(e.target.value, 10));
                    setStrategyPreset('custom');
                  }}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
              </div>

              {/* Sliders RSI Oversold / Overbought */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Sobreventa:</span>
                    <span className="text-emerald-400 font-bold">{rsiOversoldThreshold}</span>
                  </div>
                  <input
                    type="range"
                    min="25"
                    max="50"
                    step="1"
                    value={rsiOversoldThreshold}
                    onChange={(e) => {
                      setRsiOversoldThreshold(parseInt(e.target.value, 10));
                      setStrategyPreset('custom');
                    }}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Sobrecompra:</span>
                    <span className="text-rose-400 font-bold">{rsiOverboughtThreshold}</span>
                  </div>
                  <input
                    type="range"
                    min="65"
                    max="85"
                    step="1"
                    value={rsiOverboughtThreshold}
                    onChange={(e) => {
                      setRsiOverboughtThreshold(parseInt(e.target.value, 10));
                      setStrategyPreset('custom');
                    }}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                  />
                </div>
              </div>

              <span className="text-[10px] text-slate-500 font-mono block">
                Filtra rebote &lt; {rsiOversoldThreshold} y techo de entrada &gt; {rsiOverboughtThreshold}.
              </span>
            </div>

            {/* 3. Take Profit & Stop Loss */}
            <div className={`bg-slate-950/60 border rounded-xl p-3 space-y-2.5 transition-opacity ${
              executionMode === 'signals_only' ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
            }`}>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-bold flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-emerald-400" />
                  Take Profit & Stop Loss
                </span>
                {executionMode === 'signals_only' ? (
                  <span className="text-[10px] font-mono text-slate-500 font-bold">DESACTIVADO</span>
                ) : (
                  <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                    +{takeProfitPct}% / -{stopLossPct}%
                  </span>
                )}
              </div>

              {/* Slider Take Profit */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Take Profit (TP):</span>
                  <span className="font-bold text-emerald-400 font-mono">+{takeProfitPct}%</span>
                </div>
                <input
                  type="range"
                  min="4.0"
                  max="16.0"
                  step="0.5"
                  value={takeProfitPct}
                  disabled={executionMode === 'signals_only'}
                  onChange={(e) => {
                    setTakeProfitPct(parseFloat(e.target.value));
                    setStrategyPreset('custom');
                  }}
                  className={`w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 ${
                    executionMode === 'signals_only' ? 'cursor-not-allowed opacity-40' : ''
                  }`}
                />
              </div>

              {/* Slider Stop Loss */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Stop Loss (SL):</span>
                  <span className="font-bold text-rose-400 font-mono">-{stopLossPct}%</span>
                </div>
                <input
                  type="range"
                  min="2.0"
                  max="8.0"
                  step="0.5"
                  value={stopLossPct}
                  disabled={executionMode === 'signals_only'}
                  onChange={(e) => {
                    setStopLossPct(parseFloat(e.target.value));
                    setStrategyPreset('custom');
                  }}
                  className={`w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500 ${
                    executionMode === 'signals_only' ? 'cursor-not-allowed opacity-40' : ''
                  }`}
                />
              </div>

              <span className="text-[10px] text-slate-500 font-mono block">
                {executionMode === 'signals_only'
                  ? 'Salida exclusivamente por reversión cuántica de señal'
                  : 'TP dinámico adaptativo con trailing de beneficios'}
              </span>
            </div>

            {/* 4. Capital Inicial & Exportación */}
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 flex flex-col justify-between space-y-2.5">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1.5 flex items-center justify-between">
                  <span>Capital de la Cuenta</span>
                  <span className="font-bold text-white font-mono">{formatCurrency(initialCapital, currency)}</span>
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {[10000, 25000, 50000, 100000].map((cap) => (
                    <button
                      key={cap}
                      id={`btn-cap-${cap}`}
                      onClick={() => setInitialCapital(cap)}
                      className={`py-1 rounded-lg text-[10px] font-mono font-semibold transition cursor-pointer ${
                        initialCapital === cap
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      {cap >= 1000 ? `${cap / 1000}k` : cap}
                    </button>
                  ))}
                </div>
              </div>

              <button
                id="btn-export-trades-csv"
                onClick={handleExportCSV}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-medium transition cursor-pointer border border-slate-700"
              >
                <Download className="h-3.5 w-3.5 text-cyan-400" />
                <span>Exportar Operaciones (CSV)</span>
              </button>
            </div>
          </div>

          {/* REAL-TIME IMPACT BAR VS BUY & HOLD */}
          {metrics && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-cyan-500/30 flex flex-col lg:flex-row items-center justify-between gap-3 text-xs sm:text-sm font-mono shadow-md">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500" />
                </span>
                <span className="text-white font-bold text-xs sm:text-sm">Rendimiento en Tiempo Real vs Buy & Hold:</span>
                <span className={`px-3 py-1 rounded-md text-xs sm:text-sm font-bold border ${
                  metrics.netProfitPercent >= metrics.bhNetProfitPercent
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                }`}>
                  {metrics.netProfitPercent >= metrics.bhNetProfitPercent
                    ? `✓ Superando a B&H (+${metrics.alphaPercent}%)`
                    : `⚠ Por debajo de B&H (${metrics.alphaPercent}%)`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm font-mono">
                <div className="bg-slate-950/80 px-3 py-1.5 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-xs font-semibold">Estrategia:</span>
                  <span className={`font-bold text-sm sm:text-base ${metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {metrics.netProfitPercent >= 0 ? '+' : ''}{metrics.netProfitPercent}%
                  </span>
                </div>
                <div className="bg-slate-950/80 px-3 py-1.5 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-xs font-semibold">Buy & Hold:</span>
                  <span className={`font-bold text-sm sm:text-base ${metrics.bhNetProfitPercent >= 0 ? 'text-slate-200' : 'text-rose-400'}`}>
                    {metrics.bhNetProfitPercent >= 0 ? '+' : ''}{metrics.bhNetProfitPercent}%
                  </span>
                </div>
                <div className="bg-slate-950/80 px-3 py-1.5 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-xs font-semibold">Alfa Generado:</span>
                  <span className={`font-bold text-sm sm:text-base ${metrics.alphaPercent >= 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
                    {metrics.alphaPercent >= 0 ? '+' : ''}{metrics.alphaPercent}%
                  </span>
                </div>
                <div className="bg-slate-950/80 px-3 py-1.5 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-xs font-semibold">Max Drawdown:</span>
                  <span className="font-bold text-sm sm:text-base text-slate-200">
                    -{metrics.maxDrawdownPercent}% <span className="text-slate-400 font-normal text-xs">(B&H -{metrics.bhMaxDrawdownPercent}%)</span>
                  </span>
                </div>
                <div className="bg-slate-950/80 px-3 py-1.5 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-xs font-semibold">Win Rate:</span>
                  <span className="font-bold text-sm sm:text-base text-emerald-400">
                    {metrics.winRate}% ({metrics.winningTrades}/{metrics.totalTrades})
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Dynamic Triggers Breakdown Banner */}
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs font-mono">
            <div className="text-slate-300 font-semibold mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                <span>Condiciones de Disparo Calibradas (SMA {smaFastPeriod}/{smaSlowPeriod} · RSI {rsiPeriod}):</span>
              </div>
              <span className="text-[10px] text-slate-400 font-normal hidden sm:inline">
                Actualizado dinámicamente con los parámetros seleccionados
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
              <div className="space-y-1.5">
                <span className="text-emerald-400 font-bold block">✓ Triggers de Compra:</span>
                <ul className="space-y-1 text-slate-400 list-disc list-inside">
                  <li><strong className="text-slate-200">Continuación de Tendencia:</strong> SMA{smaFastPeriod} &gt; SMA{smaSlowPeriod}, precio &gt; SMA{smaSlowPeriod} y P(Bull) &ge; 40% en HQMM.</li>
                  <li><strong className="text-slate-200">Incepción de Régimen:</strong> Apertura inicial si el activo ya arrancó en régimen alcista confirmado.</li>
                  <li><strong className="text-slate-200">Ruptura Momentum / Cruce SMA:</strong> Nuevos máximos o cruce alcista SMA{smaFastPeriod} &gt; SMA{smaSlowPeriod}.</li>
                  <li><strong className="text-slate-200">Rebote en Corrección:</strong> Retesteo de soporte en SMA{smaSlowPeriod} con RSI entre {rsiOversoldThreshold} y 56.</li>
                </ul>
              </div>
              <div className="space-y-1.5">
                <span className="text-rose-400 font-bold block">✕ Criterios de Salida:</span>
                <ul className="space-y-1 text-slate-400 list-disc list-inside">
                  <li><strong className="text-slate-200">Take Profit Dinámico:</strong> Al tocar +{takeProfitPct}%, se comprueba recomendación: si es Compra/Fuerte Compra, NO se vende (trailing protector). Se vende si es Mantener/Venta.</li>
                  <li><strong className="text-slate-200">Stop Loss:</strong> Corte estricto de riesgo (-{stopLossPct}%) o Stop Loss Trailing protegido.</li>
                  <li><strong className="text-slate-200">Giro Bajista HQMM:</strong> P(Bear) &ge; 52% con colapso de coherencia cuántica.</li>
                  <li><strong className="text-slate-200">Pérdida de Soporte:</strong> Caída bajo SMA{smaSlowPeriod} con RSI &lt; {rsiOversoldThreshold + 6}.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recursive Self-Improvement Engine Panel */}
      <RecursiveOptimizationPanel
        quote={quote}
        forecastData={forecastData}
        currentTakeProfit={takeProfitPct}
        currentStopLoss={stopLossPct}
        onApplyParameters={(tp, sl, weights, playbook) => {
          setTakeProfitPct(tp);
          setStopLossPct(sl);
          if (weights && onUpdateTacticalPlaybook) {
            onUpdateTacticalPlaybook(weights, playbook);
          }
        }}
        currency={currency}
      />

      {/* 2. Executive Scorecards: Strategy vs Buy & Hold Direct Contrast */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CARD 1: Estrategia Cuántica */}
        <div
          className={`rounded-2xl p-5 border relative overflow-hidden transition ${
            isStrategyWinner
              ? 'bg-gradient-to-b from-cyan-950/40 via-slate-900 to-slate-950 border-cyan-500/40 shadow-md shadow-cyan-950/30'
              : 'bg-slate-900/90 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
              {executionMode === 'signals_only' ? (
                <>
                  <Target className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">Estrategia Sin TP/SL (Pura)</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 text-cyan-400" />
                  <span className="text-cyan-300">Estrategia con TP/SL Táctico</span>
                </>
              )}
            </span>
            {isStrategyWinner && (
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${
                executionMode === 'signals_only'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
              }`}>
                Ganador
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-2">
            <span
              className={`text-3xl sm:text-4xl font-black font-mono tracking-tight ${
                metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {metrics.netProfitPercent >= 0 ? '+' : ''}
              {metrics.netProfitPercent}%
            </span>
            <span className="text-xs sm:text-sm font-mono text-slate-300 font-semibold">
              ({metrics.netProfitAmount >= 0 ? '+' : ''}
              {formatCurrency(metrics.netProfitAmount, currency)})
            </span>
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Capital Final:</span>
            <span className="text-white font-bold">{formatCurrency(metrics.finalCapital, currency)}</span>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Exceso vs B&H (Alpha):</span>
            <span className={`font-bold ${alphaColor}`}>
              {metrics.alphaPercent >= 0 ? '+' : ''}
              {metrics.alphaPercent}%
            </span>
          </div>
        </div>

        {/* CARD 2: Buy & Hold (B&H) Benchmark */}
        <div
          className={`rounded-2xl p-5 border relative overflow-hidden transition ${
            !isStrategyWinner
              ? 'bg-gradient-to-b from-amber-950/40 via-slate-900 to-slate-950 border-amber-500/40 shadow-md shadow-amber-950/30'
              : 'bg-slate-900/90 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs sm:text-sm font-mono text-slate-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-slate-400" />
              Benchmark Buy & Hold (B&H)
            </span>
            {!isStrategyWinner && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Mayor Retorno
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-2">
            <span
              className={`text-3xl sm:text-4xl font-black font-mono tracking-tight ${
                metrics.bhNetProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {metrics.bhNetProfitPercent >= 0 ? '+' : ''}
              {metrics.bhNetProfitPercent}%
            </span>
            <span className="text-xs sm:text-sm font-mono text-slate-300 font-semibold">
              ({metrics.bhNetProfitAmount >= 0 ? '+' : ''}
              {formatCurrency(metrics.bhNetProfitAmount, currency)})
            </span>
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Capital Final B&H:</span>
            <span className="text-white font-bold">{formatCurrency(metrics.bhFinalCapital, currency)}</span>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Estrategia Pasiva:</span>
            <span className="text-slate-200 font-medium">100% Expuesta al Mercado</span>
          </div>
        </div>

        {/* CARD 3: Win Rate & Trades */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs sm:text-sm font-mono text-slate-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Award className="h-4 w-4 text-emerald-400" />
              Tasa de Acierto (Win Rate)
            </span>
            <span className="text-xs sm:text-sm font-mono text-emerald-400 font-bold">{metrics.winRate}%</span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black font-mono text-white tracking-tight">
              {metrics.winningTrades} / {metrics.totalTrades}
            </span>
            <span className="text-xs sm:text-sm font-mono text-slate-300 font-semibold">Ops Ganadoras</span>
          </div>

          {/* Win rate visual bar */}
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-3">
            <div
              className="bg-emerald-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, metrics.winRate))}%` }}
            />
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Profit Factor:</span>
            <span className="text-cyan-300 font-bold text-sm sm:text-base">{metrics.profitFactor}x</span>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Ratio R/R Realizado:</span>
            <span className="text-slate-200 font-bold">{metrics.riskRewardRealized} : 1</span>
          </div>
        </div>

        {/* CARD 4: Riesgo & Drawdown */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs sm:text-sm font-mono text-slate-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              Máximo Drawdown (MDD)
            </span>
            <span className="text-xs sm:text-sm font-mono text-rose-400 font-bold">-{metrics.maxDrawdownPercent}%</span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black font-mono text-slate-200 tracking-tight">
              {metrics.maxDrawdownPercent < metrics.bhMaxDrawdownPercent ? (
                <span className="text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="h-7 w-7 inline" />
                  Menor Riesgo
                </span>
              ) : (
                <span>Riesgo Par</span>
              )}
            </span>
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Drawdown B&H:</span>
            <span className="text-rose-400 font-bold text-sm sm:text-base">-{metrics.bhMaxDrawdownPercent}%</span>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs sm:text-sm font-mono">
            <span className="text-slate-300 font-semibold">Días en Mercado:</span>
            <span className="text-cyan-300 font-bold">
              {metrics.exposurePercent}% ({metrics.exposureDays} de {totalDays} días)
            </span>
          </div>
        </div>
      </div>

      {/* Execution Models Comparison Panel: Con TP/SL vs Sin TP/SL vs Buy & Hold */}
      {backtestWithTpSl && backtestSignalsOnly && (
        <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-5 shadow-lg shadow-black/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Layers className="h-4 w-4 text-cyan-400" />
                Comparativa de Modelos de Ejecución en{' '}
                <span className="font-mono text-cyan-300 font-extrabold px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30">
                  {quote.symbol}
                </span>{' '}
                ({timeframe})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Impacto real en la rentabilidad, tasa de acierto y drawdown al operar con Take Profit y Stop Loss fijos versus operar solo por señales de la estrategia.
              </p>
            </div>
            <div className="inline-flex p-0.5 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
              <button
                type="button"
                id="btn-compare-select-with-tpsl"
                onClick={() => setExecutionMode('with_tp_sl')}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${
                  executionMode === 'with_tp_sl'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Ver Con TP/SL
              </button>
              <button
                type="button"
                id="btn-compare-select-signals-only"
                onClick={() => setExecutionMode('signals_only')}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${
                  executionMode === 'signals_only'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Ver Sin TP/SL
              </button>
            </div>
          </div>

          {/* 3 Model Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono">
            {/* Model 1: Con TP/SL */}
            <div
              onClick={() => setExecutionMode('with_tp_sl')}
              className={`rounded-xl p-4 border transition cursor-pointer ${
                executionMode === 'with_tp_sl'
                  ? 'bg-cyan-950/30 border-cyan-500/50 shadow-md shadow-cyan-950/40 ring-1 ring-cyan-500/30'
                  : 'bg-slate-950/50 border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <ShieldCheck className="h-4 w-4 text-cyan-400" />
                  Modelo con TP / SL
                </span>
                {executionMode === 'with_tp_sl' ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    ACTIVO
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 font-semibold hover:text-slate-400">
                    Click para activar
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                Salida por TP (+{takeProfitPct}%), SL (-{stopLossPct}%) o giro de tendencia.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Retorno Neto:</span>
                  <span className={`font-bold text-sm ${backtestWithTpSl.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestWithTpSl.metrics.netProfitPercent >= 0 ? '+' : ''}
                    {backtestWithTpSl.metrics.netProfitPercent}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Capital Resultante:</span>
                  <span className="text-white font-bold">{formatCurrency(backtestWithTpSl.metrics.finalCapital, currency)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Tasa de Acierto (Win Rate):</span>
                  <span className="text-cyan-300 font-semibold">
                    {backtestWithTpSl.metrics.winRate}% ({backtestWithTpSl.metrics.winningTrades}/{backtestWithTpSl.metrics.totalTrades})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Profit Factor:</span>
                  <span className="text-slate-200 font-semibold">{backtestWithTpSl.metrics.profitFactor}x</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Máximo Drawdown:</span>
                  <span className="text-rose-400 font-bold">-{backtestWithTpSl.metrics.maxDrawdownPercent}%</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                  <span className="text-slate-400">Días en Mercado:</span>
                  <span className="text-slate-300">{backtestWithTpSl.metrics.exposurePercent}%</span>
                </div>
              </div>
            </div>

            {/* Model 2: Sin TP/SL (Puro Time-LLM & Quantum HQMM) */}
            <div
              onClick={() => setExecutionMode('signals_only')}
              className={`rounded-xl p-4 border transition cursor-pointer ${
                executionMode === 'signals_only'
                  ? 'bg-emerald-950/30 border-emerald-500/50 shadow-md shadow-emerald-950/40 ring-1 ring-emerald-500/30'
                  : 'bg-slate-950/50 border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <Target className="h-4 w-4 text-emerald-400" />
                  Sin TP/SL (Puro Time-LLM & HQMM)
                </span>
                {executionMode === 'signals_only' ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    ACTIVO
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 font-semibold hover:text-slate-400">
                    Click para activar
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                Salida algorítmica por colapso de régimen HQMM (P_Bear), pico de entropía de Von Neumann, inflexión Time-LLM o agotamiento fractal Hurst.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Retorno Neto:</span>
                  <span className={`font-bold text-sm ${backtestSignalsOnly.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestSignalsOnly.metrics.netProfitPercent >= 0 ? '+' : ''}
                    {backtestSignalsOnly.metrics.netProfitPercent}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Capital Resultante:</span>
                  <span className="text-white font-bold">{formatCurrency(backtestSignalsOnly.metrics.finalCapital, currency)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Tasa de Acierto (Win Rate):</span>
                  <span className="text-emerald-300 font-semibold">
                    {backtestSignalsOnly.metrics.winRate}% ({backtestSignalsOnly.metrics.winningTrades}/{backtestSignalsOnly.metrics.totalTrades})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Profit Factor:</span>
                  <span className="text-slate-200 font-semibold">{backtestSignalsOnly.metrics.profitFactor}x</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Máximo Drawdown:</span>
                  <span className="text-rose-400 font-bold">-{backtestSignalsOnly.metrics.maxDrawdownPercent}%</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                  <span className="text-slate-400">Días en Mercado:</span>
                  <span className="text-slate-300">{backtestSignalsOnly.metrics.exposurePercent}%</span>
                </div>
              </div>
            </div>

            {/* Model 3: Buy & Hold Benchmark */}
            <div className="rounded-xl p-4 border border-slate-800/80 bg-slate-950/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <BarChart3 className="h-4 w-4 text-purple-400" />
                  Benchmark Buy & Hold
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  PASIVO
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                Comprar en el día 1 y mantener la posición hasta el final del periodo sin vender.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Retorno Neto:</span>
                  <span className={`font-bold text-sm ${backtestWithTpSl.metrics.bhNetProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestWithTpSl.metrics.bhNetProfitPercent >= 0 ? '+' : ''}
                    {backtestWithTpSl.metrics.bhNetProfitPercent}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Capital Resultante:</span>
                  <span className="text-white font-bold">{formatCurrency(backtestWithTpSl.metrics.bhFinalCapital, currency)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Tasa de Acierto:</span>
                  <span className="text-slate-400">N/A (Sin ventas intermedias)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Operaciones Totales:</span>
                  <span className="text-slate-300 font-semibold">1 (Entrada inicial)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Máximo Drawdown:</span>
                  <span className="text-rose-400 font-bold">-{backtestWithTpSl.metrics.bhMaxDrawdownPercent}%</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                  <span className="text-slate-400">Días en Mercado:</span>
                  <span className="text-slate-300">100% (Exposición continua)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Comparative Synthesis Insight */}
          {(() => {
            const diffReturn = Number((backtestSignalsOnly.metrics.netProfitPercent - backtestWithTpSl.metrics.netProfitPercent).toFixed(2));
            const diffDrawdown = Number((backtestSignalsOnly.metrics.maxDrawdownPercent - backtestWithTpSl.metrics.maxDrawdownPercent).toFixed(2));
            return (
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Diferencial Sin TP/SL vs Con TP/SL:</span>
                  <span className={`font-bold ${diffReturn >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {diffReturn >= 0 ? '+' : ''}{diffReturn}% Retorno
                  </span>
                  <span className="text-slate-600">|</span>
                  <span className="text-slate-400">Diferencial Riesgo (DD):</span>
                  <span className={`font-bold ${diffDrawdown <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {diffDrawdown > 0 ? `+${diffDrawdown}% más riesgo` : `${diffDrawdown}% menor riesgo`}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {diffReturn > 0
                    ? `En ${quote.symbol}, permitir que las tendencias corran sin TP fijo generó mayor rentabilidad neta.`
                    : `En ${quote.symbol}, los límites tácticos de TP/SL protegieron mejor los beneficios ante giros repentinos.`}
                </div>
              </div>
            );
          })()}

          {/* Architecture Card: What role do Time-LLM, HQMM & Fractal play in Pure Strategy */}
          <div className="mt-2 p-4 rounded-xl bg-slate-950/90 border border-slate-800/90 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-cyan-400 font-mono font-bold text-xs">
                <Zap className="h-4 w-4 text-cyan-400" />
                <span>Arquitectura del Modelo Sin TP/SL: Papel de Time-LLM, HQMM y Fractal Mandelbrot</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
                <span>Ponderación Comité:</span>
                <span className="text-purple-300 font-bold">
                  Time-LLM: {Math.round((backtestSignalsOnly.parameters.weightTimeLLM ?? 0.55) * 100)}%
                </span>
                <span className="text-slate-600">/</span>
                <span className="text-amber-300 font-bold">
                  HQMM: {Math.round((backtestSignalsOnly.parameters.weightQuantumHQMM ?? 0.45) * 100)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
              {/* Factor 1: Time-LLM */}
              <div className="p-3 rounded-lg bg-slate-900/80 border border-purple-500/20 space-y-1.5">
                <div className="flex items-center justify-between text-purple-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-purple-400" />
                    Time-LLM (Red Neuronal)
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">
                    Inercia & Velocidad
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Evalúa la aceleración autoregresiva a 5 y 10 sesiones. Si la velocidad sufre una inflexión brusca a la baja (<strong className="text-purple-200">v_5d &lt; -1.5%</strong>), ejecuta la salida preventiva por <strong className="text-purple-200">&apos;Inflexión Bajista Time-LLM&apos;</strong>.
                </p>
              </div>

              {/* Factor 2: HQMM */}
              <div className="p-3 rounded-lg bg-slate-900/80 border border-amber-500/20 space-y-1.5">
                <div className="flex items-center justify-between text-amber-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    Quantum HQMM (Estados)
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                    S(ρ) = {backtestSignalsOnly.parameters.avgVonNeumannEntropy?.toFixed(2) ?? '0.65'}
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Modela la matriz de densidad ρ(t) en ℂ³. Si la probabilidad bajista colapsa (<strong className="text-amber-200">P_Bear ≥ 52%</strong>) o la entropía de Von Neumann supera el umbral crítico (<strong className="text-amber-200">S ≥ 0.68</strong>), liquida por <strong className="text-amber-200">&apos;Colapso Bajista HQMM&apos;</strong> o <strong className="text-amber-200">&apos;Pico Entropía Cuántica&apos;</strong>.
                </p>
              </div>

              {/* Factor 3: Mandelbrot Hurst */}
              <div className="p-3 rounded-lg bg-slate-900/80 border border-cyan-500/20 space-y-1.5">
                <div className="flex items-center justify-between text-cyan-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    Fractal Mandelbrot (H)
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                    H = {backtestSignalsOnly.parameters.hurstExponent?.toFixed(3) ?? '0.52'}
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Si <strong className="text-cyan-200">H &gt; 0.55 (Persistente)</strong>, la estrategia no corta las ganancias con TP artificiales y acompaña la tendencia. Si <strong className="text-cyan-200">H &lt; 0.46 (Anti-persistente)</strong>, sale por <strong className="text-cyan-200">&apos;Agotamiento Fractal Hurst&apos;</strong> en sobrecompra.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Strategy Quantitative Scorecard */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-400" />
              Matriz Comparativa Multi-Estrategia: Tri-Ensemble vs Tortugas vs Buy & Hold
            </h3>
            <p className="text-xs text-slate-400">
              Evaluación empírica con capital base de {formatCurrency(initialCapital, currency)}. Haz clic en cualquier estrategia para activar su simulación detallada.
            </p>
          </div>
          <span className="text-[11px] font-mono text-cyan-300 font-bold bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-full self-start sm:self-auto">
            Periodo: {timeframe}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm font-mono">
            <thead>
              <tr className="border-b border-slate-800 text-slate-300 text-xs uppercase font-bold tracking-wider">
                <th className="pb-3 px-2 font-bold">Estrategia</th>
                <th className="pb-3 px-2 font-bold">Rendimiento Neto</th>
                <th className="pb-3 px-2 font-bold">Capital Final</th>
                <th className="pb-3 px-2 font-bold">Max Drawdown</th>
                <th className="pb-3 px-2 font-bold">Win Rate</th>
                <th className="pb-3 px-2 font-bold">Profit Factor</th>
                <th className="pb-3 px-2 font-bold">Trades</th>
                <th className="pb-3 px-2 font-bold">Alfa vs B&H</th>
                <th className="pb-3 px-2 font-bold text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {/* Row 1: Tri-Ensemble With TP/SL */}
              {backtestWithTpSl && (
                <tr
                  onClick={() => setExecutionMode('with_tp_sl')}
                  className={`hover:bg-slate-800/50 transition cursor-pointer ${
                    executionMode === 'with_tp_sl' ? 'bg-cyan-500/10 font-semibold' : ''
                  }`}
                >
                  <td className="py-2.5 text-white flex items-center gap-1.5">
                    <span className="text-cyan-400">⚡</span>
                    <span>Tri-Ensemble Táctico (TP/SL)</span>
                  </td>
                  <td className={`py-2.5 font-bold ${backtestWithTpSl.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestWithTpSl.metrics.netProfitPercent >= 0 ? '+' : ''}{backtestWithTpSl.metrics.netProfitPercent}%
                  </td>
                  <td className="py-2.5 text-slate-200">
                    {formatCurrency(backtestWithTpSl.metrics.finalCapital, currency)}
                  </td>
                  <td className="py-2.5 text-amber-400">
                    -{backtestWithTpSl.metrics.maxDrawdownPercent}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestWithTpSl.metrics.winRate}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestWithTpSl.metrics.profitFactor}
                  </td>
                  <td className="py-2.5 text-slate-400">
                    {backtestWithTpSl.metrics.totalTrades}
                  </td>
                  <td className={`py-2.5 font-bold ${backtestWithTpSl.metrics.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestWithTpSl.metrics.alphaPercent >= 0 ? '+' : ''}{backtestWithTpSl.metrics.alphaPercent}%
                  </td>
                  <td className="py-2.5 text-right">
                    {executionMode === 'with_tp_sl' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">ACTIVO</span>
                    ) : (
                      <span className="text-slate-500 hover:text-slate-300 text-[10px]">Seleccionar</span>
                    )}
                  </td>
                </tr>
              )}

              {/* Row 2: Signals Only */}
              {backtestSignalsOnly && (
                <tr
                  onClick={() => setExecutionMode('signals_only')}
                  className={`hover:bg-slate-800/50 transition cursor-pointer ${
                    executionMode === 'signals_only' ? 'bg-emerald-500/10 font-semibold' : ''
                  }`}
                >
                  <td className="py-2.5 text-white flex items-center gap-1.5">
                    <span className="text-emerald-400">🎯</span>
                    <span>IA Pura (Sin TP/SL)</span>
                  </td>
                  <td className={`py-2.5 font-bold ${backtestSignalsOnly.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestSignalsOnly.metrics.netProfitPercent >= 0 ? '+' : ''}{backtestSignalsOnly.metrics.netProfitPercent}%
                  </td>
                  <td className="py-2.5 text-slate-200">
                    {formatCurrency(backtestSignalsOnly.metrics.finalCapital, currency)}
                  </td>
                  <td className="py-2.5 text-amber-400">
                    -{backtestSignalsOnly.metrics.maxDrawdownPercent}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestSignalsOnly.metrics.winRate}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestSignalsOnly.metrics.profitFactor}
                  </td>
                  <td className="py-2.5 text-slate-400">
                    {backtestSignalsOnly.metrics.totalTrades}
                  </td>
                  <td className={`py-2.5 font-bold ${backtestSignalsOnly.metrics.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestSignalsOnly.metrics.alphaPercent >= 0 ? '+' : ''}{backtestSignalsOnly.metrics.alphaPercent}%
                  </td>
                  <td className="py-2.5 text-right">
                    {executionMode === 'signals_only' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">ACTIVO</span>
                    ) : (
                      <span className="text-slate-500 hover:text-slate-300 text-[10px]">Seleccionar</span>
                    )}
                  </td>
                </tr>
              )}

              {/* Row 3: Turtle System 1 */}
              {backtestTurtleS1 && (
                <tr
                  onClick={() => setExecutionMode('turtle_s1')}
                  className={`hover:bg-slate-800/50 transition cursor-pointer ${
                    executionMode === 'turtle_s1' ? 'bg-amber-500/10 font-semibold' : ''
                  }`}
                >
                  <td className="py-2.5 text-white flex items-center gap-1.5">
                    <span>🐢</span>
                    <span>Tortugas Sistema 1 (20d / 10d)</span>
                  </td>
                  <td className={`py-2.5 font-bold ${backtestTurtleS1.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestTurtleS1.metrics.netProfitPercent >= 0 ? '+' : ''}{backtestTurtleS1.metrics.netProfitPercent}%
                  </td>
                  <td className="py-2.5 text-slate-200">
                    {formatCurrency(backtestTurtleS1.metrics.finalCapital, currency)}
                  </td>
                  <td className="py-2.5 text-amber-400">
                    -{backtestTurtleS1.metrics.maxDrawdownPercent}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestTurtleS1.metrics.winRate}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestTurtleS1.metrics.profitFactor}
                  </td>
                  <td className="py-2.5 text-slate-400">
                    {backtestTurtleS1.metrics.totalTrades}
                  </td>
                  <td className={`py-2.5 font-bold ${backtestTurtleS1.metrics.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestTurtleS1.metrics.alphaPercent >= 0 ? '+' : ''}{backtestTurtleS1.metrics.alphaPercent}%
                  </td>
                  <td className="py-2.5 text-right">
                    {executionMode === 'turtle_s1' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">ACTIVO</span>
                    ) : (
                      <span className="text-slate-500 hover:text-slate-300 text-[10px]">Seleccionar</span>
                    )}
                  </td>
                </tr>
              )}

              {/* Row 4: Turtle System 2 */}
              {backtestTurtleS2 && (
                <tr
                  onClick={() => setExecutionMode('turtle_s2')}
                  className={`hover:bg-slate-800/50 transition cursor-pointer ${
                    executionMode === 'turtle_s2' ? 'bg-orange-500/10 font-semibold' : ''
                  }`}
                >
                  <td className="py-2.5 text-white flex items-center gap-1.5">
                    <span>🐢</span>
                    <span>Tortugas Sistema 2 (55d / 20d)</span>
                  </td>
                  <td className={`py-2.5 font-bold ${backtestTurtleS2.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestTurtleS2.metrics.netProfitPercent >= 0 ? '+' : ''}{backtestTurtleS2.metrics.netProfitPercent}%
                  </td>
                  <td className="py-2.5 text-slate-200">
                    {formatCurrency(backtestTurtleS2.metrics.finalCapital, currency)}
                  </td>
                  <td className="py-2.5 text-amber-400">
                    -{backtestTurtleS2.metrics.maxDrawdownPercent}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestTurtleS2.metrics.winRate}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestTurtleS2.metrics.profitFactor}
                  </td>
                  <td className="py-2.5 text-slate-400">
                    {backtestTurtleS2.metrics.totalTrades}
                  </td>
                  <td className={`py-2.5 font-bold ${backtestTurtleS2.metrics.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestTurtleS2.metrics.alphaPercent >= 0 ? '+' : ''}{backtestTurtleS2.metrics.alphaPercent}%
                  </td>
                  <td className="py-2.5 text-right">
                    {executionMode === 'turtle_s2' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-300 border border-orange-500/30">ACTIVO</span>
                    ) : (
                      <span className="text-slate-500 hover:text-slate-300 text-[10px]">Seleccionar</span>
                    )}
                  </td>
                </tr>
              )}

              {/* Row 5: Turtle Hybrid */}
              {backtestTurtleHybrid && (
                <tr
                  onClick={() => setExecutionMode('turtle_hybrid')}
                  className={`hover:bg-slate-800/50 transition cursor-pointer ${
                    executionMode === 'turtle_hybrid' ? 'bg-purple-500/10 font-semibold' : ''
                  }`}
                >
                  <td className="py-2.5 text-white flex items-center gap-1.5">
                    <span className="text-purple-400">⚛️</span>
                    <span>Tortuga Cuántica (Filtro Hurst)</span>
                  </td>
                  <td className={`py-2.5 font-bold ${backtestTurtleHybrid.metrics.netProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestTurtleHybrid.metrics.netProfitPercent >= 0 ? '+' : ''}{backtestTurtleHybrid.metrics.netProfitPercent}%
                  </td>
                  <td className="py-2.5 text-slate-200">
                    {formatCurrency(backtestTurtleHybrid.metrics.finalCapital, currency)}
                  </td>
                  <td className="py-2.5 text-amber-400">
                    -{backtestTurtleHybrid.metrics.maxDrawdownPercent}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestTurtleHybrid.metrics.winRate}%
                  </td>
                  <td className="py-2.5 text-slate-300">
                    {backtestTurtleHybrid.metrics.profitFactor}
                  </td>
                  <td className="py-2.5 text-slate-400">
                    {backtestTurtleHybrid.metrics.totalTrades}
                  </td>
                  <td className={`py-2.5 font-bold ${backtestTurtleHybrid.metrics.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {backtestTurtleHybrid.metrics.alphaPercent >= 0 ? '+' : ''}{backtestTurtleHybrid.metrics.alphaPercent}%
                  </td>
                  <td className="py-2.5 text-right">
                    {executionMode === 'turtle_hybrid' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30">ACTIVO</span>
                    ) : (
                      <span className="text-slate-500 hover:text-slate-300 text-[10px]">Seleccionar</span>
                    )}
                  </td>
                </tr>
              )}

              {/* Row 6: Buy & Hold Benchmark */}
              <tr className="bg-slate-950/40 text-slate-400">
                <td className="py-2.5 flex items-center gap-1.5 text-purple-300">
                  <span>📊</span>
                  <span>Buy & Hold (Referencia Pasiva)</span>
                </td>
                <td className={`py-2.5 font-bold ${metrics.bhNetProfitPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {metrics.bhNetProfitPercent >= 0 ? '+' : ''}{metrics.bhNetProfitPercent}%
                </td>
                <td className="py-2.5 text-slate-300">
                  {formatCurrency(metrics.bhFinalCapital, currency)}
                </td>
                <td className="py-2.5 text-rose-400">
                  -{metrics.bhMaxDrawdownPercent}%
                </td>
                <td className="py-2.5 text-slate-500">—</td>
                <td className="py-2.5 text-slate-500">—</td>
                <td className="py-2.5 text-slate-500">1</td>
                <td className="py-2.5 text-slate-500">0.0%</td>
                <td className="py-2.5 text-right text-[10px] text-slate-500">Benchmark</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-5 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-base font-bold text-white font-mono flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              {chartViewMode === 'equity'
                ? 'Curvas de Rendimiento Acumulado: Estrategia Cuántica vs Buy & Hold'
                : 'Cotización Histórica con Puntos de Compra (▲) y Venta (▼)'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {chartViewMode === 'equity'
                ? 'Evolución del capital (% acumulado) partiendo de una base 100% idéntica.'
                : 'Puntos precisos de entrada (BUY en verde) y salida (SELL en rojo) a lo largo de los 6 meses.'}
            </p>
          </div>

          {/* Chart View Toggle Switch */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              id="btn-chart-mode-equity"
              onClick={() => setChartViewMode('equity')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                chartViewMode === 'equity'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Curvas de Equity (%)
            </button>
            <button
              id="btn-chart-mode-signals"
              onClick={() => setChartViewMode('priceWithSignals')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                chartViewMode === 'priceWithSignals'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Puntos Compra/Venta ($)
            </button>
          </div>
        </div>

        {/* CHART 1: CUMULATIVE EQUITY CURVE */}
        {chartViewMode === 'equity' && (
          <div className="h-[360px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combinedDailyData} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  fontFamily="monospace"
                  tickLine={false}
                  tickFormatter={(val) => {
                    const parts = val.split('-');
                    return parts.length >= 3 ? `${parts[2]}/${parts[1]}` : val;
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  fontFamily="monospace"
                  tickLine={false}
                  tickFormatter={(val) => `${val >= 0 ? '+' : ''}${val}%`}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="bg-slate-950/95 border border-slate-700/80 rounded-xl p-3.5 shadow-2xl backdrop-blur-md text-xs font-mono min-w-[260px]">
                        <div className="text-slate-400 border-b border-slate-800 pb-1.5 mb-2 flex items-center justify-between">
                          <span className="font-bold text-slate-200">{label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              item.isMarkToMarket
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                : item.inPosition
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {item.isMarkToMarket ? 'POSICIÓN ABIERTA' : item.inPosition ? 'INVERTIDO' : 'EN EFECTIVO'}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {/* Con TP/SL */}
                          <div className={`flex items-center justify-between font-bold ${
                            executionMode === 'with_tp_sl' ? 'text-cyan-300' : 'text-slate-300'
                          }`}>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                              Con TP/SL (+{takeProfitPct}% / -{stopLossPct}%):
                            </span>
                            <span className={item.strategyWithTpSlReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {item.strategyWithTpSlReturnPct >= 0 ? '+' : ''}
                              {item.strategyWithTpSlReturnPct}%
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 pl-4">
                            Capital: {formatCurrency(item.strategyWithTpSlEquity, currency)}
                          </div>

                          {/* Sin TP/SL (Solo Señales) */}
                          <div className={`flex items-center justify-between font-bold pt-1 border-t border-slate-800/80 ${
                            executionMode === 'signals_only' ? 'text-emerald-300' : 'text-slate-300'
                          }`}>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                              Sin TP/SL (Solo Señales):
                            </span>
                            <span className={item.strategySignalsOnlyReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {item.strategySignalsOnlyReturnPct >= 0 ? '+' : ''}
                              {item.strategySignalsOnlyReturnPct}%
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 pl-4">
                            Capital: {formatCurrency(item.strategySignalsOnlyEquity, currency)}
                          </div>

                          {/* Buy & Hold */}
                          <div className="flex items-center justify-between text-slate-300 font-bold pt-1 border-t border-slate-800/80">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-purple-400" />
                              Buy & Hold (B&H):
                            </span>
                            <span className={item.bhReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {item.bhReturnPct >= 0 ? '+' : ''}
                              {item.bhReturnPct}%
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 pl-4">
                            Capital: {formatCurrency(item.bhEquity, currency)}
                          </div>

                          {item.action && (
                            <div
                              className={`mt-2 pt-2 border-t border-slate-800 text-[11px] font-bold ${
                                item.action === 'BUY'
                                  ? 'text-emerald-400'
                                  : item.action === 'ADJUST'
                                  ? 'text-purple-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              SEÑAL ({executionMode === 'signals_only' ? 'Sin TP/SL' : 'Con TP/SL Adaptativo'}):{' '}
                              {item.action === 'BUY'
                                ? 'COMPRA'
                                : item.action === 'ADJUST'
                                ? 'AJUSTE TP/SL (CONTINUACIÓN ALCISTA)'
                                : 'VENTA'}{' '}
                              a {formatCurrency(item.actionPrice, currency)}{' '}
                              {item.actionNote ? `(${item.actionNote})` : ''}
                            </div>
                          )}

                          {!item.action && item.isMarkToMarket && (
                            <div className="mt-2 pt-2 border-t border-slate-800 text-[11px] font-bold text-cyan-300">
                              <span className="flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                {item.actionNote || 'Posición Abierta · Valoración a Cierre'}
                              </span>
                              <span className="block text-[10px] text-slate-400 font-normal font-sans mt-0.5">
                                Posición activa en cartera. Sin orden de venta ejecutada por la estrategia.
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={30}
                  wrapperStyle={{ paddingBottom: '10px', fontSize: '11px', fontFamily: 'monospace' }}
                />
                {/* Benchmark B&H Line (Purple) */}
                <Line
                  type="monotone"
                  dataKey="bhReturnPct"
                  name="Buy & Hold (%)"
                  stroke="#a855f7"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={{ r: 4, stroke: '#c084fc', strokeWidth: 2 }}
                />
                {/* Quantum Strategy With TP/SL (Cyan) */}
                <Line
                  type="monotone"
                  dataKey="strategyWithTpSlReturnPct"
                  name="Estrategia con TP/SL (%)"
                  stroke="#06b6d4"
                  strokeWidth={executionMode === 'with_tp_sl' ? 3 : 1.8}
                  strokeOpacity={executionMode === 'with_tp_sl' ? 1 : 0.65}
                  dot={false}
                  activeDot={{ r: 5, stroke: '#22d3ee', strokeWidth: 2 }}
                />
                {/* Quantum Strategy Signals Only (Emerald) */}
                <Line
                  type="monotone"
                  dataKey="strategySignalsOnlyReturnPct"
                  name="Sin TP/SL (Solo Señales) (%)"
                  stroke="#10b981"
                  strokeWidth={executionMode === 'signals_only' ? 3 : 1.8}
                  strokeOpacity={executionMode === 'signals_only' ? 1 : 0.65}
                  dot={false}
                  activeDot={{ r: 5, stroke: '#34d399', strokeWidth: 2 }}
                />
                {/* Turtle S1 Line (Amber) */}
                <Line
                  type="monotone"
                  dataKey="turtleS1ReturnPct"
                  name="Tortugas S1 (20d) (%)"
                  stroke="#f59e0b"
                  strokeWidth={executionMode === 'turtle_s1' ? 3.5 : 1.5}
                  strokeOpacity={executionMode === 'turtle_s1' ? 1 : 0.55}
                  dot={false}
                  activeDot={{ r: 5, stroke: '#fbbf24', strokeWidth: 2 }}
                />
                {/* Turtle S2 Line (Orange) */}
                <Line
                  type="monotone"
                  dataKey="turtleS2ReturnPct"
                  name="Tortugas S2 (55d) (%)"
                  stroke="#f97316"
                  strokeWidth={executionMode === 'turtle_s2' ? 3.5 : 1.5}
                  strokeOpacity={executionMode === 'turtle_s2' ? 1 : 0.55}
                  dot={false}
                  activeDot={{ r: 5, stroke: '#fb923c', strokeWidth: 2 }}
                />
                {/* Turtle Hybrid Line (Purple) */}
                <Line
                  type="monotone"
                  dataKey="turtleHybridReturnPct"
                  name="Tortuga Cuántica (%)"
                  stroke="#c084fc"
                  strokeWidth={executionMode === 'turtle_hybrid' ? 3.5 : 1.5}
                  strokeOpacity={executionMode === 'turtle_hybrid' ? 1 : 0.55}
                  dot={false}
                  activeDot={{ r: 5, stroke: '#e879f9', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* CHART 2: PRICE CHART WITH BUY / SELL MARKERS */}
        {chartViewMode === 'priceWithSignals' && (
          <div className="h-[360px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dailyData} margin={{ top: 15, right: 20, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  fontFamily="monospace"
                  tickLine={false}
                  tickFormatter={(val) => {
                    const parts = val.split('-');
                    return parts.length >= 3 ? `${parts[2]}/${parts[1]}` : val;
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  fontFamily="monospace"
                  tickLine={false}
                  tickFormatter={(val) => `$${val}`}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="bg-slate-950/95 border border-slate-700/80 rounded-xl p-3 shadow-2xl backdrop-blur-md text-xs font-mono">
                        <div className="text-slate-400 border-b border-slate-800 pb-1 mb-1.5 flex items-center justify-between">
                          <span className="font-bold text-white">{label}</span>
                          <span className="text-cyan-300 font-bold">${item.price}</span>
                        </div>
                        {item.action && (
                          <div
                            className={`font-bold flex items-center gap-1.5 ${
                              item.action === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {item.action === 'BUY' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                            {item.action === 'BUY' ? 'PUNTO DE COMPRA' : 'PUNTO DE VENTA'}: ${item.actionPrice}
                            <div className="text-[10px] text-slate-400 font-normal">({item.actionNote})</div>
                          </div>
                        )}
                        {!item.action && (
                          <div className="text-slate-400 text-[11px]">
                            Estado: {item.inPosition ? 'Posición Abierta' : 'En Liquidez (Efectivo)'}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={30}
                  wrapperStyle={{ paddingBottom: '10px', fontSize: '11px', fontFamily: 'monospace' }}
                />
                <Line
                  type="monotone"
                  dataKey="price"
                  name={`Precio ${quote.symbol} ($)`}
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                />

                {/* Render Buy Markers */}
                {dailyData
                  .filter((d) => d.action === 'BUY')
                  .map((d, idx) => (
                    <ReferenceDot
                      key={`buy-${idx}`}
                      x={d.date}
                      y={d.price}
                      r={7}
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  ))}

                {/* Render Adjust (TP Roll / Trailing) Markers */}
                {dailyData
                  .filter((d) => d.action === 'ADJUST')
                  .map((d, idx) => (
                    <ReferenceDot
                      key={`adj-${idx}`}
                      x={d.date}
                      y={d.price}
                      r={7}
                      fill="#a855f7"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  ))}

                {/* Render Sell Markers */}
                {dailyData
                  .filter((d) => d.action === 'SELL')
                  .map((d, idx) => (
                    <ReferenceDot
                      key={`sell-${idx}`}
                      x={d.date}
                      y={d.price}
                      r={7}
                      fill="#f43f5e"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  ))}
              </ComposedChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs font-mono text-slate-400 mt-2">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500 border border-white" />
                <span>Punto de Compra (BUY)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-purple-500 border border-white" />
                <span>Ajuste TP/SL (Continuación Compra)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500 border border-white" />
                <span>Punto de Venta (SELL)</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Complete Trade-by-Trade Log Table */}
      <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-5 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-base font-bold text-white font-mono flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" />
              Registro Detallado de Operaciones de Compra y Venta (Trade Log)
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                executionMode === 'signals_only'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
              }`}>
                {executionMode === 'signals_only' ? (
                  <>
                    <Target className="h-3 w-3" />
                    Modo: Puras Señales Técnicas (Sin TP ni SL)
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    Modo: Control Táctico con TP (+{takeProfitPct}%) y SL (-{stopLossPct}%)
                  </>
                )}
              </span>
              <span className="text-xs text-slate-400">
                {executionMode === 'signals_only'
                  ? 'Salidas provocadas únicamente por eventos algorítmicos (cruces SMA, sobrecompra RSI, quiebres).'
                  : 'Salidas por objetivo de beneficio, stop loss protector o giro técnico.'}
              </span>
            </div>
          </div>

          {/* Trade Filter Buttons */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              id="filter-trades-all"
              onClick={() => setTradeFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                tradeFilter === 'all'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todas ({trades.length})
            </button>
            <button
              id="filter-trades-winners"
              onClick={() => setTradeFilter('winners')}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                tradeFilter === 'winners'
                  ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Ganadoras ({metrics.winningTrades})
            </button>
            <button
              id="filter-trades-losers"
              onClick={() => setTradeFilter('losers')}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                tradeFilter === 'losers'
                  ? 'bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Perdedoras ({metrics.losingTrades})
            </button>
          </div>
        </div>

        {/* Table Container */}
        {filteredTrades.length === 0 ? (
          <div className="py-12 text-center text-slate-500 font-mono text-xs">
            No se registraron operaciones para el filtro seleccionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-300 text-xs uppercase tracking-wider bg-slate-950/60 font-bold">
                  <th className="py-3 px-3 font-bold">#</th>
                  <th className="py-3 px-3 font-bold">Tipo</th>
                  <th className="py-3 px-3 font-bold">Entrada</th>
                  <th className="py-3 px-3 font-bold">Salida</th>
                  <th className="py-3 px-2 text-center font-bold">Días</th>
                  <th className="py-3 px-3 font-bold">Motivo Salida</th>
                  <th className="py-3 px-3 text-right font-bold">Rend. Op.</th>
                  <th className="py-3 px-3 text-right font-bold">Rend. Acum.</th>
                  <th className="py-3 px-3 text-right font-bold">Capital</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredTrades.map((trade) => {
                  const isWin = trade.pnlPercent > 0;
                  return (
                    <tr
                      key={trade.id}
                      className="hover:bg-slate-800/40 transition-colors"
                    >
                      {/* ID */}
                      <td className="py-3 px-3 font-bold text-slate-200 whitespace-nowrap text-xs sm:text-sm">
                        #{trade.id}
                      </td>

                      {/* Type Badge */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          trade.isMarkToMarket || trade.exitReason === 'Fin de Periodo (Cierre)'
                            ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          {trade.isMarkToMarket || trade.exitReason === 'Fin de Periodo (Cierre)' ? 'LONG (ABIERTA)' : trade.type}
                        </span>
                      </td>

                      {/* Buy Point */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-bold text-sm sm:text-base text-white">
                          {formatCurrency(trade.entryPrice, currency)}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-1 font-medium mt-0.5">
                          <Calendar className="h-3 w-3 inline text-slate-400" />
                          {trade.entryDate}
                        </div>
                      </td>

                      {/* Sell Point */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-bold text-sm sm:text-base text-white">
                          {formatCurrency(trade.exitPrice, currency)}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-1 font-medium mt-0.5">
                          <Calendar className="h-3 w-3 inline text-slate-400" />
                          {trade.isMarkToMarket || trade.exitReason === 'Fin de Periodo (Cierre)' ? `Actual (${trade.exitDate})` : trade.exitDate}
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-3 px-2 text-center text-slate-300 font-semibold whitespace-nowrap text-xs sm:text-sm">
                        {trade.holdDays}d
                      </td>

                      {/* Exit Reason */}
                      <td className="py-3 px-3">
                        {trade.isMarkToMarket || trade.exitReason === 'Fin de Periodo (Cierre)' ? (
                          <span
                            title="Valoración a precio de cierre al final del periodo. La posición no se ha vendido por la estrategia y continúa abierta en cartera."
                            className="inline-block px-2 py-0.5 rounded text-xs font-semibold truncate max-w-[150px] sm:max-w-[200px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 cursor-help"
                          >
                            Posición Abierta (Cierre)
                          </span>
                        ) : (
                          <span
                            title={trade.exitReason}
                            className={`inline-block px-2 py-0.5 rounded text-xs font-semibold truncate max-w-[150px] sm:max-w-[200px] ${
                              trade.exitReason.includes('HQMM')
                                ? 'bg-purple-500/25 text-purple-200 border border-purple-500/50'
                                : trade.exitReason.includes('Entropía')
                                ? 'bg-amber-500/25 text-amber-200 border border-amber-500/50'
                                : trade.exitReason.includes('Time-LLM')
                                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/50'
                                : trade.exitReason.includes('Hurst')
                                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-500/50'
                                : trade.exitReason.startsWith('Take Profit')
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : trade.exitReason.startsWith('Stop Loss')
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                : trade.exitReason.includes('SMA')
                                ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                : trade.exitReason.includes('RSI')
                                ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                                : trade.exitReason.includes('Soporte') || trade.exitReason.includes('Momentum')
                                ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30'
                                : 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20'
                            }`}
                          >
                            {trade.exitReason}
                          </span>
                        )}
                      </td>

                      {/* Trade P&L (% and $) */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div
                          className={`font-bold flex items-center justify-end gap-0.5 text-sm sm:text-base ${
                            isWin ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isWin ? (
                            <ArrowUpRight className="h-3.5 w-3.5 inline" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5 inline" />
                          )}
                          <span>
                            {isWin ? '+' : ''}
                            {trade.pnlPercent.toFixed(2)}%
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 font-medium">
                          {isWin ? '+' : ''}
                          {formatCurrency(trade.pnlAmount, currency)}
                        </div>
                      </td>

                      {/* Cumulative P&L */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div
                          className={`font-bold text-sm sm:text-base ${
                            trade.cumulativePnlPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {trade.cumulativePnlPercent >= 0 ? '+' : ''}
                          {trade.cumulativePnlPercent.toFixed(2)}%
                        </div>
                        <div className="text-xs text-slate-300 font-medium">
                          {trade.cumulativePnlAmount >= 0 ? '+' : ''}
                          {formatCurrency(trade.cumulativePnlAmount, currency)}
                        </div>
                      </td>

                      {/* Running Capital */}
                      <td className="py-3 px-3 text-right font-bold text-white whitespace-nowrap text-sm sm:text-base">
                        {formatCurrency(trade.runningCapital, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Qualitative Financial Synthesis & Lessons */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0 mt-0.5">
            <Info className="h-5 w-5" />
          </div>
          <div className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <h3 className="text-sm font-bold text-white font-mono flex items-center gap-2">
              Conclusiones Cuantitativas: Estrategia vs Buy & Hold (B&H)
            </h3>
            <p>
              Durante el periodo de 6 meses evaluado para <strong className="text-cyan-300">{quote.symbol}</strong>, la
              estrategia cuántica ejecutó un total de <strong className="text-white">{metrics.totalTrades} operaciones</strong> con
              una tasa de acierto del <strong className="text-emerald-400">{metrics.winRate}%</strong> y un ratio
              riesgo/beneficio realizado de <strong className="text-cyan-300">{metrics.riskRewardRealized} : 1</strong>.
            </p>
            <p>
              {metrics.netProfitPercent >= metrics.bhNetProfitPercent ? (
                <span>
                  La estrategia activa <strong className="text-emerald-400">superó a Buy & Hold en {metrics.alphaPercent}% de exceso de retorno (Alpha)</strong>{' '}
                  al capitalizar en los impulsos de momentum y pasar a liquidez protectora durante los periodos de corrección,
                  lo que redujo el drawdown máximo de <span className="text-rose-400">-{metrics.bhMaxDrawdownPercent}%</span> (B&H) a{' '}
                  <span className="text-emerald-400">-{metrics.maxDrawdownPercent}%</span> (Estrategia).
                </span>
              ) : (
                <span>
                  El Buy & Hold pasivo obtuvo un retorno del <strong className="text-amber-300">{metrics.bhNetProfitPercent}%</strong> frente al{' '}
                  <strong className="text-cyan-300">{metrics.netProfitPercent}%</strong> de la estrategia activa. Sin embargo, la estrategia activa
                  solo estuvo expuesta al mercado durante el <strong className="text-white">{metrics.exposurePercent}% del tiempo</strong>,
                  ofreciendo una relación rentabilidad/riesgo ajustada y una preservación de capital superior ante episodios de volatilidad imprevista.
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
