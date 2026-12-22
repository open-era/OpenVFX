import { clamp01, defineEffect, ease, fall, keys, ramp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param = 'reach' | 'loudness' | 'dust' | 'spacing' | 'rebound' | 'drift' | 'swirl' | 'moteSize' | 'sweep' | 'weight' | 'hang';

/** The sim's step, in seconds: drawing moves each mote on by the part of a step since the last one. */
const STEP = 1 / 60;
/** The spring that pulls a struck mote to its ring: its speed (radians a second) and damping ratio. */
const SPRING = 7;
const DAMP = 0.42;
/** How fast loose dust settles into the game's wind and gravity: the share of its speed it loses each second. */
const AIR = 1.6;
/** Seconds a struck mote flashes. */
const FLASH = 0.24;
/** Seconds a mote takes to fade away at its own end. */
const FADE = 0.4;
/** The colours a settled ring of dust is painted in, ring after ring. */
const RINGS: readonly Role[] = ['primary', 'secondary', 'accent'];
/** The pale colours dust has before the shout. */
const PALE: readonly Role[] = ['core', 'primary', 'core', 'secondary'];

interface Mote {
  x: number; y: number; vx: number; vy: number;
  /** When the front struck it: negative while it still hangs. */
  hit: number;
  r: number; ang: number; vr: number; node: number; turn: number;
  ox: number; oy: number; wx: number; wy: number;
  px: number; py: number; sx: number; sy: number;
  size: number; late: number; end: number; pale: number; ring: number; rand: number;
}
interface State { rng: Rng; motes: Mote[]; made: boolean; t: number }

/**
 * The shout. `calm` is the reduced-motion version: the same dust and the same rings, struck by a slower and softer
 * front, settling without the bounce, the echo or the flash of light along the front.
 */
function shout(fx: Fx<Param>, calm: boolean): void {
  const { reach, loudness, spacing, rebound, drift, swirl, moteSize, weight, hang } = fx.p;
  const sweep = fx.p.sweep * (calm ? 1.5 : 1);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const total = fx.duration;
  // The pale ring's box. Its front is at `reach` units when it ends, and the dust lies inside 94% of that.
  const quad = reach * 1.1;
  const field = reach * 0.94;
  const front = (t: number): number => (t < hang ? 0 : reach * ease.outCubic(clamp01((t - hang) / sweep)));

  // ---- the shout itself: a short bright breath at the mouth, then a pale ring pushed out through the dust.
  if (!calm) {
    fx.shape(disc, {
      name: 'shout', at: hang, dur: 0.3, facing: 'upright', pos: [0, 0, 0.22],
      size: ramp(0.5, 0.9 + 0.35 * loudness, ease.outExpo), color: 'core', color2: 'primary',
      alpha: fall(0.3), glow: 1, p: { radius: 0.8, bloom: 0.7 },
    });
  }
  const bandIn = 0.24 * (0.6 + 0.4 * loudness);
  const band = (share: number) => (u: number): number => (bandIn * (1 - 0.8 * ease.out(u)) * share) / quad;
  fx.shape(ring, {
    name: 'wave', at: hang, dur: sweep, facing: 'upright', pos: (u) => [0, 0, 0.14 + 0.28 * ease.outCubic(u)], size: quad, color: 'primary', color2: 'core',
    alpha: keys([0, 0.9], [0.55, 0.85], [1, 0]), glow: 0.8,
    p: { radius: (u) => Math.max(0.04, (reach / quad) * ease.outCubic(u)), width: band(1), bloom: 0.9 },
  });
  // The echo: a fainter ring that trails the front and thins out.
  if (!calm) {
    const lag = 0.16;
    fx.shape(ring, {
      name: 'echo', at: hang + lag, dur: sweep * 0.9, facing: 'upright', pos: (u) => [0, 0, -0.22 - 0.2 * ease.outCubic(u)], size: quad, color: 'secondary', color2: 'accent',
      alpha: keys([0, 0.7], [0.5, 0.6], [1, 0]), glow: 0.6,
      p: { radius: (u) => Math.max(0.03, (reach * 0.82 / quad) * ease.outCubic(u)), width: band(0.7), bloom: 0.6 },
    });
  }

  // ---- the dust: motes that hang and drift, are struck as the front reaches them, bounce, and settle into slow rings.
  // Two sims run the same simulation from the same seed, each drawing its own part: the motes and the flashes.
  const seed = fx.rand.int(0x7fffffff);
  const count = fx.p.dust * k;
  const bounce = calm ? 0 : rebound;
  const init = (): State => ({ rng: new Rng(seed), motes: [], made: false, t: 0 });
  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    s.t = t + dt;
    const rng = s.rng;
    if (!s.made) {
      s.made = true;
      const n = Math.min(240, Math.round(count * io.density));
      for (let i = 0; i < n; i += 1) {
        const d = Math.sqrt(rng.range(0.3 * 0.3, field * field));
        const a = rng.angle();
        let y = Math.sin(a) * d;
        if (io.floor && y < io.floor.y) y = io.floor.y + (io.floor.y - y) * 0.4;
        const x = Math.cos(a) * d;
        const sp = rng.range(0.05, 0.22);
        const w = rng.angle();
        s.motes.push({
          x, y, vx: Math.cos(w) * sp, vy: Math.sin(w) * sp, hit: -1, r: 0, ang: 0, vr: 0, node: 0, turn: 0,
          ox: 0, oy: 0, wx: 0, wy: 0, px: x, py: y, sx: 0, sy: 0,
          size: rng.range(0.09, 0.15), late: rng.range(0, 0.15), end: total * rng.range(0.74, 0.9),
          pale: rng.int(PALE.length), ring: 0, rand: rng.next(),
        });
      }
    }
    const f = front(t);
    const floor = io.floor;
    for (const m of s.motes) {
      // What the game's forces do to loose dust: a slow sag under gravity and a push along the wind.
      m.wx += io.wind * dt;
      m.wy -= weight * io.gravity * dt;
      m.wx *= 1 - AIR * dt;
      m.wy *= 1 - AIR * dt;
      m.ox += m.wx * dt;
      m.oy += m.wy * dt;
      let x: number;
      let y: number;
      if (m.hit < 0) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        // The front reaches it: the mote is struck, flashes, is thrown out and springs back toward its ring.
        if (f > 0 && Math.hypot(m.x, m.y) <= f) {
          m.hit = t;
          m.r = Math.hypot(m.x, m.y);
          m.ang = Math.atan2(m.y, m.x);
          const ringNo = Math.max(1, Math.round(m.r / spacing));
          m.ring = ringNo;
          m.node = ringNo * spacing + (m.rand - 0.5) * 0.08;
          m.vr = bounce * loudness * 4.5 * (0.7 + 0.6 * m.rand);
          // Neighbouring rings turn opposite ways, each slowly.
          m.turn = (ringNo % 2 === 0 ? 1 : -1) * swirl * (0.55 + 0.45 * m.rand) / Math.sqrt(ringNo);
        }
      }
      if (m.hit >= 0) {
        const goal = m.node + drift * (t - m.hit);
        m.vr += (-SPRING * SPRING * (m.r - goal) - 2 * DAMP * SPRING * m.vr) * dt;
        m.r += m.vr * dt;
        m.ang += m.turn * dt;
        x = Math.cos(m.ang) * m.r + m.ox;
        y = Math.sin(m.ang) * m.r + m.oy;
      } else {
        x = m.x + m.ox;
        y = m.y + m.oy;
      }
      if (floor && y < floor.y) {
        m.oy += floor.y - y;
        y = floor.y;
        if (m.wy < 0) m.wy = -m.wy * floor.bounce;
      }
      m.sx = (x - m.px) / dt;
      m.sy = (y - m.py) / dt;
      m.px = x;
      m.py = y;
    }
  };

  // How present a mote is: it comes in over a moment, and goes out over its own last FADE seconds.
  const presence = (m: Mote, t: number): number => ease.smooth(clamp01((t - m.late) / 0.25)) * ease.smooth(clamp01((m.end - t) / FADE));

  const drawDust = (s: State, pen: Pen, lt: number): void => {
    const since = Math.max(0, Math.min(STEP, lt - s.t));
    const t = s.t;
    for (const m of s.motes) {
      const here = presence(m, t);
      const struck = m.hit >= 0;
      const flash = struck ? Math.max(0, 1 - (t - m.hit) / FLASH) : 0;
      const x = m.px + m.sx * since;
      const y = m.py + m.sy * since;
      const size = m.size * moteSize * here * (1 + 0.8 * flash);
      const role: Role = struck ? RINGS[m.ring % RINGS.length]! : PALE[m.pale]!;
      if (here > 0 && soft) {
        pen.mark({ x, y, size: size * 3.2, sprite: 'glow', color: role, alpha: (struck ? 0.3 : 0.2) * here, rand: m.rand });
        pen.mark({ x, y, size, sprite: 'mote', color: role, alpha: (struck ? 0.95 : 0.75) * here, glow: 1, rand: m.rand });
        pen.mark({ x, y, size: size * 0.45, sprite: 'mote', color: 'core', alpha: here, glow: 1, rand: m.rand });
      } else if (here > 0) {
        pen.mark({ x, y, size, sprite: 'mote', color: role, alpha: 1, glow: 0, rand: m.rand });
        if (!pixel) pen.mark({ x, y, size: size * 0.4, sprite: 'mote', color: 'core', alpha: 1, glow: 0, rand: m.rand });
      }
    }
  };
  // The flash where the front strikes a mote: a bright cross of light that shrinks away.
  const drawGlints = (s: State, pen: Pen, lt: number): void => {
    const since = Math.max(0, Math.min(STEP, lt - s.t));
    const t = s.t;
    const life = FLASH * (calm ? 1.5 : 1);
    for (const m of s.motes) {
      const a = (t - m.hit) / life;
      const here = presence(m, t);
      if (m.hit >= 0 && a < 1 && here > 0) {
        const x = m.px + m.sx * since;
        const y = m.py + m.sy * since;
        const size = (0.14 + 0.2 * m.rand) * moteSize * loudness ** 0.5 * (1 - a) * here;
        if (soft) pen.mark({ x, y, size: size * 2.2, sprite: 'glow', color: 'accent', alpha: 0.7 * (1 - a) * here, rand: m.rand });
        pen.mark({ x, y, size, sprite: 'flare', color: 'accent', alpha: 1, glow: 1, rot: m.rand * 6.28, rand: m.rand });
      }
    }
  };
  fx.sim<State>({ name: 'dust', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt) => drawDust(s, pen, lt) });
  fx.sim<State>({ name: 'glints', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt) => drawGlints(s, pen, lt) });

  fx.light({
    name: 'wave', at: hang, dur: 0.6, color: 'primary', radius: 1.2 * reach,
    intensity: keys([0, 0.4 * loudness], [0.2, 1.2 * loudness], [1, 0]),
  });
  if (!calm) fx.feel({ at: hang, shake: Math.min(1, 0.12 * loudness) });
  fx.sound('whoosh', { at: hang, volume: Math.min(1, 0.35 + 0.3 * loudness), pitch: 1.1 - 0.15 * loudness });
  fx.sound('sparkle', { at: hang + sweep * 0.5, volume: 0.35 });
}

export default defineEffect({
  id: 'energy.sonic',
  title: 'Dust halo shout',
  category: 'energy',
  kind: 'rings',
  objects: [],
  use: 'A shout, a clap or a sonic burst in a dusty room: a pale ring sweeps through floating motes, which are struck, bounce and settle into slow rings. Play it at the mouth or the source.',
  find: {
    en: ['shout', 'scream', 'sonic', 'sound wave', 'sonic ring', 'dust', 'motes', 'echo', 'clap', 'voice', 'shockwave of sound'],
    zh: ['呐喊', '尖叫', '声波', '音波', '尘埃', '回声', '环形波'],
  },
  events: ['enemy.alert', 'charge.release', 'spell.cast'],
  timing: 'once',
  duration: 2.4,
  extent: 5.4,
  // At reach 7 the dust lies out to 6.6 units, rings settle up to half a spacing beyond, and the loudest bounce and the
  // drift of the rings add the rest.
  extentMax: 10.5,
  elemental: true,
  params: {
    reach: { default: 4.5, min: 2.5, max: 7, about: 'How far the shout carries, in units: the radius the pale ring reaches and the field of dust it strikes.' },
    loudness: { default: 1, min: 0.4, max: 2, about: 'How loud the shout is: a thicker, brighter ring, a harder bounce of every mote, bigger flashes and a stronger sound.' },
    dust: { default: 120, min: 20, max: 160, about: 'How many motes of dust hang in the air before the shout.' },
    spacing: { default: 0.8, min: 0.45, max: 1.6, about: 'The gap between the rings the motes settle into, in units: tight rings are many and close, wide rings few and far apart.' },
    rebound: { default: 1, min: 0, max: 1.6, about: 'How hard each mote bounces when the front strikes it: 0 settles smoothly with no bounce.' },
    drift: { default: 0.55, min: 0, max: 1.2, about: 'How fast the settled rings of dust drift outward, in units a second: 0 hangs them in place.' },
    swirl: { default: 0.3, min: 0, max: 1.2, about: 'How fast the rings turn, neighbouring rings the opposite way, in radians a second: 0 keeps them still.' },
    moteSize: { default: 1, min: 0.6, max: 2, about: 'How big each mote of dust is.' },
    sweep: { default: 0.6, min: 0.3, max: 1, about: 'Seconds the front takes to cross the whole field: short is a crack, long a slow swell.' },
    weight: { default: 0.4, min: 0, max: 2, about: 'How fast the dust sags under the game\'s gravity, in units a second squared: 0 floats it, 2 lets it sink at once. The game\'s own gravity always reaches it.' },
    hang: { default: 0.25, min: 0, max: 0.6, about: 'Seconds the dust hangs quietly before the shout: 0 shouts at once.' },
  },
  variants: {
    whisper: {
      about: 'A small, soft shout: a short ring, few motes and a gentle bounce.',
      params: { reach: 3, loudness: 0.5, dust: 45, rebound: 0.5, sweep: 0.8 },
    },
    shriek: {
      about: 'A piercing scream: a wide, hard ring that throws every mote and sets the rings turning fast.',
      colors: ['#ff6f91', '#b3123f', '#ffd6e0'], params: { reach: 6.5, loudness: 1.8, sweep: 0.35, rebound: 1.5, swirl: 0.9, drift: 0.7, spacing: 1.1, dust: 150 },
    },
    attic: {
      about: 'A warm, thick attic: plenty of heavy golden dust that sags, hangs close and settles into tight, still rings.',
      colors: ['#f0c57a', '#a9712a', '#fff1cf'], params: { dust: 150, weight: 1.3, drift: 0.1, swirl: 0, spacing: 0.5, moteSize: 1.3 },
    },
    canopyEcho: {
      about: 'Two faint green sound rings spread through a few drifting flecks of pollen for a quiet call in the trees.',
      colors: ['#8ec883', '#63a48b', '#a7d6a3', '#c4ddaf'], intensity: 0.55, glow: 0.18,
      parts: { shout: { off: true }, glints: { off: true }, wave: { speed: 0.65 }, echo: { speed: 0.65 } },
      params: { reach: 3.8, loudness: 0.4, sweep: 1, hang: 0.08, dust: 24, rebound: 0, drift: 0.12, weight: 0.1, moteSize: 0.65 },
    },
    spectral: {
      about: 'A cold ghostly cry: sparse pale motes that settle into wide rings and turn slowly.',
      colors: ['#9ee7ff', '#3f6bff', '#eafcff'], params: { dust: 40, spacing: 1.4, swirl: 1, drift: 0.8, moteSize: 1.4, weight: 0.15 },
    },
  },
  source: 'sonic/dust-halo-shout',
  build(fx) {
    shout(fx, false);
  },
  reduced(fx) {
    shout(fx, true);
  },
});
