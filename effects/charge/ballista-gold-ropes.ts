import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { ballistaBolt, braidedCord, goldGround, woodBeam } from '../../shapes/ballista-gold-ropes.ts';

type Controls = 'length' | 'bow' | 'limbCurl' | 'cordWidth' | 'twists' | 'pulses' | 'pulseLen' | 'motes' | 'ringSize';

/** One pulse period per two-thirds of a second: the ready rhythm the gold bands and ground ripple share. */
const PERIOD = 2;
const PULSE_PERIOD = 2 / 3;
const RELEASE = 0.5;
/** Height of the stock above the ground in screen units. */
const STOCK_Y = 1.62;
/** Screen rise of a ground-up unit in the 30 degree flat view the mesh layer is drawn in. */
const FLAT = 0.8660254037844386;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  // Flat themes enlarge small sprites by up to look.chunk; scale the motes down there so they stay sleek.
  const moteScale = fx.look.solid > 0 ? 0.62 : 1;

  // ---- Screen-space layout of the 3D ballista (x right, y up, ground at y = 0)
  const length = p.length;
  const stockLen = 1.08 * length;
  const rearX = -0.60 * length;
  const frontX = 0.48 * length;
  const stockSeg = stockLen / 3 + 0.05;
  const stockR = 0.22 * stockSeg;
  const stockTop = STOCK_Y + stockR;
  const stockBot = STOCK_Y - stockR;
  const frontRopeX = 0.34 * length;
  const drumLen = 0.34 + 0.28 * p.bow;
  const cordR = p.cordWidth * 0.5;
  const upperY0 = stockTop + 0.03;
  const upperY1 = upperY0 + drumLen;
  const lowerY1 = stockBot - 0.03;
  const lowerY0 = lowerY1 - drumLen;
  const rootUpY = upperY1 - 0.10;
  const rootLoY = lowerY0 + 0.10;
  const tipX = frontRopeX - p.limbCurl;
  const tipUpY = STOCK_Y + p.bow * 1.22;
  const tipLoY = STOCK_Y - p.bow * 1.22;
  const nockX = -0.30 * length;
  const nockY = STOCK_Y;
  const pedTopY = STOCK_Y - stockR + 0.10;
  const pedMidY = (0.08 + pedTopY) * 0.5;

  const pulseDur = calm ? PERIOD : PULSE_PERIOD;
  const pulses = Math.max(1, Math.round(calm ? 1 : p.pulses));
  const twists = p.twists;

  const closeShrink = { size: keys([0, 1], [0.16, 1], [0.86, 0]) };
  const closeFade = { alpha: keys([0, 1], [0.35, 0]) };
  const closeGone = { size: keys([0, 1], [0.33, 0]) };

  // Seeded braid phases: every play winds its cords a little differently.
  const phaseDrumA = fx.rand.range(0, TAU);
  const phaseDrumB = fx.rand.range(0, TAU);
  const phaseStrA = fx.rand.range(0, TAU);
  const phaseStrB = fx.rand.range(0, TAU);

  // ---- Gold ground ring and expanding ripple, lying on the floor under the ballista
  const groundHalf = p.ringSize / 0.86;
  fx.shape(goldGround, {
    name: 'groundRing', space: 'ground', dur: pulseDur, size: groundHalf,
    color: 'gold', color2: 'core', color3: 'accent', glow: soft ? 0.8 : 0,
    p: { radius: 0.66, width: 0.10, rippleRadius: 0.34, rippleWidth: 0.13 },
    close: closeShrink,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'glow', space: 'ground', dur: pulseDur, size: p.ringSize * 1.1,
      color: 'gold', color2: 'core', glow: 0.9,
      alpha: (u) => 0.2 + 0.1 * (0.5 + 0.5 * Math.cos(TAU * u)),
      p: { radius: 0.86, power: 2.1 },
      close: closeFade,
    });
  }

  // ---- Timber frame in 3D: each beam is a column mesh placed by its two screen endpoints and a depth offset
  const beam = (x0: number, y0: number, aw0: number, x1: number, y1: number, aw1: number, rim: number): void => {
    const dx = x1 - x0;
    const da = aw1 - aw0;
    const h0 = (y0 - 0.5 * aw0) / FLAT;
    const h1 = (y1 - 0.5 * aw1) / FLAT;
    const dh = h1 - h0;
    const len = Math.hypot(dx, da, dh);
    const tilt = Math.atan2(Math.hypot(dx, da), dh);
    const rot = Math.atan2(da, dx);
    const sLen = Math.hypot(dx, y1 - y0);
    const half: Vec2 = [(x0 + x1) * 0.5, (y0 + y1) * 0.5];
    const radius = 0.22 * len;
    const pos: Vec3 = [x0, aw0, h0];
    fx.mesh({
      name: 'ballista', geometry: 'column', pos, tilt, rot, size: len,
      color: 'primary', color2: 'secondary', color3: 'accent', rim, emissive: 0.05,
      close: closeShrink,
      fallback: {
        shape: woodBeam,
        spec: {
          name: 'ballista', pos: half, rot: Math.atan2(y1 - y0, dx), size: [sLen * 0.5 / 0.86, radius / 0.60],
          color: 'primary', color2: 'secondary', color3: 'accent', close: closeShrink,
        },
      },
    });
  };

  // A stout pedestal post on the ground, the stock across it, and the two bow arms rising and falling from the drums.
  beam(0, 0.08, 0.05, 0, pedMidY, 0.04, 0.38);
  beam(0, pedMidY, 0.04, 0, pedTopY, 0.02, 0.38);
  beam(rearX, STOCK_Y, 0, rearX + stockSeg, STOCK_Y, 0, 0.30);
  beam(rearX + (stockLen - stockSeg) * 0.5, STOCK_Y, 0, rearX + (stockLen + stockSeg) * 0.5, STOCK_Y, 0, 0.30);
  beam(frontX - stockSeg, STOCK_Y, 0, frontX, STOCK_Y, 0, 0.30);
  beam(frontRopeX, rootUpY, 0.04, tipX, tipUpY, -0.04, 0.42);
  beam(frontRopeX, rootLoY, -0.04, tipX, tipLoY, 0.04, 0.42);

  // ---- Loaded bolt lying along the top of the stock
  const boltLen = 0.88 * length;
  const boltTipX = frontX + 0.26;
  const boltMidX = boltTipX - boltLen * 0.5;
  const boltY = stockTop + 0.09;
  fx.shape(ballistaBolt, {
    name: 'ballista', dur: PERIOD, pos: [boltMidX, boltY], size: [boltLen / 1.68, 0.50],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { sheen: soft ? 1 : 0.55 },
    close: closeShrink,
  });

  // ---- Taut braided ropes: two thick torsion drums at the front and the drawn string running tip to nock
  const cord = (cx: number, cy: number, halfLen: number, radius: number, rot: number, turns: number, phase: number): void => {
    fx.shape(braidedCord, {
      name: 'ropes', dur: pulseDur, pos: [cx, cy], rot,
      size: [halfLen / 0.80, radius / 0.70],
      color: 'secondary', color2: 'accent', color3: 'gold',
      glow: soft ? 0.85 : 0,
      p: { twists: turns, pulses, pulseLen: p.pulseLen, offset: 0, phase },
      close: closeShrink,
    });
  };
  cord(frontRopeX, (upperY0 + upperY1) / 2, drumLen / 2, cordR, Math.PI / 2, twists, phaseDrumA);
  cord(frontRopeX, (lowerY0 + lowerY1) / 2, drumLen / 2, cordR, -Math.PI / 2, twists, phaseDrumB);

  const stringR = p.cordWidth * 0.34;
  const legUpLen = Math.hypot(nockX - tipX, nockY - tipUpY);
  const legLoLen = Math.hypot(nockX - tipX, nockY - tipLoY);
  const stringTurns = Math.max(1.5, legUpLen * (twists / drumLen) * 0.85);
  cord((tipX + nockX) / 2, (tipUpY + nockY) / 2, legUpLen / 2, stringR, Math.atan2(nockY - tipUpY, nockX - tipX), stringTurns, phaseStrA);
  cord((tipX + nockX) / 2, (tipLoY + nockY) / 2, legLoLen / 2, stringR, Math.atan2(nockY - tipLoY, nockX - tipX), stringTurns, phaseStrB);

  // ---- Golden flare at the catch where both string pulses arrive
  const flare = (u: number): number => {
    const c = 0.5 + 0.5 * Math.cos(TAU * pulses * (u - 0.5));
    return c * c;
  };
  const burstR = (0.48 + 0.08 * k) * (0.85 + 0.25 * p.bow);
  fx.shape(burst, {
    name: 'pulses', dur: pulseDur, pos: [nockX, nockY],
    size: (u) => burstR * (0.82 + 0.36 * flare(u)),
    color: 'gold', color2: 'core', color3: 'accent', glow: soft ? 0.95 : 0,
    p: { radius: (u) => 0.44 + 0.32 * flare(u), spikes: 8, sharp: 1.55, inner: 0.2, jitter: 0.45 },
    close: closeShrink,
  });

  // ---- Golden motes shed from the ropes in a shallow 3D volume, buoyant and curled
  fx.field({
    name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity, life: [0.35, 0.5],
    from3d: { shape: 'box', w: 1.35 + 0.25 * length, h: 2.05 + 0.25 * p.bow, d: 0.5, at: [0.25, 1.5, 0] },
    dir: Math.PI / 2, spread: 2.1, speed: [0.22, 0.85],
    gravity: -0.55, drag: 1.5,
    flow: { strength: 0.26, scale: 0.6, scroll: 1.1, z: 0.18 },
    gravityZ: -0.12, dragZ: 1.1,
    size: [0.034 * k * moteScale, 0.06 * k * moteScale], aspect: [1.3, 2.2], rot: 'velocity',
    sizeOver: keys([0, 0.4], [0.14, 1], [0.68, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.58, 0.8], [1, 0]),
    color: ['core', 'gold', 'gold', 'accent'], glow: 0.85,
    close: closeGone,
  });

  // ---- A warm light at the front ropes for hosts that light their scene
  fx.light({
    name: 'glow', dur: pulseDur, color: 'gold', pos: [0.25, 1.5],
    intensity: (u) => 0.5 + 0.45 * (0.5 + 0.5 * Math.cos(TAU * (u - 0.5))),
    radius: 2.1 + 0.8 * k,
    close: closeFade,
  });

  // ---- Sound: a rising charge hum while held, then a soft release sweep when stopped
  fx.sound('charge', { loop: true, volume: 0.45, pitch: 0.82 });
  fx.sound('sweep', { when: 'stop', volume: 0.45, pitch: 0.9 });
}

export default defineEffect({
  id: 'charge.ballista-gold-ropes',
  title: 'Ballista gold pulsing ropes',
  category: 'charge',
  kind: 'cord',
  objects: ['ballista'],
  elemental: true,
  use: 'Place on a ballista holding a charged shot so its taut sinew ropes and drawn string pulse with golden light, and stop it when the shot releases.',
  find: {
    en: ['ballista ropes pulsing gold', 'ballista charge', 'siege engine charging', 'golden torsion ropes', 'taut rope pulse', 'ballista drawn string glow', 'charge a ballista'],
    zh: ['弩炮绳索脉动金光', '弩炮蓄力', '投石机蓄能', '金色绳索脉动', '绞索发光'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.1,
  extentMax: 2.5,
  center: [0, 1.0],
  params: {
    length: { default: 2.1, min: 1.7, max: 2.5, about: 'Length of the timber stock from butt to front.' },
    bow: { default: 1.0, min: 0.75, max: 1.25, about: 'Half span of the bow arms from the stock line, in units.' },
    limbCurl: { default: 0.46, min: 0.18, max: 0.72, about: 'How far the bow tips sweep back toward the butt.' },
    cordWidth: { default: 0.26, min: 0.18, max: 0.34, about: 'Thickness of the braided torsion ropes and the drawn string.' },
    twists: { default: 3.5, min: 2, max: 5.5, about: 'Twist turns of the braid along each torsion drum.' },
    pulses: { default: 2, min: 1, max: 3, about: 'Golden pulses travelling along each rope at once.' },
    pulseLen: { default: 0.28, min: 0.14, max: 0.42, about: 'Length of each golden pulse as a share of the rope.' },
    motes: { default: 14, min: 4, max: 28, about: 'Golden motes shed from the ropes per second.' },
    ringSize: { default: 0.9, min: 0.6, max: 1.25, about: 'Radius of the gold ring and ripple on the ground.' },
  },
  variants: {
    siege: {
      about: 'A heavy long-stock siege ballista with thick slow rope twists, wider limbs and a broad ground ring.',
      colors: ['#ffb347', '#7a3b12', '#ffe9a8'],
      params: { length: 2.45, bow: 1.2, limbCurl: 0.62, cordWidth: 0.32, twists: 4.4, pulses: 2, pulseLen: 0.34, motes: 22, ringSize: 1.15 },
      speed: 0.8,
      pitch: 0.8,
    },
    rapid: {
      about: 'A compact light ballista snapping three quick pulses along slim ropes with a busy shower of motes.',
      params: { length: 1.78, bow: 0.82, limbCurl: 0.26, cordWidth: 0.18, twists: 2.6, pulses: 3, pulseLen: 0.15, motes: 26, ringSize: 0.68 },
      speed: 1.35,
      pitch: 1.25,
    },
    spectral: {
      about: 'A cold ghost-blue charge with tight twisting cords and three pale pulses racing to the nock.',
      colors: ['#63d6ff', '#1c3f9c', '#e9fbff'],
      params: { twists: 4.8, pulses: 3, pulseLen: 0.24, motes: 24, ringSize: 1.05, bow: 1.1 },
      pitch: 1.2,
    },
    overload: {
      about: 'An overcharged furnace-red ballista with huge limbs, blazing wide pulses and a full mote storm.',
      colors: ['#ff6a3d', '#7a1029', '#ffe35a'],
      params: { length: 2.3, bow: 1.25, limbCurl: 0.70, cordWidth: 0.34, twists: 5.2, pulses: 3, pulseLen: 0.42, motes: 28, ringSize: 1.25 },
      speed: 1.15,
      intensity: 1.15,
      pitch: 0.9,
    },
    quiet: {
      about: 'A muted scout ballista with one slow dim pulse and no soft glow, for a stealthy ambush.',
      colors: ['#7da05e', '#31452a', '#dcecc2'],
      params: { pulses: 1, pulseLen: 0.22, motes: 4, twists: 3.0 },
      parts: { glow: { off: true } },
      speed: 0.85,
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
