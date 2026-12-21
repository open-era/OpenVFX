import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
// The collars cut off both ends of the bowed bamboo strips.
const bow = (s: number) => Math.sqrt(1 - 0.86 * (2 * s - 1) ** 2);
const full = () => 1;

export default defineEffect({
  id: 'light.lantern-rib-shiver',
  title: 'Lantern rib shiver',
  category: 'light',
  use: 'Center on a hanging paper lantern when a touch sends a trembling pulse down its ribs.',
  find: {
    en: ['shiver down lantern ribs', 'paper lantern ripple', 'light trembling down bamboo ribs', 'hanging lantern shudder', 'lantern rib shimmer'],
    zh: ['灯笼骨架颤动', '纸灯笼光波', '沿灯笼竹骨向下闪光', '灯笼震颤'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.6, extent: 1.78, extentMax: 2.19,
  kind: 'pathpulse', elemental: true,
  objects: ['paper', 'ribs', 'collars', 'loop', 'tassel'],
  params: {
    radius: { default: 1.12, min: 0.76, max: 1.42, about: 'Half width of the lantern at the belly.' },
    height: { default: 1.04, min: 0.84, max: 1.28, about: 'Distance from the belly to either collar.' },
    count: { default: 7, min: 5, max: 10, about: 'Number of bowed ribs facing the viewer.' },
    width: { default: 0.055, min: 0.035, max: 0.085, about: 'Thickness of the bamboo and its luminous edge.' },
    tremor: { default: 0.075, min: 0.015, max: 0.135, about: 'Sideways flex of the ribs as the crest passes.' },
    travel: { default: 0.52, min: 0.36, max: 0.61, about: 'Share of the play the pulse takes to cross the shade.' },
    wake: { default: 0.29, min: 0.16, max: 0.42, about: 'Length of the luminous wake as a fraction of a rib.' },
    fringe: { default: 0.4, min: 0.2, max: 0.64, about: 'Length of the silk tassel beneath the foot.' },
  },
  variants: {
    festival: {
      about: 'A round red and gold lantern with a long silk tassel for a festival procession.',
      colors: ['#fa5332', '#921537', '#ffb833', '#fff6ab'], params: { radius: 1.35, height: 0.9, fringe: 0.61, count: 9 },
    },
    whisper: {
      about: 'A narrow blue lantern carries a broad, slow ripple down five delicate strips.',
      colors: ['#5cd5dc', '#153578', '#8386ec', '#e2fffe'], params: { radius: 0.8, height: 1.23, tremor: 0.025, wake: 0.41, count: 5, travel: 0.61 }, speed: 0.8,
    },
    startled: {
      about: 'A sharp knock sends a short white crest racing down stout, springy ribs.',
      params: { width: 0.08, travel: 0.36, wake: 0.18, tremor: 0.13, fringe: 0.24 }, speed: 1.25,
    },
  },
  build(fx) {
    const { radius, height, count, width, tremor, travel, wake, fringe } = fx.p as Record<
      'radius' | 'height' | 'count' | 'width' | 'tremor' | 'travel' | 'wake' | 'fringe', number>;
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const drawing = { dur: fx.duration * 0.94, alpha: (u: number) => smooth((0.97 - u) / 0.065) };
    const size = (u: number) => k * smooth(u / 0.13) * smooth((0.97 - u) / 0.2);
    const line = (w: number) => (u: number) => size(u) * w;
    const collar = radius * 0.43;
    const weight = width * Math.min(1, 10 * radius / n);
    const frame = 1.15 + 0.48 * fx.look.solid;
    const spacing = 2 * radius / (n - 1);
    const flex = tremor * Math.min(1, spacing / 0.42);
    const band = Math.min(weight * 2.8, spacing * 0.59);
    const duration = calm ? 0.61 : travel;
    const arrival = (i: number) => 0.11 + 0.072 * Math.abs(2 * i / (n - 1) - 1) + 0.012 * Math.sin(phase + i * 2.3);
    const end = arrival(Math.floor(n / 2)) + duration;
    const flat = fx.look.solid > 0;
    const paperAlpha = (u: number) => drawing.alpha(u) * (flat ? 1 : 0.72);

    fx.ribbon({ ...drawing, name: 'loop', path: (s, u) => [size(u) * collar * 0.52 * Math.cos(Math.PI * s),
      size(u) * (height + 0.1 + 0.36 * Math.sin(Math.PI * s)), 0],
      segments: 16, taper: full, width: line(0.056 * frame), color: ['secondary', 'accent', 'secondary'] });
    // Crossed upright and side glowing discs form a translucent 3D lantern core inside the curved ribs
    // while keeping the exact collar-to-collar gradient silhouette in 2D hosts.
    for (const facing of ['upright', [1, 0, 0]] as const) {
      fx.shape(disc, {
        name: 'paper', dur: fx.duration * 0.94, pos: [0, 0, 0], facing,
        size: [(u) => radius * 1.01 * size(u), (u) => height * 1.05 * size(u)],
        color: 'secondary', color2: 'primary', glow: 0.08, alpha: paperAlpha,
        p: { radius: 0.96, hole: -1, bloom: 0 },
      });
    }

    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const frontZ = Math.sqrt(Math.max(0, 1 - lane * lane));
      const delay = arrival(i);
      const front = (u: number) => (u - delay) / duration;
      const rib = (s: number, u: number): [number, number, number] => {
        const d = front(u) - s;
        const bend = calm ? 0 : flex * Math.sin(phase + i * 0.74 + 32 * d)
          * Math.exp(-32 * (d - 0.08) ** 2) * Math.sin(Math.PI * s);
        const rBow = radius * 1.045 * bow(s);
        return [
          size(u) * (lane * rBow + bend * frontZ),
          size(u) * height * (1 - 2 * s),
          size(u) * (frontZ * rBow - bend * lane),
        ];
      };
      fx.ribbon({ ...drawing, name: 'ribs', path: rib, width: line(weight * frame), taper: full, segments: 20,
        color: ['accent', 'secondary', 'accent'], glow: 0.08 });
      // A bright short crest rides a longer wake, both sampled on the exact flexed 3D rib.
      const pulse = (length: number, thickness: number, crest: boolean) => {
        const span = (u: number) => clamp(front(u)) - clamp(front(u) - length);
        fx.ribbon({ ...drawing, name: crest ? 'crest' : 'wake', segments: crest ? 5 : 8,
          path: (s, u) => rib(clamp(front(u)) - (1 - s) * span(u), u),
          taper: s => Math.sin(Math.PI * s) ** 0.6,
          width: u => size(u) * thickness * (0.35 + 0.65 * bow(clamp(front(u) - span(u) / 2)))
            * smooth(span(u) / length) * smooth((0.87 - u) / 0.09),
          color: crest ? 'core' : 'accent', glow: crest ? 0.9 : 0.32 });
      };
      pulse(wake, band, false);
      pulse(wake * 0.52, band * 0.59, true);
    }

    for (const sign of [-1, 1]) {
      const collarR = collar * 1.04;
      fx.ribbon({ ...drawing, name: 'collars', segments: 15, path: (s, u) => {
        const a = Math.PI * 2 * s;
        return [collarR * Math.cos(a) * size(u), sign * (height + 0.035) * size(u), collarR * Math.sin(a) * size(u)];
      }, width: line(0.16), taper: full, color: ['secondary', 'accent', 'secondary'] });
      fx.ribbon({ ...drawing, name: 'collars', segments: 13, path: (s, u) => {
        const a = Math.PI * 2 * s;
        return [collarR * Math.cos(a) * size(u), sign * (height + 0.11) * size(u), collarR * Math.sin(a) * size(u)];
      }, width: line(0.038), taper: full, color: 'accent' });
    }
    for (let i = -1; i <= 1; i++) {
      fx.ribbon({ ...drawing, name: 'tassel', segments: 9, taper: s => 0.6 + s,
        path: (s, u) => {
          const t = Math.max(0, u - end);
          const kick = calm ? 0 : tremor * 2.4 * Math.sin(t * 31) * Math.exp(-9 * t);
          return [size(u) * s * (i * 0.079 + kick * s),
            -size(u) * (height + 0.1 + fringe * s * (1 - Math.abs(i) * 0.15)),
            size(u) * s * (i === 0 ? 0.045 : -0.028)];
        }, width: line(0.058), color: ['accent', 'primary', 'accent'] });
    }
    fx.sound('hit', { at: 0.16, volume: 0.21, pitch: 1.4 });
  },
});
