import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Controls = 'radius' | 'rise' | 'columnHeight' | 'crown' | 'spin' | 'width' | 'count' | 'travel';
const duration = 2.6;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

function build(fx: Fx<Controls>) {
  const { radius, rise, columnHeight, crown, spin, width, count, travel } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const drift = fx.rand.angle();
  const weight = Math.pow(fx.intensity, 0.25);
  const opening = (u: number) => smooth(u / (calm ? 0.22 : 0.11));
  const body = (u: number) => opening(u) * (1 - smooth((u - travel) / (0.95 - travel)));
  const strand = (u: number) => opening(u) * (1 - smooth((u - 0.74) / 0.23));
  const advance = (u: number) => calm ? 1 : Math.min(1, u / travel);
  const clear = (u: number) => calm ? 0 : smooth((u - 0.54) / 0.43);
  const sweep = (s: number) => TAU * 1.5 * s + 0.18 * Math.sin(TAU * s + drift);
  const axis = (s: number, side: number) => side * radius * Math.cos(sweep(s)) + 0.1 * Math.sin(phase + s * TAU) * s;
  const flare = (s: number, u: number) => crown * body(u) * (0.1 + 0.9 * s ** 1.45)
    * (1 + 0.1 * Math.sin(21 * s + phase + (calm ? 0 : u * 8)) + 0.06 * Math.cos(s * 37 + drift));
  // Both tips run on the same rising helix, half a turn apart. The signed
  // depth also cuts a little window in whichever wake passes behind.
  for (const side of [-1, 1]) {
    const tone = side === 1 ? 'primary' : 'accent';
    const x = (s: number) => axis(s, side);
    const z = (s: number) => side * radius * Math.sin(sweep(s));
    const y = (s: number) => s * rise + 0.1;
    const gap = (s: number) => smooth((z(s) / radius + 1) * 14);
    fx.shape(ring, {
      name: 'scours', space: 'ground', pos: [x(0), z(0)], dur: duration * 0.44,
      size: u => crown * (0.4 + 0.91 * ease.out(u)) * (1 - smooth((u - 0.5) * 2)),
      p: { radius: 0.58, width: 0.13, bloom: 0.2 }, color: 'secondary', color2: tone,
    });
    for (const edge of [false, true]) {
      fx.ribbon({
        name: edge ? 'ridges' : 'trails', dur: duration, segments: 38,
        head: advance, tail: clear, alpha: u => 1 - smooth((u - 0.85) / 0.1),
        path: s => [x(s) + (edge ? 0.26 * width : 0), y(s) + (edge ? 0.18 * width : 0)],
        taper: s => gap(s) * (0.65 + 0.35 * s) * (1 + 0.11 * Math.sin(53 * s + phase)),
        width: u => width * (edge ? 0.29 : 1) * strand(u) * weight,
        color: edge ? tone : ['secondary', tone, 'secondary', tone], glow: edge ? 0.28 : 0.04,
      });
    }
    // Short-lived sprays stay behind as the tip passes each station in space.
    const sprays = calm ? 4 : 7;
    for (let i = 0; i < sprays; i++) {
      const s = (i + 0.35) / sprays;
      fx.sprites({
        name: 'grit', sprite: 'mote', at: duration * (calm ? 0.1 : travel * s),
        count: count * fx.intensity / sprays, emit: calm ? 1.4 : 0.18, life: [0.24, 0.46],
        from: { shape: 'disc', at: [x(s), y(s)], r: width * 0.87 },
        flight: { from3d: { shape: 'sphere', at: [x(s), y(s), z(s)], r: width * 0.87 } },
        speed: calm ? [0.04, 0.16] : [0.23, 1.12], drag: 1.7, gravity: calm ? 0.3 : 1.8,
        size: [0.044, 0.109], sizeOver: keys([0, 0.5], [0.15, 1], [0.61, 0.8], [1, 0]),
        color: ['core', tone, 'secondary'], glow: 0.16,
      });
    }
  }

  for (const side of [-1, 1]) {
    const tone = side === 1 ? 'primary' : 'accent';
    const twist = (u: number) => phase + side * TAU * spin * (calm ? 0.025 : u);
    // Shed clumps from the lip at successive phases, along its tangent.
    const stations = calm ? 5 : 18;
    for (let i = 0; i < stations; i++) {
      const u = calm ? 0.2 : (i + 1) / stations * travel;
      const s = 0.55 + 0.42 * Math.sin(phase + i * 2.4) ** 2;
      const lag = advance(u) * (1 - 0.095 * s * body(u));
      const a = twist(u) + side * TAU * (3.38 * s - 0.52 * s * s) + (calm ? i : 0);
      const r = flare(s, u);
      const x = axis(lag, side) + r * Math.cos(a);
      const y = 0.1 + advance(u) * rise + body(u) * columnHeight * s + r * 0.23 * Math.sin(a);
      const z = side * radius * Math.sin(sweep(lag)) + r * Math.sin(a);
      fx.sprites({
        name: 'drift', sprite: 'puff', at: u * duration, count: count * fx.intensity * 1.5 / stations,
        emit: calm ? 1.36 : 0.095, life: [0.19, 0.39],
        from: { shape: 'disc', at: [x, y], r: crown * 0.29 },
        flight: { from3d: { shape: 'sphere', at: [x, y, z], r: crown * 0.29 }, tilt: side * Math.cos(a) },
        dir: side * Math.sin(a) > 0 ? Math.PI : 0, spread: 1.5,
        speed: calm ? 0.07 : [0.32, 1.48], drag: 1.4, gravity: 2.4,
        size: [0.048, 0.13], sizeOver: keys([0, 0.3], [0.22, 1], [0.57, 0.86], [1, 0]),
        color: ['core', tone, 'secondary'], alpha: 0.8,
      });
    }
    // The upper lip lags the foot as it changes direction. Each pass is a
    // different pitch on the cone, from its shaded belly to its torn rim.
    for (const [band, offset, thickness] of [[0, 0, 0.24], [1, 2.8, 0.145], [2, 0.55, 0.07]] as const) {
      fx.ribbon({
        name: band === 2 ? 'crests' : 'funnels', segments: 48, dur: duration, head: 1,
        tail: u => smooth((u - 0.86) / 0.09), alpha: u => 1 - smooth((u - 0.86) / 0.09),
        path: (s, u) => {
          const progress = advance(u);
          const lag = progress * (1 - 0.095 * s * body(u));
          const a = twist(u) + offset + side * TAU * (3.38 * s - 0.52 * s * s);
          const r = flare(s, u) * (band === 1 ? 1.08 : 1);
          return [axis(lag, side) + r * Math.cos(a), 0.1 + progress * rise + body(u) * columnHeight * s + r * 0.23 * Math.sin(a)];
        },
        width: u => thickness * weight * body(u) * columnHeight / 1.46,
        taper: s => (0.48 + 0.76 * s) * smooth((1 - s) / 0.08) * (1 + 0.26 * Math.sin(s * 59 + offset + phase)),
        color: band === 0 ? ['secondary', tone, 'secondary'] : band === 1 ? tone : ['primary', 'core', tone],
        glow: band === 2 ? 0.34 : 0.04,
      });
    }
    const endX = side * radius * Math.cos(sweep(1)) + 0.1 * Math.sin(phase);
    fx.field({
      name: 'drift', sprite: 'puff', count: count * 0.35 * fx.intensity,
      at: duration * (calm ? 0.14 : travel - 0.03), emit: calm ? 1.35 : 0.13,
      from3d: { shape: 'cone', at: [endX, rise + columnHeight * 0.32, side * radius * Math.sin(sweep(1))],
        r: crown * 0.94, h: columnHeight * 0.7 },
      life: [0.25, 0.43], gravity: 1.8, drag: 1.3, speed: calm ? 0.08 : [0.2, 0.95],
      size: [0.06, 0.14], sizeOver: keys([0, 0], [0.27, 1], [1, 0]),
      color: [tone, 'secondary'], alpha: 0.63,
    });
  }
  fx.sound('whoosh', { volume: 0.45, pitch: 0.69 });
  fx.sound('sweep', { at: duration * travel * 0.65, volume: 0.32, pitch: 0.88 });
}

export default defineEffect({
  id: 'earth.braided-dust-devils', title: 'Braided dust devils', category: 'earth',
  use: 'Place between two patches of loose sand when twin whirlwinds spring up and weave their trails together.',
  find: {
    en: ['two sand whirlwinds braid trails', 'twin dust devils', 'intertwined sand tornadoes', 'double desert vortex', 'braided dust trails'],
    zh: ['双沙旋风交织拖尾', '两股沙尘龙卷风', '交缠沙柱', '沙尘双涡旋'],
  },
  events: ['dash'], timing: 'once', duration, elemental: true,
  extent: 2.85, extentMax: 3.8, center: [0, 2.15], kind: 'vortex', objects: [],
  params: {
    radius: { default: 0.94, min: 0.72, max: 1.32, about: 'Distance of each funnel from the common axis.' },
    rise: { default: 2.85, min: 2.15, max: 3.4, about: 'Height climbed by the paired tips.' },
    columnHeight: { default: 1.65, min: 1.18, max: 2.05, about: 'Height of the flared spinning sand above each tip.' },
    crown: { default: 0.72, min: 0.45, max: 0.88, about: 'Radius of each whirlwind at its open lip.' },
    spin: { default: 4.2, min: 1.8, max: 6.2, about: 'Revolutions of the sand around each funnel during a play.' },
    width: { default: 0.19, min: 0.12, max: 0.28, about: 'Thickness of the two braided wakes.' },
    count: { default: 96, min: 42, max: 164, about: 'Grains of sand thrown from each trail.' },
    travel: { default: 0.69, min: 0.55, max: 0.76, about: 'Share of the play spent climbing before the crowns unravel.' },
  },
  variants: {
    dune: { about: 'Broad ochre funnels shed heavy bands of sand in a desert gale.',
      colors: ['#dc9744', '#8e4a27', '#ffce74', '#fff1b9'], params: { width: 0.26, crown: 0.85, count: 150, radius: 1.21 } },
    spindles: { about: 'Tall narrow funnels race up in a pair of fine, fast twists.',
      params: { spin: 5.9, crown: 0.48, rise: 3.35, columnHeight: 2, width: 0.13 }, speed: 1.22 },
    ash: { about: 'A low, slow pair of ash eddies blows apart over scorched ground.',
      colors: ['#928687', '#52414c', '#c5b8af', '#ffe3bd'], speed: 0.78, params: { rise: 2.19, spin: 2, columnHeight: 1.26, count: 158 } },
  },
  build, reduced: build,
});
