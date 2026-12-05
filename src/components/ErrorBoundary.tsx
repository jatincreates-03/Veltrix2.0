import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Card } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('VELTRIX render error', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <Card className="mx-auto max-w-lg text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-coral-500/30 bg-coral-500/10 text-coral-300">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-mist-50">This view hit an error</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-mist-400">
          Your workspace data is still stored locally. Retry the view, or reload the workspace if
          the problem persists.
        </p>
        <p className="mt-2 break-words text-[10px] text-mist-600">{this.state.error.message}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="secondary" onClick={() => this.setState({ error: null })}>
            Try again
          </Button>
          <Button variant="primary" onClick={() => window.location.reload()}>
            Reload workspace
          </Button>
        </div>
      </Card>
    );
  }
}
