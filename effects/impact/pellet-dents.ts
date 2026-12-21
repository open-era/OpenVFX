import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { pelletDent } from '../../shapes/pellet-dent.ts';

export default defineEffect({
  id: 'impact.pellet-dents',
  title: 'Pellet dents',
  category: 'impact',
  use: 'Place at the centre of a pellet spray to leave a scatter of dark dimples in a hard surface.',
  find: {
    en: ['black pellet spray dent', 'cluster of pockmarks', 'scattered metal dimples', 'pellet impacts', 'pitted surface'],
    zh: ['黑色弹丸凹痕', '密集凹坑', '金属表面凹痕', '散落的撞击痕迹'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 0.86,
  extent: 1.68,
  extentMax: 2.36,
  kind: 'deform',
  objects: [],
  params: {
    count: { default: 11, min: 5, max: 14, about: 'Number of dents in the cluster.' },
    radius: { default: 0.92, min: 0.56, max: 1.32, about: 'How far the outer dents land from the centre.' },
    size: { default: 0.23, min: 0.15, max: 0.32, about: 'Half width of a typical dent and its raised lip.' },
    depth: { default: 0.58, min: 0.44, max: 0.72, about: 'Share of each mark covered by the recessed shadow.' },
    spread: { default: 0.8, min: 0.38, max: 1.15, about: 'Vertical spread relative to the width of the cluster.' },
    speed: { default: 3.2, min: 1.3, max: 4.8, about: 'How quickly the chips scatter from the marks.' },
    linger: { default: 0.64, min: 0.34, max: 0.73, about: 'Seconds each dent remains on the surface.' },
  },
  variants: {
    hail: { about: 'Many small dimples across a wide area for a hail strike.', params: { count: 14, radius: 1.21, size: 0.16, spread: 1.05 } },
    hammered: { about: 'A few deep impressions for a battered metal panel.', params: { count: 5, size: 0.32, depth: 0.71, speed: 4.6 } },
    graze: { about: 'A shallow line of short-lived marks for a glancing hit.', params: { spread: 0.38, depth: 0.45, linger: 0.36 }, speed: 1.3 },
    rimGleam: {
      about: 'A silver gleam catches the raised rims of dark dents in steel.',
      colors: ['#172231', '#8296ae', '#ffffff'],
      params: { count: 5, radius: 1.08, spread: 0.95, size: 0.32, depth: 0.66, speed: 2.4, linger: 0.73 },
      parts: { flecks: { off: true }, glints: { colors: ['#dcf4ff', '#ffffff'], size: 0.85 } },
    },
    digitalHail: {
      about: 'A wide scatter of crisp icy-blue craters that linger after a hail strike.',
      colors: ['#0b2f63', '#7fe9ff', '#ffffff'],
      params: { count: 14, radius: 1.3, size: 0.17, depth: 0.72, spread: 1.12, speed: 3, linger: 0.73 },
      parts: {
        flecks: { colors: ['#bff2ff', '#ffffff'], size: 0.7 },
        glints: { colors: ['#d8f8ff', '#ffffff'], size: 0.8 },
      },
    },
  },
  build(fx) {
    const p = fx.p;
    const n = Math.round(p.count);
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const tinted = fx.recoloured('dents');
    const strikes: { pos: [number, number]; at: number }[] = [];
    for (let i = 0; i < n; i++) {
      // Space successive strikes around the centre, then vary their reach and timing.
      const angle = phase + i * 2.39996 + fx.rand.range(-0.21, 0.21);
      const r = p.radius * Math.sqrt(i / (n - 1)) * fx.rand.range(0.85, 1.05);
      const pos: [number, number] = [Math.cos(angle) * r, Math.sin(angle) * r * p.spread];
      const at = i === 0 ? 0 : fx.rand.range(0.008, 0.076);
      const size = p.size * fx.rand.range(0.75, 1.18) * k;
      strikes.push({ pos, at });
      fx.shape(pelletDent, {
        name: 'dents', pos, at, dur: p.linger, rot: fx.rand.range(-0.35, 0.35),
        size: keys([0, size * 0.62], [0.06, size * 1.1], [0.17, size], [0.74, size], [1, 0]),
        alpha: fall(0.78), glow: 0,
        color: tinted ? 'primary' : 'dark', color2: 'secondary', color3: 'accent',
        p: { depth: p.depth },
      });
    }
    // Keep all chips and glints above the indentations in a single batch.
    for (const { pos, at } of strikes) {
      fx.sprites({
        name: 'flecks', sprite: 'shard', at, from: { shape: 'point', at: pos },
        count: 3 * fx.intensity, speed: [p.speed * 0.65, p.speed * 1.22], drag: 4.5, gravity: 5,
        life: [0.21, 0.39], size: [0.07, 0.122], sizeOver: fall(0.38),
        color: ['secondary', 'secondary', 'primary'], glow: 0.12,
      });
      fx.sprites({
        name: 'glints', sprite: 'spark', at, from: { shape: 'point', at: pos },
        count: 2 * fx.intensity, speed: [p.speed * 0.85, p.speed * 1.45], drag: 6,
        life: [0.085, 0.18], size: [0.055, 0.082], sizeOver: fall(0.12, ease.out),
        aspect: [2.4, 4.2], color: ['core', 'primary'], glow: 0.72,
      });
    }
    fx.feel({ shake: 0.085 });
    fx.sound('hit', { pitch: 1.4, volume: 0.7 });
    fx.sound('hit', { at: 0.052, pitch: 1.85, volume: 0.32 });
  },
});
