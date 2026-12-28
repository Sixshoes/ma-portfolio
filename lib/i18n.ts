import {
  Magnet,
  BatteryCharging,
  Atom,
  Contrast,
  Network,
} from 'lucide-react';

export type Lang = 'en' | 'zh';

export type NavText = {
  home: string;
  about: string;
  research: string;
  publications: string;
  impact: string;
  contact: string;
};

export type HeroText = {
  role: string;
  title1: string;
  title2: string;
  title3: string;
  title4: string;
  desc: string;
  cta: string;
};

export type StatsText = {
  pubs: string;
  citations: string;
  hIndex: string;
  hIndexValue: string;
  scopusNote: string;
};

export type ResearchItem = {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
};

export type ResearchText = {
  title: string;
  subtitle: string;
  desc: string;
  items: ResearchItem[];
};

export type PublicationsText = {
  title: string;
  subtitle: string;
  desc: string;
  filterBy: string;
  filterAll: string;
  filterSelected: string;
  filterYearGroup: string;
  citations: string;
  journal: string;
  doi: string;
  scholar: string;
  link: string;
  year: string;
  corresponding: string;
  coauthor: string;
  abstract: string;
  cover: string;
  benchmark: string;
  keyFocus: string;
  general: string;
  quantum: string;
  researchGate: string;
  linkFallback: string;
  loadMore: string;
  loadingPublications: string;
  emptyPublications: string;
  featuredSpotlight: string;
  takeawayLabel: string;
  readAbstract: string;
  collapseAbstract: string;
  altmetricLink: string;
  allInFeaturedNote: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  clearSearch: string;
  resultCount: string;
  offlineFallbackNote: string;
  sortLabel: string;
  sortNewest: string;
  sortCitations: string;
  sortStarred: string;
  correspondingOnly: string;
  viewCard: string;
  viewCompact: string;
  copyCitation: string;
  copiedCitation: string;
  zoomFigure: string;
  closeLightbox: string;
  inPress: string;
};

export type AboutText = {
  title: string;
  subtitle: string;
  rolesEduTab: string;
  leadership: string;
  leadershipDesc: string;
  roleLabel: string;
  roles: string[];
  eduLabel: string;
  edu: string[];
  adminLabel: string;
  admin: string[];
  serviceLabel: string;
  service: string[];
  awardsLabel: string;
  awards: string[];
};

export type ImpactText = {
  title: string;
  subtitle: string;
  certificatesTag: string;
  certificatesTitle: string;
  certificatesSubtitle: string;
  verifyOnline: string;
  downloadPdf: string;
  inspectCert: string;
  certIdLabel: string;
  issuedLabel: string;
  methodologyLink: string;
  ndhu: string;
  ndhuLocation: string;
  fgu: string;
  fguLocation: string;
  worldRank: string;
  countryRank: string;
  uniRank: string;
  hIndex: string;
  total: string;
  last5: string;
  ratio: string;
  source: string;
};

export type ContactText = {
  title: string;
  subtitle: string;
  labelEmail: string;
  labelPhone: string;
  labelFax: string;
  /** Primary mailbox (mailto) */
  email: string;
  /** Additional addresses shown under the same email block */
  emailAdditional?: string[];
  phone: string;
  phoneHref?: string;
  fax: string;
  copyAction: string;
  copiedAction: string;
  vcard: string;
  vcardModal: {
    title: string;
    add: string;
    click: string;
    downloadTooltip: string;
  };
  footer: string;
  developer: string;
  backToTop: string;
};

export type I18nDict = {
  nav: NavText;
  hero: HeroText;
  stats: StatsText;
  research: ResearchText;
  pubs: PublicationsText;
  about: AboutText;
  impact: ImpactText;
  contact: ContactText;
};

export const dict: Record<Lang, I18nDict> = {
  en: {
    nav: {
      home: 'Home',
      about: 'About',
      research: 'Research',
      publications: 'Publications',
      impact: 'Impact',
      contact: 'Contact',
    },
    hero: {
      role: 'Vice President, Chair Professor',
      title1: 'Advanced',
      title2: 'Materials',
      title3: '& Quantum',
      title4: 'Devices',
      desc: 'Exploring the frontiers of nanotechnology, specializing in one-dimensional metal-oxide nanostructures, electrochromism, and next-generation quantum device applications.',
      cta: 'View Publications'
    },
    stats: {
      pubs: 'Publications',
      citations: 'Citations',
      hIndex: 'H-Index',
      hIndexValue: '52',
      scopusNote: '* Citation and publication data sourced from Scopus & ORCID',
    },
    research: {
      title: 'Research',
      subtitle: 'Areas',
      desc: 'Pushing the boundaries of physics and materials science',
      items: [
        { title: '1D Nanomaterials', desc: 'Synthesis and characterization of one-dimensional metal-oxide nanostructures, nanorods, and nanowires for advanced applications.', icon: Network },
        { title: '2D Ferromagnetic Materials', desc: 'Investigating magnetic behaviors, spin dynamics, and spintronic applications in two-dimensional layered materials.', icon: Magnet },
        { title: 'Electrochromism', desc: 'Developing high-performance electrochromic smart windows and optical modulation devices for energy efficiency.', icon: Contrast },
        { title: 'Supercapacitors', desc: 'Researching advanced energy storage systems with high energy density, rapid charging, and long cycle life.', icon: BatteryCharging },
        { title: 'Quantum Computer', desc: 'Dedicated to the development of novel qubit materials and next-generation quantum computing architectures.', icon: Atom }
      ]
    },
    pubs: {
      title: 'Selected',
      subtitle: 'Works',
      desc: 'A curated list of recent high-impact research',
      filterBy: 'Filter by',
      filterAll: 'All publications',
      filterSelected: 'High impact (≥ 50 citations)',
      filterYearGroup: 'By year',
      citations: 'Citations',
      journal: 'Journal',
      doi: 'Link / DOI',
      scholar: 'Google Scholar',
      link: 'Link',
      year: 'Year',
      corresponding: 'Corresponding Author (*)',
      coauthor: 'Co-author',
      abstract: 'Graphical Abstract',
      cover: 'Journal Cover',
      benchmark: 'International benchmark',
      keyFocus: 'Highlighted',
      general: 'Research paper',
      quantum: 'Quantum Mechanics',
      researchGate: 'ResearchGate',
      linkFallback: 'Open link',
      loadMore: 'Load more',
      loadingPublications: 'Loading publications',
      emptyPublications:
        'No publications match these filters. Try another year, switch to "All publications", or clear active filters.',
      featuredSpotlight: 'Representative work',
      takeawayLabel: 'Research highlights',
      readAbstract: 'Read summary',
      collapseAbstract: 'Collapse',
      altmetricLink: 'Altmetric attention',
      allInFeaturedNote:
        'All matching items are already shown in the featured spotlight above. Switch filter to browse the full list.',
      searchPlaceholder: 'Search title, journal, or year...',
      searchAriaLabel: 'Search publications',
      clearSearch: 'Clear search',
      resultCount: '{count} publications',
      offlineFallbackNote:
        'Showing offline selected works; the full publication list will sync automatically when live data is reachable.',
      sortLabel: 'Sort',
      sortNewest: 'Newest first',
      sortCitations: 'Most cited',
      sortStarred: 'Corresponding first',
      correspondingOnly: 'Corresponding only',
      viewCard: 'Card view',
      viewCompact: 'Compact list',
      copyCitation: 'Copy citation',
      copiedCitation: 'Copied',
      zoomFigure: 'Enlarge figure',
      closeLightbox: 'Close preview',
      inPress: 'In Press',
    },
    about: {
      title: 'Academic',
      subtitle: 'Journey',
      rolesEduTab: 'Roles & Education',
      leadership: 'Academic Leadership',
      leadershipDesc:
        'Vice President and Chair Professor at Fo Guang University (on secondment from National Dong Hwa University), with Distinguished Professor appointment in Physics at NDHU. He advances academic excellence, international cooperation, sustainability, and interdisciplinary research across both institutions.',
      roleLabel: 'Current Positions',
      roles: [
        'Vice President, Fo Guang University (2025/02/01~)',
        'Convener, Office of Sustainable Development, Fo Guang University (2025/06/12~)',
        'Director, Center for Social Practice and Sustainable Development, Fo Guang University (2025/08/01~)',
        'Dean of International and Cross-Strait Affairs, Fo Guang University (2025/06/01~)',
        'Chair Professor, Department of Applied Informatics, Fo Guang University (2025/02/01~)',
        'Distinguished Professor, Department of Physics, National Dong Hwa University (2021/08/01~)'
      ],
      eduLabel: 'Education',
      edu: [
        'Ph.D. in Physics and Astronomy, University of Nottingham, UK (1998)',
        'M.Sc. in Physics, University of Warwick, UK (1995)',
        'B.Sc. in Physics, Tamkang University, Taiwan (1988)'
      ],
      adminLabel: 'Administrative Experience',
      admin: [
        'Dean, College of Creativity & Technology, Fo Guang University (2025/02/01~2025/10/31)',
        'Vice President for Administration, National Dong Hwa University (2021/10/01~2023/09/30)',
        'Dean, Office of International Affairs, National Dong Hwa University (2018/08/01~2024/01)',
        'Acting Dean, College of Science and Engineering, National Dong Hwa University (2022/03~2023/04)',
        'Director, Preparatory Office of English Empowerment Academy, National Dong Hwa University (2021/10~2023/01)',
        'CEO, Office of Sustainable Development, National Dong Hwa University (2020/06~2022/04)',
        'Vice Dean, Office of International Affairs, National Dong Hwa University (2017/08~2018/07)',
        'Chair, Department of Physics, National Dong Hwa University (2015/08~2018/07)',
        'Director, Asian Academic Cooperation Center, National Dong Hwa University (2014/08~2015/07)',
        'Head, Promotion and Admission Division, Office of International Affairs, National Dong Hwa University (2012/08~2014/07)',
        'Head, Extracurricular Activities Division, Office of Student Affairs, National Dong Hwa University (2008/08~2009/01)',
        'Professor, Department of Physics, National Dong Hwa University (2007/08~2021/07)',
        'Associate Professor, Department of Physics, National Dong Hwa University (2003/08~2007/07)',
        'Assistant Professor, Department of Physics, National Dong Hwa University (1999/08~2003/07)'
      ],
      serviceLabel: 'Academic & Service Experience',
      service: [
        'Editorial Board Member, Nanomaterials, MDPI (2020/09~)',
        'Editor, Chinese Journal of Physics, Elsevier (2019/01~)',
        'Editorial Board Member, Sensors, MDPI (2019/01~)',
        'Editorial Board Member, Scientific Reports, Nature Publishing Group (2013/01~)',
        'Co-Chair, Executive Committee, Division of Condensed Matter Physics, Physical Society of Taiwan (2022/08~2024/01)',
        'Executive Committee Member, Division of Condensed Matter Physics, Physical Society of Taiwan (2022/02~2024/01)',
        'Planning and Promotion Committee Member, Center for Global Affairs and Science Engagement, MOST (2018/10~2021/12)',
        'Review Committee Member, Physics Discipline, Department of Natural Sciences, MOST (2017/01~2019/12)',
        'Board Member, Physical Society of Taiwan (2016/01~2018/12)',
        'Director, Office of International Affairs, Physical Society of Taiwan (2016/01~2018/12)',
        'Managing Editor, Chinese Journal of Physics, Elsevier (2015/08~2018/12)',
        'Board Member, Taiwan Information Storage Association (2009/11/10~2017/10/22)'
      ],
      awardsLabel: 'Honors & Awards',
      awards: [
        'Scholarly Index World Rank #145 & Taiwan Rank #1 in Transition Metal Oxide Nanomaterials (2026)',
        'Scholarly Index World Top 1% Scholar in Materials Science (2026)',
        'Visiting Distinguished Professor, Indian Institute of Technology Indore (IITI) (2025)',
        'Fellow, International Association of Advanced Materials (IAAM) (2025)',
        'Vebleo Fellow (2025)',
        'Visiting Distinguished Professor, UCSI University, Malaysia (2023)',
        'NDHU Top Talent Academic Award (2016-2025)',
        'ESI Highly Cited Researcher (Top 1%) in Science and Engineering (2016-2023)',
        'NDHU Research Breakthrough Award (2021, Paper published in Advanced Materials)',
        'NDHU First-Class Academic Award (2021)',
        'NDHU College of Science and Engineering Excellent Teaching Award (2020)',
        'APSMR Award for Outstanding Research Achievement and Contribution to GREEN, Asia Pacific Society for Materials Research (2019)',
        'Outstanding Teacher and Public Servant Award, Ministry of Education (2013)',
        'NDHU University-Level Outstanding Teacher (2007)',
        'NDHU Outstanding Research Award (2004~2015)'
      ]
    },
    impact: {
      title: 'Scientific',
      subtitle: 'Impact',
      certificatesTag: 'Official Verified · 2026',
      certificatesTitle: 'Scholarly Index Verified Certificates',
      certificatesSubtitle: 'Signed official ranking records issued by Scholarly Index Top1000 Scholar.',
      verifyOnline: 'Verify Online',
      downloadPdf: 'Download PDF',
      inspectCert: 'Inspect certificate',
      certIdLabel: 'Certificate ID',
      issuedLabel: 'Issued',
      methodologyLink: 'Methodology',
      ndhu: 'National Dong Hwa University',
      ndhuLocation: 'Hualien, Taiwan',
      fgu: 'Fo Guang University',
      fguLocation: 'Yilan County, Taiwan',
      worldRank: 'World Rank',
      countryRank: 'Country Rank',
      uniRank: 'University Rank',
      hIndex: 'H-Index Metrics',
      total: 'Total',
      last5: 'Last 5 Years',
      ratio: 'Last 5 Years / Total',
      source: '* Data sourced from AD Scientific Index'
    },
    contact: {
      title: 'Get in',
      subtitle: 'Touch',
      labelEmail: 'Email',
      labelPhone: 'Phone',
      labelFax: 'Fax',
      email: 'yrma@gm.fgu.edu.tw',
      phone: '+886-3-9871000 ext. 11010',
      phoneHref: 'tel:+886-3-9871000,11010',
      fax: '+886-3-9874815',
      copyAction: 'Copy',
      copiedAction: 'Copied',
      vcard: 'Save Contact Info',
      vcardModal: {
        title: 'Save Contact',
        add: 'Add to Contacts',
        click: 'Click to download',
        downloadTooltip: 'Tap to download vCard',
      },
      footer: '\u00A9 {year} Yuan-Ron Ma. All Rights Reserved.',
      developer: 'Designed & Developed by Yiting Chen',
      backToTop: 'Back to top',
    }
  },
  zh: {
    nav: {
      home: '首頁',
      about: '關於我',
      research: '研究領域',
      publications: '發表著作',
      impact: '學術影響力',
      contact: '聯絡資訊',
    },
    hero: {
      role: '副校長 / 講座教授',
      title1: '先進材料',
      title2: '與量子元件',
      title3: '',
      title4: '實驗室',
      desc: '探索奈米科技的尖端，專攻一維金屬氧化物奈米結構、電致變色技術以及次世代量子元件應用。',
      cta: '查看發表著作'
    },
    stats: {
      pubs: '發表論文',
      citations: '引用次數',
      hIndex: 'h-索引',
      scopusNote: '* 引用與發表數據來源為 Scopus & ORCID',
      hIndexValue: '52',
    },
    research: {
      title: '專業',
      subtitle: '研究領域',
      desc: '突破物理與材料科學的界限',
      items: [
        { title: '一維奈米材料', desc: '專注於一維金屬氧化物奈米結構、奈米棒與奈米線的合成與特性研究，應用於先進光電元件。', icon: Network },
        { title: '二維鐵磁材料', desc: '探討二維層狀材料的磁性行為、自旋動力學與自旋電子學應用。', icon: Magnet },
        { title: '電致變色', desc: '開發高效能電致變色智慧窗與光學調變元件，致力於節能與智能玻璃技術。', icon: Contrast },
        { title: '超級電容器', desc: '研發具備高能量密度、快速充放電與長壽命的先進儲能系統與奈米電極材料。', icon: BatteryCharging },
        { title: '量子電腦', desc: '致力於新型量子位元材料開發與次世代量子計算架構之基礎物理研究。', icon: Atom }
      ]
    },
    pubs: {
      title: '精選',
      subtitle: '著作',
      desc: '近期高影響力之學術研究發表',
      filterBy: '篩選',
      filterAll: '全部著作',
      filterSelected: '高引用精選（引用 ≥ 50）',
      filterYearGroup: '依年份',
      citations: '引用次數',
      journal: '發表期刊',
      doi: '文獻連結 (Link / DOI)',
      scholar: 'Google Scholar',
      link: '相關連結',
      year: '發表年份',
      corresponding: '通訊作者 (*)',
      coauthor: '共同作者',
      abstract: '圖文摘要',
      cover: '期刊封面',
      benchmark: '國際標竿',
      keyFocus: '重點關注',
      general: '研究論文',
      quantum: '量子力學',
      researchGate: 'ResearchGate',
      linkFallback: '開啟連結',
      loadMore: '載入更多',
      loadingPublications: '載入著作中…',
      emptyPublications:
        '目前沒有符合此篩選條件的著作。請改選其他年份、改為「全部著作」，或清除目前的篩選條件。',
      featuredSpotlight: '代表著作',
      takeawayLabel: '研究亮點',
      readAbstract: '閱讀摘要',
      collapseAbstract: '收合',
      altmetricLink: 'Altmetric 關注度',
      allInFeaturedNote: '符合條件的項目皆已列於上方精選區，請切換篩選以瀏覽完整清單。',
      searchPlaceholder: '搜尋論文標題、期刊或年份',
      searchAriaLabel: '搜尋發表著作',
      clearSearch: '清除搜尋',
      resultCount: '共 {count} 篇',
      offlineFallbackNote: '目前顯示離線精選著作，連線恢復後將自動同步完整清單。',
      sortLabel: '排序',
      sortNewest: '最新發表優先',
      sortCitations: '高引用優先',
      sortStarred: '通訊作者優先',
      correspondingOnly: '僅看通訊作者',
      viewCard: '圖卡模式',
      viewCompact: '精簡條列',
      copyCitation: '複製引用',
      copiedCitation: '已複製',
      zoomFigure: '放大檢視圖片',
      closeLightbox: '關閉預覽',
      inPress: '預刊',
    },
    about: {
      title: '學術',
      subtitle: '歷程',
      rolesEduTab: '現職與學歷',
      leadership: '學術領導',
      leadershipDesc:
        '借調至佛光大學擔任副校長暨講座教授，並於國立東華大學物理學系擔任特聘教授。致力推動校務發展、國際合作、永續行政與跨領域研究。',
      roleLabel: '現職',
      roles: [
        '佛光大學副校長 (2025/02/01~)',
        '佛光大學永續發展辦公室召集人 (2025/06/12~)',
        '佛光大學社會實踐與永續發展中心主任 (2025/08/01~)',
        '佛光大學國際暨兩岸事務處國際長 (2025/06/01~)',
        '佛光大學資訊應用學系講座教授 (2025/02/01~)',
        '國立東華大學物理學系特聘教授 (2021/08/01~)'
      ],
      eduLabel: '學歷',
      edu: [
        '英國諾丁翰大學物理學暨天文學博士 (1998)',
        '英國華威大學物理學碩士 (1995)',
        '淡江大學物理學學士 (1988)'
      ],
      adminLabel: '行政經歷',
      admin: [
        '佛光大學創意與科技學院院長 (2025/02/01~2025/10/31)',
        '國立東華大學行政副校長 (2021/10/01~2023/09/30)',
        '國立東華大學國際事務處處長 (2018/08/01~2024/01)',
        '國立東華大學理工學院代理院長 (2022/03~2023/04)',
        '國立東華大學英語培力研究院籌備處處長 (2021/10~2023/01)',
        '國立東華大學永續發展辦公室執行長 (2020/06~2022/04)',
        '國立東華大學國際事務處副處長 (2017/08~2018/07)',
        '國立東華大學物理學系主任 (2015/08~2018/07)',
        '國立東華大學亞洲學術合作中心主任 (2014/08~2015/07)',
        '國立東華大學國際事務處宣傳與招生組組長 (2012/08~2014/07)',
        '國立東華大學學生事務處課外活動組組長 (2008/08~2009/01)',
        '國立東華大學物理學系教授 (2007/08~2021/07)',
        '國立東華大學物理學系副教授 (2003/08~2007/07)',
        '國立東華大學物理學系助理教授 (1999/08~2003/07)'
      ],
      serviceLabel: '學術與服務經歷',
      service: [
        'MDPI 奈米材料編輯委員 (2020/09~)',
        '愛思唯爾華人物理期刊編輯 (2019/01~)',
        'MDPI 感應器編輯委員 (2019/01~)',
        '自然出版集團科學報導編輯委員 (2013/01~)',
        '台灣物理學會凝態物理學部執行委員會共同主席 (2022/08~2024/01)',
        '台灣物理學會凝態物理學部執行委員 (2022/02~2024/01)',
        '科技部全球事務與科學發展中心規劃推動委員 (2018/10~2021/12)',
        '科技部自然司物理學門複審委員 (2017/01~2019/12)',
        '中華民國物理學會理事 (2016/01~2018/12)',
        '中華民國物理學會國際事務處處長 (2016/01~2018/12)',
        '愛思唯爾華人物理期刊編輯經理 (2015/08~2018/12)',
        '台灣資訊儲存協會理事 (2009/11/10~2017/10/22)'
      ],
      awardsLabel: '榮譽與獲獎',
      awards: [
        'Scholarly Index 過渡金屬氧化物奈米材料全球第 145 名與台灣第 1 名認證 (2026)',
        'Scholarly Index 材料科學全球前 1% 頂尖學者認證 (2026)',
        '印度理工學院印多爾分校 (IITI) 訪問特聘教授 (2025)',
        '國際先進材料協會 (IAAM) Fellow (2025)',
        'Vebleo Fellow (2025)',
        '馬來西亞 UCSI 大學訪問特聘教授 (2023)',
        '東華頂尖人才學術獎勵 (2016-2025)',
        'ESI 科學與工程類 1% 高引用值 (2016-2023)',
        '東華研究突破獎 (2021，論文刊登於頂尖期刊 Advanced Materials)',
        '東華一等學術獎 (2021)',
        '東華理工學院優良教學獎 (2020)',
        '亞太材料研究學會 (APSMR) GREEN 傑出研究成就與貢獻獎 (2019)',
        '教育部優良教師與公務人員獎 (2013)',
        '東華校級優良教師 (2007)',
        '東華研究優良獎勵 (2004~2015)'
      ]
    },
    impact: {
      title: '學術',
      subtitle: '影響力',
      certificatesTag: '官方簽署驗證 · 2026',
      certificatesTitle: 'Scholarly Index 官方排名驗證證書',
      certificatesSubtitle: '收錄自 Scholarly Index Top1000 Scholar 2026 官方版本，支援線上即時核驗與原檔下載。',
      verifyOnline: '線上核驗',
      downloadPdf: '下載 PDF 原檔',
      inspectCert: '放大檢視證書',
      certIdLabel: '證書編號',
      issuedLabel: '核發日期',
      methodologyLink: '評比方法論',
      ndhu: '國立東華大學',
      ndhuLocation: '台灣・花蓮',
      fgu: '佛光大學',
      fguLocation: '台灣・宜蘭',
      worldRank: '世界排名',
      countryRank: '全國排名',
      uniRank: '全校排名',
      hIndex: 'H-Index 指標',
      total: '總計',
      last5: '近五年',
      ratio: '近五年 / 總計',
      source: '* 資料來源：AD Scientific Index'
    },
    contact: {
      title: '聯絡',
      subtitle: '方式',
      labelEmail: '電子郵件',
      labelPhone: '電話',
      labelFax: '傳真',
      email: 'yrma@gm.fgu.edu.tw',
      phone: '(03)9871000 分機 11010',
      phoneHref: 'tel:+886-3-9871000,11010',
      fax: '(03)9874815',
      copyAction: '複製',
      copiedAction: '已複製',
      vcard: '儲存聯絡資訊',
      vcardModal: {
        title: '儲存聯絡資訊',
        add: '加入通訊錄',
        click: '點擊下載',
        downloadTooltip: '點擊下載電子名片',
      },
      footer: '\u00A9 {year} 馬遠榮。版權所有。',
      developer: '網頁設計與開發：陳奕廷',
      backToTop: '回到頂部',
    }
  }
};
