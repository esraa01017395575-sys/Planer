import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  declare state: ErrorBoundaryState;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught UI error:', error, errorInfo);
  }

  private getLanguage(): 'ar' | 'en' {
    try {
      const saved = window.localStorage.getItem('language');
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {
      // Ignore storage access errors
    }
    return document.documentElement.dir === 'ltr' ? 'en' : 'ar';
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/dashboard');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAr = this.getLanguage() === 'ar';

    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="min-h-screen bg-bg-primary text-text-primary flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-3xl border border-border bg-bg-card p-8 shadow-xl text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 text-2xl font-bold">
            !
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight">
              {isAr ? 'حدث خطأ غير متوقع' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-text-secondary leading-relaxed">
              {isAr
                ? 'واجه التطبيق مشكلة أثناء عرض هذه الصفحة. يمكنك إعادة التحميل أو العودة للرئيسية بأمان.'
                : 'The app encountered a rendering error on this view. You can safely reload or return home.'}
            </p>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-xl bg-bg-secondary border border-border px-3 py-2 text-xs text-text-secondary font-mono break-words text-start">
              {this.state.errorMessage.slice(0, 180)}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              {isAr ? 'إعادة تحميل الصفحة' : 'Reload Page'}
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-border bg-bg-secondary text-text-primary text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              {isAr ? 'العودة للرئيسية' : 'Go Home'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
