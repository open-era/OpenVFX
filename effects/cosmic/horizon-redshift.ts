import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { horizonAfterglow, horizonBody, horizonRim, horizonVoid, infallLight } from '../../shapes/horizon-redshift.ts';

type Params = 'radius' | 'inwardPull' | 'spin' | 'count' | 'redShift' | 'slowdown' | 'afterglow' | 'blobSize' | 'rimGlow';

// Two seconds: a whole number of drawings in the stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Release after stop(): the light sinks and the rim and afterglow close away before the play ends.
const RELEASE = 1;
// Geometry of the horizon quad, in quad uv units; the rim curve is y = RIM_APEX - RIM_CURVE * x^2.
const HALF_W = 1.75;
const HALF_H = 0.85;
const RIM_CURVE = 0.55;
const RIM_APEX = 0.18;
const RIM_DEPTH = 0.26;
// World-space drop of the rim at the quad's sides, per unit R.
const RIM_DROP = RIM_CURVE * HALF_H;
// Three falling blobs stagger over one period so a light is always sinking somewhere above the rim.
const BLOB_AT = [0, PERIOD / 3, (PERIOD * 2) / 3];

// 3D-first: the horizon is a real glowing body with depth in space. Its painted shadow, rim and afterglow are upright
// decals standing in the world (pos z in front of the solid's depth), so the 3D view turns and foreshortens the arch;
// the falling lights sink at real depths and the motes fan in z. A volumetric haze (fx.volume) surrounds the arch with
// real thickness; its fallback draws nothing in 2D hosts, so every flat sheet keeps its exact drawing.
const CARD_Z = 0.68;
const BODY_Z = 0.15;
/** World y of the horizon rim at world x, for a scale R. */
const rimY = (x: number, R: number): number => -RIM_DROP * R * (x / (HALF_W * R)) ** 2;

/** Both full and reduced-motion versions share one builder; `calm` holds the swirl still and slows the fall. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, inwardPull, spin, count, redShift, slowdown, afterglow, blobSize, rimGlow } = fx.p;
  const R = radius * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0 : spin;
  const slow = calm ? Math.max(slowdown, 0.8) : slowdown;

  // Seeded choices, drawn in the same order whatever the style, so a restyle rebuilds the same layers.
  const phase = fx.rand.next();
  const blobSeeds = [0, 1, 2].map(() => ({
    x: fx.rand.range(-1.15, 1.15),
    y: fx.rand.range(1.0, 1.45),
    size: fx.rand.range(0.88, 1.1),
    bend: fx.rand.sign(),
  }));
  // Seeded depths for the falling lights, drawn after the original seeds so earlier seeded choices stay the same.
  const blobZ0 = [0, 1, 2].map(() => fx.rand.range(-0.9, 0.9));

  // Shared quad of the horizon layers: its apex sits on the effect origin, the rest curves down below it.
  const halfW = HALF_W * R;
  const halfH = HALF_H * R;
  const quadY = -RIM_APEX * halfH;
  const rimW = 0.024 + 0.036 * rimGlow;
  const bloom = 0.35 + 0.65 * rimGlow;
  const closeRimS = keys([0, 0.72], [1, 0]);
  const closeRimA = keys([0, 0.72], [1, 0]);
  // The painted decals stand upright in the world plane in front of the haze body.
  const cardPos: Vec3 = [0, quadY, CARD_Z * R];

  // ---- 1. The dark void and its glowing rim (one part: horizon)
  fx.shape(horizonVoid, {
    name: 'horizon',
    size: [halfW, halfH], pos: cardPos, facing: 'upright',
    color: 'primary', color2: 'secondary',
    glow: 0,
    p: { curve: RIM_CURVE, apex: RIM_APEX, depth: RIM_DEPTH },
    close: { size: closeRimS, alpha: closeRimA },
  });
  fx.shape(horizonRim, {
    name: 'horizon',
    size: [halfW, halfH], pos: cardPos, facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'bad',
    glow: soft ? 0.85 : 0.15,
    p: { curve: RIM_CURVE, apex: RIM_APEX, rim: rimW, width: bloom, shift: redShift, phase },
    close: { size: closeRimS, alpha: closeRimA },
  });

  // ---- 2. The faint lingering afterglow above the rim
  const agHeight = 0.24 + 0.26 * afterglow;
  fx.shape(horizonAfterglow, {
    name: 'afterglow',
    size: [halfW, halfH], pos: cardPos, facing: 'upright',
    color: 'core', color2: 'secondary', color3: 'bad',
    glow: soft ? 1 : 0.12,
    p: { curve: RIM_CURVE, apex: RIM_APEX, height: agHeight, shift: redShift, phase },
    close: { size: keys([0, 0.86], [1, 0]), alpha: keys([0, 0.68], [1, 0]) },
  });

  // ---- 3. The glowing blobs of light that sink toward the rim, slow, stretch and redden
  const slowExp = 1 + 1.5 * slow;
  const stretchK = 0.45 + 0.35 * slow;
  const blobAlpha = keys([0, 0], [0.07, 1], [0.5, 0.92], [0.78, 0.42], [0.96, 0], [1, 0]);
  const blobCloseS = keys([0, 0.66], [1, 0]);
  const blobCloseA = keys([0, 0.66], [1, 0]);
  // Depth of the rim card plane the light settles into, just in front of it.
  const zEnd = (CARD_Z + 0.14) * R;
  for (let i = 0; i < BLOB_AT.length; i += 1) {
    const seed = blobSeeds[i] ?? { x: 0, y: 1.2, size: 1, bend: 1 };
    const startX = seed.x * R;
    const startY = seed.y * R;
    const targetX = startX * 0.25;
    const targetY = rimY(targetX, R) + 0.03 * R;
    const bend = motion * 0.2 * R * seed.bend;
    const z0 = (CARD_Z + (blobZ0[i] ?? 0) * 0.55) * R;
    const reach = (u: number): number => 1 - Math.pow(1 - clamp01(u), slowExp);
    const posAt = (u: number): Vec3 => {
      const t = reach(u);
      return [
        startX + (targetX - startX) * t + Math.sin(Math.PI * t) * bend,
        startY + (targetY - startY) * t,
        z0 + (zEnd - z0) * t,
      ];
    };
    const sb = blobSize * R * seed.size;
    const sizeX = (u: number): number => sb * (1.02 - 0.22 * reach(u));
    const sizeY = (u: number): number => sb * (0.88 + stretchK * reach(u));
    const redAt = (u: number): number => clamp01(redShift * (0.2 + 1.3 * reach(u)));
    fx.shape(infallLight, {
      name: 'light', at: BLOB_AT[i] ?? 0, size: [sizeX, sizeY], pos: posAt,
      color: 'core', color2: 'primary', color3: 'bad',
      glow: soft ? 0.9 : 0.2,
      alpha: blobAlpha, p: { red: redAt },
      close: { size: blobCloseS, alpha: blobCloseA },
    });
  }

  // ---- 4. Glowing motes of matter pulled along a spiral into the rim, shifting from hot to deep red
  const pullPow = 1 + 0.9 * inwardPull;
  const over = (u: number): number => 1 - Math.pow(1 - clamp01(u), pullPow);
  const omega = motion * 1.9;
  const startReach = 0.9 + 0.22 * inwardPull;
  const startTop = (0.72 + 0.16 * inwardPull) * R;
  fx.sprites({
    name: 'motes', sprite: 'spark', rate: count * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 2 * startReach * R, h: 0.7 * R, at: [0, startTop] },
    speed: 0,
    orbit: [omega * 0.8, omega * 1.25],
    pull: { to: [0, 0], over },
    size: [0.06 * R, 0.115 * R],
    aspect: [1.7, 3.1],
    sizeOver: keys([0, 0.08], [0.12, 1], [0.55, 0.86], [1, 0]),
    alphaOver: fade(0.08, 0.3),
    color: ['core', 'bad'],
    glow: soft ? 0.9 : 0.2,
    wobble: calm ? undefined : { amp: 0.05 * R, freq: 2.2 },
    // Each mote spirals at its own depth, wide above the rim and closing onto the rim card plane as it is pulled in.
    depthOffset: p => (CARD_Z + 0.06) * R + (p.r[3] - 0.5) * R * (0.35 + 1.3 * (1 - p.u)),
    close: { size: keys([0, 0.35], [1, 0]), alpha: keys([0, 0.35], [1, 0]) },
  });

  // ---- 5. The horizon's real body in space: a volumetric haze around the arch, with thickness in z. Its fallback
  // draws nothing in 2D hosts, so every flat sheet is unchanged; 3D hosts ray-march it as a glowing body.
  const bodyPos: Vec3 = [0, quadY, BODY_Z * R];
  fx.volume({
    fallback: horizonBody,
    name: 'afterglow', material: 'ice',
    size: [halfW, halfH], pos: bodyPos,
    color: 'secondary', color2: 'secondary', color3: 'secondary',
    glow: soft ? 0.38 : 0.08,
    close: { size: keys([0, 0.86], [1, 0]), alpha: keys([0, 0.68], [1, 0]) },
    thickness: 0.68, density: 0.62, turbulence: 0.95, flow: 0.3,
  });

  // ---- 6. Sound
  fx.sound('portal', { loop: true, volume: 0.5, pitch: 0.6 });
  fx.sound('sweep', { at: 0.02, volume: 0.4, pitch: 0.7 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 0.65 });

}

export default defineEffect({
  id: 'cosmic.horizon-redshift',
  title: 'Horizon redshift',
  category: 'cosmic',
  use: 'Place on the dark edge of a gravity well: glowing light sinks toward the horizon, slows, reddens and fades into a faint afterglow above the rim.',
  find: {
    en: [
      'redshift fade near event horizon',
      'redshift',
      'event horizon',
      'gravitational redshift',
      'light reddening near black hole',
      'fading red glow at horizon',
      'slowing light gravity well',
    ],
    zh: ['引力红移', '事件视界', '黑洞边缘红光', '红移淡出', '视界附近变红'],
  },
  events: ['absorb'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.8,
  center: [0, 0.5],
  // At radius 1.8, blobSize 0.62 and all parameters at their largest, the light's quad reaches about 3.2 units out.
  extentMax: 3.2,
  elemental: true,
  kind: 'vortex',
  objects: [],
  source: 'black-holes/frozen-glow-at-the-edge',
  params: {
    radius: { default: 1, min: 0.55, max: 1.8, about: 'Overall size of the horizon rim and the light sinking toward it, in units; 1 is about three and a half units wide.' },
    inwardPull: { default: 1, min: 0.4, max: 2, about: 'Strength of the inward pull on the drifting motes: higher draws them from farther out and snaps them in faster.' },
    spin: { default: 1, min: -2, max: 2, about: 'How fast the motes circle the horizon as they are drawn in, in turns per period; negative swirls the other way, 0 for a straight inward fall.' },
    count: { default: 28, min: 6, max: 64, about: 'How many glowing motes of matter are pulled toward the horizon each second.' },
    redShift: { default: 0.65, min: 0, max: 1, about: 'How strongly the falling light reddens as it nears the horizon; 0 keeps it hot, 1 turns it deep red early.' },
    slowdown: { default: 0.65, min: 0, max: 1, about: 'How much the fall slows and stretches as it nears the horizon; 0 falls at a steady pace, 1 almost freezes above the rim.' },
    afterglow: { default: 0.85, min: 0.25, max: 1.6, about: 'How tall the lingering afterglow band above the rim grows.' },
    blobSize: { default: 0.4, min: 0.2, max: 0.62, about: 'Size of each glowing blob of falling light, in units.' },
    rimGlow: { default: 1, min: 0.4, max: 1.8, about: 'Thickness and bloom of the glowing horizon rim.' },
  },
  variants: {
    frozen: {
      about: 'A near-frozen horizon: deep red light hangs almost still above a thick glowing rim with a tall faint afterglow.',
      colors: ['#ff5a3a', '#7c1a3d', '#ffd9b8'],
      params: { slowdown: 1, redShift: 1, afterglow: 1.35, count: 14, spin: 0, blobSize: 0.44 },
    },
    crimsonWhirl: {
      about: 'A fast crimson whirl: dense red sparks spiral quickly into a tight, bright afterglow.',
      colors: ['#ff3b1f', '#8a0f24', '#ffb36b'],
      params: { spin: 2, inwardPull: 1.7, count: 48, blobSize: 0.34, afterglow: 0.6, slowdown: 0.45 },
    },
    coolEdge: {
      about: 'A cold blue edge: the light stays pale blue and drops quickly into a sharp rim with almost no reddening.',
      colors: ['#4fd8ff', '#2a3fa8', '#e8f8ff'],
      params: { redShift: 0.12, slowdown: 0.3, spin: -1.5, count: 34, rimGlow: 1.4, blobSize: 0.32 },
    },
    wideFall: {
      about: 'A wide, slow amber fall: bigger blobs drift down into a tall glowing afterglow over a broad rim.',
      colors: ['#ff6a2a', '#9a2a1a', '#fff0c8'],
      params: { radius: 1.25, blobSize: 0.56, afterglow: 1.5, count: 38, spin: -1, slowdown: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
