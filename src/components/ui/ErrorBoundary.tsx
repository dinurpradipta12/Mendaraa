import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level React ErrorBoundary for graceful failure recovery (frontend-engineering).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Mendaraa ErrorBoundary]', error.message, info.componentStack);
    const msg = error.message || '';
    const isStaleChunkError =
      msg.includes('not a valid JavaScript MIME type') ||
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('Loading chunk');
    if (isStaleChunkError && typeof window !== 'undefined') {
      try {
        const key = 'mendaraa_chunk_reload_at';
        const last = Number(sessionStorage.getItem(key) || '0');
        if (Date.now() - last > 10_000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-stone-50 p-6 text-center text-stone-900"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
            <h1 className="font-serif text-2xl font-semibold">Something went wrong</h1>
            <p className="mt-2 text-xs text-stone-600">{this.state.message}</p>
            <div className="mt-6 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.assign('/dashboard')}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
