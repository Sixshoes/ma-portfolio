'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import { Menu, Search, X } from 'lucide-react';
import { LanguageSwitcher } from '@/app/components/LanguageSwitcher';
import { ElectrochromicToggle } from '@/app/components/ElectrochromicToggle';
import { EDITORIAL_EASE } from '@/app/components/EditorialMotion';
import { useTheme } from '@/app/ThemeContext';
import { getPreferredScrollBehavior } from '@/lib/clientUtils';
import type { NavText } from '@/lib/i18n';

type NavbarProps = {
  navText: NavText;
  lang: 'en' | 'zh';
  onOpenCommandPalette: () => void;
};

const SECTION_ORDER = ['research', 'publications', 'about', 'impact', 'contact'] as const;
type SectionId = (typeof SECTION_ORDER)[number];

const SECTION_NUMBERS: Record<SectionId, string> = {
  research: '01',
  publications: '02',
  about: '03',
  impact: '04',
  contact: '05',
};

export function Navbar({ navText, lang, onOpenCommandPalette }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const [isMac, setIsMac] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const { theme, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const plat = `${navigator.platform || ''} ${navigator.userAgent || ''}`;
    setIsMac(/mac|iphone|ipad|ipod/i.test(plat));
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isMenuOpen]);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    let lastComputeAt = 0;
    let trailingTimer: number | null = null;

    const computeActive = () => {
      rafId = 0;
      lastComputeAt = performance.now();
      const anchorY = 140;
      let current: SectionId | null = null;

      for (const id of SECTION_ORDER) {
        const el =
          document.getElementById(id) ??
          (id === 'research' ? document.getElementById('chalkboards') : null);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          current = id;
        }
      }
      // 若頁面同時存在 #chalkboards（位於 #research 上方），滑入藝廊時也高亮研究領域 § 01
      if (current === null) {
        const chalkEl = document.getElementById('chalkboards');
        if (chalkEl && chalkEl.getBoundingClientRect().top <= anchorY) {
          current = 'research';
        }
      }

      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 120;
      if (nearBottom) {
        current = SECTION_ORDER[SECTION_ORDER.length - 1];
      }

      setActiveSection((prev) => (prev === current ? prev : current));
    };

    const scheduleCompute = () => {
      const elapsed = performance.now() - lastComputeAt;
      if (elapsed >= 100) {
        if (trailingTimer !== null) {
          window.clearTimeout(trailingTimer);
          trailingTimer = null;
        }
        if (!rafId) rafId = window.requestAnimationFrame(computeActive);
        return;
      }
      if (trailingTimer === null) {
        trailingTimer = window.setTimeout(() => {
          trailingTimer = null;
          if (!rafId) rafId = window.requestAnimationFrame(computeActive);
        }, 100 - elapsed);
      }
    };

    computeActive();
    window.addEventListener('scroll', scheduleCompute, { passive: true });
    window.addEventListener('resize', scheduleCompute, { passive: true });
    const settleTimer = window.setTimeout(computeActive, 500);

    return () => {
      window.removeEventListener('scroll', scheduleCompute);
      window.removeEventListener('resize', scheduleCompute);
      window.clearTimeout(settleTimer);
      if (trailingTimer !== null) window.clearTimeout(trailingTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleScrollTop = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setIsMenuOpen(false);
    setActiveSection(null);
    window.scrollTo({ top: 0, behavior: getPreferredScrollBehavior() });
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleAnchorClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: SectionId) => {
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      setIsMenuOpen(false);
      setActiveSection(id);
      target.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
    },
    [],
  );

  const handleThemeToggleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      let clientX = e.clientX;
      let clientY = e.clientY;
      // 鍵盤 Enter/Space 觸發時 clientX/Y 為 (0,0)，改取按鈕中心座標
      if (clientX === 0 && clientY === 0) {
        const rect = e.currentTarget.getBoundingClientRect();
        clientX = rect.left + rect.width / 2;
        clientY = rect.top + rect.height / 2;
      }
      toggleTheme({ clientX, clientY });
    },
    [toggleTheme],
  );

  const isZh = lang === 'zh';
  const brandName = isZh ? '馬遠榮' : 'Prof. Yuan-Ron Ma';
  const isDark = theme === 'dark';

  return (
    <nav
      ref={navRef}
      aria-label={isZh ? '主導覽列' : 'Primary navigation'}
      className="fixed left-0 top-0 z-50 w-full border-b border-[var(--app-rule)]/70 bg-[color-mix(in_srgb,var(--app-bg)_84%,transparent)] shadow-[inset_0_-1px_0_rgba(255,255,255,0.35)] backdrop-blur-md dark:shadow-[inset_0_-1px_0_rgba(255,255,255,0.04)]"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <a
            href="#top"
            onClick={handleScrollTop}
            className="font-editorial shrink-0 whitespace-nowrap text-lg font-semibold tracking-tight text-[var(--app-ink)] transition-colors hover:text-[var(--app-accent)] sm:text-xl md:text-2xl"
          >
            {isZh ? (
              brandName
            ) : (
              <>
                <span className="sm:hidden">Prof. Ma</span>
                <span className="hidden sm:inline">{brandName}</span>
              </>
            )}
          </a>

          {/* 捲過首屏後動態淡入之期刊章節小頁眉（例：· § 02 發表著作） */}
          <div className="hidden min-w-0 overflow-hidden sm:flex sm:items-baseline">
            {activeSection ? (
              <motion.span
                key={`${lang}-${activeSection}`}
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: EDITORIAL_EASE }}
                className="inline-flex items-baseline gap-1.5 truncate text-sm text-[var(--app-muted)]"
              >
                <span aria-hidden="true" className="text-[var(--app-rule)]">
                  ·
                </span>
                <span className="font-mono text-xs font-medium text-[var(--app-accent)] [font-variant-numeric:tabular-nums]">
                  § {SECTION_NUMBERS[activeSection]}
                </span>
                <span className="truncate text-[var(--app-body)]">{navText[activeSection]}</span>
              </motion.span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-3.5 lg:gap-5">
          <div className="hidden items-center space-x-5 text-[15px] font-normal text-[var(--app-muted)] lg:flex">
            <a
              href="#top"
              onClick={handleScrollTop}
              aria-current={activeSection === null ? 'page' : undefined}
              className={`whitespace-nowrap border-b-2 py-0.5 transition-colors ${
                activeSection === null
                  ? 'border-[var(--app-ink)] font-medium text-[var(--app-ink)]'
                  : 'border-transparent hover:text-[var(--app-ink)]'
              }`}
            >
              {navText.home}
            </a>
            {SECTION_ORDER.map((item) => {
              const isActive = activeSection === item;
              return (
                <a
                  key={item}
                  href={`#${item}`}
                  onClick={(e) => handleAnchorClick(e, item)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`whitespace-nowrap border-b-2 py-0.5 transition-colors ${
                    isActive
                      ? 'border-[var(--app-ink)] font-medium text-[var(--app-ink)]'
                      : 'border-transparent text-[var(--app-muted)] hover:text-[var(--app-ink)]'
                  }`}
                >
                  {navText[item]}
                </a>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {/* 快速檢索觸發鈕（依作業系統顯示 Ctrl K 或 ⌘K，觸控裝置隱藏鍵帽） */}
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label={
                isZh
                  ? `開啟快速檢索（${isMac ? '⌘K' : 'Ctrl+K'}）`
                  : `Open quick search (${isMac ? '⌘K' : 'Ctrl+K'})`
              }
              title={isZh ? '快速檢索論文與指令（⌘K / Ctrl+K）' : 'Quick search (⌘K / Ctrl+K)'}
              className="inline-flex h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-rule)] bg-[var(--app-surface-card)]/80 px-2.5 text-sm text-[var(--app-muted)] transition-colors hover:border-[var(--app-ink)] hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)] sm:px-3 lg:h-9 lg:min-w-0"
            >
              <Search className="h-4 w-4" aria-hidden />
              <span className="hidden font-mono text-xs sm:inline [@media(pointer:coarse)]:hidden">
                {isMac ? '⌘K' : 'Ctrl K'}
              </span>
            </button>

            {/* 電致變色光學透鏡晝／夜切換開關 */}
            <ElectrochromicToggle
              isDark={isDark}
              lang={lang}
              onToggle={handleThemeToggleClick}
            />

            <LanguageSwitcher />

            <button
              type="button"
              aria-label={
                isMenuOpen
                  ? isZh
                    ? '關閉導覽選單'
                    : 'Close navigation menu'
                  : isZh
                    ? '開啟導覽選單'
                    : 'Open navigation menu'
              }
              aria-expanded={isMenuOpen}
              aria-controls="mobile-nav-menu"
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg p-1.5 text-[var(--app-ink)] transition-colors hover:bg-[var(--app-hover)] lg:hidden"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>
      </div>

      {/* 頂部 2px 普魯士藍至古銅金屬閱讀進度條 */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: reduceMotion ? scrollYProgress : smoothProgress,
          transformOrigin: 'left',
        }}
        className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-full bg-gradient-to-r from-[var(--app-accent)] via-[#C88A2B] to-[#F3DF87] will-change-transform"
      />

      {isMenuOpen ? (
        <div
          id="mobile-nav-menu"
          className="border-t border-[var(--app-rule)] bg-[var(--app-bg)] lg:hidden"
        >
          <div className="mx-auto flex max-w-6xl flex-col divide-y divide-[var(--app-rule)] px-6 py-2 text-base text-[var(--app-body)]">
            <a
              href="#top"
              onClick={handleScrollTop}
              className="py-3 transition-colors hover:text-[var(--app-accent)]"
            >
              {navText.home}
            </a>
            {SECTION_ORDER.map((item) => {
              const isActive = activeSection === item;
              return (
                <a
                  key={item}
                  href={`#${item}`}
                  onClick={(e) => handleAnchorClick(e, item)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`py-3 transition-colors ${
                    isActive
                      ? 'font-semibold text-[var(--app-ink)]'
                      : 'text-[var(--app-muted)] hover:text-[var(--app-ink)]'
                  }`}
                >
                  <span className="mr-2 font-mono text-xs text-[var(--app-accent)]">
                    § {SECTION_NUMBERS[item]}
                  </span>
                  {navText[item]}
                </a>
              );
            })}
          </div>
        </div>
      ) : null}
    </nav>
  );
}
