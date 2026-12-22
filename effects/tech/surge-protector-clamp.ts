import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { surgePinprickGlow, surgeStripBody, surgeWallHum } from '../../shapes/tech-surge-protector-clamp.ts';

type Params =
  | 'glowLevel'
  | 'socketCount'
  | 'stripLength'
  | 'breathRate'
  | 'breathDepth'
  | 'waveLag'
  | 'stripHeight'
  | 'dust';

// Three seconds: a slow, calm idling wall-breath period that is a whole number of drawings in stepped themes
// (45 at 15 fps toon, 36 at 12 fps pixel) and evenly divisible by particle max lives (1 s and 0.75 s).
const PERIOD = 3;
const RELEASE = 0.65;
const UP = Math.PI / 2;

/** Smooth close curve over release: powers down cleanly before the end with no lingering speck on flat themes. */
function closeStrip(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.78));
    return flat && s < 0.16 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const glow = fx.p.glowLevel;
  const sockets = Math.round(fx.p.socketCount);
  const len = fx.p.stripLength;
  const rate = Math.round(fx.p.breathRate);
  const depth = fx.p.breathDepth;
  const lag = fx.p.waveLag;
  const halfH = fx.p.stripHeight;
  const phase = fx.rand.next();
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const shut = closeStrip(flat);
  const ribbonClose = { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // Unified quad centred at [0, 0] across all three shapes so close(), scale and stretch stay aligned,
  // with generous margin so breathing wall halos never clip a quad border even at max parameters.
  const quadW = len + 0.42 * Math.min(glow, 1.9) + 0.56;
  const quadH = halfH * 1.28 + 0.48 * Math.min(glow, 1.9) + 0.66;

  const strip = {
    hx: quadW,
    hy: quadH,
    len,
    halfH,
    sockets,
    glow,
    rate,
    depth,
    lag,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
    phase,
  };

  // ---- 1. Soft breathing wall wash & skirting board hum behind the socket row.
  fx.shape(surgeWallHum, {
    name: 'wallHum',
    pos: [0, 0, -0.22],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.85,
    p: { ...strip, width: 0.055 * Math.sqrt(chunk) },
    close: { size: shut, p: { width: ramp(1, 0, ease.out) } },
  });

  // ---- 2. Surge protector strip chassis, rocker clamp block, and 2..8 3-prong wall sockets.
  // Flush upright housing slices give the strip real depth proud of the wall glow from side angles.
  for (const [zOff, bodyGlow] of [[-0.18, 0], [-0.12, 0], [-0.06, 0], [0, 0.14]] as const) {
    fx.shape(surgeStripBody, {
      name: 'stripBody',
      pos: [0, 0, zOff],
      facing: 'upright',
      size: [quadW, quadH],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: bodyGlow,
      p: { ...strip, width: 0.08 * Math.sqrt(chunk) },
      close: { size: shut },
    });
  }

  // ---- 3. Luminous power-bus trace running along the lower skirting lip from the clamp block across the sockets.
  const traceWidth = (0.048 + 0.022 * Math.min(glow, 1.8)) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'clampTrace',
    path: (s) => {
      const x = -len * 0.84 + s * (len * 1.72);
      const y = -halfH * 0.96;
      return [x, y, 0.03];
    },
    width: (u) => {
      const wave = calm ? 0.8 : 0.5 - 0.5 * Math.cos(TAU * (rate * u + phase));
      const br = 1 - 0.72 * depth + 0.72 * depth * wave;
      return traceWidth * (0.45 + 0.55 * br);
    },
    taper: (s) => Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : (u) => {
      const wave = calm ? 0.8 : 0.5 - 0.5 * Math.cos(TAU * (rate * u + phase));
      return 0.35 + 0.58 * (1 - 0.65 * depth + 0.65 * depth * wave);
    },
    glow: 0.9,
    segments: 18,
    close: ribbonClose,
  });

  // ---- 4. Row of steady ground-hole indicator pinpricks & clamp status LED breathing slowly together.
  fx.shape(surgePinprickGlow, {
    name: 'pinprickGlow',
    pos: [0, 0, 0.06],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.96,
    p: { ...strip, width: 0.062 * Math.sqrt(chunk) },
    close: { size: shut },
  });

  // ---- 5. Fine room dust motes drifting softly upward in the strip's slow-breathing wall glow.
  const moteRate = fx.p.dust * 0.62 * fx.intensity;
  const moteSize = pix ? keys([0, 0.35], [0.16, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.16, 1], [0.78, 0.85], [1, 0.15]);
  const moteAlpha = pix ? undefined : fade(0.14, 0.32);
  fx.sprites({
    name: 'idleDust',
    at: 0.16,
    sprite: 'mote',
    rate: moteRate,
    life: [0.6, 1],
    from: { shape: 'line', from: [-len * 0.78, -halfH * 0.4], to: [len * 0.82, -halfH * 0.4] },
    dir: UP,
    spread: 0.42,
    speed: calm ? [0.05, 0.12] : [0.14, 0.32],
    gravity: calm ? -0.35 : -1.05,
    drag: 1.55,
    wobble: calm ? undefined : { amp: 0.08, freq: 1.2 },
    size: [0.048, 0.088],
    sizeOver: moteSize,
    alphaOver: moteAlpha,
    color: ['core', 'accent', 'primary'],
    glow: 0.88,
    depthOffset: (p) => 0.08 + p.r[3] * (0.42 + 0.35 * p.u),
    close: shrinkOut,
  });

  // ---- 6. Faint clamp-block static specks drifting gently down toward the skirting board.
  const speckRate = fx.p.dust * 0.38 * fx.intensity;
  fx.sprites({
    name: 'clampSpecks',
    at: 0.16,
    sprite: 'shard',
    rate: speckRate,
    life: [0.45, 0.75],
    from: { shape: 'line', from: [-len * 0.82, -halfH * 0.1], to: [len * 0.72, -halfH * 0.1] },
    dir: UP,
    spread: 1.15,
    speed: calm ? [0.08, 0.18] : [0.22, 0.5],
    gravity: calm ? 0.75 : 1.9,
    drag: 1.25,
    size: [0.044, 0.075],
    aspect: [1.1, 1.7],
    sizeOver: pix ? keys([0, 0.4], [0.15, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.15, 1], [1, 0.25]),
    alphaOver: pix ? undefined : fade(0.1, 0.32),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.65,
    depthOffset: (p) => 0.08 + p.r[3] * (0.34 + 0.28 * p.u),
    close: shrinkOut,
  });

  // ---- 7. Ambient wall-glow light breathing slowly along the skirting board.
  fx.light({
    name: 'stripLight',
    pos: [0, -halfH * 0.25],
    color: 'accent',
    intensity: (u) => {
      const wave = calm ? 0.78 : 0.5 - 0.5 * Math.cos(TAU * (rate * u + phase));
      const br = 1 - 0.75 * depth + 0.75 * depth * wave;
      return br * Math.min(1.6, 0.45 + 0.55 * glow);
    },
    radius: len * 2.1 + 1.2,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- Stop settle: tiny brief static discharge off the clamp switch as the strip switches off.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'idleDust',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(2, Math.round(fx.p.dust * 0.3 * k)),
      emit: 0.1,
      life: [0.16, 0.24],
      from: { shape: 'point', at: [-len * 0.8, -halfH * 0.2] },
      dir: UP,
      spread: 0.6,
      speed: [0.22, 0.48],
      gravity: -1.0,
      drag: 1.5,
      size: [0.048, 0.082],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'accent'],
      glow: 0.85,
      depthOffset: (p) => 0.08 + p.r[3] * 0.32,
    });
  }

  // ---- Quiet mains-hum audio and soft rocker click on power-down.
  fx.feel({ at: 0.08, shake: 0.025, zoom: 0.01 });
  fx.sound('portal', { loop: true, volume: 0.14, pitch: 0.72 });
  fx.sound('pop', { when: 'stop', volume: 0.34, pitch: 0.82 });
}

export default defineEffect({
  id: 'tech.surge-protector-clamp',
  title: 'Surge Protector Clamp',
  category: 'tech',
  kind: 'lamprow',
  objects: ['stripBody'],
  source: 'surge-protector-clamp/socket-row-idle-glow',
  use: 'A strip of wall sockets sits along a dim skirting board while tiny indicator pinpricks near each ground hole breathe slowly together. Place it along a wall, console edge or server rack and stop it to click the strip off.',
  find: {
    en: [
      'surge protector',
      'power strip',
      'wall sockets',
      'socket row',
      'idle glow',
      'standby led',
      'indicator pinprick',
      'ground hole',
      'skirting board',
    ],
    zh: ['浪涌保护器', '排插', '插座指示灯', '待机呼吸灯', '墙壁插座', '接地微光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 3.1,
  // At stripLength 3.0 and glowLevel 1.9, quadW reaches 4.36 units horizontally; quadH stays under 2.6.
  extentMax: 4.5,
  elemental: true,
  params: {
    glowLevel: {
      default: 1,
      min: 0.3,
      max: 1.9,
      about: 'Brightness and halo reach of the breathing ground-hole indicator pinpricks and wall wash.',
    },
    socketCount: {
      default: 6,
      min: 2,
      max: 8,
      about: 'Number of wall sockets arranged along the surge protector strip; rounded to a whole number.',
    },
    stripLength: {
      default: 2.05,
      min: 1.15,
      max: 3,
      about: 'Half-length of the surge protector strip and skirting trim in units.',
    },
    breathRate: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Slow idling breath cycles per 3 s loop; rounded to a whole number so the loop has no jump.',
    },
    breathDepth: {
      default: 0.78,
      min: 0.2,
      max: 1,
      about: 'How deeply the indicator pinpricks dim and brighten on each idle breath.',
    },
    waveLag: {
      default: 0.16,
      min: 0,
      max: 0.75,
      about: 'Subtle phase ripple along the row of sockets; 0 makes every pinprick breathe in exact unison.',
    },
    stripHeight: {
      default: 0.56,
      min: 0.38,
      max: 0.78,
      about: 'Half-height of the surge protector strip faceplate and skirting board band, in units.',
    },
    dust: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Backlit room dust motes and faint clamp specks drifting near the strip per second; 0 for none.',
    },
  },
  variants: {
    standbyGreen: {
      about: 'Classic dim-room surge protector: six sockets with calm emerald ground-hole pinpricks breathing slowly in unison.',
      colors: ['#56b888', '#1d332c', '#38ff7a'],
      speed: 0.75,
      params: { socketCount: 6, glowLevel: 1.15, waveLag: 0, breathDepth: 0.8 },
    },
    faultWarning: {
      about: 'A tripped clamp warning: rapid pulsing crimson-amber indicator row with strong halo flare and lively static specks.',
      colors: ['#ff5247', '#4a181c', '#ffb838'],
      glow: 1.3,
      params: { breathRate: 3, glowLevel: 1.65, breathDepth: 0.95, dust: 28 },
    },
    serverRack: {
      about: 'A wide eight-socket rack power distribution strip glowing cool cyan with a steady rolling wave across every outlet.',
      colors: ['#3ec8ff', '#162d47', '#8cf6ff'],
      params: { socketCount: 8, stripLength: 2.85, waveLag: 0.65, breathRate: 2 },
    },
    indicatorWave: {
      about: 'A cool blue wave of light travels across a row of indicators.',
      colors: ['#257bff', '#132650', '#55eaff'],
      params: {
        socketCount: 8, stripLength: 2.6, stripHeight: 0.38, waveLag: 0.75,
        breathRate: 2, breathDepth: 1, glowLevel: 1.5, dust: 0,
      },
      parts: {
        wallHum: { colors: ['#193363', '#24539a', '#162750'] },
        stripBody: { off: true },
        clampTrace: { off: true },
        stripLight: { off: true },
      },
    },
    nightDesk: {
      about: 'Dim bedroom skirting strip: hushed low-glow warm amber pinpricks, shallow breath, and no clamp specks.',
      colors: ['#c49a6c', '#2b2220', '#ffd88a'],
      speed: 0.6,
      params: { glowLevel: 0.45, breathDepth: 0.35, dust: 5 },
      parts: { clampSpecks: { off: true } },
    },
    wallPulse: {
      about: 'A faint blue glow slowly brightens and dims across the base of a wall.',
      colors: ['#526e9c', '#293854', '#749eca'],
      glow: 1,
      params: { stripLength: 2.5, stripHeight: 0.38, glowLevel: 1.85, breathDepth: 1, waveLag: 0, dust: 0 },
      parts: {
        wallHum: { colors: ['#67b8f5', '#182941', '#243755'] },
        stripBody: { off: true },
        clampTrace: { off: true },
        pinprickGlow: { off: true },
      },
    },
    wallDuplex: {
      about: 'A compact two-socket wall duplex outlet for tight corners with a taller faceplate and no drifting dust.',
      params: { socketCount: 2, stripLength: 1.2, stripHeight: 0.68, dust: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
