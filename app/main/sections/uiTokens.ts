/** 凝態物理學報 × 典藏實驗室圖版版型：銳利建築邊界、紙面細線與零浮誇陰影 */
export const uiTokens = {
  sectionTitle:
    'font-editorial text-3xl font-semibold tracking-[-0.02em] leading-[1.15] text-[var(--app-ink)] sm:text-4xl',
  sectionHeaderRule: 'border-b border-[var(--app-rule)] pb-5',
  sectionDesc: 'text-base leading-relaxed text-[var(--app-muted)]',
  buttonPrimary:
    'rounded-[4px] border border-[var(--app-ink)] bg-[var(--app-ink)] text-[var(--app-bg)] font-medium transition-colors duration-200 hover:bg-[var(--app-accent)] hover:border-[var(--app-accent)]',
  buttonOutline:
    'rounded-[4px] border border-[var(--app-rule)] bg-transparent text-[var(--app-ink)] font-medium transition-colors duration-200 hover:border-[var(--app-ink)] hover:bg-[var(--app-hover)]',
  fieldSelect:
    'custom-select appearance-none rounded-[4px] border border-[var(--app-rule)] bg-[var(--app-surface-card)] py-2 pl-3.5 pr-9 text-sm text-[var(--app-ink)] transition-colors focus:border-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--app-surface-card)] cursor-pointer [&_option]:bg-[var(--app-bg)] [&_option]:text-[var(--app-ink)] [&_optgroup]:bg-[var(--app-bg)] [&_optgroup]:text-[var(--app-muted)]',
} as const;
