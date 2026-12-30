'use client';

import React, { useCallback } from 'react';
import { useReducedMotion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

type ElectrochromicToggleProps = {
  isDark: boolean;
  lang: 'en' | 'zh';
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
};

/**
 * 極簡建築專刊風晝夜切換鈕：
 * - 與導覽列搜尋鈕共用相同的 rounded-lg 外框、細邊線與高度（手機 44×44px、桌機 36×36px）
 * - 純 GPU 交叉旋轉與縮放切換 Sun／Moon，交由 ThemeContext 徑向光波完成柔和轉場
 */
export function ElectrochromicToggle({
  isDark,
  lang,
  onToggle,
}: ElectrochromicToggleProps) {
  const reduceMotion = useReducedMotion();
  const isZh = lang === 'zh';

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      onToggle(e);
    },
    [onToggle],
  );

  const label = isDark
    ? isZh
      ? '切換為晝讀淺色模式'
      : 'Switch to light mode'
    : isZh
      ? '切換為夜讀深色模式'
      : 'Switch to dark mode';

  const motionClass = reduceMotion
    ? ''
    : 'transition-[opacity,transform,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';

  return (
    <button
      type="button"
      aria-pressed={isDark}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className="group relative inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--app-rule)] bg-[var(--app-surface-card)]/80 text-[var(--app-muted)] transition-colors duration-200 hover:border-[var(--app-ink)] hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)] lg:h-9 lg:w-9"
    >
      <span className="relative flex h-[18px] w-[18px] items-center justify-center" aria-hidden="true">
        <Moon
          strokeWidth={1.75}
          className={`absolute h-[17px] w-[17px] group-hover:text-[var(--app-accent)] ${motionClass} ${
            isDark
              ? 'rotate-90 scale-50 opacity-0'
              : 'rotate-0 scale-100 text-[var(--app-muted)] opacity-100'
          }`}
        />
        <Sun
          strokeWidth={1.75}
          className={`absolute h-[17px] w-[17px] ${motionClass} ${
            isDark
              ? 'rotate-0 scale-100 text-[#F3DF87]/90 opacity-100 group-hover:text-[#F3DF87]'
              : '-rotate-90 scale-50 opacity-0'
          }`}
        />
      </span>
    </button>
  );
}
