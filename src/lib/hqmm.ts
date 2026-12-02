import { QuantumRegimePoint, StockPricePoint } from '../types';

/**
 * Hidden Quantum Markov Model (HQMM) for financial time series.
 * Represents market state as a 3x3 density matrix:
 * |0>: Bullish Regime (positive expected drift, lower volatility)
 * |1>: Bearish Regime (negative expected drift, higher volatility)
 * |2>: High Volatility / Superposition Transition Regime (neutral drift, high uncertainty)
 */

interface Complex {
  re: number;
  im: number;
}

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

function cScale(a: Complex, s: number): Complex {
  return { re: a.re * s, im: a.im * s };
}

function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

type Matrix3x3 = [
  [Complex, Complex, Complex],
  [Complex, Complex, Complex],
  [Complex, Complex, Complex]
];

function createZeroMatrix(): Matrix3x3 {
  return [
    [{ re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }],
    [{ re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }],
    [{ re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }],
  ];
}

function createIdentityMatrix(): Matrix3x3 {
  const m = createZeroMatrix();
  m[0][0] = { re: 1, im: 0 };
  m[1][1] = { re: 1, im: 0 };
  m[2][2] = { re: 1, im: 0 };
  return m;
}

function matMul(A: Matrix3x3, B: Matrix3x3): Matrix3x3 {
  const C = createZeroMatrix();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      let sum: Complex = { re: 0, im: 0 };
      for (let k = 0; k < 3; k++) {
        sum = cAdd(sum, cMul(A[i][k], B[k][j]));
      }
      C[i][j] = sum;
    }
  }
  return C;
}

function matDagger(A: Matrix3x3): Matrix3x3 {
  const B = createZeroMatrix();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      B[i][j] = cConj(A[j][i]);
    }
  }
  return B;
}

function matTrace(A: Matrix3x3): number {
  return A[0][0].re + A[1][1].re + A[2][2].re;
}

export interface HQMMParams {
  mu: [number, number, number];       // Expected daily returns [Bull, Bear, Volatile]
  sigma: [number, number, number];    // Volatility [Bull, Bear, Volatile]
  tunnelingRate: number;              // Quantum tunneling coupling between Bull and Bear
  decoherenceRate: number;            // Environmental decoherence (phase damping)
  hurstExponent?: number;             // Fractal memory parameter H
}

export class HQMMEngine {
  private params: HQMMParams;
  private U: Matrix3x3; // Unitary evolution operator

  constructor(customParams?: Partial<HQMMParams>) {
    this.params = {
      mu: [0.0015, -0.0018, 0.0001],
      sigma: [0.009, 0.016, 0.024],
      tunnelingRate: 0.08,
      decoherenceRate: 0.04,
      hurstExponent: 0.5,
      ...customParams,
    };

    this.U = this.buildUnitaryOperator(this.params.tunnelingRate);
  }

  private buildUnitaryOperator(omega: number): Matrix3x3 {
    const cosOm = Math.cos(omega);
    const sinOm = Math.sin(omega);

    return [
      [{ re: cosOm, im: 0 }, { re: 0, im: -sinOm * 0.6 }, { re: -sinOm * 0.3, im: 0 }],
      [{ re: 0, im: -sinOm * 0.6 }, { re: cosOm, im: 0 }, { re: 0, im: -sinOm * 0.3 }],
      [{ re: sinOm * 0.3, im: 0 }, { re: 0, im: -sinOm * 0.3 }, { re: cosOm, im: 0 }],
    ];
  }

  /**
   * Calibrates parameters based on historical returns and fractal persistence
   */
  public calibrate(prices: number[], hurstExponent?: number): void {
    if (prices.length < 10) return;
    const returns: number[] = [];
    for (let i = 1; i < prices.length; i++) {
      returns.push(Math.log(prices[i] / prices[i - 1]));
    }

    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - meanReturn, 2), 0) / returns.length;
    const stdDev = Math.sqrt(variance);

    const posReturns = returns.filter((r) => r > 0);
    const negReturns = returns.filter((r) => r < 0);

    const bullMean = posReturns.length > 0 ? posReturns.reduce((a, b) => a + b, 0) / posReturns.length : 0.0015;
    const bearMean = negReturns.length > 0 ? negReturns.reduce((a, b) => a + b, 0) / negReturns.length : -0.0018;

    // Weight recent 22-day (1 trading month) momentum to prevent historical 6-month bull bias in corrective regimes
    const recentReturns = returns.slice(-22);
    const recentMean = recentReturns.length > 0
      ? recentReturns.reduce((a, b) => a + b, 0) / recentReturns.length
      : meanReturn;
    const effectiveDrift = 0.35 * meanReturn + 0.65 * recentMean;

    // Detect empirical jump / transition frequency to calibrate Quantum Hamiltonian tunneling
    let jumpCount = 0;
    for (let i = 1; i < returns.length; i++) {
      if (Math.abs(returns[i] - returns[i - 1]) > 1.96 * stdDev) {
        jumpCount++;
      }
    }
    const jumpFrequency = jumpCount / Math.max(1, returns.length - 1);

    this.params.mu = [Math.max(0.0005, bullMean * 0.6), Math.min(-0.0005, bearMean * 0.6), effectiveDrift * 0.5];
    this.params.sigma = [Math.max(0.006, stdDev * 0.7), Math.max(0.01, stdDev * 1.3), Math.max(0.015, stdDev * 1.8)];

    // Adaptive Environmental Decoherence:
    // Higher market volatility induces faster quantum decoherence (phase damping) into classical mixture
    const volScale = Math.min(2.5, Math.max(0.6, stdDev / 0.015));
    this.params.decoherenceRate = Number((0.038 * volScale).toFixed(4));

    if (hurstExponent != null) {
      this.params.hurstExponent = hurstExponent;
      // Modulate tunneling rate by fractal persistence & empirical jump resonance:
      // High H (>0.5) reinforces persistent directional regime (lower tunneling noise)
      // Low H (<0.5) and high jump frequency dynamically increase quantum tunneling between states
      const hDiff = hurstExponent - 0.5;
      const baseTunneling = 0.075;
      const jumpMod = 1 + Math.min(1.5, jumpFrequency * 4.0);
      const adjustedTunneling = Math.max(0.02, Math.min(0.20, baseTunneling * (1 - hDiff * 1.3) * jumpMod));
      this.params.tunnelingRate = Number(adjustedTunneling.toFixed(4));
      this.U = this.buildUnitaryOperator(this.params.tunnelingRate);
    }
  }

  /**
   * Semi-heavy tail Gaussian likelihood for return given regime:
   * Prevents penalizing strong upward returns in the Bull state or strong downward returns in the Bear state.
   */
  private gaussianLikelihood(r: number, mu: number, sigma: number, isBull = false, isBear = false): number {
    let effectiveR = r;
    if (isBull && r > mu) {
      // In a bull regime, large positive gains are confirmation of upside, not anomalies
      effectiveR = mu + (r - mu) * 0.35;
    } else if (isBear && r < mu) {
      // In a bear regime, large drops confirm downside pressure
      effectiveR = mu + (r - mu) * 0.35;
    }
    const exponent = -Math.pow(effectiveR - mu, 2) / (2 * Math.pow(sigma, 2));
    return (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(Math.max(-20, exponent));
  }

  /**
   * Quantum measurement Kraus operator M(r)
   */
  private getMeasurementOperator(returnVal: number): Matrix3x3 {
    const L0 = Math.sqrt(this.gaussianLikelihood(returnVal, this.params.mu[0], this.params.sigma[0], true, false));
    const L1 = Math.sqrt(this.gaussianLikelihood(returnVal, this.params.mu[1], this.params.sigma[1], false, true));
    const L2 = Math.sqrt(this.gaussianLikelihood(returnVal, this.params.mu[2], this.params.sigma[2], false, false));

    // Quantum phase shift based on return magnitude
    const phase = Math.sin(returnVal * 50);
    const cosP = Math.cos(phase);
    const sinP = Math.sin(phase);

    const M = createZeroMatrix();
    M[0][0] = { re: L0 * cosP, im: L0 * sinP };
    M[1][1] = { re: L1 * cosP, im: -L1 * sinP };
    M[2][2] = { re: L2, im: 0 };
    return M;
  }

  /**
   * Updates density matrix with observation r_t and unitary evolution
   */
  public stepFilter(rho: Matrix3x3, returnVal: number): Matrix3x3 {
    const M = this.getMeasurementOperator(returnVal);
    const M_dag = matDagger(M);

    // M * rho * M_dag
    const postMeas = matMul(matMul(M, rho), M_dag);

    // Unitary evolution: U * postMeas * U_dag
    const U_dag = matDagger(this.U);
    let evolved = matMul(matMul(this.U, postMeas), U_dag);

    // Environmental decoherence (damps off-diagonal coherences)
    const gamma = this.params.decoherenceRate;
    evolved[0][1] = cScale(evolved[0][1], 1 - gamma);
    evolved[1][0] = cScale(evolved[1][0], 1 - gamma);
    evolved[0][2] = cScale(evolved[0][2], 1 - gamma);
    evolved[2][0] = cScale(evolved[2][0], 1 - gamma);
    evolved[1][2] = cScale(evolved[1][2], 1 - gamma);
    evolved[2][1] = cScale(evolved[2][1], 1 - gamma);

    // Trace normalization
    const tr = matTrace(evolved);
    const norm = tr > 1e-9 ? 1 / tr : 1;

    const normalized = createZeroMatrix();
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        normalized[i][j] = cScale(evolved[i][j], norm);
      }
    }

    return normalized;
  }

  /**
   * Forecasts forward state using quantum Markov propagation without new observations
   */
  public stepForecast(rho: Matrix3x3): { nextRho: Matrix3x3; expectedReturn: number; expectedStd: number } {
    const U_dag = matDagger(this.U);
    const evolved = matMul(matMul(this.U, rho), U_dag);

    // Damping
    const gamma = this.params.decoherenceRate * 1.5;
    evolved[0][1] = cScale(evolved[0][1], 1 - gamma);
    evolved[1][0] = cScale(evolved[1][0], 1 - gamma);
    evolved[0][2] = cScale(evolved[0][2], 1 - gamma);
    evolved[2][0] = cScale(evolved[2][0], 1 - gamma);
    evolved[1][2] = cScale(evolved[1][2], 1 - gamma);
    evolved[2][1] = cScale(evolved[2][1], 1 - gamma);

    const tr = matTrace(evolved);
    const norm = tr > 1e-9 ? 1 / tr : 1;

    const nextRho = createZeroMatrix();
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        nextRho[i][j] = cScale(evolved[i][j], norm);
      }
    }

    const p0 = Math.max(0, nextRho[0][0].re);
    const p1 = Math.max(0, nextRho[1][1].re);
    const p2 = Math.max(0, nextRho[2][2].re);
    const pSum = p0 + p1 + p2 || 1;

    // Quantum interference term on expected drift:
    // Direction follows dominant state amplitude (p0 - p1).
    // In bullish state (p0 > p1), interference adds upward thrust; in bearish state (p1 > p0), interference reinforces downward selling pressure.
    const directionalFactor = (p0 - p1) / pSum;
    const coherenceTerm =
      directionalFactor * 2 * Math.abs(nextRho[0][1].re) * Math.sqrt(Math.abs(this.params.mu[0] * this.params.mu[1])) * 0.25;

    const expectedReturn =
      (p0 * this.params.mu[0] + p1 * this.params.mu[1] + p2 * this.params.mu[2]) / pSum + coherenceTerm;

    const expectedVar =
      (p0 * Math.pow(this.params.sigma[0], 2) +
        p1 * Math.pow(this.params.sigma[1], 2) +
        p2 * Math.pow(this.params.sigma[2], 2)) /
      pSum;

    return {
      nextRho,
      expectedReturn,
      expectedStd: Math.sqrt(expectedVar),
    };
  }

  /**
   * Calculates von Neumann entropy: S = - Tr(rho * ln(rho))
   */
  public calculateEntropy(rho: Matrix3x3): number {
    const p0 = Math.max(1e-6, rho[0][0].re);
    const p1 = Math.max(1e-6, rho[1][1].re);
    const p2 = Math.max(1e-6, rho[2][2].re);
    const sum = p0 + p1 + p2;
    const normP = [p0 / sum, p1 / sum, p2 / sum];

    let entropy = 0;
    for (const p of normP) {
      entropy -= p * Math.log2(p);
    }
    return Number(entropy.toFixed(3));
  }

  /**
   * Runs the full HQMM filtering on historical prices and produces future forecasts
   * incorporating fractal memory and fractal volatility scaling
   */
  public analyzeAndForecast(
    prices: number[],
    dates: string[],
    forecastSteps: number,
    hurstExponent?: number
  ): {
    filteredRegimes: QuantumRegimePoint[];
    futurePredictions: number[];
    futureLower: number[];
    futureUpper: number[];
    finalRho: Matrix3x3;
  } {
    this.calibrate(prices, hurstExponent);
    const H = hurstExponent ?? this.params.hurstExponent ?? 0.5;

    let currentRho: Matrix3x3 = [
      [{ re: 0.333, im: 0 }, { re: 0.05, im: 0.02 }, { re: 0, im: 0 }],
      [{ re: 0.05, im: -0.02 }, { re: 0.333, im: 0 }, { re: 0.02, im: 0.01 }],
      [{ re: 0, im: 0 }, { re: 0.02, im: -0.01 }, { re: 0.334, im: 0 }],
    ];

    const filteredRegimes: QuantumRegimePoint[] = [];

    // Filter through historical observations
    for (let t = 1; t < prices.length; t++) {
      const returnVal = Math.log(prices[t] / prices[t - 1]);
      currentRho = this.stepFilter(currentRho, returnVal);

      const p0 = Math.max(0, currentRho[0][0].re);
      const p1 = Math.max(0, currentRho[1][1].re);
      const p2 = Math.max(0, currentRho[2][2].re);
      const sum = p0 + p1 + p2 || 1;

      const normP0 = p0 / sum;
      const normP1 = p1 / sum;
      const normP2 = p2 / sum;

      let dominant: 'Bullish' | 'Bearish' | 'Quantum Superposition / Volatile' = 'Bullish';
      if (normP1 > normP0 && normP1 > normP2) dominant = 'Bearish';
      else if (normP2 > normP0 && normP2 > normP1) dominant = 'Quantum Superposition / Volatile';

      filteredRegimes.push({
        date: dates[t],
        bullishProb: Number(normP0.toFixed(3)),
        bearishProb: Number(normP1.toFixed(3)),
        transitionProb: Number(normP2.toFixed(3)),
        vonNeumannEntropy: this.calculateEntropy(currentRho),
        dominantRegime: dominant,
      });
    }

    // Future multi-step projection with Fractal Volatility Scaling
    const futurePredictions: number[] = [];
    const futureLower: number[] = [];
    const futureUpper: number[] = [];

    let forecastRho = currentRho;
    let lastPrice = prices[prices.length - 1];

    for (let step = 0; step < forecastSteps; step++) {
      const { nextRho, expectedReturn, expectedStd } = this.stepForecast(forecastRho);
      forecastRho = nextRho;

      const nextPrice = lastPrice * Math.exp(expectedReturn);
      lastPrice = nextPrice;

      // Fractal scaling law: sigma(tau) = expectedStd * tau^H
      const tau = step + 1;
      const horizonStd = expectedStd * Math.pow(tau, H);

      futurePredictions.push(Number(nextPrice.toFixed(2)));
      futureLower.push(Number((nextPrice * Math.exp(-1.96 * horizonStd)).toFixed(2)));
      futureUpper.push(Number((nextPrice * Math.exp(1.96 * horizonStd)).toFixed(2)));
    }

    return {
      filteredRegimes,
      futurePredictions,
      futureLower,
      futureUpper,
      finalRho: currentRho,
    };
  }
}
