import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import { gemShadow, GEM, bladeSolid, tweezerStar } from '../../shapes/tweezers-gem-lift.ts';

type Params = 'gemSize' | 'arm' | 'opening' | 'pinch' | 'lift' | 'flare' | 'coil' | 'sparkles';
type V3 = readonly [number, number, number];

const DURATION = 1.25;
/** Lean of the tweezers in the view plane and yaw of the tool about the vertical axis. */
const LEAN = 0.48;
const YAW = 0.38;
const SL = Math.sin(LEAN), CL = Math.cos(LEAN);
const SY = Math.sin(YAW), CY = Math.cos(YAW);
/** Tool axis from the tips up to the heel, and the transverse axis across the two leaves, in view coordinates. */
const AX: V3 = [SL * CY, CL, -SL * SY];
const PX: V3 = [CL * CY, -SL, -CL * SY];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
/** A view-space point as a ground mesh's [right, away, height] position. */
const meshPos = (p: V3): V3 => [p[0], -p[2], p[1]];

export default defineEffect({
  id: 'tech.tweezers-gem-lift',
  title: 'Tweezers lifting a glinting gem',
  category: 'tech',
  use: 'Play at the spot where a faceted gem rests on the floor as tweezers pinch its sides, lift it up and a star glint sweeps down its facets.',
  find: {
    en: ['tweezers glint while lifting gem', 'tweezers pinch and lift a faceted gem', 'forceps pick up a jewel', 'watchmaker tweezers lift a gem', 'star glint over a lifted gem', 'spiraling glint across a gem'],
    zh: ['镊子夹起宝石闪光', '镊子夹宝石抬起', '镊尖闪光提起宝石', '星芒滑过宝石切面', '螺旋闪光绕宝石'],
  },
  events: ['pickup.gem', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  center: [0.25, 1.05],
  extent: 1.15,
  extentMax: 1.65,
  kind: 'glints',
  objects: ['gem', 'tweezers'],
  params: {
    gemSize: { default: 0.4, min: 0.28, max: 0.52, about: 'Half-width of the faceted gem in units.' },
    arm: { default: 1.1, min: 0.85, max: 1.4, about: 'Length of the tweezers from the fused heel to the tips.' },
    opening: { default: 0.22, min: 0.12, max: 0.32, about: 'Clearance of the open jaws on each side before the pinch.' },
    pinch: { default: 0.34, min: 0.22, max: 0.5, about: 'Seconds until the jaws close on the gem.' },
    lift: { default: 0.78, min: 0.35, max: 1.05, about: 'Distance the tweezers carry the gem upward after the pinch.' },
    flare: { default: 0.62, min: 0.38, max: 0.85, about: 'Reach of the star glint relative to the gem.' },
    coil: { default: 0.3, min: 0, max: 2, about: 'Turns the glint makes around the gem as it sweeps down; 0 for a straight sweep across the face.' },
    sparkles: { default: 6, min: 2, max: 10, about: 'Small twinkle glints scattered around the lifted gem.' },
  },
  variants: {
    spiralGlint: {
      about: 'A bright star glint coils downward around the gem in a tall spiral while the tweezers lift it.',
      colors: ['#d6f0ff', '#3a2a7a', '#ffd96b', '#fffdf2'],
      params: { coil: 2, flare: 0.82, pinch: 0.34, sparkles: 8 },
    },
    ruby: {
      about: 'A broad ruby is lifted slowly under a warm gold glint while the tweezers carry it up.',
      colors: ['#ff5c78', '#7e0b39', '#ffbf47', '#fff6d6'],
      speed: 0.88,
      params: { gemSize: 0.46, flare: 0.78, lift: 0.9, pinch: 0.42, coil: 0.7, sparkles: 8 },
    },
    quickPick: {
      about: 'A brisk small pinch and a short lift for routine pickups.',
      speed: 1.45,
      scale: 0.86,
      params: { pinch: 0.24, opening: 0.14, lift: 0.4, flare: 0.46, sparkles: 3, coil: 0.15 },
    },
    bigGlint: {
      about: 'A small icy gem shines under an oversized star glint that winds twice around it.',
      colors: ['#e8f6ff', '#39507d', '#ffd977', '#fffef7'],
      params: { flare: 0.85, coil: 1.2, gemSize: 0.34, sparkles: 10, lift: 0.85 },
    },
  },
  build(fx) {
    const { gemSize: gemR, arm, opening, pinch, lift, flare, coil, sparkles } = fx.p as Record<Params, number>;
    const calm = !!fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const duration = fx.duration;
    const pU = Math.min(0.45, Math.max(0.12, pinch / duration));
    const liftU0 = pU + 0.012;
    const liftSpan = Math.max(0.18, 0.955 - liftU0);
    const approachDist = calm ? 0.18 : 0.42;
    const closeStart = pU * 0.4;
    const closedAt = (u: number) => ease.inOut(clamp01((u - closeStart) / Math.max(0.05, pU - closeStart)));
    const approachAt = (u: number) => approachDist * (1 - ease.outCubic(clamp01(u / Math.max(0.05, pU))));
    const liftAt = (u: number) => lift * (calm ? 0.45 : 1) * ease.outCubic(clamp01((u - liftU0) / liftSpan));
    const alive = (u: number) => clamp01(1 - ease.in(clamp01((u - 0.855) / 0.095)));

    const hwTip = arm * 0.034;
    const closeGap = gemR * 0.97 + hwTip + 0.004;
    const thetaMax = Math.asin(Math.min(0.82, opening / Math.max(0.5, arm)));
    const thetaAt = (u: number) => thetaMax * (1 - closedAt(u));

    const gemRest: V3 = [0, 0.02, 0];
    const gemCentre0 = add(gemRest, [0, 0.65 * gemR, 0]);
    const pinchRest = add(gemRest, [0, 0.7 * gemR, 0]);
    const gemBottom = (u: number): V3 => add(gemRest, mul(AX, liftAt(u)));
    const gemCentre = (u: number): V3 => add(gemCentre0, mul(AX, liftAt(u)));
    const pinchPoint = (u: number): V3 => add(pinchRest, mul(AX, liftAt(u) + approachAt(u)));
    const heelPoint = (u: number): V3 => add(pinchPoint(u), mul(AX, arm));
    const liftProgress = (u: number) => clamp01(liftAt(u) / Math.max(0.01, lift));

    // Seeded variation: the glint enters from its own side and starts at its own height.
    const swing = fx.rand.range(-0.22, 0.22);
    const topShift = fx.rand.range(-0.05, 0.05);
    const glintTilt = fx.rand.range(-0.24, 0.24);
    const jawTilt = fx.rand.range(-0.3, 0.3);

    // ---- 1. Contact shadow on the floor under the gem, shrinking and thinning as the gem rises.
    fx.shape(gemShadow, {
      name: 'shadow', space: 'ground', dur: duration,
      pos: (u): V3 => {
        const b = gemBottom(u);
        return [b[0], -b[2], 0.008];
      },
      size: [u => gemR * 1.15 * (1 - 0.4 * liftProgress(u)), u => gemR * 0.68 * (1 - 0.4 * liftProgress(u))],
      color: 'secondary', color2: 'primary', glow: 0,
      alpha: u => 0.7 * alive(u) * (1 - 0.45 * liftProgress(u)),
      p: { dense: u => 0.65 - 0.32 * liftProgress(u), feather: 0.5 },
    });

    // ---- 2. The faceted gem: three solid meshes sharing one placement, each holding a share of the roles.
    const gemPos = (u: number): V3 => meshPos(gemBottom(u));
    const gemSize = (u: number) => gemR;
    const gemAlpha = (u: number) => alive(u);
    fx.mesh({
      name: 'gem', geometry: GEM.pavLeft, size: gemSize, pos: gemPos, alpha: gemAlpha, variation: 0,
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 1.1, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'gem', geometry: GEM.pavRight, size: gemSize, pos: gemPos, alpha: gemAlpha, variation: 0,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 1.15, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'gem', geometry: GEM.crown, size: gemSize, pos: gemPos, alpha: gemAlpha, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 1.05, emissive: 0.1, fallback: 'none',
    });

    // ---- 3. Tweezers: two beveled metal leaves hinged at the fused heel, closing around the gem's girdle.
    for (const side of [1, -1] as const) {
      fx.mesh({
        name: 'tweezers', geometry: bladeSolid(side, closeGap, arm), size: 1,
        pos: (u): V3 => meshPos(heelPoint(u)),
        rot: YAW, tilt: (u): number => LEAN - side * thetaAt(u),
        alpha: u => alive(u), variation: 0,
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.1, fallback: 'none',
      });
    }

    // ---- 4. The star glint sweeping down across the gem, coiling around it as `coil` grows.
    const baseArc = 0.92;
    const turns = Math.max(0, coil) * (calm ? 0.35 : 1);
    const totalArc = baseArc + turns * TAU;
    const startAng = Math.PI / 2 - baseArc / 2 + swing;
    const helixR = gemR * 1.06;
    const topY = gemR * (0.46 + topShift);
    const g0 = Math.min(0.72, pU + 0.03);
    const g1 = Math.min(0.9, g0 + (calm ? 0.42 : 0.5));
    const sweepAt = (u: number) => ease.inOut(clamp01((u - g0) / Math.max(0.05, g1 - g0)));
    const envAt = (u: number) => {
      const q = clamp01((u - g0) / Math.max(0.05, g1 - g0));
      return Math.pow(Math.sin(Math.PI * q), 0.62) * alive(u);
    };
    const swirl = (q: number, centre: V3): V3 => {
      const a = startAng + totalArc * q;
      return [centre[0] + helixR * Math.cos(a), centre[1] + topY - 0.86 * gemR * q, centre[2] + helixR * Math.sin(a)];
    };
    const starPos = (u: number): V3 => swirl(sweepAt(u), gemCentre(u));
    const starR = flare * 1.35 * k * (0.65 + 0.85 * gemR);
    fx.shape(tweezerStar, {
      name: 'glint', dur: duration, pos: starPos, size: starR,
      alpha: envAt, color: 'core', color2: 'secondary', color3: 'accent', glow: 0.85,
      p: {
        rayH: u => 0.82 * (0.55 + 0.45 * envAt(u)),
        rayV: u => 0.88 * (0.55 + 0.45 * envAt(u)),
        diag: u => 0.3 * (0.5 + 0.5 * envAt(u)),
        waist: 0.11, core: 0.19,
        tilt: u => glintTilt + 0.16 * sweepAt(u),
      },
    });
    const tailSpan = 0.42;
    const ribW = 0.08 * k * (0.7 + 0.5 * flare) * (0.75 + 0.65 * gemR);
    fx.ribbon({
      name: 'glint', dur: duration, segments: 32,
      path: (s, u): V3 => swirl(sweepAt(u) - (1 - s) * tailSpan, gemCentre(u)),
      width: u => ribW * envAt(u),
      taper: s => Math.pow(s, 1.15),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: envAt, glow: 0.8,
    });

    // ---- 5. A short specular star on the right jaw tip as the tweezers pinch shut.
    const jawDur = 0.26;
    const jawR = flare * 0.62 * k * (0.7 + 0.6 * gemR);
    fx.shape(tweezerStar, {
      name: 'glint', at: pinch, dur: jawDur,
      pos: (v): V3 => {
        const t = (pinch + v * jawDur) / duration;
        const here = add(pinchRest, mul(AX, liftAt(t)));
        return add(here, mul(PX, gemR * 0.96));
      },
      size: jawR,
      alpha: keys([0, 0], [0.16, 1], [0.62, 0.82], [1, 0]),
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.85,
      p: { rayH: 0.8, rayV: 0.88, diag: 0.26, waist: 0.12, core: 0.18, tilt: 0.2 + jawTilt },
    });

    // ---- 6. Twinkling glints scattered around the gem while it is lifted.
    const midV = add(gemCentre0, mul(AX, lift * 0.55));
    const emitWin = Math.min(0.36, Math.max(0.06, 0.86 - pinch - 0.28));
    const nSpark = Math.max(2, Math.round(sparkles * fx.intensity * (calm ? 0.6 : 1)));
    fx.field({
      name: 'sparkles', sprite: 'spark', at: pinch, count: nSpark, emit: emitWin,
      life: [0.14, 0.26], size: [0.055, 0.095], sizeOver: fall(0.3), aspect: [1.1, 1.6],
      from3d: { shape: 'sphere', at: [midV[0], midV[1], midV[2]], r: gemR * 1.5 + 0.14 },
      speed: [0.3 * k, 1.0 * k], drag: 3, gravity: 0, gravityZ: 0,
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.12, 0.5), glow: 0.85,
    });

    fx.signal('grip', pinch);
    fx.signal('glint', g0 * duration);
    fx.sound('click', { at: pinch, volume: 0.55, pitch: 1.3 });
    fx.sound('sparkle', { at: g0 * duration + 0.06, volume: 0.45, pitch: 1.2 });
    fx.sound('rise', { at: liftU0 * duration, volume: 0.3, pitch: 1.1 });
  },
});
