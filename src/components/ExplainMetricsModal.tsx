import React, { useState, useEffect } from 'react';
import {
  X,
  Scale,
  Calculator,
  Activity,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Percent,
  Layers,
  ArrowRight,
} from 'lucide-react';

interface ExplainMetricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSymbol?: string;
}

export const ExplainMetricsModal: React.FC<ExplainMetricsModalProps> = ({
  isOpen,
  onClose,
  currentSymbol = 'Activo',
}) => {
  const [activeTab, setActiveTab] = useState<'formulas' | 'paradox' | 'modes'>('paradox');

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        className="relative w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-bold px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">
                  Guía Cuantitativa Institucional
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {currentSymbol}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                Derivación Matemática de Métricas & Paradoja del 100% Win Rate
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 pb-2 border-b border-slate-800/80 bg-slate-900/60 shrink-0">
          <button
            onClick={() => setActiveTab('paradox')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'paradox'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>1. La Paradoja del 100% Win Rate</span>
          </button>

          <button
            onClick={() => setActiveTab('formulas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'formulas'
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            <span>2. Tabla de Fórmulas Matemáticas</span>
          </button>

          <button
            onClick={() => setActiveTab('modes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'modes'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>3. Táctica Long/Short vs Long/Cash</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs sm:text-sm">
          {/* ========================================================================= */}
          {/* TAB 1: PARADOJA DEL 100% WIN RATE                                        */}
          {/* ========================================================================= */}
          {activeTab === 'paradox' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/30 text-amber-200/90 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300 text-sm">
                  <AlertCircle className="h-4 w-4" />
                  <span>¿Por qué a igualdad de 100% Win Rate los ratios no son iguales?</span>
                </div>
                <p className="leading-relaxed text-xs sm:text-xs text-slate-300">
                  En finanzas cuantitativas, la <strong>Tasa de Acierto (Win Rate)</strong> mide únicamente la <em>frecuencia</em> de operaciones ganadoras sobre las ejecutadas, pero <strong>no mide la magnitud del beneficio</strong> ni <strong>cuántos días estuvo expuesto el capital al mercado</strong>.
                </p>
              </div>

              {/* Simulation Table: Day by Day Comparison */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-mono font-bold text-slate-200 text-xs uppercase tracking-wide flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Demostración Día a Día: Mismo 100% de Aciertos, Distinto Retorno y Sharpe</span>
                  </h4>
                  <span className="text-[11px] font-mono text-slate-400">Modo: Long / Cash (Holdout 10 Días)</span>
                </div>

                <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-950/60">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/90 text-slate-400 text-[11px]">
                        <th className="p-2.5">Día</th>
                        <th className="p-2.5">Mercado Real</th>
                        <th className="p-2.5 text-emerald-400 border-l border-slate-800">
                          Modelo A (Time-LLM) Posición
                        </th>
                        <th className="p-2.5 text-emerald-400">Retorno A</th>
                        <th className="p-2.5 text-amber-400 border-l border-slate-800">
                          Modelo B (HQMM) Posición
                        </th>
                        <th className="p-2.5 text-amber-400">Retorno B</th>
                        <th className="p-2.5 text-slate-400 border-l border-slate-800">Buy & Hold</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      <tr>
                        <td className="p-2.5 font-bold text-slate-400">Día 1</td>
                        <td className="p-2.5 text-emerald-400 font-semibold">+2.10% ▲</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-300 font-bold">Comprado (Long)</td>
                        <td className="p-2.5 text-emerald-400 font-bold">+2.10%</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Liquidez (Cash 0%)</td>
                        <td className="p-2.5 text-slate-500">0.00%</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-400">+2.10%</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-400">Día 2</td>
                        <td className="p-2.5 text-rose-400 font-semibold">-1.80% ▼</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Liquidez (Cash 0%)</td>
                        <td className="p-2.5 text-slate-500">0.00%</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Liquidez (Cash 0%)</td>
                        <td className="p-2.5 text-slate-500">0.00%</td>
                        <td className="p-2.5 border-l border-slate-800 text-rose-400">-1.80%</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-400">Día 3</td>
                        <td className="p-2.5 text-emerald-400 font-semibold">+3.40% ▲</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-300 font-bold">Comprado (Long)</td>
                        <td className="p-2.5 text-emerald-400 font-bold">+3.40%</td>
                        <td className="p-2.5 border-l border-slate-800 text-amber-300 font-bold">Comprado (Long)</td>
                        <td className="p-2.5 text-emerald-400 font-bold">+3.40%</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-400">+3.40%</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-400">Día 4</td>
                        <td className="p-2.5 text-rose-400 font-semibold">-2.10% ▼</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Liquidez (Cash 0%)</td>
                        <td className="p-2.5 text-slate-500">0.00%</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Liquidez (Cash 0%)</td>
                        <td className="p-2.5 text-slate-500">0.00%</td>
                        <td className="p-2.5 border-l border-slate-800 text-rose-400">-2.10%</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-400">Día 5</td>
                        <td className="p-2.5 text-emerald-400 font-semibold">+1.90% ▲</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-300 font-bold">Comprado (Long)</td>
                        <td className="p-2.5 text-emerald-400 font-bold">+1.90%</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Liquidez (Cash 0%)</td>
                        <td className="p-2.5 text-slate-500">0.00%</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-400">+1.90%</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-400">Día 6</td>
                        <td className="p-2.5 text-emerald-400 font-semibold">+0.85% ▲</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-300 font-bold">Comprado (Long)</td>
                        <td className="p-2.5 text-emerald-400 font-bold">+0.85%</td>
                        <td className="p-2.5 border-l border-slate-800 text-amber-300 font-bold">Comprado (Long)</td>
                        <td className="p-2.5 text-emerald-400 font-bold">+0.85%</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-400">+0.85%</td>
                      </tr>
                      <tr className="bg-slate-900/90 font-bold border-t-2 border-slate-700">
                        <td className="p-2.5 text-white">TOTALES</td>
                        <td className="p-2.5 text-slate-300">Mercado: +4.35%</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-400">4 operaciones</td>
                        <td className="p-2.5 text-emerald-400 text-sm">+8.47%</td>
                        <td className="p-2.5 border-l border-slate-800 text-amber-400">2 operaciones</td>
                        <td className="p-2.5 text-amber-400 text-sm">+4.28%</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-300">+4.35% (DD: -3.9%)</td>
                      </tr>
                      <tr className="bg-slate-950 font-bold text-[11px]">
                        <td className="p-2.5 text-cyan-400">MÉTRICAS</td>
                        <td className="p-2.5 text-slate-400">Holdout</td>
                        <td className="p-2.5 border-l border-slate-800 text-emerald-300">Win Rate: 4/4 = 100%</td>
                        <td className="p-2.5 text-emerald-300">Sharpe: ~11.2 | DD: 0%</td>
                        <td className="p-2.5 border-l border-slate-800 text-amber-300">Win Rate: 2/2 = 100%</td>
                        <td className="p-2.5 text-amber-300">Sharpe: ~5.3 | DD: 0%</td>
                        <td className="p-2.5 border-l border-slate-800 text-slate-400">Sharpe: ~0.8 | DD: -3.9%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Key Takeaways Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-emerald-400 font-bold font-mono text-xs flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>1. Win Rate = Éxito Táctico</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Ambos modelos tienen <strong>100% de aciertos</strong> porque nunca entraron al mercado para perder. Cada vez que compraron, el activo subió.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-amber-400 font-bold font-mono text-xs flex items-center gap-1.5">
                    <Percent className="h-4 w-4" />
                    <span>2. Tiempo en Mercado</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Time-LLM capturó <strong>4 sesiones alcistas</strong> (+8.47%), mientras que HQMM fue ultraconservador y solo entró en <strong>2 sesiones</strong> (+4.28%).
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-indigo-400 font-bold font-mono text-xs flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4" />
                    <span>3. Retorno Anualizado y Sharpe</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Como Sharpe divide Retorno entre Volatilidad, al generar Time-LLM el doble de beneficio diario con volatilidad similar, <strong>su Sharpe se duplica</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: TABLA DE FÓRMULAS MATEMÁTICAS                                     */}
          {/* ========================================================================= */}
          {activeTab === 'formulas' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-950/60">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/90 text-slate-300 text-[11px]">
                      <th className="p-3">Métrica</th>
                      <th className="p-3">Fórmula Matemática</th>
                      <th className="p-3">Denominador (Riesgo)</th>
                      <th className="p-3">Interpretación Cuantitativa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {/* Volatilidad Realizada */}
                    <tr>
                      <td className="p-3 font-bold text-amber-400 align-top">
                        Volatilidad Anualizada (σp)
                      </td>
                      <td className="p-3 align-top">
                        <div className="bg-slate-900 p-2 rounded border border-slate-800 text-cyan-300">
                          σp = σ_diaria × √252
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          donde σ_diaria = √[ Σ(rt - r_medio)² / (K-1) ]
                        </div>
                      </td>
                      <td className="p-3 text-slate-400 align-top">
                        Varianza total respecto a la media
                      </td>
                      <td className="p-3 text-slate-400 align-top leading-relaxed">
                        Cuantifica la dispersión o agitación del capital. Escala los días bursátiles usando la regla de la raíz del tiempo (√252 ≈ 15.87).
                      </td>
                    </tr>

                    {/* Ratio de Sharpe */}
                    <tr>
                      <td className="p-3 font-bold text-emerald-400 align-top">
                        Ratio de Sharpe (1966)
                      </td>
                      <td className="p-3 align-top">
                        <div className="bg-slate-900 p-2 rounded border border-slate-800 text-emerald-300">
                          Sharpe = (Rp - Rf) / σp
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          Rp = r_medio × 252 | Rf = 2.50% anual
                        </div>
                      </td>
                      <td className="p-3 text-slate-400 align-top">
                        <strong className="text-amber-300">σp (Volatilidad total)</strong>
                        <div className="text-[10px] text-rose-300 mt-0.5">Penaliza subidas y bajadas simétricamente</div>
                      </td>
                      <td className="p-3 text-slate-400 align-top leading-relaxed">
                        Mide cuántas unidades de rentabilidad en exceso de la renta fija se logran por cada 1% de volatilidad soportada (&gt; 1.5 es fuerte, &gt; 2.5 es institucional).
                      </td>
                    </tr>

                    {/* Ratio de Sortino */}
                    <tr>
                      <td className="p-3 font-bold text-purple-400 align-top">
                        Ratio de Sortino (1991)
                      </td>
                      <td className="p-3 align-top">
                        <div className="bg-slate-900 p-2 rounded border border-slate-800 text-purple-300">
                          Sortino = (Rp - Rf) / σ_downside
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          σ_down = √[ Σ min(0, rt - Rf_dia)² / K ] × √252
                        </div>
                      </td>
                      <td className="p-3 text-slate-400 align-top">
                        <strong className="text-purple-300">σ_downside (Desviación a la baja)</strong>
                        <div className="text-[10px] text-emerald-300 mt-0.5">NO penaliza la volatilidad alcista</div>
                      </td>
                      <td className="p-3 text-slate-400 align-top leading-relaxed">
                        Solo penaliza las jornadas que generan pérdidas por debajo del objetivo. Si el modelo no tiene caídas (Drawdown = 0%), el ratio alcanza el tope máximo (15.00).
                      </td>
                    </tr>

                    {/* Max Drawdown */}
                    <tr>
                      <td className="p-3 font-bold text-rose-400 align-top">
                        Max Drawdown (DD)
                      </td>
                      <td className="p-3 align-top">
                        <div className="bg-slate-900 p-2 rounded border border-slate-800 text-rose-300">
                          DD = (Pico - Mínimo) / Pico
                        </div>
                      </td>
                      <td className="p-3 text-slate-400 align-top">
                        Caída desde el punto más alto alcanzado
                      </td>
                      <td className="p-3 text-slate-400 align-top leading-relaxed">
                        La peor pérdida acumulada histórica que sufriría el inversor desde su máximo capital antes de recuperarse.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: MODOS DE EJECUCIÓN (LONG/SHORT vs LONG/CASH)                      */}
          {/* ========================================================================= */}
          {activeTab === 'modes' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Long / Short Card */}
                <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-indigo-300 text-sm flex items-center gap-1.5">
                      <Layers className="h-4 w-4" />
                      <span>Modo Long / Short (Bidireccional)</span>
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      Alpha Puro
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    El modelo <strong>siempre está posicionado al 100%</strong> en cada una de las sesiones:
                  </p>
                  <ul className="text-xs space-y-1.5 text-slate-300 font-mono">
                    <li className="flex items-center gap-2">
                      <span className="text-emerald-400">▲ Predice Subida:</span> Se pone en posición Comprada (Long, +1).
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-rose-400">▼ Predice Bajada:</span> Se pone en posición Corta (Short, -1).
                    </li>
                  </ul>
                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
                    💡 Si el mercado se desploma y el modelo anticipó bajada, gana dinero vendiéndose en corto. Pero si falla, asume la pérdida en corto.
                  </div>
                </div>

                {/* Long / Cash Card */}
                <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-cyan-300 text-sm flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Modo Long / Cash (Conservador)</span>
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      Protección
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    El modelo solo arriesga capital cuando anticipa un movimiento alcista claro:
                  </p>
                  <ul className="text-xs space-y-1.5 text-slate-300 font-mono">
                    <li className="flex items-center gap-2">
                      <span className="text-emerald-400">▲ Predice Subida:</span> Compra acciones (Long, +1).
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-amber-400">■ Predice Bajada:</span> Se queda al 100% en Liquidez (Cash, 0%).
                    </li>
                  </ul>
                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
                    💡 En los días bajistas su retorno es 0.0%, por lo que nunca pierde. Esto explica por qué el <strong>Win Rate sube a 100%</strong> y el <strong>Drawdown cae a 0%</strong> en varios modelos.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 bg-slate-950/80 shrink-0 text-xs">
          <span className="text-slate-400 font-mono text-[11px]">
            Basado en las formulaciones de William F. Sharpe (1966, 1994) y Frank A. Sortino (1991).
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono font-bold text-xs transition cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
