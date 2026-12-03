import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Yami Star ErrorBoundary caught error:', error, info.componentStack);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  handleResetToHome = (): void => {
    try {
      localStorage.removeItem('yami_star_rooms_v4');
      localStorage.removeItem('yami_star_families_v4');
      localStorage.removeItem('yami_star_daily_tasks_v4');
      localStorage.removeItem('yami_star_share_reward_v4');
    } catch {
      // ignore storage errors
    }
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#080316] px-6 text-center text-white">
          <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#13092D] p-6 shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
              <span className="text-xl font-bold">!</span>
            </div>
            <h1 className="font-display text-xl font-bold text-white">Yami Star</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Screen load karne mein temporary error aaya. Neeche Reload button dabayein.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-[44px] w-full rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 py-2.5 text-sm font-bold text-white shadow-lg"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={this.handleResetToHome}
                className="min-h-[42px] w-full rounded-2xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                Reset Cache &amp; Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
