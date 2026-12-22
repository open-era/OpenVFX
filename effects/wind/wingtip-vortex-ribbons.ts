import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Role } from '../../core/index.ts';
import { liftingWingEdge, vortexSpiralCore } from '../../shapes/wind-wingtip-vortex-ribbons.ts';

type VortexParams =
  | 'curlTightness'
  | 'coreGlow'
  | 'onsetSpeed'
  | 'wingSpan'
  | 'spiralRadius'
  | 'ribbonWidth'
  | 'mistCount'
  | 'shearCount';

/** How far shear streaks stretch along their velocity, by the mark shape the theme or game uses. */
const STREAK_STRETCH: Partial<Record<MarkShape, number>> = {
  streak: 1,
  drop: 0.9,
  triangle: 0.75,
  diamond: 0.65,
  glow: 0.45,
  disc: 0.35,
  petal: 0.45,
};

function buildVortex(fx: Fx<VortexParams>, reduced: boolean): void {
  const { curlTightness, coreGlow, onsetSpeed, wingSpan, spiralRadius, ribbonWidth, mistCount, shearCount } = fx.p;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const k = Math.sqrt(fx.intensity);
  // Every layer winds down cleanly by 0.98 s inside the 1.08 s duration so stepped flat/pixel themes end spotless.
  const endAll = 0.98;
  // Onset speed controls how quickly the curls coil tight and brighten (faster onset peaks earlier).
  const onsetT = clamp01(0.4 / Math.pow(onsetSpeed, 0.65));
  const rollAngle = (fx.rand.next() - 0.5) * 0.14;
  const phaseSeed = fx.rand.next() * TAU;
  const cosR = Math.cos(rollAngle);
  const sinR = Math.sin(rollAngle);
  const rotPt = (x: number, y: number): [number, number] => [x * cosR - y * sinR, x * sinR + y * cosR];

  // Wingtip centres sit at +/- wingSpan along the tilted wing line.
  const tipY = 0.04;
  const leftTip = rotPt(-wingSpan, tipY);
  const rightTip = rotPt(wingSpan, tipY);

  // 1. Lifting wing trailing edge, fuselage crown, tailfin and extended flaps spanning between the two wingtip cores.
  const wingDur = Math.min(0.78, 0.34 + onsetT * 0.85);
  const wingHalfW = (wingSpan / 0.78) * 1.02 * k;
  const wingHalfH = (0.48 + 0.1 * (wingSpan / 1.12)) * k;
  fx.shape(liftingWingEdge, {
    name: 'wingArc',
    at: 0,
    dur: wingDur,
    pos: (u) => {
      const liftY = (reduced ? 0.04 : 0.18 * ease.outCubic(u)) - 0.06;
      return rotPt(0, liftY);
    },
    size: [wingHalfW, wingHalfH],
    rot: rollAngle,
    color: 'secondary',
    color2: 'primary',
    color3: own('wingArc') ? 'primary' : 'accent',
    alpha: fall(0.9),
    glow: soft ? 0.5 : 0.12,
    p: {
      open: keys([0, 0.42], [0.16, 1], [0.72, 1], [0.92, 0]),
      lift: ramp(0, 1, ease.outCubic),
      glow: soft ? 0.55 : 0,
    },
  });

  // 2. Matched pair of counter-rotating wingtip spiral cores (left CCW, right CW) that tighten and brighten.
  const coreAt = 0.03;
  const coreDur = endAll - coreAt;
  const coreQuad = (spiralRadius / 0.72) * 1.06 * k;
  const turnsPeak = 1.65 + 1.45 * curlTightness;
  const spinTotal = (reduced ? 0.6 : 2.8 + 2.4 * onsetSpeed) * (0.75 + 0.25 * curlTightness);
  const baseCoreW = (pixel ? 0.098 : soft ? 0.08 : 0.088) * (0.72 + 0.28 * (ribbonWidth / 0.13));

  for (const side of [-1, 1] as const) {
    const tip = side < 0 ? leftTip : rightTip;
    const spinDir = side < 0 ? 1 : -1;
    fx.shape(vortexSpiralCore, {
      name: 'vortexCores',
      at: coreAt,
      dur: coreDur,
      pos: (u) => {
        const rise = Math.sin(clamp01(u / 0.45) * Math.PI) * (reduced ? 0.02 : 0.09);
        const driftX = side * 0.14 * ease.outCubic(u);
        const sinkY = -0.15 * ease.inOut(u);
        const [ox, oy] = rotPt(driftX, rise + sinkY);
        return [tip[0] + ox, tip[1] + oy];
      },
      size: coreQuad,
      rot: rollAngle,
      color: 'primary',
      color2: 'accent',
      color3: hot('vortexCores'),
      alpha: fall(0.92),
      glow: soft ? 0.78 : 0.15,
      p: {
        dir: spinDir,
        turns: (u) => lerp(1.15, turnsPeak, ease.outCubic(clamp01(u / Math.max(onsetT, 0.18)))),
        spin: (u) => spinTotal * ease.out(u) + phaseSeed * 0.25,
        width: keys([0, baseCoreW * 0.3], [onsetT * 0.85, baseCoreW], [0.74, baseCoreW * 0.92], [0.9, 0]),
        reach: keys([0, 0.38], [onsetT, 0.73], [0.76, 0.74], [0.9, 0.2]),
        coreGlow: (u) => coreGlow * keys([0, 0.25], [onsetT, 1.15], [0.74, 0.95], [0.9, 0])(u),
        open: keys([0, 0.38], [onsetT * 0.78, 1], [0.74, 1], [0.9, 0]),
        glow: soft ? 0.75 : 0,
      },
    });
  }

  // 3. Four sweeping counter-rotating vapour ribbons (primary coil + bold outer accent tendril on each wingtip).
  const ribAt = 0.02;
  const ribDur = endAll - ribAt;
  const ribW = ribbonWidth * k;
  const ribWidthCurve = keys([0, ribW * 0.28], [onsetT * 0.75, ribW], [0.74, ribW * 0.92], [0.9, 0]);
  const tendrilW = ribW * 0.82;
  const tendrilWidthCurve = keys([0, tendrilW * 0.24], [onsetT * 0.85, tendrilW], [0.72, tendrilW * 0.88], [0.88, 0]);

  for (const side of [-1, 1] as const) {
    const tip = side < 0 ? leftTip : rightTip;
    const spinDir = side < 0 ? 1 : -1;

    for (let strand = 0; strand < 2; strand += 1) {
      const isOuter = strand === 1;
      const startAng = (side < 0 ? Math.PI : 0) + strand * Math.PI + phaseSeed * 0.2;
      const maxTurns = (1.3 + 1.05 * curlTightness) * (isOuter ? 0.88 : 1);
      const rOuter = spiralRadius * (isOuter ? 1.24 : 1.04);
      const rInner = spiralRadius * (0.15 / Math.pow(curlTightness, 0.45));

      const ribColor: readonly Role[] = own('spiralRibbons')
        ? ['secondary', 'primary', 'primary']
        : isOuter
          ? soft
            ? ['secondary', 'accent', 'core']
            : ['accent', 'accent']
          : soft
            ? ['secondary', 'primary', 'core']
            : ['primary', 'secondary'];

      fx.ribbon({
        name: 'spiralRibbons',
        at: ribAt + strand * 0.02,
        dur: ribDur - strand * 0.02,
        head: ramp(0.22, 1, ease.outCubic),
        tail: keys([0, 0], [0.72, 0], [0.9, 0.65]),
        width: isOuter ? tendrilWidthCurve : ribWidthCurve,
        taper: (s) => Math.sin(s * Math.PI) * (0.45 + 0.55 * s),
        color: ribColor,
        alpha: fall(0.9),
        glow: soft ? (isOuter ? 0.75 : 0.65) : 0.12,
        segments: 44,
        path: (s, u) => {
          // Graceful sweeping intake from outer wingtip edge coiling inward into the bright spiral centre.
          const coilP = ease.outCubic(clamp01(u / Math.max(onsetT, 0.16)));
          const spin = (reduced ? 0.45 : spinTotal * 0.72) * ease.out(u);
          const theta = startAng + spinDir * (s * maxTurns * TAU * (0.45 + 0.55 * coilP) + spin);
          const rad = lerp(rOuter * (0.58 + 0.42 * coilP), rInner, Math.pow(s, 0.78));
          const driftX = side * 0.14 * ease.outCubic(u);
          const rise = Math.sin(clamp01(u / 0.45) * Math.PI) * (reduced ? 0.02 : 0.09);
          const sinkY = -0.15 * ease.inOut(u);
          const [ox, oy] = rotPt(driftX + Math.cos(theta) * rad, rise + sinkY + Math.sin(theta) * rad);
          return [tip[0] + ox, tip[1] + oy];
        },
      });
    }
  }

  // 4. Condensation vapour puffs curling off each wingtip and sinking gently in the downwash (real gravity).
  const mistPerTip = Math.max(3, Math.round(mistCount * 0.5 * (reduced ? 0.45 : 1) * fx.intensity));
  const mistAt = 0.05;
  const mistEmit = Math.min(0.4, 0.2 + onsetT * 0.38);
  const mistMaxLife = Math.min(0.42, Math.max(0.16, endAll - mistAt - mistEmit));
  for (const side of [-1, 1] as const) {
    const tip = side < 0 ? leftTip : rightTip;
    fx.sprites({
      name: 'vapourMist',
      sprite: 'puff',
      count: mistPerTip,
      at: mistAt,
      emit: mistEmit,
      life: [mistMaxLife * 0.55, mistMaxLife],
      from: { shape: 'ring', r: spiralRadius * 0.58, at: tip },
      spread: 1.5,
      speed: [0.35, 1.15],
      drag: 2.2,
      // Real wingtip downwash gravity so gravity: 0 visibly changes the settling trajectory.
      gravity: 1.75,
      orbit: reduced ? 0 : side < 0 ? [1.8, 3.4] : [-3.4, -1.8],
      size: pixel ? [0.065, 0.105] : [0.08, 0.145],
      sizeOver: keys([0, 0.35], [0.24, 1], [0.68, 0.85], [1, 0]),
      alphaOver: fall(0.55),
      color: own('vapourMist') ? ['primary', 'secondary'] : soft ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'],
      glow: soft ? 0.6 : 0.1,
    });
  }

  // 5. High-speed airflow shear streaks whipping off the tightening spiral rims and flap edges.
  const totalShear = Math.max(6, Math.round(shearCount * (reduced ? 0.45 : 1) * fx.intensity));
  const stretchAmt = pixel ? 0 : (STREAK_STRETCH[fx.look.sprites.spark] ?? 0.35) * (soft ? 1 : 0.45);
  const shearAt = 0.06;
  const shearEmit = Math.min(0.38, 0.18 + onsetT * 0.36);
  const shearMaxLife = Math.min(0.34, Math.max(0.14, endAll - shearAt - shearEmit));
  fx.sprites({
    name: 'shearSparks',
    sprite: 'spark',
    count: totalShear,
    at: shearAt,
    emit: shearEmit,
    life: [shearMaxLife * 0.55, shearMaxLife],
    from: { shape: 'line', from: leftTip, to: rightTip },
    dir: Math.PI * 0.5 + rollAngle,
    spread: Math.PI * 1.15,
    speed: [1.1 * (0.7 + 0.3 * onsetSpeed), 2.8 * (0.7 + 0.3 * onsetSpeed)],
    drag: 3.8,
    gravity: 2.2,
    size: pixel ? [0.054, 0.08] : [0.056, 0.095],
    aspect: [1 + 1.5 * stretchAmt, 1 + 3.0 * stretchAmt],
    rot: 'velocity',
    sizeOver: fall(0.32),
    alphaOver: fall(0.55),
    color: own('shearSparks') ? ['primary', 'secondary'] : soft ? ['core', 'accent', 'primary'] : ['accent', 'primary'],
    glow: soft ? 0.88 : 0.18,
  });

  // Luminous condensation glow light peaking as the two spiral centres tighten and brighten.
  fx.light({
    name: 'light',
    at: 0.03,
    dur: 0.8,
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => bump(Math.max(0.22, onsetT))(u) * (0.55 + 0.45 * coreGlow),
    radius: (wingSpan + spiralRadius) * 1.6,
  });

  if (!reduced) {
    fx.feel({ at: 0.05, shake: 0.055, zoom: 0.02 });
  }

  // Timed aerodynamic audio: flap extension rush, twin vortex coil sweep, and condensation core glint.
  fx.sound('whoosh', { at: 0.02, pitch: 0.84 + 0.28 * onsetSpeed, volume: 0.7 });
  fx.sound('sweep', { at: 0.09 + onsetT * 0.32, pitch: 1.1 + 0.18 * curlTightness, volume: 0.58 });
  fx.sound('sparkle', { at: 0.16 + onsetT * 0.6, pitch: 1.24, volume: 0.45 });
}

export default defineEffect({
  id: 'wind.wingtip-vortex-ribbons',
  title: 'Wingtip Vortex Ribbons',
  category: 'wind',
  kind: 'vortex',
  objects: [],
  use: 'A matched pair of counter-rotating vapour spirals coils tightly outside each lifting wingtip as flaps extend; place on an aircraft takeoff, glider lift or aerial dash.',
  find: {
    en: ['wingtip vortex', 'vapour spiral', 'contrail swirl', 'aerodynamic curl', 'wing lift', 'twin spirals', 'airflow', 'aviation'],
    zh: ['翼尖涡流丝带', '翼尖涡旋', '水汽螺旋', '双螺旋气流', '起飞涡流', '翼尖云带'],
  },
  events: ['dash', 'jump', 'charge.release'],
  timing: 'once',
  duration: 1.08,
  extent: 2.35,
  extentMax: 3.7,
  elemental: true,
  source: 'wingtip-vortex-ribbons/wingtip-vapour-roll-onset',
  params: {
    curlTightness: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'How tightly the twin vapour ribbons coil into matched spirals around each wingtip.',
    },
    coreGlow: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Brightness and size of the low-pressure condensation glow at the centre of each spiral.',
    },
    onsetSpeed: {
      default: 1,
      min: 0.45,
      max: 2,
      about: 'How quickly the vapour curls spin up and tighten as the wing lifts.',
    },
    wingSpan: {
      default: 1.12,
      min: 0.65,
      max: 1.65,
      about: 'Half-distance between the left and right counter-rotating wingtip spiral centres in units.',
    },
    spiralRadius: {
      default: 0.78,
      min: 0.45,
      max: 1.08,
      about: 'Outer radius of each coiling wingtip vapour spiral in units.',
    },
    ribbonWidth: {
      default: 0.13,
      min: 0.055,
      max: 0.22,
      about: 'Thickness of the coiling vapour ribbons in units.',
    },
    mistCount: {
      default: 24,
      min: 6,
      max: 48,
      about: 'Condensation vapour puffs peeling off both wingtips into the downwash.',
    },
    shearCount: {
      default: 18,
      min: 6,
      max: 40,
      about: 'Airflow shear streaks whipping off the tightening spiral rims and flap edges.',
    },
  },
  variants: {
    morningTakeoff: {
      about: 'Humid dawn takeoff: bright silver-ice twin spirals with luminous cyan cores and rich condensation mist.',
      colors: ['#dff4ff', '#4b7fa8', '#6ee7ff', '#ffffff'],
      params: { curlTightness: 1.25, coreGlow: 1.5, mistCount: 36 },
    },
    airshowDye: {
      about: 'Vibrant aerobatic display smoke: bold crimson and gold ribbons winding tightly without the wing silhouette.',
      colors: ['#ff4d6d', '#8c1d40', '#ffd166', '#fff5d6'],
      params: { curlTightness: 1.75, ribbonWidth: 0.19, spiralRadius: 0.96, shearCount: 30 },
      parts: { wingArc: { off: true } },
    },
    gliderThermal: {
      about: 'Wide-span sailplane lift: broad wingtip spacing with slender slow-coiling jade tendrils and no mist puffs.',
      speed: 0.78,
      colors: ['#9ef0d2', '#2f6e62', '#d4f779', '#f2fffb'],
      params: { wingSpan: 1.5, ribbonWidth: 0.065, curlTightness: 0.65, onsetSpeed: 0.6, coreGlow: 0.8 },
      parts: { vapourMist: { off: true } },
    },
    sonicSnap: {
      about: 'High-speed wing snap: compact electric-violet coils tightening almost at once with intense cores and shear sparks.',
      speed: 1.32,
      colors: ['#c09eff', '#472894', '#5ef2ff', '#ffffff'],
      params: { wingSpan: 0.85, onsetSpeed: 1.9, curlTightness: 1.9, coreGlow: 1.85, shearCount: 38 },
      parts: { vapourMist: { off: true } },
    },
    rackWake: {
      about: 'Pale blue airflow curls into two slow eddies behind the sides of a rack.',
      colors: ['#78cfe5', '#256887', '#40aabe', '#daf8ff'],
      speed: 0.68,
      glow: 0.28,
      params: { wingSpan: 0.65, spiralRadius: 0.88, ribbonWidth: 0.145, curlTightness: 0.4, onsetSpeed: 0.85 },
      parts: {
        wingArc: { off: true }, vortexCores: { off: true }, shearSparks: { off: true },
        vapourMist: { off: true }, light: { off: true },
      },
    },
    sunsetApproach: {
      about: 'Warm golden twilight wake: broad coral-amber spirals settling softly with dense mist and no shear streaks.',
      colors: ['#ffb86b', '#7a3b4e', '#ff6e9c', '#fff3db'],
      params: { spiralRadius: 0.94, ribbonWidth: 0.16, mistCount: 42, coreGlow: 1.35 },
      parts: { shearSparks: { off: true } },
    },
    rotorMist: {
      about: 'Spiralling pale mist wake coiling behind turning rotor blade tips: dense grey-white vapour, soft mint cores and no wing silhouette.',
      speed: 0.8,
      glow: 0.28,
      particleSize: 2,
      colors: ['#dbe5e2', '#6d8480', '#a9d8cd', '#ffffff'],
      params: { wingSpan: 0.9, spiralRadius: 1.0, ribbonWidth: 0.22, curlTightness: 1.05, onsetSpeed: 0.8, coreGlow: 0.5, mistCount: 48, shearCount: 6 },
      parts: { wingArc: { off: true } },
    },
    gullTakeoff: {
      about: 'Pale sea-mist wingtip trails lifting off like a seagull: soft white vapour trails and dense mist with no wing silhouette, hard spiral cores or jet sparks.',
      speed: 0.78,
      glow: 0.26,
      particleSize: 2,
      colors: ['#f7fbfb', '#9fb4bd', '#d6edf2', '#ffffff'],
      params: { wingSpan: 1.0, spiralRadius: 0.78, ribbonWidth: 0.18, curlTightness: 0.5, onsetSpeed: 0.58, coreGlow: 0.4, mistCount: 48, shearCount: 6 },
      parts: { wingArc: { off: true }, vortexCores: { off: true }, shearSparks: { off: true } },
    },
  },
  build(fx) {
    buildVortex(fx, false);
  },
  reduced(fx) {
    buildVortex(fx, true);
  },
});
