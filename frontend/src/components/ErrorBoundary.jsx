import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-ink p-6 text-center text-chalk">
          <p className="font-display text-xs uppercase tracking-widest text-evidence-glow">
            Runtime Error
          </p>
          <h1 className="mt-2 font-display text-2xl">Something went wrong</h1>
          <pre className="mt-4 max-w-xl overflow-auto rounded-sm border border-chalk/15 bg-board p-4 text-left text-xs text-tape">
            {this.state.error?.message || String(this.state.error)}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-sm bg-evidence px-4 py-2 font-display text-xs text-chalk"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
