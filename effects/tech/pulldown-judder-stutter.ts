import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { scannerGate, sprocketStrip, sprocketWheel } from '../../shapes/tech-pulldown-judder-stutter.ts';

type Params = 'stripSize' | 'sprocketPitch' | 'pullSpeed' | 'judder' | 'combDepth' | 'gateWidth' | 'ticks' | 'lint';

// Two seconds: 30 frames in toon (15 fps) and 24 in pixel (12 fps), so every stepped loop wraps cleanly.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Solid shrink-shut curve over the release: tiny nudge then collapses cleanly to zero well before the release ends. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
    const v = 1.04 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.64)));
    if (flat && v < 0.24) return 0;
    return v > 0 ? v : 0;
  };
}

/**
 * 3:2 pulldown cadence curve over one normalised cycle c in [0, 1]:
 * advances 2 full film frames across 5 beats (3-beat hold on frame A, quick tug, 2-beat hold on frame B, quick tug).
 */
function cadenceScroll(c: number, judder: number): number {
  let stepped: number;
  if (c < 0.44) {
    stepped = 0;
  } else if (c < 0.58) {
    stepped = ease.inOut((c - 0.44) / 0.14);
  } else if (c < 0.86) {
    stepped = 1;
  } else {
    stepped = 1 + ease.inOut((c - 0.86) / 0.14);
  }
  return 2 * c * (1 - judder) + stepped * judder;
}

/** 0..1 hold indicator over one 3:2 cadence cycle: peaks gently while a frame is held twice. */
function cadenceHold(c: number): number {
  if (c < 0.44) return 0.65 + 0.35 * Math.sin((c / 0.44) * Math.PI);
  if (c < 0.58) return 0.12;
  if (c < 0.86) return 0.45 + 0.3 * Math.sin(((c - 0.58) / 0.28) * Math.PI);
  return 0.12;
}

/** Builds both normal and reduced-motion versions from one shared choreography. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stripSize: S, sprocketPitch, pullSpeed, judder: pullJudder, combDepth: comb, gateWidth: gateW, ticks, lint } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const pitch = Math.round(sprocketPitch);
  const cycles = calm ? 1 : Math.max(1, Math.round(pullSpeed));
  const judder = calm ? 0.15 : pullJudder;
  const bay = S * k;
  const axisY = 0.9 * bay;
  const lintDepth = fx.rand.range(0.6, 0.85) * bay;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const shut = closeShut(flat);

  // Seamless 3:2 pulldown scroll: advances exact integer frames (2 * cycles) over PERIOD so u=0 and u=1 match.
  const scrollAt = (u: number): number => {
    const t = u * cycles;
    const whole = Math.floor(t);
    const frac = t - whole;
    return whole * 2 + cadenceScroll(frac, judder);
  };
  const holdAt = (u: number): number => {
    if (calm) return 0.65;
    const t = u * cycles;
    return cadenceHold(t - Math.floor(t));
  };

  // ---- 1. Soft xenon transfer-bay backlight behind the film strip (shares the `filmStrip` part name).
  if (soft) {
    fx.shape(glow, {
      name: 'filmStrip', at: 0, pos: [0, axisY, -0.26 * bay], facing: 'upright', size: [S * 1.1 * k, S * 1.3 * k],
      color: 'secondary', color2: 'primary', glow: 0.72,
      alpha: (u) => 0.32 + 0.16 * holdAt(u),
      p: { power: 1.75 },
      close: { size: shut, alpha: keys([0, 1], [0.72, 0]) },
    });
  }

  // ---- 2. Fine illuminated gate dust & lint motes drifting gently behind/around the transfer bay.
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const lintSize = pix ? keys([0, 0.45], [0.18, 1], [0.74, 0.78], [1, 0]) : keys([0, 0.28], [0.18, 1], [0.8, 0.85], [1, 0.2]);
  fx.sprites({
    name: 'lint', sprite: 'mote', rate: lint * fx.intensity, life: [0.5, 1.0],
    depthOffset: p => (p.r[3] - 0.5) * lintDepth - 0.12 * bay,
    from: { shape: 'ring', r: 0.92 * S, at: [0, axisY] }, dir: UP, spread: 1.1,
    speed: [0.25 * S, 0.65 * S], drag: 0.6, gravity: -0.95 * S, wobble: { amp: calm ? 0.02 : 0.09, freq: 1.0 },
    size: [0.042, 0.075], sizeOver: lintSize, alphaOver: flat ? undefined : fade(0.14, 0.34),
    color: ['accent', 'secondary', 'core'], glow: soft ? 0.85 : 0.12, close: shrinkOut,
  });

  // ---- 3. Twin rotating toothed sprocket wheels beside the film strip, turning in lockstep with the 3:2 ticks.
  const wheelR = 0.42 * S * k;
  const wheelOffsets: readonly (readonly [number, number, number])[] = [
    [-0.78 * S, 0.38 * S, 1],
    [0.78 * S, -0.38 * S, -1],
  ];
  // The tooth shoulders follow the same eight lobes as the painted face.
  const teeth: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    for (const delta of [-0.19, -0.105, 0.105, 0.19]) {
      const a = i * TAU / 8 + delta;
      const r = Math.abs(delta) < 0.15 ? 0.78 : 0.64;
      teeth.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  for (const [wx, wy, dir] of wheelOffsets) {
    const turn = (u: number) => dir * scrollAt(u) * (TAU / 4);
    const wheelClose = { size: keys([0, 1], [0.58, 0]) };
    fx.mesh({
      name: 'wheels', at: OPEN, pos: [wx, 0, axisY + wy], size: wheelR,
      geometry: { kind: 'extrude', outline: teeth, depth: 0.46 }, tilt: u => -turn(u),
      color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none', close: wheelClose,
    });
    fx.shape(sprocketWheel, {
      name: 'wheels', loop: false, dur: OPEN, pos: [wx, axisY + wy, wheelR * 0.24], facing: 'upright',
      size: (u) => wheelR * (0.25 + 0.75 * ease.outBack(u)),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.25 : 0,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { radius: 0.78, teeth: 8, rot: 0 },
    });
    fx.shape(sprocketWheel, {
      name: 'wheels', at: OPEN, pos: [wx, axisY + wy, wheelR * 0.24], facing: 'upright', size: wheelR,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.25 : 0,
      p: { radius: 0.78, teeth: 8, rot: turn },
      close: wheelClose,
    });
  }

  // ---- 4. Perforated 35mm film strip advancing through the transfer bay in 3:2 pulldown rhythm.
  const stripParams = { width: 0.62, height: 0.84, pitch, comb };
  fx.shape(sprocketStrip, {
    name: 'filmStrip', loop: false, dur: OPEN, pos: [0, axisY, 0.11 * bay], facing: 'upright',
    size: (u) => S * k * (0.3 + 0.7 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.26 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...stripParams, scroll: 0, hold: 0.65 },
  });
  fx.shape(sprocketStrip, {
    name: 'filmStrip', at: OPEN, pos: [0, axisY, 0.11 * bay], facing: 'upright', size: S * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.26 : 0,
    p: { ...stripParams, scroll: scrollAt, hold: holdAt },
    close: { size: shut },
  });

  // ---- 5. Optical telecine scanner gate corner brackets locking onto the centre film aperture.
  const gateThick = (flat ? 0.06 * Math.min(chunk, 1.35) : 0.038) * gateW;
  const gateScale = S * 1.14 * k;
  fx.shape(scannerGate, {
    name: 'gate', loop: false, dur: OPEN, pos: [0, axisY, 0.31 * bay], facing: 'upright',
    size: (u) => gateScale * (1.14 - 0.14 * ease.outCubic(u)),
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.88 : 0.12,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.35))) : 0),
    p: { width: 0.76, height: 0.48, thick: gateThick, pulse: 0.8 },
  });
  fx.shape(scannerGate, {
    name: 'gate', at: OPEN, pos: [0, axisY, 0.31 * bay], facing: 'upright', size: gateScale,
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.88 : 0.12,
    p: { width: 0.76, height: 0.48, thick: gateThick, pulse: holdAt },
    close: { size: shut },
  });

  // ---- 6. Horizontal optical telecine scan bar sweeping gently across the held frame.
  const scanHalfW = 0.76 * S * k;
  const scanRibbonClose = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) };
  fx.ribbon({
    name: 'scanner', at: OPEN,
    path: (s, u) => {
      const y = calm ? 0 : Math.sin(u * cycles * TAU) * 0.38 * S;
      return [(s * 2 - 1) * scanHalfW, axisY + y, 0.24 * bay];
    },
    width: (u) => (0.08 * gateW * Math.max(0.75, S) * k) * (0.72 + 0.28 * holdAt(u)),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'], alpha: flat ? 1 : (u) => 0.72 + 0.28 * holdAt(u),
    glow: soft ? 0.92 : 0.15, segments: 12,
    close: scanRibbonClose,
  });

  // ---- 7. Sprocket pulldown tick sparks: tiny sparks snapping off the sprocket teeth and falling with gravity.
  fx.sprites({
    name: 'ticks', sprite: 'spark', rate: ticks * fx.intensity, life: [0.22, 0.5],
    depthOffset: p => (p.r[3] - 0.5) * 0.5 * bay + 0.08 * bay,
    from: { shape: 'box', w: 1.5 * S, h: 0.9 * S, at: [0, axisY] }, speed: [0.9 * S, 1.9 * S], drag: 2.2, gravity: 7.5,
    size: [0.05, 0.088], aspect: [2.0, 3.6],
    sizeOver: pix ? keys([0, 0.6], [0.18, 1], [0.74, 0.72], [1, 0]) : keys([0, 0.48], [0.18, 1], [1, 0.2]),
    alphaOver: flat ? undefined : fade(0.06, 0.32),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.92 : 0.15, close: shrinkOut,
  });

  // ---- Light & transfer-bay sounds (motor hum, sprocket engagement click, spin-down whoosh).
  fx.light({
    name: 'light', color: 'primary', pos: [0, 0],
    intensity: (u) => 0.65 + 0.35 * holdAt(u),
    radius: 3.1 * S,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  fx.sound('charge', { loop: true, volume: 0.36, pitch: 0.86 });
  fx.sound('pop', { at: 0, volume: 0.42, pitch: 1.35 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45, pitch: 0.9 });
}

export default defineEffect({
  id: 'tech.pulldown-judder-stutter',
  title: 'Pulldown Judder Stutter',
  category: 'tech',
  use: 'A telecine film strip threads past rotating sprocket wheels and an optical scanner gate in a rhythmic 3:2 pulldown cadence; place over a machine, monitor or time-stuttered target until the loop ends.',
  find: {
    en: ['pulldown', 'judder', 'stutter', 'telecine', 'sprocket', 'film strip', '3:2 cadence', 'interlace', 'scanner gate', 'cinema projector'],
    zh: ['下拉抖动', '胶片齿孔', '胶转磁', '3:2节拍', '扫描框', '放映卡顿'],
  },
  events: ['debuff.slow', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.1,
  center: [0, 1.0],
  // At stripSize 1.85, wheels + lint + sparks reach about 3.4 units from center.
  extentMax: 3.5,
  elemental: true,
  source: 'pulldown-judder-stutter/telecine-sprocket-ladder',
  params: {
    stripSize: { default: 1.15, min: 0.65, max: 1.85, about: 'Half-height of the telecine film strip and optical gate in units.' },
    sprocketPitch: { default: 4, min: 2, max: 6, about: 'Number of sprocket perforations per film frame along each rail; rounded to a whole number.' },
    pullSpeed: {
      default: 2, min: 1, max: 3,
      about: 'Number of 3:2 pulldown cadence cycles per 2 s loop; rounded to a whole number so the loop has no jump.',
    },
    judder: {
      default: 0.85, min: 0.1, max: 1.0,
      about: 'How sharply the strip pauses on each held frame before tugging forward: 0.1 is nearly smooth, 1 is crisp 3:2 stutter.',
    },
    combDepth: { default: 0.75, min: 0.15, max: 1.5, about: 'Strength of the interlaced field comb shimmer inside the scanned frame window.' },
    gateWidth: { default: 1.0, min: 0.45, max: 1.8, about: 'Thickness of the optical scanner gate brackets and horizontal scan beam.' },
    ticks: { default: 12, min: 0, max: 32, about: 'Crisp pulldown tick sparks snapping off the sprocket teeth per second; 0 for none.' },
    lint: { default: 12, min: 0, max: 32, about: 'Fine illuminated film-gate dust and lint motes drifting through the beam per second; 0 for none.' },
  },
  variants: {
    telecineAmber: {
      about: 'A warm xenon-lamp 35mm transfer bay in amber and sepia with crisp 3:2 holds and drifting gate dust.',
      colors: ['#f2c879', '#6e4522', '#ff8c3a', '#fff6dc'],
      params: { sprocketPitch: 4, judder: 0.92, combDepth: 1.0, lint: 18 },
    },
    broadcastCrt: {
      about: 'A bright phosphor-cyan interlaced video transfer with dense field combs, faster cadence and vivid tick sparks.',
      colors: ['#45e6ff', '#1c4f9c', '#ff4fd8', '#e8ffff'],
      params: { pullSpeed: 3, combDepth: 1.45, gateWidth: 1.35, ticks: 26 },
    },
    silentReel: {
      about: 'A slow vintage archive reel with wide two-hole sprocket pitch, gentle dust and no scanner bar or tick sparks.',
      colors: ['#e8dfc8', '#5e5343', '#d9a441', '#ffffff'],
      speed: 0.72,
      params: { sprocketPitch: 2, pullSpeed: 1, judder: 0.6, ticks: 0, lint: 22 },
      parts: { scanner: { off: true } },
    },
    bayOverdrive: {
      about: 'A large high-speed transfer deck running wide and brisk with fine perforations, bold brackets and rapid sprocket clicks.',
      params: { stripSize: 1.6, sprocketPitch: 6, pullSpeed: 3, gateWidth: 1.65, ticks: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
