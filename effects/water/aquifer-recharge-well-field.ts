import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { rechargePourStream, rechargeStandpipe } from '../../shapes/water-aquifer-recharge-well-field.ts';

type Params =
  | 'pipeFlow'
  | 'dripCount'
  | 'pipeHeight'
  | 'soakSpread'
  | 'flowCycles'
  | 'dripRibbons'
  | 'splashGlow'
  | 'greenEdge';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps), so the sustained loop wraps cleanly.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.55;

/** Closing collapse over the release: shrinks cleanly to zero well before the release ends (zero flat-theme ghosts). */
function closeWell(flat: boolean, endAt = 0.62): (e: number) => number {
  return (e) => {
    if (e >= endAt) return 0;
    const v = 1 - ease.in(clamp01(e / endAt));
    return flat && v < 0.24 ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` reduces pulse speed and removes camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.pipeHeight;
  const flow = fx.p.pipeFlow;
  const dripRate = fx.p.dripCount;
  const soak = fx.p.soakSpread;
  const cycles = calm ? 1 : Math.round(fx.p.flowCycles);
  const ribGain = fx.p.dripRibbons;
  const splashGlow = fx.p.splashGlow;
  const green = fx.p.greenEdge;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Standpipe concrete pad rests near y = 0 while rain barrel, curved hose, and pour stream rise cleanly upward.
  const quadW = H * 1.18;
  const quadH = H * 1.14;
  const pos: Vec2 = [0, 0.64 * quadH];
  const pipeWorldX = 0.18 * quadW;
  const openScale = (u: number): number => 0.38 + 0.62 * ease.outBack(clamp01(u));
  const openAlpha = flat ? 1 : fade(0.22, 0);
  const shut = closeWell(flat, 0.62);
  const closeRib = closeWell(flat, 0.4);
  const closeRibAlpha = keys([0, 1], [0.4, 1], [0.44, 0]);

  // ---- 1. Tall steel recharge standpipe, arched rain-barrel hose, sliding wet rings, and soaking foot pad.
  const pipeP = { flow, cycles, soak, green, solid: flat ? 1 : 0 };
  fx.shape(rechargeStandpipe, {
    name: 'standpipe',
    loop: false,
    dur: OPEN,
    pos,
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.05,
    alpha: openAlpha,
    p: pipeP,
  });
  fx.shape(rechargeStandpipe, {
    name: 'standpipe',
    at: OPEN,
    pos,
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.05,
    p: pipeP,
    close: { size: shut },
  });

  // ---- 2. Clear parabolic pour stream from the rain-barrel hose into the standpipe mouth + ground soak ripples.
  const pourP = { flow, cycles, soak, glow: splashGlow, solid: flat ? 1 : 0 };
  fx.shape(rechargePourStream, {
    name: 'pourStream',
    loop: false,
    dur: OPEN,
    pos,
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.72 : 0.06,
    alpha: openAlpha,
    p: pourP,
  });
  fx.shape(rechargePourStream, {
    name: 'pourStream',
    at: OPEN,
    pos,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.72 : 0.06,
    p: pourP,
    close: { size: shut },
  });
  fx.light({
    name: 'pourStream',
    at: OPEN,
    pos: [pipeWorldX, pos[1] + 0.4 * quadH],
    color: 'primary',
    intensity: (u) => (0.52 + 0.28 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2 * cycles))) * (0.6 + 0.4 * splashGlow) * k,
    radius: H * 2.3,
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- 3. Thin glistening drip-trickle ribbons sliding down the outside of the steel standpipe into the grass pad.
  if (ribGain > 0) {
    const ribBaseW = (0.04 + 0.026 * ribGain) * Math.sqrt(H) * (flat ? Math.sqrt(chunk) * 0.85 : 1);
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const path = (s: number, u: number): Vec2 => {
        const y = pos[1] + lerp(0.37, -0.58, s) * quadH;
        const wiggle = Math.sin(s * 9.0 + u * (calm ? 0 : 6.283 * cycles) + i * 2.5) * 0.016 * quadW;
        const flareOut = s > 0.78 ? ((s - 0.78) / 0.22) * 0.1 * quadW : 0;
        const x = pipeWorldX + side * (0.145 * quadW + flareOut) + wiggle;
        return [x, y];
      };
      fx.ribbon({
        name: 'dripRings',
        at: OPEN,
        path,
        head: (u) => {
          const ph = (u * cycles + 0.25 * i) % 1;
          return ease.outCubic(clamp01(ph / 0.48));
        },
        tail: (u) => {
          const ph = (u * cycles + 0.25 * i) % 1;
          return ease.in(clamp01((ph - 0.36) / 0.54));
        },
        width: (u) => {
          const ph = (u * cycles + 0.25 * i) % 1;
          const env = ph < 0.9 ? Math.sin(clamp01(ph / 0.9) * Math.PI) : 0;
          return flat && env < 0.22 ? 0 : ribBaseW * env;
        },
        taper: (s) => Math.sin(Math.min(1, s) * Math.PI) ** 0.7,
        color: i === 0 ? ['primary', 'core', 'accent'] : ['accent', 'core', 'secondary'],
        alpha: flat ? 1 : 0.82,
        glow: soft ? 0.88 : 0.08,
        segments: 18,
        close: { size: closeRib, alpha: closeRibAlpha },
      });
    }
  }

  // ---- 4. Exterior rim drips falling down the standpipe under real gravity + cool splash mist lifting off the mouth.
  // Max life 0.5 / 1.0 divides PERIOD (2 s) cleanly so both sustained streams loop seamlessly.
  if (dripRate > 0) {
    const rate = dripRate * fx.intensity;
    const pScale = Math.sqrt(H / 1.5) * (pix ? 0.8 : 1);
    const sizeCurve = pix ? keys([0, 0.45], [0.18, 1], [0.76, 0.78], [1, 0]) : keys([0, 0.22], [0.2, 1], [0.78, 0.78], [1, 0]);
    const alphaCurve = pix ? undefined : fade(0.1, 0.32);
    const shrinkOut = { size: keys([0, 1], [0.3, 0]) };
    const topRimY = pos[1] + 0.38 * quadH;

    fx.sprites({
      name: 'drips',
      sprite: 'spark',
      rate: rate * 0.65,
      life: [0.35, 0.5],
      from: { shape: 'box', w: 0.36 * quadW, h: 0.08 * quadH, at: [pipeWorldX, topRimY] },
      dir: -Math.PI * 0.5,
      spread: 0.52,
      speed: [0.25 * H * flow, 0.65 * H * flow],
      gravity: 2.35,
      drag: 0.65,
      rot: 'velocity',
      size: [0.044 * pScale, 0.075 * pScale],
      aspect: [1.6, 2.8],
      sizeOver: sizeCurve,
      alphaOver: alphaCurve,
      color: ['core', 'primary', 'accent'],
      glow: 0.92,
      close: shrinkOut,
    });

    fx.sprites({
      name: 'drips',
      sprite: 'mote',
      rate: rate * 0.35,
      life: [0.45, 1],
      from: { shape: 'box', w: 0.34 * quadW, h: 0.1 * quadH, at: [pipeWorldX, topRimY + 0.06 * quadH] },
      dir: Math.PI * 0.5,
      spread: 1.0,
      speed: [0.16 * H, 0.42 * H],
      gravity: -1.15,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.06, freq: 2.0 },
      size: [0.056 * pScale, 0.098 * pScale],
      sizeOver: sizeCurve,
      alphaOver: alphaCurve,
      color: ['primary', 'core', 'secondary'],
      glow: 0.85,
      close: shrinkOut,
    });

    // Final shutoff water burst when flow stops, finishing cleanly inside RELEASE.
    fx.sprites({
      name: 'drips',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(2, Math.round(dripRate * 0.42 * k)),
      emit: 0.04,
      life: [0.18, 0.32],
      from: { shape: 'box', w: 0.38 * quadW, h: 0.12 * quadH, at: [pipeWorldX, topRimY] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.32 * H, 0.75 * H],
      gravity: 2.4,
      drag: 1.6,
      size: [0.054 * pScale, 0.09 * pScale],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.75, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.3),
      color: ['core', 'primary', 'accent'],
      glow: 0.85,
    });
  }

  // ---- Audio & subtle steady water-recharge feel
  fx.sound('rain', { loop: true, pitch: 1.05, volume: 0.38 });
  fx.sound('heal', { at: 0.04, pitch: 0.95, volume: 0.3 });
  fx.sound('sweep', { when: 'stop', pitch: 0.9, volume: 0.35 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.02, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'water.aquifer-recharge-well-field',
  title: 'Aquifer Recharge Well Field',
  category: 'water',
  kind: 'drops',
  objects: ['standpipe'],
  source: 'aquifer-recharge-well-field/standpipe-rain-barrel-fill',
  use: 'A tall steel recharge standpipe takes a steady clear stream from a rain-barrel hose while rings of drips slide down its casing and soak into a reviving grassy pad at its foot.',
  find: {
    en: ['recharge standpipe', 'aquifer well', 'rain barrel fill', 'groundwater recharge', 'water pipe', 'soak pad', 'wellhead', 'ecological restoration'],
    zh: ['回灌竖管', '含水层补水井', '雨水桶注水', '地下水修复', '渗水井口', '生态恢复'],
  },
  events: ['buff.regen', 'weather.rain'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.15,
  // Standpipe concrete soak pad rests near (0, 0) while the barrel, hose arch, and mist rise upward.
  center: [-0.08, 0.92],
  // At pipeHeight 2.1, dripCount 46, pipeFlow 1.8: rising mist and hose arch reach ~3.5 from center.
  extentMax: 3.8,
  elemental: true,
  params: {
    pipeFlow: { default: 1, min: 0.3, max: 1.8, about: 'Thickness and vigour of the clear rain-barrel stream pouring into the standpipe mouth.' },
    dripCount: { default: 20, min: 0, max: 46, about: 'Water drips cascading down the exterior of the standpipe and fine splash mist per second; 0 for none.' },
    pipeHeight: { default: 1.55, min: 0.9, max: 2.1, about: 'Overall height scale of the steel recharge standpipe, rain-barrel hose, and soak pad, in units.' },
    soakSpread: { default: 1, min: 0.35, max: 1.8, about: 'Width of the soaking groundwater pad and expanding absorption ripples around the pipe foot.' },
    flowCycles: { default: 2, min: 1, max: 4, about: 'Water slug and exterior drip-ring pulses travelling down the pipe per 2 s loop; rounded to a whole number.' },
    dripRibbons: { default: 1, min: 0, max: 1.8, about: 'Thickness of the thin glistening trickle ribbons running down both flanks of the pipe; 0 for none.' },
    splashGlow: { default: 1, min: 0.25, max: 1.8, about: 'Brightness of the top splash crown and sunlit wet sheen along the recharge stream.' },
    greenEdge: { default: 1, min: 0.2, max: 1.8, about: 'Height and prominence of the reviving field grass shoots sprouting around the soaked foot pad.' },
  },
  variants: {
    rainBarrelFill: {
      about: 'Clear sky-blue rainwater pouring from a brass hose into a steel field standpipe with fresh green sprouts.',
      colors: ['#38bdf8', '#64748b', '#4ade80', '#f0f9ff'],
      params: { pipeFlow: 1.2, dripCount: 24, greenEdge: 1.35, soakSpread: 1.25 },
    },
    stormDiversion: {
      about: 'Heavy storm runoff gushing briskly into the wellhead with rapid pulses, thick side trickles, and wide ripples.',
      colors: ['#0ea5e9', '#334155', '#22d3ee', '#e0f2fe'],
      speed: 1.3,
      params: { pipeFlow: 1.75, flowCycles: 4, dripCount: 42, dripRibbons: 1.7, soakSpread: 1.7 },
    },
    dawnRecharge: {
      about: 'Slow misty-mint morning aquifer soak over pale steel with tall lush reeds and soft gentle droplets.',
      colors: ['#5eead4', '#475569', '#86efac', '#ecfeff'],
      speed: 0.72,
      params: { flowCycles: 1, greenEdge: 1.75, splashGlow: 1.45, dripCount: 14 },
    },
    mineralSpring: {
      about: 'Warm copper-and-amber mineral-rich recharge flowing over dark iron with golden wet sheen and lively splash.',
      colors: ['#f59e0b', '#57534e', '#fde047', '#fffbeb'],
      params: { pipeFlow: 1.35, splashGlow: 1.7, dripCount: 30, soakSpread: 1.4 },
    },
    dryTrickle: {
      about: 'A compact, low-flow dry-season standpipe with a thin stream, small soak ring, no side ribbons, and quiet audio.',
      params: { pipeHeight: 0.95, pipeFlow: 0.45, soakSpread: 0.45, dripRibbons: 0, dripCount: 6 },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
