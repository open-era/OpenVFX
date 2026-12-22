import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { handShadow, warmBloom } from '../../shapes/amber-kettle-glow.ts';
import { ring } from '../../shapes/basic.ts';

/** Three seconds: a whole number of drawings at 15 fps (45) and 12 fps (36), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.9;
/** Direction of the long hand-shaped shadow on the floor, in radians from +x. */
const SHADOW_ANGLE = -0.34;
/** Kettle foot on the floor, in effect units before intensity scaling. */
const KETTLE_X = -0.72;
const KETTLE_Y = 0.34;

type Param =
  | 'glow' | 'shadowLength' | 'shadowWidth' | 'fingers' | 'softness' | 'warmEdge'
  | 'kettleSize' | 'ringGlow' | 'motes' | 'flicker';

/** Kettle body profile, revolved around the up axis: [radius, height] in local units, bottom to top. */
const KETTLE_PROFILE: readonly (readonly [number, number])[] = [
  [0.30, 0.00], [0.34, 0.03], [0.43, 0.14], [0.49, 0.30], [0.49, 0.46], [0.44, 0.60],
  [0.35, 0.70], [0.25, 0.77], [0.23, 0.81], [0.27, 0.83], [0.21, 0.89], [0.09, 0.93],
  [0.055, 0.94], [0.07, 0.97],
];

/** Curved spout cut from a flat outline: [right, up] in the same local units as the body. */
const SPOUT_OUTLINE: readonly (readonly [number, number])[] = [
  [0.26, 0.33], [0.56, 0.46], [0.74, 0.66], [0.84, 0.87], [0.75, 0.90], [0.62, 0.72], [0.44, 0.56], [0.24, 0.50],
];

/** Bail handle arching over the lid: outer arc then inner arc, [right, up]. */
const HANDLE_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.42, 0.58], [-0.44, 0.78], [-0.32, 0.96], [-0.14, 1.06], [0.14, 1.06], [0.32, 0.96], [0.44, 0.78], [0.42, 0.58],
  [0.35, 0.58], [0.37, 0.77], [0.27, 0.91], [0.12, 0.98], [-0.12, 0.98], [-0.27, 0.91], [-0.37, 0.77], [-0.35, 0.58],
];

/** One builder for the full play and the calm reduced-motion version. */
function scene(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const ph0 = fx.rand.angle();
  const ph1 = fx.rand.angle();
  const ph2 = fx.rand.angle();
  const liveFlicker = calm ? 0.35 : 1;
  // Gentle hearth breathing, whole cycles per period so the loop closes.
  const breathe = (u: number): number => 1 + liveFlicker * p.flicker *
    (0.07 * Math.sin(TAU * u + ph0) + 0.04 * Math.sin(TAU * 2 * u + ph1));
  const shrink = keys([0, 1], [0.55, 0], [1, 0]);

  const kx = KETTLE_X * k;
  const ky = KETTLE_Y * k;
  const dirX = Math.cos(SHADOW_ANGLE);
  const dirY = Math.sin(SHADOW_ANGLE);
  const shadowRot = SHADOW_ANGLE - Math.PI * 0.5;
  const halfLen = p.shadowLength * 0.555 * k;
  const halfW = p.shadowWidth * 0.60 * k;
  const midDist = halfLen * 0.86 - 0.06 * k;
  const pcx = kx + dirX * p.shadowLength * 0.62 * k;
  const pcy = ky + dirY * p.shadowLength * 0.62 * k;
  const poolR = (0.56 + 0.28 * p.shadowLength + 0.16 * p.glow) * k;
  const shadowBody: Role = fx.recoloured('shadow') ? 'secondary' : 'dark';

  // ---- 1. The warm bloom of light pooling on the floor around the shadow's edge (part: glow).
  // Outer soft wash first, only in soft themes; it keeps the corner of the room softly lit.
  if (fx.look.edge > 0.2) {
    fx.shape(warmBloom, {
      name: 'glow', space: 'ground', dur: PERIOD,
      pos: [pcx - 0.10 * k, pcy + 0.06 * k],
      size: poolR * 1.34,
      color: 'secondary', color2: 'secondary', color3: 'core', glow: 0.35,
      p: { power: (u) => (0.30 + 0.22 * p.glow) * breathe(u), core: 0.30, uneven: 0.55 },
      close: { size: shrink },
    });
  }
  fx.shape(warmBloom, {
    name: 'glow', space: 'ground', dur: PERIOD,
    pos: (u) => [pcx + (calm ? 0 : 0.015 * k * p.flicker * Math.sin(TAU * u + ph2)), pcy],
    size: poolR,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.6,
    p: { power: (u) => (0.50 + 0.42 * p.glow) * breathe(u), core: 0.42, uneven: 0.35 },
    close: { size: shrink },
  });

  // ---- 2. The long warm cast shadow: a hand-shaped silhouette lying on the floor (part: shadow).
  fx.shape(handShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD,
    pos: (u) => {
      const sway = calm ? 0 : 0.018 * p.flicker * Math.sin(TAU * u + ph2);
      const a = SHADOW_ANGLE + sway;
      return [kx + Math.cos(a) * midDist, ky + Math.sin(a) * midDist];
    },
    size: [halfW, (u) => halfLen * (calm ? 1 : 0.985 + 0.015 * Math.sin(TAU * u + ph1))],
    rot: (u) => shadowRot + (calm ? 0 : 0.02 * p.flicker * Math.sin(TAU * u + ph2)),
    color: shadowBody, color2: 'primary', color3: 'core', glow: 0,
    p: { spread: p.fingers, soft: p.softness, warm: (u) => p.warmEdge * breathe(u) },
    close: { size: shrink },
  });

  // ---- 3. The warm burner ring under the kettle (part: ring).
  fx.shape(ring, {
    name: 'ring', space: 'ground', dur: PERIOD, pos: [kx, ky],
    size: (0.62 + 0.10 * p.kettleSize) * k,
    color: 'primary', color2: 'core', color3: 'primary', glow: 0.85,
    p: {
      radius: 0.54,
      width: (u) => (0.07 + 0.085 * p.ringGlow) * (0.86 + 0.14 * breathe(u)),
      bloom: 1,
    },
    close: { size: shrink },
  });

  // ---- 4. The kettle warming on the ring: a solid prop standing above the floor (part: kettle, object).
  const h = 0.78 * p.kettleSize * k;
  const kettle = {
    name: 'kettle', dur: PERIOD, pos: [kx, ky, 0] as const, size: h, rot: SHADOW_ANGLE,
    color: 'secondary' as Role, color2: 'primary' as Role, color3: 'core' as Role,
    rim: 0.72, emissive: 0.30, close: { size: shrink }, fallback: 'none' as const,
  };
  fx.mesh({ ...kettle, geometry: { kind: 'lathe', segments: 14, profile: KETTLE_PROFILE } });
  fx.mesh({ ...kettle, geometry: { kind: 'extrude', outline: SPOUT_OUTLINE, depth: 0.15 } });
  fx.mesh({ ...kettle, geometry: { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.10 } });

  // ---- 5. Warm dust motes drifting up through the hearth light in 3D (part: motes).
  fx.sprites({
    name: 'motes', sprite: 'mote', dur: PERIOD,
    rate: p.motes * fx.intensity * 0.75, life: [0.6, 1.0],
    from: { shape: 'disc', r: 0.45 * poolR, at: [pcx, pcy] },
    flight: { from3d: { shape: 'sphere', at: [0.04 * k, 0.30 * k, 0.22 * k], r: 0.55 * k }, dragZ: 0.7, flowZ: 0.14 },
    speed: [(calm ? 0.02 : 0.04) * k, (calm ? 0.09 : 0.16) * k],
    gravity: -0.10 * k, drag: 0.85,
    wobble: { amp: (calm ? 0.01 : 0.025) * k, freq: 1.2 },
    depthOffset: (q) => (q.r[3] - 0.5) * 0.6 * k * q.u,
    size: [0.032 * k, 0.075 * k],
    sizeOver: keys([0, 0.35], [0.12, 1], [0.55, 0.94], [1, 0]),
    alphaOver: fade(0.16, 0.45),
    color: ['core', 'primary', 'secondary'], glow: 0.85,
    close: { size: shrink },
  });

  // ---- 6. A real light for hosts with lighting, breathing with the hearth (part: glow).
  fx.light({
    name: 'glow', dur: PERIOD, color: 'primary', pos: [pcx, 0.34 * k],
    radius: poolR * 1.25,
    intensity: (u) => p.glow * 0.55 * breathe(u) * (calm ? 0.9 : 1),
    close: { alpha: (u) => 1 - u },
  });

  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.85 });
  fx.sound('tick', { when: 'stop', volume: 0.22, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.amber-kettle-glow',
  title: 'Amber glow around kettle shadow',
  category: 'shadow',
  use: 'Place at a hearth or stove where a kettle warms on the ring, so a long hand-shaped cast shadow lies across the floor with a gentle warm bloom around its edge.',
  find: {
    en: ['amber glow around kettle shadow', 'kettle warming on ring warm shadow', 'hand-shaped cast shadow with warm glow', 'long warm shadow under cupboard', 'amber bloom around hand shadow'],
    zh: ['水壶影子周围的琥珀色光晕', '炉圈上水壶的暖色长影', '手形投影周围的暖光', '水壶暖光与长影', '琥珀色光晕'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  center: [0.36, 0.05],
  extent: 1.95,
  extentMax: 2.3,
  elemental: true,
  kind: 'shadow',
  objects: ['kettle'],
  source: 'knitted-teapot-cosy-sprite/kettle-warmth-under-cupboard',
  params: {
    glow: { default: 1, min: 0.45, max: 1.7, about: 'Brightness and spread of the warm bloom of light around the shadow edge.' },
    shadowLength: { default: 1.55, min: 0.95, max: 2.15, about: 'Length of the long hand-shaped cast shadow in units.' },
    shadowWidth: { default: 0.66, min: 0.45, max: 0.90, about: 'Width of the hand shadow across the palm and spread fingers.' },
    fingers: { default: 0.62, min: 0.25, max: 1, about: 'How wide the fingers of the shadow hand spread.' },
    softness: { default: 0.58, min: 0.15, max: 1, about: 'Softness of the shadow edge; 1 is a broad gentle penumbra.' },
    warmEdge: { default: 0.78, min: 0.3, max: 1.25, about: 'Strength of the warm amber penumbra hugging the shadow edge.' },
    kettleSize: { default: 0.9, min: 0.7, max: 1.1, about: 'Height of the kettle standing on the warm ring.' },
    ringGlow: { default: 0.85, min: 0.35, max: 1.4, about: 'Thickness and brightness of the glowing burner ring under the kettle.' },
    motes: { default: 14, min: 4, max: 26, about: 'Warm dust motes drifting up through the light each second.' },
    flicker: { default: 0.55, min: 0.15, max: 1, about: 'How much the hearth light breathes and the shadow sways.' },
  },
  variants: {
    amberHearth: {
      about: 'Warm amber and gold light in a deeper, cosier palette with a softer, longer shadow.',
      colors: ['#ffb347', '#7a3416', '#ffd98a', '#fff4cf'],
      speed: 0.85,
      params: { glow: 1.25, warmEdge: 1.0, softness: 0.8, flicker: 0.8, shadowLength: 1.8, fingers: 0.7 },
    },
    longDusk: {
      about: 'A very long late-evening shadow stretches across a broad dim pool of amber light.',
      speed: 0.82,
      params: { shadowLength: 2.1, shadowWidth: 0.78, glow: 1.15, softness: 0.85, flicker: 0.7, fingers: 0.85, motes: 8 },
    },
    closeDim: {
      about: 'A small, dim corner: a compact kettle and a short soft shadow with only a faint warm pool.',
      scale: 0.82,
      speed: 1.12,
      params: { glow: 0.55, shadowLength: 1, shadowWidth: 0.52, kettleSize: 0.74, ringGlow: 0.45, motes: 6, flicker: 0.35, warmEdge: 0.5, softness: 0.4 },
    },
    brightRing: {
      about: 'A strong bright burner ring and wider spread fingers throw a bold warm pool in a lively flicker.',
      colors: ['#ff8c2e', '#5c2408', '#ffcf6b', '#fff1c0'],
      params: { ringGlow: 1.35, glow: 1.55, fingers: 1, warmEdge: 1.15, kettleSize: 1, motes: 24, flicker: 1, shadowWidth: 0.85, softness: 0.3, shadowLength: 1.35 },
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
