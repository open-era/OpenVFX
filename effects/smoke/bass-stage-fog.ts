import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fogRoll } from '../../shapes/bass-stage-fog.ts';

type Knob = 'beats' | 'reach' | 'height' | 'width' | 'curl' | 'linger' | 'bed' | 'snap';

/** A sheet normal in effect axes (right, height, toward the viewer), turned by yaw and pitch. */
function sheet(yaw: number, pitch: number): [number, number, number] {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

function build(fx: Fx<Knob>): void {
  const { beats, reach, height, width, curl, linger, bed, snap } = fx.p as Record<Knob, number>;
  const count = Math.round(beats);
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const strength = Math.sqrt(fx.intensity);
  // 3D-first: the floor camera looks down about 0.44 rad at the stage, so a sheet tilted back by
  // that pitch faces the front lens at 0 degrees and turns as the camera orbits. The kicks stack
  // through depth in interleaved lanes, each pair rolling out to its side and sweeping toward the
  // viewer or away, with the trailing wake set behind its roller. Flat hosts ignore z and facing,
  // so the 2D projection keeps its exact place, size, colour and timing.
  const pitch = 0.44;
  const lane = reach * 0.18;
  const close = flat ? { size: keys([0, 1], [0.36, 0]) }
    : { size: keys([0, 1], [0.66, 0]), alpha: keys([0, 1], [0.58, 0]) };
  const bass = (): number => clamp01(fx.input('bass', 1));
  const sway = fx.rand.angle();
  const beat = (u: number): number => (u * count) % 1;
  const thump = (u: number): number => calm ? 0.35 : (1 - beat(u)) ** 3 * ease.out(clamp01(beat(u) * 12)) * bass();

  // A shallow bed remains between kicks. Its noise moves on a closed path, not on the repeating layer seed.
  for (const side of [-1, 1]) {
    const seed = fx.rand.range(2, 24);
    fx.shape(fogRoll, {
      name: 'floorMist', pos: [side * reach * 0.33, -0.14 * height, side * reach * 0.20],
      facing: sheet(side * 0.08, pitch + 0.14), close,
      size: [reach * 0.8, u => height * bed * strength * (0.72 + 0.32 * thump(u))],
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: flat ? 1 : 0.54, glow: 0.06,
      p: { side, seed, grain: 0.72, turn: u => 0.6 + 0.42 * thump(u),
        age: u => 0.5 + (calm ? 0.08 : 0.34) * Math.sin(2 * Math.PI * u + sway + side) },
    });
  }

  // Each pair spends just under two beats on stage. Wrapping each birth independently keeps the
  // preceding wave in flight when a fresh kick splits the mist at the centre of the floor.
  for (let i = 0; i < count; i++) {
    const phase = (u: number): number => (u * count + count - i) % count;
    for (const side of [-1, 1]) {
      const seed = fx.rand.range(1, 30);
      const lift = height * fx.rand.range(0.87, 1.11) * strength;
      const travel = reach * fx.rand.range(0.94, 1.02);
      const zLane = (i - (count - 1) / 2 + side * 0.5) * lane;
      for (const wake of [false, true]) {
        const age = (u: number): number => clamp01((phase(u) - (wake ? 0.13 : 0)) / (linger - (wake ? 0.13 : 0)));
        const out = (a: number): number => calm ? 0.34 + 0.22 * a : 1 - (1 - a) ** snap;
        const volume = (a: number): number => ease.outCubic(clamp01(a * 6)) * ease.smooth(clamp01((1 - a) / 0.46));
        const radius = (u: number): number => volume(age(u)) * (0.65 + 0.35 * bass());
        fx.shape(fogRoll, {
          name: wake ? 'wake' : 'rollers', close,
          pos: u => [side * travel * out(age(u)) * (wake ? 0.73 : 1),
            wake ? -0.16 * height : lift * (0.05 + 0.23 * Math.sin(Math.PI * age(u))),
            zLane + side * reach * (wake ? 0.05 * out(age(u)) - 0.10 : 0.13 * out(age(u)))],
          facing: sheet(side * (wake ? 0.10 : 0.17 + 0.06 * Math.sin(i * 1.9)), wake ? pitch - 0.04 : pitch + 0.02),
          size: [u => width * radius(u) * (1.09 + 0.66 * age(u)) * (wake ? 1.18 : 1),
            u => lift * radius(u) * (wake ? 0.52 : 0.64 + 0.36 * ease.out(clamp01(age(u) * 1.8)))],
          color: wake ? 'primary' : 'core', color2: wake ? 'accent' : 'primary', color3: 'secondary',
          alpha: flat ? 1 : wake ? 0.65 : 0.9, glow: wake ? 0.06 : 0.15,
          p: { side, seed: seed + (wake ? 3.4 : 0), age, grain: wake ? 1.15 : 0.95,
            turn: u => curl * (calm ? 0.38 : 0.12 + 1.6 * age(u)) },
        });
      }
    }
  }
  fx.sound('whoosh', { loop: true, pitch: 0.62, volume: 0.18 });
}

export default defineEffect({
  id: 'smoke.bass-stage-fog', title: 'Bass-driven stage fog', category: 'smoke', kind: 'fog', objects: [],
  use: 'Place at centre stage to roll fog out on each kick, setting speed to the song tempo divided by 120 and live bass from 0 to 1 for emphasis.',
  find: {
    en: ['bass pulses rolling stage fog', 'beat synced fog machine', 'kick drum fog waves', 'nightclub floor mist', 'concert smoke pulses', 'rhythmic dry ice'],
    zh: ['低音脉冲舞台雾', '鼓点烟雾', '舞台地雾', '随节拍翻滚的干冰雾', '演唱会烟雾机'],
  },
  events: ['weather.fog'], timing: 'reactive', duration: 2, attack: 0.12, release: 0.55,
  extent: 4.5, extentMax: 6.25, center: [0, 0.25],
  params: {
    beats: { default: 4, min: 2, max: 5, about: 'Number of kicks per two seconds, rounded to a whole beat.' },
    reach: { default: 3.15, min: 1.9, max: 4.4, about: 'Distance each front rolls to either side of the stage.' },
    height: { default: 1.25, min: 0.7, max: 1.9, about: 'Height of the rolling clouds above the floor.' },
    width: { default: 1.18, min: 0.7, max: 1.65, about: 'Breadth of a single curl and its trailing wake.' },
    curl: { default: 3.8, min: 1, max: 6, about: 'How tightly the lip turns back into the cloud.' },
    linger: { default: 1.78, min: 1.25, max: 1.98, about: 'Beats each wave lasts before dissolving into the bed.' },
    bed: { default: 0.52, min: 0.23, max: 0.88, about: 'Depth of the resting mist relative to the crests.' },
    snap: { default: 1.65, min: 1, max: 2.7, about: 'How quickly the bass pushes the wave out before it slows.' },
  },
  variants: {
    dryIce: { about: 'A low silver blanket rolls slowly across a wide stage.', colors: ['#9ccfe4', '#496887', '#d5edff'], params: { height: 0.77, reach: 4.1, width: 1.55, beats: 2, bed: 0.84 } },
    bassDrop: { about: 'Tall violet plumes punch out hard on a heavy downbeat.', colors: ['#ad66ed', '#422887', '#ff669d'], params: { snap: 2.6, beats: 3, height: 1.84, curl: 5.6, bed: 0.32 } },
    quickKicks: { about: 'Short, closely spaced kicks throw tight green curls over a small dance floor.', colors: ['#55e5bd', '#256c87', '#d2ec61'], params: { beats: 5, reach: 2.18, width: 0.81, linger: 1.36, height: 1 } },
    distantThunder: { about: 'Storm-grey fog swells in a slow steady roll while pale lightning glints across it.', colors: ['#6f8fb8', '#1f2b3d', '#eef6ff'], glow: 1.5, params: { beats: 3, reach: 4, height: 1.12, width: 1.42, curl: 1.8, linger: 1.96, bed: 0.84, snap: 1 } },
  },
  build, reduced: build,
});
