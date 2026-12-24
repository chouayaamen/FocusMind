import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { copy } from '../i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Application-level error boundary. Displays a recoverable French error state instead of a
 * blank page; does not attempt to hide/replace real functionality with fake data.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Local diagnostics only in Phase 4; no telemetry/network reporting (ADR-0005).
    console.error('FocusMind UI error boundary caught an error', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-2xl p-6">
          <Alert variant="error" role="alert" title={copy.errors.boundaryTitle}>
            <p>{copy.errors.boundaryBody}</p>
            <div className="mt-4">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  window.location.reload();
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {copy.errors.reload}
              </Button>
            </div>
          </Alert>
        </div>
      );
    }
    return this.props.children;
  }
}
