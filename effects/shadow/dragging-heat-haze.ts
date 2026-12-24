import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { draggingShadow, heatWake } from '../../shapes/dragging-heat-haze.ts';

type Params = 'shadows' | 'travel' | 'span' | 'width' | 'haze' | 'wake' | 'rise' | 'ripple' | 'motes';

/** 4 s: a whole number of drawings at 15 and 12 fps, and a multiple of the 1 s longest particle life. */
const PERIOD = 4;
const RELEASE = 0.6;
const ATTACK = 0.25;
const UP = Math.PI / 2;
const frac = (x: number): number => x - Math.floor(x);

/** Shared builder for the full-motion play and its calm (reduced-motion) version. */
function make(fx: Fx, calm: boolean): void {
  const { shadows, travel, span, width, haze, wake, rise, ripple, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const count = Math.max(2, Math.min(4, Math.round(shadows)));
  const pace = calm ? 0.4 : 1;
  const travelX = travel * k * pace;
  const len = span * k;
  const wid = width * k;
  const hz = haze * (calm ? 0.8 : 1);
  const wak = wake * k * (calm ? 0.65 : 1);
  const ris = rise * k * (calm ? 0.72 : 1);
  const rip = ripple * (calm ? 0.42 : 1);
  const laneHalf = 0.42 * k;
  const grow = keys([0, 0], [0.16, 1], [0.82, 1], [1, 0]);
  const closeOut = keys([0, 1], [0.38, 1], [0.66, 0], [1, 0]);
  const close = { size: closeOut, alpha: closeOut };
  const closeMotes = { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 1], [0.75, 0], [1, 0]) };
  const hzClamp = Math.min(1.5, hz);

  for (let i = 0; i < count; i += 1) {
    const lane = (count === 1 ? 0 : (i / (count - 1)) * 2 - 1) * laneHalf + (fx.rand.next() - 0.5) * 0.1 * k;
    const phase = frac(fx.rand.next() + i * (0.29 + 0.08 * fx.rand.next()));
    const lanePh = fx.rand.next();
    const sizeVar = 0.88 + 0.22 * fx.rand.next();
    const rotBase = (fx.rand.next() - 0.5) * 0.26;
    const wobPh = fx.rand.next() * TAU;
    const ribPh = fx.rand.next() * TAU;

    const tOf = (u: number): number => frac(u + phase);
    const gOf = (u: number): number => grow(tOf(u));
    const xOf = (u: number): number => (tOf(u) - 0.5) * 2 * (travelX + len * 0.55);
    const groundY = (u: number): number => lane + 0.05 * k * Math.sin(TAU * (tOf(u) + lanePh));
    const wakeHalfW = (u: number): number => (wak * 1.4 + len * 0.32) * (0.85 + 0.15 * Math.min(1.6, hz)) * gOf(u) * 0.5;
    const wakeHalfH = (u: number): number => ris * 0.6 * (0.82 + 0.18 * Math.min(1.6, hz)) * gOf(u);

    // 1. The moving cast shadow itself, lying on the hot ground.
    fx.shape(draggingShadow, {
      name: 'shadows', space: 'ground',
      pos: u => [xOf(u), groundY(u)],
      rot: u => rotBase + 0.06 * Math.sin(TAU * (tOf(u) + ribPh)),
      size: [u => len * sizeVar * gOf(u), u => wid * sizeVar * gOf(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        soft: 0.4 + 0.25 * hzClamp,
        shade: 0.62,
        wob: 0.35 + 0.35 * rip,
        phase: u => wobPh + TAU * 2 * u,
        drag: Math.min(1, 0.35 + 0.75 * wake),
        spread: 0.42 + 0.3 * Math.min(1, wake / 1.2),
      },
    });

    // 2. The heat-haze wake dragged behind the shadow, lifted off the ground as a volume.
    fx.volume({
      name: 'haze', material: 'steam', fallback: heatWake,
      pos: u => [xOf(u) - len * 0.25 - wakeHalfW(u), 0.05 + wakeHalfH(u), -groundY(u)],
      size: [u => wakeHalfW(u), u => wakeHalfH(u)],
      thickness: 0.85,
      density: 0.92 + 0.12 * hzClamp,
      turbulence: 0.4 + 0.5 * rip,
      flow: 0.5 + 0.3 * rip,
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.18 : 0,
      p: {
        phase: u => wobPh + TAU * 2 * u,
        ripple: 0.32 + 0.4 * rip,
        thick: 0.35 + 0.35 * hzClamp,
        lean: 0.18 + 0.16 * rip,
      },
      close,
    });

    // 3. Thin wavy heat ripples trailing and lifting behind the shadow in space.
    fx.ribbon({
      name: 'ripples',
      path: (s, u): [number, number, number] => {
        const gv = gOf(u);
        const along = 1 - s;
        const back = (wak * 0.95 + len * 0.22) * gv;
        const xTail = xOf(u) - len * 0.45 * gv;
        const wv = along * 9.0 - TAU * 2 * u + ribPh;
        const x = xTail - back * along + rip * 0.06 * Math.sin(along * 8.0 + ribPh + TAU * 2 * u) * along * gv;
        const y = 0.06 + ris * (0.12 + 0.8 * along ** 1.5) * gv + rip * 0.1 * Math.sin(wv) * (0.15 + 0.85 * along) * gv;
        const z = -groundY(u) + rip * 0.12 * Math.sin(along * 6.0 + ribPh * 1.3 + TAU * u) * along * gv;
        return [x, y, z];
      },
      width: u => (0.05 + 0.04 * hzClamp) * k * (flat ? 1.35 : 1) * gOf(u),
      taper: s => Math.sin(Math.PI * s) ** 0.75,
      color: ['primary', 'accent', 'core'],
      alpha: soft ? 0.58 : 1,
      glow: soft ? 0.28 : 0,
      segments: 28,
      close,
    });
  }

  // 4. Fine heat motes lifted and carried through the shimmering air in three dimensions.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: motes * fx.intensity,
    life: [0.5, 1],
    from3d: { shape: 'box', w: 3 * k, h: 0.08, d: 1.3 * k, at: [0, 0.05, 0] },
    from: { shape: 'box', w: 3 * k, h: 0.08, at: [0, 0.05] },
    dir: UP, spread: 0.85,
    speed: [0.15, 0.6],
    gravity: -(0.6 + 0.35 * hzClamp),
    drag: 0.85,
    flow: { strength: 0.25 + 0.15 * rip, scale: 0.7, scroll: 1.1, z: 0.15 * rip },
    size: [0.04 * k, 0.095 * k],
    sizeOver: keys([0, 0.25], [0.34, 1], [0.78, 0.55], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.62, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.8 : 0.25,
    close: closeMotes,
  });

  fx.sound('wind', { loop: true, pitch: 0.62, volume: 0.16 });
}

export default defineEffect({
  id: 'shadow.dragging-heat-haze',
  category: 'shadow',
  title: 'Moving shadows dragging heat haze',
  use: 'Play over hot sun-baked ground when moving cast shadows slide across it, dragging a wake of rising heat haze behind them.',
  find: {
    en: [
      'moving shadows dragging heat haze', 'shadows dragging heat haze', 'heat haze shadow wake',
      'cast shadows over hot ground', 'shimmering shadows on hot road', 'moving shadow heat shimmer',
    ],
    zh: ['移动的影子拖着热浪', '热浪中的移动阴影', '地面热霾影子', '移动阴影拖出热浪', '烈日下移动的影子'],
  },
  events: ['ambient.dust', 'weather.fog'],
  kind: 'shadow',
  objects: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [-0.4, 0.15],
  extent: 3.15,
  extentMax: 3.5,
  elemental: true,
  params: {
    shadows: { default: 3, min: 2, max: 4, about: 'Number of moving cast shadows crossing the hot ground.' },
    travel: { default: 0.95, min: 0.55, max: 1.45, about: 'Distance each shadow slides across the ground, in units.' },
    span: { default: 1.4, min: 0.9, max: 1.8, about: 'Half length of each cast shadow and the reach of its trailing fingers.' },
    width: { default: 0.45, min: 0.28, max: 0.7, about: 'Half width of each cast shadow across the floor.' },
    haze: { default: 1, min: 0.45, max: 1.6, about: 'Strength and size of the dragged heat haze wake.' },
    wake: { default: 0.75, min: 0.3, max: 1.25, about: 'How far the heat haze and shadow tail are dragged behind each shadow, in units.' },
    rise: { default: 1.5, min: 0.7, max: 2.1, about: 'Height the heat haze rises above the ground, in units.' },
    ripple: { default: 1, min: 0.3, max: 1.8, about: 'Waviness and curl of the heat shimmer and the shadow edges.' },
    motes: { default: 22, min: 6, max: 36, about: 'Heat motes lifted and carried through the wake per second.' },
  },
  variants: {
    cloudPass: {
      about: 'Two broad, soft cloud shadows drag a wide slow bank of heat haze over the ground.',
      colors: ['#ffc46b', '#8a4a2f', '#fff0c2'],
      speed: 0.8,
      params: { shadows: 2, travel: 1.3, span: 1.72, width: 0.7, wake: 1.05, haze: 1.5, rise: 1.7, ripple: 0.65, motes: 10 },
    },
    scorchedRoad: {
      about: 'Hard, narrow noon shadows race across a scorching road with thin fast ripples and heavy dust motes.',
      colors: ['#ffb347', '#7a2d18', '#ffe9ad'],
      speed: 1.25,
      params: { shadows: 4, travel: 1.4, span: 0.98, width: 0.32, wake: 0.45, haze: 0.65, rise: 0.95, ripple: 1.6, motes: 36 },
    },
    mirageRiver: {
      about: 'Slow, deep lakes of rising heat trail two large shadows across a glaring desert floor.',
      colors: ['#8fe6ff', '#3d54b8', '#f2fbff'],
      speed: 0.65,
      params: { shadows: 2, travel: 0.9, span: 1.5, wake: 1.15, haze: 1.55, rise: 2.05, ripple: 1.75, motes: 26 },
    },
    coolNoon: {
      about: 'Sharp small shadows skim across cool ground with a faint fine heat shimmer and few motes.',
      colors: ['#a8d8ff', '#3f4d78', '#eef8ff'],
      speed: 1.1,
      params: { shadows: 3, travel: 0.8, span: 0.9, width: 0.32, wake: 0.35, haze: 0.45, rise: 0.8, ripple: 0.35, motes: 7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
