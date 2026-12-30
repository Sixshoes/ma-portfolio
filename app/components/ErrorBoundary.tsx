'use client';

import React, { Component, type ReactNode } from 'react';

type Props = { children: ReactNode; fallback?: ReactNode; lang?: 'en' | 'zh' };
type State = { hasError: boolean };

/**
 * Catches render errors in child components and displays a
 * graceful fallback UI instead of a blank page.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const isEn = this.props.lang === 'en';
      return (
        this.props.fallback ?? (
          <section className="mx-auto flex max-w-6xl flex-col items-center justify-center px-6 py-20 text-center">
            <p className="font-editorial mb-2 text-lg font-semibold text-[var(--app-ink)]">
              {isEn ? 'Something went wrong loading this section' : '區塊載入發生異常'}
            </p>
            <p className="mb-5 text-sm text-[var(--app-muted)]">
              {isEn
                ? 'Please retry or refresh the page.'
                : '請點擊下方按鈕重試或重新整理頁面。'}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="rounded-full border border-[var(--app-rule)] bg-[var(--app-surface-card)] px-5 py-2 text-sm font-medium text-[var(--app-ink)] transition-colors hover:border-[var(--app-ink)] hover:bg-[var(--app-hover)]"
            >
              {isEn ? 'Try again' : '重新載入'}
            </button>
          </section>
        )
      );
    }
    return this.props.children;
  }
}
