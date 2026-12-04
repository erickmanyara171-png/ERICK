import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090D] px-6 text-center text-[#F2F1F5]">
          <h1 className="font-display text-3xl font-bold">VODGE TRINITY®</h1>
          <p className="mt-3 max-w-md text-sm text-[#C0C0C8]">
            Something interrupted this session. Reload to restore your shopping experience.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-[#B9A5E8] px-6 py-2.5 text-xs font-bold tracking-wider text-[#09090D] cursor-pointer"
          >
            RELOAD STOREFRONT
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
