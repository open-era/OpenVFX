import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { glossyBaluster, glossyHandprint, glossyRail } from '../../shapes/ambient-glossy-handprint-slide.ts';

type Param = 'travel' | 'slideTime' | 'hold' | 'handSize' | 'spread' | 'smearWidth' | 'sheen' | 'glints' | 'beads';

const DURATION = 2.8;
const PRESS = 0.12;
const RAIL_MID = 0.42;
const RAIL_SLOPE = -0.105;

function railY(x: number): number {
  return RAIL_MID + RAIL_SLOPE * x;
}

function buildSlide(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const travel = fx.p.travel * k;
  const dist = calm ? travel * 0.62 : travel;
  const startX = -dist * 0.5;
  const endX = dist * 0.5;
  const handSize = fx.p.handSize * k;
  const smearW = fx.p.smearWidth * k;
  const gloss = fx.p.sheen;

  const slideTime = calm ? Math.max(1.05, fx.p.slideTime * 1.12) : fx.p.slideTime;
  const slideStart = 0.1 + (calm ? 0.04 : 0);
  const slideEnd = slideStart + slideTime;
  const liftStart = slideEnd + fx.p.hold;
  const liftDur = Math.min(0.55, Math.max(0.3, DURATION - 0.35 - liftStart));
  const printEnd = liftStart + liftDur;
  const dryStart = liftStart + 0.12;
  const dryDur = Math.min(0.62, DURATION - 0.08 - dryStart);

  const slideT = (age: number): number => clamp01((age - slideStart) / slideTime);
  const slideEase = (t: number): number => {
    const s = ease.inOut(t);
    return calm ? s : s * 0.55 + ease.outCubic(t) * 0.45;
  };
  const slideX = (age: number): number => startX + (endX - startX) * slideEase(slideT(age));
  const liftT = (age: number): number => clamp01((age - liftStart) / liftDur);
  const dryT = (age: number): number => clamp01((age - dryStart) / dryDur);
  const bandAngle = Math.atan(RAIL_SLOPE);

  // ---- 1. Banister prop: turned spindles and newel post behind the rail, polished rail, and a ball finial.
  const propAlpha = keys([0, 0], [0.04, 1], [0.8, 1], [0.965, 0], [1, 0]);
  const postSpecs = [-1.72, -0.84, 0.04, 0.92, 1.8].map((x) => {
    const top = railY(x) - 0.03;
    const bottom = -1.7;
    const halfH = (top - bottom) * 0.5;
    return { x, halfH, halfW: Math.max(0.24, halfH * 0.22), cy: (top + bottom) * 0.5 };
  });
  for (const post of postSpecs) {
    fx.shape(glossyBaluster, {
      name: 'banister', dur: DURATION, pos: [post.x, post.cy], size: [post.halfW, post.halfH],
      color: 'secondary', color2: 'primary', color3: 'core', alpha: propAlpha, glow: 0,
      p: { gloss: 0.7 + 0.3 * Math.min(2, gloss) },
    });
  }
  fx.shape(glossyBaluster, {
    name: 'banister', dur: DURATION, pos: [-2.3, -0.405], size: [0.35, 1.445],
    color: 'secondary', color2: 'primary', color3: 'core', alpha: propAlpha, glow: 0,
    p: { gloss: 0.8 + 0.2 * Math.min(2, gloss) },
  });
  fx.shape(disc, {
    name: 'banister', dur: DURATION, pos: [-2.3, 1.01], size: 0.185,
    color: 'secondary', color2: 'primary', alpha: propAlpha, glow: soft ? 0.25 : 0,
    p: { hole: -0.1, radius: 0.82, bloom: 0.35 },
  });
  fx.shape(glossyRail, {
    name: 'banister', dur: DURATION, pos: [0, RAIL_MID], rot: bandAngle, size: [2.58, 0.25],
    color: 'secondary', color2: 'primary', color3: 'core', alpha: propAlpha, glow: 0,
    p: { thickness: 0.84, gloss: 0.7 + 0.3 * Math.min(2, gloss) },
  });

  // ---- 2. Wet smear trail: a broad glossy band and a bright upper sheen behind the sliding print.
  const smearAt = slideStart;
  const smearDur = DURATION - smearAt;
  const smearAppear = (age: number): number => 0.32 + 0.68 * ease.outCubic(clamp01((age - slideStart) / 0.14));
  const smearClose = (age: number): number => 1 - ease.inCubic(dryT(age));
  const smearWidthEnv = (u: number): number => {
    const age = smearAt + u * smearDur;
    return smearAppear(age) * smearClose(age);
  };
  const smearAlpha = (u: number): number => {
    const age = smearAt + u * smearDur;
    const dry = dryT(age);
    return Math.min(1, Math.max(0, (age - slideStart) / 0.05)) * (1 - ease.inOut(clamp01((dry - 0.35) / 0.65)));
  };
  const smearPoint = (s: number, u: number, lift: number): Vec2 => {
    const age = smearAt + u * smearDur;
    const hx = slideX(age);
    const tailS = 0.44 * ease.inCubic(dryT(age));
    const ss = tailS + (1 - tailS) * s;
    const x = startX + (hx - startX) * ss;
    return [x, railY(x) + 0.01 + lift];
  };
  fx.ribbon({
    name: 'smear', at: smearAt, dur: smearDur, segments: 14,
    path: (s, u) => smearPoint(s, u, 0),
    width: (u) => smearW * smearWidthEnv(u),
    taper: (s) => 0.24 + 0.76 * ease.inOut(clamp01(s / 0.52)),
    color: ['secondary', 'accent', 'core'],
    alpha: smearAlpha,
    glow: soft ? 0.38 : 0,
  });
  fx.ribbon({
    name: 'smear', at: smearAt, dur: smearDur, segments: 14,
    path: (s, u) => smearPoint(s, u, 0.34 * smearW),
    width: (u) => Math.max(0.055, 0.035 + 0.075 * gloss) * k * smearWidthEnv(u),
    taper: (s) => 0.12 + 0.88 * ease.inOut(clamp01(s / 0.6)),
    color: ['accent', 'core', 'core'],
    alpha: (u) => smearAlpha(u) * 0.95,
    glow: soft ? 0.85 : 0,
  });

  // ---- 3. Glossy handprint: presses onto the rail, slides along it, settles, then lifts away.
  const handScale = (u: number): number => {
    const age = u * DURATION;
    const press = 0.74 + 0.26 * ease.outCubic(clamp01(age / PRESS));
    const settleT = clamp01((age - PRESS) / 0.22);
    const swell = calm ? 1 : 1 + 0.045 * Math.sin(Math.PI * settleT);
    return handSize * press * swell * (1 - ease.inCubic(liftT(age)));
  };
  const handAlpha = flat
    ? 1
    : (u: number): number => {
      const age = u * DURATION;
      return clamp01(age / 0.09) * (1 - ease.inCubic(liftT(age)));
    };
  fx.shape(glossyHandprint, {
    name: 'handprint', at: 0, dur: DURATION,
    pos: (u) => {
      const age = u * DURATION;
      const x = slideX(age);
      return [x, railY(x) + 0.03 + 0.1 * ease.inCubic(liftT(age))];
    },
    rot: bandAngle,
    size: handScale,
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: handAlpha,
    glow: soft ? 0.5 : 0,
    p: { scale: 1, fan: fx.p.spread, gloss },
  });

  // ---- 4. Specular glints: a bright flare on pressing down, and wet twinkles along the freshly smeared rail.
  const glintCount = Math.max(1, Math.round(fx.p.glints * n));
  const burstCount = Math.round(fx.p.glints * 0.4 * n);
  const glintSizeOver = flat
    ? keys([0, 0.18], [0.28, 1], [0.68, 0.55], [0.76, 0])
    : keys([0, 0], [0.26, 1], [0.66, 0.82], [1, 0]);
  if (burstCount > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.01, count: burstCount, emit: 0.05, life: [0.2, 0.34],
      from: { shape: 'disc', r: handSize * 0.34, at: [startX, railY(startX) + 0.06] },
      speed: calm ? [0.08, 0.28] : [0.2, 0.62], drag: 2.6, gravity: -0.4,
      size: [0.07, 0.14], aspect: [1, 1.4], rot: [0, TAU],
      sizeOver: glintSizeOver, alphaOver: flat ? 1 : fade(0.08, 0.3),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0,
    });
  }
  for (let b = 0; b < 2; b += 1) {
    const t0 = b === 0 ? 0.08 : 0.48 * slideTime;
    const t1 = b === 0 ? 0.46 * slideTime : 0.95 * slideTime;
    const at = slideStart + t0;
    const x0 = slideX(slideStart + t0);
    const x1 = slideX(slideStart + t1);
    fx.sprites({
      name: 'glints', sprite: 'flare', at, emit: t1 - t0, count: Math.max(1, Math.round(glintCount / 2)),
      life: [0.26, 0.46],
      from: { shape: 'line', from: [x0, railY(x0) + 0.09], to: [x1, railY(x1) + 0.09] },
      dir: Math.PI * 0.5, spread: 2.3, speed: calm ? [0, 0.04] : [0.01, 0.12], drag: 1.8, gravity: -0.45,
      size: [0.08, 0.16], aspect: [1, 1.45], rot: [0, TAU],
      sizeOver: glintSizeOver, alphaOver: flat ? 1 : fade(0.08, 0.32),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0,
    });
  }

  // ---- 5. Beading droplets: small wet drops shaken loose below the rail and falling under gravity.
  const beadCount = Math.max(1, Math.round(fx.p.beads * n));
  fx.sprites({
    name: 'beads', sprite: 'drop', at: slideStart + 0.1, emit: slideTime * 0.9, count: beadCount,
    life: [0.34, 0.56],
    from: { shape: 'line', from: [startX, railY(startX) - 0.1], to: [endX, railY(endX) - 0.1] },
    dir: -Math.PI * 0.5, spread: 0.9,
    speed: calm ? [0.03, 0.14] : [0.08, 0.34], gravity: calm ? 1.7 : 3.2, drag: 0.9,
    size: [0.07, 0.12], aspect: [1.15, 1.75], rot: 'velocity',
    sizeOver: flat
      ? keys([0, 0.42], [0.18, 1], [0.64, 0.55], [0.72, 0])
      : keys([0, 0.25], [0.12, 1], [0.68, 0.72], [1, 0]),
    alphaOver: flat ? 1 : fade(0.06, 0.36),
    color: ['accent', 'core', 'primary'], glow: soft ? 0.68 : 0,
  });

  fx.sound('pop', { at: 0, volume: 0.34, pitch: 0.78 });
  fx.sound('sweep', { at: slideStart, volume: 0.42, pitch: 0.88 });
  fx.sound('shimmer', { at: slideStart + slideTime * 0.55, volume: 0.28, pitch: 1.12 });
  fx.sound('drip', { at: slideStart + slideTime * 0.35, volume: 0.24, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.glossy-handprint-slide',
  title: 'Glossy handprint slide',
  category: 'ambient',
  use: 'Place on a polished stair banister where a hand slides along it, leaving a glossy wet handprint smear with bright catchlights and beading droplets.',
  find: {
    en: [
      'glossy handprint sliding on banister',
      'wet handprint on handrail',
      'glossy smear on stair rail',
      'hand slide gloss trail',
      'wet palm print sliding',
      'polished banister handprint',
    ],
    zh: ['栏杆上滑动的亮面手印', '扶手光泽手印滑痕', '湿手印沿扶手滑行', '亮面手印拖痕'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  kind: 'trail',
  objects: ['banister'],
  params: {
    travel: { default: 1.8, min: 0.75, max: 2.5, about: 'How far along the banister the handprint slides, in units.' },
    slideTime: { default: 1.15, min: 0.65, max: 1.5, about: 'Seconds the handprint takes to glide from the first press to the end of the rail run.' },
    hold: { default: 0.25, min: 0.05, max: 0.45, about: 'Seconds the settled print lingers on the rail before it lifts away.' },
    handSize: { default: 0.96, min: 0.66, max: 1.14, about: 'Half-size of the glossy handprint in units; raises the whole print and its catchlights.' },
    spread: { default: 1, min: 0.72, max: 1.28, about: 'How wide the fingers and thumb fan out from the palm.' },
    smearWidth: { default: 0.38, min: 0.24, max: 0.54, about: 'Thickness of the glossy wet smear left along the rail, in units.' },
    sheen: { default: 1, min: 0.3, max: 1.6, about: 'Strength of the wet highlights on the handprint and the bright sheen streak in the smear.' },
    glints: { default: 10, min: 2, max: 20, about: 'How many specular glints twinkle on the press and along the wet smear.' },
    beads: { default: 9, min: 1, max: 16, about: 'How many small wet droplets bead off the rail and fall under gravity.' },
  },
  variants: {
    crimsonLacquer: {
      about: 'Deep crimson lacquer with a broad dripping gloss smear and heavy beaded droplets.',
      colors: { primary: '#e23a45', secondary: '#6a1220', accent: '#ffb09c', core: '#fff2dc' },
      params: { smearWidth: 0.48, sheen: 1.35, beads: 12, glints: 7, slideTime: 1.05 },
      speed: 0.95,
    },
    chromeStream: {
      about: 'Cold chrome and pale blue gloss with a narrow bright smear, a longer faster slide and many sharp glints.',
      colors: { primary: '#b9dcff', secondary: '#24446e', accent: '#e6fbff', core: '#ffffff' },
      params: { smearWidth: 0.28, sheen: 1.55, glints: 18, beads: 3, handSize: 0.82, travel: 2.2, slideTime: 0.95 },
      speed: 1.15,
    },
    honeyBrass: {
      about: 'Warm honey brass with a thick slow oily smear, a broad catchlight and fewer lazy glints.',
      colors: { primary: '#f0a43c', secondary: '#6d3c17', accent: '#ffe08a', core: '#fff8e4' },
      params: { smearWidth: 0.5, sheen: 1.15, beads: 11, glints: 5, slideTime: 1.42, handSize: 1.04 },
      speed: 0.86,
    },
    ghostGlass: {
      about: 'A pale sea-glass ghost of the handprint glides alone with a cool glossy smear, no banister behind it.',
      colors: ['#8ce8dd', '#1e5f66', '#d6fff5', '#ffffff'],
      params: { smearWidth: 0.3, sheen: 1.3, glints: 14, beads: 4, handSize: 0.9 },
      parts: { banister: { off: true } },
    },
  },
  build(fx) {
    buildSlide(fx, false);
  },
  reduced(fx) {
    buildSlide(fx, true);
  },
});
