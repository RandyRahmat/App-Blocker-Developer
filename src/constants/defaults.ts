import {
  AppLimitGroup,
  AppLimitRule,
  BlockerNotificationSettings,
  FacebookFeatureShields,
  FocusSchedule,
  InstalledAppInfo,
  InstagramFeatureShields,
  ShortFeedPlatformId,
  ShortFeedRule,
  TikTokFeatureShields,
  WebsiteRule,
} from '../types/blocker';

export interface ShortFeedPlatformMeta {
  id: ShortFeedPlatformId;
  name: string;
  appName: string;
  iconName: string;
  color: string;
  blockedSurface: string;
  safeSurface: string;
  packages: string[];
  iconUri?: string | null;
}

export const SHORT_FEED_PLATFORMS: ShortFeedPlatformMeta[] = [
  {
    id: 'instagram_reels',
    name: 'Instagram Reels',
    appName: 'Instagram',
    iconName: 'logo-instagram',
    color: '#E1306C',
    blockedSurface: 'Tab Reels & pemutar video vertikal Reels',
    safeSurface: 'Direct Message (DM), Story teman, & Profil tetap aman',
    packages: ['com.instagram.android', 'com.instagram.lite'],
  },
  {
    id: 'youtube_shorts',
    name: 'YouTube Shorts',
    appName: 'YouTube',
    iconName: 'logo-youtube',
    color: '#EF4444',
    blockedSurface: 'Tab Shorts & feed video vertikal Shorts',
    safeSurface: 'Video panjang (kuliah/tutorial), Search, & Komentar tetap lancar',
    packages: [
      'com.google.android.youtube',
      'app.revanced.android.youtube',
      'app.rvx.android.youtube',
      'com.vanced.android.youtube',
    ],
  },
  {
    id: 'tiktok',
    name: 'TikTok Feed',
    appName: 'TikTok',
    iconName: 'musical-notes',
    color: '#14B8A6',
    blockedSurface: 'Feed scroll video pendek tanpa henti',
    safeSurface: 'Dapat diberi kuota mikro terukur (mis. 10 mnt/hari)',
    packages: [
      'com.ss.android.ugc.trill',
      'com.zhiliaoapp.musically',
      'com.zhiliaoapp.musically.go',
    ],
  },
  {
    id: 'douyin',
    name: 'Douyin Feed',
    appName: 'Douyin',
    iconName: 'musical-notes',
    color: '#F43F5E',
    blockedSurface: 'Feed scroll video pendek Douyin tanpa henti',
    safeSurface: 'Dapat diblokir penuh atau diberi kuota mikro (mis. 15 mnt/hari)',
    packages: ['com.ss.android.ugc.aweme', 'com.ss.android.ugc.aweme.lite'],
  },
  {
    id: 'facebook_reels',
    name: 'Facebook Reels',
    appName: 'Facebook',
    iconName: 'logo-facebook',
    color: '#2563EB',
    blockedSurface: 'Pemutar video pendek Facebook Reels',
    safeSurface: 'Grup komunitas, Marketplace, & Messenger tetap bisa diakses',
    packages: ['com.facebook.katana', 'com.facebook.lite'],
  },
  {
    id: 'x_reels',
    name: 'X Videos',
    appName: 'X',
    iconName: 'logo-x',
    color: '#334155',
    blockedSurface: 'Tab Video & pemutar video vertikal swipe di X',
    safeSurface: 'Timeline Beranda, DM, Pencarian, & Thread tetap aman',
    packages: ['com.twitter.android', 'com.twitter.android.lite'],
  },
  {
    id: 'shopee_video',
    name: 'Shopee Video',
    appName: 'Shopee',
    iconName: 'bag-handle-outline',
    color: '#EE4D2D',
    blockedSurface: 'Tab Live & Video dan feed video pendek vertikal Shopee',
    safeSurface: 'Beranda belanja, Cari Produk, Keranjang, Chat, & Checkout tetap aman',
    packages: [
      'com.shopee.id',
      'com.shopee.app',
      'com.shopee.my',
      'com.shopee.ph',
      'com.shopee.sg',
      'com.shopee.th',
      'com.shopee.vn',
      'com.shopee.br',
      'com.shopee.tw',
    ],
  },
];

export const POPULAR_APPS_CATALOG: InstalledAppInfo[] = [
  {
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    iconName: 'logo-instagram',
    color: '#E1306C',
    categoryLabel: 'Sosial Media',
  },
  {
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    iconName: 'logo-youtube',
    color: '#EF4444',
    categoryLabel: 'Video & Hiburan',
  },
  {
    packageName: 'com.ss.android.ugc.trill',
    appName: 'TikTok',
    iconName: 'musical-notes',
    color: '#0EA5E9',
    categoryLabel: 'Short Video',
  },
  {
    packageName: 'com.ss.android.ugc.aweme',
    appName: 'Douyin',
    iconName: 'musical-notes',
    color: '#F43F5E',
    categoryLabel: 'Short Video',
  },
  {
    packageName: 'com.twitter.android',
    appName: 'X',
    iconName: 'logo-x',
    color: '#334155',
    categoryLabel: 'Sosial Media',
  },
  {
    packageName: 'com.facebook.katana',
    appName: 'Facebook',
    iconName: 'logo-facebook',
    color: '#2563EB',
    categoryLabel: 'Sosial Media',
  },
  {
    packageName: 'com.instagram.barcelona',
    appName: 'Threads',
    iconName: 'logo-threads',
    color: '#475569',
    categoryLabel: 'Sosial Media',
  },
  {
    packageName: 'com.reddit.frontpage',
    appName: 'Reddit',
    iconName: 'logo-reddit',
    color: '#EA580C',
    categoryLabel: 'Forum',
  },
  {
    packageName: 'com.discord',
    appName: 'Discord',
    iconName: 'logo-discord',
    color: '#6366F1',
    categoryLabel: 'Komunitas',
  },
  {
    packageName: 'org.telegram.messenger',
    appName: 'Telegram',
    iconName: 'paper-plane-outline',
    color: '#0284C7',
    categoryLabel: 'Pesan',
  },
  {
    packageName: 'com.whatsapp',
    appName: 'WhatsApp',
    iconName: 'logo-whatsapp',
    color: '#16A34A',
    categoryLabel: 'Pesan',
  },
  {
    packageName: 'com.shopee.id',
    appName: 'Shopee',
    iconName: 'bag-handle-outline',
    color: '#F97316',
    categoryLabel: 'Belanja',
  },
  {
    packageName: 'com.tokopedia.tkpd',
    appName: 'Tokopedia',
    iconName: 'cart-outline',
    color: '#16A34A',
    categoryLabel: 'Belanja',
  },
  {
    packageName: 'com.netflix.mediaclient',
    appName: 'Netflix',
    iconName: 'film-outline',
    color: '#DC2626',
    categoryLabel: 'Streaming',
  },
  {
    packageName: 'com.mobile.legends',
    appName: 'Mobile Legends',
    iconName: 'game-controller-outline',
    color: '#7C3AED',
    categoryLabel: 'Game',
  },
  {
    packageName: 'com.level.infinite.sgameGlobal',
    appName: 'Honor of Kings',
    iconName: 'game-controller-outline',
    color: '#D97706',
    categoryLabel: 'Game',
  },
  {
    packageName: 'com.tencent.ig',
    appName: 'PUBG Mobile',
    iconName: 'game-controller-outline',
    color: '#B45309',
    categoryLabel: 'Game',
  },
  {
    packageName: 'com.dts.freefireth',
    appName: 'Free Fire',
    iconName: 'game-controller-outline',
    color: '#EA580C',
    categoryLabel: 'Game',
  },
  {
    packageName: 'com.roblox.client',
    appName: 'Roblox',
    iconName: 'game-controller-outline',
    color: '#475569',
    categoryLabel: 'Game',
  },
  {
    packageName: 'com.android.chrome',
    appName: 'Chrome',
    iconName: 'logo-chrome',
    color: '#0284C7',
    categoryLabel: 'Browser',
  },
];

export const DEFAULT_SHORT_FEED_RULES: ShortFeedRule[] = [
  {
    platformId: 'instagram_reels',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 10,
  },
  {
    platformId: 'youtube_shorts',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 10,
  },
  {
    platformId: 'tiktok',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 15,
  },
  {
    platformId: 'douyin',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 15,
  },
  {
    platformId: 'facebook_reels',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 10,
  },
  {
    platformId: 'x_reels',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 10,
  },
  {
    platformId: 'shopee_video',
    enabled: true,
    mode: 'block',
    allowanceMinutes: 10,
  },
];

export const DEFAULT_INSTAGRAM_FEATURES: InstagramFeatureShields = {
  blockExplore: false,
  blockStories: false,
  blockSuggestions: false,
};

export const DEFAULT_FACEBOOK_FEATURES: FacebookFeatureShields = {
  blockStories: false,
};

export const DEFAULT_TIKTOK_FEATURES: TikTokFeatureShields = {
  blockStories: false,
};

export const DEFAULT_APP_RULES: AppLimitRule[] = [
  {
    id: 'rule-instagram',
    packageName: 'com.instagram.android',
    appName: 'Instagram',
    iconName: 'logo-instagram',
    color: '#E1306C',
    dailyLimitMinutes: 30,
    sessionLimitMinutes: 0,
    cooldownMinutes: 0,
    openLimitPerDay: 0,
    isActive: false,
    createdAt: 1700000000000,
  },
  {
    id: 'rule-tiktok',
    packageName: 'com.ss.android.ugc.trill',
    appName: 'TikTok',
    iconName: 'musical-notes',
    color: '#0EA5E9',
    dailyLimitMinutes: 30,
    sessionLimitMinutes: 0,
    cooldownMinutes: 0,
    openLimitPerDay: 0,
    isActive: false,
    createdAt: 1700000001000,
  },
  {
    id: 'rule-youtube',
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    iconName: 'logo-youtube',
    color: '#EF4444',
    dailyLimitMinutes: 30,
    sessionLimitMinutes: 0,
    cooldownMinutes: 0,
    openLimitPerDay: 0,
    isActive: false,
    createdAt: 1700000002000,
  },
  {
    id: 'rule-facebook',
    packageName: 'com.facebook.katana',
    appName: 'Facebook',
    iconName: 'logo-facebook',
    color: '#2563EB',
    dailyLimitMinutes: 30,
    sessionLimitMinutes: 0,
    cooldownMinutes: 0,
    openLimitPerDay: 0,
    isActive: false,
    createdAt: 1700000003000,
  },
  {
    id: 'rule-x',
    packageName: 'com.twitter.android',
    appName: 'X',
    iconName: 'logo-x',
    color: '#334155',
    dailyLimitMinutes: 30,
    sessionLimitMinutes: 0,
    cooldownMinutes: 0,
    openLimitPerDay: 0,
    isActive: false,
    createdAt: 1700000004000,
  },
  {
    id: 'rule-threads',
    packageName: 'com.instagram.barcelona',
    appName: 'Threads',
    iconName: 'logo-threads',
    color: '#475569',
    dailyLimitMinutes: 30,
    sessionLimitMinutes: 0,
    cooldownMinutes: 0,
    openLimitPerDay: 0,
    isActive: false,
    createdAt: 1700000005000,
  },
];

export const DEFAULT_GROUPS: AppLimitGroup[] = [
  {
    id: 'group-social',
    name: 'Sosial Media Utama',
    iconName: 'layers-outline',
    color: '#0F766E',
    packageNames: [
      'com.google.android.youtube',
      'com.facebook.katana',
      'com.instagram.android',
      'com.ss.android.ugc.trill',
      'com.twitter.android',
      'com.instagram.barcelona',
    ],
    dailyLimitMinutes: 180,
    isActive: false,
  },
];

export const WEBSITE_SUGGESTIONS: { pattern: string; label: string }[] = [
  { pattern: 'x.com', label: 'X Web' },
  { pattern: 'reddit.com', label: 'Reddit' },
  { pattern: 'tiktok.com', label: 'TikTok Web' },
  { pattern: 'instagram.com/reels', label: 'Instagram Reels Web' },
  { pattern: 'youtube.com/shorts', label: 'YouTube Shorts Web' },
  { pattern: 'facebook.com', label: 'Facebook Web' },
  { pattern: 'threads.net', label: 'Threads Web' },
];

export const DEFAULT_WEBSITE_RULES: WebsiteRule[] = [
  {
    id: 'web-x',
    pattern: 'x.com',
    label: 'X Web',
    scheduleOnly: false,
    isActive: false,
    createdAt: 1700000003000,
  },
  {
    id: 'web-reddit',
    pattern: 'reddit.com',
    label: 'Reddit',
    scheduleOnly: false,
    isActive: false,
    createdAt: 1700000004000,
  },
];

export const DEFAULT_SCHEDULES: FocusSchedule[] = [
  {
    id: 'sched-deep-work',
    title: 'Jam Kerja & Fokus Pagi',
    iconName: 'briefcase-outline',
    daysOfWeek: [1, 2, 3, 4, 5],
    startMinuteOfDay: 9 * 60,
    endMinuteOfDay: 12 * 60,
    blockShortFeeds: true,
    targetPackages: [],
    isActive: false,
  },
  {
    id: 'sched-sleep-detox',
    title: 'Detoks Sebelum Tidur',
    iconName: 'moon-outline',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startMinuteOfDay: 22 * 60 + 30,
    endMinuteOfDay: 6 * 60,
    blockShortFeeds: true,
    targetPackages: [],
    isActive: false,
  },
];

export const DEFAULT_STATUS_TEMPLATE =
  'Sisa Kuota: {sisa_kuota} • Short Ditahan: {short_ditahan}×';

export const DEFAULT_NOTIFICATION_SETTINGS: BlockerNotificationSettings = {
  gentleReminderEnabled: true,
  dailyRecapEnabled: false,
  dailyRecapHour: 21,
  dailyRecapMinute: 30,
  ongoingStatusEnabled: false,
  statusTemplate: DEFAULT_STATUS_TEMPLATE,
};

export const STATUS_TEMPLATE_VARIABLES: { key: string; label: string }[] = [
  { key: '{sisa_kuota}', label: 'Sisa Anggaran Waktu' },
  { key: '{terpakai}', label: 'Waktu Terpakai Hari Ini' },
  { key: '{short_ditahan}', label: 'Short Feed Ditahan' },
  { key: '{streak}', label: 'Hari Disiplin Berturut' },
  { key: '{status_perisai}', label: 'Status Perisai' },
];

export const STATUS_TEMPLATE_PRESETS: { label: string; template: string }[] = [
  { label: 'Default', template: DEFAULT_STATUS_TEMPLATE },
  { label: 'Fokus Ringkas', template: '{status_perisai} • Sisa {sisa_kuota}' },
  { label: 'Anti-Scroll', template: 'Short Feed ditahan {short_ditahan}× hari ini' },
  { label: 'Streak & Kuota', template: 'Streak {streak} hari • Terpakai {terpakai}' },
];

export const COMMITMENT_PHRASES: string[] = [
  'Saya memilih fokus pada tujuan saya hari ini',
  'Waktu saya lebih berharga dari scroll tanpa arah',
  'Istirahat sadar lebih baik daripada distraksi',
  'Disiplin kecil hari ini membangun hasil besar',
];

export const QUICK_MINUTE_PRESETS = [10, 15, 20, 30, 45, 60, 90, 120];
export const SESSION_MINUTE_PRESETS = [0, 5, 10, 15, 20, 30];
export const COOLDOWN_MINUTE_PRESETS = [5, 10, 15, 20, 30];
export const QUICK_FOCUS_DURATIONS = [15, 25, 45, 60, 90, 120];

export const DAY_SHORT_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
