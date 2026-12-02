import React, { useState } from 'react';
import { X, Sparkles, Atom, Calculator, Database, HelpCircle, CheckCircle2, Download, BookOpen, Cpu } from 'lucide-react';
import { generateManualPDF } from '../lib/manualPDFGenerator';

interface ModelExplanationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullManual?: () => void;
}

export const ModelExplanationModal: React.FC<ModelExplanationModalProps> = ({ isOpen, onClose, onOpenFullManual }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  if (!isOpen) return null;

  const handleDownload = () => {
    setIsDownloading(true);
    setTimeout(() => {
      generateManualPDF();
      setIsDownloading(false);
    }, 200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Fundamentos Teóricos: LLM en Series Temporales vs HQMM
              </h2>
              <p className="text-xs text-slate-400">
                Arquitectura matemática, contraste de modelos y métrica de Error Cuadrático Medio (MSE)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 text-xs sm:text-sm text-slate-300">
          {/* Section 1: LLM for Time Series */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono text-sm mb-2">
              <Sparkles className="h-4 w-4" />
              <span>1. Modelo LLM Aplicado a Series Temporales (Time-LLM)</span>
            </div>
            <p className="leading-relaxed mb-2 text-slate-300">
              Los Modelos de Lenguaje Grande (LLM) procesan secuencias numéricas bursátiles mediante técnicas de{' '}
              <strong className="text-white">tokenización de series de tiempo y prompting estructural</strong>. Al
              recibir la historia reciente de precios, retornos logarítmicos, medias móviles (SMA-7, SMA-21) y el índice
              de fuerza relativa (RSI):
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-400 text-xs pl-2">
              <li>
                <strong className="text-slate-200">Reconocimiento de Patrones No Lineales:</strong> Captura dinámicas
                complejas de cambio de tendencia, rupturas de soporte/resistencia y anomalías.
              </li>
              <li>
                <strong className="text-slate-200">Inferencia de Contexto Macroeconómico:</strong> Incorpora la
                naturaleza del activo (sector, correlación con tipos de interés y volatilidad).
              </li>
              <li>
                <strong className="text-slate-200">Previsión con Intervalos:</strong> Genera predicciones puntuales
                futuras acompañadas de bandas de confianza al 95% basadas en la dispersión condicional.
              </li>
            </ul>
          </div>

          {/* Section 2: HQMM */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-amber-400 font-bold font-mono text-sm mb-2">
              <Atom className="h-4 w-4" />
              <span>2. Hidden Quantum Markov Model (HQMM)</span>
            </div>
            <p className="leading-relaxed mb-2 text-slate-300">
              Un <strong className="text-white">Modelo Cuántico Oculto de Markov</strong> generaliza los HMM clásicos
              utilizando el formalismo de la mecánica cuántica (espacio de Hilbert ℂ³):
            </p>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 font-mono text-xs text-amber-300 my-2 space-y-1">
              <div>• Estados: |0⟩ (Alcista / Bull), |1⟩ (Bajista / Bear), |2⟩ (Superposición / Volátil)</div>
              <div>• Matriz de Densidad: ρ(t) ∈ ℂ³ˣ³, con Tr(ρ) = 1, ρ ≥ 0</div>
              <div>• Operadores de Medición de Kraus: M(rₜ) = ∑ √p(rₜ|j) |j⟩⟨j| · e^(i θ(rₜ))</div>
              <div>• Filtro Cuántico: ρ(t) = [U M(rₜ) ρ(t-1) M†(rₜ) U†] / Tr(...)</div>
              <div>• Entropía de Von Neumann: S(ρ) = -Tr(ρ log₂ ρ) [Umbral Crítico S* = 0.65 bits]</div>
              <div>• Diagnóstico Estocástico: S ≤ 0.65 (Régimen Puro / Coherente); S &gt; 0.65 (Superposición / Decoherencia)</div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              A diferencia de los modelos de Markov clásicos donde los regímenes son probabilidades disjuntas, en el HQMM
              los términos no diagonales de la matriz de densidad permiten <strong className="text-slate-200">interferencia cuántica y superposición</strong>, modelando con gran precisión los agrupamientos de volatilidad y cambios súbitos de fase del mercado.
            </p>
          </div>

          {/* Section 3: Temporal VAE */}
          <div className="bg-slate-950/60 border border-violet-900/40 rounded-xl p-4">
            <div className="flex items-center gap-2 text-violet-400 font-bold font-mono text-sm mb-2">
              <Cpu className="h-4 w-4" />
              <span>3. Autoencoder Variacional Temporal (Temporal VAE) con Regularización ELBO</span>
            </div>
            <p className="leading-relaxed mb-2 text-slate-300">
              Evolución matemática del modelo conexionista: sustituye la asimetría de la fase Wake-Sleep por la optimización de la <strong className="text-white">Cota Inferior de Evidencia (ELBO)</strong> mediante el <strong className="text-violet-300">truco de reparametrización</strong> ($z = \mu + \sigma \odot \epsilon$):
            </p>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 font-mono text-xs text-violet-300 my-2 space-y-1">
              <div>• Codificador q_φ(z|x) = N(μ_φ(x), diag(σ_φ²(x))): Comprime la serie temporal en un vector latente desentrelazado.</div>
              <div>• Truco de Reparametrización: z = μ + σ ⊙ ε con ε ~ N(0, I) permite backpropagation directo con gradientes exactos.</div>
              <div>• Decodificador p_θ(x|z): Proyecta las trayectorias de precios y parametrizan la varianza de difusión condicional.</div>
              <div>• Función Objetivo ELBO: L_ELBO = E_q[log p_θ(x|z)] - β · D_KL(q_φ(z|x) ∥ N(0, I)).</div>
              <div>• Prevención de Posterior Collapse: β-Annealing cíclico/monótono y umbral Free-Bits (0.04 nats).</div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Picos de divergencia KL y errores de reconstrucción (&gt; 1.65x) actúan como <strong className="text-slate-200">detector de anomalías fuera de distribución</strong> y filtros contra trampas de volatilidad.
            </p>
          </div>

          {/* Section 4: Error Metrics */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-cyan-400 font-bold font-mono text-sm mb-2">
              <Calculator className="h-4 w-4" />
              <span>4. Métricas de Precisión: Error Cuadrático Medio (MSE)</span>
            </div>
            <p className="leading-relaxed mb-3 text-slate-300">
              Para contrastar objetivamente ambos modelos, se utiliza una{' '}
              <strong className="text-white">ventana de validación holdout (test window)</strong> con cotizaciones reales
              ya cerradas que los modelos no observaron durante el entrenamiento:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                <span className="text-cyan-300 font-bold block">MSE (Mean Squared Error)</span>
                <span className="text-slate-400 text-[11px] block mt-1">MSE = (1/n) · ∑ᵢ (yᵢ - ŷᵢ)²</span>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Penaliza cuadráticamente las desviaciones grandes; es la métrica reina en análisis financiero.
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                <span className="text-emerald-300 font-bold block">RMSE (Root Mean Squared)</span>
                <span className="text-slate-400 text-[11px] block mt-1">RMSE = √MSE</span>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Expresado en la misma unidad monetaria del activo (ej. dólares o euros).
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                <span className="text-amber-300 font-bold block">MAE (Mean Absolute Error)</span>
                <span className="text-slate-400 text-[11px] block mt-1">MAE = (1/n) · ∑ᵢ |yᵢ - ŷᵢ|</span>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Magnitud media lineal del error sin amplificación cuadrática.
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                <span className="text-purple-300 font-bold block">MAPE (Mean Absolute %)</span>
                <span className="text-slate-400 text-[11px] block mt-1">MAPE = (100%/n) · ∑ᵢ |(yᵢ - ŷᵢ)/yᵢ|</span>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Porcentaje de desviación respecto al valor real de la acción.
                </span>
              </div>
            </div>
          </div>

          {/* Section 5: Fractal Theory */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-indigo-400 font-bold font-mono text-sm mb-2">
              <span className="p-1 rounded bg-indigo-500/20 text-indigo-300">D = 2 - H</span>
              <span>5. Parámetros de la Teoría Fractal (Benoît Mandelbrot)</span>
            </div>
            <p className="leading-relaxed mb-2 text-slate-300">
              La hipótesis del mercado fractal (Edgar Peters & Benoît Mandelbrot) supera las limitaciones de la distribución normal gaussiana:
            </p>
            <div className="space-y-2 text-xs">
              <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                <span className="text-indigo-300 font-bold block">Exponente de Hurst (H) & Análisis R/S</span>
                <span className="text-slate-400 text-[11px] block mt-1">
                  Obtenido mediante regresión logarítmica del rango re-escalado: ln(R/S) = H · ln(τ) + c.
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2 text-[10px]">
                  <div className="bg-slate-950 p-1.5 rounded border border-slate-800">
                    <strong className="text-amber-400 block">H &lt; 0.50 (Anti-persistente)</strong>
                    Efecto Noé, alta rugosidad, fuerte reversión a la media.
                  </div>
                  <div className="bg-slate-950 p-1.5 rounded border border-slate-800">
                    <strong className="text-cyan-400 block">H = 0.50 (Paseo Aleatorio)</strong>
                    Movimiento Browniano estándar, ausencia de memoria temporal.
                  </div>
                  <div className="bg-slate-950 p-1.5 rounded border border-slate-800">
                    <strong className="text-emerald-400 block">H &gt; 0.50 (Persistente)</strong>
                    Efecto Joseph, memoria larga, persistencia de tendencias.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-emerald-300 font-bold block">Dimensión Fractal (D = 2 - H)</span>
                  <span className="text-slate-400 text-[11px] block mt-1">
                    Mide la rugosidad o irregularidad del perfil de precios. Si H = 0.65, D = 1.35 (curva más suave y tendencial que el 1.50 browniano).
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-cyan-300 font-bold block">Difusión Fractal de Volatilidad (τ^H)</span>
                  <span className="text-slate-400 text-[11px] block mt-1">
                    La volatilidad se expande con exponente H en lugar de la raíz cuadrada clásica √τ. Permite calcular bandas de confianza realistas.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 5: Yahoo Finance Integration */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-indigo-400 font-bold font-mono text-sm mb-1.5">
              <Database className="h-4 w-4" />
              <span>5. Integración con Yahoo Finance</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Las cotizaciones históricas se extraen de la API de Yahoo Finance (precios Open, High, Low, Close, Volume,
              rango 52 semanas y cambio regular de mercado), asegurando datos fidedignos para activos estadounidenses,
              europeos (IBEX 35, DAX), criptomonedas (BTC-USD) e índices principales (SPY, QQQ).
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/95 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onOpenFullManual && (
              <button
                onClick={() => {
                  onClose();
                  onOpenFullManual();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-cyan-500/20 transition cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Ver Manual Completo</span>
              </button>
            )}

            <button
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-semibold border border-cyan-500/30 transition cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isDownloading ? 'Generando PDF...' : 'Descargar Manual en PDF'}</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
