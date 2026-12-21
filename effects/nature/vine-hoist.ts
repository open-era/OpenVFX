import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hookAura, hookProp, wiltedLeaf } from '../../shapes/vine-hoist.ts';

type Control = 'lift' | 'reach' | 'sag' | 'tail' | 'thickness' | 'curl' | 'climb' | 'hookSize' | 'spores' | 'leafSize';

/** Total play length in seconds: the lit cord drops, the hook snags the limp strand, then the hoist and settle. */
const DURATION = 2.4;
/** Seconds until the hook snaps onto the drooping arch of the strand. */
const T_ENTER = 0.22;
/** Seconds of hoist after the snag. */
const PULL = DURATION - T_ENTER;
/** Ease-out rate of the hoist, 1/s. */
const RATE = 1.05;
/** The root of the vine on the floor. */
const ROOT_X = -0.34;
/** Rest height of the catch point on the wilted arch. */
const CATCH_Y = 0.55;
/** Floor contact height for the limp strand. */
const FLOOR = 0.05;
/** Height of the solid hook relative to the drawn strands, so it lines up in the floor view and the camera view. */
const MY = 1.075;
/** Where the hook holds the strand, measured from the root along the strand. */
const S_C = 0.66;
/** Strand positions of the two wilted leaves still clinging to the vine. */
const LEAF_AT = [0.3, 0.84];

/** Smooth clamp to the floor so a limp strand and its leaves lie on the ground instead of sinking through it. */
function softFloor(y: number, floor: number): number {
  const d = y - floor;
  return floor + 0.5 * (d + Math.sqrt(d * d + 0.0016));
}

function hoist(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { lift, reach, sag, tail, thickness, curl, climb, hookSize, spores, leafSize } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const hs = hookSize * k;
    const hx = ROOT_X + 0.5 * reach;
    const loopR = 0.34 * hs;
    const shankLen = 0.28 * hs;
    const shankBase = 0.92 * loopR;
    const auraSize = 0.98 * hs;
    const hoistSpeed = lift * RATE / (1 - Math.exp(-RATE * PULL));

    const phase = fx.rand.angle();
    const phaseB = fx.rand.angle();
    const lean = fx.rand.sign();
    const spinDir = fx.rand.sign();

    const progress = (t: number): number => {
      const age = Math.min(PULL, Math.max(0, t - T_ENTER));
      return (1 - Math.exp(-RATE * age)) / (1 - Math.exp(-RATE * PULL));
    };
    const hookY = (t: number): number => CATCH_Y + lift * progress(t);
    /** Where the glowing cord meets the hook: a little inside the shank in the camera view, at its end in the floor view. */
    const attachY = (t: number): number => 0.931 * (hookY(t) + 0.52 * hs);
    const cordTop = attachY(DURATION) + 0.42;

    const R: Vec2 = [ROOT_X, 0];
    const hookPt = (t: number): Vec2 => [hx, hookY(t)];

    // Root to catch: a long slack strand that lies coiled on the floor at rest and lifts into a limp bow.
    function rootToCatch(q: number, t: number): Vec2 {
      const H = hookPt(t);
      const dx = H[0] - R[0];
      const dy = H[1] - R[1];
      const c = Math.hypot(dx, dy) || 1e-4;
      const tx = dx / c;
      const ty = dy / c;
      const nx = ty;
      const ny = -tx;
      const p = progress(t);
      const endAmp = 0.11 + 0.07 * sag;
      const amp = endAmp + (2.2 * sag - endAmp) * Math.pow(1 - p, 1.55);
      const wave = 0.035 * Math.sin(q * Math.PI * 2 + phase + t * 1.4) * (1 - 0.55 * p);
      const off = amp * Math.sin(Math.PI * q) + wave * q * (1 - q) * 2.4;
      return [R[0] + tx * c * q + nx * off, softFloor(R[1] + ty * c * q + ny * off, FLOOR)];
    }

    // Catch to tip: a fixed-length limp tail that drapes on the floor, then swings and dangles with a curled tip.
    function tailPoint(q: number, t: number): Vec2 {
      const H = hookPt(t);
      const p = progress(t);
      const age = Math.max(0, t - T_ENTER);
      const settle = clamp01(age / 0.22);
      const swing = calm ? 0 : 0.7 * Math.exp(-1.35 * age) * Math.sin(7 * age + phase) * settle * (1 - 0.25 * p);
      const softened = ease.smooth(p);
      const theta0 = lerp(-1.22 + 0.08 * lean, -1.5708, softened) + swing * 0.55;
      const kEnd = 0.85 + 0.55 * curl;
      const kRest = 1.15 + 0.75 * curl;
      const bend = lerp(kRest, kEnd, softened);
      const len = tail * 1.05;
      const th = theta0 + bend * q;
      const x = H[0] + len * (Math.sin(th) - Math.sin(theta0)) / bend;
      const y = H[1] + len * (-Math.cos(th) + Math.cos(theta0)) / bend;
      return [x, softFloor(y, FLOOR)];
    }

    const strand = (s: number, t: number): Vec2 => (s <= S_C ? rootToCatch(s / S_C, t) : tailPoint((s - S_C) / (1 - S_C), t));
    const tangentAt = (s: number, t: number): number => {
      const a = strand(Math.max(0.002, s - 0.012), t);
      const b = strand(Math.min(0.998, s + 0.012), t);
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    };
    const sweep = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.86) / 0.11));
    const sweepHead = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.86) / 0.11));
    const strandWidth = thickness * k * 1.95;

    // Root contact: a ground ring pulsing out from the roots where the strand is torn loose.
    fx.shape(ring, {
      name: 'roots', space: 'ground', at: T_ENTER, dur: 0.9, pos: [ROOT_X, 0],
      size: (u) => 0.62 * k * (0.55 + 0.45 * ease.outCubic(u)) * (1 - ease.inCubic(clamp01((u - 0.72) / 0.28))),
      color: 'accent', color2: 'core',
      glow: flat ? 0 : 0.5,
      p: { radius: (u) => 0.2 + 0.52 * ease.outCubic(u), width: 0.09, bloom: flat ? 0.3 : 0.8 },
    });

    // Root ridges: solid ground cracks spreading as the strand drags free, then fading into the soil.
    fx.mesh({
      name: 'roots', geometry: 'cracks', at: 0.26, dur: DURATION - 0.26,
      count: 2, variation: 0.4, pos: [ROOT_X, 0, 0.012], rot: 0.5 + 0.3 * lean, radius: 0.12,
      size: (u) => 0.62 * k * (0.35 + 0.65 * ease.outCubic(clamp01(u * 2.2))),
      erode: (u) => ease.inCubic(clamp01((u - 0.52) / 0.4)),
      color: 'secondary', color2: 'primary', color3: 'accent',
      emissive: flat ? 0.12 : 0.45, rim: 0.75,
      fallback: 'none',
    });

    // Halo and glint behind the glowing hook.
    fx.shape(hookAura, {
      name: 'hook', at: T_ENTER, dur: PULL,
      pos: (u) => [hx, hookY(T_ENTER + u * PULL)],
      size: (u) => auraSize * hookPop(u) * hookOut(u),
      rot: (u) => 0.35 * spinDir * (u * PULL) + 0.2 * Math.sin(u * Math.PI * 2),
      color: 'accent', color2: 'core', color3: 'primary',
      glow: flat ? 0 : 0.55,
      p: { star: (u) => 0.66 + 0.1 * Math.sin(u * 11 + phase), ring: 0.8, rays: 10 },
    });

    // Thin vines that climb on their own from the root, curling at their tips.
    const climbH = climb * k;
    for (let j = 0; j < 2; j += 1) {
      const h = climbH * (j === 0 ? 1 : 0.68);
      const off = j === 0 ? 0.06 : 0.3;
      const ph = phase + j * 2.3 + (j ? 1.1 : 0);
      const dir = j === 0 ? 1 : -1;
      const growAt = (u: number): number => {
        const t = u * DURATION;
        const start = 0.1 + j * 0.16;
        return ease.outCubic(clamp01((t - start) / 1.15)) * (1 - ease.inCubic(clamp01((t - 1.98) / 0.32)));
      };
      fx.ribbon({
        name: 'climbers', dur: DURATION, segments: 26,
        head: growAt,
        path: (s, u) => {
          const t = u * DURATION;
          const tip = clamp01((s - 0.72) / 0.28);
          const wig = Math.sin(s * 5.4 + ph + t * 0.8) * 0.16 * (0.35 + 0.65 * s) * dir;
          const curlAmt = curl * (j === 0 ? 0.16 : 0.12);
          return [
            ROOT_X + off * dir + wig + 0.16 * dir * s * s + dir * curlAmt * tip * tip,
            FLOOR + h * s + curlAmt * 0.8 * Math.sin(tip * 2.6),
          ];
        },
        width: (u) => strandWidth * (j === 0 ? 0.44 : 0.34) * (1 - ease.inCubic(clamp01((u * DURATION - 1.98) / 0.32))),
        taper: (s) => (1 - 0.5 * s * s) * (1 + 0.12 * Math.sin(s * 14 + ph)),
        color: ['secondary', 'accent', 'primary'], glow: 0.2,
      });
    }

    // Glowing cord: drops from above onto the catch point, then pulls the hook up and winds back out.
    const cordPath = (s: number, u: number): Vec2 => {
      const t = u * DURATION;
      const drop = ease.outCubic(clamp01(t / T_ENTER));
      const e = lerp(cordTop, attachY(t), drop);
      const sway = calm ? 0 : 0.045 * Math.sin(s * 5.2 + phase + t * 2) * (0.3 + 0.7 * s) * clamp01(t / 0.5);
      const x = lerp(hx - 0.16 + 0.05 * lean, hx, Math.pow(s, 1.35)) + sway;
      return [x, lerp(cordTop, e, s)];
    };
    fx.ribbon({
      name: 'line', dur: DURATION, segments: 18, path: cordPath,
      tail: (u) => ease.inCubic(clamp01((u - 0.86) / 0.1)),
      width: () => 0.058 * k, taper: (s) => 0.9 + 0.1 * s,
      color: ['primary', 'accent', 'core'], glow: 0.65,
    });

    // The wilted strand the hook hoists: a thick drooping stem with a twisting highlight along it.
    fx.ribbon({
      name: 'vine', dur: DURATION, segments: 56,
      path: (s, u) => strand(s, u * DURATION),
      head: sweepHead,
      width: (u) => strandWidth * sweep(u),
      taper: (s) => (1 - 0.68 * Math.pow(s, 1.15)) * (1 + 0.06 * Math.sin(s * 23 + phase)),
      color: ['secondary', 'primary', 'accent'], glow: 0.2,
    });
    const twistAmp = 0.5 * thickness * k;
    fx.ribbon({
      name: 'vine', dur: DURATION, segments: 56,
      path: (s, u) => {
        const t = u * DURATION;
        const a = strand(Math.max(0, s - 0.012), t);
        const b = strand(Math.min(1, s + 0.012), t);
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const m = Math.hypot(dx, dy) || 1e-4;
        const n = twistAmp * Math.sin(s * 34 + t * 2.2 + phaseB) * (0.35 + 0.65 * s);
        return [a[0] + (dy / m) * n, a[1] - (dx / m) * n];
      },
      head: sweepHead,
      width: (u) => strandWidth * 0.24 * sweep(u),
      taper: (s) => 1 - 0.55 * s,
      color: ['accent', 'core', 'secondary'], glow: 0.35,
    });

    // Two wilted leaves still clinging to the strand; they dangle and flutter once the strand lifts clear.
    {
      const leafHalf = 0.46 * leafSize * k;
      for (let i = 0; i < LEAF_AT.length; i += 1) {
        const along = LEAF_AT[i] as number;
        const ph = phase + i * 2.1 + (i ? 1.3 : 0);
        const leafPhi = (t: number): number => {
          const p = progress(t);
          const age = Math.max(0, t - T_ENTER);
          const flutter = calm ? 0.06 * Math.sin(age * 2 + ph) : 0.3 * Math.sin(age * 6.2 + ph) * clamp01(age / 0.3);
          return lerp(-0.45 - 0.25 * lean, -1.45, ease.smooth(p)) + flutter + 0.25 * Math.cos(tangentAt(along, t));
        };
        fx.shape(wiltedLeaf, {
          name: 'vine', dur: DURATION,
          pos: (u) => {
            const t = u * DURATION;
            const pt = strand(along, t);
            const phi = leafPhi(t);
            const reachL = 0.52 * leafHalf;
            return [pt[0] + reachL * Math.cos(phi), softFloor(pt[1] + reachL * Math.sin(phi), leafHalf * 0.55)];
          },
          rot: (u) => leafPhi(u * DURATION) + Math.PI / 2,
          size: (u) => leafHalf * sweep(u),
          color: 'primary', color2: 'secondary', color3: 'accent',
          glow: flat ? 0 : 0.28,
          p: { droop: 0.75 + 0.35 * curl, notch: 1 },
        });
      }
    }

    // The solid glowing hook: a ring snare around the catch point, a short shank and a barbed point.
    const meshCommon = {
      at: T_ENTER, dur: PULL, count: 1, variation: 0,
      lift: MY * hoistSpeed, drag: RATE, gravity: 0, speed: 0,
      color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const,
      emissive: flat ? 0.5 : 0.95, rim: 1,
    };
    fx.mesh({
      ...meshCommon, name: 'hook', geometry: 'ring3', pos: [hx, 0, MY * CATCH_Y],
      rot: Math.PI / 2, tilt: Math.PI / 2,
      size: (u) => loopR * hookScale(u),
      fallback: {
        shape: hookProp,
        spec: {
          name: 'hook', at: T_ENTER, dur: PULL,
          pos: (u) => [hx, hookY(T_ENTER + u * PULL)],
          size: (u) => hs * hookScale(u),
          color: 'accent', color2: 'secondary', color3: 'core', glow: flat ? 0 : 0.45,
        },
      },
    });
    fx.mesh({
      ...meshCommon, name: 'hook', geometry: 'column', pos: [hx, 0, MY * (CATCH_Y + shankBase)],
      size: (u) => shankLen * MY * hookScale(u),
      fallback: 'none',
    });
    fx.mesh({
      ...meshCommon, name: 'hook', geometry: 'spikes',
      pos: [hx + loopR * Math.cos(2.4), 0, MY * CATCH_Y + loopR * Math.sin(2.4)],
      rot: 0, tilt: Math.PI / 2 - 2.3,
      size: (u) => 0.28 * hs * MY * hookScale(u),
      fallback: 'none',
    });
    fx.light({
      name: 'hook', at: T_ENTER, dur: PULL, color: 'accent',
      pos: [hx, CATCH_Y + lift * 0.5],
      radius: 2 * k,
      intensity: keys([0, 0], [0.06, 1.5], [0.45, 1], [0.85, 0.7], [1, 0]),
    });

    // Glowing spores lift off the rising strand and drift through the air around it.
    fx.field({
      name: 'spores', sprite: 'mote', at: 0.24, dur: DURATION - 0.24,
      count: Math.max(4, Math.round(spores * fx.intensity)), emit: 1.2,
      life: [0.45, 0.9],
      from3d: { shape: 'box', at: [0.02, 1.05, 0], w: 0.75, h: 1.6, d: 0.9 },
      dir: Math.PI / 2, spread: 1.1, tilt: 0.25,
      speed: [0.12 * k, 0.42 * k], gravity: -0.5, gravityZ: 0.08, drag: 0.85, dragZ: 0.85,
      flow: { strength: 0.16, z: 0.18, scale: 0.5, scroll: 1.2 },
      size: [0.03 * k, 0.07 * k],
      sizeOver: keys([0, 0.35], [0.15, 1], [0.7, 0.8], [1, 0.2]),
      alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });

    // Dry leaf scraps shake loose and tumble down as the strand lifts off the floor.
    fx.field({
      name: 'leaves', sprite: 'shard', at: 0.35, dur: DURATION - 0.35,
      count: Math.max(3, Math.round(7 * fx.intensity)), emit: 1.1,
      life: [0.55, 0.85],
      from3d: { shape: 'box', at: [0.05, 1.35, 0], w: 0.7, h: 1.1, d: 0.75 },
      speed: [0.15 * k, 0.5 * k], gravity: 2.6, gravityZ: 0.15, drag: 0.5, dragZ: 0.6,
      spin: [-5, 5], rot: [0, 6.28],
      size: [0.035 * k, 0.075 * k], aspect: [1.2, 2.2],
      sizeOver: keys([0, 0.6], [0.15, 1], [0.8, 0.9], [1, 0.1]),
      alphaOver: keys([0, 0], [0.1, 1], [0.75, 0.9], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.35,
    });

    fx.sound('whoosh', { volume: 0.28, pitch: 1.35 });
    fx.sound('hit', { at: T_ENTER, volume: 0.3, pitch: 1.35 });
    fx.sound('rise', { at: T_ENTER + 0.08, volume: 0.22, pitch: 1.05 });
    fx.feel({ at: T_ENTER, shake: 0.07 });
  };
}

const hookPop = (u: number): number => {
  const a = clamp01(u / 0.085);
  return ease.outCubic(a) * (1 + 0.16 * Math.sin(Math.PI * a));
};
const hookOut = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.87) / 0.13));
const hookScale = (u: number): number => hookPop(u) * hookOut(u);

export default defineEffect({
  id: 'nature.vine-hoist',
  title: 'Glowing hook lifts wilted vine',
  category: 'nature',
  use: 'Play at the root of a limp, wilted vine when a lit hook snags its drooping arch and hoists it off the floor.',
  find: {
    en: ['glowing hook lifts wilted vine', 'lit hook hoists limp vine', 'hook pulls up wilted vine', 'glowing hook snags drooping vine'],
    zh: ['发光的钩子拉起枯萎的藤蔓', '钩子吊起蔫藤', '发光钩子提起枯藤', '钩子拉起枯萎的藤'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: DURATION,
  center: [0.05, 1.12], extent: 1.95, extentMax: 2.7,
  kind: 'growth', objects: ['hook', 'vine'],
  params: {
    lift: { default: 1, min: 0.66, max: 1.5, about: 'How high the hook hoists the caught strand off the floor, in units.' },
    reach: { default: 1, min: 0.6, max: 1.35, about: 'How far the drooping arch of the vine leans to the right of its root.' },
    sag: { default: 0.35, min: 0.15, max: 0.7, about: 'How slack and coiled the strand lies before the pull.' },
    tail: { default: 1, min: 0.65, max: 1.35, about: 'Length of the limp tail that hangs below the hook.' },
    thickness: { default: 0.075, min: 0.05, max: 0.11, about: 'Width of the vine strand and its climbing shoots.' },
    curl: { default: 1, min: 0.45, max: 1.6, about: 'How tightly the tendril tips curl.' },
    climb: { default: 0.95, min: 0.42, max: 1.4, about: 'How high the thin ground vines climb on their own.' },
    hookSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the glowing hook, its loop and its halo.' },
    spores: { default: 22, min: 8, max: 42, about: 'How many glowing spores drift up off the rising vine.' },
    leafSize: { default: 1, min: 0.6, max: 1.25, about: 'Size of the wilted leaves still clinging to the strand.' },
  },
  variants: {
    stringy: {
      about: 'A thin, stringy vine with a long curled tail and a rich cloud of drifting spores.',
      params: { thickness: 0.055, tail: 1.3, curl: 1.5, spores: 38, leafSize: 0.75 },
    },
    heavyHaul: {
      about: 'A thick, heavy strand dragged up slowly by an oversized hook with a wide sag.',
      colors: ['#4f7a3a', '#243c22', '#c6e06a', '#f2ffd8'],
      params: { thickness: 0.105, lift: 1.4, hookSize: 1.25, sag: 0.55, curl: 0.6, leafSize: 1.2 },
      speed: 0.85, scale: 1.05,
    },
    quickSnatch: {
      about: 'A quick, small snatch that whips a short vine up with only a few spores.',
      colors: ['#ffd166', '#d95f3b', '#fff6d6', '#7a2e2e'],
      params: { lift: 0.85, tail: 0.7, spores: 12, curl: 0.7, leafSize: 0.7 },
      speed: 1.35, scale: 0.82,
    },
    moonlit: {
      about: 'A cold moonlit pull with a tall lift and many pale spores rising around the hook.',
      colors: ['#9be7ff', '#2a6fb0', '#e8fbff', '#12305c'],
      params: { lift: 1.3, curl: 1.3, spores: 36, climb: 1.1 },
    },
  },
  build: hoist(false), reduced: hoist(true),
});
