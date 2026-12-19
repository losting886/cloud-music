/** 页面层共享类型（与运行时结构保持字段兼容）。 */

export interface Track {
  id: number;
  name: string;
  artist: string;
  album: string;
  duration: number;
  cover: string;
  fee: number;
  artistIds: number[];
  albumId: number;
  /** 曲目来源：缺省为网易云；library 表示自制音乐库。 */
  source?: 'netease' | 'library';
  level?: string;
  br?: number;
  size?: number;
  hasLyric?: boolean;
}

export interface PlaylistRef {
  id: number;
  name: string;
  cover: string;
  trackCount: number;
  creator: string;
  updateFrequency?: string;
  description?: string;
  playCount?: number;
  publishTime?: number;
  tags?: string;
}

export interface ArtistRef {
  id: number;
  name: string;
  cover: string;
  albumSize: number;
  musicSize?: number;
  alias?: string;
  briefDesc?: string;
}

export interface LocalPlaylist {
  id: string;
  name: string;
  createdAt: number;
  tracks: Track[];
}

export interface HistoryItem {
  track: Track;
  playedAt: number;
}

export interface LyricWord {
  start: number;
  duration: number;
  text: string;
}

export interface LyricLine {
  time: number;
  duration: number;
  text: string;
  words: LyricWord[];
  trans: string;
  roman: string;
}

export interface CommentItem {
  id: number;
  user: string;
  avatar: string;
  content: string;
  liked: number;
  time: number;
  hot?: boolean;
  replied?: number;
}

export interface DownloadItem {
  id: number;
  name: string;
  artist: string;
  album: string;
  path: string;
  size: number;
  createdAt: number;
  status: 'done' | 'failed';
  error?: string;
  format?: string;
  exportPath?: string;
}

export interface AccountInfo {
  loggedIn: boolean;
  nickname: string;
  userId: number;
  avatarUrl: string;
  signature: string;
  vipType: number;
  follows: number;
  followeds: number;
  listenSongs: number;
  createTime: number;
  level: number;
}

export interface PlayerState {
  queue: Track[];
  index: number;
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  mode: 'order' | 'repeat-all' | 'repeat-one' | 'shuffle';
  volume: number;
  muted: boolean;
  rate: number;
  url: string;
  error: string;
  engine: 'overlay' | 'panel';
  overlayVisible: boolean;
  showLyric: boolean;
  dataDir: string;
}

export interface LyricPrefs {
  size: number;
  gap: number;
  align: 'left' | 'center';
  offset: number;
  showTrans: boolean;
  showRoman: boolean;
  reduceMotion: boolean;
}

export interface AppPrefs {
  themeMode: 'light' | 'dark' | 'auto';
  themePreset: string;
  quality: 'standard' | 'higher' | 'exhigh';
  eqPreset: string;
  eqGains: number[];
  haptics: boolean;
  overlayOpacity: number;
  lyric: LyricPrefs;
  autoCarousel: boolean;
  showCover: boolean;
}

export interface LibraryState {
  favorites: Track[];
  playlists: LocalPlaylist[];
  history: HistoryItem[];
  recentSearches: string[];
  savedPlaylists: PlaylistRef[];
  savedAlbums: PlaylistRef[];
  savedArtists: Array<{ id: number; name: string; cover: string }>;
  prefs: AppPrefs;
  taste: { genres: string[]; moods: string[]; artists: string[]; updatedAt: number };
  stats: {
    totalPlays: number;
    totalSeconds: number;
    dailySeconds: Record<string, number>;
    artistPlays: Record<string, number>;
    trackPlays: Record<string, number>;
    lastPlayedAt: number;
  };
}

export interface Palette {
  /** 主色（用于按钮、进度、强调文字）。 */
  primary: string;
  /** 第二强调色（与主色形成渐变）。 */
  secondary: string;
  /** 第三点缀色。 */
  accent: string;
  /** 从封面提取的最具代表性亮色。 */
  dominant: string;
  /** 浅色背景基调。 */
  tint: string;
  /** 深色文字基调，保证对比度。 */
  ink: string;
  /** 中等饱和度的柔光色。 */
  glow: string;
  /** 若封面整体偏深，则标记，用于调整文字/按钮对比。 */
  isDark: boolean;
}

export interface OverlaySettings {
  enabled: boolean;
  preferred: 'overlay' | 'inApp';
  effective: 'overlay' | 'inApp';
  lastError: string;
  lastErrorCode: string;
  overlayId: string;
  mode: 'mini' | 'standard' | 'full';
  locked: boolean;
  modeBeforeLock: 'mini' | 'standard' | 'full';
  showTranslation: boolean;
  showSpectrum: boolean;
  visibilityPolicy: 'always' | 'foreground' | 'background';
  paletteLinked: boolean;
  opacity: number;
  offsetTop: number;
  scale: number;
  legacyOpacity: number;
}

export interface VipTask {
  id: string;
  title: string;
  desc: string;
  reward: number;
  done: boolean;
  claimed: boolean;
  progress: number;
  target: number;
}

export interface VipStatus {
  plan: 'free' | 'trial' | 'plus';
  planLabel: string;
  active: boolean;
  startedAt: number;
  expiresAt: number;
  daysLeft: number;
  points: number;
  streak: number;
  totalDays: number;
  checkedToday: boolean;
  growth: number;
  level: number;
  levelLabel: string;
  nextLevelGrowth: number;
  calendar: Array<{ date: string; label: string; day: number; checked: boolean; today: boolean }>;
  tasks: VipTask[];
  benefits: Array<{ id: string; icon: string; title: string; desc: string; unlocked: boolean }>;
  realVipType: number;
  realVipLabel: string;
  trialDays: number;
}

export interface StatsReport {
  totalPlays: number;
  totalSeconds: number;
  dailySeconds: Record<string, number>;
  todaySeconds: number;
  weekSeconds: number;
  weekDaily: Array<{ date: string; seconds: number }>;
  topArtists: Array<{ name: string; plays: number }>;
  topTracks: Array<{ id: number; plays: number }>;
  favoriteCount: number;
  playlistCount: number;
  historyCount: number;
}

export type MainTab = 'home' | 'feed' | 'library' | 'discover' | 'profile';
export type AppView = MainTab | 'search' | 'detail' | 'settings' | 'player' | 'lyrics' | 'vip' | 'report';

export interface ToastItem {
  id: number;
  text: string;
  icon?: string;
  tone?: 'default' | 'success' | 'error';
}
