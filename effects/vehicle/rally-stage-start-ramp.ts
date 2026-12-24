import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { gravelBiteRing, timberRamp } from '../../shapes/vehicle-rally-stage-start-ramp.ts';

type Param = 'biteDepth' | 'gritCount' | 'ringSpread' | 'rampWidth' | 'bounceHeight' | 'dustCount' | 'stripes' | 'chips';

const DUR = 1.25;

interface Pebble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  restY: number;
  size: number;
  rot: number;
  spin: number;
  role: 'primary' | 'secondary' | 'accent';
  born: number;
  rand: number;
}

/** Darken and grey dust puffs slightly so recolouring reaches 100% of dust while keeping a gritty rally look. */
const gritty = (p: Particle, t: number): void => {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  const k = 1 - 0.3 * t;
  p.rgb[0] = (p.rgb[0] + (l - p.rgb[0]) * 0.45 * t) * k;
  p.rgb[1] = (p.rgb[1] + (l - p.rgb[1]) * 0.45 * t) * k;
  p.rgb[2] = (p.rgb[2] + (l - p.rgb[2]) * 0.45 * t) * k;
};

/** Both normal and reduced-motion versions share one builder so they stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const spread = fx.p.ringSpread;
  const rampW = fx.p.rampWidth;
  const bite = fx.p.biteDepth;
  const bounceH = fx.p.bounceHeight;
  const stripes = Math.round(fx.p.stripes);
  const gritCount = Math.round(fx.p.gritCount);
  const n = fx.intensity;
  const seed = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Envelope: quick crisp contact open (0..0.1), hold settled crescent (0.1..0.78), clean close to zero by 0.94.
  const holdEnd = 0.78;
  const deckScale = (u: number): number => {
    if (u < 0.09) return 0.4 + 0.6 * ease.outBack(u / 0.09);
    if (u <= holdEnd) return 1;
    const s = 1 - ease.in(clamp01((u - holdEnd) / (0.94 - holdEnd)));
    if (flat && s < 0.24) return 0;
    return s;
  };
  const deckAlpha = flat ? 1 : keys([0, 0], [0.07, 1], [holdEnd, 1], [0.95, 0]);

  const chipPaint = fx.look.backdrop === 'light'
    ? (['primary', 'secondary'] as const)
    : (['core', 'primary', 'secondary'] as const);

  // ---- Painted timber start ramp deck with plank seams, diagonal hazard stripes & tyre tread bite mark.
  fx.shape(timberRamp, {
    name: 'rampDeck', space: 'ground', dur: DUR,
    size: (u) => rampW * deckScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.14 : 0.04,
    alpha: deckAlpha,
    p: { bite, stripes, reveal: ramp(0.1, 1, ease.outCubic), seed },
  });

  // ---- Pressed gravel bite ring expanding outward from under the tread and settling into a crescent ridge.
  const crescentQuad = spread * 1.06;
  fx.shape(gravelBiteRing, {
    name: 'gravelCrescent', space: 'ground', at: 0.03, dur: DUR - 0.03,
    pos: [0.16 * spread, 0],
    size: (u) => crescentQuad * deckScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.25 : 0.06,
    alpha: deckAlpha,
    p: {
      spread: ramp(0.24, 0.74, ease.outCubic),
      bite,
      settle: ramp(0.05, 1, ease.outCubic),
      seed,
    },
  });

  // ---- Initial contact bite shock ring expanding outward as the tyre presses onto the timber edge.
  if (flat) {
    fx.shape(solidRing, {
      name: 'biteRing', space: 'ground', at: 0.04, dur: 0.34,
      size: spread * 1.18, color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(0.11 * chunk * clamp01(0.5 + 0.4 * bite), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'biteRing', space: 'ground', at: 0.04, dur: 0.36,
      size: spread * 1.32, color: 'accent', color2: 'core', glow: 0.85,
      alpha: keys([0, 0], [0.14, 0.82 * clamp01(0.55 + 0.35 * bite)], [1, 0]),
      p: { radius: ramp(0.2 / 1.15, 0.9 / 1.15, ease.outCubic), width: ramp(0.12 / 1.15, 0.025 / 1.15, ease.out) },
    });
  }

  // ---- Bouncing gravel pebbles simulated with real gravity, multi-bounce restitution and crescent settling.
  // Honours io.density, io.gravity, io.wind and io.floor cleanly.
  if (gritCount > 0) {
    const roles: readonly ('primary' | 'secondary' | 'accent')[] = ['primary', 'secondary', 'accent'];
    fx.sim<{ spawned: boolean; list: Pebble[] }>({
      name: 'grit',
      init() {
        return { spawned: false, list: [] };
      },
      step(state, dt, t, rng, io) {
        if (!state.spawned) {
          state.spawned = true;
          const total = Math.max(4, Math.round(gritCount * io.intensity * io.density));
          for (let i = 0; i < total; i += 1) {
            // Distribute outward so bouncing pebbles settle right along the forward gravel crescent arc.
            const u = (i + 0.5) / total;
            const ang = (u - 0.5) * 2.15 + (rng.next() - 0.5) * 0.24;
            const rStart = 0.16 + rng.next() * 0.2;
            const targetR = spread * (0.72 + rng.next() * 0.24);
            const launchX = (Math.cos(ang) * targetR + 0.16 * spread - Math.cos(ang) * rStart) * (calm ? 1.55 : 2.05);
            const restY = Math.sin(ang) * targetR * 0.76;
            const popVy = (calm ? 1.6 : 2.9) * bounceH * (0.65 + 0.6 * rng.next());
            state.list.push({
              x: Math.cos(ang) * rStart + 0.05,
              y: restY + 0.04,
              vx: launchX,
              vy: popVy,
              restY,
              size: (pix ? 0.068 : 0.054) + rng.next() * 0.042,
              rot: rng.next() * TAU,
              spin: calm ? 0 : (rng.next() - 0.5) * 14,
              role: roles[i % 3] ?? 'primary',
              born: 0.03 + rng.next() * 0.08,
              rand: rng.next(),
            });
          }
        }
        const grav = 11.8 * io.gravity;
        const bounceK = io.floor ? io.floor.bounce : 0.46;
        const fricK = io.floor ? io.floor.friction : 0.64;
        for (const p of state.list) {
          if (t >= p.born) {
            p.vx += io.wind * dt;
            p.vy -= grav * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.spin * dt;
            const floorY = io.floor !== null ? io.floor.y : p.restY;
            if (p.y <= floorY) {
              p.y = floorY;
              if (p.vy < -0.25) {
                p.vy = -p.vy * bounceK;
                p.vx *= fricK;
                p.spin *= 0.55;
              } else {
                p.vy = 0;
                p.vx *= Math.max(0, 1 - 6.5 * dt);
                p.spin *= Math.max(0, 1 - 8 * dt);
              }
            }
          }
        }
      },
      draw(state, pen, t) {
        const uAll = t / DUR;
        // Shrink cleanly away before the end of DUR so zero pebbles pop or linger.
        const out = uAll <= holdEnd ? 1 : Math.max(0, 1 - ease.in(clamp01((uAll - holdEnd) / (0.93 - holdEnd))));
        if (out <= 0.05) return;
        const visScale = flat && out < 0.25 ? 0 : out;
        if (visScale <= 0) return;
        for (const p of state.list) {
          if (t >= p.born) {
            pen.mark({
              x: p.x,
              y: p.y,
              size: p.size * visScale,
              sprite: 'shard',
              color: p.role,
              alpha: flat ? 1 : out,
              rot: pix ? 0 : p.rot,
              aspect: pix ? 1.1 : 1.35,
              glow: soft ? 0.35 : 0,
              rand: p.rand,
            });
          }
        }
      },
    });
  }

  // ---- Fast gravel chips flicked sharply outward off the tyre tread under real positive gravity.
  if (fx.p.chips > 0) {
    fx.sprites({
      name: 'chips', at: 0.04, sprite: 'shard', count: fx.p.chips * n, emit: 0.08,
      life: [0.3, 0.52], from: { shape: 'arc', r: 0.26 * spread, a0: -1.1, a1: 1.1 },
      dir: 0.55, spread: 1.1, speed: [1.8 * spread, 3.4 * spread], gravity: 10.5, drag: 1.4,
      size: [0.048, 0.082], aspect: pix ? [1, 1.3] : [1.4, 2.3], rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-10, 10],
      sizeOver: pix ? keys([0, 0.7], [0.2, 1], [0.8, 0.75], [1, 0]) : fall(0.45),
      alphaOver: pix ? undefined : fall(0.55),
      color: chipPaint, glow: 0.5,
    });
  }

  // ---- Dry ramp chalk & gravel dust kicked out from beneath the tread.
  if (fx.p.dustCount > 0) {
    const puffScale = Math.sqrt(spread) / Math.sqrt(chunk);
    fx.sprites({
      name: 'dust', at: 0.05, sprite: 'puff', count: fx.p.dustCount * n, emit: 0.14,
      life: [0.38, 0.64], from: { shape: 'arc', r: 0.34 * spread, a0: -1.25, a1: 1.25 },
      dir: 0.2, spread: 1.45, speed: [0.85 * spread, 1.9 * spread], gravity: -0.85, drag: 2.6,
      size: [0.18 * puffScale, 0.3 * puffScale],
      sizeOver: flat ? keys([0, 0.4], [0.22, 1], [0.72, 0.85], [1, 0]) : ramp(0.55, 1.3, ease.outCubic),
      rot: [0, TAU], spin: calm ? 0 : [-1.2, 1.2],
      color: ['primary', 'secondary'], alpha: flat ? 0.74 : 0.48, alphaOver: pix ? undefined : fade(0.12, 0.45),
      glow: 0.08, each: (p) => gritty(p, 0.35 + 0.35 * p.u),
    });
  }

  // ---- Start-line lamp sheen lighting the timber ramp briefly as the tyre bites in.
  fx.light({
    name: 'light', dur: DUR, pos: [0.15 * spread, 0.3], color: 'primary', radius: 2.6 * spread + 0.8,
    intensity: keys([0, 0.2], [0.1, 0.95], [0.45, 0.45], [holdEnd, 0.25], [0.95, 0]),
  });

  // ---- Tyre gravel crunch & subtle ramp thump feel.
  fx.sound('hit', { at: 0.03, volume: 0.48, pitch: 0.72 });
  fx.sound('whoosh', { at: 0.08, volume: 0.35, pitch: 1.1 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.06 * clamp01(bite * 0.75), zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'vehicle.rally-stage-start-ramp',
  title: 'Rally Stage Start Ramp',
  category: 'vehicle',
  kind: 'spray',
  objects: ['rampDeck'],
  use: 'A rally tyre rolls onto a painted timber start ramp, pressing a gravel bite ring outward as loose pebbles bounce and settle into a neat crescent along the ramp edge.',
  find: {
    en: ['rally ramp', 'gravel bite', 'tyre launch', 'start ramp', 'gravel crescent', 'rally start', 'loose grit', 'timber ramp', 'wheel spin'],
    zh: ['拉力发车台', '碎石飞溅', '轮胎抓地', '木质发车坡', '砂石弧', '赛车起步'],
  },
  events: ['dash', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  center: [0.25, 0.2],
  // At rampWidth 2.2, ringSpread 2.2 and bounceHeight 1.8, ramp, gravel bounce and chips fit within 4.1 units.
  extentMax: 4.1,
  elemental: true,
  source: 'rally-stage-start-ramp/ramp-gravel-bite-ring',
  params: {
    biteDepth: { default: 1, min: 0.35, max: 2, about: 'Depth and boldness of the tyre tread imprint and pressed gravel crescent.' },
    gritCount: { default: 24, min: 0, max: 52, about: 'Loose gravel pebbles kicked out to bounce and settle into a crescent; 0 for none.' },
    ringSpread: { default: 1.35, min: 0.75, max: 2.2, about: 'How far outward from the tyre tread the gravel bite ring and crescent spread, in units.' },
    rampWidth: { default: 1.45, min: 0.85, max: 2.2, about: 'Half-size of the painted timber start ramp deck in units.' },
    bounceHeight: { default: 1, min: 0.4, max: 1.8, about: 'How high the loose gravel pebbles bounce before settling along the ramp edge.' },
    dustCount: { default: 12, min: 0, max: 28, about: 'Puffs of dry chalk and gravel dust kicked out from under the tyre; 0 for none.' },
    stripes: { default: 5, min: 3, max: 9, about: 'Number of painted diagonal rally hazard chevrons along the ramp edge; rounded to a whole number.' },
    chips: { default: 10, min: 0, max: 24, about: 'Fast high-flying gravel chips flicked sharply off the tread; 0 for none.' },
  },
  variants: {
    wetTarmac: {
      about: 'A rain-slick dusk start ramp: cool blue-slate planks, bright cyan hazard stripes, low heavy grit and light mist.',
      colors: ['#63b8ff', '#1f365c', '#54f0ff'],
      params: { bounceHeight: 0.55, dustCount: 6, biteDepth: 1.5, ringSpread: 1.15 },
    },
    heavyLaunch: {
      about: 'A full-throttle rally launch: wide timber ramp, deep tread bite, high-bouncing gravel spray and thick chalk dust.',
      colors: ['#ff9c2a', '#6b2a10', '#ffe34d'], shake: 1.5,
      params: { rampWidth: 1.9, biteDepth: 1.85, gritCount: 46, ringSpread: 1.9, bounceHeight: 1.55, dustCount: 24, chips: 20 },
    },
    redClay: {
      about: 'A dusty red-earth stage start: warm terracotta clay dust, ochre gravel crescent, nine fine stripes and no fast chips.',
      colors: ['#e86e38', '#752010', '#ffd066'], speed: 0.88,
      params: { stripes: 9, dustCount: 22, chips: 0, ringSpread: 1.6 },
    },
    cleanDeck: {
      about: 'A swept wooden ramp with a crisp tyre tread imprint and neatly bouncing pebbles, with all dust switched off.',
      params: { dustCount: 0, gritCount: 16, bounceHeight: 0.7, biteDepth: 1.4 }, volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
