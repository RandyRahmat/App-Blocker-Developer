export type ShortFeedPlatformId =
  | 'instagram_reels'
  | 'youtube_shorts'
  | 'tiktok'
  | 'douyin'
  | 'facebook_reels'
  | 'x_reels'
  | 'shopee_video';

export type ShortFeedMode = 'block' | 'allowance';

export interface ShortFeedRule {
  platformId: ShortFeedPlatformId;
  enabled: boolean;
  mode: ShortFeedMode;
  allowanceMinutes: number;
}

export interface InstalledAppInfo {
  packageName: string;
  appName: string;
  iconName: string;
  color: string;
  categoryLabel?: string;
  iconUri?: string | null;
}

export interface AppLimitRule {
  id: string;
  packageName: string;
  appName: string;
  iconName: string;
  color: string;
  iconUri?: string | null;
  alwaysBlocked?: boolean;
  promptOnOpen?: boolean;
  dailyLimitMinutes: number;
  sessionLimitMinutes: number;
  cooldownMinutes: number;
  openLimitPerDay: number;
  groupId?: string;
  isActive: boolean;
  createdAt: number;
}

export interface NewAppLimitRuleInput {
  packageName: string;
  appName: string;
  iconName: string;
  color: string;
  iconUri?: string | null;
  alwaysBlocked?: boolean;
  promptOnOpen?: boolean;
  dailyLimitMinutes: number;
  sessionLimitMinutes: number;
  cooldownMinutes: number;
  openLimitPerDay: number;
  groupId?: string;
  isActive?: boolean;
}

export interface AppLimitGroup {
  id: string;
  name: string;
  iconName: string;
  color: string;
  packageNames: string[];
  dailyLimitMinutes: number;
  isActive: boolean;
}

export interface FocusSchedule {
  id: string;
  title: string;
  iconName: string;
  daysOfWeek: number[]; // 0 = Minggu .. 6 = Sabtu
  startMinuteOfDay: number;
  endMinuteOfDay: number;
  blockShortFeeds: boolean;
  blockAllApps?: boolean;
  targetPackages: string[]; // empty unless blockAllApps or specific targets
  targetWebsites?: string[];
  isActive: boolean;
}

export interface NewFocusScheduleInput {
  title: string;
  iconName: string;
  daysOfWeek: number[];
  startMinuteOfDay: number;
  endMinuteOfDay: number;
  blockShortFeeds: boolean;
  blockAllApps?: boolean;
  targetPackages: string[];
  targetWebsites?: string[];
  isActive?: boolean;
}

export type WebsiteMatchType = 'domain' | 'starting' | 'exact';

export interface WebsiteRule {
  id: string;
  pattern: string; // e.g., 'x.com', 'reddit.com', 'youtube.com/shorts'
  label: string;
  matchType?: WebsiteMatchType;
  scheduleOnly: boolean;
  isActive: boolean;
  createdAt: number;
}

export interface NewWebsiteRuleInput {
  pattern: string;
  label: string;
  matchType?: WebsiteMatchType;
  scheduleOnly: boolean;
  isActive?: boolean;
}

export interface QuickFocusSession {
  active: boolean;
  title: string;
  durationMinutes: number;
  startedAtMs: number;
  endsAtMs: number;
  strict: boolean;
  targetPackages: string[];
}

export interface DailyFocusLog {
  date: string; // YYYY-MM-DD
  usageSecondsByPkg: Record<string, number>;
  opensByPkg: Record<string, number>;
  cooldownUntilByPkg?: Record<string, number>;
  extensionMinutesByPkg: Record<string, number>;
  shortBlockedByPlatform: Record<string, number>;
  shortSecondsByPlatform: Record<string, number>;
  websiteBlockedByPattern?: Record<string, number>;
  featureBlockedById?: Record<string, number>;
  appBlockedByPkg?: Record<string, number>;
  interventionsCount: number;
  focusSessionsCompleted: number;
  focusSessionMinutes: number;
  pauseCount?: number;
  pauseMinutes?: number;
  budgetMinutesSnapshot: number;
}

export interface BlockerNotificationSettings {
  gentleReminderEnabled: boolean;
  dailyRecapEnabled: boolean;
  dailyRecapHour: number;
  dailyRecapMinute: number;
  ongoingStatusEnabled: boolean;
  statusTemplate: string;
}

export interface InstagramFeatureShields {
  blockExplore: boolean;
  blockStories: boolean;
  blockSuggestions: boolean;
}

export interface FacebookFeatureShields {
  blockStories: boolean;
}

export interface TikTokFeatureShields {
  blockStories: boolean;
}

export type AppImpactTier = 'distracting' | 'neutral' | 'productive';

export type AppSubCategory =
  | 'Sosial Media'
  | 'Game'
  | 'Hiburan & Video'
  | 'Belanja'
  | 'Pesan'
  | 'Browser'
  | 'Produktivitas'
  | 'Keuangan'
  | 'Lainnya';

export interface AppCategoryOverride {
  tier: AppImpactTier;
  subCategory: AppSubCategory;
}

export interface BlockerState {
  masterEnabled: boolean;
  pausedUntilMs?: number;
  pausedDurationMinutes?: number;
  pausedStartedAtMs?: number;
  adultContentBlockEnabled?: boolean;
  appRules: AppLimitRule[];
  groups: AppLimitGroup[];
  shortFeedRules: ShortFeedRule[];
  instagramFeatures: InstagramFeatureShields;
  facebookFeatures: FacebookFeatureShields;
  tiktokFeatures: TikTokFeatureShields;
  websiteRules: WebsiteRule[];
  schedules: FocusSchedule[];
  dailyLogs: Record<string, DailyFocusLog>;
  appCategoryOverrides?: Record<string, AppCategoryOverride>;
}

export type InsightsPeriodMode = 'today' | '7d' | '30d' | 'all';
export type RulesSectionTab = 'apps' | 'shorts' | 'websites' | 'schedules';
