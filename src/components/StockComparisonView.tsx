import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StockQuote,
  ForecastResult,
  MarketIndexDefinition,
  ScannedTickerResult,
} from '../types';
import { MARKET_INDICES } from '../data/marketIndices';
import { formatCurrency, calculateTacticalScoreFromForecast } from '../lib/indicators';
import { calculateBuyAndHoldRiskMetrics } from '../lib/metrics';
import {
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Trophy,
  Activity,
  Layers,
  Atom,
  ShieldCheck,
  ShieldAlert,
  BarChart3,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Target,
  ExternalLink,
  Briefcase,
  HelpCircle,
  Percent,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';

interface StockComparisonViewProps {
  initialSymbolA?: string;
  initialSymbolB?: string;
  onSelectTickerForDashboard: (symbol: string) => void;
  onSelectTickerForSimulation: (symbol: string) => void;
  onAddToPortfolio: (symbol: string) => void;
  isInPortfolio: (symbol: string) => boolean;
  currentRange?: string;
}

interface QuickPair {
  label: string;
  category: string;
  symbolA: string;
  symbolB: string;
  nameA: string;
  nameB: string;
}

const POPULAR_PAIRS: QuickPair[] = [
  {
    label: 'Duelo Banca Española',
    category: 'IBEX 35',
    symbolA: 'SAN.MC',
    symbolB: 'BBVA.MC',
    nameA: 'Banco Santander',
    nameB: 'BBVA',
  },
  {
    label: 'Líderes IBEX 35',
    category: 'IBEX 35',
    symbolA: 'ITX.MC',
    symbolB: 'IBE.MC',
    nameA: 'Inditex',
    nameB: 'Iberdrola',
  },
  {
    label: 'Gigantes de la IA',
    category: 'NASDAQ',
    symbolA: 'NVDA',
    symbolB: 'MSFT',
    nameA: 'NVIDIA',
    nameB: 'Microsoft',
  },
  {
    label: 'Big Tech USA',
    category: 'S&P 500',
    symbolA: 'AAPL',
    symbolB: 'GOOGL',
    nameA: 'Apple',
    nameB: 'Alphabet (Google)',
  },
  {
    label: 'Value vs Telecom',
    category: 'IBEX 35',
    symbolA: 'REP.MC',
    symbolB: 'TEF.MC',
    nameA: 'Repsol',
    nameB: 'Telefónica',
  },
  {
    label: 'Tecnología Europea',
    category: 'Euro Stoxx',
    symbolA: 'ASML',
    symbolB: 'SAP',
    nameA: 'ASML Holding',
    nameB: 'SAP SE',
  },
];

// Flat list of available tickers from MARKET_INDICES for autocomplete/suggestions
const ALL_CONSTITUENTS = Array.from(
  new Map(
    MARKET_INDICES.flatMap((idx) => idx.constituents).map((c) => [c.symbol, c])
  ).values()
);

// Extract future 14-day projection series from ForecastResult
function extractFutureWindowSeries(forecast?: ForecastResult | null): { dates: string[]; values: number[] } {
  if (!forecast) return { dates: [], values: [] };

  const currentPrice = forecast.quote?.currentPrice || forecast.quote?.price || 1;

  // 1. Primary source: forecast.futureWindow
  const fw = forecast.futureWindow;
  if (fw?.dates && fw.dates.length > 0) {
    const dates = fw.dates;
    // Prefer ensemblePredictions
    if (Array.isArray(fw.ensemblePredictions) && fw.ensemblePredictions.length > 0) {
      return { dates, values: fw.ensemblePredictions };
    }
    // Alternatively average available model predictions (LLM, HQMM, Helmholtz)
    const candidates = [
      fw.llmPredictions,
      fw.hqmmPredictions,
      fw.helmholtzPredictions,
    ].filter((arr): arr is number[] => Array.isArray(arr) && arr.length > 0);

    if (candidates.length > 0) {
      const values: number[] = [];
      for (let i = 0; i < dates.length; i++) {
        let sum = 0;
        let count = 0;
        for (const c of candidates) {
          if (typeof c[i] === 'number' && !isNaN(c[i])) {
            sum += c[i];
            count++;
          }
        }
        values.push(count > 0 ? Number((sum / count).toFixed(2)) : currentPrice);
      }
      return { dates, values };
    }
  }

  // 2. Fallback: future points in combinedChartData
  const futurePoints = (forecast.combinedChartData || []).filter((d) => d.isFuture);
  if (futurePoints.length > 0) {
    return {
      dates: futurePoints.map((d) => d.date),
      values: futurePoints.map(
        (d) => d.ensemblePredicted ?? d.llmPredicted ?? d.hqmmPredicted ?? currentPrice
      ),
    };
  }

  return { dates: [], values: [] };
}

// Component-level persistent client cache to guarantee reproducible, deterministic head-to-head scores
const comparisonForecastCache = new Map<string, { timestamp: number; data: ForecastResult }>();
const CLIENT_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

export const StockComparisonView: React.FC<StockComparisonViewProps> = ({
  initialSymbolA = 'SAN.MC',
  initialSymbolB = '',
  onSelectTickerForDashboard,
  onSelectTickerForSimulation,
  onAddToPortfolio,
  isInPortfolio,
  currentRange = '6mo',
}) => {
  const [symbolA, setSymbolA] = useState<string>(initialSymbolA);
  const [symbolB, setSymbolB] = useState<string>(initialSymbolB || '');
  const [range, setRange] = useState<string>(currentRange || '6mo');
  const [showScoreDetails, setShowScoreDetails] = useState<boolean>(false);

  useEffect(() => {
    if (currentRange && currentRange !== range) {
      setRange(currentRange);
    }
  }, [currentRange]);

  useEffect(() => {
    if (initialSymbolA && initialSymbolA !== symbolA) {
      setSymbolA(initialSymbolA);
      setInputA(initialSymbolA);
    }
  }, [initialSymbolA]);

  useEffect(() => {
    if (initialSymbolB !== undefined && initialSymbolB !== symbolB) {
      setSymbolB(initialSymbolB);
      setInputB(initialSymbolB);
    }
  }, [initialSymbolB]);

  const [inputA, setInputA] = useState<string>(initialSymbolA);
  const [inputB, setInputB] = useState<string>(initialSymbolB || '');

  const [forecastA, setForecastA] = useState<ForecastResult | null>(null);
  const [forecastB, setForecastB] = useState<ForecastResult | null>(null);

  const [isLoadingA, setIsLoadingA] = useState<boolean>(false);
  const [isLoadingB, setIsLoadingB] = useState<boolean>(false);
  const [errorA, setErrorA] = useState<string | null>(null);
  const [errorB, setErrorB] = useState<string | null>(null);

  const [chartMode, setChartMode] = useState<'normalized' | 'prices'>('normalized');

  const reqIdARef = React.useRef(0);
  const reqIdBRef = React.useRef(0);
  const abortARef = React.useRef<AbortController | null>(null);
  const abortBRef = React.useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      reqIdARef.current++;
      reqIdBRef.current++;
      abortARef.current?.abort();
      abortBRef.current?.abort();
    };
  }, []);

  // Fetch forecast for single symbol helper with rock-solid client cache & cancellation
  const fetchSingleStock = useCallback(
    async (sym: string, isA: boolean, forceRefresh = false) => {
      const cleanSym = sym.trim().toUpperCase();
      const reqIdRef = isA ? reqIdARef : reqIdBRef;
      const abortRef = isA ? abortARef : abortBRef;
      const reqId = ++reqIdRef.current;
      abortRef.current?.abort();

      if (!cleanSym) {
        if (isA) {
          setForecastA(null);
          setIsLoadingA(false);
          setErrorA(null);
        } else {
          setForecastB(null);
          setIsLoadingB(false);
          setErrorB(null);
        }
        return;
      }

      const horizon = 14;
      const testSize = 10;
      const cacheKey = `${cleanSym}_${range}_${horizon}_${testSize}`;
      if (!forceRefresh) {
        const cached = comparisonForecastCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CLIENT_CACHE_TTL_MS) {
          if (isA) {
            setForecastA(cached.data);
            setIsLoadingA(false);
            setErrorA(null);
          } else {
            setForecastB(cached.data);
            setIsLoadingB(false);
            setErrorB(null);
          }
          return;
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;

      if (isA) {
        setIsLoadingA(true);
        setErrorA(null);
      } else {
        setIsLoadingB(true);
        setErrorB(null);
      }

      try {
        const response = await fetch('/api/stocks/forecast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            symbol: cleanSym,
            range,
            horizon,
            testSize,
            forceRefresh,
          }),
        });

        if (reqId !== reqIdRef.current) return;

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Error ${response.status} al cargar ${cleanSym}`);
        }

        const data: ForecastResult = await response.json();
        if (reqId !== reqIdRef.current) return;
        comparisonForecastCache.set(cacheKey, { timestamp: Date.now(), data });

        if (isA) {
          setForecastA(data);
        } else {
          setForecastB(data);
        }
      } catch (err: any) {
        if (reqId !== reqIdRef.current || err?.name === 'AbortError') return;
        console.warn(`Error al cargar ${cleanSym}:`, err);
        if (isA) {
          setErrorA(err.message || `No fue posible cargar ${cleanSym}`);
        } else {
          setErrorB(err.message || `No fue posible cargar ${cleanSym}`);
        }
      } finally {
        if (reqId === reqIdRef.current) {
          if (isA) setIsLoadingA(false);
          else setIsLoadingB(false);
        }
      }
    },
    [range]
  );

  // Trigger comparison when symbols or range change
  const runComparison = useCallback(
    (symA: string, symB: string, force = false) => {
      if (symA && symA.trim()) {
        fetchSingleStock(symA, true, force);
      } else {
        setForecastA(null);
      }

      if (symB && symB.trim()) {
        fetchSingleStock(symB, false, force);
      } else {
        setForecastB(null);
        setIsLoadingB(false);
        setErrorB(null);
      }
    },
    [fetchSingleStock]
  );

  useEffect(() => {
    if (!symbolA) return;

    if (symbolB && symbolB.trim()) {
      // If current state already holds the correct forecasts for both symbols, avoid redundant network calls
      if (forecastA?.symbol === symbolA && forecastB?.symbol === symbolB) {
        return;
      }
      runComparison(symbolA, symbolB, false);
    } else {
      if (forecastA?.symbol === symbolA && !forecastB) {
        return;
      }
      fetchSingleStock(symbolA, true, false);
      setForecastB(null);
      setIsLoadingB(false);
      setErrorB(null);
    }
  }, [symbolA, symbolB, range, runComparison, fetchSingleStock, forecastA?.symbol, forecastB?.symbol, forecastB]);

  const handleApplyInputs = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanA = inputA.trim().toUpperCase();
    const cleanB = inputB.trim().toUpperCase();
    if (!cleanA) return;

    if (cleanA === symbolA && cleanB === symbolB) {
      // If symbols didn't change, re-run without bypassing cache to maintain reproducibility
      runComparison(cleanA, cleanB, false);
    } else {
      setSymbolA(cleanA);
      setSymbolB(cleanB);
    }
  };

  const handleSelectPreset = (pair: QuickPair) => {
    setInputA(pair.symbolA);
    setInputB(pair.symbolB);
    setSymbolA(pair.symbolA);
    setSymbolB(pair.symbolB);
  };

  const handleSwapSymbols = () => {
    if (!symbolB && !inputB) return;
    const tempSym = symbolA;
    const tempInput = inputA;
    const tempF = forecastA;

    setSymbolA(symbolB);
    setInputA(inputB);
    setSymbolB(tempSym);
    setInputB(tempInput);

    // Swap cached forecast objects synchronously
    setForecastA(forecastB);
    setForecastB(tempF);
  };

  // AI Quantitative Scoring Engine: Forward-Looking Regime & Tactical Horizon (0 - 100 pts)
  const comparisonDiagnosis = useMemo(() => {
    if (!forecastA || !forecastB) return null;

    // 1. Current Price & Projections from Future Ensemble Window
    const currentPriceA = forecastA.quote.currentPrice || 1;
    const futSeriesA = extractFutureWindowSeries(forecastA);
    const futureEndA = futSeriesA.values.length > 0 ? futSeriesA.values[futSeriesA.values.length - 1] : currentPriceA;
    const projRetA = currentPriceA > 0 ? ((futureEndA - currentPriceA) / currentPriceA) * 100 : 0;
    const cleanProjRetA = Number(projRetA.toFixed(2));
    const cleanConfA = Number(((forecastA.llmAnalysis?.confidenceScore ?? 75) / 100).toFixed(2));

    const currentPriceB = forecastB.quote.currentPrice || 1;
    const futSeriesB = extractFutureWindowSeries(forecastB);
    const futureEndB = futSeriesB.values.length > 0 ? futSeriesB.values[futSeriesB.values.length - 1] : currentPriceB;
    const projRetB = currentPriceB > 0 ? ((futureEndB - currentPriceB) / currentPriceB) * 100 : 0;
    const cleanProjRetB = Number(projRetB.toFixed(2));
    const cleanConfB = Number(((forecastB.llmAnalysis?.confidenceScore ?? 75) / 100).toFixed(2));

    // 2. Quantum State & Probability of Regimes (HQMM)
    const latestQA = forecastA.quantumRegimes?.[forecastA.quantumRegimes.length - 1];
    const pBullA = Number((latestQA?.bullishProb ?? 0.5).toFixed(3));
    const entropyA = Number((latestQA?.vonNeumannEntropy ?? 0.65).toFixed(3));
    const isBullA = latestQA?.dominantRegime === 'Bullish' || pBullA >= 0.5;

    const latestQB = forecastB.quantumRegimes?.[forecastB.quantumRegimes.length - 1];
    const pBullB = Number((latestQB?.bullishProb ?? 0.5).toFixed(3));
    const entropyB = Number((latestQB?.vonNeumannEntropy ?? 0.65).toFixed(3));
    const isBullB = latestQB?.dominantRegime === 'Bullish' || pBullB >= 0.5;

    // 3. Risk / Reward Asymmetry & Stop 2N Distance
    const playbookA = forecastA.aiSynthesis?.operationalPlaybook;
    const stopA = playbookA?.stopLoss || playbookA?.turtleIntegration?.stopLoss2N || (currentPriceA * 0.95);
    const targetA = playbookA?.takeProfit1 || (currentPriceA * (1 + Math.max(0.025, cleanProjRetA / 100)));
    const stopDistPctA = currentPriceA > 0 ? Math.max(0.5, Math.abs(((currentPriceA - stopA) / currentPriceA) * 100)) : 4;
    const targetDistPctA = currentPriceA > 0 ? Math.max(0.5, Math.abs(((targetA - currentPriceA) / currentPriceA) * 100)) : 5;
    const rrA = stopDistPctA > 0 ? Number((targetDistPctA / stopDistPctA).toFixed(2)) : 1.5;
    const isBearPlaybookA = playbookA?.actionSignalType === 'bearish' || (!isBullA && pBullA < 0.45);
    const tp1PctA = playbookA?.takeProfit1 && currentPriceA > 0
      ? Number((Math.abs((playbookA.takeProfit1 - currentPriceA) / currentPriceA) * 100).toFixed(2))
      : 6.5;
    const tp1SignedPctA = isBearPlaybookA ? -tp1PctA : tp1PctA;
    const rawPbConfA = playbookA?.confidenceScore ?? (forecastA.llmAnalysis?.confidenceScore ?? 75);
    const playbookConfA = rawPbConfA > 0 && rawPbConfA <= 1 ? rawPbConfA : Number((rawPbConfA / 100).toFixed(2));

    const playbookB = forecastB.aiSynthesis?.operationalPlaybook;
    const stopB = playbookB?.stopLoss || playbookB?.turtleIntegration?.stopLoss2N || (currentPriceB * 0.95);
    const targetB = playbookB?.takeProfit1 || (currentPriceB * (1 + Math.max(0.025, cleanProjRetB / 100)));
    const stopDistPctB = currentPriceB > 0 ? Math.max(0.5, Math.abs(((currentPriceB - stopB) / currentPriceB) * 100)) : 4;
    const targetDistPctB = currentPriceB > 0 ? Math.max(0.5, Math.abs(((targetB - currentPriceB) / currentPriceB) * 100)) : 5;
    const rrB = stopDistPctB > 0 ? Number((targetDistPctB / stopDistPctB).toFixed(2)) : 1.5;
    const isBearPlaybookB = playbookB?.actionSignalType === 'bearish' || (!isBullB && pBullB < 0.45);
    const tp1PctB = playbookB?.takeProfit1 && currentPriceB > 0
      ? Number((Math.abs((playbookB.takeProfit1 - currentPriceB) / currentPriceB) * 100).toFixed(2))
      : 6.5;
    const tp1SignedPctB = isBearPlaybookB ? -tp1PctB : tp1PctB;
    const rawPbConfB = playbookB?.confidenceScore ?? (forecastB.llmAnalysis?.confidenceScore ?? 75);
    const playbookConfB = rawPbConfB > 0 && rawPbConfB <= 1 ? rawPbConfB : Number((rawPbConfB / 100).toFixed(2));

    // 4. Fractal Hurst Exponent & Temporal VAE harmony
    const getHurstLabels = (hurst: number, isBull: boolean) => {
      if (hurst > 0.53) {
        return isBull
          ? { shortLabel: 'Memoria Alcista', longLabel: 'Persistente (Tendencia alcista)' }
          : { shortLabel: 'Memoria Bajista', longLabel: 'Persistente Bajista (Inercia a la baja)' };
      }
      if (hurst < 0.47) {
        return { shortLabel: 'Reversión Media', longLabel: 'Antipersistente (Reversión)' };
      }
      return { shortLabel: 'Paseo Aleatorio', longLabel: 'Ruido / Paseo Aleatorio' };
    };

    const hurstA = Number((forecastA.fractal?.hurstExponent ?? 0.5).toFixed(3));
    const hurstLabelsA = getHurstLabels(hurstA, isBullA);
    const vaeRegimeA = forecastA.temporalVaeDiagnostics?.latentRegime ?? forecastA.helmholtzDiagnostics?.thermodynamicRegime;
    const isHarmonicA = vaeRegimeA ? !vaeRegimeA.includes('Shock') : true;

    const hurstB = Number((forecastB.fractal?.hurstExponent ?? 0.5).toFixed(3));
    const hurstLabelsB = getHurstLabels(hurstB, isBullB);
    const vaeRegimeB = forecastB.temporalVaeDiagnostics?.latentRegime ?? forecastB.helmholtzDiagnostics?.thermodynamicRegime;
    const isHarmonicB = vaeRegimeB ? !vaeRegimeB.includes('Shock') : true;

    // Optional Historical Context (For reference in tables)
    const histPricesA = (forecastA.historical || []).map((p) => p.close);
    const histDatesA = (forecastA.historical || []).map((p) => p.date);
    const riskA = calculateBuyAndHoldRiskMetrics(histPricesA, histDatesA);

    const histPricesB = (forecastB.historical || []).map((p) => p.close);
    const histDatesB = (forecastB.historical || []).map((p) => p.date);
    const riskB = calculateBuyAndHoldRiskMetrics(histPricesB, histDatesB);

    const sharpeA = riskA.sharpeRatio;
    const sortinoA = riskA.sortinoRatio;
    const retA = riskA.cumulativeReturnPct;
    const volA = riskA.annualizedVolatilityPct;
    const ddA = riskA.maxDrawdownPct;

    const sharpeB = riskB.sharpeRatio;
    const sortinoB = riskB.sortinoRatio;
    const retB = riskB.cumulativeReturnPct;
    const volB = riskB.annualizedVolatilityPct;
    const ddB = riskB.maxDrawdownPct;

    const turtleUnitsA = forecastA.aiSynthesis?.operationalPlaybook?.positionSizing?.includes('100%')
      ? 4
      : forecastA.aiSynthesis?.operationalPlaybook?.positionSizing?.includes('50-70%')
      ? 2
      : 1;

    const turtleUnitsB = forecastB.aiSynthesis?.operationalPlaybook?.positionSizing?.includes('100%')
      ? 4
      : forecastB.aiSynthesis?.operationalPlaybook?.positionSizing?.includes('50-70%')
      ? 2
      : 1;

    // =========================================================================
    // FORWARD-LOOKING CANONICAL TACTICAL SCORE (0 - 100 PTS)
    // Synchronized 1:1 with Escáner, Mi Cartera, and Quantitative Dashboard
    // =========================================================================
    const tacticalBreakdownA = forecastA.tacticalScoreBreakdown || calculateTacticalScoreFromForecast(forecastA);
    const totalScoreA = forecastA.tacticalScore ?? tacticalBreakdownA.totalScore;
    const scoreVectorA = tacticalBreakdownA.vectorScore;
    const scoreQuantumA = tacticalBreakdownA.quantumScore;
    const scoreRRA = tacticalBreakdownA.rrScore;
    const scoreHurstA = tacticalBreakdownA.hurstScore;

    const tacticalBreakdownB = forecastB.tacticalScoreBreakdown || calculateTacticalScoreFromForecast(forecastB);
    const totalScoreB = forecastB.tacticalScore ?? tacticalBreakdownB.totalScore;
    const scoreVectorB = tacticalBreakdownB.vectorScore;
    const scoreQuantumB = tacticalBreakdownB.quantumScore;
    const scoreRRB = tacticalBreakdownB.rrScore;
    const scoreHurstB = tacticalBreakdownB.hurstScore;

    const winner: 'A' | 'B' | 'TIE' =
      totalScoreA > totalScoreB + 2 ? 'A' : totalScoreB > totalScoreA + 2 ? 'B' : 'TIE';

    const winnerSymbol = winner === 'A' ? forecastA.quote.symbol : winner === 'B' ? forecastB.quote.symbol : null;
    const winnerName = winner === 'A' ? forecastA.quote.name : winner === 'B' ? forecastB.quote.name : 'Empate Táctico';
    const loserSymbol = winner === 'A' ? forecastB.quote.symbol : winner === 'B' ? forecastA.quote.symbol : null;
    const scoreDiff = Math.abs(totalScoreA - totalScoreB);

    // AI Forward-Looking Synthesis Narrative
    let aiReasoningSummary = '';
    let tacticalRecommendation = '';

    const buildWinnerCopy = (
      winF: ForecastResult,
      loseF: ForecastResult,
      winScore: number,
      loseScore: number,
      winRet: number,
      loseRet: number,
      winConf: number,
      winRegime: string | undefined,
      loseRegime: string | undefined,
      winPBull: number,
      winEnt: number,
      winRR: number,
      loseRR: number,
      winTarget: number,
      winStop: number,
      winStopPct: number,
      winUnits: number,
      winPlaybook?: typeof playbookA
    ) => {
      const sigType = winPlaybook?.actionSignalType || (winRet >= 0 ? 'bullish' : 'bearish');
      const sigLabel = winPlaybook?.actionSignal || (sigType === 'bearish' ? 'VENTA / COBERTURA' : sigType === 'bullish' ? 'COMPRA / LARGO' : 'MANTENER / NEUTRAL');
      const entNorm = Number(Math.min(1, Math.max(0, winEnt / Math.log2(3))).toFixed(2));
      const stopSign = sigType === 'bearish' ? '+' : '-';
      const dirNoun = sigType === 'bearish' ? 'un sesgo bajista de' : winRet >= 0 ? 'un vector alcista del' : 'una variación proyectada de';
      const reasoning = `${winF.quote.symbol} (${winScore} pts) supera tácticamente a ${loseF.quote.symbol} (${loseScore} pts) bajo dictamen "${sigLabel}". Hacia los próximos 14 días, el Ensamble proyecta ${dirNoun} ${winRet >= 0 ? '+' : ''}${winRet.toFixed(1)}% (Objetivo TP1: ${formatCurrency(winTarget, winF.quote.currency)}) con ${Math.round(winConf * 100)}% de confianza. Su régimen actual es ${winRegime || 'Neutral'} (P(|Bull⟩)=${Math.round(winPBull * 100)}%, entropía S=${winEnt.toFixed(2)} bits / S_norm=${entNorm}), ofreciendo una asimetría R/R de ${winRR.toFixed(1)}x frente a su Stop en ${formatCurrency(winStop, winF.quote.currency)} (${stopSign}${winStopPct.toFixed(1)}%). En contraste, ${loseF.quote.symbol} proyecta ${loseRet >= 0 ? '+' : ''}${loseRet.toFixed(1)}% con R/R de ${loseRR.toFixed(1)}x en régimen ${loseRegime || 'Neutral'}.`;
      const rec = sigType === 'bearish'
        ? `Priorizar estrategia defensiva/cobertura en ${winF.quote.symbol} (${sigLabel}, hasta ${winUnits} unidades de riesgo con objetivo ${formatCurrency(winTarget, winF.quote.currency)} y stop en ${formatCurrency(winStop, winF.quote.currency)}). En ${loseF.quote.symbol}, mantener sin exposición o esperar confirmación.`
        : sigType === 'neutral' || sigType === 'reversion'
        ? `Mantener enfoque selectivo/de rango en ${winF.quote.symbol} (${sigLabel}, vigilancia sobre TP1 ${formatCurrency(winTarget, winF.quote.currency)} y stop ${formatCurrency(winStop, winF.quote.currency)}) por mayor puntuación relativa frente a ${loseF.quote.symbol}.`
        : `Iniciar posición táctica larga en ${winF.quote.symbol} (autorización de hasta ${winUnits} unidades Dennis & Eckhardt con Take Profit en ${formatCurrency(winTarget, winF.quote.currency)}). Para ${loseF.quote.symbol}, mantener en observación sin exposición.`;
      return { reasoning, rec };
    };

    if (winner === 'A') {
      const copy = buildWinnerCopy(
        forecastA, forecastB, totalScoreA, totalScoreB,
        cleanProjRetA, cleanProjRetB, cleanConfA,
        latestQA?.dominantRegime, latestQB?.dominantRegime,
        pBullA, entropyA, rrA, rrB, targetA, stopA, stopDistPctA, turtleUnitsA, playbookA
      );
      aiReasoningSummary = copy.reasoning;
      tacticalRecommendation = copy.rec;
    } else if (winner === 'B') {
      const copy = buildWinnerCopy(
        forecastB, forecastA, totalScoreB, totalScoreA,
        cleanProjRetB, cleanProjRetA, cleanConfB,
        latestQB?.dominantRegime, latestQA?.dominantRegime,
        pBullB, entropyB, rrB, rrA, targetB, stopB, stopDistPctB, turtleUnitsB, playbookB
      );
      aiReasoningSummary = copy.reasoning;
      tacticalRecommendation = copy.rec;
    } else {
      aiReasoningSummary = `El Comité evalúa un régimen de paridad táctica entre ${forecastA.quote.symbol} y ${forecastB.quote.symbol} (${totalScoreA} pts vs ${totalScoreB} pts). Ambos activos presentan expectativas de variación similares (${cleanProjRetA >= 0 ? '+' : ''}${cleanProjRetA.toFixed(1)}% vs ${cleanProjRetB >= 0 ? '+' : ''}${cleanProjRetB.toFixed(1)}%) y perfiles de riesgo simétricos.`;
      tacticalRecommendation = `Mantener exposición equilibrada o esperar a que uno de los dos activos confirme ruptura Donchian validada con Hurst H > 0.55 en la dirección del dictamen del Comité.`;
    }

    return {
      winner,
      winnerSymbol,
      winnerName,
      loserSymbol,
      scoreA: totalScoreA,
      scoreB: totalScoreB,
      scoreDiff,
      breakdownA: {
        vectorScore: scoreVectorA,
        quantumScore: scoreQuantumA,
        rrScore: scoreRRA,
        hurstScore: scoreHurstA,
        projRet: cleanProjRetA,
        conf: cleanConfA,
        tp1SignedPct: tp1SignedPctA,
        playbookConf: playbookConfA,
        pBull: pBullA,
        entropy: entropyA,
        dominantRegime: latestQA?.dominantRegime || 'Neutral',
        rr: rrA,
        target: targetA,
        targetDistPct: targetDistPctA,
        stop: stopA,
        stopDistPct: stopDistPctA,
        hurst: hurstA,
        hurstShortLabel: hurstLabelsA.shortLabel,
        hurstLongLabel: hurstLabelsA.longLabel,
        isHarmonic: isHarmonicA,
        sharpe: sharpeA,
        sortino: sortinoA,
        ret: retA,
        vol: volA,
        dd: ddA,
        isBull: isBullA,
        turtleUnits: turtleUnitsA,
      },
      breakdownB: {
        vectorScore: scoreVectorB,
        quantumScore: scoreQuantumB,
        rrScore: scoreRRB,
        hurstScore: scoreHurstB,
        projRet: cleanProjRetB,
        conf: cleanConfB,
        tp1SignedPct: tp1SignedPctB,
        playbookConf: playbookConfB,
        pBull: pBullB,
        entropy: entropyB,
        dominantRegime: latestQB?.dominantRegime || 'Neutral',
        rr: rrB,
        target: targetB,
        targetDistPct: targetDistPctB,
        stop: stopB,
        stopDistPct: stopDistPctB,
        hurst: hurstB,
        hurstShortLabel: hurstLabelsB.shortLabel,
        hurstLongLabel: hurstLabelsB.longLabel,
        isHarmonic: isHarmonicB,
        sharpe: sharpeB,
        sortino: sortinoB,
        ret: retB,
        vol: volB,
        dd: ddB,
        isBull: isBullB,
        turtleUnits: turtleUnitsB,
      },
      aiReasoningSummary,
      tacticalRecommendation,
    };
  }, [forecastA, forecastB]);

  // Synchronize and normalize historical price series for comparative dual chart, extending with future projections
  const { chartData: normalizedChartData, transitionDate } = useMemo(() => {
    if (!forecastA?.historical?.length || !forecastB?.historical?.length) {
      return { chartData: [], transitionDate: null };
    }

    const histA = forecastA.historical;
    const histB = forecastB.historical;

    // Create a map by date for B
    const mapB = new Map<string, number>();
    histB.forEach((p) => {
      mapB.set(p.date, p.close);
    });

    // Match common dates
    const matchedDates: { date: string; closeA: number; closeB: number }[] = [];
    histA.forEach((p) => {
      const closeB = mapB.get(p.date);
      if (closeB != null) {
        matchedDates.push({ date: p.date, closeA: p.close, closeB });
      }
    });

    if (matchedDates.length < 2) return { chartData: [], transitionDate: null };

    // Base prices for 0% normalization
    const baseA = matchedDates[0].closeA;
    const baseB = matchedDates[0].closeB;

    const lastIdx = matchedDates.length - 1;
    const transitionDate = matchedDates[lastIdx].date;

    const historyData = matchedDates.map((item, idx) => {
      const returnPctA = Number((((item.closeA - baseA) / baseA) * 100).toFixed(2));
      const returnPctB = Number((((item.closeB - baseB) / baseB) * 100).toFixed(2));
      const isLast = idx === lastIdx;
      return {
        date: item.date,
        returnPctA,
        returnPctB,
        // The projected line anchors to the last historical return point so it starts seamlessly connected
        projPctA: isLast ? returnPctA : null,
        projPctB: isLast ? returnPctB : null,
        priceA: item.closeA,
        priceB: item.closeB,
        isFuture: false,
      };
    });

    // Extract future forecast projections
    const futA = extractFutureWindowSeries(forecastA);
    const futB = extractFutureWindowSeries(forecastB);

    const futurePoints: any[] = [];
    const maxFutCount = Math.max(futA.values.length, futB.values.length);

    if (maxFutCount > 0) {
      for (let i = 0; i < maxFutCount; i++) {
        const dateStr = futA.dates[i] || futB.dates[i] || `+${i + 1}d`;
        const fPriceA = futA.values[i] ?? futA.values[futA.values.length - 1] ?? forecastA.quote.currentPrice ?? baseA;
        const fPriceB = futB.values[i] ?? futB.values[futB.values.length - 1] ?? forecastB.quote.currentPrice ?? baseB;

        const projPctA = Number((((fPriceA - baseA) / baseA) * 100).toFixed(2));
        const projPctB = Number((((fPriceB - baseB) / baseB) * 100).toFixed(2));

        futurePoints.push({
          date: dateStr,
          returnPctA: null,
          returnPctB: null,
          projPctA,
          projPctB,
          priceA: fPriceA,
          priceB: fPriceB,
          isFuture: true,
        });
      }
    }

    return {
      chartData: [...historyData, ...futurePoints],
      transitionDate,
    };
  }, [forecastA, forecastB]);

  const isBothLoaded = forecastA && forecastB;
  const isAnyLoading = isLoadingA || isLoadingB;

  return (
    <div className="space-y-6">
      {/* 1. Header & Quick Presets Toolbar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl backdrop-blur-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                <ArrowLeftRight className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
                  Comparador Cuantitativo IA
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-mono font-medium">
                    Head-to-Head & Recomendación
                  </span>
                </h1>
                <p className="text-xs sm:text-sm text-slate-400">
                  Enfrentamiento cara a cara entre dos acciones: análisis de Alpha, Ratios Sharpe/Sortino, persistencia fractal de Hurst y dictamen del Comité IA.
                </p>
              </div>
            </div>
          </div>

          {/* Timeframe Range Selector */}
          <div className="flex items-center gap-2 self-start lg:self-auto">
            <span className="text-xs text-slate-400 font-mono">Ventana:</span>
            <div className="bg-slate-950/80 p-1 rounded-xl border border-slate-800 flex items-center gap-1 font-mono text-xs">
              {(['1mo', '3mo', '6mo', '1y'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    range === r
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              onClick={() => runComparison(symbolA, symbolB, true)}
              disabled={isAnyLoading}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700 transition cursor-pointer"
              title="Actualizar datos a demanda"
            >
              <RefreshCw className={`h-4 w-4 ${isAnyLoading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>
          </div>
        </div>

        {/* Quick Ticker Pair Presets */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
            Duelos Frecuentes Recomendados:
          </span>
          <div className="flex flex-wrap gap-2">
            {POPULAR_PAIRS.map((pair) => {
              const isActive =
                (symbolA === pair.symbolA && symbolB === pair.symbolB) ||
                (symbolA === pair.symbolB && symbolB === pair.symbolA);
              return (
                <button
                  key={pair.label}
                  onClick={() => handleSelectPreset(pair)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-mono font-medium transition-all border cursor-pointer ${
                    isActive
                      ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <span className="font-bold text-white">{pair.symbolA}</span>
                  <span className="text-slate-500">vs</span>
                  <span className="font-bold text-white">{pair.symbolB}</span>
                  <span className="text-[10px] text-slate-500 hidden sm:inline">({pair.label})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Input Form */}
        <form onSubmit={handleApplyInputs} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-2">
          <div className="sm:col-span-5 space-y-1.5">
            <label className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
              Acción A (Ticker 1):
            </label>
            <div className="relative">
              <input
                type="text"
                value={inputA}
                onChange={(e) => setInputA(e.target.value.toUpperCase())}
                placeholder="Ej. SAN.MC, NVDA, ITX.MC"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-cyan-500 uppercase"
              />
            </div>
          </div>

          <div className="sm:col-span-2 flex justify-center pb-1">
            <button
              type="button"
              onClick={handleSwapSymbols}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer"
              title="Intercambiar acciones"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="sm:col-span-5 space-y-1.5">
            <label className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
              Acción B (Ticker 2):
            </label>
            <div className="flex gap-2">
              <input
                id="input-compare-ticker-b"
                type="text"
                value={inputB}
                onChange={(e) => setInputB(e.target.value.toUpperCase())}
                placeholder="Introduce ticker (ej. BBVA.MC, MSFT, IBE.MC)..."
                className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 focus:ring-1 focus:ring-amber-400 rounded-xl px-3.5 py-2 text-sm font-mono text-white focus:outline-none uppercase placeholder:normal-case placeholder-slate-500 transition"
              />
              <button
                type="submit"
                id="btn-compare-submit"
                disabled={isAnyLoading || !inputB.trim()}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-md transition cursor-pointer shrink-0"
              >
                Comparar
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Loading State Skeleton */}
      {isAnyLoading && (!forecastA || !forecastB) && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-indigo-500/20 border-t-indigo-400 animate-spin" />
            <Sparkles className="h-5 w-5 text-indigo-400 absolute inset-0 m-auto" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white font-mono">
              Analizando Cuantitativamente: {symbolA} {symbolB ? `vs ${symbolB}` : ''}
            </h3>
            <p className="text-xs text-slate-400">
              Calculando Ratios Sharpe, Sortino, modelos Time-LLM, matrices cuánticas HQMM y consistencia fractal de Hurst...
            </p>
          </div>
        </div>
      )}

      {/* Waiting for Ticker 2 state */}
      {!symbolB && !isAnyLoading && (
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-8 sm:p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-inner">
          <div className="h-14 w-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <ArrowLeftRight className="h-7 w-7" />
          </div>
          <div className="space-y-2 max-w-lg">
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              Esperando Ticker 2 para Procesar la Comparativa
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Introduce el símbolo de la segunda acción en el campo <strong className="text-amber-300 font-mono">Acción B (Ticker 2)</strong> y haz clic en <strong className="text-indigo-400">Comparar</strong> (o pulsa Enter) para procesar el análisis multimodelo head-to-head frente a <strong className="text-cyan-300 font-mono">{symbolA}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Error Banners */}
      {(errorA || errorB) && (
        <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 text-xs text-rose-300 space-y-1">
          {errorA && <div><strong>Error en {symbolA}:</strong> {errorA}</div>}
          {errorB && <div><strong>Error en {symbolB}:</strong> {errorB}</div>}
        </div>
      )}

      {/* 2. MAIN COMPARISON CONTENT (WHEN BOTH LOADED) */}
      {isBothLoaded && comparisonDiagnosis && (
        <>
          {/* A. HERO CARD: RECOMENDACIÓN IA DE LA MEJOR ACCIÓN */}
          <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950/70 via-slate-900 to-slate-950 border-2 border-indigo-500/40 rounded-2xl p-5 sm:p-7 shadow-2xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold tracking-wide">
                  <Trophy className="h-4 w-4 text-amber-400" />
                  RECOMENDACIÓN DEL COMITÉ MULTIMODELO IA
                </div>

                <div className="flex items-baseline gap-3">
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {comparisonDiagnosis.winner === 'TIE' ? (
                      'Paridad Estocástica (Empate Técnico)'
                    ) : (
                      <>
                        <span className="text-emerald-400">
                          {comparisonDiagnosis.winnerSymbol}
                        </span>{' '}
                        es la Opción Cuantitativa Superior
                      </>
                    )}
                  </h2>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
                  {comparisonDiagnosis.aiReasoningSummary}
                </p>
              </div>

              {/* Score Duel Gauge */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col items-center gap-2 shrink-0 shadow-inner">
                <div className="flex items-center gap-5 sm:gap-6">
                  {/* Score A */}
                  <div className="text-center">
                    <span className="text-[11px] font-mono font-bold text-cyan-400 block mb-0.5">
                      {forecastA.quote.symbol}
                    </span>
                    <div className={`text-2xl sm:text-3xl font-black font-mono ${
                      comparisonDiagnosis.winner === 'A' ? 'text-emerald-400' : 'text-slate-300'
                    }`}>
                      {comparisonDiagnosis.scoreA}
                      <span className="text-xs text-slate-500 font-normal">/100</span>
                    </div>
                    <span className="text-[10px] text-cyan-300 block font-mono font-bold">
                      Score Táctico (14d)
                    </span>
                  </div>

                  <div className="text-slate-600 font-bold font-mono text-sm">VS</div>

                  {/* Score B */}
                  <div className="text-center">
                    <span className="text-[11px] font-mono font-bold text-amber-400 block mb-0.5">
                      {forecastB.quote.symbol}
                    </span>
                    <div className={`text-2xl sm:text-3xl font-black font-mono ${
                      comparisonDiagnosis.winner === 'B' ? 'text-emerald-400' : 'text-slate-300'
                    }`}>
                      {comparisonDiagnosis.scoreB}
                      <span className="text-xs text-slate-500 font-normal">/100</span>
                    </div>
                    <span className="text-[10px] text-amber-300 block font-mono font-bold">
                      Score Táctico (14d)
                    </span>
                  </div>
                </div>

                {/* Score breakdown toggle */}
                <button
                  type="button"
                  onClick={() => setShowScoreDetails((prev) => !prev)}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 font-mono flex items-center gap-1 transition cursor-pointer pt-1 border-t border-slate-800/80 w-full justify-center"
                >
                  <HelpCircle className="h-3 w-3" />
                  <span>{showScoreDetails ? 'Ocultar desglose' : '¿Por qué este score?'}</span>
                </button>
              </div>
            </div>

            {/* Score Breakdown Detail Panel (When expanded) */}
            {showScoreDetails && (
              <div className="bg-slate-950/95 border border-indigo-500/30 rounded-xl p-4 space-y-3 text-xs animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-400" />
                    <span className="font-bold text-white font-mono">
                      Desglose Multifactorial del Score Cuantitativo IA (Ventana {range.toUpperCase()})
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Escala normalizada 0 - 100 pts
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono">
                    <thead>
                      <tr className="text-[11px] text-slate-400 border-b border-slate-800/80">
                        <th className="py-1.5 font-medium">Pilar Táctico Predictivo</th>
                        <th className="py-1.5 font-medium text-center">Peso Máx.</th>
                        <th className="py-1.5 font-medium text-cyan-300 text-center">{forecastA.quote.symbol}</th>
                        <th className="py-1.5 font-medium text-amber-300 text-center">{forecastB.quote.symbol}</th>
                        <th className="py-1.5 font-medium">Lógica Algorítmica Forward-Looking</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 text-[11px]">
                      {/* Pilar 1 */}
                      <tr>
                        <td className="py-2.5 font-semibold text-slate-200">1. Vector Predictivo del Ensamble (14d)</td>
                        <td className="py-2.5 text-center text-slate-400 font-bold">35 pts</td>
                        <td className="py-2.5 text-center font-bold text-cyan-400">
                          {comparisonDiagnosis.breakdownA.vectorScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            (TP1: {comparisonDiagnosis.breakdownA.tp1SignedPct >= 0 ? '+' : ''}{comparisonDiagnosis.breakdownA.tp1SignedPct.toFixed(1)}% · Conf: {Math.round(comparisonDiagnosis.breakdownA.playbookConf * 100)}%)
                          </span>
                        </td>
                        <td className="py-2.5 text-center font-bold text-amber-400">
                          {comparisonDiagnosis.breakdownB.vectorScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            (TP1: {comparisonDiagnosis.breakdownB.tp1SignedPct >= 0 ? '+' : ''}{comparisonDiagnosis.breakdownB.tp1SignedPct.toFixed(1)}% · Conf: {Math.round(comparisonDiagnosis.breakdownB.playbookConf * 100)}%)
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-300 text-[10px]">
                          Objetivo TP1 del Playbook operativo ponderado por su confianza (fórmula canónica del Score Táctico, máx. 35 pts).
                        </td>
                      </tr>

                      {/* Pilar 2 */}
                      <tr>
                        <td className="py-2.5 font-semibold text-slate-200">2. Coherencia del Régimen Actual (HQMM)</td>
                        <td className="py-2.5 text-center text-slate-400 font-bold">25 pts</td>
                        <td className="py-2.5 text-center font-bold text-cyan-400">
                          {comparisonDiagnosis.breakdownA.quantumScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            ({comparisonDiagnosis.breakdownA.dominantRegime} · P: {Math.round(comparisonDiagnosis.breakdownA.pBull * 100)}%)
                          </span>
                        </td>
                        <td className="py-2.5 text-center font-bold text-amber-400">
                          {comparisonDiagnosis.breakdownB.quantumScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            ({comparisonDiagnosis.breakdownB.dominantRegime} · P: {Math.round(comparisonDiagnosis.breakdownB.pBull * 100)}%)
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-300 text-[10px]">
                          Fuerza del régimen Markoviano instantáneo y pureza cuántica (entropía baja S &lt; 0.65 = impulso limpio).
                        </td>
                      </tr>

                      {/* Pilar 3 */}
                      <tr>
                        <td className="py-2.5 font-semibold text-slate-200">3. Asimetría Táctica Riesgo / Recompensa</td>
                        <td className="py-2.5 text-center text-slate-400 font-bold">25 pts</td>
                        <td className="py-2.5 text-center font-bold text-cyan-400">
                          {comparisonDiagnosis.breakdownA.rrScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            (R/R: {comparisonDiagnosis.breakdownA.rr.toFixed(1)}x · Stop 2N: -{comparisonDiagnosis.breakdownA.stopDistPct.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="py-2.5 text-center font-bold text-amber-400">
                          {comparisonDiagnosis.breakdownB.rrScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            (R/R: {comparisonDiagnosis.breakdownB.rr.toFixed(1)}x · Stop 2N: -{comparisonDiagnosis.breakdownB.stopDistPct.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-300 text-[10px]">
                          Expectativa matemática de entrada: distancia al objetivo de Take Profit frente al Stop Loss 2N.
                        </td>
                      </tr>

                      {/* Pilar 4 */}
                      <tr>
                        <td className="py-2.5 font-semibold text-slate-200">4. Inercia Fractal & Helmholtz</td>
                        <td className="py-2.5 text-center text-slate-400 font-bold">15 pts</td>
                        <td className="py-2.5 text-center font-bold text-cyan-400">
                          {comparisonDiagnosis.breakdownA.hurstScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            (H = {comparisonDiagnosis.breakdownA.hurst.toFixed(2)} · {comparisonDiagnosis.breakdownA.isHarmonic ? 'Armónico' : 'Diverg.'})
                          </span>
                        </td>
                        <td className="py-2.5 text-center font-bold text-amber-400">
                          {comparisonDiagnosis.breakdownB.hurstScore} pts
                          <span className="block text-[10px] text-slate-400 font-normal">
                            (H = {comparisonDiagnosis.breakdownB.hurst.toFixed(2)} · {comparisonDiagnosis.breakdownB.isHarmonic ? 'Armónico' : 'Diverg.'})
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-300 text-[10px]">
                          Persistencia estadística de la racha en curso (Efecto Joseph) y armonía de energía libre.
                        </td>
                      </tr>

                      {/* Total */}
                      <tr className="bg-slate-900/60 font-bold border-t-2 border-indigo-500/40">
                        <td className="py-2.5 text-white">SCORE TÁCTICO PREDICTIVO</td>
                        <td className="py-2.5 text-center text-slate-300">100 pts</td>
                        <td className="py-2.5 text-center text-emerald-400 text-sm">
                          {comparisonDiagnosis.scoreA} pts
                        </td>
                        <td className="py-2.5 text-center text-amber-400 text-sm">
                          {comparisonDiagnosis.scoreB} pts
                        </td>
                        <td className="py-2.5 text-indigo-300 text-[10px] font-normal">
                          {comparisonDiagnosis.winnerSymbol} aventaja por {comparisonDiagnosis.scoreDiff} puntos en idoneidad de posición.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/20 text-[11px] text-slate-300">
                  <strong className="text-indigo-300">💡 Perspectiva Táctica Orientada a la Posición:</strong> A diferencia de análisis tradicionales que solo miran rendimientos pasados por el retrovisor, este Score prioriza la <span className="text-cyan-300 font-semibold">fase actual</span>, el <span className="text-cyan-300 font-semibold">vector proyectado hacia los próximos 14 días</span> y la <span className="text-cyan-300 font-semibold">asimetría riesgo/recompensa</span> respecto al Stop Loss 2N.
                </div>
              </div>
            )}

            {/* Tactical Action Box */}
            <div className="bg-slate-950/80 border border-indigo-500/30 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <Target className="h-4 w-4 text-indigo-400 shrink-0" />
                <span className="text-slate-200">
                  <strong className="text-indigo-300">Directriz Táctica:</strong>{' '}
                  {comparisonDiagnosis.tacticalRecommendation}
                </span>
              </div>

              {/* Quick links to Dashboard */}
              <div className="flex items-center gap-2 shrink-0">
                {comparisonDiagnosis.winnerSymbol && (
                  <button
                    onClick={() => onSelectTickerForDashboard(comparisonDiagnosis.winnerSymbol!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 transition cursor-pointer"
                  >
                    <span>Ver {comparisonDiagnosis.winnerSymbol} en Dashboard</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* B. SIDE-BY-SIDE METRICS SCORECARD */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Ticker A Card */}
            <div className="bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
              {/* Card Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-cyan-400 inline-block" />
                    <span className="text-lg font-black text-white font-mono tracking-tight">
                      {forecastA.quote.symbol}
                    </span>
                    {comparisonDiagnosis.winner === 'A' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        🏆 GANADORA
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate max-w-[280px]">
                    {forecastA.quote.name}
                  </p>
                </div>

                <div className="text-right space-y-0.5">
                  <div className="text-lg font-black text-white font-mono">
                    {formatCurrency(forecastA.quote.currentPrice, forecastA.quote.currency)}
                  </div>
                  <div className="flex items-center justify-end gap-1.5 text-xs font-mono">
                    <span className={`font-bold px-1.5 py-0.5 rounded text-[11px] ${
                      comparisonDiagnosis.breakdownA.ret >= 0
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}>
                      {comparisonDiagnosis.breakdownA.ret >= 0 ? '+' : ''}{comparisonDiagnosis.breakdownA.ret.toFixed(1)}% ({range.toUpperCase()})
                    </span>
                    <span className={`text-[11px] ${
                      (forecastA.quote.changePercent || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {(forecastA.quote.changePercent || 0) >= 0 ? '+' : ''}{(forecastA.quote.changePercent || 0).toFixed(2)}% (1d)
                    </span>
                  </div>
                </div>
              </div>

              {/* Forward-Looking Tactical Diagnosis Block */}
              <div className="bg-slate-950/80 p-3 sm:p-3.5 rounded-xl border border-cyan-500/40 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-bold font-mono text-cyan-300">
                    <TrendingUp className="h-4 w-4 text-cyan-400" />
                    <span>Vector Predictivo (14d):</span>
                  </div>
                  <span className={`text-sm font-black font-mono px-2 py-0.5 rounded ${
                    comparisonDiagnosis.breakdownA.projRet >= 0
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}>
                    {comparisonDiagnosis.breakdownA.projRet >= 0 ? '+' : ''}{comparisonDiagnosis.breakdownA.projRet.toFixed(1)}%
                    <span className="text-[10px] text-slate-400 ml-1 font-normal font-sans">
                      (Obj: {formatCurrency(comparisonDiagnosis.breakdownA.target, forecastA.quote.currency)})
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/80 text-[11px] font-mono">
                  {/* Régimen HQMM */}
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Régimen HQMM</span>
                    <span className={`font-bold block ${
                      comparisonDiagnosis.breakdownA.dominantRegime === 'Bullish' ? 'text-emerald-400' : comparisonDiagnosis.breakdownA.dominantRegime === 'Bearish' ? 'text-rose-400' : 'text-cyan-400'
                    }`}>
                      {comparisonDiagnosis.breakdownA.dominantRegime}
                    </span>
                    <span className="text-[10px] text-slate-400">P(Bull): {Math.round(comparisonDiagnosis.breakdownA.pBull * 100)}%</span>
                  </div>

                  {/* Asimetría R/R vs Stop 2N */}
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Asimetría R/R</span>
                    <span className="font-bold text-amber-300 block">
                      {comparisonDiagnosis.breakdownA.rr.toFixed(1)}x
                    </span>
                    <span className="text-[10px] text-rose-400">Stop: -{comparisonDiagnosis.breakdownA.stopDistPct.toFixed(1)}%</span>
                  </div>

                  {/* Inercia de Impulso */}
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Inercia Fractal</span>
                    <span className="font-bold text-purple-300 block">
                      H = {comparisonDiagnosis.breakdownA.hurst.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate block">
                      {comparisonDiagnosis.breakdownA.hurstShortLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metrics Table for A */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Ratio Sharpe</span>
                  <span className={`text-sm font-bold font-mono ${
                    comparisonDiagnosis.breakdownA.sharpe >= comparisonDiagnosis.breakdownB.sharpe ? 'text-emerald-400' : 'text-slate-200'
                  }`}>
                    {comparisonDiagnosis.breakdownA.sharpe.toFixed(2)}
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Ratio Sortino</span>
                  <span className={`text-sm font-bold font-mono ${
                    comparisonDiagnosis.breakdownA.sortino >= comparisonDiagnosis.breakdownB.sortino ? 'text-emerald-400' : 'text-slate-200'
                  }`}>
                    {comparisonDiagnosis.breakdownA.sortino.toFixed(2)}
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Volatilidad Anual</span>
                  <span className={`text-sm font-bold font-mono ${
                    comparisonDiagnosis.breakdownA.vol <= comparisonDiagnosis.breakdownB.vol ? 'text-cyan-400' : 'text-slate-300'
                  }`}>
                    {comparisonDiagnosis.breakdownA.vol.toFixed(1)}%
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Max Drawdown</span>
                  <span className="text-sm font-bold font-mono text-rose-400">
                    -{comparisonDiagnosis.breakdownA.dd.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Advanced Physics: Fractal & Quantum */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Exponente de Hurst</span>
                    <span className="font-mono font-bold text-amber-300">
                      H = {comparisonDiagnosis.breakdownA.hurst.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {comparisonDiagnosis.breakdownA.hurstLongLabel}
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Entropía Von Neumann</span>
                    <span className="font-mono font-bold text-purple-300">
                      S = {comparisonDiagnosis.breakdownA.entropy.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {comparisonDiagnosis.breakdownA.entropy <= 0.65
                      ? comparisonDiagnosis.breakdownA.isBull
                        ? 'Estado Puro Alcista'
                        : 'Estado Puro Bajista'
                      : 'Superposición Estocástica'}
                  </span>
                </div>
              </div>

              {/* Turtle & Committee Sizing */}
              {forecastA.turtleMetrics && (
                <div className="bg-slate-950/50 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-400">Sistema Tortugas:</span>
                  <span className="text-slate-200">
                    N = {formatCurrency(forecastA.turtleMetrics.n, forecastA.quote.currency)} (1U: {forecastA.turtleMetrics.suggestedUnitShares} acc.)
                  </span>
                  <span className="text-emerald-400 font-bold">
                    Máx. {comparisonDiagnosis.breakdownA.turtleUnits} Unidades
                  </span>
                </div>
              )}

              {/* Quick Actions */}
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => onSelectTickerForDashboard(forecastA.quote.symbol)}
                  className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition flex items-center gap-1 cursor-pointer"
                >
                  Abrir en Dashboard <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={() => onSelectTickerForSimulation(forecastA.quote.symbol)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition cursor-pointer"
                    title="Simular en Backtest 6M"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onAddToPortfolio(forecastA.quote.symbol)}
                    disabled={isInPortfolio(forecastA.quote.symbol)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                      isInPortfolio(forecastA.quote.symbol)
                        ? 'bg-slate-800 text-slate-500'
                        : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40'
                    }`}
                  >
                    {isInPortfolio(forecastA.quote.symbol) ? 'En Cartera' : '+ Cartera'}
                  </button>
                </div>
              </div>
            </div>

            {/* Ticker B Card */}
            <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
              {/* Card Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" />
                    <span className="text-lg font-black text-white font-mono tracking-tight">
                      {forecastB.quote.symbol}
                    </span>
                    {comparisonDiagnosis.winner === 'B' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        🏆 GANADORA
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate max-w-[280px]">
                    {forecastB.quote.name}
                  </p>
                </div>

                <div className="text-right space-y-0.5">
                  <div className="text-lg font-black text-white font-mono">
                    {formatCurrency(forecastB.quote.currentPrice, forecastB.quote.currency)}
                  </div>
                  <div className="flex items-center justify-end gap-1.5 text-xs font-mono">
                    <span className={`font-bold px-1.5 py-0.5 rounded text-[11px] ${
                      comparisonDiagnosis.breakdownB.ret >= 0
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}>
                      {comparisonDiagnosis.breakdownB.ret >= 0 ? '+' : ''}{comparisonDiagnosis.breakdownB.ret.toFixed(1)}% ({range.toUpperCase()})
                    </span>
                    <span className={`text-[11px] ${
                      (forecastB.quote.changePercent || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {(forecastB.quote.changePercent || 0) >= 0 ? '+' : ''}{(forecastB.quote.changePercent || 0).toFixed(2)}% (1d)
                    </span>
                  </div>
                </div>
              </div>

              {/* Forward-Looking Tactical Diagnosis Block */}
              <div className="bg-slate-950/80 p-3 sm:p-3.5 rounded-xl border border-amber-500/40 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-bold font-mono text-amber-300">
                    <TrendingUp className="h-4 w-4 text-amber-400" />
                    <span>Vector Predictivo (14d):</span>
                  </div>
                  <span className={`text-sm font-black font-mono px-2 py-0.5 rounded ${
                    comparisonDiagnosis.breakdownB.projRet >= 0
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}>
                    {comparisonDiagnosis.breakdownB.projRet >= 0 ? '+' : ''}{comparisonDiagnosis.breakdownB.projRet.toFixed(1)}%
                    <span className="text-[10px] text-slate-400 ml-1 font-normal font-sans">
                      (Obj: {formatCurrency(comparisonDiagnosis.breakdownB.target, forecastB.quote.currency)})
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/80 text-[11px] font-mono">
                  {/* Régimen HQMM */}
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Régimen HQMM</span>
                    <span className={`font-bold block ${
                      comparisonDiagnosis.breakdownB.dominantRegime === 'Bullish' ? 'text-emerald-400' : comparisonDiagnosis.breakdownB.dominantRegime === 'Bearish' ? 'text-rose-400' : 'text-amber-400'
                    }`}>
                      {comparisonDiagnosis.breakdownB.dominantRegime}
                    </span>
                    <span className="text-[10px] text-slate-400">P(Bull): {Math.round(comparisonDiagnosis.breakdownB.pBull * 100)}%</span>
                  </div>

                  {/* Asimetría R/R vs Stop 2N */}
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Asimetría R/R</span>
                    <span className="font-bold text-amber-300 block">
                      {comparisonDiagnosis.breakdownB.rr.toFixed(1)}x
                    </span>
                    <span className="text-[10px] text-rose-400">Stop: -{comparisonDiagnosis.breakdownB.stopDistPct.toFixed(1)}%</span>
                  </div>

                  {/* Inercia de Impulso */}
                  <div className="bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Inercia Fractal</span>
                    <span className="font-bold text-purple-300 block">
                      H = {comparisonDiagnosis.breakdownB.hurst.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate block">
                      {comparisonDiagnosis.breakdownB.hurstShortLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metrics Table for B */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Ratio Sharpe</span>
                  <span className={`text-sm font-bold font-mono ${
                    comparisonDiagnosis.breakdownB.sharpe >= comparisonDiagnosis.breakdownA.sharpe ? 'text-emerald-400' : 'text-slate-200'
                  }`}>
                    {comparisonDiagnosis.breakdownB.sharpe.toFixed(2)}
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Ratio Sortino</span>
                  <span className={`text-sm font-bold font-mono ${
                    comparisonDiagnosis.breakdownB.sortino >= comparisonDiagnosis.breakdownA.sortino ? 'text-emerald-400' : 'text-slate-200'
                  }`}>
                    {comparisonDiagnosis.breakdownB.sortino.toFixed(2)}
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Volatilidad Anual</span>
                  <span className={`text-sm font-bold font-mono ${
                    comparisonDiagnosis.breakdownB.vol <= comparisonDiagnosis.breakdownA.vol ? 'text-amber-400' : 'text-slate-300'
                  }`}>
                    {comparisonDiagnosis.breakdownB.vol.toFixed(1)}%
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Max Drawdown</span>
                  <span className="text-sm font-bold font-mono text-rose-400">
                    -{comparisonDiagnosis.breakdownB.dd.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Advanced Physics: Fractal & Quantum */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Exponente de Hurst</span>
                    <span className="font-mono font-bold text-amber-300">
                      H = {comparisonDiagnosis.breakdownB.hurst.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {comparisonDiagnosis.breakdownB.hurstLongLabel}
                  </span>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Entropía Von Neumann</span>
                    <span className="font-mono font-bold text-purple-300">
                      S = {comparisonDiagnosis.breakdownB.entropy.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {comparisonDiagnosis.breakdownB.entropy <= 0.65
                      ? comparisonDiagnosis.breakdownB.isBull
                        ? 'Estado Puro Alcista'
                        : 'Estado Puro Bajista'
                      : 'Superposición Estocástica'}
                  </span>
                </div>
              </div>

              {/* Turtle & Committee Sizing */}
              {forecastB.turtleMetrics && (
                <div className="bg-slate-950/50 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-400">Sistema Tortugas:</span>
                  <span className="text-slate-200">
                    N = {formatCurrency(forecastB.turtleMetrics.n, forecastB.quote.currency)} (1U: {forecastB.turtleMetrics.suggestedUnitShares} acc.)
                  </span>
                  <span className="text-emerald-400 font-bold">
                    Máx. {comparisonDiagnosis.breakdownB.turtleUnits} Unidades
                  </span>
                </div>
              )}

              {/* Quick Actions */}
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => onSelectTickerForDashboard(forecastB.quote.symbol)}
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition flex items-center gap-1 cursor-pointer"
                >
                  Abrir en Dashboard <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={() => onSelectTickerForSimulation(forecastB.quote.symbol)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition cursor-pointer"
                    title="Simular en Backtest 6M"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onAddToPortfolio(forecastB.quote.symbol)}
                    disabled={isInPortfolio(forecastB.quote.symbol)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                      isInPortfolio(forecastB.quote.symbol)
                        ? 'bg-slate-800 text-slate-500'
                        : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {isInPortfolio(forecastB.quote.symbol) ? 'En Cartera' : '+ Cartera'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* C. DUAL RELATIVE RETURN NORMALIZED CHART */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="space-y-0.5">
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <Activity className="h-4 w-4 text-indigo-400" />
                  Evolución Comparada: Histórico y Vector Predictivo a 14 Días (%)
                </h3>
                <p className="text-xs text-slate-400">
                  Rendimiento acumulado normalizado (base 0%) durante el periodo {range.toUpperCase()} y proyección extendida a 14 días (línea discontinua) según el Ensamble IA.
                </p>
              </div>

              {/* Legend Badges */}
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
                  <span className="text-cyan-300 font-bold">{forecastA.quote.symbol}</span>
                  <span className="text-slate-500 text-[10px]">(Histórico)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-b border-dashed border-cyan-400 inline-block" />
                  <span className="text-cyan-400/80 font-bold">{forecastA.quote.symbol}</span>
                  <span className="text-cyan-400/60 text-[10px]">(Proy. 14d)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                  <span className="text-amber-300 font-bold">{forecastB.quote.symbol}</span>
                  <span className="text-slate-500 text-[10px]">(Histórico)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-b border-dashed border-amber-400 inline-block" />
                  <span className="text-amber-400/80 font-bold">{forecastB.quote.symbol}</span>
                  <span className="text-amber-400/60 text-[10px]">(Proy. 14d)</span>
                </div>
              </div>
            </div>

            {/* Chart Container */}
            <div className="h-72 sm:h-80 w-full">
              {normalizedChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={normalizedChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="date"
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(val) => {
                        const parts = val.split('-');
                        return parts.length >= 3 ? `${parts[2]}/${parts[1]}` : val;
                      }}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      unit="%"
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          const valA = data.isFuture ? data.projPctA : (data.returnPctA ?? data.projPctA);
                          const valB = data.isFuture ? data.projPctB : (data.returnPctB ?? data.projPctB);
                          return (
                            <div className="bg-slate-950 border border-slate-700 p-3 rounded-xl shadow-xl text-xs font-mono space-y-1.5">
                              <div className="flex items-center justify-between border-b border-slate-800 pb-1 gap-3">
                                <span className="text-slate-300 font-bold">{data.date}</span>
                                {data.isFuture ? (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 rounded">
                                    Proyección 14d
                                  </span>
                                ) : (
                                  <span className="text-slate-500 text-[10px]">Histórico</span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-4 text-cyan-300">
                                <span>{forecastA.quote.symbol}:</span>
                                <span className="font-bold">
                                  {valA != null ? `${valA >= 0 ? '+' : ''}${valA}%` : 'N/A'}{' '}
                                  {data.priceA != null ? `(${formatCurrency(data.priceA, forecastA.quote.currency)})` : ''}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-4 text-amber-300">
                                <span>{forecastB.quote.symbol}:</span>
                                <span className="font-bold">
                                  {valB != null ? `${valB >= 0 ? '+' : ''}${valB}%` : 'N/A'}{' '}
                                  {data.priceB != null ? `(${formatCurrency(data.priceB, forecastB.quote.currency)})` : ''}
                                </span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
                    {transitionDate && (
                      <ReferenceArea
                        {...({
                          x1: transitionDate,
                          stroke: '#6366f1',
                          strokeOpacity: 0.35,
                          strokeDasharray: '3 3',
                          fill: '#6366f1',
                          fillOpacity: 0.07,
                          label: {
                            value: 'Proyección IA (14d)',
                            position: 'insideTopLeft',
                            fill: '#818cf8',
                            fontSize: 10,
                            fontWeight: 'bold',
                          },
                        } as any)}
                      />
                    )}
                    {transitionDate && (
                      <ReferenceLine
                        x={transitionDate}
                        stroke="#6366f1"
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                      />
                    )}
                    {/* Historical solid lines */}
                    <Line
                      type="monotone"
                      dataKey="returnPctA"
                      stroke="#22d3ee"
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                      name={`${forecastA.quote.symbol} (Histórico)`}
                    />
                    <Line
                      type="monotone"
                      dataKey="returnPctB"
                      stroke="#fbbf24"
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                      name={`${forecastB.quote.symbol} (Histórico)`}
                    />
                    {/* Future projected dashed lines */}
                    <Line
                      type="monotone"
                      dataKey="projPctA"
                      stroke="#22d3ee"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                      name={`${forecastA.quote.symbol} (Proyección 14d)`}
                    />
                    <Line
                      type="monotone"
                      dataKey="projPctB"
                      stroke="#fbbf24"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                      name={`${forecastB.quote.symbol} (Proyección 14d)`}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                  Sincronizando puntos históricos comunes...
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
