import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { harnessAwl, leatherStrap } from '../../shapes/ambient-harness-saddle-stitching.ts';

type Param =
  | 'awlPace'
  | 'holeSize'
  | 'rowLength'
  | 'holeCount'
  | 'strapWidth'
  | 'awlSize'
  | 'dustPuff'
  | 'crumbs';

/** Total effect duration in seconds. */
const DUR = 1.8;

/** Smooth step helper for blade push glint pulse. */
const smoothPush = (f: number): number => {
  const x = clamp01(f / 0.45);
  return x * x * (3 - 2 * x);
};

/**
 * Harness Saddle Stitching (Awl Pricking Row): a four-sided saddlery awl marches evenly along a scribed line
 * on a strip of vegetable-tanned leather, opening a neat row of diamond holes with tiny dark rims and faint puffs
 * of pale leather dust.
 * `calm` is the reduced-motion version: smooth continuous glide along the scribed line with gentle dust and no jolt.
 */
function harnessPricking(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const pace = fx.p.awlPace;
  const holeSize = fx.p.holeSize * k;
  const rowLen = fx.p.rowLength * k;
  const holeCount = Math.round(fx.p.holeCount);
  const strapW = fx.p.strapWidth * k;
  const awlScale = fx.p.awlSize * k;

  // Timing inside 1.8 s:
  // - 0.00..0.09 s: leather strip settles cleanly into frame with scribed stitch line.
  // - startPrick..endPrick: awl marches across all `holeCount` marks at `awlPace`, plunging at each hole.
  // - endPrick..1.38 s: finished row of pricked holes rests clearly visible on the leather strip.
  // - 1.38..1.56 s: awl lifts away and strap closes smoothly to 0 by 1.56 s (spotless empty before 1.63 s even in 12fps pixel!).
  const startPrick = 0.14;
  const workDur = clamp01((0.9 / pace) / DUR) * DUR;
  const clampedWork = Math.min(1.18, Math.max(0.46, workDur));
  const endPrick = startPrick + clampedWork;
  const stepDur = clampedWork / Math.max(holeCount, 1);

  const strapY = -0.26 * k;
  const strapDur = 1.56;
  const tToU = (sec: number): number => clamp01(sec / strapDur);

  // Shared padded world quad for the leather strap (geometry stays well inside uv [-0.78, +0.78]).
  const quadHW = (rowLen * 0.5 + 0.44 * k) * 1.28;
  const quadHH = (strapW * 0.5 + 0.26 * k) * 1.4;
  const rowXUv = clamp01((rowLen * 0.5) / Math.max(quadHW, 0.2));
  const strapHUv = clamp01((strapW * 0.5) / Math.max(quadHH, 0.2));
  const holeRP = clamp01(holeSize / Math.max(quadHH, 0.2));

  // World x coordinates of the evenly spaced holes along the scribed line (matching shader `rowSpan = p_rowX * asp * 0.88`).
  const rowHalfWorld = rowLen * 0.5 * 0.88;
  const holeX = (i: number): number =>
    -rowHalfWorld + (i / Math.max(holeCount - 1, 1)) * (2 * rowHalfWorld);

  const strapOpen = keys([0, 0], [tToU(0.08), 1], [tToU(1.36), 1], [1, 0]);

  // 1. Vegetable-tanned leather strap upright in space with bevelled edge trim, scribed line and diamond holes.
  fx.shape(leatherStrap, {
    name: 'strap',
    at: 0,
    dur: strapDur,
    pos: [0, strapY, 0],
    facing: 'upright',
    size: [quadHW, quadHH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: 0.3,
    p: {
      rowX: rowXUv,
      strapH: strapHUv,
      holes: holeCount,
      holeR: holeRP,
      doneCount: (u) => {
        const t = u * strapDur;
        if (t <= startPrick) return 0;
        return clamp01((t - startPrick) / Math.max(clampedWork, 0.1)) * holeCount;
      },
      open: strapOpen,
    },
  });

  // Soft warm bench-lamp halo behind the leather strip in glowing themes only.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'strap',
      at: 0.04,
      dur: 1.48,
      pos: [0, strapY + 0.05 * k, -0.18],
      facing: 'upright',
      size: [rowLen * 0.72, strapW * 1.15],
      color: 'accent',
      color2: 'primary',
      alpha: keys([0, 0], [0.15, 0.42 * fx.look.edge], [0.78, 0.3 * fx.look.edge], [1, 0]),
      glow: 0.78,
      p: { power: 1.85 },
    });
  }

  // 2. Scribed stitch guide trace drawing smoothly across the leather along the growing row.
  const traceDur = Math.min(1.46, endPrick + 0.32);
  fx.ribbon({
    name: 'scribeLine',
    at: 0.05,
    dur: traceDur,
    segments: 20,
    path: (s) => [-rowHalfWorld + s * 2 * rowHalfWorld, strapY, 0.06],
    head: ramp(0.06, 1.0, ease.outCubic),
    tail: keys([0, 0], [0.74, 0], [1, 0.99]),
    width: (u) => (0.055 + holeSize * 0.32) * keys([0, 0.3], [0.1, 1], [0.8, 0.78], [1, 0])(u),
    taper: (s) => Math.sin(s * Math.PI) * 0.65 + 0.35,
    color: ['primary', 'core', 'accent'],
    alpha: 0.94,
    glow: 0.78,
  });

  // 3. The four-sided saddlery awl pushing steadily into each hole along the scribed line!
  const awlDur = Math.min(1.5, endPrick + 0.22);
  const awlHH = 1.12 * awlScale;
  const awlHW = 0.62 * awlScale;
  const awlRot = -0.24;
  const tipDist = 0.74 * awlHH;
  const tipOffX = Math.sin(awlRot) * tipDist;
  const tipOffY = Math.cos(awlRot) * tipDist;

  fx.shape(harnessAwl, {
    name: 'awl',
    at: 0.04,
    dur: awlDur,
    facing: 'upright',
    pos: (u) => {
      const t = 0.04 + u * awlDur;
      if (t <= startPrick) {
        const f = clamp01((t - 0.04) / Math.max(startPrick - 0.04, 0.02));
        const lift = (1 - ease.outCubic(f)) * 0.42 * awlScale;
        return [holeX(0) - tipOffX, strapY + lift + tipOffY, 0.1];
      }
      if (t >= endPrick) {
        const f = clamp01((t - endPrick) / Math.max(awlDur - (endPrick - 0.04), 0.05));
        const lift = ease.in(f) * 0.52 * awlScale;
        return [holeX(holeCount - 1) - tipOffX, strapY + lift + tipOffY, 0.1];
      }
      const raw = ((t - startPrick) / Math.max(clampedWork, 0.05)) * holeCount;
      const idx = Math.min(holeCount - 1, Math.floor(raw));
      const frac = raw - idx;
      const curX = holeX(idx);
      const nextX = holeX(Math.min(holeCount - 1, idx + 1));
      if (calm) {
        const glideX = -rowHalfWorld + clamp01(raw / Math.max(holeCount - 1, 1)) * 2 * rowHalfWorld;
        return [glideX - tipOffX, strapY + 0.05 * awlScale + tipOffY, 0.1];
      }
      const hopT = clamp01((frac - 0.52) / 0.48);
      const x = curX + (nextX - curX) * ease.inOut(hopT);
      const pushDepth = frac < 0.52 ? -Math.sin((frac / 0.52) * Math.PI) * 0.08 * awlScale : 0;
      const hopLift = hopT > 0 ? Math.sin(hopT * Math.PI) * 0.34 * awlScale : 0;
      return [x - tipOffX, strapY + pushDepth + hopLift + tipOffY, 0.1];
    },
    size: [awlHW, awlHH],
    rot: awlRot,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.38,
    p: {
      open: keys([0, 0], [0.07, 1], [0.85, 1], [1, 0]),
      glint: (u) => {
        const t = 0.04 + u * awlDur;
        if (t < startPrick || t > endPrick) return 0;
        const frac = (((t - startPrick) / Math.max(clampedWork, 0.05)) * holeCount) % 1;
        return 1 - smoothPush(frac);
      },
    },
  });

  // 4. Faint puffs of pale leather dust lifting from EACH freshly opened hole along the row!
  const dustTotal = fx.p.dustPuff;
  const crumbsTotal = fx.p.crumbs;
  const puffScale = k / Math.sqrt(fx.look.chunk);

  for (let i = 0; i < holeCount; i++) {
    const tHole = startPrick + i * stepDur + stepDur * 0.14;
    const hx = holeX(i);
    const rem = Math.max(0.2, 1.54 - tHole);

    if (dustTotal >= 1) {
      const perHoleDust = Math.max(1, Math.round((dustTotal / holeCount) * n));
      const lifeMax = Math.min(0.42, rem);
      fx.sprites({
        name: 'dustPuffs',
        sprite: 'puff',
        at: tHole,
        count: perHoleDust,
        emit: 0.04,
        life: [lifeMax * 0.62, lifeMax],
        from: { shape: 'disc', r: holeSize * 0.5, at: [hx, strapY + 0.03 * k] },
        depthOffset: (p) => 0.06 + (p.r[3] - 0.5) * 0.9 * k * Math.min(1, p.u * 2),
        dir: Math.PI / 2,
        spread: 2.3,
        speed: calm ? [0.22 * k, 0.52 * k] : [0.44 * k, 0.98 * k],
        drag: 3.2,
        gravity: -0.45 * k,
        size: [(0.13 + holeSize * 0.52) * puffScale, (0.24 + holeSize * 0.78) * puffScale],
        sizeOver: ramp(0.42, 1.24, ease.outCubic),
        rot: [0, 6.28],
        spin: [-0.9, 0.9],
        color: ['primary', 'core', 'primary'],
        alpha: 0.84,
        alphaOver: keys([0, 0], [0.18, 1], [0.62, 0.76], [1, 0]),
        glow: 0.45,
      });
    }

    // 5. Fine leather crumbs & flecks kicked from each hole falling downward under real gravity.
    if (crumbsTotal >= 1) {
      const perHoleCrumbs = Math.max(1, Math.round((crumbsTotal / holeCount) * n));
      const cLifeMax = Math.min(0.4, rem);
      fx.sprites({
        name: 'crumbs',
        sprite: 'shard',
        at: tHole,
        count: perHoleCrumbs,
        emit: 0.03,
        life: [cLifeMax * 0.58, cLifeMax],
        from: { shape: 'point', at: [hx, strapY] },
        depthOffset: (p) => 0.06 + (p.r[3] - 0.5) * 1.1 * k * Math.min(1, p.u * 1.8),
        dir: Math.PI / 2,
        spread: 2.6,
        speed: calm ? [0.42 * k, 0.88 * k] : [0.78 * k, 1.8 * k],
        drag: 2.0,
        gravity: calm ? 2.4 * k : 4.8 * k,
        size: [0.055 * k, 0.098 * k],
        aspect: [1.1, 1.8],
        rot: [0, 6.28],
        spin: [-3.2, 3.2],
        sizeOver: fall(0.4),
        alphaOver: fade(0.08, 0.35),
        color: ['accent', 'accent', 'secondary'],
        glow: 0.42,
      });
    }

    // 6. Crisp pale prick glint catching the hole rim & awl tip on every punch!
    const gLifeMax = Math.min(0.26, rem);
    fx.sprites({
      name: 'prickGlints',
      sprite: 'flare',
      at: tHole,
      count: Math.max(1, Math.round(1.6 * n)),
      life: [gLifeMax * 0.65, gLifeMax],
      from: { shape: 'point', at: [hx, strapY + 0.02 * k] },
      depthOffset: (p) => 0.12 + (p.r[3] - 0.5) * 0.35 * k,
      speed: [0.08 * k, 0.28 * k],
      drag: 3.0,
      gravity: -0.35 * k,
      size: [(0.09 + holeSize * 0.55) * k, (0.14 + holeSize * 0.75) * k],
      rot: [0, 6.28],
      spin: [-1.2, 1.2],
      sizeOver: bump(0.28),
      alphaOver: fall(0.4),
      color: ['core', 'primary', 'accent'],
      glow: 0.92,
    });
  }

  // Warm workshop lamp light centred softly over the active stitching strip.
  fx.light({
    name: 'prickGlints',
    at: 0.04,
    dur: 1.48,
    pos: [0, strapY + 0.4 * k],
    color: 'primary',
    radius: rowLen * 1.6,
    intensity: keys([0, 0], [0.12, calm ? 0.9 : 1.35], [0.82, 0.95], [1, 0]),
  });

  // Gentle tactile craft sounds: chalk scribe + rhythmic awl pricks along the leather row.
  fx.sound('whoosh', { at: 0.05, pitch: 1.35, volume: 0.45 });
  fx.sound('pop', { at: startPrick + stepDur * 0.14, pitch: 0.85, volume: 0.65 });
  fx.sound('pop', { at: startPrick + Math.floor(holeCount * 0.5) * stepDur + stepDur * 0.14, pitch: 0.92, volume: 0.65 });
  fx.sound('hit', { at: startPrick + (holeCount - 1) * stepDur + stepDur * 0.14, pitch: 1.05, volume: 0.72 });
}

export default defineEffect({
  id: 'ambient.harness-saddle-stitching',
  title: 'Harness Saddle Stitching',
  category: 'ambient',
  use: 'A four-sided saddlery awl punches an even row of diamond holes along a scribed leather strap, lifting faint puffs of pale dust. Play it centred on the workbench leather strip.',
  find: {
    en: ['saddle stitching', 'leather awl', 'harness', 'leatherworking', 'pricking row', 'stitch holes', 'craft workshop', 'awl punch', 'scribed leather'],
    zh: ['马具缝制', '皮具打孔', '菱斩锥', '马鞍针法', '皮革工艺', '缝线孔'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.65,
  extentMax: 4.35,
  center: [0, 0.2],
  elemental: true,
  source: 'harness-saddle-stitching/harness-awl-pricking-row',
  params: {
    awlPace: { default: 1.0, min: 0.55, max: 1.85, about: 'How briskly the four-sided awl marches along the scribed line: lower is slow careful craft, higher pricks rapidly.' },
    holeSize: { default: 0.15, min: 0.08, max: 0.24, about: 'Size of each diamond-shaped awl hole and its dark rim punched along the leather strip.' },
    rowLength: { default: 3.4, min: 2.0, max: 4.8, about: 'Length of the vegetable-tanned leather strip and the pricked stitching row, in units.' },
    holeCount: { default: 6, min: 4, max: 8, about: 'Number of evenly spaced stitch holes punched along the scribed line; rounded to a whole number.' },
    strapWidth: { default: 1.2, min: 0.7, max: 1.65, about: 'Vertical width of the vegetable-tanned leather strap, in units.' },
    awlSize: { default: 1.15, min: 0.7, max: 1.5, about: 'Scale of the four-sided awl blade, brass ferrule and turned wooden handle.' },
    dustPuff: { default: 20, min: 0, max: 42, about: 'Total pale leather dust puffs lifted from the freshly opened holes; 0 for none.' },
    crumbs: { default: 18, min: 0, max: 38, about: 'Total fine leather crumbs and flecks kicked down from the punched holes; 0 for none.' },
  },
  variants: {
    saddlerTan: {
      about: 'Classic vegetable-tanned workshop leather: warm honey-chestnut hide, pale linen chalk dust and burnished brass ferrule.',
      colors: ['#f5deb3', '#8c4e27', '#e0a943'],
      params: { awlPace: 0.85, holeSize: 0.16, dustPuff: 28 },
      speed: 0.9,
    },
    blackBridle: {
      about: 'Stiff dark bridle leather: fine tight eight-hole pricking row with bright chalk line and crisp steel glints.',
      colors: ['#d6ecff', '#2c324a', '#7aa4d6'],
      params: { holeCount: 8, holeSize: 0.1, awlPace: 1.5, rowLength: 4.2 },
    },
    heavyHarness: {
      about: 'Thick draft-harness strap: wide heavy leather, large deep awl holes and generous dust puffs on every push.',
      colors: ['#f2c879', '#6e341c', '#d98a3c'],
      params: { strapWidth: 1.55, holeSize: 0.22, awlSize: 1.4, dustPuff: 38, crumbs: 32, awlPace: 0.7 },
    },
    cleanStitch: {
      about: 'A swift, dust-free pattern punch along a compact strap with bright glowing stitch holes.',
      scale: 0.78,
      params: { awlPace: 1.65, rowLength: 2.6, holeCount: 5 },
      parts: { dustPuffs: { off: true } },
    },
  },
  build(fx) {
    harnessPricking(fx, false);
  },
  reduced(fx) {
    harnessPricking(fx, true);
  },
});
