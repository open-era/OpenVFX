import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { headlightBeam, headlightBike, headlampGlare, roadSpill } from '../../shapes/motorcycle-headlight-afterimages.ts';

type Controls =
  | 'copies' | 'trail' | 'size' | 'reach' | 'spread'
  | 'linger' | 'glare' | 'spill' | 'motes' | 'bob' | 'flicker';

/** Beam tilt below level, in radians. */
const PITCH = 0.085;

/** Local bound of the bike (and optional beam) around its ride origin, plus the quad centre offset and half-size. */
function bounds(R: number, beam: number, spread: number) {
  const cp = Math.cos(PITCH);
  const sp = Math.sin(PITCH);
  const left = -0.93 * R;
  const right = Math.max(0.92 * R, 0.60 * R + beam);
  const lampY = 0.19 * R;
  const halfB = 0.5 * spread * beam * cp;
  const top = Math.max(0.92 * R, lampY + halfB + 0.06 * R);
  const bottom = Math.min(-0.66 * R, lampY - beam * sp - halfB - 0.06 * R);
  const cx = 0.5 * (left + right);
  const cy = 0.5 * (top + bottom);
  const X = 1.12 * Math.max(0.5 * (right - left), 0.5 * (top - bottom));
  return { cx, cy, X };
}

export default defineEffect({
  id: 'vehicle.motorcycle-headlight-afterimages',
  title: 'Motorcycle headlight afterimages',
  category: 'vehicle',
  use: 'Place at the contact patch of a lone motorcycle at night to leave a looping train of distinct fading headlamp echoes behind it, with its beam ahead and light spilled on the road.',
  find: {
    en: ['motorcycle headlight afterimages', 'fading bike lamp echoes', 'lone headlamp ghost trail', 'night rider light afterimage', 'single helmet lamp copies', 'motorbike beam afterimages'],
    zh: ['摩托车前灯残影', '车灯渐隐重影', '夜间摩托灯光残像', '单个前灯拖影', '摩托车头灯幻影'],
  },
  events: ['buff.speed'],
  timing: 'loop', duration: 2, release: 0.45,
  extent: 3.3, extentMax: 4.25, center: [-0.62, 0.64],
  kind: 'echo', objects: ['bike'], elemental: true,
  params: {
    copies: { default: 3, min: 2, max: 5, about: 'Number of fading exposures trailing behind the bike.' },
    trail: { default: 3.4, min: 2.2, max: 4.2, about: 'Distance in units the last exposure recedes behind the bike.' },
    size: { default: 1, min: 0.82, max: 1.16, about: 'Half-size of the motorcycle and rider in units.' },
    reach: { default: 2, min: 1.35, max: 2.6, about: 'Length of the headlamp beam ahead of the bike in units.' },
    spread: { default: 0.55, min: 0.32, max: 0.88, about: 'Width of the beam cone at its far end as a share of its length.' },
    linger: { default: 1.55, min: 0.95, max: 1.95, about: 'Seconds a single exposure lingers before it has faded away.' },
    glare: { default: 0.55, min: 0.34, max: 0.85, about: 'Half-size of the headlamp flare around the lamp in units.' },
    spill: { default: 1, min: 0.6, max: 1.4, about: 'Size of the light pooled on the road under and ahead of the bike.' },
    motes: { default: 34, min: 10, max: 64, about: 'Number of dust glints floating in the headlamp beam at once.' },
    bob: { default: 0.055, min: 0.015, max: 0.14, about: 'Vertical suspension bob of the bike and rider in units.' },
    flicker: { default: 0.35, min: 0.05, max: 0.9, about: 'How much the headlamp pulses as the bike rides; 0.05 is steady, 0.9 a failing lamp.' },
  },
  variants: {
    highBeam: {
      about: 'An icy blue long beam cuts far ahead while three wide echoes hang back in the dark.',
      colors: ['#7ad9ff', '#2a59c8', '#e8fbff', '#ffffff'], speed: 1.08,
      params: { reach: 2.55, spread: 0.84, trail: 3.9, copies: 3, linger: 1.85, glare: 0.82, spill: 1.35, motes: 56 },
    },
    dyingLamp: {
      about: 'A failing amber headlamp stutters through a tight trail of short golden echoes.',
      colors: ['#ffb340', '#8a3a1c', '#ffe9a8', '#fff8dd'], speed: 1.25,
      params: { flicker: 0.9, trail: 2.5, copies: 5, linger: 1.1, glare: 0.42, reach: 1.5, spread: 0.38, motes: 16, spill: 0.75 },
    },
    rainNight: {
      about: 'A slow wide teal glow with five short-lived echoes for a quiet wet street.',
      colors: ['#4fe3c1', '#126b78', '#d6fff4', '#f2fffb'], speed: 0.74,
      params: { copies: 5, linger: 1, trail: 3, spread: 0.72, reach: 1.8, bob: 0.14, motes: 46, glare: 0.46 },
    },
    sprint: {
      about: 'A compact red-orange sprint with two heavy echoes right on the tail of the bike.',
      colors: ['#ff5a3c', '#8a1431', '#ffd36b', '#fff1d6'], speed: 1.45,
      params: { copies: 2, trail: 2.2, linger: 1.92, reach: 2.45, spread: 0.42, glare: 0.8, motes: 30, bob: 0.015, spill: 0.85 },
    },
  },
  build(fx) {
    const { copies, trail, size, reach, spread, linger, glare, spill, motes, bob, flicker } = fx.p as Record<Controls, number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const duration = 2;
    const phase = fx.rand.range(0, 1);
    const flickerPhase = fx.rand.range(0, TAU);
    const bobPhase = fx.rand.range(0, TAU);

    const R = size * (0.86 + 0.14 * k);
    const yBase = 0.64 * R;
    const lampX = 0.555 * R;
    const lampYOff = 0.19 * R;
    const beamLen = reach * (0.7 + 0.3 * R);
    const span = Math.min(0.98, linger / duration);

    const flick = (u: number): number => calm
      ? 1 - 0.22 * flicker
      : 1 - flicker * (0.5 + 0.5 * Math.cos(TAU * u + flickerPhase));
    const bobY = (u: number): number => calm ? 0 : bob * R * Math.sin(TAU * u + bobPhase);

    // ---- 1. Light spilled on the road plane (space: 'ground'), behind the bike and under the trailing echoes.
    const poolHalf = spill * (0.35 * R + 0.38 * beamLen);
    const poolDepth = spill * (0.18 + 0.26 * spread) * (0.9 + 0.1 * R);
    const poolX = spill * (0.3 * beamLen + 0.12 * R);
    fx.shape(roadSpill, {
      name: 'roadLight', space: 'ground',
      pos: [poolX, 0], size: [poolHalf, poolDepth],
      color: 'core', color2: 'primary', color3: 'secondary',
      alpha: (u) => 0.55 + 0.45 * flick(u), glow: 0.42,
      p: { hot: 1 },
    });
    fx.shape(roadSpill, {
      name: 'roadLight', space: 'ground',
      pos: [-trail * 0.5, 0], size: [trail * 0.5 + 0.35 * R, poolDepth * 0.82],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: 0.5, glow: 0.3,
      p: { hot: 0.55 },
    });

    // ---- 2. Fading echo exposures: one combined shape each (bike, rider, lamp and its beam), in outline mode.
    const n = Math.max(2, Math.round(copies));
    const beamE = beamLen * 0.5;
    const bndE = bounds(R, beamE, spread);
    for (let i = n - 1; i >= 0; i -= 1) {
      const start = (i + phase) / n;
      const ageAt = (u: number): number => calm ? ((i + 0.5) / n) * span * 0.82 : (start + u) % 1;
      const gAt = (u: number): number => clamp01(ageAt(u) / span);
      const strengthAt = (u: number): number => {
        if (calm) return 1;
        const g = gAt(u);
        return ease.smooth(clamp01(g * 8)) * ease.smooth(clamp01((1 - g) * 3.2));
      };
      const scaleAt = (u: number): number => 1 - 0.3 * gAt(u);
      const echoX = (u: number): number => -trail * (0.04 + 0.96 * gAt(u));
      const bobE = calm ? 0 : bob * R * Math.sin(bobPhase - TAU * start);
      const spinE = phase * TAU - TAU * 2 * start;
      fx.shape(headlightBike, {
        name: 'echoes',
        pos: (u) => [echoX(u) + bndE.cx * scaleAt(u), yBase + bobE + bndE.cy * scaleAt(u)],
        size: (u) => bndE.X * scaleAt(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
        alpha: (u) => 0.92 * strengthAt(u) * (1 - 0.62 * gAt(u)),
        p: {
          radius: (u) => R * scaleAt(u),
          beam: (u) => beamE * scaleAt(u),
          spread, pitch: PITCH,
          cx: (u) => bndE.cx * scaleAt(u),
          cy: (u) => bndE.cy * scaleAt(u),
          spin: spinE,
          lamp: (u) => strengthAt(u) * (0.88 - 0.3 * gAt(u)),
          hollow: 1,
        },
      });
    }

    // ---- 3. The solid headlamp beam cone, from the bike's lamp along the road ahead.
    const beamHalf = beamLen / 1.84;
    const lampAt = (u: number): [number, number] => [lampX, yBase + bobY(u) + lampYOff];
    fx.shape(headlightBeam, {
      name: 'beam',
      pos: (u) => {
        const lamp = lampAt(u);
        return [lamp[0] + beamHalf * Math.cos(PITCH), lamp[1] - beamHalf * Math.sin(PITCH)];
      },
      rot: -PITCH, size: [beamHalf, beamHalf],
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: (u) => flick(u), glow: 0.82,
      p: { reach: 1, spread, power: 1 },
    });

    // ---- 4. The opaque motorcycle and rider (object).
    const bnd = bounds(R, 0, spread);
    fx.shape(headlightBike, {
      name: 'bike',
      pos: (u) => [bnd.cx, yBase + bobY(u) + bnd.cy],
      size: bnd.X,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
      p: {
        radius: R, beam: 0, spread, pitch: PITCH, cx: bnd.cx, cy: bnd.cy,
        spin: (u) => phase * TAU + TAU * 2 * u * (calm ? 0 : 1),
        lamp: flick, hollow: 0,
      },
    });

    // ---- 5. The lamp flare at the nose and a point light for lit hosts.
    fx.shape(headlampGlare, {
      name: 'lamp',
      pos: lampAt, size: glare * (0.85 + 0.15 * R),
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: (u) => 0.35 + 0.65 * flick(u), glow: 0.95,
      p: { flare: 0.62, power: 1 },
    });
    fx.light({ name: 'lamp', color: 'primary', pos: [lampX, yBase + lampYOff], radius: (0.9 + 0.35 * reach) * R, intensity: (u) => (0.8 + 0.5 * flick(u)) * k });

    // ---- 6. Dust glints sparkling in the beam volume in 3D, drifting back and down.
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: Math.max(6, Math.round(motes * (0.6 + 0.4 * k))),
      life: [0.55, 1],
      from3d: { shape: 'box', at: [lampX + beamLen * 0.3, yBase + lampYOff - 0.02, 0], w: beamLen * 0.9, h: 0.24 + spread * beamLen * 0.36, d: 0.9 },
      dir: Math.PI, spread: 0.6, tilt: 0.16,
      speed: calm ? [0.08, 0.5] : [0.25, 1.7],
      gravity: 0.55, gravityZ: 0.05, drag: 1.1, dragZ: 1.4,
      flow: { strength: calm ? 0.05 : 0.22, scale: 0.55, scroll: 1.1, z: 0.14 },
      size: [0.05, 0.1], sizeOver: (u) => 0.65 + 0.35 * Math.sin(Math.PI * u),
      color: ['core', 'primary', 'accent'],
      alphaOver: (u) => Math.min(1, u * 7) * (1 - u) ** 1.35,
      glow: 0.9,
    });

    fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.68 });
  },
});
