import type {
  CustomSlotPattern,
  DifficultyLevel,
  GridSegment,
  GridSize,
  LineCodingPattern,
  PageCount,
  PuzzlesPerPage,
  StrokeColorKey,
  ThemeId,
} from '../types/print';

export interface StrokeColorOption {
  key: StrokeColorKey;
  label: string;
  swatchHex: string;
}

export const STROKE_COLOR_OPTIONS: StrokeColorOption[] = [
  { key: 'blue', label: 'Blue', swatchHex: '#2563EB' },
  { key: 'pink', label: 'Pink', swatchHex: '#DB2777' },
  { key: 'green', label: 'Green', swatchHex: '#4D9E2F' },
  { key: 'red', label: 'Red', swatchHex: '#DC2626' },
  { key: 'purple', label: 'Purple', swatchHex: '#9333EA' },
  { key: 'amber', label: 'Orange', swatchHex: '#EA8C15' },
  { key: 'teal', label: 'Teal', swatchHex: '#0D9488' },
  { key: 'charcoal', label: 'Black', swatchHex: '#1F2937' },
];

export const VALID_STROKE_COLORS = new Set<StrokeColorKey>(
  STROKE_COLOR_OPTIONS.map((item) => item.key)
);

const THEME_STROKE_PALETTES: Record<ThemeId, Record<StrokeColorKey, string>> = {
  'ink-saver': {
    blue: '#111827',
    pink: '#111827',
    green: '#111827',
    red: '#111827',
    purple: '#111827',
    amber: '#111827',
    teal: '#111827',
    charcoal: '#111827',
  },
  'teal-bot': {
    blue: '#2359A8',
    pink: '#D82E82',
    green: '#5CA628',
    red: '#D62828',
    purple: '#9333A6',
    amber: '#E89B25',
    teal: '#0E8A8A',
    charcoal: '#262626',
  },
  'warm-classroom': {
    blue: '#2B5F82',
    pink: '#C05368',
    green: '#4E8244',
    red: '#C44536',
    purple: '#7E5285',
    amber: '#D4822A',
    teal: '#2E7D78',
    charcoal: '#3A312C',
  },
  'pastel-grid': {
    blue: '#4F75E3',
    pink: '#E062A2',
    green: '#48A96A',
    red: '#E6635E',
    purple: '#8F63DB',
    amber: '#EB9B34',
    teal: '#2FA6A0',
    charcoal: '#475569',
  },
};

export function resolveStrokeHex(colorKey: StrokeColorKey, themeId: ThemeId): string {
  return THEME_STROKE_PALETTES[themeId][colorKey] ?? THEME_STROKE_PALETTES[themeId].blue;
}

/** Build segments from a polyline of [col, row] coordinates. */
function poly(points: Array<[number, number]>, close = false): GridSegment[] {
  const segs: GridSegment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const seg = normalizeSegment(
      points[i][0],
      points[i][1],
      points[i + 1][0],
      points[i + 1][1]
    );
    if (seg) segs.push(seg);
  }
  if (close && points.length > 2) {
    const seg = normalizeSegment(
      points[points.length - 1][0],
      points[points.length - 1][1],
      points[0][0],
      points[0][1]
    );
    if (seg) segs.push(seg);
  }
  return dedupeSegments(segs);
}

/** Canonical segment ordering so [a,b] and [b,a] compare identically. */
export function normalizeSegment(
  c1: number,
  r1: number,
  c2: number,
  r2: number
): GridSegment | null {
  if (c1 === c2 && r1 === r2) {
    return null;
  }
  if (c1 < c2 || (c1 === c2 && r1 < r2)) {
    return [c1, r1, c2, r2];
  }
  return [c2, r2, c1, r1];
}

export function segmentKey(seg: GridSegment): string {
  return `${seg[0]},${seg[1]}-${seg[2]},${seg[3]}`;
}

export function dedupeSegments(segments: GridSegment[]): GridSegment[] {
  const seen = new Set<string>();
  const result: GridSegment[] = [];
  for (const raw of segments) {
    const norm = normalizeSegment(raw[0], raw[1], raw[2], raw[3]);
    if (!norm) continue;
    const key = segmentKey(norm);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(norm);
    }
  }
  return result;
}

export function toggleSegment(
  segments: GridSegment[],
  c1: number,
  r1: number,
  c2: number,
  r2: number
): GridSegment[] {
  const norm = normalizeSegment(c1, r1, c2, r2);
  if (!norm) return segments;
  const targetKey = segmentKey(norm);
  const exists = segments.some((s) => segmentKey(s) === targetKey);
  if (exists) {
    return segments.filter((s) => segmentKey(s) !== targetKey);
  }
  return [...segments, norm];
}

export function makeSlotKey(
  gridSize: GridSize,
  pageIndex: number,
  slotIndex: number
): string {
  return `g${gridSize}:p${pageIndex}:s${slotIndex}`;
}

/**
 * Curated 5x5 dot-grid patterns.
 * The first 10 entries reproduce the exact 10 classic worksheet layouts in row-major pair order
 * (even index = left column, odd index = right column).
 */
export const PATTERNS_5X5: LineCodingPattern[] = [
  // Row 1 Left — Classic Plus / Cross (Blue)
  {
    id: 'c5-plus-cross',
    name: 'Plus Cross',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'blue',
    segments: poly(
      [
        [1, 0],
        [3, 0],
        [3, 1],
        [4, 1],
        [4, 3],
        [3, 3],
        [3, 4],
        [1, 4],
        [1, 3],
        [0, 3],
        [0, 1],
        [1, 1],
      ],
      true
    ),
  },
  // Row 1 Right — Classic Origami Dragonfly (Green)
  {
    id: 'c5-dragonfly',
    name: 'Origami Butterfly',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'green',
    segments: dedupeSegments([
      ...poly(
        [
          [0, 2],
          [2, 0],
          [2, 2],
        ],
        true
      ),
      ...poly(
        [
          [2, 2],
          [4, 2],
          [2, 4],
        ],
        true
      ),
      [1, 3, 3, 1],
      [3, 1, 3, 0],
      [3, 1, 4, 1],
    ]),
  },
  // Row 2 Left — Classic Pinwheel (Pink)
  {
    id: 'c5-pinwheel',
    name: 'Pinwheel',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'pink',
    segments: dedupeSegments([
      ...poly([[0, 0], [2, 0], [2, 2]], true),
      ...poly([[4, 0], [4, 2], [2, 2]], true),
      ...poly([[4, 4], [2, 4], [2, 2]], true),
      ...poly([[0, 4], [0, 2], [2, 2]], true),
    ]),
  },
  // Row 2 Right — Classic House with Chimney (Purple)
  {
    id: 'c5-house',
    name: 'House & Chimney',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'purple',
    segments: dedupeSegments([
      ...poly([[0, 2], [2, 0], [4, 2]]),
      ...poly([[3, 1], [3, 0], [4, 0], [4, 2]]),
      ...poly([[0, 2], [4, 2], [4, 4], [0, 4]], true),
      ...poly([[1, 4], [1, 3], [3, 3], [3, 4]]),
      [2, 3, 2, 4],
    ]),
  },
  // Row 3 Left — Classic Nested Squares (Green)
  {
    id: 'c5-nested-squares',
    name: 'Nested Squares',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'green',
    segments: dedupeSegments([
      ...poly([[0, 0], [4, 0], [4, 4], [0, 4]], true),
      ...poly([[1, 1], [3, 1], [3, 3], [1, 3]], true),
    ]),
  },
  // Row 3 Right — Classic Smiley Face (Blue)
  {
    id: 'c5-smiley',
    name: 'Robot Smile',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[0, 0], [1, 0], [1, 1], [0, 1]], true),
      ...poly([[3, 0], [4, 0], [4, 1], [3, 1]], true),
      ...poly([[1, 2], [3, 2], [2, 3]], true),
      ...poly([[0, 3], [1, 4], [3, 4], [4, 3]]),
    ]),
  },
  // Row 4 Left — Classic Bowtie Lamp (Red)
  {
    id: 'c5-bowtie-lamp',
    name: 'Bowtie Stand',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'red',
    segments: dedupeSegments([
      ...poly([[1, 0], [2, 1], [3, 0], [3, 1], [1, 1]], true),
      ...poly([[2, 1], [1, 2], [3, 2]], true),
      [2, 2, 2, 3],
      ...poly([[1, 3], [3, 3], [3, 4], [1, 4]], true),
    ]),
  },
  // Row 4 Right — Classic Octagon (Amber)
  {
    id: 'c5-octagon',
    name: 'Octagon',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'amber',
    segments: poly(
      [
        [1, 0],
        [3, 0],
        [4, 1],
        [4, 3],
        [3, 4],
        [1, 4],
        [0, 3],
        [0, 1],
      ],
      true
    ),
  },
  // Row 5 Left — Classic Six Right Triangles (Charcoal)
  {
    id: 'c5-six-triangles',
    name: 'Six Triangles',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'charcoal',
    segments: dedupeSegments([
      ...poly([[0, 1], [1, 0], [1, 1]], true),
      ...poly([[3, 1], [4, 0], [4, 1]], true),
      ...poly([[1, 2], [2, 1], [2, 2]], true),
      ...poly([[2, 3], [3, 2], [3, 3]], true),
      ...poly([[0, 4], [1, 3], [1, 4]], true),
      ...poly([[3, 4], [4, 3], [4, 4]], true),
    ]),
  },
  // Row 5 Right — Classic Pine Tree Chevrons (Green)
  {
    id: 'c5-pine-tree',
    name: 'Pine Chevrons',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'green',
    segments: dedupeSegments([
      [0, 0, 4, 0],
      [0, 0, 0, 2],
      [4, 0, 4, 2],
      ...poly([[0, 2], [2, 0], [4, 2]]),
      ...poly([[0, 3], [2, 1], [4, 3]], true),
      ...poly([[1, 4], [2, 3], [3, 4]], true),
    ]),
  },

  // --- Additional Starter 5x5 Patterns ---
  {
    id: 's5-diamond',
    name: 'Big Diamond',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'teal',
    segments: dedupeSegments([
      ...poly([[2, 0], [4, 2], [2, 4], [0, 2]], true),
      [2, 0, 2, 4],
      [0, 2, 4, 2],
    ]),
  },
  {
    id: 's5-envelope',
    name: 'Envelope',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[0, 1], [4, 1], [4, 4], [0, 4]], true),
      ...poly([[0, 1], [2, 3], [4, 1]]),
    ]),
  },
  {
    id: 's5-arrow-right',
    name: 'Right Arrow',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'red',
    segments: poly(
      [
        [0, 1],
        [2, 1],
        [2, 0],
        [4, 2],
        [2, 4],
        [2, 3],
        [0, 3],
      ],
      true
    ),
  },
  {
    id: 's5-crown',
    name: 'Royal Crown',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'amber',
    segments: poly(
      [
        [0, 3],
        [0, 1],
        [1, 2],
        [2, 0],
        [3, 2],
        [4, 1],
        [4, 3],
      ],
      true
    ),
  },
  {
    id: 's5-hourglass',
    name: 'Hourglass',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'purple',
    segments: poly(
      [
        [0, 0],
        [4, 0],
        [0, 4],
        [4, 4],
      ],
      true
    ),
  },
  {
    id: 's5-sailboat',
    name: 'Sailboat',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[2, 0], [2, 3], [4, 3]], true),
      ...poly([[2, 1], [0, 3], [2, 3]]),
      ...poly([[0, 3], [4, 3], [3, 4], [1, 4]], true),
    ]),
  },
  {
    id: 's5-stairs',
    name: 'Stepping Stairs',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'green',
    segments: poly(
      [
        [0, 4],
        [0, 3],
        [1, 3],
        [1, 2],
        [2, 2],
        [2, 1],
        [3, 1],
        [3, 0],
        [4, 0],
        [4, 4],
      ],
      true
    ),
  },
  {
    id: 's5-heart',
    name: 'Geometric Heart',
    gridSize: 5,
    difficulty: 'starter',
    colorKey: 'pink',
    segments: poly(
      [
        [2, 4],
        [0, 2],
        [0, 1],
        [1, 0],
        [2, 1],
        [3, 0],
        [4, 1],
        [4, 2],
      ],
      true
    ),
  },

  // --- Additional Standard 5x5 Patterns ---
  {
    id: 'm5-rocket',
    name: 'Space Rocket',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'red',
    segments: dedupeSegments([
      ...poly([[2, 0], [3, 1], [3, 3], [1, 3], [1, 1]], true),
      ...poly([[1, 2], [0, 3], [0, 4], [1, 3]]),
      ...poly([[3, 2], [4, 3], [4, 4], [3, 3]]),
      [1, 3, 2, 4],
      [3, 3, 2, 4],
    ]),
  },
  {
    id: 'm5-fish',
    name: 'Swim Fish',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'teal',
    segments: dedupeSegments([
      ...poly([[0, 2], [2, 0], [3, 2], [2, 4]], true),
      ...poly([[3, 2], [4, 1], [4, 3]], true),
      [1, 2, 2, 1],
    ]),
  },
  {
    id: 'm5-castle',
    name: 'Castle Wall',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'purple',
    segments: dedupeSegments([
      ...poly([
        [0, 4],
        [0, 1],
        [1, 1],
        [1, 2],
        [2, 2],
        [2, 1],
        [3, 1],
        [3, 2],
        [4, 2],
        [4, 4],
      ], true),
      ...poly([[1, 4], [1, 3], [3, 3], [3, 4]]),
    ]),
  },
  {
    id: 'm5-kite',
    name: 'Tail Kite',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'amber',
    segments: dedupeSegments([
      ...poly([[2, 0], [4, 1], [2, 3], [0, 1]], true),
      [2, 0, 2, 3],
      [0, 1, 4, 1],
      ...poly([[2, 3], [3, 4], [4, 4]]),
    ]),
  },
  {
    id: 'm5-twin-peaks',
    name: 'Twin Mountains',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'charcoal',
    segments: dedupeSegments([
      ...poly([[0, 4], [1, 1], [2, 3], [3, 0], [4, 4]], true),
      [0, 3, 1, 2],
      [2, 2, 4, 2],
    ]),
  },
  {
    id: 'm5-shield',
    name: 'Crest Shield',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[0, 0], [4, 0], [4, 2], [2, 4], [0, 2]], true),
      [2, 0, 2, 4],
      [0, 2, 4, 2],
    ]),
  },
  {
    id: 'm5-lantern',
    name: 'Paper Lantern',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'pink',
    segments: dedupeSegments([
      [1, 0, 3, 0],
      ...poly([[1, 0], [0, 2], [1, 4], [3, 4], [4, 2], [3, 0]]),
      [1, 0, 1, 4],
      [3, 0, 3, 4],
      [0, 2, 4, 2],
    ]),
  },
  {
    id: 'm5-tent',
    name: 'Camp Tent',
    gridSize: 5,
    difficulty: 'standard',
    colorKey: 'green',
    segments: dedupeSegments([
      ...poly([[0, 4], [2, 0], [4, 4]], true),
      ...poly([[1, 4], [2, 2], [3, 4]]),
      [2, 0, 2, 2],
    ]),
  },

  // --- Additional Challenge 5x5 Patterns ---
  {
    id: 'h5-star-prism',
    name: 'Star Prism',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'purple',
    segments: dedupeSegments([
      ...poly([[2, 0], [3, 1], [4, 2], [3, 3], [2, 4], [1, 3], [0, 2], [1, 1]], true),
      ...poly([[1, 1], [3, 1], [3, 3], [1, 3]], true),
      [1, 1, 3, 3],
      [3, 1, 1, 3],
    ]),
  },
  {
    id: 'h5-spiral',
    name: 'Square Spiral',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'teal',
    segments: poly([
      [0, 4],
      [0, 0],
      [4, 0],
      [4, 4],
      [1, 4],
      [1, 1],
      [3, 1],
      [3, 3],
      [2, 3],
      [2, 2],
    ]),
  },
  {
    id: 'h5-crystal',
    name: 'Crystal Lattice',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[0, 0], [4, 0], [4, 4], [0, 4]], true),
      ...poly([[2, 0], [4, 2], [2, 4], [0, 2]], true),
      ...poly([[1, 1], [3, 1], [3, 3], [1, 3]], true),
    ]),
  },
  {
    id: 'h5-windmill',
    name: 'X-Blades',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'red',
    segments: dedupeSegments([
      ...poly([[0, 0], [2, 1], [4, 0], [3, 2], [4, 4], [2, 3], [0, 4], [1, 2]], true),
      [1, 2, 3, 2],
      [2, 1, 2, 3],
    ]),
  },
  {
    id: 'h5-origami-bird',
    name: 'Origami Crane',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'amber',
    segments: dedupeSegments([
      ...poly([[0, 1], [1, 0], [2, 2], [4, 0], [3, 3], [1, 3]], true),
      [1, 3, 2, 2],
      [2, 2, 3, 3],
      ...poly([[1, 3], [0, 4], [2, 4], [3, 3]]),
    ]),
  },
  {
    id: 'h5-gemstone',
    name: 'Cut Gemstone',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'pink',
    segments: dedupeSegments([
      ...poly([[1, 0], [3, 0], [4, 1], [2, 4], [0, 1]], true),
      [0, 1, 4, 1],
      ...poly([[1, 0], [1, 1], [2, 4], [3, 1], [3, 0]]),
      [1, 1, 2, 0],
      [2, 0, 3, 1],
    ]),
  },
  {
    id: 'h5-maze-zig',
    name: 'Circuit Trace',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'charcoal',
    segments: dedupeSegments([
      ...poly([[0, 0], [2, 0], [2, 2], [4, 2], [4, 4]]),
      ...poly([[0, 2], [1, 2], [1, 4], [3, 4], [3, 3]]),
      ...poly([[3, 0], [4, 0], [4, 1], [3, 1]]),
    ]),
  },
  {
    id: 'h5-snowflake',
    name: 'Pixel Star',
    gridSize: 5,
    difficulty: 'challenge',
    colorKey: 'blue',
    segments: dedupeSegments([
      [2, 0, 2, 4],
      [0, 2, 4, 2],
      [1, 1, 3, 3],
      [3, 1, 1, 3],
      [1, 0, 2, 1],
      [3, 0, 2, 1],
      [1, 4, 2, 3],
      [3, 4, 2, 3],
    ]),
  },
];

/**
 * Curated 4x4 dot-grid patterns (coordinates 0..3) crafted specifically for younger learners.
 */
export const PATTERNS_4X4: LineCodingPattern[] = [
  {
    id: 'c4-square-frame',
    name: 'Nested Box',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'green',
    segments: dedupeSegments([
      ...poly([[0, 0], [3, 0], [3, 3], [0, 3]], true),
      ...poly([[1, 1], [2, 1], [2, 2], [1, 2]], true),
    ]),
  },
  {
    id: 'c4-house',
    name: 'Cozy House',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'purple',
    segments: dedupeSegments([
      ...poly([[0, 1], [1, 0], [2, 0], [3, 1]], false),
      ...poly([[0, 1], [3, 1], [3, 3], [0, 3]], true),
      ...poly([[1, 3], [1, 2], [2, 2], [2, 3]]),
    ]),
  },
  {
    id: 'c4-hourglass',
    name: 'Hourglass',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'pink',
    segments: poly([[0, 0], [3, 0], [0, 3], [3, 3]], true),
  },
  {
    id: 'c4-octagon',
    name: 'Octagon',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'amber',
    segments: poly(
      [
        [1, 0],
        [2, 0],
        [3, 1],
        [3, 2],
        [2, 3],
        [1, 3],
        [0, 2],
        [0, 1],
      ],
      true
    ),
  },
  {
    id: 'c4-smiley',
    name: 'Happy Face',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'blue',
    segments: dedupeSegments([
      [0, 0, 1, 0],
      [2, 0, 3, 0],
      [0, 0, 0, 1],
      [3, 0, 3, 1],
      ...poly([[0, 2], [1, 3], [2, 3], [3, 2]]),
    ]),
  },
  {
    id: 'c4-stairs',
    name: 'Mini Stairs',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'red',
    segments: poly(
      [
        [0, 3],
        [0, 2],
        [1, 2],
        [1, 1],
        [2, 1],
        [2, 0],
        [3, 0],
        [3, 3],
      ],
      true
    ),
  },
  {
    id: 'c4-zigzag',
    name: 'Lightning Zig',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'teal',
    segments: poly([
      [0, 0],
      [3, 0],
      [0, 2],
      [3, 2],
      [1, 3],
    ]),
  },
  {
    id: 'c4-envelope',
    name: 'Letter Card',
    gridSize: 4,
    difficulty: 'starter',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[0, 0], [3, 0], [3, 3], [0, 3]], true),
      ...poly([[0, 0], [1, 2], [2, 2], [3, 0]]),
    ]),
  },
  {
    id: 'c4-triangles',
    name: 'Four Triangles',
    gridSize: 4,
    difficulty: 'standard',
    colorKey: 'charcoal',
    segments: dedupeSegments([
      ...poly([[0, 1], [1, 0], [1, 1]], true),
      ...poly([[2, 1], [3, 0], [3, 1]], true),
      ...poly([[0, 3], [1, 2], [1, 3]], true),
      ...poly([[2, 3], [3, 2], [3, 3]], true),
    ]),
  },
  {
    id: 'c4-sailboat',
    name: 'Little Boat',
    gridSize: 4,
    difficulty: 'standard',
    colorKey: 'green',
    segments: dedupeSegments([
      ...poly([[1, 0], [1, 2], [3, 2]], true),
      ...poly([[0, 2], [3, 2], [2, 3], [1, 3]], true),
    ]),
  },
  {
    id: 'c4-bowtie',
    name: 'Bowtie',
    gridSize: 4,
    difficulty: 'standard',
    colorKey: 'pink',
    segments: dedupeSegments([
      ...poly([[0, 0], [0, 3], [3, 0], [3, 3]], true),
      [0, 0, 1, 0],
      [2, 3, 3, 3],
    ]),
  },
  {
    id: 'c4-flag',
    name: 'Pennant Flag',
    gridSize: 4,
    difficulty: 'standard',
    colorKey: 'red',
    segments: dedupeSegments([
      [0, 0, 0, 3],
      ...poly([[0, 0], [3, 1], [0, 2]]),
      [0, 3, 2, 3],
    ]),
  },
  {
    id: 'c4-crown',
    name: 'Mini Crown',
    gridSize: 4,
    difficulty: 'standard',
    colorKey: 'amber',
    segments: poly([[0, 3], [0, 1], [1, 2], [2, 0], [3, 2], [3, 3]], true),
  },
  {
    id: 'c4-window',
    name: 'Window Pane',
    gridSize: 4,
    difficulty: 'standard',
    colorKey: 'teal',
    segments: dedupeSegments([
      ...poly([[0, 0], [3, 0], [3, 3], [0, 3]], true),
      [1, 0, 1, 3],
      [2, 0, 2, 3],
      [0, 1, 3, 1],
      [0, 2, 3, 2],
    ]),
  },
  {
    id: 'c4-spiral',
    name: 'Mini Spiral',
    gridSize: 4,
    difficulty: 'challenge',
    colorKey: 'purple',
    segments: poly([
      [0, 3],
      [0, 0],
      [3, 0],
      [3, 3],
      [1, 3],
      [1, 1],
      [2, 1],
      [2, 2],
    ]),
  },
  {
    id: 'c4-fish',
    name: 'Tiny Fish',
    gridSize: 4,
    difficulty: 'challenge',
    colorKey: 'blue',
    segments: dedupeSegments([
      ...poly([[0, 1], [1, 0], [2, 1], [1, 2]], true),
      ...poly([[2, 1], [3, 0], [3, 2]], true),
      [1, 2, 2, 3],
    ]),
  },
  {
    id: 'c4-shield',
    name: 'Mini Shield',
    gridSize: 4,
    difficulty: 'challenge',
    colorKey: 'red',
    segments: dedupeSegments([
      ...poly([[0, 0], [3, 0], [3, 2], [2, 3], [1, 3], [0, 2]], true),
      [1, 0, 1, 3],
      [2, 0, 2, 3],
      [0, 1, 3, 1],
    ]),
  },
  {
    id: 'c4-prism',
    name: 'Diagonal Gem',
    gridSize: 4,
    difficulty: 'challenge',
    colorKey: 'green',
    segments: dedupeSegments([
      ...poly([[1, 0], [3, 1], [2, 3], [0, 2]], true),
      [1, 0, 2, 3],
      [0, 2, 3, 1],
    ]),
  },
  {
    id: 'c4-circuit',
    name: 'Path Code',
    gridSize: 4,
    difficulty: 'challenge',
    colorKey: 'charcoal',
    segments: dedupeSegments([
      ...poly([[0, 0], [2, 0], [2, 2], [3, 2], [3, 3]]),
      ...poly([[0, 1], [1, 1], [1, 3], [2, 3]]),
    ]),
  },
  {
    id: 'c4-arrow',
    name: 'Corner Arrow',
    gridSize: 4,
    difficulty: 'challenge',
    colorKey: 'amber',
    segments: dedupeSegments([
      ...poly([[0, 3], [3, 0]]),
      ...poly([[1, 0], [3, 0], [3, 2]]),
      ...poly([[0, 1], [0, 3], [2, 3]]),
    ]),
  },
];

export function getPresetLibrary(gridSize: GridSize): LineCodingPattern[] {
  return gridSize === 4 ? PATTERNS_4X4 : PATTERNS_5X5;
}

/** Deterministic PRNG (mulberry32) so page sets stay stable until user shuffles. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function transformSegments(
  segments: GridSegment[],
  gridSize: GridSize,
  variant: number
): GridSegment[] {
  const max = gridSize - 1;
  const mapPoint = (c: number, r: number): [number, number] => {
    switch (variant % 4) {
      case 1:
        // Rotate 90 deg CW
        return [max - r, c];
      case 2:
        // Horizontal mirror
        return [max - c, r];
      case 3:
        // Rotate 270 deg CW
        return [r, max - c];
      default:
        return [c, r];
    }
  };

  return dedupeSegments(
    segments.map(([c1, r1, c2, r2]) => {
      const [nc1, nr1] = mapPoint(c1, r1);
      const [nc2, nr2] = mapPoint(c2, r2);
      return [nc1, nr1, nc2, nr2];
    })
  );
}

const ROTATION_COLORS: StrokeColorKey[] = [
  'blue',
  'green',
  'pink',
  'purple',
  'red',
  'amber',
  'teal',
  'charcoal',
];

export interface ResolvedPuzzleSlot {
  id: string;
  name: string;
  colorKey: StrokeColorKey;
  segments: GridSegment[];
  isCustom: boolean;
}

/**
 * Resolve all generated pages and slots deterministically from form configuration
 * plus sparse user-edited custom overrides.
 */
export function resolveWorksheetPages(params: {
  gridSize: GridSize;
  difficulty: DifficultyLevel;
  puzzlesPerPage: PuzzlesPerPage;
  pageCount: PageCount;
  shuffleSeed: number;
  customSlots: Record<string, CustomSlotPattern>;
}): ResolvedPuzzleSlot[][] {
  const {
    gridSize,
    difficulty,
    puzzlesPerPage,
    pageCount,
    shuffleSeed,
    customSlots,
  } = params;

  const library = getPresetLibrary(gridSize);
  let pool: LineCodingPattern[];

  if (difficulty === 'classic' || difficulty === 'mixed') {
    pool = [...library];
  } else {
    const filtered = library.filter((p) => p.difficulty === difficulty);
    const remainder = library.filter((p) => p.difficulty !== difficulty);
    pool = filtered.length > 0 ? [...filtered, ...remainder] : [...library];
  }

  const totalSlots = pageCount * puzzlesPerPage;
  const sequence: LineCodingPattern[] = [];

  if (difficulty === 'classic' && shuffleSeed === 0) {
    // Preserve exact curated order (classic 10 reference shapes on Page 1)
    for (let i = 0; i < totalSlots; i++) {
      const base = pool[i % pool.length];
      const cycle = Math.floor(i / pool.length);
      if (cycle === 0) {
        sequence.push(base);
      } else {
        sequence.push({
          ...base,
          id: `${base.id}-v${cycle}`,
          colorKey: ROTATION_COLORS[(i + cycle * 3) % ROTATION_COLORS.length],
          segments: transformSegments(base.segments, gridSize, cycle),
        });
      }
    }
  } else {
    const rand = mulberry32(
      (shuffleSeed + 1) * 7919 + gridSize * 131 + difficulty.length * 37
    );
    const primaryCount =
      difficulty === 'classic' || difficulty === 'mixed'
        ? pool.length
        : Math.max(
            1,
            library.filter((p) => p.difficulty === difficulty).length
          );

    const primary = pool.slice(0, primaryCount);
    const secondary = pool.slice(primaryCount);

    const shuffleArray = <T,>(items: T[]): T[] => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const ordered = [...shuffleArray(primary), ...shuffleArray(secondary)];

    for (let i = 0; i < totalSlots; i++) {
      const base = ordered[i % ordered.length];
      const cycle = Math.floor(i / ordered.length);
      const variant = cycle === 0 ? 0 : ((cycle + Math.floor(rand() * 3)) % 3) + 1;
      sequence.push({
        ...base,
        id: `${base.id}-s${shuffleSeed}-i${i}`,
        colorKey:
          cycle === 0
            ? base.colorKey
            : ROTATION_COLORS[(i + shuffleSeed + cycle * 2) % ROTATION_COLORS.length],
        segments:
          variant === 0
            ? base.segments
            : transformSegments(base.segments, gridSize, variant),
      });
    }
  }

  const pages: ResolvedPuzzleSlot[][] = [];
  for (let p = 0; p < pageCount; p++) {
    const pageSlots: ResolvedPuzzleSlot[] = [];
    for (let s = 0; s < puzzlesPerPage; s++) {
      const base = sequence[p * puzzlesPerPage + s];
      const key = makeSlotKey(gridSize, p, s);
      const override = customSlots[key];
      if (override) {
        pageSlots.push({
          id: `${base.id}-custom`,
          name: override.name || 'Custom Pattern',
          colorKey: override.colorKey,
          segments: override.segments,
          isCustom: true,
        });
      } else {
        pageSlots.push({
          id: base.id,
          name: base.name,
          colorKey: base.colorKey,
          segments: base.segments,
          isCustom: false,
        });
      }
    }
    pages.push(pageSlots);
  }

  return pages;
}

export function getDifficultyBadgeText(difficulty: DifficultyLevel): string {
  switch (difficulty) {
    case 'starter':
      return 'Level: Starter';
    case 'standard':
      return 'Level: Standard';
    case 'challenge':
      return 'Level: Challenge';
    case 'mixed':
      return 'Level: Mixed';
    default:
      return 'Level: Classic Set';
  }
}
