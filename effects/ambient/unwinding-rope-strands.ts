import { defineEffect, ease, fall } from '../../core/index.ts';

const turn = 2 * Math.PI;
const duration = 1.8;
const smooth = (x: number) => {
  const a = Math.max(0, Math.min(1, x));
  return a * a * (3 - 2 * a);
};

function unwind(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { length, gauge, turns, fan, curl, release, flecks, grain } = fx.p as Record<'length' | 'gauge' | 'turns' | 'fan' | 'curl' | 'release' | 'flecks' | 'grain', number>;
  const k = Math.sqrt(fx.intensity);
  const radius = gauge * k;
  const span = length * k;
  const front = (u: number) => calm ? 0.56 - 0.2 * smooth(u / release) : 0.96 - 0.89 * smooth(u / release);
  const weight = (u: number) => smooth(u / 0.085) * (1 - smooth((u - 0.72) / 0.21));
  const close = (u: number) => 1 - smooth((u - 0.81) / 0.12);
  const axis = (s: number) => 0.18 * (s - 0.5) - 0.075 * Math.sin(Math.PI * s);
  const names = ['upperPly', 'middlePly', 'lowerPly'] as const;
  const colors = ['primary', 'secondary', 'accent'] as const;
  const drift = fx.rand.range(-0.14, 0.14);
  const sag = (s: number) => k * drift * Math.sin(Math.PI * s);

  for (let i = 0; i < 3; i++) {
    const side = 1 - i;
    const offset = i * turn / 3;
    // Ahead of the split the helix is locked. Behind it the last turn relaxes
    // into a much longer wave, with the three free ends under different tension.
    function point(s: number, u: number, seam = 0): [number, number, number] {
      const free = Math.max(0, s - front(u));
      const loose = smooth(free / 0.28);
      const pitch = s - free * loose * 0.76;
      const helix = turn * turns * pitch + offset;
      const ripple = free * 8 + offset + (calm ? 0 : u * 3);
      const braid = Math.sin(helix);
      const wave = Math.sin(ripple);
      const opening = Math.sin(Math.min(1, free * 1.12) * 1.57);
      const rise = side * fan * opening;
      const x = span * (s - 0.5) - k * loose * (side * side * 0.19 + 0.055 * wave);
      const y = k * (axis(s) + loose * (rise + curl * wave))
        + radius * (braid * (1 - 0.86 * loose) * 0.61 + seam * weight(u));
      const spread = (i === 1 ? 0.27 : -0.135) * fan * opening;
      const z = sag(s) + radius * Math.cos(helix) * (1 - 0.86 * loose) * 0.61
        + k * loose * (spread + curl * Math.cos(ripple) * opening);
      return [x, y, z];
    }
    const taper = (s: number) => (0.58 + 0.42 * smooth(s * 22)) * (1 - 0.82 * smooth((s - 0.89) / 0.11));
    const name = names[i];
    fx.ribbon({
      name, dur: duration, alpha: close, path: (s, u) => point(s, u), segments: 56,
      width: u => radius * weight(u), taper, color: colors[i]!, glow: 0,
    });
    fx.ribbon({
      name, dur: duration, alpha: close, path: (s, u) => point(s, u, 0.23), segments: 56,
      width: u => radius * 0.16 * weight(u), taper, color: [colors[i]!, 'core', colors[i]!, 'core'], glow: 0.08,
    });
    // Trace both tips through their shared root in one strip.
    fx.ribbon({
      name: 'fray', dur: duration, alpha: close, segments: 20,
      path: (q, u) => {
        const s = Math.abs(2 * q - 1), fork = q < 0.5 ? -1 : 1;
        const [x, y, z] = point(0.86 + 0.14 * s, u);
        const bend = smooth(s) * (0.12 + 0.88 * smooth((u - 0.04) / (0.5 * release)));
        return [x + k * bend * (0.09 + 0.06 * fork), y + fork * bend * radius * (1.18 + 0.4 * Math.sin(4 * s + offset)),
          z + fork * bend * radius * Math.cos(4 * s + offset)];
      },
      width: u => radius * weight(u) * 0.44, taper: q => 1 - 0.78 * Math.abs(2 * q - 1),
      color: [colors[i]!, colors[(i + 1) % 3]!], glow: 0,
    });
  }
  // Successive small releases follow the moving fork, not the free tips.
  for (let j = 0; j < 7; j++) {
    const u = (0.17 + j * 0.12) * release;
    const s = front(u);
    fx.sprites({
      name: 'fibres', at: u * duration, sprite: 'mote', count: Math.round(flecks * fx.intensity / 7),
      from: { shape: 'point', at: [span * (s - 0.5), k * axis(s)] }, life: [0.24, 0.48],
      depthOffset: p => sag(s) + (p.r[3] - 0.5) * (radius + (calm ? 0.22 : 0.85) * k * p.u),
      speed: [0.55 * k, (calm ? 0.78 : 2.25) * k], spread: turn, dir: 0, drag: 1.5,
      gravity: (calm ? 1.4 : 6.2) * k, size: [grain * k * 0.55, grain * k],
      sizeOver: fall(1, ease.in), color: ['core', 'accent', 'secondary'], glow: 0.1,
    });
  }
  fx.sound('whoosh', { at: release * 0.55, volume: 0.28 });
}

export default defineEffect({
  id: 'ambient.unwinding-rope-strands',
  title: 'Unwinding rope strands',
  category: 'ambient',
  use: 'Centre on a cord as its loose end untwists from right to left and the three plies spring apart.',
  find: {
    en: ['unwinding rope strands', 'unravel rope', 'untwist cord', 'frayed rope end', 'separating braided fibres'],
    zh: ['绳股散开', '绳子松解', '绳头散开', '麻绳解捻'],
  },
  events: ['shield.break'],
  timing: 'once', duration, extent: 2.25, extentMax: 3,
  kind: 'sweep', objects: [], elemental: true,
  params: {
    length: { default: 3.8, min: 2.9, max: 5, about: 'Length of the cord before it opens.' },
    gauge: { default: 0.19, min: 0.13, max: 0.25, about: 'Thickness of an individual ply.' },
    turns: { default: 4, min: 2.5, max: 5.5, about: 'Full twists along the bound rope.' },
    fan: { default: 1.06, min: 0.66, max: 1.55, about: 'How far the outside strands pull away from the centre.' },
    curl: { default: 0.19, min: 0.08, max: 0.34, about: 'Wave height left in a strand after it separates.' },
    release: { default: 0.68, min: 0.42, max: 0.76, about: 'Fraction of the play taken by the travelling split.' },
    flecks: { default: 28, min: 7, max: 119, about: 'Number of loose fibres shed from the opening twist.' },
    grain: { default: 0.052, min: 0.032, max: 0.092, about: 'Size of the pieces shaken free.' },
  },
  variants: {
    sandRope: {
      about: 'A golden sand rope unwinds slowly and crumbles into showers of loose grains.',
      colors: ['#efb253', '#a3622e', '#ffdb83', '#fff1b6'],
      params: { flecks: 119, grain: 0.073, turns: 3.3, gauge: 0.23, fan: 0.83, release: 0.75 },
      speed: 0.86,
    },
    whipcord: {
      about: 'A taut thin cord snaps open fast into three widely splayed ends.',
      params: { gauge: 0.13, turns: 5, release: 0.44, fan: 1.49, curl: 0.28 }, speed: 1.28,
    },
    hawser: {
      about: 'A heavy mooring line parts in broad slow coils with few loose fibres.',
      params: { gauge: 0.25, length: 4.6, turns: 2.6, curl: 0.33, flecks: 14 },
      colors: ['#b4e0d5', '#457796', '#619eaa'], speed: 0.72,
    },
  },
  build(fx) { unwind(fx, false); },
  reduced(fx) { unwind(fx, true); },
});
