import { jsPDF } from 'jspdf';

/**
 * High-precision institutional PDF generator for the Exhaustive Quantitative Manual
 * of the Hybrid Time-LLM & HQMM System.
 *
 * Implements rigorous typography, multi-page layout control, structured parameter
 * tables, clean mathematical blocks, and Wall Street quantitative memorandum styling.
 * Guaranteed 100% coverage matching all screen sections in ManualView.tsx.
 */
export function generateManualPDF(): void {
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

  type RGBColor = readonly [number, number, number];

  // Color Palette
  const darkNavy: RGBColor = [15, 23, 42];      // #0F172A
  const slateDark: RGBColor = [30, 41, 59];     // #1E293B
  const slateMuted: RGBColor = [100, 116, 139]; // #64748B
  const slateBorder: RGBColor = [226, 232, 240];// #E2E8F0
  const lightBg: RGBColor = [248, 250, 252];    // #F8FAFC
  const cyanAccent: RGBColor = [2, 132, 199];   // #0284C7
  const blueAccent: RGBColor = [37, 99, 235];   // #2563EB
  const emeraldGreen: RGBColor = [16, 149, 106];// #10956A
  const amberOrange: RGBColor = [217, 119, 6];  // #D97706
  const roseRed: RGBColor = [225, 29, 72];      // #E11D48
  const fuchsiaPurple: RGBColor = [192, 38, 211]; // #C026D3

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
      'Manual de Referencia Cuantitativa • Time-LLM & Hidden Quantum Markov Model (HQMM)',
      margin,
      footerY + 1
    );

    const pageStr = `Página ${pageNumber}`;
    doc.text(pageStr, pageWidth - margin - doc.getTextWidth(pageStr), footerY + 1);
  }

  function drawSubHeader(): void {
    doc.setFillColor(...lightBg);
    doc.rect(margin, currentY, contentWidth, 7, 'F');
    doc.setDrawColor(...slateBorder);
    doc.setLineWidth(0.2);
    doc.line(margin, currentY + 7, pageWidth - margin, currentY + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...cyanAccent);
    doc.text('MANUAL TÉCNICO CUANTITATIVO', margin + 3, currentY + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...slateMuted);
    const dateStr = 'Sistema Híbrido Cuántico-Estadístico';
    doc.text(dateStr, pageWidth - margin - 3 - doc.getTextWidth(dateStr), currentY + 4.8);

    currentY += 12;
  }

  function renderH1(title: string): void {
    checkPageBreak(16);
    doc.setFillColor(...slateDark);
    doc.roundedRect(margin, currentY, contentWidth, 9, 1.5, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text(title.toUpperCase(), margin + 4, currentY + 6.2);

    currentY += 13;
  }

  function renderH2(title: string, accentColor: RGBColor = cyanAccent): void {
    checkPageBreak(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...accentColor);
    doc.text(title, margin, currentY);

    doc.setDrawColor(...accentColor);
    doc.setLineWidth(0.4);
    doc.line(margin, currentY + 1.5, margin + 40, currentY + 1.5);

    currentY += 6;
  }

  function renderParagraph(text: string, spaceAfter = 3.5): void {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...slateDark);

    const lines = doc.splitTextToSize(text, contentWidth);
    const heightNeeded = lines.length * 4.2;
    checkPageBreak(heightNeeded + spaceAfter);

    doc.text(lines, margin, currentY);
    currentY += heightNeeded + spaceAfter;
  }

  function renderBullet(boldPrefix: string, text: string): void {
    const bulletX = margin + 2;
    const textStartX = margin + 6;
    const availableWidth = contentWidth - 8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const prefix = boldPrefix + ': ';
    const prefixWidth = doc.getTextWidth(prefix);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);

    const words = text.split(' ');
    const firstLineWords: string[] = [];
    let wordIndex = 0;

    while (wordIndex < words.length) {
      const candidate = (firstLineWords.length > 0 ? firstLineWords.join(' ') + ' ' : '') + words[wordIndex];
      if (doc.getTextWidth(candidate) <= availableWidth - prefixWidth) {
        firstLineWords.push(words[wordIndex]);
        wordIndex++;
      } else {
        break;
      }
    }

    const firstLineText = firstLineWords.join(' ');
    const remainingText = words.slice(wordIndex).join(' ');
    const subsequentLines = remainingText ? doc.splitTextToSize(remainingText, availableWidth) : [];

    const totalLinesCount = 1 + subsequentLines.length;
    const lineHeight = 4.2;
    const heightNeeded = totalLinesCount * lineHeight;

    checkPageBreak(heightNeeded + 2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...cyanAccent);
    doc.text('•', bulletX, currentY);

    doc.setTextColor(...slateDark);
    doc.text(prefix, textStartX, currentY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...slateDark);
    if (firstLineText) {
      doc.text(firstLineText, textStartX + prefixWidth, currentY);
    }

    let lineY = currentY + lineHeight;
    for (const subLine of subsequentLines) {
      doc.text(subLine, textStartX, lineY);
      lineY += lineHeight;
    }

    currentY += heightNeeded + 2;
  }

  function renderCalloutBox(title: string, contentLines: string[], color: RGBColor = cyanAccent): void {
    const boxInnerWidth = contentWidth - 14;
    const lineHeight = 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    const allWrappedLines: string[] = [];
    for (const rawLine of contentLines) {
      const split = doc.splitTextToSize(rawLine, boxInnerWidth);
      for (const line of split) {
        allWrappedLines.push(line);
      }
    }

    const linesHeight = allWrappedLines.length * lineHeight;
    const totalHeight = 8 + linesHeight + 4;
    checkPageBreak(totalHeight + 4);

    doc.setFillColor(...lightBg);
    doc.setDrawColor(...color);
    doc.setLineWidth(0.5);
    doc.roundedRect(margin, currentY, contentWidth, totalHeight, 2, 2, 'FD');

    doc.setFillColor(...color);
    doc.rect(margin, currentY, 2.5, totalHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...color);
    doc.text(title, margin + 7, currentY + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...darkNavy);

    let textY = currentY + 10.5;
    for (const wrappedLine of allWrappedLines) {
      doc.text(wrappedLine, margin + 7, textY);
      textY += lineHeight;
    }

    currentY += totalHeight + 4;
  }

  function renderTable(
    headers: string[],
    widths: number[],
    rows: string[][],
    alignments: ('left' | 'center' | 'right')[] = []
  ): void {
    const headerHeight = 6.5;

    checkPageBreak(headerHeight + 15);

    doc.setFillColor(...slateDark);
    doc.rect(margin, currentY, contentWidth, headerHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);

    let xPos = margin;
    headers.forEach((h, idx) => {
      const w = widths[idx];
      const align = alignments[idx] || 'left';
      let textX = xPos + 2;
      if (align === 'center') textX = xPos + w / 2 - doc.getTextWidth(h) / 2;
      if (align === 'right') textX = xPos + w - doc.getTextWidth(h) - 2;

      doc.text(h, textX, currentY + 4.5);
      xPos += w;
    });

    currentY += headerHeight;

    rows.forEach((row, rIdx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);

      const cellLinesList: string[][] = row.map((cell, cIdx) => {
        const w = widths[cIdx];
        const maxCellWidth = Math.max(w - 4, 10);
        return doc.splitTextToSize(cell, maxCellWidth);
      });

      const maxLinesInRow = Math.max(...cellLinesList.map((lines) => lines.length), 1);
      const rowLineHeight = 3.6;
      const rowHeight = Math.max(5.5, maxLinesInRow * rowLineHeight + 2);

      checkPageBreak(rowHeight + 2);

      const isEven = rIdx % 2 === 0;
      doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
      doc.rect(margin, currentY, contentWidth, rowHeight, 'F');

      doc.setDrawColor(...slateBorder);
      doc.setLineWidth(0.2);
      doc.line(margin, currentY + rowHeight, margin + contentWidth, currentY + rowHeight);

      doc.setTextColor(...slateDark);

      let rxPos = margin;
      row.forEach((_, cIdx) => {
        const w = widths[cIdx];
        const align = alignments[cIdx] || 'left';
        const lines = cellLinesList[cIdx];

        let cellY = currentY + 3.6;
        lines.forEach((line) => {
          let textX = rxPos + 2;
          if (align === 'center') textX = rxPos + w / 2 - doc.getTextWidth(line) / 2;
          if (align === 'right') textX = rxPos + w - doc.getTextWidth(line) - 2;

          doc.text(line, textX, cellY);
          cellY += rowLineHeight;
        });

        rxPos += w;
      });

      currentY += rowHeight;
    });

    currentY += 4;
  }

  // ==========================================
  // COVER / HEADER PAGE 1
  // ==========================================

  // Title Box
  doc.setFillColor(...darkNavy);
  doc.roundedRect(margin, currentY, contentWidth, 32, 2.5, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('MANUAL DE REFERENCIA TÉCNICA Y OPERATIVA', margin + 6, currentY + 9);

  doc.setFontSize(9.5);
  doc.setTextColor(...cyanAccent);
  doc.text('Sistema Cuantitativo Híbrido Time-LLM & Hidden Quantum Markov Model (HQMM)', margin + 6, currentY + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    'Fundamentos Teóricos, Mecánica de Estrategias, Catálogo de Parámetros y Guía de Secciones',
    margin + 6,
    currentY + 22
  );

  doc.setFontSize(7);
  doc.setTextColor(...slateMuted);
  doc.text('Versión 4.2 • Análisis Predictivo No Lineal y Validación Holdout Fuera de Muestra', margin + 6, currentY + 28);

  currentY += 38;

  // Executive Abstract
  renderCalloutBox(
    'SINOPSIS EJECUTIVA DEL SISTEMA',
    [
      '• Arquitectura Dual: Combina inferencia tokenizada no lineal (Time-LLM) con operadores de densidad en espacio de Hilbert (HQMM).',
      '• Superación del Paseo Aleatorio: Integra memoria de largo alcance de Mandelbrot mediante el Exponente de Hurst H.',
      '• Calibración Bayesiana Objetiva: Pondera proyecciones según el inverso del Error Cuadrático Medio (MSE) en ventana holdout.',
      '• Cotas Cuánticas en Tiempo Real: Monitorea rupturas de R1/R2, soporte S1/S2 y reversión al Pivote P.',
      '• Estrategias Convexas: Incorpora el Sistema de las Tortugas y el detector de colas pesadas Outlier Hunter.',
    ],
    blueAccent
  );

  // ==========================================
  // PARTE I: FUNDAMENTOS TEÓRICOS
  // ==========================================
  renderH1('Parte I: Fundamentos Teóricos y Modelos Cuantitativos');

  renderH2('1. Modelo Time-LLM (Modelos de Lenguaje para Series Temporales)');
  renderParagraph(
    'El modelo Time-LLM procesa secuencias de cotizaciones financieras mediante técnicas de tokenización continua y embedding contextual. ' +
    'En lugar de asumir linealidad gaussiana estacionaria (como los modelos ARIMA o GARCH clásicos), transforma la serie temporal de precios ' +
    'en retornos logarítmicos continuos r_t = ln(P_t / P_{t-1}) agrupados en parches (patches) temporales.'
  );

  renderBullet('Reconocimiento No Lineal', 'Identifica dinámicas complejas de giro tendencial, consolidaciones y aceleraciones pre-ruptura.');
  renderBullet('Embedding Contextual', 'Inyecta medias móviles (SMA-7, SMA-21), osciladores de fuerza relativa (RSI-14) y volatilidad histórica.');
  renderBullet('Dispersión Condicional 95%', 'Genera proyecciones con bandas de confianza acotadas por la desviación típica condicional (Z = 1.96).');

  renderH2('2. Hidden Quantum Markov Model (HQMM - Mecánica Cuántica en Finanzas)');
  renderParagraph(
    'Un Modelo Cuántico Oculto de Markov generaliza los HMM tradicionales utilizando el formalismo de la mecánica cuántica en un espacio ' +
    'de Hilbert tridimensional complejo H = C^3. El estado instantáneo del activo se describe mediante la Matriz de Densidad rho(t).'
  );

  renderCalloutBox(
    'FORMALISMO MATEMÁTICO DEL HQMM',
    [
      '• Base de Estados Puros: |0> = Régimen Alcista (Bull), |1> = Régimen Bajista (Bear), |2> = Superposición / Volátil',
      '• Matriz de Densidad: rho(t) in C^3x3, con Traza Tr(rho) = 1, rho = rho^dagger (Hermitiana) y autovalores lambda_k >= 0',
      '• Operadores de Kraus: M(r_t) = sum_j sqrt(L(r_t | mu_j, sigma_j)) * e^(i*theta(r_t)) |j><j|',
      '• Filtro de Estado: rho(t) = D[ U * M(r_t) * rho(t-1) * M^dagger(r_t) * U^dagger ] / Tr(...)',
      '• Entropía de Von Neumann: S(rho) = -Tr(rho * log2(rho)) = -sum lambda_k * log2(lambda_k)',
    ],
    amberOrange
  );

  renderParagraph(
    'A diferencia de los modelos markovianos clásicos con probabilidades disjuntas, los términos no diagonales de rho(t) representan ' +
    'coherencias cuánticas. Estas permiten modelar fenómenos de interferencia constructiva o destructiva entre expectativas alcistas y bajistas, ' +
    'reflejando con exactitud la indecisión y los agrupamientos de volatilidad en zonas de soporte y resistencia.'
  );

  renderH2('3. Geometría Fractal de Mandelbrot y Análisis Multiescala R/S');
  renderParagraph(
    'El Exponente de Hurst (H) cuantifica la persistencia de memoria temporal mediante el ajuste multiescala del Rango Reescalado E[R(tau)/S(tau)] = C * tau^H. ' +
    'La Dimensión Fractal resultante se calcula como D = 2 - H.'
  );

  renderTable(
    ['Rango Exponente H', 'Régimen Fractal', 'Dimensión D', 'Implicación Cuantitativa y Operativa'],
    [32, 38, 26, 86],
    [
      ['H > 0.55', 'Persistente (Memoria Larga)', '1.0 < D < 1.45', 'Inercia direccional; favorece seguimiento de tendencia (Trend-Following).'],
      ['H < 0.45', 'Antipersistente (Reversión)', '1.55 < D < 2.0', 'Alta alternancia oscilatoria; favorece estrategias de reversión a la media.'],
      ['0.45 <= H <= 0.55', 'Paseo Aleatorio (Browniano)', 'D approx 1.50', 'Ausencia de correlación serial; eficiencia de mercado; reducir apalancamiento.'],
    ],
    ['center', 'center', 'center', 'left']
  );

  renderH2('4. Validación Empírica en Ventana Holdout (Test Window)');
  renderParagraph(
    'El sistema reserva las últimas 15 a 30 sesiones como ventana ciega de prueba. En este tramo se evalúan de forma no sesgada: ' +
    'MSE (Error Cuadrático Medio), RMSE (en unidades monetarias del activo), MAE (Error Absoluto Medio), MAPE (Error Porcentual) ' +
    'y MDA (Precisión Direccional en porcentaje de aciertos al predecir subidas/bajadas).'
  );

  renderH2('5. Autoencoder Variacional Temporal (Temporal VAE) y Regularización ELBO');
  renderParagraph(
    'El Autoencoder Variacional Temporal proyecta secuencias financieras multidimensionales hacia una distribución ' +
    'normal multivariante latente z ~ N(mu(x), sigma^2(x)) mediante el Truco de Reparametrización z = mu + sigma * epsilon. ' +
    'Optimiza la Cota Inferior de Evidencia (ELBO) combinando el error de reconstrucción cuadrático con la divergencia KL ' +
    'frente a un prior N(0, I). Incorpora beta-annealing y Free-Bits para prevenir el colapso posterior (Posterior Collapse), ' +
    'generando proyecciones Monte Carlo estables y sensorizando anomalías microestructurales en el espacio latente.'
  );

  renderCalloutBox(
    'OBJETIVO VARIACIONAL ELBO Y TRUCO DE REPARAMETRIZACIÓN',
    [
      '• Función Objetivo ELBO: L_ELBO = E_q[log p(x|z)] - beta * D_KL( q(z|x) || p(z) )',
      '• Divergencia KL Analítica: D_KL = -0.5 * sum [ 1 + log(sigma_j^2) - mu_j^2 - sigma_j^2 ]',
      '• Truco de Reparametrización: z = mu_phi(x) + sigma_phi(x) * epsilon, con epsilon ~ N(0, I)',
      '• Detector de Anomalías: Disparos de error de reconstrucción (>1.65sigma) alertan de rupturas falsas o trampas de mercado',
    ],
    fuchsiaPurple
  );

  renderH2('6. Microestructura y Estimador de Spread Implícito de Corwin-Schultz (2012)');
  renderParagraph(
    'Aísla el coste de fricción de horquilla Bid-Ask empleando exclusivamente los precios diarios High y Low, ' +
    'aprovechando que los máximos están dominados por compras al Ask y los mínimos por ventas al Bid.'
  );

  renderCalloutBox(
    'FORMULACIÓN EXACTA CORWIN-SCHULTZ (JOURNAL OF FINANCE, 2012)',
    [
      '• Varianza 1 Día: beta = [ln(H1/L1)]^2 + [ln(H2/L2)]^2',
      '• Varianza 2 Días: gamma = [ln(max(H1, H2) / min(L1, L2))]^2',
      '• Constante de Escala: c = 3 - 2*sqrt(2) ≈ 0.171572875',
      '• Parámetro alpha = (sqrt(2*beta) - sqrt(beta)) / c - sqrt(gamma / c)',
      '• Spread Implícito S = 2 * (exp(alpha) - 1) / (1 + exp(alpha))  [Truncado a 0 si alpha < 0]',
      '• Ratio de Viabilidad Edge: Edge_Ratio = Target_Profit_% / (2 * S_%)  [Exigido >= 5.0x]',
      '• Colchón Anti-Barrido de Stop-Loss: SL_Colchon = 1.5 * S_nominal',
    ],
    emeraldGreen
  );

  // ==========================================
  // PARTE II: ESTRATEGIAS Y PARÁMETROS
  // ==========================================
  renderH1('Parte II: Mecánica de Estrategias y Catálogo de Parámetros');

  renderH2('1. Metodología y Formulación Matemática de los Niveles Cuánticos (R1, R2, P, S1, S2)');
  renderParagraph(
    'A diferencia de los soportes y resistencias estáticos clásicos o retrocesos fijos de Fibonacci, los 5 niveles cuánticos ' +
    'del sistema se recalculan dinámicamente integrando la evolución unitaria de la matriz de densidad cuántica rho(t) en C^3, ' +
    'el operador de interferencia cuántica constructiva/destructiva y la ley de escalado de dispersión fractal de Mandelbrot (tau^H).'
  );

  renderCalloutBox(
    'ECUACIONES EXACTAS DEL MOTOR CUÁNTICO-FRACTAL (HQMM LEVELS)',
    [
      '• Deriva Cuántica Esperada (tau): E[r_tau] = ∑(rho_kk * mu_k) / Tr(rho) + Delta_interferencia',
      '  donde Delta_interferencia = [(rho_00 - rho_11) / Tr(rho)] * 2 * |Re(rho_01)| * sqrt(|mu_0 * mu_1|) * 0.25',
      '• Volatilidad Instantánea: sigma_tau = sqrt( ∑(rho_kk * sigma_k^2) / Tr(rho) )',
      '• Ley de Escalado Fractal de Mandelbrot: sigma(tau) = sigma_tau * tau^H (donde H es el exp. de Hurst)',
      '• Pivote Cuántico Central: P = P_actual * e^(E[r_1])  [Deriva unitaria pura a 1 sesion]',
      '• Resistencia Inmediata 95%: R1 = P_actual * e^(E[r_1] + 1.96 * sigma_1)  [Cota superior tau=1]',
      '• Soporte Inmediato 95%: S1 = P_actual * e^(E[r_1] - 1.96 * sigma_1)  [Cota inferior tau=1]',
      '• Resistencia Fractal (Techo): R2 = max_(tau in [1,5]) [ P_tau * e^(+1.96 * sigma_tau * tau^H) ]',
      '• Soporte Crítico (Suelo): S2 = min_(tau in [1,5]) [ P_tau * e^(-1.96 * sigma_tau * tau^H) ]',
    ],
    cyanAccent
  );

  renderTable(
    ['Nivel', 'Denominación', 'Expresión Matemática', 'Horizonte', 'Función Cuantitativa y Disparador'],
    [16, 38, 48, 20, 60],
    [
      ['R2', 'Resistencia Fractal Extendida', 'max_(tau<=5) [ P_tau * e^(+1.96*sigma*tau^H) ]', 'tau in [1, 5]', 'Techo de dispersión fractal a 5 días; objetivo de toma de ganancias.'],
      ['R1', 'Resistencia Cuántica Inmediata', 'P_actual * e^(E[r_1] + 1.96*sigma_1)', 'tau = 1', 'Banda superior 95%. Un cierre por encima confirma escape alcista (Breakout).'],
      ['P', 'Pivote Cuántico Central', 'P_actual * e^(E[r_1])', 'tau = 1', 'Esperanza matemática pura U*rho*U_dag. Eje que separa sesgo alcista de bajista.'],
      ['S1', 'Soporte Cuántico Inmediato', 'P_actual * e^(E[r_1] - 1.96*sigma_1)', 'tau = 1', 'Banda inferior 95%. Perforarlo dispara alerta crítica de Breakdown.'],
      ['S2', 'Soporte Cuántico Crítico', 'min_(tau<=5) [ P_tau * e^(-1.96*sigma*tau^H) ]', 'tau in [1, 5]', 'Suelo extremo de sobreventa a 5 sesiones; nivel de contención institucional.'],
    ],
    ['center', 'left', 'left', 'center', 'left']
  );

  renderH2('2. Estrategia de Cruce de Cotas Cuánticas (HQMM Level Crossing)');
  renderBullet('Ruptura de Resistencia R1 (Breakout)', 'Confirmada si Precio > R1 con Probabilidad Bull > 40% y Entropía S(rho) < 1.45. R1 pasa a operar como soporte dinámico con objetivo en R2.');
  renderBullet('Perforación de Soporte S1 (Breakdown)', 'Activada si Precio < S1. Dispara advertencia crítica visual y sonora, indicando pérdida de contención y riesgo de caída a S2.');
  renderBullet('Reversión Cuántica al Pivote P', 'En régimen antipersistente (H < 0.48), desviaciones superiores al 3.0% respecto al Pivote P habilitan entradas contrarias hacia la media.');
  renderBullet('Estado de Testeo (Testing)', 'Si |Precio - Nivel| / Nivel <= 1.2%, se señaliza estado de testeo activo ante inminente ruptura o rechazo.');

  renderH2('3. Filtro de Régimen por Matriz de Densidad Cuántica');
  renderBullet('Señal Fuerte Alcista', 'Probabilidad rho_00 >= 50%, Entropía S(rho) <= 1.35 bits (alta coherencia) y cruce alcista SMA-7 > SMA-21.');
  renderBullet('Filtro de Abstención (Decoherencia)', 'Si rho_22 > 45% o S(rho) > 1.48 bits, el mercado está en superposición caótica; se prohíben nuevas entradas.');

  renderH2('4. Catálogo Completo de Parámetros Cuantitativos');
  renderParagraph('A continuación se desglosan todos los parámetros operativos y matemáticos del motor algorítmico:');

  renderTable(
    ['Parámetro', 'Símbolo / Variable', 'Defecto', 'Rango Operativo', 'Mecánica y Efecto en el Sistema'],
    [32, 28, 20, 26, 76],
    [
      ['Capital Inicial', 'initialCapital', '10.000 €', '> 0', 'Base monetaria de la simulación y dimensionamiento de órdenes.'],
      ['Take Profit', 'takeProfitPct', '+8.5%', '2.0% a 25.0%', 'Umbral de subida desde el precio de entrada para toma de beneficio.'],
      ['Stop Loss', 'stopLossPct', '-4.0%', '1.0% a 12.0%', 'Pérdida máxima tolerada por posición para protección de capital.'],
      ['Retención Mínima', 'minHoldDays', '2 días', '1 a 10 días', 'Días mínimos de permanencia para filtrar fluctuaciones intradiarias.'],
      ['Sobrecompra RSI', 'rsiOverboughtThreshold', '76', '65 a 85', 'Nivel de RSI-14 que bloquea compras e incita a toma de ganancias.'],
      ['Sobreventa RSI', 'rsiOversoldThreshold', '42', '25 a 45', 'Nivel de RSI-14 que habilita compras con soporte cuántico activo.'],
      ['Tasa Efecto Túnel', 'tunnelingRate (omega)', '0.08', '0.02 a 0.18', 'Acoplamiento unitario entre Bull y Bear; regulado por el exponente H.'],
      ['Tasa Decoherencia', 'decoherenceRate (gamma)', '0.04', '0.01 a 0.10', 'Pérdida de coherencia cuántica por fricción ambiental del mercado.'],
      ['Deriva Alcista', 'mu[0]', '+0.15% día', '0.05% a 0.40%', 'Retorno diario esperado del estado Bull; calibrado con retornos positivos.'],
      ['Deriva Bajista', 'mu[1]', '-0.18% día', '-0.50% a -0.05%', 'Retorno diario esperado del estado Bear; calibrado con retornos negativos.'],
      ['Ventana Momentum', 'Ventana Reciente', '22 sesiones', '10 a 40 días', 'Ponderación 65% reciente vs 35% semestral para evitar sesgos alcistas.'],
      ['Nivel Confianza Z', 'Z-Score', '1.96', '1.645 a 2.576', 'Multiplicador de dispersión condicional para las bandas del 95%.'],
      ['Spread Corwin-Schultz', 'CS_Spread (S)', '0.18%', '0.02% a 1.50%', 'Spread Bid-Ask efectivo estimado a partir de máximos y mínimos diarios.'],
      ['Edge / Fricción CS', 'Edge_Ratio_CS', '>= 5.0x', '1.0x a 30.0x', 'Ratio de rentabilidad neta: Distancia al TP dividida entre el coste ida y vuelta.'],
      ['Colchón SL CS', 'SL_Buffer_CS', '1.5 * S', '1.0*S a 2.5*S', 'Margen de seguridad añadido al Stop Loss para mitigar barridos por horquilla.'],
    ],
    ['left', 'left', 'center', 'center', 'left']
  );

  renderH2('5. El Sistema de las Tortugas (Dennis & Eckhardt) y Síntesis Cuántico-Fractal');
  renderParagraph(
    'Implementa la disciplina estricta de seguimiento de tendencia del célebre experimento de 1983, repensada para el mercado moderno mediante filtros de memoria fractal Mandelbrot y coherencia HQMM.'
  );

  renderCalloutBox(
    'REGLAS DE GESTIÓN MONETARIA Y TÁCTICA DEL SISTEMA DE LAS TORTUGAS',
    [
      '• Volatilidad N (ATR20): N_t = (19 * N_{t-1} + TR_t) / 20. Representa la fluctuación típica diaria.',
      '• Sizing por Unidad (1% Riesgo): Acciones_Unidad = ⌊ (Capital * 0.01) / N ⌋. Iguala el riesgo absoluto entre activos.',
      '• Sistema 1 (S1 - 20d): Entrada en la ruptura del máximo de 20 días; salida al perforar el mínimo de 10 días o por Stop de 2N.',
      '• Sistema 2 (S2 - 55d): Entrada en la ruptura del máximo de 55 días; salida al perforar el mínimo de 20 días o por Stop de 2N.',
      '• Piramidación en Tendencia: Añade 1 Unidad cada +0.5N de ganancia (máx. 4 Unidades) elevando el Stop a -2N de la última entrada.',
      '• Filtro Fractal (Hurst H > 0.54): Elimina los falsos breakouts durante consolidaciones de mercado lateral.',
      '• Filtro de Entropía HQMM (S < 0.85): Valida que la matriz cuántica tenga la coherencia direccional adecuada.',
    ],
    amberOrange
  );

  renderH2('6. La Estrategia Outlier Hunter y la Asimetría Convexa');
  renderParagraph(
    'Aprovecha las leyes de potencia de colas pesadas no gaussianas descubiertas por Mandelbrot, buscando capturar anomalías extremas con ratios R/R asimétricos de 1:5 a 1:10.'
  );

  renderCalloutBox(
    'MECÁNICA DEL CAZADOR DE ANOMALÍAS (OUTLIER HUNTER)',
    [
      '• Diagnóstico de Colas Pesadas: Kurtosis K > 1.2 o Exponente de cola de Hill alpha < 3.0 (distribución leptocúrtica).',
      '• Muelle de Compresión (Squeeze): Ancho Donchian 20d en el percentil 25% inferior histórico (acumulación de energía).',
      '• Confirmación Variacional: Exponente Hurst H > 0.54 y Anomalía de Reconstrucción VAE S >= 1.4sigma.',
      '• Ejecución Convexa Sin Take Profit Estático: Stop Trailing fijado a -2N desde el máximo alcanzado para dejar correr las ganancias.',
    ],
    roseRed
  );

  renderH2('7. Cálculo Unificado del Score Táctico de los Tickers (0 a 100 pts)');
  renderParagraph(
    'El Score Táctico es el rating cuantitativo canónico que evalúa y jerarquiza la oportunidad operativa de cada ticker en la plataforma (Escáner de Índices, Mi Cartera, Comparador IA y Dashboard Individual).'
  );

  renderTable(
    ['Pilar Cuantitativo', 'Rango Pts', 'Fórmula / Algoritmo Evaluador', 'Impacto Operativo'],
    [40, 22, 64, 64],
    [
      ['1. Vector Predictivo Time-LLM', '0 a 35 pts', 'Score_Vector = min(35, round((14 + r_proj * 2.8) * (0.6 + 0.4 * Confianza)))', 'Pondera el rendimiento proyectado a 14d y certeza de la red.'],
      ['2. Coherencia Cuántica HQMM', '0 a 25 pts', 'Score_Quantum = min(25, round(P_bull * 15 + Bonus_Coherencia_S))', 'Pondera probabilidad Bull y baja entropía S(rho) < 0.85.'],
      ['3. Asimetría Riesgo / Recompensa', '0 a 25 pts', 'Score_RR = min(25, round((Ratio_RR / 2.5) * 18 + Bonus_SL_6%))', 'Evalúa relación R/R = TP1/SL y penaliza Stops holgados.'],
      ['4. Inercia Hurst & Regularización VAE', '0 a 15 pts', 'Score_Hurst = min(15, round(Base_Hurst + (Régimen_Armónico ? 3 : 0)))', 'Premia la inercia fractal H > 0.50 y coherencia latente del VAE.'],
    ],
    ['left', 'center', 'left', 'left']
  );

  renderCalloutBox(
    'FÓRMULAS EXACTAS Y EJEMPLO RESUELTO DEL SCORE TÁCTICO',
    [
      '• Pilar 1 (Vector 35d): Score_Vector = round(min(35, max(0, (14 + r_proj * 2.8) * (0.6 + 0.4 * Confianza)))) para r_proj >= 0.',
      '• Pilar 2 (HQMM 25d): Bonus_Coherencia = S < 0.85 ? ((0.85 - S) / 0.85) * 10 : 0. Score_Quantum = round(min(25, P_Bull * 15 + Bonus_Coherencia)).',
      '• Pilar 3 (R/R 25d): Base_RR = (Ratio_RR / 2.5) * 18. Bonus_SL = SL% <= 6.0% ? 5 : 2. Score_RR = round(min(25, Base_RR + Bonus_SL)).',
      '• Pilar 4 (Hurst 15d): Raw_Hurst = H > 0.50 ? 6 + ((H - 0.50)/0.20)*6 : 6 - ((0.50 - H)/0.20)*4. Score_Hurst = round(min(15, Raw_Hurst + (Armonico ? 3 : 0))).',
      '• Ejemplo Resuelto (ASML): r_proj = +8.5%, C = 0.80 -> 35pts | P_Bull = 0.70, S = 0.34 -> 17pts | R/R = 2.43, SL = 3.5% -> 23pts | H = 0.62 -> 13pts | TOTAL = 88 pts (Fuerte).',
    ],
    blueAccent
  );

  renderCalloutBox(
    'RANGOS Y CÓDIGO DE COLORES DEL SCORE TÁCTICO',
    [
      '• 85 a 100 pts (Fuerte - Esmeralda): Convicción máxima alineada en los 4 pilares. Selección prioritaria para compras.',
      '• 65 a 84 pts (Moderado - Cian): Perspectiva cuantitativa favorable. Aceptable para acumular con Stop Loss estándar.',
      '• 45 a 64 pts (Neutral - Ámbar): Señales contrapuestas o bajo ratio R/R. Vigilancia sin apertura de nuevas compras.',
      '• 0 a 44 pts (Débil - Carmín): Desfavorable o con dominancia bajista. Evitar o considerar liquidación.',
    ],
    cyanAccent
  );

  // ==========================================
  // PARTE III: GUÍA DE SECCIONES Y PANTALLAS
  // ==========================================
  renderH1('Parte III: Descripción de Secciones, Pantallas y Gráficos');

  renderH2('1. Barra Superior y Controles Globales (Header)');
  renderBullet('Buscador de Ticker', 'Admite cualquier símbolo internacional (IBEX 35, Nasdaq, S&P 500) con selector rápido de valores líderes.');
  renderBullet('Campana Central de Notificaciones', 'Indicador numérico dinámico con parpadeo carmín cuando ocurren cruces críticos de soporte S1.');
  renderBullet('Botón Re-analizar', 'Fuerza el recálculo en tiempo real de matrices de densidad, fractales y previsiones LLM.');
  renderBullet('Botón Informe PDF', 'Acceso directo al generador institucional de dictámenes ejecutivos.');

  renderH2('2. Ficha de Cotización Principal (StockOverview)');
  renderParagraph(
    'Muestra la cotización en tiempo real, cambio porcentual, volumen, rango 52 semanas y la insignia de coherencia cuántica ' +
    '(ej. "HQMM: Ruptura R1 (+1.4%)", "HQMM: Perforación S1 (-0.8%)" o "HQMM: Coherencia Cuántica OK").'
  );

  renderH2('3. Monitor de Notificaciones y Mapa Cuántico (HQMMVisualNotificationsBanner)');
  renderBullet('Tarjetas de Alerta', 'Señalizan severidad (Crítica, Alta, Media, Informativa), tipo de cruce y recomendación táctica.');
  renderBullet('Mapa Visual de Niveles Cuánticos', 'Barra interactiva continua que sitúa el precio actual respecto a S2, S1, P, R1 y R2.');
  renderBullet('Alerta Sonora Cuántica', 'Sintetizador Web Audio API que emite una señal audible configurable ante alertas críticas.');

  renderH2('4. Gráfica Interactiva Principal (ComparisonChart)');
  renderBullet('Curvas Graficadas', 'Cotización real (blanco), proyección Time-LLM (esmeralda), proyección HQMM (ámbar) y bandas de confianza 95%.');
  renderBullet('Líneas Horizontales Cuánticas', 'R1 (Resistencia, verde), P (Pivote, azul cielo) y S1 (Soporte, rojo/fucsia) con precio exacto.');
  renderBullet('Controles de Zoom y Brush', 'Botones de temporalidad (1M, 3M, 6M, Todo) y slider deslizante inferior para navegación por fechas.');

  renderH2('5. Scorecard de Precisión y Métricas de Error');
  renderParagraph(
    'Compara simultáneamente el MSE, RMSE, MAE, MAPE y Precisión Direccional de ambos modelos en la ventana de test, ' +
    'otorgando una insignia dorada de victoria al modelo con menor error cuadrático medio.'
  );

  renderH2('6. Pantallas Especializadas de Navegación');
  renderBullet('Régimen Cuántico (QuantumRegimeView)', 'Evolución temporal de la matriz de densidad, probabilidades Bull/Bear/Superposición y gráfico de Entropía de Von Neumann.');
  renderBullet('Análisis Fractal (FractalAnalysisView)', 'Gráfica bilogarítmica R/S vs tau, estimación de pendiente de Hurst H, dimensión D y dictamen de persistencia.');
  renderBullet('Síntesis y Ensamble IA (AIModelSynthesisView)', 'Gráfico de radar comparativo de fortalezas, pesos bayesianos del ensamble y dictamen algorítmico integrado.');
  renderBullet('Simulación 6M & Buy and Hold (BacktestSimulationView)', 'Curva de patrimonio frente al benchmark pasivo, ratio Sharpe, Calmar, Max Drawdown y tabla exhaustiva de operaciones.');
  renderBullet('Escáner de Índices (IndexScannerView)', 'Radar de mercado completo (IBEX 35, EuroStoxx 50, Nasdaq 100, S&P 500) con ranking de oportunidades cuantitativas.');
  renderBullet('Mi Cartera (PortfolioView)', 'Seguimiento de activos favoritos con detección multiactivo de cruces de cotas HQMM en tiempo real.');
  renderBullet('Centro de Alertas (HQMMNotificationsCenterModal)', 'Bandeja centralizada de eventos cuánticos con filtros de severidad y descarte interactivo.');
  renderBullet('Informe Institucional (TickerReportSection)', 'Generación y descarga de dictamen ejecutivo en formato formal para comités de inversión.');

  // ==========================================
  // PARTE IV: REGLAS MNEMOTÉCNICAS Y GLOSARIO
  // ==========================================
  renderH1('Parte IV: Reglas Mnemotécnicas y Resumen Rápido');

  renderTable(
    ['Variable / Indicador', 'Valor Cuantitativo', 'Régimen de Mercado', 'Acción Táctica Recomendada'],
    [40, 36, 46, 60],
    [
      ['Exponente de Hurst H', 'H > 0.55', 'Inercia Tendencial (Memoria)', 'Seguir tendencia / Compras en roturas.'],
      ['Exponente de Hurst H', 'H < 0.45', 'Antipersistencia (Reversión)', 'Operar contra-tendencia / Vender resistencias.'],
      ['Entropía Von Neumann', 'S(rho) < 1.35 bits', 'Alta Coherencia Cuántica', 'Operar con convicción direccional normal.'],
      ['Entropía Von Neumann', 'S(rho) > 1.48 bits', 'Decoherencia / Superposición', 'Abstención / Reducir tamaño de posición.'],
      ['Cota Cuántica R1', 'Precio > R1', 'Ruptura Alcista Confirmada', 'Mantener largos; situar stop de protección en R1.'],
      ['Cota Cuántica S1', 'Precio < S1', 'Perforación de Soporte', 'Salida preventiva / Ejecutar Stop Loss.'],
      ['Pivote Cuántico P', 'Precio distanciado > 3%', 'Desequilibrio con H < 0.48', 'Entrada táctica buscando retorno al Pivote P.'],
    ],
    ['left', 'center', 'left', 'left']
  );

  // ==========================================
  // PARTE V: ARQUITECTURA PREDICTIVA AVANZADA
  // ==========================================
  renderH1('Parte V: Arquitectura Predictiva Avanzada & Mejoras Cuantitativas');

  renderH2('1. Red de Compuertas MoE Condicional al Régimen (Regime-Conditional MoE Gating)');
  renderParagraph(
    'Recalcula dinámicamente los pesos de Time-LLM, Quantum HQMM y VAE Temporal para cada paso de tiempo t=1..14 ' +
    'mediante una función softmax condicional basada en el Exponente de Hurst H, la Entropía de Von Neumann S(rho) y la Anomalía Latente del VAE.'
  );

  renderH2('2. Función de Pérdida Financiera Asimétrica (Linex Loss & Penalización Direccional)');
  renderParagraph(
    'Supera la simetría del MSE incorporando la función Linex L_asym = (2/a^2)*[exp(a*e_rel) - a*e_rel - 1], ' +
    'penalizando exponencialmente la sobre-predicción alcista en mercados bajistas para prevenir la compra en trampas de toros.'
  );

  renderH2('3. Volatilidad Realizada Garman-Klass & Desviación VWAP');
  renderParagraph(
    'Integra el estimador microestructural de Garman-Klass sigma_GK^2 = 0.5*ln(H/L)^2 - (2*ln(2)-1)*ln(C/O)^2, ' +
    'brindando una eficiencia 8x superior a la varianza Close-to-Close, junto al seguimiento de desviaciones del VWAP institucional.'
  );

  renderH2('4. Intervalos de Predicción Conformes (Split Conformal Prediction al 90%)');
  renderParagraph(
    'Genera bandas de predicción no paramétricas basadas en los residuos empíricos fuera de muestra q_90, ' +
    'garantizando matemáticamente un 90% de cobertura sin asunciones gaussianas.'
  );

  renderH2('5. VAE Temporal Condicional, β-Annealing y Mitigación de Posterior Collapse');
  renderParagraph(
    'Combina un programa de annealing monótono de beta con restricciones Free-Bits (tau = 0.05 nats) por dimensión, ' +
    'asegurando que el espacio latente mantenga alta capacidad informativa sin colapsar a ruido blanco pasivo.'
  );

  renderH2('6. Aprendizaje Adaptativo del Hamiltoniano Cuántico en HQMM');
  renderParagraph(
    'Auto-calibra dinámicamente el ángulo de tunelado omega y la tasa de decoherencia Lindblad gamma segun la volatilidad realizada y la frecuencia de saltos del activo.'
  );

  renderH2('7. Spread Implícito Corwin-Schultz y Viabilidad de Ejecución');
  renderParagraph(
    'Audita la viabilidad económica de las órdenes exigiendo que el ratio de beneficio frente al spread (Edge Ratio) supere las 5.0x de fricción.'
  );

  // ==========================================
  // PARTE VI: MATRIZ DE COHERENCIA DE SEÑALES
  // ==========================================
  renderH1('Parte VI: Coherencia de Señales: Señal IA vs. Comité IA');

  renderParagraph(
    'La divergencia entre la Señal IA en Mi Cartera/Escáner (ej. Compra Táctica) y el Dashboard (ej. Mantener/Neutral) ' +
    'responde a una arquitectura deliberada de dos niveles: timing táctico (3 Meses, cuantitativo puro) vs. ' +
    'visión estructural del ciclo anual (1 Año, híbrido con Gemini LLM y filtro macro).'
  );

  renderTable(
    ['Factor de Divergencia', 'Mi Cartera / Escáner', 'Dashboard Individual', 'Impacto Operativo'],
    [40, 42, 45, 55],
    [
      ['1. Ventana Temporal', '3 Meses (3MO)', '1 Año (1Y) por defecto', 'Rebote en soporte trimestral frente a consolidación anual.'],
      ['2. Filtro Macro', 'Excluido (100% Matemático)', 'Activo (Síntesis Gemini)', 'Modera a Neutral si hay incertidumbre de mercado.'],
      ['3. Auto-Calibración', 'Auto-calibrado activo (3MO)', 'Pesos estándar 50/50', 'Umbrales de convicción optimizados por backtest.'],
      ['4. Estado Posición', 'Consciente de Cartera', 'Entrada en Frío', 'Prioriza mantener si ya estás dentro de la posición.'],
      ['5. Perfil de Riesgo', 'Institucional Estándar', 'Configurable (Cons/Mod/Agr)', 'El perfil Conservador estrecha stops y exige más convicción.'],
    ],
    ['left', 'center', 'left', 'left']
  );

  renderParagraph(
    'Protocolo de Decisión: 1) Escáner de Índices como radar táctico (ratio TP/SL alto, H > 0.52). ' +
    '2) Dashboard para validar tendencia anual y catalizadores de riesgo. 3) Mi Cartera para seguimiento diario de niveles.'
  );

  renderH2('Umbral Estocástico de Von Neumann S* = 0.65 y Paradoja de Divergencia');

  renderParagraph(
    'El umbral crítico S* = 0.65 bits delimita el Régimen Coherente / Estado Puro (S <= 0.65) de la Superposición Estocástica (S > 0.65). ' +
    'Cuando la entropía es baja (ej. S = 0.12) y coexiste con Conflicto de Modelos (Time-LLM alcista vs. HQMM correctivo), el sistema formaliza ' +
    'una Divergencia Ortogonal de Modelos. La evaluación S = 0.12 vs. 0.65 certifica que el mercado NO está en ruido caótico, sino que existe ' +
    'una bifurcación estructural entre las arquitecturas de 512 sesiones (LLM) y 14 sesiones (HQMM), prescribiendo reducción de posición al 25-30%.'
  );

  renderTable(
    ['Entropía S(rho)', 'Consenso Modelos', 'Diagnóstico Estocástico', 'Sizing Táctico'],
    [35, 40, 60, 45],
    [
      ['S <= 0.65 (ej. 0.12)', 'Alto Consenso', 'Convergencia Coherente Óptima', '100% (Estándar)'],
      ['S <= 0.65 (ej. 0.12)', 'Conflicto Modelos', 'Divergencia Ortogonal de Modelos', '25-30% (Reducida)'],
      ['S > 0.65 (ej. 0.78)', 'Consenso Moderado', 'Falsa Coherencia / Riesgo Decoherencia', '50-70% (Moderada)'],
      ['S > 0.65 (ej. 0.85)', 'Conflicto Modelos', 'Superposición Estocástica Crítica', '0-25% (Esperar)'],
    ],
    ['center', 'center', 'left', 'center']
  );

  renderParagraph(
    'Nota de Cumplimiento Normativo: Este sistema está diseñado para soporte a la toma de decisiones cuantitativas y análisis estadístico avanzado. ' +
    'El rendimiento histórico y las simulaciones cuantitativas no garantizan resultados futuros.'
  );

  // Draw footer on last page
  drawFooter();

  // Save the document
  doc.save('Manual_Tecnico_HQMM_TimeLLM.pdf');
}
