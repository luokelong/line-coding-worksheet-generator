import type {
  DifficultyLevel,
  GridSize,
  HostTier,
  PaperConfig,
  PuzzlesPerPage,
  ThemeId,
  ThemeOption,
} from '../types/print';
import {
  getDifficultyBadgeText,
  resolveStrokeHex,
  segmentKey,
  type ResolvedPuzzleSlot,
} from '../data/lineCodingPatterns';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Crisp black & white classroom layout with minimal ink',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#111827]', 'bg-[#64748B]'],
  },
  {
    id: 'teal-bot',
    name: 'Teal Bot',
    description: 'Vibrant teal frame, orange title badge & full-color lines',
    isPro: true,
    swatchClasses: ['bg-[#0D9488]', 'bg-[#F97316]', 'bg-[#2359A8]'],
  },
  {
    id: 'warm-classroom',
    name: 'Warm Classroom',
    description: 'Soft ivory paper with terracotta frame & warm primaries',
    isPro: true,
    swatchClasses: ['bg-[#EFE6D8]', 'bg-[#C26D43]', 'bg-[#2B5F82]'],
  },
  {
    id: 'pastel-grid',
    name: 'Pastel Grid',
    description: 'Gentle periwinkle border with indigo badge & playful lines',
    isPro: true,
    swatchClasses: ['bg-[#D7E2FB]', 'bg-[#6366F1]', 'bg-[#E062A2]'],
  },
];

interface WorksheetThemePalette {
  outerFill: string;
  cardFill: string;
  cardStroke: string;
  cardStrokeWidth: number;
  titleBadgeFill: string;
  titleBadgeStroke: string;
  titleTextFill: string;
  headingTextFill: string;
  bodyTextFill: string;
  mutedTextFill: string;
  dottedLineStroke: string;
  arrowStroke: string;
  boxFill: string;
  boxBorderStroke: string;
  dotFill: string;
  coordFill: string;
  robotBodyFill: string;
  robotAccentFill: string;
  robotScreenFill: string;
  robotStroke: string;
  difficultyBg: string;
  difficultyStroke: string;
  difficultyText: string;
}

const THEME_PALETTES: Record<ThemeId, WorksheetThemePalette> = {
  'ink-saver': {
    outerFill: '#FFFFFF',
    cardFill: '#FFFFFF',
    cardStroke: '#1F2937',
    cardStrokeWidth: 1,
    titleBadgeFill: '#FFFFFF',
    titleBadgeStroke: '#111827',
    titleTextFill: '#111827',
    headingTextFill: '#111827',
    bodyTextFill: '#1F2937',
    mutedTextFill: '#6B7280',
    dottedLineStroke: '#4B5563',
    arrowStroke: '#1F2937',
    boxFill: '#FFFFFF',
    boxBorderStroke: '#374151',
    dotFill: '#111827',
    coordFill: '#6B7280',
    robotBodyFill: '#F3F4F6',
    robotAccentFill: '#D1D5DB',
    robotScreenFill: '#FFFFFF',
    robotStroke: '#1F2937',
    difficultyBg: '#FFFFFF',
    difficultyStroke: '#4B5563',
    difficultyText: '#1F2937',
  },
  'teal-bot': {
    outerFill: '#0D9488',
    cardFill: '#FFFFFF',
    cardStroke: '#FFFFFF',
    cardStrokeWidth: 0,
    titleBadgeFill: '#F97316',
    titleBadgeStroke: '#F97316',
    titleTextFill: '#FFFFFF',
    headingTextFill: '#1E293B',
    bodyTextFill: '#1E293B',
    mutedTextFill: '#64748B',
    dottedLineStroke: '#64748B',
    arrowStroke: '#1D4ED8',
    boxFill: '#FFFFFF',
    boxBorderStroke: '#334155',
    dotFill: '#1E293B',
    coordFill: '#64748B',
    robotBodyFill: '#CBD5E1',
    robotAccentFill: '#94A3B8',
    robotScreenFill: '#A7F3D0',
    robotStroke: '#334155',
    difficultyBg: '#F0FDFA',
    difficultyStroke: '#0D9488',
    difficultyText: '#0F766E',
  },
  'warm-classroom': {
    outerFill: '#EFE6D8',
    cardFill: '#FFFDF9',
    cardStroke: '#C26D43',
    cardStrokeWidth: 1.25,
    titleBadgeFill: '#C26D43',
    titleBadgeStroke: '#C26D43',
    titleTextFill: '#FFFDF9',
    headingTextFill: '#3A2B24',
    bodyTextFill: '#47362D',
    mutedTextFill: '#7D685C',
    dottedLineStroke: '#8C7466',
    arrowStroke: '#C26D43',
    boxFill: '#FFFFFF',
    boxBorderStroke: '#6B5549',
    dotFill: '#3A2B24',
    coordFill: '#8C7466',
    robotBodyFill: '#E7DDD0',
    robotAccentFill: '#D4A373',
    robotScreenFill: '#FEF3C7',
    robotStroke: '#4A372D',
    difficultyBg: '#FAF0E6',
    difficultyStroke: '#C26D43',
    difficultyText: '#9A4E2A',
  },
  'pastel-grid': {
    outerFill: '#D7E2FB',
    cardFill: '#FFFFFF',
    cardStroke: '#93A8E8',
    cardStrokeWidth: 1.25,
    titleBadgeFill: '#6366F1',
    titleBadgeStroke: '#6366F1',
    titleTextFill: '#FFFFFF',
    headingTextFill: '#1E293B',
    bodyTextFill: '#334155',
    mutedTextFill: '#64748B',
    dottedLineStroke: '#64748B',
    arrowStroke: '#4F75E3',
    boxFill: '#FFFFFF',
    boxBorderStroke: '#475569',
    dotFill: '#1E293B',
    coordFill: '#64748B',
    robotBodyFill: '#E0E7FF',
    robotAccentFill: '#A5B4FC',
    robotScreenFill: '#FCE7F3',
    robotStroke: '#4338CA',
    difficultyBg: '#EEF2FF',
    difficultyStroke: '#818CF8',
    difficultyText: '#4338CA',
  },
};

const COL_LABELS = ['A', 'B', 'C', 'D', 'E'];
const SANS_FONT = '"Helvetica", Arial, sans-serif';
const MONO_FONT = '"Courier", monospace';

function clampText(text: string, maxChars: number): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`;
}

/** Pure vector geometric robot mascot rendered with flat SVG primitives. */
function VectorRobotBadge({
  x,
  y,
  palette,
}: {
  x: number;
  y: number;
  palette: WorksheetThemePalette;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Antenna */}
      <line
        x1={18}
        y1={2}
        x2={18}
        y2={7}
        stroke={palette.robotStroke}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
      <circle
        cx={18}
        cy={2}
        r={2}
        fill={palette.titleBadgeFill === '#FFFFFF' ? palette.robotStroke : palette.titleBadgeFill}
      />

      {/* Ears */}
      <rect
        x={5}
        y={10.5}
        width={3}
        height={6}
        rx={1}
        fill={palette.robotAccentFill}
        stroke={palette.robotStroke}
        strokeWidth={0.9}
      />
      <rect
        x={28}
        y={10.5}
        width={3}
        height={6}
        rx={1}
        fill={palette.robotAccentFill}
        stroke={palette.robotStroke}
        strokeWidth={0.9}
      />

      {/* Head */}
      <rect
        x={8}
        y={7}
        width={20}
        height={13}
        rx={3.5}
        fill={palette.robotBodyFill}
        stroke={palette.robotStroke}
        strokeWidth={1.1}
      />

      {/* Eyes */}
      <circle cx={14} cy={12.5} r={1.8} fill="#FFFFFF" stroke={palette.robotStroke} strokeWidth={0.8} />
      <circle cx={14} cy={12.5} r={0.8} fill={palette.robotStroke} />
      <circle cx={22} cy={12.5} r={1.8} fill="#FFFFFF" stroke={palette.robotStroke} strokeWidth={0.8} />
      <circle cx={22} cy={12.5} r={0.8} fill={palette.robotStroke} />

      {/* Mouth */}
      <rect
        x={14}
        y={16.2}
        width={8}
        height={2}
        rx={1}
        fill="#FFFFFF"
        stroke={palette.robotStroke}
        strokeWidth={0.7}
      />

      {/* Neck */}
      <rect
        x={15.5}
        y={20}
        width={5}
        height={2.5}
        fill={palette.robotAccentFill}
        stroke={palette.robotStroke}
        strokeWidth={0.8}
      />

      {/* Arms */}
      <line
        x1={10}
        y1={25}
        x2={4.5}
        y2={31.5}
        stroke={palette.robotStroke}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <line
        x1={26}
        y1={25}
        x2={31.5}
        y2={31.5}
        stroke={palette.robotStroke}
        strokeWidth={2.2}
        strokeLinecap="round"
      />

      {/* Torso */}
      <rect
        x={10}
        y={22.5}
        width={16}
        height={12.5}
        rx={2.5}
        fill={palette.robotBodyFill}
        stroke={palette.robotStroke}
        strokeWidth={1.1}
      />

      {/* Chest Screen */}
      <rect
        x={13}
        y={25.2}
        width={10}
        height={6.5}
        rx={1.2}
        fill={palette.robotScreenFill}
        stroke={palette.robotStroke}
        strokeWidth={0.75}
      />
      <line
        x1={15}
        y1={27.5}
        x2={21}
        y2={27.5}
        stroke={palette.robotStroke}
        strokeWidth={0.75}
        strokeLinecap="round"
      />
      <line
        x1={15}
        y1={29.7}
        x2={19.5}
        y2={29.7}
        stroke={palette.robotStroke}
        strokeWidth={0.75}
        strokeLinecap="round"
      />

      {/* Legs */}
      <rect
        x={12.5}
        y={35}
        width={3.8}
        height={5.5}
        rx={1}
        fill={palette.robotAccentFill}
        stroke={palette.robotStroke}
        strokeWidth={0.9}
      />
      <rect
        x={19.7}
        y={35}
        width={3.8}
        height={5.5}
        rx={1}
        fill={palette.robotAccentFill}
        stroke={palette.robotStroke}
        strokeWidth={0.9}
      />
    </g>
  );
}

/** Curved directional arrow centered above a left-to-right puzzle pair. */
function CopyDirectionArrow({
  centerX,
  y,
  stroke,
}: {
  centerX: number;
  y: number;
  stroke: string;
}) {
  const startX = centerX - 18;
  const endX = centerX + 18;
  const baseY = y + 8;
  const ctrlY = y - 3;

  return (
    <g>
      <path
        d={`M ${startX} ${baseY} Q ${centerX} ${ctrlY} ${endX} ${baseY - 1}`}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <path
        d={`M ${endX - 5.5} ${baseY - 4.5} L ${endX + 0.5} ${baseY - 0.8} L ${endX - 4.8} ${baseY + 3.2}`}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Renders a single square dot-grid box (either the left source pattern or the right empty box). */
function DotGridBox({
  x,
  y,
  size,
  gridSize,
  showCoordinates,
  palette,
  segments,
  strokeColor,
}: {
  x: number;
  y: number;
  size: number;
  gridSize: GridSize;
  showCoordinates: boolean;
  palette: WorksheetThemePalette;
  segments?: ResolvedPuzzleSlot['segments'];
  strokeColor?: string;
}) {
  const padLeading = showCoordinates ? 15 : 10.5;
  const padTrailing = showCoordinates ? 8.5 : 10.5;
  const innerSpan = size - padLeading - padTrailing;
  const step = innerSpan / (gridSize - 1);

  const dotX = (c: number) => x + padLeading + c * step;
  const dotY = (r: number) => y + padLeading + r * step;
  const dotRadius = gridSize === 4 ? 1.55 : 1.35;
  const lineWidth = gridSize === 4 ? 2.0 : 1.75;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={2.5}
        fill={palette.boxFill}
        stroke={palette.boxBorderStroke}
        strokeWidth={0.95}
      />

      {/* Optional A-E and 1-5 Grid Coordinates */}
      {showCoordinates ? (
        <g>
          {Array.from({ length: gridSize }, (_, idx) => (
            <g key={`c-${idx}`}>
              <text
                x={dotX(idx)}
                y={y + 7.5 + 6.2 * 0.35}
                fill={palette.coordFill}
                fontFamily={MONO_FONT}
                fontSize={6.2}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {COL_LABELS[idx]}
              </text>
              <text
                x={x + 6.8}
                y={dotY(idx) + 6.2 * 0.35}
                fill={palette.coordFill}
                fontFamily={MONO_FONT}
                fontSize={6.2}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {idx + 1}
              </text>
            </g>
          ))}
        </g>
      ) : null}

      {/* Pattern Line Segments (left template box only) */}
      {segments && strokeColor ? (
        <g>
          {segments.map((seg) => (
            <line
              key={segmentKey(seg)}
              x1={dotX(seg[0])}
              y1={dotY(seg[1])}
              x2={dotX(seg[2])}
              y2={dotY(seg[3])}
              stroke={strokeColor}
              strokeWidth={lineWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </g>
      ) : null}

      {/* Dot Matrix (drawn over line vertices so every dot remains crisp and countable) */}
      <g>
        {Array.from({ length: gridSize }, (_, r) =>
          Array.from({ length: gridSize }, (_, c) => (
            <circle
              key={`d-${c}-${r}`}
              cx={dotX(c)}
              cy={dotY(r)}
              r={dotRadius}
              fill={palette.dotFill}
            />
          ))
        )}
      </g>
    </g>
  );
}

export interface LineCodingCanvasProps {
  title: string;
  instruction: string;
  paper: PaperConfig;
  themeId: ThemeId;
  gridSize: GridSize;
  puzzlesPerPage: PuzzlesPerPage;
  difficulty: DifficultyLevel;
  showNameLine: boolean;
  showDateLine: boolean;
  showCoordinates: boolean;
  showDifficultyLabel: boolean;
  pages: ResolvedPuzzleSlot[][];
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

export function LineCodingCanvas({
  title,
  instruction,
  paper,
  themeId,
  gridSize,
  puzzlesPerPage,
  difficulty,
  showNameLine,
  showDateLine,
  showCoordinates,
  showDifficultyLabel,
  pages,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: LineCodingCanvasProps) {
  const palette = THEME_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const { widthPt, heightPt, marginPt } = paper;
  const cardX = marginPt;
  const cardY = marginPt;
  const cardW = widthPt - marginPt * 2;
  const cardH = heightPt - marginPt * 2;
  const cardRadius = themeId === 'ink-saver' ? 12 : 18;

  const contentPadX = 24;
  const contentX = cardX + contentPadX;
  const contentW = cardW - contentPadX * 2;
  const centerX = widthPt / 2;

  const displayTitle = clampText(title || 'Line Coding', 36);
  const displayInstruction = clampText(
    instruction ||
      'Code the lines on the left with their colors in the empty boxes on the right.',
    102
  );
  const difficultyText = `${gridSize}×${gridSize} · ${getDifficultyBadgeText(difficulty).replace('Level: ', '')}`;

  // Adaptive title badge sizing to prevent collision with Name/Date lines
  const hasRightFields = showNameLine || showDateLine;
  const maxBadgeW = hasRightFields ? contentW - 224 : contentW - 56;
  const titleFontSize = displayTitle.length > 22 ? 13 : displayTitle.length > 15 ? 14.5 : 16.5;
  const estimatedTitleW = displayTitle.length * (titleFontSize * 0.56) + 28;
  const titleBadgeW = Math.max(108, Math.min(maxBadgeW, estimatedTitleW));
  const titleBadgeH = 28;

  // Vertical layout math for 6, 8, or 10 puzzles per page
  const headerTopY = cardY + 20;
  const instrY = headerTopY + 58;
  const arrowRowY = instrY + 20;
  const gridTopY = arrowRowY + 18;
  const footerY = cardY + cardH - 15;
  const gridBottomY = footerY - 16;

  const rowCount = puzzlesPerPage / 2; // 3, 4, or 5 rows
  const colGap = 24;
  const pairGap = 9;
  const rowGap = rowCount === 5 ? 9 : rowCount === 4 ? 14 : 18;

  const maxPairW = (contentW - colGap) / 2;
  const maxBoxW = (maxPairW - pairGap) / 2;
  const availGridH = gridBottomY - gridTopY;
  const maxBoxH = (availGridH - rowGap * (rowCount - 1)) / rowCount;
  const boxSize = Math.floor(Math.min(maxBoxW, maxBoxH));

  const pairWidth = boxSize * 2 + pairGap;
  const totalGridW = pairWidth * 2 + colGap;
  const gridStartX = centerX - totalGridW / 2;

  const totalGridH = boxSize * rowCount + rowGap * (rowCount - 1);
  const gridStartY = gridTopY + Math.max(0, (availGridH - totalGridH) / 2);

  const leftColX = gridStartX;
  const rightColX = gridStartX + pairWidth + colGap;
  const leftArrowCenterX = leftColX + boxSize + pairGap / 2;
  const rightArrowCenterX = rightColX + boxSize + pairGap / 2;

  const pageCount = pages.length;
  const aspectClass =
    paper.id === 'a4' ? 'aspect-[595.28/841.89]' : 'aspect-[612/792]';

  // Instruction font shrinks subtly when long + difficulty badge is active
  const instrFontSize =
    showDifficultyLabel && displayInstruction.length > 64
      ? 9.2
      : displayInstruction.length > 78
        ? 9.6
        : 10.5;

  const rightFieldStartX = contentX + contentW - 166;
  const rightFieldEndX = contentX + contentW;

  return (
    <>
      {pages.map((pageSlots, pageIndex) => {
        const pageNumber = pageIndex + 1;
        return (
          <div
            key={`${paper.id}-p${pageNumber}`}
            className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
          >
            <svg
              ref={(el) => onRegisterSvg(pageIndex, el)}
              xmlns="http://www.w3.org/2000/svg"
              width={widthPt}
              height={heightPt}
              viewBox={`0 0 ${widthPt} ${heightPt}`}
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-auto block"
              role="img"
              aria-label={`${displayTitle} worksheet - Page ${pageNumber} of ${pageCount}`}
            >
              {/* Outer Theme Page Background */}
              <rect
                x={0}
                y={0}
                width={widthPt}
                height={heightPt}
                fill={palette.outerFill}
              />

              {/* Rounded White Worksheet Card inside 36pt Safe Margin */}
              <rect
                x={cardX}
                y={cardY}
                width={cardW}
                height={cardH}
                rx={cardRadius}
                fill={palette.cardFill}
                stroke={palette.cardStrokeWidth > 0 ? palette.cardStroke : 'none'}
                strokeWidth={palette.cardStrokeWidth}
              />

              {/* Header Row: Vector Robot + Title Badge + Name/Date Fields */}
              <VectorRobotBadge x={contentX} y={headerTopY} palette={palette} />

              <rect
                x={contentX + 44}
                y={headerTopY + 7}
                width={titleBadgeW}
                height={titleBadgeH}
                rx={8}
                fill={palette.titleBadgeFill}
                stroke={palette.titleBadgeStroke}
                strokeWidth={themeId === 'ink-saver' ? 1.4 : 0}
              />
              <text
                x={contentX + 44 + titleBadgeW / 2}
                y={headerTopY + 7 + titleBadgeH / 2 + titleFontSize * 0.35}
                fill={palette.titleTextFill}
                fontFamily={SANS_FONT}
                fontSize={titleFontSize}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayTitle}
              </text>

              {/* Student Name & Date Dotted Lines */}
              {showNameLine && showDateLine ? (
                <g>
                  <text
                    x={rightFieldStartX}
                    y={headerTopY + 15}
                    fill={palette.headingTextFill}
                    fontFamily={SANS_FONT}
                    fontSize={9.5}
                    fontWeight={700}
                    dominantBaseline="alphabetic"
                  >
                    Name:
                  </text>
                  <line
                    x1={rightFieldStartX + 35}
                    y1={headerTopY + 16}
                    x2={rightFieldEndX}
                    y2={headerTopY + 16}
                    stroke={palette.dottedLineStroke}
                    strokeWidth={0.9}
                    strokeDasharray="1.5 2.5"
                  />
                  <text
                    x={rightFieldStartX}
                    y={headerTopY + 34}
                    fill={palette.headingTextFill}
                    fontFamily={SANS_FONT}
                    fontSize={9.5}
                    fontWeight={700}
                    dominantBaseline="alphabetic"
                  >
                    Date:
                  </text>
                  <line
                    x1={rightFieldStartX + 31}
                    y1={headerTopY + 35}
                    x2={rightFieldEndX}
                    y2={headerTopY + 35}
                    stroke={palette.dottedLineStroke}
                    strokeWidth={0.9}
                    strokeDasharray="1.5 2.5"
                  />
                </g>
              ) : showNameLine ? (
                <g>
                  <text
                    x={rightFieldStartX}
                    y={headerTopY + 24}
                    fill={palette.headingTextFill}
                    fontFamily={SANS_FONT}
                    fontSize={10}
                    fontWeight={700}
                    dominantBaseline="alphabetic"
                  >
                    Name:
                  </text>
                  <line
                    x1={rightFieldStartX + 37}
                    y1={headerTopY + 25}
                    x2={rightFieldEndX}
                    y2={headerTopY + 25}
                    stroke={palette.dottedLineStroke}
                    strokeWidth={0.95}
                    strokeDasharray="1.5 2.5"
                  />
                </g>
              ) : showDateLine ? (
                <g>
                  <text
                    x={rightFieldStartX + 18}
                    y={headerTopY + 24}
                    fill={palette.headingTextFill}
                    fontFamily={SANS_FONT}
                    fontSize={10}
                    fontWeight={700}
                    dominantBaseline="alphabetic"
                  >
                    Date:
                  </text>
                  <line
                    x1={rightFieldStartX + 51}
                    y1={headerTopY + 25}
                    x2={rightFieldEndX}
                    y2={headerTopY + 25}
                    stroke={palette.dottedLineStroke}
                    strokeWidth={0.95}
                    strokeDasharray="1.5 2.5"
                  />
                </g>
              ) : null}

              {/* Instruction Line & Optional Difficulty Label */}
              <circle
                cx={contentX + 5}
                cy={instrY - 3.2}
                r={2.2}
                fill={palette.headingTextFill}
              />
              <text
                x={contentX + 13}
                y={instrY}
                fill={palette.bodyTextFill}
                fontFamily={SANS_FONT}
                fontSize={instrFontSize}
                fontWeight={400}
                dominantBaseline="alphabetic"
              >
                {displayInstruction}
              </text>

              {showDifficultyLabel ? (
                <g>
                  <text
                    x={contentX + contentW}
                    y={instrY}
                    fill={palette.difficultyText}
                    fontFamily={MONO_FONT}
                    fontSize={8.2}
                    fontWeight={700}
                    textAnchor="end"
                    dominantBaseline="alphabetic"
                  >
                    {difficultyText}
                  </text>
                </g>
              ) : null}

              {/* Curved Copy-Direction Arrows Above Both Columns */}
              <CopyDirectionArrow
                centerX={leftArrowCenterX}
                y={arrowRowY}
                stroke={palette.arrowStroke}
              />
              <CopyDirectionArrow
                centerX={rightArrowCenterX}
                y={arrowRowY}
                stroke={palette.arrowStroke}
              />

              {/* Paired Dot-Grid Puzzles (2 columns × 3/4/5 rows) */}
              {pageSlots.map((slot, slotIdx) => {
                const col = slotIdx % 2;
                const row = Math.floor(slotIdx / 2);
                const pairX = col === 0 ? leftColX : rightColX;
                const pairY = gridStartY + row * (boxSize + rowGap);
                const strokeHex = resolveStrokeHex(slot.colorKey, themeId);

                return (
                  <g key={`${pageNumber}-${slotIdx}`}>
                    {/* Left Source Pattern Box */}
                    <DotGridBox
                      x={pairX}
                      y={pairY}
                      size={boxSize}
                      gridSize={gridSize}
                      showCoordinates={showCoordinates}
                      palette={palette}
                      segments={slot.segments}
                      strokeColor={strokeHex}
                    />
                    {/* Right Empty Student Practice Box */}
                    <DotGridBox
                      x={pairX + boxSize + pairGap}
                      y={pairY}
                      size={boxSize}
                      gridSize={gridSize}
                      showCoordinates={showCoordinates}
                      palette={palette}
                    />
                  </g>
                );
              })}

              {/* Footer Metadata & Conditional Free-Tier Centered Watermark */}
              <text
                x={contentX}
                y={footerY}
                fill={palette.mutedTextFill}
                fontFamily={MONO_FONT}
                fontSize={7.8}
                dominantBaseline="alphabetic"
              >
                {`${gridSize}×${gridSize} Dot Grid · ${puzzlesPerPage} Puzzles`}
              </text>

              {showFreeWatermark ? (
                <text
                  x={centerX}
                  y={footerY}
                  fill="#94A3B8"
                  fontFamily={SANS_FONT}
                  fontSize={7.8}
                  fontWeight={400}
                  letterSpacing={0.4}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                >
                  PrintReadyTool.com
                </text>
              ) : null}

              <text
                x={contentX + contentW}
                y={footerY}
                fill={palette.mutedTextFill}
                fontFamily={MONO_FONT}
                fontSize={7.8}
                fontWeight={700}
                textAnchor="end"
                dominantBaseline="alphabetic"
              >
                {`Page ${pageNumber} of ${pageCount}`}
              </text>
            </svg>
          </div>
        );
      })}
    </>
  );
}
