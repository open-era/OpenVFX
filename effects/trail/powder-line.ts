import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { powderLine } from '../../shapes/powder-line.ts';

type Params = 'length' | 'width' | 'curve' | 'speed' | 'grains' | 'dust' | 'sparkle' | 'roughness';

const DURATION = 2.2;
const LINE_DUR = 1.88;
const SPAN = 0.85;
const BASE_Y = 0.22;

function waveOffset(s: number, curve: number): number {
  const t = clamp01(s);
  return curve * Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(t * Math.PI * 1.5));
}

/** Shared builder for full and reduced motion so both stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const len = fx.p.length;
  const width = fx.p.width;
  const curve = fx.p.curve;
  const rough = fx.p.roughness;
  const sparkle = fx.p.sparkle;
  const n = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const flatScale = pix ? 0.64 : flat ? 0.74 : 1;

  // From origin to target when given, otherwise centred along +x slightly above y = 0.
  const startPt: Vec2 = fx.target ? [0, BASE_Y] : [-len * 0.5, BASE_Y];
  const endPt: Vec2 = fx.target ? [fx.target[0], Math.max(BASE_Y, fx.target[1])] : [len * 0.5, BASE_Y];
  const dx = endPt[0] - startPt[0];
  const dy = endPt[1] - startPt[1];
  const dist = Math.max(0.4, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);

  const traceDur = Math.max(0.36, Math.min(1.02, dist / fx.p.speed));
  const traceU = traceDur / LINE_DUR;
  const holdEndU = Math.min(0.72, traceU + 0.22);
  const holdEndSec = holdEndU * LINE_DUR;

  const pathAt = (s: number): Vec2 => {
    const t = clamp01(s);
    const w = waveOffset(t, curve);
    return [lerp(startPt[0], endPt[0], t) + nx * w, lerp(startPt[1], endPt[1], t) + ny * w];
  };

  // Pour point travels smoothly along the path during traceDur, then rests at endPt.
  const tipAtAge = (age: number): Vec2 => pathAt(clamp01(Math.max(0, age) / traceDur));
  fx.motion(tipAtAge);

  const headCurve = (u: number): number => clamp01(u / traceU);
  const tailCurve = (u: number): number => (u <= holdEndU ? 0 : ease.in(clamp01((u - holdEndU) / (0.94 - holdEndU))));
  const erodeCurve = (u: number): number => (u <= holdEndU ? 0 : ease.in(clamp01((u - holdEndU) / (0.93 - holdEndU))));

  // ---- 1. Granular powder bed (fx.shape): heaped matte dark powder trail with crumbly edges and loose grit.
  const yBias = curve * 0.45;
  const midPt: Vec2 = [
    (startPt[0] + endPt[0]) * 0.5 + nx * yBias,
    (startPt[1] + endPt[1]) * 0.5 + ny * yBias,
  ];
  const bedHalfW = (dist * 0.5) / SPAN;
  const bedHalfH = Math.max(0.62, curve * 0.72 + width * 1.75 + 0.28);
  // Default un-recoloured play shades the mound into a rich, unmistakably dark matte charcoal/mineral powder;
  // any recolour (including bright pigment or sparkling white variants) lifts shading so chosen colours shine.
  const bedRecoloured = fx.recoloured('bed');
  const shadeLo = bedRecoloured ? 0.72 : 0.34;
  const shadeHi = bedRecoloured ? 1.04 : 0.74;

  for (const [zf, af] of [[-0.26, flat ? 1 : 0.72], [0, 1], [0.26, flat ? 1 : 0.72]] as const) {
    fx.shape(powderLine, {
      name: 'bed',
      dur: LINE_DUR,
      facing: 'upright',
      pos: (u) => {
        const cur = tipAtAge(u * LINE_DUR);
        return [midPt[0] - cur[0], midPt[1] - cur[1], zf * width];
      },
      size: [bedHalfW, bedHalfH],
      rot: ang,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: af,
      glow: 0,
      p: {
        span: SPAN,
        width: keys([0, width * 0.85], [0.06, width], [holdEndU, width], [0.9, width * 0.2], [0.94, 0], [1, 0]),
        curve,
        yBias,
        head: headCurve,
        tail: tailCurve,
        rough,
        erode: erodeCurve,
        shadeLo,
        shadeHi,
      },
    });
  }

  // ---- 2. Heaped inner powder spine (fx.ribbon): tactile lumpy crest nested inside the powder mound.
  const ridgePhase = fx.rand.angle();
  const ridgeTaper = (q: number): number => {
    const end = q < 0.08 ? q / 0.08 : q > 0.92 ? (1 - q) / 0.08 : 1;
    return end * (0.7 + 0.3 * Math.sin(q * Math.PI * 9 + ridgePhase));
  };
  const segs = calm ? 22 : Math.min(40, Math.max(24, Math.round(18 + dist * 4)));
  const crestLift = width * 0.04;
  const ridgeW = width * (flat ? 0.15 : 0.22);

  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'ridge',
      dur: LINE_DUR,
      path: (s, u) => {
        const p = pathAt(s);
        const cur = tipAtAge(u * LINE_DUR);
        const z = side * width * (0.14 + 0.28 * Math.sin(Math.PI * s));
        return [p[0] + nx * crestLift - cur[0], p[1] + ny * crestLift - cur[1], z];
      },
      tail: (u) => (u <= holdEndU ? 0 : ease.in(clamp01((u - holdEndU) / (0.91 - holdEndU)))),
      head: headCurve,
      width: keys([0, ridgeW * 0.8], [0.07, ridgeW], [holdEndU, ridgeW * 0.92], [0.88, 0], [1, 0]),
      taper: ridgeTaper,
      color: ['secondary', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.52,
      glow: 0,
      segments: segs,
    });
  }

  // ---- 3. Pouring & settling powder grains (fx.sprites, real downward gravity + dispersal scatter).
  const grainRate = fx.p.grains * n * (calm ? 0.55 : 1);
  const grainSizeOver = keys([0, 0.75], [0.16, 1], [0.76, 0.82], [1, 0]);
  const grainAlphaOver = flat ? undefined : fade(0.06, 0.32);
  const grainsDark = !fx.recoloured('grains');
  const darkenGrain = grainsDark
    ? (p: { rgb: readonly [number, number, number]; r: readonly [number, number, number, number] }) => {
        const d = 0.48 + 0.24 * p.r[1];
        p.rgb = [p.rgb[0] * d, p.rgb[1] * d, p.rgb[2] * d];
      }
    : undefined;

  // Pouring cascade dropping from slightly above the moving tip down onto the powder line.
  fx.sprites({
    name: 'grains',
    sprite: 'shard',
    dur: traceDur,
    rate: grainRate * 0.7,
    life: [0.24, 0.44],
    from: { shape: 'disc', r: width * 0.22, at: [0, 0.46] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.46, 0], r: width * 0.42 }, tilt: 0.14, dragZ: 1.8, flowZ: 0.08 },
    dir: -Math.PI * 0.5,
    spread: 0.62,
    speed: calm ? [0.45, 0.95] : [0.65, 1.55],
    gravity: 4.4,
    drag: 2.2,
    size: [Math.max(0.054, 0.062 * flatScale), Math.max(0.084, (0.105 + 0.036 * rough) * flatScale)],
    aspect: [1.0, 1.45],
    rot: [-Math.PI, Math.PI],
    spin: calm ? 0 : [-3.2, 3.2],
    sizeOver: grainSizeOver,
    alphaOver: grainAlphaOver,
    color: ['secondary', 'primary', 'accent'],
    glow: 0,
    world: true,
    each: darkenGrain,
  });

  // Coarse gritty crumbs scattering sideways around the heaped ridge as the powder lands.
  fx.sprites({
    name: 'grains',
    sprite: 'mote',
    dur: traceDur,
    rate: grainRate * 0.55,
    life: [0.34, 0.62],
    from: { shape: 'disc', r: width * (0.36 + 0.28 * rough) },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: width * (0.48 + 0.3 * rough) }, tilt: 0.22, dragZ: 2.6, flowZ: 0.12 },
    speed: calm ? [0.18, 0.5] : [0.26, 0.95 + 0.45 * rough],
    gravity: 2.4,
    drag: 3.4,
    size: [Math.max(0.052, 0.058 * flatScale), Math.max(0.078, (0.095 + 0.028 * rough) * flatScale)],
    sizeOver: grainSizeOver,
    alphaOver: grainAlphaOver,
    color: ['accent', 'primary', 'secondary'],
    glow: 0,
    world: true,
    each: darkenGrain,
  });

  // Dispersal grains lifting and scattering as the powder line erodes away.
  const scatterCount = Math.max(10, Math.round(fx.p.grains * 0.28 * n * (calm ? 0.55 : 1)));
  fx.sprites({
    name: 'grains',
    sprite: 'shard',
    at: holdEndSec,
    dur: 0.48,
    count: scatterCount,
    emit: 0.14,
    life: [0.18, 0.3],
    from: {
      shape: 'line',
      from: [startPt[0] - endPt[0], startPt[1] - endPt[1] + curve * 0.35],
      to: [0, curve * 0.35],
    },
    flight: {
      from3d: {
        shape: 'sphere',
        at: [(startPt[0] - endPt[0]) * 0.5, (startPt[1] - endPt[1]) * 0.5 + curve * 0.35, 0],
        r: Math.max(width * 0.9, dist * 0.32),
      },
      tilt: 0.2, dragZ: 2, flowZ: 0.12,
    },
    dir: 0.32,
    spread: 0.92,
    speed: calm ? [0.24, 0.62] : [0.45, 1.3],
    gravity: 2.0,
    drag: 2.2,
    size: [Math.max(0.052, 0.056 * flatScale), Math.max(0.078, 0.096 * flatScale)],
    aspect: [1.0, 1.4],
    rot: [-Math.PI, Math.PI],
    spin: calm ? 0 : [-2.6, 2.6],
    sizeOver: grainSizeOver,
    alphaOver: grainAlphaOver,
    color: ['primary', 'secondary', 'accent'],
    glow: 0,
    world: true,
    each: darkenGrain,
  });

  // ---- 4. Fine airborne dust puffs kicked up along the line (real buoyant negative gravity).
  const dustRate = fx.p.dust * n * (calm ? 0.55 : 1);
  if (dustRate > 0) {
    const dustDark = !fx.recoloured('dust');
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      dur: traceDur,
      rate: dustRate,
      life: [0.42, 0.7],
      from: { shape: 'disc', r: width * 0.38 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: width * 0.58 }, tilt: 0.16, dragZ: 1.8, flowZ: 0.16 },
      dir: Math.PI * 0.5,
      spread: 1.45,
      speed: calm ? [0.16, 0.45] : [0.26, 0.78],
      gravity: -0.62,
      drag: 2.3,
      wobble: calm ? undefined : { amp: 0.08, freq: 2.3 },
      size: [Math.max(0.09, width * (flat ? 0.24 : 0.36)), Math.max(0.16, width * (flat ? 0.42 : 0.64))],
      sizeOver: keys([0, 0.46], [0.24, 1], [0.74, 0.66], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.42),
      alpha: flat ? 1 : 0.58,
      color: ['secondary', 'primary', 'accent'],
      glow: 0,
      world: true,
      each: dustDark
        ? (p) => {
            const d = 0.52 + 0.18 * p.r[1];
            p.rgb = [p.rgb[0] * d, p.rgb[1] * d, p.rgb[2] * d];
          }
        : undefined,
    });
  }

  // ---- 5. Crystalline mineral flecks & sparkling glints along the powder trail.
  if (sparkle > 0) {
    const glintScale = Math.min(1.48, 0.85 + sparkle * 0.25);
    const glintSizeOver = keys([0, 0.32], [0.16, 1], [0.78, 0.82], [1, 0]);
    const glintAlphaOver = flat ? undefined : fade(0.1, 0.32);

    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      dur: traceDur,
      rate: 20 * sparkle * n * (calm ? 0.6 : 1),
      life: [0.44, 0.78],
      from: { shape: 'disc', r: width * 0.44 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: width * 0.6 }, tilt: 0.12, dragZ: 2.8, flowZ: 0.08 },
      speed: calm ? [0.04, 0.14] : [0.06, 0.24],
      gravity: -0.22,
      drag: 3.8,
      size: [Math.max(0.056, 0.062 * glintScale * flatScale), Math.max(0.088, 0.104 * glintScale * flatScale)],
      rot: [-Math.PI, Math.PI],
      spin: calm ? 0 : [-1.8, 1.8],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : Math.min(1, 0.52 + sparkle * 0.22),
      world: true,
      each(p) {
        if (!calm) {
          const twinkle = 0.64 + 0.36 * Math.sin(p.u * TAU * 3 + p.r[0] * TAU);
          p.size *= twinkle;
        }
      },
    });

    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      dur: traceDur,
      rate: 16 * sparkle * n * (calm ? 0.6 : 1),
      life: [0.46, 0.8],
      from: { shape: 'disc', r: width * 0.52 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: width * 0.66 }, tilt: 0.12, dragZ: 2.8, flowZ: 0.08 },
      speed: calm ? [0.06, 0.18] : [0.08, 0.34],
      gravity: -0.32,
      drag: 3.5,
      size: [Math.max(0.052, 0.054 * flatScale), Math.max(0.074, 0.082 * glintScale * flatScale)],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : Math.min(1, 0.45 + sparkle * 0.22),
      world: true,
    });
  }

  // ---- 6. Sound
  fx.sound('sweep', { at: 0, volume: 0.42, pitch: 0.78 });
  fx.sound('whoosh', { at: holdEndSec, volume: 0.24, pitch: 1.15 });
  if (sparkle > 0) {
    fx.sound('sparkle', { at: traceDur * 0.42, volume: Math.min(0.4, 0.14 + sparkle * 0.11), pitch: 1.25 });
  }
}

export default defineEffect({
  id: 'trail.powder-line',
  title: 'Dark powder line',
  category: 'trail',
  use: 'Play along a surface or toward a target to pour a granular dark powder line that settles briefly and scatters away.',
  find: {
    en: [
      'dark powder line',
      'powder line',
      'black powder trail',
      'charcoal dust line',
      'gunpowder trail',
      'soot powder line',
      'sparkling white powder trail',
      'colored powder trail',
    ],
    zh: [
      '深色粉末线',
      '黑粉线',
      '粉末轨迹',
      '炭粉线',
      '火药粉线',
      '闪亮白色粉末轨迹',
      '彩色粉末轨迹',
    ],
  },
  events: ['dash', 'footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.38],
  extentMax: 3.85,
  elemental: true,
  kind: 'grains',
  objects: [],
  params: {
    length: { default: 3.6, min: 2.0, max: 5.2, about: 'Length of the powder line along +x in units when no target is given.' },
    width: { default: 0.54, min: 0.24, max: 0.82, about: 'Width of the heaped powder bed and centre ridge in units.' },
    curve: { default: 0.32, min: 0, max: 0.72, about: 'Organic bend along the powder line in units: 0 is straight, 0.72 is a wide wave.' },
    speed: { default: 4.0, min: 2.4, max: 6.5, about: 'Speed at which the powder line is poured out in units per second.' },
    grains: { default: 84, min: 28, max: 150, about: 'Rate of falling powder grains poured along the line per second.' },
    dust: { default: 30, min: 0, max: 60, about: 'Fine dust puffs kicked up as the powder settles per second; 0 for none.' },
    sparkle: { default: 0.4, min: 0, max: 2.4, about: 'Density of twinkling crystalline flecks along the powder trail; 0 for none.' },
    roughness: { default: 0.62, min: 0.15, max: 1.0, about: 'Crumbly edge roughness and scattered loose grit along the powder bed.' },
  },
  variants: {
    sparklingWhite: {
      about: 'A sparkling white powder trail dusted with bright twinkling glints and airy silver haze.',
      colors: ['#e2eeff', '#7d9bc2', '#ffffff'],
      glow: 1.35,
      params: { sparkle: 2.2, dust: 36, grains: 92, width: 0.46, curve: 0.42, roughness: 0.48 },
      parts: { glints: { size: 1.35, glow: 1.5 } },
    },
    coloredTrail: {
      about: 'A vivid multi-colored pigment powder trail shedding fluffy clouds of bright dust.',
      colors: ['#ff3b9a', '#8c3bff', '#ffd036'],
      params: { width: 0.64, dust: 54, grains: 118, sparkle: 0.65, curve: 0.48, roughness: 0.74 },
    },
    charcoal: {
      about: 'A thick, coarse charcoal-dark powder line with heavy grains and zero sparkle.',
      colors: ['#565166', '#2e2a3a', '#8c84a0'],
      params: { width: 0.72, grains: 136, dust: 44, sparkle: 0, curve: 0.12, roughness: 0.94 },
      parts: { dust: { size: 1.2 } },
    },
    windblownSoot: {
      about: 'A gust sweeps a dark trail of soot sideways, shedding fine black flecks as it thins.',
      colors: ['#46474b', '#1b1c20', '#86858a'],
      intensity: 1.35,
      params: { length: 3.85, width: 0.54, curve: 0.39, speed: 5.6, grains: 56, dust: 60, sparkle: 0, roughness: 0.75 },
      parts: {
        bed: { off: true },
        ridge: { off: true },
        grains: { size: 0.72, blend: 'normal' },
        dust: { size: 1.7, stretch: [2.25, 0.69], blend: 'normal' },
      },
    },
    huskScatter: {
      about: 'Dark brown husk pieces tumble apart in a fast sideways scatter.',
      colors: ['#62422e', '#36231b', '#ac794d'],
      speed: 1.8,
      params: { length: 3.4, width: 0.82, curve: 0.64, speed: 6.5, grains: 42, dust: 0, sparkle: 0, roughness: 1 },
      parts: { bed: { off: true }, ridge: { off: true }, grains: { size: 3.8, blend: 'normal' } },
    },
    metalShower: {
      about: 'A shower of glinting metal filings settles into a low bank of grey powder.',
      colors: ['#858a90', '#454950', '#bdc2c7'],
      params: { length: 2.5, width: 0.35, curve: 0.04, speed: 2.5, grains: 148, dust: 20, sparkle: 0.85, roughness: 0.76 },
      parts: {
        grains: { colors: ['#becad5', '#f8fcff', '#687685'], size: 0.92, stretch: [1, 1.85], offset: [0, 0.23] },
        glints: { size: 1.1, glow: 0.7 },
      },
    },
    inkSmear: {
      about: 'A dark ink line smears to the right, leaving fine streaks along its edges.',
      colors: ['#434e67', '#252d40', '#717f95'],
      params: { length: 3, width: 0.42, curve: 0.06, speed: 4.6, grains: 32, dust: 60, sparkle: 0, roughness: 0.15 },
      parts: {
        bed: { blend: 'normal' },
        grains: { size: 0.65, stretch: [1.8, 0.65], offset: [0, -0.14], blend: 'normal' },
        ridge: { colors: ['#131825', '#090c15', '#272c3a'], size: 2.4, blend: 'normal' },
        dust: { colors: ['#465572', '#232a41', '#73849c'], size: 1.7, stretch: [2.8, 0.68], offset: [0, -0.06], blend: 'normal' },
      },
    },
    settlingDust: {
      about: 'Fine grey dust settles in a soft veil close to the ground.',
      colors: ['#a3a4a5', '#717274', '#d0d0ce'],
      speed: 0.62,
      intensity: 1.45,
      params: { length: 3.45, width: 0.56, curve: 0.03, speed: 3.9, grains: 144, dust: 46, sparkle: 0, roughness: 0.24 },
      parts: {
        bed: { off: true },
        ridge: { off: true },
        grains: { size: 0.5, offset: [0, 0.09], blend: 'normal' },
        dust: { size: 1.2, stretch: [1.65, 0.8], offset: [0, -0.16], blend: 'normal' },
      },
    },
    fineLine: {
      about: 'A crisp, straight, fine-grained powder line laid down swiftly with light dust.',
      colors: ['#c8c0d4', '#6d6580', '#f0e8ff'],
      speed: 1.25,
      params: { width: 0.28, curve: 0, speed: 6.0, grains: 46, dust: 14, sparkle: 0.25, roughness: 0.25 },
    },
    sawdustTrail: {
      about: 'A smooth pale golden sawdust trail laid straight and even like a tractor dragging a mat.',
      colors: ['#e4bc7c', '#b38145', '#f8e2b6'],
      params: { length: 4.6, width: 0.62, curve: 0, speed: 3.2, grains: 46, dust: 9, sparkle: 0, roughness: 0.15 },
      parts: {
        ridge: { off: true },
        grains: { size: 0.52, stretch: [1.35, 0.8] },
        dust: { size: 0.72 },
      },
    },
    sootBuildup: {
      about: 'A thick matte crust of dark soot creeps slowly along and lingers as a heavy residue, without loose scatter or sparkle.',
      colors: ['#383a3d', '#151618', '#686b71'],
      speed: 0.78,
      glow: 0,
      params: { length: 3.3, width: 0.82, curve: 0.16, speed: 2.4, grains: 60, dust: 22, sparkle: 0, roughness: 0.58 },
      parts: {
        bed: { size: 1.15, blend: 'normal' },
        ridge: { colors: ['#282a2d', '#0d0e10', '#45484e'], size: 1.4, blend: 'normal' },
        grains: { size: 0.36, opacity: 0.5, blend: 'normal' },
        dust: { colors: ['#41444a', '#24262a', '#63676e'], size: 0.95, stretch: [1.4, 0.8], blend: 'normal' },
        glints: { off: true },
      },
    },
    cementFling: {
      about: 'A short, wide fan of fine pale cement powder flung out fast in a quick burst that fades to a light dusty haze.',
      colors: ['#bdbcb5', '#74746f', '#e3e1d8'],
      speed: 0.85,
      intensity: 1.8,
      params: { length: 2.0, width: 0.82, curve: 0.05, speed: 6.5, grains: 150, dust: 60, sparkle: 0, roughness: 0.15 },
      parts: {
        bed: { off: true },
        ridge: { off: true },
        grains: { size: 0.5, stretch: [1.9, 0.7], blend: 'normal' },
        dust: { size: 1.7, stretch: [2.5, 0.62], blend: 'normal' },
        glints: { off: true },
      },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
