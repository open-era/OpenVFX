import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { wetRope, wetRopeSheen } from '../../shapes/wet-rope-sheen.ts';

type Controls = 'length' | 'sag' | 'gauge' | 'turns' | 'band' | 'glints' | 'drops' | 'wet';

const DURATION = 1.7;
const SWEEP_AT = 0.16;
const SWEEP_DUR = 0.98;
const POS0 = -1.12;
const POS1 = 1.12;
// Shader coordinates: rope ends at x = 0.96, quad edge at x = 1 / 0.92.
const VISIBLE = 0.96 * 0.92;
const STATIONS = [-0.74, -0.37, 0, 0.37, 0.74];

function ropeLayout(length: number, sag: number, gauge: number) {
  const halfW = length / VISIBLE;
  const halfH = (0.5425 * sag + 1.25 * gauge) / 0.9;
  const sagN = sag / (0.9216 * halfH);
  const radN = gauge / halfH;
  const curve = (xNorm: number): number => halfH * sagN * (xNorm * xNorm - 0.5);
  const xAt = (xNorm: number): number => xNorm * 0.92 * halfW;
  return { halfW, halfH, sagN, radN, curve, xAt };
}

function split(total: number, parts: number): number[] {
  const counts: number[] = [];
  for (let i = 0; i < parts; i++) counts.push(Math.round(total * (i + 1) / parts) - Math.round(total * i / parts));
  return counts;
}

function make(fx: Fx<Controls>, calm: boolean): void {
  const { length, sag, gauge, turns, band, glints, drops, wet } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const light = fx.look.backdrop === 'light' ? 1 : 0;
  const layout = ropeLayout(length, sag, gauge);
  const twist = Math.round(turns);
  const geometry = { sag: layout.sagN, radius: layout.radN, turns: twist };

  fx.shape(wetRope, {
    name: 'rope', dur: DURATION,
    size: [layout.halfW, layout.halfH],
    alpha: keys([0, 0], [0.08, 1], [0.84, 1], [0.96, 0]),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { ...geometry, wet },
  });

  const pos = calm ? 0 : (u: number): number => POS0 + (POS1 - POS0) * u;
  const gain = calm ? keys([0, 0], [0.16, 1], [0.72, 1], [0.94, 0]) : 1;
  fx.shape(wetRopeSheen, {
    name: 'sheen', at: SWEEP_AT, dur: SWEEP_DUR,
    size: [layout.halfW, layout.halfH],
    color: 'core', color2: 'accent', color3: 'secondary',
    glow: flat ? 0.08 : 0.32,
    p: {
      ...geometry,
      pos, width: calm ? band * 1.5 : band, gain,
      silver: fx.recoloured('sheen') ? 0 : 1,
      light,
    },
  });

  const stations = STATIONS.map((s, i) => {
    const xn = s + fx.rand.range(-0.05, 0.05);
    return {
      x: layout.xAt(xn),
      y: layout.curve(xn),
      t: calm
        ? SWEEP_AT + SWEEP_DUR * (0.2 + 0.58 * (i / (STATIONS.length - 1)))
        : SWEEP_AT + SWEEP_DUR * ((s - POS0) / (POS1 - POS0)),
    };
  });

  const glintCounts = split(Math.max(0, Math.round(glints * fx.intensity)), stations.length);
  const dropCounts = split(Math.max(0, Math.round(drops * fx.intensity)), stations.length);
  stations.forEach((st, i) => {
    const gc = glintCounts[i] as number;
    if (gc > 0) {
      fx.sprites({
        name: 'glints', sprite: 'flare', at: st.t, count: gc, emit: 0.06,
        life: [0.28, 0.45], from: { shape: 'point', at: [st.x, st.y] as const },
        speed: [0.25, 1], gravity: -0.35, drag: 1.5,
        size: [0.1 * k, 0.18 * k], rot: [0, Math.PI * 2], spin: [-4, 4],
        sizeOver: keys([0, 0.7], [0.2, 1], [1, 0.9]),
        alphaOver: keys([0, 0.05], [0.35, 1], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.95,
      });
    }
    const dc = dropCounts[i] as number;
    if (dc > 0) {
      fx.sprites({
        name: 'droplets', sprite: 'mote', at: st.t + 0.02, count: dc, emit: 0.06,
        life: [0.3, 0.42], from: { shape: 'point', at: [st.x, st.y - gauge * 0.55] as const },
        speed: [0.2, 0.7], drag: 0.6, gravity: 4.6,
        size: [0.08 * k, 0.125 * k], aspect: [1.2, 2.0], rot: 'velocity',
        sizeOver: keys([0, 0.8], [0.2, 1], [1, 0.85]),
        alphaOver: keys([0, 0.05], [0.25, 1], [0.8, 0.75], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: flat ? 0.1 : 0.6,
      });
    }
  });

  fx.sound('sweep', { at: SWEEP_AT + 0.05, volume: 0.2, pitch: 1.25 });
  fx.sound('drip', { at: SWEEP_AT + SWEEP_DUR * 0.52, volume: 0.14, pitch: 1.1 });
}

export default defineEffect({
  id: 'light.wet-rope-sheen',
  title: 'Silver sheen along wet rope',
  category: 'light',
  use: 'Centre on a wet mooring rope or hanging line as a silver reflection slips along the soaked fibres, or hide the rope part to sheen your own rope.',
  find: {
    en: ['silver sheen along wet rope', 'wet rope glint', 'rain soaked rope shine', 'silver reflection on twisted cord', 'wet fibres catching light'],
    zh: ['湿绳上的银光', '湿润绳索反光', '银亮水光沿绳滑过', '湿纤维银色高光', '雨后绳索闪光'],
  },
  events: ['item.drop', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.05,
  extentMax: 3.95,
  kind: 'sweep',
  objects: ['rope'],
  params: {
    length: { default: 2.6, min: 1.8, max: 3.4, about: 'Half-length of the visible rope from the centre to either end, in units.' },
    sag: { default: 0.5, min: 0.18, max: 0.95, about: 'How far the middle of the rope droops below its ends, in units.' },
    gauge: { default: 0.19, min: 0.12, max: 0.27, about: 'Radius of the twisted rope before the wet strands.' },
    turns: { default: 16, min: 8, max: 24, about: 'Number of strand twists along the rope.' },
    band: { default: 0.22, min: 0.09, max: 0.36, about: 'Length of the silver reflection band trailing behind its head.' },
    glints: { default: 18, min: 8, max: 36, about: 'Number of silver sparkles twinkling along the sheen.' },
    drops: { default: 16, min: 6, max: 32, about: 'Number of water droplets shaken off the wet rope.' },
    wet: { default: 0.75, min: 0, max: 1, about: 'How glossy the wet strands and water beads gleam; 0 for a dry matte rope.' },
  },
  variants: {
    chrome: {
      about: 'A taut thick rope of bright chain catches a fast, narrow silver gleam.',
      colors: ['#9db4cb', '#32465c', '#dceaf7', '#ffffff'],
      params: { length: 2.8, sag: 0.22, gauge: 0.24, turns: 22, band: 0.16 },
      speed: 1.15,
    },
    soaked: {
      about: 'A heavy sagging rope drips many beads while a broad slow sheen rolls over it.',
      params: { sag: 0.9, gauge: 0.26, turns: 11, band: 0.34, glints: 10, drops: 32 },
      speed: 0.82,
    },
    gilded: {
      about: 'A short golden cord glints with warm sparks and only a few falling drops.',
      colors: ['#ffcf5a', '#7a4a1f', '#ffe9a8', '#fffbe6'],
      params: { length: 2.5, turns: 10, band: 0.13, glints: 34, drops: 6, wet: 0.45 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
