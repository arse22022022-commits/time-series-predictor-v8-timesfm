import { ScannedTickerResult, FractalCluster, FractalMatrixCell } from '../types';

/**
 * Calculates Pearson Correlation Coefficient between two price series' log-returns
 */
export function calculateReturnsCorrelation(pricesA?: number[], pricesB?: number[]): number {
  if (!pricesA || !pricesB || pricesA.length < 5 || pricesB.length < 5) {
    return 0.5; // neutral fallback
  }

  // Align length to minimum available
  const len = Math.min(pricesA.length, pricesB.length);
  const aSlice = pricesA.slice(-len);
  const bSlice = pricesB.slice(-len);

  const returnsA: number[] = [];
  const returnsB: number[] = [];

  for (let i = 1; i < len; i++) {
    const rA = aSlice[i - 1] > 0 ? Math.log(aSlice[i] / aSlice[i - 1]) : 0;
    const rB = bSlice[i - 1] > 0 ? Math.log(bSlice[i] / bSlice[i - 1]) : 0;
    returnsA.push(rA);
    returnsB.push(rB);
  }

  const n = returnsA.length;
  if (n < 4) return 0.5;

  const meanA = returnsA.reduce((acc, v) => acc + v, 0) / n;
  const meanB = returnsB.reduce((acc, v) => acc + v, 0) / n;

  let num = 0;
  let denA = 0;
  let denB = 0;

  for (let i = 0; i < n; i++) {
    const diffA = returnsA[i] - meanA;
    const diffB = returnsB[i] - meanB;
    num += diffA * diffB;
    denA += diffA * diffA;
    denB += diffB * diffB;
  }

  const denom = Math.sqrt(denA * denB);
  if (denom < 1e-9) return 0;

  const corr = num / denom;
  return Number(Math.max(-1, Math.min(1, corr)).toFixed(3));
}

/**
 * Calculates pairwise Hurst Exponent Similarity:
 * 1.0 = identical memory structure (|H_A - H_B| = 0)
 * 0.0 = opposite regimes (|H_A - H_B| >= 0.5)
 */
export function calculateHurstSimilarity(hA: number, hB: number): number {
  const diff = Math.abs(hA - hB);
  // Max expected difference between equity Hurst exponents is ~0.45
  const sim = Math.max(0, 1 - diff / 0.45);
  return Number(sim.toFixed(3));
}

/**
 * Composite Fractal Coupling:
 * Blends price return co-movement with shared Hurst memory dynamics.
 * C = rho * (1 - 0.5 * |H_A - H_B|)
 */
export function calculateFractalCoupling(rho: number, hA: number, hB: number): number {
  const hDiff = Math.abs(hA - hB);
  const memoryFactor = Math.max(0.2, 1 - hDiff * 0.8);
  const coupling = rho * memoryFactor;
  return Number(Math.max(-1, Math.min(1, coupling)).toFixed(3));
}

export interface ClusteringResult {
  orderedSymbols: string[];
  clusters: FractalCluster[];
  matrixCells: FractalMatrixCell[];
  portfolioDiversificationScore: number; // 0 to 100
  diversificationVerdict: string;
  clusterCount: number;
}

const CLUSTER_COLORS = [
  '#06b6d4', // Cyan
  '#a855f7', // Purple
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#3b82f6', // Blue
  '#f97316', // Orange
];

/**
 * Performs Agglomerative Hierarchical Clustering (HAC) using Average Linkage
 * to find clusters of assets with similar Hurst persistence & co-movement.
 */
export function buildFractalCorrelationClusters(
  assets: ScannedTickerResult[],
  similarityThreshold = 0.55
): ClusteringResult {
  if (!assets || assets.length === 0) {
    return {
      orderedSymbols: [],
      clusters: [],
      matrixCells: [],
      portfolioDiversificationScore: 100,
      diversificationVerdict: 'Sin activos en cartera.',
      clusterCount: 0,
    };
  }

  const n = assets.length;
  const symbols = assets.map((a) => a.symbol);

  // 1. Compute Pairwise Matrix Cells & Distance Matrix
  // Distance D_ij in [0, 1]: 0 = identical, 1 = completely uncorrelated/opposite
  const distanceMatrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const rawCells: FractalMatrixCell[] = [];

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = assets[i];
      const b = assets[j];

      if (i === j) {
        distanceMatrix[i][j] = 0;
        rawCells.push({
          sourceSymbol: a.symbol,
          targetSymbol: b.symbol,
          sourceHurst: a.hurstExponent,
          targetHurst: b.hurstExponent,
          hurstSimilarity: 1,
          crossCorrelation: 1,
          compositeFractalCoupling: 1,
          sourceRegime: a.fractalRegime,
          targetRegime: b.fractalRegime,
          isSameCluster: true,
        });
        continue;
      }

      // Check if both have recentPrices or approximate from changes & Hurst
      const rho = calculateReturnsCorrelation(a.recentPrices, b.recentPrices);
      const hSim = calculateHurstSimilarity(a.hurstExponent, b.hurstExponent);
      const coupling = calculateFractalCoupling(rho, a.hurstExponent, b.hurstExponent);

      // Distance: normalize coupling from [-1, 1] to [0, 1] distance
      // Higher coupling -> smaller distance
      const dist = 1 - (coupling + 1) / 2;
      distanceMatrix[i][j] = dist;

      rawCells.push({
        sourceSymbol: a.symbol,
        targetSymbol: b.symbol,
        sourceHurst: a.hurstExponent,
        targetHurst: b.hurstExponent,
        hurstSimilarity: hSim,
        crossCorrelation: rho,
        compositeFractalCoupling: coupling,
        sourceRegime: a.fractalRegime,
        targetRegime: b.fractalRegime,
        isSameCluster: false, // will update after clustering
      });
    }
  }

  // 2. Agglomerative Hierarchical Clustering
  // Each node initially in its own cluster
  type ClusterNode = {
    id: number;
    items: number[];
  };

  let activeClusters: ClusterNode[] = assets.map((_, idx) => ({ id: idx, items: [idx] }));

  // Helper to compute average linkage between two clusters
  const getClusterDistance = (c1: ClusterNode, c2: ClusterNode): number => {
    let sum = 0;
    for (const i of c1.items) {
      for (const j of c2.items) {
        sum += distanceMatrix[i][j];
      }
    }
    return sum / (c1.items.length * c2.items.length);
  };

  // Convert similarityThreshold to distance cut-off
  const maxDistanceCutoff = 1 - similarityThreshold;

  // Track merge tree for seriation ordering
  while (activeClusters.length > 1) {
    let minD = Infinity;
    let bestPair: [number, number] = [0, 1];

    for (let i = 0; i < activeClusters.length; i++) {
      for (let j = i + 1; j < activeClusters.length; j++) {
        const d = getClusterDistance(activeClusters[i], activeClusters[j]);
        if (d < minD) {
          minD = d;
          bestPair = [i, j];
        }
      }
    }

    // If best distance exceeds threshold and we already have at least 1 group, stop grouping
    if (minD > maxDistanceCutoff && activeClusters.length <= 4) {
      break;
    }

    const [ci, cj] = bestPair;
    const merged: ClusterNode = {
      id: Math.max(...activeClusters.map((c) => c.id)) + 1,
      items: [...activeClusters[ci].items, ...activeClusters[cj].items],
    };

    activeClusters = activeClusters.filter((_, idx) => idx !== ci && idx !== cj);
    activeClusters.push(merged);
  }

  // 3. Build Seriation Ordered Symbols (Leaves order)
  const orderedIndices: number[] = [];
  // Sort clusters by average Hurst descending for clean visual hierarchy
  activeClusters.sort((c1, c2) => {
    const avgH1 = c1.items.reduce((acc, idx) => acc + assets[idx].hurstExponent, 0) / c1.items.length;
    const avgH2 = c2.items.reduce((acc, idx) => acc + assets[idx].hurstExponent, 0) / c2.items.length;
    return avgH2 - avgH1;
  });

  activeClusters.forEach((c) => {
    // Within each cluster, sort items by Hurst descending
    const sortedItems = [...c.items].sort((a, b) => assets[b].hurstExponent - assets[a].hurstExponent);
    orderedIndices.push(...sortedItems);
  });

  const orderedSymbols = orderedIndices.map((idx) => symbols[idx]);

  // 4. Build FractalCluster descriptions
  const clusters: FractalCluster[] = activeClusters.map((c, idx) => {
    const clusterAssets = c.items.map((i) => assets[i]);
    const clusterSymbols = clusterAssets.map((a) => a.symbol);
    const avgH = Number(
      (clusterAssets.reduce((sum, a) => sum + a.hurstExponent, 0) / clusterAssets.length).toFixed(3)
    );
    const avgD = Number((2 - avgH).toFixed(3));

    let dominantRegime: FractalCluster['dominantRegime'] = 'Brownian / Random Walk';
    let name = '';
    let description = '';
    let recommendedStrategy = '';

    if (avgH >= 0.56) {
      dominantRegime = 'Persistent';
      name = `Cluster ${idx + 1}: Núcleo Persistente (Efecto Joseph)`;
      description = `Grupo de ${clusterAssets.length} activo(s) con memoria de largo plazo e inercia tendencial robusta (Hurst medio = ${avgH}).`;
      recommendedStrategy = 'Trend-Following (Seguimiento de Tendencia) & Trailing Stop adaptativo.';
    } else if (avgH <= 0.47) {
      dominantRegime = 'Anti-Persistent';
      name = `Cluster ${idx + 1}: Dinámica Antipersistente (Efecto Noé)`;
      description = `Grupo de ${clusterAssets.length} activo(s) con oscilación rápida y propensión a revertir a la media (Hurst medio = ${avgH}).`;
      recommendedStrategy = 'Mean-Reversion en bandas estocásticas extremas y tomas rápidas de beneficio.';
    } else {
      dominantRegime = 'Brownian / Random Walk';
      name = `Cluster ${idx + 1}: Régimen Cuasi-Browniano / Eficiente`;
      description = `Grupo de ${clusterAssets.length} activo(s) con fluctuaciones de difusión estándar sin memoria tendencial dominante (Hurst medio = ${avgH}).`;
      recommendedStrategy = 'Gestión pasiva, control de volatilidad y coberturas simétricas.';
    }

    return {
      id: `cluster-${idx + 1}`,
      name,
      symbols: clusterSymbols,
      avgHurst: avgH,
      avgFractalDimension: avgD,
      dominantRegime,
      recommendedStrategy,
      description,
      color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
    };
  });

  // Map cluster IDs onto cells
  const symbolToClusterId: Record<string, string> = {};
  clusters.forEach((cl) => {
    cl.symbols.forEach((sym) => {
      symbolToClusterId[sym] = cl.id;
    });
  });

  rawCells.forEach((cell) => {
    const clA = symbolToClusterId[cell.sourceSymbol];
    const clB = symbolToClusterId[cell.targetSymbol];
    cell.clusterId = clA;
    cell.isSameCluster = clA !== undefined && clA === clB;
  });

  // 5. Portfolio Fractal Diversification Score (0-100%)
  // High diversification = assets are spread across different clusters with low cross-coupling
  let offDiagCouplingSum = 0;
  let offDiagCount = 0;

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j) {
        const cell = rawCells.find((c) => c.sourceSymbol === symbols[i] && c.targetSymbol === symbols[j]);
        if (cell) {
          offDiagCouplingSum += Math.abs(cell.compositeFractalCoupling);
          offDiagCount++;
        }
      }
    }
  }

  const avgOffDiagCoupling = offDiagCount > 0 ? offDiagCouplingSum / offDiagCount : 0;
  // If average coupling is 0.8, diversification is low (30%); if coupling is 0.2, diversification is high (85%)
  const diversificationScore = Math.max(15, Math.min(98, Math.round(100 * (1 - avgOffDiagCoupling * 0.75))));

  let diversificationVerdict = '';
  if (diversificationScore >= 75) {
    diversificationVerdict = 'Excelente diversificación fractal: la cartera combina regímenes descorrelacionados, reduciendo el riesgo de caídas sistémicas sincrónicas.';
  } else if (diversificationScore >= 50) {
    diversificationVerdict = 'Diversificación moderada: existen agrupamientos de memoria compartida; considera incorporar activos antipersistentes o descorrelacionados.';
  } else {
    diversificationVerdict = 'Alerta de sobre-concentración fractal: la mayoría de los activos pertenecen al mismo cluster de memoria; alto riesgo de sincronización en drawdowns.';
  }

  return {
    orderedSymbols,
    clusters,
    matrixCells: rawCells,
    portfolioDiversificationScore: diversificationScore,
    diversificationVerdict,
    clusterCount: clusters.length,
  };
}
