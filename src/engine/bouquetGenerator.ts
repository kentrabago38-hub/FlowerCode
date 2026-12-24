/**
 * Procedural Wildflower Bouquet Generator (100% Programming Characters)
 *
 * Constructs an entire multi-layered bouquet of wildflowers strictly from
 * individually positioned ASCII/programming characters:
 *   - Sunflowers (Fibonacci golden-angle spiral seeds + dual-layer ray petals)
 *   - Daisies (stippled golden core + crisp white/periwinkle tapered petals)
 *   - Tulips (sculpted curved cup petals in rose, coral, and lilac)
 *   - Lavender spikes (arched stems with delicate clustered floret characters)
 *   - Poppies (ruffled overlapping scarlet/coral paper petals + dark plum center)
 *   - Baby's Breath (forked airy sprays with twinkling white/blush characters)
 *   - Wildflower accents (periwinkle cosmos & warm buttercups)
 *   - Eucalyptus & fern foliage + tied woven ribbon bow
 *
 * All coordinates live in a normalized logical space centered at (0, 0),
 * with the bouquet ribbon tie-point at (0, 128).
 */

export type FlowerKind =
  | 'sunflower'
  | 'daisy'
  | 'tulip'
  | 'lavender'
  | 'poppy'
  | 'babysbreath'
  | 'wildflower';

export type CharKind = 'stem' | 'leaf' | 'petal' | 'core' | 'floret' | 'ribbon';

export interface CodeChar {
  x: number;
  y: number;
  cx: number;
  cy: number;
  char: string;
  color: string;
  brightColor: string;
  size: number;
  layer: number;
  kind: CharKind;
  flowerId: string;
  revealOrder: number;
  shimmerPhase: number;
  swayFactor: number;
  radialX: number;
  radialY: number;
  angle: number;
  bold?: boolean;
}

export interface FlowerMeta {
  id: string;
  kind: FlowerKind;
  name: string;
  meaning: string;
  cx: number;
  cy: number;
  hitRadius: number;
  glowColor: string;
  bloomOrder: number;
}

export interface BouquetData {
  chars: CodeChar[];
  flowers: FlowerMeta[];
  tiePoint: { x: number; y: number };
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

// Deterministic seeded PRNG so the bouquet is always balanced and sculpted
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function quadBezier(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): { x: number; y: number; tx: number; ty: number } {
  const mt = 1 - t;
  const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
  const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
  const tx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
  const ty = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
  return { x, y, tx, ty };
}

function mixHex(a: string, b: string, t: number): string {
  const ct = clamp(t, 0, 1);
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 255;
  const ag = (ah >> 8) & 255;
  const ab = ah & 255;
  const br = (bh >> 16) & 255;
  const bg = (bh >> 8) & 255;
  const bb = bh & 255;
  const rr = Math.round(ar + (br - ar) * ct);
  const rg = Math.round(ag + (bg - ag) * ct);
  const rb = Math.round(ab + (bb - ab) * ct);
  return `rgb(${rr}, ${rg}, ${rb})`;
}

function brightenRgb(hex: string, amount = 0.35): string {
  return mixHex(hex, '#ffffff', amount);
}

const TIE_X = 0;
const TIE_Y = 128;

export function generateBouquet(seed = 202605): BouquetData {
  const rng = createRng(seed);
  const chars: CodeChar[] = [];
  const flowers: FlowerMeta[] = [];

  const swayForY = (y: number) => clamp((TIE_Y - y) / 360, 0, 1.15);

  const pushChar = (c: Omit<CodeChar, 'shimmerPhase' | 'swayFactor'> & { swayFactor?: number }) => {
    chars.push({
      ...c,
      shimmerPhase: rng() * Math.PI * 2,
      swayFactor: c.swayFactor ?? swayForY(c.y),
    });
  };

  /**
   * Draws a graceful curved stem made of connected programming characters
   * running from below the tie point up to a flower head.
   */
  const addStem = (
    endX: number,
    endY: number,
    bendX: number,
    flowerId: string,
    bottomOffsetX: number,
    bottomY = 268,
    palette: [string, string] = ['#1f5f46', '#4ead7a'],
    thickness = 1
  ) => {
    // Lower handle portion (below ribbon tie)
    const lowerSteps = 22;
    for (let i = 0; i <= lowerSteps; i++) {
      const t = i / lowerSteps;
      const sx = lerp(TIE_X + bottomOffsetX * 0.25, TIE_X + bottomOffsetX, t);
      const sy = lerp(TIE_Y, bottomY + rng() * 14, t);
      const slope = (TIE_X + bottomOffsetX - (TIE_X + bottomOffsetX * 0.25)) / (bottomY - TIE_Y);
      const ch = slope > 0.16 ? '\\' : slope < -0.16 ? '/' : i % 3 === 0 ? ':' : '|';
      const col = mixHex(palette[0], palette[1], 0.35 + (1 - t) * 0.3);
      pushChar({
        x: sx,
        y: sy,
        cx: TIE_X,
        cy: TIE_Y,
        char: ch,
        color: col,
        brightColor: brightenRgb(palette[1], 0.25),
        size: 9.2,
        layer: 0,
        kind: 'stem',
        flowerId,
        revealOrder: clamp((1 - t) * 0.25, 0, 1),
        radialX: 0,
        radialY: 1,
        angle: 0,
        swayFactor: t * 0.08,
      });
    }

    // Upper arching stem (tie point -> flower base)
    const ctrlX = (TIE_X + endX) * 0.5 + bendX;
    const ctrlY = (TIE_Y + endY) * 0.52;
    const dist = Math.hypot(endX - TIE_X, endY - TIE_Y);
    const steps = Math.max(18, Math.floor(dist / 5.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pt = quadBezier(TIE_X + bottomOffsetX * 0.18, TIE_Y, ctrlX, ctrlY, endX, endY, t);
      const angle = Math.atan2(pt.ty, pt.tx);
      const ch =
        Math.abs(pt.tx) < Math.abs(pt.ty) * 0.28
          ? i % 4 === 0
            ? ':'
            : '|'
          : pt.tx * pt.ty < 0
          ? '/'
          : '\\';
      const col = mixHex(palette[0], palette[1], 0.28 + t * 0.65);

      for (let w = 0; w < thickness; w++) {
        const offset = w === 0 ? 0 : (w % 2 === 1 ? -2.8 : 2.8);
        pushChar({
          x: pt.x + offset,
          y: pt.y,
          cx: endX,
          cy: endY,
          char: w === 0 ? ch : t > 0.2 ? ':' : '.',
          color: w === 0 ? col : mixHex('#184836', palette[1], 0.3 + t * 0.4),
          brightColor: brightenRgb(palette[1], 0.32),
          size: w === 0 ? 9.6 : 8.2,
          layer: 1,
          kind: 'stem',
          flowerId,
          revealOrder: clamp(0.18 + t * 0.78, 0, 1),
          radialX: 0,
          radialY: 0,
          angle: angle + Math.PI / 2,
        });
      }
    }
  };

  /**
   * Draws a sculpted curved botanical leaf filled with angled green characters.
   */
  const addLeaf = (
    ox: number,
    oy: number,
    angle: number,
    length: number,
    width: number,
    curve: number,
    darkCol: string,
    lightCol: string,
    revealBase: number,
    layer = 1
  ) => {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const perpX = -dirY;
    const perpY = dirX;
    const rows = Math.max(8, Math.floor(length / 5.4));

    for (let r = 1; r <= rows; r++) {
      const t = r / rows;
      const spineCurve = Math.sin(t * Math.PI) * curve;
      const sx = ox + dirX * length * t + perpX * spineCurve;
      const sy = oy + dirY * length * t + perpY * spineCurve;
      const profile = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const halfW = width * profile;
      const cols = Math.max(1, Math.round(halfW / 4.2));

      // Center midrib
      pushChar({
        x: sx,
        y: sy,
        cx: ox,
        cy: oy,
        char: t > 0.88 ? '^' : t > 0.65 ? '/' : ':',
        color: mixHex(darkCol, lightCol, 0.62 + t * 0.3),
        brightColor: brightenRgb(lightCol, 0.36),
        size: 8.6,
        layer,
        kind: 'leaf',
        flowerId: 'foliage',
        revealOrder: clamp(revealBase + t * 0.45, 0, 1),
        radialX: dirX,
        radialY: dirY,
        angle: angle + Math.PI / 2,
      });

      // Blade fill
      for (let c = 1; c <= cols; c++) {
        for (const side of [-1, 1]) {
          const frac = c / (cols + 0.3);
          const lx = sx + perpX * side * c * 4.8;
          const ly = sy + perpY * side * c * 4.8;
          const isEdge = c === cols;
          const glyph = isEdge
            ? side < 0
              ? '('
              : ')'
            : t > 0.75
            ? '~'
            : frac > 0.5
            ? '*'
            : '%';
          const col = mixHex(darkCol, lightCol, clamp(0.18 + t * 0.55 + (1 - frac) * 0.2, 0, 1));
          pushChar({
            x: lx,
            y: ly,
            cx: ox,
            cy: oy,
            char: glyph,
            color: col,
            brightColor: brightenRgb(lightCol, 0.34),
            size: isEdge ? 8.2 : 8.8,
            layer,
            kind: 'leaf',
            flowerId: 'foliage',
            revealOrder: clamp(revealBase + t * 0.42 + frac * 0.12, 0, 1),
            radialX: dirX * 0.6 + perpX * side * 0.4,
            radialY: dirY * 0.6 + perpY * side * 0.4,
            angle: angle + Math.PI / 2 + side * 0.25,
          });
        }
      }
    }
  };

  /**
   * Draws an arching eucalyptus sprig with alternating rounded leaves.
   */
  const addEucalyptusSprig = (
    endX: number,
    endY: number,
    bendX: number,
    revealBase: number,
    layer = 0
  ) => {
    const ctrlX = (TIE_X + endX) * 0.5 + bendX;
    const ctrlY = (TIE_Y + endY) * 0.5;
    const pairs = 6;
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const pt = quadBezier(TIE_X, TIE_Y, ctrlX, ctrlY, endX, endY, t);
      pushChar({
        x: pt.x,
        y: pt.y,
        cx: TIE_X,
        cy: TIE_Y,
        char: i % 2 === 0 ? '|' : ':',
        color: mixHex('#1e4f47', '#4a8f82', t),
        brightColor: '#90d8c7',
        size: 8.2,
        layer,
        kind: 'stem',
        flowerId: 'foliage',
        revealOrder: clamp(revealBase + t * 0.5, 0, 1),
        radialX: 0,
        radialY: 0,
        angle: Math.atan2(pt.ty, pt.tx) + Math.PI / 2,
      });
    }

    for (let p = 1; p <= pairs; p++) {
      const t = 0.28 + (p / (pairs + 0.5)) * 0.7;
      const pt = quadBezier(TIE_X, TIE_Y, ctrlX, ctrlY, endX, endY, t);
      const tangent = Math.atan2(pt.ty, pt.tx);
      const leafSize = lerp(11.5, 6.5, p / pairs);
      for (const side of [-1, 1]) {
        const la = tangent + side * (1.05 + (rng() - 0.5) * 0.2);
        const lx = pt.x + Math.cos(la) * leafSize;
        const ly = pt.y + Math.sin(la) * leafSize;
        const leafChars = ['o', '0', 'O', '@', 'c', '*'];
        const ringCount = 5;
        for (let k = 0; k < ringCount; k++) {
          const ka = (k / ringCount) * Math.PI * 2;
          const r = leafSize * 0.42;
          pushChar({
            x: lx + Math.cos(ka) * r,
            y: ly + Math.sin(ka) * r * 0.78,
            cx: pt.x,
            cy: pt.y,
            char: k % 2 === 0 ? leafChars[(p + k) % leafChars.length] : '.',
            color: mixHex('#245950', '#79c2b2', t * 0.8 + (k / ringCount) * 0.25),
            brightColor: '#b7f0e2',
            size: 8.1,
            layer,
            kind: 'leaf',
            flowerId: 'foliage',
            revealOrder: clamp(revealBase + t * 0.48 + 0.08, 0, 1),
            radialX: Math.cos(la),
            radialY: Math.sin(la),
            angle: la,
          });
        }
        pushChar({
          x: lx,
          y: ly,
          cx: pt.x,
          cy: pt.y,
          char: 'o',
          color: mixHex('#317266', '#98d8c8', t),
          brightColor: '#d0fff2',
          size: 8.4,
          layer,
          kind: 'leaf',
          flowerId: 'foliage',
          revealOrder: clamp(revealBase + t * 0.5 + 0.1, 0, 1),
          radialX: Math.cos(la),
          radialY: Math.sin(la),
          angle: la,
        });
      }
    }
  };

  /**
   * 1. SUNFLOWER — Fibonacci spiral seed core + dual-layer sculpted golden ray petals
   */
  const addSunflower = (
    id: string,
    cx: number,
    cy: number,
    radius: number,
    bloomOrder: number,
    meaning: string,
    stemBend: number,
    bottomOffset: number,
    tilt = 0
  ) => {
    addStem(cx, cy + radius * 0.35, stemBend, id, bottomOffset, 278, ['#245d36', '#5cb46a'], 2);

    flowers.push({
      id,
      kind: 'sunflower',
      name: 'Sunflower',
      meaning,
      cx,
      cy,
      hitRadius: radius * 1.15,
      glowColor: '#ffcf5c',
      bloomOrder,
    });

    const petalCount = 22;
    const innerCoreR = radius * 0.42;

    // Back & front layered golden petals
    for (let pass = 0; pass < 2; pass++) {
      const count = pass === 0 ? petalCount : petalCount;
      const angleOffset = pass === 0 ? 0 : Math.PI / petalCount;
      const pLen = pass === 0 ? radius * 0.72 : radius * 0.64;
      const pWid = pass === 0 ? radius * 0.145 : radius * 0.125;

      for (let p = 0; p < count; p++) {
        const theta = (p / count) * Math.PI * 2 + angleOffset + tilt;
        const dx = Math.cos(theta);
        const dy = Math.sin(theta);
        const px = -dy;
        const py = dx;
        const jitterLen = pLen * (0.94 + rng() * 0.12);
        const steps = 8;

        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const dist = innerCoreR * 0.88 + jitterLen * t;
          const widthEnv = Math.sin(Math.pow(t, 0.62) * Math.PI);
          const halfW = pWid * widthEnv;
          const baseCol =
            pass === 0
              ? mixHex('#b85d0b', '#f7b924', clamp(t * 1.05, 0, 1))
              : mixHex('#d97d10', '#ffe478', clamp(0.15 + t * 0.9, 0, 1));
          const tipCol = t > 0.72 ? mixHex(baseCol, '#fff3b0', (t - 0.72) * 2.2) : baseCol;

          const glyphCenter = t > 0.86 ? '^' : t > 0.55 ? '=' : pass === 0 ? ':' : '+';
          pushChar({
            x: cx + dx * dist,
            y: cy + dy * dist,
            cx,
            cy,
            char: glyphCenter,
            color: tipCol,
            brightColor: '#fff5b8',
            size: t > 0.8 ? 8.2 : 9.4,
            layer: pass === 0 ? 3 : 3.2,
            kind: 'petal',
            flowerId: id,
            revealOrder: clamp(bloomOrder + 0.12 + t * 0.35 + (p / count) * 0.08, 0, 1),
            radialX: dx,
            radialY: dy,
            angle: theta + Math.PI / 2,
            bold: pass === 1 && t > 0.35 && t < 0.82,
          });

          if (halfW > 2.4) {
            const sideChar = t > 0.7 ? '\'' : t > 0.38 ? '*' : '(';
            for (const side of [-1, 1]) {
              const ex = cx + dx * dist + px * side * halfW * 0.85;
              const ey = cy + dy * dist + py * side * halfW * 0.85;
              pushChar({
                x: ex,
                y: ey,
                cx,
                cy,
                char: sideChar === '(' ? (side < 0 ? '(' : ')') : sideChar,
                color: mixHex(tipCol, '#b05609', 0.22),
                brightColor: '#ffeb94',
                size: 8.2,
                layer: pass === 0 ? 2.9 : 3.1,
                kind: 'petal',
                flowerId: id,
                revealOrder: clamp(bloomOrder + 0.14 + t * 0.36 + (p / count) * 0.08, 0, 1),
                radialX: dx * 0.85 + px * side * 0.3,
                radialY: dy * 0.85 + py * side * 0.3,
                angle: theta + Math.PI / 2,
              });
            }
          }
        }
      }
    }

    // Fibonacci phyllotaxis seed disc
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const seedCount = Math.floor(innerCoreR * 3.1);
    const seedChars = ['@', '#', '0', 'O', 'o', '*', '.'];
    for (let i = 0; i < seedCount; i++) {
      const frac = i / seedCount;
      const r = Math.sqrt(frac) * innerCoreR * 1.02;
      const theta = i * goldenAngle;
      const sx = cx + Math.cos(theta) * r;
      const sy = cy + Math.sin(theta) * r;
      const col =
        frac < 0.28
          ? mixHex('#24140d', '#4d2b16', frac / 0.28)
          : frac < 0.72
          ? mixHex('#4a2912', '#8f4f1c', (frac - 0.28) / 0.44)
          : mixHex('#a15b16', '#f2b838', (frac - 0.72) / 0.28);
      const glyph =
        frac < 0.35
          ? seedChars[i % 2]
          : frac < 0.75
          ? seedChars[1 + (i % 4)]
          : seedChars[4 + (i % 3)];
      pushChar({
        x: sx,
        y: sy,
        cx,
        cy,
        char: glyph,
        color: col,
        brightColor: frac > 0.65 ? '#ffe38a' : '#d6893a',
        size: frac > 0.8 ? 8.8 : 8.2,
        layer: 4,
        kind: 'core',
        flowerId: id,
        revealOrder: clamp(bloomOrder + frac * 0.16, 0, 1),
        radialX: Math.cos(theta),
        radialY: Math.sin(theta),
        angle: 0,
        bold: frac > 0.72,
      });
    }
  };

  /**
   * 2. DAISY — Warm stippled amber core + crisp white/periwinkle radiating petals
   */
  const addDaisy = (
    id: string,
    cx: number,
    cy: number,
    radius: number,
    bloomOrder: number,
    meaning: string,
    stemBend: number,
    bottomOffset: number,
    petalTint = '#d8dcff'
  ) => {
    addStem(cx, cy + radius * 0.28, stemBend, id, bottomOffset, 272, ['#1e5e46', '#56b584'], 1);

    flowers.push({
      id,
      kind: 'daisy',
      name: 'Daisy',
      meaning,
      cx,
      cy,
      hitRadius: radius * 1.18,
      glowColor: '#f6f3ff',
      bloomOrder,
    });

    const coreR = radius * 0.27;
    const petalCount = 15;

    for (let p = 0; p < petalCount; p++) {
      const theta = (p / petalCount) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const dx = Math.cos(theta);
      const dy = Math.sin(theta);
      const px = -dy;
      const py = dx;
      const pLen = radius * (0.76 + (rng() - 0.5) * 0.1);
      const steps = 8;

      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const dist = coreR * 0.92 + pLen * t;
        const col = mixHex(petalTint, '#ffffff', clamp(0.25 + t * 0.75, 0, 1));
        const glyph = t > 0.85 ? 'o' : t > 0.45 ? '|' : ':';
        pushChar({
          x: cx + dx * dist,
          y: cy + dy * dist,
          cx,
          cy,
          char: glyph,
          color: col,
          brightColor: '#ffffff',
          size: t > 0.78 ? 8.6 : 9.1,
          layer: 3.1,
          kind: 'petal',
          flowerId: id,
          revealOrder: clamp(bloomOrder + 0.1 + t * 0.34 + (p / petalCount) * 0.08, 0, 1),
          radialX: dx,
          radialY: dy,
          angle: theta + Math.PI / 2,
          bold: t > 0.45 && t < 0.9,
        });

        if (t > 0.22 && t < 0.82) {
          const hw = radius * 0.085 * Math.sin(t * Math.PI);
          for (const side of [-1, 1]) {
            pushChar({
              x: cx + dx * dist + px * side * hw,
              y: cy + dy * dist + py * side * hw,
              cx,
              cy,
              char: side < 0 ? '(' : ')',
              color: mixHex('#b7bfe8', '#f5f6ff', t),
              brightColor: '#ffffff',
              size: 7.4,
              layer: 3.0,
              kind: 'petal',
              flowerId: id,
              revealOrder: clamp(bloomOrder + 0.12 + t * 0.35, 0, 1),
              radialX: dx * 0.8 + px * side * 0.3,
              radialY: dy * 0.8 + py * side * 0.3,
              angle: theta + Math.PI / 2,
            });
          }
        }
      }
    }

    // Bright amber-gold disc
    const coreCount = Math.floor(coreR * 3.1);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < coreCount; i++) {
      const f = i / coreCount;
      const r = Math.sqrt(f) * coreR;
      const th = i * goldenAngle;
      pushChar({
        x: cx + Math.cos(th) * r,
        y: cy + Math.sin(th) * r,
        cx,
        cy,
        char: f < 0.35 ? '@' : f < 0.72 ? 'o' : '.',
        color: mixHex('#d97e12', '#ffe066', 0.3 + f * 0.65),
        brightColor: '#fff5b0',
        size: 8.2,
        layer: 4.1,
        kind: 'core',
        flowerId: id,
        revealOrder: clamp(bloomOrder + f * 0.12, 0, 1),
        radialX: Math.cos(th),
        radialY: Math.sin(th),
        angle: 0,
        bold: f > 0.5,
      });
    }
  };

  /**
   * 3. TULIP — Graceful cupped layered petals built from curved vertical character strokes
   */
  const addTulip = (
    id: string,
    cx: number,
    cy: number,
    scale: number,
    tilt: number,
    bloomOrder: number,
    meaning: string,
    palette: { dark: string; mid: string; light: string; glow: string },
    stemBend: number,
    bottomOffset: number
  ) => {
    addStem(cx, cy + 28 * scale, stemBend, id, bottomOffset, 276, ['#1c5d41', '#4aa876'], 1.5);

    flowers.push({
      id,
      kind: 'tulip',
      name: 'Tulip',
      meaning,
      cx,
      cy,
      hitRadius: 42 * scale,
      glowColor: palette.glow,
      bloomOrder,
    });

    const rot = (x: number, y: number) => {
      const cos = Math.cos(tilt);
      const sin = Math.sin(tilt);
      return {
        x: cx + x * cos - y * sin,
        y: cy + x * sin + y * cos,
      };
    };

    // Draw 3 sculpted overlapping petals: left wing, right wing, center cup
    const petals: Array<{ offsetX: number; curve: number; h: number; w: number; layer: number; shade: number }> = [
      { offsetX: -14 * scale, curve: -0.5, h: 52 * scale, w: 20 * scale, layer: 2.9, shade: 0.72 },
      { offsetX: 14 * scale, curve: 0.5, h: 52 * scale, w: 20 * scale, layer: 2.95, shade: 0.78 },
      { offsetX: 0, curve: 0, h: 58 * scale, w: 24 * scale, layer: 3.3, shade: 1.0 },
    ];

    petals.forEach((pet, pIdx) => {
      const rows = 10;
      for (let r = 0; r <= rows; r++) {
        const t = r / rows; // 0 bottom base, 1 top rim
        const localY = 26 * scale - t * pet.h;
        // Tulip cup widens gracefully in the middle and tapers gently at the rim
        const widthProfile = Math.sin(Math.pow(t, 0.55) * Math.PI * 0.88 + 0.14);
        const halfW = pet.w * widthProfile * (0.42 + 0.65 * Math.sin(t * Math.PI * 0.92));
        const shiftX = pet.offsetX * Math.pow(t, 0.7) + pet.curve * Math.sin(t * Math.PI) * 7 * scale;
        const cols = Math.max(1, Math.round(halfW / 4.2));

        for (let c = -cols; c <= cols; c++) {
          const frac = cols === 0 ? 0 : c / cols;
          const lx = shiftX + frac * halfW;
          const ly = localY - (1 - Math.abs(frac)) * (t > 0.7 ? 5 * scale : 0);
          const pos = rot(lx, ly);

          const isEdge = Math.abs(c) === cols;
          const glyph =
            t > 0.88
              ? Math.abs(frac) < 0.35
                ? '^'
                : '~'
              : isEdge
              ? frac < 0
                ? '('
                : ')'
              : t < 0.25
              ? '%'
              : Math.abs(frac) < 0.35
              ? '|'
              : t > 0.6
              ? '*'
              : '#';

          const vertGrad = mixHex(palette.dark, palette.mid, clamp(t * 1.15, 0, 1));
          const litCol = mixHex(
            vertGrad,
            palette.light,
            clamp((t - 0.32) * 1.3 + (1 - Math.abs(frac)) * 0.35 * pet.shade, 0, 1)
          );

          pushChar({
            x: pos.x,
            y: pos.y,
            cx,
            cy,
            char: glyph,
            color: litCol,
            brightColor: brightenRgb(palette.light, 0.42),
            size: isEdge ? 8.8 : 9.2,
            layer: pet.layer,
            kind: 'petal',
            flowerId: id,
            revealOrder: clamp(bloomOrder + t * 0.38 + pIdx * 0.06, 0, 1),
            radialX: Math.sin(tilt) * 0.2 + frac * 0.65,
            radialY: -0.75 + t * -0.25,
            angle: tilt,
            bold: pIdx === 2 && !isEdge && t > 0.35,
          });
        }
      }
    });
  };

  /**
   * 4. POPPY — Delicate ruffled coral/crimson petals + dramatic dark plum core & stamen ring
   */
  const addPoppy = (
    id: string,
    cx: number,
    cy: number,
    radius: number,
    bloomOrder: number,
    meaning: string,
    stemBend: number,
    bottomOffset: number
  ) => {
    addStem(cx, cy + radius * 0.3, stemBend, id, bottomOffset, 274, ['#1f5a3e', '#51ab7c'], 1.2);

    flowers.push({
      id,
      kind: 'poppy',
      name: 'Poppy',
      meaning,
      cx,
      cy,
      hitRadius: radius * 1.16,
      glowColor: '#ff6f8e',
      bloomOrder,
    });

    // 5 wide overlapping ruffled petals
    const petals = 5;
    for (let p = 0; p < petals; p++) {
      const baseAngle = (p / petals) * Math.PI * 2 - Math.PI / 2;
      const spread = 1.05;
      const rings = 7;

      for (let r = 1; r <= rings; r++) {
        const t = r / rings;
        const dist = radius * (0.24 + t * 0.78);
        const arcCount = Math.max(4, Math.floor(4 + t * 8));
        for (let a = 0; a < arcCount; a++) {
          const af = arcCount === 1 ? 0 : (a / (arcCount - 1) - 0.5) * 2;
          const ruffle = Math.sin(af * Math.PI * 2.2 + p) * 0.08 * t;
          const theta = baseAngle + af * spread * 0.55;
          const rr = dist * (1 + ruffle);
          const x = cx + Math.cos(theta) * rr;
          const y = cy + Math.sin(theta) * rr * 0.88;

          const isOuter = r === rings;
          const glyph = isOuter
            ? af < 0
              ? '{'
              : '}'
            : t > 0.7
            ? '~'
            : t > 0.42
            ? '%'
            : '*';

          const col = mixHex(
            '#c9284f',
            mixHex('#ff4f73', '#ffbdcb', clamp(Math.pow(t, 1.35), 0, 1)),
            clamp(0.25 + t * 0.75, 0, 1)
          );

          pushChar({
            x,
            y,
            cx,
            cy,
            char: glyph,
            color: col,
            brightColor: '#ffc2cc',
            size: isOuter ? 8.6 : 9.1,
            layer: 3.15 + (p % 2) * 0.1,
            kind: 'petal',
            flowerId: id,
            revealOrder: clamp(bloomOrder + 0.08 + t * 0.38 + (p / petals) * 0.08, 0, 1),
            radialX: Math.cos(theta),
            radialY: Math.sin(theta),
            angle: theta + Math.PI / 2,
            bold: t > 0.5 && t < 0.92,
          });
        }
      }
    }

    // Velvety dark plum core + delicate gold stamen ring
    const coreR = radius * 0.25;
    for (let i = 0; i < 18; i++) {
      const th = (i / 18) * Math.PI * 2;
      const r = coreR * (i % 2 === 0 ? 0.42 : 0.76);
      pushChar({
        x: cx + Math.cos(th) * r,
        y: cy + Math.sin(th) * r * 0.88,
        cx,
        cy,
        char: i % 3 === 0 ? '@' : '#',
        color: '#471834',
        brightColor: '#91386c',
        size: 8.4,
        layer: 4.1,
        kind: 'core',
        flowerId: id,
        revealOrder: clamp(bloomOrder + 0.06, 0, 1),
        radialX: Math.cos(th),
        radialY: Math.sin(th),
        angle: 0,
      });
    }
    for (let i = 0; i < 12; i++) {
      const th = (i / 12) * Math.PI * 2;
      pushChar({
        x: cx + Math.cos(th) * coreR * 1.15,
        y: cy + Math.sin(th) * coreR * 1.02,
        cx,
        cy,
        char: i % 2 === 0 ? '*' : '.',
        color: i % 2 === 0 ? '#ffe082' : '#f4b56a',
        brightColor: '#fff6c7',
        size: 8.0,
        layer: 4.2,
        kind: 'core',
        flowerId: id,
        revealOrder: clamp(bloomOrder + 0.14, 0, 1),
        radialX: Math.cos(th),
        radialY: Math.sin(th),
        angle: 0,
      });
    }
  };

  /**
   * 5. LAVENDER — Tall graceful arching spike of violet/periwinkle floret characters
   */
  const addLavender = (
    id: string,
    endX: number,
    endY: number,
    bendX: number,
    bloomOrder: number,
    meaning: string,
    bottomOffset: number,
    lengthRatio = 0.34
  ) => {
    addStem(endX, endY + 24, bendX, id, bottomOffset, 276, ['#225648', '#5fa68c'], 1);

    const ctrlX = (TIE_X + endX) * 0.5 + bendX;
    const ctrlY = (TIE_Y + endY) * 0.52;
    const headStart = quadBezier(TIE_X, TIE_Y, ctrlX, ctrlY, endX, endY, 1 - lengthRatio);
    const headCenter = quadBezier(TIE_X, TIE_Y, ctrlX, ctrlY, endX, endY, 1 - lengthRatio * 0.5);

    flowers.push({
      id,
      kind: 'lavender',
      name: 'Lavender',
      meaning,
      cx: headCenter.x,
      cy: headCenter.y,
      hitRadius: 28,
      glowColor: '#bfa4ff',
      bloomOrder,
    });

    const clusters = 12;
    const floretChars = ['*', ':', ';', 'o', '+', '^', '.'];
    for (let i = 0; i <= clusters; i++) {
      const f = i / clusters;
      const t = lerp(1 - lengthRatio, 1.0, f);
      const pt = quadBezier(TIE_X, TIE_Y, ctrlX, ctrlY, endX, endY, t);
      const tangent = Math.atan2(pt.ty, pt.tx);
      const perpX = -Math.sin(tangent);
      const perpY = Math.cos(tangent);
      const spread = lerp(13.5, 2.2, Math.pow(f, 0.85));
      const nodes = f > 0.8 ? 2 : f > 0.5 ? 4 : 5;

      for (let n = 0; n < nodes; n++) {
        const side = (n / (nodes - 1) - 0.5) * 2;
        const jx = (rng() - 0.5) * 4;
        const jy = (rng() - 0.5) * 4;
        const fx = pt.x + perpX * side * spread + jx;
        const fy = pt.y + perpY * side * spread + jy;
        const col = mixHex(
          '#7d56e0',
          mixHex('#c7a8ff', '#f7f0ff', clamp(f * 0.9 + (rng() - 0.2) * 0.35, 0, 1)),
          clamp(0.22 + f * 0.78, 0, 1)
        );
        pushChar({
          x: fx,
          y: fy,
          cx: headStart.x,
          cy: headStart.y,
          char: floretChars[(i + n) % floretChars.length],
          color: col,
          brightColor: '#f5eeff',
          size: f > 0.75 ? 8.2 : 9.0,
          layer: 2.3 + f * 0.2,
          kind: 'floret',
          flowerId: id,
          revealOrder: clamp(bloomOrder + f * 0.42, 0, 1),
          radialX: perpX * side,
          radialY: perpY * side - 0.25,
          angle: 0,
          bold: i % 2 === 0 && Math.abs(side) < 0.6,
        });
      }
    }
  };

  /**
   * 6. BABY'S BREATH — Forked airy sprays of twinkling white/pale-blue/blush dots & stars
   */
  const addBabysBreath = (
    id: string,
    endX: number,
    endY: number,
    bendX: number,
    bloomOrder: number,
    meaning: string,
    spreadScale = 1
  ) => {
    const ctrlX = (TIE_X + endX) * 0.5 + bendX;
    const ctrlY = (TIE_Y + endY) * 0.54;
    flowers.push({
      id,
      kind: 'babysbreath',
      name: "Baby's Breath",
      meaning,
      cx: endX,
      cy: endY,
      hitRadius: 34 * spreadScale,
      glowColor: '#e9f2ff',
      bloomOrder,
    });

    // Main gossamer stem
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const pt = quadBezier(TIE_X, TIE_Y, ctrlX, ctrlY, endX, endY, t);
      pushChar({
        x: pt.x,
        y: pt.y,
        cx: TIE_X,
        cy: TIE_Y,
        char: i % 2 === 0 ? ':' : '.',
        color: mixHex('#245a4d', '#7dc7aa', t),
        brightColor: '#c3f2e0',
        size: 7.4,
        layer: 1.8,
        kind: 'stem',
        flowerId: id,
        revealOrder: clamp(0.22 + t * 0.5, 0, 1),
        radialX: 0,
        radialY: 0,
        angle: 0,
      });
    }

    // Airy forked floret bursts
    const tints = ['#ffffff', '#e6f0ff', '#ffeef5', '#f2eaff'];
    const glyphs = ['*', '+', 'o', '·', '.', ','];
    const branches = 9;
    for (let b = 0; b < branches; b++) {
      const ba = (b / branches) * Math.PI * 2 + rng() * 0.35;
      const br = (14 + rng() * 34) * spreadScale;
      const bx = endX + Math.cos(ba) * br;
      const by = endY + Math.sin(ba) * br * 0.85;

      // Tiny connector dot
      pushChar({
        x: lerp(endX, bx, 0.5),
        y: lerp(endY, by, 0.5),
        cx: endX,
        cy: endY,
        char: ':',
        color: '#5fa18c',
        brightColor: '#b8edd9',
        size: 6.5,
        layer: 2.0,
        kind: 'stem',
        flowerId: id,
        revealOrder: clamp(bloomOrder + 0.08, 0, 1),
        radialX: Math.cos(ba),
        radialY: Math.sin(ba),
        angle: 0,
      });

      const dots = 3 + Math.floor(rng() * 3);
      for (let d = 0; d < dots; d++) {
        const da = (d / dots) * Math.PI * 2 + rng();
        const dr = 3 + rng() * 8;
        const tint = tints[(b + d) % tints.length];
        pushChar({
          x: bx + Math.cos(da) * dr,
          y: by + Math.sin(da) * dr,
          cx: endX,
          cy: endY,
          char: glyphs[(b + d) % glyphs.length],
          color: tint,
          brightColor: '#ffffff',
          size: d === 0 ? 8.8 : 7.8,
          layer: 4.5,
          kind: 'floret',
          flowerId: id,
          revealOrder: clamp(bloomOrder + 0.1 + rng() * 0.32, 0, 1),
          radialX: Math.cos(ba),
          radialY: Math.sin(ba),
          angle: 0,
          bold: d === 0,
        });
      }
    }
  };

  /**
   * 7. WILDFLOWER ACCENT — Cheerful periwinkle cosmos or golden buttercup
   */
  const addWildflower = (
    id: string,
    cx: number,
    cy: number,
    radius: number,
    bloomOrder: number,
    meaning: string,
    palette: { inner: string; outer: string; core: string; glow: string },
    petalCount = 8,
    stemBend = 0
  ) => {
    addStem(cx, cy + radius * 0.25, stemBend, id, (cx / 220) * 20, 270, ['#1f5a41', '#4fa977'], 1);

    flowers.push({
      id,
      kind: 'wildflower',
      name: 'Wildflower',
      meaning,
      cx,
      cy,
      hitRadius: radius * 1.25,
      glowColor: palette.glow,
      bloomOrder,
    });

    for (let p = 0; p < petalCount; p++) {
      const th = (p / petalCount) * Math.PI * 2 + rng() * 0.1;
      const dx = Math.cos(th);
      const dy = Math.sin(th);
      const px = -dy;
      const py = dx;
      for (let s = 1; s <= 5; s++) {
        const t = s / 5;
        const d = radius * (0.28 + t * 0.72);
        const col = mixHex(palette.inner, palette.outer, t);
        pushChar({
          x: cx + dx * d,
          y: cy + dy * d,
          cx,
          cy,
          char: t > 0.78 ? '~' : t > 0.4 ? '*' : ':',
          color: col,
          brightColor: brightenRgb(palette.outer, 0.35),
          size: 8.6,
          layer: 3.6,
          kind: 'petal',
          flowerId: id,
          revealOrder: clamp(bloomOrder + 0.08 + t * 0.32, 0, 1),
          radialX: dx,
          radialY: dy,
          angle: th + Math.PI / 2,
          bold: t > 0.55,
        });
        if (t > 0.45 && t < 0.9) {
          for (const side of [-1, 1]) {
            pushChar({
              x: cx + dx * d + px * side * 4.2,
              y: cy + dy * d + py * side * 4.2,
              cx,
              cy,
              char: side < 0 ? '(' : ')',
              color: mixHex(col, '#ffffff', 0.15),
              brightColor: '#ffffff',
              size: 7.4,
              layer: 3.5,
              kind: 'petal',
              flowerId: id,
              revealOrder: clamp(bloomOrder + 0.12 + t * 0.3, 0, 1),
              radialX: dx,
              radialY: dy,
              angle: th + Math.PI / 2,
            });
          }
        }
      }
    }

    pushChar({
      x: cx,
      y: cy,
      cx,
      cy,
      char: 'O',
      color: palette.core,
      brightColor: '#fff6c2',
      size: 9.2,
      layer: 4.3,
      kind: 'core',
      flowerId: id,
      revealOrder: bloomOrder,
      radialX: 0,
      radialY: 0,
      angle: 0,
      bold: true,
    });
  };

  /**
   * 8. WOVEN RIBBON BOW — Handcrafted dusty-rose & warm-gold ASCII ribbon holding the bouquet
   */
  const addRibbon = () => {
    const ribbonCols: [string, string] = ['#f07aa8', '#ffe0a3'];
    // Horizontal wrap band
    for (let row = -2; row <= 2; row++) {
      const y = TIE_Y + row * 5.6;
      const halfW = row === 0 ? 31 : 27;
      for (let x = -halfW; x <= halfW; x += 5.2) {
        const edge = Math.abs(x) > halfW - 6;
        const ch =
          row === -2 || row === 2
            ? '~'
            : row === 0
            ? edge
              ? '('
              : '='
            : x % 2 === 0
            ? '&'
            : '*';
        const col = mixHex(ribbonCols[0], ribbonCols[1], clamp(0.2 + (1 - Math.abs(x) / halfW) * 0.55, 0, 1));
        pushChar({
          x: x + TIE_X,
          y,
          cx: TIE_X,
          cy: TIE_Y,
          char: ch === '(' && x > 0 ? ')' : ch,
          color: col,
          brightColor: '#ffe7bf',
          size: 9.5,
          layer: 6,
          kind: 'ribbon',
          flowerId: 'ribbon',
          revealOrder: clamp(0.18 + Math.abs(x) / 90, 0, 1),
          radialX: 0,
          radialY: 0,
          angle: 0,
          swayFactor: 0.04,
          bold: row === 0,
        });
      }
    }

    // Left & right ribbon bow loops
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 18; i++) {
        const th = (i / 18) * Math.PI * 2;
        const lx = TIE_X + side * (26 + Math.cos(th) * 24);
        const ly = TIE_Y + 4 + Math.sin(th) * 14 + side * Math.cos(th) * 3;
        pushChar({
          x: lx,
          y: ly,
          cx: TIE_X,
          cy: TIE_Y,
          char: i % 3 === 0 ? '~' : side < 0 ? '(' : ')',
          color: mixHex('#e36798', '#ffd5b8', (Math.sin(th) + 1) * 0.5),
          brightColor: '#fff0e2',
          size: 8.8,
          layer: 6.1,
          kind: 'ribbon',
          flowerId: 'ribbon',
          revealOrder: 0.34,
          radialX: side,
          radialY: 0,
          angle: 0,
          swayFactor: 0.05,
        });
      }

      // Flowing ribbon tails
      for (let t = 0; t <= 16; t++) {
        const f = t / 16;
        const tx = TIE_X + side * (10 + f * 38 + Math.sin(f * 5) * 6);
        const ty = TIE_Y + 14 + f * 82;
        pushChar({
          x: tx,
          y: ty,
          cx: TIE_X,
          cy: TIE_Y,
          char: f > 0.85 ? 'v' : t % 2 === 0 ? (side < 0 ? '/' : '\\') : '~',
          color: mixHex('#e0739c', '#ffd79a', f * 0.5),
          brightColor: '#ffe7c4',
          size: 8.8,
          layer: 5.9,
          kind: 'ribbon',
          flowerId: 'ribbon',
          revealOrder: clamp(0.32 + f * 0.25, 0, 1),
          radialX: side * 0.3,
          radialY: 0.7,
          angle: 0,
          swayFactor: 0.08 + f * 0.14,
        });
      }
    }
  };

  // =========================================================================
  // COMPOSE THE FULL WILDFLOWER BOUQUET
  // Layered harmoniously from back greenery -> tall spikes -> heroes -> bow
  // =========================================================================

  // Back eucalyptus framing sprigs
  addEucalyptusSprig(-172, -118, -28, 0.24, 0);
  addEucalyptusSprig(176, -110, 26, 0.26, 0);
  addEucalyptusSprig(-94, -196, -16, 0.28, 0);
  addEucalyptusSprig(96, -194, 18, 0.3, 0);

  // Broad collar leaves cupping the bouquet
  addLeaf(-24, 108, -2.55, 118, 22, 16, '#143c2c', '#3c8f62', 0.28, 0.9);
  addLeaf(26, 108, -0.58, 122, 23, -15, '#143c2c', '#3f9968', 0.3, 0.9);
  addLeaf(-18, 92, -2.2, 104, 19, 14, '#1b4f39', '#56b57e', 0.34, 1.4);
  addLeaf(20, 92, -0.94, 108, 20, -14, '#1b4f39', '#56b57e', 0.35, 1.4);
  addLeaf(-4, 88, -1.9, 86, 16, 10, '#1e5840', '#63c48e', 0.38, 1.6);
  addLeaf(8, 92, -1.25, 90, 16, -10, '#1e5840', '#63c48e', 0.4, 1.6);
  addLeaf(-48, 56, -2.72, 92, 18, 12, '#1a4f3f', '#4ea882', 0.42, 4.4);
  addLeaf(52, 54, -0.44, 94, 18, -12, '#1a4f3f', '#4ea882', 0.44, 4.4);

  // Tall Lavender Spikes (graceful silhouette crown)
  addLavender(
    'lav-1',
    -116,
    -232,
    -38,
    0.22,
    'For the quiet calm you bring wherever you go.',
    -24,
    0.35
  );
  addLavender(
    'lav-2',
    -42,
    -258,
    -14,
    0.26,
    'For the gentle grace in your smallest moments.',
    -10,
    0.32
  );
  addLavender(
    'lav-3',
    38,
    -254,
    18,
    0.28,
    'For the peace your voice carries.',
    10,
    0.33
  );
  addLavender(
    'lav-4',
    126,
    -220,
    36,
    0.3,
    'For dreaming softly under every night sky.',
    22,
    0.36
  );

  // Airy Baby's Breath Sprays weaving light between every flower
  addBabysBreath('bb-1', -154, -48, -26, 0.34, 'For every tiny memory that makes me smile.', 1.05);
  addBabysBreath('bb-2', 152, -46, 26, 0.36, 'For all the light you scatter without trying.', 1.05);
  addBabysBreath('bb-3', -4, -182, 4, 0.38, 'For the magic hidden in ordinary days.', 0.92);
  addBabysBreath('bb-4', -86, -158, -12, 0.4, 'For your laughter that feels like stardust.', 0.85);
  addBabysBreath('bb-5', 86, -156, 14, 0.42, 'For the softness you never lose.', 0.88);

  // Sculpted Tulips (pink, coral-peach, soft violet)
  addTulip(
    'tulip-rose',
    -112,
    -82,
    1.04,
    -0.28,
    0.32,
    'For how deeply and genuinely you care.',
    { dark: '#bd2f6e', mid: '#ff6ba8', light: '#ffd9ea', glow: '#ff96c9' },
    -26,
    -26
  );
  addTulip(
    'tulip-violet',
    12,
    -156,
    0.96,
    0.05,
    0.35,
    'For the rare kind of beauty that stays unforgettable.',
    { dark: '#6d3fc4', mid: '#b68eff', light: '#f3e8ff', glow: '#d4b8ff' },
    4,
    4
  );
  addTulip(
    'tulip-coral',
    118,
    -74,
    1.0,
    0.26,
    0.38,
    'For the warmth of your smile on tired days.',
    { dark: '#c9404f', mid: '#ff887a', light: '#ffe3cc', glow: '#ffb09c' },
    26,
    24
  );

  // Expressive Ruffled Poppies
  addPoppy(
    'poppy-left',
    -148,
    16,
    44,
    0.42,
    'For your courage to stand out and be fully yourself.',
    -22,
    -30
  );
  addPoppy(
    'poppy-right',
    144,
    20,
    42,
    0.44,
    'For the unforgettable energy you carry into every room.',
    24,
    28
  );

  // Hero Sunflowers (focal warm golden anchors)
  addSunflower(
    'sun-main',
    -42,
    -28,
    68,
    0.46,
    'For being the warmth that turns the whole garden toward the light.',
    -16,
    -12,
    0.06
  );
  addSunflower(
    'sun-secondary',
    68,
    -10,
    54,
    0.52,
    'For reminding everyone around you how bright life can feel.',
    18,
    14,
    -0.14
  );

  // Crisp White & Periwinkle Daisies
  addDaisy(
    'daisy-1',
    -78,
    -126,
    36,
    0.54,
    'For your honest heart and effortless charm.',
    -14,
    -16,
    '#dce0ff'
  );
  addDaisy(
    'daisy-2',
    84,
    -118,
    34,
    0.56,
    'For always blooming with kindness, even when no one asks.',
    14,
    18,
    '#ffe0f0'
  );
  addDaisy(
    'daisy-3',
    18,
    48,
    33,
    0.6,
    'For every fresh beginning waiting ahead of you.',
    6,
    2,
    '#e3f0ff'
  );

  // Small wildflower accents tucked in to create lush organic fullness
  addWildflower(
    'wf-1',
    -98,
    46,
    24,
    0.62,
    'For the wonder in your eyes.',
    { inner: '#5a72e6', outer: '#b9cbff', core: '#ffdf6b', glow: '#9db8ff' },
    8,
    -12
  );
  addWildflower(
    'wf-2',
    102,
    56,
    22,
    0.64,
    'For every quiet victory you earned along the way.',
    { inner: '#a962eb', outer: '#eec8ff', core: '#ffe275', glow: '#dfa8ff' },
    7,
    14
  );
  addWildflower(
    'wf-3',
    -14,
    -102,
    21,
    0.66,
    'For the joy you spark without even realizing it.',
    { inner: '#f082aa', outer: '#ffe3ef', core: '#ffe680', glow: '#ffb8d4' },
    8,
    -4
  );
  addWildflower(
    'wf-4',
    42,
    -68,
    19,
    0.68,
    'For never forgetting to shine.',
    { inner: '#e8a825', outer: '#fff1a3', core: '#d9691e', glow: '#ffdf78' },
    7,
    8
  );

  // Tie everything together with the handcrafted ribbon bow
  addRibbon();

  // Sort strictly by painter's layer order
  chars.sort((a, b) => a.layer - b.layer);

  return {
    chars,
    flowers,
    tiePoint: { x: TIE_X, y: TIE_Y },
    bounds: { minX: -230, maxX: 230, minY: -285, maxY: 295 },
  };
}
