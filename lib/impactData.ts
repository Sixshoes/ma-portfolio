/**
 * Academic impact metrics & verified official ranking certificates.
 * Sources: AD Scientific Index & Scholarly Index 2026 Official Edition.
 */

export type InstitutionImpact = {
  location: string;
  worldRank: string;
  countryRank: string;
  uniRank: string;
  hIndex: { total: string; last5: string; ratio: string };
};

export type VerifiedCertificateMetric = {
  labelEn: string;
  labelZh: string;
  value: string;
};

export type VerifiedCertificate = {
  id: string;
  issuer: string;
  program: string;
  editionEn: string;
  editionZh: string;
  dataCutoffEn: string;
  dataCutoffZh: string;
  issuedDate: string;
  scholarId: string;
  affiliationEn: string;
  affiliationZh: string;
  badgeEn: string;
  badgeZh: string;
  headlineEn: string;
  headlineZh: string;
  fieldEn: string;
  fieldZh: string;
  subHighlightEn: string;
  subHighlightZh: string;
  certificateId: string;
  verifyUrl: string;
  methodologyUrl: string;
  imagePath: string;
  pdfPath: string;
  pdfFilename: string;
  metrics: VerifiedCertificateMetric[];
};

export const scholarlyIndexCertificates: VerifiedCertificate[] = [
  {
    id: 'si-2026-materials-science',
    issuer: 'Scholarly Index',
    program: 'Top1000 Scholar',
    editionEn: 'ScholarlyIndex 2026 Official Edition',
    editionZh: 'ScholarlyIndex 2026 官方版本',
    dataCutoffEn: 'Data through Dec 31, 2025',
    dataCutoffZh: '統計截止 2025/12/31',
    issuedDate: '2026-12-27',
    scholarId: 'SI-88e525b5bc57f945',
    affiliationEn: 'National Dong Hwa University',
    affiliationZh: '國立東華大學',
    badgeEn: 'World Top 1%',
    badgeZh: '全球前 1%',
    headlineEn: 'World Top 1% Scholar',
    headlineZh: '全球前 1% 頂尖學者',
    fieldEn: 'Materials Science',
    fieldZh: '材料科學',
    subHighlightEn: 'Verified World Top 1000 Scholar Profile',
    subHighlightZh: '全球 Top 1000 學者官方驗證檔案',
    certificateId: 'SI2026-R-88E525B5-52968B5B',
    verifyUrl: 'https://scholarlyindex.com/verify/SI2026-R-88E525B5-52968B5B',
    methodologyUrl: 'https://scholarlyindex.com/methodology',
    imagePath: '/certificates/scholarly-index-2026-materials-science.webp',
    pdfPath: '/certificates/scholarly-index-2026-materials-science.pdf',
    pdfFilename: 'Scholar_Index_Yuan-Ron_Ma_Materials_Science_2026.pdf',
    metrics: [
      { labelEn: 'Lifetime Citations', labelZh: '生涯總引用', value: '7,478' },
      { labelEn: 'Lifetime Works', labelZh: '生涯著作', value: '220' },
      { labelEn: 'Global H-Index', labelZh: '全球 H-Index', value: '49' },
      { labelEn: 'Self-Cite Rate', labelZh: '自引率', value: '20.4%' },
    ],
  },
  {
    id: 'si-2026-tmo-nanomaterials',
    issuer: 'Scholarly Index',
    program: 'Top1000 Scholar',
    editionEn: 'ScholarlyIndex 2026 Official Edition',
    editionZh: 'ScholarlyIndex 2026 官方版本',
    dataCutoffEn: 'Lifetime impact through 2025',
    dataCutoffZh: '生涯影響力截止 2025 年',
    issuedDate: '2026-12-27',
    scholarId: 'SI-88e525b5bc57f945',
    affiliationEn: 'National Dong Hwa University',
    affiliationZh: '國立東華大學',
    badgeEn: 'TW #1 · World #145',
    badgeZh: '台灣第 1 · 全球第 145',
    headlineEn: 'World Rank #145',
    headlineZh: '全球排名第 145 名',
    fieldEn: 'Transition Metal Oxide Nanomaterials',
    fieldZh: '過渡金屬氧化物奈米材料',
    subHighlightEn: 'Taiwan Rank #1 within World Top 1,000',
    subHighlightZh: '全球前 1,000 主題群台灣第 1 名',
    certificateId: 'SI2026-P-88E525B5-1CB34506',
    verifyUrl: 'https://scholarlyindex.com/verify/SI2026-P-88E525B5-1CB34506',
    methodologyUrl: 'https://scholarlyindex.com/methodology',
    imagePath: '/certificates/scholarly-index-2026-tmo-nanomaterials.webp',
    pdfPath: '/certificates/scholarly-index-2026-tmo-nanomaterials.pdf',
    pdfFilename: 'Scholar_Index_Yuan-Ron_Ma_TMO_Nanomaterials_2026.pdf',
    metrics: [
      { labelEn: 'Impact Score', labelZh: '影響力分數', value: '94.62' },
      { labelEn: 'Percentile', labelZh: '統計百分位', value: 'Top 2.40%' },
      { labelEn: 'Category D-Index', labelZh: '領域 D-Index', value: '17' },
      { labelEn: 'H-Index', labelZh: 'H-Index', value: '49' },
    ],
  },
];

export const impactData: Record<'ndhu' | 'fgu', InstitutionImpact> = {
  ndhu: {
    location: 'Hualien, Taiwan',
    worldRank: '49,442',
    countryRank: '225',
    uniRank: '1',
    hIndex: { total: '62', last5: '47', ratio: '0.758' },
  },
  fgu: {
    location: 'Yilan County, Taiwan',
    worldRank: '80,658',
    countryRank: '423',
    uniRank: '2',
    hIndex: { total: '52', last5: '38', ratio: '0.731' },
  },
};

/** RFC 2426 vCard 3.0（強制 CRLF 換行、跳脫職稱逗號，並以標準暫停逗號格式編碼分機） */
export const vcardData = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'N:Ma;Yuan-Ron;;;',
  'FN:Yuan-Ron Ma (馬遠榮)',
  'TITLE:Vice President\\, Chair Professor',
  'ORG:Fo Guang University',
  'TEL;TYPE=WORK,VOICE:+886-3-9871000,11010',
  'TEL;TYPE=WORK,FAX:+886-3-9874815',
  'EMAIL;TYPE=PREF,INTERNET:yrma@gm.fgu.edu.tw',
  'END:VCARD',
  '',
].join('\r\n');
