import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { punchDisc, punchLines } from '../../shapes/punch.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ripple } from '../../shapes/warp.ts';

// Extra quad room around expanding rings so soft glow never clips at the quad edge.
const ROOM = 1.25;
const LIFT = 1.35;
const AWAY = (2 - Math.sqrt(3)) * LIFT;

function ellipsoidProfile(rx: number, ry: number, steps = 5): readonly Vec2[] {
  const pts: Vec2[] = [];
  let prev = -Infinity;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI;
    const r = i === 0 || i === steps ? 0 : Math.max(0.01, Math.cos(a) * rx);
    const z = Math.max(prev + 1e-4, Math.sin(a) * ry);
    pts.push([r, z]);
    prev = z;
  }
  return pts;
}

type Params = 'size' | 'lineCount' | 'lineLength' | 'lineWidth' | 'squash' | 'forwardBias' | 'droplets' | 'airWarp';

/** Shared builder for normal and reduced motion (`calm` removes scene warp, shake/zoom and softens the snap-back). */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const squash = fx.p.squash;
  const phase = fx.rand.next();
  const sx = 1 - squash * 0.48;
  const sy = 1 + squash * 0.16;
  const planeZ = -AWAY;

  // ---- 1. Expanding ring of bent air (scene warp first when supported, plus 3D shockwave cylinder rings)
  if (!calm && fx.p.airWarp > 0.01) {
    fx.post(ripple, {
      name: 'airRing', anchored: true, at: 0.01, dur: 0.19,
      alpha: keys([0, 0.9], [0.35, 1], [1, 0]),
      p: {
        radius: ramp(0.28 * S, 1.38 * S, ease.outCubic),
        width: ramp(0.42 * S, 0.16 * S, ease.out),
        strength: 0.22 * fx.p.airWarp,
      },
      fallback: 'none',
    });
  }
  const ringScale = 0.65 + 0.35 * fx.p.airWarp;
  const ringW = (soft ? 0.14 : 0.15 * Math.sqrt(chunk)) * ringScale;
  const ringSizeX = 1.42 * S * ROOM * sx;
  const ringSizeY = 1.42 * S * ROOM * sy;
  const ringRad = ramp(0.26 / ROOM, 0.88 / ROOM, ease.outCubic);
  const ringAlpha = (u: number) => keys([0, 0.52 * ringScale], [0.22, 0.65 * ringScale], [0.88, 0], [1, 0])(u);
  for (const [k, rz] of ([-0.36, -0.18, 0.18] as const).entries()) {
    const depthGain = [0.65, 0.82, 0.52][k]!;
    fx.ribbon({
      name: 'airRing', at: 0.01, dur: 0.19, segments: 24,
      path: (s, u) => {
        const a = s * TAU;
        const rad = ringRad(u);
        return [Math.cos(a) * ringSizeX * rad, LIFT + Math.sin(a) * ringSizeY * rad, planeZ + rz * S * (0.4 + 0.8 * u)];
      },
      width: u => Math.max(0.01, (flat ? ringW * 0.52 : ringW * 0.56) * (1 - ease.in(u / 0.94))) * S,
      taper: () => 1,
      color: 'secondary', glow: soft ? 0.58 : 0,
      alpha: u => (u > 0.96 ? 0 : ringAlpha(u) * depthGain * (flat ? 0.72 : 1)),
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'airRing', at: 0.01, dur: 0.19, pos: [0, LIFT, planeZ], facing: 'upright', size: [ringSizeX, ringSizeY],
      color: 'secondary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.28 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: (u) => (u > 0.92 ? 0 : (ringW * (1 - ease.in(u / 0.92))) / ROOM),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'airRing', at: 0.01, dur: 0.19, pos: [0, LIFT, planeZ], facing: 'upright', size: [ringSizeX, ringSizeY],
      color: 'secondary', color2: 'core', glow: 0.75,
      alpha: keys([0, 0.78 * ringScale], [0.22, 0.92 * ringScale], [0.88, 0], [1, 0]),
      p: {
        radius: ringRad,
        width: ramp(ringW / ROOM, 0.015 / ROOM, ease.out),
        bloom: 0.72 * ringScale,
      },
    });
  }

  // ---- 2. Solid 3D squashed contact core popping at impact and gone in ~3 frames
  const discRad = keys([0, 0.52], [0.28, 0.82], [0.76, 0.68], [1, 0]);
  const discFallback = {
    shape: punchDisc,
    spec: {
      size: 0.72 * S, dur: 0.075, color: 'primary' as const, color2: 'core' as const,
      glow: soft ? 0.9 : 0.05, alpha: soft ? keys([0, 1], [0.6, 0.95], [1, 0]) : 1,
      p: { radius: discRad, squash, bloom: soft ? 0.85 : 0 },
    },
  };
  fx.mesh({
    name: 'disc', dur: 0.075,
    geometry: { kind: 'lathe' as const, segments: 14, profile: ellipsoidProfile(Math.max(0.28, (1 - squash * 0.65) * 0.58), (1 + squash * 0.2) * 0.58) },
    pos: [0, AWAY, LIFT],
    size: u => 0.72 * S * discRad(u),
    variation: 0, rot: 0, color: 'primary', color2: 'core', color3: 'secondary',
    emissive: soft ? 0.5 : 0, rim: 0.35,
    alpha: soft ? keys([0, 1], [0.6, 0.95], [1, 0]) : 1,
    fallback: discFallback,
  });
  fx.shape(punchDisc, {
    name: 'disc', dur: 0.075, pos: [0, LIFT, planeZ + 0.02 * S], facing: 'upright', size: 0.72 * S,
    color: 'primary', color2: 'core', glow: soft ? 0.9 : 0.05,
    alpha: soft ? keys([0, 1], [0.6, 0.95], [1, 0]) : 1,
    p: {
      radius: discRad,
      squash,
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 3. 6 to 10 short, thick comic impact wedges flicking outward in a 3D cone favouring +x
  const lineCount = Math.round(fx.p.lineCount);
  const lineQuad = (1.18 + 0.46 * fx.p.lineLength) * S;
  const peakLen = clamp01(0.24 + 0.21 * fx.p.lineLength);
  const peakWidth = (soft ? 0.058 : 0.068 * Math.sqrt(chunk)) * fx.p.lineWidth;
  const lineInner = calm
    ? keys([0, 0.24], [0.5, 0.3], [1, 0.28])
    : keys([0, 0.18], [0.34, 0.39], [0.74, 0.24], [1, 0.18]);
  const lineLen = calm
    ? keys([0, 0.12], [0.35, peakLen * 0.85], [0.9, 0.04], [1, 0])
    : keys([0, 0.1], [0.34, peakLen], [0.7, peakLen * 0.36], [0.92, 0.02], [1, 0]);
  const lineW = keys([0, peakWidth * 0.6], [0.18, peakWidth], [0.5, peakWidth * 0.92], [0.9, 0], [1, 0]);
  const lineX = 0.18 * S * fx.p.forwardBias;
  const cell = TAU / lineCount;
  for (let i = 0; i < lineCount; i++) {
    const a0 = i * cell + (phase - 0.5) * cell * 0.32;
    const ca = a0 - Math.sin(a0) * 0.34 * fx.p.forwardBias;
    const dx = Math.cos(ca), dy = Math.sin(ca);
    const fwd = 0.5 + 0.5 * dx;
    const biasLen = 1 + (0.26 + 1.02 * fwd - 1) * fx.p.forwardBias;
    const biasW = 1 + (0.65 + 0.48 * fwd - 1) * fx.p.forwardBias;
    const zTilt = ((i % 2 === 0 ? 1 : -1) * (0.28 + 0.24 * fwd)) * S;
    fx.ribbon({
      name: 'lines', at: 0.01, dur: 0.21, segments: 1,
      path: (s, u) => {
        const r0 = lineInner(u) * lineQuad;
        const r1 = Math.min(0.93, lineInner(u) + lineLen(u) * biasLen) * lineQuad;
        const r = r0 + (r1 - r0) * s;
        return [lineX + dx * r, LIFT + dy * r, planeZ + 0.04 * S + zTilt * (0.15 + 0.85 * s)];
      },
      width: u => lineW(u) * lineQuad * 1.15 * biasW,
      taper: s => 1 - 0.72 * s,
      color: 'primary', glow: soft ? 0.6 : 0,
      alpha: soft ? keys([0, 0.75], [0.48, 0.8], [0.9, 0], [1, 0]) : u => (u > 0.9 ? 0 : 0.9),
    });
  }
  fx.shape(punchLines, {
    name: 'lines', at: 0.01, dur: 0.21, pos: [lineX, LIFT, planeZ + 0.04 * S], facing: 'upright', size: lineQuad,
    color: 'primary', color2: 'core', glow: soft ? 0.75 : 0,
    alpha: soft ? keys([0, 0.95], [0.48, 1], [0.9, 0], [1, 0]) : 1,
    p: {
      lines: lineCount,
      // Flick outward briskly, then snap back inward as they thin away.
      inner: lineInner,
      len: lineLen,
      width: lineW,
      bias: fx.p.forwardBias,
      phase,
      glow: soft ? 0.75 : 0,
    },
  });

  // ---- 4. Small droplets and dust specks hopping off the far (+x) side under real gravity (no sparks)
  if (fx.p.droplets > 0.01) {
    fx.sprites({
      name: 'droplets', at: 0.02, sprite: 'drop', count: Math.round(fx.p.droplets * fx.intensity), emit: 0.025,
      life: [0.18, 0.26],
      from: { shape: 'arc', r: 0.42 * S, a0: -0.85, a1: 0.85, at: [0.28 * S, LIFT] },
      dir: 0.36, spread: 0.95, speed: [3.6 * S, 6.2 * S], drag: 2.2, gravity: 13,
      rot: 'velocity', size: [0.068, 0.115], aspect: [1.1, 1.38],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.74, 0.82], [1, 0]),
      alphaOver: fade(0.05, 0.28),
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.65 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * S,
    });
    fx.sprites({
      name: 'droplets', at: 0.02, sprite: 'puff', count: Math.max(1, Math.round(fx.p.droplets * 0.55 * fx.intensity)), emit: 0.02,
      life: [0.15, 0.23],
      from: { shape: 'arc', r: 0.36 * S, a0: -0.85, a1: 0.85, at: [0.26 * S, LIFT] },
      dir: 0.18, spread: 1.05, speed: [2.2 * S, 3.8 * S], drag: 3.4, gravity: 5.5,
      size: [0.085, 0.14],
      sizeOver: keys([0, 0.45], [0.22, 1], [0.74, 0.7], [1, 0]),
      alphaOver: fade(0.08, 0.42),
      color: ['secondary', 'primary'], alpha: soft ? 0.58 : 0.9, glow: soft ? 0.18 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.05 * S,
    });
  }

  // ---- 5. Brief impact light, sound, and punchy feel (light shake + 40 ms hit-stop)
  fx.light({ name: 'light', pos: [0, LIFT], dur: 0.13, color: 'primary', intensity: fall(0, ease.out), radius: 2.8 * S });
  fx.sound('heavy', { pitch: 1.15, volume: 0.78 });
  fx.sound('pop', { at: 0.01, pitch: 0.92, volume: 0.45 });
  if (!calm) {
    fx.feel({ shake: 0.14, hitstop: 40, zoom: 0.02 });
  } else {
    fx.feel({ hitstop: 30 });
  }
}

export default defineEffect({
  id: 'impact.punch',
  title: 'Punch impact',
  category: 'impact',
  use: 'A fist, kick or blunt club connects solidly: a squashed disc pops with an expanding ring of bent air, thick comic impact lines flick out and snap back, and small droplets hop off the far side. Point along +x.',
  find: {
    en: ['punch', 'blunt hit', 'fist impact', 'kick hit', 'club impact', 'comic hit', 'melee punch', 'brawler hit', 'fighting game impact'],
    zh: ['拳击命中', '钝击', '重拳打击', '格斗受击', '漫画打击感', '踢击'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once',
  duration: 0.32,
  extent: 1.9,
  center: [0.3, LIFT],
  extentMax: 3.6,
  elemental: true,
  kind: 'rings',
  objects: [],
  needs: ['scene-image'],
  params: {
    size: { default: 1, min: 0.5, max: 1.8, about: 'Overall scale of the blunt contact disc, bent air ring and comic impact lines.' },
    lineCount: { default: 8, min: 4, max: 14, about: 'Number of short, thick comic impact lines flicking out around the disc; rounded to a whole number.' },
    lineLength: { default: 1, min: 0.5, max: 1.8, about: 'How far the comic impact lines flick outward before snapping back.' },
    lineWidth: { default: 1, min: 0.5, max: 1.8, about: 'Thickness of the comic impact lines: 0.5 crisp strokes, 1.8 bold wedges.' },
    squash: { default: 0.32, min: 0, max: 0.55, about: 'How much the contact disc and air ring flatten along the blow: 0 is round, 0.55 heavily squashed.' },
    forwardBias: { default: 0.65, min: 0, max: 1, about: 'How strongly the impact lines favour the +x forward side: 0 is even all round, 1 concentrates them forward.' },
    droplets: { default: 7, min: 0, max: 18, about: 'Small droplets and dust specks hopping off the far side of the impact; 0 for none.' },
    airWarp: { default: 1, min: 0, max: 2, about: 'Strength of the expanding ring of bent air around the hit.' },
  },
  variants: {
    jab: {
      about: 'A quick light jab: smaller, snappier, fewer crisp lines and lighter impact feel.',
      params: { size: 0.65, lineCount: 6, lineLength: 0.75, lineWidth: 0.75, droplets: 3 },
      speed: 1.25, shake: 0.4, hitstop: 0.5, pitch: 1.3,
    },
    uppercut: {
      about: 'A heavy golden haymaker: oversized squashed contact pop, thick bold lines and a lively splash of droplets.',
      colors: ['#ffd43b', '#ff7b1c', '#fff9db'],
      params: { size: 1.5, lineCount: 11, lineLength: 1.4, lineWidth: 1.5, squash: 0.44, droplets: 14 },
      shake: 2, hitstop: 1.5, pitch: 0.78,
    },
    club: {
      about: 'A blunt wooden or stone wallop: warm amber shockwave with thick short lines, heavy squash and dusty puffs.',
      colors: ['#d99b52', '#7a4b24', '#fff0d1'],
      params: { size: 1.3, lineCount: 9, lineLength: 0.8, lineWidth: 1.65, squash: 0.5, droplets: 12 },
      pitch: 0.7,
    },
    shockpalm: {
      about: 'A ki palm strike: electric cyan-violet air shockwave with strong air distortion, long forward lines and no droplets.',
      colors: ['#4be8ff', '#6c4aff', '#e8fbff'],
      params: { size: 1.38, lineCount: 12, lineLength: 1.55, forwardBias: 0.9, airWarp: 1.8, droplets: 0 },
      parts: { droplets: { off: true } },
    },
    comic: {
      about: 'A bold manga punch: stark magenta-gold wedges snapping forward with heavy cartoon contrast.',
      colors: ['#ff3b7f', '#ffcc29', '#ffffff'],
      params: { lineCount: 10, lineWidth: 1.7, lineLength: 1.28, forwardBias: 0.85, squash: 0.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
