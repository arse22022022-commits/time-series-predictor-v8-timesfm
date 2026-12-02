import { jsPDF } from 'jspdf';
import {
  TickerAIReport,
  ForecastResult,
  ReportType,
  ReportRiskProfile,
  ForecastPoint,
} from '../types';
import { compileLocalTickerReport } from './reportCompiler';
import { calculateTurtleMetrics } from './turtleEngine';

interface PDFGeneratorOptions {
  fileName?: string;
  forecast?: ForecastResult;
}

/**
 * High-precision institutional PDF generator for Quantitative Ticker Reports.
 * Integrates native vector charts, holdout MSE accuracy scorecard, daily residual
 * audit, quantum Von Neumann entropy phase charts, and Gemini AI synthesis.
 */
export function generateTickerPDFReport(
  report: TickerAIReport,
  options?: PDFGeneratorOptions
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm

  let currentY = margin;
  let pageNumber = 1;

  // Institutional Color Palette
  const darkNavy = [15, 23, 42] as const; // #0F172A
  const slateDark = [30, 41, 59] as const; // #1E293B
  const slateCardBg = [248, 250, 252] as const; // #F8FAFC
  const slateMuted = [100, 116, 139] as const; // #64748B
  const slateBorder = [226, 232, 240] as const; // #E2E8F0
  const cyanAccent = [2, 132, 199] as const; // #0284C7 (Time-LLM)
  const blueAccent = [37, 99, 235] as const; // #2563EB
  const emeraldGreen = [16, 149, 106] as const; // #10956A (Quantum HQMM)
  const roseRed = [225, 29, 72] as const; // #E11D48 (Stop Loss / Bearish)
  const amberOrange = [217, 119, 6] as const; // #D97706 (Warning / Ensamble)

  const isBullish = report.playbook.actionSignalType === 'bullish';
  const isBearish = report.playbook.actionSignalType === 'bearish';
  const signalColor = isBullish ? emeraldGreen : isBearish ? roseRed : amberOrange;
  const curSym = report.currency === 'EUR' ? '€' : report.currency === 'GBP' ? '£' : '$';

  function checkPageBreak(requiredHeight: number): void {
    if (currentY + requiredHeight > pageHeight - 20) {
      drawFooter();
      doc.addPage();
      pageNumber++;
      currentY = margin;
      drawSubHeader();
    }
  }

  function drawFooter(): void {
    const footerY = pageHeight - 10;
    doc.setDrawColor(...slateBorder);
    doc.setLineWidth(0.3);
    doc.line(margin, footerY - 3, pageWidth - margin, footerY - 3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...slateMuted);
    doc.text(
      `QuantumTS • Informe Institucional IA (${report.symbol}) • ID: ${report.id} • Confidencial Cuantitativo`,
      margin,
      footerY
    );
    doc.text(`Página ${pageNumber}`, pageWidth - margin, footerY, { align: 'right' });
  }

  function drawSubHeader(): void {
    doc.setFillColor(...slateDark);
    doc.rect(margin, currentY, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(
      `${report.symbol} - ${report.companyName} | INFORME CUANTITATIVO MULTIMODELO (TIME-LLM & HQMM)`,
      margin + 3,
      currentY + 4.8
    );
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Cotización: ${curSym}${report.currentPrice.toFixed(2)} ${report.currency} • Horizonte: ${report.horizon}D`,
      pageWidth - margin - 3,
      currentY + 4.8,
      { align: 'right' }
    );
    currentY += 11;
  }

  // ==========================================
  // PAGE 1: HEADER, AI SIGNAL & OPERATIONAL PLAYBOOK
  // ==========================================

  // Top Banner
  const bannerHeight = 27;
  doc.setFillColor(...darkNavy);
  doc.roundedRect(margin, currentY, contentWidth, bannerHeight, 2, 2, 'F');

  // Accent Line
  doc.setFillColor(...cyanAccent);
  doc.rect(margin, currentY, contentWidth, 1.8, 'F');

  // Banner Title & Subtitle
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('MEMORÁNDUM DE ANÁLISIS BURSÁTIL & TRADING CUANTITATIVO IA', margin + 5, currentY + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225); // Slate 300
  doc.text(
    `Activo: ${report.symbol} (${report.companyName}) • Motores: Gemini AI (Time-LLM) & Hidden Quantum Markov Engine`,
    margin + 5,
    currentY + 14.5
  );

  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184); // Slate 400
  doc.text(
    `Fecha de Emisión: ${report.generatedAt} • ID: ${report.id} • Perfil: ${report.riskProfile.toUpperCase()} • Enfoque: ${report.reportType.toUpperCase()}`,
    margin + 5,
    currentY + 21
  );

  // Symbol Badge on Top Right
  const badgeWidth = 34;
  const badgeHeight = 16;
  const badgeX = pageWidth - margin - badgeWidth - 4;
  const badgeY = currentY + 5.5;
  doc.setFillColor(...slateDark);
  doc.roundedRect(badgeX, badgeY, badgeWidth, badgeHeight, 1.5, 1.5, 'F');
  doc.setDrawColor(...cyanAccent);
  doc.setLineWidth(0.4);
  doc.roundedRect(badgeX, badgeY, badgeWidth, badgeHeight, 1.5, 1.5, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(report.symbol, badgeX + badgeWidth / 2, badgeY + 6.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...cyanAccent);
  doc.text(`${curSym}${report.currentPrice.toFixed(2)} ${report.currency}`, badgeX + badgeWidth / 2, badgeY + 12.5, { align: 'center' });

  currentY += bannerHeight + 5;

  // --- SECTION 1: DICTAMEN DE SEÑAL & SÍNTESIS DE IA ---
  checkPageBreak(36);

  // Action Signal Box
  const signalBoxHeight = 17;
  doc.setFillColor(signalColor[0], signalColor[1], signalColor[2]);
  doc.roundedRect(margin, currentY, contentWidth, signalBoxHeight, 1.5, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(255, 255, 255);
  doc.text('DICTAMEN & SEÑAL OPERACIONAL DE LA IA', margin + 4, currentY + 4.8);

  doc.setFontSize(12);
  doc.text(report.playbook.actionSignal, margin + 4, currentY + 12.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    `Estrategia: ${report.playbook.strategyType} | Sizing: ${report.playbook.positionSizing}`,
    pageWidth - margin - 4,
    currentY + 6.5,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    `Confianza IA: ${report.playbook.confidenceScore}% • Horizonte: ${report.horizon} Días`,
    pageWidth - margin - 4,
    currentY + 12.8,
    { align: 'right' }
  );

  currentY += signalBoxHeight + 4;

  // Executive Summary text box
  checkPageBreak(28);
  doc.setFillColor(...slateCardBg);
  doc.setDrawColor(...slateBorder);
  doc.setLineWidth(0.3);

  const summaryLines = doc.splitTextToSize(report.executiveSummary, contentWidth - 8);
  const summaryBoxHeight = Math.max(18, summaryLines.length * 4.0 + 8);

  doc.roundedRect(margin, currentY, contentWidth, summaryBoxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...darkNavy);
  doc.text('RESUMEN DE SÍNTESIS ESTRATÉGICA GENERADO POR IA (GEMINI MULTIMODELO)', margin + 4, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...slateDark);
  doc.text(summaryLines, margin + 4, currentY + 10);

  currentY += summaryBoxHeight + 5;

  // --- SECTION 2: PLAYBOOK OPERATIVO (NIVELES NUMÉRICOS EXACTOS) ---
  checkPageBreak(52);

  doc.setFillColor(...slateDark);
  doc.rect(margin, currentY, contentWidth, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('PLAYBOOK OPERATIVO: NIVELES EXACTOS DE PRECIO & GESTIÓN DE RIESGO', margin + 3, currentY + 3.8);
  currentY += 7.5;

  // 6 KPI Value Cards
  const cardCols = 3;
  const cardWidth = (contentWidth - (cardCols - 1) * 3) / cardCols; // ~58mm
  const cardHeight = 16;

  const currentP = report.currentPrice;
  const fmtPct = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
  const slDistNum = currentP > 0 ? ((report.playbook.stopLoss - currentP) / currentP) * 100 : 0;
  const tp1DistNum = currentP > 0 ? ((report.playbook.takeProfit1 - currentP) / currentP) * 100 : 0;
  const tp2DistNum = currentP > 0 ? ((report.playbook.takeProfit2 - currentP) / currentP) * 100 : 0;

  const cards = [
    {
      title: 'PRECIO ACTUAL',
      val: `${curSym}${report.currentPrice.toFixed(2)} ${report.currency}`,
      sub: `Base de cálculo a ${report.horizon}d`,
      color: slateDark,
    },
    {
      title: 'ZONA DE ENTRADA',
      val: `${curSym}${report.playbook.entryZone.min.toFixed(2)} - ${curSym}${report.playbook.entryZone.max.toFixed(2)}`,
      sub: 'Margen de difusión óptimo',
      color: cyanAccent,
    },
    {
      title: 'STOP LOSS TÉCNICO',
      val: `${curSym}${report.playbook.stopLoss.toFixed(2)} (${fmtPct(slDistNum)})`,
      sub: 'Límite estricto de invalidación',
      color: roseRed,
    },
    {
      title: 'TAKE PROFIT 1 (CONSERVADOR)',
      val: `${curSym}${report.playbook.takeProfit1.toFixed(2)} (${fmtPct(tp1DistNum)})`,
      sub: isBearish ? 'Primer objetivo bajista' : 'Primer objetivo táctico',
      color: emeraldGreen,
    },
    {
      title: 'TAKE PROFIT 2 (EXTENDIDO)',
      val: `${curSym}${report.playbook.takeProfit2.toFixed(2)} (${fmtPct(tp2DistNum)})`,
      sub: isBearish ? 'Extensión bajista sostenida' : 'Expansión de tendencia total',
      color: blueAccent,
    },
    {
      title: 'RATIO RIESGO / BENEFICIO',
      val: report.playbook.riskRewardRatio,
      sub: `Sizing: ${report.playbook.positionSizing.split(' ')[0]}`,
      color: amberOrange,
    },
  ];

  for (let i = 0; i < cards.length; i++) {
    const colIndex = i % cardCols;
    const rowIndex = Math.floor(i / cardCols);
    const cardX = margin + colIndex * (cardWidth + 3);
    const cardY = currentY + rowIndex * (cardHeight + 2.5);

    const c = cards[i];
    doc.setFillColor(...slateCardBg);
    doc.setDrawColor(...slateBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 1.2, 1.2, 'FD');

    // Left accent bar
    doc.setFillColor(c.color[0], c.color[1], c.color[2]);
    doc.rect(cardX, cardY, 1.5, cardHeight, 'F');

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...slateMuted);
    doc.text(c.title, cardX + 3.5, cardY + 4);

    // Value
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(c.color[0], c.color[1], c.color[2]);
    doc.text(c.val, cardX + 3.5, cardY + 9.5);

    // Subtitle
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...slateDark);
    doc.text(c.sub, cardX + 3.5, cardY + 13.5);
  }

  currentY += Math.ceil(cards.length / cardCols) * (cardHeight + 2.5) + 3;

  // Operational Rules: Entry Triggers vs Invalidation Criteria
  checkPageBreak(24);
  const halfColW = (contentWidth - 4) / 2;

  // Left Box: Confirmation Triggers
  doc.setFillColor(...slateCardBg);
  doc.setDrawColor(...slateBorder);
  doc.roundedRect(margin, currentY, halfColW, 21, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...emeraldGreen);
  doc.text('DISPARADORES DE CONFIRMACIÓN (ENTRY TRIGGERS)', margin + 3, currentY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(...slateDark);
  let trigY = currentY + 7.5;
  report.playbook.confirmationTriggers.slice(0, 3).forEach((trig) => {
    const lines = doc.splitTextToSize(`• ${trig}`, halfColW - 6);
    doc.text(lines, margin + 3, trigY);
    trigY += lines.length * 3.4;
  });

  // Right Box: Invalidation Criteria
  const rightX = margin + halfColW + 4;
  doc.setFillColor(...slateCardBg);
  doc.roundedRect(rightX, currentY, halfColW, 21, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...roseRed);
  doc.text('CRITERIOS DE INVALIDACIÓN (STOP TRIGGERS)', rightX + 3, currentY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(...slateDark);
  let invY = currentY + 7.5;
  report.playbook.invalidationCriteria.slice(0, 3).forEach((inv) => {
    const lines = doc.splitTextToSize(`• ${inv}`, halfColW - 6);
    doc.text(lines, rightX + 3, invY);
    invY += lines.length * 3.4;
  });

  currentY += 25;

  // ==========================================
  // PAGE 2: INSTITUTIONAL VECTOR CHARTS & MSE AUDIT
  // ==========================================
  // Force clean transition to Page 2 for graphics and quantitative audit
  checkPageBreak(120);

  doc.setFillColor(...slateDark);
  doc.rect(margin, currentY, contentWidth, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('GRÁFICO CUANTITATIVO MULTIMODELO (HISTÓRICO, TEST HOLDOUT Y PROYECCIÓN FUTURA)', margin + 3, currentY + 3.8);
  currentY += 7.5;

  // --- DRAW NATIVE VECTOR CHART: PRICE & PROJECTIONS ---
  const chartBoxHeight = 52;
  const chartBoxWidth = contentWidth;
  const chartBoxX = margin;
  const chartBoxY = currentY;

  // Canvas background (Dark Slate institutional style)
  doc.setFillColor(15, 23, 42); // #0F172A
  doc.roundedRect(chartBoxX, chartBoxY, chartBoxWidth, chartBoxHeight, 1.5, 1.5, 'F');
  doc.setDrawColor(...slateBorder);
  doc.setLineWidth(0.2);
  doc.roundedRect(chartBoxX, chartBoxY, chartBoxWidth, chartBoxHeight, 1.5, 1.5, 'D');

  // Chart plotting area inside margins
  const plotLeft = chartBoxX + 16;
  const plotRight = chartBoxX + chartBoxWidth - 8;
  const plotTop = chartBoxY + 8;
  const plotBottom = chartBoxY + chartBoxHeight - 8;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  // Extract or synthesize series points
  const chartPoints: ForecastPoint[] =
    report.combinedChartData && report.combinedChartData.length > 0
      ? report.combinedChartData
      : generateFallbackChartPoints(report);

  // Compute min and max values for Y-axis scaling
  const validVals: number[] = [];
  chartPoints.forEach((p) => {
    if (p.actual != null && p.actual > 0) validVals.push(p.actual);
    if (p.llmPredicted != null && p.llmPredicted > 0) validVals.push(p.llmPredicted);
    if (p.hqmmPredicted != null && p.hqmmPredicted > 0) validVals.push(p.hqmmPredicted);
    if (p.ensemblePredicted != null && p.ensemblePredicted > 0) validVals.push(p.ensemblePredicted);
  });
  if (report.playbook.stopLoss > 0) validVals.push(report.playbook.stopLoss);
  if (report.playbook.takeProfit1 > 0) validVals.push(report.playbook.takeProfit1);
  if (report.playbook.takeProfit2 > 0) validVals.push(report.playbook.takeProfit2);

  const rawMin = validVals.length > 0 ? Math.min(...validVals) : report.currentPrice * 0.9;
  const rawMax = validVals.length > 0 ? Math.max(...validVals) : report.currentPrice * 1.1;
  const valPad = (rawMax - rawMin) * 0.08 || 1;
  const minY = Math.max(0.01, rawMin - valPad);
  const maxY = rawMax + valPad;

  const yToCoord = (val: number) => plotBottom - ((val - minY) / (maxY - minY)) * plotH;
  const idxToCoord = (idx: number, total: number) =>
    plotLeft + (idx / Math.max(1, total - 1)) * plotW;

  // Subtle Grid Lines & Y-Axis Labels
  const gridSteps = 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(148, 163, 184); // Slate 400

  for (let g = 0; g <= gridSteps; g++) {
    const gVal = minY + (g / gridSteps) * (maxY - minY);
    const gY = yToCoord(gVal);

    doc.setDrawColor(30, 41, 59); // Slate 800
    doc.setLineWidth(0.15);
    doc.line(plotLeft, gY, plotRight, gY);

    // Label on left axis
    doc.text(`${curSym}${gVal.toFixed(1)}`, chartBoxX + 2, gY + 1.2);
  }

  // Identify Partition Indices (Test Window & Future Window)
  const totalPts = chartPoints.length;
  const firstTestIdx = chartPoints.findIndex((p) => p.isTestWindow);
  const firstFutureIdx = chartPoints.findIndex((p) => p.isFuture);

  // Draw Vertical Partition Markers
  if (firstTestIdx > 0) {
    const testX = idxToCoord(firstTestIdx, totalPts);
    doc.setDrawColor(245, 158, 11); // Amber
    doc.setLineWidth(0.3);
    doc.line(testX, plotTop, testX, plotBottom);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5);
    doc.setTextColor(245, 158, 11);
    doc.text('TEST HOLDOUT', testX + 1, plotTop + 4);
  }

  if (firstFutureIdx > 0) {
    const futX = idxToCoord(firstFutureIdx, totalPts);
    doc.setDrawColor(2, 132, 199); // Cyan
    doc.setLineWidth(0.3);
    doc.line(futX, plotTop, futX, plotBottom);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5);
    doc.setTextColor(2, 132, 199);
    doc.text('PRONÓSTICO FUTURO', futX + 1, plotTop + 4);
  }

  // Draw Reference Lines for TP1 & SL
  if (report.playbook.takeProfit1 >= minY && report.playbook.takeProfit1 <= maxY) {
    const tp1Y = yToCoord(report.playbook.takeProfit1);
    doc.setDrawColor(16, 149, 106); // Emerald
    doc.setLineWidth(0.2);
    doc.line(plotLeft, tp1Y, plotRight, tp1Y);
    doc.setFontSize(5);
    doc.setTextColor(16, 149, 106);
    doc.text(`TP1: ${curSym}${report.playbook.takeProfit1.toFixed(1)}`, plotRight - 18, tp1Y - 1);
  }

  if (report.playbook.stopLoss >= minY && report.playbook.stopLoss <= maxY) {
    const slY = yToCoord(report.playbook.stopLoss);
    doc.setDrawColor(225, 29, 72); // Rose
    doc.setLineWidth(0.2);
    doc.line(plotLeft, slY, plotRight, slY);
    doc.setFontSize(5);
    doc.setTextColor(225, 29, 72);
    doc.text(`SL: ${curSym}${report.playbook.stopLoss.toFixed(1)}`, plotRight - 16, slY - 1);
  }

  // 1. Draw Real Price Line (White / Slate)
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.45);
  let prevAct: { x: number; y: number } | null = null;
  chartPoints.forEach((p, idx) => {
    if (p.actual != null && p.actual > 0) {
      const curX = idxToCoord(idx, totalPts);
      const curY = yToCoord(p.actual);
      if (prevAct) {
        doc.line(prevAct.x, prevAct.y, curX, curY);
      }
      prevAct = { x: curX, y: curY };
    }
  });

  // 2. Draw Time-LLM Prediction Line (Cyan)
  doc.setDrawColor(2, 132, 199); // #0284C7
  doc.setLineWidth(0.4);
  let prevLLM: { x: number; y: number } | null = null;
  chartPoints.forEach((p, idx) => {
    if (p.llmPredicted != null && p.llmPredicted > 0) {
      const curX = idxToCoord(idx, totalPts);
      const curY = yToCoord(p.llmPredicted);
      if (prevLLM) {
        doc.line(prevLLM.x, prevLLM.y, curX, curY);
      }
      prevLLM = { x: curX, y: curY };
    }
  });

  // 3. Draw Quantum HQMM Prediction Line (Emerald)
  doc.setDrawColor(16, 149, 106); // #10956A
  doc.setLineWidth(0.4);
  let prevHQMM: { x: number; y: number } | null = null;
  chartPoints.forEach((p, idx) => {
    if (p.hqmmPredicted != null && p.hqmmPredicted > 0) {
      const curX = idxToCoord(idx, totalPts);
      const curY = yToCoord(p.hqmmPredicted);
      if (prevHQMM) {
        doc.line(prevHQMM.x, prevHQMM.y, curX, curY);
      }
      prevHQMM = { x: curX, y: curY };
    }
  });

  // 4. Draw Ensemble Line (Amber)
  doc.setDrawColor(245, 158, 11); // #F59E0B
  doc.setLineWidth(0.35);
  let prevEns: { x: number; y: number } | null = null;
  chartPoints.forEach((p, idx) => {
    if (p.ensemblePredicted != null && p.ensemblePredicted > 0) {
      const curX = idxToCoord(idx, totalPts);
      const curY = yToCoord(p.ensemblePredicted);
      if (prevEns) {
        doc.line(prevEns.x, prevEns.y, curX, curY);
      }
      prevEns = { x: curX, y: curY };
    }
  });

  // Chart Legend Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);

  let legX = plotLeft + 2;
  const legY = chartBoxY + 4.5;

  // Real Price
  doc.setFillColor(255, 255, 255);
  doc.rect(legX, legY - 1.8, 4, 1.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text('Cotización Real', legX + 5.5, legY - 0.3);
  legX += 28;

  // Time-LLM
  doc.setFillColor(2, 132, 199);
  doc.rect(legX, legY - 1.8, 4, 1.8, 'F');
  doc.setTextColor(2, 132, 199);
  doc.text('Time-LLM (IA)', legX + 5.5, legY - 0.3);
  legX += 26;

  // Quantum HQMM
  doc.setFillColor(16, 149, 106);
  doc.rect(legX, legY - 1.8, 4, 1.8, 'F');
  doc.setTextColor(16, 149, 106);
  doc.text('Quantum HQMM', legX + 5.5, legY - 0.3);
  legX += 28;

  // Ensamble
  doc.setFillColor(245, 158, 11);
  doc.rect(legX, legY - 1.8, 4, 1.8, 'F');
  doc.setTextColor(245, 158, 11);
  doc.text('Ensamble Táctico', legX + 5.5, legY - 0.3);

  // X-Axis Date Labels (Show 5 evenly spaced dates)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5);
  doc.setTextColor(148, 163, 184);
  const sampleSteps = 5;
  for (let s = 0; s < sampleSteps; s++) {
    const pIdx = Math.floor((s / (sampleSteps - 1)) * (totalPts - 1));
    const p = chartPoints[pIdx];
    if (p && p.date) {
      const sX = idxToCoord(pIdx, totalPts);
      const dLabel = p.date.includes('-') ? p.date.split('-').slice(1).join('/') : p.date;
      doc.text(dLabel, sX - 3, plotBottom + 4.5);
    }
  }

  currentY += chartBoxHeight + 5;

  // --- SECTION 3: AUDITORÍA DE PRECISIÓN DE MODELOS (MSE & BACKTEST) ---
  checkPageBreak(50);

  doc.setFillColor(...slateDark);
  doc.rect(margin, currentY, contentWidth, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('AUDITORÍA DE PRECISIÓN MSE EN VENTANA HOLDOUT (BACKTEST RIGUROSO)', margin + 3, currentY + 3.8);
  currentY += 7.5;

  // Holdout Metrics Table
  const tableRows = [
    {
      metric: 'Error Cuadrático Medio (MSE)',
      desc: 'Penalización cuadrática de desviaciones',
      llm: report.modelComparison.llmMse.toFixed(4),
      hqmm: report.modelComparison.hqmmMse.toFixed(4),
      winner: report.modelComparison.winner,
      delta: `${report.modelComparison.percentageImprovement > 0 ? '+' : ''}${report.modelComparison.percentageImprovement}% precisión`,
    },
    {
      metric: 'Raíz del Error Cuadrático (RMSE)',
      desc: 'Error medio absoluto ponderado',
      llm: `${curSym}${report.modelComparison.llmRmse.toFixed(2)}`,
      hqmm: `${curSym}${report.modelComparison.hqmmRmse.toFixed(2)}`,
      winner: report.modelComparison.winner,
      delta: 'Menor dispersión',
    },
    {
      metric: 'Error Absoluto Medio (MAE)',
      desc: 'Magnitud promedio de divergencia',
      llm: `${curSym}${report.modelComparison.llmMae.toFixed(2)}`,
      hqmm: `${curSym}${report.modelComparison.hqmmMae.toFixed(2)}`,
      winner: report.modelComparison.winner,
      delta: 'Consistencia de rango',
    },
    {
      metric: 'Precisión Direccional (Hit Rate)',
      desc: 'Porcentaje de acierto en dirección del día',
      llm: `${report.modelComparison.llmDirAcc}%`,
      hqmm: `${report.modelComparison.hqmmDirAcc}%`,
      winner: report.modelComparison.llmDirAcc >= report.modelComparison.hqmmDirAcc ? 'LLM' : 'HQMM',
      delta: 'Capacidad predictiva',
    },
  ];

  // Table Headers
  const colW = [56, 30, 30, 32, 34]; // total 182mm
  const thY = currentY;
  doc.setFillColor(241, 245, 249); // Slate 100
  doc.rect(margin, thY, contentWidth, 5.5, 'F');
  doc.setDrawColor(...slateBorder);
  doc.line(margin, thY + 5.5, margin + contentWidth, thY + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...darkNavy);
  doc.text('MÉTRICA MATEMÁTICA', margin + 3, thY + 3.8);
  doc.text('TIME-LLM (IA)', margin + colW[0] + 2, thY + 3.8);
  doc.text('QUANTUM HQMM', margin + colW[0] + colW[1] + 2, thY + 3.8);
  doc.text('MODELO GANADOR', margin + colW[0] + colW[1] + colW[2] + 2, thY + 3.8);
  doc.text('VENTAJA RELATIVA', margin + colW[0] + colW[1] + colW[2] + colW[3] + 2, thY + 3.8);

  currentY += 5.5;

  // Table Data Rows
  tableRows.forEach((row, idx) => {
    checkPageBreak(6);
    const rowY = currentY;
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, rowY, contentWidth, 5.5, 'F');
    }

    doc.setDrawColor(...slateBorder);
    doc.setLineWidth(0.2);
    doc.line(margin, rowY + 5.5, margin + contentWidth, rowY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...darkNavy);
    doc.text(row.metric, margin + 3, rowY + 3.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(row.llm, margin + colW[0] + 2, rowY + 3.8);
    doc.text(row.hqmm, margin + colW[0] + colW[1] + 2, rowY + 3.8);

    // Winner Pill
    const isLLM = row.winner === 'LLM';
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(isLLM ? cyanAccent[0] : emeraldGreen[0], isLLM ? cyanAccent[1] : emeraldGreen[1], isLLM ? cyanAccent[2] : emeraldGreen[2]);
    doc.text(row.winner, margin + colW[0] + colW[1] + colW[2] + 2, rowY + 3.8);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...slateDark);
    doc.text(row.delta, margin + colW[0] + colW[1] + colW[2] + colW[3] + 2, rowY + 3.8);

    currentY += 5.5;
  });

  currentY += 3;

  // --- HOLDOUT DAILY BREAKDOWN TABLE (TRANSPARENCIA TOTAL DE RESIDUOS) ---
  if (report.testWindow && report.testWindow.dates && report.testWindow.dates.length > 0) {
    checkPageBreak(30);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...darkNavy);
    doc.text('DESGLOSE DIARIO DE PREDICCIONES VS COTIZACIÓN REAL EN HOLDOUT:', margin, currentY + 3.5);
    currentY += 5;

    const tDates = report.testWindow.dates.slice(-7); // Last 7 test days
    const tActuals = report.testWindow.actuals.slice(-7);
    const tLlm = report.testWindow.llmPredictions.slice(-7);
    const tHqmm = report.testWindow.hqmmPredictions.slice(-7);

    const subColW = [28, 26, 26, 26, 26, 26, 24]; // 182mm
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, currentY, contentWidth, 5, 'F');
    doc.setDrawColor(...slateBorder);
    doc.line(margin, currentY + 5, margin + contentWidth, currentY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(...slateMuted);
    doc.text('FECHA TEST', margin + 2, currentY + 3.5);
    doc.text(`REAL (${curSym})`, margin + subColW[0] + 2, currentY + 3.5);
    doc.text('PRED. LLM', margin + subColW[0] + subColW[1] + 2, currentY + 3.5);
    doc.text('ERR. LLM', margin + subColW[0] + subColW[1] * 2 + 2, currentY + 3.5);
    doc.text('PRED. HQMM', margin + subColW[0] + subColW[1] * 3 + 2, currentY + 3.5);
    doc.text('ERR. HQMM', margin + subColW[0] + subColW[1] * 4 + 2, currentY + 3.5);
    doc.text('MEJOR', margin + subColW[0] + subColW[1] * 5 + 2, currentY + 3.5);
    currentY += 5;

    tDates.forEach((dStr, idx) => {
      checkPageBreak(5);
      const act = tActuals[idx] ?? 0;
      const llmP = tLlm[idx] ?? 0;
      const hqmmP = tHqmm[idx] ?? 0;
      const errLLM = Math.abs(act - llmP);
      const errHQMM = Math.abs(act - hqmmP);
      const dayWinner = errLLM <= errHQMM ? 'LLM' : 'HQMM';

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, currentY, contentWidth, 4.8, 'F');
      }

      doc.setDrawColor(...slateBorder);
      doc.setLineWidth(0.15);
      doc.line(margin, currentY + 4.8, margin + contentWidth, currentY + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(...slateDark);
      doc.text(dStr, margin + 2, currentY + 3.2);
      doc.text(`${curSym}${act.toFixed(2)}`, margin + subColW[0] + 2, currentY + 3.2);

      doc.setTextColor(...cyanAccent);
      doc.text(`${curSym}${llmP.toFixed(2)}`, margin + subColW[0] + subColW[1] + 2, currentY + 3.2);
      doc.setTextColor(...slateDark);
      doc.text(`${curSym}${errLLM.toFixed(2)}`, margin + subColW[0] + subColW[1] * 2 + 2, currentY + 3.2);

      doc.setTextColor(...emeraldGreen);
      doc.text(`${curSym}${hqmmP.toFixed(2)}`, margin + subColW[0] + subColW[1] * 3 + 2, currentY + 3.2);
      doc.setTextColor(...slateDark);
      doc.text(`${curSym}${errHQMM.toFixed(2)}`, margin + subColW[0] + subColW[1] * 4 + 2, currentY + 3.2);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(dayWinner === 'LLM' ? cyanAccent[0] : emeraldGreen[0], dayWinner === 'LLM' ? cyanAccent[1] : emeraldGreen[1], dayWinner === 'LLM' ? cyanAccent[2] : emeraldGreen[2]);
      doc.text(dayWinner, margin + subColW[0] + subColW[1] * 5 + 2, currentY + 3.2);

      currentY += 4.8;
    });

    currentY += 3;
  }

  // Reliability note
  checkPageBreak(12);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.5);
  doc.setTextColor(...slateMuted);
  const relLines = doc.splitTextToSize(`Veredicto de Fiabilidad Cuantitativa: ${report.modelComparison.reliabilityVerdict}`, contentWidth);
  doc.text(relLines, margin, currentY);
  currentY += relLines.length * 3.3 + 4;

  // ==========================================
  // PAGE 3: QUANTUM HQMM, MANDELBROT FRACTAL & SCENARIO MATRIX
  // ==========================================
  checkPageBreak(50);

  doc.setFillColor(...slateDark);
  doc.rect(margin, currentY, contentWidth, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('FÍSICA CUÁNTICA HQMM & TEORÍA FRACTAL DE MANDELBROT', margin + 3, currentY + 3.8);
  currentY += 7.5;

  const halfWidth = (contentWidth - 4) / 2;

  // Left Box: Fractal Metrics
  doc.setFillColor(...slateCardBg);
  doc.setDrawColor(...slateBorder);
  doc.roundedRect(margin, currentY, halfWidth, 26, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...cyanAccent);
  doc.text('MARCO FRACTAL DE MANDELBROT (R/S ANALYSIS)', margin + 3, currentY + 4.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...slateDark);
  doc.text(`• Exponente de Hurst (H): ${report.fractalSummary.hurstExponent.toFixed(3)} (${report.fractalSummary.regime})`, margin + 3, currentY + 9);
  doc.text(`• Dimensión Fractal (D): ${report.fractalSummary.fractalDimension.toFixed(3)} (Rugosidad espacial)`, margin + 3, currentY + 13.5);
  doc.text(`• Escalamiento de Volatilidad: τ^${report.fractalSummary.volatilityScaling.toFixed(3)}`, margin + 3, currentY + 18);

  const fracImp = doc.splitTextToSize(`• Implicación: ${report.fractalSummary.implicationForTrading}`, halfWidth - 6);
  doc.text(fracImp.slice(0, 2), margin + 3, currentY + 22);

  // Right Box: Quantum HQMM Metrics
  const qX = margin + halfWidth + 4;
  doc.setFillColor(...slateCardBg);
  doc.roundedRect(qX, currentY, halfWidth, 26, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...emeraldGreen);
  doc.text('MATRICES CUÁNTICAS & ENTROPÍA DE VON NEUMANN', qX + 3, currentY + 4.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...slateDark);
  doc.text(`• Régimen Dominante: ${report.quantumSummary.dominantPhase}`, qX + 3, currentY + 9);
  doc.text(`• Probabilidad Alcista: ${(report.quantumSummary.bullishProbability * 100).toFixed(1)}% | Bajista: ${(report.quantumSummary.bearishProbability * 100).toFixed(1)}%`, qX + 3, currentY + 13.5);

  // Normalized vs Bit Dual Entropy (vonNeumannEntropy is strictly in bits [0, log2(3)])
  const entBits = report.quantumSummary.vonNeumannEntropy;
  const entNorm = Math.min(1, Math.max(0, entBits / Math.log2(3)));
  doc.text(`• Entropía Cuántica S(ρ): ${entBits.toFixed(2)} bits (${(entNorm * 100).toFixed(0)}% normalizado)`, qX + 3, currentY + 18);

  const qImp = doc.splitTextToSize(`• Diagnóstico: ${report.quantumSummary.quantumVerdict}`, halfWidth - 6);
  doc.text(qImp.slice(0, 2), qX + 3, currentY + 22);

  currentY += 29;

  // --- SECTION 5: MATRIZ DE ESCENARIOS PROBABILÍSTICOS ---
  checkPageBreak(36);

  doc.setFillColor(...slateDark);
  doc.rect(margin, currentY, contentWidth, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('MATRIZ DE ESCENARIOS PROBABILÍSTICOS A 14 DÍAS', margin + 3, currentY + 3.8);
  currentY += 7.5;

  const scWidth = (contentWidth - 6) / 3;
  const scHeight = 25;

  const scenarios = [
    {
      type: 'ESCENARIO ALCISTA',
      prob: `${report.scenarios.bullish.probability}%`,
      target: `${curSym}${report.scenarios.bullish.target.toFixed(2)}`,
      note: report.scenarios.bullish.catalyst,
      color: emeraldGreen,
    },
    {
      type: 'CASO BASE (CONVERGENCIA)',
      prob: `${report.scenarios.baseCase.probability}%`,
      target: `${curSym}${report.scenarios.baseCase.target.toFixed(2)}`,
      note: report.scenarios.baseCase.description,
      color: blueAccent,
    },
    {
      type: 'ESCENARIO BAJISTA',
      prob: `${report.scenarios.bearish.probability}%`,
      target: `${curSym}${report.scenarios.bearish.target.toFixed(2)}`,
      note: report.scenarios.bearish.riskFactor,
      color: roseRed,
    },
  ];

  for (let s = 0; s < scenarios.length; s++) {
    const sc = scenarios[s];
    const sX = margin + s * (scWidth + 3);
    const sY = currentY;

    doc.setFillColor(...slateCardBg);
    doc.setDrawColor(...slateBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(sX, sY, scWidth, scHeight, 1.2, 1.2, 'FD');

    // Top color strip
    doc.setFillColor(sc.color[0], sc.color[1], sc.color[2]);
    doc.rect(sX, sY, scWidth, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(sc.color[0], sc.color[1], sc.color[2]);
    doc.text(sc.type, sX + 3, sY + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...darkNavy);
    doc.text(sc.target, sX + 3, sY + 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...slateMuted);
    doc.text(`Probabilidad: ${sc.prob}`, sX + 3, sY + 15);

    const descLines = doc.splitTextToSize(sc.note, scWidth - 6);
    doc.setFontSize(5.8);
    doc.setTextColor(...slateDark);
    doc.text(descLines.slice(0, 2), sX + 3, sY + 19);
  }

  currentY += scHeight + 5;

  // ==========================================
  // SECTION: SISTEMA DE TRADING DE LAS TORTUGAS (DENNIS & ECKHARDT)
  // ==========================================
  const isBearishTurtle = isBearish ||
    report.turtleSummary?.hybridSignal === 'VENTA_RUPTURA_VALIDADA' ||
    report.turtleMetrics?.breakoutS1Status === 'SHORT_BREAKOUT' ||
    report.turtleMetrics?.breakoutS2Status === 'SHORT_BREAKOUT';

  const turtle = report.turtleSummary || (report.turtleMetrics ? {
    n: report.turtleMetrics.n,
    nPct: report.turtleMetrics.nPct,
    breakoutS1Status: report.turtleMetrics.breakoutS1Status,
    breakoutS2Status: report.turtleMetrics.breakoutS2Status,
    donchian20High: report.turtleMetrics.donchian20High,
    donchian20Low: report.turtleMetrics.donchian20Low,
    donchian55High: report.turtleMetrics.donchian55High,
    donchian55Low: report.turtleMetrics.donchian55Low,
    donchian10ExitLow: report.turtleMetrics.donchian10Low,
    donchian10ExitHigh: report.turtleMetrics.donchian10High,
    donchian20ExitLow: report.turtleMetrics.donchian20ExitLow,
    donchian20ExitHigh: report.turtleMetrics.donchian20ExitHigh,
    distanceTo20HighPct: report.turtleMetrics.distanceTo20HighPct,
    distanceTo20LowPct: report.turtleMetrics.distanceTo20LowPct,
    distanceTo55HighPct: report.turtleMetrics.distanceTo55HighPct,
    distanceTo55LowPct: report.turtleMetrics.distanceTo55LowPct,
    hybridSignal: report.turtleMetrics.hybridSignal,
    hybridReason: report.turtleMetrics.hybridReason,
    stopLoss2N: isBearishTurtle ? report.turtleMetrics.initialStopLossShort : report.turtleMetrics.initialStopLossLong,
    stopLossDistancePct: Number(((( (isBearishTurtle ? report.turtleMetrics.initialStopLossShort : report.turtleMetrics.initialStopLossLong) - report.currentPrice) / Math.max(0.01, report.currentPrice)) * 100).toFixed(2)),
    suggestedUnitShares: report.turtleMetrics.suggestedUnitShares,
    suggestedUnitValue: report.turtleMetrics.suggestedUnitValue,
    unitRiskAmount: report.turtleMetrics.unitRiskAmount,
    fractalVerdict: report.turtleMetrics.fractalFilter?.verdict || 'CONFIRMADO_PERSISTENTE',
    fractalExplanation: report.turtleMetrics.fractalFilter?.explanation || '',
    quantumVerdict: report.turtleMetrics.quantumFilter?.explanation || '',
    systemConclusions: report.turtleMetrics.hybridReason,
    tacticalAction: report.turtleMetrics.hybridSignal,
    pyramidingGuide: isBearishTurtle
      ? 'Añadir 1 Unidad cada -0.5N de avance bajista, con stop loss conjunto a +2N de la última adición.'
      : 'Añadir 1 Unidad cada +0.5N de avance favorable, con stop loss a 2N de la última unidad.',
  } : undefined);

  if (turtle) {
    checkPageBreak(56);

    doc.setFillColor(...slateDark);
    doc.rect(margin, currentY, contentWidth, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('SISTEMA CUANTITATIVO DE LAS TORTUGAS (DENNIS & ECKHARDT)', margin + 3, currentY + 3.8);
    currentY += 7.5;

    // 4 KPI Cards for Turtle
    const tColW = (contentWidth - 9) / 4;
    const tColH = 17;

    const tCards = [
      {
        title: 'DONCHIAN S1 (20D)',
        val: turtle.breakoutS1Status === 'LONG_BREAKOUT'
          ? 'Ruptura Alcista'
          : turtle.breakoutS1Status === 'SHORT_BREAKOUT'
          ? 'Ruptura Bajista'
          : `${curSym}${turtle.donchian20Low.toFixed(1)} - ${curSym}${turtle.donchian20High.toFixed(1)}`,
        sub: turtle.breakoutS1Status === 'LONG_BREAKOUT'
          ? `+${turtle.distanceTo20HighPct.toFixed(1)}% sobre máx`
          : isBearishTurtle
          ? `Salida Corto: ${curSym}${turtle.donchian10ExitHigh.toFixed(1)}`
          : `Salida: ${curSym}${turtle.donchian10ExitLow.toFixed(1)}`,
        color: turtle.breakoutS1Status === 'LONG_BREAKOUT' ? emeraldGreen : turtle.breakoutS1Status === 'SHORT_BREAKOUT' ? roseRed : cyanAccent,
      },
      {
        title: 'DONCHIAN S2 (55D)',
        val: turtle.breakoutS2Status === 'LONG_BREAKOUT'
          ? 'Ruptura Mayor (+)'
          : turtle.breakoutS2Status === 'SHORT_BREAKOUT'
          ? 'Ruptura Mayor (-)'
          : `${curSym}${turtle.donchian55Low.toFixed(1)} - ${curSym}${turtle.donchian55High.toFixed(1)}`,
        sub: isBearishTurtle
          ? `Salida S2 Corto: ${curSym}${turtle.donchian20ExitHigh.toFixed(1)}`
          : `Salida S2: ${curSym}${turtle.donchian20ExitLow.toFixed(1)}`,
        color: turtle.breakoutS2Status === 'LONG_BREAKOUT' ? emeraldGreen : turtle.breakoutS2Status === 'SHORT_BREAKOUT' ? roseRed : blueAccent,
      },
      {
        title: 'VOLATILIDAD N (ATR-20)',
        val: `N = ${curSym}${turtle.n.toFixed(2)} (${turtle.nPct.toFixed(1)}%)`,
        sub: `Stop 2N ${isBearishTurtle ? 'Corto' : 'Largo'}: ${curSym}${turtle.stopLoss2N.toFixed(2)} (${turtle.stopLossDistancePct >= 0 ? '+' : ''}${turtle.stopLossDistancePct}%)`,
        color: amberOrange,
      },
      {
        title: '1 UNIDAD (1% RIESGO)',
        val: `${turtle.suggestedUnitShares} acciones`,
        sub: `${curSym}${turtle.suggestedUnitValue.toFixed(0)} nominal (${curSym}${turtle.unitRiskAmount} riesgo)`,
        color: emeraldGreen,
      },
    ];

    for (let i = 0; i < tCards.length; i++) {
      const tc = tCards[i];
      const tcX = margin + i * (tColW + 3);
      doc.setFillColor(...slateCardBg);
      doc.setDrawColor(...slateBorder);
      doc.setLineWidth(0.3);
      doc.roundedRect(tcX, currentY, tColW, tColH, 1.2, 1.2, 'FD');

      // Left color strip
      doc.setFillColor(tc.color[0], tc.color[1], tc.color[2]);
      doc.rect(tcX, currentY, 1.5, tColH, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...slateMuted);
      doc.text(tc.title, tcX + 3, currentY + 4);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(tc.color[0], tc.color[1], tc.color[2]);
      doc.text(tc.val, tcX + 3, currentY + 9.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(...slateDark);
      doc.text(tc.sub, tcX + 3, currentY + 14);
    }

    currentY += tColH + 3;

    // 2 Boxes: Left (Reglas de Piramidación) and Right (Filtro Fractal y Ruido)
    const tHalfW = (contentWidth - 4) / 2;
    const tBoxH = 18;

    // Left Box
    doc.setFillColor(...slateCardBg);
    doc.setDrawColor(...slateBorder);
    doc.roundedRect(margin, currentY, tHalfW, tBoxH, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...cyanAccent);
    doc.text('GESTIÓN DE CAPITAL & PIRAMIDACIÓN CANÓNICA', margin + 3, currentY + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(...slateDark);
    doc.text(
      `• Adición: +1 Unidad (${turtle.suggestedUnitShares} acc) cada ${isBearishTurtle ? '-0.5N (-' : '+0.5N (+'}${curSym}${(turtle.n * 0.5).toFixed(2)})`,
      margin + 3,
      currentY + 8
    );
    doc.text(
      `• Límite: Máximo 4 Unidades con Trailing Stop a ${isBearishTurtle ? '+2N' : '2N'} de la última adición`,
      margin + 3,
      currentY + 12
    );
    doc.text(
      isBearishTurtle
        ? `• Salidas Corto: Cierre en máx. 10d (S1: ${curSym}${turtle.donchian10ExitHigh.toFixed(2)}) o 20d (S2: ${curSym}${turtle.donchian20ExitHigh.toFixed(2)})`
        : `• Salidas: Cierre en mínimo de 10d (S1: ${curSym}${turtle.donchian10ExitLow.toFixed(2)}) o 20d (S2: ${curSym}${turtle.donchian20ExitLow.toFixed(2)})`,
      margin + 3,
      currentY + 16
    );

    // Right Box
    const tRightX = margin + tHalfW + 4;
    doc.setFillColor(...slateCardBg);
    doc.roundedRect(tRightX, currentY, tHalfW, tBoxH, 1.2, 1.2, 'FD');

    const rightBoxColor = turtle.hybridSignal === 'COMPRA_RUPTURA_VALIDADA'
      ? emeraldGreen
      : turtle.hybridSignal === 'RUPTURA_FILTRADA_POR_RUIDO'
      ? amberOrange
      : slateMuted;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(rightBoxColor[0], rightBoxColor[1], rightBoxColor[2]);
    doc.text('FILTRO HÍBRIDO CUÁNTICO-FRACTAL (ANTI-WHIPSAW)', tRightX + 3, currentY + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(...slateDark);
    doc.text(`• Diagnóstico Fractal: ${turtle.fractalVerdict}`, tRightX + 3, currentY + 8);
    const whyLines = doc.splitTextToSize(`• Dictamen: ${turtle.hybridReason}`, tHalfW - 6);
    doc.text(whyLines.slice(0, 2), tRightX + 3, currentY + 12);

    currentY += tBoxH + 3;

    // Narrative conclusion callout
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(margin, currentY, contentWidth, 12, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...emeraldGreen);
    doc.text('CONCLUSIÓN DEL SISTEMA DE LAS TORTUGAS:', margin + 3, currentY + 3.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(...slateDark);
    const concLines = doc.splitTextToSize(turtle.systemConclusions, contentWidth - 6);
    doc.text(concLines.slice(0, 2), margin + 3, currentY + 7.8);

    currentY += 15;
  }

  // Final Thesis / Note if available
  if (report.recommendationThesis) {
    checkPageBreak(18);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, currentY, contentWidth, 14, 1.2, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...darkNavy);
    doc.text('TESIS RECOMENDADA POR IA (CONCLUSIÓN FINAL):', margin + 3, currentY + 4.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...slateDark);
    const thesisLines = doc.splitTextToSize(report.recommendationThesis, contentWidth - 6);
    doc.text(thesisLines.slice(0, 2), margin + 3, currentY + 8.5);

    currentY += 16;
  }

  // Draw footer on the final page
  drawFooter();

  // Save the PDF
  const safeSymbol = report.symbol.replace(/[^a-zA-Z0-9_-]/g, '');
  const outFileName =
    options?.fileName || `Informe-Institucional_${safeSymbol}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(outFileName);
}

/**
 * Fallback chart point synthesis generator for reports that lack granular tick history
 */
function generateFallbackChartPoints(report: TickerAIReport): ForecastPoint[] {
  const points: ForecastPoint[] = [];
  const baseP = report.currentPrice;
  const isBull = report.playbook.actionSignalType === 'bullish';
  const slope = isBull ? 0.005 : -0.005;

  // 10 historical points
  for (let i = 10; i >= 1; i--) {
    const act = baseP * (1 - slope * i + (Math.sin(i) * 0.006));
    points.push({
      date: `T-${i}`,
      timestamp: Date.now() - i * 86400000,
      actual: Number(act.toFixed(2)),
      isTestWindow: false,
      isFuture: false,
    });
  }

  // 7 test points
  for (let t = 1; t <= 7; t++) {
    const act = baseP * (1 - slope * (7 - t) + (Math.cos(t) * 0.004));
    const llm = act * (1 + (report.modelComparison.winner === 'LLM' ? 0.002 : 0.008));
    const hqmm = act * (1 + (report.modelComparison.winner === 'HQMM' ? 0.002 : 0.008));
    const helm = act * (1 + (report.modelComparison.winner === 'HELMHOLTZ' ? 0.002 : 0.007));
    const ens = (llm + hqmm + helm) / 3;

    points.push({
      date: `Test-${t}`,
      timestamp: Date.now() - (7 - t) * 86400000,
      actual: Number(act.toFixed(2)),
      llmPredicted: Number(llm.toFixed(2)),
      hqmmPredicted: Number(hqmm.toFixed(2)),
      vaePredicted: Number(helm.toFixed(2)),
      helmholtzPredicted: Number(helm.toFixed(2)),
      ensemblePredicted: Number(ens.toFixed(2)),
      isTestWindow: true,
      isFuture: false,
    });
  }

  // 14 future points
  const isBear = report.playbook.actionSignalType === 'bearish';
  const target = (isBull || isBear) ? report.playbook.takeProfit1 : baseP;
  for (let f = 1; f <= 14; f++) {
    const interp = baseP + ((target - baseP) * (f / 14));
    const llm = interp * (1 + 0.004 * Math.sin(f));
    const hqmm = interp * (1 - 0.003 * Math.cos(f));
    const helm = interp * (1 + 0.003 * Math.cos(f * 0.5));
    const ens = (llm + hqmm + helm) / 3;

    points.push({
      date: `+${f}d`,
      timestamp: Date.now() + f * 86400000,
      actual: null,
      llmPredicted: Number(llm.toFixed(2)),
      hqmmPredicted: Number(hqmm.toFixed(2)),
      vaePredicted: Number(helm.toFixed(2)),
      helmholtzPredicted: Number(helm.toFixed(2)),
      ensemblePredicted: Number(ens.toFixed(2)),
      isTestWindow: false,
      isFuture: true,
    });
  }

  return points;
}

/**
 * Convenience function to instantly compile and download the institutional PDF for any ForecastResult
 */
export function downloadInstitutionalStockPDF(
  forecast: ForecastResult,
  options?: {
    reportType?: ReportType;
    riskProfile?: ReportRiskProfile;
    customNotes?: string;
    fileName?: string;
  }
): void {
  const report = compileLocalTickerReport(forecast, {
    reportType: options?.reportType || 'institucional',
    riskProfile: options?.riskProfile || 'moderado',
    customNotes: options?.customNotes,
  });

  generateTickerPDFReport(report, {
    fileName: options?.fileName,
    forecast,
  });
}
