import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { deskHoloBeam, deskHoloPad, deskHoloProjection, deskTop } from '../../shapes/desk-hologram-sink.ts';

type Params =
  | 'deskWidth'
  | 'imageSize'
  | 'hover'
  | 'beamSpread'
  | 'scanLines'
  | 'sinkTime'
  | 'flicker'
  | 'motes'
  | 'afterglow';

/** Shared builder for the normal and reduced-motion plays; `calm` slows the hover motion and the flicker. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { deskWidth, imageSize, hover, beamSpread, scanLines, sinkTime, flicker, motes, afterglow } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.28 : 1;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const D = fx.duration;
  const T = (u: number) => u * D;
  const phase = fx.rand.next();
  const bobRate = 4.3 * fx.rand.range(0.9, 1.12);

  // Geometry, in effect units. The card hovers `gap` above the desk and stands on the pad's centre.
  const halfW = deskWidth * 0.5 * k;
  const halfD = halfW * 0.62;
  const panelHalfW = imageSize * k;
  const ph = panelHalfW * 0.74;
  const gap = hover * k;
  const pw = panelHalfW / 0.8;
  const Hq = Math.max(gap + ph, ph / 0.86);
  const Huv = ph / Hq;
  const slideFull = Huv + 0.955;
  const padR = Math.min(0.56 * k, halfD * 0.56);
  const padQuad = padR / 0.86;
  const baseFrac = Math.min(0.94, padR / Math.max(0.2, pw));
  const topFrac = Math.max(baseFrac + 0.06, Math.min(1, beamSpread / Math.max(0.2, imageSize)));
  // The ripples stay on the tabletop: their ellipse is fitted to the desk's own footprint.
  const ringX = Math.min(halfW * 0.86, padR * 3.0);
  const ringY = halfD * 0.86;
  const ringMaxX = ringX / 0.82;
  const ringMaxY = ringY / 0.82;
  const socket = Math.min(0.92, (padR * 1.1) / halfD);

  // Timeline, in effect seconds.
  const OPEN = 0.26;
  const SINK0 = 0.66;
  const sinkT1 = SINK0 + sinkTime;
  const tailT = Math.min(sinkT1 + afterglow + 0.04, D - 0.26);
  const tailDur = Math.max(0.08, Math.min(0.26, D - tailT));
  const openU = (u: number) => ease.outCubic(clamp01(T(u) / OPEN));
  const sinkP = (u: number) => clamp01((T(u) - SINK0) / sinkTime);
  const retract = (u: number) => ease.inOut(sinkP(u));
  const deskEnv = (u: number) => Math.min(ease.outCubic(clamp01(T(u) / 0.1)), 1 - ease.inCubic(clamp01((T(u) - tailT) / tailDur)));
  const beamTop = (Huv + 1) / 2;
  const beamOpen = (u: number) => openU(u) * (1 - retract(u)) * beamTop;
  const bobUV = (u: number) => (0.03 * motion * k / Hq) * Math.sin(T(u) * bobRate + phase * TAU) * clamp01(1 - sinkP(u) * 3);
  const enter = (u: number) => Math.pow(clamp01(sinkP(u) * 2.2), 1.25) * (1 - ease.smooth(clamp01((retract(u) - 0.9) / 0.1)));
  const flare = (u: number) => {
    const t = T(u);
    if (t < SINK0) return 0;
    return ease.smooth(clamp01((t - SINK0) / sinkTime)) * (1 - ease.smooth(clamp01((t - sinkT1) / afterglow)));
  };
  const lightI = (u: number) => {
    const flk = 1 - flicker * 0.18 * (0.5 + 0.5 * Math.sin(T(u) * 17 + phase * 9));
    return deskEnv(u) * openU(u) * (1 - 0.75 * retract(u)) * flk * (0.9 + 0.25 * flare(u));
  };

  // 1. The desk tabletop, lying flat on the floor, with its projector socket.
  fx.shape(deskTop, {
    name: 'desk', dur: fx.duration, space: 'ground', pos: [0, 0],
    size: [u => halfW * deskEnv(u), u => halfD * deskEnv(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: 1,
    p: { grain: 0.55, phase, socket },
  });

  // 2. The projector pad on the desk: turning rings, centre lens and its contact flare as the projection drains in.
  fx.shape(deskHoloPad, {
    name: 'pad', dur: fx.duration, space: 'ground', pos: [0, 0],
    size: [u => padQuad * deskEnv(u), u => padQuad * deskEnv(u)],
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.85 : 0.3,
    p: { radius: 0.86, flare, tint: 0.35, motion, flicker: flicker * motion },
  });

  // 3. The pale fan of projection light from the pad up to the card; its top descends into the pad with the card.
  fx.shape(deskHoloBeam, {
    name: 'beam', dur: fx.duration, pos: [0, Hq], size: [pw, Hq],
    color: 'secondary', color2: 'core', color3: 'accent', glow: soft ? 0.72 : 0.25,
    alpha: u => (T(u) >= sinkT1 - 0.001 ? 0 : soft ? 0.9 : 1),
    p: { base: baseFrac, top: topFrac, open: beamOpen, tint: 0.35, flicker, lines: Math.max(4, Math.round(scanLines * 0.55)), motion },
  });

  // 4. The hovering holographic card: scan lines, wireframe cube and rims. It unfolds upward, hovers, then slides
  //    down through the desk line and is swallowed by the pad.
  fx.shape(deskHoloProjection, {
    name: 'projection', dur: fx.duration, pos: [0, Hq], size: [pw, Hq],
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.9 : 0.35,
    alpha: u => (T(u) >= sinkT1 - 0.001 ? 0 : 1),
    p: {
      lines: Math.max(6, Math.round(scanLines)), tint: 0.38, flicker, motion,
      slide: u => retract(u) * slideFull, half: Huv, unfold: openU, bob: bobUV, hot: retract, enter,
    },
  });

  // 5. Loose data motes: a 3D cloud hovering in the projection volume, then a second cloud that drains down into
  //    the desk as the card sinks. Both are emitted in space (from3d) with real gravity.
  const hoverCount = Math.max(1, Math.round(motes * 0.85 * fx.intensity));
  const drainCount = Math.max(1, Math.round(motes * 1.65 * fx.intensity));
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.02, dur: fx.duration, count: hoverCount, emit: 0.74,
    life: [0.4, 0.76], from3d: { shape: 'box', w: pw * 1.5, h: ph * 1.1, d: 0.85 * k, at: [0, Hq, 0] },
    speed: [0.05 * k, 0.32 * k], gravity: -0.35 * k, drag: 0.7,
    flow: { strength: 0.3 * k, scale: 0.75, scroll: 1.2, z: 0.12 },
    size: [0.034 * k, 0.07 * k], sizeOver: keys([0, 0.2], [0.26, 1], [0.78, 0.82], [1, 0]),
    alphaOver: flat ? 1 : fade(0.14, 0.38),
    color: ['accent', 'primary', 'core'], glow: soft ? 0.92 : 0.35,
  });
  fx.field({
    name: 'motes', sprite: 'mote', at: SINK0 + 0.04, dur: fx.duration, count: drainCount, emit: 0.34,
    life: [0.3, 0.58], from3d: { shape: 'box', w: pw * 1.6, h: ph * 1.2, d: 0.9 * k, at: [0, Hq, 0] },
    speed: [0, 0.22 * k], gravity: 5.4 * k, drag: 1.2,
    size: [0.034 * k, 0.072 * k], sizeOver: keys([0, 0.2], [0.35, 1], [0.78, 0.72], [1, 0]),
    alphaOver: flat ? 1 : fade(0.06, 0.42),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.35,
  });

  // 6. Contact ripples on the desk as the projection's top meets the tabletop.
  fx.shape(ring, {
    name: 'ripple', at: sinkT1 - 0.05, dur: afterglow * 0.85, space: 'ground', pos: [0, 0],
    size: [ringMaxX, ringMaxY], color: 'accent', color2: 'primary', glow: 0.8,
    alpha: keys([0, 1], [0.84, 0.68], [1, 0]),
    p: { radius: ramp(0.24, 0.82, ease.outCubic), width: ramp(0.15, 0.03, ease.outCubic), bloom: 1 },
  });
  fx.shape(ring, {
    name: 'ripple', at: sinkT1 - 0.05 + 0.07, dur: afterglow * 0.72, space: 'ground', pos: [0, 0],
    size: [ringMaxX * 0.78, ringMaxY * 0.78], color: 'primary', color2: 'accent', glow: 0.75,
    alpha: keys([0, 0.8], [0.8, 0.58], [1, 0]),
    p: { radius: ramp(0.28, 0.82, ease.outCubic), width: ramp(0.13, 0.026, ease.outCubic), bloom: 1 },
  });

  // 7. The hologram's light on the desk and nearby surfaces, dimming as it sinks and flaring when it lands.
  fx.light({ name: 'light', pos: [0, Hq * 0.85], color: 'primary', intensity: lightI, radius: Math.max(pw * 2.2, 1.5 * k) });

  fx.sound('charge', { at: 0, volume: 0.3, pitch: 1.3 });
  fx.sound('whoosh', { at: SINK0, volume: 0.34, pitch: 0.82 });
  fx.sound('pop', { at: sinkT1, volume: 0.42, pitch: 0.82 });
  fx.feel({ at: sinkT1, shake: 0.05 });
}

export default defineEffect({
  id: 'tech.desk-hologram-sink',
  title: 'Hologram retracting into a desk',
  category: 'tech',
  use: 'Play over a tabletop as a hovering holographic card retracts down into the desk like a closing projection.',
  find: {
    en: ['hologram sinking into a desk', 'hologram retracting into a tabletop', 'desk projection closing', 'holographic card sliding into the table', 'closing hologram shutter', 'holo display retracting down'],
    zh: ['全息图沉入桌面', '桌面全息投影收回', '全息投影缩回桌内', '桌上全息影像下沉', '关闭的全息投影'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.4,
  center: [0, 0.55],
  extent: 1.95,
  extentMax: 2.6,
  kind: 'lightcast',
  objects: ['desk'],
  elemental: true,
  params: {
    deskWidth: { default: 3.6, min: 3.0, max: 4.6, about: 'Width of the desk tabletop in units.' },
    imageSize: { default: 1.08, min: 0.72, max: 1.36, about: 'Half-width of the hovering holographic card in units.' },
    hover: { default: 0.32, min: 0.16, max: 0.48, about: 'Gap between the desk surface and the bottom of the hovering card in units.' },
    beamSpread: { default: 0.86, min: 0.55, max: 1.25, about: 'Half-width of the projection light fan where it reaches the top of the card in units.' },
    scanLines: { default: 14, min: 6, max: 26, about: 'Number of scan lines across the holographic card; rounded to a whole number.' },
    sinkTime: { default: 0.72, min: 0.5, max: 0.88, about: 'Seconds the card takes to slide down into the tabletop.' },
    flicker: { default: 0.4, min: 0, max: 1, about: 'Strength of the holographic flicker and brief horizontal slips; 0 holds the card steady.' },
    motes: { default: 28, min: 6, max: 64, about: 'Data motes hovering around the card and draining into the desk.' },
    afterglow: { default: 0.45, min: 0.28, max: 0.56, about: 'Seconds the contact ripples on the desk linger after the card has sunk in.' },
  },
  variants: {
    amberAlert: {
      about: 'An urgent amber warning card that flickers briskly and slams down into the desk with dense scan lines and a bright flare.',
      colors: ['#ffb833', '#7a2e1a', '#ffe699', '#fff6dc'],
      speed: 1.12,
      params: { flicker: 0.85, sinkTime: 0.56, motes: 52, scanLines: 20 },
    },
    tacticalMap: {
      about: 'A wide calm emerald command table with a big steady projection card and sparse flicker.',
      colors: ['#38ff9c', '#0e7a5c', '#c4ffe4', '#f2fff9'],
      speed: 0.92,
      params: { deskWidth: 4.5, imageSize: 1.28, hover: 0.36, beamSpread: 1.1, scanLines: 22, flicker: 0.08, motes: 44, sinkTime: 0.84 },
    },
    snapShut: {
      about: 'A small crisp cyan card that snaps out quickly with few motes and a short afterglow.',
      colors: ['#7df9ff', '#134e6a', '#d8ffff', '#ffffff'],
      scale: 0.86,
      speed: 1.3,
      params: { imageSize: 0.76, hover: 0.18, scanLines: 10, sinkTime: 0.52, afterglow: 0.3, motes: 10 },
    },
    slowDrain: {
      about: 'A tall violet projection that sinks slowly, trailing heavy motes and long ripples across the desk.',
      colors: ['#b48cff', '#3b2380', '#ffd9a0', '#fff5e8'],
      speed: 0.82,
      params: { imageSize: 1.26, hover: 0.42, sinkTime: 0.86, afterglow: 0.55, motes: 62, scanLines: 18 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
