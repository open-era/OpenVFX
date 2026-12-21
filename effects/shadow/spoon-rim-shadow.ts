import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { clayLip, clayPot, lampPool, potContact, spoonShade } from '../../shapes/spoon-rim-shadow.ts';

type Controls = 'radius' | 'laps' | 'bowl' | 'handle' | 'hug' | 'grip' | 'shade' | 'soft' | 'lamp' | 'motes';

const closeSize: Curve = (e) => (1 - e) * (1 - e);
const moteClose: Curve = (e) => Math.max(0, 1 - e * 2.6);

/** A round clay pot on a lamplit tabletop with a spoon's shadow circling its rim. `calm` is the reduced-motion take. */
function tabletop(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const bowl = p.bowl * k;
  const handle = p.handle * k;
  const grip = p.grip * k;
  const soft = p.soft * k;
  // The shadow rides just outside the rim's footprint so the pot does not hide it from above.
  const rim = R * 1.36;
  const laps = Math.max(1, Math.round(p.laps));
  const start = fx.rand.angle();
  // Clockwise seen from above: the bowl leads along the rim and the handle trails behind it.
  const angle = (u: number): number => calm ? start + 0.52 * Math.sin(TAU * u) : start - TAU * laps * u;
  const turn = (u: number): number => angle(u) - Math.PI / 2;
  // The quad hugs the spoon (bowl and bent handle) with its penumbra, and is centred on it so the layer's
  // measured reach stays close to what it draws.
  const tail = 0.85 * bowl + handle;
  const curved = p.hug > 0.002;
  const bendR = curved ? rim / p.hug : 0;
  const ang = curved ? Math.min(tail / bendR, Math.PI) : 0;
  const tailX = curved ? -(ang >= Math.PI / 2 ? bendR : bendR * Math.sin(ang)) : -tail;
  const tailY = curved ? bendR * (Math.cos(ang) - 1) : 0;
  const tailHalf = grip * 1.71;
  const pad = soft * 3.2 + 0.03;
  const xMin = Math.min(-1.18 * bowl, tailX - tailHalf) - pad;
  const xMax = 1.38 * bowl + pad;
  const yMin = Math.min(-0.97 * bowl, tailY - tailHalf) - pad;
  const yMax = 0.97 * bowl + pad;
  const ax = (xMin + xMax) / 2;
  const ay = (yMin + yMax) / 2;
  const hw = (xMax - xMin) / 2;
  const hh = (yMax - yMin) / 2;
  const lampR = R * p.lamp;
  const boxW = 1.8 * R;
  const boxH = 1.05 * R;
  const boxY = 0.86 * R;

  // 1. A warm pool of lamplight on the tabletop; the shadow reads against it.
  fx.shape(lampPool, {
    name: 'lamplight', space: 'ground', size: lampR / 0.92, color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.42, close: { size: closeSize },
    p: { power: 1.6, cycles: 2, phase: fx.rand.next(), breathe: calm ? 0.35 : 1, edge: 0.92 },
  });
  // 2. The pot's own soft contact shade on the table.
  fx.shape(potContact, {
    name: 'pot', space: 'ground', size: R * 1.12, color: 'secondary', color2: 'accent',
    glow: 0, close: { size: closeSize }, p: { radius: 0.82, seed: 1.7 },
  });
  // 3. The spoon's shadow circling the rim, lying flat on the table around the pot.
  fx.shape(spoonShade, {
    name: 'shadow', space: 'ground',
    pos: u => {
      const a = angle(u);
      return [rim * Math.cos(a) + ax * Math.sin(a) + ay * Math.cos(a), rim * Math.sin(a) - ax * Math.cos(a) + ay * Math.sin(a)];
    },
    rot: turn,
    size: [hw, hh], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    close: {
      size: closeSize,
      p: { bowl: closeSize, handle: closeSize, grip: closeSize, rim: closeSize, soft: closeSize, ax: closeSize, ay: closeSize },
    },
    p: { bowl, handle, grip, hug: p.hug, rim, soft, shade: p.shade, ax, ay },
  });
  // 4. The pot standing upright above its shade: a rounded belly, a raised band and a rolled lip.
  fx.mesh({
    name: 'pot', geometry: 'dome', size: R, tilt: Math.PI, pos: [0, 0, R], count: 1, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.05,
    close: { size: closeSize },
    fallback: {
      shape: clayPot,
      spec: {
        size: R, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: { size: closeSize },
        p: { seed: 2.3, band: 0.62, rings: 7 },
      },
    },
  });
  const bandSize = (0.714 * R) / 0.92;
  fx.mesh({
    name: 'pot', geometry: 'ring3', size: bandSize, pos: [0, 0, 0.3 * R], count: 1, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.03,
    close: { size: closeSize },
    fallback: {
      shape: clayLip,
      spec: {
        size: bandSize, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: { size: closeSize },
        p: { radius: 0.92, tube: 0.08, gloss: 0.3, joints: 5, seed: 0.7 },
      },
    },
  });
  const lipSize = R / 0.92;
  fx.mesh({
    name: 'pot', geometry: 'ring3', size: lipSize, pos: [0, 0, R], count: 1, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.85, emissive: 0.07,
    close: { size: closeSize },
    fallback: {
      shape: clayLip,
      spec: {
        size: lipSize, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: { size: closeSize },
        p: { radius: 0.92, tube: 0.08, gloss: 0.9, joints: 6, seed: 1.4 },
      },
    },
  });
  // 5. Dust motes hanging in the lamplight: a spatial cloud around the pot, slowly lifting in the warm air.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity, life: [2, 3],
    from: { shape: 'box', w: boxW, h: boxH, at: [0, boxY] },
    flight: { from3d: { shape: 'sphere', at: [0, boxY, 0], r: 0.62 * R }, tilt: 0.5, dragZ: 0.8, flowZ: 0.1 },
    dir: Math.PI / 2, spread: 2.4, speed: [0.04, 0.22], drag: 1, gravity: -0.03,
    wobble: { amp: 0.05, freq: 1.3 },
    size: [0.03 * k, 0.066 * k], sizeOver: fade(0.2, 0.35), alphaOver: fade(0.12, 0.32),
    color: ['core', 'primary', 'accent'], glow: 0.85, close: { size: moteClose },
  });
  fx.sound('wind', { loop: true, pitch: 0.72, volume: 0.1 });
}

export default defineEffect({
  id: 'shadow.spoon-rim-shadow',
  title: 'Spoon shadow circling pot rim',
  category: 'shadow', kind: 'shadow', objects: ['pot'],
  use: 'Place at the centre of a round clay pot on a tabletop to cast a spoon’s shadow circling its rim in a warm pool of lamplight.',
  find: {
    en: ['spoon shadow circling pot rim', 'moving spoon shadow around a pot', 'spoon silhouette orbiting a pot mouth', 'lamp shadow circling clay pot', 'spoon shadow on a pot rim'],
    zh: ['勺影绕着锅沿转', '绕着陶罐边缘转动的勺子影子', '汤匙影子绕罐口', '锅沿上的勺影', '勺子影子绕圈'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 6, release: 0.6,
  center: [0, 0.05], extent: 1.6, extentMax: 2.05,
  params: {
    radius: { default: 0.74, min: 0.58, max: 0.88, about: 'Radius of the pot’s mouth and of the shadow’s circuit around it.' },
    laps: { default: 1, min: 1, max: 3, about: 'Full circuits the spoon shadow makes around the rim each loop.' },
    bowl: { default: 0.22, min: 0.14, max: 0.28, about: 'Half-width of the spoon shadow’s bowl.' },
    handle: { default: 0.72, min: 0.44, max: 1, about: 'Length of the spoon shadow’s handle.' },
    hug: { default: 0.72, min: 0, max: 1, about: 'How far the handle bends to hug the rim instead of lying straight.' },
    grip: { default: 0.06, min: 0.038, max: 0.08, about: 'Half-width of the spoon shadow’s handle at its root.' },
    shade: { default: 0.85, min: 0.35, max: 0.96, about: 'Darkness of the spoon shadow.' },
    soft: { default: 0.055, min: 0.022, max: 0.095, about: 'Softness of the shadow’s penumbra in effect units.' },
    lamp: { default: 1.55, min: 1.25, max: 2.15, about: 'Radius of the lamplight pool relative to the pot radius.' },
    motes: { default: 12, min: 0, max: 24, about: 'Dust motes drifting through the lamplight per second, 0 for none.' },
  },
  variants: {
    duskBroad: {
      about: 'A slow, heavy sunset shadow on a broad pot under a wide warm lamp with few motes.',
      colors: ['#ff9d52', '#7a3348', '#ffd36b', '#fff1c6'], speed: 0.72,
      params: { radius: 0.82, bowl: 0.23, handle: 0.72, hug: 0.92, shade: 0.9, soft: 0.075, lamp: 2.1, motes: 5 },
    },
    quickSpoon: {
      about: 'An oversized serving spoon with a long straight handle whips twice around a small pot.',
      colors: ['#59d9c8', '#2a4a8c', '#ffe066', '#fffbe6'], speed: 1.1,
      params: { radius: 0.62, laps: 2, bowl: 0.25, handle: 0.88, hug: 0.08, grip: 0.068, soft: 0.035, shade: 0.78, lamp: 1.5, motes: 20 },
    },
    coldStill: {
      about: 'A cool blue tabletop where the shadow curves tight around the lip and no dust hangs in the air.',
      colors: ['#7fc8ff', '#2b3a78', '#dff1ff', '#ffffff'], speed: 0.55,
      params: { radius: 0.68, bowl: 0.16, handle: 0.55, hug: 1, grip: 0.042, shade: 0.92, soft: 0.04, lamp: 1.7, motes: 0 },
    },
  },
  build(fx) { tabletop(fx, false); },
  reduced(fx) { tabletop(fx, true); },
});
