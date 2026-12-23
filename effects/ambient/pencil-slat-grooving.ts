import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { cedarSlat, handPlane, slatGloss } from '../../shapes/ambient-pencil-slat-grooving.ts';

type Params =
  | 'curlLength'
  | 'planeSpeed'
  | 'shavingCount'
  | 'slatLength'
  | 'ribbonWidth'
  | 'planeScale'
  | 'sheenStrength'
  | 'dustCount';

const DUR = 2.0;
const UP = Math.PI / 2;

function snapZero(v: number, flat: boolean): number {
  return flat && v < 0.24 ? 0 : v;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { curlLength: L, planeSpeed: spd, slatLength: slatLen, ribbonWidth: ribW,
    planeScale: P, sheenStrength: sheen, shavingCount, dustCount } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Timing layout: plane lands flush on left end, glides down slat peeling a spiral curl, then gloss sweeps bright wood.
  const strokeStart = 0.12;
  const strokeDur = 0.78 / spd;
  const strokeEnd = strokeStart + strokeDur;
  const slatDur = Math.min(1.82, Math.max(1.66, strokeEnd + 0.58));

  // Bench geometry in effect units (fuller slat face & bold hero hand plane silhouette; slat quad leaves halo room).
  const slatY = -0.52;
  const away = (2 - Math.sqrt(3)) * slatY;
  const boardDepth = 0.38;
  const slatHalfH = 0.48;
  const slatQuadW = slatLen * (0.92 / 0.76);
  const slatQuadH = slatHalfH * (0.58 / 0.48);
  const slatTopY = slatY + slatHalfH * 0.56;

  const planeHalfW = 0.72 * P;
  const planeHalfH = 0.48 * P;
  const planeBaseY = slatTopY + planeHalfH * 0.54;
  const xStart = -slatLen * 0.78;
  const xEnd = slatLen * 0.8;

  // Smooth carpenter push curve across the cedar slat (0..1).
  const push = (p: number): number => {
    const t = clamp01(p);
    return 0.2 * t + 0.8 * ease.inOut(t);
  };
  const planeXAt = (p: number): number => xStart + (xEnd - xStart) * push(p);

  // ---- 1. Pale cedar slat resting on the bench, turning smooth and bright behind the plane blade
  const slatScale = (u: number): number => {
    if (u < 0.08) return 0.55 + 0.45 * ease.outBack(u / 0.08);
    if (u > 0.94) return 0;
    if (u > 0.8) return snapZero(1 - ease.in((u - 0.8) / 0.14), flat);
    return 1;
  };
  const w = slatLen * 0.91, h = slatQuadH * 0.46;
  fx.mesh({
    name: 'cedarSlat', dur: slatDur, pos: [0, away, slatY], size: slatScale,
    geometry: { kind: 'extrude', outline: [[-w, -h], [w, -h], [w, h], [-w, h]], depth: boardDepth, bevel: 0.03 },
    color: 'secondary', color2: 'primary', color3: 'core', fallback: 'none',
  });
  const boardFace = (u: number) => boardDepth * 0.51 * slatScale(u) - away;
  fx.shape(cedarSlat, {
    name: 'cedarSlat', facing: 'upright',
    at: 0,
    dur: slatDur,
    pos: u => [0, slatY, boardFace(u)],
    size: [(u) => slatQuadW * slatScale(u), (u) => slatQuadH * slatScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.35,
    p: {
      cut: (u) => {
        const t = u * slatDur;
        if (t <= strokeStart) return 0;
        if (t >= strokeEnd) return 1;
        return push((t - strokeStart) / strokeDur);
      },
      sheen,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Woodworking hand plane gliding along the top of the cedar slat
  const planeExit = 0.16;
  const planeDur = strokeEnd + planeExit;
  const planeSize = (u: number): number => {
    const t = u * planeDur;
    if (t < strokeStart) return 0.55 + 0.45 * ease.outBack(t / strokeStart);
    if (t > strokeEnd) return snapZero(1 - ease.in((t - strokeEnd) / planeExit), flat);
    return 1;
  };
  const planePosition = (u: number): Vec2 => {
      const t = u * planeDur;
      if (t <= strokeStart) {
        const s = planeSize(u);
        const slatU = clamp01(t / slatDur);
        const sSlat = slatScale(slatU);
        const curTopY = slatY + slatHalfH * 0.56 * sSlat;
        return [xStart * sSlat, curTopY + planeHalfH * 0.54 * s];
      }
      if (t <= strokeEnd) {
        const p = (t - strokeStart) / strokeDur;
        const bob = calm ? 0 : 0.015 * Math.sin(p * TAU * 3);
        return [planeXAt(p), planeBaseY + bob];
      }
      const q = (t - strokeEnd) / planeExit;
      return [xEnd + 0.22 * P * ease.out(q), planeBaseY + 0.16 * P * ease.out(q)];
  };
  const planeTilt = (u: number) => {
    const t = u * planeDur;
    if (t <= strokeStart) return -0.06 * (1 - t / strokeStart);
    if (t > strokeEnd) return 0.16 * ease.out((t - strokeEnd) / planeExit);
    return 0;
  };
  const planeDepth = 0.26 * P;
  // As the tool shrinks, its sole rises toward the departing face rather than staying on the board.
  const pivotLift = 0.16 * P;
  const tool = (profile: Vec2[], thickness: number, color: 'accent' | 'core' | 'secondary') => {
    const outline = profile.map(([x, y]): Vec2 => [x * planeHalfW, y * planeHalfH - pivotLift]);
    fx.mesh({
      name: 'handPlane', dur: planeDur, pos: [0, away, planeBaseY + pivotLift],
      radius: u => planePosition(u)[0], tilt: planeTilt, size: planeSize,
      alpha: u => ease.in(clamp01(u * planeDur / (strokeStart * 0.4))),
      geometry: { kind: 'extrude', outline, depth: planeDepth * thickness, bevel: 0.012 * P },
      color, color2: 'secondary', color3: 'core', fallback: 'none',
    });
  };
  tool([[-0.83,-0.62],[0.83,-0.62],[0.83,-0.28],[0.69,-0.12],[-0.66,-0.12],[-0.83,-0.28]], 1, 'secondary');
  tool([[-0.05,-0.35],[0.18,-0.35],[-0.16,0.56],[-0.34,0.52]], 0.8, 'core');
  tool([[-0.65,-0.22],[-0.48,-0.22],[-0.63,0.25],[-0.46,0.46],[-0.57,0.56],[-0.83,0.31]], 0.48, 'accent');
  tool([[0.49,-0.23],[0.63,-0.23],[0.63,0.04],[0.72,0.16],[0.66,0.31],[0.46,0.31],[0.40,0.16],[0.49,0.04]], 0.62, 'accent');
  const throatZ = planeDepth * 0.52 - away;
  fx.shape(handPlane, {
    name: 'handPlane', facing: 'upright', at: 0, dur: planeDur,
    pos: u => [...planePosition(u), planeDepth * 0.52 * planeSize(u) - away],
    size: [(u) => planeHalfW * planeSize(u), (u) => planeHalfH * planeSize(u)],
    rot: planeTilt,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.45,
    p: {
      bite: (u) => {
        const t = u * planeDur;
        if (t < strokeStart || t > strokeEnd) return 0.15;
        return 0.85 + 0.25 * Math.sin(((t - strokeStart) / strokeDur) * TAU * 2);
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Long fragrant cedar shaving ribbon peeling out of the plane mouth in a slow spiral and settling
  const curlAt = strokeStart + 0.02;
  const curlDur = Math.min(1.76 - curlAt, strokeDur + 0.68);
  const detachU = Math.min(0.76, Math.max(0.32, (strokeEnd - curlAt) / curlDur));
  const throatOffX = 0.05 * P;
  const throatY = planeBaseY + 0.04 * P;
  const r0Base = (0.34 + 0.24 * L) * Math.sqrt(P);
  const a0 = -Math.PI * 0.36;

  const spiralPoint = (s: number, u: number, phaseOff: number, radScale: number): [number, number, number] => {
    const active = u <= detachU;
    const p = active ? u / detachU : 1;
    const q = active ? 0 : (u - detachU) / Math.max(1 - detachU, 1e-4);

    // Anchor at the moving plane throat while cutting, then lift off in a slow spiral drift and settle gently.
    const baseX = planeXAt(p) + throatOffX + (calm ? 0.12 : 0.26) * ease.out(q);
    const baseY = throatY + (calm ? 0.16 * ease.out(q) - 0.28 * ease.in(q) : 0.4 * ease.out(q) - 0.62 * ease.in(q));

    const grow = ease.out(Math.min(1, p * 1.15));
    const r0 = r0Base * (0.35 + 0.65 * grow) * radScale;
    const turns = (0.72 + 0.85 * L) * (0.28 + 0.72 * grow);
    const spin = calm ? -0.15 * q : -0.82 * q;
    const theta0 = a0 + spin + phaseOff;
    const cx = baseX - r0 * Math.cos(theta0);
    const cy = baseY - r0 * Math.sin(theta0);

    const theta = theta0 + s * turns * TAU;
    const rad = r0 * (1 - 0.62 * s);
    const x = cx + rad * Math.cos(theta) - 0.12 * s * r0 * (1 - 0.5 * q);
    const y = cy + rad * Math.sin(theta) + 0.22 * s * r0 * (1 - 0.4 * q);
    const z = throatZ + r0 * (0.55 * s + 0.23 * q) + 0.25 * (x - baseX);
    return [x, y, z];
  };

  // Close the ribbon by thinning its width cleanly to 0 while keeping alpha solid so toon & pixel leave zero ghosts.
  const ribbonWidthCurve = (u: number): number => {
    const w = ribW * keys([0, 0.28], [0.08, 1], [0.7, 0.92], [0.88, 0])(u);
    return flat && w < 0.06 ? 0 : w;
  };
  fx.ribbon({
    name: 'curlRibbon',
    at: curlAt,
    dur: curlDur,
    path: (s, u) => spiralPoint(s, u, 0, 1),
    head: (u) => (u < detachU ? Math.min(1, 0.12 + 0.88 * ease.out(u / detachU)) : 1),
    tail: (u) => (u > 0.72 ? ease.in((u - 0.72) / 0.28) * 0.92 : 0),
    width: ribbonWidthCurve,
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI * 0.82 + 0.2),
    color: ['core', 'primary', 'accent'],
    alpha: 1,
    glow: 0.65,
    segments: 48,
  });
  // Secondary companion highlight curl edge hugging the main shaving ribbon for warm dimensionality.
  fx.ribbon({
    name: 'curlRibbon',
    at: curlAt + 0.02,
    dur: curlDur - 0.04,
    path: (s, u) => spiralPoint(s, u, 0.15, 0.89),
    head: (u) => (u < detachU ? Math.min(1, 0.1 + 0.9 * ease.out(u / detachU)) : 1),
    tail: (u) => (u > 0.72 ? ease.in((u - 0.72) / 0.28) * 0.92 : 0),
    width: (u) => {
      const w = ribbonWidthCurve(u) * 0.46;
      return flat && w < 0.045 ? 0 : w;
    },
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI * 0.85 + 0.15),
    color: ['core', 'accent', 'primary'],
    alpha: 0.95,
    glow: 0.8,
    segments: 40,
  });

  // ---- 4. Curled wood shavings sprayed from the plane throat under real downward gravity
  if (shavingCount > 0) {
    const bursts = 4;
    const perBurst = (shavingCount * k) / bursts;
    const shrinkOut = pix ? keys([0, 0.5], [0.15, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.5], [0.15, 1], [0.76, 0.85], [1, 0.1]);
    for (let i = 0; i < bursts; i += 1) {
      const frac = 0.16 + 0.24 * i;
      const bAt = strokeStart + frac * strokeDur;
      const maxLife = Math.max(0.28, Math.min(0.6, 1.84 - bAt));
      const minLife = Math.max(0.22, maxLife * 0.62);
      fx.sprites({
        name: 'shavings',
        at: bAt,
        depthOffset: p => throatZ + (p.r[3]! - 0.5) * P * p.u,
        sprite: 'shard',
        count: perBurst,
        emit: Math.min(0.12, strokeDur * 0.22),
        life: [minLife, maxLife],
        from: { shape: 'point', at: [planeXAt(frac) + throatOffX, throatY + 0.04] },
        dir: Math.PI * 0.58,
        spread: 0.78,
        speed: calm ? [0.45, 0.85] : [0.85, 1.75],
        gravity: 3.4,
        drag: 1.25,
        size: [0.068 * Math.sqrt(P), 0.125 * Math.sqrt(P)],
        aspect: [1.5, 2.5],
        rot: [0, TAU],
        spin: calm ? 0 : [-7, 7],
        sizeOver: shrinkOut,
        alphaOver: pix ? undefined : fade(0.08, 0.32),
        color: ['core', 'primary', 'secondary'],
        glow: 0.55,
      });
    }
  }

  // ---- 5. Fragrant golden cedar dust motes lifting gently in the workshop light
  if (dustCount > 0) {
    const dustAt = strokeStart + 0.06;
    const dustEmit = Math.min(0.75, strokeDur * 0.88);
    const dustMaxLife = Math.max(0.32, Math.min(0.78, 1.82 - dustAt - dustEmit));
    const dustMinLife = Math.max(0.22, dustMaxLife * 0.58);
    fx.sprites({
      name: 'cedarDust',
      at: dustAt,
      depthOffset: p => (p.r[3]! - 0.5) * (boardDepth + p.u * P * 0.68) - away,
      sprite: 'mote',
      count: dustCount * k,
      emit: dustEmit,
      life: [dustMinLife, dustMaxLife],
      from: { shape: 'line', from: [xStart, slatTopY + 0.05], to: [xEnd, slatTopY + 0.05] },
      dir: UP,
      spread: 0.9,
      speed: calm ? [0.15, 0.35] : [0.25, 0.65],
      gravity: -0.65,
      drag: 1.5,
      size: [0.05, 0.09],
      sizeOver: pix ? keys([0, 0.3], [0.2, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.74, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.15, 0.38),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- 6. Travelling glossy light sweep leaving the freshly planed cedar slat smooth and bright
  const sheenAt = Math.max(0.28, strokeEnd - 0.1);
  const sheenDur = Math.max(0.34, Math.min(0.62, slatDur - 0.18 - sheenAt));
  fx.shape(slatGloss, {
    name: 'slatSheen',
    at: sheenAt,
    dur: sheenDur,
    facing: 'upright',
    pos: u => [0, slatY, boardFace((sheenAt + u * sheenDur) / slatDur) + 0.005],
    size: [slatQuadW, slatQuadH],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 0.95,
    alpha: keys([0, 0], [0.15, 1], [0.82, 1], [1, 0]),
    p: {
      sweep: (u) => ease.inOut(u),
      strength: sheen,
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'slatSheen',
    at: strokeStart,
    dur: Math.min(1.75 - strokeStart, strokeDur + 0.65),
    pos: [0, slatTopY + 0.2],
    color: 'primary',
    intensity: keys([0, 0.25], [0.45, 0.78 * Math.min(1.5, sheen)], [0.85, 0.52], [1, 0]),
    radius: slatLen * 1.9 + 1,
  });

  // ---- Sound and subtle tactile craft feel
  fx.sound('sweep', { at: strokeStart, volume: 0.55, pitch: 0.85 + 0.2 * spd });
  fx.sound('whoosh', { at: strokeEnd - 0.04, volume: 0.32, pitch: 1.25 });
  fx.sound('sparkle', { at: sheenAt + sheenDur * 0.3, volume: 0.35, pitch: 1.1 });
  if (!calm) {
    fx.feel({ at: strokeStart, shake: 0.03, zoom: 0.01 });
    fx.feel({ at: strokeEnd, shake: 0.025 });
  }
}

export default defineEffect({
  id: 'ambient.pencil-slat-grooving',
  title: 'Pencil Slat Grooving',
  category: 'ambient',
  source: 'pencil-slat-grooving/cedar-slat-plane-curl',
  use: 'A woodworking hand plane glides down a pale cedar slat, peeling off a long spiralling ribbon of wood and leaving the slat smooth and bright.',
  find: {
    en: ['pencil slat', 'cedar slat', 'hand plane', 'wood shaving', 'plane curl', 'woodworking bench', 'carpenter plane', 'wood ribbon'],
    zh: ['铅笔木板', '雪松木片', '手推刨', '木刨花卷', '刨木丝带'],
  },
  events: ['break.wood'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3.7,
  kind: 'trace',
  center: [0.12, 0.04],
  elemental: true,
  params: {
    curlLength: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Length and number of spiral turns in the peeled cedar shaving ribbon.',
    },
    planeSpeed: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the hand plane glides along the cedar slat.',
    },
    shavingCount: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Extra curled wood shavings thrown from the plane mouth along the stroke; 0 for none.',
    },
    slatLength: {
      default: 1.55,
      min: 0.95,
      max: 2.25,
      about: 'Half-length of the pale cedar slat resting on the workbench, in units.',
    },
    ribbonWidth: {
      default: 0.25,
      min: 0.1,
      max: 0.38,
      about: 'Width of the peeled fragrant wood shaving ribbon, in units.',
    },
    planeScale: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Size of the woodworking hand plane riding across the slat.',
    },
    sheenStrength: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and breadth of the glossy light sweep across the freshly planed slat.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Fine fragrant cedar dust motes drifting up from the freshly planed grain; 0 for none.',
    },
  },
  variants: {
    redCedar: {
      about: 'Warm aromatic red cedar slat planed by a brass-capped mahogany plane with long golden curls.',
      colors: ['#e8a86b', '#8f4728', '#d9532f', '#fff2d0'],
      params: { curlLength: 1.35, ribbonWidth: 0.29, sheenStrength: 1.35 },
    },
    basswoodFast: {
      about: 'A swift, light pass over pale cream basswood peeling a brisk spray of fine bright shavings.',
      colors: ['#f0dca4', '#a89060', '#5c8a9e', '#ffffff'],
      params: { planeSpeed: 1.55, shavingCount: 32, dustCount: 24, curlLength: 0.8 },
      pitch: 1.2,
    },
    ebonyTrim: {
      about: 'A slow, heavy finishing pass on dark walnut-ebony stock with a wide gleaming polish sweep.',
      colors: ['#9b6bff', '#3b2459', '#ff9b42', '#ffe8b8'],
      params: { planeSpeed: 0.65, ribbonWidth: 0.32, planeScale: 1.25, sheenStrength: 1.65 },
      intensity: 1.2,
    },
    cleanPass: {
      about: 'A crisp, tidy single-ribbon finishing stroke on a short slat with no loose shavings or floating dust.',
      params: { slatLength: 1.15, shavingCount: 0, dustCount: 0, curlLength: 1.1 },
      parts: { shavings: { off: true }, cedarDust: { off: true } },
      volume: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
