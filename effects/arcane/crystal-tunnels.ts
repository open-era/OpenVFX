import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { crystalBody, crystalFace, crystalGemSolid, crystalTunnel } from '../../shapes/crystal-tunnels.ts';

type Params = 'size' | 'tunnels' | 'width' | 'bend' | 'ribs' | 'pulseSpeed' | 'glints';

// Three seconds: a whole number of drawings in the stepped themes (45 at 15 fps, 36 at 12 fps).
const PERIOD = 3;
const RELEASE = 0.6;
const ATTACK = 0.25;

// Passage layout in crystal quad space: tilt (radians), perpendicular offset, arch height, thickness share,
// depth layer/sweep inside the gem, and pulse phase stagger.
const SLOTS = [
  { tilt: 0.20, offset: 0.18, bend: 0.18, w: 1.00, ph: 0.00, z: -0.06, zArch: 0.20 },
  { tilt: -0.42, offset: -0.24, bend: -0.20, w: 0.88, ph: 0.37, z: 0.06, zArch: -0.18 },
  { tilt: 0.95, offset: -0.05, bend: 0.16, w: 0.78, ph: 0.71, z: -0.01, zArch: 0.22 },
  { tilt: -0.15, offset: 0.42, bend: -0.24, w: 0.72, ph: 0.53, z: 0.09, zArch: -0.16 },
  { tilt: -1.05, offset: 0.10, bend: 0.22, w: 0.66, ph: 0.19, z: -0.09, zArch: 0.18 },
] as const;

/** Standing parts swell briefly at stop(), then collapse cleanly to nothing before the release ends. */
const shut = keys([0, 1], [0.2, 1.06], [0.62, 0.62], [0.85, 0]);
const shutGlow = keys([0, 1], [0.72, 1.06], [0.86, 0]);

/** Clips a point in crystal unit space inward so internal 3D ribbons stay strictly inside the gem silhouette. */
function clampInsideGem(x: number, y: number): readonly [number, number] {
  const maxX = Math.max(0.08, (1 - Math.abs(y) / 0.86) * 0.62);
  const cy = Math.max(-0.62, Math.min(0.62, y));
  const cx = Math.max(-maxX, Math.min(maxX, x));
  return [cx, cy];
}

/** Shared builder for the normal play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    size: S,
    tunnels,
    width,
    bend,
    ribs: rawRibs,
    pulseSpeed,
    glints,
  } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0 ? 1 : 0;
  const phase = fx.rand.next();
  const nTunnels = Math.max(2, Math.min(SLOTS.length, Math.round(tunnels)));
  const ribs = Math.max(4, Math.min(14, Math.round(rawRibs)));
  const pulseCount = Math.max(1, Math.min(4, Math.round(pulseSpeed)));
  // Reduced motion holds the pulses and sheen still instead of streaming them.
  const speed = calm ? 0 : pulseCount;
  const sweep = calm ? 0 : 1;

  // Lift the gem so its lower tip sits cleanly on y = 0 in 3D while matching the flat mesh silhouette in 2D.
  const height = S * 0.96;
  const back = height * (2 - Math.sqrt(3));
  const midZ = -back;
  const frontFaceZ = midZ + S * 0.12;
  const backFaceZ = midZ - S * 0.12;

  // ---- 1. Soft light pool behind the crystal on glowing themes only.
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      facing: 'camera',
      pos: [0, height, backFaceZ - S * 0.14],
      size: (u) => S * 1.30 * (1 + 0.025 * Math.sin(TAU * u)),
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: (u) => 0.17 + 0.05 * Math.sin(TAU * u),
      glow: 1,
      p: { radius: 1, power: 2.1 },
      close: { size: shutGlow, alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- 2. Solid faceted 3D hexagonal crystal body, then its shaded inner back-face artwork.
  fx.mesh({
    name: 'crystal',
    pos: [0, back, height],
    geometry: crystalGemSolid,
    size: S,
    variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.65,
    emissive: soft ? 0.26 : 0.08,
    fallback: 'none',
    close: { size: shut },
  });
  fx.shape(crystalBody, {
    name: 'crystal',
    facing: 'upright',
    pos: [0, height, backFaceZ],
    size: S,
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.10 : 0.10,
    p: { radius: 0.96, phase, solid },
    close: { size: shut },
  });

  // ---- 3. Luminous ribbed passages layered through depth, each paired with a 3D ribbon pulse weaving through the gem.
  for (let i = 0; i < nTunnels; i += 1) {
    const slot = SLOTS[i]!;
    const layerZ = midZ + slot.z * S;
    const slotPhase = (phase + slot.ph + i * 0.27) % 1;
    const cosT = Math.cos(slot.tilt);
    const sinT = Math.sin(slot.tilt);
    const path = (s: number): Vec3 => {
      const t = s * 2 - 1;
      const qx = t * 0.56;
      const qy = slot.offset * 0.68 + slot.bend * bend * 0.72 * (1 - t * t);
      const rx = qx * cosT - qy * sinT;
      const ry = qx * sinT + qy * cosT;
      const [cx, cy] = clampInsideGem(rx, ry);
      const zCurve = slot.z + Math.sin(Math.PI * s) * slot.zArch;
      return [cx * S, height + cy * S, midZ + zCurve * S];
    };
    fx.shape(crystalTunnel, {
      name: 'tunnels',
      facing: 'upright',
      pos: [0, height, layerZ],
      size: S,
      color: 'accent', color2: 'primary', color3: 'core',
      glow: soft ? 0.22 : 0.15,
      p: {
        tilt: slot.tilt,
        offset: slot.offset,
        bend: slot.bend * bend,
        span: 1.3,
        width: 0.12 * width * slot.w,
        taper: 0.62,
        ribs,
        speed,
        phase: slotPhase,
        solid,
        glowAmt: soft ? 1 : 0,
        clip: 0.085,
      },
      close: { size: shut },
    });
    const ribbonW = (0.042 + 0.022 * width) * slot.w * S * 0.55;
    fx.ribbon({
      name: 'tunnels',
      path,
      head: (u) => {
        const p = calm ? 0.72 : (u * pulseCount + slotPhase) % 1;
        return Math.min(1, p + 0.22);
      },
      tail: (u) => {
        const p = calm ? 0.28 : (u * pulseCount + slotPhase) % 1;
        return Math.max(0, p - 0.12);
      },
      width: ribbonW,
      taper: (q) => Math.sin(Math.PI * q) ** 0.7,
      color: ['accent', 'primary', 'core'],
      glow: soft ? 0.85 : 0.12,
      segments: 18,
      close: { alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- 4. The crystal's front table face laid in front of the passages: bevel rim, ridge lines and a sweeping sheen.
  fx.shape(crystalFace, {
    name: 'crystal',
    facing: 'upright',
    pos: [0, height, frontFaceZ],
    size: S,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.26 : 0.18,
    p: { radius: 0.96, phase, solid, sweep },
    close: { size: shut },
  });

  // ---- 5. Sparkles drifting around the crystal in full 3D depth, rising slowly and twinkling out.
  if (glints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'spark',
      rate: glints * fx.intensity * (calm ? 0.35 : 1),
      life: [0.5, 1.0],
      from: { shape: 'ring', at: [0, height], r: S * 0.62 },
      depthOffset: (p) => midZ + (p.r[3] - 0.5) * 1.4 * S,
      speed: calm ? [0.02, 0.08] : [0.06, 0.28],
      drag: 0.8,
      gravity: -0.35,
      orbit: calm ? 0 : [0.35, 1.0],
      wobble: calm ? undefined : { amp: 0.035, freq: 1.7 },
      size: [0.05, 0.095],
      aspect: [1.0, 1.7],
      rot: [0, TAU],
      spin: calm ? 0 : [-1.6, 1.6],
      sizeOver: keys([0, 0.18], [0.18, 1], [0.7, 0.8], [1, 0]),
      alphaOver: fade(0.12, 0.34),
      color: ['accent', 'core', 'primary'],
      glow: 0.95,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // Resonant hum while the crystal is active and a bright chime as it collapses shut.
  fx.sound('portal', { loop: true, volume: 0.34, pitch: 1.18 });
  fx.sound('chime', { when: 'stop', volume: 0.55, pitch: 1.2 });
}

export default defineEffect({
  id: 'arcane.crystal-tunnels',
  title: 'Glowing crystal tunnels',
  category: 'arcane',
  use: 'Place a floating crystal relic, node or arcane doorway whose interior glows with luminous passages while it is active.',
  find: {
    en: ['glowing tunnels inside crystal', 'crystal with glowing tunnels', 'luminous crystal passages', 'faceted crystal tunnels', 'magic crystal passages', 'crystal portal passages'],
    zh: ['水晶内发光隧道', '晶体中的光通道', '发光水晶隧道'],
  },
  events: ['portal.open', 'spawn.portal'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.7,
  center: [0, 1.82],
  extentMax: 4.1,
  kind: 'pathpulse',
  objects: ['crystal'],
  elemental: true,
  params: {
    size: { default: 1.9, min: 1.3, max: 2.5, about: 'Half-size of the crystal in units; the passages and sparkles scale with it.' },
    tunnels: { default: 3, min: 2, max: 5, about: 'Glowing passages weaving through the crystal; rounded to a whole number.' },
    width: { default: 1.0, min: 0.55, max: 1.5, about: 'Thickness multiplier for the glowing passages.' },
    bend: { default: 1.0, min: 0.35, max: 1.7, about: 'How strongly the passages arch and curve across the crystal.' },
    ribs: { default: 9, min: 4, max: 14, about: 'Glowing cross-section ribs marking each passage depth; rounded to a whole number.' },
    pulseSpeed: { default: 2, min: 1, max: 4, about: 'Light pulses that travel along each passage per loop; rounded to a whole number.' },
    glints: { default: 6, min: 0, max: 14, about: 'Sparkles born around the crystal per second; 0 for none.' },
  },
  variants: {
    amethyst: {
      about: 'A violet crystal with five close-woven passages and slow, tall pulses.',
      colors: ['#b57cff', '#441a91', '#ff9bea'],
      params: { tunnels: 5, pulseSpeed: 1, width: 1.12, bend: 1.3 },
    },
    mini: {
      about: 'A small pocket crystal with two narrow passages and only a few drifting sparks.',
      params: { size: 1.35, tunnels: 2, width: 0.85, ribs: 6, glints: 4 },
    },
    charged: {
      about: 'A charged azure crystal strobing with four fast passages and dense sparks.',
      colors: ['#47d5ff', '#123f8f', '#fff2a8'],
      params: { tunnels: 4, pulseSpeed: 4, width: 1.1, ribs: 12, glints: 14, bend: 1.45 },
    },
    hollow: {
      about: 'An emerald crystal carved by two wide slow passages with no sparks around it.',
      colors: ['#38e2a2', '#0b5a48', '#e8fff4'],
      params: { tunnels: 2, width: 1.45, pulseSpeed: 1, bend: 0.7 },
      parts: { glints: { off: true } },
    },
    blazing: {
      about: 'A large amber crystal with four bright fast passages and a halo of sparks.',
      colors: ['#ffb347', '#a8431b', '#fff1b8'],
      params: { size: 2.35, tunnels: 4, pulseSpeed: 3, ribs: 12, glints: 12, bend: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
