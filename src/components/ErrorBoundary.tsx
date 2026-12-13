import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-canvas p-4 text-ink sm:p-6">
          <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center sm:p-8">
            <h1 className="font-display text-2xl font-normal text-ink">Something went wrong</h1>
            <p className="mt-2 text-sm text-ink-secondary">
              An unexpected error occurred while rendering this page.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-5 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
            >
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
