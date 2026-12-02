import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import {
  ScannedTickerResult,
  FractalCluster,
  FractalMatrixCell,
} from '../types';
import {
  buildFractalCorrelationClusters,
  ClusteringResult,
} from '../lib/fractalClustering';
import {
  GitBranch,
  Network,
  Grid,
  Info,
  Sliders,
  ShieldCheck,
  AlertTriangle,
  ChevronRight,
  TrendingUp,
  RotateCcw,
  Sparkles,
  Maximize2,
  ExternalLink,
} from 'lucide-react';

interface FractalCorrelationMatrixProps {
  assets: ScannedTickerResult[];
  onSelectTickerForDashboard: (symbol: string) => void;
  onSelectTickerForSimulation?: (symbol: string) => void;
}

type MatrixViewMode = 'heatmap' | 'network';
type MatrixMetricType = 'coupling' | 'hurstSimilarity' | 'correlation';
type SortOrderType = 'cluster' | 'hurst' | 'alphabetical';

export const FractalCorrelationMatrix: React.FC<FractalCorrelationMatrixProps> = ({
  assets,
  onSelectTickerForDashboard,
  onSelectTickerForSimulation,
}) => {
  const [viewMode, setViewMode] = useState<MatrixViewMode>('heatmap');
  const [metricType, setMetricType] = useState<MatrixMetricType>('coupling');
  const [sortOrder, setSortOrder] = useState<SortOrderType>('cluster');
  const [similarityCutoff, setSimilarityCutoff] = useState<number>(0.55);
  const [selectedCell, setSelectedCell] = useState<FractalMatrixCell | null>(null);
  const [hoveredCell, setHoveredCell] = useState<FractalMatrixCell | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // SVG references for D3 rendering
  const heatmapSvgRef = useRef<SVGSVGElement | null>(null);
  const networkSvgRef = useRef<SVGSVGElement | null>(null);

  // Compute clustering and matrix cells
  const clusteringData: ClusteringResult = useMemo(() => {
    return buildFractalCorrelationClusters(assets, similarityCutoff);
  }, [assets, similarityCutoff]);

  // Determine final symbol order based on selected sortOrder
  const displayedSymbols = useMemo(() => {
    if (assets.length === 0) return [];
    if (sortOrder === 'cluster') {
      return clusteringData.orderedSymbols;
    }
    if (sortOrder === 'hurst') {
      return [...assets].sort((a, b) => b.hurstExponent - a.hurstExponent).map((a) => a.symbol);
    }
    return [...assets].sort((a, b) => a.symbol.localeCompare(b.symbol)).map((a) => a.symbol);
  }, [assets, clusteringData.orderedSymbols, sortOrder]);

  // Lookups for quick access
  const assetMap = useMemo(() => {
    const map = new Map<string, ScannedTickerResult>();
    assets.forEach((a) => map.set(a.symbol, a));
    return map;
  }, [assets]);

  const cellMap = useMemo(() => {
    const map = new Map<string, FractalMatrixCell>();
    clusteringData.matrixCells.forEach((c) => {
      map.set(`${c.sourceSymbol}-${c.targetSymbol}`, c);
    });
    return map;
  }, [clusteringData.matrixCells]);

  // Get value for cell according to current metricType
  const getCellValue = (cell?: FractalMatrixCell): number => {
    if (!cell) return 0;
    if (metricType === 'coupling') return cell.compositeFractalCoupling;
    if (metricType === 'hurstSimilarity') return cell.hurstSimilarity;
    return cell.crossCorrelation;
  };

  // -------------------------------------------------------------
  // 1. D3 HEATMAP RENDERING
  // -------------------------------------------------------------
  useEffect(() => {
    if (viewMode !== 'heatmap' || !heatmapSvgRef.current || displayedSymbols.length === 0) return;

    const svg = d3.select(heatmapSvgRef.current);
    svg.selectAll('*').remove();

    const containerWidth = heatmapSvgRef.current.parentElement?.clientWidth || 700;
    const n = displayedSymbols.length;

    // Responsive margins and sizing
    const margin = {
      top: 75,
      right: 40,
      bottom: 40,
      left: 75,
    };

    const cellSize = Math.max(34, Math.min(64, Math.floor((containerWidth - margin.left - margin.right) / Math.max(1, n))));
    const width = margin.left + margin.right + cellSize * n;
    const height = margin.top + margin.bottom + cellSize * n;

    svg.attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // D3 Band Scales
    const xScale = d3.scaleBand<string>()
      .domain(displayedSymbols)
      .range([0, cellSize * n])
      .padding(0.06);

    const yScale = d3.scaleBand<string>()
      .domain(displayedSymbols)
      .range([0, cellSize * n])
      .padding(0.06);

    // Color Scales
    // For coupling or correlation: -1 (rose) to 0 (slate) to +1 (cyan/emerald)
    const colorScaleDiverging = d3.scaleDiverging<string>()
      .domain([-1, 0, 1])
      .interpolator(d3.interpolateRgbBasis([
        '#f43f5e', // -1: rose (anti-correlated / inverse)
        '#be185d',
        '#1e293b', // 0: dark slate neutral
        '#0284c7', // +0.5: blue
        '#06b6d4', // +0.8: cyan
        '#10b981', // +1: emerald
      ]));

    // For hurstSimilarity: 0 to 1
    const colorScaleSequential = d3.scaleSequential<string>()
      .domain([0, 1])
      .interpolator(d3.interpolateRgbBasis([
        '#0f172a', // 0: deep slate
        '#1e1b4b',
        '#4338ca',
        '#8b5cf6',
        '#06b6d4',
        '#10b981', // 1: high similarity
      ]));

    const getColor = (val: number) => {
      if (metricType === 'hurstSimilarity') return colorScaleSequential(val);
      return colorScaleDiverging(val);
    };

    interface CellPair {
      s1: string;
      s2: string;
    }

    const cellPairs: CellPair[] = displayedSymbols.flatMap((s1) =>
      displayedSymbols.map((s2) => ({ s1, s2 }))
    );

    // Draw grid cells
    const cellGroups = g.selectAll<SVGGElement, CellPair>('.matrix-cell')
      .data<CellPair>(cellPairs)
      .enter()
      .append('g')
      .attr('class', 'matrix-cell')
      .attr('transform', (d: CellPair) => `translate(${Number(xScale(d.s2))},${Number(yScale(d.s1))})`)
      .style('cursor', 'pointer');

    cellGroups.append('rect')
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 4)
      .attr('ry', 4)
      .attr('fill', (d: CellPair) => {
        const cell = cellMap.get(`${d.s1}-${d.s2}`);
        const val = getCellValue(cell);
        return getColor(val);
      })
      .attr('stroke', (d: CellPair) => {
        const isSelf = d.s1 === d.s2;
        if (isSelf) return '#38bdf8';
        const isSelected = selectedCell && selectedCell.sourceSymbol === d.s1 && selectedCell.targetSymbol === d.s2;
        if (isSelected) return '#f59e0b';
        return '#1e293b';
      })
      .attr('stroke-width', (d: CellPair) => {
        const isSelected = selectedCell && selectedCell.sourceSymbol === d.s1 && selectedCell.targetSymbol === d.s2;
        return isSelected ? 2.5 : 1;
      })
      .attr('opacity', (d: CellPair) => {
        if (!selectedClusterId) return 0.95;
        const cell = cellMap.get(`${d.s1}-${d.s2}`);
        return cell?.clusterId === selectedClusterId ? 1 : 0.25;
      })
      .on('mouseenter', function (event: MouseEvent, d: CellPair) {
        d3.select(this)
          .transition()
          .duration(120)
          .attr('stroke', '#38bdf8')
          .attr('stroke-width', 2.5);

        const cell = cellMap.get(`${d.s1}-${d.s2}`);
        if (cell) {
          setHoveredCell(cell);
          const currentTarget = event.currentTarget as SVGElement | null;
          if (currentTarget) {
            const rect = currentTarget.getBoundingClientRect();
            setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top - 10 });
          }
        }
      })
      .on('mouseleave', function (_, d: CellPair) {
        const isSelected = selectedCell && selectedCell.sourceSymbol === d.s1 && selectedCell.targetSymbol === d.s2;
        d3.select(this)
          .transition()
          .duration(120)
          .attr('stroke', isSelected ? '#f59e0b' : d.s1 === d.s2 ? '#38bdf8' : '#1e293b')
          .attr('stroke-width', isSelected ? 2.5 : 1);

        setHoveredCell(null);
        setTooltipPos(null);
      })
      .on('click', (_, d: CellPair) => {
        const cell = cellMap.get(`${d.s1}-${d.s2}`);
        if (cell) setSelectedCell(cell);
      });

    // Add value labels inside cells if cells are large enough
    if (cellSize >= 42) {
      cellGroups.append('text')
        .attr('x', xScale.bandwidth() / 2)
        .attr('y', yScale.bandwidth() / 2 + 3.5)
        .attr('text-anchor', 'middle')
        .attr('font-size', cellSize >= 52 ? '11px' : '9.5px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('font-weight', '600')
        .attr('fill', (d: CellPair) => {
          const cell = cellMap.get(`${d.s1}-${d.s2}`);
          const val = Math.abs(getCellValue(cell));
          return val > 0.45 ? '#ffffff' : '#94a3b8';
        })
        .attr('pointer-events', 'none')
        .text((d: CellPair) => {
          const cell = cellMap.get(`${d.s1}-${d.s2}`);
          const val = getCellValue(cell);
          return val.toFixed(2);
        });
    }

    // Top X-Axis Labels (Tickers + Hurst badge)
    const xLabels = g.selectAll<SVGGElement, string>('.x-label')
      .data<string>(displayedSymbols)
      .enter()
      .append('g')
      .attr('class', 'x-label')
      .attr('transform', (sym: string) => `translate(${Number(xScale(sym)) + xScale.bandwidth() / 2}, -12)`)
      .style('cursor', 'pointer')
      .on('click', (_, sym: string) => onSelectTickerForDashboard(sym));

    xLabels.append('text')
      .attr('text-anchor', 'start')
      .attr('transform', 'rotate(-45)')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', '#e2e8f0')
      .text((d: string) => String(d));

    // Left Y-Axis Labels (Tickers)
    const yLabels = g.selectAll<SVGGElement, string>('.y-label')
      .data<string>(displayedSymbols)
      .enter()
      .append('g')
      .attr('class', 'y-label')
      .attr('transform', (sym: string) => `translate(-12, ${Number(yScale(sym)) + yScale.bandwidth() / 2 + 4})`)
      .style('cursor', 'pointer')
      .on('click', (_, sym: string) => onSelectTickerForDashboard(sym));

    yLabels.append('text')
      .attr('text-anchor', 'end')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', '#e2e8f0')
      .text((d: string) => String(d));

    // Draw Cluster Boundary Boxes if in 'cluster' sort mode
    if (sortOrder === 'cluster' && clusteringData.clusters.length > 0) {
      clusteringData.clusters.forEach((cluster) => {
        // Find contiguous index span of cluster symbols in displayedSymbols
        const indices = cluster.symbols
          .map((sym) => displayedSymbols.indexOf(sym))
          .filter((idx) => idx !== -1)
          .sort((a, b) => a - b);

        if (indices.length === 0) return;

        // Check if contiguous
        const isContiguous = indices[indices.length - 1] - indices[0] === indices.length - 1;
        if (isContiguous) {
          const firstSym = displayedSymbols[indices[0]];
          const lastSym = displayedSymbols[indices[indices.length - 1]];

          const startX = Number(xScale(firstSym));
          const startY = Number(yScale(firstSym));
          const boxSize = (indices.length * cellSize);

          g.append('rect')
            .attr('class', 'cluster-boundary')
            .attr('x', startX - 2)
            .attr('y', startY - 2)
            .attr('width', boxSize + 4)
            .attr('height', boxSize + 4)
            .attr('rx', 6)
            .attr('ry', 6)
            .attr('fill', 'none')
            .attr('stroke', cluster.color)
            .attr('stroke-width', 2.2)
            .attr('stroke-dasharray', '4 3')
            .attr('pointer-events', 'none')
            .attr('opacity', 0.85);

          // Add cluster identifier badge on corner
          g.append('text')
            .attr('x', startX + 4)
            .attr('y', startY - 6)
            .attr('font-family', 'Plus Jakarta Sans, sans-serif')
            .attr('font-size', '9px')
            .attr('font-weight', '700')
            .attr('fill', cluster.color)
            .attr('pointer-events', 'none')
            .text(cluster.name.split(':')[0]);
        }
      });
    }
  }, [displayedSymbols, metricType, sortOrder, clusteringData, selectedCell, selectedClusterId, cellMap]);

  // -------------------------------------------------------------
  // 2. D3 FORCE-DIRECTED NETWORK GRAPH RENDERING
  // -------------------------------------------------------------
  useEffect(() => {
    if (viewMode !== 'network' || !networkSvgRef.current || assets.length === 0) return;

    const svg = d3.select(networkSvgRef.current);
    svg.selectAll('*').remove();

    const container = networkSvgRef.current.parentElement;
    const width = container?.clientWidth || 700;
    const height = 480;

    svg.attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    // Zoom container
    const g = svg.append('g');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom as any);

    // Prepare Nodes
    type SimNode = d3.SimulationNodeDatum & {
      id: string;
      asset: ScannedTickerResult;
      cluster?: FractalCluster;
      radius: number;
    };

    const nodes: SimNode[] = assets.map((asset) => {
      const cluster = clusteringData.clusters.find((c) => c.symbols.includes(asset.symbol));
      // Radius proportional to Hurst Exponent
      const radius = 18 + (asset.hurstExponent - 0.4) * 35;
      return {
        id: asset.symbol,
        asset,
        cluster,
        radius: Math.max(18, Math.min(34, radius)),
      };
    });

    // Prepare Links (assets with coupling >= similarityCutoff or >= 0.40)
    type SimLink = d3.SimulationLinkDatum<SimNode> & {
      value: number;
      isSameCluster: boolean;
    };

    const links: SimLink[] = [];
    const minThreshold = Math.max(0.35, similarityCutoff - 0.15);

    for (let i = 0; i < assets.length; i++) {
      for (let j = i + 1; j < assets.length; j++) {
        const cell = cellMap.get(`${assets[i].symbol}-${assets[j].symbol}`);
        if (cell && cell.compositeFractalCoupling >= minThreshold) {
          links.push({
            source: assets[i].symbol,
            target: assets[j].symbol,
            value: cell.compositeFractalCoupling,
            isSameCluster: cell.isSameCluster,
          });
        }
      }
    }

    // Force simulation
    const simulation = d3.forceSimulation<SimNode>(nodes)
      .force('link', d3.forceLink<SimNode, SimLink>(links).id((d) => d.id).distance((d) => 120 * (1.1 - d.value)))
      .force('charge', d3.forceManyBody().strength(-240))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide().radius((d: any) => d.radius + 14));

    // Links SVG
    const link = g.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', (d) => (d.isSameCluster ? '#38bdf8' : '#64748b'))
      .attr('stroke-opacity', (d) => Math.max(0.3, d.value))
      .attr('stroke-width', (d) => Math.max(1.2, d.value * 3.5))
      .attr('stroke-dasharray', (d) => (d.isSameCluster ? 'none' : '3 3'));

    // Nodes SVG
    const node = g.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .style('cursor', 'grab')
      .call(
        d3.drag<any, SimNode>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    // Node outer circle
    node.append('circle')
      .attr('r', (d) => d.radius)
      .attr('fill', (d) => d.cluster?.color || '#06b6d4')
      .attr('fill-opacity', 0.22)
      .attr('stroke', (d) => d.cluster?.color || '#06b6d4')
      .attr('stroke-width', 2);

    // Node inner core
    node.append('circle')
      .attr('r', (d) => d.radius * 0.45)
      .attr('fill', (d) => d.cluster?.color || '#06b6d4')
      .attr('fill-opacity', 0.85);

    // Node text (Ticker)
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.2em')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', '#ffffff')
      .text((d) => d.id);

    // Node sub-text (Hurst exponent)
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.1em')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '9px')
      .attr('font-weight', '500')
      .attr('fill', '#94a3b8')
      .text((d) => `H:${(d.asset?.hurstExponent ?? 0.5).toFixed(2)}`);

    // Click node
    node.on('click', (_, d) => {
      onSelectTickerForDashboard(d.id);
    });

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [viewMode, assets, clusteringData, similarityCutoff, cellMap]);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6 shadow-2xl">
      {/* 1. Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <GitBranch className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Matriz de Correlación Fractal & Clusters D3
            </h3>
            <span className="text-xs font-mono text-cyan-300">
              {assets.length} activos analizados
            </span>
            <span className="text-xs font-mono text-purple-300">
              {clusteringData.clusterCount} clusters detectados
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Visualización interactiva multivariable que descompone la memoria temporal (Exponente de Hurst), la dimensión fractal de Mandelbrot y la autocorrelación cruzada entre activos de tu cartera para detectar agrupamientos altamente correlacionados.
          </p>
        </div>

        {/* Action controls toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
            <button
              onClick={() => setViewMode('heatmap')}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'heatmap'
                  ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              <span>Matriz de Calor</span>
            </button>
            <button
              onClick={() => setViewMode('network')}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'network'
                  ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              <span>Red de Clusters</span>
            </button>
          </div>

          {/* Metric Selector */}
          {viewMode === 'heatmap' && (
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
              <button
                onClick={() => setMetricType('coupling')}
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  metricType === 'coupling' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
                title="Acoplamiento compuesto: Correlación de retornos multiplicada por la proximidad en memoria de Hurst"
              >
                Acoplamiento Fractal
              </button>
              <button
                onClick={() => setMetricType('hurstSimilarity')}
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  metricType === 'hurstSimilarity' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
                title="Similitud pura del exponente de Hurst |H_A - H_B|"
              >
                Similitud Hurst (H)
              </button>
              <button
                onClick={() => setMetricType('correlation')}
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  metricType === 'correlation' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
                title="Correlación clásica de Pearson de retornos logarítmicos"
              >
                Correlación (ρ)
              </button>
            </div>
          )}

          {/* Sort Order Selector */}
          {viewMode === 'heatmap' && (
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
              <button
                onClick={() => setSortOrder('cluster')}
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  sortOrder === 'cluster' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
                title="Ordenamiento jerárquico que alinea los clusters a lo largo de la diagonal"
              >
                Por Clusters
              </button>
              <button
                onClick={() => setSortOrder('hurst')}
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  sortOrder === 'hurst' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
                title="Ordenado por exponente de Hurst de mayor a menor"
              >
                Por Hurst (H)
              </button>
              <button
                onClick={() => setSortOrder('alphabetical')}
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  sortOrder === 'alphabetical' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                A-Z
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Portfolio Fractal Diversification KPI Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Diversification Score */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
              Índice de Diversificación Fractal
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-cyan-300">
                {clusteringData.portfolioDiversificationScore}%
              </span>
              <span className="text-xs text-slate-400">
                {clusteringData.portfolioDiversificationScore >= 70
                  ? 'Alta descorrelación'
                  : clusteringData.portfolioDiversificationScore >= 50
                  ? 'Diversificación moderada'
                  : 'Riesgo de co-persistencia'}
              </span>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </div>

        {/* Clusters Count */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
              Estructura de Grupos
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-purple-300">
                {clusteringData.clusterCount}
              </span>
              <span className="text-xs text-slate-400">
                Regímenes identificados por HAC
              </span>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <GitBranch className="h-6 w-6" />
          </div>
        </div>

        {/* Interactive Threshold Slider */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-400 uppercase tracking-wider">
              Umbral de Agrupamiento
            </span>
            <span className="text-cyan-400 font-bold">
              {Math.round(similarityCutoff * 100)}%
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="range"
              min="0.30"
              max="0.85"
              step="0.05"
              value={similarityCutoff}
              onChange={(e) => setSimilarityCutoff(parseFloat(e.target.value))}
              className="w-full accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <button
              onClick={() => setSimilarityCutoff(0.55)}
              className="text-slate-400 hover:text-white p-1 rounded transition"
              title="Restablecer umbral por defecto (55%)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main D3 Visualization Canvas */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 overflow-hidden relative">
        {viewMode === 'heatmap' ? (
          <div className="w-full overflow-x-auto flex justify-center py-2">
            <svg ref={heatmapSvgRef} className="max-w-full select-none" />
          </div>
        ) : (
          <div className="w-full relative">
            <div className="absolute top-2 right-2 z-10 text-[10px] font-mono text-slate-400 bg-slate-900/80 border border-slate-800 px-2.5 py-1 rounded-md">
              Arrastra los nodos · Rueda para hacer zoom
            </div>
            <svg ref={networkSvgRef} className="w-full select-none" />
          </div>
        )}

        {/* Legend */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-slate-500 uppercase">Escala:</span>
            {metricType !== 'hurstSimilarity' ? (
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className="inline-block w-3 h-3 rounded bg-rose-500" />
                <span>-1.0 (Anti-correlación)</span>
                <span className="inline-block w-3 h-3 rounded bg-slate-800 ml-2" />
                <span>0.0 (Neutro)</span>
                <span className="inline-block w-3 h-3 rounded bg-cyan-500 ml-2" />
                <span>+0.6 (Moderado)</span>
                <span className="inline-block w-3 h-3 rounded bg-emerald-500 ml-2" />
                <span>+1.0 (Co-persistencia)</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className="inline-block w-3 h-3 rounded bg-slate-900" />
                <span>0.0 (Dispar)</span>
                <span className="inline-block w-3 h-3 rounded bg-purple-500 ml-2" />
                <span>0.5 (Medio)</span>
                <span className="inline-block w-3 h-3 rounded bg-emerald-500 ml-2" />
                <span>1.0 (Hurst Idéntico)</span>
              </div>
            )}
          </div>

          <div className="text-[11px] font-mono text-slate-400">
            Haz clic en cualquier celda o nodo para inspeccionar el par
          </div>
        </div>
      </div>

      {/* 4. Identified Clusters Breakdown Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-purple-400" />
            <span>Clusters Fractales Identificados ({clusteringData.clusters.length})</span>
          </h4>
          {selectedClusterId && (
            <button
              onClick={() => setSelectedClusterId(null)}
              className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer"
            >
              Mostrar todos los clusters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {clusteringData.clusters.map((cluster) => {
            const isSelected = selectedClusterId === cluster.id;
            return (
              <div
                key={cluster.id}
                onClick={() => setSelectedClusterId(isSelected ? null : cluster.id)}
                className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-slate-800/90 border-cyan-400 ring-1 ring-cyan-400/50'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
                style={{ borderLeftColor: cluster.color, borderLeftWidth: 4 }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-white" style={{ color: cluster.color }}>
                      {cluster.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      H medio: <strong className="text-white">{cluster.avgHurst}</strong>
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-snug">
                    {cluster.description}
                  </p>

                  {/* Members list */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cluster.symbols.map((sym) => {
                      const asset = assetMap.get(sym);
                      return (
                        <button
                          key={sym}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTickerForDashboard(sym);
                          }}
                          className="px-2 py-0.5 rounded font-mono text-[11px] font-semibold bg-slate-900 border border-slate-700 text-slate-200 hover:text-cyan-300 hover:border-cyan-500 transition cursor-pointer"
                          title={`Ver ${sym} en Dashboard (H=${(asset?.hurstExponent ?? 0.5).toFixed(2)})`}
                        >
                          {sym} <span className="text-[9px] text-slate-400">({(asset?.hurstExponent ?? 0.5).toFixed(2)})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Estrategia: <strong className="text-slate-200">{cluster.recommendedStrategy}</strong></span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Selected Pair Deep Dive Inspector */}
      {selectedCell && (
        <div className="bg-slate-950/90 border border-cyan-500/40 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">Inspección de Acoplamiento Fractal:</span>
              <span className="px-2.5 py-0.5 rounded font-mono text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {selectedCell.sourceSymbol} ↔ {selectedCell.targetSymbol}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectTickerForDashboard(selectedCell.sourceSymbol)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer flex items-center gap-1"
              >
                <span>Ver {selectedCell.sourceSymbol}</span>
                <ExternalLink className="h-3 w-3" />
              </button>
              <button
                onClick={() => onSelectTickerForDashboard(selectedCell.targetSymbol)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer flex items-center gap-1"
              >
                <span>Ver {selectedCell.targetSymbol}</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Acoplamiento Fractal</div>
              <div className="text-base font-bold text-cyan-300 mt-0.5">
                {selectedCell.compositeFractalCoupling.toFixed(3)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Similitud de Hurst</div>
              <div className="text-base font-bold text-purple-300 mt-0.5">
                {selectedCell.hurstSimilarity.toFixed(3)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Correlación Retornos (ρ)</div>
              <div className="text-base font-bold text-emerald-300 mt-0.5">
                {selectedCell.crossCorrelation.toFixed(3)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Diferencia |ΔH|</div>
              <div className="text-base font-bold text-amber-300 mt-0.5">
                {Math.abs(selectedCell.sourceHurst - selectedCell.targetHurst).toFixed(3)}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed pt-1">
            {selectedCell.sourceSymbol === selectedCell.targetSymbol ? (
              `Autocorrelación perfecta de ${selectedCell.sourceSymbol} (H = ${selectedCell.sourceHurst}).`
            ) : selectedCell.isSameCluster ? (
              `Ambos activos pertenecen al mismo cluster fractal. Comparten una estructura de memoria persistente similar, por lo que responderán de forma sincrónica ante shocks sistémicos o tendencias sostenidas.`
            ) : (
              `Los activos pertenecen a clusters distintos (|ΔH| = ${Math.abs(selectedCell.sourceHurst - selectedCell.targetHurst).toFixed(3)}), aportando diversificación estructural a la cartera.`
            )}
          </p>
        </div>
      )}
    </div>
  );
};
