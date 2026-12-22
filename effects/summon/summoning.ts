import { clamp01, defineEffect, ease, fall, keys, ramp, Rng } from '../../core/index.ts';
import type { Pen, SimIo } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { ignitionLoop } from '../../shapes/summon-ignition.ts';

/** The effect's length in seconds: the longest race, the longest cooling and the fade after it fit inside. */
const LENGTH = 2.6;
/** Where the loop's edge sits in the shape's box, as a share of its half-size. */
const RAD = 0.75;
/** Seconds the burnt trail takes to fade away once it has cooled. */
const FADE = 0.35;
/** How a flame's speed grows round the loop: 1 is steady, higher starts slow and arrives fast. */
const HASTE = 1.35;

interface Lick { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; r: number }
interface State { rng: Rng; licks: Lick[]; owed: number }

export default defineEffect({
  id: 'summon.summoning',
  title: 'Summoning Circles and Familiars',
  category: 'summon',
  kind: 'pathpulse',
  objects: [],
  use: 'A thin trail laid in a loop on the floor catches at one point; flames race both ways round it and meet in a brief white flare. Place it at the middle of a summoning circle, a tray or an altar.',
  find: {
    en: ['spilled line ignites', 'fuse ring', 'summoning circle ignite', 'fire ring lights', 'flame races around circle', 'spirit trail burns', 'ritual ring catches fire', 'flame meets itself'],
    zh: ['引火线', '法阵点燃', '火环', '火焰绕圈', '召唤阵点火'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: LENGTH,
  extent: 2.9,
  extentMax: 5,
  elemental: true,
  params: {
    loopSize: { default: 1.5, min: 0.8, max: 2.4, about: 'Radius of the loop of trail, in units.' },
    raceTime: { default: 0.9, min: 0.4, max: 1.2, about: 'Seconds the flames take to run half way round and meet.' },
    lineWidth: { default: 0.12, min: 0.06, max: 0.3, about: 'Width of the trail, in units.' },
    flameHeight: { default: 0.8, min: 0.3, max: 1.6, about: 'How high the flames lick above the trail, in units.' },
    flareHeight: { default: 2, min: 0.8, max: 3.4, about: 'How tall the white flare is where the flames meet, in units.' },
    squareness: { default: 0, min: 0, max: 1, about: 'Shape of the loop: 0 is a circle, 1 a rounded square tray.' },
    startAngle: { default: 1.6, min: 0, max: 6.28, about: 'Where the trail first catches, as an angle in radians from the right (1.6 is the top).' },
    flames: { default: 34, min: 8, max: 80, about: 'Flame tongues shed per second by each racing flame.' },
    sparks: { default: 14, min: 0, max: 40, about: 'Sparks thrown up by the flare: 0 for none.' },
    emberTime: { default: 0.5, min: 0.2, max: 0.9, about: 'Seconds the burnt trail glows before it cools to dark.' },
  },
  variants: {
    fuse: { about: 'A quick tight fuse: a small loop, a fast race and a small bright pop.', params: { loopSize: 1, raceTime: 0.5, lineWidth: 0.1, flareHeight: 1.3, flameHeight: 0.5, emberTime: 0.3, flames: 60, sparks: 30 } },
    tray: { about: 'A broad rounded tray of trail with a slow, fat flame and a tall flare.', params: { squareness: 1, loopSize: 2, raceTime: 1.2, lineWidth: 0.24, flameHeight: 1.2, flareHeight: 3 } },
    spirit: { about: 'A cold spirit fire: pale blue flames with a lingering glow and a shower of sparks.', colors: ['#8fe8ff', '#2f6bff', '#e6fbff'], params: { emberTime: 0.9, sparks: 40, flames: 55 } },
    witchfire: { about: 'A sickly green fire with low licks and a flare that stands very tall.', colors: ['#7dff6a', '#0b8f3a', '#d9ffb8'], params: { flameHeight: 0.4, flareHeight: 3.2, flames: 20 } },
    bare: { about: 'Only the burning trail and its flare: no flame tongues, no ring shock and no sparks.', parts: { flames: { off: true }, shock: { off: true }, sparks: { off: true } } },
    healing: { about: 'A gentle emerald and gold healing circle: a thick soft ring of light lingers on the floor with a low warm glow, a modest flare and a few drifting sparks.', colors: ['#63f29a', '#1f9e6b', '#ffe9a0'], glow: 1.6, params: { loopSize: 1.7, raceTime: 1.05, lineWidth: 0.24, flameHeight: 0.45, flareHeight: 1.7, flames: 26, sparks: 16, emberTime: 0.85 } },
  },
  source: 'summoning/spilled-line-ignition',
  build(fx) {
    const { loopSize, raceTime, lineWidth, flameHeight, flareHeight, squareness, startAngle, emberTime } = fx.p;
    const soft = fx.look.edge > 0.2;
    const R = loopSize;
    const S = R / RAD;
    const n = 2 + 3 * squareness;
    /** The trail's edge at angle th, in units. */
    const edge = (th: number): number => R / (Math.abs(Math.cos(th)) ** n + Math.abs(Math.sin(th)) ** n) ** (1 / n);
    const at = (th: number): [number, number] => [edge(th) * Math.cos(th), edge(th) * Math.sin(th)];
    /** How far each flame has run, 0..1, at t seconds: slow to catch, quick at the end. */
    const front = (t: number): number => clamp01(t / raceTime) ** HASTE;
    const meet = at(startAngle + Math.PI);
    const w = lineWidth / S;
    // The trail burns away once it has cooled (flat styles thin it as it fades).
    const done = raceTime + emberTime + 0.3;

    fx.shape(ignitionLoop, {
      name: 'trail', space: 'ground', size: S, color: 'primary', color2: 'core', color3: 'secondary', alpha: (u) => 1 - ease.in(clamp01((u * LENGTH - done) / FADE)), glow: 0.8,
      p: {
        rad: RAD, n, start: startAngle, front: (u) => front(u * LENGTH), width: w, cold: 0.55, race: raceTime, ember: emberTime,
        age: (u) => Math.max(0, u * LENGTH - raceTime),
      },
    });

    // ---- flame tongues: each racing flame sheds licks that rise and shrink, hot white at the root.
    const seed = fx.rand.int(0x7fffffff);
    const init = (): State => ({ rng: new Rng(seed), licks: [], owed: 0 });
    const step = (s: State, dt: number, t: number, io: SimIo): void => {
      const rng = s.rng;
      const live = t < raceTime ? 1 : 0;
      s.owed += fx.p.flames * io.intensity * io.density * dt * live;
      // A tongue lives about 0.45 s; buoyed by `lift` it climbs about flameHeight in that time at gravity 1.
      const lift = 10 * flameHeight * io.gravity;
      while (s.owed >= 1 && s.licks.length < 260 * io.density) {
        s.owed -= 1;
        const side = rng.sign();
        const th = startAngle + side * front(t) * Math.PI;
        const [x, y] = at(th);
        const life = rng.range(0.35, 0.55);
        s.licks.push({ x, y, vx: rng.range(-0.25, 0.25), vy: rng.range(0, 0.3), age: 0, life, size: rng.range(0.16, 0.28), r: rng.next() });
      }
      for (const p of s.licks) {
        p.age += dt;
        p.vy += lift * dt;
        p.vx += io.wind * dt;
        p.vx *= 1 - 1.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (io.floor && p.y < io.floor.y) { p.y = io.floor.y; p.vy = Math.abs(p.vy) * io.floor.bounce; }
      }
      s.licks = s.licks.filter((p) => p.age < p.life);
    };
    const draw = (s: State, pen: Pen): void => {
      for (const p of s.licks) {
        const k = p.age / p.life;
        const size = p.size * (1 - k * 0.8) * (1 + 0.2 * Math.sin(p.age * 25 + p.r * 6));
        const color = k < 0.15 ? 'core' : k < 0.6 ? 'accent' : 'primary';
        pen.mark({ x: p.x, y: p.y, size, sprite: 'puff', color, alpha: soft ? 0.9 * (1 - k * k) : 1, glow: soft ? 1 : 0, rand: p.r });
      }
    };
    fx.sim<State>({ name: 'flames', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen) => draw(s, pen) });

    // ---- the meeting: a brief white flare, a shock on the floor and a spray of sparks.
    const gx = meet[0];
    const gy = meet[1];
    fx.shape(burst, {
      name: 'flare', at: raceTime, dur: 0.32, space: 'ground', pos: [gx, gy], size: (u) => flareHeight * 0.42 * (0.4 + 0.6 * ease.outCubic(u)),
      color: 'core', color2: 'accent', alpha: fall(0.1, ease.out), glow: 1, p: { radius: 0.95, spikes: 8, sharp: 1.8, inner: 0.2, jitter: 0.4 },
    });
    fx.ribbon({
      name: 'flare', at: raceTime - 0.02, dur: 0.42, path: (s, u) => [gx + 0.06 * Math.sin(s * 7 + u * 12) * s, gy + s * flareHeight],
      head: ramp(0, 1, ease.outCubic), tail: ramp(0, 1, ease.in), width: (u) => 0.55 * Math.sin(Math.PI * clamp01(u)) ** 0.7,
      taper: (s) => 1 - s * 0.85, color: ['core', 'accent', 'primary'], alpha: 1, glow: 0.9,
    });
    fx.shape(ring, {
      name: 'shock', at: raceTime, dur: 0.4, space: 'ground', pos: [gx, gy], size: flareHeight * 0.8, color: 'secondary', color2: 'core', alpha: fall(0.15, ease.out), glow: 0.7,
      p: { radius: ramp(0.12, 0.95, ease.outCubic), width: ramp(0.2, 0.03, ease.out) },
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: fx.p.sparks * fx.intensity, at: raceTime, from: { shape: 'point', at: [gx, gy] }, life: [0.3, 0.7],
      dir: Math.PI / 2, spread: 1.4, speed: [3, 7.5], gravity: 11, drag: 1.5, size: [0.05, 0.09], aspect: [2, 4], sizeOver: fall(0.3),
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    fx.sound('whoosh', { pitch: 1.2, volume: 0.4 });
    fx.sound('explosion', { at: raceTime, volume: 0.3, pitch: 1.4 });
    fx.feel({ shake: 0.1 });
  },
});
