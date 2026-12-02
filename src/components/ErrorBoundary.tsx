import React, { ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends (React.Component as unknown as {
  new (props: Props): {
    props: Props;
    state: State;
    setState(state: Partial<State>): void;
    render(): ReactNode;
  };
}) {
  state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
  }

  public handleReset = () => {
    const msg = this.state.error?.message || '';
    if (/Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(msg)) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-[300px] w-full flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 text-center shadow-xl shadow-rose-950/20 space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white font-mono">
                {this.props.fallbackTitle || 'Aviso en la Visualización Cuantitativa'}
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Se detectó una inconsistencia en los datos del activo seleccionado. Puedes reintentar la carga para regenerar el análisis completo.
              </p>
              {this.state.error?.message && (
                <div className="mt-2.5 p-2 bg-slate-950 rounded-lg text-[11px] font-mono text-rose-300/80 border border-slate-800 text-left overflow-x-auto">
                  {this.state.error.message}
                </div>
              )}
            </div>
            <div className="pt-2">
              <button
                onClick={this.handleReset}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-semibold rounded-xl transition flex items-center justify-center gap-2 mx-auto cursor-pointer shadow-md shadow-cyan-950/40"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reintentar Carga</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
