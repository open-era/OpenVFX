import { defineEffect, ease } from '../../core/index.ts';
import { swingLeaf } from '../../shapes/swing-leaf.ts';

const smooth = (u: number) => ease.smooth(Math.min(1, Math.max(0, u)));

export default defineEffect({
  id: 'nature.swinging-leaves-arc', title: 'Swinging green leaves arc', category: 'nature',
  use: 'Play at the centre of a sweeping melee strike to swing a crescent of leaves across the target.',
  find: {
    en: ['swinging green leaves arc', 'leaf swing', 'sweeping foliage crescent', 'fluttering leaf slash', 'pendulum of leaves'],
    zh: ['绿叶摆动弧线', '弧形叶片挥击', '树叶横扫', '绿叶斩', '飞叶弯月'],
  },
  kind: 'sweep', objects: [], events: ['attack.melee'], elemental: true,
  timing: 'once', duration: 1.4, extent: 2.28, extentMax: 3.08,
  params: {
    radius: { default: 1.62, min: 1.26, max: 2.1, about: 'Distance from the pivot to the central swish.' },
    arc: { default: 2.62, min: 1.95, max: 3.28, about: 'Opening angle of the swing in radians.' },
    count: { default: 10, min: 6, max: 12, about: 'Number of leaf blades carried along the arc.' },
    leafSize: { default: 0.32, min: 0.22, max: 0.41, about: 'Half length of the main leaves.' },
    spread: { default: 0.23, min: 0.12, max: 0.37, about: 'Separation of the leaves from the curved wake.' },
    swingTime: { default: 0.74, min: 0.55, max: 0.9, about: 'Seconds to reach the far side before rocking back.' },
    width: { default: 0.09, min: 0.045, max: 0.16, about: 'Thickness of the wind line between the leaves.' },
    pollen: { default: 5, min: 2, max: 9, about: 'Grains released at each bend in the swing.' },
  },
  variants: {
    spring: { about: 'A quick, tight flick of small lime leaves for a light strike.', speed: 1.28,
      colors: ['#7ae730', '#218441', '#dbff78'], params: { count: 8, radius: 1.3, leafSize: 0.25, arc: 2.1 } },
    autumn: { about: 'Large copper leaves turn back slowly on a broad gust.', speed: 0.8,
      colors: ['#ff8425', '#ac3517', '#ffda49'], params: { count: 9, arc: 3.2, leafSize: 0.4, spread: 0.34 } },
    willow: { about: 'A deep green fan of narrow, closely spaced leaves sweeps a long distance.',
      colors: ['#20c979', '#066950', '#93f2ac'], params: { count: 12, radius: 2, leafSize: 0.26, width: 0.05, spread: 0.15 } },
  },
  build(fx) {
    const { radius, arc, count, leafSize, spread, swingTime, width, pollen } = fx.p as Record<
      'radius' | 'arc' | 'count' | 'leafSize' | 'spread' | 'swingTime' | 'width' | 'pollen', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.13, 0.13);
    const phase = fx.rand.range(0, 6.28);
    const dur = 1.32;
    const natural = !fx.recoloured('leaves') && !fx.look.element;
    // The pendulum swings in a tilted plane, with the low point nearest the viewer.
    const angle = (s: number) => (s - 0.5) * arc + lean;
    const point = (s: number, offset: number, depth: number): [number, number, number] => {
      const a = angle(s);
      const r = radius + offset;
      return [r * Math.sin(a), 0.63 * radius - 0.92 * r * Math.cos(a), 0.392 * r * Math.cos(a) + depth];
    };
    const projection = (s: number, offset: number, depth: number): [number, number] => {
      const [x, y, z] = point(s, offset, depth);
      return [x, y - z * 0.17];
    };
    // The tip accelerates first. The tail catches it on the return stroke.
    const sweep = (s: number, u: number) => {
      const t = u * dur;
      if (calm) return 0.05 + 0.84 * s + 0.06 * smooth(u);
      const head = 0.11 + 0.89 * smooth(t / swingTime) - 0.23 * smooth((t - swingTime) / (dur - swingTime));
      const tail = 0.63 * smooth((t - swingTime * 0.56) / (dur - swingTime * 0.7));
      return tail + (head - tail) * s;
    };
    const envelope = (u: number) => smooth(u / 0.16) * smooth((0.95 - u) / 0.3);
    const stem = fx.recoloured('wake') || fx.look.element ? 'secondary' : 'good';
    for (const lane of [-1, 1, 0]) {
      fx.ribbon({ name: lane ? 'filaments' : 'wake', dur, segments: 42,
        path: (s, u) => projection(sweep(s, u), lane * spread * (0.45 + 0.42 * Math.sin(5 * s + u * 3)), lane * 0.09),
        width: u => width * k * (lane ? 0.36 : 1) * envelope(u), taper: s => Math.sin(Math.PI * s) ** 0.65,
        color: lane ? ['secondary', 'primary', 'accent'] : ['primary', stem, stem, 'core', stem], glow: 0.28,
      });
    }
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const s = (i + fx.rand.range(0.17, 0.83)) / n;
      const side = i % 2 ? -1 : 1;
      const depth = fx.rand.range(-0.23, 0.23);
      const start = (1 - s) * 0.31;
      const wave = phase + i * 2.4;
      const roll = (u: number) => Math.sin(wave + (calm ? 0.7 : 8) * u);
      const scale = leafSize * fx.rand.range(0.77, 1.13) * (1 + depth * 0.4) * Math.sqrt(k);
      const tilt = side * fx.rand.range(0.45, 1.01);
      const lane = side * spread * fx.rand.range(0.72, 1.18);
      fx.shape(swingLeaf, {
        name: 'leaves', dur,
        pos: u => projection(sweep(s, u), lane * (0.94 + 0.29 * roll(u)), depth),
        rot: u => angle(sweep(s, u)) + tilt + roll(u) * 0.43,
        size: u => scale * smooth((u - start) / 0.16) * smooth((0.98 - (1 - s) * 0.21 - u) / 0.28),
        color: natural ? 'good' : i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'secondary' : 'primary',
        color2: natural ? 'good' : i % 3 === 1 ? 'primary' : 'secondary', color3: 'core',
        p: { fold: u => 0.82 + 0.27 * roll(u), bend: u => side * 0.16 + roll(u) * 0.08 }, glow: 0.07,
      });
    }
    const grain = Math.sqrt(leafSize / 0.32) / Math.sqrt(fx.look.chunk);
    for (let i = 0; i < 5; i++) {
      const at = swingTime * (0.28 + 0.15 * i);
      const s = sweep(0.91, at / dur);
      fx.sprites({ name: 'pollen', sprite: 'mote', at, count: pollen * fx.intensity,
        from: { shape: 'disc', at: projection(s, 0, 0), r: spread * 0.84 },
        flight: { from3d: { shape: 'sphere', at: point(s, 0, 0), r: spread * 0.84 }, dragZ: 2 },
        life: [0.29, 0.53], speed: calm ? 0.17 : [0.3, 1.25], drag: 2, gravity: 1.6,
        size: [0.055 * grain, 0.098 * grain], sizeOver: u => smooth(u / 0.13) * (1 - u * u),
        color: ['core', 'secondary', 'secondary', 'accent'], glow: 0.61,
      });
    }
    fx.sound('whoosh', { at: 0.28 * swingTime, pitch: 1.17, volume: 0.45 });
  },
});
