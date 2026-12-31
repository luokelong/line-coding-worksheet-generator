export type PaperSize = 'letter' | 'a4';

export interface PaperConfig {
  id: PaperSize;
  shortLabel: string;
  label: string;
  widthPt: number;
  heightPt: number;
  marginPt: number;
}

export type ThemeId = 'ink-saver' | 'teal-bot' | 'warm-classroom' | 'pastel-grid';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  isPro: boolean;
  swatchClasses: [string, string, string];
}

export type GridSize = 4 | 5;
export type PuzzlesPerPage = 6 | 8 | 10;
export type PageCount = 1 | 2 | 3 | 4 | 5;
export type DifficultyLevel = 'classic' | 'starter' | 'standard' | 'challenge' | 'mixed';

export type StrokeColorKey =
  | 'blue'
  | 'pink'
  | 'green'
  | 'red'
  | 'charcoal'
  | 'purple'
  | 'amber'
  | 'teal';

/** Normalized dot-grid segment: [fromCol, fromRow, toCol, toRow] in 0..(gridSize - 1) */
export type GridSegment = [number, number, number, number];

export interface LineCodingPattern {
  id: string;
  name: string;
  gridSize: GridSize;
  difficulty: 'starter' | 'standard' | 'challenge';
  colorKey: StrokeColorKey;
  segments: GridSegment[];
}

export interface CustomSlotPattern {
  colorKey: StrokeColorKey;
  segments: GridSegment[];
  name?: string;
}

export type HostTier = 'free' | 'pro';

export interface HostContext {
  tier: HostTier;
  remainingQuota: number;
}

export interface ExportMeta {
  pageSize: PaperSize;
  widthPt: number;
  heightPt: number;
  filename: string;
  isProTheme: boolean;
  requestId?: string;
}

export interface ExportPayload extends ExportMeta {
  requestId: string;
  svgs: string[];
}

export type ExportMode = 'ios' | 'android' | 'iframe' | 'standalone';

export interface ExportResult {
  mode: ExportMode;
  requestId: string;
  pageCount: number;
  totalBytes: number;
  payload: ExportPayload;
}

export type ExportCompleteStatus = 'success' | 'error' | 'cancelled';

export interface ExportCompleteEvent {
  requestId?: string;
  status: ExportCompleteStatus;
  message?: string;
}

export interface ToastNotice {
  id: number;
  title: string;
  detail: string;
  tone: 'success' | 'info' | 'error';
}
