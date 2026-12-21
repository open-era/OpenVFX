import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { tempArrow, tempMarks, tempPlate, tempScale } from '../../shapes/ui-temperature-arrow.ts';

type Params = 'armLength' | 'maxTilt' | 'cycles' | 'ticks' | 'margin' | 'arrowWidth' | 'headSize' | 'sparks';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel)
// and a multiple of the 0.5 s longest particle life, so the stream closes with no seam.
const PERIOD = 2;
const OPEN = 0.22;
const RELEASE = 0.45;
const DEG = Math.PI / 180;
// Share of the square shape quad the backing plate fills; the rest gives the soft halo room.
const PLATE_FILL = 0.9;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Shared builder for full and reduced-motion plays; `calm` keeps a gentler tilt without the opening overshoot. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const solid = flat ? 1 : 0;

  const arm = fx.p.armLength;
  const span = fx.p.maxTilt * DEG;
  const cyc = Math.max(1, Math.round(fx.p.cycles));
  const thickness = fx.p.arrowWidth;
  const headLen = fx.p.headSize;
  const headHalf = headLen * 0.46;
  const shaftHalf = thickness * 0.5;
  const wArc = thickness * 0.95;
  const tailLen = arm * 0.26;
  const tailHalf = thickness * 0.42;
  const hubR = 0.15;
  const Rs = arm + 0.15;
  const tickLen = 0.18;
  const tickW = 0.055;
  const knobR = 0.105;
  const pad = fx.p.margin;
  const tickCount = Math.max(2, Math.round(fx.p.ticks));

  // Lay the dial out in effect units, pivot-relative, then place the pivot so the plate is centred on the origin.
  const x0l = -(tailLen + 0.12);
  const rOuter = Rs + wArc * 0.5 + 0.06 + tickLen;
  const x1l = rOuter + 0.06;
  const y1l = Math.max(rOuter * Math.sin(span), Rs * Math.sin(span) + knobR) + 0.03;
  const halfW = (x1l - x0l) * 0.5 + pad;
  const halfH = y1l + pad;
  const quad = Math.max(halfW, halfH) / PLATE_FILL;
  const pivX = -(x0l + x1l) * 0.5;
  const pivY = 0;
  const ux = pivX / quad;
  const uy = pivY / quad;

  // Shape parameters, all in the shared quad's uv units.
  const pPlate: Record<string, number> = {
    rx: halfW / quad, ry: halfH / quad, corner: 0.2 / quad, trim: 0.03 / quad, solid,
  };
  const pScale: Record<string, number> = {
    pivx: ux, pivy: uy, arcr: Rs / quad, arcw: wArc / quad, span, ticks: tickCount,
    ticklen: tickLen / quad, tickw: tickW / quad, knobr: knobR / quad, solid,
  };
  const pMarks: Record<string, number> = {
    pivx: ux, pivy: uy, arcr: Rs / quad, arcw: wArc / quad, span, ticks: tickCount,
    ticklen: tickLen / quad, tickw: tickW / quad, knobr: knobR / quad, solid,
  };
  const pArrow: Record<string, number> = {
    pivx: ux, pivy: uy, len: arm / quad, headlen: headLen / quad, headhalf: headHalf / quad,
    shafthalf: shaftHalf / quad, taillen: tailLen / quad, tailhalf: tailHalf / quad, hubr: hubR / quad, solid,
  };

  // Live temperature from input('temperature', 99) in -1 (cold) to 1 (hot); without live input the arrow
  // tilts between hot and cold `cyc` times per loop, dwelling briefly at each end.
  const phase = fx.rand.range(0, TAU);
  const tempAt = (u: number): number => {
    const live = fx.input('temperature', 99);
    if (Math.abs(live) <= 2) return clamp(live, -1, 1);
    const w = Math.sin(u * TAU * cyc + phase);
    const dwell = Math.tanh(1.7 * w) / Math.tanh(1.7);
    return calm ? dwell * 0.7 : dwell;
  };
  const openTemp = tempAt(0);
  const openAt = (u: number): number => openTemp * ease.outCubic(clamp01(u));
  const tiltAt = (u: number): number => tempAt(u) * span;
  const openTilt = (u: number): number => openAt(u) * span;

  const arrowHot: Role = fx.recoloured('arrow', true) ? 'accent' : 'core';
  const grow = (u: number): number => (calm ? 0.82 + 0.18 * ease.outCubic(u) : 0.6 + 0.4 * ease.outCubic(u));
  const closeShape = { size: keys([0, 1], [0.16, 1.04], [0.56, 0]) };
  const closePart = { size: keys([0, 1], [0.12, 1], [0.78, 0]) };

  // ---- Opening (0..OPEN): the gauge and its arrow unfold from level, then hand over to the standing layers.
  fx.shape(tempPlate, {
    name: 'plate', loop: false, dur: OPEN, size: (u) => quad * grow(u),
    color: 'secondary', color2: 'accent', color3: 'primary', glow: soft ? 0.18 : 0, p: pPlate,
  });
  fx.shape(tempScale, {
    name: 'scale', loop: false, dur: OPEN, size: (u) => quad * grow(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.5 : 0.08,
    p: { ...pScale, temp: openAt },
  });
  fx.shape(tempMarks, {
    name: 'scale', loop: false, dur: OPEN, size: (u) => quad * grow(u),
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.3 : 0.1,
    p: { ...pMarks, temp: openAt },
  });
  fx.shape(tempArrow, {
    name: 'arrow', loop: false, dur: OPEN, size: (u) => quad * grow(u),
    color: 'primary', color2: 'accent', color3: arrowHot, glow: soft ? 0.55 : 0.12,
    p: { ...pArrow, tilt: openTilt, temp: openAt },
  });

  // ---- Standing (at: OPEN): the readout tracks the live temperature or the sample up-down swing.
  fx.shape(tempPlate, {
    name: 'plate', at: OPEN, size: quad,
    color: 'secondary', color2: 'accent', color3: 'primary', glow: soft ? 0.18 : 0, p: pPlate,
    close: closeShape,
  });
  fx.shape(tempScale, {
    name: 'scale', at: OPEN, size: quad,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.5 : 0.08,
    p: { ...pScale, temp: tempAt }, close: closeShape,
  });
  fx.shape(tempMarks, {
    name: 'scale', at: OPEN, size: quad,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.3 : 0.1,
    p: { ...pMarks, temp: tempAt }, close: closeShape,
  });
  fx.shape(tempArrow, {
    name: 'arrow', at: OPEN, size: quad,
    color: 'primary', color2: 'accent', color3: arrowHot, glow: soft ? 0.55 : 0.12,
    p: { ...pArrow, tilt: tiltAt, temp: tempAt }, close: closeShape,
  });

  // ---- Hot end: embers rise off the hot knob with real buoyancy (negative gravity, so gravity: 0 stops them).
  const hotX = pivX + Rs * Math.cos(span);
  const hotY = pivY + Rs * Math.sin(span);
  const coldY = pivY - Rs * Math.sin(span);
  fx.field({
    name: 'embers', at: OPEN, sprite: 'spark', rate: fx.p.sparks * fx.intensity, life: [0.3, 0.5],
    from3d: { shape: 'box', at: [hotX, hotY, 0], w: 0.2, h: 0.18, d: 0.28 },
    dir: Math.PI * 0.5, spread: 0.9, tilt: 0.24, speed: [0.12, 0.44],
    gravity: -1.35, drag: 1.5, dragZ: 1.2,
    size: [0.06, 0.105], aspect: [1.3, 2.0],
    sizeOver: keys([0, 0.45], [0.16, 1], [0.75, 0.82], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0.25,
    flow: { strength: 0.26, scale: 0.55, scroll: 0.7 },
    close: closePart,
  });

  // ---- Cold end: frost motes settle down off the cold knob under real gravity and drift from the arc.
  fx.field({
    name: 'frost', at: OPEN, sprite: 'mote', rate: fx.p.sparks * 0.9 * fx.intensity, life: [0.3, 0.5],
    from3d: { shape: 'box', at: [hotX, coldY, 0], w: 0.22, h: 0.18, d: 0.3 },
    dir: -Math.PI * 0.5, spread: 1.0, tilt: 0.28, speed: [0.1, 0.34],
    gravity: 1.45, drag: 1.4, dragZ: 1.1,
    size: [0.06, 0.105], aspect: [0.9, 1.15],
    sizeOver: keys([0, 0.45], [0.16, 1], [0.78, 0.8], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.6 : 0.18,
    flow: { strength: 0.2, scale: 0.6, scroll: -0.5 },
    close: closePart,
  });

  // Soft point light at the dial centre that brightens as the reading reaches either end.
  fx.light({
    name: 'arrow', at: OPEN, color: 'accent', radius: quad * 2.3, pos: [0, 0.2],
    intensity: (u) => (0.28 + 0.42 * Math.abs(tempAt(u))) * (calm ? 0.8 : 1),
    close: { alpha: keys([0, 1], [0.3, 0]) },
  });

  fx.sound('sparkle', { volume: 0.32, pitch: 1.25 });
  fx.sound('pop', { when: 'stop', volume: 0.5, pitch: 0.95 });
  if (!calm) fx.feel({ zoom: 0.006 });
}

export default defineEffect({
  id: 'ui.temperature-arrow',
  title: 'Tilting temperature arrow',
  category: 'ui',
  use: 'Place on a HUD to show temperature: the arrow tilts up when hot and down when cold, and input temperature from -1 (cold) to 1 (hot) for live readings.',
  find: {
    en: ['temperature arrow tilting up down', 'tilting temperature gauge', 'hot cold arrow indicator', 'temperature up down arrow', 'thermometer tilt arrow', 'climate readout arrow'],
    zh: ['温度箭头', '冷热箭头指示', '温度升降箭头', '温度表倾斜箭头', '冷热刻度指针'],
  },
  events: ['debuff.burn', 'debuff.freeze'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.97,
  extentMax: 2.95,
  elemental: true,
  kind: 'hud',
  objects: [],
  params: {
    armLength: { default: 1.35, min: 1.05, max: 1.75, about: 'Length of the arrow from its pivot hub to the tip, in units.' },
    maxTilt: { default: 52, min: 34, max: 70, about: 'Largest tilt of the arrow up (hot) and down (cold), in degrees.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Hot-to-cold swings the arrow makes each loop when no live temperature is set.' },
    ticks: { default: 5, min: 2, max: 9, about: 'Scale tick marks spread along the hot-cold arc.' },
    margin: { default: 0.3, min: 0.18, max: 0.5, about: 'Backing plate padding around the dial, in units.' },
    arrowWidth: { default: 0.16, min: 0.11, max: 0.22, about: 'Thickness of the arrow shaft and scale band, in units.' },
    headSize: { default: 0.36, min: 0.25, max: 0.48, about: 'Length of the arrowhead, in units.' },
    sparks: { default: 16, min: 5, max: 28, about: 'Embers and frost motes emitted per second at the hot and cold ends.' },
  },
  variants: {
    fever: {
      about: 'A fast red-hot gauge that swings twice per loop with a thick arrow and plenty of rising embers.',
      colors: ['#ff5a2e', '#a01f16', '#ffd166'],
      params: { maxTilt: 64, cycles: 2, sparks: 22, arrowWidth: 0.19, headSize: 0.44 },
    },
    frost: {
      about: 'A pale icy-blue gauge with a shallow slow tilt and dense drifting frost motes.',
      colors: ['#8fe9ff', '#2f62c4', '#eaffff'],
      params: { maxTilt: 36, arrowWidth: 0.13, headSize: 0.32, sparks: 20, margin: 0.27 },
      speed: 0.75,
    },
    mini: {
      about: 'A small compact dial with few ticks and no particles for a corner HUD slot.',
      scale: 0.62,
      params: { armLength: 1.15, ticks: 3, sparks: 6, margin: 0.2, arrowWidth: 0.11, headSize: 0.26 },
      parts: { embers: { off: true }, frost: { off: true } },
    },
    wideSwing: {
      about: 'A broad gold gauge with a long arm, nine ticks and a wide plate for a large weather panel.',
      colors: ['#ffd23f', '#b45309', '#fff3b0'],
      params: { armLength: 1.7, maxTilt: 68, ticks: 9, margin: 0.46, arrowWidth: 0.21, headSize: 0.46, sparks: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
