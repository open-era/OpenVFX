import { defineEffect, fade, fall, keys } from '../../core/index.ts';
import { smolderingSeam } from '../../shapes/smoldering-seam.ts';

export default defineEffect({
  id: 'fire.smoldering-canvas-seam',
  title: 'Smoldering canvas seam',
  category: 'fire',
  use: 'Place at the first hot spot on a sail or tent to let a glowing split eat sideways through the weave.',
  find: {
    en: ['smoldering line spreading across canvas', 'smouldering cloth', 'embers along a burnt seam', 'scorch spreading through fabric', 'singed sailcloth'],
    zh: ['帆布上蔓延的阴燃火线', '布料烧焦', '火星沿布缝蔓延', '帆布余烬'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.6, elemental: true,
  extent: 2.5, extentMax: 3.25, kind: 'trace', objects: ['canvas'],
  params: {
    span: { default: 2.35, min: 1.55, max: 3.1, about: 'Half the width of the canvas in units.' },
    width: { default: 0.14, min: 0.08, max: 0.2, about: 'How far apart the burnt edges curl.' },
    bend: { default: 0.17, min: 0.035, max: 0.27, about: 'How far the split wanders across the weave.' },
    grain: { default: 32, min: 16, max: 48, about: 'Warp threads across each half of the cloth.' },
    spread: { default: 1.55, min: 0.95, max: 1.85, about: 'Seconds for the burn to reach both ends.' },
    count: { default: 22, min: 8, max: 38, about: 'Number of loose cinders shed along the split.' },
    buoyancy: { default: 4.5, min: 1.5, max: 7, about: 'Upward acceleration of airborne cinders.' },
  },
  variants: {
    tinder: { about: 'Dry cloth catches quickly and scatters a thick spray of gold cinders.', colors: ['#ff711c', '#8f301b', '#ffdc68'], params: { count: 38, spread: 0.95, width: 0.19, grain: 18 } },
    pinhole: { about: 'A tiny narrow scorch creeps along a taut thread with little ash.', scale: 0.76, params: { bend: 0.04, width: 0.08, count: 8, spread: 1.83, grain: 44 } },
    ghostFire: { about: 'A wandering blue seam burns directly into the artwork beneath it.', parts: { canvas: { off: true } }, colors: ['#32cfff', '#3c2ba0', '#9fffea'], params: { bend: 0.26, width: 0.2, buoyancy: 2 } },
  },
  build(fx) {
    const { span, width, bend, grain, spread, count, buoyancy } = fx.p as Record<'span' | 'width' | 'bend' | 'grain' | 'spread' | 'count' | 'buoyancy', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.07, 1], [0.76, 1], [0.86, 0.76], [0.98, 0]);
    const size = [span * k, (u: number) => 0.82 * k * envelope(u)] as const;
    const front = (u: number) => 0.025 + 0.8 * Math.min(1, u * 2.6 / spread);
    const p = { phase, bend, grain, width, front, still: calm ? 1 : 0, heat: keys([0, 0.48], [0.12, 1], [0.68, 0.94], [0.91, 0.22], [1, 0]) };
    const flat = fx.look.solid > 0;
    fx.shape(smolderingSeam, { name: 'canvas', space: 'ground', pos: [0, 0, 0.02], size, dur: 2.6, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, pass: 0 } });
    fx.shape(smolderingSeam, { name: 'char', space: 'ground', pos: [0, 0, 0.055], size, dur: 2.6, color: 'secondary', color2: 'primary', p: { ...p, pass: 1 } });
    fx.shape(smolderingSeam, { name: 'fireline', space: 'ground', pos: [0, 0, 0.095], size, dur: 2.6, color: 'core', color2: 'accent', color3: 'primary', material: 'fire', glow: 0.58, p: { ...p, pass: 2 } });
    fx.ribbon({
      name: 'fireline',
      space: 'ground',
      dur: 2.6,
      segments: calm ? 16 : 24,
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.72,
      alpha: (u) => (flat ? 1 : p.heat(u) * envelope(u)),
      width: (u) => width * k * 0.58 * p.heat(u) * envelope(u),
      taper: (s) => Math.sin(Math.PI * s),
      path: (s, u) => {
        const f = Math.min(0.82, front(u));
        const lx = (2 * s - 1) * f;
        const ly = 0.82 * bend * (Math.sin(6.2 * lx + phase) + 0.35 * Math.sin(15 * lx - phase));
        const lz = 0.1 + 0.06 * Math.sin(Math.PI * s) * p.heat(u) + (calm ? 0 : 0.03 * Math.sin(lx * 10 - u * 12));
        return [span * k * lx, ly * k * envelope(u), lz];
      },
    });

    // Emit from newly exposed threads, not from a single travelling spark.
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const step = (Math.floor(i / 2) + 0.35 + fx.rand.next() * 0.45) / 3;
      const x = side * step * 0.8 / (1 + 0.085 * side);
      const y = 0.82 * bend * (Math.sin(6.2 * x + phase) + 0.35 * Math.sin(15 * x - phase));
      const at = spread * step;
      const pos = [span * k * x, y * k] as const;
      fx.sprites({ name: 'cinders', at, emit: 0.14, sprite: 'spark', count: count * fx.intensity / 6,
        depthOffset: (pt) => -y * k + (pt.r[3] - 0.5) * width * 2.2,
        from: { shape: 'disc', at: pos, r: 0.1 * k }, life: [0.37, 0.62], speed: [0.18, 0.68], drag: 0.45,
        gravity: -buoyancy * (calm ? 0.3 : 1.6), size: [0.052, 0.087], aspect: [1, 1.8], sizeOver: fall(0.52),
        color: ['core', 'accent', 'primary', 'secondary'], material: 'embers', glow: 0.8 });
      fx.sprites({ name: 'smoke', at: at + 0.08, sprite: 'puff', count: 16 * fx.intensity / 6,
        depthOffset: (pt) => -y * k + (pt.r[3] - 0.5) * width * 2.8,
        from: { shape: 'point', at: pos }, life: [0.54, 0.68], gravity: -buoyancy * (calm ? 0.24 : 1.82),
        speed: [0.12, 0.35], size: [0.16, 0.29], sizeOver: keys([0, 0.18], [0.73, 1], [1, 0]),
        color: ['secondary', 'primary'], material: 'smoke', alpha: 0.56, alphaOver: fade(0.38, 0.39), spin: [-1.8, 1.8] });
    }
    fx.sound('whoosh', { volume: 0.24, pitch: 0.64 });
    fx.sound('whoosh', { at: spread * 0.58, volume: 0.14, pitch: 0.83 });
  },
});
