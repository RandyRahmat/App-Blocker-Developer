import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCategoryOverride, AppImpactTier, AppSubCategory } from '../types/blocker';

export interface ImpactTierMeta {
  key: AppImpactTier;
  label: string;
  shortDesc: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const IMPACT_TIER_LIST: ImpactTierMeta[] = [
  {
    key: 'distracting',
    label: 'Mengganggu',
    shortDesc: 'Sosial media, game, & hiburan penyedot perhatian',
    icon: 'flame-outline',
  },
  {
    key: 'neutral',
    label: 'Netral',
    shortDesc: 'Chat, browser, belanja, & kebutuhan harian',
    icon: 'remove-circle-outline',
  },
  {
    key: 'productive',
    label: 'Produktivitas',
    shortDesc: 'Kerja, belajar, catatan, AI, & utilitas fokus',
    icon: 'rocket-outline',
  },
];

export const SUB_CATEGORY_META: {
  key: AppSubCategory;
  icon: keyof typeof Ionicons.glyphMap;
  defaultTier: AppImpactTier;
}[] = [
  { key: 'Sosial Media', icon: 'share-social-outline', defaultTier: 'distracting' },
  { key: 'Game', icon: 'game-controller-outline', defaultTier: 'distracting' },
  { key: 'Hiburan & Video', icon: 'play-circle-outline', defaultTier: 'distracting' },
  { key: 'Belanja', icon: 'bag-handle-outline', defaultTier: 'neutral' },
  { key: 'Pesan', icon: 'chatbubble-ellipses-outline', defaultTier: 'neutral' },
  { key: 'Browser', icon: 'globe-outline', defaultTier: 'neutral' },
  { key: 'Produktivitas', icon: 'briefcase-outline', defaultTier: 'productive' },
  { key: 'Keuangan', icon: 'wallet-outline', defaultTier: 'productive' },
  { key: 'Lainnya', icon: 'apps-outline', defaultTier: 'neutral' },
];

export interface AppCategoryClassification {
  tier: AppImpactTier;
  subCategory: AppSubCategory;
  isOverridden: boolean;
}

const SOCIAL_KEYWORDS = [
  'instagram',
  'tiktok',
  'musically',
  'trill',
  'aweme',
  'facebook',
  'katana',
  'twitter',
  'threads',
  'barcelona',
  'reddit',
  'snapchat',
  'pinterest',
  'tumblr',
  'discord',
  'quora',
  'xiaohongshu',
  'weibo',
  'snackvideo',
  'kwai',
  'likee',
];

const GAME_KEYWORDS = [
  'game',
  'games',
  'tencent',
  'sgame',
  'honor of kings',
  'mobile.legends',
  'mobilelegends',
  'moonton',
  'freefire',
  'free fire',
  'dts.freefire',
  'pubg',
  'roblox',
  'minecraft',
  'mihoyo',
  'hoyoverse',
  'genshin',
  'honkai',
  'zenless',
  'wuthering',
  'supercell',
  'clash',
  'brawl',
  'garena',
  'activision',
  'codm',
  'valorant',
  'gameloft',
  'zynga',
  'niantic',
  'ea.gp',
  'riotgames',
  'arena of valor',
  'stumble',
  'playgames',
];

const ENTERTAINMENT_KEYWORDS = [
  'youtube',
  'netflix',
  'disney',
  'viu',
  'vidio',
  'wetv',
  'iqiyi',
  'crunchyroll',
  'bilibili',
  'twitch',
  'spotify',
  'joox',
  'soundcloud',
  'webtoon',
  'tachiyomi',
  'mihon',
  'mangadex',
  'cinema',
  'stremio',
  'mxtech',
  'vlc',
];

const SHOPPING_KEYWORDS = [
  'shopee',
  'tokopedia',
  'lazada',
  'blibli',
  'bukalapak',
  'zalora',
  'amazon',
  'aliexpress',
  'shein',
  'alfagift',
  'klikindomaret',
  'olx',
];

const MESSAGING_KEYWORDS = [
  'whatsapp',
  'telegram',
  'messenger',
  'facebook.orca',
  'line',
  'signal',
  'viber',
  'wechat',
  'messages',
  'messaging',
  'sms',
  'contacts',
  'dialer',
];

const BROWSER_KEYWORDS = [
  'chrome',
  'firefox',
  'fenix',
  'mozilla',
  'brave',
  'vivaldi',
  'opera',
  'emmx',
  'sbrowser',
  'duckduckgo',
  'kiwi',
  'cromite',
  'bromite',
  'zen_browser',
  'zen.browser',
  'helium',
  'titanium',
  'via',
  'torproject',
  'browser',
];

const PRODUCTIVITY_KEYWORDS = [
  'docs',
  'sheets',
  'slides',
  'office',
  'word',
  'excel',
  'powerpoint',
  'notion',
  'obsidian',
  'todoist',
  'ticktick',
  'trello',
  'asana',
  'jira',
  'slack',
  'teams',
  'zoom',
  'meet',
  'gmail',
  'outlook',
  'calendar',
  'keep',
  'notes',
  'evernote',
  'onedrive',
  'dropbox',
  'drive',
  'classroom',
  'duolingo',
  'anki',
  'quizlet',
  'coursera',
  'udemy',
  'chatgpt',
  'openai',
  'claude',
  'anthropic',
  'bard',
  'gemini',
  'perplexity',
  'copilot',
  'github',
  'termux',
  'vscode',
  'figma',
  'canva',
  'capcut',
  'lightroom',
  'snapseed',
  'kindle',
  'adobe',
  'wps',
  'camscanner',
  'calculator',
  'clock',
  'translate',
  'linkedin',
  'ruangguru',
  'brainyly',
  'brainly',
];

const FINANCE_KEYWORDS = [
  'money',
  'finance',
  'wallet',
  'bca',
  'mandiri',
  'livin',
  'brimo',
  'bri.',
  'bni',
  'jago',
  'seabank',
  'jenius',
  'gopay',
  'gojek',
  'ovo',
  'dana',
  'linkaja',
  'shopeepay',
  'bibit',
  'stockbit',
  'ajaib',
  'flip',
  'paypal',
  'wise',
];

function containsAny(haystack: string, keywords: string[]): boolean {
  return keywords.some((kw) => haystack.includes(kw));
}

export function classifyAppUsage(
  packageName: string,
  appName: string,
  catalogCategoryLabel?: string,
  hasActiveRule = false,
  overrides?: Record<string, AppCategoryOverride>,
): AppCategoryClassification {
  const override = overrides?.[packageName];
  if (override) {
    return {
      tier: override.tier,
      subCategory: override.subCategory,
      isOverridden: true,
    };
  }

  const hay = `${packageName} ${appName} ${catalogCategoryLabel ?? ''}`.toLowerCase();

  if (containsAny(hay, GAME_KEYWORDS) || catalogCategoryLabel === 'Game') {
    return { tier: 'distracting', subCategory: 'Game', isOverridden: false };
  }
  if (
    containsAny(hay, SOCIAL_KEYWORDS) ||
    catalogCategoryLabel === 'Sosial Media' ||
    catalogCategoryLabel === 'Short Video' ||
    catalogCategoryLabel === 'Forum' ||
    catalogCategoryLabel === 'Komunitas'
  ) {
    return { tier: 'distracting', subCategory: 'Sosial Media', isOverridden: false };
  }
  if (containsAny(hay, ENTERTAINMENT_KEYWORDS) || catalogCategoryLabel === 'Streaming') {
    return { tier: 'distracting', subCategory: 'Hiburan & Video', isOverridden: false };
  }
  if (containsAny(hay, SHOPPING_KEYWORDS) || catalogCategoryLabel === 'Belanja') {
    return {
      tier: hasActiveRule ? 'distracting' : 'neutral',
      subCategory: 'Belanja',
      isOverridden: false,
    };
  }
  if (containsAny(hay, BROWSER_KEYWORDS) || catalogCategoryLabel === 'Browser') {
    return { tier: 'neutral', subCategory: 'Browser', isOverridden: false };
  }
  if (containsAny(hay, MESSAGING_KEYWORDS) || catalogCategoryLabel === 'Pesan') {
    return { tier: 'neutral', subCategory: 'Pesan', isOverridden: false };
  }
  if (containsAny(hay, PRODUCTIVITY_KEYWORDS)) {
    return { tier: 'productive', subCategory: 'Produktivitas', isOverridden: false };
  }
  if (containsAny(hay, FINANCE_KEYWORDS)) {
    return { tier: 'productive', subCategory: 'Keuangan', isOverridden: false };
  }

  return {
    tier: hasActiveRule ? 'distracting' : 'neutral',
    subCategory: 'Lainnya',
    isOverridden: false,
  };
}
