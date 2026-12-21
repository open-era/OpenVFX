import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { reflectDisc } from '../../shapes/reflect-disc.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'discSize' | 'streakLength' | 'streakWidth' | 'tilt' | 'flashSize' | 'sparks' | 'glints' | 'facets';

/** Total effect duration in seconds. */
const DURATION = 0.38;
/** Disc radius inside reflectDisc's quad: leaves generous room for soft glow with zero quad clipping. */
const DISC_R = 0.75;
/** Horizontal foreshortening ratio of the flat mirror disc facing +x. */
const FACE_RATIO = 0.48;

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { discSize: R, streakLength: L, streakWidth: W, tilt, flashSize, sparks, glints, facets } = fx.p as Record<Params, number>;
  const mirror = { facing: [0.32, 0, 1], pos: [0, 0, 0] } as const;
  const impact = { pos: [0, 0, R * 0.025] } as const;
  const quadH = R / DISC_R;
  const quadW = quadH * FACE_RATIO;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next() * 2.1;

  // ---- Mirror disc: snaps into being facing +x (slightly tilted) for ~0.25 s while a specular glint
  // sweeps across its face, then turns edge-on (in-shader squeeze collapses to 0) and vanishes cleanly.
  const discScale = (u: number): number => {
    if (u < 0.1) return 0.28 + 0.72 * ease.outBack(u / 0.1);
    if (u < 0.95) return 1;
    return 0;
  };
  const discSqueeze = (u: number): number => {
    if (u < 0.72) return 1;
    if (u < 0.94) return 1 - ease.in((u - 0.72) / 0.22);
    return 0;
  };
  fx.shape(reflectDisc, {
    ...mirror, name: 'disc', dur: 0.33, size: [(u) => quadW * discScale(u), (u) => quadH * discScale(u)], rot: tilt,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.72, alpha: 1,
    p: {
      radius: DISC_R,
      squeeze: discSqueeze,
      rim: 0.1 * fx.look.chunk,
      glint: calm ? 0.12 : keys([0, -1.45], [0.08, -1.3], [0.74, 1.45], [1, 1.55]),
      glintWidth: 0.36,
      facets,
      flash: keys([0, 1], [0.24, 0.35], [0.42, 0], [1, 0]),
      edgeGlow: keys([0, 0], [0.7, 0], [0.88, 1], [1, 1]),
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- Concentric impact ripple expanding across the tilted mirror plane.
  const ripW = R * FACE_RATIO * 1.34;
  const ripH = R * 1.34;
  if (flat) {
    fx.shape(solidRing, {
      ...mirror, name: 'ripple', at: 0.01, dur: 0.2, size: [ripW, ripH], rot: tilt,
      color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.16, 0.88, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      ...mirror, name: 'ripple', at: 0.01, dur: 0.2, size: [ripW, ripH], rot: tilt,
      color: 'accent', color2: 'primary', glow: 0.85, alpha: fall(0.18, ease.out),
      p: { radius: ramp(0.16, 0.88, ease.outCubic), width: ramp(0.15, 0.03, ease.out), bloom: 0.75 },
    });
  }

  // ---- Hard impact flash at the mirror's centre on contact.
  if (flashSize > 0) {
    const fR = flashSize * k;
    if (soft) {
      fx.shape(glow, {
        ...impact, name: 'flash', dur: 0.12, size: fR * 0.92, color: 'primary', color2: 'core', glow: 1,
        alpha: ramp(0.85, 0, ease.out), p: { power: 1.5 },
      });
    }
    fx.shape(burst, {
      ...impact, name: 'flash', dur: 0.13,
      size: flat ? keys([0, fR * 0.35], [0.22, fR], [0.76, fR * 0.48], [1, 0]) : ramp(fR * 0.32, fR, ease.outExpo),
      rot: tilt + phase * 0.5,
      color: 'core', color2: 'primary', alpha: flat ? 1 : fall(0.32), glow: flat ? 0 : 1,
      p: { spikes: 8, sharp: 2.3, inner: ramp(0.28, 0.1), jitter: 0.42 },
    });
  }

  // ---- Reflected projectile streak: bold blazing lance shooting straight back along -x toward the attacker.
  // Path runs from [0, 0] (s = 0) to [-L, 0] (s = 1). Taper stays bold toward the moving head (s near 1)
  // so the reflected bolt stays vivid and unmistakable as it travels away from the mirror.
  const streakPath = (s: number) => [-s * L, 0, 0.32 * s * L] as const;
  const streakHead = calm ? ramp(0.1, 1, ease.out) : ramp(0.04, 1, ease.outCubic);
  const streakTail = keys([0, 0], [0.34, 0], [0.96, 1], [1, 1]);
  const lanceTaper = (s: number): number => {
    if (s > 0.92) return 1 - ((s - 0.92) / 0.08) * 0.75;
    return 0.18 + 0.82 * Math.pow(s / 0.92, 0.55);
  };

  // Outer coloured wake of the reflected bolt (paints secondary, primary, and bright accent tip).
  fx.ribbon({
    name: 'streak', at: 0.02, dur: 0.33, segments: 24,
    path: streakPath, head: streakHead, tail: streakTail, taper: lanceTaper,
    width: keys([0, W * 0.35], [0.14, W], [0.68, W * 0.92], [0.94, 0], [1, 0]),
    color: ['secondary', 'primary', 'accent'], alpha: 1, glow: flat ? 0 : 0.88,
  });
  // Hot inner core spine riding inside the reflected lance.
  fx.ribbon({
    name: 'streak', at: 0.02, dur: 0.31, segments: 20,
    path: streakPath, head: streakHead, tail: streakTail, taper: lanceTaper,
    width: keys([0, W * 0.18], [0.14, W * 0.46], [0.65, W * 0.42], [0.92, 0], [1, 0]),
    color: ['primary', 'core', 'core'], alpha: 1, glow: flat ? 0 : 1,
  });

  // ---- Deflected sparks spraying backward along -x under real gravity.
  if (sparks > 0) {
    fx.sprites({
      name: 'sparks', at: 0.01, sprite: 'spark', count: sparks * k, life: [0.14, 0.3],
      depthOffset: p => p.u * R * (p.r[3] - 0.25),
      dir: Math.PI, spread: calm ? 0.8 : 1.25, speed: calm ? [3, 6] : [4.6, 10],
      drag: 5.2, gravity: 3.5,
      size: [0.06, 0.1], aspect: [2.6, 4.8],
      sizeOver: flat ? keys([0, 0.9], [0.7, 0.65], [1, 0]) : fall(0.28),
      alphaOver: flat ? 1 : fall(0.35),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 1,
    });
  }

  // ---- Mirror rim sparkles shed as the glint runs across the face and the disc turns edge-on.
  if (glints > 0) {
    const sinT = Math.sin(tilt);
    const cosT = Math.cos(tilt);
    const halfSpan = R * 0.88;
    fx.sprites({
      name: 'glints', at: 0.03, emit: 0.14, sprite: 'flare', count: glints * k, life: [0.12, 0.18],
      depthOffset: p => -0.32 * p.x + R * (p.r[3] - 0.5) * 0.3 * p.u,
      from: { shape: 'line', from: [sinT * halfSpan, -cosT * halfSpan], to: [-sinT * halfSpan, cosT * halfSpan] },
      dir: Math.PI, spread: 0.85, speed: calm ? [0.3, 0.8] : [0.7, 2.1], drag: 4,
      size: [0.085, 0.16], rot: [0, Math.PI / 4], spin: calm ? 0 : [-4, 4],
      sizeOver: keys([0, 0], [0.22, 1], [0.74, 0.7], [1, 0]),
      alphaOver: flat ? 1 : fade(0.15, 0.35),
      color: ['accent', 'core', 'primary'], glow: flat ? 0 : 1,
    });
  }

  // ---- Reflected light pulse, camera feel and crystalline chime + bounce-back zip.
  fx.light({
    name: 'light', dur: 0.24, color: 'primary',
    intensity: keys([0, 2], [0.25, 1.1], [1, 0]), radius: R * 3.5,
  });
  if (!calm) {
    fx.feel({ shake: 0.14, hitstop: 35, zoom: 0.025 });
  }
  fx.sound('shield', { pitch: 1.25, volume: 0.9 });
  fx.sound('zap', { at: 0.03, pitch: 1.35, volume: 0.65 });
}

export default defineEffect({
  id: 'shield.reflect',
  title: 'Reflect',
  category: 'shield',
  use: 'A shield or mirror bounces an incoming projectile back toward the attacker: place it at the impact point facing the incoming shot (+x).',
  find: {
    en: ['reflect', 'mirror shield', 'deflect', 'bounce back', 'projectile reflect', 'spell reflect', 'ricochet shield', 'counter shield'],
    zh: ['反射', '反弹护盾', '镜面护盾', '弹反', '反射弹幕', '魔反'],
  },
  events: ['hit.blocked', 'shield.hit'],
  timing: 'once',
  kind: 'trail',
  duration: DURATION,
  extent: 2.3,
  center: [-1.1, 0],
  extentMax: 4.1,
  elemental: true,
  params: {
    discSize: { default: 1.05, min: 0.55, max: 1.8, about: 'Half-height of the flat mirror disc in units; 1.05 fits in front of a character.' },
    streakLength: { default: 2.9, min: 1.2, max: 4.8, about: 'Distance the reflected streak shoots back along -x toward the attacker, in units.' },
    streakWidth: { default: 0.48, min: 0.18, max: 0.85, about: 'Peak width of the reflected projectile streak in units.' },
    tilt: { default: -0.18, min: -0.45, max: 0.45, about: 'Tilt angle of the mirror disc in radians; negative leans back into the blow, positive leans forward.' },
    flashSize: { default: 0.9, min: 0, max: 1.5, about: 'Radius of the hard centre impact starburst in units; 0 for none.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Deflected impact sparks sprayed back toward the attacker; 0 for none.' },
    glints: { default: 8, min: 0, max: 20, about: 'Mirror sparkles shed along the disc rim as it glints and turns edge-on; 0 for none.' },
    facets: { default: 1, min: 0, max: 2, about: 'Strength of the crystalline mirror facets and inner frame lines on the disc; 0 is a smooth mirror.' },
  },
  variants: {
    mirror: {
      about: 'A sleek silver-cyan mirror: smooth glossy face, long razor-sharp reflected beam and bright rim sparkles.',
      colors: ['#63e6ff', '#1c5899', '#e8fbff'],
      params: { facets: 0.25, streakLength: 3.9, streakWidth: 0.34, glints: 16 },
    },
    prism: {
      about: 'A crystalline arcane prism barrier: ornate violet-gold facets, bold sunburst flash and dazzling rim glints.',
      colors: ['#c45aff', '#4c1d95', '#ffe169'],
      params: { facets: 2, flashSize: 1.3, glints: 18, discSize: 1.35 },
    },
    counter: {
      about: 'A heavy crimson counter-blast: oversized tilted shield firing back a thick blazing lance with heavy sparks.',
      colors: ['#ff4d4d', '#8c1428', '#ffcf4d'],
      params: { discSize: 1.5, streakLength: 4.3, streakWidth: 0.78, sparks: 28, tilt: -0.3 },
      shake: 1.8,
    },
    deflect: {
      about: 'A quick compact buckler deflection: small tilted disc, short snappy bounce-back and no rim sparkles.',
      colors: ['#38d9a9', '#0f5c52', '#d3f9d8'],
      params: { discSize: 0.68, streakLength: 1.6, streakWidth: 0.28, glints: 0, sparks: 8 },
      speed: 1.25,
    },
    aegis: {
      about: 'A golden paladin mirror ward: broad radiant disc with a strong sunburst flash and steady golden counter-beam.',
      colors: ['#ffc83d', '#9e5308', '#fff5b8'],
      params: { discSize: 1.45, flashSize: 1.35, facets: 1.5, streakLength: 3.5, sparks: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
