import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

type Control = 'span' | 'stroke' | 'interval' | 'height' | 'radius' | 'turns' | 'thickness' | 'count';

function build(fx: Fx<Control>): void {
  const { span, stroke, interval, height, radius, turns, thickness, count } = fx.p as Record<Control, number>;
  const calm = fx.reduced;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const hand = fx.rand.sign();
  const lean = (fx.rand.next() - 0.5) * 0.36;
  const wingTime = interval + 0.56;
  const wingEnvelope = fade(0.1, 0.26);
  const shoulder = (t: number) => 0.38 + height * (calm ? 0.26 : 0.58 * ease.out(t / wingTime));

  // The wrist leads the tips. Each successive flight feather fans out a little later.
  for (const side of [-1, 1]) {
    for (let i = 4; i >= 0; --i) {
      const f = i / 4;
      const wing = (s: number, u: number): Vec2 => {
        const t = u * wingTime;
        const lag = (0.06 * s + 0.03 * f) * interval;
        const beat = Math.cos(TAU * clamp01((t - lag) / (2 * interval)) * 2);
        const reach = (1 - f * 0.44) * (0.48 + 0.52 * wingEnvelope(u));
        const bend = Math.sin(Math.PI * s);
        const a = calm ? 0.32 : 0.23 + stroke * beat;
        const x = 0.055 + span * (reach * s * Math.cos(a) + 0.045 * bend);
        const y = shoulder(t) + span * (s * reach * Math.sin(a) + 0.21 * bend - 0.43 * f * s ** 1.6);
        return [side * x, y];
      };
      fx.ribbon({
        name: 'wings', dur: wingTime, segments: 12, path: wing,
        width: u => span * k * (0.135 - 0.012 * f) * wingEnvelope(u),
        taper: s => Math.sin(Math.PI * s) ** 0.69 * (0.68 + s * 0.68),
        color: i === 0 ? ['secondary', 'primary', 'core'] : i % 2 ? ['secondary', 'accent', 'primary'] : ['primary', 'secondary', 'accent'],
        glow: 0.23,
      });
    }
  }

  // Two pressure fronts scoop inward from the tips just as the wings come down.
  for (let beat = 0; beat < 2; ++beat) {
    const at = interval * (beat + 0.24);
    fx.sound('whoosh', { at, pitch: 0.95 + 0.14 * beat, volume: 0.48 - 0.09 * beat });
    for (const side of [-1, 1]) {
      const y = shoulder(at) - 0.1;
      fx.ribbon({
        name: 'gust', at, dur: interval * 1.06, segments: 14,
        path: (s, u) => [side * span * (0.13 + (1 - s) * (0.82 + 0.12 * Math.sin(Math.PI * s))),
          y * (1 - s) + s * (0.16 + beat * 0.28) - span * (calm ? 0.12 : 0.28) * Math.sin(Math.PI * s) + 0.1 * u],
        head: u => ease.outCubic(clamp01(u * 1.35)), tail: u => ease.in(clamp01((u - 0.3) / 0.7)),
        width: u => thickness * k * 0.54 * Math.sin(Math.PI * u), taper: s => 0.15 + Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'accent'], glow: 0.26,
      });
    }
    fx.sprites({
      name: 'mist', at, emit: interval * 0.46, sprite: 'puff', count: count * fx.intensity,
      from: { shape: 'disc', r: radius * 0.68, at: [0, 0.12 + beat * 0.38] },
      life: [0.45, 0.82], speed: [0.1, 0.53], gravity: -(calm ? 0.8 : 1.9) * height,
      drag: 1.1, size: [thickness * 0.32, thickness * (soft ? 1.08 : 0.67)], sizeOver: keys([0, 0], [0.26, 1], [0.64, 0.76], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alpha: soft ? 0.54 : 0.82, glow: 0.1,
    });
    // A low bank rolls toward the centre with each downstroke, then joins the coil.
    fx.shape(billow, {
      name: 'vent', at: at - 0.07, dur: interval + 0.29,
      pos: u => [hand * radius * 0.34 * (1 - u) * (beat ? -1 : 1), 0.03 + (calm ? 0.22 : 0.56) * u],
      size: [u => radius * k * 1.12 * Math.sin(Math.PI * u), u => thickness * k * (1 + 1.3 * u) * Math.sin(Math.PI * u)],
      color: 'accent', color2: 'primary', color3: 'secondary', alpha: soft ? 0.68 : 1,
      p: { age: u => 0.09 + 0.8 * u, light: u => 0.42 + 0.38 * u },
    });
  }

  // A single helix seen slightly from above. The downstrokes advance its leading edge in two surges.
  const start = interval * 0.28;
  const life = 1.98 - start;
  const front = (u: number) => calm ? 0.84 + 0.16 * u :
    0.46 * ease.outCubic(clamp01(u * life / interval)) + 0.54 * ease.out(clamp01((u * life - interval) / 0.92));
  const tail = (u: number) => ease.inOut(clamp01((u - 0.41) / 0.59));
  const coil = (s: number, u: number, offset: number): Vec2 => {
    const a = phase + TAU * (turns * s - (calm ? 0.04 : 0.46) * u) + offset;
    const r = radius * (0.38 + 0.64 * Math.sin(Math.PI * s * 0.87)) * (1 + offset * 0.48);
    return [hand * r * Math.cos(a) + lean * s, height * s + 0.17 * r * Math.sin(a) + offset * 0.28 + 0.05];
  };
  const swell = keys([0, 0], [0.26, 0.88], [0.54, 1], [0.8, 0.68], [1, 0]);
  for (let i = 0; i < 9; ++i) {
    const s = (i + 0.65) / 10;
    const onset = 0.04 + s * 0.52;
    const dur = 0.39 + s * 0.04;
    const width = thickness * (1.24 + fx.rand.next() * 0.73) * k;
    const offset = (fx.rand.next() - 0.5) * 0.32;
    fx.shape(billow, {
      name: 'steam', at: start + onset * life, dur: life * dur,
      pos: u => coil(s + (calm ? 0.02 : 0.12) * u, onset + u * dur, offset),
      size: u => width * swell(u), alpha: soft ? 0.82 : 1,
      color: 'accent', color2: 'primary', color3: 'secondary',
      p: { age: u => 0.06 + u * 0.78, light: u => 0.72 * (1 - u) },
    });
  }
  const plumeFade = fade(0.12, 0.37);
  for (let j = 0; j < 3; ++j) {
    const offset = j === 0 ? 0 : j === 1 ? 0.25 : -0.43;
    fx.ribbon({
      name: j === 0 ? 'spiral' : 'wisps', at: start, dur: life, segments: Math.ceil(turns * 28),
      head: front, tail,
      path: (s, u) => coil(s, u, offset),
      width: u => thickness * k * (j === 0 ? 1 : 0.34) * plumeFade(u),
      taper: s => Math.sin(Math.PI * s) ** 0.48 * (0.82 + 0.25 * Math.sin(TAU * turns * s + phase)),
      color: j === 0 ? ['secondary', 'primary', 'accent', 'primary'] : ['primary', 'accent', 'core'],
      glow: j === 0 ? 0.16 : 0.32,
    });
  }
}

export default defineEffect({
  id: 'smoke.wingbeat-steam-spiral', title: 'Wingbeat steam spiral', category: 'smoke',
  use: 'Place at the surface of a hot spring when a winged creature takes off and pulls the steam into a rising coil.',
  find: {
    en: ['wing beats lifting steam spiral', 'flapping wings draw mist upward', 'wingbeat steam vortex', 'bird takeoff over hot spring'],
    zh: ['振翅卷起螺旋蒸汽', '扇动翅膀带起水雾', '飞鸟起飞气旋'],
  },
  events: ['jump', 'charge.release'], kind: 'vortex', objects: ['wings'], elemental: true,
  timing: 'once', duration: 2.08, center: [0, 1.27], extent: 2.12, extentMax: 2.92,
  params: {
    span: { default: 1.72, min: 1.18, max: 2.28, about: 'Reach of each wing from the shoulder.' },
    stroke: { default: 0.56, min: 0.26, max: 0.76, about: 'Swing of the outer feathers in radians.' },
    interval: { default: 0.47, min: 0.36, max: 0.62, about: 'Seconds between the two downstrokes.' },
    height: { default: 2.8, min: 2.1, max: 3.55, about: 'Height reached by the rising steam.' },
    radius: { default: 0.68, min: 0.43, max: 0.92, about: 'Radius of the widest coil.' },
    turns: { default: 2.15, min: 1.45, max: 2.85, about: 'Turns of vapour from the surface to the crest.' },
    thickness: { default: 0.21, min: 0.13, max: 0.29, about: 'Width of the main steam band and its loose puffs.' },
    count: { default: 14, min: 5, max: 27, about: 'Loose beads of mist lifted by each stroke.' },
  },
  variants: {
    swift: { about: 'Short, quick wings leave a fine tight corkscrew.', speed: 1.22, params: { span: 1.25, interval: 0.36, turns: 2.75, radius: 0.46, thickness: 0.14 } },
    greatHeron: { about: 'A broad slow wing stroke drags a heavy veil off the water.', speed: 0.83, params: { span: 2.26, interval: 0.61, radius: 0.89, thickness: 0.28, turns: 1.54, count: 25 } },
    hiddenWings: { about: 'Show only the wake beneath a flying creature already drawn by the game.', parts: { wings: { off: true } }, params: { height: 3.46, stroke: 0.34, count: 21 } },
    dragonSpiral: {
      about: 'Broad dragon-like wings beat steep, vivid multicoloured smoke into a tall, tightly winding coil.',
      colors: ['#3ff5b0', '#ffd24a', '#ff4d9d', '#b06bff'],
      speed: 0.92, glow: 1.3,
      params: { span: 2.16, stroke: 0.68, interval: 0.48, height: 3.5, radius: 0.87, turns: 2.7, thickness: 0.28, count: 24 },
    },
    dashSpiral: {
      about: 'A low horizontal corkscrew of pale air left along a dash path, with the wings and ground smoke hidden.',
      colors: ['#ffffff', '#c9f4ff', '#7adcff', '#eaffff'],
      speed: 1.05, glow: 1.3,
      params: { interval: 0.36, height: 2.4, radius: 0.46, turns: 2.85, thickness: 0.15, count: 5 },
      parts: {
        wings: { off: true }, gust: { off: true }, vent: { off: true }, mist: { off: true },
        spiral: { rotation: -Math.PI / 2, offset: [-1.2, 0.52] },
        wisps: { rotation: -Math.PI / 2, offset: [-1.2, 0.52] },
        steam: { rotation: -Math.PI / 2, offset: [-1.2, 0.52], opacity: 0.85 },
      },
    },
    shutterSteam: {
      about: 'Pale dense steam curls low and wide beneath a closing shutter gap, with the wings hidden for a vent under shutters.',
      colors: ['#ffffff', '#dfe8ec', '#aebfc7', '#f4f8fa'],
      speed: 0.86, glow: 0.8, stretch: [0.74, 1.18],
      params: { height: 2.1, radius: 0.92, turns: 1.85, thickness: 0.29, count: 27, interval: 0.5 },
      parts: { wings: { off: true } },
    },
  },
  build, reduced: build,
});
