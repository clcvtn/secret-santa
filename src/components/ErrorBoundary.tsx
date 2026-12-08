import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#F6F4EF] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E0D9CC] rounded-2xl p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#1A1F1C]">
            Ceva nu a funcționat corect
          </h1>
          <p className="text-sm text-[#565E59] mt-2 leading-relaxed">
            Reîncarcă pagina pentru a reveni la grupul tău Secret Santa. Lista ta este păstrată în
            browser.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg transition-colors"
          >
            Reîncarcă pagina
          </button>
        </div>
      </div>
    );
  }
}
