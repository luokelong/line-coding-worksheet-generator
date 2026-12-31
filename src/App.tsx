import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Lock, Shuffle } from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { LineCodingCanvas, THEME_OPTIONS } from './components/LineCodingCanvas';
import { PatternEditor } from './components/PatternEditor';
import type {
  CustomSlotPattern,
  DifficultyLevel,
  GridSegment,
  GridSize,
  HostContext,
  HostTier,
  PageCount,
  PaperSize,
  PuzzlesPerPage,
  StrokeColorKey,
  ThemeId,
  ToastNotice,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  EXPORT_FALLBACK_TIMEOUT_MS,
  PAPER_CONFIGS,
  createExportRequestId,
  exportSvgStream,
  formatBytes,
  hasReceivedHostInit,
  isStandaloneWindow,
  subscribeExportComplete,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';
import {
  VALID_STROKE_COLORS,
  dedupeSegments,
  makeSlotKey,
  resolveWorksheetPages,
} from './data/lineCodingPatterns';

interface LineCodingFormState extends Record<string, unknown> {
  title: string;
  instruction: string;
  paperSize: PaperSize;
  themeId: ThemeId;
  gridSize: GridSize;
  puzzlesPerPage: PuzzlesPerPage;
  pageCount: PageCount;
  difficulty: DifficultyLevel;
  shuffleSeed: number;
  showNameLine: boolean;
  showDateLine: boolean;
  showCoordinates: boolean;
  showDifficultyLabel: boolean;
  customSlots: Record<string, CustomSlotPattern>;
}

const TOOL_SLUG = 'line-coding-worksheet-generator';
const FORM_STORAGE_KEY = buildStorageKey(TOOL_SLUG, 1);

const DEFAULT_FORM_STATE: LineCodingFormState = {
  title: 'Line Coding',
  instruction:
    'Code the lines on the left with their colors in the empty boxes on the right.',
  paperSize: 'letter',
  themeId: 'ink-saver',
  gridSize: 5,
  puzzlesPerPage: 10,
  pageCount: 1,
  difficulty: 'classic',
  shuffleSeed: 0,
  showNameLine: true,
  showDateLine: false,
  showCoordinates: false,
  showDifficultyLabel: false,
  customSlots: {},
};

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_DIFFICULTIES = new Set<DifficultyLevel>([
  'classic',
  'starter',
  'standard',
  'challenge',
  'mixed',
]);

const DIFFICULTY_OPTIONS: Array<{ id: DifficultyLevel; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'starter', label: 'Starter' },
  { id: 'standard', label: 'Standard' },
  { id: 'challenge', label: 'Challenge' },
  { id: 'mixed', label: 'Mixed' },
];

function sanitizeCustomSlots(raw: unknown): Record<string, CustomSlotPattern> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const sanitized: Record<string, CustomSlotPattern> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 80);

  for (const [key, value] of entries) {
    const keyMatch = /^g(4|5):p([0-4]):s([0-9])$/.exec(key);
    if (!keyMatch || !value || typeof value !== 'object' || Array.isArray(value)) {
      continue;
    }

    const maxCoord = Number(keyMatch[1]) - 1;
    const rec = value as Record<string, unknown>;
    const colorKey: StrokeColorKey =
      typeof rec.colorKey === 'string' &&
      VALID_STROKE_COLORS.has(rec.colorKey as StrokeColorKey)
        ? (rec.colorKey as StrokeColorKey)
        : 'blue';

    if (!Array.isArray(rec.segments)) {
      continue;
    }

    const validSegs: GridSegment[] = [];
    for (const item of rec.segments.slice(0, 40)) {
      if (!Array.isArray(item) || item.length !== 4) continue;
      const coords = item.map((n) => (typeof n === 'number' ? Math.trunc(n) : -1));
      if (coords.every((n) => n >= 0 && n <= maxCoord)) {
        validSegs.push([coords[0], coords[1], coords[2], coords[3]]);
      }
    }

    const name =
      typeof rec.name === 'string' && rec.name.trim().length > 0
        ? rec.name.trim().slice(0, 32)
        : undefined;

    sanitized[key] = {
      colorKey,
      segments: dedupeSegments(validSegs),
      ...(name ? { name } : {}),
    };
  }

  return sanitized;
}

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: LineCodingFormState
): LineCodingFormState {
  const title =
    typeof raw.title === 'string' ? raw.title.slice(0, 36) : defaults.title;
  const instruction =
    typeof raw.instruction === 'string'
      ? raw.instruction.slice(0, 102)
      : defaults.instruction;
  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;
  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;
  const gridSize: GridSize =
    raw.gridSize === 4 || raw.gridSize === 5 ? raw.gridSize : defaults.gridSize;
  const puzzlesPerPage: PuzzlesPerPage =
    raw.puzzlesPerPage === 6 ||
    raw.puzzlesPerPage === 8 ||
    raw.puzzlesPerPage === 10
      ? raw.puzzlesPerPage
      : defaults.puzzlesPerPage;
  const pageCount: PageCount =
    raw.pageCount === 1 ||
    raw.pageCount === 2 ||
    raw.pageCount === 3 ||
    raw.pageCount === 4 ||
    raw.pageCount === 5
      ? raw.pageCount
      : defaults.pageCount;
  const difficulty: DifficultyLevel =
    typeof raw.difficulty === 'string' &&
    VALID_DIFFICULTIES.has(raw.difficulty as DifficultyLevel)
      ? (raw.difficulty as DifficultyLevel)
      : defaults.difficulty;
  const shuffleSeed =
    typeof raw.shuffleSeed === 'number' &&
    Number.isInteger(raw.shuffleSeed) &&
    raw.shuffleSeed >= 0 &&
    raw.shuffleSeed < 100000
      ? raw.shuffleSeed
      : defaults.shuffleSeed;

  return {
    title,
    instruction,
    paperSize,
    themeId,
    gridSize,
    puzzlesPerPage,
    pageCount,
    difficulty,
    shuffleSeed,
    showNameLine:
      typeof raw.showNameLine === 'boolean'
        ? raw.showNameLine
        : defaults.showNameLine,
    showDateLine:
      typeof raw.showDateLine === 'boolean'
        ? raw.showDateLine
        : defaults.showDateLine,
    showCoordinates:
      typeof raw.showCoordinates === 'boolean'
        ? raw.showCoordinates
        : defaults.showCoordinates,
    showDifficultyLabel:
      typeof raw.showDifficultyLabel === 'boolean'
        ? raw.showDifficultyLabel
        : defaults.showDifficultyLabel,
    customSlots: sanitizeCustomSlots(raw.customSlots),
  };
}

function toSafeFilename(rawTitle: string): string {
  const slug = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || TOOL_SLUG}.pdf`;
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    title,
    instruction,
    paperSize,
    themeId,
    gridSize,
    puzzlesPerPage,
    pageCount,
    difficulty,
    shuffleSeed,
    showNameLine,
    showDateLine,
    showCoordinates,
    showDifficultyLabel,
    customSlots,
  } = formState;

  const updateFormField = useCallback(
    <K extends keyof LineCodingFormState>(
      field: K,
      value: LineCodingFormState[K]
    ) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  // Ephemeral UI state (never persisted to localStorage)
  const [selectedPageIndex, setSelectedPageIndex] = useState(0);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const isExportingRef = useRef(false);
  const activeExportRef = useRef<{
    requestId: string;
    filename: string;
    pageCount: number;
    paperLabel: string;
  } | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const afterPrintCleanupRef = useRef<(() => void) | null>(null);

  const resolvedPages = useMemo(
    () =>
      resolveWorksheetPages({
        gridSize,
        difficulty,
        puzzlesPerPage,
        pageCount,
        shuffleSeed,
        customSlots,
      }),
    [gridSize, difficulty, puzzlesPerPage, pageCount, shuffleSeed, customSlots]
  );

  // Keep active editor indices clamped whenever pageCount or puzzlesPerPage shrinks
  useEffect(() => {
    setSelectedPageIndex((prev) => Math.min(prev, pageCount - 1));
  }, [pageCount]);

  useEffect(() => {
    setSelectedSlotIndex((prev) => Math.min(prev, puzzlesPerPage - 1));
  }, [puzzlesPerPage]);

  const clearExportPending = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    if (exportRafRef.current !== null) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (afterPrintCleanupRef.current) {
      afterPrintCleanupRef.current();
      afterPrintCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  // Keep ref array trimmed cleanly when pageCount changes (null-filtering also guards export)
  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      clearExportPending();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearExportPending]);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const finishExport = useCallback(
    (notice?: Omit<ToastNotice, 'id'>) => {
      clearExportPending();
      activeExportRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);
      if (notice) {
        showToast(notice);
      }
    },
    [clearExportPending, showToast]
  );

  useEffect(() => {
    return subscribeExportComplete((event) => {
      if (!isExportingRef.current) {
        return;
      }
      const active = activeExportRef.current;
      if (event.requestId && active?.requestId && event.requestId !== active.requestId) {
        return;
      }

      if (event.status === 'error') {
        finishExport({
          tone: 'error',
          title: 'PDF export failed',
          detail:
            event.message ?? 'Unable to generate your vector PDF. Please try again.',
        });
        return;
      }

      if (event.status === 'cancelled') {
        finishExport(
          event.message
            ? {
                tone: 'info',
                title: 'Export cancelled',
                detail: event.message,
              }
            : undefined
        );
        return;
      }

      const pageWord = active?.pageCount === 1 ? 'page' : 'pages';
      finishExport({
        tone: 'success',
        title: 'Vector PDF downloaded',
        detail:
          event.message ??
          (active
            ? `${active.filename} · ${active.pageCount} ${pageWord} · ${active.paperLabel}`
            : 'Your vector PDF is ready.'),
      });
    });
  }, [finishExport]);

  const handleRegisterSvg = useCallback((pageIndex: number, el: SVGSVGElement | null) => {
    svgRefs.current[pageIndex] = el;
  }, []);

  const handleUpdateSlot = useCallback(
    (pageIndex: number, slotIndex: number, pattern: CustomSlotPattern) => {
      const key = makeSlotKey(gridSize, pageIndex, slotIndex);
      setFormState((prev) => ({
        ...prev,
        customSlots: {
          ...prev.customSlots,
          [key]: pattern,
        },
      }));
    },
    [gridSize, setFormState]
  );

  const handleRestoreSlot = useCallback(
    (pageIndex: number, slotIndex: number) => {
      const key = makeSlotKey(gridSize, pageIndex, slotIndex);
      setFormState((prev) => {
        if (!(key in prev.customSlots)) return prev;
        const nextSlots = { ...prev.customSlots };
        delete nextSlots[key];
        return { ...prev, customSlots: nextSlots };
      });
    },
    [gridSize, setFormState]
  );

  const handleShufflePatterns = useCallback(() => {
    setFormState((prev) => ({
      ...prev,
      shuffleSeed: prev.shuffleSeed + 1,
    }));
    showToast({
      tone: 'info',
      title: 'Patterns shuffled',
      detail: `Generated a fresh ${gridSize}×${gridSize} puzzle set across ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`,
    });
  }, [gridSize, pageCount, setFormState, showToast]);

  const handleReset = useCallback(() => {
    setFormState(DEFAULT_FORM_STATE);
    setSelectedPageIndex(0);
    setSelectedSlotIndex(0);
    showToast({
      tone: 'info',
      title: 'Worksheet reset',
      detail:
        'Restored classic 5×5 Line Coding set, US Letter paper, and Ink Saver theme.',
    });
  }, [setFormState, showToast]);

  const activeCustomSlotCount = useMemo(() => {
    let count = 0;
    for (const page of resolvedPages) {
      for (const slot of page) {
        if (slot.isCustom) count += 1;
      }
    }
    return count;
  }, [resolvedPages]);

  const paper = PAPER_CONFIGS[paperSize];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    if (isExportingRef.current) {
      return;
    }

    const requestId = createExportRequestId();
    const filename = toSafeFilename(title);
    const activePaper = paper;
    const isProTheme = activeTheme.isPro;

    isExportingRef.current = true;
    setIsExporting(true);
    activeExportRef.current = {
      requestId,
      filename,
      pageCount,
      paperLabel: activePaper.shortLabel,
    };

    // Wait two frames so the loading spinner and disabled button paint before synchronous
    // SVG serialization or window.print() runs.
    exportRafRef.current = window.requestAnimationFrame(() => {
      exportRafRef.current = window.requestAnimationFrame(() => {
        exportRafRef.current = null;
        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        let result;
        try {
          const activeRefs = svgRefs.current.slice(0, pageCount);
          result = exportSvgStream(activeRefs, {
            pageSize: activePaper.id,
            widthPt: activePaper.widthPt,
            heightPt: activePaper.heightPt,
            filename,
            isProTheme,
            requestId,
          });
        } catch {
          finishExport({
            tone: 'error',
            title: 'PDF export failed',
            detail: 'Unable to serialize vector sheets for export. Please try again.',
          });
          return;
        }

        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        if (result.pageCount === 0) {
          finishExport({
            tone: 'error',
            title: 'No printable vector sheets found',
            detail: 'Unable to serialize SVG stream from the preview stage.',
          });
          return;
        }

        const sizeLabel = formatBytes(result.totalBytes);
        const proFlag = isProTheme ? 'Pro theme' : 'Free theme';
        const pageWord = result.pageCount === 1 ? 'page' : 'pages';

        const shouldUseDevPdfDownload =
          import.meta.env.DEV &&
          (result.mode === 'standalone' ||
            (result.mode === 'iframe' && !hasReceivedHostInit()));

        if (import.meta.env.DEV && shouldUseDevPdfDownload) {
          void (async () => {
            try {
              const { exportDevVectorPdf } = await import('./utils/devPdfExport');
              const pdfResult = await exportDevVectorPdf(result.payload);
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'success',
                title: 'Vector PDF downloaded',
                detail: `${pdfResult.filename} · ${pdfResult.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${formatBytes(pdfResult.pdfBytes)}`,
              });
            } catch {
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'error',
                title: 'PDF export failed',
                detail: 'Unable to compile your vector PDF in dev mode. Please try again.',
              });
            }
          })();
          return;
        }

        if (result.mode === 'standalone') {
          const completeStandalone = () => {
            finishExport({
              tone: 'success',
              title: 'Vector SVG stream generated',
              detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${proFlag} · ${sizeLabel}`,
            });
          };

          const handleAfterPrint = () => {
            completeStandalone();
          };
          window.addEventListener('afterprint', handleAfterPrint, { once: true });
          afterPrintCleanupRef.current = () => {
            window.removeEventListener('afterprint', handleAfterPrint);
          };

          if (typeof window.print === 'function') {
            window.print();
          }

          exportTimerRef.current = window.setTimeout(() => {
            completeStandalone();
          }, 500);
          return;
        }

        const bridgeTitle =
          result.mode === 'iframe'
            ? 'Sent to PrintReady host'
            : result.mode === 'android'
              ? 'Sent to Android print bridge'
              : 'Sent to iOS print bridge';

        exportTimerRef.current = window.setTimeout(() => {
          finishExport({
            tone: 'info',
            title: bridgeTitle,
            detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${sizeLabel}`,
          });
        }, EXPORT_FALLBACK_TIMEOUT_MS);
      });
    });
  };

  const headerActions = (
    <>
      <span className="text-xs font-medium text-slate-500 sm:hidden">Paper Size</span>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {showDevTierToggle ? (
          <div
            role="group"
            aria-label="Simulate host tier"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
          >
            {(['free', 'pro'] as const).map((tierValue) => {
              const active = effectiveTier === tierValue;
              return (
                <button
                  key={tierValue}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevTierOverride(tierValue)}
                  className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tierValue}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Paper Size Selector (top bar across desktop & mobile) */}
        <div
          role="group"
          aria-label="Paper size"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
            const cfg = PAPER_CONFIGS[sizeKey];
            const isSelected = paperSize === sizeKey;
            return (
              <button
                key={sizeKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('paperSize', sizeKey)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      disabled={isExporting}
      aria-busy={isExporting}
      className="w-full lg:w-auto lg:min-w-[204px] min-h-[42px] lg:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 disabled:bg-slate-900/75 disabled:text-white/90 disabled:hover:bg-slate-900/75 disabled:cursor-not-allowed shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 text-slate-200 shrink-0 animate-spin" aria-hidden="true" />
      ) : showProLock ? (
        <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
      )}
      <span className="truncate">
        {isExporting ? 'Generating PDF...' : 'Download Vector PDF'}
      </span>
    </button>
  );

  const controls = (
    <>
      {/* 1. Worksheet Header & Classroom Aids */}
      <section aria-labelledby="section-header" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-header" className="text-xs font-semibold text-slate-900">
            1. Worksheet Header &amp; Aids
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="worksheet-title" className="text-xs font-medium text-slate-700">
              Worksheet Title
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {title.length}/36
            </span>
          </div>
          <input
            id="worksheet-title"
            type="text"
            value={title}
            maxLength={36}
            onChange={(e) => updateFormField('title', e.target.value)}
            placeholder="Line Coding"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="worksheet-instruction"
              className="text-xs font-medium text-slate-700"
            >
              Instruction Line
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {instruction.length}/102
            </span>
          </div>
          <input
            id="worksheet-instruction"
            type="text"
            value={instruction}
            maxLength={102}
            onChange={(e) => updateFormField('instruction', e.target.value)}
            placeholder="Code the lines on the left with their colors in the empty boxes on the right."
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        {/* Classroom Aid Checkboxes */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          {(
            [
              { key: 'showNameLine', label: 'Name Line', checked: showNameLine },
              { key: 'showDateLine', label: 'Date Line', checked: showDateLine },
              {
                key: 'showCoordinates',
                label: gridSize === 4 ? 'Coords (A–D, 1–4)' : 'Coords (A–E, 1–5)',
                checked: showCoordinates,
              },
              {
                key: 'showDifficultyLabel',
                label: 'Difficulty Label',
                checked: showDifficultyLabel,
              },
            ] as const
          ).map((toggle) => (
            <label
              key={toggle.key}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors select-none ${
                toggle.checked
                  ? 'border-slate-900 bg-slate-50 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={toggle.checked}
                onChange={(e) => updateFormField(toggle.key, e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-slate-900 cursor-pointer shrink-0"
              />
              <span className="truncate">{toggle.label}</span>
            </label>
          ))}
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Grid, Pages & Difficulty */}
      <section aria-labelledby="section-grid" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-grid" className="text-xs font-semibold text-slate-900">
            2. Grid, Pages &amp; Difficulty
          </h2>
          <button
            type="button"
            onClick={handleShufflePatterns}
            className="text-xs font-semibold text-slate-700 hover:text-slate-950 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1.5 py-0.5 hover:bg-slate-100 transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Shuffle</span>
          </button>
        </div>

        {/* Dot Grid & Puzzles Per Page row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 block">Dot Grid</span>
            <div
              role="group"
              aria-label="Dot grid size"
              className="grid grid-cols-2 gap-0.5 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
            >
              {([4, 5] as GridSize[]).map((size) => {
                const isSelected = gridSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('gridSize', size)}
                    className={`min-h-[30px] px-2 py-1 rounded-lg text-xs font-medium font-tabular whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {size}×{size}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 block">
              Puzzles / Page
            </span>
            <div
              role="group"
              aria-label="Puzzles per page"
              className="grid grid-cols-3 gap-0.5 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
            >
              {([6, 8, 10] as PuzzlesPerPage[]).map((count) => {
                const isSelected = puzzlesPerPage === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('puzzlesPerPage', count)}
                    className={`min-h-[30px] px-1.5 py-1 rounded-lg text-xs font-medium font-tabular whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Page Count Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Worksheet Pages</span>
            <span className="text-[11px] text-slate-500 font-tabular">
              {pageCount * puzzlesPerPage} total puzzles
            </span>
          </div>
          <div
            role="group"
            aria-label="Number of worksheet pages"
            className="grid grid-cols-5 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {([1, 2, 3, 4, 5] as PageCount[]).map((pages) => {
              const isSelected = pageCount === pages;
              return (
                <button
                  key={pages}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('pageCount', pages)}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-xs font-medium font-tabular whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pages} {pages === 1 ? 'Page' : 'Pages'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Preset Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-700 block">
            Difficulty Pack
          </span>
          <div
            role="group"
            aria-label="Pattern difficulty pack"
            className="grid grid-cols-5 gap-0.5 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {DIFFICULTY_OPTIONS.map((option) => {
              const isSelected = difficulty === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('difficulty', option.id)}
                  className={`min-h-[30px] px-1 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Custom Pattern Editor */}
      <section aria-labelledby="section-editor" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-editor" className="text-xs font-semibold text-slate-900">
            3. Custom Pattern Editor
          </h2>
          <span className="text-[11px] text-slate-500 font-tabular whitespace-nowrap">
            {activeCustomSlotCount > 0
              ? `${activeCustomSlotCount} custom`
              : 'Click dots to edit'}
          </span>
        </div>

        <PatternEditor
          gridSize={gridSize}
          pageCount={pageCount}
          puzzlesPerPage={puzzlesPerPage}
          themeId={themeId}
          pages={resolvedPages}
          selectedPageIndex={selectedPageIndex}
          selectedSlotIndex={selectedSlotIndex}
          onSelectPageIndex={setSelectedPageIndex}
          onSelectSlotIndex={setSelectedSlotIndex}
          onUpdateSlot={handleUpdateSlot}
          onRestoreSlot={handleRestoreSlot}
        />
      </section>

      <div className="border-t border-slate-100" />

      {/* 4. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
            4. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                {/* Left Swatch Preview Tile */}
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/10 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2 id="print-guide-heading" className="text-sm font-semibold text-slate-900">
          Print &amp; Classroom Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · 24–32 lb (90–120 gsm) matte paper
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Print at 100% / Actual Size
          </strong>
          Disable &ldquo;Fit to Page&rdquo; in your PDF viewer so every dot matrix keeps crisp
          square proportions and stays inside the 36 pt safe margin.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Match Colored Pencils or Markers
          </strong>
          Print Pro color themes in color so students match both line paths and hues, or use
          Ink Saver for fast grayscale classroom handouts.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Reusable Dry-Erase Centers
          </strong>
          Slip printed sheets into clear dry-erase pockets or laminate on 65 lb cardstock so
          learners can trace patterns repeatedly with fine-tip markers.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle="Line Coding Worksheet Generator"
      toolSubtitle="Customize dot grids, line patterns, pages & print themes"
      paper={paper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      primaryAction={primaryAction}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <LineCodingCanvas
          title={title}
          instruction={instruction}
          paper={paper}
          themeId={themeId}
          gridSize={gridSize}
          puzzlesPerPage={puzzlesPerPage}
          difficulty={difficulty}
          showNameLine={showNameLine}
          showDateLine={showDateLine}
          showCoordinates={showCoordinates}
          showDifficultyLabel={showDifficultyLabel}
          pages={resolvedPages}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}
