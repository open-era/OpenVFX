import { clamp01, defineEffect, ease, fade, keys, materialPaint, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow as glowShape } from '../../shapes/basic.ts';

type Params = 'width' | 'wisps' | 'rise' | 'curl' | 'thickness' | 'puffs' | 'haze' | 'droplets';

// Two seconds: a whole number of drawings in the stepped themes (30 at 15 a second, 24 at 12), so the loop never stutters.
const PERIOD = 2;
// Seconds the ending takes after stop(): the wisps thin away and the puffs shrink off cleanly.
const RELEASE = 0.85;
// Maximum curling ribbon wisps at once.
const MOST_WISPS = 8;

/** Both versions share one builder; `calm` is the reduced-motion one: wisps keep a gentle static curl without swaying. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.width;
  const k = fx.intensity;
  // Target climb height of the steam in units (1.5 by default).
  const H = fx.p.rise;
  // Steam is buoyant: negative gravity lifts particles upward, flipped if the game inverts gravity.
  const up = fx.look.gravity < 0 ? -1 : 1;
  // Gentle breeze lean on the ribbon wisps when the game applies wind (particles receive wind from the core).
  const lean = clamp01(Math.abs(fx.look.wind) / 40) * Math.sign(fx.look.wind) * 0.9;
  // In reduced motion the wisps keep a soft static S-curve rather than swaying back and forth.
  const sway = (calm ? 0.13 : 0.24) * fx.p.curl;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Flat themes enlarge small marks by `chunk`; counter part of that on puffs and haze so they stay airy, not bulky.
  const airy = flat ? 1 / Math.sqrt(fx.look.chunk) : 1;
  // Pixel and toon themes need slightly fuller ribbons so curling threads stay legible at game scale.
  const thick = fx.p.thickness * (pix ? 1.6 : flat ? 1.22 : 1);
  // Zero glow on flat/pixel themes avoids premultiplied-alpha artefacts and keeps cel/pixel reads crisp.
  const softGlow = flat ? 0 : 0.42;
  // Buoyant acceleration paired with moderate air drag keeps puffs reaching ~H while staying bounded under buoyant elements.
  const puffLift = 1.6 * H;

  // ---- glow: a subtle warm mist aura right above the steaming surface on soft-light themes.
  if (soft) {
    const breathe = pulse(1);
    fx.shape(glowShape, {
      name: 'glow', pos: [0, up * 0.34 * H], size: [0.72 * W + 0.28, 0.68 * H],
      color: 'primary', color2: 'core', glow: 0.62,
      alpha: (u) => 0.17 + 0.06 * breathe(u),
      p: { radius: 1, power: 1.85 },
      close: { alpha: keys([0, 1], [0.75, 0]), size: keys([0, 1], [0.85, 0.45]) },
    });
  }

  // ---- haze: low, delicate warm vapour hugging the surface and drifting slowly outward. 0 for none.
  if (fx.p.haze > 0) {
    fx.sprites({
      name: 'haze', sprite: 'puff', rate: (flat ? 4.2 : 5.2) * fx.p.haze * k, life: [0.6, 1.0],
      from: { shape: 'box', w: W * 0.92, h: 0.06, at: [0, up * 0.04] },
      dir: up * Math.PI / 2, spread: 1.25, speed: [0.08, 0.2],
      gravity: -0.36 * H, drag: 2.0,
      size: flat
        ? [0.08 * fx.p.thickness * airy, 0.115 * fx.p.thickness * airy]
        : [0.16 * fx.p.thickness, 0.24 * fx.p.thickness],
      aspect: flat ? [1.65, 2.2] : [1.8, 2.5], rot: 0,
      sizeOver: flat ? keys([0, 0.2], [0.22, 1], [0.7, 0.85], [1, 0]) : ramp(0.65, 1.35, ease.out),
      alpha: flat ? 1 : 0.36, alphaOver: flat ? 1 : fade(0.25, 0.52),
      color: ['secondary', 'accent'], glow: flat ? 0 : 0.3,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- puffs: airy buoyant clouds of steam rising lazily from the warm surface up to ~H units, swelling and thinning.
  // Max life 1 s divides the 2 s period cleanly so the loop closes seamlessly.
  if (fx.p.puffs > 0) {
    fx.sprites({
      name: 'puffs', sprite: 'puff', sheet: 'steam', rate: (flat ? 1.35 : 1.4) * fx.p.puffs * k, life: [0.65, 1.0],
      from: { shape: 'box', w: W * 0.78, h: 0.1, at: [0, up * 0.08] },
      dir: up * Math.PI / 2, spread: 0.3, speed: [0.65 * H, 0.95 * H],
      gravity: -puffLift, drag: 1.8,
      wobble: { amp: calm ? 0 : 0.14 * fx.p.curl, freq: 0.75 },
      size: flat
        ? [0.088 * fx.p.thickness * airy, 0.135 * fx.p.thickness * airy]
        : [0.21 * fx.p.thickness, 0.34 * fx.p.thickness],
      sizeOver: flat ? keys([0, 0.2], [0.18, 1], [0.65, 1.1], [0.88, 0.4], [1, 0]) : ramp(0.5, 1.7, ease.out),
      alpha: flat ? 1 : 0.46, alphaOver: flat ? 1 : fade(0.2, 0.55),
      rot: [-0.25, 0.25], spin: calm ? 0 : [-0.4, 0.4],
      color: materialPaint('steam'), glow: softGlow,
      close: { size: keys([0, 1], [0.36, 0]) },
    });
  }

  // ---- wisps: thin pale ribbons curling upward from the warm surface, each travelling along its own S-curve and
  // thinning away by `rise` units up. Every wisp uses `at: 0` with an internal phase offset so the 2 s loop is exact.
  const n = Math.round(fx.p.wisps);
  const riseScale = fx.look.gravity === 0 ? 0.45 : 1;
  // In flat themes the ribbon thins solidly to 0 width first (no semi-transparent ghosts), then drops alpha to 0 so
  // zero ribbon geometry remains in the final frames of release.
  const wispClose = pix
    ? { size: keys([0, 1], [0.2, 0.7], [0.36, 0]), alpha: keys([0, 1], [0.38, 1], [0.42, 0]) }
    : flat
      ? { size: keys([0, 1], [0.25, 0.55], [0.44, 0]), alpha: keys([0, 1], [0.46, 1], [0.5, 0]) }
      : { size: keys([0, 1], [0.55, 0.35], [0.88, 0]), alpha: keys([0, 1], [0.85, 0]) };

  for (let i = 0; i < n; i += 1) {
    const offset = i / n;
    const slot = n === 1 ? 0 : (i + 0.5) / n - 0.5;
    const jitterX = (fx.rand.next() - 0.5) * (W * 0.35 / Math.max(1, n));
    const x0 = slot * W * 0.82 + jitterX;
    const phase = fx.rand.next() * TAU;
    const turns = 0.85 + 0.55 * fx.rand.next();
    const tall = H * riseScale * (0.85 + 0.24 * fx.rand.next());
    const sign = i % 2 === 0 ? 1 : -1;
    // Balanced core, primary, secondary and accent across wisps so a 3-colour combination shows all three richly.
    const paint: readonly Role[] = i % 2 === 0 ? ['core', 'primary', 'accent'] : ['core', 'accent', 'secondary'];

    fx.ribbon({
      name: 'wisps', at: 0, dur: PERIOD, segments: 28,
      path: (s, u) => {
        const w = (u + offset) % 1;
        const y = s * tall;
        const wave = sway * sign * (0.16 + 0.84 * s) * Math.sin(TAU * (turns * s - (calm ? 0 : 0.5 * w)) + phase);
        return [x0 + wave + lean * s * s * tall, up * y];
      },
      head: (u) => ease.outCubic(clamp01(((u + offset) % 1) / 0.78)),
      tail: (u) => ease.inOut(clamp01((((u + offset) % 1) - 0.16) / 0.84)),
      // Smoothly taper width down over the upper half so wisps thin into delicate vanishing threads instead of stubby tips.
      width: (u) => {
        const w = (u + offset) % 1;
        if (flat && (w < 0.04 || w > 0.91)) return 0;
        const riseEnv = Math.sin(Math.PI * w);
        const env = flat ? riseEnv * (1 - 0.3 * w) : (0.75 + 0.35 * w) * riseEnv ** 1.05 * (1 - 0.4 * w * w);
        return (flat ? 0.118 : 0.155) * thick * env;
      },
      taper: (q) => Math.sin(Math.PI * q) ** 0.85,
      color: paint,
      alpha: flat ? 1 : (u) => {
        const w = (u + offset) % 1;
        return 0.68 * Math.sin(Math.PI * w) ** 0.9;
      },
      glow: flat ? 0 : 0.45,
      close: wispClose,
    });
  }

  // ---- droplets: tiny bright condensation motes carried upward inside the warm steam. 0 for none.
  if (fx.p.droplets > 0) {
    fx.sprites({
      name: 'droplets', sprite: 'mote', rate: fx.p.droplets * k, life: [0.55, 1.0],
      from: { shape: 'box', w: W * 0.75, h: 0.16, at: [0, up * 0.14] },
      dir: up * Math.PI / 2, spread: 0.4, speed: [0.65 * H, 0.95 * H],
      gravity: -1.15 * H, drag: 1.8,
      wobble: { amp: calm ? 0 : 0.1 * fx.p.curl, freq: 1.3 },
      size: flat ? [0.036, 0.052] : [0.062, 0.095],
      sizeOver: flat ? keys([0, 0.35], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.35], [0.22, 1], [1, 0.25]),
      alpha: flat ? 1 : 0.82, alphaOver: flat ? 1 : fade(0.18, 0.42),
      color: ['accent', 'core'], glow: flat ? 0 : 0.82,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- light: subtle warm ambient lift over the surface.
  const breathe = pulse(1);
  fx.light({
    name: 'light', pos: [0, up * 0.35 * H], color: 'primary',
    intensity: (u) => 0.32 + 0.12 * breathe(u), radius: 1.6 * W + H,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // Quiet, soft steam hiss while active, fading with a gentle breath on stop.
  fx.sound('rain', { loop: true, volume: 0.18, pitch: 1.7 });
  fx.sound('whoosh', { when: 'stop', volume: 0.15, pitch: 1.45 });
}

export default defineEffect({
  id: 'smoke.steam-rise',
  title: 'Rising steam',
  category: 'smoke',
  kind: 'vapour',
  objects: [],
  use: 'Gentle steam lifting off something warm such as a hot spring, a cup, fresh food or a cooling blade. Play it on the warm surface and stop it when it cools.',
  find: {
    en: ['steam', 'rising steam', 'hot spring', 'steaming', 'vapor', 'vapour', 'hot cup', 'warm food', 'wisps', 'cooling'],
    zh: ['蒸汽', '热气', '冒热气', '温泉', '水汽', '热腾腾'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.45,
  // Steam rises upward from the warm surface at (0, 0), so the frame sits above the origin.
  center: [0, 0.85],
  // At width 2.8, rise 2.8, curl 2.2, thickness 2 together, steam reaches about 2.9 units from center.
  extentMax: 2.9,
  elemental: true,
  params: {
    width: { default: 1.0, min: 0.3, max: 2.8, about: 'Width of the warm area the steam rises from, in units: 0.3 a teacup, 2.8 a hot spring.' },
    wisps: { default: 4, min: 1, max: MOST_WISPS, about: 'Thin curling wisps rising at once; rounded to a whole number.' },
    rise: { default: 1.5, min: 0.8, max: 2.8, about: 'How high the steam climbs before thinning out, in units.' },
    curl: { default: 1.0, min: 0.15, max: 2.2, about: 'How strongly the wisps and puffs sway and curl as they rise: 0.15 nearly straight, 2.2 a lazy swirl.' },
    thickness: { default: 1.0, min: 0.5, max: 2.0, about: 'Thickness of the curling wisps and size of the steam puffs: 0.5 fine threads, 2 dense steam.' },
    puffs: { default: 7, min: 0, max: 18, about: 'Soft buoyant steam puffs rising per second; 0 for none.' },
    haze: { default: 1.0, min: 0, max: 2.2, about: 'Low warm vapour haze hugging the surface; 0 for none.' },
    droplets: { default: 4, min: 0, max: 14, about: 'Tiny bright vapour motes lifted in the steam per second; 0 for none.' },
  },
  variants: {
    teacup: {
      about: 'A hot cup of tea or bowl of food: a narrow column of three delicate curling wisps with light puffs and no surface haze.',
      params: { width: 0.5, wisps: 3, rise: 1.4, thickness: 1.05, curl: 1.5, puffs: 8, haze: 0, droplets: 0 },
    },
    hotSpring: {
      about: 'A wide steaming hot spring: a broad pool lifting eight thick wisps, abundant puffs and heavy surface haze.',
      params: { width: 2.6, wisps: 8, rise: 2.3, thickness: 1.5, puffs: 15, haze: 2.0, droplets: 6 },
    },
    lakeMist: {
      about: 'Pale blue wisps rise slowly from a low bank of mist over a lake.',
      colors: ['#b7d6e4', '#7697ac', '#e4f5f7'], speed: 0.48, glow: 0.3,
      parts: { haze: { size: 2 }, puffs: { size: 1.65 } },
      params: { width: 2.8, wisps: 7, rise: 1.1, curl: 1.3, thickness: 0.9, puffs: 3, haze: 2.2, droplets: 0 },
    },
    poolMistBands: {
      about: 'Pale aqua bands of mist drift just above a pool in a slow loop.',
      colors: ['#b6edec', '#399ab3', '#eafffb'], speed: 0.5, glow: 0.35, density: 2,
      parts: { wisps: { off: true }, haze: { size: 1.45 }, glow: { off: true }, light: { off: true } },
      params: { width: 2.6, wisps: 1, rise: 2.8, thickness: 1, puffs: 0, haze: 2.2, droplets: 0 },
    },
    cooling: {
      about: 'A freshly quenched blade cooling off: crisp cool-blue straight wisps with sparkling condensation droplets.',
      colors: ['#6ec3ff', '#2f72c4', '#3be0e8'],
      params: { curl: 0.25, thickness: 0.9, rise: 1.3, puffs: 8, droplets: 12, haze: 0.5 },
    },
    toxic: {
      about: 'Noxious fumes drifting off a cauldron: slow, heavily curling acid-green vapour with dense puffs.',
      colors: ['#9cff3d', '#3e8c18', '#e6ff8a'], speed: 0.7,
      params: { curl: 2.1, puffs: 13, thickness: 1.35, wisps: 5 },
    },
    bathhouse: {
      about: 'Warm golden sauna steam: lush, soft rising clouds with high curl and gentle glowing warmth.',
      colors: ['#ffe4a8', '#e08b4f', '#fff7dc'], glow: 1.3,
      params: { width: 2.0, thickness: 1.7, puffs: 14, haze: 1.8, droplets: 2 },
    },
    streetMist: {
      about: 'Soft warm orange mist drifting low across a wide street.',
      colors: ['#ff9c4f', '#d46226', '#ffd4a8'], speed: 0.45, glow: 0.9,
      parts: { wisps: { off: true }, haze: { size: 2.3 }, puffs: { size: 2.0 }, glow: { size: 1.35 } },
      params: { width: 2.8, wisps: 1, rise: 0.9, curl: 1.4, thickness: 1.5, puffs: 14, haze: 2.2, droplets: 0 },
    },
    exhaustionMist: {
      about: 'Short puffs of warm peach mist curl upward like a tired runner’s breath.',
      colors: ['#ffbc90', '#d88067', '#ffe5c4'], speed: 1.18, glow: 0.25,
      parts: { puffs: { size: 1.85 }, wisps: { off: true }, light: { off: true } },
      params: { width: 0.4, wisps: 1, rise: 1.35, curl: 1.3, thickness: 1.3, puffs: 7, haze: 0, droplets: 0 },
    },
    morningMist: {
      about: 'Pale morning mist rising slowly in soft wisps and low haze off wide open fields.',
      colors: ['#e6f0ec', '#a2bab5', '#fff4d6'], speed: 0.42, glow: 0.5,
      parts: { haze: { size: 2.2 }, puffs: { size: 1.85 }, wisps: { size: 0.65 } },
      params: { width: 2.8, wisps: 5, rise: 1.45, curl: 1.3, thickness: 1.35, puffs: 12, haze: 2.2, droplets: 0 },
    },
    veilSteam: {
      about: 'A dense linen-white veil of rising steam blurs and softens whatever fabric or scene sits behind it.',
      colors: ['#eeeae2', '#b8c0c8', '#ffffff'], speed: 0.45, glow: 0.7, density: 1.8,
      parts: { haze: { size: 2.5, opacity: 0.9 }, puffs: { size: 2.1, opacity: 0.85 }, wisps: { size: 0.7 }, glow: { size: 1.35 } },
      params: { width: 2.5, wisps: 3, rise: 2.3, curl: 1.0, thickness: 1.55, puffs: 15, haze: 2.2, droplets: 0 },
    },
    rainbowSteam: {
      about: 'Rainbow-coloured steam rising in bright shifting bands above a wide row of dye pots.',
      colors: ['#ff3d5a', '#ffb52e', '#3ee06a', '#3f8cff'], speed: 0.9, glow: 0.85,
      parts: {
        puffs: { colors: { secondary: '#ff4d6d', primary: '#ff9f1c', accent: '#3ee06a', core: '#3fa0ff', light: '#b06bff' }, brightness: 1.35, saturation: 1.15, size: 1.25 },
        haze: { hue: 25, size: 1.35, brightness: 1.25 }, wisps: { size: 1.15 }, droplets: { hue: 170, brightness: 1.15 }, glow: { size: 1.15 },
      },
      params: { width: 2.8, wisps: 8, rise: 1.9, curl: 1.25, thickness: 1.2, puffs: 15, haze: 1.8, droplets: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
