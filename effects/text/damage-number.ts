import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'rise' | 'arc' | 'arcDir' | 'role' | 'numberSize' | 'drop' | 'sparks' | 'popScale' | 'burst';

const DURATION = 0.9;
const TEXT_DUR = 0.88;
const PEAK_U = 0.52;
const POP_U = 0.08 / TEXT_DUR;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder for normal and reduced-motion plays so colours, roles and timing never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const mainRole: Role = fx.p.role >= 0.5 ? 'good' : 'bad';
  // Over a light background some themes turn core into deep ink; keep the main role as the highlight there.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb[mainRole]) ? 'core' : mainRole;

  // Alternate sideways hop by seed when arcDir is near 0; otherwise follow the requested direction.
  const side = Math.abs(fx.p.arcDir) < 0.05 ? fx.rand.sign() : Math.sign(fx.p.arcDir);
  const dirScale = Math.abs(fx.p.arcDir) < 0.05 ? 1 : 0.7 + 0.3 * Math.abs(fx.p.arcDir);

  const rise = fx.p.rise * (calm ? 0.42 : 1);
  const arcX = side * fx.p.arc * dirScale * (calm ? 0.22 : 1);
  const drop = fx.p.drop * (calm ? 0.1 : 1);
  const b = fx.p.burst * k;

  // Ballistic arc position over normalised text time u (0..1):
  // pops at (0, 0), launches up and sideways to +rise at PEAK_U, slows, then drops by `drop` while fading.
  const arcPos = (u: number): readonly [number, number] => {
    const tLat = clamp01((u - 0.02) / 0.98);
    const x = arcX * ease.outCubic(tLat);
    if (u <= PEAK_U) {
      return [x, rise * ease.outCubic(u / PEAK_U)];
    }
    const d = (u - PEAK_U) / (1 - PEAK_U);
    return [x, rise - drop * ease.in(d)];
  };

  // ---- Contact impact: a crisp starburst and snapping shock ring at (0, 0) as the blow lands.
  if (soft) {
    fx.shape(glow, {
      name: 'impact', dur: 0.25, size: 1.05 * b, color: 'secondary', color2: mainRole, glow: 0.95,
      alpha: fall(0.08, ease.out), p: { power: 1.7 },
    });
  }
  fx.shape(burst, {
    name: 'impact', dur: flat ? 0.3 : 0.26,
    size: flat
      ? (u) => 1.12 * b * keys([0, 0.52], [0.22, 1], [0.7, 0.68], [1, 0])(u)
      : ramp(0.36 * b, 0.96 * b, ease.outExpo),
    rot: fx.rand.angle(), color: 'secondary', color2: mainRole,
    alpha: flat ? 1 : fall(0.32, ease.out), glow: 0.88,
    p: { spikes: calm ? 6 : 8, sharp: flat ? 1.38 : 1.85, inner: flat ? ramp(0.55, 0.34) : ramp(0.4, 0.2), jitter: calm ? 0.18 : 0.42 },
  });
  if (flat) {
    fx.shape(solidRing, {
      name: 'impact', at: 0.01, dur: 0.3, size: 1.08 * b, color: 'accent', color2: 'accent', glow: 0,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.3, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'impact', at: 0.01, dur: 0.3, size: 1.12 * b, color: 'accent', color2: 'accent',
      alpha: fall(0.22, ease.out), glow: 0.9,
      p: { radius: ramp(0.18, 0.84, ease.outCubic), width: ramp(0.18, 0.035, ease.out), bloom: 0.85 },
    });
  }

  // ---- Arc trail: a sleek curved swoosh tracing the number's hop off the contact point.
  if (!calm) {
    const arcDur = 0.58;
    fx.ribbon({
      name: 'arc', at: 0.01, dur: arcDur, segments: 20,
      path: (s, u) => arcPos(s * Math.min(1, (0.01 + u * arcDur) / TEXT_DUR)),
      head: 1,
      tail: ramp(0, 0.98, ease.inCubic),
      width: (u) => ((flat ? 0.42 : 0.34) + 0.1 * fx.p.burst) * k * keys([0, 0.58], [0.22, 1], [0.74, 0.62], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI) ** 0.5,
      color: ['secondary', 'secondary', mainRole],
      alpha: flat ? 1 : fall(0.25, ease.out),
      glow: 0.85,
    });
  }

  // ---- Droplets: wound chips bursting outward along the hit direction and falling under real gravity.
  const sparkCount = fx.p.sparks * fx.intensity;
  if (sparkCount >= 0.5) {
    const launchDir = side > 0 ? Math.PI * 0.28 : Math.PI * 0.72;
    const speedScale = (calm ? 0.45 : 1) * Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'droplets', at: 0.01, sprite: 'shard', count: sparkCount,
      life: [0.38, 0.68], from: { shape: 'ring', r: 0.24 * b },
      dir: launchDir, spread: calm ? 0.65 : 1.1,
      speed: [3.0 * speedScale, 5.8 * speedScale],
      gravity: 7.8, drag: 2.3,
      size: flat && !pixel ? [0.135, 0.21] : [0.095, 0.16], aspect: flat && !pixel ? [1.2, 1.8] : [1.3, 2.2],
      sizeOver: keys([0, 0.72], [0.14, 1], [0.78, 0.82], [1, 0]),
      rot: 'velocity',
      color: ['secondary', 'secondary', mainRole],
      alphaOver: flat ? fade(0.02, 0) : fade(0.04, 0.35),
      glow: 0.9,
    });

    // Crisp impact glints popping around the contact point and peak with the accent role.
    const glintCount = Math.max(3, Math.round(sparkCount * 0.7));
    fx.sprites({
      name: 'glints', at: 0.01, sprite: 'flare', count: glintCount,
      life: [0.34, 0.58], from: { shape: 'ring', r: 0.32 * b },
      dir: launchDir, spread: calm ? 1.4 : 2.8,
      speed: [2.1 * speedScale, 4.3 * speedScale],
      gravity: 3.6, drag: 3.0,
      size: flat && !pixel ? [0.155, 0.24] : [0.135, 0.22], sizeOver: bump(0.26),
      rot: [0, 1.5], spin: calm ? 0 : [-3.5, 3.5],
      color: flat ? ['accent', 'accent', 'accent'] : ['accent', 'accent', hot],
      alphaOver: flat ? fade(0.02, 0) : fade(0.04, 0.32),
      glow: 0.95,
    });
  }

  // ---- The damage number: pops at 1.3x on (0, 0), settles in 0.08 s, arcs up & sideways, drops as it fades.
  const intensityScale = Math.min(1.5, 0.72 + 0.28 * fx.intensity);
  const baseHeight = 0.88 * fx.p.numberSize * intensityScale;
  const popPeak = calm ? 1 + (fx.p.popScale - 1) * 0.25 : fx.p.popScale;
  const sizeCurve = (u: number): number => {
    if (u <= POP_U) {
      return baseHeight * (popPeak - (popPeak - 1) * ease.outCubic(u / POP_U));
    }
    if (flat) {
      // Flat themes have no smooth alpha fade: shrink crisply and vanish while digits are still clean.
      if (u <= 0.66) return baseHeight;
      if (u >= 0.84) return 0;
      return baseHeight * (1 - 0.52 * ease.in((u - 0.66) / 0.18));
    }
    if (u <= 0.57) return baseHeight;
    return baseHeight * (1 - 0.18 * ease.in((u - 0.57) / 0.43));
  };
  const rotCurve = calm
    ? 0
    : (u: number): number => {
      const lean = 0.14 * (0.7 + 0.3 * fx.p.popScale);
      if (u <= 0.36) return -side * lean * (1 - ease.outCubic(u / 0.36));
      return -side * 0.06 * ease.in((u - 0.36) / 0.64);
    };

  fx.text({
    name: 'number', at: 0, dur: TEXT_DUR,
    size: sizeCurve,
    pos: arcPos,
    rot: rotCurve,
    color: mainRole,
    alpha: flat ? 1 : fall(0.56, ease.in),
  });

  fx.light({
    name: 'light', dur: 0.22, color: mainRole,
    intensity: ramp(1.15 * k, 0, ease.out), radius: 2.4 * b,
  });

  // Bigger damage (higher intensity) adds a punchier brief camera shake and short hit-stop.
  const shake = Math.min(0.42, 0.055 * fx.intensity * fx.intensity);
  const hitstop = fx.intensity >= 1.35 ? Math.min(55, Math.round(24 * (fx.intensity - 0.85))) : 0;
  fx.feel({ shake, hitstop });

  fx.sound('pop', { pitch: fx.p.role >= 0.5 ? 1.24 : 0.98 / Math.sqrt(k), volume: Math.min(1.3, 0.78 * k) });
  fx.sound('hit', { pitch: fx.p.role >= 0.5 ? 1.38 : 1.0, volume: Math.min(1.2, 0.32 * k) });
}

export default defineEffect({
  id: 'text.damage-number',
  title: 'Damage number',
  category: 'text',
  use: 'A hit lands on a target and pops a damage or healing number off the contact point. Pass the amount as text and scale heavy hits with intensity.',
  find: {
    en: ['damage number', 'floating damage', 'combat text', 'hit number', 'damage popup', 'heal number', 'crit number', 'floating combat text'],
    zh: ['伤害数字', '飘字', '战斗飘字', '扣血数字', '治疗数字', '暴击数字', '受击数值'],
  },
  events: ['hit.light', 'hit.heavy', 'hit.crit', 'player.hurt'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0, 0.55],
  // At max rise (2.2), arc (1.8), numberSize (1.75), burst (1.8) and sparks (20), digits and droplets reach ~2.8 units.
  extentMax: 3.4,
  kind: 'glyph',
  objects: [],
  needs: ['text'],
  params: {
    rise: { default: 1.35, min: 0.4, max: 2.2, about: 'How high the number climbs at the peak of its arc, in units.' },
    arc: { default: 0.92, min: 0.25, max: 1.8, about: 'How far sideways the number arcs off the contact point, in units.' },
    arcDir: { default: 0, min: -1, max: 1, about: 'Sideways hop direction: negative goes left, positive goes right, 0 alternates by seed.' },
    role: { default: 0, min: 0, max: 1, about: 'Colour role: 0 uses bad (damage), 1 uses good (healing).' },
    numberSize: { default: 1, min: 0.55, max: 1.75, about: 'Base cap height of the number; 2 is twice as tall.' },
    drop: { default: 0.55, min: 0.1, max: 1.1, about: 'How far the number drops back down after its peak while fading, in units.' },
    sparks: { default: 8, min: 0, max: 20, about: 'How many small impact droplets and glints burst from the hit point; 0 for none.' },
    popScale: { default: 1.3, min: 1.0, max: 1.85, about: 'Initial pop scale at the contact point before settling to full size in 0.08 s.' },
    burst: { default: 1, min: 0.4, max: 1.8, about: 'Size of the contact impact flash and burst behind the number.' },
  },
  variants: {
    crit: {
      about: 'A critical strike in blazing gold: oversized snapping digits, a high wide arc, a bright burst and extra sparks.',
      colors: ['#ffd23f', '#ff7a1a', '#fff4a8'],
      params: { numberSize: 1.5, popScale: 1.75, rise: 1.85, arc: 1.4, burst: 1.6, sparks: 18 },
      shake: 2.2, volume: 1.25,
    },
    heal: {
      about: 'A green healing number rising gently with soft glints and no harsh contact burst.',
      params: { role: 1, rise: 1.5, arc: 0.45, drop: 0.15, popScale: 1.15, burst: 0.5, sparks: 6 },
      parts: { impact: { off: true } }, speed: 0.85, gravity: 0.3,
    },
    poison: {
      about: 'A sluggish toxic tick in acid green: compact digits that drop quickly with heavy droplets.',
      colors: ['#9be622', '#3f6e08', '#e6ff73'],
      params: { numberSize: 0.78, rise: 0.7, arc: 0.5, drop: 0.75, popScale: 1.05, burst: 0.55, sparks: 5 },
      speed: 0.8, gravity: 1.4,
    },
    chip: {
      about: 'A light grazing hit: small, quick and clean with no arc trail, for rapid multi-hit combos.',
      params: { numberSize: 0.68, rise: 0.8, arc: 0.65, drop: 0.3, sparks: 3, burst: 0.5 },
      parts: { arc: { off: true } }, speed: 1.2, volume: 0.6,
    },
    overkill: {
      about: 'A heavy finishing blow in crimson and violet: huge digits, wide arc, strong drop and a shower of shards.',
      colors: ['#ff245b', '#7a1cff', '#ffb84d'],
      params: { numberSize: 1.7, popScale: 1.8, rise: 2.0, arc: 1.55, drop: 0.85, burst: 1.7, sparks: 20 },
      speed: 0.82, shake: 2.5, volume: 1.35,
    },
    melt: {
      about: 'A melting damage number in oozing violet: the digits sag straight downward and drip heavy drops away with no burst or trail.',
      colors: ['#b06bff', '#5a21b8', '#f0d9ff'],
      params: { numberSize: 1.1, rise: 0.4, arc: 0.3, drop: 1.1, popScale: 1.05, burst: 0.5, sparks: 17 },
      parts: { impact: { off: true }, arc: { off: true }, glints: { off: true }, droplets: { size: 1.4 } },
      speed: 0.78, gravity: 2.4, volume: 0.85,
    },
    confetti: {
      about: 'A party pop where bright paper snippets tumble out and flutter slowly sideways around the damage number.',
      colors: ['#ff4fa3', '#35d6ff', '#ffe23f'],
      params: { rise: 1.55, arc: 0.85, drop: 0.4, popScale: 1.45, burst: 0.8, sparks: 20 },
      parts: {
        impact: { off: true },
        arc: { off: true },
        droplets: { sprite: 'square', size: 1.85, density: 1.2, glow: 0.45 },
        glints: { sprite: 'diamond', size: 1.35, glow: 0.7 },
      },
      gravity: 0.32, wind: 2.0, speed: 0.78, volume: 0.95,
    },
    embers: {
      about: 'A smoldering damage number in ember red-orange that fades slowly with a strong warm glow and drifting hot motes.',
      colors: ['#ff3d12', '#ff7a1e', '#ffd47a'],
      params: { rise: 1.25, arc: 0.72, drop: 0.35, numberSize: 1.12, popScale: 1.22, burst: 1.15, sparks: 20 },
      parts: {
        droplets: { sprite: 'glow', size: 1.55, glow: 1.6, density: 1.4 },
        glints: { glow: 1.55, size: 1.3, density: 1.25 },
        impact: { glow: 1.25 },
        arc: { glow: 1.3 },
      },
      glow: 1.45, gravity: 0.38, speed: 0.76, volume: 0.9,
    },
    casting: {
      about: 'A slow steady number floating straight up in molten brass as the mould fill level rises, with no burst, trail or sparks.',
      colors: ['#ffb444', '#8a4b12', '#fff3c9'],
      params: { rise: 2.2, arc: 0.25, arcDir: 0.06, drop: 0.1, numberSize: 1.75, popScale: 1.0, burst: 0.4, sparks: 0 },
      parts: { impact: { off: true }, arc: { off: true }, glints: { off: true }, droplets: { off: true } },
      speed: 0.72, gravity: 0, glow: 1.45, volume: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
