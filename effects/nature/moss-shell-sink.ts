import { clamp01, defineEffect } from '../../core/index.ts';
import { mossCushion, nacreLight, pearlFan } from '../../shapes/moss-shell-sink.ts';

const duration = 2.4;
function soften(x: number) {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'nature.moss-shell-sink', category: 'nature', title: 'Dimming shell sinking into moss',
  use: 'Play at the moss line when a luminous seashell loses its last light and the forest floor swallows it.',
  find: {
    en: ['dimming shell sinking into moss', 'glowing scallop buried in moss', 'seashell light fading into the forest floor', 'moss closing over a shell'],
    zh: ['贝壳渐暗沉入苔藓', '发光扇贝被青苔掩埋', '贝壳微光熄灭', '苔藓合拢'],
  },
  timing: 'once', duration, center: [0, 0.4], extent: 1.86, extentMax: 2.38,
  events: ['hit.light'], elemental: true, kind: 'glow', objects: ['moss', 'shell', 'tufts'],
  params: {
    radius: { default: 1.04, min: 0.78, max: 1.24, about: 'Half size of the shell before it submerges.' },
    ribs: { default: 9, min: 5, max: 13, about: 'Number of pearly flutes on the shell.' },
    width: { default: 1.7, min: 1.45, max: 2.15, about: 'Half width of the moss bed.' },
    buds: { default: 11, min: 7, max: 17, about: 'Number of moss cushions along the front edge.' },
    settle: { default: 1.35, min: 0.92, max: 1.64, about: 'Seconds the shell takes to slip below the moss.' },
    afterglow: { default: 0.72, min: 0.36, max: 1, about: 'Fraction of the descent before the shell goes dark.' },
    count: { default: 17, min: 6, max: 30, about: 'Number of spores shaken free as the moss closes.' },
    loft: { default: 1.35, min: 0.6, max: 2, about: 'Buoyancy of the drifting spores.' },
  },
  variants: {
    woodland: { about: 'A wide gold shell nestles slowly into bright fern green moss.',
      colors: ['#77bd4b', '#154f42', '#ffab48', '#fffbcf'], params: { settle: 1.64, ribs: 12, radius: 1.19, width: 2.03 } },
    moonPearl: { about: 'An icy pearl keeps its blue halo almost to the end, scattering luminous spores.',
      colors: ['#569ccf', '#332163', '#66e9ff', '#fbffff'], params: { afterglow: 1, count: 29, loft: 1.9, buds: 16 } },
    husk: { about: 'A small dry shell goes dark immediately and slips between large tufts.',
      scale: 0.8, params: { radius: 0.8, settle: 0.94, afterglow: 0.38, count: 7, buds: 7, ribs: 6 } },
    rainbowPearl: { about: 'A gold, pink and aqua rainbow sheen fades from the fluted shell to a plain pearl surface before it sinks.',
      colors: { primary: '#3f7f66', good: '#3f7f66', secondary: '#1c4a3c', accent: '#d9b8ff', core: '#fff2c4' },
      parts: {
        shell: { colors: { accent: '#ff4fb8', secondary: '#ffdf9e', core: '#26ccff' }, saturation: 1.3 },
        halo: { colors: { core: '#ffe9a0', accent: '#b89cff' } },
        spores: { colors: { accent: '#ffcff2', core: '#fff6d4', primary: '#b7f0ff' } },
      },
      params: { radius: 1.16, ribs: 11, width: 1.95, buds: 15, settle: 1.55, afterglow: 0.88, count: 24, loft: 1.5 } },
  },
  build(fx) {
    const { radius, ribs, width, buds, settle, afterglow, count, loft } = fx.p as Record<
      'radius' | 'ribs' | 'width' | 'buds' | 'settle' | 'afterglow' | 'count' | 'loft', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.32 : 1;
    const tilt = fx.rand.range(-0.18, 0.18);
    const start = 0.34;
    const age = (u: number) => (u * duration - start) / settle;
    const bury = (u: number) => soften(age(u));
    const heat = (u: number) => 1 - soften(age(u) / afterglow);
    const open = (u: number) => k * soften(u / 0.085) * soften((0.98 - u) / 0.2);
    const high = (u: number) => radius * ((0.48 + 0.19 * motion) * (1 - bury(u)) - 0.92 * bury(u));
    const lean = (u: number) => motion * (tilt + 0.24 * Math.sin(bury(u) * Math.PI));
    const bed = (front: boolean) => {
      const phase = fx.rand.range(1, 20);
      fx.shape(mossCushion, {
        name: front ? 'tufts' : 'moss', dur: duration, color: fx.recoloured(front ? 'tufts' : 'moss') ? 'primary' : 'good',
        color2: 'secondary', color3: front ? 'primary' : 'accent', glow: 0,
        pos: u => [0, open(u) * (front ? -0.18 : 0.055)],
        size: [u => open(u) * width * (front ? 0.94 : 1), u => open(u) * (front ? 0.55 : 0.61)],
        p: { phase, buds: Math.round(buds) + (front ? 0 : -2),
          dip: u => (front ? 0.26 : 0.4) * (1 - bury(u)) + 0.18 * motion * Math.sin(6.28 * bury(u)) },
      });
    };
    bed(false);
    fx.shape(nacreLight, {
      name: 'halo', dur: duration, color: 'core', color2: 'accent', glow: 0.85,
      size: u => open(u) * radius * 1.5 * Math.sqrt(heat(u)), pos: u => [0, open(u) * Math.max(0.1, high(u))], p: { heat },
    });
    fx.shape(pearlFan, {
      name: 'shell', dur: duration, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => [0, open(u) * high(u)], size: u => open(u) * radius * (1 - soften((bury(u) - 0.94) / 0.06)),
      p: { ribs: Math.round(ribs), heat, tilt: lean, soil: u => (-0.17 - high(u)) / radius },
    });
    bed(true);
    fx.sprites({
      name: 'spores', sprite: 'mote', at: start + settle * 0.29, emit: 0.45, count: count * fx.intensity,
      from: { shape: 'box', w: width * k * 1.28, h: 0.18 * k, at: [0, 0.22 * k] },
      dir: Math.PI / 2, spread: 2.45, life: [0.52, 0.9], gravity: -loft * k * motion, speed: [0.35 * k * motion, 0.94 * k * motion], drag: 0.86,
      size: [0.037 * k, 0.075 * k], sizeOver: u => soften(u / 0.19) * soften((1 - u) / 0.5),
      color: ['accent', 'core', 'primary'], glow: 0.6,
    });
    fx.sound('hit', { at: start + settle * 0.42, pitch: 0.74, volume: 0.2 });
  },
});
