import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { harbourSignalMast, stormSignalHoist } from '../../shapes/weather-storm-signal-flags.ts';

type Params =
  | 'hoistSpeed'
  | 'flagCount'
  | 'rippleWidth'
  | 'mastScale'
  | 'gustReach'
  | 'snapGleam'
  | 'sprayAmount'
  | 'mistCount';

const DURATION = 1.45;

/** Clean pop-in and shrink-out envelope ending well before DURATION with zero lingering pixels. */
function cleanWindow(flat: boolean): (u: number) => number {
  return (u) => {
    const s = u < 0.08
      ? 0.32 + 0.68 * ease.outBack(u / 0.08)
      : u < 0.78
        ? 1
        : 1 - ease.in(Math.min(1, (u - 0.78) / 0.15));
    const cutoff = flat ? 0.28 : 0.08;
    return s < cutoff ? 0 : s;
  };
}

/** Stepped manual-pull hoist curve: climbs one hand-over-hand tug at a time, then locks at masthead. */
function steppedHoist(u: number): number {
  const t = clamp01(u);
  const steps = 3;
  const scaled = t * steps;
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const pull = ease.outCubic(clamp01(frac / 0.76));
  return clamp01((idx + pull) / steps);
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const hoistSpd = fx.p.hoistSpeed;
  const flags = Math.round(fx.p.flagCount);
  const rip = fx.p.rippleWidth;
  const mastS = fx.p.mastScale;
  const gustR = fx.p.gustReach;
  const gleamS = fx.p.snapGleam;
  const k = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const hot: Role = onDark ? 'core' : 'accent';
  const win = cleanWindow(flat);

  // Beat 1: stepped hoist pulls the storm flag(s) up the wooden pole.
  // Beat 2: arrival at masthead -> crisp fold snap + brass gleam + gust ribbon + sea spray!
  const hoistDur = Math.min(0.84, Math.max(0.28, 0.56 / hoistSpd));
  const snapAt = 0.06 + hoistDur;
  const mastDur = DURATION * 0.88;
  const mastX = -0.22;
  const mastY = -0.02;
  const heroSize = mastS * 1.32;

  // 1. Harbour gale mist puffs drifting low along the stone quay behind the mast & flags (buoyant negative gravity).
  const mistTotal = Math.round(fx.p.mistCount * k);
  if (mistTotal > 0) {
    fx.sprites({
      name: 'galeMist',
      at: 0.08,
      sprite: 'puff',
      count: mistTotal,
      emit: Math.min(0.56, snapAt + 0.06),
      life: [0.3, 0.48],
      from: {
        shape: 'line',
        from: [mastX - 0.18 * mastS, mastY - 0.62 * mastS],
        to: [mastX + 0.68 * mastS, mastY - 0.54 * mastS],
      },
      dir: 0.14,
      spread: 0.36,
      speed: [0.7 * gustR, 1.5 * gustR],
      gravity: -0.78,
      drag: 1.45,
      size: flat ? [0.1, 0.18] : [0.16, 0.28],
      sizeOver: pix
        ? keys([0, 0.5], [0.24, 1], [0.72, 0.85], [0.94, 0], [1, 0])
        : keys([0, 0.35], [0.28, 1], [0.76, 1.12], [0.95, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.4, 0.4] : [-1.4, 1.4],
      alpha: flat ? 1 : 0.52,
      alphaOver: pix ? undefined : fade(0.14, 0.46),
      color: ['primary', 'secondary'],
      glow: 0.35,
    });
  }

  // 2. Wooden harbour signal mast on stone quay bollard with brass masthead truck cap.
  fx.shape(harbourSignalMast, {
    name: 'harbourMast',
    dur: mastDur,
    pos: [mastX, mastY],
    size: (u) => heroSize * win(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.45,
    p: {
      tug: (u) => {
        const t = u * mastDur;
        if (t < 0.05 || t > snapAt + 0.06) return 0;
        const hu = clamp01((t - 0.05) / hoistDur);
        return (calm ? 0.35 : 1.0) * (0.45 + 0.55 * Math.sin(hu * Math.PI * 6));
      },
      gleam: (u) => {
        const t = u * mastDur;
        if (t < snapAt - 0.03) return 0;
        const gu = clamp01((t - (snapAt - 0.03)) / 0.36);
        return Math.sin(Math.PI * Math.pow(gu, 0.65));
      },
      snapGlow: gleamS,
      bloom: 0.65,
    },
  });

  // 3. Stacked square storm-signal flags climbing one hoist at a time, rippling, then snapping open at masthead!
  const flagDur = DURATION * 0.84;
  fx.shape(stormSignalHoist, {
    name: 'signalFlags',
    at: 0.04,
    dur: flagDur,
    pos: [mastX, mastY],
    size: heroSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.52,
    p: {
      hoist: (u) => {
        const t = u * flagDur + 0.04;
        return steppedHoist((t - 0.05) / hoistDur);
      },
      flags,
      ripple: calm ? Math.max(0.3, rip * 0.45) : rip,
      snap: (u) => {
        const t = u * flagDur + 0.04;
        if (t < snapAt - 0.02) return 0;
        const su = clamp01((t - (snapAt - 0.02)) / 0.28);
        return Math.sin(Math.PI * Math.pow(su, 0.55));
      },
      life: (u) => (
        u < 0.08
          ? ease.outCubic(u / 0.08)
          : u < 0.74
            ? 1
            : 1 - ease.in(clamp01((u - 0.74) / 0.16))
      ),
      bloom: 0.68,
    },
  });

  // 3. Taut halyard tension gleam running up the mast during the hoist + masthead brass snap light.
  const poleX = mastX - 0.36 * (heroSize / 1.26) + 0.095 * (heroSize / 1.26);
  const botY = mastY - 0.48 * (heroSize / 1.26);
  const topY = mastY + 0.66 * (heroSize / 1.26);
  fx.ribbon({
    name: 'halyardLine',
    at: 0.05,
    dur: hoistDur + 0.24,
    head: (u) => ease.outCubic(Math.min(1, u / 0.68)),
    tail: (u) => ease.in(clamp01((u - 0.42) / 0.48)),
    width: (u) => (0.04 + 0.045 * gleamS) * keys([0, 0.4], [0.25, 1], [0.78, 0.65], [0.92, 0], [1, 0])(u),
    taper: (s) => Math.sin(Math.PI * Math.min(1, s)),
    color: onDark ? [hot, 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
    alpha: flat ? keys([0, 1], [0.88, 1], [0.93, 0]) : keys([0, 0.88], [0.74, 0.78], [0.94, 0]),
    glow: 0.75,
    segments: 16,
    path: (s, u) => {
      const y = botY + (topY - botY) * s;
      const twang = (calm ? 0.01 : 0.055) * Math.sin(TAU * (s * 2.0 - u * 4.0)) * Math.sin(Math.PI * s);
      return [poleX + twang, y];
    },
  });

  fx.light({
    name: 'halyardLine',
    at: snapAt - 0.02,
    dur: 0.42,
    pos: [mastX - 0.28 * mastS, mastY + 0.68 * mastS],
    color: 'accent',
    intensity: keys([0, 1.3 * gleamS], [0.35, 0.8 * gleamS], [1, 0]),
    radius: mastS * 1.9,
  });

  // 5. Crisp harbour wind-gust ribbons whipping downwind (+x) across the flags as they snap open at the masthead!
  const gustDur = 0.52;
  const gustStart = mastX - 0.28 * mastS;
  const gustEnd = mastX + 0.42 * mastS + gustR * 0.95;
  for (let g = 0; g < 2; g++) {
    const yOff = (g === 0 ? 0.52 : 0.16) * mastS;
    fx.ribbon({
      name: 'gustStreak',
      at: snapAt - 0.01 + g * 0.05,
      dur: gustDur - g * 0.04,
      head: (u) => ease.outCubic(Math.min(1, u / 0.38)),
      tail: (u) => ease.in(clamp01((u - 0.3) / 0.58)),
      width: (u) => (0.068 + 0.048 * rip) * (g === 0 ? 1 : 0.78) * keys([0, 0.35], [0.22, 1], [0.76, 0.58], [0.91, 0], [1, 0])(u),
      taper: (s) => Math.sin(Math.PI * Math.min(1, s)),
      color: g === 0
        ? (onDark ? [hot, 'primary', 'accent'] : ['accent', 'primary', 'secondary'])
        : ['primary', 'secondary', 'accent'],
      alpha: flat ? keys([0, 1], [0.87, 1], [0.92, 0]) : keys([0, 0.88], [0.72, 0.76], [0.93, 0]),
      glow: 0.74,
      segments: 18,
      path: (s, u) => {
        const x = gustStart + (gustEnd - gustStart) * s;
        const amp = (calm ? 0.03 : 0.09 + 0.05 * rip) * Math.sin(Math.PI * s);
        const curl = Math.sin(TAU * (s * 1.35 - u * 2.4) + g * 1.6) * amp;
        return [x, mastY + yOff + curl];
      },
    });
  }

  // 6. Salt sea-spray droplets flicked off the snapping storm cloth under real downward gravity!
  const sprayTotal = Math.round(fx.p.sprayAmount * k);
  if (sprayTotal > 0) {
    fx.sprites({
      name: 'seaSpray',
      at: snapAt,
      sprite: 'shard',
      count: sprayTotal,
      emit: 0.16,
      life: [0.22, 0.36],
      from: {
        shape: 'line',
        from: [mastX + 0.08 * mastS, mastY + 0.54 * mastS],
        to: [mastX + 0.54 * mastS, mastY + 0.14 * mastS],
      },
      dir: 0.24,
      spread: 0.7,
      speed: [0.95 * gustR, 2.0 * gustR],
      gravity: 3.1,
      drag: 1.35,
      size: [0.082, 0.135],
      aspect: [1.45, 2.25],
      sizeOver: pix ? keys([0, 0.55], [0.22, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.4], [0.22, 1], [0.95, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.8, 0.8] : [-3.8, 3.8],
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: onDark ? [hot, 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 0.72,
    });
  }

  // ---- Timed audio & subtle tactile feel: rope hoist pull, cloth snap-open, and brass latch chime.
  fx.sound('whoosh', { at: 0.08, volume: 0.34, pitch: 0.8 + 0.15 * hoistSpd });
  fx.sound('sweep', { at: snapAt, volume: 0.54, pitch: 0.95 + 0.1 * rip });
  fx.sound('sparkle', { at: snapAt + 0.02, volume: 0.36, pitch: 1.1 + 0.12 * gleamS });
  fx.feel({ at: snapAt, shake: 0.08 });
}

export default defineEffect({
  id: 'weather.storm-signal-flags',
  title: 'Storm Signal Flags',
  category: 'weather',
  kind: 'strips',
  objects: ['harbourMast', 'signalFlags'],
  source: 'storm-signal-flags/ostrin-pole-hoist-ripple',
  use: 'Square harbour storm-signal flags climb a wooden quay pole one hoist at a time with a cloth ripple, then snap open wide at the brass masthead in a sweeping gust and spray; play for storm warnings, weather shifts or harbour alerts.',
  find: {
    en: ['storm flags', 'signal flag', 'harbour pole', 'hoist', 'halyard', 'squall', 'gale warning', 'nautical', 'weather signal', 'wind ripple'],
    zh: ['风暴信号旗', '港口旗杆', '升旗', '暴风警告', '绳索', '海风', '气象旗'],
  },
  events: ['attack.warning', 'checkpoint', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0.22, 0.02],
  // At mastScale 1.65, gustReach 2.2, rippleWidth 2.0, hoistSpeed 1.75.
  extentMax: 4.0,
  elemental: true,
  params: {
    hoistSpeed: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'Speed at which the halyard hauls the storm flags up the harbour pole to the masthead.',
    },
    flagCount: {
      default: 2, min: 1, max: 3,
      about: 'Number of stacked square storm-signal flags hoisted up the mast; rounded to a whole number.',
    },
    rippleWidth: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Amplitude and fullness of the wind ripple travelling across the flag cloth as it climbs and snaps open.',
    },
    mastScale: {
      default: 1.42, min: 0.85, max: 1.65,
      about: 'Height and scale of the wooden harbour mast, quay base and signal flags.',
    },
    gustReach: {
      default: 1.4, min: 0.7, max: 2.2,
      about: 'How far the harbour wind-gust ribbons and sea spray sweep downwind from the masthead.',
    },
    snapGleam: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Strength of the brass masthead gleam, halyard tension shimmer and fold-snap highlight.',
    },
    sprayAmount: {
      default: 20, min: 0, max: 44,
      about: 'Salt-water spray droplets flicked off the snapping signal flags under gravity; 0 for none.',
    },
    mistCount: {
      default: 14, min: 0, max: 32,
      about: 'Harbour gale mist puffs drifting downwind across the storm pole; 0 for none.',
    },
  },
  variants: {
    galeWarning: {
      about: 'Slate-blue storm cloth and deep harbour timber with crimson warning chevrons, three brisk flags and heavy spray.',
      colors: ['#5c8ab8', '#1d314d', '#f24438'],
      params: { flagCount: 3, hoistSpeed: 1.35, rippleWidth: 1.45, sprayAmount: 34 },
    },
    amberSquall: {
      about: 'Golden lighthouse-lit dusk signal on a tall mast with wide cloth ripples and bright brass masthead gleam.',
      colors: ['#e09f3e', '#2d3142', '#ffd166'],
      params: { mastScale: 1.55, rippleWidth: 1.75, snapGleam: 1.8, mistCount: 24 },
    },
    hurricaneTriple: {
      about: 'Urgent high-speed three-flag cyclone hoist snapping under fierce emerald-teal gusts and dense salt spray.',
      colors: ['#2ec4b6', '#16383d', '#ff9f1c'],
      speed: 1.25,
      params: { flagCount: 3, hoistSpeed: 1.65, gustReach: 2.1, sprayAmount: 40 },
    },
    calmHarbour: {
      about: 'A single weathered flag hoisted gently up a compact quay pole with no sea spray, mist or gust ribbons.',
      speed: 0.78,
      params: { flagCount: 1, hoistSpeed: 0.7, mastScale: 0.96, rippleWidth: 0.55, sprayAmount: 0, mistCount: 0 },
      parts: { gustStreak: { off: true } },
    },
    midnightSignal: {
      about: 'High-contrast twilight indigo storm hoist lit by vivid cyan lantern shimmer and long sweeping wind trails.',
      colors: ['#6c7cff', '#1f2041', '#48e5ff'],
      glow: 1.25,
      params: { snapGleam: 1.7, gustReach: 1.95, mistCount: 26 },
    },
    rooftopSnap: {
      about: 'A single vermilion signal flag whipped up a tall pole and snapping open in one long dry gust with a bright fold gleam and no sea spray.',
      colors: ['#e04b32', '#2a211f', '#fff1d6'],
      params: { flagCount: 1, hoistSpeed: 1.75, rippleWidth: 1.9, mastScale: 1.6, gustReach: 2.2, snapGleam: 1.9, sprayAmount: 0, mistCount: 0 },
    },
    windblownPole: {
      about: 'A bare tall harbour signal pole with no flags, its halyard shivering in long cold wind gusts as the bright brass masthead glints.',
      colors: ['#b8cbd8', '#243440', '#ffe08a'],
      glow: 1.05,
      params: { flagCount: 1, hoistSpeed: 0.55, rippleWidth: 1.85, mastScale: 1.65, gustReach: 2.2, snapGleam: 2.0, sprayAmount: 0, mistCount: 26 },
      parts: { signalFlags: { off: true }, harbourMast: { glow: 1.35, brightness: 1.05 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
