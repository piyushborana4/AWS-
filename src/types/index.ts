// Core Types
export type Platform = 'twitter' | 'instagram' | 'facebook' | 'youtube';
export type Tone = 'professional' | 'casual' | 'humorous' | 'formal' | 'friendly' | 'inspirational';
export type Style = 'concise' | 'detailed' | 'storytelling' | 'listicle' | 'question';
export type ScheduleStatus = 'pending' | 'publishing' | 'published' | 'failed' | 'cancelled';
export type MetricType = 'likes' | 'comments' | 'shares' | 'retweets' | 'replies' | 'reach' | 'impressions' | 'views' | 'engagement_rate';

// User Types
export interface User {
  id: string;
  email: string;
  profile: UserProfile;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserProfile {
  displayName: string;
  avatar?: string;
  timezone: string;
  preferences: UserPreferences;
}

export interface UserPreferences {
  defaultTone: Tone;
  defaultPlatforms: Platform[];
  autoSaveInterval: number;
  notificationsEnabled: boolean;
}

// Draft Types
export interface Draft {
  id: string;
  userId: string;
  content: string;
  images: Image[];
  hashtags: string[];
  tone?: Tone;
  metadata: DraftMetadata;
  createdAt: Date;
  updatedAt: Date;
}

export interface DraftMetadata {
  wordCount: number;
  characterCount: number;
  targetPlatforms: Platform[];
  audienceProfile?: AudienceProfile;
}

// Scheduled Content Types
export interface ScheduledContent {
  id: string;
  userId: string;
  draftId?: string;
  content: string;
  images: Image[];
  hashtags: string[];
  platforms: Platform[];
  publishTime: Date;
  status: ScheduleStatus;
  createdAt: Date;
  updatedAt: Date;
}

// Published Content Types
export interface PublishedContent {
  id: string;
  userId: string;
  scheduleId?: string;
  content: string;
  images: Image[];
  hashtags: string[];
  platform: Platform;
  platformPostId: string;
  publishedAt: Date;
  metrics?: Metric[];
}

// Image Types
export interface Image {
  id: string;
  url: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  attribution: ImageAttribution;
  source: 'unsplash' | 'upload';
}

export interface ImageAttribution {
  photographerName: string;
  photographerUrl: string;
  platform: string;
}

// Metrics Types
export interface Metric {
  id: string;
  userId: string;
  contentId: string;
  platform: Platform;
  metricType: MetricType;
  value: number;
  sentimentScore?: number;
  collectedAt: Date;
}

// Connection Types
export interface Connection {
  id: string;
  userId: string;
  platform: Platform;
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: Date;
  platformUserId: string;
  platformUsername: string;
  connectedAt: Date;
  lastUsedAt?: Date;
}

export interface OAuthURL {
  url: string;
  state: string;
}

export interface ConnectionHealth {
  platform: Platform;
  connected: boolean;
  healthy: boolean;
  lastChecked: Date;
  error?: string;
}

// AI Types
export interface GenerationParams {
  maxLength?: number;
  temperature?: number;
  keywords?: string[];
  tone?: Tone;
  style?: Style;
}

export interface AudienceProfile {
  demographics: Demographics;
  interests: string[];
  preferredTone: Tone;
  engagementPatterns: EngagementPattern[];
}

export interface Demographics {
  ageRange?: string;
  location?: string;
  language: string;
}

export interface EngagementPattern {
  platform: Platform;
  bestPostingTimes: TimeSlot[];
  preferredContentTypes: string[];
}

export interface TimeSlot {
  dayOfWeek: number;
  hour: number;
  engagementScore: number;
}

export interface SentimentResult {
  label: 'positive' | 'negative' | 'neutral';
  score: number;
  confidence: number;
}

// Validation Types
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ValidationWarning {
  field: string;
  message: string;
  suggestion?: string;
}

export interface PlatformLimits {
  maxTextLength: number;
  maxImages: number;
  maxVideos: number;
  maxHashtags: number;
  supportedImageFormats: string[];
  supportedVideoFormats: string[];
  maxImageSize: number;
  maxVideoSize: number;
}
