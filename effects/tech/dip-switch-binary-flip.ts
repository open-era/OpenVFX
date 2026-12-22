import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { dipGlint, dipHousing, dipLamps, dipRockers } from '../../shapes/tech-dip-switch-binary-flip.ts';

type Params = 'blockWidth' | 'switches' | 'rockerGloss' | 'slotDepth' | 'bevelWidth' | 'sweepSpeed' | 'lampGlow' | 'sparks';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.26;
const RELEASE = 0.55;

/** Closing size curve over the release (0 at stop, 1 at end): clicks up slightly then collapses cleanly to zero. */
function closeBlock(flat: boolean): (e: number) => number {
  return (e) => {
    if (e >= 0.72) return 0;
    const v = e < 0.1
      ? 1 + 0.05 * ease.out(e / 0.1)
      : 1.05 * (1 - ease.in(clamp01((e - 0.1) / 0.62)));
    return flat && v < 0.24 ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` holds the lamp sweep still and drops camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    blockWidth: W, switches: switchesP, rockerGloss: gloss, slotDepth, bevelWidth: bevel,
    sweepSpeed, lampGlow, sparks: sparksP,
  } = fx.p as Record<Params, number>;
  const switches = Math.round(switchesP);
  // Whole sweeps per 2 s period so every looping rocker flip, lamp state, and glint wink wraps seamlessly.
  const sweep = calm ? 0 : Math.round(sweepSpeed);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const quadW = W * 1.18;
  const quadH = W * 0.88;
  // Lift the block so its lower pin legs stand cleanly on the floor plane (y = 0) in 3D hosts.
  const lift = 0.7 * quadH;
  const openScale = (u: number): number => 0.35 + 0.65 * ease.outBack(clamp01(u));
  const openAlpha = flat ? 1 : fade(0.2, 0);
  const shut = closeBlock(flat);

  // Extruded chamfered plastic body behind the detailed front face gives the switch block real 3D depth.
  const hx = 0.825 * quadW;
  const hy = 0.405 * quadH;
  const cy = -0.14 * quadH;
  const ch = 0.04 * quadH;
  const housingOutline: readonly Vec2[] = [
    [-hx + ch, cy - hy], [hx - ch, cy - hy], [hx, cy - hy + ch], [hx, cy + hy - ch],
    [hx - ch, cy + hy], [-hx + ch, cy + hy], [-hx, cy + hy - ch], [-hx, cy - hy + ch],
  ];
  const housingBody = { kind: 'extrude', outline: housingOutline, depth: 0.22 * W, bevel: 0.022 * W } as const;
  const meshPos = [0, 0, lift] as const;
  const facePos = [0, lift, 0.115 * W] as const;
  const rockerPos = [0, lift, 0.155 * W] as const;
  const lampPos = [0, lift, 0.12 * W] as const;
  const glintPos = [0, lift, 0.185 * W] as const;
  const ringPos = [0, lift, 0.16 * W] as const;

  // ---- 1. Moulded plastic DIP switch housing with bevelled rim, recessed slots, and metallic pin header legs.
  fx.mesh({
    name: 'housing',
    geometry: housingBody,
    pos: meshPos,
    loop: false,
    dur: OPEN,
    size: openScale,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: flat ? 0 : 0.18,
    alpha: openAlpha,
    fallback: 'none',
  });
  fx.mesh({
    name: 'housing',
    geometry: housingBody,
    pos: meshPos,
    at: OPEN,
    size: 1,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: flat ? 0 : 0.18,
    fallback: 'none',
    close: { size: shut },
  });
  const houseP = { switches, bevel, slotDepth, phase, solid: flat ? 1 : 0 };
  fx.shape(dipHousing, {
    name: 'housing',
    loop: false,
    dur: OPEN,
    pos: facePos,
    facing: 'upright',
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    alpha: openAlpha,
    p: { ...houseP, sweep: 0 },
  });
  fx.shape(dipHousing, {
    name: 'housing',
    at: OPEN,
    pos: facePos,
    facing: 'upright',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    p: { ...houseP, sweep },
    close: { size: shut },
  });

  // ---- 2. Row of glossy DIP rockers flipping into binary states and catching the sliding top-edge lamp wink.
  const rockP = { switches, gloss, slotDepth, phase, solid: flat ? 1 : 0 };
  fx.shape(dipRockers, {
    name: 'rockers',
    loop: false,
    dur: OPEN,
    pos: rockerPos,
    facing: 'upright',
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.55 : 0.08,
    alpha: openAlpha,
    p: { ...rockP, sweep: 0 },
  });
  fx.shape(dipRockers, {
    name: 'rockers',
    at: OPEN,
    pos: rockerPos,
    facing: 'upright',
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.55 : 0.08,
    p: { ...rockP, sweep },
    close: { size: shut },
  });

  // ---- 3. Row of binary readout indicator lamps directly above the switches, locked 1-to-1 with each rocker.
  const lampP = { switches, glow: lampGlow, phase, solid: flat ? 1 : 0 };
  fx.shape(dipLamps, {
    name: 'lamps',
    loop: false,
    dur: OPEN,
    pos: lampPos,
    facing: 'upright',
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.92 : 0.12,
    alpha: openAlpha,
    p: { ...lampP, sweep: 0 },
  });
  fx.shape(dipLamps, {
    name: 'lamps',
    at: OPEN,
    pos: lampPos,
    facing: 'upright',
    size: [quadW, quadH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.92 : 0.12,
    p: { ...lampP, sweep },
    close: { size: shut },
  });
  fx.light({
    name: 'lamps',
    at: OPEN,
    pos: [0, lift + quadH * 0.4],
    color: 'accent',
    intensity: (u) => (0.55 + (calm ? 0 : 0.2 * Math.sin(u * Math.PI * 2))) * (0.5 + 0.5 * lampGlow) * k,
    radius: W * (2.2 + 0.6 * lampGlow),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- 4. Sliding warm desk-lamp specular glint winking along the top edge of the rocker row + stop lock ring.
  fx.shape(dipGlint, {
    name: 'glint',
    at: OPEN,
    pos: glintPos,
    facing: 'upright',
    size: [quadW, quadH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.96 : 0.15,
    p: { gloss, sweep, phase, solid: flat ? 1 : 0 },
    close: { size: shut },
  });
  if (soft) {
    fx.shape(ring, {
      name: 'glint',
      when: 'stop',
      dur: 0.3,
      pos: ringPos,
      facing: 'upright',
      size: [W * 1.15, W * 0.85],
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0.85], [0.3, 0.75], [1, 0]),
      p: { radius: ramp(0.25, 0.86, ease.outCubic), width: ramp(0.11, 0.02, ease.out) },
    });
  } else {
    fx.shape(solidRing, {
      name: 'glint',
      when: 'stop',
      dur: 0.28,
      pos: ringPos,
      facing: 'upright',
      size: [W * 1.1, W * 0.8],
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.25, 0.86, ease.outCubic), width: ramp(0.09 * Math.sqrt(chunk), 0) },
    });
  }

  // ---- 5. Tiny contact snap sparks and desk-lamp motes arcing off the switch row under real gravity.
  // Max life 1.0 divides PERIOD (2 s) cleanly so the continuous stream loops seamlessly.
  const sparkRate = sparksP * fx.intensity;
  const pScale = Math.sqrt(W / 1.55) * (pix ? 0.78 : 1);
  const sparkSizeOver = pix ? keys([0, 0.4], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.25], [0.16, 1], [0.76, 0.75], [1, 0]);
  const sparkAlphaOver = pix ? undefined : fade(0.1, 0.32);
  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    rate: sparkRate * 0.6,
    life: [0.35, 1],
    from: { shape: 'box', w: W * 1.5, h: W * 0.55, at: [0, lift - 0.1 * W] },
    depthOffset: (p) => (p.r[3] - 0.5) * W * 0.45 + 0.14 * W,
    dir: Math.PI * 0.5,
    spread: 1.4,
    speed: [0.65 * W, 1.45 * W],
    gravity: 2.35,
    drag: 1.5,
    rot: 'velocity',
    size: [0.045 * pScale, 0.08 * pScale],
    aspect: [2, 3.6],
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: 1,
    close: shrinkOut,
  });

  fx.sprites({
    name: 'sparks',
    sprite: 'mote',
    rate: sparkRate * 0.4,
    life: [0.45, 1],
    from: { shape: 'box', w: W * 1.6, h: W * 0.8, at: [0, lift + 0.1 * W] },
    depthOffset: (p) => (p.r[3] - 0.5) * W * 0.75 + 0.08 * W,
    speed: [0.15 * W, 0.4 * W],
    gravity: 1.25,
    drag: 1.2,
    wobble: calm ? undefined : { amp: 0.06, freq: 1.3 },
    size: [0.055 * pScale, 0.1 * pScale],
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'primary', 'secondary'],
    glow: 0.9,
    close: shrinkOut,
  });

  // Crisp closing contact snap burst on stop(), finishing cleanly inside RELEASE.
  fx.sprites({
    name: 'sparks',
    when: 'stop',
    sprite: 'spark',
    count: Math.round(sparksP * 0.65 * k),
    emit: 0.03,
    life: [0.16, 0.28],
    from: { shape: 'box', w: W * 1.4, h: W * 0.4, at: [0, lift] },
    depthOffset: (p) => (p.r[3] - 0.5) * W * 0.5 + 0.14 * W,
    dir: Math.PI * 0.5,
    spread: 1.6,
    speed: [1.1 * W, 2.2 * W],
    gravity: 2.4,
    drag: 2.8,
    rot: 'velocity',
    size: [0.05 * pScale, 0.085 * pScale],
    aspect: [2.2, 3.8],
    sizeOver: keys([0, 0.6], [0.2, 1], [0.75, 0.8], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.3),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- Audio & subtle tactile detent click feel
  fx.sound('pop', { at: 0.02, pitch: 1.35, volume: 0.55 });
  fx.sound('charge', { loop: true, pitch: 0.88, volume: 0.3 });
  fx.sound('pop', { when: 'stop', pitch: 1.55, volume: 0.65 });
  fx.sound('sparkle', { when: 'stop', at: 0.04, pitch: 1.25, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: 0.03, shake: 0.025, zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.04, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'tech.dip-switch-binary-flip',
  title: 'DIP Switch Binary Flip',
  category: 'tech',
  objects: ['housing', 'rockers'],
  source: 'dip-switch-binary-flip/octal-dip-rocker-glint',
  use: 'A moulded DIP switch bank flips through binary patterns while a warm desk-lamp glint winks across its rockers and indicator lamps glow above; place on a console, puzzle panel, or tech terminal and stop when locked in.',
  find: {
    en: ['dip switch', 'binary switch', 'rocker switch', 'octal dip', 'binary lamps', 'circuit console', 'hardware toggle', 'switch bank'],
    zh: ['拨码开关', '二进制开关', '指示灯排', '电路开关', '硬件面板', '科技开关'],
  },
  events: ['ui.target', 'objective'],
  timing: 'sustained',
  kind: 'lamprow',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.25,
  center: [0, 0.95],
  // At blockWidth 2.3: housing quad reaches 2.3 * 1.18 = 2.71 and falling contact sparks reach ~3.1.
  extentMax: 3.4,
  elemental: true,
  params: {
    blockWidth: { default: 1.55, min: 0.85, max: 2.3, about: 'Half-width of the DIP switch block in units; 1.55 frames an octal switch bank.' },
    switches: { default: 8, min: 4, max: 8, about: 'Number of rockers and binary readout lamps in the row; rounded to a whole number.' },
    rockerGloss: { default: 1, min: 0.25, max: 2, about: 'Brightness and spread of the desk-lamp glint sliding along the rocker top edges.' },
    slotDepth: { default: 1, min: 0.25, max: 2, about: 'Depth and shadow contrast of the recessed switch slots around each rocker.' },
    bevelWidth: { default: 1, min: 0.35, max: 2, about: 'Width of the moulded chamfer bevel framing the plastic switch block.' },
    sweepSpeed: {
      default: 1, min: -3, max: 3,
      about: 'Glint sweeps and binary toggle cycles per 2 s period; negative sweeps right-to-left, 0 holds still. Rounded to a whole number.',
    },
    lampGlow: { default: 1, min: 0.3, max: 2, about: 'Brightness and halo reach of the binary readout lamps above the switch row.' },
    sparks: { default: 14, min: 0, max: 36, about: 'Tiny contact snap sparks and dust motes thrown off flipping rockers per second; 0 for none.' },
  },
  variants: {
    amberBench: {
      about: 'A warm desk-lamp hardware bench with deep slots, bright golden-amber rocker glints and lively contact sparks.',
      colors: ['#f59e0b', '#451a03', '#fde68a', '#fffbeb'],
      params: { rockerGloss: 1.65, slotDepth: 1.55, bevelWidth: 1.3, sparks: 24 },
    },
    pcbEmerald: {
      about: 'A classic emerald circuit-board bank with sharp green LEDs, narrow bevels and rapid binary cycling.',
      colors: ['#10b981', '#064e3b', '#6ee7b7', '#ecfdf5'],
      speed: 1.25,
      params: { switches: 8, sweepSpeed: 2, bevelWidth: 0.55, lampGlow: 1.65 },
    },
    quadBlock: {
      about: 'A compact four-switch DIP jumper block with chunky rockers, broad bevels and minimal sparks.',
      colors: ['#38bdf8', '#1e3a8a', '#bae6fd', '#f0f9ff'],
      params: { blockWidth: 1.05, switches: 4, bevelWidth: 1.75, sparks: 6 },
    },
    crimsonFault: {
      about: 'An urgent crimson-and-orange diagnostic fault bank cycling in reverse with fierce sparks and bright warning lamps.',
      colors: ['#ef4444', '#7f1d1d', '#fb923c', '#fff7ed'],
      speed: 1.35,
      params: { sweepSpeed: -2, lampGlow: 1.85, sparks: 32, rockerGloss: 1.55 },
    },
    carryCascade: {
      about: 'A fast violet eight-lamp binary counter bank whose bright lamps ripple and cascade rapidly from lamp to lamp across the row.',
      colors: ['#a855f7', '#2e1065', '#e9d5ff', '#ffffff'],
      speed: 1.15,
      params: { blockWidth: 1.9, switches: 8, sweepSpeed: 3, lampGlow: 2, rockerGloss: 1.7, sparks: 8 },
    },
    stillInspect: {
      about: 'A quiet, motionless switch bank held steady for inspection with soft lamp light and no sparks.',
      params: { sweepSpeed: 0, sparks: 0, rockerGloss: 0.55, lampGlow: 0.7 },
      volume: 0.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
