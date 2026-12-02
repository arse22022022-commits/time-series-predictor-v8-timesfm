import { ForecastResult, TickerAIReport, ReportType, ReportRiskProfile, TickerAITurtleSummary } from '../types';
import { translateListToFinancialSpanish } from './financialSpanish';
import { calculateTurtleMetrics } from './turtleEngine';

export function compileLocalTickerReport(
  forecast: ForecastResult,
  options: {
    reportType: ReportType;
    riskProfile: ReportRiskProfile;
    customNotes?: string;
  }
): TickerAIReport {
  const { symbol, quote, metrics, fractal, quantumRegimes, aiSynthesis, llmAnalysis } = forecast;
  const horizon = forecast.futureWindow?.dates?.length || 14;

  const currentPrice = quote.currentPrice || quote.price || 100;
  const currency = quote.currency || 'USD';
  const curSym = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  // Last quantum regime point
  const lastRegime = quantumRegimes[quantumRegimes.length - 1] || {
    bullishProb: 0.5,
    bearishProb: 0.5,
    transitionProb: 0.2,
    vonNeumannEntropy: 0.5,
    dominantRegime: 'Bullish',
  };

  // Adjust playbook for risk profile first so Turtle & Thesis share identical stance
  const basePlaybook = {
    ...aiSynthesis.operationalPlaybook,
    invalidationCriteria: [...(aiSynthesis.operationalPlaybook.invalidationCriteria || [])],
  };
  if (options.riskProfile === 'conservador') {
    basePlaybook.stopLoss = Number(
      (currentPrice * (basePlaybook.actionSignalType === 'bearish' ? 1.015 : 0.985)).toFixed(2)
    );
    basePlaybook.positionSizing = '25-30% (Exposición Táctica Reducida)';
    basePlaybook.sizingReason = 'Perfil Conservador: Stop loss ajustado al 1.5% del precio y exposición reducida para mitigación de drawdown.';
  } else if (options.riskProfile === 'agresivo') {
    basePlaybook.positionSizing = '100% (Posición Estándar)';
    basePlaybook.takeProfit2 = Number(
      (basePlaybook.takeProfit2 * (basePlaybook.actionSignalType === 'bearish' ? 0.975 : 1.025)).toFixed(2)
    );
    basePlaybook.sizingReason = 'Perfil Agresivo: Sizing completo al 100% con búsqueda de maximización en Take Profit 2 extendido.';
  }
  const adjRiskDist = Math.abs(currentPrice - basePlaybook.stopLoss);
  const adjRewardDist = Math.abs(basePlaybook.takeProfit1 - currentPrice);
  if (adjRiskDist > 0 && adjRewardDist > 0) {
    basePlaybook.riskRewardRatio = `1 : ${(adjRewardDist / adjRiskDist).toFixed(1)}`;
  }

  // Turtle Metrics calculation (Dennis & Eckhardt rules: Wilder ATR-20 N, Donchian 20/55)
  const riskPct = options.riskProfile === 'conservador' ? 0.75 : options.riskProfile === 'agresivo' ? 1.5 : 1.0;
  const turtle = forecast.turtleMetrics || calculateTurtleMetrics(
    quote?.history || [],
    10000,
    riskPct,
    fractal?.hurstExponent,
    quantumRegimes
  );

  const isBearishTurtle = turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA' ||
    turtle.breakoutS1Status === 'SHORT_BREAKOUT' ||
    turtle.breakoutS2Status === 'SHORT_BREAKOUT' ||
    basePlaybook.actionSignalType === 'bearish';

  const activeTurtleStop2N = isBearishTurtle ? turtle.initialStopLossShort : turtle.initialStopLossLong;
  const activeStopDist = currentPrice > 0
    ? Number((((activeTurtleStop2N - currentPrice) / currentPrice) * 100).toFixed(2))
    : (isBearishTurtle ? 2.0 : -2.0);

  // Elaborate Turtle conclusions and tactical guidance
  let systemConclusions = '';
  let tacticalAction = 'EN_RANGO_ESPERA';

  if (turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA') {
    tacticalAction = 'COMPRAR_1_UNIDAD';
    systemConclusions = `Ruptura alcista confirmada en Sistema de las Tortugas (Canal Donchian S1/S2 superado en ${curSym}${turtle.donchian20High.toFixed(2)}). Respaldada por persistencia fractal de Hurst (H=${(turtle.fractalFilter?.hurstExponent ?? fractal.hurstExponent).toFixed(3)}) y alineación cuántica HQMM. Conclusión: Abrir 1 Unidad (${turtle.suggestedUnitShares} acciones) con Stop Loss estricto a 2N (${curSym}${turtle.initialStopLossLong.toFixed(2)} / ${activeStopDist}%).`;
  } else if (turtle.hybridSignal === 'VENTA_RUPTURA_VALIDADA') {
    tacticalAction = 'VENTA_RUPTURA_VALIDADA';
    systemConclusions = `Ruptura bajista confirmada en Sistema de las Tortugas (pérdida de soporte Donchian en ${curSym}${turtle.donchian20Low.toFixed(2)}). Persistencia fractal y presión de fase bajista. Conclusión: Cierre preventivo de posiciones largas o cobertura táctica con Stop a 2N (${curSym}${turtle.initialStopLossShort.toFixed(2)} / +${Math.abs(activeStopDist)}%).`;
  } else if (turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO') {
    tacticalAction = 'FILTRAR_RUIDO';
    systemConclusions = `Filtro de ruido activo: Ruptura nominal del canal Donchian detectada, pero el régimen de Hurst (H=${(turtle.fractalFilter?.hurstExponent ?? fractal.hurstExponent).toFixed(3)}) denota paseo aleatorio o antipersistencia, y/o entropía cuántica incoherente. Conclusión: Alta probabilidad de trampa de mercado (whipsaw); ABSTENERSE de perseguir la ruptura hasta alineación fractal persistente.`;
  } else {
    tacticalAction = 'EN_RANGO_ESPERA';
    systemConclusions = `El activo oscila dentro del Canal Donchian (Rango S1: ${curSym}${turtle.donchian20Low.toFixed(2)} - ${curSym}${turtle.donchian20High.toFixed(2)}). Volatilidad N (Wilder ATR-20) calibrada en ${curSym}${turtle.n.toFixed(2)} (${turtle.nPct.toFixed(1)}%). Conclusión: Mantener paciencia táctica; esperar ruptura del canal S1 (20d) o S2 (55d) con sizing preparado de ${turtle.suggestedUnitShares} acciones por Unidad de riesgo (${riskPct}% capital).`;
  }

  const pyramidingGuide = isBearishTurtle
    ? `Regla de piramidación en corto de las Tortugas: Si la cotización desciende a favor de la cobertura, agregar 1 Unidad adicional (+${turtle.suggestedUnitShares} acciones) cada -0.5N (-${curSym}${(turtle.n * 0.5).toFixed(2)}), hasta un tope máximo de 4 Unidades, descendiendo el stop loss conjunto a +2N sobre el último nivel de adición.`
    : `Regla de piramidación de las Tortugas: Si la cotización avanza a favor de la posición, agregar 1 Unidad adicional (+${turtle.suggestedUnitShares} acciones) cada +0.5N (+${curSym}${(turtle.n * 0.5).toFixed(2)}), hasta un tope máximo de 4 Unidades en cartera, desplazando el stop loss conjunto a 2N por debajo del último nivel de adición.`;

  const turtleSummary: TickerAITurtleSummary = {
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
    stopLoss2N: activeTurtleStop2N,
    stopLossDistancePct: activeStopDist,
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

  // Fractal trading implication
  let fractalImplication = 'Estructura de paseo aleatorio (movimiento browniano clásico).';
  if (fractal.hurstExponent > 0.52) {
    fractalImplication = `Comportamiento persistente (H=${fractal.hurstExponent.toFixed(3)}): la serie temporal muestra inercia de tendencia y memoria de largo alcance.`;
  } else if (fractal.hurstExponent < 0.48) {
    fractalImplication = `Comportamiento antipersistente (H=${fractal.hurstExponent.toFixed(3)}): oscilación cíclica con fuerte propensión a revertir a la media.`;
  }

  // Quantum verdict (vonNeumannEntropy is strictly in bits [0, log2(3)])
  let quantumVerdict = 'Superposición estocástica moderada.';
  const entropyBits = lastRegime.vonNeumannEntropy;
  const entropyNorm = Math.min(1, Math.max(0, entropyBits / Math.log2(3)));

  if (entropyNorm < 0.65) {
    quantumVerdict = `Baja entropía de Von Neumann (${entropyBits.toFixed(2)} bits / ${(entropyNorm * 100).toFixed(0)}%): alta coherencia de fase y dirección estable.`;
  } else if (entropyNorm >= 0.85) {
    quantumVerdict = `Alta decoherencia cuántica (${entropyBits.toFixed(2)} bits / ${(entropyNorm * 100).toFixed(0)}%): régimen de alta superposición (umbral crítico: 0.85 normalizado ≡ 1.35 bits).`;
  }

  const now = new Date();
  const formattedDate = `${now.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} ${now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;

  const randomId = Math.random().toString(36).substring(2, 6).toUpperCase();
  const reportId = `QTS-${symbol}-${randomId}`;

  return {
    id: reportId,
    generatedAt: formattedDate,
    symbol,
    companyName: quote.name || symbol,
    currentPrice,
    currency,
    horizon,
    reportType: options.reportType,
    riskProfile: options.riskProfile,
    customNotes: options.customNotes,

    executiveSummary: aiSynthesis.executiveSummary,
    macroContextAndCatalysts: translateListToFinancialSpanish(llmAnalysis.macroCatalysts || [
      'Entorno de tipos de interés y condiciones de liquidez monetaria',
      'Desempeño sectorial y expectativas de resultados trimestrales',
      'Volatilidad implícita en derivados financieros del activo',
    ]),

    playbook: basePlaybook,

    modelComparison: {
      winner: metrics.winner,
      percentageImprovement: metrics.percentageImprovement,
      llmMse: metrics.llm.mse,
      hqmmMse: metrics.hqmm.mse,
      helmholtzMse: metrics.helmholtz?.mse,
      llmRmse: metrics.llm.rmse,
      hqmmRmse: metrics.hqmm.rmse,
      helmholtzRmse: metrics.helmholtz?.rmse,
      llmMae: metrics.llm.mae,
      hqmmMae: metrics.hqmm.mae,
      helmholtzMae: metrics.helmholtz?.mae,
      llmMape: metrics.llm.mape,
      hqmmMape: metrics.hqmm.mape,
      helmholtzMape: metrics.helmholtz?.mape,
      llmDirAcc: metrics.llm.directionalAccuracy,
      hqmmDirAcc: metrics.hqmm.directionalAccuracy,
      helmholtzDirAcc: metrics.helmholtz?.directionalAccuracy,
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

    // Turtle Trading System conclusions & metrics integration
    turtleSummary,
    turtleMetrics: turtle,

    scenarios: {
      bullish: aiSynthesis.scenarioAnalysis.bullishScenario,
      baseCase: aiSynthesis.scenarioAnalysis.baseCase,
      bearish: aiSynthesis.scenarioAnalysis.bearishScenario,
    },

    recommendationThesis: `Dictamen consolidado: Se aconseja ejecutar la operativa bajo la estrategia '${basePlaybook.strategyType}', respetando estrictamente el stop loss en ${curSym}${basePlaybook.stopLoss} ${currency}. La convergencia de Time-LLM y HQMM ofrece un grado de consenso del ${aiSynthesis.agreementScore}%. Conclusión de las Tortugas: ${systemConclusions}`,

    // Extended quantitative data for institutional vector charts and holdout analysis
    combinedChartData: forecast.combinedChartData,
    testWindow: forecast.testWindow,
    futureWindow: forecast.futureWindow,
    ensembleMetrics: metrics.ensemble,
    ensembleWeights: {
      llm: metrics.ensembleWeightLLM ?? 0.65,
      hqmm: metrics.ensembleWeightHQMM ?? 0.35,
    },
    aiSynthesisFull: aiSynthesis,
  };
}
