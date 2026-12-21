import { defineEffect, ease, TAU } from '../../core/index.ts';
import { foamCushion } from '../../shapes/foam-cushion.ts';

export default defineEffect({
  id: 'light.tilting-foam-pads',
  title: 'Tilting foam pads with glowing seams',
  category: 'light',
  use: 'Place at the middle of a padded floor when a landing rocks the tiles and lights their seams in sequence.',
  find: {
    en: ['tilting foam pads glowing seams', 'rocking floor cushions', 'soft platform ripple', 'light up padded tiles', 'spring mat landing'],
    zh: ['倾斜泡沫垫发光接缝', '软垫地板起伏', '发光弹跳垫', '踩踏亮边'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65, extent: 2.35, extentMax: 3.15,
  kind: 'glow', objects: ['pads'], elemental: true,
  params: {
    size: { default: 1, min: 0.7, max: 1.25, about: 'Scale of the whole bank of cushions.' },
    gap: { default: 0.09, min: 0.025, max: 0.28, about: 'Clearance between resting pads in pad units.' },
    tilt: { default: 0.48, min: 0.16, max: 0.62, about: 'Peak hinge angle in radians before the foam springs back.' },
    thickness: { default: 0.21, min: 0.11, max: 0.32, about: 'Depth of the resilient foam sidewalls.' },
    seam: { default: 0.055, min: 0.03, max: 0.095, about: 'Width of the luminous piping on each pad.' },
    rebound: { default: 1.3, min: 0.85, max: 1.85, about: 'Number of rocking cycles as the pads level out.' },
    flecks: { default: 7, min: 2, max: 14, about: 'Light flecks shed by each junction as the wave passes.' },
  },
  variants: {
    playroom: { about: 'Thick candy-coloured cushions rock gently for a soft landing.',
      colors: ['#ff878d', '#833b96', '#ffee77', '#fffad4'], params: { thickness: 0.32, tilt: 0.25, rebound: 0.9, flecks: 3 } },
    trampoline: { about: 'Widely spaced pads kick back hard and shower the gaps with sparks.',
      params: { tilt: 0.62, gap: 0.26, rebound: 1.8, flecks: 14 }, speed: 1.2 },
    runway: { about: 'A thin bank of close-set blue tiles with broad mint guide lights.',
      colors: ['#4584c6', '#152852', '#16facc', '#edfff9'], params: { gap: 0.03, seam: 0.09, thickness: 0.12 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { size, gap, tilt, thickness, seam, rebound, flecks } = fx.p as Record<
      'size' | 'gap' | 'tilt' | 'thickness' | 'seam' | 'rebound' | 'flecks', number>;
    const pitch = (1.11 + gap) * size;
    const calm = fx.reduced;
    const strength = Math.min(1.1, Math.sqrt(fx.intensity));
    const direction = fx.rand.sign();
    // Far row first so its front lip passes behind the near cushions.
    for (const row of [0.5, -0.5]) {
      for (let col = -1; col <= 1; col++) {
        const at = 0.07 * (1 + col*direction) + (0.5-row)*0.085;
        const dur = 1.38;
        const grain = fx.rand.next() * 17;
        const height = (calm ? 0.14 : strength) * tilt * (0.88 + fx.rand.next()*0.12);
        const sign = (col === 0 ? -1 : 1) * row * 2 * direction;
        const angle = (u: number) => sign * height * Math.sin(TAU*rebound*u) * Math.exp(-2.2*u) * 1.48;
        const pulse = (u: number) => 0.25 + 0.75 * Math.min(1, Math.abs(angle(u))/tilt + (1-u)**4);
        const spread = (u: number) => {
          const tail = Math.min(1, (1-u)/0.29);
          return ease.outCubic(Math.min(1, u/(calm ? 0.18 : 0.13))) * tail*tail*(3-2*tail);
        };
        const pad = {
          space: 'ground' as const, at, dur,
          pos: [(col + 0.22*row)*pitch, row*(0.74*pitch + 0.65*thickness*size)] as const,
          size: (u: number) => size*spread(u),
        };
        const surface = { angle, thickness, seam, pulse, grain };
        fx.shape(foamCushion, { ...pad, name: 'pads', color: 'primary', color2: 'secondary', color3: 'accent', p: surface });
        fx.shape(foamCushion, { ...pad, name: 'seams', color: 'accent', color2: 'core', glow: 0.8*strength,
          p: { ...surface, piping: 1 } });
      }
    }
    for (const side of [-1, 1]) {
      fx.field({ name: 'flecks', at: 0.23 + 0.09*side*direction, emit: 0.22,
        from3d: { shape: 'box', at: [side*pitch*0.5, thickness*size, 0], w: 0.09*size, h: 0.08*size, d: 1.7*size },
        sprite: 'mote', count: flecks*fx.intensity, life: [0.32, 0.65], dir: Math.PI/2, spread: 0.9,
        speed: [size, size*(calm ? 1.3 : 2.8)], gravity: size*4.5, drag: 0.6,
        color: ['core', 'accent', 'primary'], size: [0.035*size, 0.07*size], sizeOver: u => 1-u*u, glow: 0.85 });
    }
    fx.sound('hit', { at: 0.15, pitch: 0.84, volume: 0.42 });
  },
});
