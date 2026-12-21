import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { slantLight, sunMoth } from '../../shapes/sunbeam-moths.ts';

function build(fx: Fx) {
  const { count, reach, span, lean, breadth, beats, scatter, dust } = fx.p as Record<
    'count' | 'reach' | 'span' | 'lean' | 'breadth' | 'beats' | 'scatter' | 'dust', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const dx = -Math.sin(lean), dy = Math.cos(lean);
  const shaft = keys([0, 0], [0.16, 1], [0.43, 0.9], [0.72, 0.52], [1, 0]);
  const ripple = fx.rand.angle();
  const landing = (u: number) => -0.86 * k * (2.18 + 0.48 * shaft(u));
  const pool = (u: number) => k * breadth * shaft(u) * (flat ? 0.79 : 1.18);
  fx.shape(flat ? disc : glow, {
    name: 'sunspot', dur: 1.54, pos: u => [landing(u) * dx, landing(u) * dy],
    size: [pool, u => 0.21 * pool(u)], color: 'accent', color2: 'core',
    alpha: flat ? 1 : u => 0.7 * shaft(u), glow: 0.74,
    p: flat ? { radius: 0.9, hole: -0.1 } : { radius: 1, power: 1.7 },
  });
  fx.shape(slantLight, {
    name: 'sunbeam', dur: 1.54, rot: lean,
    size: [u => breadth * k * shaft(u), u => k * (2.18 + 0.48 * shaft(u))],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.64,
    alpha: flat ? 1 : u => 0.88 * shaft(u),
    p: { shift: u => ripple + u * (calm ? 0.55 : 3.6) },
  });
  fx.sprites({
    name: 'pollen', sprite: 'mote', count: dust * fx.intensity, emit: 0.58,
    from: { shape: 'line', from: [-dx * 1.46 * k, -dy * 1.46 * k], to: [dx * 1.82 * k, dy * 1.82 * k] },
    life: [0.48, 1.05], gravity: -0.44, speed: [0.08, calm ? 0.24 : 0.78], drag: 1.6,
    size: [0.028 * k, 0.064 * k], sizeOver: keys([0, 0], [0.23, 1], [0.65, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.81,
  });

  // Successive pairs leave opposite sides of the shaft, opening into separate flight lanes.
  const n = Math.min(12, Math.max(2, Math.round(count * k * (calm ? 0.56 : 1))));
  const flip = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
  for (let i = 0; i < n; ++i) {
    const side = i % 2 === 0 ? flip : -flip;
    const lane = ((Math.floor(i / 2) + 0.5) / Math.ceil(n / 2) - 0.5) * 2;
    const base = lane * 0.65 + fx.rand.range(-0.19, 0.19);
    const angle = scatter * lane + fx.rand.range(-0.1, 0.1) + 0.21;
    const flight = reach * fx.rand.range(0.74, 1.03) * (calm ? 0.58 : 1);
    const phase = fx.rand.angle();
    const at = 0.18 + fx.rand.range(0, 0.28);
    const dur = fx.rand.range(1.63, 1.92) - at;
    const rate = 2 * Math.PI * beats * dur * fx.rand.range(0.83, 1.07) * (calm ? 0.24 : 1);
    const half = k * span * fx.rand.range(0.78, 1.17);
    const open = keys([0, 0], [0.105, 1], [0.59, 0.93], [0.8, 0.69], [1, 0]);
    const bend = (u: number) => phase + u * (calm ? 3 : 10.5);
    fx.shape(sunMoth, {
      name: 'moths', at, dur, size: u => half * open(u),
      pos: u => {
        const r = flight * (calm ? u : 0.72 * ease.outCubic(u) + 0.28 * u);
        const drift = Math.sin(bend(u)) * Math.sin(Math.PI * u) * (calm ? 0.04 : 0.23);
        return [k * (base * dx + side * (r * Math.cos(angle) - drift * Math.sin(angle))),
          k * (base * dy + r * Math.sin(angle) + drift * Math.cos(angle))];
      },
      rot: u => side * (angle * 0.58 - 0.86 + (calm ? 0.08 : 0.32) * Math.cos(bend(u))),
      color: i % 3 === 0 ? 'secondary' : 'accent', color2: i % 3 === 0 ? 'primary' : 'secondary', color3: 'core',
      p: { open: u => 0.74 + (calm ? 0.1 : 0.26) * Math.cos(phase + rate * u) },
    });
  }
  fx.sound('whoosh', { at: 0.19, pitch: 1.58, volume: 0.22 });
  fx.sound('sparkle', { at: 0.32, pitch: 1.19, volume: 0.16 });
}

export default defineEffect({
  id: 'nature.sunbeam-moths', title: 'Moths bursting out of a sunbeam', category: 'nature',
  use: 'Play at the middle of a sunlit clearing when a passing character startles moths out of the light.',
  find: {
    en: ['moths bursting out of sunbeam', 'moths scattering from a shaft of sunlight', 'startled moths in sun rays', 'flock of moths flying out of light'],
    zh: ['飞蛾从阳光中炸散', '光束中惊飞的蛾群', '飞蛾飞出阳光', '日光下群蛾四散'],
  },
  events: ['debuff.clear', 'spell.cast'], kind: 'flock', objects: [], elemental: true,
  timing: 'once', duration: 2, extent: 3.05, extentMax: 4,
  params: {
    count: { default: 10, min: 5, max: 12, about: 'Number of moths startled into flight.' },
    reach: { default: 2.24, min: 1.45, max: 2.96, about: 'Distance the leading moths fly out of the beam.' },
    span: { default: 0.49, min: 0.34, max: 0.63, about: 'Half span of an open pair of wings.' },
    lean: { default: 0.45, min: -0.74, max: 0.74, about: 'Angle of the sunbeam from vertical in radians.' },
    breadth: { default: 1.28, min: 0.55, max: 1.64, about: 'Width of the spreading light and its side rays.' },
    beats: { default: 3.8, min: 1.6, max: 5.4, about: 'Wingbeats per second in free flight.' },
    scatter: { default: 0.88, min: 0.35, max: 1.27, about: 'Opening angle of each side of the flock in radians.' },
    dust: { default: 34, min: 12, max: 65, about: 'Pollen grains stirred loose from the shaft.' },
  },
  variants: {
    dawn: { about: 'A broad golden beam showers a few large silk moths over a clearing.', colors: ['#ffb538', '#783c49', '#ffedaa', '#fffde6'], params: { count: 6, span: 0.61, breadth: 1.55, beats: 2.4 } },
    startled: { about: 'A dense flock shoots out of a narrow upright sunbeam in a hurry.', speed: 1.35, params: { count: 12, span: 0.35, lean: 0.04, breadth: 0.56, reach: 2.86, scatter: 0.54 } },
    moonlit: { about: 'Slow silver moths drift through a reversed slant of blue light.', colors: ['#5083de', '#573588', '#a8edff', '#fefbff'], speed: 0.76, params: { lean: -0.68, beats: 1.9, dust: 54, scatter: 1.2 } },
  },
  build, reduced: build,
});
