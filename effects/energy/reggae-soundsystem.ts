import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { airRings, speakerCone } from '../../shapes/energy-reggae-soundsystem.ts';

/** Three seconds of beats, a whole number of drawings at 12 and 15 fps, so stepped themes loop exactly. */
const PERIOD = 3;
/** How quickly a kick's push dies away, per second. */
const DECAY = 9;
/** The grille's pull on dust, in units per second squared per unit of distance, at dustPull 1. */
const PULL = 7;

interface Mote { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number }
interface State { motes: Mote[]; k: number }

type ParamKey =
  | 'beats' | 'coneRadius' | 'coneTravel' | 'bassDepth'
  | 'airReach' | 'airLife' | 'airRings' | 'ringWidth'
  | 'dustCount' | 'dustPull';

function compose(fx: Fx<ParamKey>, calm: boolean): void {
  const beats = Math.round(fx.p.beats);
  const rings = Math.round(fx.p.airRings);
  const { coneRadius, coneTravel, bassDepth, airReach, airLife, ringWidth, dustPull } = fx.p;
  const beatT = PERIOD / beats;
  const bass = (): number => Math.max(0, fx.input('bass', 1));
  const motionScale = calm ? 0.35 : 1;
  // One kick's push over a bar: a quick attack and a decay, the even beats heavier.
  const env = (u: number): number => {
    const t = u * PERIOD;
    const k = Math.floor(t / beatT + 1e-6);
    const bt = t - k * beatT;
    return (k % 2 === 0 ? 1 : 0.65) * Math.exp(-bt * DECAY) * Math.min(1, (bt + 0.01) / 0.04);
  };
  const coneHalf = coneRadius / 0.8;
  const rimR = coneRadius * 1.1;
  const wobbleDepth = bassDepth * motionScale;
  const half = rimR + airReach + ringWidth + wobbleDepth * 0.35 + 0.25;
  const swell = (u: number): number => coneHalf * (1 + coneTravel * 0.5 * motionScale * env(u) * bass());
  // Close cleanly before the end of release so flat themes and light backgrounds leave no ghost.
  const shut = keys([0, 1], [0.55, 0], [1, 0]);
  const close = { size: shut, alpha: shut };

  // ---- the air: rings of pressure leaving the rim on every kick, surging forward in Z from the cone mouth.
  fx.shape(airRings, {
    name: 'air', facing: 'upright',
    pos: (u) => [0, 0, 0.24 * coneRadius + 0.16 * airReach * motionScale * env(u) * bass()],
    size: half, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.75,
    p: {
      period: PERIOD, beats, life: airLife, r0: rimR, reach: airReach, wobble: wobbleDepth, count: rings, spacing: 0.32,
      width: ringWidth, live: () => bass(),
    },
    close: { alpha: shut, p: { live: shut } },
  });

  // ---- the cone: 7 tapered upright slices forming a deep speaker horn that punches forward with each kick.
  for (let slice = -6; slice <= 0; slice += 1) {
    const t = slice / 6;
    const scale = 1 - 0.48 * t * t;
    const punchWeight = 1 - Math.abs(t) * 0.65;
    fx.shape(speakerCone, {
      name: 'cone', facing: 'upright',
      pos: (u) => [0, 0, slice * 0.08 * coneRadius + 0.55 * coneTravel * coneRadius * motionScale * env(u) * bass() * punchWeight],
      size: (u) => swell(u) * scale,
      color: 'primary', color2: 'secondary', color3: 'core', glow: slice === 0 ? 0.25 : 0,
      p: { radius: 0.8, cap: 0.34, grooves: 4, push: (u) => env(u) * bass() * motionScale, bulge: coneTravel * 2 },
      close,
    });
  }

  // ---- the surround: the rim the cone hangs in, seated forward of the speaker horn mouth.
  fx.shape(ring, {
    name: 'rim', facing: 'upright',
    pos: (u) => [0, 0, 0.04 * coneRadius + 0.55 * coneTravel * coneRadius * motionScale * env(u) * bass()],
    size: (u) => swell(u) * 1.2, color: 'accent', color2: 'core', glow: 0.5,
    p: { radius: 0.725, width: 0.095, bloom: 0.55 },
    close,
  });

  // ---- dust: specks thrown off the rim by each kick, drawn back toward the grille.
  const spawn = (s: State, idx: number, io: SimIo, rng: RngLike): void => {
    const heavy = idx % 2 === 0 ? 1 : 0.65;
    const dustScale = calm ? 0.45 : 1;
    const n = Math.round(fx.p.dustCount * dustScale * io.input('dust', 1) * io.intensity * io.density * (0.5 + 0.5 * heavy));
    for (let i = 0; i < n && s.motes.length < 160; i += 1) {
      const a = rng.angle();
      const sp = rng.range(1.2, 3.2) * bassDepth * heavy * (calm ? 0.5 : 1);
      s.motes.push({
        x: Math.cos(a) * rimR, y: Math.sin(a) * rimR, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        age: 0, life: rng.range(0.8, 1.3), r: rng.next(),
      });
    }
  };
  fx.sim<State>({
    name: 'dust',
    init: () => ({ motes: [], k: -1 }),
    step: (s, dt, t, rng, io) => {
      const cur = Math.floor((t + dt) / beatT + 1e-4);
      while (s.k < cur) {
        s.k += 1;
        if (!io.stopped) spawn(s, ((s.k % beats) + beats) % beats, io, rng);
      }
      const floor = io.floor;
      for (let i = s.motes.length - 1; i >= 0; i -= 1) {
        const m = s.motes[i]!;
        m.age += dt;
        // Back toward the grille: a pull on the distance, so the specks curve home; thin air slows them.
        const pull = PULL * dustPull;
        m.vx += (-m.x * pull + io.wind) * dt;
        m.vy += (-m.y * pull - 0.6 * io.gravity) * dt;
        m.vx *= 1 - 2.2 * dt;
        m.vy *= 1 - 2.2 * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (floor && m.y < floor.y) {
          m.y = floor.y;
          m.vy = m.vy < 0 ? -m.vy * floor.bounce : m.vy;
        }
        if (m.age > m.life) s.motes.splice(i, 1);
      }
    },
    draw: (s: State, pen: Pen, _t: number, io: SimIo) => {
      const rel = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.28) : 1;
      if (rel <= 0.01) return;
      const soft = fx.look.edge > 0.2;
      const lowest = io.floor ? io.floor.y : -Infinity;
      for (const m of s.motes) {
        const k = m.age / m.life;
        const size = (0.075 + 0.06 * m.r) * (soft ? 1 : 1 - k * k) * rel;
        if (size >= 0.012) {
          const role = m.r < 0.25 ? 'core' : m.r < 0.5 ? 'accent' : m.r < 0.75 ? 'primary' : 'secondary';
          pen.mark({
            x: m.x, y: Math.max(lowest, m.y), size, sprite: 'mote', color: role,
            alpha: (soft ? 1 - k : 1) * rel, glow: soft ? 1 : 0, rand: m.r,
          });
        }
      }
    },
  });

  fx.sound('heavy', { loop: true, pitch: 0.7, volume: 0.25 });
}

export default defineEffect({
  id: 'energy.reggae-soundsystem',
  title: 'Speaker cone breath',
  category: 'energy',
  kind: 'rings',
  objects: ['cone', 'rim'],
  use: 'A sound system speaker thumps with the kick: the cone pushes out, rings of air wobble off its rim and dust jumps and drifts back. Play it on the speaker; live inputs "bass" and "dust".',
  find: {
    en: ['speaker', 'subwoofer', 'bass drop', 'sound system', 'kick drum', 'woofer cone', 'dub', 'bass pulse', 'sound wave rings', 'beat'],
    zh: ['音箱', '低音炮', '重低音', '喇叭', '鼓点', '声波', '节拍'],
  },
  events: ['charge.gather'],
  timing: 'reactive',
  duration: PERIOD,
  attack: 0.05,
  release: 0.6,
  extent: 3.4,
  extentMax: 5.4,
  params: {
    beats: { default: 4, min: 2, max: 8, about: 'Kicks in each three-second bar (rounded to a whole number): 2 is a slow one-drop, 8 a driving beat. Even kicks hit harder than odd ones.' },
    coneRadius: { default: 1, min: 0.6, max: 1.4, about: 'Radius of the speaker cone, in units.' },
    coneTravel: { default: 0.2, min: 0.08, max: 0.4, about: 'How far the cone and its dust cap push out on a kick, as a share of the cone.' },
    bassDepth: { default: 1, min: 0.3, max: 1.6, about: 'How deep the bass hits: wobble of the air rings, how hard dust is thrown.' },
    airReach: { default: 1.8, min: 0.8, max: 2.8, about: 'How far each ring of air spreads from the rim before it is gone, in units.' },
    airLife: { default: 1, min: 0.5, max: 1.4, about: 'Seconds a ring of air takes to spread: short is a tight thump, long lets rings of several kicks overlap.' },
    airRings: { default: 2, min: 1, max: 4, about: 'Rings of air each kick pushes out (rounded to a whole number).' },
    ringWidth: { default: 0.16, min: 0.07, max: 0.26, about: 'Thickness of each ring of air, in units.' },
    dustCount: { default: 8, min: 0, max: 24, about: 'Specks of dust each kick scatters from the rim; 0 for none. The game can scale it live with handle.set("dust", n).' },
    dustPull: { default: 1, min: 0.3, max: 2.5, about: 'How hard the grille draws scattered dust back: low lets it drift wide, high snaps it home.' },
  },
  variants: {
    dubPlate: { about: 'A heavy one-drop: two slow, deep kicks with wide wobbling rings and long drifting dust.', params: { beats: 2, bassDepth: 1.5, airReach: 2.6, airLife: 1.4, airRings: 3, coneTravel: 0.35, dustPull: 0.5 } },
    tweeter: { about: 'A small bright speaker: quick light ticks, a small cone and a few fast specks.', params: { beats: 8, coneRadius: 0.6, coneTravel: 0.1, bassDepth: 0.4, airReach: 1.1, airLife: 0.6, airRings: 1, dustCount: 3, dustPull: 2 } },
    greenGoldRed: { about: 'Roots colours: green cone, gold rings and red dust on a warm glow.', colors: ['#2eb85c', '#ffd23f', '#e63946', '#fff4c2'] },
    wall: { about: 'A stack of bass: huge cone, thick rings and heavy dust all over the place.', params: { coneRadius: 1.3, ringWidth: 0.24, dustCount: 20, airRings: 4, bassDepth: 1.4 } },
    haloRing: { about: 'A bright thick ring of glowing air pulsing out around the speaker, with no dust.', params: { airRings: 1, ringWidth: 0.26, airReach: 1.4, airLife: 1.2, bassDepth: 0.6, coneRadius: 0.8 }, colors: ['#4a3b2a', '#fff2a8', '#ffd23f', '#ffffff'], parts: { dust: { off: true } } },
    dustBeat: {
      about: 'Floating gold dust pulses outward from a tiny halo on each kick and drifts back between beats.',
      parts: { air: { off: true }, cone: { off: true }, rim: { size: 0.22 } },
      colors: ['#e59a52', '#ffc974', '#ffe3a2', '#fff6da'],
      params: { beats: 6, coneRadius: 0.6, bassDepth: 1.6, dustCount: 24, dustPull: 1.22 },
      density: 1.8, scale: 1.45, glow: 1.1,
    },
    hush: { about: 'Only the cone and its rim: no rings of air and no dust, for a quiet idle.', parts: { air: { off: true }, dust: { off: true } } },
  },
  source: 'reggae-soundsystem/cone-breath',
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
