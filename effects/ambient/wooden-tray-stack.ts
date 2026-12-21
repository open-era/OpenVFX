import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duskClouds, trayShade, woodenTray } from '../../shapes/wooden-tray.ts';

type Params = 'count' | 'width' | 'depth' | 'gap' | 'drop' | 'sway' | 'tempo' | 'motes' | 'dust' | 'sun';

/** Whole play in seconds. */
const DURATION = 3.4;
/** Seconds a tray takes to glide down onto the stack. */
const FLIGHT = 0.32;
/** Delay before the first arriving tray starts to come down. */
const START = 0.18;
/** The tray shape's landmarks in its quad's uv space, shared with shapes/wooden-tray.ts. */
const TRAY = { top: 0.58, bottom: -0.60, halfW: 0.87 };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** One builder for the full play and for the calmer reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const count = Math.max(3, Math.min(5, Math.round(p.count)));
  const W = p.width * k;               // half width of a tray
  const H = W * p.depth;               // half height of a tray's quad
  const gap = p.gap * k;               // height between seated trays
  const drop = p.drop * k * (calm ? 0.55 : 1);
  const swayAmp = p.sway * (calm ? 0.35 : 1);
  const tempo = p.tempo;
  const planetPhase = fx.rand.angle();

  // The carrying tray sits on the floor: its content bottom touches y = 0.
  const y0 = -TRAY.bottom * H;
  const topY = y0 + (count - 1) * gap + TRAY.top * H;
  const arrive = (i: number) => START + i * tempo;
  const hit = (i: number) => arrive(i) + FLIGHT;

  // Closing fade: full until t = DURATION - 0.50, gone by DURATION - 0.10.
  const close = (t: number) => smooth((DURATION - 0.10 - t) / 0.40);
  const open = (t: number) => smooth(t / 0.16);

  // The carrying tray sways steadily; every arriving tray sets it swinging a little less as the stack grows.
  const sway = (t: number): number => {
    const env = open(t) * (1 - 0.22 * smooth((t - 0.4) / (DURATION - 0.4)));
    const swing = Math.sin(planetPhase + t * 2 * Math.PI / 1.05);
    const lilt = 0.22 * Math.sin(planetPhase * 1.7 + t * 2 * Math.PI / 0.46);
    return swayAmp * env * (0.82 * swing + 0.18 * lilt);
  };

  // A damped press through the stack when a tray lands.
  const dipAmp = 0.038 * k * (calm ? 0.5 : 1);
  const dip = (t: number): number => {
    let d = 0;
    for (let j = 1; j < count; j++) {
      const dt = t - hit(j);
      if (dt > 0) d += dipAmp * Math.exp(-9 * dt) * Math.sin(16 * dt) * (0.72 + 0.16 * j);
    }
    return d;
  };

  // Whole-stack rocking about the floor under the carrying tray; a tray tilting on its edge lifts the stack a hair.
  const lift = (t: number): number => 0.78 * W * Math.abs(Math.sin(sway(t)));

  // ---- 1. Dusk sky behind the stack: the low sun and three warm cloud bars lighting the evening.
  const duskW = 1.62 * W;
  const duskH = 0.80 * W;
  const duskY = 0.55 * topY + 0.25 * W;
  const duskAt = 0.06;
  const duskTime = (u: number) => duskAt + u * (DURATION - duskAt);
  fx.shape(duskClouds, {
    name: 'dusk', at: duskAt, dur: DURATION - duskAt, pos: [0, duskY], size: [duskW, duskH],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.62 : 0.30,
    alpha: (u) => smooth(duskTime(u) / 0.20) * close(duskTime(u)),
    p: { sun: p.sun, aspect: duskW / duskH, phase: planetPhase * 1.3 },
  });

  // ---- 2. Floor shade pooled under the carrying tray and stretching away from the setting sun.
  const shadeAt = 0.04;
  const shadeTime = (u: number) => shadeAt + u * (DURATION - shadeAt);
  fx.shape(trayShade, {
    name: 'shade', space: 'ground', at: shadeAt, dur: DURATION - shadeAt,
    pos: [0.06 * W, -0.05], size: [1.22 * W, 0.36 * W],
    color: 'secondary', color2: 'secondary', color3: 'secondary',
    p: { radius: 0.84 },
    // env rides the shape's own curve so the flat themes shrink it at the ends.
    alpha: (u) => 0.8 * open(shadeTime(u)) * close(shadeTime(u)),
  });

  // ---- 3. The wooden trays: the carrying tray sways on the floor and each new tray glides down to settle atop it.
  for (let i = 0; i < count; i++) {
    const at = i === 0 ? 0 : arrive(i);
    const dur = DURATION - at;
    const time = (u: number) => at + u * dur;
    const tiltSign = (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.78, 1.18);
    const grain = fx.rand.range(0, Math.PI * 2);
    const descent = (t: number): number => {
      if (i === 0) return 0;
      return drop * (1 - ease.outCubic(clamp01((t - at) / FLIGHT)));
    };
    const settleTilt = (t: number): number => {
      if (i === 0) return 0;
      const approach = tiltSign * 0.12 * (1 - ease.outCubic(clamp01((t - at) / FLIGHT)));
      const dt = t - hit(i);
      const after = dt > 0 ? tiltSign * 0.055 * Math.exp(-6.5 * dt) * Math.sin(15 * dt + 0.5) : 0;
      return (approach + after) * (calm ? 0.45 : 1);
    };
    fx.shape(woodenTray, {
      name: 'trays', at, dur, size: [W, H],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.20 : 0.06,
      alpha: (u) => {
        const t = time(u);
        return smooth((t - at) / (i === 0 ? 0.14 : 0.09)) * close(t);
      },
      pos: (u): [number, number] => {
        const t = time(u);
        const sw = sway(t);
        const yrel = y0 + i * gap - dip(t) + descent(t) + lift(t);
        return [-Math.sin(sw) * yrel, Math.cos(sw) * yrel];
      },
      rot: (u) => {
        const t = time(u);
        return sway(t) + settleTilt(t);
      },
      p: { planks: 3, phase: grain },
    });
  }

  // ---- 4. Small puffs of dust squeezed out of the rim each time a tray seats.
  const dustCount = Math.max(1, Math.round(p.dust * fx.intensity));
  for (let i = 1; i < count; i++) {
    const land = hit(i);
    const seatY = y0 + i * gap - 0.60 * H;
    fx.field({
      name: 'dust', at: land, emit: 0.07, sprite: 'puff', count: dustCount,
      from3d: { shape: 'box', at: [0, seatY, 0], w: 1.5 * W, h: 0.10 * H, d: 0.55 * W },
      dir: Math.PI / 2, spread: 1.5, tilt: 0.30,
      speed: [0.12 * k, 0.55 * k], gravity: 0.55, drag: 2.2, dragZ: 1.6,
      life: [0.36, 0.62], size: [0.055 * W, 0.115 * W],
      sizeOver: keys([0, 0.5], [0.22, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.34 : 0.10,
    });
    fx.sound('hit', { at: land, pitch: 0.78 + 0.07 * i, volume: 0.22 + 0.03 * i });
  }
  fx.sound('click', { at: hit(count - 1) + 0.12, pitch: 1.08, volume: 0.15 });

  // ---- 5. Dust motes adrift in the warm evening light around the stack.
  const moteCount = Math.max(1, Math.round(p.motes * fx.intensity));
  fx.field({
    name: 'motes', at: 0.04, emit: 2.55, sprite: 'mote', count: moteCount,
    from3d: { shape: 'box', at: [0.05 * W, 0.55 * topY, 0.12 * W], w: 3.0 * W, h: topY * 1.1, d: 1.2 * W },
    dir: Math.PI / 2, spread: 2.9, tilt: 0.35,
    speed: [0.02, 0.14], gravity: 0.26, drag: 0.6, dragZ: 0.8,
    flow: { strength: 0.30, scale: 0.75, scroll: 1.1, z: 0.16 },
    life: [0.50, 0.70], size: [0.050 * W, 0.095 * W],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.75, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.88 : 0.36,
  });
}

export default defineEffect({
  id: 'ambient.wooden-tray-stack',
  title: 'Wooden trays stacking at dusk',
  category: 'ambient',
  use: 'Place at a counter or bench spot when shallow wooden trays settle one atop another while the carrying tray rocks in warm evening light.',
  find: {
    en: ['wooden trays stacking at dusk', 'trays settling into a stack', 'wooden tray pile evening', 'stacking serving trays', 'trays nesting at sunset', 'carrying tray swaying with stacked trays'],
    zh: ['黄昏木托盘堆叠', '木盘层层叠放', '暮色叠托盘', '木托盘叠高', '端盘轻晃堆叠'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.85,
  center: [0, 1.05],
  kind: 'debris',
  objects: ['dusk', 'trays'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of wooden trays in the finished stack.' },
    width: { default: 1.12, min: 0.95, max: 1.32, about: 'Half width of each wooden tray.' },
    depth: { default: 0.5, min: 0.4, max: 0.6, about: 'Foreshortened depth of a tray against its width.' },
    gap: { default: 0.34, min: 0.27, max: 0.40, about: 'Vertical distance between seated trays in the stack.' },
    drop: { default: 0.68, min: 0.45, max: 0.85, about: 'Height each arriving tray descends from above its seat.' },
    sway: { default: 0.11, min: 0.04, max: 0.16, about: 'Rocking angle of the carrying tray in radians.' },
    tempo: { default: 0.42, min: 0.36, max: 0.50, about: 'Seconds between one tray arriving and the next.' },
    motes: { default: 26, min: 8, max: 48, about: 'Dust motes drifting in the evening light.' },
    dust: { default: 8, min: 2, max: 14, about: 'Dust puffs squeezed out as each tray lands.' },
    sun: { default: 0.46, min: 0.34, max: 0.52, about: 'Radius of the low setting sun behind the stack.' },
  },
  variants: {
    emberGlow: {
      about: 'A tall ember-lit pile of five trays settles slowly against a deep red sunset.',
      colors: ['#f0a35e', '#6b2d3c', '#ffe9b0'], speed: 0.82,
      params: { count: 5, gap: 0.37, drop: 0.8, sway: 0.13, motes: 36, sun: 0.5 },
    },
    quickTidy: {
      about: 'Four slim pale trays click down fast in a bright, nearly still evening.',
      colors: ['#e8d7a8', '#5a4636', '#fff8dc'], speed: 1.28,
      params: { tempo: 0.36, drop: 0.5, sway: 0.05, gap: 0.30, dust: 5, motes: 14 },
    },
    smallCounter: {
      about: 'Three squat trays settle in a compact stack with a wide slow sway.',
      colors: ['#c9a06b', '#4a3a52', '#ffd9a0'], scale: 0.82, speed: 0.9,
      params: { count: 3, width: 1.0, depth: 0.6, gap: 0.36, sway: 0.16, sun: 0.36, motes: 20 },
    },
    violetNight: {
      about: 'A cool violet twilight with teal-lit dust drifting over four dark trays.',
      colors: ['#8f7bff', '#2a2447', '#9cffe0'], speed: 0.88,
      params: { count: 4, motes: 44, sun: 0.48, sway: 0.12, tempo: 0.48 },
    },
    shorePoles: {
      about: 'Five slender sun-bleached poles build a tall stack one by one on warm sand beneath a bright blue shore sky.',
      colors: ['#b89463', '#523f2b', '#e8d5ac'],
      scale: 1.08, intensity: 1.12, glow: 0.9, speed: 0.95,
      params: { count: 5, width: 0.95, depth: 0.4, gap: 0.4, drop: 0.78, sway: 0.06, tempo: 0.46, motes: 14, dust: 14, sun: 0.52 },
      parts: {
        dusk: { colors: { primary: '#a6dcef', secondary: '#6fb6d6', core: '#ffd27a' } },
        shade: { colors: { secondary: '#7a5f3a' } },
        dust: { size: 1.25, colors: { core: '#fff3d2', primary: '#e7cb97', secondary: '#bfa073' } },
        motes: { colors: { core: '#fffbe8', primary: '#ffe9b0', secondary: '#cfeaf2' } },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
