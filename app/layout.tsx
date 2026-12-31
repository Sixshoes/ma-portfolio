import type { Metadata } from 'next';
import './globals.css';
import { LanguageProvider } from './LanguageContext';
import { ThemeProvider } from './ThemeContext';
import { VercelTelemetry } from './components/VercelTelemetry';
import { getSiteUrl } from '@/lib/site-url';

const siteUrl = getSiteUrl();

/** 拆分為拉丁字體與繁中字體兩包精簡 CSS，並採非阻塞預載入避免拖慢 FCP / LCP */
const GOOGLE_FONTS_LATIN_HREF =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&display=swap';
const GOOGLE_FONTS_CJK_HREF =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&display=swap';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: '馬遠榮副校長 | Prof. Yuan-Ron Ma — 佛光大學個人學術網站',
  description:
    '馬遠榮副校長（Prof. Yuan-Ron Ma）學術研究專頁，涵蓋一維金屬氧化物奈米材料、二維鐵磁材料、電致變色、超級電容器與量子元件等研究成果與著作目錄。',
  openGraph: {
    title: '馬遠榮副校長 | Prof. Yuan-Ron Ma — 佛光大學個人學術網站',
    description:
      '展示馬遠榮副校長的學術履歷、研究成果、發行著作以及相關專業經歷。',
    type: 'website',
    locale: 'zh_TW',
    alternateLocale: ['en_US'],
    url: `${siteUrl}/`,
    siteName: '馬遠榮副校長學術網站',
    images: [
      {
        url: '/profile.jpg',
        alt: 'Prof. Yuan-Ron Ma (馬遠榮副校長)',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '馬遠榮副校長 | Prof. Yuan-Ron Ma — 佛光大學個人學術網站',
    description:
      '展示馬遠榮副校長的學術履歷、研究成果、發行著作以及相關專業經歷。',
    images: ['/profile.jpg'],
  },
};

const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Yuan-Ron Ma',
  alternateName: ['馬遠榮', 'Prof. Y.R. Ma'],
  jobTitle: 'Vice President & Chair Professor',
  affiliation: [
    {
      '@type': 'CollegeOrUniversity',
      name: 'Fo Guang University',
    },
    {
      '@type': 'CollegeOrUniversity',
      name: 'National Dong Hwa University',
    },
  ],
  email: 'mailto:yrma@gm.fgu.edu.tw',
  url: siteUrl,
  image: `${siteUrl}/profile.jpg`,
  knowsAbout: [
    '1D Nanomaterials',
    '2D Ferromagnetic Materials',
    'Electrochromism',
    'Supercapacitors',
    'Quantum Computing Materials',
  ],
};

/** 首次繪製前同步套用記憶之晝／夜主題與語系（預設晝讀白版與繁體中文），徹底杜絕 SSR 閃爍 */
const themeInitScript = `(function(){try{var t=localStorage.getItem('ma-theme');document.documentElement.dataset.theme=t==='dark'?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}try{var l=localStorage.getItem('preferred_lang');if(l==='en'||l==='zh'){document.documentElement.lang=l==='en'?'en':'zh-Hant-TW';}else{var n=(navigator.languages&&navigator.languages[0])||navigator.language||'';document.documentElement.lang=n.toLowerCase().indexOf('zh')===0?'zh-Hant-TW':'en';}}catch(e){document.documentElement.lang='zh-Hant-TW';}})();`;

/** 非阻塞字體樣式切換腳本：待字體 CSS 載入完成（或 2.5 秒安全上限）後即切換為 media="all" */
const asyncFontsScript = `(function(){var ls=document.querySelectorAll('link[data-async-font]');for(var i=0;i<ls.length;i++){(function(l){var done=function(){if(l.media!=='all')l.media='all';};l.addEventListener('load',done,{once:true});if(l.sheet){try{if(l.sheet.cssRules.length>=0)done();}catch(e){done();}}setTimeout(done,2500);})(ls[i]);}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-TW" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* 拆包並以 preload + media="print" 非阻塞串流載入 Google Fonts，消除 237KB 首次繪製阻塞 */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preload" as="style" href={GOOGLE_FONTS_LATIN_HREF} />
        <link rel="preload" as="style" href={GOOGLE_FONTS_CJK_HREF} />
        <link
          rel="stylesheet"
          href={GOOGLE_FONTS_LATIN_HREF}
          media="print"
          data-async-font="1"
          suppressHydrationWarning
        />
        <link
          rel="stylesheet"
          href={GOOGLE_FONTS_CJK_HREF}
          media="print"
          data-async-font="1"
          suppressHydrationWarning
        />
        <script dangerouslySetInnerHTML={{ __html: asyncFontsScript }} />
        <noscript>
          <link rel="stylesheet" href={GOOGLE_FONTS_LATIN_HREF} />
          <link rel="stylesheet" href={GOOGLE_FONTS_CJK_HREF} />
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      <body className="bg-[var(--app-bg)] font-sans text-[var(--app-body)] antialiased selection:bg-[var(--app-accent)]/20 selection:text-[var(--app-ink)]">
        <ThemeProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
        <VercelTelemetry />
      </body>
    </html>
  );
}
