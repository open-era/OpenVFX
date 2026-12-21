import { defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { halfpipeWall } from '../../shapes/ice-snowboard-halfpipe-wall-lip.ts';

type Param =
  | 'swellHeight'
  | 'radiusTightness'
  | 'driftRate'
  | 'wallWidth'
  | 'corduroy'
  | 'lipGlow'
  | 'crystals'
  | 'glints';

// 2 seconds = 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.54;

/**
 * Closing curve over the release (0 at stop, 1 at end): settles smoothly and shuts cleanly before the end
 * so flat themes show no lingering grey ghost or stray pixel.
 */
function closeIn(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.74)));
}

/**
 * Shared builder for normal and reduced-motion plays. `calm` reduces spindrift wind speed, softens the crest
 * shimmer, and keeps the sculpted halfpipe transition wall, lip highlight and cold wind sound clear.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const W = fx.p.wallWidth * k;
  const swell = fx.p.swellHeight;
  const tight = fx.p.radiusTightness;
  const ribs = Math.round(fx.p.corduroy);
  const lip = fx.p.lipGlow;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const puffBase = 1 / Math.sqrt(chunk);
  const lightSoft = soft && fx.look.backdrop === 'light';
  const snowCore: Role = lightSoft ? 'accent' : 'core';

  const breathe = pulse(1);
  const quadW = W * 1.12;
  const quadH = (0.95 + 0.28 * swell) * k;
  const floorY = -0.58 * quadH;
  const crestUvY = Math.min(0.78, Math.max(-0.05, -0.18 + 0.62 * swell));
  const crestY = crestUvY * quadH;
  const lipX = 0.54 * quadW;

  const shrinkOut = { size: keys([0, 1], [0.28, 0]) };
  const flatWallClose = flat
    ? { size: (e: number) => (closeIn(e) < 0.28 ? 0 : closeIn(e)) }
    : { size: closeIn };

  // ---- 1. Sculpted Halfpipe Snow Wall & Groomed Transition (`wall`).
  const introOpen = (u: number): number => 0.45 + 0.55 * ease.outBack(u);
  fx.shape(halfpipeWall, {
    name: 'wall', loop: false, dur: OPEN, size: [quadW, quadH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.32 * lip : 0,
    alpha: flat ? 1 : (u) => (u < 1 ? fade(0.08, 0)(u) : 0),
    p: { swell, tight, ribs, lip, open: introOpen },
  });
  fx.shape(halfpipeWall, {
    name: 'wall', at: OPEN, size: [quadW, quadH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.32 * lip : 0,
    p: {
      swell: (u) => swell * (0.97 + (calm ? 0.02 : 0.05) * breathe(u)),
      tight,
      ribs,
      lip: (u) => lip * (0.88 + 0.12 * breathe(u)),
      open: 1,
    },
    close: flatWallClose,
  });

  // ---- 2. Razor Coping Lip & Wind-Drift Crest Ribbon (`crest`): traces up the curved wall and streams off the lip.
  const crestW = (0.05 + 0.045 * lip) * (flat ? Math.sqrt(chunk) : 1);
  fx.ribbon({
    name: 'crest', at: OPEN,
    path: (s, u) => {
      const b = breathe(u);
      // s in 0..0.7 climbs the curved transition wall to the lip; 0.7..1 whips spindrift smoothly off the crest.
      if (s <= 0.7) {
        const t = s / 0.7;
        const x = (-0.42 + 0.96 * t) * quadW;
        const y = floorY + (crestY - floorY) * (t ** tight) + 0.02 * quadH;
        return [x, y];
      }
      const tail = (s - 0.7) / 0.3;
      const x = lipX + tail * (0.52 + 0.12 * b) * quadW;
      const y = crestY + (0.03 + 0.16 * Math.sin(tail * Math.PI * 0.85) + 0.05 * b) * quadH;
      return [x, y];
    },
    width: (u) => crestW * (0.85 + 0.22 * breathe(u)),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['secondary', 'accent', snowCore],
    alpha: flat ? 1 : (u) => (0.55 + 0.4 * lip) * (0.85 + 0.15 * breathe(u)),
    glow: soft ? 0.92 * lip : 0,
    segments: 16,
    close: flat
      ? { size: keys([0, 1], [0.38, 0.55], [0.48, 0]), alpha: keys([0, 1], [0.479, 1], [0.48, 0]) }
      : { size: keys([0, 1], [0.4, 0.42], [0.54, 0]), alpha: keys([0, 1], [0.54, 0]) },
  });

  // ---- 3. Wind-Blown Lip Spindrift (`spindrift`): snow puffs streaming cleanly off the sharp coping lip.
  const driftRate = fx.p.driftRate * n;
  if (driftRate > 0) {
    fx.sprites({
      name: 'spindrift', sprite: 'puff', rate: driftRate, life: [0.65, 1.0],
      from: { shape: 'line', from: [lipX - 0.08 * quadW, crestY - 0.02 * quadH], to: [lipX + 0.14 * quadW, crestY + 0.06 * quadH] },
      dir: 0.36, spread: 0.52,
      speed: calm ? [0.65, 1.2] : [1.3, 2.45],
      drag: 1.85,
      gravity: calm ? 0.85 : 1.65,
      wobble: { amp: 0.06, freq: 1.5 },
      size: [0.13 * puffBase, 0.22 * puffBase],
      sizeOver: flat
        ? keys([0, 0.45], [0.18, 1.02], [0.64, 0.58], [0.68, 0])
        : keys([0, 0.32], [0.22, 1.12], [1, 0.25]),
      rot: [0, 6.28],
      spin: calm ? [-0.6, 0.6] : [-1.8, 1.8],
      alpha: soft ? 0.8 : 1,
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.45),
      color: [snowCore, 'primary', 'secondary', 'secondary'],
      glow: soft ? 0.45 : 0,
      close: shrinkOut,
    });
    // Opening snow crest puff as the halfpipe wall rises into place.
    fx.sprites({
      name: 'spindrift', loop: false, sprite: 'puff', count: Math.max(3, Math.round(fx.p.driftRate * 0.35)) * n,
      emit: 0.14, life: [0.32, 0.5],
      from: { shape: 'line', from: [lipX - 0.08 * quadW, crestY - 0.02 * quadH], to: [lipX + 0.12 * quadW, crestY + 0.04 * quadH] },
      dir: 0.4, spread: 0.75, speed: [1.0, 2.0], drag: 2.1, gravity: 1.5,
      size: [0.13 * puffBase, 0.22 * puffBase],
      sizeOver: flat ? keys([0, 0.48], [0.2, 1], [0.66, 0.6], [0.7, 0]) : keys([0, 0.35], [0.22, 1.1], [1, 0.2]),
      alpha: soft ? 0.78 : 1, alphaOver: flat ? fade(0, 0) : fade(0.1, 0.45),
      color: [snowCore, 'primary', 'secondary'], glow: soft ? 0.45 : 0,
    });
  }

  // ---- 4. Whipped Ice Crystals (`crystals`): sharp snow needles skimming off the lip and arcing downward.
  const crystalRate = fx.p.crystals * n;
  const crystalSize = pix ? [0.058, 0.088] as const : [0.05, 0.088] as const;
  if (crystalRate > 0) {
    fx.sprites({
      name: 'crystals', sprite: 'spark', rate: crystalRate, life: [0.5, 1.0],
      from: { shape: 'line', from: [lipX - 0.28 * quadW, crestY - 0.14 * quadH], to: [lipX + 0.18 * quadW, crestY + 0.05 * quadH] },
      dir: 0.45, spread: 0.78,
      speed: calm ? [0.75, 1.4] : [1.45, 2.7],
      drag: 2.2,
      gravity: calm ? 1.8 : 3.5,
      size: crystalSize,
      aspect: calm ? [1.6, 2.5] : [2.1, 3.5],
      sizeOver: flat
        ? keys([0, 0.5], [0.18, 1], [0.64, 0.6], [0.68, 0])
        : keys([0, 0.35], [0.16, 1], [0.76, 0.65], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.38),
      color: [snowCore, 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
    // Crisp parting flurry when the effect stops.
    fx.sprites({
      name: 'crystals', when: 'stop', sprite: 'spark', count: Math.max(3, Math.round(fx.p.crystals * 0.4)) * n,
      emit: 0.08, life: [0.2, 0.28],
      from: { shape: 'line', from: [lipX - 0.15 * quadW, crestY - 0.04 * quadH], to: [lipX + 0.16 * quadW, crestY + 0.04 * quadH] },
      dir: 0.48, spread: 1.0, speed: [1.1, 2.1], drag: 2.3, gravity: 3.1,
      size: crystalSize, aspect: [1.8, 3.0],
      sizeOver: keys([0, 1], [0.62, 0.68], [0.82, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.4),
      color: [snowCore, 'accent', 'secondary'],
      glow: 1,
    });
  }

  // ---- 5. Cold Alpine Lip Glints (`glints`): crisp frost sparkles catching the light along the coping edge.
  const glintRate = fx.p.glints * n;
  const glintSize = pix ? [0.095, 0.15] as const : [0.1, 0.185] as const;
  if (glintRate > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', rate: glintRate, life: [0.5, 1.0],
      from: { shape: 'line', from: [lipX - 0.42 * quadW, crestY - 0.24 * quadH], to: [lipX + 0.24 * quadW, crestY + 0.02 * quadH] },
      speed: [0.04, 0.15], drag: 2.5,
      size: glintSize,
      sizeOver: flat
        ? keys([0, 0.35], [0.22, 1], [0.64, 0.6], [0.68, 0])
        : keys([0, 0.18], [0.22, 1], [0.72, 0.8], [1, 0]),
      rot: pix ? 0 : [0, 1.5],
      spin: calm || pix ? 0 : [-1.4, 1.4],
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.36),
      color: [snowCore, 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 6. Cold Crest Reflection Light & Alpine Wind Sounds.
  fx.light({
    name: 'light', at: OPEN, pos: [lipX * 0.6, crestY], color: 'primary',
    intensity: (u) => (0.55 + 0.35 * lip) * (0.85 + 0.15 * breathe(u)),
    radius: W * 2.5,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });
  fx.sound('whoosh', { volume: 0.45, pitch: 1.15 });
  fx.sound('rain', { loop: true, volume: 0.26, pitch: 1.45 });
  fx.sound('whoosh', { when: 'stop', volume: 0.38, pitch: 0.95 });
}

export default defineEffect({
  id: 'ice.snowboard-halfpipe-wall-lip',
  title: 'Snowboard Halfpipe Wall Lip',
  category: 'ice',
  kind: 'spray',
  objects: ['wall'],
  source: 'snowboard-halfpipe-wall-lip/transition-radius-snow-swell',
  use: 'A curved snowboard halfpipe transition wall banks up into a firm wind-groomed coping lip shedding cold spindrift: play on a snow ramp or course lip and stop when cleared.',
  find: {
    en: ['halfpipe', 'snowboard', 'snow wall', 'coping lip', 'snow bank', 'transition radius', 'spindrift', 'corduroy snow', 'ice ramp'],
    zh: ['U型池', '单板滑雪', '雪墙', '坡沿', '雪浪', '压雪纹', '风吹雪'],
  },
  events: ['weather.snow', 'slide'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  center: [0.22, 0.08],
  // At max params (wallWidth 2.0, swellHeight 1.55, driftRate 34) the wall and lip spindrift stay inside 3.45 units.
  extentMax: 3.45,
  elemental: true,
  params: {
    swellHeight: { default: 1.0, min: 0.45, max: 1.55, about: 'Height of the banked snow wall crest rising above the flat halfpipe floor.' },
    radiusTightness: { default: 2.2, min: 1.15, max: 3.6, about: 'Curvature of the halfpipe transition wall: 1.15 is a long mellow ramp, 3.6 a steep vertical lip.' },
    driftRate: { default: 14, min: 0, max: 34, about: 'Wind-blown snow spindrift puffs streaming off the lip crest per second; 0 for none.' },
    wallWidth: { default: 1.35, min: 0.8, max: 2.0, about: 'Half-width of the halfpipe wall cross-section in units.' },
    corduroy: { default: 6, min: 3, max: 12, about: 'Number of groomed snow corduroy ribs curving along the packed transition face; rounded to a whole number.' },
    lipGlow: { default: 0.85, min: 0.25, max: 1.0, about: 'Sharpness and brightness of the frozen coping lip catching the cold sky light.' },
    crystals: { default: 14, min: 0, max: 32, about: 'Ice crystal sparks whipping off the lip and arcing downward per second; 0 for none.' },
    glints: { default: 7, min: 0, max: 20, about: 'Cold alpine sun glints twinkling along the sharp coping crest per second; 0 for none.' },
  },
  variants: {
    superpipe: {
      about: 'Olympic night superpipe: towering glacial blue wall with steep vertical lip, bright coping and brisk spindrift.',
      colors: ['#8ce2ff', '#1b4482', '#e8fbff', '#ffffff'],
      params: { swellHeight: 1.48, radiusTightness: 3.3, wallWidth: 1.75, lipGlow: 1, driftRate: 24, crystals: 26 },
    },
    alpineSunset: {
      about: 'Golden-hour alpine crest: warm peach-gold sun catching a mellow powder transition above deep violet snow shade.',
      colors: ['#ffc285', '#4c3278', '#fff2b0', '#fffaf2'],
      params: { swellHeight: 0.95, radiusTightness: 1.5, corduroy: 8, driftRate: 18, glints: 16 },
      speed: 0.8,
    },
    blueIce: {
      about: 'Hard-frozen glacial ice lip: razor-sharp cyan coping shedding dense crystal shards with no soft spindrift.',
      colors: ['#4cd4ff', '#143366', '#9efff0', '#f5ffff'],
      params: { radiusTightness: 3.1, lipGlow: 1, driftRate: 0, crystals: 30, glints: 18, corduroy: 4 },
      parts: { spindrift: { off: true } },
    },
    freshGroom: {
      about: 'Freshly raked morning corduroy: fine parallel grooming ribs on a gentle slope with calm minimal drift.',
      scale: 0.85,
      params: { swellHeight: 0.72, radiusTightness: 1.35, corduroy: 11, driftRate: 6, crystals: 4, glints: 10 },
    },
    stormCornice: {
      about: 'Wind-scoured blizzard cornice: huge snow bank buffeted by heavy spindrift clouds and fast crystal spray.',
      colors: ['#c4d8f2', '#2f4569', '#82e6ff', '#ffffff'],
      params: { swellHeight: 1.45, wallWidth: 1.85, driftRate: 32, crystals: 28, corduroy: 5 },
      speed: 1.25,
    },
    sunlitHollow: {
      about: 'A low sunken snow hollow with a bright warm sun-facing lip and a deep blue shaded interior.',
      colors: ['#ffdf96', '#15254f', '#ffd166', '#fff9e6'],
      params: { swellHeight: 0.45, radiusTightness: 1.15, wallWidth: 2, corduroy: 4, lipGlow: 1, driftRate: 3, crystals: 5, glints: 20 },
      speed: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
