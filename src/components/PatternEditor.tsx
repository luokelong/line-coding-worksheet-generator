import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Trash2, Undo2 } from 'lucide-react';
import type {
  CustomSlotPattern,
  GridSegment,
  GridSize,
  PageCount,
  PuzzlesPerPage,
  StrokeColorKey,
  ThemeId,
} from '../types/print';
import {
  STROKE_COLOR_OPTIONS,
  getPresetLibrary,
  resolveStrokeHex,
  segmentKey,
  toggleSegment,
  type ResolvedPuzzleSlot,
} from '../data/lineCodingPatterns';

const COL_LABELS = ['A', 'B', 'C', 'D', 'E'];

interface PatternEditorProps {
  gridSize: GridSize;
  pageCount: PageCount;
  puzzlesPerPage: PuzzlesPerPage;
  themeId: ThemeId;
  pages: ResolvedPuzzleSlot[][];
  selectedPageIndex: number;
  selectedSlotIndex: number;
  onSelectPageIndex: (pageIndex: number) => void;
  onSelectSlotIndex: (slotIndex: number) => void;
  onUpdateSlot: (
    pageIndex: number,
    slotIndex: number,
    pattern: CustomSlotPattern
  ) => void;
  onRestoreSlot: (pageIndex: number, slotIndex: number) => void;
}

export function PatternEditor({
  gridSize,
  pageCount,
  puzzlesPerPage,
  themeId,
  pages,
  selectedPageIndex,
  selectedSlotIndex,
  onSelectPageIndex,
  onSelectSlotIndex,
  onUpdateSlot,
  onRestoreSlot,
}: PatternEditorProps) {
  const safePageIndex = Math.min(selectedPageIndex, pageCount - 1);
  const safeSlotIndex = Math.min(selectedSlotIndex, puzzlesPerPage - 1);
  const activeSlot = pages[safePageIndex]?.[safeSlotIndex];

  const [anchorDot, setAnchorDot] = useState<[number, number] | null>(null);
  const [undoStack, setUndoStack] = useState<GridSegment[][]>([]);

  const presets = useMemo(() => getPresetLibrary(gridSize), [gridSize]);

  // Reset transient anchor dot & undo stack when switching slot or grid size
  useEffect(() => {
    setAnchorDot(null);
    setUndoStack([]);
  }, [safePageIndex, safeSlotIndex, gridSize]);

  if (!activeSlot) {
    return null;
  }

  const strokeColor = resolveStrokeHex(activeSlot.colorKey, themeId);
  const activeStrokeColorMeta =
    STROKE_COLOR_OPTIONS.find((c) => c.key === activeSlot.colorKey) ??
    STROKE_COLOR_OPTIONS[0];

  const boardSize = 216;
  const boardPad = 32;
  const step = (boardSize - boardPad * 2) / (gridSize - 1);
  const dotX = (col: number) => boardPad + col * step;
  const dotY = (row: number) => boardPad + row * step;

  const commitSegments = (nextSegments: GridSegment[], name?: string) => {
    setUndoStack((prev) => [...prev.slice(-19), activeSlot.segments]);
    onUpdateSlot(safePageIndex, safeSlotIndex, {
      colorKey: activeSlot.colorKey,
      segments: nextSegments,
      name: name ?? (activeSlot.isCustom ? activeSlot.name : 'Custom Pattern'),
    });
  };

  const handleDotClick = (col: number, row: number) => {
    if (!anchorDot) {
      setAnchorDot([col, row]);
      return;
    }
    const [ac, ar] = anchorDot;
    if (ac === col && ar === row) {
      setAnchorDot(null);
      return;
    }
    const nextSegments = toggleSegment(activeSlot.segments, ac, ar, col, row);
    commitSegments(nextSegments);
    setAnchorDot(null);
  };

  const handleSegmentClick = (seg: GridSegment) => {
    if (anchorDot) {
      return;
    }
    const keyToRemove = segmentKey(seg);
    const nextSegments = activeSlot.segments.filter(
      (existing) => segmentKey(existing) !== keyToRemove
    );
    commitSegments(nextSegments);
  };

  const handleColorSelect = (colorKey: StrokeColorKey) => {
    onUpdateSlot(safePageIndex, safeSlotIndex, {
      colorKey,
      segments: activeSlot.segments,
      name: activeSlot.name,
    });
  };

  const handlePresetApply = (presetId: string) => {
    if (!presetId) return;
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    setUndoStack((prev) => [...prev.slice(-19), activeSlot.segments]);
    setAnchorDot(null);
    onUpdateSlot(safePageIndex, safeSlotIndex, {
      colorKey: found.colorKey,
      segments: found.segments,
      name: found.name,
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setAnchorDot(null);
    onUpdateSlot(safePageIndex, safeSlotIndex, {
      colorKey: activeSlot.colorKey,
      segments: previous,
      name: activeSlot.name,
    });
  };

  const handleClear = () => {
    if (activeSlot.segments.length === 0) return;
    setAnchorDot(null);
    commitSegments([], 'Blank Custom');
  };

  const anchorCoordLabel = anchorDot
    ? `${COL_LABELS[anchorDot[0]]}${anchorDot[1] + 1}`
    : null;

  return (
    <div className="space-y-3">
      {/* Page Selector (only shown for multi-page worksheets) */}
      {pageCount > 1 ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">Page</span>
          <div
            role="group"
            aria-label="Select worksheet page to edit"
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200/80 rounded-lg"
          >
            {Array.from({ length: pageCount }, (_, idx) => {
              const active = idx === safePageIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectPageIndex(idx)}
                  className={`min-h-[26px] px-2.5 py-0.5 rounded-md text-xs font-medium font-tabular transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  P{idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Puzzle Slot Selector Grid */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">
            Puzzle Slot
          </span>
          <span className="text-[11px] text-slate-500 font-tabular truncate">
            #{safeSlotIndex + 1} · {activeSlot.name}
          </span>
        </div>

        <div
          role="group"
          aria-label="Select puzzle slot to edit"
          className="grid grid-cols-5 gap-1.5"
        >
          {Array.from({ length: puzzlesPerPage }, (_, idx) => {
            const slot = pages[safePageIndex]?.[idx];
            const isSelected = idx === safeSlotIndex;
            return (
              <button
                key={idx}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectSlotIndex(idx)}
                className={`relative min-h-[32px] rounded-lg border text-xs font-medium font-tabular transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white'
                }`}
              >
                #{idx + 1}
                {slot?.isCustom ? (
                  <span
                    title="Customized"
                    className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-amber-300' : 'bg-slate-900'
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Dot-Grid Board */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
          <span>
            {anchorCoordLabel
              ? `From ${anchorCoordLabel} — click a dot to toggle line`
              : 'Click two dots to draw, or click a line to erase'}
          </span>
          <span className="font-mono font-tabular text-slate-400 shrink-0">
            {activeSlot.segments.length}{' '}
            {activeSlot.segments.length === 1 ? 'line' : 'lines'}
          </span>
        </div>

        <div className="flex justify-center">
          <svg
            viewBox={`0 0 ${boardSize} ${boardSize}`}
            className="w-[216px] h-[216px] bg-white rounded-lg border border-slate-200 select-none touch-manipulation"
            role="application"
            aria-label={`Interactive ${gridSize} by ${gridSize} dot grid editor for puzzle ${safeSlotIndex + 1}`}
          >
            {/* Subtle column & row coordinate indices */}
            {Array.from({ length: gridSize }, (_, idx) => (
              <g key={`coord-${idx}`}>
                <text
                  x={dotX(idx)}
                  y={14}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#94A3B8"
                  fontSize={9}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {COL_LABELS[idx]}
                </text>
                <text
                  x={12}
                  y={dotY(idx)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#94A3B8"
                  fontSize={9}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {idx + 1}
                </text>
              </g>
            ))}

            {/* Drawn Segments */}
            {activeSlot.segments.map((seg) => {
              const key = segmentKey(seg);
              return (
                <g key={key}>
                  {/* Invisible wider hit target for one-click line removal */}
                  <line
                    x1={dotX(seg[0])}
                    y1={dotY(seg[1])}
                    x2={dotX(seg[2])}
                    y2={dotY(seg[3])}
                    stroke="transparent"
                    strokeWidth={12}
                    strokeLinecap="round"
                    className={anchorDot ? 'pointer-events-none' : 'cursor-pointer'}
                    onClick={() => handleSegmentClick(seg)}
                  />
                  <line
                    x1={dotX(seg[0])}
                    y1={dotY(seg[1])}
                    x2={dotX(seg[2])}
                    y2={dotY(seg[3])}
                    stroke={strokeColor}
                    strokeWidth={3}
                    strokeLinecap="round"
                    className="pointer-events-none"
                  />
                </g>
              );
            })}

            {/* Interactive Dots */}
            {Array.from({ length: gridSize }, (_, r) =>
              Array.from({ length: gridSize }, (_, c) => {
                const isAnchor =
                  anchorDot !== null && anchorDot[0] === c && anchorDot[1] === r;
                const cx = dotX(c);
                const cy = dotY(r);
                return (
                  <g
                    key={`dot-${c}-${r}`}
                    onClick={() => handleDotClick(c, r)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`Grid dot ${COL_LABELS[c]}${r + 1}${isAnchor ? ' (selected)' : ''}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleDotClick(c, r);
                      }
                    }}
                  >
                    <circle cx={cx} cy={cy} r={14} fill="transparent" />
                    {isAnchor ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={8.5}
                        fill="#0F172A"
                        fillOpacity={0.12}
                        stroke="#0F172A"
                        strokeWidth={1.75}
                      />
                    ) : null}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isAnchor ? 4 : 3.25}
                      fill={isAnchor ? '#0F172A' : '#1E293B'}
                    />
                  </g>
                );
              })
            )}
          </svg>
        </div>

        {/* Line Color Picker */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-slate-700">Line Color</span>
            <span className="text-slate-500">
              {themeId === 'ink-saver'
                ? `${activeStrokeColorMeta.label} (prints B&W in Ink Saver)`
                : activeStrokeColorMeta.label}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Puzzle line color"
            className="flex items-center justify-between gap-1.5"
          >
            {STROKE_COLOR_OPTIONS.map((swatch) => {
              const isSelected = activeSlot.colorKey === swatch.key;
              return (
                <button
                  key={swatch.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={swatch.label}
                  title={swatch.label}
                  onClick={() => handleColorSelect(swatch.key)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'ring-2 ring-slate-900 ring-offset-2 scale-105'
                      : 'ring-1 ring-slate-900/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.swatchHex }}
                />
              );
            })}
          </div>
        </div>

        {/* Preset Loader & Quick Slot Actions */}
        <div className="space-y-2 pt-1 border-t border-slate-200/80">
          <select
            aria-label="Load preset pattern into selected slot"
            value=""
            onChange={(e) => handlePresetApply(e.target.value)}
            className="w-full min-h-[38px] px-2.5 py-1.5 text-base lg:text-xs text-slate-700 bg-white border border-slate-300 rounded-lg hover:border-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors cursor-pointer"
          >
            <option value="">Load preset into #{safeSlotIndex + 1}…</option>
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} ({preset.difficulty})
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="min-h-[32px] px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={activeSlot.segments.length === 0}
              className="min-h-[32px] px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAnchorDot(null);
                setUndoStack([]);
                onRestoreSlot(safePageIndex, safeSlotIndex);
              }}
              disabled={!activeSlot.isCustom}
              className="min-h-[32px] px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Default</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
