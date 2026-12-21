import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { zebraBack } from '../../shapes/zebra-scatter.ts';

export default defineEffect({
  id: 'ambient.zebra-scatter',
  title: 'Zebra grid dispersal',
  category: 'ambient',
  use: 'Place at the centre of a herd when a sudden impact sends the rows of zebras galloping apart.',
  find: {
    en: ['overhead zebra grid dispersing', 'zebra herd scattering', 'top down striped animals', 'stampede breaking formation', 'startled zebras running away'],
    zh: ['俯视斑马方阵散开', '斑马群四散奔逃', '受惊的斑马', '兽群散开'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2, extent: 5.25, extentMax: 7.4,
  kind: 'flock', objects: ['zebras'],
  params: {
    columns: { default: 4, min: 2, max: 4, about: 'Number of columns in the three ranks of zebras.' },
    spacing: { default: 1.4, min: 1.25, max: 1.8, about: 'Ground distance between neighbouring files.' },
    size: { default: 0.78, min: 0.59, max: 0.89, about: 'Half the length of a zebra from nose to tail tuft.' },
    stripes: { default: 4, min: 2.6, max: 5.5, about: 'Number of curved dark bands per half body length.' },
    distance: { default: 2.45, min: 1.3, max: 3.4, about: 'Run from each starting cell in ground units.' },
    hold: { default: 0.37, min: 0.18, max: 0.65, about: 'Seconds the formation stands before the first turn.' },
    track: { default: 0.095, min: 0.05, max: 0.18, about: 'Width of each tapered hoof trail.' },
    grit: { default: 8, min: 3, max: 15, about: 'Specks kicked up by each departing zebra.' },
  },
  variants: {
    stampede: { about: 'Four files bolt at once and kick up thick sprays of grit.', speed: 1.24, params: { columns: 4, hold: 0.18, distance: 3.3, grit: 15 } },
    pairs: { about: 'Three pairs of large zebras turn slowly and stay near their starting positions.', speed: 0.8, params: { columns: 2, size: 0.89, spacing: 1.65, distance: 1.45, hold: 0.6 } },
    savanna: { about: 'Ivory coats with charcoal stripes leave ochre trails on an unmarked plain.', colors: ['#d59947', '#262437', '#f6e2b4', '#fffaf0'], parts: { grid: { off: true } }, params: { stripes: 3.3, track: 0.15 } },
  },
  build(fx) {
    const { columns, spacing, size, stripes, distance, hold, track, grit } = fx.p as Record<
      'columns' | 'spacing' | 'size' | 'stripes' | 'distance' | 'hold' | 'track' | 'grit', number>;
    const files = Math.round(columns), row = spacing * 1.22;
    const w = files * spacing / 2, h = row * 1.5;
    const calm = fx.reduced;
    const force = Math.sqrt(fx.intensity);
    const gridLife = hold + 0.53;
    for (let i = 0; i < files + 5; i++) {
      const vertical = i <= files;
      const line = vertical ? i * spacing - w : (i - files - 1) * row - h;
      fx.ribbon({ name: 'grid', space: 'ground', dur: gridLife, segments: 2,
        path: s => vertical ? [line, (2*s-1)*h] : [(2*s-1)*w, line],
        width: u => (0.075 + 0.028*fx.look.solid) * force * (1 - ease.smooth(clamp01((u-0.48)/0.49))),
        head: u => 0.5 + 0.5 * ease.outCubic(clamp01(u*6)), tail: u => 0.5 * (1-clamp01(u*6)) ** 3,
        taper: () => 1, color: ['secondary','primary','secondary'], glow: 0,
      });
    }
    // Keep all the ground ribbons contiguous. One shallow box of grit per rank
    // follows the wave of starts; the runners go on top of the whole wake.
    const runners: (() => void)[] = [];
    for (let i = 0; i < 3 * files; i++) {
      const x = (i % files + 0.5) * spacing - w;
      const y = (Math.floor(i / files) - 1) * row;
      // Split the middle rank into lanes instead of running nose to tail along one axis.
      const lane = y === 0 ? (i % 2 === 0 ? 0.33 : -0.33) : 0;
      const centre = Math.abs(x)+Math.abs(y) < 0.01;
      const angle = centre ? fx.rand.sign() * 0.78 : Math.atan2(-x,y) + lane + fx.rand.range(-0.16,0.16);
      const dx = -Math.sin(angle), dy = Math.cos(angle);
      const start = hold + fx.rand.range(0,0.23);
      const life = fx.duration - fx.rand.range(0.05,0.21);
      const run = distance * force * fx.rand.range(0.78,1.05) * (calm ? 0.28 : 1) * (centre ? 0.72 : 1);
      const bend = fx.rand.range(-0.15,0.15);
      const phase = fx.rand.angle();
      const length = size * fx.rand.range(0.92,1.04);
      const progress = (u: number) => clamp01((life*u - start)/(life-start));
      const path = (t: number): [number, number] => {
        const along = run * ease.smooth(t);
        const across = run * bend * Math.sin(Math.PI*t) ** 2;
        return [x + dx*along + dy*across, y + dy*along - dx*across];
      };
      const stride = (u: number) => Math.sin(phase + progress(u)*26) * (calm ? 0.1 : clamp01(progress(u)*6));
      fx.ribbon({ name: 'tracks', space: 'ground', dur: life, segments: 10,
        path: s => path(s), head: progress, tail: u => Math.max(0,progress(u)-0.48),
        width: u => track * force * Math.sin(Math.PI*progress(u)), taper: s => 0.55 + 0.45*s,
        color: ['secondary','primary','accent'], glow: 0.12,
      });
      runners.push(() => fx.shape(zebraBack, { name: 'zebras', space: 'ground', dur: life,
        pos: u => path(progress(u)), rot: u => angle * (calm ? 1 : ease.smooth(clamp01((u*life-start+0.14)/0.34))),
        size: u => length * (0.7 + 0.3*ease.outCubic(clamp01(u*9))) * (1 + 0.045*stride(u)) * (1-ease.smooth(clamp01((u-0.73)/0.26))),
        color: y === 0 ? 'secondary' : 'primary', color2: y === 0 ? 'primary' : 'secondary', color3: 'accent', glow: 0,
        p: { stripes, beat: stride, swish: u => 0.125*Math.sin(phase + u*(calm ? 2 : 17)) },
      }));
    }
    for (let rank = -1; rank <= 1; rank++) {
      fx.field({ name: 'grit', space: 'ground', at: hold + 0.14 + 0.045*rank, count: grit * files * fx.intensity,
        from3d: { shape: 'box', at: [0,rank*row,0.12], w: 2*w-spacing*0.7, h: 0.45, d: 0.18 },
        sprite: 'mote', emit: 0.3, dir: -rank*Math.PI/2, spread: 4.5, tilt: 0.58,
        speed: [0.75,2], drag: 2.5, gravityZ: -2.6, life: [0.29,0.52], size: [0.047,0.1],
        sizeOver: u => 1-u*u, color: ['accent','primary','secondary'], glow: 0.12,
      });
    }
    for (const draw of runners) draw();
    fx.sound('hit', { at: hold, volume: 0.32, pitch: 0.72 });
    fx.sound('hit', { at: hold + 0.18, volume: 0.19, pitch: 0.86 });
  },
});
