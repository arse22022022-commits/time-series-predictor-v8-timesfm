/**
 * Utility to ensure financial texts and analysis from Time-LLM are presented in fluent Spanish.
 * It translates known patterns, phrases, and technical terminology if an external model outputs English.
 */

const PHRASE_DICTIONARY: [RegExp, string][] = [
  // Full sentence patterns
  [/demonstrates persistent fractal characteristics with a mean-reverting bias following recent profit-taking/gi, 'demuestra características fractales persistentes con un sesgo de reversión a la media tras la reciente toma de beneficios'],
  [/We expect a short-term consolidation phase before the stock attempts to re-engage with its medium-term upward trajectory/gi, 'Se anticipa una fase de consolidación a corto plazo antes de que la cotización intente retomar su trayectoria alcista de medio plazo'],
  [/The Hurst Exponent of ([\d.]+) indicates strong persistence, implying that the recent downward momentum from ([\d.]+) is likely to exhibit ['"]memory['"] in the near term/gi, 'El exponente de Hurst de $1 indica una persistencia sólida, lo que implica que el impulso correctivo reciente desde $2 tenderá a exhibir "memoria" a corto plazo'],
  [/The fractal diffusion rate \(([\d.]+)\) indicates slightly higher tail risk than standard Brownian models, requiring a wider stop-loss positioning to avoid noise-induced liquidation/gi, 'La tasa de difusión fractal ($1) indica un riesgo de cola ligeramente superior al de los modelos brownianos estándar, lo que exige un posicionamiento de stop-loss más holgado para evitar liquidaciones por ruido de mercado'],
  [/\bThe Hurst Exponent of ([\d.]+)\b/gi, 'El exponente de Hurst de $1'],
  [/\bThe fractal diffusion rate \(([\d.]+)\)\b/gi, 'La tasa de difusión fractal ($1)'],
  [/\bThe fractal diffusion rate\b/gi, 'La tasa de difusión fractal'],
  [/\bThe Hurst Exponent\b/gi, 'El exponente de Hurst'],
  [/indicates strong persistence, implying that the recent downward momentum from ([\d.]+) is likely to exhibit ['"]memory['"] in the near term/gi, 'indica una persistencia sólida, lo que implica que el impulso correctivo reciente desde $1 tenderá a exhibir "memoria" a corto plazo'],
  [/However, the slowing of velocity suggests a local bottoming process/gi, 'Sin embargo, la desaceleración de la velocidad sugiere un proceso de formación de suelo local'],
  [/Autoregressive components suggest a pivot between ([\d.]+) and ([\d.]+), followed by a slow drift upwards, underpinned by the structural fractal dimension/gi, 'Los componentes autoregresivos sugieren un pivote entre $1 y $2, seguido de una recuperación gradual respaldada por la dimensión fractal estructural'],
  [/Volatility is currently expanding as the stock moves away from the ([\d.]+) resistance ceiling/gi, 'La volatilidad se encuentra en expansión mientras el activo se distancia del techo de resistencia de $1'],
  [/indicates slightly higher tail risk than standard Brownian models, requiring a wider stop-loss positioning to avoid noise-induced liquidation/gi, 'indica un riesgo de cola ligeramente superior al de los modelos brownianos estándar, lo que exige un posicionamiento de stop-loss más holgado para evitar liquidaciones por ruido de mercado'],
  
  // Catalysts
  [/Luxury goods demand cycles in European markets/gi, 'Ciclos de demanda de bienes de consumo de alta gama en mercados europeos'],
  [/Currency exposure to USD\/EUR volatility/gi, 'Exposición cambiaria a la volatilidad del cruce USD/EUR'],
  [/Consumer sentiment shifts in the fragrance sector/gi, 'Evolución de la confianza del consumidor en el sector de fragancias y belleza'],
  [/Interest rate and monetary policy expectations/gi, 'Expectativas de política monetaria y tipos de interés'],
  [/Quarterly earnings and margin expansion/gi, 'Resultados trimestrales y evolución de márgenes operativos'],
  [/Supply chain and raw material costs/gi, 'Costes de materias primas y cadena de suministro'],
  [/Broad market index correlation and liquidity/gi, 'Correlación con índices globales y liquidez de mercado'],
  
  // Common grammatical and structural patterns
  [/\bThe Hurst Exponent of ([\d.]+) indicates\b/gi, 'El exponente de Hurst de $1 indica'],
  [/\bThe Hurst Exponent indicates\b/gi, 'El exponente de Hurst indica'],
  [/\bThe fractal diffusion rate \(([\d.]+)\) indicates\b/gi, 'La tasa de difusión fractal ($1) indica'],
  [/\bThe fractal diffusion rate indicates\b/gi, 'La tasa de difusión fractal indica'],
  [/\bWe expect\b/gi, 'Se proyecta'],
  [/\bWe anticipate\b/gi, 'Se anticipa'],
  [/\bis likely to\b/gi, 'es probable que'],
  [/\bshort-term consolidation\b/gi, 'consolidación a corto plazo'],
  [/\bmedium-term upward trajectory\b/gi, 'trayectoria alcista de medio plazo'],
  [/\bmedium-term downward trajectory\b/gi, 'trayectoria bajista de medio plazo'],
  [/\blocal bottoming process\b/gi, 'proceso de formación de suelo local'],
  [/\blocal topping process\b/gi, 'proceso de formación de techo local'],
  [/\bprofit-taking\b/gi, 'toma de beneficios'],
  [/\bmean-reverting bias\b/gi, 'sesgo de reversión a la media'],
  [/\bstrong persistence\b/gi, 'persistencia sólida'],
  [/\bdownward momentum\b/gi, 'impulso bajista'],
  [/\bupward momentum\b/gi, 'impulso alcista'],
  [/\bunderpinned by\b/gi, 'respaldado por'],
  [/\bresistance ceiling\b/gi, 'techo de resistencia'],
  [/\bsupport floor\b/gi, 'suelo de soporte'],
  [/\btail risk\b/gi, 'riesgo de cola'],
  [/\bstandard Brownian models\b/gi, 'modelos brownianos estándar'],
  [/\bstop-loss positioning\b/gi, 'posicionamiento de stop-loss'],
  [/\bnoise-induced liquidation\b/gi, 'liquidación por ruido de mercado'],
  [/\bvolatility is expanding\b/gi, 'la volatilidad está en expansión'],
  [/\bvolatility is compressing\b/gi, 'la volatilidad está comprimiéndose'],
  [/\bAutoregressive components suggest\b/gi, 'Los componentes autoregresivos sugieren'],
  [/\bdemand cycles\b/gi, 'ciclos de demanda'],
  [/\bcurrency exposure\b/gi, 'exposición cambiaria'],
  [/\bconsumer sentiment\b/gi, 'confianza del consumidor'],
  [/\binterest rates\b/gi, 'tipos de interés'],
  [/\bearnings report\b/gi, 'informe de resultados'],
  [/\bmarket cap\b/gi, 'capitalización bursátil'],
  [/\btrading volume\b/gi, 'volumen de negociación'],
  [/\bbreakout\b/gi, 'ruptura'],
  [/\bpullback\b/gi, 'retroceso correctivo'],
  [/\bbearish regime\b/gi, 'régimen bajista'],
  [/\bbullish regime\b/gi, 'régimen alcista'],
];

/**
 * Checks if a string contains common English indicators
 */
export function isLikelyEnglish(text: string): boolean {
  if (!text) return false;
  const englishTokens = [
    ' the ', ' is ', ' of ', ' to ', ' and ', ' with ', ' that ', ' for ', ' we expect ',
    ' demonstrates ', ' indicates ', ' suggests ', ' likely ', ' however ', ' volatility ',
    ' market ', ' goods ', ' demand '
  ];
  const lower = ` ${text.toLowerCase()} `;
  return englishTokens.some(token => lower.includes(token));
}

/**
 * Translates and normalizes time-series and financial text to Spanish
 */
export function translateToFinancialSpanish(text: string): string {
  if (!text || typeof text !== 'string') return text;
  
  // If not English, return as-is
  if (!isLikelyEnglish(text)) {
    return text;
  }

  let translated = text;
  for (const [pattern, replacement] of PHRASE_DICTIONARY) {
    translated = translated.replace(pattern, replacement);
  }

  // Common cleanup replacements
  translated = translated
    .replace(/\bshows\b/gi, 'muestra')
    .replace(/\bdisplays\b/gi, 'exhibe')
    .replace(/\bstrong\b/gi, 'fuerte')
    .replace(/\bweak\b/gi, 'débil')
    .replace(/\bhigh\b/gi, 'alto')
    .replace(/\blow\b/gi, 'bajo')
    .replace(/\bboth\b/gi, 'ambos')
    .replace(/\bbetween\b/gi, 'entre')
    .replace(/\band\b/gi, 'y')
    .replace(/\bwith\b/gi, 'con')
    .replace(/\bfrom\b/gi, 'desde')
    .replace(/\bin the near term\b/gi, 'en el corto plazo')
    .replace(/\bin the medium term\b/gi, 'en el medio plazo')
    .replace(/\bacross European markets\b/gi, 'en los mercados europeos')
    .replace(/\bfollowing\b/gi, 'tras');

  return translated;
}

/**
 * Translates an array of strings (e.g. macro catalysts) to Spanish
 */
export function translateListToFinancialSpanish(list: string[]): string[] {
  if (!Array.isArray(list)) return [];
  return list.map(item => translateToFinancialSpanish(item));
}
