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
}

export interface Playlist {
  id: number;
  name: string;
  cover: string;
  trackCount: number;
  creator: string;
  description?: string;
  playCount?: number;
  updateTime?: number;
}

export interface Artist {
  id: number;
  name: string;
  cover: string;
  albumSize: number;
}

export interface LyricLine {
  time: number;
  text: string;
  translation: string;
}

export type QualityLevel = 'standard' | 'higher' | 'exhigh' | 'lossless' | 'hires';
export type AudioMode = 'native' | 'webaudio';
export type SoundIssue = '' | 'blocked' | 'silent' | 'stalled' | 'error';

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
  url: string;
  error: string;
  engine: 'panel' | 'overlay';
  overlayVisible: boolean;
  showLyric: boolean;
  speed: number;
  quality: QualityLevel;
  sleepEndAt: number;
  spectrum?: number[];
  cors: boolean;
  audioMode: AudioMode;
  soundIssue: SoundIssue;
  recovered: number;
}

export type NoticeKind = 'info' | 'warn' | 'error' | 'ok';
export type NoticeAction = '' | 'resume' | 'retry' | 'login' | 'sound';

export interface PlayerNotice {
  id: number;
  kind: NoticeKind;
  text: string;
  action: NoticeAction;
}

export interface LocalPlaylist {
  id: string;
  name: string;
  createdAt: number;
  tracks: Track[];
}

export interface LibraryState {
  favorites: Track[];
  playlists: LocalPlaylist[];
  history: Array<{ track: Track; playedAt: number }>;
  recentSearches: string[];
  savedPlaylists: Playlist[];
  savedAlbums: Playlist[];
  savedArtists: Artist[];
}

export type CommentSort = 'recommend' | 'hot' | 'new';

export interface CommentSegment {
  type: 'text' | 'emoji';
  text: string;
}

export interface CommentRef {
  user: string;
  content: string;
}

export interface Comment {
  id: number;
  user: string;
  userId: number;
  avatar: string;
  vip: boolean;
  content: string;
  segments: CommentSegment[];
  liked: number;
  likedByMe: boolean;
  time: number;
  timeStr: string;
  location: string;
  replyCount: number;
  owner: boolean;
  beReplied: CommentRef[];
  floorPreviews: Comment[];
}

export interface FloorState {
  items: Comment[];
  total: number;
  hasMore: boolean;
  time: number;
  open: boolean;
  loading: boolean;
  error: string;
}

export type TabName = 'home' | 'search' | 'library' | 'me';
export type PageName =
  | 'player' | 'lyrics' | 'playlist' | 'artist' | 'comments' | 'login' | 'queue'
  | 'trackMenu' | 'addToPlaylist' | 'playlistEdit' | 'localPlaylist' | 'desktopLyric'
  | 'appearance' | 'storage' | 'about' | 'sound';

export interface PageRoute {
  key: string;
  name: PageName;
  id?: number | string;
  track?: Track;
  title?: string;
  kind?: 'playlist' | 'album';
  autoReply?: boolean;
}

export interface OverlaySettings {
  enabled: boolean;
  effective: 'overlay' | 'off';
  lastError: string;
  style: 'glass' | 'ink' | 'minimal';
  size: 'compact' | 'dot';
  lyricSize: number;
  opacity: number;
  showTranslation: boolean;
  showSpectrum: boolean;
  showProgress: boolean;
  showCover: boolean;
  locked: boolean;
  overlayId?: string;
}

export type FxPreset = 'flat' | 'pop' | 'rock' | 'vocal' | 'bass' | 'classical' | 'electronic' | 'surround' | 'custom';

export interface AudioFxPrefs {
  preset: FxPreset;
  eq: number[];
  bass: number;
  treble: number;
  surround: number;
  gain: number;
  preferEnhanced: boolean;
}

export interface UiPrefs {
  theme: 'native' | 'dark' | 'light';
  accent: 'auto' | 'coral' | 'mint' | 'blue';
  lyricSize: number;
  lyricOffset: number;
  showTranslation: boolean;
  coverAmbient: boolean;
  reduceMotion: boolean;
  audioFx: AudioFxPrefs;
}

export interface CoverPalette {
  /** 封面主色 */
  primary: string;
  /** 与主色区分明显的第二主色 */
  secondary: string;
  /** 第三过渡色 */
  tertiary: string;
  /** 高饱和点缀色 */
  accent: string;
  /** 高亮光晕色 */
  glow: string;
  /** 低明度氛围底色 */
  deep: string;
  /** 极低饱和表面色 */
  surface: string;
  /** 主色上的可读文字色 */
  onPrimary: string;
  /** 封面主要暗部 / 亮部反色 */
  text: string;
  primaryRgb: string;
  secondaryRgb: string;
  accentRgb: string;
  /** 三色渐变：deep → primary → glow */
  gradient: [string, string, string];
  /** 提取出的代表色盘（主色/次色/点缀/深/浅），供色卡展示 */
  swatches: string[];
}
