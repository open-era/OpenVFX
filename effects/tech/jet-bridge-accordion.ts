import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  apronShadow,
  buildBogieSolid,
  buildTerminalSolid,
  buildTubeSectionSolid,
  nestedTubes,
  terminalWall,
} from '../../shapes/tech-jet-bridge-accordion.ts';

type Params =
  | 'extensionLength'
  | 'sectionCount'
  | 'slideSpeed'
  | 'tubeHeight'
  | 'wallHeight'
  | 'shadowDepth'
  | 'lockSparks'
  | 'apronDust';

const DUR = 1.88;
const UP = Math.PI / 2;

function snapZero(v: number, flat: boolean, cut = 0.25): number {
  return flat && v < cut ? 0 : v;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const extLen = fx.p.extensionLength;
  const nSec = Math.round(fx.p.sectionCount);
  const spd = fx.p.slideSpeed;
  const tubeH = fx.p.tubeHeight;
  const wallH = fx.p.wallHeight;
  const shdDepth = fx.p.shadowDepth;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const depthScale = fx.rand.range(0.95, 1.05);
  const wallDepth = 0.82 * depthScale;
  const outerHalfD = 0.31 * depthScale;

  // Timing phases: terminal wall opens, nested tubes telescope sequentially & clunk home, hold docked, close cleanly.
  const slideStart = 0.13;
  const slideDur = Math.min(1.16, 0.86 / spd);
  const slideEnd = slideStart + slideDur;
  const bodyDur = Math.min(1.74, Math.max(1.56, slideEnd + 0.44));

  // Unified architectural coordinates anchored flush onto a shared flat tarmac apron plane (groundY).
  const tubeQuadW = extLen / 1.54;
  const tubeQuadH = tubeH / 0.56;
  const tubeCenterX = 0.18;
  const tubeCenterY = 0.12;
  const collarWorldX = tubeCenterX - 0.8 * tubeQuadW;

  const shadowCenterY = tubeCenterY - 0.52 * tubeQuadH - 0.24;
  const shadowQuadH = 0.64 * (0.75 + 0.25 * shdDepth);
  const groundY = shadowCenterY - 0.44 * shadowQuadH;

  const wallQuadW = 0.72;
  const wallQuadH = wallH / 0.74;
  const wallCenterX = collarWorldX - 0.44 * wallQuadW;
  // Terminal plinth bottom (uv.y = -0.74) sits flush on groundY right alongside the apron shadow and bogie wheels!
  const wallCenterY = groundY + 0.74 * wallQuadH;

  // Smooth open & close scaling for the whole docked bridge assembly.
  const openClose = (u: number): number => {
    if (u < 0.08) return 0.48 + 0.52 * ease.outBack(u / 0.08);
    if (u > 0.94) return 0;
    if (u > 0.82) return snapZero(1 - ease.in((u - 0.82) / 0.12), flat);
    return 1;
  };
  const extProgress = (t: number): number => {
    if (t <= slideStart) return 0;
    if (t >= slideEnd) return 1;
    return (t - slideStart) / slideDur;
  };
  // Compute world X of the leading nose tip at normalized extension progress p in 0..1.
  const sectionSpanAt = (p: number, idx: number): [number, number] => {
    const segSpan = 1.54 / nSec;
    let cur = -0.8;
    for (let i = 0; i < nSec; i += 1) {
      const s0 = i / nSec;
      const s1 = (i + 1) / nSec;
      const localE = clamp01((p - s0) / Math.max(s1 - s0, 1e-4));
      const eased = 1 - (1 - localE) ** 3;
      const xL = cur - (i > 0 ? 0.06 : 0);
      const xR = xL + segSpan * (0.28 + 0.72 * eased);
      if (i === idx) return [tubeCenterX + xL * tubeQuadW, tubeCenterX + xR * tubeQuadW];
      cur = xR;
    }
    return [tubeCenterX + cur * tubeQuadW, tubeCenterX + cur * tubeQuadW];
  };
  const noseXAt = (p: number): number => sectionSpanAt(p, nSec - 1)[1];

  // ---- 1. Stretching cast apron shadow, tarmac guide stripe, and solid rolling drive-bogie support column
  fx.shape(apronShadow, {
    name: 'apronShadow',
    space: 'ground',
    at: 0,
    dur: bodyDur,
    pos: [tubeCenterX, shadowCenterY, 0.015],
    size: [(u) => tubeQuadW * openClose(u), (u) => shadowQuadH * openClose(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.24,
    p: {
      reach: (u) => {
        const p = extProgress(u * bodyDur);
        const noseUv = (noseXAt(p) - tubeCenterX) / Math.max(tubeQuadW, 0.1);
        return clamp01((noseUv - -0.46) / (0.76 - -0.46));
      },
      depth: shdDepth,
      solid: flat ? 1 : 0,
      mode: 1,
    },
  });
  const leadHH = (0.56 - (nSec - 1) * (0.22 / Math.max(nSec, 2))) * tubeQuadH;
  const bogieLegH = Math.max(0.24, (tubeCenterY + 0.04 * tubeQuadH - leadHH) - groundY - 0.08);
  const bogieXAt = (u: number): number => {
    const p = extProgress(u * bodyDur);
    const noseUv = (noseXAt(p) - tubeCenterX) / Math.max(tubeQuadW, 0.1);
    const rch = clamp01((noseUv - -0.46) / (0.76 - -0.46));
    const xEnd = -0.46 + (0.76 - -0.46) * rch;
    return tubeCenterX + (xEnd - 0.16) * tubeQuadW;
  };
  fx.mesh({
    name: 'apronShadow',
    geometry: buildBogieSolid(bogieLegH, outerHalfD * 0.72),
    at: 0,
    dur: bodyDur,
    pos: [0, 0, groundY],
    rot: 0,
    variation: 0,
    radius: bogieXAt,
    size: openClose,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.38,
    emissive: 0.08,
    fallback: 'none',
  });

  // ---- 2. Solid 3D airport terminal bay with upright glass curtain-wall faces on front and back
  fx.mesh({
    name: 'terminalWall',
    geometry: buildTerminalSolid(wallQuadW, wallQuadH, wallDepth),
    at: 0,
    dur: bodyDur,
    pos: [wallCenterX, 0, wallCenterY],
    rot: 0,
    variation: 0,
    radius: (u) => (tubeCenterX - wallCenterX) * (1 - openClose(u)),
    size: openClose,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    rim: 0.45,
    emissive: 0.08,
    fallback: 'none',
  });
  fx.shape(terminalWall, {
    name: 'terminalWall',
    at: 0,
    dur: bodyDur,
    facing: 'upright',
    pos: (u) => {
      const s = openClose(u);
      return [tubeCenterX + (wallCenterX - tubeCenterX) * s, groundY + (wallCenterY - groundY) * s, wallDepth * 0.5 * s + 0.012];
    },
    size: [(u) => wallQuadW * openClose(u), (u) => wallQuadH * openClose(u)],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.42,
    p: {
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Stepped 3D solid telescoping jet-bridge sleeves sliding out sequentially with glowing inner window band
  const tubeY = tubeCenterY + 0.04 * tubeQuadH;
  const segSpanWorld = (1.54 / nSec) * tubeQuadW;
  for (let i = 0; i < nSec; i += 1) {
    const secHalfH = (0.56 - i * (0.22 / Math.max(nSec, 2))) * tubeQuadH;
    const secHalfD = Math.max(0.14, outerHalfD * (1 - i * (0.36 / Math.max(nSec, 2))));
    const secLen = segSpanWorld * (i === nSec - 1 ? 0.78 : 0.82);
    const secHalfLen = secLen * 0.5;
    fx.mesh({
      name: 'bridgeTubes',
      geometry: buildTubeSectionSolid(secLen, secHalfH, secHalfD, i === nSec - 1),
      at: 0,
      dur: bodyDur,
      pos: [0, 0, tubeY],
      rot: 0,
      variation: 0,
      radius: (u) => {
        const s = openClose(u);
        const [, xR] = sectionSpanAt(extProgress(u * bodyDur), i);
        const cx = tubeCenterX + ((xR - secHalfLen) - tubeCenterX) * s;
        return cx;
      },
      size: openClose,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.42,
      emissive: 0.06,
      fallback: 'none',
    });
  }
  fx.shape(nestedTubes, {
    name: 'bridgeTubes',
    at: 0,
    dur: bodyDur,
    facing: 'upright',
    pos: [tubeCenterX, tubeCenterY, 0],
    size: [(u) => tubeQuadW * openClose(u), (u) => tubeQuadH * openClose(u)],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.48,
    p: {
      sections: nSec,
      extend: (u) => extProgress(u * bodyDur),
      clunk: (u) => {
        const t = u * bodyDur;
        const dt = t - slideEnd;
        if (dt < 0 || dt > 0.22) return 0;
        return Math.sin((dt / 0.22) * Math.PI);
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Warm docking apron light tracking the telescoping tunnel & pulsing on final lock
  fx.light({
    name: 'bridgeTubes',
    at: 0.04,
    dur: bodyDur - 0.08,
    pos: [tubeCenterX + 0.15, tubeCenterY],
    color: 'primary',
    intensity: keys([0, 0.25], [0.45, 0.65], [0.68, 0.85], [0.9, 0.35], [1, 0]),
    radius: extLen * 1.4 + 1.2,
  });

  // ---- 5. Mechanical lock glints / rail sparks popped right at each section collar as it clunks home
  if (fx.p.lockSparks > 0) {
    const perLock = (fx.p.lockSparks * k) / nSec;
    for (let i = 0; i < nSec; i += 1) {
      const lockFrac = (i + 1) / nSec;
      const lockAt = slideStart + lockFrac * slideDur;
      const lockX = noseXAt(lockFrac) - 0.06;
      const maxLife = Math.max(0.22, Math.min(0.4, 1.72 - lockAt));
      const minLife = Math.max(0.16, maxLife * 0.58);
      fx.sprites({
        name: 'seamSparks',
        at: lockAt,
        sprite: 'spark',
        count: perLock,
        emit: 0.03,
        life: [minLife, maxLife],
        from: { shape: 'line', from: [lockX, tubeCenterY - tubeH * 0.35], to: [lockX, tubeCenterY + tubeH * 0.35] },
        depthOffset: (p) => (p.r[3] - 0.5) * outerHalfD * 2.2,
        dir: UP,
        spread: 1.8,
        speed: calm ? [0.45, 0.9] : [0.95, 1.9],
        gravity: 3.2,
        drag: 1.8,
        size: [0.045, 0.082],
        aspect: [1.6, 2.8],
        sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.6], [0.16, 1], [0.75, 0.8], [1, 0.1]),
        alphaOver: pix ? undefined : fade(0.06, 0.35),
        color: ['core', 'accent', 'primary'],
        glow: 1,
      });
    }
  }

  // ---- 6. Tarmac dust puffs kicked up beneath the rolling drive-bogie wheels along the apron
  if (fx.p.apronDust > 0) {
    const dustAt = slideStart + 0.06;
    const dustEmit = Math.max(0.2, slideDur * 0.88);
    const maxLife = Math.max(0.26, Math.min(0.56, 1.72 - dustAt - dustEmit));
    const minLife = Math.max(0.2, maxLife * 0.56);
    const wheelY = shadowCenterY - 0.34 * shadowQuadH;
    fx.sprites({
      name: 'bogieDust',
      at: dustAt,
      sprite: 'puff',
      count: fx.p.apronDust * k,
      emit: dustEmit,
      life: [minLife, maxLife],
      from: { shape: 'line', from: [noseXAt(0.1) - 0.15, wheelY], to: [noseXAt(0.95) - 0.15, wheelY] },
      depthOffset: (p) => (p.r[3] - 0.5) * outerHalfD * 1.9,
      dir: Math.PI * 0.72,
      spread: 0.65,
      speed: calm ? [0.22, 0.45] : [0.42, 0.88],
      gravity: 1.45,
      drag: 1.75,
      size: flat ? [0.085, 0.145] : [0.16, 0.25],
      sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.72, 0.9], [1, 0]) : keys([0, 0.35], [0.25, 1], [0.75, 1.15], [1, 0.2]),
      alpha: flat ? 0.82 : 0.44,
      alphaOver: pix ? undefined : fade(0.14, 0.42),
      color: ['secondary', 'primary', 'core'],
      glow: 0.35,
    });
  }

  // ---- Sound and subtle mechanical lock clunk feel
  fx.sound('whoosh', { at: slideStart, volume: 0.38, pitch: 0.78 + 0.15 * spd });
  for (let i = 0; i < nSec; i += 1) {
    const lockAt = slideStart + ((i + 1) / nSec) * slideDur;
    fx.sound('heavy', { at: lockAt, volume: 0.28 + 0.08 * (i === nSec - 1 ? 1 : 0), pitch: 1.05 - 0.06 * i });
    if (!calm) {
      fx.feel({ at: lockAt, shake: i === nSec - 1 ? 0.04 : 0.022, zoom: i === nSec - 1 ? 0.012 : 0 });
    }
  }
}

export default defineEffect({
  id: 'tech.jet-bridge-accordion',
  title: 'Jet Bridge Accordion',
  category: 'tech',
  kind: 'shadow',
  source: 'jet-bridge-accordion/jet-bridge-nested-tube-slide',
  use: 'Nested boarding bridge tube sections telescope out sequentially from a glass airport terminal wall, locking with a soft clunk as the apron shadow stretches beneath.',
  find: {
    en: ['jet bridge', 'boarding bridge', 'telescoping tunnel', 'airport gate', 'nested tubes', 'accordion bellows', 'terminal bridge', 'aerobridge'],
    zh: ['登机廊桥', '伸缩通道', '机场廊桥', '嵌套管道', '折叠风琴罩'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3.6,
  center: [0.06, 0.04],
  elemental: true,
  params: {
    extensionLength: {
      default: 2.6,
      min: 1.5,
      max: 3.55,
      about: 'Total horizontal reach of the telescoped jet bridge from the terminal wall, in units.',
    },
    sectionCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of nested telescoping tube sections sliding out one inside another; rounded to a whole number.',
    },
    slideSpeed: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'How briskly each nested bridge section slides out and locks into place.',
    },
    tubeHeight: {
      default: 0.62,
      min: 0.4,
      max: 0.92,
      about: 'Vertical height of the outermost jet bridge tunnel section, in units.',
    },
    wallHeight: {
      default: 1.12,
      min: 0.8,
      max: 1.55,
      about: 'Height of the glass airport terminal wall the bridge slides out from, in units.',
    },
    shadowDepth: {
      default: 1,
      min: 0.35,
      max: 1.75,
      about: 'Width and boldness of the stretching cast shadow and bogie apron band beneath the bridge.',
    },
    lockSparks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Small mechanical lock glints popped as each nested section clunks home; 0 for none.',
    },
    apronDust: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Tarmac dust puffs stirred under the rolling drive bogie wheels as the bridge extends; 0 for none.',
    },
  },
  variants: {
    terminalDawn: {
      about: 'Brushed silver-white boarding tubes sliding from an icy blue glass terminal with warm amber gate beacons.',
      colors: ['#dce6f2', '#526075', '#3da9fc', '#ffcf5c'],
      params: { sectionCount: 3, extensionLength: 2.5, shadowDepth: 1.15 },
    },
    widebodyGate: {
      about: 'A long five-section widebody bridge rolling briskly across a wide apron with lively wheel dust.',
      colors: ['#e8c56b', '#4d4138', '#e86a33', '#fff4cc'],
      params: { sectionCount: 5, extensionLength: 3.25, slideSpeed: 1.45, apronDust: 24, lockSparks: 26 },
      intensity: 1.2,
    },
    nightApron: {
      about: 'A tall, glowing indigo-lit boarding tunnel extending slowly out of a neon-cyan night terminal.',
      colors: ['#7d8cff', '#2d2c54', '#26ffe6', '#ffffff'],
      params: { slideSpeed: 0.65, tubeHeight: 0.84, wallHeight: 1.45, shadowDepth: 1.4 },
      pitch: 0.85,
    },
    shortDock: {
      about: 'A compact two-section regional boarding bridge extending cleanly with no lock sparks or apron dust.',
      params: { sectionCount: 2, extensionLength: 1.6, lockSparks: 0, apronDust: 0 },
      parts: { seamSparks: { off: true }, bogieDust: { off: true } },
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
