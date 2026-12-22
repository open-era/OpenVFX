import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { spongePad, steamDome } from '../../shapes/smoke-iron-sponge-steam-hiss.ts';

type Param =
  | 'steamPuffCount'
  | 'spongeDamp'
  | 'plumeSpread'
  | 'riseHeight'
  | 'spongeSize'
  | 'sizzleDrops'
  | 'wispCurl'
  | 'hissTime';

const UP = Math.PI / 2;
/** Total play duration in seconds (steam spreads sideways over the bench and thins out within a second). */
const DURATION = 0.84;
/** Extra margin for soft ground rings so glow never touches the border. */
const ROOM = 1.22;

/** Build the damp brass sponge contact, low sideways-rolling steam bank, curling vapour eddies and sizzling drops. */
function buildSteamHiss(fx: Fx<Param>, calm: boolean): void {
  const damp = fx.p.spongeDamp;
  const spread = fx.p.plumeSpread;
  const riseH = fx.p.riseHeight;
  const padSize = fx.p.spongeSize;
  const curl = fx.p.wispCurl;
  const hissDur = Math.min(0.8, fx.p.hissTime);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-part recolour helper so single-part recolours clearly show the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const dampScale = 0.72 + 0.32 * damp;
  const riseScale = riseH / 1.45;
  const spreadScale = spread / 1.45;

  // ---- 1. Low damp brass-mesh sponge pad with glowing hot iron-tip contact dimple (space: 'ground').
  const padDur = Math.min(0.58, hissDur * 0.78);
  const padEnv = (u: number): number => keys([0, 0.6], [0.12, 1.0], [0.74, 0.96], [1, 0])(u);
  fx.shape(spongePad, {
    name: 'sponge',
    space: 'ground',
    at: 0,
    dur: padDur,
    size: (u) => padSize * k * padEnv(u),
    color: 'primary',
    color2: hot('sponge'),
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.92], [0.74, 0.96], [1, 0]),
    glow: 0.48,
    p: {
      heat: keys([0, 1.35], [0.22, 1.15], [0.65, 0.35], [1, 0]),
      damp,
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 2. Sudden steam-quench kiss ring flashing outward across the damp brass pad (space: 'ground').
  const ringR = padSize * (0.98 + 0.38 * damp) * k;
  const ringDur = 0.34;
  if (flat) {
    fx.shape(solidRing, {
      name: 'kissRing',
      space: 'ground',
      at: 0,
      dur: ringDur,
      size: ringR,
      color: 'primary',
      color2: hot('kissRing'),
      color3: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.14, 0.92, ease.outCubic),
        width: ramp(0.12 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'kissRing',
      space: 'ground',
      at: 0,
      dur: ringDur,
      size: ringR * ROOM,
      color: 'primary',
      color2: hot('kissRing'),
      color3: 'accent',
      alpha: fall(0.16, ease.out),
      glow: 0.88,
      p: {
        radius: ramp(0.14 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp(0.14 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.8,
      },
    });
    fx.shape(glow, {
      name: 'kissRing',
      space: 'ground',
      at: 0,
      dur: 0.28,
      size: ringR * 0.72,
      color: 'accent',
      color2: hot('kissRing'),
      alpha: keys([0, 0.6], [0.25, 0.55], [1, 0]),
      glow: 0.92,
      p: { power: 1.6 },
    });
  }

  // ---- 3. Low, wide billowing steam bank erupting right off the sponge and rolling sideways over the bench.
  const domeDur = Math.min(0.56, hissDur * 0.76);
  const domeW = (0.92 + 0.42 * spread) * dampScale * k;
  const domeH = (0.56 + 0.22 * riseH) * dampScale * k;
  fx.shape(steamDome, {
    name: 'steamDome',
    at: 0.02,
    dur: domeDur,
    pos: (u) => [0, (0.12 + 0.44 * riseH * ease.outCubic(u)) * k],
    size: [
      (u) => domeW * keys([0, 0.28], [0.24, 0.96], [0.76, 1.18], [1, flat ? 0 : 1.08])(u),
      (u) => domeH * keys([0, 0.3], [0.26, 1.0], [0.76, 0.9], [1, flat ? 0 : 0.72])(u),
    ],
    color: 'primary',
    color2: hot('steamDome'),
    color3: own('steamDome') ? 'secondary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.84], [0.36, 0.92], [1, 0]),
    glow: 0.54,
    p: {
      spread: ramp(0.1, 0.98, ease.outCubic),
      billow: ramp(0.14, 0.95, ease.out),
      thin: keys([0, 0], [0.54, 0.14], [0.88, 0.85], [1, 1]),
      bloom: soft ? 0.75 : 0,
    },
  });

  // ---- 4. Twin sideways-sweeping steam & flux eddy ribbons rolling out across the bench and curling upward at their tips.
  const wispDur = Math.min(0.76, hissDur * 0.95);
  const wispW = (0.105 + 0.045 * damp) * k;
  const wispWidth = keys([0, wispW * 0.85], [0.3, wispW], [0.7, wispW * 0.44], [0.92, 0]);
  const wispHead = calm ? ramp(0.08, 1, ease.outCubic) : ramp(0, 1, ease.outCubic);
  const wispTail = keys([0, 0], [0.24, 0], [1, 1]);
  const wispTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55;
  const phaseSeed = fx.rand.range(-0.3, 0.3);

  for (const side of [-1, 1]) {
    const wispPaint: readonly Role[] = own('fluxWisps')
      ? ['secondary', 'primary', 'primary']
      : side < 0
        ? ['secondary', 'accent', hot('fluxWisps')]
        : ['accent', 'accent', hot('fluxWisps')];
    const wispPath = (s: number, u: number): Vec2 => {
      // Rolls horizontally outward across the bench, then curls upward and inward like a billowing steam eddy.
      const sweep = (calm ? 0.45 : 1) * (1.7 + 1.35 * curl);
      const ang = s * sweep + phaseSeed * 0.25 * s;
      const out = spread * (0.48 + 0.1 * u) * ease.out(s);
      const curlR = (0.24 + 0.2 * curl) * s;
      const x = side * (out + curlR * Math.sin(ang)) * k;
      const y = (0.08 + riseH * 0.44 * ease.out(s) + curlR * (1 - Math.cos(ang)) * 0.85) * k;
      return [x, y];
    };
    fx.ribbon({
      name: 'fluxWisps',
      at: 0.03,
      dur: wispDur,
      path: wispPath,
      head: wispHead,
      tail: wispTail,
      width: wispWidth,
      taper: wispTaper,
      color: wispPaint,
      alpha: flat ? 1 : fall(0.5, ease.out),
      glow: 0.78,
      segments: 24,
    });
  }

  // ---- 5. Billowing steam puffs: central buoyant plume + wide sideways bench rolls (negative gravity).
  const totalPuffs = Math.round(fx.p.steamPuffCount * n);
  const risePuffs = Math.max(2, Math.round(totalPuffs * 0.42));
  const sidePuffs = Math.max(2, Math.round(totalPuffs * 0.29));
  const puffBoost = soft ? 1.56 : 1.08;
  const puffSize: readonly [number, number] = [0.16 * puffBoost * dampScale, 0.31 * puffBoost * dampScale];
  const puffSizeOver = keys([0, 0.36], [0.22, 1], [0.72, 0.88], [1, 0]);
  const puffAlpha = pix ? undefined : fade(0.08, 0.34);
  const puffLifeMax = Math.min(0.72, hissDur * 0.9);
  const puffLifeMin = Math.max(0.32, puffLifeMax * 0.58);
  const steamPaint: readonly Role[] = own('steamPuffs') ? ['primary', 'secondary'] : ['secondary', 'primary'];

  // Rising buoyant steam plume off the hot iron contact point.
  fx.sprites({
    name: 'steamPuffs',
    sprite: 'puff',
    at: 0.02,
    emit: 0.08,
    count: risePuffs,
    life: [puffLifeMin, puffLifeMax],
    from: { shape: 'box', w: padSize * 0.7, h: 0.16, at: [0, 0.14] },
    dir: UP,
    spread: Math.min(2.3, 0.95 + 0.42 * spreadScale),
    speed: calm ? [0.75 * riseScale, 1.65 * riseScale] : [1.2 * riseScale, 2.5 * riseScale],
    gravity: -1.45 * riseScale,
    drag: 2.0,
    size: puffSize,
    sizeOver: puffSizeOver,
    alphaOver: puffAlpha,
    spin: [-1.8, 1.8],
    wobble: { amp: calm ? 0.06 : 0.2, freq: 2.3 },
    color: steamPaint,
    glow: 0.42,
  });

  // Left and right sideways steam rolls skimming wide across the workbench before lifting and thinning out.
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'steamPuffs',
      sprite: 'puff',
      at: 0.03,
      emit: 0.08,
      count: sidePuffs,
      life: [puffLifeMin, puffLifeMax],
      from: { shape: 'box', w: padSize * 0.5, h: 0.14, at: [side * 0.2 * padSize, 0.08] },
      dir: side > 0 ? 0.26 : Math.PI - 0.26,
      spread: 0.54,
      speed: calm ? [1.2 * spreadScale, 2.4 * spreadScale] : [2.0 * spreadScale, 4.2 * spreadScale],
      gravity: -0.95 * riseScale,
      drag: 2.2,
      size: [puffSize[0] * 0.96, puffSize[1] * 1.06],
      sizeOver: puffSizeOver,
      alphaOver: puffAlpha,
      spin: [-2.0, 2.0],
      wobble: { amp: calm ? 0.05 : 0.16, freq: 2.0 },
      color: steamPaint,
      glow: 0.38,
    });
  }

  // ---- 6. Boiling water droplets & sizzle beads skittering off the hot tip (real positive gravity).
  if (fx.p.sizzleDrops >= 1) {
    const dropCount = Math.round(fx.p.sizzleDrops * n);
    const dropPaint: readonly Role[] = own('sizzleDrops')
      ? ['primary', 'secondary']
      : flat
        ? ['accent', 'accent', 'primary']
        : [hot('sizzleDrops'), 'accent', 'primary'];
    fx.sprites({
      name: 'sizzleDrops',
      sprite: 'drop',
      at: 0.01,
      emit: 0.06,
      count: dropCount,
      life: [0.24, Math.min(0.5, hissDur * 0.65)],
      from: { shape: 'disc', r: 0.2 * padSize, at: [0, 0.08] },
      dir: UP,
      spread: 2.3,
      speed: calm ? [1.2 * dampScale, 2.6 * dampScale] : [2.1 * dampScale, 4.4 * dampScale],
      gravity: 6.4,
      drag: 1.8,
      size: [0.058, 0.1],
      aspect: pix ? [1, 1.2] : [1.4, 2.4],
      rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.16, 1], [0.72, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      color: dropPaint,
      glow: 0.85,
    });
  }

  // ---- 7. Contact gleam light, subtle tactile feel and sizzling steam sound.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.44,
    pos: [0, 0.22],
    color: 'primary',
    intensity: keys([0, 1.35], [0.22, 0.95], [1, 0]),
    radius: (1.8 + spread) * k,
  });

  fx.feel({ at: 0.01, shake: 0.1, zoom: 0.015 });
  fx.sound('whoosh', { at: 0, pitch: 1.45, volume: 0.78 });
  fx.sound('pop', { at: 0.02, pitch: 1.35, volume: 0.48 });
  fx.sound('sweep', { at: 0.06, pitch: 1.25, volume: 0.55 });
}

export default defineEffect({
  id: 'smoke.iron-sponge-steam-hiss',
  title: 'Iron Sponge Steam Hiss',
  category: 'smoke',
  kind: 'vapour',
  objects: ['sponge'],
  source: 'iron-sponge-steam-hiss/iron-sponge-first-touch',
  use: 'A hot iron tip presses into a damp brass sponge, erupting a sudden billowing steam bank that spreads sideways over the bench with curling wisps and sizzling drops. Place at the contact point.',
  find: {
    en: ['steam hiss', 'iron sponge', 'soldering steam', 'sizzle puff', 'quench steam', 'hot iron', 'brass sponge', 'bench mist'],
    zh: ['烙铁海绵蒸汽', '嘶嘶蒸汽', '淬火白烟', '焊锡海绵', '蒸汽团', '热触嘶鸣'],
  },
  events: ['water.splash', 'hit.light', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  // At max params (plumeSpread 2.4, riseHeight 2.4, spongeDamp 1.85, spongeSize 1.45), wide sideways bench steam and
  // rising puffs stay within 4.1 units of center [0, 0.72].
  extentMax: 4.1,
  center: [0, 0.72],
  elemental: true,
  params: {
    steamPuffCount: { default: 22, min: 6, max: 42, about: 'Number of billowing steam puffs erupting upward and rolling sideways over the bench.' },
    spongeDamp: { default: 1, min: 0.35, max: 1.85, about: 'How damp the brass sponge is: scales the quench ring, steam dome bulk and sizzle spray.' },
    plumeSpread: { default: 1.45, min: 0.6, max: 2.4, about: 'How wide the steam plume rolls sideways across the workbench in units.' },
    riseHeight: { default: 1.45, min: 0.8, max: 2.4, about: 'How high the buoyant steam dome and vapour wisps climb above the contact point in units.' },
    spongeSize: { default: 0.92, min: 0.5, max: 1.45, about: 'Size of the damp brass sponge pad and hot contact kiss ring in units.' },
    sizzleDrops: { default: 14, min: 0, max: 32, about: 'Boiling water droplets and sizzle beads skittering off the hot tip; 0 for none.' },
    wispCurl: { default: 0.65, min: 0.15, max: 1.35, about: 'How tightly the sideways steam and flux tendrils curl back up into eddies.' },
    hissTime: { default: 0.72, min: 0.45, max: 0.8, about: 'How long the rising steam plume and wisps linger before thinning away, in seconds.' },
  },
  variants: {
    brassBench: {
      about: 'A warm workshop brass-sponge quench: golden-amber steam puffs, bright brass pad and lively sizzling droplets.',
      colors: ['#f5be4f', '#7a4518', '#ffe999', '#ffffff'],
      params: { spongeDamp: 1.3, steamPuffCount: 28, sizzleDrops: 20 },
    },
    quenchBlast: {
      about: 'A soaking-wet steam burst: huge fast icy-cyan vapour bank spreading wide across the bench with dense skittering drops.',
      colors: ['#5ce1ff', '#21588a', '#c9f5ff', '#ffffff'],
      speed: 1.25,
      shake: 1.8,
      params: { spongeDamp: 1.75, plumeSpread: 2.15, steamPuffCount: 36, sizzleDrops: 28 },
    },
    rosinFume: {
      about: 'A dry soldering-flux touch: slow curling violet-and-amber vapour eddies climbing high with sparse puffs and no droplets.',
      colors: ['#c97dff', '#54217d', '#ffd166', '#fff7e0'],
      speed: 0.78,
      params: { spongeDamp: 0.55, riseHeight: 2.2, wispCurl: 1.25, steamPuffCount: 10, sizzleDrops: 0 },
      parts: { kissRing: { off: true } },
    },
    waterSparkHiss: {
      about: 'Orange sparks scatter above a blue water ripple as a low puff of steam spreads across the surface.',
      colors: ['#19baff', '#356688', '#77dcff', '#d4fbff'],
      glow: 0.7,
      params: { spongeSize: 0.84, spongeDamp: 1.5, plumeSpread: 1.4, riseHeight: 0.9, steamPuffCount: 16, sizzleDrops: 24, hissTime: 0.68 },
      parts: {
        sponge: { off: true },
        fluxWisps: { off: true },
        steamDome: { colors: ['#92b5c7', '#52748c'], size: 0.56 },
        steamPuffs: { colors: ['#c6deec', '#829fb5'], size: 0.92 },
        sizzleDrops: { colors: ['#ffad32', '#ff3808'], size: 1.35 },
      },
    },
    beadSizzle: {
      about: 'A blue water bead sizzles on contact, kicking up a tiny droplet as pale steam rises.',
      colors: ['#17acff', '#186998', '#3dcfff', '#e3fcff'],
      glow: 0.56,
      params: { spongeSize: 0.5, spongeDamp: 0.35, plumeSpread: 0.6, riseHeight: 1.9, steamPuffCount: 9, sizzleDrops: 1, hissTime: 0.62 },
      parts: {
        sponge: { off: true },
        fluxWisps: { off: true },
        steamDome: { colors: ['#c6dfeb', '#86b5c9'], size: 0.76 },
        kissRing: { size: 0.91 },
        steamPuffs: { colors: ['#d9f4ff', '#91aebf'], size: 1.22 },
        sizzleDrops: { colors: ['#19bdff', '#0875c9'], size: 1.65 },
      },
    },
    wetSandWave: {
      about: 'A low wave of pale steam bursts across wet sand, kicking up tan clouds and cool droplets.',
      colors: ['#d2e4e5', '#749ba6', '#a0dce5', '#fff9ea'],
      speed: 1.22,
      glow: 0.32,
      params: { spongeSize: 1.35, spongeDamp: 1.35, plumeSpread: 2.4, riseHeight: 0.95, steamPuffCount: 36, sizzleDrops: 24, hissTime: 0.7 },
      parts: {
        sponge: { off: true },
        light: { off: true },
        fluxWisps: { off: true },
        kissRing: { off: true },
        steamDome: { size: 1.24 },
        steamPuffs: { colors: ['#d6ac77', '#886344'], size: 0.79 },
        sizzleDrops: { colors: ['#a0ebfa', '#48899e'], size: 0.9 },
      },
    },
    coolingFilings: {
      about: 'Hot metal filings scatter through a burst of steam and fade from gold to dull orange.',
      colors: ['#413738', '#6e7882', '#ff661b', '#ffda82'],
      scale: 1.24,
      speed: 0.66,
      glow: 0.58,
      params: { spongeSize: 1.4, spongeDamp: 1.12, plumeSpread: 0.83, riseHeight: 1.36, steamPuffCount: 9, sizzleDrops: 32, hissTime: 0.8 },
      parts: {
        sponge: { off: true },
        kissRing: { off: true },
        fluxWisps: { off: true },
        light: { off: true },
        steamPuffs: { colors: ['#94a8b4', '#475362'], size: 0.86 },
        steamDome: { colors: ['#c2d1da', '#768894'], size: 0.82 },
        sizzleDrops: { size: 1.18 },
      },
    },
    quickWipe: {
      about: 'A brisk hot-iron tip wipe: compact, snappy ember-orange kiss with tight bench mist and fast dissipation.',
      colors: ['#ff7847', '#7a2518', '#ffe184', '#fff9eb'],
      scale: 0.88,
      speed: 1.36,
      params: { spongeSize: 0.72, plumeSpread: 1.0, hissTime: 0.54, steamPuffCount: 14 },
    },
    wipeSteamPuffs: {
      about: 'Brief pale steam puffs popping one after another along a short wipe across the bench, with no pad, ring or droplets.',
      colors: ['#dce9ee', '#93aab5', '#ffffff', '#f7fbfc'],
      scale: 0.94,
      speed: 1.0,
      glow: 0.5,
      params: { spongeSize: 0.62, spongeDamp: 1.0, plumeSpread: 1.6, riseHeight: 0.9, steamPuffCount: 20, sizzleDrops: 0, wispCurl: 0.35, hissTime: 0.62 },
      parts: {
        sponge: { off: true },
        kissRing: { off: true },
        sizzleDrops: { off: true },
        light: { off: true },
        fluxWisps: { off: true },
        steamDome: { offset: [-0.32, 0.02], size: 0.94 },
        steamPuffs: { offset: [0.14, 0.06], delay: 0.14, size: 1.04 },
      },
    },
  },
  build(fx) {
    buildSteamHiss(fx, false);
  },
  reduced(fx) {
    buildSteamHiss(fx, true);
  },
});
