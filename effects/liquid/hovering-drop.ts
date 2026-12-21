import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hoverDropBody, hoverDropPuddle, hoverDropShadow } from '../../shapes/hoverdrop.ts';

type Params = 'height' | 'size' | 'hoverTime' | 'wobble' | 'bounce' | 'flatten' | 'splash' | 'dropletSize';

// One play: the drop hangs in the air, lets go, falls under gravity, hits the ground, flattens into a puddle and
// ripples away. 3 s is a whole number of drawings at 12 and 15 frames a second.
const DURATION = 2.8;
const FALL_G = 9.8;
const SPLASH_G = 8.5;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Shared builder for the full and reduced-motion versions; `calm` stills the hover, the recoil and the wake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, size, hoverTime, wobble, bounce, flatten, splash, dropletSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const R = size * k;
  const H = height;
  const wob = calm ? wobble * 0.25 : wobble;
  const bnc = calm ? bounce * 0.3 : bounce;
  const phase = fx.rand.next() * TAU;
  const landY = R * 0.42;
  const fallDist = Math.max(0.2, H - landY);
  const fallT = Math.sqrt((2 * fallDist) / FALL_G);
  const hit = hoverTime + fallT;
  const puddleDur = Math.max(0.25, Math.min(1.2, DURATION - 0.1 - hit));
  const dropDur = hit + 0.1;

  // Centre height of the drop: bobbing at H while it hovers, accelerating down in free fall, held at landY on contact.
  const bobAmp = (calm ? 0.02 : 0.09) * H * Math.min(1, wob);
  const dropY = (t: number): number => {
    if (t < hoverTime) {
      const settle = hoverTime - t < 0.18 ? Math.max(0, (hoverTime - t) / 0.18) : 1;
      return H + bobAmp * Math.sin((t / 1.05) * TAU + phase) * settle;
    }
    if (t < hit) {
      const ft = (t - hoverTime) / fallT;
      return H - fallDist * ft * ft;
    }
    return landY;
  };
  const fallF = (u: number): number => clamp01((u * dropDur - hoverTime) / fallT);
  const contactF = (u: number): number => clamp01((u * dropDur - hit) / 0.09);

  // ---- 1. Ground shadow: a soft pool under the drop, tight and dark near the ground and spreading under the puddle
  const shadowDur = hit + 0.24;
  const shadowBase = R * 1.55;
  fx.shape(hoverDropShadow, {
    name: 'shadow', space: 'ground', dur: shadowDur,
    size: (u) => {
      const t = u * shadowDur;
      if (t < hit) {
        const hNorm = clamp01((dropY(t) - landY) / Math.max(0.001, H - landY));
        return shadowBase * (0.62 + 0.34 * hNorm) * (1 + 0.04 * Math.min(1, wob) * Math.sin((t / 1.05) * TAU + phase));
      }
      const c = clamp01((t - hit) / (shadowDur - hit));
      return shadowBase * (0.62 + 0.3 * ease.outCubic(c)) * (1 - c * c);
    },
    color: 'dark', color2: 'dark', glow: 0, alpha: 0.42,
  });

  // ---- 2. Puddle (ground space): the flattened drop, spreading fast from the contact point, overshooting, shivering,
  // settling and shrinking away cleanly before the end
  const P = R * 2 * flatten;
  const quadP = P / 0.58;
  const grow = keys([0, 0.14], [0.13, 1 + 0.12 * bnc], [0.28, 1 - 0.08 * bnc], [0.44, 1 + 0.05 * bnc], [0.6, 1], [0.78, 0.86], [0.9, 0.5], [0.968, 0]);
  fx.shape(hoverDropPuddle, {
    name: 'puddle', space: 'ground', at: hit, dur: puddleDur,
    size: (u) => quadP * grow(u),
    color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.26 : 0.1,
    p: {
      radius: 0.58,
      lobes: Math.round(fx.rand.range(4.2, 6.2)),
      lump: 0.035 + 0.025 * Math.min(1, wob),
      stretch: (u) => 1 + 0.06 * bnc * Math.sin(u * 9 + 0.4) * (1 - u),
      shiver: (u) => bnc * keys([0, 1.25], [0.22, 0.85], [0.62, 0.4], [0.94, 0.12])(u),
      gloss: 0.92,
      wave: (u) => 2.6 * u,
      halo: soft ? 0.42 : 0,
    },
  });

  // ---- 3. Ground ripples: torus waves running out over the floor from the impact, in two staggered rings.
  // In three.js they are solid ground meshes; flat hosts and the 2D view get the same rings as ground shapes.
  const reach = P * 1.26 + R * 0.42;
  const rippleAt = (at: number, dur: number, reachF: number, light: number): void => {
    fx.mesh({
      name: 'ripple', geometry: 'ring3', at, dur, pos: [0, 0.012 * k, 0],
      size: (u) => reach * reachF * (1 - (1 - u) ** 3),
      erode: (u) => keys([0, 0], [0.32, 0.06], [0.94, 1], [1, 1])(u),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: light,
      fallback: {
        shape: ring, spec: {
          at, dur, space: 'ground', size: (reach * reachF) / 0.86,
          color: 'primary', color2: 'core', glow: soft ? 0.42 : 0.1,
          p: {
            radius: (u) => 0.86 * (1 - (1 - u) ** 3),
            width: (u) => 0.13 * reachF * (1 - u),
            bloom: 1,
          },
          alpha: soft ? keys([0, 1], [0.7, 0.85], [1, 0]) : 1,
        },
      },
    });
  };
  rippleAt(hit, 0.85, 1, 0.32);
  rippleAt(hit + 0.14, 0.76, 0.7, 0.22);

  // ---- 4. Drop wake: a thin ribbon of spray trailing above the falling drop (off in reduced motion)
  if (!calm) {
    fx.ribbon({
      name: 'drop', at: hoverTime, dur: fallT + 0.02, segments: 8,
      path: (s, u) => {
        const t = hoverTime + clamp01(u) * fallT;
        const y0 = dropY(t) + R * 0.6;
        const y1 = Math.min(H + R * 0.9, y0 + R * 2.2);
        return [Math.sin(s * 3 + phase) * R * 0.06, y0 + (y1 - y0) * s];
      },
      width: (u) => R * keys([0, 0], [0.2, 0.17], [0.78, 0.1], [1, 0])(u),
      taper: (s) => 0.35 + 0.65 * s,
      color: ['primary', 'accent', 'core'], alpha: 1, glow: soft ? 0.35 : 0.1,
    });
  }

  // ---- 5. The hovering drop itself: bobs, wobbles and hangs, stretches into a tail as it falls, then squashes flat
  // into the puddle on contact
  const quad = R / 0.72;
  const dropW = (u: number): number => {
    const f = fallF(u);
    const c = contactF(u);
    const tail = (1 - c) * (1 - c * c);
    return quad * (1 - 0.17 * f + 0.82 * c) * tail;
  };
  const dropH = (u: number): number => {
    const f = fallF(u);
    const c = contactF(u);
    const tail = (1 - c) * (1 - c * c);
    return quad * (1 + 0.25 * f - 0.92 * c) * tail;
  };
  const hoverSway = (t: number): number => (t < hoverTime ? 1 : Math.max(0, 1 - (t - hoverTime) / 0.14));
  const sway = (calm ? 0.012 : 0.035) * R * Math.min(1, wob);
  fx.shape(hoverDropBody, {
    name: 'drop', dur: dropDur,
    pos: (u) => {
      const t = Math.min(u * dropDur, hit);
      const hv = hoverSway(t);
      return [Math.sin((t / 0.9) * TAU + phase * 1.7) * sway * hv, dropY(t)];
    },
    size: [dropW, dropH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.3 : 0.1,
    p: {
      radius: 0.72,
      tail: (u) => fallF(u) * (1 - contactF(u)),
      wobble: (u) => wob * (contactF(u) > 0 ? 1.15 : (u * dropDur < hoverTime ? 1 : 0.35)),
      phase: (u) => (u * dropDur / 0.82) % 1,
      gloss: 1,
      halo: soft ? 0.42 : 0,
    },
  });

  // ---- 6. Splash droplets: a crown of drops thrown up and out from the contact point in three dimensions; each
  // falls under gravity and is swallowed back into the puddle as it reaches the ground
  const splashCount = Math.round(splash * n);
  if (splashCount > 0) {
    const coneR = Math.max(0.16, R * 0.62);
    const dSize = dropletSize * k * (0.85 + 0.15 * chunk);
    fx.sprites({
      name: 'droplets', sprite: 'mote', at: hit - 0.01,
      from: { shape: 'disc', r: coneR, at: [0, 0.07] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.07, 0], r: coneR * 0.8 }, tilt: 0, dragZ: 1 },
      count: splashCount, emit: 0.03, life: [0.4, 0.74],
      dir: Math.PI / 2, spread: 2.5,
      speed: [1.8 * k, 3.9 * k * (0.85 + 0.15 * flatten)],
      gravity: SPLASH_G, drag: 1,
      size: [dSize * 0.65, dSize * 1.3],
      aspect: [1, 1.2], rot: 'velocity', velocityStretch: { amount: 0.14, max: 1.8 },
      sizeOver: keys([0, 0.7], [0.1, 1], [0.8, 0.95], [1, 0.25]),
      alphaOver: keys([0, 0.6], [0.06, 1], [0.85, 0.95], [1, 0.2]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.42 : 0.1,
      each: (p) => {
        if (p.y < 0.02) p.size = 0;
        else p.size *= 0.35 + 0.65 * Math.min(1, p.y / 0.2);
      },
    });
  }

  // ---- 7. Lights, sound and a small camera thump tied to the landing
  fx.light({
    name: 'drop', color: 'primary', pos: [0, H * 0.7], dur: hit + 0.35, radius: R * 3.2 + 1.2,
    intensity: keys([0, 0.45], [hit / (hit + 0.35), 0.8], [1, 0]),
  });
  fx.light({
    name: 'puddle', color: 'accent', at: hit, dur: 0.55, radius: P * 1.7 + 0.8,
    intensity: keys([0, 1], [0.2, 0.7], [1, 0]),
  });
  fx.sound('drip', { at: hoverTime, volume: 0.3, pitch: 1.2 });
  fx.sound('splash', { at: hit, volume: calm ? 0.55 : 0.75, pitch: 1.05 });
  if (!calm) fx.feel({ at: hit, shake: Math.min(0.16, 0.07 + 0.03 * bnc), zoom: 0.012 });
}

export default defineEffect({
  id: 'liquid.hovering-drop',
  title: 'Hovering drop falls and flattens',
  category: 'liquid',
  kind: 'drops',
  objects: [],
  use: 'A liquid drop hangs in the air, then lets go, falls and flattens into a rippling puddle; play it where a drop hovers above the ground before it lands.',
  find: {
    en: [
      'hovering drop falls and flattens', 'hovering drop', 'floating drop falls', 'suspended drop', 'levitating drop',
      'drop flattens', 'drop hover splat', 'water drop falls and splashes',
    ],
    zh: ['悬浮水滴落下', '悬停水滴', '水滴下落变平', '悬浮液滴', '水滴落地摊开'],
  },
  events: ['water.splash', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.8,
  center: [0, 0.7],
  params: {
    height: { default: 1.5, min: 0.7, max: 2, about: 'How high the drop hovers above the point where it lands, in units.' },
    size: { default: 0.56, min: 0.32, max: 0.7, about: 'Radius of the hovering drop in units; the flattened puddle spreads from it.' },
    hoverTime: { default: 0.9, min: 0.3, max: 1.15, about: 'Seconds the drop hangs in the air before it lets go.' },
    wobble: { default: 1, min: 0, max: 2, about: 'How much the drop bobs, sloshes and shivers; 0 holds it still and round.' },
    bounce: { default: 1, min: 0.2, max: 1.8, about: 'How far the flattening puddle overshoots and shudders after the impact.' },
    flatten: { default: 1, min: 0.5, max: 1.4, about: 'How wide the drop spreads when it flattens into a puddle, as a multiple of its width.' },
    splash: { default: 22, min: 0, max: 44, about: 'Number of droplets flung up by the impact; 0 for none.' },
    dropletSize: { default: 0.085, min: 0.05, max: 0.13, about: 'Typical radius of the splash droplets in units.' },
  },
  variants: {
    mini: {
      about: 'A small drop that hangs briefly and lands with a quick, tight splash for busy scenes.',
      params: { size: 0.34, height: 0.95, hoverTime: 0.45, splash: 10, dropletSize: 0.055, flatten: 0.85, wobble: 1.3 },
      volume: 0.72, pitch: 1.32, shake: 0.4,
    },
    heavy: {
      about: 'A big slow drop that hangs high, then slams down into a wide, heavy, splashing puddle.',
      params: { size: 0.68, height: 1.9, hoverTime: 1.05, splash: 40, dropletSize: 0.12, flatten: 1.3, bounce: 1.7 },
      speed: 0.85, pitch: 0.78, shake: 1.4,
    },
    slime: {
      about: 'Thick glowing green goo that wobbles as it hangs and spreads slowly into a shivering gooey puddle.',
      colors: ['#9cff2e', '#2f7d12', '#efffbf', '#ffffff'],
      params: { wobble: 1.9, bounce: 1.5, flatten: 0.78, hoverTime: 1.1, dropletSize: 0.1, splash: 16 },
      speed: 0.88, pitch: 0.72, volume: 0.9,
    },
    frost: {
      about: 'A pale icy blue drop that hangs steady and breaks into a crisp, quick, wide splash.',
      colors: ['#9fe6ff', '#2b6fa8', '#e6f8ff', '#ffffff'],
      params: { wobble: 0.35, bounce: 0.45, flatten: 1.3, hoverTime: 0.6, dropletSize: 0.075, splash: 30 },
      speed: 1.15, pitch: 1.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
