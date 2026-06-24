import {
  Component,
} from "react";

import type {
  ErrorInfo,
  ReactNode,
} from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<
  Props,
  State
> {
  constructor(props: Props) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  static getDerivedStateFromError(
    error: Error
  ) {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(
    error: Error,
    errorInfo: ErrorInfo
  ) {
    console.error(
      "ErrorBoundary caught:",
      error,
      errorInfo
    );
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (
      this.state.hasError
    ) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-6">
          <div className="max-w-md w-full rounded-lg border bg-card p-8 text-center shadow-sm">
            <h1 className="text-2xl font-bold mb-3">
              Something went wrong
            </h1>

            <p className="text-muted-foreground mb-6">
              An unexpected error
              occurred while loading
              this page.
            </p>

            {this.state.error && (
              <pre className="text-left text-xs bg-muted rounded p-3 overflow-auto mb-6">
                {
                  this.state.error
                    .message
                }
              </pre>
            )}

            <button
              onClick={
                this
                  .handleReload
              }
              className="px-4 py-2 rounded-md bg-black text-white"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;