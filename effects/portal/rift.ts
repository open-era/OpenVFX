import { clamp01, defineEffect, ease, fade, fall, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { riftEdge, riftTear } from '../../shapes/rift.ts';

type Params = 'height' | 'width' | 'crackle' | 'jaggedness' | 'rim' | 'motes' | 'fragments' | 'burst';

// Two seconds: exact whole frames in stepped themes (30 at 15 fps, 24 at 12 fps), so loops never stutter.
const PERIOD = 2;
// Brief: opens in 0.3 s with a burst of shards.
const OPEN = 0.3;
// Release after stop(): pinches shut from both ends with a crack.
const RELEASE = 0.55;
// Slit vertical half-length inside its quad, leaving room for sharp tips and halo.
const LEN = 0.82;

/** Pinch curves over the release (0 at stop, 1 at end): both ends race inward and snap shut cleanly by e = 0.58. */
const pinchLen = (e: number): number => {
  if (e < 0.08) return 1 + 0.03 * ease.out(e / 0.08);
  if (e >= 0.58) return 0;
  return 1.03 * (1 - ease.in(clamp01((e - 0.08) / 0.5)));
};

const pinchOpen = (e: number): number => {
  if (e < 0.12) return 1 + 0.08 * ease.out(e / 0.12);
  if (e >= 0.56) return 0;
  return 1.08 * (1 - ease.in(clamp01((e - 0.12) / 0.44)));
};

const pinchQuad = keys([0, 1], [0.58, 1], [0.64, 0]);

/** Both versions share one builder; `calm` is reduced motion: steady glowing tear, calm bridging filaments, no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height: H, width: W, crackle, jaggedness: jag, rim, motes, fragments, burst: burstCount } = fx.p as Record<Params, number>;
  const recess = Math.min(0.1 * W, 0.045 * H);
  const scatter = (calm ? 0.45 : 1) * Math.min(H * 0.5, W * 1.3);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const pixelTheme = fx.look.theme.pixel > 0;

  // Isotropic quad framing: tall enough for `height` at uv y = +-LEN, wide enough for `width` + teeth + halo.
  const halfH = (H * 0.5) / LEN;
  const halfW = Math.max(halfH * 0.72, (W * 0.5) / 0.5);
  // Slit half-width in isotropic uv units (matching `q.x = uv.x * ASPECT` where `ASPECT = halfW / halfH`).
  const slitIso = (W * 0.5) / halfH;
  const phase = fx.rand.next();
  const baseRim = (pixelTheme ? 0.075 : flat ? 0.086 * Math.sqrt(chunk) : 0.056) * rim;

  const baseGeom = {
    len: LEN,
    slit: slitIso,
    open: 1,
    jag,
    flicker: calm ? 0 : 1,
    phase,
    solid: flat ? 1 : 0,
  };
  const closeTear = { size: pinchQuad, p: { len: pinchLen, open: pinchOpen } };

  // ---- Opening (0..0.3 s): tears open vertically and horizontally with a bright flash and shard burst.
  const openLen = (u: number): number => LEN * (0.22 + 0.78 * ease.outCubic(u));
  const openWide = (u: number): number => 0.1 + 0.9 * (calm ? ease.outCubic(u) : ease.outBack(u));

  fx.shape(riftTear, {
    name: 'void', facing: 'upright', pos: (u) => [0, 0, -recess * openWide(u)], loop: false, dur: OPEN, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'secondary', glow: 0.1,
    p: { ...baseGeom, len: openLen, open: openWide, flicker: 0 }, close: closeTear,
  });
  fx.shape(riftEdge, {
    name: 'edge', facing: 'upright', pos: [0, 0, 0], loop: false, dur: OPEN, size: [halfW, halfH],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.9,
    p: { ...baseGeom, len: openLen, open: openWide, flicker: 0, rim: baseRim * 1.25 }, close: closeTear,
  });

  if (soft && !calm) {
    fx.shape(glow, {
      name: 'edge', facing: 'upright', pos: [0, 0, 0], loop: false, dur: 0.18, size: [W * 1.2, H * 0.7], color: 'primary', color2: 'accent',
      glow: 1, alpha: ramp(0.75, 0, ease.out), p: { power: 1.7 },
    });
  }

  // Opening burst of shards ripped outward as space tears open (real gravity so top-down gravity: 0 floats them).
  if (burstCount >= 1) {
    fx.sprites({
      name: 'fragments', loop: false, sprite: 'shard', count: burstCount * k, emit: 0.05, life: [0.24, 0.44],
      depthOffset: (p) => scatter * (p.r[3]! - 0.5) * 1.8 * ease.out(p.u),
      from: { shape: 'box', w: W * 0.35, h: H * 0.75 }, speed: calm ? [1.2, 2.5] : [2.8, 5.8], drag: 4.5, gravity: 4.5,
      size: [0.065, 0.115], aspect: [1.3, 2.3], rot: [0, TAU], spin: calm ? 0 : [-8, 8],
      sizeOver: fall(0.35), alphaOver: fall(0.45), color: ['accent', 'primary', 'secondary'], glow: 0.85,
    });
  }

  // ---- Standing loop (starts at OPEN = 0.3 s, past attack = 0.15 s so flat themes never draw faded opening frames).
  fx.shape(riftTear, {
    name: 'void', facing: 'upright', pos: [0, 0, -recess], at: OPEN, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'secondary', glow: 0.1,
    p: baseGeom, close: closeTear,
  });
  fx.shape(riftEdge, {
    name: 'edge', facing: 'upright', pos: [0, 0, 0], at: OPEN, size: [halfW, halfH],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.9,
    p: { ...baseGeom, rim: baseRim }, close: closeTear,
  });

  // ---- Slowly drifting motes glowing inside the dark void slit.
  // Longest life (1.0 s) divides PERIOD (2 s) cleanly for exact seamless loops.
  if (motes > 0) {
    fx.sprites({
      name: 'motes', at: OPEN, sprite: 'mote', rate: motes * n, life: [0.65, 1.0],
      depthOffset: (p) => -recess + (recess + W * 0.22) * p.r[3]! * ease.out(p.u),
      from: { shape: 'box', w: W * 0.58, h: H * 0.62 }, speed: [0.12, 0.36], drag: 1.5,
      orbit: calm ? 0 : [0.4, 0.9], wobble: { amp: 0.06, freq: 1.4 },
      size: [0.045, 0.085], sizeOver: keys([0, 0.15], [0.25, 1], [0.78, 0.85], [1, 0]),
      alphaOver: fade(0.15, 0.25), color: ['accent', 'accent', 'primary'], glow: 0.95,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Torn edge fragments drifting outward and pulled back into the rift.
  // Born along the jagged rim, drift outward under drag, then `pull` draws them back into the centre by life's end!
  if (fragments > 0) {
    fx.sprites({
      name: 'fragments', at: OPEN, sprite: 'shard', rate: fragments * n, life: [0.7, 1.0],
      depthOffset: (p) => scatter * (p.r[3]! - 0.35) * Math.sin(Math.PI * p.u) - recess * ease.in(p.u),
      from: { shape: 'box', w: W * 1.05, h: H * 0.76 }, speed: calm ? [0.7, 1.4] : [1.9, 3.6], drag: 2.9,
      pull: { to: [0, 0], over: (u) => ease.in(u) },
      size: [0.065, 0.115], aspect: [1.2, 2.1], rot: [0, TAU], spin: calm ? 0 : [-5, 5],
      sizeOver: keys([0, 0.2], [0.18, 1], [0.78, 0.85], [1, 0]),
      alphaOver: fade(0.1, 0.22), color: ['secondary', 'primary', 'accent'], glow: 0.7,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- Small sparks spat unevenly from the crackling glowing edges (real gravity so gravity: 0 changes their fall).
  if (crackle > 0.02) {
    fx.sprites({
      name: 'sparks', at: OPEN, sprite: 'spark', rate: 9 * crackle * n, life: [0.25, 0.5],
      depthOffset: (p) => scatter * (p.r[3]! - 0.4) * ease.out(p.u),
      from: { shape: 'box', w: W * 0.95, h: H * 0.8 }, speed: calm ? [0.8, 1.8] : [2.0, 4.6],
      drag: 4.0, gravity: 5.5, size: [0.042, 0.072], aspect: [2.2, 4.0], rot: 'velocity',
      sizeOver: fall(0.35), alphaOver: fade(0.08, 0.35), color: ['accent', 'accent', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
  }

  // ---- Jagged energy arcs jumping across the dark gap between the left and right lips.
  const arcCount = crackle > 0.05 ? Math.min(7, Math.max(3, Math.round(2.5 + crackle * 1.8))) : 0;
  const arcBaseW = (flat ? 0.062 * Math.sqrt(chunk) : 0.054) * Math.sqrt(Math.max(0.45, crackle));
  for (let i = 0; i < arcCount; i += 1) {
    const yNorm = lerp(-0.58, 0.58, arcCount === 1 ? 0.5 : i / (arcCount - 1)) + fx.rand.range(-0.05, 0.05);
    const yPos = yNorm * H * 0.5;
    const eyeHalf = Math.pow(Math.max(0.06, 1 - yNorm * yNorm), 1.32) * W * 0.54;
    const ph = (i / Math.max(arcCount, 1) + fx.rand.range(-0.04, 0.04) + 1) % 1;
    const yTilt = fx.rand.range(-0.14, 0.14) * H * 0.5;
    const kinkA = fx.rand.range(-1, 1) * 0.15 * H * 0.5 * Math.min(1.4, jag);
    const kinkB = fx.rand.range(-1, 1) * 0.15 * H * 0.5 * Math.min(1.4, jag);

    // Each arc snaps across the gap in a crisp window [0, 0.32] of the 2 s period (staggered evenly, flash-safe).
    const arcEnv = (u: number): number => {
      const t = (u + ph) % 1;
      if (calm) return 0.55 + 0.25 * pulse(1)(t);
      if (t > 0.32) return 0;
      return keys([0, 0], [0.05, 1], [0.2, 0.88], [0.32, 0])(t);
    };
    fx.ribbon({
      name: 'arcs',
      at: OPEN,
      segments: 10,
      head: 1,
      tail: 0,
      width: (u) => arcBaseW * arcEnv(u),
      taper: (s) => 0.45 + 0.55 * Math.sin(clamp01(s) * Math.PI),
      path: (s, u) => {
        const t = (u + ph) % 1;
        const jitter = calm ? 0 : Math.sin(t * TAU * 3 + i * 2.1) * 0.055;
        const x = lerp(-eyeHalf, eyeHalf, s);
        const midJag = Math.sin(s * Math.PI) * (kinkA * Math.sin(s * TAU) + kinkB * Math.cos(s * Math.PI * 1.5) + jitter);
        const y = yPos + lerp(-yTilt * 0.5, yTilt * 0.5, s) + midJag;
        const z = Math.sin(Math.PI * s) * (eyeHalf * (0.38 + 0.24 * Math.cos(ph * TAU)) + jitter);
        return [x, y, z];
      },
      color: ['primary', 'accent', 'accent', 'primary'],
      alpha: 1,
      glow: 1,
      // Shrink solid to 0 width first, then drop alpha to 0 once already invisible (zero ghost, zero pop).
      close: { size: keys([0, 1], [0.24, 0]), alpha: keys([0, 1], [0.24, 1], [0.28, 0]) },
    });
  }

  // ---- Closing crack on stop(): sharp pinch-shut flash & shard snap right as both ends meet at (0, 0).
  // Shrinks cleanly to 0 in flat themes (no grey fade ghost in toon) and clears well before RELEASE ends.
  const snapAt = RELEASE * 0.44;
  if (!calm) {
    const peakSnap = Math.max(W, H * 0.44) * k;
    fx.shape(burst, {
      name: 'edge', facing: 'upright', pos: [0, 0, 0], when: 'stop', at: snapAt, dur: RELEASE * 0.26,
      size: flat ? keys([0, peakSnap * 0.35], [0.32, peakSnap], [0.85, peakSnap * 0.25], [1, 0]) : ramp(W * 0.35, peakSnap, ease.outExpo),
      rot: fx.rand.angle(), color: 'primary', color2: 'accent',
      alpha: flat ? keys([0, 1], [0.88, 1], [1, 0]) : fall(0.25), glow: 1,
      p: { spikes: 7, sharp: 2.5, inner: ramp(0.28, 0.06), jitter: 0.6 },
    });
  } else if (soft) {
    fx.shape(glow, {
      name: 'edge', facing: 'upright', pos: [0, 0, 0], when: 'stop', at: snapAt, dur: RELEASE * 0.26, size: W * 0.7,
      color: 'primary', color2: 'accent', alpha: keys([0, 0], [0.35, 0.7], [1, 0]), glow: 0.9,
    });
  }

  if (burstCount >= 1) {
    fx.sprites({
      name: 'fragments', when: 'stop', at: snapAt, sprite: 'shard', count: Math.max(3, Math.round(burstCount * 0.65 * k)),
      emit: 0.02, life: [0.1, 0.16], from: { shape: 'point' },
      depthOffset: (p) => scatter * (p.r[3]! - 0.5) * ease.out(p.u),
      speed: calm ? [1.0, 2.0] : [2.4, 5.2], drag: 5.5, gravity: 4,
      size: [0.055, 0.095], aspect: [1.5, 2.6], rot: 'velocity',
      sizeOver: keys([0, 1], [0.6, 0.75], [1, 0]), alphaOver: fade(0.05, 0),
      color: ['accent', 'primary', 'secondary'], glow: 0.9,
    });
  }

  // ---- Pulsing rift light.
  fx.light({
    name: 'light', color: 'primary',
    intensity: (u) => 0.75 + 0.22 * Math.cos(u * TAU * 2) * (calm ? 0.3 : 1),
    radius: Math.max(H, W) * 2.1 + 0.8,
    close: { alpha: keys([0, 1], [0.55, 1.3], [0.85, 0]) },
  });

  // ---- Sound & camera feel.
  fx.sound('portal', { loop: true, pitch: 0.92, volume: 0.75 });
  fx.sound('zap', { volume: 0.55, pitch: 0.85 });
  fx.sound('zap', { when: 'stop', at: snapAt, pitch: 0.72, volume: 0.75 });
  if (!calm) {
    fx.feel({ shake: 0.1, zoom: 0.015 });
    fx.feel({ when: 'stop', at: snapAt, shake: 0.14 });
  }
}

export default defineEffect({
  id: 'portal.rift',
  title: 'Rift',
  category: 'portal',
  kind: 'rim',
  objects: [],
  use: 'A ragged vertical tear in space rips open and crackles until stopped, then pinches shut from both ends: place it where the rift hovers.',
  find: {
    en: ['rift', 'space tear', 'dimensional rift', 'void tear', 'crack in space', 'portal slit', 'fissure portal', 'warp tear'],
    zh: ['空间裂隙', '裂隙', '次元裂缝', '虚空裂痕', '时空裂口'],
  },
  events: ['portal.open', 'spawn.portal'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 1.8,
  // At height 3.8, width 1.8, crackle 2.5: halfH = 1.9 / 0.82 = 2.32, plus outward shards/sparks reach ~3.1 units.
  extentMax: 3.4,
  elemental: true,
  params: {
    height: { default: 2.2, min: 1.0, max: 3.8, about: 'Total height of the vertical rift slit in units; 2.2 stands taller than a character.' },
    width: { default: 0.85, min: 0.35, max: 1.8, about: 'Width of the eye-shaped opening at its middle in units.' },
    crackle: { default: 1, min: 0, max: 2.5, about: 'How intensely the edges crackle, jump arcs across the gap and spit sparks; 0 is quiet.' },
    jaggedness: { default: 1, min: 0.15, max: 2.0, about: 'How ragged and toothed the torn edges are: 0.2 nearly smooth slit, 2 deeply jagged tear.' },
    rim: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the glowing energy edge framing the rift.' },
    motes: { default: 10, min: 0, max: 28, about: 'Slowly drifting motes glowing inside the dark rift per second; 0 for none.' },
    fragments: { default: 8, min: 0, max: 24, about: 'Torn edge fragments drifting outward and pulled back per second.' },
    burst: { default: 14, min: 0, max: 36, about: 'Shards thrown out when the rift rips open and when it pinches shut.' },
  },
  variants: {
    abyss: {
      about: 'A deep violet-black void tear: tall and heavily jagged, churning with drifting motes and pulled-back fragments.',
      colors: ['#9b4dff', '#351078', '#e6ccff'],
      params: { height: 2.8, jaggedness: 1.6, fragments: 18, motes: 18 },
    },
    crimson: {
      about: 'A fierce crimson demon tear: blazing red-orange rim spitting heavy sparks and frequent arcs across the gap.',
      colors: ['#ff3b3b', '#8c0d1f', '#ffd68a'], pitch: 0.82,
      params: { crackle: 2.2, rim: 1.6, burst: 26 },
    },
    slit: {
      about: 'A razor-thin stealth cut: narrow, smooth-edged and quiet with no drifting fragments.',
      volume: 0.6,
      params: { width: 0.42, jaggedness: 0.25, crackle: 0.2, rim: 0.65, fragments: 0 },
      parts: { fragments: { off: true } },
    },
    storm: {
      about: 'An unstable lightning rift: fast electric cyan-white tear crackling wildly with dense jumping arcs.',
      colors: ['#7df3ff', '#2c5cff', '#ffffff'], speed: 1.3,
      params: { crackle: 2.4, jaggedness: 1.8, width: 1.25 },
    },
    colossal: {
      about: 'A towering world-tear for a raid boss: huge tall and wide opening with thick rims, heavy fragments and big shake.',
      speed: 0.78, shake: 1.6,
      params: { height: 3.4, width: 1.5, rim: 1.5, fragments: 20, motes: 22, burst: 30 },
    },
    starfield: {
      about: 'A quiet deep-blue crack full of drifting starlight: dense glinting motes slide through the void slit with no sparks or debris.',
      colors: ['#a9d6ff', '#081028', '#ffffff'], speed: 0.7,
      params: { width: 1.05, height: 2.4, motes: 28, crackle: 0, fragments: 0, burst: 0, rim: 0.75, jaggedness: 0.7 },
      parts: { fragments: { off: true } },
    },
    airGap: {
      about: 'A clean torn opening in the air with no dark void inside, so the mountain or landscape behind the rift shows through the ragged gap.',
      colors: ['#9fdcff', '#6fb6e6', '#ffffff'], speed: 0.85,
      params: { height: 3.0, width: 1.5, jaggedness: 1.75, rim: 0.48, crackle: 0.8, motes: 6, fragments: 0, burst: 4 },
      parts: { void: { off: true }, fragments: { off: true } },
    },
    crescent: {
      about: 'A wide, low dark crescent gap: a smooth broad curved tear that opens wide like a dark horizon with a thin pale silver rim.',
      colors: ['#cfe0ff', '#0a0e24', '#ffffff'], stretch: [1, 1.6], speed: 0.9,
      params: { height: 1.0, width: 1.8, jaggedness: 0.15, crackle: 0.8, rim: 1.05, motes: 8, fragments: 4, burst: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
