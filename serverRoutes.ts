import type { Router } from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { HQMMEngine } from './src/lib/hqmm';
import { TemporalVaeEngine, HelmholtzEngine, TemporalVaeDiagnostics } from './src/lib/temporalVae';
import { calculateMetrics, calculateAsymmetricLoss } from './src/lib/metrics';
import { computeHurstAndFractal, compareModelFractals } from './src/lib/fractal';
import { buildDeterministicAISynthesis, buildAISynthesisPrompt } from './src/lib/aiSynthesis';
import { runRecursiveSelfImprovement } from './src/lib/recursiveOptimizer';
import { runSixMonthBacktest } from './src/lib/backtestEngine';
import { calculateTurtleMetrics } from './src/lib/turtleEngine';
import { computeOutlierHunterMetrics } from './src/lib/outlierHunter';
import { calculateRSI, calculateGarmanKlassVolatility, calculateVWAPDeviation, calculateConformalQuantile } from './src/lib/indicators';
import { translateToFinancialSpanish, translateListToFinancialSpanish } from './src/lib/financialSpanish';
import { runTimesFm3Forecast } from './timesfmBridge';
import { ForecastPoint, ForecastResult, ModelMetrics, StockPricePoint, StockQuote, FractalMetrics, AIModelSynthesis, ScannedTickerResult, BacktestLastTradeDetail, NewsSentimentAnalysis, NewsSentimentItem, NewsSentimentSource, SentimentPolarity } from './src/types';



// Lazy Gemini Client Initialization
let aiClient: GoogleGenAI | null = null;

/**
 * Projects 3 raw positive weights onto the bounded simplex:
 *   minW <= w_i <= maxW  and  w_llm + w_hqmm + w_vae === 1.00
 * Prevents ensemble drift/scaling artifacts when clamping individual weights.
 */
function normalizeTriEnsembleWeights(
  rawLLM: number,
  rawHQMM: number,
  rawVAE: number,
  minW = 0.10,
  maxW = 0.70
): { llm: number; hqmm: number; vae: number } {
  let w = [
    Number.isFinite(rawLLM) && rawLLM > 0 ? rawLLM : 1 / 3,
    Number.isFinite(rawHQMM) && rawHQMM > 0 ? rawHQMM : 1 / 3,
    Number.isFinite(rawVAE) && rawVAE > 0 ? rawVAE : 1 / 3,
  ];
  const initSum = w[0] + w[1] + w[2];
  w = initSum > 0 ? w.map((v) => v / initSum) : [1 / 3, 1 / 3, 1 / 3];

  for (let iter = 0; iter < 8; iter++) {
    w = w.map((v) => Math.max(minW, Math.min(maxW, v)));
    const diff = 1 - (w[0] + w[1] + w[2]);
    if (Math.abs(diff) < 1e-9) break;
    const eligible = [0, 1, 2].filter((i) => (diff > 0 ? w[i] < maxW - 1e-9 : w[i] > minW + 1e-9));
    if (eligible.length === 0) break;
    const eligibleSum = eligible.reduce((acc, i) => acc + w[i], 0);
    for (const i of eligible) {
      w[i] += eligibleSum > 0 ? diff * (w[i] / eligibleSum) : diff / eligible.length;
    }
  }

  const finalSum = w[0] + w[1] + w[2];
  const n0 = finalSum > 0 ? w[0] / finalSum : 0.34;
  const n1 = finalSum > 0 ? w[1] / finalSum : 0.33;
  const llm = Number(n0.toFixed(2));
  const hqmm = Number(n1.toFixed(2));
  const vae = Number((1 - llm - hqmm).toFixed(2));
  return { llm, hqmm, vae };
}
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!aiClient) {
    try {
      aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    } catch (e) {
      console.warn('Warning: Failed to initialize GoogleGenAI client:', e);
      return null;
    }
  }
  return aiClient;
}

// Cooldown tracker for Gemini models to respect rate limits and 429 quota exhaustion gracefully
const modelCooldowns = new Map<string, number>();

function parseRetryDelayMs(errStr: string): number {
  const explicitMatch = errStr.match(/(?:retryDelay["']?\s*:\s*["']?|retry in\s+)([0-9.]+)s/i);
  if (explicitMatch && explicitMatch[1]) {
    const parsedMs = Math.ceil(parseFloat(explicitMatch[1]) * 1000) + 1500;
    return Math.min(60000, Math.max(5000, parsedMs));
  }
  return 20000; // Default 20 seconds for transient RPM rate limits
}

function isModelAvailable(modelName: string): boolean {
  const coolUntil = modelCooldowns.get(modelName);
  if (!coolUntil) return true;
  if (Date.now() > coolUntil) {
    modelCooldowns.delete(modelName);
    return true;
  }
  return false;
}

function markModelCooldown(modelName: string, durationMs = 60000) {
  modelCooldowns.set(modelName, Date.now() + durationMs);
}

// Resilient promise timeout helper to prevent Gemini requests from stalling the server
async function callWithTimeout<T>(promise: Promise<T>, timeoutMs = 12000): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer!);
  }
}

// Fetch helper with real AbortController cancellation so timed-out requests do not linger
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 4000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const ALLOWED_RANGES = new Set(['5d', '1mo', '3mo', '6mo', '1y', '2y', '5y']);
function sanitizeRange(raw: unknown, fallback = '6mo'): string {
  return typeof raw === 'string' && ALLOWED_RANGES.has(raw) ? raw : fallback;
}

function clampBoundedInt(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

function parseJsonTolerant<T = any>(rawText: string): T {
  const trimmed = rawText.trim();
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(stripped) as T;
}

function setBoundedMap<K, V>(map: Map<K, V>, key: K, value: V, maxEntries = 300): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, value);
}

// In-memory cache for forecast responses to ensure instant sub-millisecond tab switching & reload
const forecastCache = new Map<string, { timestamp: number; data: ForecastResult }>();
const FORECAST_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

// Global Gemini Synthesis Schema
const synthSchema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: { type: Type.STRING },
    modelAgreementLevel: {
      type: Type.STRING,
      enum: ['Alto Consenso', 'Divergencia Moderada', 'Conflicto de Modelos'],
    },
    consensusReasoning: { type: Type.STRING },
    agreementScore: { type: Type.NUMBER },
    llmStrengthsWeaknesses: {
      type: Type.OBJECT,
      properties: {
        strengths: { type: Type.STRING },
        weaknesses: { type: Type.STRING },
      },
      required: ['strengths', 'weaknesses'],
    },
    hqmmStrengthsWeaknesses: {
      type: Type.OBJECT,
      properties: {
        strengths: { type: Type.STRING },
        weaknesses: { type: Type.STRING },
      },
      required: ['strengths', 'weaknesses'],
    },
    helmholtzStrengthsWeaknesses: {
      type: Type.OBJECT,
      properties: {
        strengths: { type: Type.STRING },
        weaknesses: { type: Type.STRING },
      },
      required: ['strengths', 'weaknesses'],
    },
    performanceComparisonReasoning: { type: Type.STRING },
    fractalCrossValidation: { type: Type.STRING },
    operationalPlaybook: {
      type: Type.OBJECT,
      properties: {
        actionSignal: { type: Type.STRING },
        actionSignalType: { type: Type.STRING },
        confidenceScore: { type: Type.NUMBER },
        timeHorizonDays: { type: Type.NUMBER },
        entryZone: {
          type: Type.OBJECT,
          properties: {
            min: { type: Type.NUMBER },
            max: { type: Type.NUMBER },
          },
          required: ['min', 'max'],
        },
        stopLoss: { type: Type.NUMBER },
        stopLossReason: { type: Type.STRING },
        takeProfit1: { type: Type.NUMBER },
        takeProfit2: { type: Type.NUMBER },
        riskRewardRatio: { type: Type.STRING },
        strategyType: { type: Type.STRING },
        positionSizing: { type: Type.STRING },
        sizingReason: { type: Type.STRING },
        invalidationCriteria: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        confirmationTriggers: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'actionSignal',
        'actionSignalType',
        'confidenceScore',
        'timeHorizonDays',
        'entryZone',
        'stopLoss',
        'stopLossReason',
        'takeProfit1',
        'takeProfit2',
        'riskRewardRatio',
        'strategyType',
        'positionSizing',
        'sizingReason',
        'invalidationCriteria',
        'confirmationTriggers',
      ],
    },
    modelReliabilityVerdict: { type: Type.STRING },
    scenarioAnalysis: {
      type: Type.OBJECT,
      properties: {
        bullishScenario: {
          type: Type.OBJECT,
          properties: {
            probability: { type: Type.NUMBER },
            target: { type: Type.NUMBER },
            catalyst: { type: Type.STRING },
          },
          required: ['probability', 'target', 'catalyst'],
        },
        bearishScenario: {
          type: Type.OBJECT,
          properties: {
            probability: { type: Type.NUMBER },
            target: { type: Type.NUMBER },
            riskFactor: { type: Type.STRING },
          },
          required: ['probability', 'target', 'riskFactor'],
        },
        baseCase: {
          type: Type.OBJECT,
          properties: {
            probability: { type: Type.NUMBER },
            target: { type: Type.NUMBER },
            description: { type: Type.STRING },
          },
          required: ['probability', 'target', 'description'],
        },
      },
      required: ['bullishScenario', 'bearishScenario', 'baseCase'],
    },
  },
  required: [
    'executiveSummary',
    'modelAgreementLevel',
    'agreementScore',
    'llmStrengthsWeaknesses',
    'hqmmStrengthsWeaknesses',
    'performanceComparisonReasoning',
    'fractalCrossValidation',
    'operationalPlaybook',
    'modelReliabilityVerdict',
    'scenarioAnalysis',
  ],
};

function finalizePlaybookAndScenarios(
  synth: AIModelSynthesis,
  refPrice: number,
  currency: string,
  riskProfile?: string,
  ensembleReturnPct?: number
): AIModelSynthesis {
  const pb = synth.operationalPlaybook;
  const price = Number(refPrice) > 0 ? Number(refPrice) : 100;

  if (pb && pb.actionSignalType === 'bearish' && typeof ensembleReturnPct === 'number' && ensembleReturnPct > 1.2) {
    pb.actionSignal = 'MANTENER / NEUTRAL';
    pb.actionSignalType = 'neutral';
    pb.strategyType = 'Gestión de Rango / Esperar';
    pb.stopLoss = Number((price * 0.96).toFixed(2));
    pb.takeProfit1 = Number((price * 1.06).toFixed(2));
    pb.takeProfit2 = Number((price * 1.09).toFixed(2));
  }

  const isBearish = pb?.actionSignalType === 'bearish';
  const isBullish = pb?.actionSignalType === 'bullish';

  if (pb) {
    // Directional sanity for SL/TP
    if (isBearish) {
      if (typeof pb.stopLoss !== 'number' || !isFinite(pb.stopLoss) || pb.stopLoss <= price) {
        pb.stopLoss = Number((price * 1.04).toFixed(2));
      }
      if (typeof pb.takeProfit1 !== 'number' || !isFinite(pb.takeProfit1) || pb.takeProfit1 >= price) {
        pb.takeProfit1 = Number((price * 0.94).toFixed(2));
      }
      if (typeof pb.takeProfit2 !== 'number' || !isFinite(pb.takeProfit2) || pb.takeProfit2 >= pb.takeProfit1) {
        pb.takeProfit2 = Number((pb.takeProfit1 * 0.975).toFixed(2));
      }
    } else {
      if (typeof pb.stopLoss !== 'number' || !isFinite(pb.stopLoss) || pb.stopLoss >= price) {
        pb.stopLoss = Number((price * 0.96).toFixed(2));
      }
      if (typeof pb.takeProfit1 !== 'number' || !isFinite(pb.takeProfit1) || pb.takeProfit1 <= price) {
        pb.takeProfit1 = Number((price * 1.06).toFixed(2));
      }
      if (typeof pb.takeProfit2 !== 'number' || !isFinite(pb.takeProfit2) || pb.takeProfit2 <= pb.takeProfit1) {
        pb.takeProfit2 = Number((pb.takeProfit1 * 1.025).toFixed(2));
      }
    }

    const normProfile = (riskProfile || '').toLowerCase();
    if (normProfile === 'conservative' || normProfile === 'conservador') {
      pb.stopLoss = Number((price * (isBearish ? 1.015 : 0.985)).toFixed(2));
      pb.positionSizing = '25-30% (Exposición Táctica Reducida)';
      pb.sizingReason = 'Perfil Conservador: Stop loss acotado al 1.5% del precio y exposición de capital limitada al 25-30% para protección máxima de drawdown.';
      pb.stopLossReason = `Stop Loss ceñido al 1.5% (${pb.stopLoss} ${currency}) bajo perfil Conservador.`;
      if (Array.isArray(pb.invalidationCriteria) && pb.invalidationCriteria.length > 0) {
        pb.invalidationCriteria[0] = isBearish
          ? `Cierre diario por encima de ${pb.stopLoss} ${currency} que invalida la hipótesis bajista.`
          : `Pérdida del nivel ${pb.stopLoss} ${currency} en cierre diario (activación estricta de Stop Loss).`;
      }
    } else if (normProfile === 'aggressive' || normProfile === 'agresivo') {
      pb.positionSizing = '100% (Posición Estándar)';
      pb.takeProfit2 = Number((pb.takeProfit2 * (isBearish ? 0.98 : 1.02)).toFixed(2));
      pb.sizingReason = 'Perfil Agresivo: Sizing completo al 100% con búsqueda de extensión de beneficios en TP2.';
    }

    const riskDist = Math.abs(price - Number(pb.stopLoss || price));
    const rewardDist = Math.abs(Number(pb.takeProfit1 || price) - price);
    if (riskDist > 0 && rewardDist > 0) {
      let rrNum = rewardDist / riskDist;
      if ((isBearish || isBullish) && rrNum < 1.1) {
        pb.takeProfit1 = isBearish
          ? Number((price - riskDist * 1.35).toFixed(2))
          : Number((price + riskDist * 1.35).toFixed(2));
        pb.takeProfit2 = isBearish
          ? Number(Math.min(pb.takeProfit1 * 0.975, Number(pb.takeProfit2 || pb.takeProfit1)).toFixed(2))
          : Number(Math.max(pb.takeProfit1 * 1.025, Number(pb.takeProfit2 || pb.takeProfit1)).toFixed(2));
        rrNum = 1.35;
      }
      pb.riskRewardRatio = `1 : ${rrNum.toFixed(1)}`;
    }
  }

  // Normalize scenario probabilities (strict sum === 100) and directional targets
  if (synth.scenarioAnalysis) {
    const sa = synth.scenarioAnalysis;
    const toPct = (v: any, def: number) => {
      const n = Number(v);
      if (!isFinite(n) || n <= 0) return def;
      return n <= 1 ? n * 100 : n;
    };
    const rBull = Math.max(5, toPct(sa.bullishScenario?.probability, 35));
    const rBase = Math.max(10, toPct(sa.baseCase?.probability, 40));
    const rBear = Math.max(5, toPct(sa.bearishScenario?.probability, 25));
    const sum = rBull + rBase + rBear;
    let pBull = Math.round((rBull / sum) * 100);
    let pBear = Math.round((rBear / sum) * 100);
    let pBase = 100 - pBull - pBear;
    if (pBase < 10) {
      const deficit = 10 - pBase;
      pBase = 10;
      if (pBull >= pBear) pBull -= deficit;
      else pBear -= deficit;
    }

    if (sa.bullishScenario) {
      sa.bullishScenario.probability = pBull;
      const bullRaw = Number(sa.bullishScenario.target);
      const bullFloor = Number((price * 1.04).toFixed(2));
      sa.bullishScenario.target = isFinite(bullRaw) && bullRaw > price
        ? Number(Math.max(bullRaw, isBullish && pb ? pb.takeProfit2 : bullFloor).toFixed(2))
        : Number(Math.max(bullFloor, isBullish && pb ? pb.takeProfit2 : bullFloor).toFixed(2));
    }
    if (sa.bearishScenario) {
      sa.bearishScenario.probability = pBear;
      const bearRaw = Number(sa.bearishScenario.target);
      const bearCeil = Number((price * 0.96).toFixed(2));
      sa.bearishScenario.target = isFinite(bearRaw) && bearRaw < price
        ? Number(Math.min(bearRaw, isBearish && pb ? pb.takeProfit2 : bearCeil).toFixed(2))
        : Number(Math.min(bearCeil, isBearish && pb ? pb.takeProfit2 : bearCeil).toFixed(2));
    }
    if (sa.baseCase) {
      sa.baseCase.probability = pBase;
      const baseTarget = isBullish || isBearish
        ? Number((pb?.takeProfit1 ?? price).toFixed(2))
        : Number((isFinite(Number(sa.baseCase.target)) && Number(sa.baseCase.target) > 0 ? Number(sa.baseCase.target) : price).toFixed(2));
      sa.baseCase.target = baseTarget;
      if (!sa.baseCase.description || !sa.baseCase.description.includes(String(baseTarget))) {
        sa.baseCase.description = `Evolución dentro de las bandas de Mandelbrot convergiendo hacia el objetivo central estimado en ${baseTarget} ${currency}.`;
      }
    }
  }

  return synth;
}

/**
 * Resilient multi-model Gemini caller with fallback to deterministic quantitative synthesis
 */
async function generateAISynthesisWithGemini(
  synthesisInput: any,
  riskProfile?: string
): Promise<AIModelSynthesis> {
  const refPrice = Number(synthesisInput.lastClose) || Number(synthesisInput.quote?.currentPrice) || 100;
  const currency = synthesisInput.quote?.currency || 'USD';
  const ensPreds: number[] = synthesisInput.ensembleFuturePredictions || [];
  const ensFinal = ensPreds.length > 0 ? ensPreds[ensPreds.length - 1] : undefined;
  const ensReturnPct = typeof ensFinal === 'number' && refPrice > 0
    ? ((ensFinal - refPrice) / refPrice) * 100
    : undefined;
  const deterministicFallback = finalizePlaybookAndScenarios(
    buildDeterministicAISynthesis(synthesisInput),
    refPrice,
    currency,
    riskProfile,
    ensReturnPct
  );

  const ai = getAiClient();
  if (!ai) {
    return deterministicFallback;
  }

  let prompt = buildAISynthesisPrompt(synthesisInput);
  if (riskProfile) {
    prompt += `\nSPECIAL RISK PROFILE: The trader has specified a '${riskProfile}' risk tolerance. Calibrate stop loss distance, position sizing, and profit targets accordingly.`;
  }

  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];

  for (const modelName of candidateModels) {
    if (!isModelAvailable(modelName)) continue;

    try {
      const synthConfig: Record<string, any> = {
        responseMimeType: 'application/json',
        responseSchema: synthSchema,
        seed: 42,
      };
      if (modelName === 'gemini-4-hydrogen') {
        synthConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      const resp = await callWithTimeout(
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: synthConfig,
        }),
        9000
      );

      if (resp && resp.text) {
        const parsed = parseJsonTolerant(resp.text);
        if (parsed.executiveSummary && parsed.operationalPlaybook) {
          const raw = String(parsed.modelAgreementLevel || '');
          if (/alto|high|elevad/i.test(raw) && !/conflict|divergen/i.test(raw)) {
            parsed.modelAgreementLevel = 'Alto Consenso';
          } else if (/conflict|direct conflict|opuesto|incompatib/i.test(raw)) {
            parsed.modelAgreementLevel = 'Conflicto de Modelos';
          } else {
            parsed.modelAgreementLevel = 'Divergencia Moderada';
          }
          if (raw.length > 25 && !parsed.consensusReasoning) {
            parsed.consensusReasoning = raw;
          }

          return finalizePlaybookAndScenarios(parsed, refPrice, currency, riskProfile, ensReturnPct);
        }
      }
    } catch (err: any) {
      const errStr = err?.message || String(err);
      const is429 =
        err?.status === 429 ||
        errStr.includes('429') ||
        errStr.includes('quota') ||
        errStr.includes('RESOURCE_EXHAUSTED');

      if (is429) {
        const retryMs = parseRetryDelayMs(errStr);
        markModelCooldown(modelName, retryMs);
        console.info(`[Gemini Synthesis] Model ${modelName} reached quota limit (cooldown ${Math.round(retryMs / 1000)}s). Switching.`);
        continue;
      }

      const is404 =
        err?.status === 404 ||
        errStr.includes('404') ||
        errStr.includes('NOT_FOUND') ||
        errStr.includes('is not found');

      if (is404) {
        markModelCooldown(modelName, 60 * 60 * 1000);
        continue;
      }

      const is503 =
        err?.status === 503 ||
        errStr.includes('503') ||
        errStr.includes('high demand') ||
        errStr.includes('UNAVAILABLE');

      if (is503) {
        markModelCooldown(modelName, 60000);
        console.info(`[Gemini Synthesis] Model ${modelName} high demand (cooldown 60s). Switching.`);
        continue;
      }

      if (errStr.includes('Timeout after')) {
        markModelCooldown(modelName, 30000);
        console.info(`[Gemini Synthesis] Model ${modelName} timeout (cooldown 30s). Switching.`);
        continue;
      }

      console.info(`[Gemini Synthesis] Model ${modelName} notice: ${errStr.slice(0, 100)}`);
      continue;
    }
  }

  return deterministicFallback;
}

// Custom error class when a stock ticker does not exist on exchanges or Yahoo Finance
class TickerNotFoundError extends Error {
  statusCode = 404;
  symbol: string;
  suggestion?: string;
  constructor(symbol: string, suggestion?: string) {
    const msg = suggestion
      ? `El ticker "${symbol}" no existe o no cotiza en Yahoo Finance. ${suggestion}`
      : `El ticker "${symbol}" no existe o no cotiza en Yahoo Finance. Revisa el símbolo o su sufijo de mercado (ej. .MC para Madrid, .PA para París, .DE para Xetra, .MI para Milán).`;
    super(msg);
    this.name = 'TickerNotFoundError';
    this.symbol = symbol;
    this.suggestion = suggestion;
  }
}

// Cache for stock data to reduce redundant external requests
const memoryCache = new Map<string, { timestamp: number; data: StockQuote }>();
const CACHE_TTL_MS = 60 * 1000 * 5; // 5 minutes

// Common ticker aliases and corrections
const SYMBOL_ALIASES: Record<string, string> = {
  // AXA on Euronext Paris trades under official ticker CS.PA (historical: Compagnie du Midi / Compagnie des Sentinelles)
  'AXA.PA': 'CS.PA',
  'AXA': 'CS.PA',
  'AXA.MC': 'CS.PA',
  // Merlin Properties (IBEX 35)
  'MERL.MC': 'MRL.MC',
  'MERL': 'MRL.MC',
  // Poste Italiane
  'POST.MI': 'PST.MI',
  'POST': 'PST.MI',
  // Snam SpA typo correction (SGR.MI -> SRG.MI)
  'SGR.MI': 'SRG.MI',
  'SGR': 'SRG.MI',
  // Munich Re trades on Xetra Frankfurt (MUV2.DE), not Madrid (.MC)
  'MUV2.MC': 'MUV2.DE',
  'MUV2': 'MUV2.DE',
  // Common European stock shortcuts without exchange suffix
  'SAN': 'SAN.MC',
  'BBVA': 'BBVA.MC',
  'ITX': 'ITX.MC',
  'IBE': 'IBE.MC',
  'TEF': 'TEF.MC',
  'REP': 'REP.MC',
  'CABK': 'CABK.MC',
  'SGO': 'SGO.PA',
  'MC': 'MC.PA',
  'OR': 'OR.PA',
  'AIR': 'AIR.PA',
};

// Supported popular tickers metadata
const POPULAR_TICKERS: Record<string, { name: string; currency: string; basePrice: number }> = {
  'CS.PA': { name: 'AXA', currency: 'EUR', basePrice: 44.98 },
  NVDA: { name: 'NVIDIA Corporation', currency: 'USD', basePrice: 118.5 },
  AAPL: { name: 'Apple Inc.', currency: 'USD', basePrice: 224.2 },
  MSFT: { name: 'Microsoft Corporation', currency: 'USD', basePrice: 442.8 },
  GOOGL: { name: 'Alphabet Inc.', currency: 'USD', basePrice: 168.4 },
  TSLA: { name: 'Tesla, Inc.', currency: 'USD', basePrice: 219.8 },
  AMZN: { name: 'Amazon.com, Inc.', currency: 'USD', basePrice: 186.5 },
  META: { name: 'Meta Platforms, Inc.', currency: 'USD', basePrice: 508.2 },
  DDOG: { name: 'Datadog, Inc.', currency: 'USD', basePrice: 114.5 },
  'SAN.MC': { name: 'Banco Santander, S.A.', currency: 'EUR', basePrice: 4.38 },
  'BBVA.MC': { name: 'Banco Bilbao Vizcaya Argentaria', currency: 'EUR', basePrice: 9.24 },
  'ITX.MC': { name: 'Inditex (Zara)', currency: 'EUR', basePrice: 48.6 },
  'IBE.MC': { name: 'Iberdrola', currency: 'EUR', basePrice: 13.2 },
  'TEF.MC': { name: 'Telefónica', currency: 'EUR', basePrice: 4.15 },
  'REP.MC': { name: 'Repsol', currency: 'EUR', basePrice: 12.8 },
  'CABK.MC': { name: 'CaixaBank', currency: 'EUR', basePrice: 5.35 },
  'IDR.MC': { name: 'Indra Sistemas', currency: 'EUR', basePrice: 18.2 },
  'MRL.MC': { name: 'Merlin Properties SOCIMI', currency: 'EUR', basePrice: 10.4 },
  'PST.MI': { name: 'Poste Italiane S.p.A.', currency: 'EUR', basePrice: 12.8 },
  'SRG.MI': { name: 'Snam S.p.A.', currency: 'EUR', basePrice: 4.52 },
  'MC.PA': { name: 'LVMH Moët Hennessy', currency: 'EUR', basePrice: 650.0 },
  'SGO.PA': { name: 'Saint-Gobain', currency: 'EUR', basePrice: 69.98 },
  'SAP.DE': { name: 'SAP SE', currency: 'EUR', basePrice: 198.5 },
  'MUV2.DE': { name: 'Munich Re (Münchener Rück)', currency: 'EUR', basePrice: 485.0 },
  'RACE.MI': { name: 'Ferrari N.V.', currency: 'EUR', basePrice: 410.0 },
  'BTC-USD': { name: 'Bitcoin USD', currency: 'USD', basePrice: 58200 },
  SPY: { name: 'SPDR S&P 500 ETF Trust', currency: 'USD', basePrice: 546.2 },
  QQQ: { name: 'Invesco QQQ Trust', currency: 'USD', basePrice: 472.1 },
};

/**
 * Generates realistic synthetic historical prices if Yahoo Finance is unreachable
 */
function createMulberry32(seed: number) {
  let s = (Math.floor(Math.abs(seed)) || 42) >>> 0;
  return function(): number {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates deterministic fallback stock history using seeded PRNG (Mulberry32)
 */
function generateSyntheticStockHistory(symbol: string, days = 90): StockPricePoint[] {
  const meta = POPULAR_TICKERS[symbol] || { name: symbol, currency: 'USD', basePrice: 150 };
  const history: StockPricePoint[] = [];
  // Use a stable UTC-midnight anchor so timestamps don't shift minute-to-minute
  const now = Math.floor(Date.now() / 86400000) * 86400000;
  const dayMs = 24 * 60 * 60 * 1000;

  // Derive stable seed from symbol string
  const symSeed = symbol.split('').reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) | 0, 777);
  const rng = createMulberry32(symSeed);

  let current = meta.basePrice * 0.90;
  const targetEnd = meta.basePrice;
  const drift = (targetEnd - current) / days;

  for (let i = days; i >= 0; i--) {
    const timestamp = now - i * dayMs;
    const dateStr = new Date(timestamp).toISOString().split('T')[0];

    // Day-of-week check (skip weekends for non-crypto)
    const dayOfWeek = new Date(timestamp).getUTCDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      if (!symbol.includes('BTC') && !symbol.includes('ETH')) {
        continue;
      }
    }

    // Cyclical macro oscillation + deterministic seeded noise (RSI oscillates naturally 35 - 72)
    const cycle = Math.sin((days - i) / 7) * (current * 0.008);
    const stochasticNoise = (rng() - 0.50) * (current * 0.024);
    const open = Number((current + (rng() - 0.5) * (current * 0.004)).toFixed(2));
    const close = Number(Math.max(current * 0.5, current + stochasticNoise + cycle + drift * 0.5).toFixed(2));
    const high = Number((Math.max(open, close) + rng() * (current * 0.008)).toFixed(2));
    const low = Number((Math.min(open, close) - rng() * (current * 0.008)).toFixed(2));
    const volume = Math.floor(2000000 + rng() * 8000000);

    current = close;

    history.push({
      date: dateStr,
      timestamp,
      open,
      high,
      low,
      close,
      volume,
    });
  }

  return history;
}

/**
 * Fetches real stock history from Yahoo Finance v8 API with multi-endpoint fallback, on-demand live refresh, and intraday bar synchronization
 */
async function fetchYahooFinanceData(symbol: string, range = '6mo', forceRefresh = false): Promise<StockQuote> {
  const rawSymbol = typeof symbol === 'string' ? symbol.trim().toUpperCase() : '';
  if (!rawSymbol || rawSymbol.length > 20) {
    throw new TickerNotFoundError('Símbolo de ticker inválido.');
  }
  const safeRange = sanitizeRange(range, '6mo');
  const cleanSymbol = SYMBOL_ALIASES[rawSymbol] || rawSymbol;
  const cacheKey = `${cleanSymbol}_${safeRange}`;
  const cached = memoryCache.get(cacheKey);

  // Rapid refresh safeguard: If forceRefresh is requested, but cached data was refreshed
  // less than 15 seconds ago, return cached data to prevent hammering Yahoo and getting 429 rate-limited.
  // Standard cache TTL is 5 minutes.
  if (cached && (Date.now() - cached.timestamp < (forceRefresh ? 15000 : CACHE_TTL_MS))) {
    return cached.data;
  }

  const endpoints = [
    `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSymbol)}?range=${encodeURIComponent(safeRange)}&interval=1d&includePrePost=false`,
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSymbol)}?range=${encodeURIComponent(safeRange)}&interval=1d&includePrePost=false`,
  ];

  let lastError: any = null;

    for (const url of endpoints) {
      try {
        const response = await fetchWithTimeout(
          url,
          {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
              Accept: 'application/json',
            },
          },
          3800
        );

      if (!response.ok) {
        if (response.status === 404) {
          let suggestion: string | undefined;
          if (rawSymbol.includes('AXA') || cleanSymbol.includes('AXA')) {
            suggestion = 'En Euronext París (CAC 40), el ticker oficial de AXA es CS.PA.';
          }
          throw new TickerNotFoundError(rawSymbol, suggestion);
        }
        throw new Error(`Yahoo Finance responded with status ${response.status}`);
      }

      const json = (await response.json()) as any;
      if (json?.chart?.error) {
        const errCode = json.chart.error.code;
        const errDesc = json.chart.error.description || '';
        if (
          errCode === 'Not Found' ||
          errDesc.toLowerCase().includes('not found') ||
          errDesc.toLowerCase().includes('no data found') ||
          errDesc.toLowerCase().includes('delisted')
        ) {
          let suggestion: string | undefined;
          if (rawSymbol.includes('AXA') || cleanSymbol.includes('AXA')) {
            suggestion = 'En Euronext París (CAC 40), el ticker oficial de AXA es CS.PA.';
          }
          throw new TickerNotFoundError(rawSymbol, suggestion);
        }
        throw new Error(`Yahoo Finance error: ${errDesc || errCode}`);
      }

      const result = json?.chart?.result?.[0];

      if (!result || !result.timestamp || !result.indicators?.quote?.[0]) {
        throw new Error('Malformed Yahoo Finance payload');
      }

      const meta = result.meta || {};
      const timestamps: number[] = result.timestamp;
      const quoteData = result.indicators.quote[0];
      const opens: (number | null)[] = quoteData.open || [];
      const highs: (number | null)[] = quoteData.high || [];
      const lows: (number | null)[] = quoteData.low || [];
      const closes: (number | null)[] = quoteData.close || [];
      const volumes: (number | null)[] = quoteData.volume || [];

      const rawCurrency = String(meta.currency || POPULAR_TICKERS[cleanSymbol]?.currency || 'EUR');
      const isPenceCurrency = rawCurrency === 'GBp' || rawCurrency === 'GBX' || rawCurrency === 'GBx';
      const priceScale = isPenceCurrency ? 0.01 : 1;
      const normalizedCurrency = isPenceCurrency ? 'GBP' : rawCurrency;

      const history: StockPricePoint[] = [];

      for (let i = 0; i < timestamps.length; i++) {
        const closeVal = closes[i];
        if (closeVal == null || isNaN(closeVal)) continue;

        const dateStr = new Date(timestamps[i] * 1000).toISOString().split('T')[0];
        const openVal = (opens[i] ?? closeVal) * priceScale;
        const highVal = (highs[i] ?? Math.max(opens[i] ?? closeVal, closeVal)) * priceScale;
        const lowVal = (lows[i] ?? Math.min(opens[i] ?? closeVal, closeVal)) * priceScale;
        const scaledClose = closeVal * priceScale;
        const volumeVal = volumes[i] ?? 1000000;

        history.push({
          date: dateStr,
          timestamp: timestamps[i] * 1000,
          open: Number(openVal.toFixed(2)),
          high: Number(highVal.toFixed(2)),
          low: Number(lowVal.toFixed(2)),
          close: Number(scaledClose.toFixed(2)),
          volume: Math.round(volumeVal),
        });
      }

      if (history.length < 5) {
        throw new Error('Insufficient historical data points from Yahoo Finance');
      }

      const lastPoint = history[history.length - 1];
      const prevPoint = history[history.length - 2] || lastPoint;

      // Market state determination & intraday price synchronization
      const nowSec = Math.floor(Date.now() / 1000);
      const regTrading = meta.currentTradingPeriod?.regular;
      const isMarketOpen = Boolean(
        regTrading && nowSec >= regTrading.start && nowSec <= regTrading.end
      );
      const marketState = isMarketOpen
        ? 'REGULAR'
        : (regTrading && nowSec < regTrading.start ? 'PRE' : 'CLOSED');

      const scaledMarketPrice = meta.regularMarketPrice != null && isFinite(meta.regularMarketPrice)
        ? meta.regularMarketPrice * priceScale
        : null;
      const scaledDayHigh = meta.regularMarketDayHigh != null && isFinite(meta.regularMarketDayHigh)
        ? meta.regularMarketDayHigh * priceScale
        : null;
      const scaledDayLow = meta.regularMarketDayLow != null && isFinite(meta.regularMarketDayLow)
        ? meta.regularMarketDayLow * priceScale
        : null;
      const scaledMarketOpen = meta.regularMarketOpen != null && isFinite(meta.regularMarketOpen)
        ? meta.regularMarketOpen * priceScale
        : null;
      const scaledMarketChange = meta.regularMarketChange != null && isFinite(meta.regularMarketChange)
        ? meta.regularMarketChange * priceScale
        : null;
      const scaledFulldayChange = meta.fulldayChange != null && isFinite(meta.fulldayChange)
        ? meta.fulldayChange * priceScale
        : null;
      const scaledPreviousCloseMeta = meta.previousClose != null && isFinite(meta.previousClose)
        ? meta.previousClose * priceScale
        : null;

      const currentPrice = Number((scaledMarketPrice ?? lastPoint.close).toFixed(2));
      
      // Daily change and previous close calculation:
      // Note: meta.chartPreviousClose is the close before the start of the entire chart range (e.g. 6 months ago),
      // so it must NEVER be used as the previous day's close.
      let changePercent = 0;
      let change = 0;
      let previousClose = prevPoint ? prevPoint.close : currentPrice;

      if (meta.regularMarketChangePercent != null && isFinite(meta.regularMarketChangePercent)) {
        changePercent = Number(meta.regularMarketChangePercent.toFixed(2));
        if (scaledMarketChange != null) {
          change = Number(scaledMarketChange.toFixed(2));
          previousClose = Number((currentPrice - change).toFixed(2));
        } else if (scaledFulldayChange != null && isMarketOpen) {
          change = Number(scaledFulldayChange.toFixed(2));
          previousClose = Number((currentPrice - change).toFixed(2));
        } else if (scaledPreviousCloseMeta != null && scaledPreviousCloseMeta > 0) {
          previousClose = Number(scaledPreviousCloseMeta.toFixed(2));
          change = Number((currentPrice - previousClose).toFixed(2));
        } else {
          const denom = 1 + changePercent / 100;
          previousClose = denom !== 0 ? Number((currentPrice / denom).toFixed(2)) : currentPrice;
          change = Number((currentPrice - previousClose).toFixed(2));
        }
      } else if (prevPoint && prevPoint.close > 0) {
        previousClose = prevPoint.close;
        change = Number((currentPrice - previousClose).toFixed(2));
        changePercent = Number(((change / previousClose) * 100).toFixed(2));
      }

      const regularMarketTime = meta.regularMarketTime ? meta.regularMarketTime * 1000 : Date.now();
      const todayStr = new Date(regularMarketTime).toISOString().split('T')[0];

      // Synchronize latest candle close and highs/lows with live intraday trade so indicators and models use fresh price
      if (scaledMarketPrice != null) {
        if (lastPoint.date === todayStr) {
          lastPoint.close = Number(scaledMarketPrice.toFixed(2));
          if (scaledDayHigh != null) {
            lastPoint.high = Math.max(lastPoint.high, Number(scaledDayHigh.toFixed(2)));
          }
          if (scaledDayLow != null) {
            lastPoint.low = Math.min(lastPoint.low, Number(scaledDayLow.toFixed(2)));
          }
        } else if (isMarketOpen) {
          // New trading session not yet appended in timestamps array
          const openPrice = scaledMarketOpen ?? scaledMarketPrice;
          history.push({
            date: todayStr,
            timestamp: regularMarketTime,
            open: Number(openPrice.toFixed(2)),
            high: Number((scaledDayHigh ?? scaledMarketPrice).toFixed(2)),
            low: Number((scaledDayLow ?? scaledMarketPrice).toFixed(2)),
            close: Number(scaledMarketPrice.toFixed(2)),
            volume: meta.regularMarketVolume ?? 0,
          });
        }
      }
      const lastUpdated = new Date().toISOString();

      // Calculate standard 14-period RSI directly from historical closes
      const rsiHistory = history.length >= 14 ? calculateRSI(history.map(h => h.close)) : [];
      const rawRsi = rsiHistory.length > 0 ? rsiHistory[rsiHistory.length - 1] : null;
      const rsi = typeof rawRsi === 'number' && !isNaN(rawRsi) ? Number(rawRsi.toFixed(1)) : 50;

      const stockQuote: StockQuote = {
        symbol: cleanSymbol,
        name: meta.shortName || meta.longName || POPULAR_TICKERS[cleanSymbol]?.name || cleanSymbol,
        currency: normalizedCurrency,
        currentPrice,
        price: currentPrice,
        previousClose,
        change,
        changePercent,
        marketCap: meta.marketCap,
        high52: meta.fiftyTwoWeekHigh != null ? Number((meta.fiftyTwoWeekHigh * priceScale).toFixed(2)) : undefined,
        low52: meta.fiftyTwoWeekLow != null ? Number((meta.fiftyTwoWeekLow * priceScale).toFixed(2)) : undefined,
        dayHigh: scaledDayHigh != null ? Number(scaledDayHigh.toFixed(2)) : lastPoint.high,
        dayLow: scaledDayLow != null ? Number(scaledDayLow.toFixed(2)) : lastPoint.low,
        rsi,
        history,
        lastUpdated,
        regularMarketTime,
        isMarketOpen,
        marketState,
        exchangeName: meta.exchangeName,
        dataDelayNotice: isMarketOpen
          ? 'Retardo Yahoo Finance (~15 min)'
          : 'Último Cierre Oficial (Mercado Cerrado)',
      };

      memoryCache.set(cacheKey, { timestamp: Date.now(), data: stockQuote });
      return stockQuote;
    } catch (error) {
      lastError = error;
      if (error instanceof TickerNotFoundError) {
        throw error;
      }
    }
  }

  // Never fall back to synthetic data if ticker was not found on exchanges
  if (lastError instanceof TickerNotFoundError) {
    throw lastError;
  }

  // Graceful fallback: If Yahoo Finance failed (e.g. HTTP 429 Too Many Requests or timeout) during forceRefresh,
  // REUSE existing cached real data instead of dropping into synthetic data!
  if (cached && cached.data && cached.data.history && cached.data.history.length >= 10) {
    console.warn(`[YahooFinance rate-limited or failed for ${cleanSymbol}, gracefully reusing cached real data]: ${lastError?.message || lastError}`);
    return cached.data;
  }

  // For arbitrary / unknown tickers, NEVER fabricate synthetic fake data!
  if (!POPULAR_TICKERS[cleanSymbol]) {
    throw new Error(
      `No se pudieron obtener cotizaciones para "${rawSymbol}". El ticker no existe o Yahoo Finance no devolvió datos.`
    );
  }

  // Fallback ONLY for known popular tickers in offline / dev mode when Yahoo is unreachable
  console.info(`[YahooFinance fallback generated for ${cleanSymbol}]: ${lastError?.message || lastError}`);
  const days = range === '1y' ? 250 : range === '3mo' ? 65 : 125;
  const syntheticHistory = generateSyntheticStockHistory(cleanSymbol, days);
  const last = syntheticHistory[syntheticHistory.length - 1];
  const prev = syntheticHistory[syntheticHistory.length - 2];
  const change = Number((last.close - prev.close).toFixed(2));
  const changePercent = Number(((change / prev.close) * 100).toFixed(2));

  const fallbackQuote: StockQuote = {
    symbol: cleanSymbol,
    name: POPULAR_TICKERS[cleanSymbol]?.name || `${cleanSymbol} Stock`,
    currency: POPULAR_TICKERS[cleanSymbol]?.currency || 'USD',
    currentPrice: last.close,
    price: last.close,
    previousClose: prev.close,
    change,
    changePercent,
    high52: Number((last.close * 1.25).toFixed(2)),
    low52: Number((last.close * 0.75).toFixed(2)),
    dayHigh: Number((last.close * 1.01).toFixed(2)),
    dayLow: Number((last.close * 0.99).toFixed(2)),
    history: syntheticHistory,
    lastUpdated: new Date().toISOString(),
    regularMarketTime: Date.now(),
    isMarketOpen: false,
    marketState: 'CLOSED',
    dataDelayNotice: 'Datos Sintéticos (Yahoo Offline)',
  };

  return fallbackQuote;
}

export function registerApiRoutes(app: Router) {
// API: Search suggestions
app.get('/api/stocks/search', (req, res) => {
  const query = (req.query.q as string || '').toUpperCase().trim();
  const list = Object.entries(POPULAR_TICKERS).map(([sym, meta]) => ({
    symbol: sym,
    name: meta.name,
    currency: meta.currency,
  }));

  if (!query) {
    return res.json(list);
  }

  const aliasResolved = SYMBOL_ALIASES[query];

  const filtered = list.filter(
    (item) =>
      item.symbol.includes(query) ||
      item.name.toUpperCase().includes(query) ||
      (aliasResolved && item.symbol === aliasResolved)
  );
  res.json(filtered);
});

// API: Get stock history
app.get('/api/stocks/quote', async (req, res) => {
  try {
    const rawSymbol = typeof req.query.symbol === 'string' ? req.query.symbol.trim() : 'NVDA';
    if (!rawSymbol || rawSymbol.length > 20) {
      return res.status(400).json({ error: 'Símbolo de ticker inválido.' });
    }
    const range = sanitizeRange(req.query.range, '6mo');
    const forceRefresh = req.query.fresh === 'true' || req.query.refresh === 'true' || req.query.forceRefresh === 'true';
    const data = await fetchYahooFinanceData(rawSymbol, range, forceRefresh);
    res.json(data);
  } catch (error: any) {
    const isNotFound = error instanceof TickerNotFoundError;
    const statusCode = isNotFound ? 404 : 500;
    if (!isNotFound) console.error('Quote fetch error:', error);
    res.status(statusCode).json({
      error: isNotFound ? error.message : 'No se pudo obtener la cotización del activo.',
      isNotFound,
    });
  }
});

/**
 * Canonical unified forward-looking Tactical Score formula (0 - 100 pts).
 * Guaranteed to produce identical, reproducible scores across Escáner, Mi Cartera, and Comparador IA.
 */
function calculateCanonicalTacticalScore(params: {
  actionSignalType?: string;
  isBull?: boolean;
  takeProfit1Pct?: number;
  stopLossPct?: number;
  confidenceScore?: number;
  bullishProb?: number;
  vonNeumannEntropy?: number;
  hurstExponent?: number;
  vaeLatentRegime?: string;
  vaeSurpriseIndex?: number;
  isHarmonic?: boolean;
}) {
  const isBull = params.isBull ?? (params.actionSignalType === 'bullish' || (params.bullishProb ?? 0.5) >= 0.5);
  const isBear = params.actionSignalType === 'bearish' || (!isBull && (params.bullishProb ?? 0.5) < 0.45);

  const takeProfit1Pct = typeof params.takeProfit1Pct === 'number' && params.takeProfit1Pct > 0 ? params.takeProfit1Pct : 6.5;
  const stopLossPct = typeof params.stopLossPct === 'number' && params.stopLossPct > 0 ? params.stopLossPct : 4.0;

  // 1. Vector Predictivo a 14 Días (0 a 35 pts)
  const cleanProjRet = isBear ? -takeProfit1Pct : takeProfit1Pct;
  const cleanConf = Number(((params.confidenceScore ?? 75) / 100).toFixed(2));
  const scoreVector = Math.round(
    cleanProjRet >= 0
      ? Math.max(0, Math.min(35, (14 + cleanProjRet * 2.8) * (0.6 + 0.4 * cleanConf)))
      : Math.max(0, Math.min(35, 14 + cleanProjRet * 2.0))
  );

  // 2. Coherencia y Probabilidad Cuántica HQMM (0 a 25 pts)
  // vonNeumannEntropy is in bits [0, log2(3) ≈ 1.585]; normalize to [0, 1] before coherence comparison
  const pBull = Number((params.bullishProb ?? (isBull ? 0.65 : 0.35)).toFixed(3));
  const entropyBits = Number((params.vonNeumannEntropy ?? 0.65 * Math.log2(3)).toFixed(3));
  const entropyNorm = Math.min(1, Math.max(0, entropyBits / Math.log2(3)));
  const baseProb = pBull * 15;
  const coherenceBonus = entropyNorm < 0.85 ? ((0.85 - entropyNorm) / 0.85) * 10 : 0;
  const scoreQuantum = Math.round(Math.max(0, Math.min(25, baseProb + coherenceBonus)));

  // 3. Asimetría Táctica Riesgo / Recompensa (R/R vs Stop 2N) (0 a 25 pts)
  const rr = stopLossPct > 0 ? Number((takeProfit1Pct / stopLossPct).toFixed(2)) : 1.5;
  const scoreRR = Math.round(Math.max(0, Math.min(25, (rr / 2.5) * 18 + (stopLossPct <= 6.0 ? 5 : 2))));

  // 4. Inercia Fractal Hurst & VAE Temporal (0 a 15 pts)
  const hurst = Number((params.hurstExponent ?? 0.50).toFixed(3));
  let rawHurst = 6;
  if (isBull) {
    rawHurst = hurst > 0.50 ? 6 + ((hurst - 0.50) / 0.20) * 6 : 6 - ((0.50 - hurst) / 0.20) * 4;
  } else {
    rawHurst = hurst > 0.50 ? 6 - ((hurst - 0.50) / 0.20) * 5 : 6 + ((0.50 - hurst) / 0.20) * 4;
  }

  // VAE Temporal Latent Coherence Modifier (+3 pts stable, +1 pt transition, -3 pts shock)
  let vaeBonus = 0;
  if (params.vaeLatentRegime) {
    if (params.vaeLatentRegime === 'Régimen Latente Estable (Prior Coherente)') {
      vaeBonus = 3;
    } else if (params.vaeLatentRegime === 'Transición de Régimen / Dispersión') {
      vaeBonus = 1;
    } else if (params.vaeLatentRegime === 'Shock Estocástico Fuera de Distribución') {
      vaeBonus = -3;
    }
  } else if (typeof params.vaeSurpriseIndex === 'number') {
    vaeBonus = params.vaeSurpriseIndex < 1.3 ? 3 : params.vaeSurpriseIndex > 1.8 ? -3 : 1;
  } else {
    vaeBonus = params.isHarmonic ?? true ? 3 : -3;
  }

  const scoreHurst = Math.round(Math.max(0, Math.min(15, rawHurst + vaeBonus)));

  const totalScore = Math.min(100, Math.max(0, scoreVector + scoreQuantum + scoreRR + scoreHurst));

  return {
    vectorScore: scoreVector,
    quantumScore: scoreQuantum,
    rrScore: scoreRR,
    hurstScore: scoreHurst,
    totalScore,
  };
}

/**
 * Deterministic out-of-sample Time-LLM holdout predictor (fractal trend memory & autoregressive momentum).
 * Shared identically between /api/stocks/forecast (Dashboard) and /api/stocks/scan-batch (Table/Portfolio)
 * to eliminate look-ahead bias and guarantee 100% consistent MSE & winning-model rankings across views.
 */
function computeDeterministicLlmHoldoutPredictions(
  trainPrices: number[],
  testSize: number,
  trainHurst: number
): number[] {
  if (!trainPrices.length || testSize <= 0) return [];
  let cur = trainPrices[trainPrices.length - 1];
  const prev5Idx = Math.max(0, trainPrices.length - 5);
  const span5 = Math.max(1, trainPrices.length - 1 - prev5Idx);
  const momentum = (cur - trainPrices[prev5Idx]) / span5;

  const preds: number[] = [];
  for (let i = 0; i < testSize; i++) {
    const decay = Math.pow(0.70, i);
    const memoryScale = Math.pow(i + 1, Math.max(-0.4, Math.min(0.4, trainHurst - 0.5)));
    cur += momentum * decay * 0.50 * memoryScale + Math.sin(i * 0.5) * 0.002 * cur;
    preds.push(Number(cur.toFixed(2)));
  }
  return preds;
}

/**
 * Canonical Tri-Model Winner & Advantage evaluator (60% MSE + 40% Asymmetric Loss).
 * Shared identically between Dashboard and Scan-Batch so MODELO GANADOR and % advantage always match.
 */
function determineWinningModel(
  llmMetrics: ModelMetrics,
  hqmmMetrics: ModelMetrics,
  vaeMetrics: ModelMetrics
): {
  winner: 'LLM' | 'HQMM' | 'VAE' | 'Tie';
  winnerLabel: 'Time-LLM' | 'Quantum HQMM' | 'VAE Temporal' | 'Empate';
  pctImprovement: number;
  mseDiff: number;
} {
  const modelCandidates = [
    {
      code: 'LLM' as const,
      label: 'Time-LLM' as const,
      score: 0.60 * llmMetrics.mse + 0.40 * (llmMetrics.asymmetricLoss || llmMetrics.mse),
      mse: llmMetrics.mse,
    },
    {
      code: 'HQMM' as const,
      label: 'Quantum HQMM' as const,
      score: 0.60 * hqmmMetrics.mse + 0.40 * (hqmmMetrics.asymmetricLoss || hqmmMetrics.mse),
      mse: hqmmMetrics.mse,
    },
    {
      code: 'VAE' as const,
      label: 'VAE Temporal' as const,
      score: 0.60 * vaeMetrics.mse + 0.40 * (vaeMetrics.asymmetricLoss || vaeMetrics.mse),
      mse: vaeMetrics.mse,
    },
  ].sort((a, b) => a.score - b.score);

  const bestModel = modelCandidates[0];
  const secondModel = modelCandidates[1];
  const isTie = secondModel.score - bestModel.score <= 0.0003;
  const pctImprovement =
    !isTie && secondModel.score > 0
      ? Number((((secondModel.score - bestModel.score) / secondModel.score) * 100).toFixed(1))
      : 0;
  const mseDiff = Number((secondModel.mse - bestModel.mse).toFixed(4));

  return {
    winner: isTie ? 'Tie' : bestModel.code,
    winnerLabel: isTie ? 'Empate' : bestModel.label,
    pctImprovement,
    mseDiff,
  };
}

// API: Run comparative forecast (LLM vs HQMM + MSE validation)
app.post('/api/stocks/forecast', async (req, res) => {
  try {
    const { symbol = 'NVDA', range: rawRange = '6mo', horizon: rawHorizon = 14, testSize: rawTestSize = 10, forceRefresh = false } = req.body ?? {};
    const rawSym = typeof symbol === 'string' ? symbol.trim().toUpperCase() : '';
    if (!rawSym || rawSym.length > 20) {
      return res.status(400).json({ error: 'Símbolo de ticker inválido.' });
    }
    const cleanSym = SYMBOL_ALIASES[rawSym] || rawSym;
    const range = sanitizeRange(rawRange, '6mo');
    const horizon = clampBoundedInt(rawHorizon, 1, 90, 14);
    const testSize = clampBoundedInt(rawTestSize, 1, 60, 10);

    const cacheKey = `${cleanSym}_${range}_${horizon}_${testSize}`;

    if (!forceRefresh) {
      const cached = forecastCache.get(cacheKey);
      if (
        cached &&
        Date.now() - cached.timestamp < FORECAST_CACHE_TTL_MS &&
        cached.data?.combinedChartData &&
        cached.data.combinedChartData.length > 0 &&
        cached.data.llmAnalysis != null
      ) {
        return res.json(cached.data);
      }
    }

    const quote = await fetchYahooFinanceData(cleanSym, range, Boolean(forceRefresh));
    const history = quote.history;

    if (history.length < testSize + 15) {
      return res.status(400).json({ error: 'Not enough historical data points for requested test size.' });
    }

    // 1. Train / Test Split for Backtest Validation
    const splitIndex = history.length - testSize;
    const trainData = history.slice(0, splitIndex);
    const testData = history.slice(splitIndex);

    const trainPrices = trainData.map((d) => d.close);
    const testPrices = testData.map((d) => d.close);
    const fullPrices = history.map((d) => d.close);
    const fullDates = history.map((d) => d.date);

    // 2. Fractal Analysis (Hurst Exponent & Fractal Dimension)
    const fullFractal = computeHurstAndFractal(fullPrices);
    const trainFractal = computeHurstAndFractal(trainPrices);

    // 3. Run HQMM with Fractal Memory Modulation
    // A) On train data to evaluate test window
    const hqmmTrainEngine = new HQMMEngine();
    const trainHQMM = hqmmTrainEngine.analyzeAndForecast(
      trainPrices,
      trainData.map((d) => d.date),
      testSize,
      trainFractal.hurstExponent
    );
    const hqmmTestPredictions = trainHQMM.futurePredictions;

    // B) On full data to project future horizon with fractal diffusion
    const hqmmFullEngine = new HQMMEngine();
    const fullHQMM = hqmmFullEngine.analyzeAndForecast(
      fullPrices,
      fullDates,
      horizon,
      fullFractal.hurstExponent
    );
    const hqmmFuturePredictions = fullHQMM.futurePredictions;
    const hqmmFutureLower = fullHQMM.futureLower;
    const hqmmFutureUpper = fullHQMM.futureUpper;
    const quantumRegimes = fullHQMM.filteredRegimes;

    // 3.5 Run Temporal VAE (Variational Autoencoder with ELBO & Reparameterization Trick)
    const vaeEngine = new TemporalVaeEngine();
    const vaeOutput = vaeEngine.analyzeAndForecast(
      fullPrices,
      fullDates,
      trainPrices,
      testSize,
      horizon
    );
    const vaeTestPredictions = vaeOutput.testPredictions;
    const vaeFuturePredictions = vaeOutput.futurePredictions;
    const vaeFutureLower = vaeOutput.futureLower;
    const vaeFutureUpper = vaeOutput.futureUpper;
    const temporalVaeDiagnostics = vaeOutput.diagnostics;

    // Backwards-compatible aliases
    const helmholtzTestPredictions = vaeTestPredictions;
    const helmholtzFuturePredictions = vaeFuturePredictions;
    const helmholtzFutureLower = vaeFutureLower;
    const helmholtzFutureUpper = vaeFutureUpper;
    const helmholtzDiagnostics = temporalVaeDiagnostics;

    // 4. Prepare Time-LLM prompt for Gemini with Fractal Parameters
    // Summary of recent window for prompt tokenization
    const last30 = history.slice(-30);
    const lastClose = fullPrices[fullPrices.length - 1];
    const trainLastClose = trainPrices[trainPrices.length - 1];

    // Compute simple moving averages for prompt context
    const recentPricesStr = last30.map((p) => `${p.date}: ${p.close}`).join(', ');
    const testDatesStr = testData.map((d) => d.date).join(', ');

    // Generate dates for future horizon strictly in UTC to prevent timezone and DST shifts
    const futureDates: string[] = [];
    const lastDateParts = (history[history.length - 1]?.date || '').split('-').map(Number);
    let curDate = lastDateParts.length === 3
      ? new Date(Date.UTC(lastDateParts[0], lastDateParts[1] - 1, lastDateParts[2]))
      : new Date(Date.now());

    while (futureDates.length < horizon) {
      curDate.setUTCDate(curDate.getUTCDate() + 1);
      const dow = curDate.getUTCDay();
      if ((dow !== 0 && dow !== 6) || symbol.includes('BTC')) {
        futureDates.push(curDate.toISOString().split('T')[0]);
      }
    }

    // Compute quantitative metrics to anchor Time-LLM predictions (reducing hallucination and error)
    const sma20 = fullPrices.length >= 20
      ? fullPrices.slice(-20).reduce((a, b) => a + b, 0) / 20
      : lastClose;
    const priceToSma20Ratio = Number(((lastClose / sma20 - 1) * 100).toFixed(2));
    const recentReturns = fullPrices.slice(-20).map((p, i, arr) => i === 0 ? 0 : (p - arr[i - 1]) / arr[i - 1]);
    const avgDailyVol = Math.sqrt(recentReturns.reduce((acc, r) => acc + r * r, 0) / Math.max(1, recentReturns.length)) * 100;

    let llmTestPredictions: number[] = [];
    let llmFuturePredictions: number[] = [];
    let llmFutureLower: number[] = [];
    let llmFutureUpper: number[] = [];
    let llmAnalysisData: any = null;

    // Launch Google TimesFM 3.0 local PyTorch inference in parallel with Gemini
    // Auto-selects between close_only and close+vol+rng using holdout backtest performance
    const buildTimesFmCovs = (rows: StockPricePoint[]) => {
      const logVol = rows.map((r) => Math.log1p(Math.max(0, Number(r.volume) || 0)));
      const intradayRng = rows.map((r) => {
        const c = Math.max(1e-6, Number(r.close) || 1);
        const hi = Number(r.high) || c;
        const lo = Number(r.low) || c;
        return Math.max(0, (hi - lo) / c);
      });
      return [logVol, intradayRng];
    };

    const timesfmPromise = runTimesFm3Forecast({
      trainPrices,
      testHorizon: testSize,
      testActuals: testPrices,
      fullPrices,
      futureHorizon: horizon,
      trainCovariates: buildTimesFmCovs(trainData),
      fullCovariates: buildTimesFmCovs(history),
    });

    // Call Gemini with structured schema, retry logic and fallback models
    if (process.env.GEMINI_API_KEY) {
      const prompt = `You are a specialized Time-Series LLM quantitative model analyzing financial equity prices with fractal dynamics.
Stock: ${symbol} (${quote.name}), Currency: ${quote.currency}.
Current Price: ${lastClose}.
SMA-20: ${sma20.toFixed(2)} (${priceToSma20Ratio > 0 ? '+' : ''}${priceToSma20Ratio}% divergence).
Historical 20-day Daily Return Volatility: ${avgDailyVol.toFixed(2)}%.
Historical series segment (last 30 trading days):
[${recentPricesStr}]

FRACTAL PARAMETERS (Mandelbrot & Hurst Exponent Analysis):
- Empirical Hurst Exponent (H): ${fullFractal.hurstExponent} (Regime: ${fullFractal.regime})
- Fractal Dimension (D): ${fullFractal.fractalDimension} (Curve Rugosity = 2 - H, where D=1.5 is Brownian motion)
- Volatility Scaling Exponent: ${fullFractal.volatilityScalingExponent} (Diffusion rate vs classical 0.50)
- Diagnostic: ${fullFractal.regimeDescription}

Task 1: FUTURE TREND PROJECTION:
Starting from today's closing price (${lastClose}), predict the next ${horizon} future business days (dates: ${futureDates.join(', ')}).
Provide the expected closing price, 95% lower bound, and 95% upper bound for each day, factoring in the fractal volatility expansion exponent (${fullFractal.hurstExponent}).

Task 2: TIME-SERIES & FRACTAL STRUCTURAL ANALYSIS (OBLIGATORIO EN ESPAÑOL):
Proporciona análisis cualitativo y cuantitativo redactado ÍNTEGRAMENTE EN ESPAÑOL (Castellano profesional bursátil):
- Resumen ejecutivo de la tendencia considerando la memoria fractal (summary en español)
- Razonamiento de tendencia y momentum autoregresivo (Hurst, persistencia, reversión a la media) (trendReasoning en español)
- Niveles clave numéricos de soporte y resistencia (supportLevels y resistanceLevels)
- Catalizadores macroeconómicos y sectoriales (macroCatalysts: array de strings en español)
- Evaluación de riesgo y dispersión estocástica (riskAssessment en español)
- Puntuación de confianza (0 a 100)

REGLA CRÍTICA DE IDIOMA:
Todos los textos explicativos y descripciones ('summary', 'trendReasoning', 'macroCatalysts', 'riskAssessment') DEBEN ESTAR OBLIGATORIAMENTE ESCRITOS EN ESPAÑOL. NO redactes en inglés bajo ninguna circunstancia.

Return your response strictly adhering to the JSON schema.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          futurePredictions: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: `Predicted closing prices for the ${horizon} future days`,
          },
          futureLowerBounds: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: `95% lower bounds for future days`,
          },
          futureUpperBounds: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: `95% upper bounds for future days`,
          },
          summary: {
            type: Type.STRING,
            description: 'Breve resumen ejecutivo del pronóstico redactado obligatoriamente en español',
          },
          trendReasoning: {
            type: Type.STRING,
            description: 'Razonamiento detallado sobre momentum, velocidad y autoregresión redactado en español',
          },
          supportLevels: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: 'Niveles clave de precios de soporte',
          },
          resistanceLevels: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: 'Niveles clave de precios de resistencia',
          },
          macroCatalysts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Catalizadores macroeconómicos y sectoriales redactados en español',
          },
          riskAssessment: {
            type: Type.STRING,
            description: 'Evaluación cuantitativa de riesgo y volatilidad redactada en español',
          },
          confidenceScore: {
            type: Type.NUMBER,
            description: 'Confidence score from 0 to 100',
          },
        },
        required: [
          'futurePredictions',
          'futureLowerBounds',
          'futureUpperBounds',
          'summary',
          'trendReasoning',
          'supportLevels',
          'resistanceLevels',
          'macroCatalysts',
          'riskAssessment',
          'confidenceScore',
        ],
      };

      // Model priority list: valid Gemini 4 & 3.1 models
      const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
      const ai = getAiClient();

      if (ai) {
        for (const modelName of candidateModels) {
          if (!isModelAvailable(modelName)) continue;
          let success = false;
          try {
            const forecastConfig: Record<string, any> = {
              responseMimeType: 'application/json',
              responseSchema: schema,
              seed: 42,
            };
            if (modelName === 'gemini-4-hydrogen') {
              forecastConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
            }
            const response = await callWithTimeout(
              ai.models.generateContent({
                model: modelName,
                contents: prompt,
                config: forecastConfig,
              }),
              9000
            );

            if (response && response.text) {
              const parsed = parseJsonTolerant(response.text);
              llmFuturePredictions = parsed.futurePredictions || [];
              llmFutureLower = parsed.futureLowerBounds || [];
              llmFutureUpper = parsed.futureUpperBounds || [];
              llmAnalysisData = {
                summary: translateToFinancialSpanish(parsed.summary || 'Proyección temporal generada mediante modelo neuronal LLM.'),
                trendReasoning: translateToFinancialSpanish(parsed.trendReasoning || 'El análisis muestra una estructura autoregresiva con consolidación.'),
                supportResistance: {
                  support: parsed.supportLevels || [Number((lastClose * 0.95).toFixed(2))],
                  resistance: parsed.resistanceLevels || [Number((lastClose * 1.05).toFixed(2))],
                },
                macroCatalysts: translateListToFinancialSpanish(parsed.macroCatalysts || ['Tipos de interés e inflación', 'Resultados trimestrales del sector']),
                riskAssessment: translateToFinancialSpanish(parsed.riskAssessment || 'Volatilidad moderada acorde a la dispersión de retornos recientes.'),
                confidenceScore: parsed.confidenceScore || 78,
              };
              success = true;
            }
          } catch (geminiErr: any) {
            const errStr = geminiErr?.message || String(geminiErr);
            const is429 =
              geminiErr?.status === 429 ||
              errStr.includes('429') ||
              errStr.includes('quota') ||
              errStr.includes('RESOURCE_EXHAUSTED');

            if (is429) {
              const retryMs = parseRetryDelayMs(errStr);
              markModelCooldown(modelName, retryMs);
              console.info(`[Gemini Forecast] Model ${modelName} quota limit reached (cooldown ${Math.round(retryMs / 1000)}s). Switching.`);
            } else if (geminiErr?.status === 404 || errStr.includes('404') || errStr.includes('NOT_FOUND')) {
              markModelCooldown(modelName, 60 * 60 * 1000);
              console.info(`[Gemini Forecast] Model ${modelName} unavailable (cooldown 1h). Switching.`);
            } else {
              const is503 =
                geminiErr?.status === 503 ||
                errStr.includes('503') ||
                errStr.includes('high demand') ||
                errStr.includes('UNAVAILABLE');

              if (is503) {
                markModelCooldown(modelName, 60000);
                console.info(`[Gemini Forecast] Model ${modelName} high demand (cooldown 60s). Switching.`);
              } else if (errStr.includes('Timeout after')) {
                markModelCooldown(modelName, 30000);
                console.info(`[Gemini Forecast] Model ${modelName} timeout (cooldown 30s). Switching.`);
              } else {
                console.info(`[Gemini Forecast] Model ${modelName} notice: ${errStr.slice(0, 100)}`);
              }
            }
          }
          if (success) {
            break;
          }
        }
      }
  }

    // Strictly out-of-sample deterministic holdout predictions (matches /api/stocks/scan-batch 1:1)
    llmTestPredictions = computeDeterministicLlmHoldoutPredictions(
      trainPrices,
      testSize,
      trainFractal.hurstExponent
    );

    if (!llmFuturePredictions.length || llmFuturePredictions.length < horizon) {
      let cur = lastClose;
      const prev10Idx = Math.max(0, fullPrices.length - 10);
      const span10 = Math.max(1, fullPrices.length - 1 - prev10Idx);
      const recentSlope = (fullPrices[fullPrices.length - 1] - fullPrices[prev10Idx]) / span10;

      llmFuturePredictions = [];
      llmFutureLower = [];
      llmFutureUpper = [];
      for (let i = 0; i < horizon; i++) {
        const memoryScale = Math.pow(i + 1, Math.max(-0.4, Math.min(0.4, fullFractal.hurstExponent - 0.5)));
        cur += recentSlope * 0.8 * memoryScale + (Math.sin(i * 0.4) * 0.003 * cur);
        // Mandelbrot fractional Brownian motion diffusion: sigma * t^H
        const fractalDiff = Math.pow(i + 1, fullFractal.hurstExponent) * (cur * 0.012);
        llmFuturePredictions.push(Number(cur.toFixed(2)));
        llmFutureLower.push(Number((cur - 1.96 * fractalDiff).toFixed(2)));
        llmFutureUpper.push(Number((cur + 1.96 * fractalDiff).toFixed(2)));
      }
    }

    if (!llmAnalysisData) {
      const isBullish = lastClose >= fullPrices[Math.max(0, fullPrices.length - 20)];
      llmAnalysisData = {
        summary: `Análisis predictivo de series temporales para ${symbol} (${quote.name}) con dinámica fractal (H = ${fullFractal.hurstExponent.toFixed(3)}).`,
        trendReasoning: `El modelo identifica un régimen de memoria ${fullFractal.regime} (dimensión fractal D = ${fullFractal.fractalDimension.toFixed(3)}). La serie temporal ${isBullish ? 'muestra una inercia compradora constructiva' : 'presenta una fase de consolidación técnica'} con difusión estocástica adaptativa.`,
        supportResistance: {
          support: [Number((lastClose * 0.96).toFixed(2)), Number((lastClose * 0.92).toFixed(2))],
          resistance: [Number((lastClose * 1.04).toFixed(2)), Number((lastClose * 1.08).toFixed(2))],
        },
        macroCatalysts: [
          'Entorno de tipos de interés y condiciones de liquidez global',
          'Rotación sectorial y correlación con índices de referencia',
          'Comportamiento de absorción en niveles técnicos clave',
        ],
        riskAssessment: `Dispersión estocástica escalada con exponente de Hurst ${fullFractal.hurstExponent.toFixed(3)}. Bandas de confianza de Mandelbrot expandiéndose acorde al régimen empírico.`,
        confidenceScore: Math.min(92, Math.max(68, Math.round(76 + (fullFractal.hurstExponent - 0.5) * 35))),
      };
    }

    // 4. Advanced Volatility & Precision Metrics
    const garmanKlassVol = calculateGarmanKlassVolatility(history);
    const vwapData = calculateVWAPDeviation(history);

    const llmMetrics = calculateMetrics(testPrices, llmTestPredictions);
    const hqmmMetrics = calculateMetrics(testPrices, hqmmTestPredictions);
    const vaeMetrics = calculateMetrics(testPrices, vaeTestPredictions);
    const helmholtzMetrics = vaeMetrics;

    const timesfmResult = await timesfmPromise;
    const timesfmTestPredictions = timesfmResult?.testPredictions ?? [];
    const timesfmFuturePredictions = timesfmResult?.futurePredictions ?? [];
    const timesfmFutureLower = timesfmResult?.futureLower ?? [];
    const timesfmFutureUpper = timesfmResult?.futureUpper ?? [];
    const timesfmMetrics =
      timesfmTestPredictions.length === testPrices.length && testPrices.length > 0
        ? calculateMetrics(testPrices, timesfmTestPredictions)
        : undefined;

    // Compute Dynamic Tri-Ensemble Stacking using Asymmetric Linex Loss + Directional Accuracy
    const epsMse = 1e-4;
    // Loss blends MSE (60%) with Asymmetric Loss (40%) to penalize bull traps & directional errors
    const lossLLM = 0.60 * llmMetrics.mse + 0.40 * (llmMetrics.asymmetricLoss || llmMetrics.mse);
    const lossHQMM = 0.60 * hqmmMetrics.mse + 0.40 * (hqmmMetrics.asymmetricLoss || hqmmMetrics.mse);
    const lossVAE = 0.60 * vaeMetrics.mse + 0.40 * (vaeMetrics.asymmetricLoss || vaeMetrics.mse);
    const lossHelmholtz = lossVAE;

    const invMseLLM = (1 / Math.max(epsMse, lossLLM)) * Math.max(0.2, llmMetrics.directionalAccuracy / 100);
    const invMseHQMM = (1 / Math.max(epsMse, lossHQMM)) * Math.max(0.2, hqmmMetrics.directionalAccuracy / 100);
    const vaeStabilityMod = temporalVaeDiagnostics.latentRegime === 'Shock Estocástico Fuera de Distribución' ? 0.75 : 1.0;
    const invMseVAE = (1 / Math.max(epsMse, lossVAE)) * Math.max(0.2, vaeMetrics.directionalAccuracy / 100) * vaeStabilityMod;
    const invMseHelmholtz = invMseVAE;

    const sumInv = invMseLLM + invMseHQMM + invMseVAE;
    const rawWeightLLM = sumInv > 0 ? invMseLLM / sumInv : 0.34;
    const rawWeightHQMM = sumInv > 0 ? invMseHQMM / sumInv : 0.33;
    const rawWeightVAE = sumInv > 0 ? invMseVAE / sumInv : 0.33;
    const rawWeightHelmholtz = rawWeightVAE;

    const normalizedWeights = normalizeTriEnsembleWeights(rawWeightLLM, rawWeightHQMM, rawWeightVAE, 0.10, 0.70);
    const ensembleWeightLLM = normalizedWeights.llm;
    const ensembleWeightHQMM = normalizedWeights.hqmm;
    const ensembleWeightVAE = normalizedWeights.vae;
    const ensembleWeightHelmholtz = ensembleWeightVAE;

    // Calculate ensemble test predictions & metrics across all 3 models
    const ensembleTestPredictions = testPrices.map((_, i) => {
      const pred =
        ensembleWeightLLM * (llmTestPredictions[i] ?? testPrices[i]) +
        ensembleWeightHQMM * (hqmmTestPredictions[i] ?? testPrices[i]) +
        ensembleWeightVAE * (vaeTestPredictions[i] ?? testPrices[i]);
      return Number(pred.toFixed(2));
    });
    const ensembleMetrics = calculateMetrics(testPrices, ensembleTestPredictions);

    // Compute Non-Parametric Split Conformal Prediction Quantile (90% Guaranteed Coverage)
    const ensembleResiduals = testPrices.map((act, i) => Math.abs(act - ensembleTestPredictions[i]) / Math.max(1, act));
    const conformalMarginPct = calculateConformalQuantile(ensembleResiduals, 0.90);

    // Check Von Neumann Entropy (normalized [0,1] from bits [0, log2(3)]) and VAE Latent Anomaly Spike for multi-model uncertainty expansion
    const latestRegime = quantumRegimes[quantumRegimes.length - 1];
    const latestEntropyNorm = latestRegime
      ? Math.min(1, Math.max(0, latestRegime.vonNeumannEntropy / Math.log2(3)))
      : 0.45;
    const isHighEntropy = latestEntropyNorm > 0.70;
    const isVaeAnomalySpike = temporalVaeDiagnostics.latestSurpriseIndex > 1.8;
    const uncertaintyBandExpansion = (isHighEntropy ? 1.20 : 1.0) * (isVaeAnomalySpike ? 1.25 : 1.0);

    // 4.1 Regime-Conditional MoE Gating Network & Conformal Future Trajectory
    const ensembleFuturePredictions: number[] = [];
    const ensembleFutureLower: number[] = [];
    const ensembleFutureUpper: number[] = [];
    const moeGatingWeights: {
      step: number;
      date: string;
      weightLLM: number;
      weightHQMM: number;
      weightVAE?: number;
      weightHelmholtz: number;
      dominantFactor: string;
    }[] = [];

    const hurstAdvantage = fullFractal.hurstExponent - 0.5;
    const entropyPressure = Math.max(0, latestEntropyNorm - 0.40);
    const surpriseBoost = temporalVaeDiagnostics.latestSurpriseIndex > 1.5 ? 0.35 : 0;

    for (let i = 0; i < horizon; i++) {
      const tDate = futureDates[i] || `Day-${i + 1}`;
      const timeDecay = i / Math.max(1, horizon);

      // MoE Gating: Time-LLM thrives in persistent low-entropy regimes;
      // HQMM stabilizes transitional high-entropy phases;
      // Temporal VAE dominates when variational anomaly / dispersion is elevated or in mean-reverting microstructures
      let gLLM = ensembleWeightLLM * (1 + hurstAdvantage * 1.5 - entropyPressure * 1.2 - timeDecay * 0.12);
      let gHQMM = ensembleWeightHQMM * (1 + entropyPressure * 1.6 - hurstAdvantage * 0.5 + timeDecay * 0.10);
      let gVAE = ensembleWeightVAE * (1 + surpriseBoost + (fullFractal.hurstExponent < 0.48 ? 0.25 : 0) + timeDecay * 0.05);

      gLLM = Math.max(0.08, gLLM);
      gHQMM = Math.max(0.08, gHQMM);
      gVAE = Math.max(0.08, gVAE);
      const gSum = gLLM + gHQMM + gVAE;

      const wLLM_i = Number((gLLM / gSum).toFixed(3));
      const wHQMM_i = Number((gHQMM / gSum).toFixed(3));
      const wVAE_i = Number(Math.max(0.05, 1 - wLLM_i - wHQMM_i).toFixed(3));

      let dominantFactor = 'Equilibrio Tri-Modelo';
      if (wLLM_i >= 0.45) dominantFactor = 'Dominancia Time-LLM (Inercia Fractal)';
      else if (wHQMM_i >= 0.45) dominantFactor = 'Dominancia Quantum HQMM (Filtro Entrópico)';
      else if (wVAE_i >= 0.40) dominantFactor = 'Dominancia VAE Temporal (ELBO / Variacional)';

      moeGatingWeights.push({
        step: i + 1,
        date: tDate,
        weightLLM: wLLM_i,
        weightHQMM: wHQMM_i,
        weightVAE: wVAE_i,
        weightHelmholtz: wVAE_i,
        dominantFactor,
      });

      const llmVal = llmFuturePredictions[i] ?? lastClose;
      const hqmmVal = hqmmFuturePredictions[i] ?? lastClose;
      const vaeVal = vaeFuturePredictions[i] ?? lastClose;

      // Point prediction generated by Regime-Conditional MoE Gating
      const ensVal = Number((wLLM_i * llmVal + wHQMM_i * hqmmVal + wVAE_i * vaeVal).toFixed(2));
      ensembleFuturePredictions.push(ensVal);

      // Non-parametric Conformal Prediction Spread at 90% guaranteed empirical confidence
      const conformalSpread = ensVal * Math.max(0.02, conformalMarginPct) * (1 + 0.025 * Math.sqrt(i + 1));
      const ensLow = Number((ensVal - conformalSpread * uncertaintyBandExpansion).toFixed(2));
      const ensUp = Number((ensVal + conformalSpread * uncertaintyBandExpansion).toFixed(2));
      ensembleFutureLower.push(ensLow);
      ensembleFutureUpper.push(ensUp);
    }

    // Determine winner among the 3 models (canonical evaluator shared with /api/stocks/scan-batch)
    const {
      winner,
      pctImprovement,
      mseDiff,
    } = determineWinningModel(llmMetrics, hqmmMetrics, vaeMetrics);

    // 5. Build Combined Timeline Chart Data
    const combinedChartData: ForecastPoint[] = [];

    // Model Fractal Comparison (evaluate all 3 models against market fractal geometry)
    const modelFractalComp = compareModelFractals(
      trainPrices,
      testPrices,
      llmTestPredictions,
      hqmmTestPredictions,
      helmholtzTestPredictions
    );

    const fractalMetricsPayload: FractalMetrics = {
      ...fullFractal,
      modelComparison: modelFractalComp,
    };

    // Historical points up to split
    for (let i = 0; i < splitIndex; i++) {
      combinedChartData.push({
        date: history[i].date,
        timestamp: history[i].timestamp,
        actual: history[i].close,
        llmPredicted: null,
        hqmmPredicted: null,
        vaePredicted: null,
        helmholtzPredicted: null,
        timesfmPredicted: null,
        ensemblePredicted: null,
        isTestWindow: false,
        isFuture: false,
      });
    }

    // Test window points (overlay actual, LLM backtest, HQMM backtest, VAE backtest, and Ensemble)
    for (let i = 0; i < testSize; i++) {
      const idx = splitIndex + i;
      if (idx < history.length) {
        combinedChartData.push({
          date: history[idx].date,
          timestamp: history[idx].timestamp,
          actual: history[idx].close,
          llmPredicted: llmTestPredictions[i] ?? null,
          hqmmPredicted: hqmmTestPredictions[i] ?? null,
          vaePredicted: vaeTestPredictions[i] ?? null,
          helmholtzPredicted: vaeTestPredictions[i] ?? null,
          timesfmPredicted: timesfmTestPredictions[i] ?? null,
          ensemblePredicted: ensembleTestPredictions[i] ?? null,
          isTestWindow: true,
          isFuture: false,
        });
      }
    }

    // Future points
    for (let i = 0; i < horizon; i++) {
      const dateStr = futureDates[i];
      const dTimestamp = new Date(dateStr).getTime();

      combinedChartData.push({
        date: dateStr,
        timestamp: dTimestamp,
        actual: null,
        llmPredicted: llmFuturePredictions[i] ?? null,
        llmLower: llmFutureLower[i] ?? null,
        llmUpper: llmFutureUpper[i] ?? null,
        hqmmPredicted: hqmmFuturePredictions[i] ?? null,
        hqmmLower: hqmmFutureLower[i] ?? null,
        hqmmUpper: hqmmFutureUpper[i] ?? null,
        vaePredicted: vaeFuturePredictions[i] ?? null,
        vaeLower: vaeFutureLower[i] ?? null,
        vaeUpper: vaeFutureUpper[i] ?? null,
        helmholtzPredicted: vaeFuturePredictions[i] ?? null,
        helmholtzLower: vaeFutureLower[i] ?? null,
        helmholtzUpper: vaeFutureUpper[i] ?? null,
        timesfmPredicted: timesfmFuturePredictions[i] ?? null,
        timesfmLower: timesfmFutureLower[i] ?? null,
        timesfmUpper: timesfmFutureUpper[i] ?? null,
        ensemblePredicted: ensembleFuturePredictions[i] ?? null,
        ensembleLower: ensembleFutureLower[i] ?? null,
        ensembleUpper: ensembleFutureUpper[i] ?? null,
        moeLLMWeight: moeGatingWeights[i]?.weightLLM ?? null,
        moeHQMMWeight: moeGatingWeights[i]?.weightHQMM ?? null,
        moeVAEWeight: moeGatingWeights[i]?.weightVAE ?? null,
        moeHelmholtzWeight: moeGatingWeights[i]?.weightHelmholtz ?? null,
        isTestWindow: false,
        isFuture: true,
      });
    }

    // Generate AI Model Comparative Synthesis & Practical Operational Conclusions
    const synthesisInput = {
      symbol,
      quote,
      lastClose,
      horizon,
      llmMetrics,
      hqmmMetrics,
      helmholtzMetrics,
      winner,
      pctImprovement,
      llmTestPredictions,
      hqmmTestPredictions,
      helmholtzTestPredictions,
      testPrices,
      llmFuturePredictions,
      llmFutureLower,
      llmFutureUpper,
      hqmmFuturePredictions,
      hqmmFutureLower,
      hqmmFutureUpper,
      helmholtzFuturePredictions,
      helmholtzFutureLower,
      helmholtzFutureUpper,
      ensembleFuturePredictions,
      ensembleWeights: {
        llm: ensembleWeightLLM,
        hqmm: ensembleWeightHQMM,
        vae: ensembleWeightVAE,
      },
      freeEnergy: helmholtzDiagnostics.averageFreeEnergy,
      surpriseFactor: helmholtzDiagnostics.latestSurpriseIndex,
      thermodynamicRegime: helmholtzDiagnostics.thermodynamicRegime,
      fractal: fractalMetricsPayload,
      quantumRegimes,
      turtleMetrics: calculateTurtleMetrics(history, 10000, 1.0, fractalMetricsPayload.hurstExponent, quantumRegimes),
    };

    const turtleMetrics = synthesisInput.turtleMetrics;
    const outlierMetrics = computeOutlierHunterMetrics(
      history,
      lastClose,
      fractalMetricsPayload.hurstExponent,
      helmholtzDiagnostics.latestSurpriseIndex
    );
    const aiSynthesis = await generateAISynthesisWithGemini(synthesisInput);

    const payload: ForecastResult = {
      symbol: quote.symbol,
      quote,
      historical: history,
      combinedChartData,
      testWindow: {
        dates: testData.map((d) => d.date),
        actuals: testPrices,
        llmPredictions: llmTestPredictions,
        hqmmPredictions: hqmmTestPredictions,
        vaePredictions: vaeTestPredictions,
        helmholtzPredictions: vaeTestPredictions,
        ...(timesfmTestPredictions.length > 0 ? { timesfmPredictions: timesfmTestPredictions } : {}),
        ensemblePredictions: ensembleTestPredictions,
      },
      futureWindow: {
        dates: futureDates,
        llmPredictions: llmFuturePredictions,
        llmLower: llmFutureLower,
        llmUpper: llmFutureUpper,
        hqmmPredictions: hqmmFuturePredictions,
        hqmmLower: hqmmFutureLower,
        hqmmUpper: hqmmFutureUpper,
        vaePredictions: vaeFuturePredictions,
        vaeLower: vaeFutureLower,
        vaeUpper: vaeFutureUpper,
        helmholtzPredictions: vaeFuturePredictions,
        helmholtzLower: vaeFutureLower,
        helmholtzUpper: vaeFutureUpper,
        ...(timesfmFuturePredictions.length > 0
          ? {
              timesfmPredictions: timesfmFuturePredictions,
              timesfmLower: timesfmFutureLower,
              timesfmUpper: timesfmFutureUpper,
            }
          : {}),
        ensemblePredictions: ensembleFuturePredictions,
        ensembleLower: ensembleFutureLower,
        ensembleUpper: ensembleFutureUpper,
      },
      metrics: {
        llm: llmMetrics,
        hqmm: hqmmMetrics,
        vae: vaeMetrics,
        helmholtz: vaeMetrics,
        ...(timesfmMetrics ? { timesfm: timesfmMetrics } : {}),
        ...(timesfmResult?.selectedMode ? { timesfmMode: timesfmResult.selectedMode } : {}),
        ensemble: ensembleMetrics,
        ensembleWeightLLM,
        ensembleWeightHQMM,
        ensembleWeightVAE,
        ensembleWeightHelmholtz,
        mseDifference: mseDiff,
        winner,
        percentageImprovement: pctImprovement,
      },
      quantumRegimes,
      llmAnalysis: llmAnalysisData,
      fractal: fractalMetricsPayload,
      aiSynthesis,
      turtleMetrics,
      outlierMetrics,
      temporalVaeDiagnostics,
      helmholtzDiagnostics: temporalVaeDiagnostics,
      conformalMargin: conformalMarginPct,
      garmanKlassVol,
      vwapDeviationPct: vwapData.deviationPct,
      moeGatingWeights,
    };

    // 6. Canonical Quantitative Playbook & 3MO Recursive Self-Improvement Optimization
    // Guarantee 100% signal/score parity across Dashboard, Escáner, and Mi Cartera using the exact same
    // deterministic quantitative inputs, while preserving Gemini AI's narrative and separate opinion.
    try {
      // Preserve Gemini AI's own directional opinion before unifying the official quantitative signal
      const rawGeminiConf = aiSynthesis?.operationalPlaybook?.confidenceScore ?? 75;
      const normalizedGeminiConf = rawGeminiConf > 0 && rawGeminiConf <= 1 ? Math.round(rawGeminiConf * 100) : Math.round(rawGeminiConf);
      const rawGemType = String(aiSynthesis?.operationalPlaybook?.actionSignalType || '').toLowerCase();
      const rawGemSig = String(aiSynthesis?.operationalPlaybook?.actionSignal || '').toLowerCase();
      const normalizedGeminiType: 'bullish' | 'bearish' | 'neutral' | 'reversion' =
        rawGemType === 'bullish' || rawGemType === 'bearish' || rawGemType === 'neutral' || rawGemType === 'reversion'
          ? rawGemType
          : /compra|alcist|bullish/.test(rawGemSig)
          ? 'bullish'
          : /venta|bajist|bearish|cobertura/.test(rawGemSig)
          ? 'bearish'
          : /reversi/.test(rawGemSig)
          ? 'reversion'
          : 'neutral';
      const rawGeminiPb = aiSynthesis?.operationalPlaybook
        ? {
            actionSignal: aiSynthesis.operationalPlaybook.actionSignal,
            actionSignalType: normalizedGeminiType,
            confidenceScore: normalizedGeminiConf,
            source: (getAiClient() ? 'gemini' : 'deterministic') as 'gemini' | 'deterministic',
          }
        : null;

      // Build deterministic canonical LLM trajectories identical to /api/stocks/scan-batch
      const canonPrev5Idx = Math.max(0, trainPrices.length - 5);
      const canonSpan5 = Math.max(1, trainPrices.length - 1 - canonPrev5Idx);
      const canonMomentum5 = (trainLastClose - trainPrices[canonPrev5Idx]) / canonSpan5;
      let canonTrainCur = trainLastClose;
      const canonLlmTestPreds = testPrices.map((_, idx) => {
        const decay = Math.pow(0.70, idx);
        const memoryScale = Math.pow(idx + 1, Math.max(-0.4, Math.min(0.4, trainFractal.hurstExponent - 0.5)));
        canonTrainCur += (canonMomentum5 * decay * 0.50 * memoryScale) + (Math.sin(idx * 0.5) * 0.002 * canonTrainCur);
        return Number(canonTrainCur.toFixed(2));
      });
      const canonLlmMetrics = calculateMetrics(testPrices, canonLlmTestPreds);

      const canonPrev10Idx = Math.max(0, fullPrices.length - 10);
      const canonSpan10 = Math.max(1, fullPrices.length - 1 - canonPrev10Idx);
      const canonSlope10 = (fullPrices[fullPrices.length - 1] - fullPrices[canonPrev10Idx]) / canonSpan10;
      let canonFutCur = lastClose;
      const canonLlmFuture: number[] = [];
      const canonLlmLower: number[] = [];
      const canonLlmUpper: number[] = [];
      for (let i = 0; i < horizon; i++) {
        const memoryScale = Math.pow(i + 1, Math.max(-0.4, Math.min(0.4, fullFractal.hurstExponent - 0.5)));
        canonFutCur += canonSlope10 * 0.8 * memoryScale + (Math.sin(i * 0.4) * 0.002 * canonFutCur);
        const fractalDiff = Math.pow(i + 1, fullFractal.hurstExponent) * (canonFutCur * 0.012);
        canonLlmFuture.push(Number(canonFutCur.toFixed(2)));
        canonLlmLower.push(Number((canonFutCur - 1.96 * fractalDiff).toFixed(2)));
        canonLlmUpper.push(Number((canonFutCur + 1.96 * fractalDiff).toFixed(2)));
      }

      const canonWeights = normalizeTriEnsembleWeights(
        1 / Math.max(1e-4, canonLlmMetrics.mse),
        1 / Math.max(1e-4, hqmmMetrics.mse),
        1 / Math.max(1e-4, vaeMetrics.mse),
        0.10,
        0.70
      );
      const canonWLLM = canonWeights.llm;
      const canonWHQMM = canonWeights.hqmm;
      const canonWVAE = canonWeights.vae;
      const canonEnsFuture = Array.from({ length: horizon }, (_, idx) => {
        const lv = canonLlmFuture[idx] ?? lastClose;
        const hv = hqmmFuturePredictions[idx] ?? lastClose;
        const vv = vaeFuturePredictions[idx] ?? lastClose;
        return Number((canonWLLM * lv + canonWHQMM * hv + canonWVAE * vv).toFixed(2));
      });

      const canonicalForecastContext: ForecastResult = {
        ...payload,
        testWindow: {
          ...payload.testWindow,
          llmPredictions: canonLlmTestPreds,
        },
        futureWindow: {
          ...payload.futureWindow,
          llmPredictions: canonLlmFuture,
          llmLower: canonLlmLower,
          llmUpper: canonLlmUpper,
          ensemblePredictions: canonEnsFuture,
        },
        metrics: {
          ...payload.metrics,
          llm: canonLlmMetrics,
          ensembleWeightLLM: canonWLLM,
          ensembleWeightHQMM: canonWHQMM,
          ensembleWeightVAE: canonWVAE,
        },
      };

      const optResult = runRecursiveSelfImprovement(quote, { maxMonths: 3 }, canonicalForecastContext);
      if (optResult?.bestParameters) {
        // Determine Algorithmic Position Status for 3MO horizon from the actual calibrated simulation
        const finalSim = runSixMonthBacktest(quote, {
          maxMonths: 3,
          takeProfitPct: optResult.bestParameters.takeProfitPct,
          stopLossPct: optResult.bestParameters.stopLossPct,
          rsiOverboughtThreshold: optResult.bestParameters.rsiOverboughtThreshold,
          minHoldDays: optResult.bestParameters.minHoldDays,
        });

        let positionStatus: 'Comprado' | 'Vendido' = 'Vendido';
        let lastTradeDetail: BacktestLastTradeDetail = {
          exitReason: 'Sin operaciones activas (En liquidez)',
          isStillHolding: false,
        };

        if (finalSim.trades.length > 0) {
          const lastTrade = finalSim.trades[finalSim.trades.length - 1];
          const isStillHolding = lastTrade.exitReason === 'Fin de Periodo (Cierre)';
          positionStatus = isStillHolding ? 'Comprado' : 'Vendido';
          lastTradeDetail = {
            entryDate: lastTrade.entryDate,
            exitDate: isStillHolding ? undefined : lastTrade.exitDate,
            exitReason: isStillHolding ? 'Posición activa en cartera' : lastTrade.exitReason,
            exitPrice: isStillHolding ? undefined : lastTrade.exitPrice,
            entryPrice: lastTrade.entryPrice,
            pnlPercent: lastTrade.pnlPercent,
            isStillHolding,
          };
        } else {
          positionStatus = 'Vendido';
          lastTradeDetail = {
            exitReason: 'Sin operaciones activas (En liquidez)',
            isStillHolding: false,
          };
        }

        if (aiSynthesis?.operationalPlaybook) {
          const quantPb = optResult.calibratedTacticalPlaybook || buildDeterministicAISynthesis({
            ...synthesisInput,
            llmMetrics: canonLlmMetrics,
            llmTestPredictions: canonLlmTestPreds,
            llmFuturePredictions: canonLlmFuture,
            llmFutureLower: canonLlmLower,
            llmFutureUpper: canonLlmUpper,
            ensembleFuturePredictions: canonEnsFuture,
            ensembleWeights: { llm: canonWLLM, hqmm: canonWHQMM, vae: canonWVAE },
            tacticalWeights: optResult.bestTacticalWeights,
          }).operationalPlaybook;

          // Merge Gemini's rich narrative fields with the canonical quantitative tactical decision
          const pbSource = {
            ...aiSynthesis.operationalPlaybook,
            ...quantPb,
          };

          // Consistency safeguard (identical to scan-batch): if actively held (Comprado) without >=65% collapse conviction, hold neutral
          if (positionStatus === 'Comprado' && pbSource.actionSignalType === 'bearish' && (pbSource.confidenceScore ?? 0) < 65) {
            pbSource.actionSignal = 'MANTENER / NEUTRAL';
            pbSource.actionSignalType = 'neutral';
            pbSource.strategyType = 'Gestión de Rango / Esperar';
          }

          const isBearishCall = pbSource.actionSignalType === 'bearish';
          const calStopLoss = isBearishCall
            ? Number((lastClose * (1 + optResult.bestParameters.stopLossPct / 100)).toFixed(2))
            : Number((lastClose * (1 - optResult.bestParameters.stopLossPct / 100)).toFixed(2));
          const calTp1 = isBearishCall
            ? Number((lastClose * (1 - optResult.bestParameters.takeProfitPct / 100)).toFixed(2))
            : Number((lastClose * (1 + optResult.bestParameters.takeProfitPct / 100)).toFixed(2));
          const calTp2 = isBearishCall
            ? Number((lastClose * (1 - (optResult.bestParameters.takeProfitPct * 1.5) / 100)).toFixed(2))
            : Number((lastClose * (1 + (optResult.bestParameters.takeProfitPct * 1.5) / 100)).toFixed(2));
          const calRR = optResult.bestParameters.stopLossPct > 0
            ? (optResult.bestParameters.takeProfitPct / optResult.bestParameters.stopLossPct).toFixed(1)
            : '2.0';

          pbSource.stopLoss = calStopLoss;
          pbSource.takeProfit1 = calTp1;
          pbSource.takeProfit2 = calTp2;
          pbSource.riskRewardRatio = `1 : ${calRR}`;
          pbSource.stopLossReason = isBearishCall
            ? `Stop Loss 3MO recalibrado (+${optResult.bestParameters.stopLossPct}% sobre cierre en ${calStopLoss} ${quote.currency}) ante ruptura alcista invalidante.`
            : `Stop Loss 3MO recalibrado (-${optResult.bestParameters.stopLossPct}% bajo cierre en ${calStopLoss} ${quote.currency}) para acotar drawdown.`;
          if (Array.isArray(pbSource.invalidationCriteria) && pbSource.invalidationCriteria.length > 0) {
            pbSource.invalidationCriteria[0] = isBearishCall
              ? `Cierre diario por encima de ${calStopLoss} ${quote.currency} que invalida la hipótesis bajista.`
              : `Pérdida del nivel ${calStopLoss} ${quote.currency} en cierre diario (activación estricta de Stop Loss).`;
          }

          aiSynthesis.operationalPlaybook = pbSource;
          aiSynthesis.tacticalWeights = optResult.bestTacticalWeights;
          const ensFinalCal = canonEnsFuture[canonEnsFuture.length - 1];
          const ensRetCal = typeof ensFinalCal === 'number' && lastClose > 0 ? ((ensFinalCal - lastClose) / lastClose) * 100 : undefined;
          finalizePlaybookAndScenarios(aiSynthesis, lastClose, quote.currency || 'USD', undefined, ensRetCal);

          if (rawGeminiPb) {
            const agrees = rawGeminiPb.actionSignalType === aiSynthesis.operationalPlaybook.actionSignalType;
            const gemEnsFinal = ensembleFuturePredictions[ensembleFuturePredictions.length - 1];
            const gemEnsRet = typeof gemEnsFinal === 'number' && lastClose > 0 ? ((gemEnsFinal - lastClose) / lastClose) * 100 : undefined;
            const latestQ = quantumRegimes[quantumRegimes.length - 1];
            const qSummary = latestQ
              ? `régimen cuántico ${latestQ.dominantRegime} (P(Bull)=${Math.round(latestQ.bullishProb * 100)}%, P(Bear)=${Math.round(latestQ.bearishProb * 100)}%, entropía S=${latestQ.vonNeumannEntropy.toFixed(2)})`
              : 'régimen cuántico HQMM';
            const quantRetStr = typeof ensRetCal === 'number' ? `${ensRetCal >= 0 ? '+' : ''}${ensRetCal.toFixed(2)}%` : 'N/D';
            const gemRetStr = typeof gemEnsRet === 'number' ? `${gemEnsRet >= 0 ? '+' : ''}${gemEnsRet.toFixed(2)}%` : 'N/D';
            const divergenceReason = agrees
              ? undefined
              : `El Motor Cuantitativo Unificado (Escáner y Mi Cartera) emite "${aiSynthesis.operationalPlaybook.actionSignal}" (${aiSynthesis.operationalPlaybook.confidenceScore}%) basándose en la trayectoria determinista canónica (${quantRetStr} a ${horizon}d), calibración 3MO y ${qSummary}. Por su parte, Gemini AI propone "${rawGeminiPb.actionSignal}" (${rawGeminiPb.confidenceScore}%) al ponderar la proyección neuronal LLM (${gemRetStr} a ${horizon}d) y factores cualitativos${aiSynthesis.consensusReasoning ? `: ${aiSynthesis.consensusReasoning}` : '.'}`;

            aiSynthesis.geminiOpinion = {
              ...rawGeminiPb,
              agreesWithQuantitative: agrees,
              divergenceReason,
            };
          }
        }

        // Attach calibration metadata to forecast payload
        payload.isCalibrated = true;
        payload.calibrationSummary = `Auto-calibrado (3MO): ${Math.round(optResult.bestTacticalWeights.weightTimeLLM * 100)}% LLM / ${Math.round(optResult.bestTacticalWeights.weightQuantumHQMM * 100)}% HQMM · Hurst x${optResult.bestTacticalWeights.weightFractalHurst.toFixed(2)} · TP +${optResult.bestParameters.takeProfitPct}% / SL -${optResult.bestParameters.stopLossPct}%`;
        payload.baselineSignal = optResult.baselineTacticalSignal;
        payload.tacticalWeights = optResult.bestTacticalWeights;

        payload.backtestSimulation = {
          timeframe: '3MO',
          profitFactor: optResult.optimizedMetrics.profitFactor,
          winRate: optResult.optimizedMetrics.winRate,
          netProfitPercent: optResult.optimizedMetrics.netProfitPercent,
          maxDrawdownPercent: optResult.optimizedMetrics.maxDrawdownPercent,
          alphaPercent: optResult.optimizedMetrics.alphaPercent,
          totalTrades: optResult.optimizedMetrics.totalTrades,
          optimalTakeProfitPct: optResult.bestParameters.takeProfitPct,
          optimalStopLossPct: optResult.bestParameters.stopLossPct,
          finalPositionStatus: positionStatus,
          lastTradeDetail,
        };
      }
    } catch (optErr) {
      console.warn('Notice running recursive improvement for forecast endpoint:', optErr);
    }

    // Ensure scenario targets & probabilities are cleanly normalized if calibration was skipped
    if (payload.aiSynthesis && !payload.isCalibrated) {
      const ensFinalPost = ensembleFuturePredictions[ensembleFuturePredictions.length - 1];
      const ensRetPost = typeof ensFinalPost === 'number' && lastClose > 0 ? ((ensFinalPost - lastClose) / lastClose) * 100 : undefined;
      finalizePlaybookAndScenarios(payload.aiSynthesis, lastClose, quote.currency || 'USD', undefined, ensRetPost);
    }

    // Canonical unified forward-looking Tactical Score (0 - 100 pts)
    const curP = payload.quote.currentPrice || payload.quote.price || 1;
    const play = payload.aiSynthesis.operationalPlaybook;
    const qReg = payload.quantumRegimes[payload.quantumRegimes.length - 1];
    const tp1Pct = play.takeProfit1 && curP > 0 ? Number((Math.abs((play.takeProfit1 - curP) / curP) * 100).toFixed(2)) : 6.5;
    const slPct = play.stopLoss && curP > 0 ? Number((Math.abs((curP - play.stopLoss) / curP) * 100).toFixed(2)) : 4.0;
    const temporalVaeDiag = payload.temporalVaeDiagnostics;
    const isHarm = temporalVaeDiag?.latentRegime
      ? temporalVaeDiag.latentRegime !== 'Shock Estocástico Fuera de Distribución'
      : true;

    const tacticalScoreBreakdown = calculateCanonicalTacticalScore({
      actionSignalType: play.actionSignalType,
      takeProfit1Pct: tp1Pct,
      stopLossPct: slPct,
      confidenceScore: play.confidenceScore ?? 75,
      bullishProb: qReg?.bullishProb,
      vonNeumannEntropy: qReg?.vonNeumannEntropy,
      hurstExponent: payload.fractal?.hurstExponent,
      vaeLatentRegime: temporalVaeDiag?.latentRegime,
      vaeSurpriseIndex: temporalVaeDiag?.latestSurpriseIndex,
      isHarmonic: isHarm,
    });
    payload.tacticalScore = tacticalScoreBreakdown.totalScore;
    payload.tacticalScoreBreakdown = tacticalScoreBreakdown;

    // Align Outlier Hunter standby directional context with the finalized AI Committee signal
    payload.outlierMetrics = computeOutlierHunterMetrics(
      history,
      lastClose,
      fractalMetricsPayload.hurstExponent,
      helmholtzDiagnostics.latestSurpriseIndex,
      10000,
      1.0,
      play.actionSignalType
    );

    setBoundedMap(forecastCache, cacheKey, { timestamp: Date.now(), data: payload }, 200);
    res.json(payload);
  } catch (err: any) {
    console.warn('Forecast endpoint notice:', err?.message || err);
    const isNotFound = err instanceof TickerNotFoundError;
    const statusCode = isNotFound ? 404 : 500;
    res.status(statusCode).json({
      error: isNotFound ? err.message : 'Error interno al calcular la predicción del activo.',
      isNotFound,
    });
  }
});

// Dedicated endpoint to regenerate or customize AI Synthesis (e.g. Risk Profile adjustments)
app.post('/api/stocks/ai-synthesis', async (req, res) => {
  try {
    const { synthesisInput, riskProfile } = req.body;
    if (!synthesisInput || !synthesisInput.symbol) {
      return res.status(400).json({ error: 'Missing synthesisInput' });
    }

    const synthesis = await generateAISynthesisWithGemini(synthesisInput, riskProfile);
    res.json(synthesis);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error generating custom AI synthesis' });
  }
});

// Dedicated endpoint to generate a full Ticker Quantitative Report on demand
app.post('/api/stocks/report', async (req, res) => {
  try {
    const { symbol, horizon = 14, reportType = 'institucional', riskProfile = 'moderado', customNotes = '', forecastData } = req.body;

    if (!forecastData || !forecastData.quote) {
      return res.status(400).json({ error: 'Missing forecastData payload' });
    }

    const quote = forecastData.quote;
    const currentPrice = quote.currentPrice || quote.price || 100;
    const currency = quote.currency || 'USD';
    const metrics = forecastData.metrics || {
      llm: { mse: 12.5, rmse: 3.53, mae: 2.9, mape: 1.4, directionalAccuracy: 62 },
      hqmm: { mse: 15.2, rmse: 3.89, mae: 3.1, mape: 1.5, directionalAccuracy: 58 },
      winner: 'LLM',
      percentageImprovement: 17.7,
    };
    const fractal = forecastData.fractal || {
      hurstExponent: 0.58,
      regime: 'Persistent',
      fractalDimension: 1.42,
      volatilityScalingExponent: 0.58,
    };
    const quantumRegimes = forecastData.quantumRegimes || [];
    const lastRegime = quantumRegimes[quantumRegimes.length - 1] || {
      bullishProb: 0.6,
      bearishProb: 0.4,
      transitionProb: 0.15,
      vonNeumannEntropy: 0.42,
      dominantRegime: 'Bullish',
    };

    // If synthesis already exists, adjust for risk profile and custom notes
    let aiSynthesis = forecastData.aiSynthesis;
    if (!aiSynthesis) {
      const synthesisInput = {
        symbol,
        quote,
        lastClose: currentPrice,
        horizon,
        llmMetrics: metrics.llm,
        hqmmMetrics: metrics.hqmm,
        winner: metrics.winner,
        pctImprovement: metrics.percentageImprovement,
        llmTestPredictions: forecastData.testWindow?.llmPredictions || [],
        hqmmTestPredictions: forecastData.testWindow?.hqmmPredictions || [],
        testPrices: forecastData.testWindow?.actuals || [],
        llmFuturePredictions: forecastData.futureWindow?.llmPredictions || [],
        llmFutureLower: forecastData.futureWindow?.llmLower || [],
        llmFutureUpper: forecastData.futureWindow?.llmUpper || [],
        hqmmFuturePredictions: forecastData.futureWindow?.hqmmPredictions || [],
        hqmmFutureLower: forecastData.futureWindow?.hqmmLower || [],
        hqmmFutureUpper: forecastData.futureWindow?.hqmmUpper || [],
        fractal,
        quantumRegimes,
      };
      aiSynthesis = await generateAISynthesisWithGemini(synthesisInput, riskProfile);
    }

    const curSym = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
    const playbook = { ...aiSynthesis.operationalPlaybook };
    const normRiskProfile = String(riskProfile || 'moderado').toLowerCase();
    const isBearishPb = playbook.actionSignalType === 'bearish';
    if (normRiskProfile === 'conservador' || normRiskProfile === 'conservative') {
      playbook.stopLoss = Number((currentPrice * (isBearishPb ? 1.015 : 0.985)).toFixed(2));
      playbook.positionSizing = '25-30% (Exposición Táctica Reducida)';
      playbook.sizingReason = 'Perfil Conservador: Stop loss acotado al 1.5% del precio y sizing táctico reducido para protección de capital.';
    } else if (normRiskProfile === 'agresivo' || normRiskProfile === 'aggressive') {
      playbook.positionSizing = '100% (Posición Estándar)';
      playbook.takeProfit2 = Number((playbook.takeProfit2 * (isBearishPb ? 0.975 : 1.025)).toFixed(2));
      playbook.sizingReason = 'Perfil Agresivo: Sizing completo al 100% con búsqueda de maximización en Take Profit 2 extendido.';
    }
    const repRiskDist = Math.abs(currentPrice - playbook.stopLoss);
    const repRewardDist = Math.abs(playbook.takeProfit1 - currentPrice);
    if (repRiskDist > 0 && repRewardDist > 0) {
      playbook.riskRewardRatio = `1 : ${(repRewardDist / repRiskDist).toFixed(1)}`;
    }

    let fractalImplication = 'Estructura browniana estándar sin memoria de largo plazo.';
    if (fractal.hurstExponent > 0.52) {
      fractalImplication = `Comportamiento persistente (H=${fractal.hurstExponent.toFixed(3)}): la serie temporal muestra inercia de tendencia y memoria fractal de largo alcance.`;
    } else if (fractal.hurstExponent < 0.48) {
      fractalImplication = `Comportamiento antipersistente (H=${fractal.hurstExponent.toFixed(3)}): oscilación cíclica con propensión a revertir a la media.`;
    }

    const repEntropyBits = lastRegime.vonNeumannEntropy ?? 0.5 * Math.log2(3);
    const repEntropyNorm = Math.min(1, Math.max(0, repEntropyBits / Math.log2(3)));
    let quantumVerdict = `Superposición estocástica moderada (S_norm=${repEntropyNorm.toFixed(2)} / ${repEntropyBits.toFixed(2)} bits).`;
    if (repEntropyNorm < 0.45) {
      quantumVerdict = `Baja entropía de Von Neumann (S_norm=${repEntropyNorm.toFixed(2)} / ${repEntropyBits.toFixed(2)} bits): alta coherencia de fase cuántica y dirección probabilística estable.`;
    } else if (repEntropyNorm > 0.70) {
      quantumVerdict = `Alta entropía (S_norm=${repEntropyNorm.toFixed(2)} / ${repEntropyBits.toFixed(2)} bits): régimen cuántico de alta dispersión e interferencia de fase.`;
    }

    const now = new Date();
    const formattedDate = `${now.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })} ${now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;

    const randomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    const reportId = `QTS-${symbol}-${randomId}`;

    // Turtle Trading System metrics & conclusions
    const riskPct = normRiskProfile === 'conservador' || normRiskProfile === 'conservative'
      ? 0.75
      : normRiskProfile === 'agresivo' || normRiskProfile === 'aggressive'
      ? 1.5
      : 1.0;
    const turtle = forecastData.turtleMetrics || calculateTurtleMetrics(
      quote.history || [],
      10000,
      riskPct,
      fractal.hurstExponent,
      quantumRegimes
    );

    const isBearishTurtle = isBearishPb || turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA';
    const activeTurtleStop = isBearishTurtle ? turtle.initialStopLossShort : turtle.initialStopLossLong;
    const slDistPct = currentPrice > 0
      ? Number((((activeTurtleStop - currentPrice) / currentPrice) * 100).toFixed(2))
      : (isBearishTurtle ? 2.0 : -2.0);
    const slDistFormatted = `${slDistPct > 0 ? '+' : ''}${slDistPct}%`;

    let systemConclusions = '';
    let tacticalAction = 'EN_RANGO_ESPERA';

    if (turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA') {
      tacticalAction = 'COMPRAR_1_UNIDAD';
      systemConclusions = `Ruptura alcista confirmada en Sistema de las Tortugas (Canal Donchian S1/S2 superado en ${curSym}${turtle.donchian20High.toFixed(2)}). Respaldada por persistencia fractal de Hurst (H=${(turtle.fractalFilter?.hurstExponent ?? fractal.hurstExponent).toFixed(3)}) y alineación cuántica HQMM. Conclusión: Abrir 1 Unidad (${turtle.suggestedUnitShares} acciones) con Stop Loss estricto a -2N (${curSym}${turtle.initialStopLossLong.toFixed(2)} / ${slDistFormatted}).`;
    } else if (turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA') {
      tacticalAction = 'VENTA_RUPTURA_VALIDADA';
      systemConclusions = `Ruptura bajista confirmada en Sistema de las Tortugas (pérdida de soporte Donchian en ${curSym}${turtle.donchian20Low.toFixed(2)}). Persistencia fractal y presión bajista. Conclusión: Cierre preventivo de posiciones largas o cobertura táctica con Stop a +2N (${curSym}${turtle.initialStopLossShort.toFixed(2)} / ${slDistFormatted}).`;
    } else if (turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO') {
      tacticalAction = 'FILTRAR_RUIDO';
      systemConclusions = `Filtro de ruido activo: Ruptura nominal del canal Donchian detectada, pero el régimen de Hurst (H=${(turtle.fractalFilter?.hurstExponent ?? fractal.hurstExponent).toFixed(3)}) denota paseo aleatorio o antipersistencia, y/o entropía cuántica incoherente. Conclusión: Alta probabilidad de trampa de mercado (whipsaw); ABSTENERSE de entrar en ruptura hasta alineación fractal persistente.`;
    } else {
      tacticalAction = 'EN_RANGO_ESPERA';
      systemConclusions = `El activo oscila dentro del Canal Donchian (Rango S1: ${curSym}${turtle.donchian20Low.toFixed(2)} - ${curSym}${turtle.donchian20High.toFixed(2)}). Volatilidad N (Wilder ATR-20) calibrada en ${curSym}${turtle.n.toFixed(2)} (${turtle.nPct.toFixed(1)}%). Conclusión: Mantener paciencia táctica; esperar ruptura del canal S1 (20d) o S2 (55d) con sizing preparado de ${turtle.suggestedUnitShares} acciones por Unidad de riesgo (${riskPct}% capital).`;
    }

    const pyramidingGuide = isBearishTurtle
      ? `Regla de piramidación bajista de las Tortugas: En cobertura o corto, agregar 1 Unidad adicional (${turtle.suggestedUnitShares} acciones) cada -0.5N (-${curSym}${(turtle.n * 0.5).toFixed(2)}) hasta un máximo de 4 Unidades, descendiendo el stop loss conjunto a +2N por encima del último nivel añadido.`
      : `Regla de piramidación de las Tortugas: Si la cotización avanza a favor de la posición, agregar 1 Unidad adicional (+${turtle.suggestedUnitShares} acciones) cada +0.5N (+${curSym}${(turtle.n * 0.5).toFixed(2)}), hasta un tope máximo de 4 Unidades en cartera, desplazando el stop loss conjunto a -2N por debajo del último nivel de adición.`;

    const turtleSummary = {
      n: turtle.n,
      nPct: turtle.nPct,
      breakoutS1Status: turtle.breakoutS1Status,
      breakoutS2Status: turtle.breakoutS2Status,
      donchian20High: turtle.donchian20High,
      donchian20Low: turtle.donchian20Low,
      donchian55High: turtle.donchian55High,
      donchian55Low: turtle.donchian55Low,
      donchian10ExitLow: turtle.donchian10Low,
      donchian10ExitHigh: turtle.donchian10High,
      donchian20ExitLow: turtle.donchian20ExitLow,
      donchian20ExitHigh: turtle.donchian20ExitHigh,
      distanceTo20HighPct: turtle.distanceTo20HighPct,
      distanceTo20LowPct: turtle.distanceTo20LowPct,
      distanceTo55HighPct: turtle.distanceTo55HighPct,
      distanceTo55LowPct: turtle.distanceTo55LowPct,
      hybridSignal: turtle.hybridSignal,
      hybridReason: turtle.hybridReason,
      stopLoss2N: activeTurtleStop,
      stopLossDistancePct: slDistPct,
      suggestedUnitShares: turtle.suggestedUnitShares,
      suggestedUnitValue: turtle.suggestedUnitValue,
      unitRiskAmount: turtle.unitRiskAmount,
      fractalVerdict: turtle.fractalFilter?.verdict || 'CONFIRMADO_PERSISTENTE',
      fractalExplanation: turtle.fractalFilter?.explanation || '',
      quantumVerdict: turtle.quantumFilter?.explanation || '',
      systemConclusions,
      tacticalAction,
      pyramidingGuide,
    };

    const report = {
      id: reportId,
      generatedAt: formattedDate,
      symbol,
      companyName: quote.name || symbol,
      currentPrice,
      currency,
      horizon,
      reportType,
      riskProfile,
      customNotes,
      executiveSummary: customNotes ? `${aiSynthesis.executiveSummary} Nota del analista: ${customNotes}.` : aiSynthesis.executiveSummary,
      macroContextAndCatalysts: forecastData.llmAnalysis?.macroCatalysts || [
        'Entorno de tipos de interés y condiciones de liquidez global',
        'Desempeño sectorial y expectativas de resultados trimestrales',
        'Volatilidad implícita en opciones y derivados del activo',
      ],
      playbook,
      modelComparison: {
        winner: metrics.winner,
        percentageImprovement: metrics.percentageImprovement,
        llmMse: metrics.llm.mse,
        hqmmMse: metrics.hqmm.mse,
        llmRmse: metrics.llm.rmse,
        hqmmRmse: metrics.hqmm.rmse,
        llmMae: metrics.llm.mae,
        hqmmMae: metrics.hqmm.mae,
        llmMape: metrics.llm.mape,
        hqmmMape: metrics.hqmm.mape,
        llmDirAcc: metrics.llm.directionalAccuracy,
        hqmmDirAcc: metrics.hqmm.directionalAccuracy,
        reliabilityVerdict: aiSynthesis.modelReliabilityVerdict,
      },
      fractalSummary: {
        hurstExponent: fractal.hurstExponent,
        regime: fractal.regime,
        fractalDimension: fractal.fractalDimension,
        volatilityScaling: fractal.volatilityScalingExponent,
        implicationForTrading: fractalImplication,
      },
      quantumSummary: {
        bullishProbability: lastRegime.bullishProb,
        bearishProbability: lastRegime.bearishProb,
        transitionRisk: lastRegime.transitionProb,
        vonNeumannEntropy: lastRegime.vonNeumannEntropy,
        dominantPhase: lastRegime.dominantRegime,
        quantumVerdict,
      },
      turtleSummary,
      turtleMetrics: turtle,
      scenarios: {
        bullish: aiSynthesis.scenarioAnalysis.bullishScenario,
        baseCase: aiSynthesis.scenarioAnalysis.baseCase,
        bearish: aiSynthesis.scenarioAnalysis.bearishScenario,
      },
      recommendationThesis: `Dictamen consolidado para ${symbol} (${playbook.actionSignal}): Ejecutar bajo estrategia '${playbook.strategyType}', con objetivo TP1 en ${curSym}${playbook.takeProfit1} y stop loss en ${curSym}${playbook.stopLoss} ${currency} (R/B ${playbook.riskRewardRatio}). Convergencia Time-LLM y HQMM del ${aiSynthesis.agreementScore}%. Conclusión de las Tortugas: ${systemConclusions}`,
      combinedChartData: forecastData.combinedChartData,
      testWindow: forecastData.testWindow,
      futureWindow: forecastData.futureWindow,
      ensembleMetrics: metrics.ensemble,
    };

    res.json(report);
  } catch (err: any) {
    console.warn('Report generation endpoint error:', err?.message || err);
    res.status(500).json({ error: err.message || 'Error generating ticker report' });
  }
});

// Dedicated endpoint to scan multiple tickers in batch for Mi Cartera & Escáner de Índices
app.post('/api/stocks/scan-batch', async (req, res) => {
  try {
    const { symbols = [], range: rawRange = '6mo', horizon: rawHorizon = 14, testSize: rawTestSize = 10, forceRefresh = false } = req.body ?? {};
    if (!Array.isArray(symbols) || symbols.length === 0) {
      return res.status(400).json({ error: 'Debe proporcionar un array de tickers en el cuerpo de la petición' });
    }

    const range = sanitizeRange(rawRange, '6mo');
    const horizon = clampBoundedInt(rawHorizon, 1, 90, 14);
    const testSize = clampBoundedInt(rawTestSize, 1, 60, 10);

    const cleanSymbols = symbols
      .slice(0, 60)
      .map((s: any) => (typeof s === 'string' ? s.trim().toUpperCase() : ''))
      .filter((s: string) => s.length > 0 && s.length <= 20);

    // Process scans in parallel chunks of 10 to balance throughput and prevent rate limits
    const results: (ScannedTickerResult | null)[] = [];
    const CHUNK_SIZE = 10;

    for (let c = 0; c < cleanSymbols.length; c += CHUNK_SIZE) {
      if (c > 0) {
        await new Promise((resolve) => setImmediate(resolve));
      }
      const chunk = cleanSymbols.slice(c, c + CHUNK_SIZE);
      const chunkResults = await Promise.all(
        chunk.map(async (sym, symIdx): Promise<ScannedTickerResult | null> => {
          try {
            // Slight stagger between tickers when forceRefresh is requested to avoid burst rate-limiting from Yahoo
            if (symIdx > 0 && forceRefresh) {
              await new Promise((resolve) => setTimeout(resolve, symIdx * 60));
            }

            // 0. Check shared forecastCache using resolved alias + exact parameters
            const resolvedSym = SYMBOL_ALIASES[sym] || sym;
            const cacheKey = `${resolvedSym}_${range}_${horizon}_${testSize}`;
            const cachedByExactKey = forecastCache.get(cacheKey);
            const cachedEntry = !forceRefresh && cachedByExactKey && Date.now() - cachedByExactKey.timestamp < FORECAST_CACHE_TTL_MS
              ? cachedByExactKey
              : null;

            if (cachedEntry) {
              const fData = cachedEntry.data;
              const quote = fData.quote;
              const pb = fData.aiSynthesis?.operationalPlaybook;
              const curP = quote.currentPrice || quote.price || 1;
              const tp1Pct = pb?.takeProfit1 && curP > 0 ? Number((Math.abs((pb.takeProfit1 - curP) / curP) * 100).toFixed(2)) : 6.5;
              const slPct = pb?.stopLoss && curP > 0 ? Number((Math.abs((curP - pb.stopLoss) / curP) * 100).toFixed(2)) : 4.0;
              const qReg = fData.quantumRegimes?.[fData.quantumRegimes.length - 1];
              const turtle = fData.turtleMetrics || calculateTurtleMetrics(quote.history || [], 10000, 1.0, fData.fractal?.hurstExponent, fData.quantumRegimes);

              // Calculate exact RSI from cached history or quote to guarantee 100% coherence with Dashboard
              const cachedHistory = quote.history || fData.historical || [];
              const rsiHistory = cachedHistory.length >= 14 ? calculateRSI(cachedHistory.map((h: any) => h.close)) : [];
              const calculatedRsi = rsiHistory.length > 0 && typeof rsiHistory[rsiHistory.length - 1] === 'number'
                ? Number(rsiHistory[rsiHistory.length - 1]!.toFixed(1))
                : (typeof quote.rsi === 'number' ? Number(quote.rsi.toFixed(1)) : 50);

              const cachedOutlierMetrics = fData.outlierMetrics || computeOutlierHunterMetrics(
                cachedHistory,
                curP,
                fData.fractal?.hurstExponent || 0.5,
                fData.temporalVaeDiagnostics?.latestSurpriseIndex || fData.helmholtzDiagnostics?.latestSurpriseIndex || 1.0,
                10000,
                1.0,
                pb?.actionSignalType
              );

              return {
                symbol: sym,
                name: quote.name || sym,
                currency: quote.currency || 'USD',
                currentPrice: curP,
                change: quote.change || 0,
                changePercent: quote.changePercent || 0,
                rsi: calculatedRsi,
                winnerModel: (fData.metrics.winner === 'LLM' ? 'Time-LLM' : fData.metrics.winner === 'HQMM' ? 'Quantum HQMM' : (fData.metrics.winner === 'VAE' || fData.metrics.winner === 'HELMHOLTZ') ? 'VAE Temporal' : 'Empate') as any,
                llmMse: fData.metrics.llm?.mse || 0,
                hqmmMse: fData.metrics.hqmm?.mse || 0,
                vaeMse: fData.metrics.vae?.mse || fData.metrics.helmholtz?.mse || 0,
                helmholtzMse: fData.metrics.vae?.mse || fData.metrics.helmholtz?.mse || 0,
                asymmetricLoss: fData.metrics.llm?.asymmetricLoss || 0,
                garmanKlassVol: fData.garmanKlassVol,
                conformalMargin: fData.conformalMargin,
                msePctAdvantage: fData.metrics.percentageImprovement || 0,
                llmDirAcc: fData.metrics.llm?.directionalAccuracy || 50,
                hqmmDirAcc: fData.metrics.hqmm?.directionalAccuracy || 50,
                vaeDirAcc: fData.metrics.vae?.directionalAccuracy || fData.metrics.helmholtz?.directionalAccuracy || 50,
                helmholtzDirAcc: fData.metrics.vae?.directionalAccuracy || fData.metrics.helmholtz?.directionalAccuracy || 50,
                elboLoss: fData.temporalVaeDiagnostics?.averageElbo || fData.helmholtzDiagnostics?.averageFreeEnergy,
                freeEnergy: fData.temporalVaeDiagnostics?.averageElbo || fData.helmholtzDiagnostics?.averageFreeEnergy,
                latentRegime: fData.temporalVaeDiagnostics?.latentRegime || fData.helmholtzDiagnostics?.thermodynamicRegime,
                thermodynamicRegime: fData.temporalVaeDiagnostics?.latentRegime || fData.helmholtzDiagnostics?.thermodynamicRegime,
                hurstExponent: fData.fractal?.hurstExponent || 0.5,
                fractalDimension: fData.fractal?.fractalDimension || 1.4,
                fractalRegime: fData.fractal?.regime || 'Random Walk',
                recentPrices: (quote.history || []).map((h: any) => h.close).slice(-30),
                quantumDominantRegime: qReg?.dominantRegime || 'Bullish',
                bullishProb: qReg?.bullishProb || 0.5,
                bearishProb: qReg?.bearishProb || 0.5,
                vonNeumannEntropy: qReg?.vonNeumannEntropy || 0.5,
                hqmmR1: fData.futureWindow?.hqmmUpper?.[0] != null ? Number(fData.futureWindow.hqmmUpper[0].toFixed(2)) : Number((curP * 1.025).toFixed(2)),
                hqmmS1: fData.futureWindow?.hqmmLower?.[0] != null ? Number(fData.futureWindow.hqmmLower[0].toFixed(2)) : Number((curP * 0.975).toFixed(2)),
                actionSignal: pb?.actionSignal || 'MANTENER / NEUTRAL',
                actionSignalType: pb?.actionSignalType || 'neutral',
                confidenceScore: pb?.confidenceScore || 75,
                entryZone: pb?.entryZone || { min: curP * 0.98, max: curP * 1.02 },
                stopLoss: pb?.stopLoss || Number((curP * 0.96).toFixed(2)),
                stopLossPct: slPct,
                takeProfit1: pb?.takeProfit1 || Number((curP * 1.06).toFixed(2)),
                takeProfit1Pct: tp1Pct,
                takeProfit2: pb?.takeProfit2 || Number((curP * 1.10).toFixed(2)),
                riskRewardRatio: pb?.riskRewardRatio || '1 : 1.5',
                tpSlRatio: slPct > 0 ? Number((tp1Pct / slPct).toFixed(2)) : (tp1Pct > 0 ? Number(tp1Pct.toFixed(2)) : 0),
                strategyType: pb?.strategyType || 'Gestión de Rango / Esperar',
                positionSizing: pb?.positionSizing || '50-70% (Exposición Moderada)',
                tacticalScore: fData.tacticalScore ?? 50,
                tacticalScoreBreakdown: fData.tacticalScoreBreakdown,
                positionStatus: fData.backtestSimulation?.finalPositionStatus || 'Vendido',
                positionStatusSource: 'algorithmic_3mo',
                lastTradeDetail: fData.backtestSimulation?.lastTradeDetail || {
                  exitReason: 'Sin operaciones activas (En liquidez)',
                  isStillHolding: false,
                },
                isCalibrated: Boolean(fData.isCalibrated),
                calibrationSummary: fData.calibrationSummary,
                backtestSimulation: fData.backtestSimulation,
                tacticalWeights: fData.tacticalWeights,
                baselineSignal: fData.baselineSignal || pb?.actionSignal,
                turtleMetrics: turtle,
                turtleN: turtle.n,
                turtleNPct: turtle.nPct,
                turtleBreakout: turtle.breakoutS1Status !== 'INSIDE_CHANNEL' ? turtle.breakoutS1Status : turtle.breakoutS2Status,
                turtleHybridSignal: turtle.hybridSignal,
                turtleUnitShares: turtle.suggestedUnitShares,
                outlierMetrics: cachedOutlierMetrics,
                outlierStatus: cachedOutlierMetrics.outlierStatus,
                outlierKurtosis: cachedOutlierMetrics.kurtosis,
                outlierTailAlpha: cachedOutlierMetrics.tailAlpha,
                outlierSqueezePercentile: cachedOutlierMetrics.squeezePercentile,
                outlierConvexityRatio: cachedOutlierMetrics.convexityRatio,
                outlierTrailingStop: cachedOutlierMetrics.trailingStop2N,
                analyzedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
                lastUpdatedTime: quote.lastUpdated,
                regularMarketTime: quote.regularMarketTime,
                isMarketOpen: quote.isMarketOpen,
                marketState: quote.marketState,
                dataDelayNotice: quote.dataDelayNotice,
                dayHigh: quote.dayHigh,
                dayLow: quote.dayLow,
              };
            }

            const quote = await fetchYahooFinanceData(sym, range, Boolean(forceRefresh));
            const history = quote.history;
            if (!history || history.length < 15) return null;

          const prices = history.map((h) => h.close);
          const dates = history.map((h) => h.date);

          // 1. RSI (14)
          const rsiList = calculateRSI(prices);
          const rawRsi = rsiList[rsiList.length - 1];
          const rsi = typeof rawRsi === 'number' ? Number(rawRsi.toFixed(1)) : 50;

          // 2. Mandelbrot Fractal Metrics
          const fractal = computeHurstAndFractal(prices);

          // 3. Split holdout for empirical backtest (match /api/stocks/forecast testSize)
          const actualTestSize = Math.min(testSize, Math.max(5, prices.length - 15));
          const trainPrices = prices.slice(0, -actualTestSize);
          const testPrices = prices.slice(-actualTestSize);
          const trainDates = dates.slice(0, -actualTestSize);
          const testDates = dates.slice(-actualTestSize);

          // 4. HQMM Engine on train & full (matching /api/stocks/forecast 1:1)
          const trainFractal = computeHurstAndFractal(trainPrices);
          const hqmmTrainEngine = new HQMMEngine();
          const trainHQMM = hqmmTrainEngine.analyzeAndForecast(
            trainPrices,
            trainDates,
            actualTestSize,
            trainFractal.hurstExponent
          );
          const hqmmTestPreds = trainHQMM.futurePredictions;

          const hqmmFullEngine = new HQMMEngine();
          const fullHQMM = hqmmFullEngine.analyzeAndForecast(
            prices,
            dates,
            horizon,
            fractal.hurstExponent
          );
          const lastRegime = fullHQMM.filteredRegimes[fullHQMM.filteredRegimes.length - 1] || {
            dominantRegime: 'Bullish' as const,
            bullishProb: 0.58,
            bearishProb: 0.42,
            transitionProb: 0.12,
            vonNeumannEntropy: 0.45,
          };

          // 4.5. Temporal VAE on train & full with canonical Dashboard config (epochs: 45, seed: 42)
          const vaeEngine = new TemporalVaeEngine();
          const vaeOutput = vaeEngine.analyzeAndForecast(
            prices,
            dates,
            trainPrices,
            actualTestSize,
            horizon
          );
          const vaeTestPreds = vaeOutput.testPredictions;
          const vaeMetrics = calculateMetrics(testPrices, vaeTestPreds);
          const helmholtzOutput = vaeOutput;
          const helmholtzTestPreds = vaeTestPreds;
          const helmholtzMetrics = vaeMetrics;

          // 5. LLM backtest (identical deterministic holdout evaluator as /api/stocks/forecast)
          const llmTestPreds = computeDeterministicLlmHoldoutPredictions(
            trainPrices,
            actualTestSize,
            trainFractal.hurstExponent
          );

          // 6. Metrics & Winner (identical canonical evaluator as /api/stocks/forecast)
          const llmMetrics = calculateMetrics(testPrices, llmTestPreds);
          const hqmmMetrics = calculateMetrics(testPrices, hqmmTestPreds);

          const {
            winnerLabel: winner,
            pctImprovement: msePctAdvantage,
          } = determineWinningModel(llmMetrics, hqmmMetrics, vaeMetrics);

          // 7. Deterministic Quantitative Trading Playbook
          const currentPrice = quote.currentPrice || quote.price || prices[prices.length - 1];
          const modelFractalComp = compareModelFractals(
            trainPrices,
            testPrices,
            llmTestPreds,
            hqmmTestPreds,
            helmholtzTestPreds
          );

          const fullFractalPayload: FractalMetrics = {
            ...fractal,
            modelComparison: modelFractalComp,
          };

          // Generate autoregressive Time-LLM future predictions based on recent momentum & Hurst persistence
          let llmCur = currentPrice;
          const prev10Idx = Math.max(0, prices.length - 10);
          const span10 = Math.max(1, prices.length - 1 - prev10Idx);
          const recentSlope = (prices[prices.length - 1] - prices[prev10Idx]) / span10;

          const llmFuturePredictions: number[] = [];
          const llmFutureLower: number[] = [];
          const llmFutureUpper: number[] = [];
          for (let i = 0; i < horizon; i++) {
            const memoryScale = Math.pow(i + 1, Math.max(-0.4, Math.min(0.4, fractal.hurstExponent - 0.5)));
            llmCur += recentSlope * 0.8 * memoryScale + (Math.sin(i * 0.4) * 0.002 * llmCur);
            const fractalDiff = Math.pow(i + 1, fractal.hurstExponent) * (llmCur * 0.012);
            llmFuturePredictions.push(Number(llmCur.toFixed(2)));
            llmFutureLower.push(Number((llmCur - 1.96 * fractalDiff).toFixed(2)));
            llmFutureUpper.push(Number((llmCur + 1.96 * fractalDiff).toFixed(2)));
          }

          const scanWeights = normalizeTriEnsembleWeights(
            1 / Math.max(1e-4, llmMetrics.mse),
            1 / Math.max(1e-4, hqmmMetrics.mse),
            1 / Math.max(1e-4, vaeMetrics.mse),
            0.10,
            0.70
          );
          const scanWLLM = scanWeights.llm;
          const scanWHQMM = scanWeights.hqmm;
          const scanWVAE = scanWeights.vae;
          const scanEnsFuture = Array.from({ length: horizon }, (_, idx) => {
            const lv = llmFuturePredictions[idx] ?? currentPrice;
            const hv = fullHQMM.futurePredictions[idx] ?? currentPrice;
            const vv = helmholtzOutput.futurePredictions[idx] ?? currentPrice;
            return Number((scanWLLM * lv + scanWHQMM * hv + scanWVAE * vv).toFixed(2));
          });

          const synthInput = {
            symbol: sym,
            quote,
            lastClose: currentPrice,
            horizon,
            llmMetrics,
            hqmmMetrics,
            helmholtzMetrics,
            winner: (winner === 'Time-LLM' ? 'LLM' : winner === 'Quantum HQMM' ? 'HQMM' : winner === 'VAE Temporal' ? 'VAE' : 'Tie') as 'LLM' | 'HQMM' | 'VAE' | 'Tie',
            pctImprovement: msePctAdvantage,
            llmTestPredictions: llmTestPreds,
            hqmmTestPredictions: hqmmTestPreds,
            helmholtzTestPredictions: helmholtzTestPreds,
            testPrices,
            llmFuturePredictions,
            llmFutureLower,
            llmFutureUpper,
            hqmmFuturePredictions: fullHQMM.futurePredictions,
            hqmmFutureLower: fullHQMM.futureLower,
            hqmmFutureUpper: fullHQMM.futureUpper,
            helmholtzFuturePredictions: helmholtzOutput.futurePredictions,
            ensembleFuturePredictions: scanEnsFuture,
            ensembleWeights: { llm: scanWLLM, hqmm: scanWHQMM, vae: scanWVAE },
            fractal: fullFractalPayload,
            quantumRegimes: fullHQMM.filteredRegimes,
            turtleMetrics: calculateTurtleMetrics(quote.history || [], 10000, 1.0, fractal.hurstExponent, fullHQMM.filteredRegimes),
          };

          const turtleMetrics = synthInput.turtleMetrics;
          const outlierMetrics = computeOutlierHunterMetrics(
            quote.history || [],
            currentPrice,
            fractal.hurstExponent,
            helmholtzOutput.diagnostics.latestSurpriseIndex
          );

          // Mock forecastContext for recursive optimizer
          const forecastContextForOptimizer: ForecastResult = {
            symbol: sym,
            quote,
            historical: [],
            combinedChartData: [],
            testWindow: {
              dates: [],
              actuals: testPrices,
              llmPredictions: llmTestPreds,
              hqmmPredictions: hqmmTestPreds,
              vaePredictions: vaeTestPreds,
              helmholtzPredictions: helmholtzTestPreds,
            },
            futureWindow: {
              dates: [],
              llmPredictions: llmFuturePredictions,
              llmLower: llmFutureLower,
              llmUpper: llmFutureUpper,
              hqmmPredictions: fullHQMM.futurePredictions,
              hqmmLower: fullHQMM.futureLower,
              hqmmUpper: fullHQMM.futureUpper,
              vaePredictions: helmholtzOutput.futurePredictions,
              helmholtzPredictions: helmholtzOutput.futurePredictions,
              ensemblePredictions: scanEnsFuture,
            },
            metrics: {
              llm: llmMetrics,
              hqmm: hqmmMetrics,
              vae: vaeMetrics,
              helmholtz: helmholtzMetrics,
              ensembleWeightLLM: scanWLLM,
              ensembleWeightHQMM: scanWHQMM,
              ensembleWeightVAE: scanWVAE,
              mseDifference: hqmmMetrics.mse - llmMetrics.mse,
              winner: (winner === 'Time-LLM' ? 'LLM' : winner === 'Quantum HQMM' ? 'HQMM' : winner === 'VAE Temporal' ? 'VAE' : 'Tie') as 'LLM' | 'HQMM' | 'VAE' | 'Tie',
              percentageImprovement: msePctAdvantage,
            },
            quantumRegimes: fullHQMM.filteredRegimes,
            llmAnalysis: null as any,
            fractal: fullFractalPayload,
            aiSynthesis: null as any,
          };

          // Run Recursive Self-Improvement (Generations 1-5 for 3MO timeframe + Tactical Weights Calibration + Backtest Simulation)
          const optResult = runRecursiveSelfImprovement(quote, { maxMonths: 3 }, forecastContextForOptimizer);
          
          // Use the calibrated tactical playbook if generated, or fallback to deterministic synthesis
          const pb = optResult.calibratedTacticalPlaybook || buildDeterministicAISynthesis({
            ...synthInput,
            tacticalWeights: optResult.bestTacticalWeights,
          }).operationalPlaybook;

          let stopLossPct = currentPrice > 0 ? Number((Math.abs((currentPrice - pb.stopLoss) / currentPrice) * 100).toFixed(2)) : 0;
          let takeProfit1Pct = currentPrice > 0 ? Number((Math.abs((pb.takeProfit1 - currentPrice) / currentPrice) * 100).toFixed(2)) : 0;

          // Execute backtest with calibrated parameters to determine the TRUE algorithmic position status
          const finalSim = runSixMonthBacktest(quote, {
            maxMonths: 3,
            takeProfitPct: optResult.bestParameters.takeProfitPct,
            stopLossPct: optResult.bestParameters.stopLossPct,
            rsiOverboughtThreshold: optResult.bestParameters.rsiOverboughtThreshold,
            minHoldDays: optResult.bestParameters.minHoldDays,
          });

          let positionStatus: 'Comprado' | 'Vendido' = 'Vendido';
          let lastTradeDetail: BacktestLastTradeDetail = {
            exitReason: 'Sin operaciones activas (En liquidez)',
            isStillHolding: false,
          };

          if (finalSim.trades.length > 0) {
            const lastTrade = finalSim.trades[finalSim.trades.length - 1];
            const isStillHolding = lastTrade.exitReason === 'Fin de Periodo (Cierre)';
            positionStatus = isStillHolding ? 'Comprado' : 'Vendido';
            lastTradeDetail = {
              entryDate: lastTrade.entryDate,
              exitDate: isStillHolding ? undefined : lastTrade.exitDate,
              exitReason: isStillHolding ? 'Posición activa en cartera' : lastTrade.exitReason,
              exitPrice: isStillHolding ? undefined : lastTrade.exitPrice,
              entryPrice: lastTrade.entryPrice,
              pnlPercent: lastTrade.pnlPercent,
              isStillHolding,
            };
          } else {
            positionStatus = 'Vendido';
            lastTradeDetail = {
              exitReason: 'Sin operaciones activas (En liquidez)',
              isStillHolding: false,
            };
          }

          let finalActionSignal = pb.actionSignal;
          let finalActionSignalType = pb.actionSignalType;
          let finalStrategyType = pb.strategyType;
          let finalStopLoss = pb.stopLoss;
          let finalTakeProfit1 = pb.takeProfit1;
          let finalTakeProfit2 = pb.takeProfit2;

          // Consistency safeguard: If an asset is actively held in portfolio (Comprado) and the calibrated simulation
          // determines the trade is still healthy and actively held without hitting Stop Loss or model exit,
          // the operational stance is to hold (MANTENER / NEUTRAL) rather than prematurely signaling aggressive selling
          // unless there is high-confidence bearish regime collapse (confidence >= 65%).
          if (positionStatus === 'Comprado' && finalActionSignalType === 'bearish' && pb.confidenceScore < 65) {
            finalActionSignal = 'MANTENER / NEUTRAL';
            finalActionSignalType = 'neutral';
            finalStrategyType = 'Gestión de Rango / Esperar';
            const slDistFrac = stopLossPct > 0 ? stopLossPct / 100 : (optResult.bestParameters.stopLossPct / 100);
            const tp1DistFrac = takeProfit1Pct > 0 ? takeProfit1Pct / 100 : (optResult.bestParameters.takeProfitPct / 100);
            finalStopLoss = Number((currentPrice * (1 - slDistFrac)).toFixed(2));
            finalTakeProfit1 = Number((currentPrice * (1 + tp1DistFrac)).toFixed(2));
            finalTakeProfit2 = Number((currentPrice * (1 + tp1DistFrac * 1.5)).toFixed(2));
            stopLossPct = currentPrice > 0 ? Number((Math.abs((currentPrice - finalStopLoss) / currentPrice) * 100).toFixed(2)) : 0;
            takeProfit1Pct = currentPrice > 0 ? Number((Math.abs((finalTakeProfit1 - currentPrice) / currentPrice) * 100).toFixed(2)) : 0;
          }

          // Match finalizePlaybookAndScenarios safeguard: if ensemble projects > +1.2% upside, avoid bearish sell call
          const scanEnsFinal = scanEnsFuture[scanEnsFuture.length - 1];
          const scanEnsRet = typeof scanEnsFinal === 'number' && currentPrice > 0 ? ((scanEnsFinal - currentPrice) / currentPrice) * 100 : undefined;
          if (finalActionSignalType === 'bearish' && typeof scanEnsRet === 'number' && scanEnsRet > 1.2) {
            finalActionSignal = 'MANTENER / NEUTRAL';
            finalActionSignalType = 'neutral';
            finalStrategyType = 'Gestión de Rango / Esperar';
            finalStopLoss = Number((currentPrice * 0.96).toFixed(2));
            finalTakeProfit1 = Number((currentPrice * 1.06).toFixed(2));
            finalTakeProfit2 = Number((currentPrice * 1.09).toFixed(2));
            stopLossPct = 4;
            takeProfit1Pct = 6;
          }

          // Compute Forward-Looking Tactical Score (0 - 100) using canonical calculation
          const temporalVaeDiag = vaeOutput.diagnostics;
          const isHarmonic = temporalVaeDiag.latentRegime !== 'Shock Estocástico Fuera de Distribución';
          const tacticalScoreBreakdown = calculateCanonicalTacticalScore({
            actionSignalType: finalActionSignalType,
            takeProfit1Pct,
            stopLossPct,
            confidenceScore: pb.confidenceScore ?? 75,
            bullishProb: lastRegime.bullishProb,
            vonNeumannEntropy: lastRegime.vonNeumannEntropy,
            hurstExponent: fractal.hurstExponent,
            vaeLatentRegime: temporalVaeDiag.latentRegime,
            vaeSurpriseIndex: temporalVaeDiag.latestSurpriseIndex,
            isHarmonic,
          });
          const tacticalScore = tacticalScoreBreakdown.totalScore;
          const alignedOutlierMetrics = computeOutlierHunterMetrics(
            quote.history || [],
            currentPrice,
            fractal.hurstExponent,
            helmholtzOutput.diagnostics.latestSurpriseIndex,
            10000,
            1.0,
            finalActionSignalType
          );

          return {
            symbol: sym,
            name: quote.name || sym,
            currency: quote.currency || 'USD',
            currentPrice,
            change: quote.change || 0,
            changePercent: quote.changePercent || 0,
            rsi,
            winnerModel: winner,
            llmMse: llmMetrics.mse,
            hqmmMse: hqmmMetrics.mse,
            vaeMse: vaeMetrics.mse,
            helmholtzMse: vaeMetrics.mse,
            asymmetricLoss: llmMetrics.asymmetricLoss,
            garmanKlassVol: calculateGarmanKlassVolatility(quote.history || []),
            conformalMargin: calculateConformalQuantile(testPrices.map((act, i) => Math.abs(act - (llmTestPreds[i] || act)) / Math.max(1, act)), 0.90),
            msePctAdvantage,
            llmDirAcc: llmMetrics.directionalAccuracy,
            hqmmDirAcc: hqmmMetrics.directionalAccuracy,
            vaeDirAcc: vaeMetrics.directionalAccuracy,
            helmholtzDirAcc: vaeMetrics.directionalAccuracy,
            elboLoss: vaeOutput.diagnostics.averageElbo,
            freeEnergy: vaeOutput.diagnostics.averageElbo,
            latentRegime: vaeOutput.diagnostics.latentRegime,
            thermodynamicRegime: vaeOutput.diagnostics.latentRegime,
            hurstExponent: fractal.hurstExponent,
            fractalDimension: fractal.fractalDimension,
            fractalRegime: fractal.regime,
            recentPrices: prices.slice(-30),
            quantumDominantRegime: lastRegime.dominantRegime,
            bullishProb: lastRegime.bullishProb,
            bearishProb: lastRegime.bearishProb,
            vonNeumannEntropy: lastRegime.vonNeumannEntropy,
            hqmmR1: fullHQMM.futureUpper?.[0] != null ? Number(fullHQMM.futureUpper[0].toFixed(2)) : Number((currentPrice * 1.025).toFixed(2)),
            hqmmS1: fullHQMM.futureLower?.[0] != null ? Number(fullHQMM.futureLower[0].toFixed(2)) : Number((currentPrice * 0.975).toFixed(2)),
            actionSignal: finalActionSignal,
            actionSignalType: finalActionSignalType,
            confidenceScore: pb.confidenceScore,
            entryZone: pb.entryZone,
            stopLoss: finalStopLoss,
            stopLossPct,
            takeProfit1: finalTakeProfit1,
            takeProfit1Pct,
            takeProfit2: finalTakeProfit2,
            riskRewardRatio: pb.riskRewardRatio,
            tpSlRatio: stopLossPct > 0 ? Number((takeProfit1Pct / stopLossPct).toFixed(2)) : (takeProfit1Pct > 0 ? Number(takeProfit1Pct.toFixed(2)) : 0),
            strategyType: finalStrategyType,
            positionSizing: pb.positionSizing,

            // Forward-Looking Tactical Score (Comparador IA)
            tacticalScore,
            tacticalScoreBreakdown,

            // Position Status (Comprado / Vendido)
            positionStatus,
            positionStatusSource: 'algorithmic_3mo',
            lastTradeDetail,

            // Auto-Calibration & Tactical Simulation Results for 3MO
            isCalibrated: true,
            calibrationSummary: `Auto-calibrado (3MO): ${Math.round(optResult.bestTacticalWeights.weightTimeLLM * 100)}% LLM / ${Math.round(optResult.bestTacticalWeights.weightQuantumHQMM * 100)}% HQMM · Hurst x${optResult.bestTacticalWeights.weightFractalHurst.toFixed(2)} · TP +${optResult.bestParameters.takeProfitPct}% / SL -${optResult.bestParameters.stopLossPct}%`,
            backtestSimulation: {
              timeframe: '3MO',
              profitFactor: optResult.optimizedMetrics.profitFactor,
              winRate: optResult.optimizedMetrics.winRate,
              netProfitPercent: optResult.optimizedMetrics.netProfitPercent,
              maxDrawdownPercent: optResult.optimizedMetrics.maxDrawdownPercent,
              alphaPercent: optResult.optimizedMetrics.alphaPercent,
              totalTrades: optResult.optimizedMetrics.totalTrades,
              optimalTakeProfitPct: optResult.bestParameters.takeProfitPct,
              optimalStopLossPct: optResult.bestParameters.stopLossPct,
              finalPositionStatus: positionStatus,
              lastTradeDetail,
            },
            tacticalWeights: {
              weightTimeLLM: optResult.bestTacticalWeights.weightTimeLLM,
              weightQuantumHQMM: optResult.bestTacticalWeights.weightQuantumHQMM,
              weightTurtleSystem: optResult.bestTacticalWeights.weightTurtleSystem,
              weightFractalHurst: optResult.bestTacticalWeights.weightFractalHurst,
              weightTechnicalMomentum: optResult.bestTacticalWeights.weightTechnicalMomentum,
              entropyThreshold: optResult.bestTacticalWeights.entropyThreshold,
            },
            baselineSignal: optResult.baselineTacticalSignal,

            // Turtle Trading System Results
            turtleMetrics,
            turtleN: turtleMetrics.n,
            turtleNPct: turtleMetrics.nPct,
            turtleBreakout: turtleMetrics.breakoutS1Status !== 'INSIDE_CHANNEL' ? turtleMetrics.breakoutS1Status : turtleMetrics.breakoutS2Status,
            turtleHybridSignal: turtleMetrics.hybridSignal,
            turtleUnitShares: turtleMetrics.suggestedUnitShares,

            // Outlier Hunter Strategy & Convexity
            outlierMetrics: alignedOutlierMetrics,
            outlierStatus: alignedOutlierMetrics.outlierStatus,
            outlierKurtosis: alignedOutlierMetrics.kurtosis,
            outlierTailAlpha: alignedOutlierMetrics.tailAlpha,
            outlierSqueezePercentile: alignedOutlierMetrics.squeezePercentile,
            outlierConvexityRatio: alignedOutlierMetrics.convexityRatio,
            outlierTrailingStop: alignedOutlierMetrics.trailingStop2N,

            analyzedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
            lastUpdatedTime: quote.lastUpdated,
            regularMarketTime: quote.regularMarketTime,
            isMarketOpen: quote.isMarketOpen,
            marketState: quote.marketState,
            dataDelayNotice: quote.dataDelayNotice,
            dayHigh: quote.dayHigh,
            dayLow: quote.dayLow,
          };
        } catch (tickerErr: any) {
          const msg = tickerErr instanceof Error ? tickerErr.message : String(tickerErr);
          console.info(`[scan-batch] Skipping ticker ${sym}: ${msg}`);
          return null;
        }
      })
    );

    results.push(...chunkResults);
  }

  const validResults = results.filter((r): r is ScannedTickerResult => r !== null);
  res.json(validResults);
  } catch (err: any) {
    console.warn('Batch scan error:', err?.message || err);
    res.status(500).json({ error: err.message || 'Error executing batch scan' });
  }
});

// Cache for Gemini financial news sentiment analysis (10-minute TTL)
const newsSentimentCache = new Map<string, { timestamp: number; data: NewsSentimentAnalysis }>();
const NEWS_SENTIMENT_CACHE_TTL_MS = 10 * 60 * 1000;

interface YahooNewsSnippet {
  title: string;
  publisher: string;
  link: string;
  publishedAt: string;
}

async function queryYahooNewsOnce(queryStr: string): Promise<YahooNewsSnippet[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(queryStr)}&newsCount=6&quotesCount=0`;
    const response = await callWithTimeout(
      fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
      }),
      3000
    );
    if (!response.ok) return [];
    const data = (await response.json()) as any;
    const rawNews = Array.isArray(data?.news) ? data.news : [];
    return rawNews.slice(0, 6).map((item: any) => ({
      title: String(item.title || '').trim(),
      publisher: String(item.publisher || 'Yahoo Finance').trim(),
      link: String(item.link || '').trim(),
      publishedAt: item.providerPublishTime
        ? new Date(item.providerPublishTime * 1000).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
    })).filter((n: YahooNewsSnippet) => n.title.length > 0);
  } catch {
    return [];
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .trim();
}

async function queryYahooNewsRss(cleanSymbol: string): Promise<YahooNewsSnippet[]> {
  try {
    const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(cleanSymbol)}&region=US&lang=en-US`;
    const response = await callWithTimeout(
      fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
      }),
      3000
    );
    if (!response.ok) return [];
    const xml = await response.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const items: YahooNewsSnippet[] = [];

    for (const block of itemMatches.slice(0, 6)) {
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
      const pubMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
      if (!title) continue;
      const link = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
      const rawDate = pubMatch ? decodeXmlEntities(pubMatch[1]) : '';
      const parsedDate = rawDate ? new Date(rawDate) : new Date();
      const publishedAt = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString().split('T')[0]
        : parsedDate.toISOString().split('T')[0];

      items.push({
        title,
        publisher: 'Yahoo Finance RSS',
        link,
        publishedAt,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchYahooFinanceNews(cleanSymbol: string, companyName?: string): Promise<YahooNewsSnippet[]> {
  const [bySearch, byRss] = await Promise.all([
    queryYahooNewsOnce(cleanSymbol),
    queryYahooNewsRss(cleanSymbol),
  ]);

  const combined: YahooNewsSnippet[] = [];
  const seen = new Set<string>();
  const pushUnique = (list: YahooNewsSnippet[]) => {
    for (const item of list) {
      const key = item.title.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
    }
  };

  pushUnique(bySearch);
  pushUnique(byRss);

  if (combined.length < 3 && companyName && companyName.toUpperCase() !== cleanSymbol.toUpperCase()) {
    const shortName = companyName
      .replace(/\([^)]*\)/g, '')
      .replace(/,?\s*(S\.A\.|Inc\.|Corp\.|Corporation|S\.p\.A\.|N\.V\.|SE|PLC|AG|S\.A\.U\.)$/i, '')
      .trim();
    if (shortName.length >= 3) {
      const byName = await queryYahooNewsOnce(shortName);
      pushUnique(byName);
    }
  }
  return combined.slice(0, 6);
}

function normalizeSentiment(val: any): SentimentPolarity {
  const s = String(val || '').toLowerCase();
  if (s.includes('bull') || s.includes('alcist') || s.includes('positiv')) return 'Bullish';
  if (s.includes('bear') || s.includes('bajist') || s.includes('negativ')) return 'Bearish';
  return 'Neutral';
}

function normalizeTrendDirection(val: any): 'Mejora' | 'Deterioro' | 'Estable' {
  const s = String(val || '').toLowerCase();
  if (s.includes('mejor') || s.includes('improv') || s.includes('alza')) return 'Mejora';
  if (s.includes('deterior') || s.includes('empeor') || s.includes('baja')) return 'Deterioro';
  return 'Estable';
}

function extractJsonObject(rawText: string): any {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('La respuesta de Gemini no contiene un JSON válido.');
  }
}

const newsSentimentSchema = {
  type: Type.OBJECT,
  properties: {
    overallSentiment: {
      type: Type.STRING,
      enum: ['Bullish', 'Bearish', 'Neutral'],
    },
    sentimentScore: {
      type: Type.NUMBER,
      description: 'Integer score from -100 (extreme bearish) to +100 (extreme bullish), 0 is neutral',
    },
    confidenceScore: {
      type: Type.NUMBER,
      description: 'Confidence score from 0 to 100',
    },
    trendDirection: {
      type: Type.STRING,
      enum: ['Mejora', 'Deterioro', 'Estable'],
    },
    executiveSummary: { type: Type.STRING },
    keyDrivers: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    riskSignals: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    newsItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          source: { type: Type.STRING },
          publishedAt: { type: Type.STRING },
          sentiment: {
            type: Type.STRING,
            enum: ['Bullish', 'Bearish', 'Neutral'],
          },
          impactScore: { type: Type.NUMBER },
          summary: { type: Type.STRING },
          url: { type: Type.STRING },
        },
        required: ['headline', 'source', 'publishedAt', 'sentiment', 'impactScore', 'summary'],
      },
    },
  },
  required: [
    'overallSentiment',
    'sentimentScore',
    'confidenceScore',
    'trendDirection',
    'executiveSummary',
    'keyDrivers',
    'riskSignals',
    'newsItems',
  ],
};

// API: Analyze latest financial news & sentiment trend using Gemini API with Google Search grounding
app.post('/api/stocks/news-sentiment', async (req, res) => {
  try {
    const rawSymbol = String(req.body?.symbol || '').trim().toUpperCase();
    if (!rawSymbol) {
      return res.status(400).json({
        error: 'El parámetro "symbol" es obligatorio para analizar el sentimiento de noticias.',
      });
    }

    const cleanSymbol = SYMBOL_ALIASES[rawSymbol] || rawSymbol;
    const requestedName = String(req.body?.companyName || '').trim();
    const cachedQuoteName =
      memoryCache.get(`${cleanSymbol}_6mo`)?.data?.name ||
      memoryCache.get(`${cleanSymbol}_3mo`)?.data?.name ||
      memoryCache.get(`${cleanSymbol}_1y`)?.data?.name;
    const companyName =
      requestedName &&
      requestedName.toUpperCase() !== rawSymbol &&
      requestedName.toUpperCase() !== cleanSymbol
        ? requestedName
        : POPULAR_TICKERS[cleanSymbol]?.name || cachedQuoteName || cleanSymbol;
    const forceRefresh = Boolean(req.body?.forceRefresh);

    const cacheKey = `${cleanSymbol}`;
    const cached = newsSentimentCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.timestamp < NEWS_SENTIMENT_CACHE_TTL_MS) {
      return res.json(cached.data);
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'No se encontró la clave GEMINI_API_KEY en el servidor. Configúrala en Settings > Secrets para habilitar el análisis de noticias financieras.',
      });
    }

    const yahooNews = await fetchYahooFinanceNews(cleanSymbol, companyName);
    const yahooNewsContext = yahooNews.length > 0
      ? `\nTitulares recientes detectados en Yahoo Finance para referencia adicional:\n${yahooNews
          .map((n, i) => `${i + 1}. [${n.publishedAt}] ${n.title} (${n.publisher}) - ${n.link}`)
          .join('\n')}`
      : '';

    const todayStr = new Date().toISOString().split('T')[0];

    const baseInstructions = `Eres un analista cuantitativo institucional especializado en NLP financiero y sentimiento de mercado.
Fecha actual de referencia: ${todayStr}.
Activo a analizar: ${cleanSymbol} (${companyName}).
${yahooNewsContext}

INSTRUCCIONES:
1. Evalúa las noticias financieras, resultados trimestrales, revisiones de analistas, anuncios regulatorios o catalizadores macroeconómicos MÁS RECIENTES de ${cleanSymbol} (${companyName}).
2. Evalúa el sesgo del flujo informativo reciente y clasifica el sentimiento global exactamente como 'Bullish', 'Bearish' o 'Neutral'.
3. Calcula una puntuación cuantitativa 'sentimentScore' entre -100 (bajista extremo) y +100 (alcista extremo), donde entre -15 y +15 representa zona Neutral.
4. Determina 'trendDirection' ('Mejora', 'Deterioro' o 'Estable') comparando el tono de las noticias más recientes frente al consenso previo.
5. Devuelve entre 4 y 6 noticias concretas en 'newsItems' (con titular traducido o resumido en español claro, fuente, fecha YYYY-MM-DD, sentimiento 'Bullish'|'Bearish'|'Neutral', 'impactScore' entre -100 y +100, breve resumen de impacto en español y url si está disponible).
6. Redacta 'executiveSummary', 'keyDrivers' (máx 4 puntos) y 'riskSignals' (máx 4 puntos) ÍNTEGRAMENTE EN ESPAÑOL bursátil profesional.

Devuelve únicamente un objeto JSON válido con la estructura solicitada.`;

    // Candidate execution strategies:
    // 1) Google Search Grounding with gemini-4-hydrogen
    // 2) If Yahoo Finance live headlines exist, analyze them directly with fast structured JSON (gemini-3.1-flash-lite, then gemini-4-hydrogen)
    // 3) Google Search Grounding with gemini-3.1-flash-lite as secondary web search fallback
    const attempts: { model: string; useSearch: boolean; cooldownKey: string }[] = [
      { model: 'gemini-4-hydrogen', useSearch: true, cooldownKey: 'news:gemini-4-hydrogen:search' },
    ];
    if (yahooNews.length > 0) {
      attempts.push(
        { model: 'gemini-3.1-flash-lite', useSearch: false, cooldownKey: 'news:gemini-3.1-flash-lite:direct' },
        { model: 'gemini-4-hydrogen', useSearch: false, cooldownKey: 'news:gemini-4-hydrogen:direct' }
      );
    }
    attempts.push({
      model: 'gemini-3.1-flash-lite',
      useSearch: true,
      cooldownKey: 'news:gemini-3.1-flash-lite:search',
    });

    let response: any = null;
    let parsed: any = null;
    let modelUsed = 'gemini-4-hydrogen';
    let lastError: any = null;
    const attemptNotes: string[] = [];

    const runAttempt = async (attempt: { model: string; useSearch: boolean; cooldownKey: string }) => {
      const jsonFormatBlock = `\n\nFormato JSON exacto (sin texto adicional fuera del JSON):\n{\n  "overallSentiment": "Bullish" | "Bearish" | "Neutral",\n  "sentimentScore": number,\n  "confidenceScore": number,\n  "trendDirection": "Mejora" | "Deterioro" | "Estable",\n  "executiveSummary": string,\n  "keyDrivers": string[],\n  "riskSignals": string[],\n  "newsItems": [{ "headline": string, "source": string, "publishedAt": string, "sentiment": "Bullish" | "Bearish" | "Neutral", "impactScore": number, "summary": string, "url": string }]\n}`;

      const attemptPrompt = attempt.useSearch
        ? `Utiliza la herramienta de búsqueda web (Google Search) para localizar las noticias más recientes de ${cleanSymbol} (${companyName}).\n${baseInstructions}${jsonFormatBlock}`
        : `Analiza exclusivamente las noticias recientes verificadas de Yahoo Finance listadas arriba para ${cleanSymbol} (${companyName}).\n${baseInstructions}`;

      const baseConfig: Record<string, any> = {};
      if (attempt.model === 'gemini-4-hydrogen') {
        baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      if (attempt.useSearch) {
        // When using built-in googleSearch tool, request JSON via prompt instead of responseSchema to avoid 400 tool/schema conflicts
        baseConfig.tools = [{ googleSearch: {} }];
      } else {
        baseConfig.responseMimeType = 'application/json';
        baseConfig.responseSchema = newsSentimentSchema;
      }

      const resObj = await callWithTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents: attemptPrompt,
          config: baseConfig,
        }),
        15000
      );
      return {
        resObj,
        used: attempt.useSearch ? `${attempt.model} + Google Search` : `${attempt.model} (Yahoo Feed)`,
      };
    };

    const retried503Keys = new Set<string>();

    for (let pass = 0; pass < 2 && !parsed; pass++) {
      if (pass === 1) {
        if (retried503Keys.size === 0) break;
        await new Promise((resolve) => setTimeout(resolve, 800));
      }

      for (const attempt of attempts) {
        if (pass === 0 && !isModelAvailable(attempt.cooldownKey)) {
          attemptNotes.push(`${attempt.cooldownKey}:cooldown`);
          continue;
        }
        if (pass === 1 && !retried503Keys.has(attempt.cooldownKey)) {
          continue;
        }

        try {
          const out = await runAttempt(attempt);
          if (out?.resObj?.text) {
            const candidateParsed = extractJsonObject(out.resObj.text);
            if (candidateParsed && typeof candidateParsed === 'object') {
              response = out.resObj;
              parsed = candidateParsed;
              modelUsed = out.used;
              break;
            }
          }
          attemptNotes.push(`${attempt.cooldownKey}:empty`);
        } catch (err: any) {
          lastError = err;
          const errStr = err?.message || String(err);
          const status = err?.status;
          attemptNotes.push(`${attempt.cooldownKey}:${status || errStr.slice(0, 45)}`);

          if (status === 403 || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
            (err as any).rawHeadlines = yahooNews;
            throw err;
          }

          if (status === 429 || errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED')) {
            const retryMs = parseRetryDelayMs(errStr);
            markModelCooldown(attempt.cooldownKey, Math.max(retryMs, 45000));
            console.info(`[Gemini News Sentiment] ${attempt.cooldownKey} 429 (cooldown ${Math.round(Math.max(retryMs, 45000) / 1000)}s).`);
            continue;
          }

          if (status === 404 || errStr.includes('404') || errStr.includes('NOT_FOUND')) {
            markModelCooldown(attempt.cooldownKey, 60 * 60 * 1000);
            console.info(`[Gemini News Sentiment] ${attempt.cooldownKey} 404.`);
            continue;
          }

          if (status === 503 || errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE')) {
            if (retried503Keys.size === 0) {
              retried503Keys.add(attempt.cooldownKey);
            }
            markModelCooldown(attempt.cooldownKey, 8000);
            console.info(`[Gemini News Sentiment] ${attempt.cooldownKey} 503 high demand.`);
            continue;
          }

          if (errStr.includes('Timeout after')) {
            markModelCooldown(attempt.cooldownKey, 25000);
            console.info(`[Gemini News Sentiment] ${attempt.cooldownKey} timeout (cooldown 25s).`);
            continue;
          }

          console.info(`[Gemini News Sentiment] ${attempt.cooldownKey} notice:`, errStr.slice(0, 120));
        }
      }
    }

    if (!response || !parsed || typeof parsed !== 'object') {
      const diagSummary = attemptNotes.join(' | ');
      if (lastError) {
        (lastError as any).attemptNotes = diagSummary;
        (lastError as any).rawHeadlines = yahooNews;
        throw lastError;
      }
      console.info(`[Gemini News Sentiment] All attempts skipped/unavailable: ${diagSummary}`);
      return res.status(503).json({
        error: 'Los modelos de Gemini están temporalmente saturados o en límite de cuota. Espera unos segundos y pulsa Reintentar.',
        rawHeadlines: yahooNews,
        diagnostics: diagSummary,
      });
    }

    // Extract Google Search grounding sources
    const groundingSources: NewsSentimentSource[] = [];
    const seenUris = new Set<string>();
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (Array.isArray(chunks)) {
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title || uri;
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          groundingSources.push({ title: String(title), uri: String(uri) });
        }
      }
    }
    for (const yItem of yahooNews) {
      if (yItem.link && !seenUris.has(yItem.link)) {
        seenUris.add(yItem.link);
        groundingSources.push({
          title: `${yItem.publisher}: ${yItem.title}`,
          uri: yItem.link,
        });
      }
    }

    const rawScore = Number(parsed.sentimentScore);
    const sentimentScore = Number.isFinite(rawScore)
      ? Math.max(-100, Math.min(100, Math.round(rawScore)))
      : 0;

    let overallSentiment = normalizeSentiment(parsed.overallSentiment);
    if (!parsed.overallSentiment) {
      overallSentiment = sentimentScore > 15 ? 'Bullish' : sentimentScore < -15 ? 'Bearish' : 'Neutral';
    }

    const rawConf = Number(parsed.confidenceScore);
    const confidenceScore = Number.isFinite(rawConf)
      ? Math.max(0, Math.min(100, Math.round(rawConf)))
      : 75;

    const newsItems: NewsSentimentItem[] = Array.isArray(parsed.newsItems)
      ? parsed.newsItems.slice(0, 8).map((item: any) => {
          const itemScore = Number(item?.impactScore);
          return {
            headline: String(item?.headline || 'Titular financiero reciente'),
            source: String(item?.source || 'Fuente de mercado'),
            publishedAt: String(item?.publishedAt || todayStr),
            sentiment: normalizeSentiment(item?.sentiment),
            impactScore: Number.isFinite(itemScore) ? Math.max(-100, Math.min(100, Math.round(itemScore))) : 0,
            summary: String(item?.summary || ''),
            url: item?.url && String(item.url).startsWith('http') ? String(item.url) : undefined,
          };
        })
      : [];

    const payload: NewsSentimentAnalysis = {
      symbol: cleanSymbol,
      companyName,
      analyzedAt: new Date().toISOString(),
      overallSentiment,
      sentimentScore,
      confidenceScore,
      trendDirection: normalizeTrendDirection(parsed.trendDirection),
      executiveSummary: String(parsed.executiveSummary || 'Análisis de flujo de noticias completado.'),
      keyDrivers: Array.isArray(parsed.keyDrivers) ? parsed.keyDrivers.map(String).slice(0, 5) : [],
      riskSignals: Array.isArray(parsed.riskSignals) ? parsed.riskSignals.map(String).slice(0, 5) : [],
      newsItems,
      groundingSources: groundingSources.slice(0, 10),
      modelUsed,
    };

    setBoundedMap(newsSentimentCache, cacheKey, { timestamp: Date.now(), data: payload }, 150);
    return res.json(payload);
  } catch (err: any) {
    const errStr = err?.message || String(err);
    const status = err?.status;
    const diagSummary = err?.attemptNotes || '';
    const diagSuffix = diagSummary ? ` [${diagSummary}]` : '';
    const rawHeadlines = Array.isArray(err?.rawHeadlines) ? err.rawHeadlines : [];

    if (status === 403 || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
      console.info('[Gemini News Sentiment] Auth/Permission error (403).');
      return res.status(403).json({
        error: 'Clave GEMINI_API_KEY inválida o sin permisos.',
        rawHeadlines,
      });
    }
    if (status === 429 || errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED')) {
      console.info('[Gemini News Sentiment] Quota exhausted across available models (429).' + diagSuffix);
      return res.status(429).json({
        error: 'Límite de cuota de Gemini API alcanzado. Espera unos instantes y vuelve a intentarlo.',
        rawHeadlines,
      });
    }
    if (status === 404 || errStr.includes('NOT_FOUND')) {
      console.info('[Gemini News Sentiment] Model not found (404).' + diagSuffix);
      return res.status(404).json({
        error: 'Modelo Gemini no disponible temporalmente. Intenta nuevamente.',
        rawHeadlines,
      });
    }

    if (status === 503 || errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE')) {
      console.info('[Gemini News Sentiment] Temporary high demand across models (503).' + diagSuffix);
      return res.status(503).json({
        error: 'Los modelos de Gemini están experimentando un pico temporal de demanda. Espera unos segundos y pulsa Reintentar.',
        rawHeadlines,
      });
    }

    console.info('[Gemini News Sentiment] Request notice:', errStr.slice(0, 160) + diagSuffix);
    return res.status(500).json({
      error: 'No se pudo completar el análisis de noticias financieras con Gemini.',
      rawHeadlines,
    });
  }
});
}
