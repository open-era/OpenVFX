import { clamp01, defineEffect, fall } from '../../core/index.ts';
import { floorSpill, relayClicks, screenBezel, tubeEmber, tubeRaster } from '../../shapes/screen-dimming-clicks.ts';

const duration = 2.4;

const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Rounded-rectangle outline in local units, counterclockwise, for the extruded monitor housing. */
function roundedOutline(hw: number, bottom: number, top: number, r: number, seg = 4): [number, number][] {
  const rr = Math.max(0.01, Math.min(r, hw * 0.96, (top - bottom) * 0.46));
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - rr, top - rr, 0],
    [-(hw - rr), top - rr, Math.PI / 2],
    [-(hw - rr), bottom + rr, Math.PI],
    [hw - rr, bottom + rr, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i += 1) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

export default defineEffect({
  id: 'tech.screen-dimming-clicks',
  title: 'Screen dimming with fading clicks',
  category: 'tech',
  use: 'Centre on a monitor on its stand as it shuts down: the raster dims to an ember while a run of relay clicks softens and fades out.',
  find: {
    en: ['screen dimming with fading clicks', 'monitor shutting down clicks', 'display dimming to ember clicks', 'crt power off relay clicks', 'fading screen click sequence'],
    zh: ['屏幕变暗伴随渐弱咔哒声', '显示器关机咔哒', '屏幕熄灭余烬', '断电点击声渐弱'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration,
  center: [0, 0.98],
  extent: 1.8,
  extentMax: 2.4,
  kind: 'glow',
  objects: ['monitor'],
  params: {
    width: { default: 1.12, min: 0.86, max: 1.34, about: 'Half width of the monitor housing in world units.' },
    aspect: { default: 0.66, min: 0.48, max: 0.78, about: 'Height of the glass relative to its width.' },
    curve: { default: 0.13, min: 0.06, max: 0.21, about: 'Rounding of the housing corners and the glass opening.' },
    rows: { default: 14, min: 6, max: 24, about: 'Number of horizontal scanlines across the raster.' },
    cooling: { default: 0.62, min: 0.36, max: 0.82, about: 'Fraction of the play before the white raster loses its charge.' },
    persistence: { default: 0.46, min: 0.2, max: 0.8, about: 'Brightness of the remaining ember after the raster fades.' },
    focus: { default: 0.48, min: 0.28, max: 0.76, about: 'Width of the last warm ember patch relative to the glass.' },
    clickCount: { default: 6, min: 3, max: 7, about: 'How many relay clicks fire while the screen dims.' },
    clickSpan: { default: 0.58, min: 0.32, max: 0.68, about: 'Fraction of the play between the first and the last click.' },
    clickFade: { default: 0.66, min: 0.3, max: 0.85, about: 'How much fainter and slower each click is than the one before.' },
    clickSize: { default: 0.6, min: 0.32, max: 0.82, about: 'Largest snap ring of a click relative to the glass width.' },
    sparks: { default: 5, min: 2, max: 9, about: 'Sparks thrown from the relay on each click.' },
  },
  variants: {
    amberTube: {
      about: 'An old amber tube that cools slowly to a dim orange ember with soft relay clicks.',
      colors: ['#ffb347', '#c25a1e', '#ffd88a', '#fff3d6'],
      params: { persistence: 0.62, focus: 0.58, cooling: 0.56, clickFade: 0.72 },
    },
    quickRelay: {
      about: 'A brisk switch-off: four abrupt clicks cut the screen to a small ember in under two seconds.',
      params: { clickCount: 4, clickSpan: 0.42, clickFade: 0.82, cooling: 0.44, persistence: 0.3 },
      speed: 1.28,
    },
    terminal: {
      about: 'A wide green terminal with sparse scanlines and a long run of dying clicks.',
      colors: ['#92ff9e', '#12734a', '#45d895', '#faffee'],
      params: { width: 1.3, aspect: 0.5, rows: 8, clickCount: 7, clickSpan: 0.66, cooling: 0.68, focus: 0.6 },
    },
    bareGlass: {
      about: 'The dimming raster, ember and clicks alone, for a monitor housing the game already draws.',
      parts: { monitor: { off: true } },
      params: { focus: 0.34, persistence: 0.78, clickCount: 5, clickSpan: 0.5, cooling: 0.5 },
    },
    longFade: {
      about: 'A slow lingering shutdown where seven very faint clicks trail off into darkness.',
      params: { cooling: 0.8, persistence: 0.26, focus: 0.36, clickCount: 7, clickSpan: 0.68, clickFade: 0.85, clickSize: 0.5 },
      speed: 0.76,
    },
  },
  build(fx) {
    const { width, aspect, curve, rows, cooling, persistence, focus, clickCount, clickSpan, clickFade, clickSize, sparks } =
      fx.p as Record<'width' | 'aspect' | 'curve' | 'rows' | 'cooling' | 'persistence' | 'focus' | 'clickCount' | 'clickSpan' | 'clickFade' | 'clickSize' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const W = width * k;
    const gw = W * 0.86;
    const gh = gw * aspect;
    const gy = gh / W;
    const zbU = 0.6;
    const chinU = 0.175;
    const topU = 0.085;
    const depthU = 0.44;
    const hgU = zbU + chinU + gy;
    const hg = hgU * W;
    const zFront = depthU * 0.5 * W;
    const bezelUp = (topU - chinU) / 2;
    const bezelHalfH = gy + (topU + chinU) / 2;

    // Seed: scanline phase, where the last ember clings on the tube, and a hair of jitter on the click times.
    const phase = fx.rand.next();
    const drift = fx.rand.range(-0.06, 0.06);
    const timeJit = fx.rand.range(-0.012, 0.012);

    const n = Math.max(1, Math.round(clickCount));
    const firstT = duration * 0.055 + timeJit;
    const spanT = clickSpan * duration;
    const denom = Math.max(1, n - 1);
    const times = Array.from({ length: n }, (_, i) => firstT + (i / denom) * spanT);
    const amps = Array.from({ length: n }, (_, i) => 1 - clickFade * (i / denom));

    const snapLife = 0.15;
    const snap = (u: number): number => {
      const t = u * duration;
      let s = 0;
      for (let i = 0; i < n; i += 1) {
        const d = t - times[i]!;
        if (d >= 0 && d < snapLife) s += amps[i]! * 0.95 * Math.pow(1 - d / snapLife, 2.2);
      }
      return Math.min(1, s);
    };
    const heat = (u: number): number => Math.pow(1 - clamp01((u - 0.04) / cooling), 1.18);
    const dusk = Math.min(0.88, 0.04 + cooling);
    const emberEnv = (u: number): number => smooth((u - (dusk - 0.05)) / 0.15) * (1 - smooth((u - 0.87) / 0.115));
    const shut = (u: number): number => 1 - smooth((u - 0.9) / 0.095);
    const lightLevel = (u: number): number => clamp01(0.78 * Math.pow(heat(u), 0.9) + 0.55 * snap(u) + 0.4 * persistence * emberEnv(u));
    const lampLevel = (u: number): number => clamp01(0.06 + 0.94 * heat(u) + 0.8 * snap(u));

    // The monitor stands on the floor at the origin, built in 3D: extruded housing, extruded neck and a turned pedestal.
    const housingOutline = roundedOutline(1, -(gy + chinU), gy + topU, curve, 4);
    fx.mesh({
      name: 'monitor', dur: duration, pos: (u): [number, number, number] => [0, 0, hg * shut(u)], size: (u) => W * shut(u),
      geometry: { kind: 'extrude', outline: housingOutline, depth: depthU, bevel: 0.028 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'monitor', dur: duration, pos: (u): [number, number, number] => [0, 0, 0.405 * W * shut(u)], size: (u) => W * shut(u),
      geometry: { kind: 'extrude', outline: [[-0.17, -0.345], [0.17, -0.345], [0.125, 0.345], [-0.125, 0.345]], depth: 0.22, bevel: 0.018 },
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.2, fallback: 'none',
    });
    fx.mesh({
      name: 'monitor', dur: duration, size: (u) => W * shut(u),
      geometry: { kind: 'lathe', profile: [[0.46, 0], [0.5, 0.02], [0.48, 0.062], [0.34, 0.084], [0, 0.09]], segments: 18 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.06, fallback: 'none',
    });

    // Pool of screen light on the floor in front of the monitor, hot against the pedestal.
    fx.shape(floorSpill, {
      name: 'spill', space: 'ground', dur: duration,
      pos: [0, -0.16 * W, 0],
      size: [u => 1.22 * W * shut(u), u => 0.52 * W * shut(u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.5,
      p: { level: u => shut(u) * clamp01(0.14 + 0.86 * lightLevel(u)) },
    });

    // Tube face on the glass, the remaining ember inside it, and the click pulses drawn across it.
    const glassZ = zFront + 0.002 * W;
    const quad = 1.1;
    fx.shape(tubeRaster, {
      name: 'screen', dur: duration, facing: 'upright',
      pos: (u): [number, number, number] => [0, hg * shut(u), glassZ * shut(u)],
      size: [u => gw * quad * shut(u), u => gh * quad * shut(u)],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.55,
      p: { heat: u => heat(u), rows: Math.round(rows), phase, aspect, round: curve / 0.86, focus, snap: u => snap(u), ext: quad },
    });
    fx.shape(tubeEmber, {
      name: 'ember', dur: duration, facing: 'upright',
      pos: (u): [number, number, number] => [drift * gw * shut(u), hg * shut(u), (glassZ + 0.0026 * W) * shut(u)],
      size: (u) => gw * focus * 1.15 * shut(u),
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.7,
      p: { heat: u => clamp01(0.32 + 0.55 * snap(u) + 0.3 * heat(u)), spread: u => clamp01(persistence * emberEnv(u)) },
    });
    fx.shape(relayClicks, {
      name: 'clicks', dur: duration, facing: 'upright',
      pos: (u): [number, number, number] => [0, hg * shut(u), (glassZ + 0.005 * W) * shut(u)],
      size: [u => gw * quad * shut(u), u => gh * quad * shut(u)],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.85,
      p: { count: n, first: firstT / duration, span: spanT / duration, life: 0.26 / duration, fade: clickFade, size: clickSize, aspect, round: curve / 0.86, ext: quad },
    });

    // Front bezel face on the housing: rounded frame, recessed glass, vent slots and the power lamp.
    const bezelQuad = 1.06;
    fx.shape(screenBezel, {
      name: 'monitor', dur: duration, facing: 'upright',
      pos: (u): [number, number, number] => [0, (hg + bezelUp * W) * shut(u), (zFront + 0.008 * W) * shut(u)],
      size: [u => W * bezelQuad * shut(u), u => bezelHalfH * W * bezelQuad * shut(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
      p: { hh: bezelHalfH, gy, round: curve, lamp: u => lampLevel(u) * shut(u), ext: bezelQuad },
    });

    // A relay click at the lamp on the chin: sparks in space, one click sound, smaller and softer each time.
    const relayX = 0.6 * W;
    const relayY = 0.6875 * W;
    const relayZ = zFront + 0.014 * W;
    const perClick = Math.max(1, Math.round(sparks));
    for (let i = 0; i < n; i += 1) {
      const amp = amps[i]!;
      const fs = 0.55 + 0.45 * amp;
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: times[i]!, dur: 0.32,
        count: perClick * fx.intensity,
        life: [0.15, 0.3],
        from: { shape: 'point', at: [relayX, relayY] },
        flight: { from3d: { shape: 'sphere', at: [relayX, relayY, relayZ], r: 0.018 * k }, tilt: 0.45, dragZ: 1.4 },
        dir: 0.9, spread: 1.8,
        speed: [0.45 * k * fs, 1.9 * k * fs],
        gravity: 2.6, drag: 1.4,
        size: [0.05 * k * fs, 0.1 * k * fs],
        aspect: [1.8, 3.4],
        sizeOver: fall(0.3),
        alpha: 0.9 * amp,
        alphaOver: fall(0.25),
        color: ['core', 'primary', 'accent'],
        glow: 0.85,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.18 * k,
      });
      fx.sound('click', { at: times[i]!, volume: 0.1 + 0.55 * amp, pitch: 0.7 + 0.45 * amp });
    }
    fx.light({
      name: 'screen', color: 'primary', radius: 3.4 * k,
      pos: [0, hg, zFront + 0.3 * W],
      intensity: u => 2.0 * lightLevel(u),
    });
  },
});
