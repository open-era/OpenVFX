import { clamp01, defineEffect, keys, TAU, type Fx } from '../../core/index.ts';

type Controls = 'pitch' | 'columns' | 'span' | 'height' | 'rate' | 'scatter' | 'size' | 'streak' | 'foot';

function build(fx: Fx<Controls>) {
  const { pitch, columns, span, height, rate, scatter, size, streak, foot } = fx.p as Record<Controls, number>;
  const n = Math.round(columns);
  const step = span / (n - 1);
  const calm = fx.reduced;
  const life = calm ? 1 : 0.5;
  const close = { size: keys([0, 1], [0.2, 0.56], [0.48, 0]) };
  const note = () => clamp01(fx.input('pitch', pitch));
  const width = Math.min(step * 0.23, size * (1.14 + fx.look.edge * 0.94));
  const phase = fx.rand.angle();
  const fade = { size: close.size, alpha: close.size };
  const keysOnStage = Array.from({ length: n }, (_, i) => {
    const key = i / (n - 1);
    const x = (key - 0.5) * span;
    const tone = (['secondary', 'primary', 'accent'] as const)[i % 3]!;
    const angle = phase - key * 3.6;
    const wave = (u: number) => Math.sin(TAU * u + angle);
    const reach = height * (0.32 + 0.68 * key) * fx.rand.range(0.96, 1.04);
    return { x, tone, wave, reach };
  });
  const radius = Math.min(foot, step * 0.54);
  for (const { x, tone, wave } of keysOnStage) {
    fx.ribbon({
      name: 'footlights', space: 'ground', close: fade, segments: 24,
      path(s, u) {
        const r = radius * (0.48 + 0.14 * note() + (calm ? 0.01 : 0.05) * wave(u));
        return [x + r * Math.cos(TAU * s), r * Math.sin(TAU * s)];
      },
      width: radius * 0.2, color: [tone, 'primary', tone], glow: 0.5,
    });

  }
  for (const { x, tone, wave, reach } of keysOnStage) {
    // A glint marks the current note even between arrivals at the crest.
    for (const axis of [0, 1]) {
      fx.ribbon({
        name: 'crests', close: fade, color: [tone, 'accent', 'core', 'accent', tone], glow: 0.82, segments: 6,
        path(s, u) {
          const y = reach * (0.39 + 0.48 * note()) + (calm ? 0 : 0.034) * wave(u);
          const arm = Math.min(step * 0.37, size * 3.4) * (0.87 + (calm ? 0.05 : 0.22) * wave(u));
          const d = (2 * s - 1) * arm;
          return [x + d * axis, y + d * (1 - axis)];
        },
        width: size * 1.55, taper: s => (1 - Math.abs(s * 2 - 1)) ** 1.45,
      });
    }
  }
  // The pitch opens a longer stretch of each flight without moving the sparks
  // already in view. The soft cutoff keeps small changes in the note continuous.
  const burn = (u: number) => clamp01((0.43 + note() * 0.57 - u) / 0.18);
  const source = Math.min(step * 0.19, scatter * 0.48);
  for (const { x, reach, tone } of keysOnStage) {
    const jet = reach / life;
    // The sphere is the mouth of each jet. Keep a disc for planar sprite hosts.
    fx.sprites({
      name: 'jets', sprite: 'spark', rate: rate * fx.intensity, life: [life * 0.86, life], close,
      from: { shape: 'disc', at: [x, 0], r: source },
      flight: { from3d: { shape: 'sphere', at: [x, 0, 0], r: source }, tilt: fx.rand.range(-0.065, 0.065), flowZ: scatter },
      dir: Math.PI / 2, spread: scatter * 0.52, speed: [jet * 0.94, jet * 1.18], gravity: 0.32 * jet / life,
      size: [width * 0.62, width], aspect: [streak * 0.57, streak], rot: 'velocity',
      sizeOver: u => (1 - 0.32 * u) * (0.34 + 0.66 * clamp01(u * 4.5)),
      each(p) { p.size *= burn(p.u); },
      color: ['primary', 'core', tone, 'accent'], glow: 0.7,
    });
  }
  for (const { x, reach } of keysOnStage) {
    const jet = reach / life;
    fx.field({
      name: 'flecks', sprite: 'mote', rate: rate * 0.78 * fx.intensity, life: [life * 0.72, life], close,
      from3d: { shape: 'box', at: [x, 0, 0], w: 2 * source, h: source, d: 2.5 * source },
      dir: Math.PI / 2, spread: scatter * 1.35, speed: [jet * 0.76, jet * 1.14], gravity: 0.19 * jet / life,
      flow: { strength: scatter * 0.42, scale: 0.58, z: scatter * 0.65 },
      size: [width * 0.44, width * 0.93], sizeOver: u => burn(u) * (0.56 + 0.44 * Math.sin(u * Math.PI)),
      color: ['accent', 'secondary', 'primary', 'core'], glow: 0.58,
    });
  }
  fx.sound('hit', { volume: 0.13, pitch: 0.9 + pitch * 0.85 });
}

export default defineEffect({
  id: 'light.pitch-spark-columns', title: 'Pitch spark columns', category: 'light',
  use: 'Place at stage level for a musical reward and drive the rising jets with handle.set("pitch", value) from 0 to 1.',
  find: {
    en: ['spark columns rising with pitch', 'pitch controlled spark fountains', 'musical spark jets', 'rising spark equalizer'],
    zh: ['随音高升起的火花柱', '音高控制喷花', '音乐火花喷泉', '火花均衡器'],
  },
  events: ['charge.gather'], timing: 'reactive', duration: 1, attack: 0.14, release: 0.48,
  extent: 2.25, center: [0, 1.31], extentMax: 3.15, elemental: true, kind: 'spray', objects: [],
  params: {
    pitch: { default: 0.84, min: 0, max: 1, about: 'Starting note before live pitch input, from low short jets to full height.' },
    columns: { default: 6, min: 3, max: 8, about: 'Number of separate fountains across the stage.' },
    span: { default: 3.5, min: 2.7, max: 4.5, about: 'Distance between the first and last jet.' },
    height: { default: 3.2, min: 2.2, max: 4, about: 'Flight height of the highest note at full pitch.' },
    rate: { default: 35, min: 21, max: 50, about: 'Streaks released per second by each jet.' },
    scatter: { default: 0.19, min: 0.1, max: 0.29, about: 'Width of the source and outward fan of loose flecks.' },
    size: { default: 0.059, min: 0.042, max: 0.079, about: 'Half-width of a bright spark.' },
    streak: { default: 2.4, min: 1.35, max: 3.6, about: 'Length of a streak in spark widths.' },
    foot: { default: 0.29, min: 0.17, max: 0.38, about: 'Radius of the pulsing pool beneath each jet.' },
  },
  variants: {
    bass: { about: 'Three broad copper jets mark a low bass note.', colors: ['#ff9031', '#dc3c28', '#ffce53'], params: { columns: 3, pitch: 0.24, size: 0.079, scatter: 0.28, foot: 0.38 } },
    treble: { about: 'A high clear chord sends up eight fine blue and violet sprays.', colors: ['#3fdfff', '#834fff', '#b1fff5'], params: { columns: 8, pitch: 1, span: 4.3, height: 3.85, size: 0.045, scatter: 0.12 } },
    staccato: { about: 'Short pink sparks skip in four quick, widely spaced fountains.', colors: ['#ff498e', '#952fff', '#ffd869'], speed: 1.3, params: { columns: 4, rate: 24, streak: 1.4, scatter: 0.27, size: 0.076 } },
  },
  build, reduced: build,
});
