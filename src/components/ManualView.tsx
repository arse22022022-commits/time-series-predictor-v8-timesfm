import React, { useState } from 'react';
import {
  BookOpen,
  Download,
  Printer,
  ArrowLeft,
  Search,
  Atom,
  Sparkles,
  Sliders,
  BarChart3,
  Layers,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Briefcase,
  TrendingUp,
  FileText,
  Clock,
  Compass,
  Activity,
  Droplets,
  ShieldCheck,
} from 'lucide-react';
import { generateManualPDF } from '../lib/manualPDFGenerator';

interface ManualViewProps {
  onBackToDashboard: () => void;
}

export const ManualView: React.FC<ManualViewProps> = ({ onBackToDashboard }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const handleDownloadPDF = () => {
    setIsDownloading(true);
    setDownloadNotice('Generando documento PDF de alta resolución...');
    setTimeout(() => {
      try {
        generateManualPDF();
        setDownloadNotice('¡PDF descargado con éxito!');
        setTimeout(() => setDownloadNotice(null), 4000);
      } catch (err) {
        console.error('Error al generar PDF del manual:', err);
        setDownloadNotice('Hubo un inconveniente al generar el PDF. Puedes usar la opción de imprimir.');
      } finally {
        setIsDownloading(false);
      }
    }, 250);
  };

  const handlePrint = () => {
    window.print();
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 pb-20 print:p-0 print:max-w-none print:m-0">
      {/* 1. Header and Action Toolbar (Hidden when printing) */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-6 backdrop-blur-md shadow-xl print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <button
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 text-cyan-400" />
                <span>Volver al Dashboard</span>
              </button>
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                Documentación Institucional
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-3">
              <BookOpen className="h-7 w-7 text-cyan-400 shrink-0" />
              Manual de Referencia Técnica y Operativa
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-4xl leading-relaxed">
              Fundamentos teóricos del modelo Time-LLM y HQMM, mecánica cuántica en espacios de Hilbert, geometría fractal, estrategias cuantitativas, catálogo de parámetros y guía exhaustiva de pantallas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              id="btn-manual-download-pdf"
              onClick={handleDownloadPDF}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs sm:text-sm font-bold transition shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>{isDownloading ? 'Generando PDF...' : 'Descargar en PDF'}</span>
            </button>

            <button
              id="btn-manual-print"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
              title="Abre el cuadro de diálogo del navegador para imprimir o Guardar como PDF"
            >
              <Printer className="h-4 w-4 text-slate-300" />
              <span>Imprimir / Guardar</span>
            </button>
          </div>
        </div>

        {downloadNotice && (
          <div className="mt-4 p-3 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-xs text-cyan-200 flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>{downloadNotice}</span>
          </div>
        )}
      </div>

      {/* 2. Main Layout: Left Navigation Index + Right Comprehensive Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sticky Index (Hidden on mobile / print) */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4 print:hidden">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-3 text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
              <span>Índice del Manual</span>
              <Compass className="h-3.5 w-3.5 text-cyan-400" />
            </div>

            <div className="relative mb-3">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                aria-label="Buscar tema o parámetro en el manual"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar tema o parámetro..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {searchQuery.trim() ? (
              <div className="space-y-1 text-xs mb-2">
                {(() => {
                  const q = searchQuery.trim().toLowerCase();
                  const indexItems = [
                    { id: 'parte-1', label: '1. Fundamentos Teóricos' },
                    { id: 'sec-time-llm', label: 'Time-LLM y Tokenización' },
                    { id: 'sec-hqmm', label: 'HQMM en Espacio de Hilbert' },
                    { id: 'sec-mandelbrot', label: 'Geometría Fractal y Hurst H' },
                    { id: 'sec-holdout', label: 'Validación Holdout & MSE' },
                    { id: 'sec-vae', label: 'VAE Temporal & Reg. Variacional' },
                    { id: 'sec-corwin-schultz-theory', label: 'Microestructura: Spread Corwin-Schultz' },
                    { id: 'parte-2', label: '2. Estrategias y Parámetros' },
                    { id: 'sec-levels-math', label: 'Cálculo de R1, R2, P, S1 y S2' },
                    { id: 'sec-level-crossing', label: 'Cruce de Cotas Cuánticas' },
                    { id: 'sec-regime-filter', label: 'Filtro por Matriz de Densidad' },
                    { id: 'sec-parameters-table', label: 'Catálogo de Parámetros' },
                    { id: 'sec-turtle-trading', label: 'Sistema de las Tortugas (S1/S2 & Filtro Fractal)' },
                    { id: 'sec-outlier-hunter', label: 'Estrategia Outlier Hunter & Convexidad' },
                    { id: 'sec-tactical-score', label: 'Score Táctico Unificado (0-100 pts)' },
                    { id: 'parte-3', label: '3. Guía de Pantallas y Gráficos' },
                    { id: 'sec-pantalla-grafica', label: 'Gráfica Interactiva y Cotas' },
                    { id: 'sec-pantalla-alertas', label: 'Banner de Alertas y Niveles' },
                    { id: 'sec-pantalla-vistas', label: 'Vistas Especializadas (1 a 8)' },
                    { id: 'parte-4', label: '4. Reglas Mnemotécnicas' },
                    { id: 'parte-5', label: '5. Mejoras Predictivas' },
                    { id: 'sec-moe-gating', label: 'MoE Gating Dinámico' },
                    { id: 'sec-asymmetric-loss', label: 'Pérdida Asimétrica Linex' },
                    { id: 'sec-garman-klass-vwap', label: 'Garman-Klass & VWAP' },
                    { id: 'sec-conformal-prediction', label: 'Predicción Conforme 90%' },
                  ].filter((item) => item.label.toLowerCase().includes(q));

                  if (indexItems.length === 0) {
                    return <p className="text-slate-500 px-2 py-1.5 italic">Sin coincidencias para "{searchQuery}"</p>;
                  }
                  return indexItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => scrollToSection(item.id)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-cyan-300 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
                    >
                      • {item.label}
                    </button>
                  ));
                })()}
              </div>
            ) : (

            <nav className="space-y-1 text-xs">
              <button
                onClick={() => scrollToSection('parte-1')}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 font-medium transition cursor-pointer"
              >
                1. Fundamentos Teóricos
              </button>
              <div className="pl-3 space-y-0.5 text-slate-400 border-l border-slate-800 ml-2">
                <button onClick={() => scrollToSection('sec-time-llm')} className="block py-1 hover:text-cyan-300">
                  • Time-LLM y Tokenización
                </button>
                <button onClick={() => scrollToSection('sec-hqmm')} className="block py-1 hover:text-cyan-300">
                  • HQMM en Espacio de Hilbert
                </button>
                <button onClick={() => scrollToSection('sec-mandelbrot')} className="block py-1 hover:text-cyan-300">
                  • Geometría Fractal y Hurst H
                </button>
                <button onClick={() => scrollToSection('sec-holdout')} className="block py-1 hover:text-cyan-300">
                  • Validación Holdout & MSE
                </button>
                <button onClick={() => scrollToSection('sec-vae')} className="block py-1 hover:text-fuchsia-300 font-semibold text-fuchsia-400">
                  • VAE Temporal &amp; Reg. Variacional
                </button>
                <button onClick={() => scrollToSection('sec-corwin-schultz-theory')} className="block py-1 hover:text-emerald-300 font-semibold text-emerald-400">
                  • Microestructura: Spread Corwin-Schultz
                </button>
              </div>

              <button
                onClick={() => scrollToSection('parte-2')}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 font-medium transition cursor-pointer mt-2"
              >
                2. Estrategias y Parámetros
              </button>
              <div className="pl-3 space-y-0.5 text-slate-400 border-l border-slate-800 ml-2">
                <button onClick={() => scrollToSection('sec-levels-math')} className="block py-1 hover:text-cyan-300">
                  • Cálculo de R1, R2, P, S1 y S2
                </button>
                <button onClick={() => scrollToSection('sec-level-crossing')} className="block py-1 hover:text-cyan-300">
                  • Cruce de Cotas Cuánticas
                </button>
                <button onClick={() => scrollToSection('sec-regime-filter')} className="block py-1 hover:text-cyan-300">
                  • Filtro por Matriz de Densidad
                </button>
                <button onClick={() => scrollToSection('sec-parameters-table')} className="block py-1 hover:text-cyan-300">
                  • Catálogo de Parámetros
                </button>
                <button onClick={() => scrollToSection('sec-turtle-trading')} className="block py-1 hover:text-amber-300 font-semibold text-amber-400">
                  • 🐢 Sistema de las Tortugas (S1/S2 & Filtro Fractal)
                </button>
                <button onClick={() => scrollToSection('sec-outlier-hunter')} className="block py-1 hover:text-amber-300 font-semibold text-amber-400">
                  • ⚡ Estrategia Outlier Hunter &amp; Convexidad
                </button>
                <button onClick={() => scrollToSection('sec-tactical-score')} className="block py-1 hover:text-cyan-300 font-semibold text-cyan-400">
                  • 🎯 Score Táctico Unificado (0-100 pts)
                </button>
              </div>

              <button
                onClick={() => scrollToSection('parte-3')}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 font-medium transition cursor-pointer mt-2"
              >
                3. Guía de Pantallas y Gráficos
              </button>
              <div className="pl-3 space-y-0.5 text-slate-400 border-l border-slate-800 ml-2">
                <button onClick={() => scrollToSection('sec-pantalla-grafica')} className="block py-1 hover:text-cyan-300">
                  • Gráfica Interactiva y Cotas
                </button>
                <button onClick={() => scrollToSection('sec-pantalla-alertas')} className="block py-1 hover:text-cyan-300">
                  • Banner de Alertas y Niveles
                </button>
                <button onClick={() => scrollToSection('sec-pantalla-vistas')} className="block py-1 hover:text-cyan-300">
                  • Vistas Especializadas (1 a 8)
                </button>
              </div>

              <button
                onClick={() => scrollToSection('parte-4')}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 font-medium transition cursor-pointer mt-2"
              >
                4. Reglas Mnemotécnicas
              </button>

              <button
                onClick={() => scrollToSection('parte-5')}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-cyan-300 hover:text-white hover:bg-slate-800/80 font-bold transition cursor-pointer mt-2 flex items-center justify-between"
              >
                <span>5. Mejoras Predictivas</span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">NUEVO</span>
              </button>
              <div className="pl-3 space-y-0.5 text-slate-400 border-l border-slate-800 ml-2">
                <button onClick={() => scrollToSection('sec-moe-gating')} className="block py-1 hover:text-cyan-300 text-left">
                  • MoE Gating Dinámico
                </button>
                <button onClick={() => scrollToSection('sec-asymmetric-loss')} className="block py-1 hover:text-cyan-300 text-left">
                  • Pérdida Asimétrica Linex
                </button>
                <button onClick={() => scrollToSection('sec-garman-klass-vwap')} className="block py-1 hover:text-cyan-300 text-left">
                  • Garman-Klass &amp; VWAP
                </button>
                <button onClick={() => scrollToSection('sec-conformal-prediction')} className="block py-1 hover:text-cyan-300 text-left">
                  • Predicción Conforme 90%
                </button>
                <button onClick={() => scrollToSection('sec-vae-regularization')} className="block py-1 hover:text-cyan-300 text-left">
                  • VAE Temporal &amp; Free-Bits
                </button>
                <button onClick={() => scrollToSection('sec-hamiltonian-tuning')} className="block py-1 hover:text-cyan-300 text-left">
                  • Hamiltoniano Adaptativo
                </button>
                <button onClick={() => scrollToSection('sec-corwin-schultz-advanced')} className="block py-1 hover:text-emerald-300 font-semibold text-emerald-400 text-left">
                  • 5.7 Spread Corwin-Schultz (2012)
                </button>
              </div>

              <button
                onClick={() => scrollToSection('parte-6')}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-emerald-300 hover:text-white hover:bg-slate-800/80 font-bold transition cursor-pointer mt-2 flex items-center justify-between"
              >
                <span>6. Coherencia de Señales</span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">CLAVE</span>
              </button>
              <div className="pl-3 space-y-0.5 text-slate-400 border-l border-slate-800 ml-2">
                <button onClick={() => scrollToSection('sec-senales-diferencias')} className="block py-1 hover:text-cyan-300 text-left">
                  • Señal IA vs. Comité IA
                </button>
                <button onClick={() => scrollToSection('sec-senales-5-factores')} className="block py-1 hover:text-cyan-300 text-left">
                  • 5 Factores de Divergencia
                </button>
                <button onClick={() => scrollToSection('sec-senales-operativa')} className="block py-1 hover:text-cyan-300 text-left">
                  • Protocolo Operativo
                </button>
                <button onClick={() => scrollToSection('sec-umbral-estocastico')} className="block py-1 hover:text-cyan-300 text-left text-purple-300">
                  • Umbral Estocástico S* = 0.65
                </button>
              </div>
            </nav>
            )}
          </div>
        </aside>

        {/* Right Comprehensive Manual Content */}
        <main className="lg:col-span-9 space-y-12 text-slate-300 text-sm sm:text-base leading-relaxed print:w-full print:text-black">
          {/* ========================================== */}
          {/* PARTE I: FUNDAMENTOS TEÓRICOS */}
          {/* ========================================== */}
          <section id="parte-1" className="space-y-6 pt-2">
            <div className="border-b border-slate-800 pb-3 flex items-center gap-3">
              <span className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 font-mono font-bold text-xs sm:text-sm border border-cyan-500/20">
                PARTE I
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Conceptos y Fundamentos Teóricos
              </h2>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              El sistema cuantitativo híbrido está diseñado para superar la hipótesis clásica del paseo aleatorio y la distribución normal de los retornos financieros. Combina el modelado de secuencias no lineales de los <strong className="text-white font-bold">Modelos de Lenguaje Grande aplicados a Series Temporales (Time-LLM)</strong> con el formalismo algebraico de la <strong className="text-white font-bold">Mecánica Cuántica en Espacios de Hilbert (HQMM)</strong> y la <strong className="text-white font-bold">Geometría Fractal de Mandelbrot</strong>.
            </p>

            {/* 1.1 Time-LLM */}
            <div id="sec-time-llm" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-400 font-bold font-mono text-base sm:text-lg">
                <Sparkles className="h-5 w-5 shrink-0" />
                <span>1.1 Modelo Time-LLM (Modelos de Lenguaje Grande para Series Temporales)</span>
              </div>
              <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                A diferencia de los modelos autorregresivos clásicos (ARIMA, VAR) que asumen estacionariedad y linealidad, el Time-LLM trata la serie histórica como una secuencia estructurada de tokens continuos:
              </p>
              <ul className="list-disc list-inside space-y-2.5 text-xs sm:text-sm text-slate-300 pl-1 leading-relaxed">
                <li>
                  <strong className="text-white font-bold">Tokenización Continua y Patching:</strong> La serie de cotizaciones se transforma en retornos logarítmicos continuos <code className="text-emerald-300 font-mono font-bold">r_t = ln(P_t / P_{'t-1'})</code> agrupados en parches de tiempo que preservan la estructura local del precio.
                </li>
                <li>
                  <strong className="text-white font-bold">Prompting Estructural &amp; Context Embedding:</strong> Se inyectan métricas técnicas clave (SMA-7, SMA-21, RSI-14 y volatilidad histórica) en el espacio de atención de la red para situar la fase del ciclo de mercado.
                </li>
                <li>
                  <strong className="text-white font-bold">Inferencia No Lineal:</strong> Mediante mecanismos de auto-atención multi-cabeza, detecta dinámicas complejas de giro tendencial, patrones de compresión y cambios súbitos de momento.
                </li>
                <li>
                  <strong className="text-white font-bold">Bandas de Confianza al 95%:</strong> Calcula las bandas proyectadas como <code className="text-emerald-300 font-mono font-bold">y_hat ± 1.96 · sigma_t</code>, representando la dispersión condicional de la distribución de retornos esperados.
                </li>
              </ul>
            </div>

            {/* 1.2 HQMM */}
            <div id="sec-hqmm" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 text-amber-400 font-bold font-mono text-base sm:text-lg">
                <Atom className="h-5 w-5 shrink-0" />
                <span>1.2 Hidden Quantum Markov Model (HQMM - Mecánica Cuántica en Finanzas)</span>
              </div>
              <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                El modelo cuántico sustituye el vector de probabilidades clásicas de un HMM por una <strong className="text-white font-bold">Matriz de Densidad ρ(t)</strong> en un espacio de Hilbert de tres dimensiones complejas <code className="text-amber-300 font-mono font-bold">H = C³</code>:
              </p>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs sm:text-sm text-amber-300 space-y-2 overflow-x-auto break-words">
                <div>• Base de Estados Puros: |0⟩ (Alcista / Bull), |1⟩ (Bajista / Bear), |2⟩ (Superposición / Volátil)</div>
                <div>• Matriz de Densidad: ρ(t) ∈ ℂ³ˣ³, Hermitiana, Tr(ρ) = 1, autovalores λ_k ≥ 0</div>
                <div>• Elementos Diagonales (ρ_00, ρ_11, ρ_22): Probabilidades marginales de cada régimen</div>
                <div>• Elementos No Diagonales (ρ_ij, i ≠ j): Coherencias e interferencias cuánticas entre estados</div>
                <div>• Operadores de Medición de Kraus: M(r_t) = ∑ √L(r_t | μ_j, σ_j) · e^(i θ(r_t)) |j⟩⟨j|</div>
                <div>• Filtro Cuántico: ρ(t) = D[ U · M(r_t) · ρ(t-1) · M†(r_t) · U† ] / Tr(...)</div>
                <div>• Entropía de Von Neumann: S(ρ) = -Tr(ρ log₂ ρ) = -∑ λ_k log₂(λ_k) [Bits: 0.00 a log₂(3) ≈ 1.585]</div>
                <div>• Escala Normalizada: S_norm = S(ρ) / log₂(3) ∈ [0.00, 1.00] (Umbral Crítico: 0.85 ≡ 1.35 bits)</div>
              </div>

              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                <strong className="text-white font-bold">Ventaja Cuantitativa:</strong> Los términos no diagonales de la matriz de densidad capturan la <strong className="text-amber-200 font-bold">interferencia cuántica</strong>. Permiten que el mercado coexista simultáneamente en estados de tensión alcista y presión bajista (típico en fases de acumulación o previas a rupturas), modelando con gran realismo los cambios de fase abruptos.
              </p>
            </div>

            {/* 1.3 Mandelbrot y Hurst */}
            <div id="sec-mandelbrot" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 text-cyan-400 font-bold font-mono text-base sm:text-lg">
                <Layers className="h-5 w-5 shrink-0" />
                <span>1.3 Geometría Fractal de Mandelbrot y Análisis Multiescala R/S</span>
              </div>
              <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                Para evaluar si los movimientos de precio poseen memoria histórica o constituyen mero ruido aleatorio, se calcula el <strong className="text-white font-bold">Exponente de Hurst (H)</strong> mediante el análisis del Rango Reescalado multiescala (R/S) propuesto por Benoit Mandelbrot:
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border border-slate-800">
                  <thead className="bg-slate-950 font-mono text-slate-200 border-b border-slate-800 font-bold">
                    <tr>
                      <th className="p-3">Exponente H</th>
                      <th className="p-3">Régimen Fractal</th>
                      <th className="p-3">Dimensión D = 2 - H</th>
                      <th className="p-3">Implicación Operativa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    <tr className="bg-slate-900/40">
                      <td className="p-3 font-mono font-bold text-emerald-400">H &gt; 0.55</td>
                      <td className="p-3 font-bold text-white">Persistente (Memoria Larga)</td>
                      <td className="p-3 font-mono">1.00 &lt; D &lt; 1.45</td>
                      <td className="p-3">Inercia direccional. Favorece estrategias de seguimiento de tendencia (*trend-following*).</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-3 font-mono font-bold text-rose-400">H &lt; 0.45</td>
                      <td className="p-3 font-bold text-white">Antipersistente (Reversión)</td>
                      <td className="p-3 font-mono">1.55 &lt; D &lt; 2.00</td>
                      <td className="p-3">Oscilación constante. Favorece estrategias de reversión a la media y bandas de oscilación.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-3 font-mono font-bold text-slate-400">0.45 ≤ H ≤ 0.55</td>
                      <td className="p-3 font-bold text-slate-300">Paseo Aleatorio (Browniano)</td>
                      <td className="p-3 font-mono">D ≈ 1.50</td>
                      <td className="p-3">Ausencia de memoria estadística. Eficiencia de mercado; reducir apalancamiento.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Sub-sección detallada: Curvas Multiescala, Efecto José y Efecto Noé */}
              <div className="mt-4 pt-4 border-t border-slate-800 space-y-4">
                <h5 className="text-xs sm:text-sm font-mono font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-2">
                  <span>1.3.1 Interpretación de las Curvas Multiescala ln(R/S) vs ln(τ)</span>
                </h5>
                <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
                  Las curvas de rango re-escalado multiescala grafican en el eje horizontal el logaritmo del horizonte temporal <code className="text-cyan-300 font-bold">ln(τ)</code> (para ventanas de 6 a 26 días o más) frente al logaritmo del rango re-escalado medio <code className="text-cyan-300 font-bold">ln(R/S)</code> en el eje vertical.
                </p>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs sm:text-sm text-slate-100 font-bold">
                  ln(R/S) = H · ln(τ) + constante · Pendiente de la recta = Exponente de Hurst (H)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs sm:text-sm">
                  <div className="p-3.5 rounded-lg bg-slate-950/80 border border-emerald-500/20 space-y-1.5">
                    <span className="font-bold text-emerald-400 text-sm sm:text-base block">El Efecto José (H &gt; 0.50 · Persistencia)</span>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Inspirado en el relato bíblico de las siete vacas gordas y flacas (Génesis). Representa la memoria temporal prolongada: los periodos de subidas o de caídas tienden a agruparse en rachas duraderas. Favorece estrategias de seguimiento de tendencia (Trend-Following).
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-950/80 border border-amber-500/20 space-y-1.5">
                    <span className="font-bold text-amber-400 text-sm sm:text-base block">El Efecto Noé (H &lt; 0.50 · Antipersistencia)</span>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Inspirado en el diluvio universal. Describe saltos abruptos, discontinuidades y alternancia rápida de signo en los retornos. Tras un movimiento brusco, el precio tiende a revertir hacia la media. Favorece estrategias de reversión a la media (Mean-Reversion).
                    </p>
                  </div>
                </div>

                {/* Matriz D3 y Momentum Gauge en el Manual */}
                <div className="p-4 rounded-lg bg-slate-950/90 border border-indigo-500/30 space-y-2">
                  <span className="font-bold text-indigo-300 text-sm sm:text-base block">Indicador de Momentum Fractal &amp; Matriz de Clusters D3</span>
                  <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
                    La plataforma incorpora dos herramientas visuales clave para el operador cuantitativo:
                  </p>
                  <ul className="text-slate-300 text-xs sm:text-sm space-y-1.5 list-disc list-inside leading-relaxed">
                    <li><strong className="text-white font-bold">Indicador de Momentum Fractal:</strong> Velocímetro semicircular en el Dashboard que evalúa en tiempo real si el activo cotiza bajo inercia tendencial (<code className="text-emerald-300 font-bold">H &gt; 0.52</code>), reversión rápida (<code className="text-amber-300 font-bold">H &lt; 0.48</code>) o ruido browniano aleatorio (<code className="text-cyan-300 font-bold">H ≈ 0.50</code>), contrastando además el valor de mercado con Time-LLM y HQMM.</li>
                    <li><strong className="text-white font-bold">Matriz de Correlación Fractal D3 (Mi Cartera):</strong> Visualización interactiva en matriz de calor y grafo de red de fuerzas D3 que agrupa los activos en clusters por su grado de acoplamiento de memoria y correlación cruzada de retornos.</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* 1.4 Validación Holdout */}
            <div id="sec-holdout" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 text-blue-400 font-bold font-mono text-base sm:text-lg">
                <BarChart3 className="h-5 w-5 shrink-0" />
                <span>1.4 Validación Holdout y Métricas de Precisión (MSE, RMSE, MAE, MAPE)</span>
              </div>
              <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                Para garantizar un contraste objetivo y libre de sesgos retrospectivos (*overfitting*), el sistema utiliza las últimas 15 a 30 sesiones como <strong className="text-white font-bold">ventana de prueba holdout</strong>. Se evalúan simultáneamente:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs sm:text-sm font-mono">
                <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                  <div className="text-cyan-400 font-bold text-sm sm:text-base">MSE</div>
                  <div className="text-slate-300 text-xs mt-1">Error Cuadrático Medio. Penaliza fuertemente los errores de gran magnitud.</div>
                </div>
                <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                  <div className="text-cyan-400 font-bold text-sm sm:text-base">RMSE</div>
                  <div className="text-slate-300 text-xs mt-1">Raíz del MSE. Representa la desviación en las mismas unidades monetarias (€ / $).</div>
                </div>
                <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                  <div className="text-cyan-400 font-bold text-sm sm:text-base">MAPE</div>
                  <div className="text-slate-300 text-xs mt-1">Error Porcentual Absoluto Medio. Mide el porcentaje promedio de desvío del precio.</div>
                </div>
                <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                  <div className="text-cyan-400 font-bold text-sm sm:text-base">Precisión Direccional</div>
                  <div className="text-slate-300 text-xs mt-1">Porcentaje de acierto en predecir si la siguiente sesión cerrará en verde o en rojo.</div>
                </div>
              </div>
            </div>

            {/* 1.5 Autoencoder Variacional Temporal (Temporal VAE) y Regularización Variacional ELBO */}
            <div id="sec-vae" className="bg-slate-900/60 border border-fuchsia-900/40 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-fuchsia-400 font-bold font-mono text-sm">
                <span className="p-1 rounded bg-fuchsia-500/10 text-fuchsia-400 border border-fuchsia-500/20">
                  NUEVO
                </span>
                <span>1.5 Autoencoder Variacional Temporal (Temporal VAE) y Regularización Variacional ELBO</span>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed">
                El <strong className="text-white">Autoencoder Variacional Temporal (Temporal VAE)</strong> (Kingma &amp; Welling, 2013; Bowman et al., 2016) sustituye las heurísticas locales no convergentes del algoritmo Wake-Sleep por una arquitectura probabilística rigurosa entrenada extremo a extremo mediante el <strong className="text-fuchsia-300">Truco de Reparametrización</strong> y la maximización de la <strong className="text-white">Cota Inferior de la Evidencia (ELBO)</strong>. Permite aprender una variedad continua y diferenciable que modela la dinámica latente del mercado financiero:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-2">
                  <div className="text-fuchsia-400 font-bold flex items-center gap-1.5">
                    <span>1. Codificador Probabilístico Inverso (Encoder q_φ)</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed font-sans">
                    Proyecta la ventana temporal de precios, rendimientos y volatilidad <code className="text-cyan-300">x_t</code> hacia los parámetros de una distribución normal multivariante diagonal en el espacio latente: vector de medias <code className="text-fuchsia-300">μ_φ(x)</code> y logaritmo de varianzas <code className="text-fuchsia-300">log(σ_φ²(x))</code>, modelando explícitamente la incertidumbre epistémica del mercado.
                  </p>
                </div>
                <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-2">
                  <div className="text-cyan-400 font-bold flex items-center gap-1.5">
                    <span>2. Decodificador Generativo Prospectivo (Decoder p_θ)</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed font-sans">
                    Reconstruye las series y genera trayectorias futuras a partir de muestras latentes <code className="text-white">z ~ q_φ(z|x)</code>. Al ser continuo y derivable, permite muestreo Monte Carlo con propagación consistente de la volatilidad y cálculo directo de intervalos creíbles sin discretización espuria.
                  </p>
                </div>
              </div>

              {/* Fórmulas matemáticas de ELBO y Reparametrización */}
              <div className="bg-slate-950 border border-slate-800/90 rounded-xl p-4 space-y-3 font-mono text-xs">
                <div className="text-xs font-bold text-fuchsia-300 uppercase tracking-wider">
                  A. Formulación Matemática de la Cota Inferior de Evidencia (ELBO) con Factor β
                </div>
                <p className="text-slate-300 font-sans leading-relaxed text-xs">
                  Para cualquier ventana temporal <code className="text-white">x</code>, el objetivo de optimización minimiza la divergencia entre la distribución inferida y la verdadera densidad a posteriori del mercado maximizando la cota <code className="text-fuchsia-400 font-bold">ℒ_ELBO</code>:
                </p>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-fuchsia-300 space-y-1.5 overflow-x-auto">
                  <div className="text-white font-bold">
                    ℒ_ELBO(θ, φ; x) = 𝔼_q [ log p_θ(x|z) ] - β · 𝒟_KL( q_φ(z|x) ∥ p(z) )
                  </div>
                  <div className="text-cyan-300">
                    𝒟_KL( q_φ(z|x) ∥ 𝒩(0, I) ) = -0.5 · ∑ [ 1 + log(σ_j²) - μ_j² - σ_j² ]
                  </div>
                  <div className="text-slate-400 text-[11px] mt-1">
                    donde el primer término maximiza la fidelidad de reconstrucción de precios y el segundo regulariza el espacio latente hacia un prior gaussiano isótropo estándar.
                  </div>
                </div>

                <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider mt-3">
                  B. El Truco de Reparametrización (Reparameterization Trick)
                </div>
                <div className="space-y-2 text-xs font-sans text-slate-300">
                  <p>
                    Dado que la operación de muestreo estocástico directo <code className="text-white">z ~ 𝒩(μ, σ²)</code> no admite derivadas respecto a los pesos del codificador <code className="text-white">φ</code>, se externaliza la fuente de aleatoriedad mediante un vector de ruido blanco gaussiano <code className="text-cyan-300 font-mono">ε ~ 𝒩(0, I)</code>:
                  </p>
                  <div className="bg-slate-900 p-2.5 rounded border border-slate-800 font-mono text-cyan-300 text-xs">
                    z = μ_φ(x) + σ_φ(x) ⊙ ε &nbsp;&nbsp;⇒&nbsp;&nbsp; ∂z/∂μ = 1, &nbsp; ∂z/∂σ = ε
                  </div>
                  <p>
                    Esto permite aplicar retropropagación analítica completa (Backpropagation) y descenso de gradiente estocástico sobre la función objetivo combinada de reconstrucción y regularización variacional.
                  </p>
                </div>

                <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider mt-3">
                  C. Descomposición Semántica del Espacio Latente Tridimensional (z)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] font-sans">
                  <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                    <strong className="text-emerald-400 font-mono block">z₁: Deriva Direccional</strong>
                    Modela la inercia del rendimiento subyacente y la persistencia de tendencia del precio.
                  </div>
                  <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                    <strong className="text-cyan-400 font-mono block">z₂: Volatilidad Oculta</strong>
                    Captura la dispersión estocástica latente, clústeres de volatilidad y saltos de varianza.
                  </div>
                  <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                    <strong className="text-fuchsia-400 font-mono block">z₃: Tensión Estructural</strong>
                    Sensoriza compresiones de liquidez y desequilibrios de oferta/demanda antes de rupturas.
                  </div>
                </div>
              </div>

              {/* Utilidad práctica en Trading Cuantitativo */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300 space-y-1.5">
                <div className="font-bold text-white font-mono flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Aplicación Cuantitativa y Detección de Anomalías Latentes:
                </div>
                <ul className="list-disc list-inside space-y-1 text-slate-300 pl-1">
                  <li>
                    <strong className="text-white">Detección de Rupturas por Anomalía de Reconstrucción:</strong> Si el mercado rompe una cota de precio pero el error de reconstrucción del VAE se dispara (&gt; 1.65σ) junto a una divergencia KL elevada, el sistema detecta que el movimiento viola la variedad latente aprendida, señalando trampa de mercado o liquidez ficticia.
                  </li>
                  <li>
                    <strong className="text-white">Proyecciones Monte Carlo en el Espacio Latente:</strong> Al muestrear múltiples vectores <code className="text-cyan-300">z</code> en el espacio regularizado y pasarlos por el decodificador, se generan conos de incertidumbre asimétricos con bandas de confianza creíbles del 90%.
                  </li>
                  <li>
                    <strong className="text-white">Ensamble MoE y Ponderación Adaptativa:</strong> El VAE Temporal aporta regularización continua al tri-ensamble, equilibrando las proyecciones de largo plazo de Time-LLM y los saltos cuánticos de HQMM.
                  </li>
                </ul>
              </div>
            </div>

            {/* 1.6 Microestructura de Mercado y Estimador de Corwin-Schultz (2012) */}
            <div id="sec-corwin-schultz-theory" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono text-sm">
                <Droplets className="h-4 w-4" />
                <span>1.6 Microestructura de Mercado: Estimador de Spread Implícito de Corwin-Schultz (2012)</span>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed">
                El modelo de <strong className="text-white">Shane A. Corwin y Paul Schultz (Journal of Finance, 2012)</strong> resuelve uno de los mayores desafíos de las finanzas cuantitativas: calcular el spread efectivo Bid-Ask y el coste de transacción sin necesidad de feeds de alta frecuencia (Level 2 o libro de órdenes consolidado), empleando exclusivamente las cotizaciones diarias de Máximo (<code className="text-cyan-300 font-mono">High</code>) y Mínimo (<code className="text-cyan-300 font-mono">Low</code>).
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950/80 p-3.5 rounded-lg border border-slate-800 space-y-1.5">
                  <span className="font-bold text-emerald-300 block">1. Asimetría de Órdenes en Extremos</span>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    El precio Máximo del día está dominado por operaciones agresivas de compra ejecutadas al precio <strong className="text-white">Ask</strong>. El precio Mínimo está dominado por operaciones de venta ejecutadas al precio <strong className="text-white">Bid</strong>. Por tanto, el ratio High/Low contiene tanto la volatilidad fundamental como el ancho de la horquilla.
                  </p>
                </div>
                <div className="bg-slate-950/80 p-3.5 rounded-lg border border-slate-800 space-y-1.5">
                  <span className="font-bold text-cyan-300 block">2. Escala Temporal Diferencial (t vs t²)</span>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    La varianza de un proceso difusivo browniano escala linealmente con el tiempo (se duplica en 2 días), mientras que el componente de fricción del spread se mantiene constante. Comparando la varianza de dos sesiones aisladas frente a la ventana agregada de 2 días, el spread queda matemáticamente aislado.
                  </p>
                </div>
              </div>

              {/* Mathematical Formulation Monospace Block */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-200 space-y-2 overflow-x-auto">
                <div className="text-emerald-400 font-bold">// Formulación Exacta del Estimador Corwin-Schultz (2012)</div>
                <div className="text-slate-300">• Varianza suma de 1 día:  beta = [ln(H_1 / L_1)]^2 + [ln(H_2 / L_2)]^2</div>
                <div className="text-slate-300">• Varianza agregada 2 días: gamma = [ln(max(H_1, H_2) / min(L_1, L_2))]^2</div>
                <div className="text-slate-300">• Constante de escala:     c = 3 - 2 * sqrt(2) ≈ 0.171572875</div>
                <div className="text-slate-300">• Factor de aislamiento:   alpha = (sqrt(2 * beta) - sqrt(beta)) / c - sqrt(gamma / c)</div>
                <div className="text-amber-300 font-bold">• Spread Implícito S:       S = 2 * (exp(alpha) - 1) / (1 + exp(alpha))</div>
                <div className="text-slate-500 text-[11px] pt-1">
                  * Regla de truncamiento estándar: Si alpha &lt; 0 por efecto de gaps nocturnos extremos, se trunca a 0 (S = 0).
                </div>
              </div>

              {/* Tiers Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 font-mono text-slate-300 border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Rango de Spread S</th>
                      <th className="p-2.5">Clasificación de Liquidez</th>
                      <th className="p-2.5">Fricción (Ida + Vuelta)</th>
                      <th className="p-2.5">Dictamen de Microestructura</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-mono font-bold text-emerald-400">S &lt; 0.15%</td>
                      <td className="p-2.5 font-semibold text-emerald-300">Alta Liquidez (Institucional)</td>
                      <td className="p-2.5 font-mono">&lt; 0.30%</td>
                      <td className="p-2.5">Libro profundo. Rupturas absorben órdenes sin deslizamiento. Ejecución limpia.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-mono font-bold text-cyan-400">0.15% ≤ S ≤ 0.35%</td>
                      <td className="p-2.5 font-semibold text-cyan-300">Liquidez Normal / Fricción Moderada</td>
                      <td className="p-2.5 font-mono">0.30% a 0.70%</td>
                      <td className="p-2.5">Fricción estándar asumible. Se aconseja operar con órdenes Limit en lugar de Market.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-mono font-bold text-amber-400">0.35% &lt; S ≤ 0.65%</td>
                      <td className="p-2.5 font-semibold text-amber-300">Baja Liquidez (Alerta Horquilla)</td>
                      <td className="p-2.5 font-mono">0.70% a 1.30%</td>
                      <td className="p-2.5">Riesgo de falso breakout por retirada de contrapartidas. Añadir colchón al Stop Loss.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-mono font-bold text-rose-400">S &gt; 0.65%</td>
                      <td className="p-2.5 font-semibold text-rose-300">Iliquidez Severa</td>
                      <td className="p-2.5 font-mono">&gt; 1.30%</td>
                      <td className="p-2.5">Fricción crítica que destruye la expectativa matemática de ganancias. Descartar señal.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ========================================== */}
          {/* PARTE II: ESTRATEGIAS Y PARÁMETROS */}
          {/* ========================================== */}
          <section id="parte-2" className="space-y-6 pt-6">
            <div className="border-b border-slate-800 pb-3 flex items-center gap-3">
              <span className="p-2 rounded-lg bg-amber-500/10 text-amber-400 font-mono font-bold text-xs border border-amber-500/20">
                PARTE II
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Mecánica de las Estrategias y Catálogo de Parámetros
              </h2>
            </div>

            {/* 2.1 Metodología y Formulación Matemática de los Niveles Cuánticos (R1, R2, P, S1, S2) */}
            <div id="sec-levels-math" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Compass className="h-4 w-4 text-cyan-400" />
                2.1 Metodología y Formulación Matemática de los Niveles Cuánticos (R1, R2, P, S1, S2)
              </h3>
              <p className="text-slate-300 text-sm leading-relaxed">
                Los niveles cuánticos no son soportes o resistencias arbitrarios ni niveles fijos de Fibonacci. Se calculan en tiempo real integrando la <strong className="text-white">evolución temporal de la matriz de densidad cuántica ρ(t)</strong>, los operadores de interferencia constructiva/destructiva y la <strong className="text-white">ley de escalado de dispersión fractal de Mandelbrot (τ^H)</strong>.
              </p>

              {/* Paso 1: Deriva y Dispersión Cuántica */}
              <div className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider">
                  A. Deriva Cuántica Unitaria e Interferencia Coherente (Paso τ)
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Para cada paso futuro <code className="text-amber-300">τ = 1, 2, ..., N</code>, la matriz de densidad <code className="text-cyan-300">ρ_τ</code> evoluciona mediante el operador unitario <code className="text-cyan-300">U(ω)</code> y amortiguamiento por decoherencia ambiental <code className="text-cyan-300">γ</code>: <code className="text-white font-mono">ρ_τ = U · ρ_(τ-1) · U†</code>.
                </p>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 font-mono text-xs text-amber-300 space-y-1.5 overflow-x-auto">
                  <div className="text-slate-400">// Retorno Cuántico Esperado E[r_τ] = Componente Clásica Ponderada + Término de Interferencia:</div>
                  <div className="text-white font-bold">
                    E[r_τ] = (∑_k=0..2 ρ_kk · μ_k) / Tr(ρ) + Δ_interferencia
                  </div>
                  <div className="text-cyan-300">
                    Δ_interferencia = [(ρ_00 - ρ_11) / Tr(ρ)] · 2 · |Re(ρ_01)| · √( |μ_0 · μ_1| ) · 0.25
                  </div>
                  <div className="text-slate-400 mt-2">// Varianza y Desviación Típica Condicional Instantánea:</div>
                  <div className="text-emerald-300">
                    σ_τ = √( (∑_k=0..2 ρ_kk · σ_k²) / Tr(ρ) )
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  <strong className="text-slate-300">Interpretación de la Interferencia:</strong> Cuando el mercado se decanta hacia el estado alcista (<code className="text-emerald-400">ρ_00 &gt; ρ_11</code>), la coherencia fuera de la diagonal <code className="text-cyan-300">Re(ρ_01)</code> inyecta un impulso constructivo hacia arriba. En fase bajista (<code className="text-rose-400">ρ_11 &gt; ρ_00</code>), la interferencia actúa destructivamente amplificando la presión bajista.
                </p>
              </div>

              {/* Paso 2: Ley de Escalado Fractal de Mandelbrot */}
              <div className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider">
                  B. Ley de Escalado de Volatilidad Fractal de Mandelbrot (τ^H)
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Los modelos gaussianos tradicionales suponen que la dispersión escala con la raíz cuadrada del tiempo (<code className="text-slate-400">τ^0.5</code>, paseo aleatorio puro). El motor HQMM corrige esta deficiencia incorporando el <strong className="text-white">Exponente de Hurst empírico H</strong> calculado sobre la serie histórica del activo:
                </p>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 font-mono text-xs text-amber-300 space-y-1 overflow-x-auto">
                  <div className="text-white font-bold">
                    σ(τ) = σ_τ · τ^H
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    donde τ = horizonte temporal en días hacia adelante (τ ∈ [1..5] para cotas inmediatas y extendidas).
                  </div>
                </div>
                <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 pl-1">
                  <li><strong className="text-emerald-300">Si H &gt; 0.5 (Persistencia / Inercia):</strong> <code className="text-cyan-300">τ^H &gt; √τ</code>. La volatilidad se ensancha más velozmente en la dirección de la inercia, proyectando cotas superiores R2 más elevadas para capturar tendencias sostenidas.</li>
                  <li><strong className="text-amber-300">Si H &lt; 0.5 (Antipersistencia / Retorno a la Media):</strong> <code className="text-cyan-300">τ^H &lt; √τ</code>. La dispersión se contrae progresivamente, comprimiendo R1, R2, S1 y S2 hacia el pivote central P, indicando rango lateral.</li>
                </ul>
              </div>

              {/* Paso 3: Fórmulas Matemáticas de Cada Nivel */}
              <div className="space-y-3">
                <h4 className="text-xs sm:text-sm font-mono font-bold text-white uppercase tracking-wider">
                  C. Formulación Matemática de los 5 Niveles Cuánticos
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
                  {/* R2 */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-400 text-sm sm:text-base">R2 · Resistencia Fractal Extendida</span>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-xs font-mono font-bold border border-emerald-500/30">Techo 5 Días</span>
                    </div>
                    <div className="font-mono text-white text-xs sm:text-sm bg-slate-900 p-2.5 rounded-lg border border-slate-800 overflow-x-auto">
                      R2 = max_(τ ∈ [1, 5]) [ P̂_τ · e^(+1.96 · σ_τ · τ^H) ]
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Cota máxima superior de la envolvente cuántica en la ventana de 5 sesiones modulada por la memoria de Mandelbrot <code className="text-emerald-300 font-mono font-bold">τ^H</code>. Funciona como zona extrema de toma de beneficios o techo de agotamiento tendencial.
                    </p>
                  </div>

                  {/* R1 */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-300 text-sm sm:text-base">R1 · Resistencia Cuántica Inmediata</span>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-xs font-mono font-bold border border-emerald-500/30">Banda Superior 95% (τ=1)</span>
                    </div>
                    <div className="font-mono text-white text-xs sm:text-sm bg-slate-900 p-2.5 rounded-lg border border-slate-800 overflow-x-auto">
                      R1 = P̂_1 · e^(+1.96 · σ_1 · 1^H) = P_actual · e^(E[r_1] + 1.96 · σ_1)
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Límite superior del intervalo de confianza cuántico al 95% (<code className="text-emerald-300 font-mono font-bold">Z = 1.96</code>) a 1 día vista (<code className="text-cyan-300 font-mono font-bold">τ = 1</code>). Una vela que cierre por encima de R1 confirma un escape estadístico (*Breakout*) que invalida la hipótesis de distribución regular.
                    </p>
                  </div>

                  {/* P */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/40 md:col-span-2 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-cyan-300 text-sm sm:text-base">P · Pivote Cuántico Central</span>
                      <span className="px-2.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 text-xs font-mono font-bold border border-cyan-500/30">Deriva Unitaria UρU† (τ=1)</span>
                    </div>
                    <div className="font-mono text-white text-xs sm:text-sm bg-slate-900 p-2.5 rounded-lg border border-slate-800 overflow-x-auto">
                      P = P̂_1 = P_actual · e^(E[r_1])
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Trayectoria central esperada bajo la evolución unitaria de estados superpuestos en el primer paso temporal. Representa el atractor dinámico o esperanza matemática pura del precio sin dispersión de choque. Si el precio cotiza por encima de P, el sesgo dominante intradiario es alcista; si cotiza por debajo, bajista.
                    </p>
                  </div>

                  {/* S1 */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-rose-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-rose-300 text-sm sm:text-base">S1 · Soporte Cuántico Inmediato</span>
                      <span className="px-2.5 py-0.5 rounded bg-rose-500/10 text-rose-300 text-xs font-mono font-bold border border-rose-500/30">Banda Inferior 95% (τ=1)</span>
                    </div>
                    <div className="font-mono text-white text-xs sm:text-sm bg-slate-900 p-2.5 rounded-lg border border-slate-800 overflow-x-auto">
                      S1 = P̂_1 · e^(-1.96 · σ_1 · 1^H) = P_actual · e^(E[r_1] - 1.96 · σ_1)
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Límite inferior del intervalo de confianza cuántico al 95% (<code className="text-rose-300 font-mono font-bold">Z = 1.96</code>) a 1 día vista. Representa la frontera de contención natural ante ventas ordinarias. La perforación a la baja de S1 dispara la alerta crítica de *Breakdown*.
                    </p>
                  </div>

                  {/* S2 */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-rose-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-rose-400 text-sm sm:text-base">S2 · Soporte Cuántico Crítico</span>
                      <span className="px-2.5 py-0.5 rounded bg-rose-500/10 text-rose-300 text-xs font-mono font-bold border border-rose-500/30">Suelo 5 Días</span>
                    </div>
                    <div className="font-mono text-white text-xs sm:text-sm bg-slate-900 p-2.5 rounded-lg border border-slate-800 overflow-x-auto">
                      S2 = min_(τ ∈ [1, 5]) [ P̂_τ · e^(-1.96 · σ_τ · τ^H) ]
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Cota mínima inferior de contención cuántica en la ventana multisesión de 5 días. Representa la zona de sobreventa cuántica extrema o soporte de último recurso institucional. Si el precio vulnera S2, se recomienda la liquidación inmediata de carteras y activación de coberturas.
                    </p>
                  </div>
                </div>
              </div>

              {/* Tabla Resumen de Cotas */}
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 font-mono text-slate-300 border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Cota</th>
                      <th className="p-2.5">Denominación Técnica</th>
                      <th className="p-2.5">Fórmula de Derivación</th>
                      <th className="p-2.5">Horizonte (τ)</th>
                      <th className="p-2.5">Función Operativa y Gatillo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    <tr className="hover:bg-slate-800/40">
                      <td className="p-2.5 font-bold font-mono text-emerald-400">R2</td>
                      <td className="p-2.5 font-medium text-white">Resistencia Fractal Extendida</td>
                      <td className="p-2.5 font-mono text-slate-300">max_(τ≤5) [ P̂_τ · e^(+1.96·σ_τ·τ^H) ]</td>
                      <td className="p-2.5 font-mono text-center">τ ∈ [1..5]</td>
                      <td className="p-2.5 text-slate-400">Techo cuántico multisesión. Zona de agotamiento alcista y toma de ganancias.</td>
                    </tr>
                    <tr className="hover:bg-slate-800/40">
                      <td className="p-2.5 font-bold font-mono text-emerald-300">R1</td>
                      <td className="p-2.5 font-medium text-white">Resistencia Cuántica Inmediata</td>
                      <td className="p-2.5 font-mono text-slate-300">P_actual · e^(E[r_1] + 1.96·σ_1)</td>
                      <td className="p-2.5 font-mono text-center">τ = 1</td>
                      <td className="p-2.5 text-slate-400">Banda superior de coherencia 95%. Superarla activa alerta de <strong className="text-emerald-300">Breakout</strong>.</td>
                    </tr>
                    <tr className="hover:bg-slate-800/40 bg-cyan-950/10">
                      <td className="p-2.5 font-bold font-mono text-cyan-300">P</td>
                      <td className="p-2.5 font-medium text-white">Pivote Cuántico Central</td>
                      <td className="p-2.5 font-mono text-slate-300">P_actual · e^(E[r_1])</td>
                      <td className="p-2.5 font-mono text-center">τ = 1</td>
                      <td className="p-2.5 text-slate-400">Esperanza de evolución unitaria UρU†. Separa sesgo alcista de bajista.</td>
                    </tr>
                    <tr className="hover:bg-slate-800/40">
                      <td className="p-2.5 font-bold font-mono text-rose-300">S1</td>
                      <td className="p-2.5 font-medium text-white">Soporte Cuántico Inmediato</td>
                      <td className="p-2.5 font-mono text-slate-300">P_actual · e^(E[r_1] - 1.96·σ_1)</td>
                      <td className="p-2.5 font-mono text-center">τ = 1</td>
                      <td className="p-2.5 text-slate-400">Banda inferior de contención 95%. Perforarla activa alerta crítica de <strong className="text-rose-400">Breakdown</strong>.</td>
                    </tr>
                    <tr className="hover:bg-slate-800/40">
                      <td className="p-2.5 font-bold font-mono text-rose-400">S2</td>
                      <td className="p-2.5 font-medium text-white">Soporte Cuántico Crítico</td>
                      <td className="p-2.5 font-mono text-slate-300">min_(τ≤5) [ P̂_τ · e^(-1.96·σ_τ·τ^H) ]</td>
                      <td className="p-2.5 font-mono text-center">τ ∈ [1..5]</td>
                      <td className="p-2.5 text-slate-400">Suelo de sobreventa cuántica a 5 días. Nivel de defensa institucional extremo.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2.2 Estrategia de Cruce y Ruptura de Cotas Cuánticas (HQMM Level Crossing) */}
            <div id="sec-level-crossing" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Sliders className="h-4 w-4 text-cyan-400" />
                2.2 Estrategia de Cruce y Ruptura de Cotas Cuánticas (HQMM Level Crossing)
              </h3>
              <p className="text-slate-300 text-sm">
                El sistema monitoriza en cada sesión el cruce o testeo del precio frente a las cinco cotas cuánticas, categorizando el comportamiento táctico en tres regímenes operativos:
              </p>

              <div className="space-y-2 text-sm">
                <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30">
                  <strong className="text-emerald-300">Ruptura Alcista de R1 (Breakout):</strong> Si <code>P_cierre &gt; R1</code> con <code>P(Bull) &gt; 40%</code> y <code>S(ρ) &lt; 1.45</code>, se confirma aceleración alcista por escape estadístico de la banda del 95%. R1 pasa a actuar como soporte de protección dinámico con objetivo primario en la cota R2.
                </div>
                <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30">
                  <strong className="text-rose-300">Perforación Bajista de S1 (Breakdown):</strong> Si <code>P_cierre &lt; S1</code>, se dispara una alerta crítica audible y visual. Indica pérdida de contención y riesgo inminente de deslizamiento hacia S2; se recomienda activación de *Stop Loss* o cobertura inmediata.
                </div>
                <div className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-500/30">
                  <strong className="text-cyan-300">Reversión al Pivote Cuántico P:</strong> Cuando el activo exhibe régimen antipersistente (H &lt; 0.48) y el precio se distancia más de un 3.0% del Pivote P, se genera una señal táctica de reversión a la media buscando el atractor central.
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 space-y-1">
                <div className="font-mono text-slate-300 font-semibold">Criterio de Testeo de Nivel (Testing State):</div>
                <div>
                  Si <code className="text-cyan-300">|P_actual - Nivel| / Nivel ≤ 1.2%</code>, el nivel se declara en estado de <strong className="text-amber-300">Testeo Activo</strong>, anticipando una inminente resolución de ruptura o rechazo antes del cierre de sesión.
                </div>
              </div>
            </div>

            {/* 2.3 Filtro por Matriz de Densidad */}
            <div id="sec-regime-filter" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Atom className="h-4 w-4 text-amber-400" />
                2.3 Filtro de Régimen por Matriz de Densidad Cuántica
              </h3>
              <ul className="list-disc list-inside space-y-2 text-sm text-slate-300 pl-1">
                <li>
                  <strong className="text-white">Señal de Entrada en Largo:</strong> Requiere que la probabilidad del estado Bull <code>ρ_00 ≥ 0.50</code>, que la Entropía de Von Neumann <code>S(ρ) ≤ 1.35 bits</code> (umbral normalizado <code>S_norm ≤ 0.85</code>, máxima coherencia directiva) y que la media rápida SMA-7 cotice por encima de la media lenta SMA-21.
                </li>
                <li>
                  <strong className="text-white">Señal de Cierre / Venta:</strong> Se activa cuando <code>ρ_11 ≥ 0.48</code> (dominancia bajista) o ante un colapso abrupto de las coherencias cruzadas.
                </li>
                <li>
                  <strong className="text-white">Alerta de Decoherencia Cuántica:</strong> Si <code>S(ρ) &gt; 1.35 bits</code> (umbral crítico normalizado <code>S_norm &gt; 0.85</code>), el sistema dispara la notificación visual de decoherencia por dispersión estocástica excesiva, recomendando reducir el tamaño de posición.
                </li>
                <li>
                  <strong className="text-white">Filtro de Abstención Total por Caos:</strong> Si <code>ρ_22 &gt; 0.45</code> o <code>S(ρ) &gt; 1.48 bits</code> (desorden <code>S_norm &gt; 0.93</code>), el activo se encuentra en superposición cuántica sin rumbo definido. El sistema bloquea de forma preventiva cualquier nueva compra.
                </li>
              </ul>
            </div>

            {/* 2.4 Catálogo Completo de Parámetros */}
            <div id="sec-parameters-table" className="space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald-400" />
                2.4 Catálogo Completo de Parámetros del Sistema
              </h3>
              <p className="text-xs text-slate-400">
                A continuación se documentan todas y cada una de las variables que rigen el cálculo y la simulación cuantitativa:
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 font-mono text-slate-300 border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Parámetro</th>
                      <th className="p-2.5">Variable / Símbolo</th>
                      <th className="p-2.5">Valor Defecto</th>
                      <th className="p-2.5">Rango Operativo</th>
                      <th className="p-2.5">Mecánica y Función Cuantitativa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">Capital Inicial</td>
                      <td className="p-2.5 font-mono text-cyan-300">initialCapital</td>
                      <td className="p-2.5 font-mono">10.000 € / $</td>
                      <td className="p-2.5 font-mono">&gt; 0</td>
                      <td className="p-2.5">Base monetaria de la simulación de backtesting y dimensionamiento de posición.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">Take Profit</td>
                      <td className="p-2.5 font-mono text-cyan-300">takeProfitPct</td>
                      <td className="p-2.5 font-mono">+8.5%</td>
                      <td className="p-2.5 font-mono">2.0% a 25.0%</td>
                      <td className="p-2.5">Umbral porcentual de ganancia sobre el precio de compra para cierre automático.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">Stop Loss</td>
                      <td className="p-2.5 font-mono text-cyan-300">stopLossPct</td>
                      <td className="p-2.5 font-mono">-4.0%</td>
                      <td className="p-2.5 font-mono">1.0% a 12.0%</td>
                      <td className="p-2.5">Caída máxima tolerable desde la entrada para liquidación inmediata por control de riesgo.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">Retención Mínima</td>
                      <td className="p-2.5 font-mono text-cyan-300">minHoldDays</td>
                      <td className="p-2.5 font-mono">2 días</td>
                      <td className="p-2.5 font-mono">1 a 10 días</td>
                      <td className="p-2.5">Periodo de bloqueo para evitar que el ruido intradiario active salidas prematuras.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">Sobrecompra RSI</td>
                      <td className="p-2.5 font-mono text-cyan-300">rsiOverbought</td>
                      <td className="p-2.5 font-mono">76</td>
                      <td className="p-2.5 font-mono">65 a 85</td>
                      <td className="p-2.5">Nivel del RSI-14 que bloquea compras e incentiva la toma de beneficios.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">Sobreventa RSI</td>
                      <td className="p-2.5 font-mono text-cyan-300">rsiOversold</td>
                      <td className="p-2.5 font-mono">42</td>
                      <td className="p-2.5 font-mono">25 a 45</td>
                      <td className="p-2.5">Nivel del RSI-14 que habilita compras cuando el régimen cuántico está en fase alcista.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">Tasa Efecto Túnel</td>
                      <td className="p-2.5 font-mono text-cyan-300">tunnelingRate (ω)</td>
                      <td className="p-2.5 font-mono">0.08</td>
                      <td className="p-2.5 font-mono">0.02 a 0.18</td>
                      <td className="p-2.5">Acoplamiento unitario entre Bull y Bear; se modula dinámicamente según el exponente H.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">Tasa Decoherencia</td>
                      <td className="p-2.5 font-mono text-cyan-300">decoherenceRate (γ)</td>
                      <td className="p-2.5 font-mono">0.04</td>
                      <td className="p-2.5 font-mono">0.01 a 0.10</td>
                      <td className="p-2.5">Velocidad con la que el ruido del mercado destruye las fases cuánticas cruzadas.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">Deriva Alcista</td>
                      <td className="p-2.5 font-mono text-cyan-300">mu[0] (μ_bull)</td>
                      <td className="p-2.5 font-mono">+0.15% día</td>
                      <td className="p-2.5 font-mono">0.05% a 0.40%</td>
                      <td className="p-2.5">Retorno medio diario asumido en estado alcista puro; calibrado con retornos positivos.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">Deriva Bajista</td>
                      <td className="p-2.5 font-mono text-cyan-300">mu[1] (μ_bear)</td>
                      <td className="p-2.5 font-mono">-0.18% día</td>
                      <td className="p-2.5 font-mono">-0.50% a -0.05%</td>
                      <td className="p-2.5">Retorno medio diario asumido en estado bajista; calibrado con retornos negativos.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">Ventana Momentum</td>
                      <td className="p-2.5 font-mono text-cyan-300">recentReturns (22d)</td>
                      <td className="p-2.5 font-mono">22 sesiones</td>
                      <td className="p-2.5 font-mono">10 a 40 sesiones</td>
                      <td className="p-2.5">Pondera 65% el último mes vs 35% el semestre para evitar sesgo alcista en fases correctivas.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">Nivel Confianza Z</td>
                      <td className="p-2.5 font-mono text-cyan-300">Z-Score</td>
                      <td className="p-2.5 font-mono">1.96</td>
                      <td className="p-2.5 font-mono">1.645 a 2.576</td>
                      <td className="p-2.5">Multiplicador de dispersión que define la amplitud del 95% en las bandas proyectadas.</td>
                    </tr>
                    <tr className="bg-slate-900/40 border-t border-emerald-500/30">
                      <td className="p-2.5 font-bold text-emerald-300">Spread Corwin-Schultz</td>
                      <td className="p-2.5 font-mono text-emerald-400">CS_Spread (S)</td>
                      <td className="p-2.5 font-mono">0.18%</td>
                      <td className="p-2.5 font-mono">0.02% a 1.50%</td>
                      <td className="p-2.5">Spread Bid-Ask efectivo estimado a partir de máximos y mínimos diarios (High-Low).</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-emerald-300">Edge / Fricción CS</td>
                      <td className="p-2.5 font-mono text-emerald-400">Edge_Ratio_CS</td>
                      <td className="p-2.5 font-mono">≥ 5.0x</td>
                      <td className="p-2.5 font-mono">1.0x a 30.0x</td>
                      <td className="p-2.5">Ratio de viabilidad: Distancia al Take Profit % dividida entre el coste total de ida y vuelta (2·S).</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-emerald-300">Colchón SL Corwin-Schultz</td>
                      <td className="p-2.5 font-mono text-emerald-400">SL_Buffer_CS</td>
                      <td className="p-2.5 font-mono">1.5 × S</td>
                      <td className="p-2.5 font-mono">1.0 × S a 2.5 × S</td>
                      <td className="p-2.5">Margen nominal sumado al Stop Loss técnico para evitar ejecuciones involuntarias por ruido de horquilla.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2.5 El Sistema de las Tortugas y su Síntesis Cuántico-Fractal */}
            <div id="sec-turtle-trading" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl" role="img" aria-label="turtle">🐢</span>
                <h3 className="text-lg sm:text-xl font-extrabold text-white font-mono">
                  2.5 El Sistema de las Tortugas (Dennis &amp; Eckhardt) y su Síntesis Cuántico-Fractal
                </h3>
              </div>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                El célebre experimento de trading de las <strong className="text-white font-bold">Tortugas</strong> (1983), diseñado por <strong className="text-white font-bold">Richard Dennis</strong> y <strong className="text-white font-bold">William Eckhardt</strong>, demostró que un conjunto riguroso de reglas cuantitativas de seguimiento de tendencia y control monetario permite generar alfa consistente independientemente de la discrecionalidad humana. En esta plataforma, las reglas clásicas han sido integradas de forma nativa e impulsadas con filtros cuánticos de Markov (HQMM) y geometría fractal Mandelbrot.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm font-mono">
                {/* Pillar 1: Volatility N and Unit Sizing */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <span className="font-bold text-amber-300 text-sm sm:text-base block">1. Volatilidad N (ATR-20) y Normalización de Riesgo</span>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    La medida del "latido diario" de cada mercado es <strong className="text-amber-300 font-bold">N</strong>, calculado como el True Range suavizado por el método de Wilder a 20 periodos:
                  </p>
                  <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 text-xs sm:text-sm text-amber-200 font-bold">
                    TR = max(H - L, |H - C_prev|, |L - C_prev|)<br />
                    N_t = (19 × N_t-1 + TR_t) / 20
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm">
                    <strong className="text-white font-bold">Dimensionamiento de Posición:</strong> Una <em>Unidad</em> arriesga exactamente el <strong className="text-amber-300 font-bold">1% del capital de la cuenta</strong>. El número de acciones asignado se obtiene dividiendo dicho 1% entre N:
                  </p>
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800 text-xs sm:text-sm text-cyan-300 font-bold">
                    Acciones_Unidad = ⌊ (Capital × 0.01) / N ⌋
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Esto garantiza que activos de alta volatilidad reciban menos títulos y activos estables reciban más, equilibrando el riesgo marginal de la cartera.
                  </p>
                </div>

                {/* Pillar 2: Systems S1 & S2 */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <span className="font-bold text-emerald-300 text-sm sm:text-base block">2. Reglas de Entrada: Sistema 1 y Sistema 2</span>
                  <div className="space-y-2 text-xs sm:text-sm">
                    <div className="text-slate-200">
                      • <strong className="text-emerald-400 font-bold">Sistema 1 (S1 - Corto Plazo):</strong> Entrada en la ruptura del máximo de <strong className="text-white font-bold">20 días</strong>. Salida cuando el precio perfora el mínimo opuesto de <strong className="text-white font-bold">10 días</strong> o salta el stop loss de 2N.
                    </div>
                    <div className="text-slate-300 text-xs pl-3 italic bg-slate-900/60 p-2 rounded border border-slate-800">
                      Regla de omisión: Si la última ruptura de 20 días resultó ganadora, la siguiente señal de S1 se descarta para evitar trampas en mercado lateral.
                    </div>
                    <div className="text-slate-200 pt-1">
                      • <strong className="text-cyan-400 font-bold">Sistema 2 (S2 - Largo Plazo):</strong> Entrada en la ruptura del máximo de <strong className="text-white font-bold">55 días</strong>. Salida al perforar el mínimo opuesto de <strong className="text-white font-bold">20 días</strong> o el stop loss de 2N. No tiene filtro de omisión.
                    </div>
                  </div>

                  <span className="font-bold text-amber-300 text-sm sm:text-base block pt-2">3. Piramidación (+0.5N) y Trailing Stop</span>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Cuando una posición se mueve a favor, se añade <strong className="text-white font-bold">1 Unidad adicional cada +0.5N</strong> de beneficio hasta un máximo de <strong className="text-white font-bold">4 Unidades</strong>.
                  </p>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Al incorporar cada unidad nueva, el <strong className="text-amber-300 font-bold">Stop Loss de todas las unidades anteriores</strong> se eleva a <strong className="text-amber-300 font-bold">2N por debajo del nuevo precio de compra</strong>, garantizando que el riesgo agregado se comprima progresivamente.
                  </p>
                </div>
              </div>

              {/* Quantum-Fractal Synthesis Pillar */}
              <div className="bg-gradient-to-r from-purple-950/30 via-slate-950 to-slate-950 border border-purple-500/30 rounded-xl p-4.5 space-y-2.5">
                <span className="font-bold text-purple-300 text-sm sm:text-base flex items-center gap-2 font-mono">
                  <Sparkles className="h-5 w-5 text-purple-400 shrink-0" />
                  La Síntesis Cuántico-Fractal: Superando el "Talón de Aquiles" de las Tortugas
                </span>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-mono">
                  Históricamente, el sistema clásico de las tortugas sufre tasas de acierto bajas (30-38%) debido a las pérdidas sucesivas por <em>falsas rupturas (whipsaws)</em> durante mercados en rango o consolidación. Nuestra arquitectura resuelve este problema mediante un doble filtro cuantitativo:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1 text-xs sm:text-sm font-mono">
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                    <strong className="text-cyan-300 block mb-1 text-sm">Filtro Fractal Mandelbrot (Hurst H):</strong>
                    <span className="text-slate-300 leading-relaxed">
                      Solo se autorizan compras si <strong className="text-white font-bold">H &gt; 0.54</strong> (régimen persistente de memoria larga). Si <strong className="text-amber-300 font-bold">H &lt; 0.46</strong> (régimen antipersistente de reversión a la media), la señal de ruptura se bloquea como falso breakout de ruido.
                    </span>
                  </div>
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                    <strong className="text-purple-300 block mb-1 text-sm">Filtro de Coherencia Cuántica HQMM:</strong>
                    <span className="text-slate-300 leading-relaxed">
                      La matriz de densidad ρ(t) debe mostrar baja Entropía de Von Neumann (<strong className="text-white font-bold">S &lt; 0.85</strong>) y dominancia del estado alcista. Si la entropía se dispara, el colapso estocástico descarta la orden previniendo caídas bruscas.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2.6 La Estrategia Outlier Hunter y la Asimetría Convexa */}
            <div id="sec-outlier-hunter" className="bg-slate-900/60 border border-amber-500/30 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded bg-amber-500/20 text-amber-300 font-mono text-base border border-amber-500/40 font-bold">⚡</span>
                <h3 className="text-lg sm:text-xl font-extrabold text-white font-mono">
                  2.6 La Estrategia Outlier Hunter: Colas Pesadas Mandelbrot, Compresión Squeeze y Convexidad
                </h3>
              </div>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                La estrategia <strong className="text-amber-300 font-bold">Outlier Hunter</strong> explota la naturaleza no gaussiana de los mercados financieros descubierta por <strong className="text-white font-bold">Benoît Mandelbrot</strong>: los precios no siguen un paseo aleatorio con distribución normal, sino <em>leyes de potencia con colas infinitamente pesadas</em>. En lugar de buscar pequeñas ganancias frecuentes limitadas por un Take Profit estático, Outlier Hunter busca capturar anomalías estadísticas extremas (movimientos de 5 a 15 veces el riesgo asumido) mientras corta las pérdidas de forma estricta a <strong className="text-white font-bold">2N</strong>.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm font-mono">
                {/* Pilar 1: Colas Pesadas y Kurtosis */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <span className="font-bold text-amber-300 text-sm sm:text-base block">1. Régimen de Colas Pesadas (Kurtosis &amp; Hill α)</span>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Se evalúa el exceso de Kurtosis muestral <strong className="text-amber-300 font-bold">K</strong> y el exponente de cola pesada de Hill <strong className="text-amber-300 font-bold">α</strong> sobre los retornos logarítmicos:
                  </p>
                  <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 text-xs sm:text-sm text-amber-200 font-bold">
                    P(|R| &gt; x) ~ x^(-α) &nbsp;·&nbsp; K = [m₄ / (s²)²] - 3
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Un valor de <strong className="text-amber-300 font-bold">K &gt; 1.2</strong> o <strong className="text-amber-300 font-bold">α &lt; 3.0</strong> confirma un régimen leptocúrtico donde los eventos raros (Cisnes Negros) aportan la mayor parte del retorno acumulado.
                  </p>
                </div>

                {/* Pilar 2: Compresión de Volatilidad (Muelle Squeeze) */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <span className="font-bold text-cyan-300 text-sm sm:text-base block">2. Compresión de Volatilidad (Muelle Squeeze)</span>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Las explosiones direccionales son precedidas por fases anómalas de baja volatilidad donde el precio comprime su rango elástico dentro de las bandas Donchian de 20 sesiones.
                  </p>
                  <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 text-xs sm:text-sm text-cyan-300 font-bold">
                    Ancho_20 = (High₂₀ - Low₂₀) / Close &nbsp;·&nbsp; Percentil ≤ 25%
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Cuando el percentil de ancho se sitúa en el <strong className="text-cyan-300 font-bold">25% inferior histórico</strong>, el activo entra en alerta de <em>"Resorte Comprimido"</em>, anticipando una ruptura inminente.
                  </p>
                </div>

                {/* Pilar 3: Inercia Fractal & Sorpresa de Reconstrucción VAE */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <span className="font-bold text-fuchsia-300 text-sm sm:text-base block">3. Inercia Fractal &amp; Sorpresa de Reconstrucción VAE</span>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Para descartar falsos amagos, la ruptura debe estar respaldada por un <strong className="text-fuchsia-300 font-bold">Exponente Hurst H &gt; 0.54</strong> (memoria fractal persistente) y un factor de sorpresa o anomalía de reconstrucción del VAE <strong className="text-fuchsia-300 font-bold">S ≥ 1.4σ</strong>, confirmando una ruptura genuina que desplaza el estado del mercado fuera de la variedad latente basal.
                  </p>
                </div>

                {/* Pilar 4: Ejecución Convexa y Stop Trailing 2N */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <span className="font-bold text-emerald-300 text-sm sm:text-base block">4. Ejecución Convexa y Trailing Stop 2N</span>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    <strong className="text-emerald-400 font-bold">Regla Sagrada de Convexidad:</strong> <em>"Corta el riesgo a -2N de forma automática, pero jamás fijes un Take Profit estático"</em>. El stop se recalcula dinámicamente como <code className="text-emerald-300 font-bold font-mono">Máximo_Alcanzado - 2N</code>, permitiendo capturar ganancias de +6N, +10N o +15N.
                  </p>
                  <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 text-xs sm:text-sm text-emerald-300 font-bold">
                    Asimetría R/R Esperada: 1 : 5.0 a 1 : 10.0 &nbsp;·&nbsp; Win Rate: 30-35% &nbsp;·&nbsp; PF &gt; 2.5
                  </div>
                </div>
              </div>
            </div>

            {/* 2.7 Cálculo Unificado del Score Táctico (0 a 100 pts) */}
            <div id="sec-tactical-score" className="bg-slate-900/60 border border-cyan-500/30 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5 text-cyan-400 font-bold font-mono text-base sm:text-lg">
                  <Sparkles className="h-5 w-5 shrink-0" />
                  <span>2.7 Cálculo Unificado del Score Táctico de los Tickers (0 a 100 pts)</span>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 shrink-0">
                  Rating 4 Pilares (0-100 pts)
                </span>
              </div>

              <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                El <strong className="text-white font-bold">Score Táctico (0 a 100 pts)</strong> es el indicador sintético canónico que evalúa y jerarquiza la oportunidad operativa de cada activo a lo largo de las vistas de <strong className="text-cyan-300 font-semibold">Mi Cartera</strong>, <strong className="text-cyan-300 font-semibold">Escáner de Índices</strong>, <strong className="text-cyan-300 font-semibold">Comparador IA</strong> y el <strong className="text-cyan-300 font-semibold">Dashboard Individual</strong>.
              </p>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                Su algoritmo unificado condensa la información prospectiva de la red neuronal Time-LLM, el régimen estocástico cuántico HQMM, la calidad de la asimetría riesgo/recompensa y la memoria fractal de Mandelbrot en 4 pilares ponderados:
              </p>

              {/* Formulación Matemática Detallada de los 4 Pilares */}
              <div className="space-y-4">
                <h4 className="text-xs sm:text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span>A. Formulación Matemática Detallada de los 4 Pilares</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
                  {/* Pilar 1: Vector Predictivo (0-35 pts) */}
                  <div className="bg-slate-950/80 border border-cyan-500/30 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-cyan-400 text-sm sm:text-base font-mono">1. Vector Predictivo Time-LLM</span>
                      <span className="px-2.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 text-xs font-mono font-bold border border-cyan-500/30">Max 35 pts</span>
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Transforma el retorno porcentual proyectado a 14 sesiones (<code className="text-cyan-300 font-mono">r_proj</code>) y la confianza del ensamble (<code className="text-cyan-300 font-mono">C ∈ [0, 1]</code>):
                    </p>
                    <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 text-xs sm:text-sm text-cyan-200 font-mono space-y-1.5 overflow-x-auto">
                      <div className="text-slate-400">// Para Retorno Alcista (r_proj ≥ 0):</div>
                      <div className="text-white font-bold">Score_Vector = round( min(35, max(0, (14 + r_proj * 2.8) * (0.6 + 0.4 * C))) )</div>
                      <div className="text-slate-400 pt-1">// Para Retorno Bajista (r_proj &lt; 0):</div>
                      <div className="text-cyan-300 font-bold">Score_Vector = round( min(35, max(0, 14 + r_proj * 2.0)) )</div>
                    </div>
                  </div>

                  {/* Pilar 2: Coherencia Cuántica HQMM (0-25 pts) */}
                  <div className="bg-slate-950/80 border border-amber-500/30 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-400 text-sm sm:text-base font-mono">2. Coherencia y Probabilidad HQMM</span>
                      <span className="px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-300 text-xs font-mono font-bold border border-amber-500/30">Max 25 pts</span>
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Suma la probabilidad de la masa alcista (<code className="text-amber-300 font-mono">P_Bull ∈ [0, 1]</code>) y la bonificación por baja Entropía de Von Neumann (<code className="text-amber-300 font-mono">S ≤ 0.85</code> bits):
                    </p>
                    <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 text-xs sm:text-sm text-amber-200 font-mono space-y-1.5 overflow-x-auto">
                      <div className="text-white">Base_Prob = P_Bull * 15</div>
                      <div className="text-white">Bonus_Coherencia = S &lt; 0.85 ? ((0.85 - S) / 0.85) * 10 : 0</div>
                      <div className="text-amber-300 font-bold">Score_Quantum = round( min(25, max(0, Base_Prob + Bonus_Coherencia)) )</div>
                    </div>
                  </div>

                  {/* Pilar 3: Asimetría Riesgo/Recompensa (0-25 pts) */}
                  <div className="bg-slate-950/80 border border-emerald-500/30 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-400 text-sm sm:text-base font-mono">3. Asimetría R/R &amp; Stop Loss</span>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-xs font-mono font-bold border border-emerald-500/30">Max 25 pts</span>
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Evalúa el ratio asimétrico <code className="text-emerald-300 font-mono">R/R = TP1 / SL</code> y añade bonificación si el Stop Loss es acotado (<code className="text-emerald-300 font-mono">SL ≤ 6.0%</code>):
                    </p>
                    <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 text-xs sm:text-sm text-emerald-200 font-mono space-y-1.5 overflow-x-auto">
                      <div className="text-white">Base_RR = (Ratio_RR / 2.5) * 18</div>
                      <div className="text-white">Bonus_SL = SL_pct ≤ 6.0% ? 5 : 2</div>
                      <div className="text-emerald-300 font-bold">Score_RR = round( min(25, max(0, Base_RR + Bonus_SL)) )</div>
                    </div>
                  </div>

                  {/* Pilar 4: Inercia Hurst & Regularización VAE (0-15 pts) */}
                  <div className="bg-slate-950/80 border border-fuchsia-500/30 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-fuchsia-400 text-sm sm:text-base font-mono">4. Inercia Hurst &amp; Regularización VAE</span>
                      <span className="px-2.5 py-0.5 rounded bg-fuchsia-500/10 text-fuchsia-300 text-xs font-mono font-bold border border-fuchsia-500/30">Max 15 pts</span>
                    </div>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                      Mide la persistencia del Exponente Hurst (<code className="text-fuchsia-300 font-mono">H</code>) y añade 3 pts si la regularización del VAE confirma un espacio latente coherente sin shocks anómalos:
                    </p>
                    <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 text-xs sm:text-sm text-fuchsia-200 font-mono space-y-1.5 overflow-x-auto">
                      <div className="text-slate-400">// En Sesgo Alcista:</div>
                      <div className="text-white">Raw_Hurst = H &gt; 0.50 ? 6 + ((H - 0.50) / 0.20) * 6 : 6 - ((0.50 - H) / 0.20) * 4</div>
                      <div className="text-fuchsia-300 font-bold">Score_Hurst = round( min(15, max(0, Raw_Hurst + (Armonico ? 3 : 0))) )</div>
                    </div>
                  </div>
                </div>

                {/* Ejemplo Numérico Práctico Caso Real */}
                <div className="p-4 rounded-xl bg-slate-950 border border-purple-500/30 space-y-2.5">
                  <span className="font-mono font-bold text-purple-300 text-xs sm:text-sm uppercase tracking-wider block">
                    Ejemplo Numérico Resuelto de Cálculo del Score Táctico
                  </span>
                  <div className="text-xs sm:text-sm text-slate-300 space-y-1 font-mono leading-relaxed">
                    <div>• <strong className="text-white">Activo:</strong> ASML Holding NV (P = €680.00) · Sesgo Alcista (r_proj = +8.5%, C = 0.80, P_Bull = 0.70, S = 0.34 bits, TP1 = 8.5%, SL = 3.5%, H = 0.62, Armónico)</div>
                    <div className="text-cyan-300 pl-3">1. Score Vector   = round((14 + 8.5 * 2.8) * (0.6 + 0.4 * 0.80)) = round(37.8 * 0.92) = 35 pts</div>
                    <div className="text-amber-300 pl-3">2. Score Quantum  = round((0.70 * 15) + ((0.85 - 0.34)/0.85)*10) = round(10.5 + 6.0) = 17 pts</div>
                    <div className="text-emerald-300 pl-3">3. Score R/R      = round(((2.43 / 2.5) * 18) + 5) = round(17.5 + 5) = 23 pts</div>
                    <div className="text-fuchsia-300 pl-3">4. Score Hurst    = round((6 + ((0.62 - 0.50)/0.20)*6) + 3) = round(9.6 + 3) = 13 pts</div>
                    <div className="text-white font-bold pt-1 pl-3 text-sm">
                      ➔ Score Táctico Total = min(100, 35 + 17 + 23 + 13) = <span className="text-emerald-400 font-black text-base">88 pts / 100 pts</span> (Clasificación: Fuerte)
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabla de Rangos e Interpretación */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs sm:text-sm font-mono font-bold text-white uppercase tracking-wider">
                  B. Escala de Interpretación y Código de Colores
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm border border-slate-800">
                    <thead className="bg-slate-950 font-mono text-slate-200 border-b border-slate-800 font-bold">
                      <tr>
                        <th className="p-3">Rango de Score</th>
                        <th className="p-3">Clasificación Táctica</th>
                        <th className="p-3">Identificador Visual</th>
                        <th className="p-3">Recomendación de Cartera</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      <tr className="bg-slate-900/40">
                        <td className="p-3 font-mono font-bold text-emerald-400">85 a 100 pts</td>
                        <td className="p-3 font-bold text-emerald-300">Fuerte (Convicción Máxima)</td>
                        <td className="p-3"><span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 font-mono font-bold text-xs border border-emerald-500/40">85+ Fuerte</span></td>
                        <td className="p-3 text-slate-300">Alineación óptima en los 4 pilares. Candidato prioritario para compra/swing.</td>
                      </tr>
                      <tr className="bg-slate-900/20">
                        <td className="p-3 font-mono font-bold text-cyan-400">65 a 84 pts</td>
                        <td className="p-3 font-bold text-cyan-300">Moderado (Favorabilidad)</td>
                        <td className="p-3"><span className="px-2.5 py-1 rounded-md bg-cyan-500/20 text-cyan-300 font-mono font-bold text-xs border border-cyan-500/40">65-84 Moderado</span></td>
                        <td className="p-3 text-slate-300">Perspectiva favorable. Aceptable para acumulación con Stop Loss estándar.</td>
                      </tr>
                      <tr className="bg-slate-900/40">
                        <td className="p-3 font-mono font-bold text-amber-400">45 a 64 pts</td>
                        <td className="p-3 font-bold text-amber-300">Neutral (Rango / Indecisión)</td>
                        <td className="p-3"><span className="px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 font-mono font-bold text-xs border border-amber-500/40">45-64 Neutral</span></td>
                        <td className="p-3 text-slate-300">Señales contrapuestas o bajo margen R/R. Mantener vigilancia sin abrir compras.</td>
                      </tr>
                      <tr className="bg-slate-900/20">
                        <td className="p-3 font-mono font-bold text-rose-400">0 a 44 pts</td>
                        <td className="p-3 font-bold text-rose-300">Débil / Desfavorable</td>
                        <td className="p-3"><span className="px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 font-mono font-bold text-xs border border-rose-500/40">0-44 Débil</span></td>
                        <td className="p-3 text-slate-300">Riesgo elevado o dominancia bajista. Evitar compras o considerar salida.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* ========================================== */}
          {/* PARTE III: GUÍA DE PANTALLAS Y GRÁFICOS */}
          {/* ========================================== */}
          <section id="parte-3" className="space-y-6 pt-6">
            <div className="border-b border-slate-800 pb-3 flex items-center gap-3">
              <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 font-mono font-bold text-xs border border-emerald-500/20">
                PARTE III
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Descripción de Secciones, Pantallas y Gráficos
              </h2>
            </div>

            {/* 3.1 Header */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Compass className="h-4 w-4 text-cyan-400" />
                3.1 Barra Superior y Controles Globales (Header)
              </h3>
              <p className="text-sm text-slate-300">
                • <strong className="text-white">Buscador y Tickers Rápidos:</strong> Permite consultar cualquier ticker global o seleccionar valores líderes del IBEX 35 (SAN, BBVA, ITX, IBE) y de Wall Street (NVDA, AAPL, MSFT).
                <br />• <strong className="text-white">Campana de Alertas HQMM:</strong> Notificador en tiempo real con contador y animación pulsante carmín cuando ocurren cruces críticos de soporte S1. Abre el modal de notificaciones.
                <br />• <strong className="text-white">Botón Re-analizar:</strong> Fuerza una consulta fresca a las cotizaciones y reejecuta el pipeline completo de cálculo.
                <br />• <strong className="text-white">Botón Informe PDF:</strong> Salta a la sección de generación de informes para descargar el dictamen ejecutivo en A4.
              </p>
            </div>

            {/* 3.2 Banner de Alertas */}
            <div id="sec-pantalla-alertas" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                3.2 Monitor de Notificaciones y Mapa Cuántico (HQMMVisualNotificationsBanner)
              </h3>
              <p className="text-sm text-slate-300">
                Ubicado en la cabecera del Dashboard principal, analiza los cruces instantáneos del precio respecto a las cotas del modelo:
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-400 pl-1">
                <li><strong className="text-slate-200">Tarjetas de Alerta:</strong> Señalizan la severidad del evento (Crítica, Alta, Media, Informativa), la causa del cruce y la recomendación táctica directa.</li>
                <li><strong className="text-slate-200">Mapa Visual de Niveles:</strong> Barra horizontal que posiciona el precio actual respecto a S2, S1, P, R1 y R2 con sus respectivas distancias porcentuales.</li>
                <li><strong className="text-slate-200">Alerta Sonora Cuántica:</strong> Generador de tonos Web Audio API que emite una señal audible discreta ante advertencias críticas (conmutador para silenciar/activar en cualquier momento).</li>
              </ul>
            </div>

            {/* 3.3 Gráfica Interactiva */}
            <div id="sec-pantalla-grafica" className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-cyan-400" />
                3.3 Gráfica Interactiva Principal (ComparisonChart)
              </h3>
              <p className="text-sm text-slate-300">
                Es el corazón visual del sistema. Representa de forma simultánea el pasado, la validación fuera de muestra y el futuro proyectado:
              </p>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-300 space-y-1.5">
                <div>• <strong className="text-white">Línea Blanca Continua:</strong> Cotizaciones históricas reales del activo.</div>
                <div>• <strong className="text-emerald-400">Línea Esmeralda Discontinua:</strong> Proyección generada por el modelo Time-LLM.</div>
                <div>• <strong className="text-amber-400">Línea Ámbar Discontinua:</strong> Proyección generada por el modelo cuántico HQMM.</div>
                <div>• <strong className="text-cyan-400">Área Sombreada:</strong> Intervalo de confianza condicional al 95%.</div>
                <div>• <strong className="text-emerald-300">Línea Horizontal R1 (Verde):</strong> Resistencia cuántica inmediata calculada por el HQMM con su precio exacto.</div>
                <div>• <strong className="text-cyan-300">Línea Horizontal P (Azul Cielo):</strong> Pivote cuántico central de deriva esperada.</div>
                <div>• <strong className="text-rose-400">Línea Horizontal S1 (Rojo/Fucsia):</strong> Soporte cuántico inmediato de contención.</div>
                <div>• <strong className="text-slate-400">Controles de Visualización:</strong> Toggles para activar/ocultar capas, botones de zoom temporal (1M, 3M, 6M, Todo) y slider deslizante (*Brush*) para navegación milimétrica por fechas.</div>
              </div>
            </div>

            {/* 3.4 Vistas Especializadas */}
            <div id="sec-pantalla-vistas" className="space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-400" />
                3.4 Pantallas y Vistas Especializadas de la Aplicación
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <Atom className="h-4 w-4 text-amber-400" />
                    <span>Régimen Cuántico (QuantumRegimeView)</span>
                  </div>
                  <p className="text-slate-400">
                    Desglose matricial de ρ(t), gráfico de áreas apiladas con la evolución temporal de probabilidades Bull/Bear/Superposición y gráfico de la Entropía de Von Neumann S(ρ).
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <Layers className="h-4 w-4 text-cyan-400" />
                    <span>Análisis Fractal (FractalAnalysisView)</span>
                  </div>
                  <p className="text-slate-400">
                    Gráfica bilogarítmica R/S vs τ, pendiente del Exponente de Hurst H, Dimensión Fractal D y clasificación formal de persistencia o antipersistencia.
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    <span>Síntesis y Ensamble IA (AIModelSynthesisView)</span>
                  </div>
                  <p className="text-slate-400">
                    Gráfico radar de fortalezas de modelos, pesos asignados por la regla bayesiana inversa al MSE y dictamen operativo sintético.
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <TrendingUp className="h-4 w-4 text-emerald-400" />
                    <span>Simulación 6M & B&H (BacktestSimulationView)</span>
                  </div>
                  <p className="text-slate-400">
                    Curva de patrimonio frente al benchmark pasivo *Buy & Hold*, Sharpe, Calmar, Max Drawdown y tabla exhaustiva de cada operación simulada.
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <Flame className="h-4 w-4 text-amber-400" />
                    <span>Escáner de Índices (IndexScannerView)</span>
                  </div>
                  <p className="text-slate-400">
                    Screening multiactivo del IBEX 35, EuroStoxx 50, Nasdaq 100 y S&P 500 con ranking algorítmico de oportunidades y filtros por RSI y momentum.
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <Briefcase className="h-4 w-4 text-cyan-400" />
                    <span>Mi Cartera (PortfolioView)</span>
                  </div>
                  <p className="text-slate-400">
                    Monitor cuantitativo de activos favoritos con detección multiactivo de cruces de cotas HQMM en tiempo real.
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <FileText className="h-4 w-4 text-blue-400" />
                    <span>Informe Institucional (TickerReportSection)</span>
                  </div>
                  <p className="text-slate-400">
                    Compilador de dictámenes ejecutivos formales con desglose cuantitativo, escenarios probabilísticos y exportación descargable en PDF.
                  </p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-white font-bold font-mono">
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                    <span>Centro de Alertas (HQMMNotificationsCenterModal)</span>
                  </div>
                  <p className="text-slate-400">
                    Bandeja centralizada para auditar todos los cruces y advertencias cuánticas históricas y activas con filtros por criticidad.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ========================================== */}
          {/* PARTE IV: REGLAS MNEMOTÉCNICAS Y GLOSARIO */}
          {/* ========================================== */}
          <section id="parte-4" className="space-y-6 pt-6">
            <div className="border-b border-slate-800 pb-3 flex items-center gap-3">
              <span className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 font-mono font-bold text-xs border border-cyan-500/20">
                PARTE IV
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Reglas Mnemotécnicas y Resumen Rápido
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-800">
                <thead className="bg-slate-950 font-mono text-slate-300 border-b border-slate-800">
                  <tr>
                    <th className="p-2.5">Variable Cuantitativa</th>
                    <th className="p-2.5">Condición Numérica</th>
                    <th className="p-2.5">Diagnóstico de Régimen</th>
                    <th className="p-2.5">Directriz Operativa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  <tr className="bg-slate-900/40">
                    <td className="p-2.5 font-bold text-white">Exponente de Hurst H</td>
                    <td className="p-2.5 font-mono text-emerald-400">H &gt; 0.55</td>
                    <td className="p-2.5">Inercia Tendencial (Memoria)</td>
                    <td className="p-2.5 font-semibold text-emerald-300">Seguir tendencia / Compras en roturas de nivel.</td>
                  </tr>
                  <tr className="bg-slate-900/20">
                    <td className="p-2.5 font-bold text-white">Exponente de Hurst H</td>
                    <td className="p-2.5 font-mono text-rose-400">H &lt; 0.45</td>
                    <td className="p-2.5">Antipersistencia (Reversión)</td>
                    <td className="p-2.5 font-semibold text-rose-300">Operar contratendencia / Vender resistencias R1.</td>
                  </tr>
                  <tr className="bg-slate-900/40">
                    <td className="p-2.5 font-bold text-white">Entropía Von Neumann</td>
                    <td className="p-2.5 font-mono text-emerald-400">S(ρ) &lt; 1.35 bits (S_norm &lt; 0.85)</td>
                    <td className="p-2.5">Alta Coherencia Cuántica</td>
                    <td className="p-2.5 font-semibold text-emerald-300">Convicción direccional elevada; operar con normalidad.</td>
                  </tr>
                  <tr className="bg-slate-900/20">
                    <td className="p-2.5 font-bold text-white">Entropía Von Neumann</td>
                    <td className="p-2.5 font-mono text-amber-400">S(ρ) &gt; 1.35 bits (S_norm &gt; 0.85)</td>
                    <td className="p-2.5">Alerta Crítica de Decoherencia</td>
                    <td className="p-2.5 font-semibold text-amber-300">Umbral crítico de la alerta: reducir tamaño de posición y elevar stops.</td>
                  </tr>
                  <tr className="bg-slate-900/40">
                    <td className="p-2.5 font-bold text-white">Entropía Von Neumann</td>
                    <td className="p-2.5 font-mono text-rose-400">S(ρ) &gt; 1.48 bits (S_norm &gt; 0.93)</td>
                    <td className="p-2.5">Decoherencia Extrema (Caos)</td>
                    <td className="p-2.5 font-semibold text-rose-300">Abstención operativa total; bloqueo estricto de compras.</td>
                  </tr>
                  <tr className="bg-slate-900/40">
                    <td className="p-2.5 font-bold text-white">Cota Cuántica R1</td>
                    <td className="p-2.5 font-mono text-emerald-400">Precio &gt; R1</td>
                    <td className="p-2.5">Ruptura Alcista</td>
                    <td className="p-2.5 font-semibold text-emerald-300">Mantener posición larga; situar stop de protección en R1.</td>
                  </tr>
                  <tr className="bg-slate-900/20">
                    <td className="p-2.5 font-bold text-white">Cota Cuántica S1</td>
                    <td className="p-2.5 font-mono text-rose-400">Precio &lt; S1</td>
                    <td className="p-2.5">Perforación Bajista</td>
                    <td className="p-2.5 font-semibold text-rose-300">Salida preventiva / Ejecutar orden de Stop Loss.</td>
                  </tr>
                  <tr className="bg-slate-900/40">
                    <td className="p-2.5 font-bold text-white">Pivote Cuántico P</td>
                    <td className="p-2.5 font-mono text-cyan-400">Distancia &gt; 3.0%</td>
                    <td className="p-2.5">Desequilibrio en H &lt; 0.48</td>
                    <td className="p-2.5 font-semibold text-cyan-300">Entrada táctica buscando retorno al centro de gravedad P.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* ========================================== */}
          {/* PARTE V: ARQUITECTURA PREDICTIVA AVANZADA */}
          {/* ========================================== */}
          <section id="parte-5" className="space-y-6 pt-4 border-t border-slate-800">
            <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 text-cyan-300 font-mono font-bold text-xs border border-cyan-500/30">
                  PARTE V
                </span>
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                    Arquitectura Predictiva Avanzada &amp; Mejoras Cuantitativas
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Modelado no lineal de alta resolución, funciones de pérdida asimétricas y garantías estadísticas no paramétricas.
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Producción Activa
              </span>
            </div>

            <p className="text-slate-300 leading-relaxed text-sm">
              Esta sección formaliza las 6 optimizaciones estructurales incorporadas en el motor cuántico, termodinámico y neuronal. Su propósito conjunto es resolver los fallos habituales de los modelos financieros clásicos: la asimetría del riesgo de mercado, la saturación en eventos de cola, el sobre-ajuste fuera de muestra y la pérdida de coherencia cuántica en cambios bruscos de fase.
            </p>

            {/* 5.1 Regime-Conditional MoE Gating */}
            <div id="sec-moe-gating" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-cyan-400 font-bold font-mono text-sm">
                  <Layers className="h-4 w-4" />
                  <span>5.1 Red de Compuertas MoE Condicional al Régimen (Regime-Conditional MoE Gating)</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                  Dinámica Paso a Paso (t = 1..14)
                </span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                En lugar de unificar los modelos mediante un promedio ponderado estático e invariable en el tiempo, el sistema implementa una <strong>Red de Compuertas de Mezcla de Expertos (Mixture of Experts - MoE)</strong>. Los pesos de Time-LLM, Quantum HQMM y VAE Temporal se recalculan dinámicamente para cada sesión prospectiva $t$:
              </p>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-cyan-200 overflow-x-auto space-y-2">
                <div className="text-slate-400">// Formulación de la Compuerta Softmax Condicional</div>
                <div>w_m(t) = exp( G_m(t) ) / [ Sum_k exp( G_k(t) ) ]</div>
                <div className="text-slate-300 pt-1">
                  • G_LLM(t) = w_baseLLM * [ 1 + 1.5*(H - 0.5) - 1.2*max(0, S_rho - 0.5) - 0.12*(t/T) ]<br />
                  • G_HQMM(t) = w_baseHQMM * [ 1 + 1.6*max(0, S_rho - 0.5) - 0.5*(H - 0.5) + 0.10*(t/T) ]<br />
                  • G_VAE(t) = w_baseVAE * [ 1 + (Surprise &gt; 1.5 ? 0.35 : 0) + 0.25*(H &lt; 0.48 ? 1 : 0) ]
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                  <span className="font-bold text-emerald-400 block mb-1">Inercia Fractal (H &gt; 0.55)</span>
                  <span className="text-slate-300">Time-LLM toma predominancia (&gt;50%) para proyectar continuidad de tendencia en regímenes estables de baja entropía.</span>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                  <span className="font-bold text-cyan-400 block mb-1">Caos Entrópico (S_rho &gt; 0.65)</span>
                  <span className="text-slate-300">Quantum HQMM asume el control para absorber transiciones de fase cuántica y dispersión estocástica.</span>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                  <span className="font-bold text-fuchsia-400 block mb-1">Anomalía Latente / Shock VAE</span>
                  <span className="text-slate-300">VAE Temporal eleva su ponderación al detectar divergencias en el espacio latente o picos de error de reconstrucción.</span>
                </div>
              </div>
            </div>

            {/* 5.2 Asymmetric Linex Loss */}
            <div id="sec-asymmetric-loss" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-400 font-bold font-mono text-sm">
                  <AlertTriangle className="h-4 w-4" />
                  <span>5.2 Función de Pérdida Financiera Asimétrica (Linex &amp; Penalización Direccional)</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                  Protección de Capital
                </span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                El Error Cuadrático Medio clásico (MSE) es simétrico: penaliza igual equivocarse hacia arriba que hacia abajo. En la gestión de carteras real, <strong>sobreestimar el precio en un mercado bajista (comprar en trampa de toros)</strong> causa pérdidas severas, mientras que subestimar una subida solo implica coste de oportunidad. El motor incorpora la función de pérdida asimétrica Linex ponderada:
              </p>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-rose-200 overflow-x-auto space-y-2">
                <div className="text-slate-400">// Función de Pérdida Linex con Penalización de Signo Direccional</div>
                <div>e_rel = (y_pred - y_real) / |y_real|</div>
                <div>L_asym = (2 / a^2) * [ exp(a * e_rel) - a * e_rel - 1 ] + lambda * (sign(Delta y_real) != sign(Delta y_pred) ? |e_rel| : 0)</div>
                <div className="text-slate-400 text-[11px] pt-1">
                  Donde a = 1.2 (parámetro de asimetría) penaliza exponencialmente la sobre-predicción alcista ante caídas reales.
                </div>
              </div>

              <p className="text-xs text-slate-400">
                La auditoría del modelo ganador combina el <strong>60% del MSE empírico</strong> con el <strong>40% de la Pérdida Asimétrica</strong>, impidiendo que resulte ganador un modelo que tenga bajo MSE medio pero cometa errores catastróficos en caídas.
              </p>
            </div>

            {/* 5.3 Garman-Klass Volatility & VWAP */}
            <div id="sec-garman-klass-vwap" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-purple-400 font-bold font-mono text-sm">
                <BarChart3 className="h-4 w-4" />
                <span>5.3 Volatilidad Realizada Garman-Klass &amp; Desviación VWAP</span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                Para superar las limitaciones de la desviación estándar simple basada exclusivamente en precios de cierre (Close-to-Close), se introducen dos sensores estocásticos de microestructura:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-purple-300 font-mono text-xs block">Estimador de Garman-Klass (GK Volatility)</span>
                  <div className="font-mono text-xs text-slate-300 bg-slate-900 p-2.5 rounded border border-slate-800">
                    sigma_GK^2 = 0.5 * ln(H/L)^2 - (2*ln(2) - 1) * ln(C/O)^2
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Aprovecha los precios Open, High, Low y Close de cada sesión. Ofrece una eficiencia estadística <strong>hasta 8 veces superior</strong> a la varianza clásica, eliminando el sesgo de apertura nocturna.
                  </p>
                </div>

                <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-cyan-300 font-mono text-xs block">Desviación del VWAP Institucional</span>
                  <div className="font-mono text-xs text-slate-300 bg-slate-900 p-2.5 rounded border border-slate-800">
                    VWAP = Sum( Precio_Tipico_t * Vol_t ) / Sum( Vol_t )
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Mide la distancia porcentual del precio actual respecto al coste medio institucional ponderado por volumen. Si el precio sube pero el volumen se drena, el motor modula las bandas para anticipar agotamiento.
                  </p>
                </div>
              </div>
            </div>

            {/* 5.4 Conformal Prediction */}
            <div id="sec-conformal-prediction" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono text-sm">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>5.4 Intervalos de Predicción Conformes (Split Conformal Prediction al 90%)</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  Garantía No Paramétrica
                </span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                Las bandas de confianza tradicionales asumen una campana de Gauss ($\pm 1.96\sigma$), lo que falla sistemáticamente ante la asimetría y el exceso de curtosis de los activos financieros. La plataforma implementa <strong>Predicción Conforme Dividida (Split Conformal Prediction)</strong>:
              </p>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-emerald-300 space-y-2">
                <div>1. Residuos empíricos fuera de muestra: R_i = | y_test[i] - y_pred[i] | / y_test[i]</div>
                <div>2. Ordenación y cuantil no paramétrico al 90%: q_90 = Residuos_Ordenados[ ceil( (n + 1) * 0.90 ) ]</div>
                <div>3. Banda Conforme: [ y_hat(t) * (1 - q_90),  y_hat(t) * (1 + q_90) ]</div>
              </div>

              <p className="text-xs text-slate-400">
                <strong>Garantía Matemática:</strong> Con probabilidad exactamente mayor o igual al 90%, el precio real futuro se mantendrá dentro de este intervalo, sin requerir ningún supuesto sobre la forma distributiva de los retornos.
              </p>
            </div>

            {/* 5.5 VAE Temporal Condicional, β-Annealing y Mitigación de Posterior Collapse */}
            <div id="sec-vae-regularization" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-fuchsia-400 font-bold font-mono text-sm">
                <Sparkles className="h-4 w-4" />
                <span>5.5 VAE Temporal Condicional, β-Annealing, Alertas ELBO &amp; Score Táctico</span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                Uno de los problemas más críticos en modelos generativos variacionales aplicados a series financieras es el <em>Posterior Collapse</em>: el decodificador potente minimiza el error de reconstrucción ignorando el espacio latente z, provocando que la divergencia KL colapse a cero (D_KL &rarr; 0) y q(z|x) &equiv; p(z). Para garantizar representaciones informativas no triviales y supervisión de régimen en tiempo real, el sistema incorpora la suite completa de VAE Temporal:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                <div className="bg-slate-950/80 p-3.5 rounded-lg border border-slate-800 text-slate-300 space-y-1.5">
                  <span className="text-fuchsia-300 font-bold block mb-1">1. Programa de β-Annealing Monótono</span>
                  <div>β(t) = min( 1.0,  (t / T_warmup)^γ )</div>
                  <p className="text-[10px] text-slate-400 font-sans mt-1">
                    Durante las primeras épocas de optimización, el factor de penalización KL comienza en 0, permitiendo al codificador estructurar primero una reconstrucción precisa antes de forzar la restricción variacional gaussiana.
                  </p>
                </div>
                <div className="bg-slate-950/80 p-3.5 rounded-lg border border-slate-800 text-slate-300 space-y-1.5">
                  <span className="text-cyan-300 font-bold block mb-1">2. Restricción de Free-Bits (τ = 0.04 nats)</span>
                  <div>𝒟_KL_mod = ∑ max( τ,  𝒟_KL( q_φ(z_j|x) ∥ 𝒩(0, 1) ) )</div>
                  <p className="text-[10px] text-slate-400 font-sans mt-1">
                    Garantiza un umbral mínimo de capacidad informativa por cada dimensión latente, impidiendo que ninguna variable se vuelva un ruido blanco pasivo sin poder predictivo.
                  </p>
                </div>
              </div>

              {/* New VAE Alerting & Tactical Score integration */}
              <div className="p-4 rounded-xl bg-slate-950 border border-violet-500/30 space-y-3">
                <span className="text-violet-300 font-bold block font-mono text-xs">
                  3. Sistema de Alertas ELBO &amp; Integración en el Score Táctico (0 - 100 pts)
                </span>
                <p className="text-slate-300 text-xs leading-relaxed">
                  La vista <strong className="text-white">Temporal Vae View</strong> permite al usuario configurar umbrales dinámicos de pérdida ELBO (ej. &gt; 1.25) y factor de sorpresa estocástica ($\sigma &gt; 1.50\times$). Cuando el codificador detecta desviaciones críticas o eventos de cola fuera de distribución, genera alertas visuales tempranas e inyecta directamente un modificador de coherencia latente en el <strong className="text-cyan-300">Componente 4 del Score Táctico (/15 pts)</strong>:
                </p>
                <div className="bg-slate-900 p-3 rounded border border-slate-800 font-mono text-[11px] text-violet-200 space-y-1">
                  <div>• Régimen Estable (Sorpresa &lt; 1.3σ): +3 pts de bonificación en inercia latente.</div>
                  <div>• Transición / Dispersión: +1 pt neutral.</div>
                  <div>• Shock Estocástico Fuera de Distribución (&gt; 1.8σ): -3 pts de penalización táctica defensiva.</div>
                </div>
              </div>
            </div>

            {/* 5.6 Adaptive Quantum Hamiltonian */}
            <div id="sec-hamiltonian-tuning" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-indigo-400 font-bold font-mono text-sm">
                <Atom className="h-4 w-4" />
                <span>5.6 Aprendizaje Adaptativo del Hamiltoniano Cuántico en HQMM</span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                El operador de evolución unitaria $U(\omega) = \exp(-i H \Delta t / \hbar)$ en el espacio de Hilbert depende del ángulo de acoplamiento y tunelado $\omega$. En la nueva arquitectura, $\omega$ y la tasa de decoherencia ambiental $\gamma$ se auto-calibran dinámicamente:
              </p>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-indigo-300 space-y-1.5">
                <div>• Tunelado Cuántico Dinámico: omega = omega_base * [ 1 - 1.3*(H - 0.5) ] * [ 1 + min(1.5, Frecuencia_Saltos * 4.0) ]</div>
                <div>• Decoherencia Lindblad: gamma = gamma_base * [ Volatilidad_Realizada / Volatilidad_Referencia ]</div>
              </div>

              <p className="text-xs text-slate-400">
                Esto asegura que en acciones de baja volatilidad el sistema conserve la superposición cuántica sin saltos falsos, mientras que en activos altamente especulativos permita transiciones cuánticas rápidas entre estados alcistas y bajistas.
              </p>
            </div>

            {/* 5.7 Corwin-Schultz High-Low Implied Spread Estimator */}
            <div id="sec-corwin-schultz-advanced" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono text-sm">
                  <Droplets className="h-4 w-4" />
                  <span>5.7 Estimador de Microestructura y Spread Implícito de Corwin-Schultz (2012)</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  Microestructura L2 a Coste Cero
                </span>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                El estimador de Corwin-Schultz proporciona un sensor microestructural no invasivo que complementa la proyección de precios de Time-LLM y el régimen estocástico de HQMM/Hurst. Al evaluar el spread efectivo <strong className="text-white">S</strong>, el sistema audita la viabilidad real de ejecución y el coste de fricción de cualquier señal técnica o de ruptura.
              </p>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-emerald-300 space-y-2">
                <div className="text-slate-400">// Algoritmo de Aislamiento de Spread Corwin-Schultz (Ventana de 2 días)</div>
                <div>1. Varianza intradiaria sumada: beta = [ln(H_t-1 / L_t-1)]^2 + [ln(H_t / L_t)]^2</div>
                <div>2. Varianza ventana 2 días:     gamma = [ln(max(H_t-1, H_t) / min(L_t-1, L_t))]^2</div>
                <div>3. Constante de escala:         c = 3 - 2 * sqrt(2) ≈ 0.171572875</div>
                <div>4. Parámetro de horquilla:      alpha = (sqrt(2*beta) - sqrt(beta)) / c - sqrt(gamma / c)</div>
                <div>5. Spread efectivo S (%):       S = 2 * (exp(alpha) - 1) / (1 + exp(alpha)) * 100</div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800/80 space-y-1">
                  <span className="font-bold text-emerald-400 block mb-1">Filtro Edge / Fricción</span>
                  <div className="font-mono text-[11px] text-slate-300 bg-slate-900 p-2 rounded border border-slate-800">
                    Edge_Ratio = TP% / (2 * S%)
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Si el ratio es inferior a 3.0x, la ganancia esperada es absorbida por la horquilla de entrada y salida, bloqueando la señal por inviabilidad económica.
                  </p>
                </div>

                <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800/80 space-y-1">
                  <span className="font-bold text-cyan-400 block mb-1">Colchón Anti-Barrido SL</span>
                  <div className="font-mono text-[11px] text-slate-300 bg-slate-900 p-2 rounded border border-slate-800">
                    SL_Ajustado = SL_Base - 1.5 * S_nominal
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Evita que la fluctuación natural entre Bid y Ask active el Stop Loss de forma accidental mientras el precio de equilibrio sigue siendo válido.
                  </p>
                </div>

                <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800/80 space-y-1">
                  <span className="font-bold text-amber-400 block mb-1">Auditoría de Breakout</span>
                  <div className="font-mono text-[11px] text-slate-300 bg-slate-900 p-2 rounded border border-slate-800">
                    Delta_S = (S_actual - S_media20) / S_media20
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Un repunte severo de S en plena ruptura advierte de vacío en el libro de órdenes (trampa alcista por falta de vendedores institucionales).
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ========================================== */}
          {/* PARTE VI: MATRIZ DE COHERENCIA DE SEÑALES */}
          {/* ========================================== */}
          <section id="parte-6" className="space-y-6 pt-6 border-t border-slate-800">
            <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono font-bold text-xs border border-emerald-500/30">
                  PARTE VI
                </span>
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                    Matriz de Coherencia de Señales: Señal IA vs. Recomendación del Comité IA
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Fundamentos de la divergencia controlada entre la visión táctica a 3 meses (Mi Cartera y Escáner) y la tesis estructural (Dashboard).
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Guía Operativa Clave
              </span>
            </div>

            <p className="text-slate-300 leading-relaxed text-sm">
              Una de las consultas más frecuentes de los operadores e inversores cuantitativos es por qué un mismo activo (por ejemplo, <strong className="text-white">Schneider Electric SU.PA</strong>, <strong className="text-white">BBVA</strong> o <strong className="text-white">NVDA</strong>) puede figurar con una señal de <span className="text-emerald-400 font-bold">COMPRA TÁCTICA</span> en el <em>Escáner de Índices</em> o en <em>Mi Cartera</em> y simultáneamente mostrar <span className="text-amber-300 font-bold">MANTENER / NEUTRAL</span> en la <em>Recomendación Táctica del Comité IA</em> del Dashboard individual.
            </p>
            <p className="text-slate-300 leading-relaxed text-sm">
              Esta disparidad no constituye una contradicción ni un error del sistema, sino que responde a una <strong className="text-white">arquitectura deliberada de dos niveles temporales y metodológicos</strong>: el nivel <strong>cuantitativo-táctico (timing de swing trading a 14 sesiones)</strong> y el nivel <strong>estructural-cualitativo (gestión de cartera y ciclo a 1 año)</strong>.
            </p>

            {/* 6.1 Arquitectura de Dos Niveles */}
            <div id="sec-senales-diferencias" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900/70 border border-emerald-500/30 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono text-sm">
                  <Flame className="h-4 w-4" />
                  <span>1. Señal IA (Mi Cartera &amp; Escáner de Índices)</span>
                </div>
                <div className="text-xs text-slate-300 space-y-2">
                  <div>• <strong className="text-white">Ruta técnica del motor:</strong> <code className="text-cyan-300 font-mono">/api/stocks/scan-batch</code></div>
                  <div>• <strong className="text-white">Ventana temporal:</strong> Fija en <span className="text-emerald-300 font-bold font-mono">3 Meses (3MO)</span>.</div>
                  <div>• <strong className="text-white">Naturaleza analítica:</strong> <span className="text-purple-300 font-semibold">100% Cuantitativa, matemática y determinista</span>.</div>
                  <div>• <strong className="text-white">Algoritmo rector:</strong> Ejecuta 5 generaciones genéticas de auto-calibración recursiva (<code className="text-cyan-300 font-mono">runRecursiveSelfImprovement</code>) y simula el estado de posición (<strong className="text-white">Comprado vs. Vendido</strong>).</div>
                  <div>• <strong className="text-white">Objetivo funcional:</strong> Detección inmediata de asimetrías de swing trading a corto plazo (14 sesiones) donde el ratio TP/SL sea estadísticamente rentable.</div>
                </div>
              </div>

              <div className="bg-slate-900/70 border border-cyan-500/30 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-cyan-400 font-bold font-mono text-sm">
                  <Compass className="h-4 w-4" />
                  <span>2. Recomendación Táctica del Comité IA (Dashboard)</span>
                </div>
                <div className="text-xs text-slate-300 space-y-2">
                  <div>• <strong className="text-white">Ruta técnica del motor:</strong> <code className="text-cyan-300 font-mono">/api/stocks/forecast</code></div>
                  <div>• <strong className="text-white">Ventana temporal:</strong> Dinámica, por defecto <span className="text-cyan-300 font-bold font-mono">1 Año (1Y)</span> (o la seleccionada en la barra superior).</div>
                  <div>• <strong className="text-white">Naturaleza analítica:</strong> <span className="text-cyan-300 font-semibold">Híbrida cuantitativa + cualitativa (Gemini LLM)</span>.</div>
                  <div>• <strong className="text-white">Algoritmo rector:</strong> Síntesis generativa multimodal (<code className="text-cyan-300 font-mono">generateAISynthesisWithGemini</code>) que cruza curvas cuantitativas con catalizadores macro, riesgos geopolíticos y perfil de riesgo del inversor.</div>
                  <div>• <strong className="text-white">Objetivo funcional:</strong> Tesis operativa global de inversión para validar la idoneidad estratégica del activo en el ciclo de medio/largo plazo.</div>
                </div>
              </div>
            </div>

            {/* 6.2 Tabla de los 5 Factores de Divergencia */}
            <div id="sec-senales-5-factores" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Sliders className="h-4 w-4 text-purple-400" />
                <span>6.2 Los 5 Factores Técnicos que Originan la Divergencia de Señales</span>
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 font-mono text-slate-300 border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Factor Determinante</th>
                      <th className="p-2.5">Escáner de Índices &amp; Mi Cartera</th>
                      <th className="p-2.5">Dashboard Individual</th>
                      <th className="p-2.5">Mecánica de la Diferencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">1. Ventana Temporal</td>
                      <td className="p-2.5 font-mono text-emerald-400">3 Meses (3MO)</td>
                      <td className="p-2.5 font-mono text-cyan-400">1 Año (1Y) por defecto</td>
                      <td className="p-2.5">Un activo puede rebotar sobre soporte trimestral (Compra Táctica), pero continuar bajo la resistencia anual (Mantener/Neutral).</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">2. Filtro Macro &amp; Cualitativo</td>
                      <td className="p-2.5 font-semibold text-slate-400">Excluido (100% Matemático)</td>
                      <td className="p-2.5 font-semibold text-cyan-300">Activo (Síntesis Gemini)</td>
                      <td className="p-2.5">Si los modelos matemáticos proyectan alzas pero el contexto sectorial/macro es de alta incertidumbre, el Dashboard modera a Neutral.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">3. Estado de Calibración</td>
                      <td className="p-2.5 font-mono text-purple-300">Auto-Calibrado Activo (5 Gen.)</td>
                      <td className="p-2.5 font-mono text-slate-400">Pesos Base (50/50 estándar)</td>
                      <td className="p-2.5">En el Dashboard los pesos arrancan en balance estándar hasta pulsar «Auto-Calibrar Pesos Tácticos», lo que ajusta los umbrales de convicción.</td>
                    </tr>
                    <tr className="bg-slate-900/20">
                      <td className="p-2.5 font-bold text-white">4. Estado de Posición</td>
                      <td className="p-2.5 font-semibold text-emerald-300">Consciente de Cartera</td>
                      <td className="p-2.5 font-semibold text-slate-300">Evaluación de Entrada en Frío</td>
                      <td className="p-2.5">Si el activo ya fue comprado y no tocó Stop Loss, Cartera recomienda Mantener (dejar correr); el Dashboard evalúa si hoy es óptimo comprar de nuevo.</td>
                    </tr>
                    <tr className="bg-slate-900/40">
                      <td className="p-2.5 font-bold text-white">5. Perfil de Riesgo</td>
                      <td className="p-2.5 font-mono text-slate-400">Estándar Institucional</td>
                      <td className="p-2.5 font-mono text-amber-300">Configurable (Cons./Mod./Agr.)</td>
                      <td className="p-2.5">Bajo perfil «Conservador», el Comité IA exige mayor margen de seguridad y estrecha el Stop Loss, convirtiendo compras agresivas en neutrales.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* 6.3 Protocolo de Decisión Operativa */}
            <div id="sec-senales-operativa" className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                <Compass className="h-4 w-4 text-emerald-400" />
                <span>6.3 Protocolo Operativo Cuantitativo: ¿Cómo conjugar ambas señales?</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-cyan-400 font-mono flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold">1</span>
                    Fase de Radar (Escáner)
                  </span>
                  <p className="text-slate-300">
                    Utiliza el <strong>Escáner de Índices</strong> para cribar cientos de activos y localizar aquellos con <strong>Mayor Ratio TP/SL</strong>, Exponente de Hurst persistente ($H &gt; 0.52$) y ventaja predictiva ganadora de Time-LLM o HQMM.
                  </p>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-purple-400 font-mono flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold">2</span>
                    Fase de Validación (Dashboard)
                  </span>
                  <p className="text-slate-300">
                    Haz clic en el activo para abrir su <strong>Dashboard Individual</strong>. Pulsa <em>«Auto-Calibrar Pesos Tácticos»</em> para sincronizar los pesos del backtest, revisa el gráfico a 1 Año para verificar la tendencia de ciclo y examina los riesgos cualitativos identificados por Gemini.
                  </p>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-emerald-400 font-mono flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">3</span>
                    Fase de Monitoreo (Mi Cartera)
                  </span>
                  <p className="text-slate-300">
                    Añade el valor a <strong>Mi Cartera</strong> para seguirlo diariamente. Si la señal táctica pasa a <em>MANTENER</em> mientras la posición está en verde, permite que los beneficios alcancen el nivel de <strong>Take Profit 1</strong> sin cierres apresurados.
                  </p>
                </div>
              </div>
            </div>

            {/* 6.4 Umbral Estocástico de Von Neumann y la Paradoja de la Divergencia */}
            <div id="sec-umbral-estocastico" className="bg-slate-900/70 border border-purple-500/30 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-purple-400 font-bold font-mono text-sm">
                  <Activity className="h-4 w-4" />
                  <span>6.4 Interpretación Cuantitativa del Umbral Estocástico S* = 0.65 y la Paradoja de la Divergencia</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Física Cuántica &amp; Gobernanza Táctica
                </span>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>
                  Uno de los diagnósticos más sutiles y potentes del motor es cuando el sistema emite una recomendación de <strong>Exposición Táctica Reducida (25-30%)</strong> y evalúa la <strong className="text-white">Entropía de Von Neumann S(ρ) = 0.12</strong> frente al <strong className="text-amber-300">Umbral Estocástico Crítico S* = 0.65</strong>. Lejos de constituir un error numérico o de formato, esta comparación formaliza una <strong className="text-purple-300">interpretación rigurosa de divergencia</strong>.
                </p>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-amber-300/90 space-y-1.5 overflow-x-auto">
                  <div className="text-slate-400 font-sans font-semibold mb-1">Métrica Termodinámica Fundamental:</div>
                  <div>• Entropía de Von Neumann: S(ρ) = -Tr(ρ log₂ ρ) = -∑ λ_k log₂(λ_k) ∈ [0.00, log₂(3) ≈ 1.585 bits]</div>
                  <div>• Umbral Estocástico Crítico Calibrado: S* = 0.65 bits (Frontera de transición de fase cuántica)</div>
                  <div>• Estado Evaluado: S(ρ) = 0.12 bits (Margen de Coherencia: ΔS = 0.12 - 0.65 = -0.53 bits)</div>
                </div>

                <h4 className="font-bold text-white text-xs sm:text-sm font-mono pt-2">
                  1. Fundamento Teórico: ¿Qué significa exactamente el Umbral S* = 0.65?
                </h4>
                <p>
                  En la mecánica cuántica de regímenes financieros, la matriz de densidad <code>ρ(t) ∈ ℂ³ˣ³</code> modela los estados <code>|0⟩ (Alcista)</code>, <code>|1⟩ (Bajista)</code> y <code>|2⟩ (Superposición/Volátil)</code>. El umbral crítico <strong>S* = 0.65 bits</strong> delimita dos regímenes termodinámicos completamente dispares:
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="bg-slate-950/70 p-3.5 rounded-lg border border-emerald-500/20 space-y-1.5">
                    <span className="font-mono text-emerald-400 font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      Régimen de Coherencia Directiva (S ≤ 0.65)
                    </span>
                    <p className="text-xs text-slate-400 leading-snug">
                      La matriz cuántica está <strong>colapsada en un estado casi puro</strong> (un único autovector concentra la gran mayoría de la probabilidad). El activo exhibe una dirección clara y persistente. El ruido browniano o estocástico es mínimo.
                    </p>
                  </div>

                  <div className="bg-slate-950/70 p-3.5 rounded-lg border border-amber-500/20 space-y-1.5">
                    <span className="font-mono text-amber-400 font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      Régimen de Superposición Estocástica (S &gt; 0.65)
                    </span>
                    <p className="text-xs text-slate-400 leading-snug">
                      La matriz cuántica entra en <strong>decoherencia cuántica</strong>. Las probabilidades se dispersan entre alcistas, bajistas y neutrales. El mercado se encuentra en indecisión caótica; cualquier ruptura tiene alta probabilidad de ser una trampa (falso breakout).
                    </p>
                  </div>
                </div>

                <h4 className="font-bold text-white text-xs sm:text-sm font-mono pt-2">
                  2. La Paradoja de la Divergencia en Baja Entropía: S(ρ) = 0.12 vs. Umbral S* = 0.65
                </h4>
                <p>
                  Cuando la entropía cuántica es muy baja (ej. <strong>S = 0.12 ≪ 0.65</strong>), cabría pensar que el mercado es 100% predecible. Sin embargo, si en ese mismo momento <strong>Time-LLM proyecta una senda alcista y HQMM proyecta una senda bajista o correctiva</strong> (Conflicto de Modelos), el sistema diagnostica formalmente una <strong className="text-purple-300">Divergencia Ortogonal de Modelos</strong>:
                </p>

                <div className="bg-slate-950/80 p-4 rounded-xl border border-purple-500/30 space-y-2 text-xs">
                  <div className="text-purple-300 font-bold font-mono">
                    ¿Por qué la comparación frente al umbral 0.65 valida la divergencia?
                  </div>
                  <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                    <li>
                      <strong>Demuestra que el desacuerdo NO se debe a ruido de mercado:</strong> Si la entropía fuera <code>S = 0.78 &gt; 0.65</code>, los modelos discreparían simplemente porque el activo está desordenado y caótico.
                    </li>
                    <li>
                      <strong>Confirma una bifurcación de horizontes analíticos:</strong> Con <code>S = 0.12 ≤ 0.65</code>, el mercado es geométricamente ordenado. El conflicto indica que la arquitectura de atención temporal a 512 sesiones de Time-LLM ve una aceleración macro que colisiona ortogonalmente con los operadores de Kraus a 14 sesiones de HQMM.
                    </li>
                    <li>
                      <strong>Regla de Gobernanza de Capital:</strong> Al existir máxima convicción en ambos modelos pero en sentidos contrarios, el Comité IA protege el capital contrayendo el sizing al <strong>25-30%</strong> hasta que se resuelva la bifurcación.
                    </li>
                  </ul>
                </div>

                <h4 className="font-bold text-white text-xs sm:text-sm font-mono pt-2">
                  3. Matriz de Gobernanza Táctica según Entropía y Consenso
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-slate-800">
                    <thead className="bg-slate-950 font-mono text-slate-300 border-b border-slate-800">
                      <tr>
                        <th className="p-2.5">Entropía Cuántica S(ρ)</th>
                        <th className="p-2.5">Consenso Time-LLM / HQMM</th>
                        <th className="p-2.5">Diagnóstico del Régimen</th>
                        <th className="p-2.5">Dimensionamiento Táctico</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      <tr className="bg-slate-900/40">
                        <td className="p-2.5 font-mono text-emerald-400 font-bold">S ≤ 0.65 (ej. 0.12)</td>
                        <td className="p-2.5 font-semibold text-emerald-300">Alto Consenso</td>
                        <td className="p-2.5 font-bold text-white">Convergencia Coherente Óptima</td>
                        <td className="p-2.5 font-mono text-emerald-400 font-bold">100% (Posición Estándar)</td>
                      </tr>
                      <tr className="bg-slate-900/20">
                        <td className="p-2.5 font-mono text-purple-300 font-bold">S ≤ 0.65 (ej. 0.12)</td>
                        <td className="p-2.5 font-semibold text-rose-300">Conflicto de Modelos</td>
                        <td className="p-2.5 font-bold text-purple-300">Divergencia Ortogonal de Modelos</td>
                        <td className="p-2.5 font-mono text-amber-300 font-bold">25-30% (Exposición Reducida)</td>
                      </tr>
                      <tr className="bg-slate-900/40">
                        <td className="p-2.5 font-mono text-amber-400 font-bold">S &gt; 0.65 (ej. 0.78)</td>
                        <td className="p-2.5 font-semibold text-cyan-300">Consenso Moderado</td>
                        <td className="p-2.5 font-bold text-amber-300">Falsa Coherencia / Riesgo Decoherencia</td>
                        <td className="p-2.5 font-mono text-slate-300">50-70% (Exposición Moderada)</td>
                      </tr>
                      <tr className="bg-slate-900/20">
                        <td className="p-2.5 font-mono text-rose-400 font-bold">S &gt; 0.65 (ej. 0.85)</td>
                        <td className="p-2.5 font-semibold text-rose-300">Conflicto de Modelos</td>
                        <td className="p-2.5 font-bold text-rose-400">Superposición Estocástica Crítica</td>
                        <td className="p-2.5 font-mono text-rose-400 font-bold">0% - 25% (Esperar Confirmación)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
              <div className="space-y-1 text-center sm:text-left">
                <h4 className="text-base font-bold text-white flex items-center justify-center sm:justify-start gap-2">
                  <FileText className="h-5 w-5 text-cyan-400" />
                  Descargar Copia Completa en Formato PDF
                </h4>
                <p className="text-xs text-slate-400">
                  Obtén el manual íntegro formateado para impresión o archivado institucional en formato A4 estándar.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleDownloadPDF}
                  disabled={isDownloading}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50"
                >
                  {isDownloading ? 'Generando PDF...' : 'Descargar PDF Oficial'}
                </button>
                <button
                  onClick={onBackToDashboard}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
                >
                  Volver
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
