import { defineEffect, ease, keys } from '../../core/index.ts';

type Controls = 'count' | 'radius' | 'depth' | 'tilt' | 'width' | 'interval' | 'decay' | 'grains';

function drawEchoes(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, radius, depth, tilt, width, interval, decay, grains } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const weight = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const life = 1.78 - interval;
    const surface = keys([0, 0], [0.09, 1], [0.63, 1], [1, 0]);
    const phase = fx.rand.angle();
    // Complete each echo ellipse into a true circle in a plane tipped toward the viewer by `tilt`.
    const depthArc = Math.sqrt(Math.max(0, 1 - tilt * tilt));
    // The cutaway lip follows the near rim of the mouth, bulging toward the viewer in depth.
    const rimDepth = (x: number, span: number, surf: number) =>
      Math.sqrt(Math.max(0, span * span - x * x)) * surf * 0.62;

    // A cutaway lip on either side of the point where the sound enters the ground.
    for (const side of [-1, 1]) {
      const span = radius * fx.rand.range(1.34, 1.45);
      const gap = radius * 0.38;
      for (let j = 0; j < 5; j++) {
        const x = gap + (span - gap) * (j + 0.5) / 5;
        const length = radius * fx.rand.range(0.11, 0.31) * (1 - 0.1 * j);
        const slant = fx.rand.range(-0.15, 0.15);
        fx.ribbon({
          name: 'ground', dur: 1.53, segments: 2, head: 1, tail: 0,
          color: j % 2 ? 'secondary' : ['primary', 'secondary'], glow: 0,
          path: (s, u) => {
            const xr = x + slant * s * radius;
            const surf = surface(u);
            return [side * xr * surf, -length * s * surf, rimDepth(xr, span, surf)];
          },
          width: u => (span - gap) * 0.22 * surface(u), taper: s => 1 - s,
          alpha: flat ? 1 : u => 0.72 * surface(u),
        });
      }
      fx.ribbon({
        name: 'ground', dur: 1.53, head: 1, tail: 0, segments: 16,
        path: (s, u) => {
          const xr = gap + s * (span - gap);
          const surf = surface(u);
          return [side * xr * surf, 0, rimDepth(xr, span, surf)];
        },
        width: u => width * 0.8 * weight * surface(u), taper: s => 1 - s * s,
        color: ['core', 'accent', 'secondary'], glow: 0.38, alpha: flat ? 1 : surface,
      });
    }

    // A delayed copy starts at the same mouth, not at the centre of the previous ring.
    for (let i = 0; i < n; i++) {
      const order = i / (n - 1);
      const at = order * interval;
      const r = radius * (1 - 0.24 * order) * fx.rand.range(0.97, 1.03);
      const glint = phase + i * 2.4;
      const envelope = (u: number) => Math.min(1, u * (calm ? 5 : 10)) * Math.pow(1 - u ** 2, decay);
      const thickness = (u: number) => width * weight * (flat ? 1.26 : 1.1) * (1 - 0.18 * order) * Math.sqrt(envelope(u));
      const path = (s: number, u: number): [number, number, number] => {
        const a = s * Math.PI * 2;
        const fall = calm ? 0.08 + 0.55 * order + 0.09 * u : u * u * (2 - u);
        const x = fx.look.wind * life * life * 0.035 * fall;
        const y = -depth * fx.look.gravity * fall;
        const retire = flat ? Math.min(1, (1 - u) * 4) : 1;
        const ring = r * (calm ? 0.83 : 0.68 + 0.32 * ease.outCubic(Math.min(1, u * 4))) * (1 - 0.65 * u ** 2) * retire;
        return [x + ring * Math.cos(a), y + ring * tilt * Math.sin(a), -ring * depthArc * Math.sin(a)];
      };
      fx.ribbon({
        name: i === 0 ? 'pulse' : 'echoes', at, dur: life, path, head: 1, tail: 0, segments: 32,
        width: thickness, taper: s => 0.88 - 0.26 * Math.sin(2 * Math.PI * s),
        color: ['primary', 'secondary', 'primary', 'accent', 'primary'],
        alpha: flat ? 1 : u => envelope(u) * (1 - 0.35 * order), glow: 0.55,
      });
      fx.ribbon({
        name: 'highlights', at, dur: life, path, head: 1, tail: 0, segments: 32,
        width: u => 0.48 * thickness(u), taper: s => Math.cos(2 * Math.PI * s + glint) ** 4,
        color: 'core', alpha: flat ? 1 : envelope, glow: 0.85,
      });
      fx.sound('hit', { at, pitch: 1.32 - 0.65 * order, volume: 0.32 * (1 - 0.72 * order) });
    }

    fx.sprites({
      name: 'grit', sprite: 'shard', count: grains * fx.intensity, emit: interval,
      from: { shape: 'line', from: [-0.63 * radius, 0], to: [0.63 * radius, 0] },
      life: [0.36, 0.72], gravity: calm ? 1.6 : 1.55 * depth / (0.72 ** 2),
      size: [0.036, 0.074], sizeOver: keys([0, 0], [0.14, 1], [0.6, 0.72], [1, 0]),
      spin: [-3, 3], color: ['accent', 'primary', 'secondary'], glow: 0.3,
      depthOffset: p => (p.r[3] - 0.5) * 1.15 * p.u,
    });
  };
}

export default defineEffect({
  id: 'energy.sinking-echoes', title: 'Sinking echoes', category: 'energy',
  use: 'Place at ground level when a footfall or sonar ping sends fading circles of sound down into the earth.',
  find: {
    en: ['fading echo circles falling underground', 'sound rings sinking below ground', 'descending sonar pulses', 'subterranean ripples'],
    zh: ['落入地下逐渐消失的回声圆环', '向下沉的声波', '地下声呐脉冲'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.84, elemental: true,
  extent: 1.82, extentMax: 2.38, center: [0, -1.08], kind: 'rings', objects: ['ground'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of pulses including the first strike.' },
    radius: { default: 1.12, min: 0.72, max: 1.48, about: 'Radius of the leading circle at the surface.' },
    depth: { default: 2.62, min: 1.55, max: 3.12, about: 'Distance below the ground where each echo dies.' },
    tilt: { default: 0.31, min: 0.16, max: 0.52, about: 'Apparent height of the rings relative to their diameter.' },
    width: { default: 0.115, min: 0.068, max: 0.17, about: 'Band width at the first pulse.' },
    interval: { default: 0.72, min: 0.48, max: 0.91, about: 'Seconds between the first and last pulse.' },
    decay: { default: 1.1, min: 0.58, max: 2.2, about: 'How quickly the ground absorbs each wave.' },
    grains: { default: 18, min: 5, max: 36, about: 'Loose grains shaken free at the surface.' },
  },
  variants: {
    deepWell: { about: 'Thin blue echoes drop slowly down a narrow well.', speed: 0.72, colors: ['#49bcff', '#3454bc', '#94ffef'], params: { depth: 3.12, radius: 0.78, count: 5, width: 0.083, decay: 0.72 } },
    tremor: { about: 'A heavy impact sends two broad amber waves through loose earth.', colors: ['#ffa029', '#c45329', '#ffe589'], params: { count: 2, radius: 1.4, width: 0.17, grains: 36, tilt: 0.22 }, speed: 1.25 },
    sonar: { about: 'A clean train of green sonar rings scans beneath an existing floor.', parts: { ground: { off: true }, grit: { off: true } }, colors: ['#39fac0', '#088e87', '#bbff72'], params: { count: 6, tilt: 0.18, interval: 0.9, width: 0.09 } },
    vignette: {
      about: 'Big sound rings flare pale on the bright side and sink into a deep violet shadow band that darkens the screen edges.',
      colors: [{ at: 0, color: '#eef8ff' }, { at: 0.15, color: '#9cc4ff' }, { at: 0.32, color: '#392a86' }, { at: 0.52, color: '#0d0820' }, { at: 0.78, color: '#0b0718' }, { at: 1, color: '#eef8ff' }],
      scale: 1.55,
      glow: 0.82,
      params: { count: 5, radius: 1.48, depth: 1.75, tilt: 0.22, width: 0.16, interval: 0.84, decay: 0.58 },
      parts: { ground: { off: true }, grit: { off: true } },
    },
  },
  build: drawEchoes(false), reduced: drawEchoes(true),
});
