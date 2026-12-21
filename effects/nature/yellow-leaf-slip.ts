import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { slipLeaf, slipRipples } from '../../shapes/slip-leaf.ts';

const DURATION = 2;
const GROUND = 0;
/** Height of the ends of the cords; they sag from here and the leaf slips free below them. */
const STRING_Y = 2.55;
const CATCH_S = 0.62;
const OMEGA = 6.8;
const WRAP = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

type Keys = 'strands' | 'span' | 'sag' | 'sprigs' | 'leafSize' | 'slip' | 'tug' | 'flutter' | 'fall' | 'dust' | 'drops'
  | 'dropSize' | 'ripple';

/** Full and reduced-motion builders share this; `calm` damps the flutter, spin and garland wobble. */
function make(fx: Fx<Keys>, calm: boolean): void {
  const p = fx.p as Record<Keys, number>;
  const k = Math.sqrt(fx.intensity);
  const air = fx.look;
  const rand = fx.rand;
  const nStrands = Math.max(1, Math.round(p.strands));
  const perStrand = Math.max(1, Math.round(p.sprigs));
  const span = p.span;
  const sag = p.sag;
  const slip = p.slip;
  const tug = p.tug;
  const fall = p.fall;
  const halfH = p.leafSize * k;
  const halfW = halfH * 0.7;
  const tugW = 0.13;
  const swing = calm ? 0.55 : 1;
  const flutter = p.flutter * k * (calm ? 0.42 : 1);
  const side = rand.next() < 0.5 ? -1 : 1;
  const phase = rand.range(0, TAU);
  const tilt0 = rand.range(-0.2, 0.2);
  const outward = Math.min(0.42, 0.14 + 0.045 * span);

  const xCatch = -span + 2 * span * CATCH_S;
  const catchY = STRING_Y - sag * 4 * CATCH_S * (1 - CATCH_S);
  const cordW = 0.052 * k;

  const strainAt = (t: number): number => Math.pow(clamp01(t / Math.max(slip, 0.01)), 1.6);

  // Each strand hangs at its own depth; the planar offset separates the strands in the flat view.
  const strandZ = (i: number): number => (i - (nStrands - 1) / 2) * 0.26;
  const strandBase = (i: number): number => STRING_Y + strandZ(i) * 0.42;

  // Vertical offset of a strand at s (0..1) and time t: pulled down toward the leaf, then the rebound wave.
  const cordOffset = (i: number, s: number, t: number): number => {
    const g = Math.exp(-Math.pow((s - CATCH_S) / tugW, 2));
    const strain = strainAt(Math.min(t, slip));
    const au = Math.max(0, t - slip);
    const disp = t < slip
      ? -tug * strain * g
      : -tug * g * Math.exp(-5 * au) * Math.cos(21 * au + 4.6 * (s - CATCH_S));
    return disp + 0.011 * strain * Math.sin(46 * t + s * 11 + i * 1.7);
  };
  const cordY = (i: number, s: number, t: number): number => strandBase(i) - sag * 4 * s * (1 - s) + cordOffset(i, s, t);
  // The leaf is caught between the strands at the middle height.
  const midCordY = (t: number): number => {
    const strain = strainAt(Math.min(t, slip));
    const au = Math.max(0, t - slip);
    const disp = t < slip ? -tug * strain : -tug * Math.exp(-5 * au) * Math.cos(21 * au);
    return catchY + disp;
  };
  const outAt = (t: number): number => 1 - ease.smooth(clamp01((t - (DURATION - 0.5)) / 0.4));
  const fadeAt = (t: number): number => 1 - ease.smooth(clamp01((t - (DURATION - 0.42)) / 0.32));

  // ---- 1. The cords: sagging strands that strain toward the leaf, then snap back and settle.
  for (let i = 0; i < nStrands; i++) {
    fx.ribbon({
      name: 'strings', dur: DURATION, segments: 28, head: 1, tail: 0,
      taper: (s) => 0.78 + 0.22 * Math.sin(Math.PI * s),
      path: (s, u): Vec2 => [-span + 2 * span * s, cordY(i, s, u * DURATION)],
      width: (u) => {
        const t = u * DURATION;
        return cordW * (1 - 0.12 * strainAt(Math.min(t, slip))) * outAt(t);
      },
      color: ['secondary', 'primary', 'accent'],
      alpha: keys([0, 1], [0.84, 1], [0.95, 0], [1, 0]),
      glow: 0.06,
    });
  }

  // ---- 2. The dry garland leaves strung along the cords, at different depths; they tremble and shed water.
  const garland: { i: number; s: number; size: number; ang: number; spin: number; ph: number }[] = [];
  for (let i = 0; i < nStrands; i++) {
    for (let j = 0; j < perStrand; j++) {
      const s = clamp01((j + 0.5) / perStrand + (i % 2 === 0 ? -0.04 : 0.04));
      garland.push({
        i, s,
        size: halfH * rand.range(0.5, 0.68),
        ang: (i % 2 === 0 ? 1 : -1) * rand.range(0.3, 0.62) + rand.range(-0.12, 0.12),
        spin: rand.range(0, TAU),
        ph: rand.range(0, TAU),
      });
    }
  }
  for (const g of garland) {
    const baseAng = Math.PI + g.ang;
    const cx = -span + 2 * span * g.s;
    const wobble = (t: number): number => {
      const strain = strainAt(Math.min(t, slip));
      const au = Math.max(0, t - slip);
      const kick = t > slip ? 0.2 * Math.exp(-4.2 * au) * Math.sin(22 * t + g.spin) : 0;
      return (calm ? 0.4 : 1) * (0.12 * strain * Math.sin(19 * t + g.ph) + kick);
    };
    const rotAt = (u: number): number => baseAng + wobble(u * DURATION);
    const posAt = (u: number): Vec2 => {
      const t = u * DURATION;
      const rot = baseAng + wobble(t);
      const cy = cordY(g.i, g.s, t);
      return [cx - 0.9 * g.size * Math.sin(rot), cy + 0.9 * g.size * Math.cos(rot)];
    };
    fx.shape(slipLeaf, {
      name: 'garland', dur: DURATION, pos: posAt, rot: rotAt,
      size: [(u) => g.size * 0.62 * fadeAt(u * DURATION), (u) => g.size * fadeAt(u * DURATION)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: (u) => fadeAt(u * DURATION),
      glow: 0.04,
      p: {
        curl: (u) => 0.14 * Math.sin(g.spin + u * 4),
        turn: (u) => 0.12 + 0.1 * Math.sin(g.spin + u * 5 + 1),
        gloss: 0.85,
      },
    });
  }

  // ---- 3. The yellow leaf: caught, straining on the cords, then slipped free to flutter down to the floor.
  const rotSlip = Math.PI + tilt0 + side * 0.1 * Math.sin(19 * slip + phase);
  const cordYSlip = midCordY(slip);
  const xStart = xCatch - 0.9 * halfH * Math.sin(rotSlip);
  const yStart = cordYSlip + 0.9 * halfH * Math.cos(rotSlip);
  const gEff = fall * Math.max(0, air.gravity);
  const liftTerm = air.lift * 0.35;
  const yLand = GROUND + 0.06 + halfH * 0.62;
  const dy = Math.max(0, yStart - yLand);
  const tauLand = gEff > 1e-4 ? (liftTerm + Math.sqrt(liftTerm * liftTerm + 2 * gEff * dy)) / gEff : Infinity;
  const landT = slip + tauLand;
  const swayX = (tau: number): number => side * flutter * ease.out(clamp01(tau / 0.85)) * Math.sin(OMEGA * tau);
  const windX = (tau: number): number => air.wind * 0.035 * tau * tau;

  const rotFall = (tau: number): number =>
    rotSlip + side * swing * (0.42 * Math.sin(OMEGA * tau) + 0.16 * Math.sin(OMEGA * 0.62 * tau + phase)) *
      ease.out(clamp01(tau / 0.5));
  const turnSlip = 0.08 + 0.06 * Math.sin(7 * slip + phase);
  const curlSlip = side * (0.1 + 0.05 * Math.sin(5 * slip + phase));
  const turnFall = (tau: number): number => clamp01(0.22 + 0.22 * Math.sin(OMEGA * 1.35 * tau + phase) * swing);
  const curlFall = (tau: number): number => side * (0.16 + 0.12 * Math.sin(OMEGA * 0.9 * tau + phase)) * (0.5 + 0.5 * swing);

  const rotLand = rotFall(tauLand);
  const lieA = Math.PI / 2 + side * 0.14;
  const lieB = -Math.PI / 2 - side * 0.14;
  const lieRot = Number.isFinite(tauLand)
    ? (Math.abs(WRAP(lieA - rotLand)) <= Math.abs(WRAP(lieB - rotLand)) ? lieA : lieB) : lieA;

  const leafState = (t: number): { x: number; y: number; rot: number; turn: number; curl: number } => {
    if (t < slip) {
      const st = strainAt(t);
      const rot = Math.PI + tilt0 + side * 0.1 * st * Math.sin(19 * t + phase);
      const cy = midCordY(t);
      return {
        x: xCatch - 0.9 * halfH * Math.sin(rot),
        y: cy + 0.9 * halfH * Math.cos(rot),
        rot,
        turn: 0.08 + 0.06 * st * Math.sin(7 * t + phase),
        curl: side * (0.1 + 0.05 * Math.sin(5 * t + phase)),
      };
    }
    const tau = t - slip;
    if (tau >= tauLand) {
      const sT = ease.out(clamp01((tau - tauLand) / 0.18));
      return {
        x: xStart + swayX(tauLand) + windX(tauLand),
        y: yLand,
        rot: rotLand + WRAP(lieRot - rotLand) * sT,
        turn: turnFall(tauLand) + (0.14 - turnFall(tauLand)) * sT,
        curl: curlFall(tauLand) + (side * 0.06 - curlFall(tauLand)) * sT,
      };
    }
    const yFree = yStart - 0.5 * gEff * tau * tau + liftTerm * tau;
    const blend = ease.out(clamp01(tau / 0.12));
    return {
      x: xStart + swayX(tau) + windX(tau),
      y: Math.max(yLand, yFree),
      rot: rotFall(tau),
      turn: turnSlip + (turnFall(tau) - turnSlip) * blend,
      curl: curlSlip + (curlFall(tau) - curlSlip) * blend,
    };
  };

  fx.shape(slipLeaf, {
    name: 'leaf', dur: DURATION,
    pos: (u) => {
      const s = leafState(u * DURATION);
      return [s.x, s.y];
    },
    rot: (u) => leafState(u * DURATION).rot,
    size: [
      (u) => halfW * fadeAt(u * DURATION),
      (u) => halfH * fadeAt(u * DURATION),
    ],
    color: 'gold', color2: 'secondary', color3: 'accent',
    alpha: (u) => fadeAt(u * DURATION),
    glow: 0.05,
    p: {
      curl: (u) => leafState(u * DURATION).curl,
      turn: (u) => leafState(u * DURATION).turn,
      gloss: 1,
    },
  });

  // ---- 4. Dust shaken off the cords along their whole length: a 3D box along the strands, slow and drifting.
  const dustY = STRING_Y - sag * 0.67;
  fx.field({
    name: 'dust', sprite: 'mote', at: 0.02, emit: slip + 0.16,
    count: Math.max(4, Math.round(p.dust * fx.intensity)), life: [0.85, 1.28],
    from3d: { shape: 'box', w: 2 * span * 0.88, h: 0.22, d: 0.55, at: [0, dustY, 0] },
    dir: -Math.PI / 2, spread: 1.15, tilt: 0.12,
    speed: [0.12, 0.75], gravity: fall * 0.16, drag: 1.15, dragZ: 1.25,
    size: [0.035 * k, 0.07 * k],
    sizeOver: keys([0, 0.4], [0.16, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
    aspect: [1, 1.6], rot: [0, TAU], spin: [-1.4, 1.4],
    color: ['accent', 'primary', 'secondary'], glow: 0.32,
    flow: { strength: 0.26, scale: 0.46, scroll: 0.9, z: 0.18 },
  });
  // A small puff where the leaf tears off the cords.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: slip, count: Math.max(2, Math.round(5 * fx.intensity)), emit: 0.09,
    life: [0.45, 0.8], from: { shape: 'point', at: [xCatch, cordYSlip] },
    flight: { from3d: { shape: 'sphere', at: [xCatch, cordYSlip, 0.04], r: 0.14 * k }, dragZ: 1.5 },
    dir: -Math.PI / 2, spread: 2.4, speed: [0.25 * k, 0.95 * k], gravity: fall * 0.2, drag: 2.2,
    size: [0.095 * k, 0.185 * k], sizeOver: keys([0, 0.3], [0.18, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.7], [1, 0]), aspect: [0.9, 1.3], spin: [-1.2, 1.2],
    color: ['secondary', 'primary', 'accent'], glow: 0.14,
  });

  // ---- 5. Water drops shaken from the garland leaves across the depth of the cords, landing on the floor.
  const dropR = p.dropSize * k;
  const gDrop = fall * 1.32;
  const garlandY = STRING_Y - sag * 0.58 - 0.34 * k;
  const dropEmit = slip + 0.14;
  fx.sprites({
    name: 'drops', sprite: 'drop', at: 0.04, emit: dropEmit,
    count: Math.max(2, Math.round(p.drops * fx.intensity)), life: [1.0, 1.25], drag: 0.22,
    from: { shape: 'box', w: 2 * span * 0.86, h: 0.58, at: [0, garlandY] },
    flight: { from3d: { shape: 'sphere', at: [0, garlandY, 0], r: span * 0.56 }, dragZ: 0.85 },
    dir: -Math.PI / 2, spread: 0.8, speed: [0.12, 0.85], gravity: gDrop,
    size: [dropR * 0.55, dropR], aspect: [1.05, 1.4], rot: 'velocity',
    velocityStretch: { amount: 0.18, max: 2.2 },
    sizeOver: keys([0, 0.7], [0.14, 1], [1, 0]),
    color: ['core', 'accent', 'accent', 'primary'], glow: 0.55,
    each: (q) => { q.size *= clamp01((q.y - GROUND - 0.03) / 0.2); },
  });

  // ---- 6. Ripples on the floor where the drops land, a wide patch lying on the ground across the cords' depth.
  fx.shape(slipRipples, {
    name: 'ripples', space: 'ground', at: 0.66, dur: 0.92, pos: [0, GROUND],
    size: [span * 0.9, 0.42], color: 'accent', color2: 'primary',
    glow: 0.12, p: { reach: p.ripple * k },
  });

  // ---- 7. Where the yellow leaf comes down: a ground ring and a low puff of settled dust.
  if (Number.isFinite(tauLand) && landT <= DURATION - 0.54) {
    const xLand = xStart + swayX(tauLand) + windX(tauLand);
    fx.shape(ring, {
      name: 'landing', space: 'ground', at: landT, dur: 0.4, pos: [xLand, GROUND],
      size: halfH * 0.85, color: 'accent', color2: 'primary',
      alpha: keys([0, 0.9], [0.25, 1], [0.82, 0], [1, 0]), glow: 0.15,
      p: { radius: (u) => 0.16 + 0.76 * ease.outCubic(u), width: (u) => 0.16 * (1 - u) + 0.012, bloom: 0.6 },
    });
    fx.sprites({
      name: 'landing', sprite: 'puff', at: landT, count: Math.max(2, Math.round(4 * fx.intensity)), emit: 0.05,
      life: [0.3, 0.44], from: { shape: 'disc', r: halfW * 0.7, at: [xLand, GROUND + 0.08] },
      flight: { from3d: { shape: 'sphere', at: [xLand, GROUND + 0.09, 0], r: 0.07 * k }, dragZ: 1.6 },
      dir: -Math.PI / 2, spread: 2.6, speed: [0.2 * k, 0.7 * k], gravity: fall * 0.35, drag: 2.4,
      size: [0.07 * k, 0.135 * k], sizeOver: keys([0, 0.3], [0.16, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.7], [1, 0]),
      color: ['primary', 'secondary', 'accent'], glow: 0.14,
    });
  }

  fx.sound('drip', { at: 0.22, volume: 0.14, pitch: 1.2 });
  fx.sound('whoosh', { at: slip, volume: 0.18, pitch: 1.35 });
}

export default defineEffect({
  id: 'nature.yellow-leaf-slip',
  title: 'Yellow leaf slips off strings',
  category: 'nature',
  use: 'Play on a line of drying leaves when one yellow leaf strains on the strings, slips free and flutters down while the cord sheds dust and the leaves shed water.',
  find: {
    en: ['yellow leaf slips off strings', 'leaf caught on strings slips free', 'yellow leaf slips off cord', 'cord sheds dust leaves shed water', 'garland leaf falls'],
    zh: ['黄叶从绳上滑落', '叶子卡在绳上挣脱', '绳上黄叶掉落', '叶串抖落水珠和灰尘'],
  },
  events: ['item.drop', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 1.15],
  extentMax: 2.95,
  kind: 'debris',
  objects: ['strings', 'garland'],
  elemental: true,
  params: {
    strands: { default: 2, min: 1, max: 3, about: 'Number of strings the leaf is caught on.' },
    span: { default: 2.05, min: 1.45, max: 2.75, about: 'Half the width of the cords in units.' },
    sag: { default: 0.36, min: 0.14, max: 0.56, about: 'How far the cords droop at their middle.' },
    sprigs: { default: 2, min: 1, max: 3, about: 'Dry garland leaves strung along each cord.' },
    leafSize: { default: 0.6, min: 0.42, max: 0.76, about: 'Half-length of the yellow leaf in units.' },
    slip: { default: 0.4, min: 0.22, max: 0.52, about: 'Seconds the leaf strains on the strings before it slips free.' },
    tug: { default: 0.17, min: 0.06, max: 0.3, about: 'How far the leaf drags the cords down before they spring back.' },
    flutter: { default: 0.6, min: 0.25, max: 0.95, about: 'Sideways swing of the leaf as it flutters down.' },
    fall: { default: 5.8, min: 4.0, max: 8.4, about: 'Downward pull on the leaf and the drops in units per second squared.' },
    dust: { default: 54, min: 18, max: 96, about: 'Number of dust motes shaken off the cords.' },
    drops: { default: 14, min: 6, max: 32, about: 'Water drops shaken from the garland leaves.' },
    dropSize: { default: 0.1, min: 0.055, max: 0.15, about: 'Radius of the largest drops.' },
    ripple: { default: 0.24, min: 0.14, max: 0.4, about: 'Radius of the rings where drops land on the floor.' },
  },
  variants: {
    goldenGust: {
      about: 'A brisk gust flicks the leaf wide and pulls a thick plume of cord dust off the strings.',
      colors: ['#ffd54a', '#b96a12', '#fff6c2'],
      params: { flutter: 0.92, fall: 7.6, dust: 84, drops: 30, tug: 0.28, slip: 0.3 },
    },
    dewHeavy: {
      about: 'A sodden leaf hangs long and slips slowly while fat, heavy drops plop onto wide floor rings.',
      colors: ['#ffc93d', '#a2621c', '#eaf9ff'],
      params: { dropSize: 0.145, drops: 32, ripple: 0.38, flutter: 0.4, fall: 4.7, slip: 0.5, leafSize: 0.66 },
    },
    singleCord: {
      about: 'One taut string and a compact leaf let go quickly with only a little dust.',
      params: { strands: 1, sag: 0.16, sprigs: 3, span: 1.75, slip: 0.22, tug: 0.07, dust: 22, flutter: 0.45, leafSize: 0.5 },
    },
    russet: {
      about: 'A slow copper-russet leaf turns a long way down under a deep sagging line.',
      colors: ['#ff9a2e', '#a8381a', '#ffe6a0'],
      speed: 0.86,
      params: { flutter: 0.82, sag: 0.5, tug: 0.24, dust: 68, drops: 24, leafSize: 0.7, fall: 5.0 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
