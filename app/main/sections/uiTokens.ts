/** 溫潤凝態物理專書 × 畫廊細線美學：保留條列清晰水平線、柔化外框輪廓與零笨重陰影 */
export const uiTokens = {
  sectionTitle:
    'font-editorial text-3xl font-semibold tracking-[-0.02em] leading-[1.15] text-[var(--app-ink)] sm:text-4xl',
  sectionHeaderRule: 'border-b border-[var(--app-rule)]/75 pb-5',
  sectionDesc: 'text-base leading-relaxed text-[var(--app-muted)]',
  buttonPrimary:
    'rounded-lg border border-[var(--app-ink)] bg-[var(--app-ink)] text-[var(--app-bg)] font-medium shadow-[0_10px_24px_-14px_rgba(16,27,34,0.55),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all duration-200 hover:bg-[var(--app-accent)] hover:border-[var(--app-accent)] hover:shadow-[0_14px_28px_-14px_rgba(27,73,101,0.55)] active:translate-y-[0.5px]',
  buttonOutline:
    'rounded-lg border border-[var(--app-rule)]/85 bg-[var(--app-surface-card)]/60 text-[var(--app-ink)] font-medium shadow-[0_1px_2px_rgba(16,27,34,0.04)] transition-all duration-200 hover:border-[var(--app-ink)]/65 hover:bg-[var(--app-surface-card)] active:translate-y-[0.5px]',
  fieldSelect:
    'custom-select appearance-none rounded-lg border border-[var(--app-rule)]/80 bg-[var(--app-surface-card)] py-2 pl-3.5 pr-9 text-sm text-[var(--app-ink)] transition-colors focus:border-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--app-surface-card)] cursor-pointer [&_option]:bg-[var(--app-bg)] [&_option]:text-[var(--app-ink)] [&_optgroup]:bg-[var(--app-bg)] [&_optgroup]:text-[var(--app-muted)]',
} as const;
