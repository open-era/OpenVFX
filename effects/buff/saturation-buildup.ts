import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chromaSprite } from '../../shapes/chroma-sprite.ts';

type Params = 'size' | 'buildup' | 'strands' | 'twist' | 'motes' | 'burst' | 'poolRadius' | 'fins';

/** Seconds of the whole play: colour builds, reaches full saturation and settles away. */
const SPAN = 2.2;
/** Half-size of the sprite card at size 1, before intensity. */
const CARD = 1.02;
/** Sprite centre height as a share of its card half-size, so its feet hover just above the floor. */
const HOVER = 0.72;
/** Share of the play at which the saturated look starts to fade away, gone before the last frame. */
const SETTLE = 0.78;
const GONE = 0.98;

/** A faceted chroma crystal, revolved around its vertical axis: the sprite's solid heart. */
const CRYSTAL = {
  kind: 'lathe',
  segments: 8,
  profile: [[0, -0.55], [0.20, -0.24], [0.34, 0.02], [0.25, 0.30], [0, 0.58]],
} as const;

/** Shared builder for the plain and the reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, buildup, strands, twist, motes, burst, poolRadius, fins } = fx.p as Record<Params, number>;
  const peak = clamp01(buildup);
  const k = Math.sqrt(fx.intensity);
  const r = CARD * size * k;
  const cy = HOVER * r;
  const poolQuad = poolRadius * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const phase2 = fx.rand.angle();
  const spinDir = fx.rand.sign();
  const motion = calm ? 0.32 : 1;

  const rise = (u: number): number => clamp01(u / peak);
  // Colour building up: saturation rises from washed-out to fully vivid, spreading out from the chest.
  const sat = (u: number): number => 0.10 + 0.90 * ease.smooth(rise(u));
  const fill = (u: number): number => 1.5 * ease.smooth(rise(u));
  // Heat drives the glow, the fins and the crystal as the play nears full saturation.
  const heat = (u: number): number => ease.smooth(clamp01((rise(u) - 0.35) / 0.65));
  const intro = (u: number): number => ease.outCubic(clamp01(u / 0.06));
  const outro = (u: number): number => 1 - ease.smooth(clamp01((u - SETTLE) / (GONE - SETTLE)));
  const env = (u: number): number => intro(u) * outro(u);
  const popCurve = bump(Math.min(0.92, Math.max(0.12, peak)));
  const lift = (u: number): number => r * (0.10 * ease.smooth(rise(u)) + 0.030 * motion * Math.sin(phase2 + u * 7.2));
  const grow = (u: number): number => (0.88 + 0.16 * ease.smooth(rise(u))) * (1 + 0.07 * popCurve(u));
  const fadeIn = (u: number): number => intro(u);

  // ---- Pool: a chroma pool lying on the floor under the sprite, swelling and colouring as saturation builds.
  fx.shape(chromaSprite, {
    name: 'pool', space: 'ground', pos: [0, 0], dur: SPAN,
    size: (u) => poolQuad * (0.35 + 0.65 * sat(u)) * (1 + 0.06 * popCurve(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    alpha: (u) => env(u) * (0.55 + 0.45 * sat(u)),
    p: { pass: 2, sat, fill, heat },
  });
  fx.shape(ring, {
    name: 'pool', space: 'ground', pos: [0, 0], at: peak * SPAN, dur: 0.46,
    size: (u) => poolQuad * 1.12 * (0.35 + 0.72 * ease.outCubic(u)),
    color: 'accent', color2: 'core', glow: 0.6,
    alpha: keys([0, 0.9], [0.16, 1], [1, 0]),
    p: { radius: 0.72, width: (u) => 0.20 * (0.25 + 0.75 * (1 - u)) * (1 - ease.inCubic(u)) + 0.015 * (1 - u), bloom: 0.65 },
  });

  // ---- Colour streamers: 3D ribbons winding around the sprite, tightening and spinning as colour builds.
  const strandCount = Math.max(1, Math.round(strands));
  for (let i = 0; i < strandCount; i += 1) {
    const ph = phase + (TAU * i) / strandCount;
    fx.ribbon({
      name: 'ribbons', dur: SPAN, segments: 30,
      width: (u) => 0.13 * r * (0.35 + 0.65 * heat(u)),
      taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * clamp01(s)),
      color: ['secondary', 'primary', 'accent'],
      alpha: (u) => env(u) * (0.35 + 0.65 * heat(u)),
      glow: 0.55,
      path: (s, u): [number, number, number] => {
        const t = ease.smooth(rise(u));
        const rad = r * (1.34 - 0.62 * s) * (1 - 0.16 * t) * (1 - 0.10 * (1 - fadeIn(u)));
        const theta = ph + spinDir * (TAU * twist * s + TAU * 0.50 * motion * u);
        const y = cy + lift(u) + r * (-0.58 + 1.56 * s);
        return [Math.cos(theta) * rad, y, Math.sin(theta) * rad];
      },
    });
  }

  // ---- Aura: soft halo, rays and a ring standing behind the sprite in space.
  fx.shape(chromaSprite, {
    name: 'aura', dur: SPAN, pos: (u): [number, number, number] => [0, cy + lift(u), -0.36 * r], facing: 'upright',
    size: (u) => r * 1.26 * (0.70 + 0.30 * heat(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45, alpha: env,
    p: { pass: 0, sat, fill, heat, rays: 9, phase: (u) => phase + spinDir * TAU * 0.26 * motion * u },
  });

  // ---- Fins: two cards hinged at the body midline and swept back from the camera, so they fold in 3D.
  const hinge = 0.42 + 0.06 * Math.sin(phase2);
  const sweep = Math.sin(hinge);
  const face = Math.cos(hinge);
  for (const side of [1, -1] as const) {
    fx.shape(chromaSprite, {
      name: 'sprite', dur: SPAN, pos: (u): [number, number, number] => [0, cy + lift(u) + 0.02 * r, -0.05 * r],
      facing: [sweep * side, 0, face],
      rot: (u) => 0.04 * motion * Math.sin(phase + u * 9.6 + side) * side,
      size: (u) => r * grow(u),
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.25, alpha: env,
      p: { pass: 1, side, spread: fins, sat, fill, heat },
    });
  }

  // ---- The sprite itself: its drawing stands upright in space, in front of the fins and aura.
  fx.shape(chromaSprite, {
    name: 'sprite', dur: SPAN, pos: (u): [number, number, number] => [0, cy + lift(u), 0.08 * r], facing: 'upright',
    rot: (u) => 0.035 * motion * Math.sin(phase2 + u * 4.4),
    size: (u) => r * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2, alpha: env,
    p: { pass: 3, sat, fill, heat },
  });

  // ---- Solid crystal heart: a faceted lathe gem spinning in front of the chest, glowing as saturation peaks.
  const crystalGrow = (u: number): number => ease.outCubic(clamp01((rise(u) - 0.06) / 0.94));
  fx.mesh({
    name: 'crystal', space: 'view', geometry: CRYSTAL, fallback: 'none',
    pos: (u): [number, number, number] => [0, cy + lift(u) - 0.03 * r, 0.30 * r],
    size: (u) => r * (0.014 + 0.205 * crystalGrow(u)) * (1 + 0.18 * popCurve(u)) * outro(u),
    rot: (u) => phase + spinDir * TAU * 0.42 * motion * u,
    tilt: (u) => 0.10 * motion * Math.sin(phase2 + u * 5.2),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.82, emissive: 0.55,
  });

  // ---- Converging colour motes: streams from a ring in space drawn into the sprite's chest, with depth spread
  // that closes onto the sprite plane as each mote arrives.
  const gatherR = 1.36 * r;
  fx.sprites({
    name: 'motes', sprite: 'spark', dur: SPAN,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: peak * SPAN * 0.62,
    life: [0.34, 0.52],
    from: { shape: 'ring', r: gatherR, at: [0, cy] },
    speed: [-0.62 * gatherR, -0.22 * gatherR],
    pull: { to: [0, cy], over: (u) => Math.pow(u, calm ? 1.15 : 1.75) },
    orbit: [0.25 * motion, 0.70 * motion],
    drag: 0.4,
    size: [0.058 * r, 0.098 * r],
    aspect: [2.0, 3.4],
    rot: 'velocity',
    sizeOver: keys([0, 0.25], [0.16, 1], [0.74, 0.88], [1, 0]),
    alphaOver: fade(0.08, 0.18),
    color: ['accent', 'primary', 'core'],
    glow: 0.95,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.45 * r * (1 - p.u),
    wobble: calm ? undefined : { amp: 0.05 * r, freq: 2.6 },
  });

  // ---- Peak sparks: colour thrown out from the sphere around the chest when full saturation hits, in 3D.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: peak * SPAN,
    count: Math.max(1, Math.round(burst * fx.intensity)),
    emit: 0.03,
    life: [0.26, 0.44],
    from: { shape: 'disc', r: 0.24 * r, at: [0, cy + 0.05 * r] },
    flight: { from3d: { shape: 'sphere', at: [0, cy + 0.05 * r, 0.12 * r], r: 0.26 * r }, tilt: 0.45, dragZ: 1.8 },
    speed: [1.1 * r, 2.3 * r],
    drag: 2.4,
    gravity: 1.2,
    size: [0.05 * r, 0.09 * r],
    aspect: [1.8, 3.2],
    rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.14, 1], [0.70, 0.82], [1, 0]),
    alphaOver: fade(0.04, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- A light that swells with the saturation and settles away with it.
  fx.light({
    name: 'aura', color: 'primary', pos: [0, cy + 0.2 * r], radius: 2.5 * r,
    intensity: (u) => (0.20 + 1.15 * heat(u)) * (0.25 + 0.75 * env(u)),
  });

  // ---- Sounds, a soft camera nudge and a signal at the moment full saturation hits.
  fx.sound('rise', { volume: 0.5 });
  fx.sound('chime', { at: peak * SPAN, volume: 0.55, pitch: 1.1 });
  fx.sound('sparkle', { at: peak * SPAN, volume: 0.4, pitch: 1.25 });
  fx.feel({ at: peak * SPAN, zoom: calm ? 0 : 0.025 });
  fx.signal('saturated', peak * SPAN);
}

export default defineEffect({
  id: 'buff.saturation-buildup',
  title: 'Saturation buildup',
  category: 'buff',
  use: 'Center on a character sprite when colour charges up inside it from washed-out to fully saturated; ends in a bright burst of its own hue.',
  find: {
    en: ['sprite color buildup to saturation', 'color buildup', 'saturation buildup', 'sprite saturates', 'colours intensify', 'chroma charge', 'vivid sprite', 'saturate a sprite'],
    zh: ['精灵色彩凝聚', '颜色逐渐饱和', '色彩充能', '饱和度提升', '精灵上色', '颜色变鲜艳'],
  },
  events: ['pickup.powerup', 'levelup'],
  timing: 'once',
  duration: SPAN,
  extent: 2.3,
  center: [0, 0.9],
  extentMax: 2.5,
  kind: 'sweep',
  objects: ['sprite'],
  params: {
    size: { default: 1, min: 0.75, max: 1.35, about: 'Half-size of the sprite figure in units.' },
    buildup: { default: 0.62, min: 0.45, max: 0.74, about: 'Share of the play over which colour builds to full saturation before the flash and settle.' },
    strands: { default: 2, min: 1, max: 4, about: 'How many colour streamers wind around the sprite; rounded to a whole number.' },
    twist: { default: 1.35, min: 0.6, max: 2.4, about: 'Turns each streamer winds around the sprite on its way up.' },
    motes: { default: 22, min: 6, max: 48, about: 'Colour motes drawn in from around the sprite to its chest.' },
    burst: { default: 16, min: 4, max: 36, about: 'Sparks thrown out at the peak of full saturation.' },
    poolRadius: { default: 1.15, min: 0.6, max: 1.7, about: 'Radius of the colour pool on the floor under the sprite.' },
    fins: { default: 0.88, min: 0.55, max: 1, about: 'How far the side fins spread out from the body, from tucked to full reach.' },
  },
  variants: {
    bloom: {
      about: 'A lush floral bloom: a larger, widely saturated sprite wrapped in three long strands over a broad pool.',
      colors: ['#2ef2c8', '#3d5bff', '#ff4fb8'],
      params: { size: 1.12, strands: 3, twist: 2.0, motes: 32, burst: 22, poolRadius: 1.35, fins: 0.98 },
    },
    ember: {
      about: 'A hot ember flare: crimson and gold saturating fast, with a dense spark burst and two short streamers.',
      colors: ['#ff5a2b', '#a3123f', '#ffd84d'],
      speed: 1.25,
      params: { buildup: 0.48, burst: 28, motes: 30, twist: 1.0, poolRadius: 0.95 },
    },
    tide: {
      about: 'A slow deep-water surge: teal and violet colour creeping up a big sprite inside long streamers over a wide pool.',
      colors: ['#2bb8ff', '#1c2f8f', '#9dffdc'],
      speed: 0.82,
      params: { size: 1.2, twist: 2.2, strands: 3, poolRadius: 1.55, buildup: 0.72, motes: 14, burst: 10 },
    },
    hush: {
      about: 'A quiet compact charge: a small neat sprite with one streamer, a modest spark burst and a small floor pool.',
      params: { size: 0.78, strands: 1, twist: 0.8, burst: 8, motes: 12, poolRadius: 0.7, fins: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
