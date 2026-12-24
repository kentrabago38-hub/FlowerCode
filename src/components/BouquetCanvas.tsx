import React, { useEffect, useMemo, useRef } from 'react';
import { SceneMode } from '../config/gardenConfig';
import { BouquetData, CodeChar, FlowerMeta, generateBouquet } from '../engine/bouquetGenerator';
import { gardenAudio } from '../engine/audioEngine';

interface BouquetCanvasProps {
  /** Whether the growth/bloom animation should run (starts after opening sequence) */
  started: boolean;
  /** Increment to trigger a replay of the growth animation from stem to petal */
  replayKey: number;
  /** Increment to trigger a simultaneous bloom wave across every flower */
  bloomWaveKey: number;
  /** Active narrative scene adjusting lighting, starfield, and gentle camera motion */
  scene: SceneMode;
  /** Lyric mood boost (from SongExperience) */
  songMoodBoost?: 'none' | 'bloom' | 'shimmer' | 'mainCharacter' | 'sky' | 'warmth';
  /** Called whenever a user clicks or taps an individual flower */
  onFlowerSelect?: (flower: FlowerMeta) => void;
  /** Additional CSS class */
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  char: string;
  isChar: boolean;
}

interface RippleRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  color: string;
}

interface ShootingStar {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

interface Star {
  nx: number;
  ny: number;
  s: number;
  phase: number;
  speed: number;
  color: string;
  isCross: boolean;
  depth: number;
}

interface AmbientCode {
  nx: number;
  ny: number;
  vy: number;
  char: string;
  alpha: number;
  phase: number;
  driftX: number;
}

interface FlowerPulse {
  startTime: number;
  duration: number;
  intensity: number;
}

/**
 * Offscreen cached sprite of a character-built bouquet part (one flower head,
 * stems, foliage, or ribbon). Every pixel inside is drawn strictly from
 * individually positioned, rotated, shaded ASCII/programming characters —
 * caching them as GPU sprites keeps iOS Safari locked at a silky 60 FPS.
 */
interface CachedSprite {
  canvas: HTMLCanvasElement;
  glowCanvas?: HTMLCanvasElement;
  pivotX: number;
  pivotY: number;
  minX: number;
  minY: number;
  width: number;
  height: number;
  revealMin: number;
  revealMax: number;
  swayFactor: number;
  flowerId: string;
  order: number;
  breathePhase: number;
}

interface SpriteAtlas {
  stemsBack: CachedSprite;
  stemsFront: CachedSprite;
  flowerHeads: CachedSprite[];
  ribbon: CachedSprite;
  auraGold: HTMLCanvasElement;
  auraSky: HTMLCanvasElement;
  auraRose: HTMLCanvasElement;
  shimmerPool: CodeChar[];
}

const BURST_CHARS = ['*', '+', '·', '.', '^', '~', 'o'];
const AMBIENT_GLYPHS = ['*', '+', '·', ';', ':', '{', '}', '(', ')', '/', '~', '.'];
const SPRITE_SCALE = 2;

// Delicate constellation edges connecting a handful of bright stars in the sky chapter
const CONSTELLATION_PAIRS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [7, 8],
];

function buildRadialGlowCanvas(size: number, stops: Array<[number, string]>): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

function renderCharsToSprite(
  chars: CodeChar[],
  flowerId: string,
  pivotX: number,
  pivotY: number,
  swayFactor: number,
  order: number,
  breathePhase: number,
  glowColor?: string
): CachedSprite {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let revealMin = 1;
  let revealMax = 0;

  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
    if (c.revealOrder < revealMin) revealMin = c.revealOrder;
    if (c.revealOrder > revealMax) revealMax = c.revealOrder;
  }

  if (!Number.isFinite(minX)) {
    minX = pivotX - 10;
    maxX = pivotX + 10;
    minY = pivotY - 10;
    maxY = pivotY + 10;
  }

  const pad = 16;
  const logicalMinX = Math.floor(minX - pad);
  const logicalMinY = Math.floor(minY - pad);
  const logicalW = Math.max(8, Math.ceil(maxX - minX + pad * 2));
  const logicalH = Math.max(8, Math.ceil(maxY - minY + pad * 2));

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalW * SPRITE_SCALE);
  canvas.height = Math.ceil(logicalH * SPRITE_SCALE);

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const fontCache = new Map<string, string>();
    const getFont = (px: number, bold: boolean) => {
      const rounded = Math.max(6, Math.round(px * 2) / 2);
      const key = `${bold ? 'b' : 'r'}${rounded}`;
      let f = fontCache.get(key);
      if (!f) {
        f = `${bold ? '600' : '400'} ${rounded}px "JetBrains Mono", monospace`;
        fontCache.set(key, f);
      }
      return f;
    };

    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      const lx = c.x - logicalMinX;
      const ly = c.y - logicalMinY;
      ctx.fillStyle = c.color;
      ctx.font = getFont(c.size, Boolean(c.bold));
      if (Math.abs(c.angle) > 0.04) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(c.angle);
        ctx.fillText(c.char, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(c.char, lx, ly);
      }
    }
  }

  let glowCanvas: HTMLCanvasElement | undefined;
  if (glowColor) {
    glowCanvas = buildRadialGlowCanvas(128, [
      [0, glowColor],
      [1, 'rgba(0,0,0,0)'],
    ]);
  }

  return {
    canvas,
    glowCanvas,
    pivotX,
    pivotY,
    minX: logicalMinX,
    minY: logicalMinY,
    width: logicalW,
    height: logicalH,
    revealMin,
    revealMax,
    swayFactor,
    flowerId,
    order,
    breathePhase,
  };
}

function buildSpriteAtlas(bouquet: BouquetData): SpriteAtlas {
  const stemsBackChars: CodeChar[] = [];
  const stemsFrontChars: CodeChar[] = [];
  const ribbonChars: CodeChar[] = [];
  const headMap = new Map<string, CodeChar[]>();

  for (const fl of bouquet.flowers) {
    headMap.set(fl.id, []);
  }

  const shimmerPool: CodeChar[] = [];

  for (let i = 0; i < bouquet.chars.length; i++) {
    const c = bouquet.chars[i];
    if (c.kind === 'ribbon') {
      ribbonChars.push(c);
    } else if (c.kind === 'stem' || c.kind === 'leaf') {
      if (c.layer >= 2.2) {
        stemsFrontChars.push(c);
      } else {
        stemsBackChars.push(c);
      }
    } else {
      const bucket = headMap.get(c.flowerId);
      if (bucket) {
        bucket.push(c);
      } else {
        stemsFrontChars.push(c);
      }
      if (i % 8 === 0 && (c.kind === 'petal' || c.kind === 'floret' || c.kind === 'core')) {
        shimmerPool.push(c);
      }
    }
  }

  const tieX = bouquet.tiePoint.x;
  const tieY = bouquet.tiePoint.y;

  const stemsBack = renderCharsToSprite(stemsBackChars, 'stems-back', tieX, tieY, 0.25, 0, 0);
  const stemsFront = renderCharsToSprite(stemsFrontChars, 'stems-front', tieX, tieY, 0.35, 1, 0.8);
  const ribbon = renderCharsToSprite(ribbonChars, 'ribbon', tieX, tieY, 0.04, 100, 1.4);

  const flowerHeads: CachedSprite[] = [];
  bouquet.flowers.forEach((fl, idx) => {
    const bucket = headMap.get(fl.id);
    if (!bucket || bucket.length === 0) return;
    const avgLayer = bucket.reduce((acc, ch) => acc + ch.layer, 0) / bucket.length;
    const swayFactor = Math.max(0, Math.min(1.15, (tieY - fl.cy) / 360));
    flowerHeads.push(
      renderCharsToSprite(
        bucket,
        fl.id,
        fl.cx,
        fl.cy,
        swayFactor,
        avgLayer,
        idx * 0.72,
        fl.glowColor
      )
    );
  });
  flowerHeads.sort((a, b) => a.order - b.order);

  const auraGold = buildRadialGlowCanvas(256, [
    [0, 'rgba(255, 214, 130, 0.36)'],
    [0.44, 'rgba(242, 135, 178, 0.14)'],
    [1, 'rgba(6, 8, 18, 0)'],
  ]);
  const auraSky = buildRadialGlowCanvas(256, [
    [0, 'rgba(182, 138, 255, 0.30)'],
    [0.5, 'rgba(120, 150, 255, 0.11)'],
    [1, 'rgba(6, 8, 18, 0)'],
  ]);
  const auraRose = buildRadialGlowCanvas(256, [
    [0, 'rgba(242, 143, 176, 0.24)'],
    [0.5, 'rgba(194, 176, 246, 0.08)'],
    [1, 'rgba(6, 8, 18, 0)'],
  ]);

  return {
    stemsBack,
    stemsFront,
    flowerHeads,
    ribbon,
    auraGold,
    auraSky,
    auraRose,
    shimmerPool,
  };
}

export const BouquetCanvas: React.FC<BouquetCanvasProps> = ({
  started,
  replayKey,
  bloomWaveKey,
  scene,
  songMoodBoost = 'none',
  onFlowerSelect,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const bouquet: BouquetData = useMemo(() => generateBouquet(202605), []);

  const stars: Star[] = useMemo(() => {
    const out: Star[] = [];
    let s = 918273;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;
    const count = isSmall ? 76 : 122;
    const starPalette = ['#ffffff', '#e6e8ff', '#ffecc2', '#f7dcf0', '#d6e7ff'];

    // First 9 stars form two graceful mini-constellations in the upper sky
    const constellationAnchors = [
      { nx: 0.14, ny: 0.22 },
      { nx: 0.19, ny: 0.16 },
      { nx: 0.26, ny: 0.18 },
      { nx: 0.31, ny: 0.12 },
      { nx: 0.37, ny: 0.15 },
      { nx: 0.67, ny: 0.18 },
      { nx: 0.74, ny: 0.13 },
      { nx: 0.81, ny: 0.19 },
      { nx: 0.86, ny: 0.14 },
    ];
    for (const a of constellationAnchors) {
      out.push({
        nx: a.nx,
        ny: a.ny,
        s: 2.3,
        phase: rng() * Math.PI * 2,
        speed: 1.0 + rng() * 0.6,
        color: '#fff4d6',
        isCross: true,
        depth: 0.45,
      });
    }

    for (let i = 0; i < count; i++) {
      out.push({
        nx: rng(),
        ny: rng(),
        s: 1.1 + rng() * 2.1,
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 1.5,
        color: starPalette[Math.floor(rng() * starPalette.length)],
        isCross: rng() > 0.88,
        depth: 0.15 + rng() * 0.65,
      });
    }
    return out;
  }, []);

  const ambientCodes: AmbientCode[] = useMemo(() => {
    const out: AmbientCode[] = [];
    let s = 445123;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;
    const count = isSmall ? 15 : 24;
    for (let i = 0; i < count; i++) {
      out.push({
        nx: rng(),
        ny: rng(),
        vy: 0.004 + rng() * 0.008,
        char: AMBIENT_GLYPHS[Math.floor(rng() * AMBIENT_GLYPHS.length)],
        alpha: 0.09 + rng() * 0.14,
        phase: rng() * Math.PI * 2,
        driftX: 0.01 + rng() * 0.015,
      });
    }
    return out;
  }, []);

  const stateRef = useRef({
    started,
    scene,
    songMoodBoost,
    growthStart: 0,
    lastReplayKey: replayKey,
    lastBloomWaveKey: bloomWaveKey,
    flowerPulses: new Map<string, FlowerPulse>(),
    particles: [] as Particle[],
    ripples: [] as RippleRing[],
    shootingStar: null as ShootingStar | null,
    nextShootingStarIn: 2.8,
    autoBloomTimer: 3.5,
    growthSparkTimer: 0,
    lastAutoBloomIdx: -1,
    revealedFlowerIds: new Set<string>(),
    pointerNormX: 0,
    pointerNormY: 0,
    smoothPX: 0,
    smoothPY: 0,
    lastTransform: {
      originX: 0,
      originY: 0,
      scale: 1,
      stretchY: 1,
      windTime: 0,
    },
    hoveredFlowerId: null as string | null,
    moodDim: 0,
    moodGoldGlow: 0,
    moodSkyLift: 0,
    moodStarBoost: 0,
    moodStretchY: 1,
    moodZoom: 1,
    moodShiftY: 0,
    ambientFireflyTimer: 0,
  });

  useEffect(() => {
    stateRef.current.started = started;
    if (started && stateRef.current.growthStart === 0) {
      stateRef.current.growthStart = performance.now();
    }
  }, [started]);

  useEffect(() => {
    stateRef.current.scene = scene;
  }, [scene]);

  useEffect(() => {
    stateRef.current.songMoodBoost = songMoodBoost;
  }, [songMoodBoost]);

  useEffect(() => {
    if (replayKey !== stateRef.current.lastReplayKey) {
      stateRef.current.lastReplayKey = replayKey;
      stateRef.current.growthStart = performance.now();
      stateRef.current.particles.length = 0;
      stateRef.current.ripples.length = 0;
      stateRef.current.flowerPulses.clear();
      stateRef.current.revealedFlowerIds.clear();
    }
  }, [replayKey]);

  const spawnBurst = (cx: number, cy: number, color: string, count: number, speedScale = 1) => {
    const particles = stateRef.current.particles;
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;
    const maxPool = isSmall ? 90 : 145;

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const speed = (26 + Math.random() * 54) * speedScale;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 18,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.8,
        size: 6 + Math.random() * 4.5,
        color: i % 3 === 0 ? '#fff5c2' : color,
        char: BURST_CHARS[Math.floor(Math.random() * BURST_CHARS.length)],
        isChar: i % 2 === 0,
      });
    }
    if (particles.length > maxPool) {
      particles.splice(0, particles.length - maxPool);
    }
  };

  const spawnRipple = (x: number, y: number, color: string, maxRadius = 85) => {
    const ripples = stateRef.current.ripples;
    ripples.push({
      x,
      y,
      life: 0,
      maxLife: 1.05,
      maxRadius,
      color,
    });
    if (ripples.length > 8) {
      ripples.shift();
    }
  };

  useEffect(() => {
    if (bloomWaveKey !== stateRef.current.lastBloomWaveKey) {
      stateRef.current.lastBloomWaveKey = bloomWaveKey;
      const now = performance.now();
      spawnRipple(0, -45, '#f6c96e', 250);
      bouquet.flowers.forEach((fl, idx) => {
        stateRef.current.flowerPulses.set(fl.id, {
          startTime: now + idx * 55,
          duration: 1550,
          intensity: 1.18,
        });
        spawnBurst(fl.cx, fl.cy, fl.glowColor, 5, 1.05);
      });
      gardenAudio.playBloomWave();
    }
  }, [bloomWaveKey, bouquet.flowers]);

  const hitTestFlower = (clientX: number, clientY: number): FlowerMeta | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const { originX, originY, scale, stretchY, windTime } = stateRef.current.lastTransform;
    if (scale <= 0.01) return null;

    let closest: FlowerMeta | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < bouquet.flowers.length; i++) {
      const fl = bouquet.flowers[i];
      const swayAmt = Math.max(0, (bouquet.tiePoint.y - fl.cy) / 360);
      const swayX = Math.sin(windTime * 0.85 + fl.cy * 0.008) * 6.5 * swayAmt;
      const screenX = originX + (fl.cx + swayX) * scale;
      const screenY = originY + fl.cy * stretchY * scale;
      const d = Math.hypot(px - screenX, py - screenY);
      const radiusPx = fl.hitRadius * scale * 1.14;
      if (d <= radiusPx && d < bestDist) {
        bestDist = d;
        closest = fl;
      }
    }
    return closest;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.started) return;
    const hit = hitTestFlower(e.clientX, e.clientY);
    if (hit) {
      const now = performance.now();
      stateRef.current.flowerPulses.set(hit.id, {
        startTime: now,
        duration: 1500,
        intensity: 1.32,
      });
      spawnBurst(hit.cx, hit.cy, hit.glowColor, 16, 1.15);
      spawnRipple(hit.cx, hit.cy, hit.glowColor, hit.hitRadius * 2.1);
      gardenAudio.playBloomChime(
        hit.kind === 'sunflower' ? 0.9 : hit.kind === 'lavender' ? 1.2 : 1.0
      );
      onFlowerSelect?.(hit);
    } else {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const { originX, originY, scale, stretchY } = stateRef.current.lastTransform;
      const lx = (e.clientX - rect.left - originX) / scale;
      const ly = (e.clientY - rect.top - originY) / (scale * stretchY);
      spawnBurst(lx, ly, '#ffe59c', 6, 0.85);
      spawnRipple(lx, ly, '#ffe59c', 44);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' || !stateRef.current.started) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      stateRef.current.pointerNormX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      stateRef.current.pointerNormY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    const hit = hitTestFlower(e.clientX, e.clientY);
    stateRef.current.hoveredFlowerId = hit ? hit.id : null;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit ? 'pointer' : 'default';
    }
  };

  const handlePointerLeave = () => {
    stateRef.current.pointerNormX = 0;
    stateRef.current.pointerNormY = 0;
    stateRef.current.hoveredFlowerId = null;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || /iPad|iPhone|iPod/.test(navigator.userAgent));

    let atlas: SpriteAtlas | null = null;
    let disposed = false;

    const initAtlas = () => {
      if (disposed || atlas) return;
      atlas = buildSpriteAtlas(bouquet);
    };

    if (document.fonts && document.fonts.load) {
      Promise.race([
        document.fonts.load('500 10px "JetBrains Mono"'),
        new Promise((resolve) => window.setTimeout(resolve, 900)),
      ]).then(initAtlas);
    } else {
      initAtlas();
    }

    let rafId = 0;
    let width = 1;
    let height = 1;
    let lastResizeW = 0;
    let lastResizeH = 0;
    let dpr = 1;
    let cachedBgNight: CanvasGradient | null = null;
    let cachedBgSky: CanvasGradient | null = null;

    const applySize = (nextW: number, nextH: number) => {
      width = Math.max(1, Math.floor(nextW));
      height = Math.max(1, Math.floor(nextH));
      lastResizeW = width;
      lastResizeH = height;
      const rawDpr = window.devicePixelRatio || 1;
      dpr = Math.min(rawDpr, isMobile ? 1.75 : 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      cachedBgNight = ctx.createLinearGradient(0, 0, 0, height);
      cachedBgNight.addColorStop(0, '#050711');
      cachedBgNight.addColorStop(0.55, '#0b1024');
      cachedBgNight.addColorStop(1, '#121229');

      cachedBgSky = ctx.createLinearGradient(0, 0, 0, height);
      cachedBgSky.addColorStop(0, '#141a3e');
      cachedBgSky.addColorStop(0.58, '#262b58');
      cachedBgSky.addColorStop(1, '#392852');
    };

    const rect0 = container.getBoundingClientRect();
    applySize(rect0.width, rect0.height);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const rw = Math.floor(entry.contentRect.width);
      const rh = Math.floor(entry.contentRect.height);
      if (Math.abs(rw - lastResizeW) > 2 || Math.abs(rh - lastResizeH) > 120) {
        applySize(rw, rh);
      }
    });
    ro.observe(container);

    let lastTime = performance.now();
    const flowerMetaMap = new Map<string, FlowerMeta>();
    for (const fl of bouquet.flowers) {
      flowerMetaMap.set(fl.id, fl);
    }

    const drawFlowerSprite = (
      sp: CachedSprite,
      originX: number,
      originY: number,
      scale: number,
      stretchY: number,
      windTime: number,
      growthProgress: number,
      pulse: number,
      isHovered: boolean,
      swayAmp: number,
      goldGlow: number,
      nowMs: number
    ) => {
      const windowSpan = 0.23;
      const localReveal = Math.max(
        0,
        Math.min(1, (growthProgress - sp.revealMin * 0.72) / windowSpan)
      );
      if (localReveal <= 0.01) return;

      // Trigger one soft stardust pop when each flower finishes emerging
      if (
        !prefersReduced &&
        localReveal > 0.22 &&
        growthProgress < 0.99 &&
        !stateRef.current.revealedFlowerIds.has(sp.flowerId)
      ) {
        stateRef.current.revealedFlowerIds.add(sp.flowerId);
        const meta = flowerMetaMap.get(sp.flowerId);
        if (meta) {
          spawnBurst(meta.cx, meta.cy, meta.glowColor, 4, 0.7);
          stateRef.current.flowerPulses.set(sp.flowerId, {
            startTime: nowMs,
            duration: 950,
            intensity: 0.75,
          });
        }
      }

      // Springy overshoot curve when blooming open
      const backEase =
        localReveal >= 1
          ? 1
          : 1 + 2.1 * Math.pow(localReveal - 1, 3) + 1.1 * Math.pow(localReveal - 1, 2);

      // Gentle living breathing rhythm unique to each flower
      const breathe = prefersReduced
        ? 0
        : Math.sin(windTime * 1.15 + sp.breathePhase) * 0.022;

      const swayX = prefersReduced
        ? 0
        : Math.sin(windTime * 0.82 + sp.pivotY * 0.009) * swayAmp * sp.swayFactor;
      const swayY = prefersReduced
        ? 0
        : Math.cos(windTime * 0.65 + sp.pivotX * 0.008) * 1.5 * sp.swayFactor;
      const rot = prefersReduced
        ? 0
        : Math.sin(windTime * 0.78 + sp.pivotX * 0.01) * 0.026 * sp.swayFactor;

      const cx = originX + (sp.pivotX + swayX) * scale;
      const cy = originY + (sp.pivotY + swayY) * stretchY * scale;

      if (sp.glowCanvas && (pulse > 0.03 || isHovered || goldGlow > 0.55)) {
        const meta = flowerMetaMap.get(sp.flowerId);
        const radius = (meta ? meta.hitRadius : 40) * scale * (1.35 + pulse * 0.52);
        const alpha = Math.min(
          0.46,
          pulse * 0.36 + (isHovered ? 0.14 : 0) + (goldGlow > 0.55 ? 0.09 : 0)
        );
        ctx.globalAlpha = alpha;
        ctx.drawImage(sp.glowCanvas, cx - radius, cy - radius, radius * 2, radius * 2);
      }

      const bloomScale =
        Math.max(0.1, 0.25 + 0.75 * backEase) *
        (1 + breathe + pulse * 0.18 + (isHovered ? 0.06 : 0));
      const drawW = sp.width * scale * bloomScale;
      const drawH = sp.height * scale * stretchY * bloomScale;
      const offsetX = (sp.minX - sp.pivotX) * scale * bloomScale;
      const offsetY = (sp.minY - sp.pivotY) * scale * stretchY * bloomScale;

      ctx.globalAlpha = Math.min(1, localReveal * 1.2) * (0.94 + Math.min(0.06, pulse * 0.06));
      if (Math.abs(rot) > 0.002) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.drawImage(sp.canvas, offsetX, offsetY, drawW, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(sp.canvas, cx + offsetX, cy + offsetY, drawW, drawH);
      }
    };

    const frame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = stateRef.current;
      const elapsedSec = st.started ? (now - st.growthStart) / 1000 : 0;
      const windTime = prefersReduced ? 0 : now / 1000;

      // Mood targets
      const isMain = st.scene === 'mainCharacter' || st.songMoodBoost === 'mainCharacter';
      const isSky = st.scene === 'sky' || st.songMoodBoost === 'sky';
      const isFinale = st.scene === 'finale';
      const isWarm =
        st.scene === 'song' || st.songMoodBoost === 'warmth' || st.songMoodBoost === 'bloom';

      const targetDim = isMain ? 0.52 : 0;
      const targetGold = isMain ? 1 : isFinale ? 0.72 : isWarm ? 0.38 : 0.18;
      const targetSkyLift = isSky ? 1 : isFinale ? 0.54 : isWarm ? 0.28 : 0;
      const targetStarBoost = isSky ? 1 : isFinale ? 0.88 : isMain ? 0.52 : 0.24;
      const targetStretchY = isSky ? 1.068 : 1.0;
      const targetZoom = isMain ? 1.065 : isSky ? 0.96 : 1.0;
      const targetShiftY = isSky ? 0.08 : isMain ? -0.015 : 0;

      const smooth = 1 - Math.exp(-dt * 2.2);
      st.moodDim += (targetDim - st.moodDim) * smooth;
      st.moodGoldGlow += (targetGold - st.moodGoldGlow) * smooth;
      st.moodSkyLift += (targetSkyLift - st.moodSkyLift) * smooth;
      st.moodStarBoost += (targetStarBoost - st.moodStarBoost) * smooth;
      st.moodStretchY += (targetStretchY - st.moodStretchY) * smooth;
      st.moodZoom += (targetZoom - st.moodZoom) * smooth;
      st.moodShiftY += (targetShiftY - st.moodShiftY) * smooth;

      // Gentle pointer parallax
      st.smoothPX += (st.pointerNormX - st.smoothPX) * (1 - Math.exp(-dt * 3));
      st.smoothPY += (st.pointerNormY - st.smoothPY) * (1 - Math.exp(-dt * 3));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Background sky
      if (cachedBgNight) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = cachedBgNight;
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.fillStyle = '#060812';
        ctx.fillRect(0, 0, width, height);
      }
      if (cachedBgSky && st.moodSkyLift > 0.015) {
        ctx.globalAlpha = Math.min(1, st.moodSkyLift);
        ctx.fillStyle = cachedBgSky;
        ctx.fillRect(0, 0, width, height);
      }
      if (st.moodDim > 0.02) {
        ctx.globalAlpha = st.moodDim * 0.42;
        ctx.fillStyle = '#02030a';
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Twinkling starfield with subtle parallax depth
      const starBaseAlpha = 0.25 + st.moodStarBoost * 0.65;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = prefersReduced ? 0.85 : 0.45 + 0.55 * Math.sin(windTime * s.speed + s.phase);
        ctx.globalAlpha = starBaseAlpha * tw;
        ctx.fillStyle = s.color;
        const px = st.smoothPX * -10 * s.depth;
        const py = st.smoothPY * -7 * s.depth;
        const sx = s.nx * width + px;
        const sy = s.ny * height + py;
        if (s.isCross) {
          const arm = s.s * (1.8 + st.moodStarBoost * 1.15);
          ctx.fillRect(sx - arm, sy - 0.5, arm * 2, 1);
          ctx.fillRect(sx - 0.5, sy - arm, 1, arm * 2);
        } else {
          ctx.fillRect(sx - s.s * 0.5, sy - s.s * 0.5, s.s, s.s);
        }
      }

      // Gossamer constellation lines (especially luminous in Sky & Finale scenes)
      if (st.moodSkyLift > 0.08 || st.moodStarBoost > 0.45) {
        const lineAlpha = Math.min(0.24, Math.max(st.moodSkyLift * 0.22, (st.moodStarBoost - 0.4) * 0.25));
        ctx.globalAlpha = lineAlpha * (0.75 + 0.25 * Math.sin(windTime * 0.9));
        ctx.strokeStyle = '#d8d2ff';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        for (let i = 0; i < CONSTELLATION_PAIRS.length; i++) {
          const [aIdx, bIdx] = CONSTELLATION_PAIRS[i];
          const sa = stars[aIdx];
          const sb = stars[bIdx];
          ctx.moveTo(sa.nx * width + st.smoothPX * -10 * sa.depth, sa.ny * height + st.smoothPY * -7 * sa.depth);
          ctx.lineTo(sb.nx * width + st.smoothPX * -10 * sb.depth, sb.ny * height + st.smoothPY * -7 * sb.depth);
        }
        ctx.stroke();
      }

      // 3. Occasional graceful shooting star
      if (!prefersReduced) {
        if (!st.shootingStar) {
          st.nextShootingStarIn -= dt;
          if (st.nextShootingStarIn <= 0) {
            const fromLeft = Math.random() > 0.35;
            st.shootingStar = {
              x: fromLeft ? Math.random() * 0.4 : 0.6 + Math.random() * 0.3,
              y: 0.05 + Math.random() * 0.24,
              vx: fromLeft ? 0.36 + Math.random() * 0.14 : -(0.34 + Math.random() * 0.14),
              vy: 0.15 + Math.random() * 0.08,
              life: 0,
              maxLife: 1.05,
              length: isMobile ? 65 : 105,
            };
            st.nextShootingStarIn = isSky ? 4.2 + Math.random() * 3 : 6.8 + Math.random() * 5;
          }
        } else {
          const ss = st.shootingStar;
          ss.life += dt;
          ss.x += ss.vx * dt;
          ss.y += ss.vy * dt;
          if (ss.life >= ss.maxLife) {
            st.shootingStar = null;
          } else {
            const frac = ss.life / ss.maxLife;
            const alpha = Math.sin(frac * Math.PI) * 0.85;
            const hx = ss.x * width;
            const hy = ss.y * height;
            const mag = Math.hypot(ss.vx, ss.vy) || 1;
            const tx = hx - (ss.vx / mag) * ss.length;
            const ty = hy - (ss.vy / mag) * ss.length;
            const grad = ctx.createLinearGradient(hx, hy, tx, ty);
            grad.addColorStop(0, `rgba(255, 245, 214, ${alpha})`);
            grad.addColorStop(0.45, `rgba(194, 176, 246, ${alpha * 0.45})`);
            grad.addColorStop(1, 'rgba(194, 176, 246, 0)');
            ctx.globalAlpha = 1;
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
        }
      }

      // 4. Drifting ambient code glyphs in far periphery
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#c5b8f5';
      for (let i = 0; i < ambientCodes.length; i++) {
        const a = ambientCodes[i];
        const ay = prefersReduced ? a.ny : (a.ny - windTime * a.vy * 0.45 + 10) % 1;
        const ax = a.nx + Math.sin(windTime * 0.42 + a.phase) * a.driftX;
        ctx.globalAlpha = a.alpha * (0.65 + 0.35 * Math.sin(windTime + a.phase));
        ctx.fillText(a.char, ax * width, ay * height);
      }

      // Viewport math + gentle foreground parallax
      const bouquetW = bouquet.bounds.maxX - bouquet.bounds.minX;
      const bouquetH = bouquet.bounds.maxY - bouquet.bounds.minY;
      const padW = width < 640 ? 0.96 : 0.88;
      const padH = width < 640 ? 0.82 : 0.86;
      const baseScale = Math.min((width * padW) / bouquetW, (height * padH) / bouquetH);
      const scale = baseScale * st.moodZoom;
      const originX = width * 0.5 + st.smoothPX * 8;
      const originY = height * (0.5 + st.moodShiftY) + st.smoothPY * 5;

      st.lastTransform = {
        originX,
        originY,
        scale,
        stretchY: st.moodStretchY,
        windTime,
      };

      // 5. Breathing ambient illumination halos behind the bouquet
      if (atlas) {
        const auraBreath = prefersReduced ? 1 : 1 + Math.sin(windTime * 0.9) * 0.055;
        const auraSize = Math.max(250, bouquetH * scale * 1.18 * auraBreath);
        const auraX = originX - auraSize * 0.5;
        const auraY = originY - 28 * scale - auraSize * 0.5;
        ctx.globalAlpha = Math.min(1, 0.28 + st.moodGoldGlow * 0.72);
        ctx.drawImage(atlas.auraGold, auraX, auraY, auraSize, auraSize);
        if (st.moodSkyLift > 0.05) {
          ctx.globalAlpha = Math.min(1, st.moodSkyLift * 0.72);
          ctx.drawImage(atlas.auraSky, auraX, auraY, auraSize, auraSize);
        }
        ctx.globalAlpha = 0.22 + (prefersReduced ? 0 : Math.sin(windTime * 0.65 + 1.2) * 0.09);
        ctx.drawImage(atlas.auraRose, auraX - 24 * scale, auraY + 12 * scale, auraSize, auraSize);
      }

      const growthDuration = prefersReduced ? 0.01 : 3.6;
      const growthProgress = st.started ? Math.min(1, elapsedSec / growthDuration) : 0;

      // Trailing sparks rising along stems during growth phase
      if (st.started && !prefersReduced && growthProgress < 0.62) {
        st.growthSparkTimer += dt;
        if (st.growthSparkTimer >= 0.07) {
          st.growthSparkTimer = 0;
          const sy = 250 - growthProgress * 580;
          spawnBurst((Math.random() - 0.5) * 140, sy, '#95f2c2', 2, 0.55);
        }
      }

      // Autonomous gentle living bloom pulses every few seconds
      if (st.started && !prefersReduced && growthProgress >= 1) {
        st.autoBloomTimer -= dt;
        if (st.autoBloomTimer <= 0 && bouquet.flowers.length > 0) {
          st.autoBloomTimer = isMain ? 1.8 : 3.4 + Math.random() * 1.4;
          let idx = Math.floor(Math.random() * bouquet.flowers.length);
          if (idx === st.lastAutoBloomIdx) {
            idx = (idx + 1) % bouquet.flowers.length;
          }
          st.lastAutoBloomIdx = idx;
          const fl = bouquet.flowers[idx];
          st.flowerPulses.set(fl.id, {
            startTime: now,
            duration: 1650,
            intensity: 0.72,
          });
          spawnBurst(fl.cx, fl.cy, fl.glowColor, 4, 0.65);
        }
      }

      // Continuous rising firefly motes
      if (st.started && !prefersReduced) {
        st.ambientFireflyTimer += dt;
        const spawnInterval = isMobile
          ? isMain || isSky
            ? 0.22
            : 0.44
          : isMain || isSky
          ? 0.13
          : 0.29;
        if (st.ambientFireflyTimer >= spawnInterval) {
          st.ambientFireflyTimer = 0;
          const maxPool = isMobile ? 80 : 130;
          if (st.particles.length < maxPool) {
            st.particles.push({
              x: (Math.random() - 0.5) * 430,
              y: 170 + Math.random() * 105,
              vx: (Math.random() - 0.5) * 16,
              vy: -(22 + Math.random() * (isSky ? 40 : 22)),
              life: 0,
              maxLife: 3.1 + Math.random() * 2.4,
              size: 1.8 + Math.random() * 1.9,
              color: Math.random() > 0.35 ? (isSky ? '#d8e6ff' : '#ffd87a') : '#f7b2d9',
              char: Math.random() > 0.65 ? '*' : '.',
              isChar: Math.random() > 0.68,
            });
          }
        }
      }

      // 6. Render GPU-cached character-constructed bouquet sprites
      if (st.started && atlas) {
        const swayAmp = isSky ? 8.8 : 6.4;

        const pulseValues = new Map<string, number>();
        for (const [id, pulse] of st.flowerPulses.entries()) {
          const pElapsed = now - pulse.startTime;
          if (pElapsed < 0) continue;
          if (pElapsed >= pulse.duration) {
            st.flowerPulses.delete(id);
          } else {
            const t = pElapsed / pulse.duration;
            const env = Math.sin(t * Math.PI) * Math.pow(1 - t * 0.4, 0.7) * pulse.intensity;
            pulseValues.set(id, env);
          }
        }

        // Back stems & collar foliage
        const stemReveal = Math.min(1, growthProgress / 0.48);
        if (stemReveal > 0.01) {
          const sp = atlas.stemsBack;
          const eased = 1 - Math.pow(1 - stemReveal, 2.6);
          const srcH = sp.canvas.height * eased;
          const dstW = sp.width * scale;
          const dstH = sp.height * scale * st.moodStretchY * eased;
          const dstX = originX + sp.minX * scale;
          const dstY = originY + (sp.minY + sp.height * (1 - eased)) * scale * st.moodStretchY;
          ctx.globalAlpha = 0.96;
          ctx.drawImage(
            sp.canvas,
            0,
            sp.canvas.height - srcH,
            sp.canvas.width,
            srcH,
            dstX,
            dstY,
            dstW,
            dstH
          );
        }

        // Front foliage layer
        const leafReveal = Math.max(0, Math.min(1, (growthProgress - 0.12) / 0.42));
        if (leafReveal > 0.01) {
          const sp = atlas.stemsFront;
          const eased = 1 - Math.pow(1 - leafReveal, 2.6);
          const srcH = sp.canvas.height * eased;
          const dstW = sp.width * scale;
          const dstH = sp.height * scale * st.moodStretchY * eased;
          const dstX = originX + sp.minX * scale;
          const dstY = originY + (sp.minY + sp.height * (1 - eased)) * scale * st.moodStretchY;
          ctx.globalAlpha = 0.96;
          ctx.drawImage(
            sp.canvas,
            0,
            sp.canvas.height - srcH,
            sp.canvas.width,
            srcH,
            dstX,
            dstY,
            dstW,
            dstH
          );
        }

        // Flower head sprites
        for (let i = 0; i < atlas.flowerHeads.length; i++) {
          const sp = atlas.flowerHeads[i];
          const pulse = pulseValues.get(sp.flowerId) ?? 0;
          const isHovered = st.hoveredFlowerId === sp.flowerId;
          drawFlowerSprite(
            sp,
            originX,
            originY,
            scale,
            st.moodStretchY,
            windTime,
            growthProgress,
            pulse,
            isHovered,
            swayAmp,
            st.moodGoldGlow,
            now
          );
        }

        // Ribbon bow
        const ribReveal = Math.max(0, Math.min(1, (growthProgress - 0.18) / 0.25));
        if (ribReveal > 0.01) {
          const sp = atlas.ribbon;
          const eased = 1 - Math.pow(1 - ribReveal, 3);
          ctx.globalAlpha = eased;
          ctx.drawImage(
            sp.canvas,
            originX + sp.minX * scale,
            originY + sp.minY * scale * st.moodStretchY,
            sp.width * scale,
            sp.height * scale * st.moodStretchY
          );
        }

        // Live twinkling character sparkles dancing over the petals
        if (!prefersReduced && growthProgress > 0.78 && atlas.shimmerPool.length > 0) {
          const pool = atlas.shimmerPool;
          const sparkles = isMobile ? 24 : 38;
          const windowIdx = Math.floor(windTime * 4);
          ctx.font = `600 ${Math.max(7, Math.round(9 * scale))}px "JetBrains Mono", monospace`;
          for (let k = 0; k < sparkles; k++) {
            const c = pool[(windowIdx * 13 + k * 29) % pool.length];
            const tw = Math.sin(windTime * 3.1 + c.shimmerPhase);
            if (tw < 0.3) continue;
            const swayX = Math.sin(windTime * 0.82 + c.cy * 0.009) * swayAmp * c.swayFactor;
            ctx.globalAlpha = (tw - 0.3) * 1.15;
            ctx.fillStyle = c.brightColor;
            ctx.fillText(
              c.char,
              originX + (c.x + swayX) * scale,
              originY + c.y * st.moodStretchY * scale
            );
          }
        }
      }

      // 7. Expanding interactive bloom ripple rings
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        const r = st.ripples[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          st.ripples.splice(i, 1);
          continue;
        }
        const frac = r.life / r.maxLife;
        const eased = 1 - Math.pow(1 - frac, 3);
        const radius = r.maxRadius * eased * scale;
        ctx.globalAlpha = (1 - frac) * 0.55;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(0.8, (1 - frac) * 2.2);
        ctx.beginPath();
        ctx.arc(originX + r.x * scale, originY + r.y * st.moodStretchY * scale, radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 8. Particles & fireflies
      ctx.font = `500 ${Math.max(8, Math.round(10 * scale))}px "JetBrains Mono", monospace`;
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const p = st.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          st.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        const frac = p.life / p.maxLife;
        ctx.globalAlpha = Math.sin(frac * Math.PI) * 0.92;
        ctx.fillStyle = p.color;
        const sx = originX + p.x * scale;
        const sy = originY + p.y * st.moodStretchY * scale;
        if (p.isChar) {
          ctx.fillText(p.char, sx, sy);
        } else {
          const s = p.size * (0.75 + 0.25 * (1 - frac));
          ctx.fillRect(sx - s * 0.5, sy - s * 0.5, s, s);
        }
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [bouquet, stars, ambientCodes]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full select-none ${className}`}
      style={{
        transform: 'translate3d(0,0,0)',
        WebkitUserSelect: 'none',
        touchAction: 'pan-y',
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ touchAction: 'pan-y' }}
        aria-label="Interactive wildflower bouquet constructed entirely from colorful programming characters. Tap any flower to make it bloom."
        className="block w-full h-full"
      />
    </div>
  );
};
