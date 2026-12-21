import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tremblingStrip } from '../../shapes/trembling-strip.ts';

type Params = 'span' | 'thickness' | 'tremble' | 'shiver' | 'heat' | 'waves' | 'rise' | 'sway' | 'flecks';

const UP = Math.PI / 2;
const BOW = 0.55;

/** Centerline of the strip in effect units; matches the shape shader's flexing band. */
const lineAt = (x: number, ph: number, span: number, tremble: number): number => {
  const ux = Math.max(-1, Math.min(1, x / Math.max(span, 0.001)));
  const env = 0.32 + 0.68 * Math.abs(ux);
  const term = BOW * Math.sin(ux * 2.6 + ph) + 0.55 * Math.sin(ux * 5.3 + ph * 2)
    + 0.28 * Math.sin(ux * 11 - ph * 3);
  return tremble * (env * term + 0.35 * ux * Math.sin(ph));
};

function draw(fx: Fx<Params>, calm: boolean): void {
  const { span, thickness, tremble, shiver, heat, waves, rise, sway, flecks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const s = span * k;
  const th = thickness * k;
  const tr = tremble * k * (calm ? 0.22 : 1);
  const sw = sway * k * (calm ? 0.35 : 1);
  const ri = rise * k;
  const waveCount = Math.max(2, Math.round(waves));
  const cycles = Math.max(1, Math.round(shiver * fx.duration * (calm ? 0.5 : 1)));
  const phase0 = fx.rand.angle();
  const phase = (u: number): number => phase0 + TAU * cycles * u;
  const flat = fx.look.solid > 0;
  const softGlow = flat ? 0 : 0.8;

  // Shrink away cleanly over the release: flat themes thin by size; ribbons also end their alpha so they leave the frame.
  const shut = keys([0, 1], [0.2, 0.95], [0.78, 0], [1, 0]);
  const shutA = keys([0, 1], [0.22, 1], [0.7, 0], [1, 0]);
  const waveShut = keys([0, 1], [0.15, 0.9], [0.7, 0], [1, 0]);
  const waveShutA = keys([0, 1], [0.15, 1], [0.66, 0], [1, 0]);
  const sparkShut = keys([0, 1], [0.35, 1], [0.78, 0], [1, 0]);

  // ---- the metal strip itself (object) ----
  const halfW = s * 1.04 + 0.08 * k;
  const halfH = th + tr * 1.9 + 0.06 * k;
  fx.shape(tremblingStrip, {
    name: 'strip', dur: fx.duration, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
    p: {
      phase: (u) => phase(u),
      heat,
      span: s / halfH,
      girth: th / halfH,
      tremble: tr / halfH,
      bow: BOW,
    },
    close: { size: shut },
  });

  // ---- glowing hot edge riding the top of the trembling strip ----
  const hotBase = 0.07 * (0.35 + 0.75 * heat) * k;
  fx.ribbon({
    name: 'hotEdge', dur: fx.duration, segments: 48,
    path: (q, u) => {
      const x = (q * 2 - 1) * s;
      return [x, lineAt(x, phase(u), s, tr) + th * 0.86];
    },
    width: (u) => hotBase * (1.35 + (calm ? 0.12 : 0.42) * Math.sin(phase(u) * 2 + 0.7)),
    taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.55),
    color: ['secondary', 'accent', 'core', 'core', 'accent', 'secondary'],
    alpha: 1, glow: softGlow,
    close: { size: shut, alpha: shutA },
  });

  // ---- heat currents rippling upward from the warmed surface ----
  const waveW = 0.105 * (0.55 + 0.45 * heat) * k;
  const wavePhase0 = fx.rand.angle();
  for (let i = 0; i < waveCount; i += 1) {
    const jx = fx.rand.range(-0.16, 0.16);
    const jph = fx.rand.range(-0.7, 0.7);
    const hgt = fx.rand.range(0.78, 1.06);
    const x0 = ((i + 0.5) / waveCount - 0.5) * 1.72 * s + jx * s * 0.5;
    const speedCycles = 1 + (i % 2);
    const wPh = (u: number): number => wavePhase0 + jph + TAU * speedCycles * u;
    const hot = i % 3 === 0;
    fx.ribbon({
      name: 'heatWaves', dur: fx.duration, segments: 24,
      path: (q, u) => {
        const ph = wPh(u);
        const startY = lineAt(x0, phase(u), s, tr) + th * 0.78;
        const bend = sw * (0.18 + 0.82 * q)
          * (Math.sin(ph + q * 4.2 + i) + 0.34 * Math.sin(ph * 2 - q * 5.4 + i * 1.7));
        return [x0 + bend, startY + ri * hgt * q * (0.94 + 0.06 * Math.sin(ph + q * 2.5))];
      },
      width: (u) => waveW * (0.82 + 0.28 * Math.sin(wPh(u) + i * 1.3)),
      taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.68) * (1.12 - 0.46 * q),
      color: hot ? ['accent', 'core', 'primary', 'secondary']
        : (i % 2 ? ['primary', 'accent', 'secondary'] : ['accent', 'primary', 'secondary']),
      alpha: flat ? 1 : 0.62, glow: softGlow,
      close: { size: waveShut, alpha: waveShutA },
    });
  }

  // ---- shiver marks flickering out from the trembling ends ----
  const markReach = (0.16 * k + tr * 2.6) * (calm ? 0.55 : 1);
  const markW = 0.075 * k * (calm ? 0.7 : 1);
  for (const side of [-1, 1]) {
    const ex = side * s;
    const endLine = (u: number): number => lineAt(ex, phase(u), s, tr);
    for (const up of [1, -1]) {
      fx.ribbon({
        name: 'trembleMarks', dur: fx.duration, segments: 12,
        path: (q, u) => {
          const ph = phase(u) + (up > 0 ? 0 : 1.9);
          const len = markReach * (0.72 + 0.28 * Math.sin(ph));
          const y0 = endLine(u) + up * (th * 0.68 + 0.04 * k);
          return [ex + side * (0.06 + len * q * 0.9), y0 + up * len * q * 0.62 + 0.015 * Math.sin(ph * 2 + q * 4)];
        },
        width: (u) => markW * (0.58 + 0.42 * Math.abs(Math.sin(phase(u) * 2))),
        taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.7),
        color: ['accent', 'core', 'primary'],
        alpha: 1, glow: softGlow,
        close: { size: shut, alpha: shutA },
      });
    }
    fx.ribbon({
      name: 'trembleMarks', dur: fx.duration, segments: 10,
      path: (q, u) => {
        const ph = phase(u) + 1.2;
        const len = markReach * (0.55 + 0.25 * Math.sin(ph));
        return [ex + side * (0.07 + len * q), endLine(u) + (q * 2 - 1) * 0.035 * len + 0.015 * Math.sin(ph * 2 + q * 5)];
      },
      width: (u) => markW * 0.8 * (0.55 + 0.45 * Math.abs(Math.sin(phase(u)))),
      taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.7),
      color: ['primary', 'accent', 'core'],
      alpha: 1, glow: softGlow,
      close: { size: shut, alpha: shutA },
    });
  }

  // ---- rising flecks given off by the warmed metal ----
  fx.sprites({
    name: 'flecks', sprite: 'spark', rate: flecks * fx.intensity * (0.55 + 0.45 * heat),
    life: [0.5, 1],
    from: { shape: 'box', w: s * 1.72, h: th * 1.3, at: [0, 0.06 * k] },
    dir: UP, spread: 1.35,
    speed: [0.25, 1.1], gravity: -1.5, drag: 1.1,
    wobble: { amp: calm ? 0.015 : 0.05, freq: 3.2 },
    size: [0.028 * k, 0.058 * k], aspect: [1.6, 2.8],
    sizeOver: (u) => 1 - u * u * 0.75,
    alphaOver: fade(0.12, 0.42),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.85,
    close: { size: sparkShut },
  });

  // ---- bright glints shivering along the strip's face ----
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: (7 + 5 * heat) * fx.intensity,
    life: [0.25, 0.5],
    from: { shape: 'box', w: s * 1.86, h: th * 1.4, at: [0, 0] },
    speed: [0.02, 0.22],
    size: [0.03 * k, 0.062 * k],
    sizeOver: fade(0.18, 0.45),
    alphaOver: fade(0.12, 0.38),
    spin: [-1.5, 1.5],
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: sparkShut },
  });

  fx.sound('hum', { loop: true, volume: 0.2, pitch: 1.08 });
  fx.sound('hiss', { when: 'stop', volume: 0.26, pitch: 1.4 });
}

export default defineEffect({
  id: 'ambient.trembling-metal-strip',
  title: 'Trembling metal strip',
  category: 'ambient',
  use: 'Play on a metal bar as a heater, forge or machine warms it so it glows, shivers and gives off rising heat; stop it when the strip cools.',
  find: {
    en: ['metal strip trembling as warmed', 'trembling heated metal strip', 'hot metal strip shivering', 'quivering metal band warming', 'shaking red hot metal bar', 'metal heating up and vibrating'],
    zh: ['受热颤抖的金属条', '金属条加热颤动', '发热震动的钢条', '炙热金属条抖动'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: 2,
  release: 0.6,
  attack: 0.25,
  extent: 1.75,
  extentMax: 2.5,
  center: [0, 0.6],
  kind: 'jolt',
  objects: ['strip'],
  elemental: true,
  params: {
    span: { default: 1.35, min: 0.8, max: 1.9, about: 'Half the length of the metal strip in units.' },
    thickness: { default: 0.26, min: 0.15, max: 0.36, about: 'Half-height of the strip in units.' },
    tremble: { default: 0.06, min: 0.02, max: 0.13, about: 'How far the strip bends and shakes while warmed.' },
    shiver: { default: 3, min: 1.5, max: 6, about: 'Trembles per second at the strip.' },
    heat: { default: 1, min: 0.45, max: 1.6, about: 'How hot it gets: glow, heat waves and rising flecks.' },
    waves: { default: 4, min: 2, max: 7, about: 'Number of heat currents rising from the strip.' },
    rise: { default: 1.45, min: 0.75, max: 2, about: 'Height of the rising heat currents in units.' },
    sway: { default: 0.22, min: 0.08, max: 0.4, about: 'How far the heat currents bend sideways.' },
    flecks: { default: 14, min: 5, max: 30, about: 'Rising flecks given off each second.' },
  },
  variants: {
    whiteHot: {
      about: 'A white-hot strip shivering hard and giving off dense bright flecks.',
      colors: ['#ffbf40', '#a52a12', '#fff0a0', '#ffffff'], glow: 1.25,
      params: { heat: 1.55, tremble: 0.1, shiver: 5.5, flecks: 28, rise: 1.75 },
    },
    coldSteel: {
      about: 'A blue steel strip barely shivering as it cools, with thin pale heat.',
      colors: ['#7aa6d8', '#2a3d66', '#d0efff', '#f4fcff'], glow: 0.7,
      params: { heat: 0.5, tremble: 0.03, shiver: 1.8, rise: 0.95, waves: 2, flecks: 6, sway: 0.12 },
    },
    compact: {
      about: 'A short compact strip for a small machine, with fewer waves and no glints.',
      scale: 0.72, speed: 1.2,
      params: { span: 0.9, thickness: 0.18, rise: 1.0, waves: 3, flecks: 9 },
      parts: { glints: { off: true } },
    },
    heavyForge: {
      about: 'A long heavy bar in a roaring forge, curling slowly with thick waves and many sparks.',
      colors: ['#ff6a1e', '#5c120c', '#ffc15a', '#fff3cf'], speed: 0.75, glow: 1.15,
      params: { span: 1.75, thickness: 0.34, tremble: 0.11, shiver: 2, heat: 1.35, waves: 6, rise: 1.85, sway: 0.33, flecks: 26 },
    },
  },
  build(fx) {
    draw(fx, false);
  },
  reduced(fx) {
    draw(fx, true);
  },
});
