import { TAU, clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { RngLike, SimIo } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { spiralLeaf } from '../../shapes/wind-spiral-leaf.ts';

type Param = 'spinRate' | 'liftHeight' | 'dropAngle' | 'leafSize' | 'leaves' | 'skitter' | 'spiralWidth' | 'wisps' | 'dust' | 'flutter';

/** The whole play, in seconds: a multiple of 1/3 s, so the stepped themes land on whole drawings. */
const D = 4;
/** The leaf skitters along the ground for this long, then the updraft takes it. */
const RUN = 0.8;
/** The updraft carries it up for this long. */
const LIFT = 1.1;
/** Everything shrinks away from SHRINK to GONE. Nothing is drawn after GONE. */
const SHRINK = 3.45;
const GONE = 3.9;
/** The sim's step, in seconds. */
const STEP = 1 / 60;
/** The air's pull on a falling leaf, per second, and the gravity it falls under, in units per second squared. */
const AIR = 4.2;
const FALL = 14;

interface Leaf {
  delay: number; startX: number; axis: number; size: number; dir: number; lift: number; width: number; hops: number; side: number; phase: number;
  x: number; y: number; vx: number; vy: number; ox: number; oy: number; ovx: number; ovy: number;
  flip: number; rot: number; theta: number; depth: number; z: number; vz: number;
  state: 'wait' | 'run' | 'lift' | 'fall' | 'rest'; since: number; landed: number; restRot: number;
}
interface State { leaves: Leaf[]; t: number }

export default defineEffect({
  id: 'wind.wind',
  title: 'Leaf spiral lift',
  category: 'wind',
  kind: 'vortex',
  objects: [],
  use: 'A gust of wind made visible by a dry leaf: it skitters across the ground, catches an updraft, corkscrews up and tumbles back down. Play it where the leaf is first seen, on the ground.',
  find: {
    en: ['leaf', 'wind', 'updraft', 'spiral', 'autumn', 'gust', 'whirlwind', 'dry leaf', 'falling leaf', 'leaves blowing'],
    zh: ['落叶', '风', '上升气流', '螺旋', '秋天', '阵风', '旋风', '枯叶', '飘落'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: D,
  extent: 2.5,
  center: [0, 1.4],
  extentMax: 7.9,
  source: 'wind/leaf-spiral-lift',
  params: {
    spinRate: { default: 1.7, min: 0.8, max: 3, about: 'Turns a second the leaf makes round the column of rising air: 0.8 a lazy curl, 3 a tight whirl.' },
    liftHeight: { default: 2.8, min: 1.5, max: 5, about: 'How high the updraft carries the leaf, in units.' },
    dropAngle: { default: 28, min: -70, max: 70, about: 'The angle in degrees from straight up at which the leaf is let go and tumbles down: 0 drops it straight, positive throws it forward, negative back.' },
    leafSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the leaves; 1 is about as long as a character is wide.' },
    leaves: { default: 2, min: 0, max: 6, about: 'Other leaves swept up after the first; 0 for the one leaf alone. Rounded to a whole number.' },
    skitter: { default: 1.9, min: 1, max: 3.5, about: 'How far the leaf skitters along the ground before the updraft takes it, in units.' },
    spiralWidth: { default: 1, min: 0.5, max: 1.6, about: 'How wide the spiral is, as a share of the usual width: 0.5 a tight corkscrew, 1.6 a broad one.' },
    wisps: { default: 2, min: 0, max: 4, about: 'Streaks of air that wind up the column behind the leaf; 0 for none. Rounded to a whole number.' },
    dust: { default: 8, min: 0, max: 24, about: 'Dust kicked up where the leaf touches the ground and where the updraft catches it; 0 for none.' },
    flutter: { default: 1, min: 0, max: 2, about: 'How much the leaf sways and tips as it tumbles down; 0 drops it steady.' },
  },
  variants: {
    autumn: {
      about: 'Russet and gold leaves with a pale flash as they turn, for a classic autumn path.',
      colors: ['#d9822b', '#7a3b12', '#f2c46a', '#fff0c0'],
    },
    twister: {
      about: 'A tight, fast whirl that carries many leaves high, for a sudden dust devil.',
      params: { spinRate: 2.8, liftHeight: 4.6, spiralWidth: 0.6, leaves: 5, wisps: 4, dropAngle: 10, flutter: 1.5 }, speed: 1.15,
    },
    breeze: {
      about: 'A small, gentle lift: one leaf curls up a little way and floats back, without streaks or dust.',
      params: { spinRate: 1, liftHeight: 1.8, leaves: 0, leafSize: 0.8 }, parts: { wisps: { off: true }, dust: { off: true } }, speed: 0.8,
    },
    giant: {
      about: 'One huge leaf on a broad slow spiral that drops back heavily, for a big scene or a giant tree.',
      params: { leafSize: 1.8, spinRate: 1.1, spiralWidth: 1.5, leaves: 0, flutter: 0.4, liftHeight: 4 }, scale: 0.75,
    },
    ghost: {
      about: 'Pale, cold leaves lifted without the dust, for a haunted wood.',
      colors: ['#bfe8ff', '#4a5a9a', '#7a6cff', '#ffffff'], params: { dust: 0, wisps: 3, flutter: 1.6 }, parts: { dust: { off: true } },
    },
    greyFlakes: {
      about: 'A narrow spiral lifting small slate and ash grey flakes with thin air wisps and light dust.',
      colors: ['#b5bcc2', '#646b73', '#cfd5da', '#f0f3f6'],
      params: { spiralWidth: 0.5, spinRate: 2.5, liftHeight: 3.2, leafSize: 0.65, leaves: 6, skitter: 1.1, wisps: 3, dust: 10, dropAngle: 12, flutter: 1.4 },
      glow: 0.35, parts: { wisps: { size: 0.6 } },
    },
    dustTrail: {
      about: 'A rising swirling trail of warm chalky dust wisps, ground puffs and fine drifting dust specks.',
      colors: ['#c9b99b', '#7a6c55', '#dfd2ba', '#f2eadc'],
      params: { spiralWidth: 0.65, spinRate: 2.2, liftHeight: 3.2, leafSize: 0.6, leaves: 6, skitter: 1, wisps: 4, dust: 24, dropAngle: 0, flutter: 1.8 },
      glow: 0.15, parts: { leaf: { size: 0.45 }, dust: { size: 2 }, wisps: { size: 1.5 } },
    },
    petalGust: {
      about: 'Pink blossom petals lifted on a sweeping gust with pale wind trails and no ground dust.',
      colors: ['#f594b6', '#c64b78', '#ffd4e4', '#fff5f8'],
      params: { leaves: 6, leafSize: 0.72, wisps: 4, flutter: 1.7, spiralWidth: 1.2, liftHeight: 3.4, spinRate: 1.6, skitter: 1.6, dust: 0, dropAngle: 35 },
      parts: { dust: { off: true } },
    },
    petalWhirlwind: {
      about: 'Pink flower petals swept up inside a tight, dusty brown dirt whirlwind.',
      colors: ['#b58654', '#6b4726', '#d6b080', '#ebd5b3'],
      params: { spinRate: 2.5, liftHeight: 3.3, spiralWidth: 0.68, leaves: 6, leafSize: 0.82, skitter: 1.15, wisps: 4, dust: 24, dropAngle: 20, flutter: 1.6 },
      speed: 1.1, glow: 0.25,
      parts: {
        leaf: { colors: ['#f78ab8', '#ad3c6e', '#ffd4e8', '#fff4f9'] },
        dust: { size: 2.4 },
        wisps: { size: 1.85 },
        updraft: { size: 1.25 },
      },
    },
    carvedStone: {
      about: 'Pale weathered limestone leaves with dark chiselled shadows and a quiet flutter, like a stone relief come to life.',
      colors: ['#8f938f', '#4b4e4c', '#bfc2bc', '#dfe1dc'],
      params: { leaves: 4, leafSize: 1.25, flutter: 1.7, spinRate: 1.4, liftHeight: 2.5, spiralWidth: 1.05, skitter: 1.3, dropAngle: 22, wisps: 2, dust: 6 },
      speed: 0.92, glow: 0.05, parts: { leaf: { glow: 0.3 }, wisps: { size: 0.6 }, dust: { size: 0.8 }, updraft: { off: true } },
    },
  },
  build(fx) {
    const { leafSize: size, spinRate: spin, liftHeight: lift, skitter: run, spiralWidth: width,
      wisps: streaks, leaves: followers, flutter, dropAngle, dust: D0 } = fx.p as Record<Param, number>;
    const wisps = Math.round(streaks);
    const others = Math.round(followers);
    const dropA = (dropAngle * Math.PI) / 180;
    const drift = fx.rand.range(0.18, 0.32) * width;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const AXIS = 0;
    const Rw = 0.75 * width;
    // How far the leaf's centre is from the column at the foot of the spiral and as it climbs.
    const radius = (s: number, rf: number): number => Rw * rf * (0.55 + 0.45 * ease.out(Math.min(1, s * 3))) * (1 - 0.25 * s);
    const mouth = (rf: number): number => AXIS - Rw * rf * 0.55;

    // Where the leaf stands in the updraft, as the column's own shape: a helix that climbs fast at first and slows.
    const helix = (tau: number, lf: Leaf): { x: number; y: number; theta: number; depth: number } => {
      const s = clamp01(tau / LIFT);
      const theta = Math.PI + lf.dir * TAU * spin * (0.8 * tau + 0.2 * tau * s);
      const r = radius(s, lf.width);
      return { x: lf.axis + r * Math.cos(theta), y: lf.lift * ease.out(s), theta, depth: Math.sin(theta) * lf.dir };
    };
    const skitterAt = (tau: number, lf: Leaf): { x: number; y: number } => {
      const s = clamp01(tau / RUN);
      const end = mouth(lf.width);
      const x = lerp(lf.startX, end, s) + 0.1 * Math.sin(TAU * 2 * s + lf.phase) * (1 - s);
      return { x, y: Math.abs(Math.sin(Math.PI * lf.hops * s)) * 0.22 * (1.1 - 0.5 * s) };
    };

    // ---- the leaves: one simulation, because a leaf that falls has to answer to the game's gravity and wind. It
    // skitters on the ground, is carried up the helix (the updraft is stronger than the wind, so there it only
    // sways a little on a spring), is let go at the top at the drop angle and falls, swaying, to the ground.
    const init = (rng: RngLike): State => {
      const leaves: Leaf[] = [];
      for (let i = 0; i <= others; i += 1) {
        const hero = i === 0;
        leaves.push({
          delay: hero ? 0 : rng.range(0.08, 0.55), startX: -run * (hero ? 1 : rng.range(0.7, 1.15)) - 0.1 * i, axis: hero ? AXIS : AXIS + rng.range(-0.25, 0.25),
          size: hero ? 1 : rng.range(0.6, 0.85), dir: hero ? 1 : rng.sign(), lift: lift * (hero ? 1 : rng.range(0.55, 0.95)), width: hero ? 1 : rng.range(0.7, 1.3),
          hops: hero ? 3 : 2 + rng.int(2), side: hero ? 1 : rng.sign() * rng.range(0.4, 1.3), phase: rng.angle(),
          x: 0, y: 0, vx: 0, vy: 0, ox: 0, oy: 0, ovx: 0, ovy: 0, flip: rng.angle(), rot: 0, theta: Math.PI, depth: 0, z: 0, vz: 0,
          state: 'wait', since: 0, landed: 0, restRot: rng.range(-0.5, 0.5),
        });
      }
      return { leaves, t: 0 };
    };
    const step = (s: State, dt: number, t: number, io: SimIo): void => {
      const now = t + dt;
      s.t = now;
      const ground = io.floor ? io.floor.y : 0;
      s.leaves.forEach((lf) => {
        const tau = now - lf.delay;
        if (tau < 0) return;
        if (lf.state === 'wait') lf.state = 'run';
        lf.since += dt;
        if (lf.state === 'run' || lf.state === 'lift') {
          const running = tau < RUN;
          const climb = tau - RUN;
          if (!running && lf.state === 'run') lf.state = 'lift';
          const at = running ? skitterAt(tau, lf) : helix(climb, lf);
          const prev = running ? skitterAt(tau - dt, lf) : helix(climb - dt, lf);
          const px = at.x;
          const py = Math.max(ground, ground + at.y) + 0.06 * size * lf.size;
          // A small spring carries the game's forces: wind pushes the leaf off its path a little, gravity sags it.
          const kx = 40;
          const ax = -kx * lf.ox - 9 * lf.ovx + io.wind;
          const ay = -kx * lf.oy - 9 * lf.ovy - 1.5 * io.gravity;
          lf.ovx += ax * dt;
          lf.ovy += ay * dt;
          lf.ox += lf.ovx * dt;
          lf.oy += lf.ovy * dt;
          lf.x = px + lf.ox;
          lf.y = Math.max(ground + 0.04, py + lf.oy);
          lf.vx = (at.x - prev.x) / dt + lf.ovx;
          lf.vy = (at.y - prev.y) / dt + lf.ovy;
          if (running) {
            lf.flip += 7 * dt;
            lf.rot = 0.5 * Math.sin(TAU * 1.5 * (tau / RUN) + lf.phase) + 0.25 * Math.atan2(lf.vy, 6);
            lf.depth = 0;
            lf.z = drift * Math.sin(lf.phase + Math.PI * tau / RUN) * (1 - tau / RUN);
          } else {
            const h = helix(climb, lf);
            const z = radius(clamp01(climb / LIFT), lf.width) * h.depth;
            lf.vz = (z - lf.z) / dt;
            lf.z = z;
            lf.flip += spin * TAU * 1.1 * dt;
            lf.theta = h.theta;
            lf.depth = h.depth;
            lf.rot = 0.65 * Math.sin(h.theta) + 0.4 * Math.sin(1.3 * lf.flip);
          }
          if (climb >= LIFT) {
            // Let go: what is left of the spin sends the leaf off at the drop angle.
            lf.state = 'fall';
            lf.since = 0;
            const a = dropA * lf.side;
            lf.vx = 3 * Math.sin(a) + 0.25 * lf.vx;
            lf.vy = 0.8 * Math.cos(a) + 0.1 * lf.vy;
            lf.vz *= 0.25;
            lf.ox = 0;
            lf.oy = 0;
          }
        } else if (lf.state === 'fall') {
          const sway = Math.sin(TAU * 1.05 * lf.since + lf.phase);
          const tip = Math.cos(TAU * 1.05 * lf.since + lf.phase);
          const ax = io.wind - 1.4 * lf.vx + flutter * 11 * sway * (0.4 + 0.6 * Math.min(1, lf.since * 1.5));
          const ay = -FALL * io.gravity - AIR * lf.vy + flutter * 2 * tip;
          lf.vx += ax * dt;
          lf.vy += ay * dt;
          lf.x += lf.vx * dt;
          lf.y += lf.vy * dt;
          lf.vz += (flutter * 4 * tip - 2.4 * lf.vz) * dt;
          lf.z += lf.vz * dt;
          lf.flip += (1.2 + 3 * flutter * Math.abs(sway)) * dt;
          lf.rot = flutter * 0.9 * -tip * 0.9 + 0.35 * Math.atan2(lf.vy, 2 * Math.max(0.5, Math.abs(lf.vx))) * 0;
          lf.depth = 0;
          if (lf.y <= ground + 0.05 * size * lf.size && lf.vy <= 0) {
            lf.state = 'rest';
            lf.y = ground + 0.05 * size * lf.size;
            lf.landed = now;
            lf.since = 0;
          }
        } else {
          const k = Math.min(1, lf.since * 9);
          lf.vx *= 1 - Math.min(1, 12 * dt);
          lf.vz *= 1 - Math.min(1, 12 * dt);
          lf.z += lf.vz * dt;
          lf.x += lf.vx * dt;
          lf.rot += (lf.restRot - lf.rot) * k * 0.3;
          lf.flip += (Math.round(lf.flip / Math.PI) * Math.PI + 0.3 - lf.flip) * Math.min(1, 6 * dt);
        }
        // Held to the ground it fell to, and to where it lies after it has landed.
        if (lf.state === 'rest') lf.y = ground + 0.05 * size * lf.size;
      });
    };

    const grow = (lf: Leaf, t: number): number => {
      const born = clamp01((t - lf.delay) / 0.12);
      const away = 1 - ease.in(clamp01((t - SHRINK) / (GONE - SHRINK)));
      return born * away;
    };
    // The sim owns the forces and poses. Draw its current sample with spatial shapes:
    // raw pen depth is camera-relative and can clip a leaf on a flat host.
    type Pose = { x: number; y: number; z: number; half: number; w: number; rot: number; color: string; rib: boolean };
    const poses: (Pose | undefined)[] = [];
    const draw = (s: State): void => {
      poses.length = 0;
      s.leaves.forEach((lf, i) => {
        const k = lf.state === 'wait' ? 0 : grow(lf, s.t);
        if (k <= 0) return;
        const front = lf.state === 'lift' ? 1 + 0.18 * lf.depth : 1;
        const half = 0.55 * size * lf.size * front * k;
        const c = Math.cos(lf.flip);
        const edge = Math.abs(c);
        const wide = 0.3 + 0.7 * edge;
        const w = half * (soft ? 0.95 : 0.75) * wide;
        const dark = lf.state === 'lift' && lf.depth < -0.3 && !pix;
        // The face turned to the viewer is the main colour or the deep one; when the leaf is edge-on it flashes pale.
        const color = edge < 0.22 ? 'core' : c > 0 ? (dark ? 'secondary' : 'primary') : 'secondary';
        poses[i] = { x: lf.x, y: lf.y, z: lf.z, half, w, rot: lf.rot, color, rib: edge > 0.5 };
      });
    };
    fx.sim<State>({ name: 'leaf', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw });

    for (let i = 0; i <= others; i++) {
      // Only the broad side has a vein. The edge uses the third colour for its flash instead.
      const veined = flat && !pix;
      for (const rib of veined ? [true, false] : [false]) {
        const span = (): number => {
          const pose = poses[i];
          if (!pose || (veined && pose.rib !== rib)) return 0;
          return Math.max(pose.half, 0.05);
        };
        fx.shape(spiralLeaf, {
          name: 'leaf', color: 'primary', color2: 'secondary', color3: rib ? 'accent' : 'core',
          pos: () => {
            const pose = poses[i];
            return pose ? [pose.x, pose.y, pose.z] : [0, 0, 0];
          },
          size: () => span() * chunk, rot: () => poses[i]?.rot ?? 0, glow: soft ? 1 : 0,
          p: {
            width: () => Math.max(poses[i]?.w ?? 0, 0.05) / Math.max(span(), 0.05),
            length: () => Math.min(poses[i]?.half ?? 0, Math.max(poses[i]?.w ?? 0, 0.05) * 4) / Math.max(span(), 0.05),
            back: () => poses[i]?.color === 'secondary' ? 1 : 0,
            edge: () => poses[i]?.color === 'core' ? 1 : 0,
            mist: soft ? 1 : 0, vein: rib ? 1 : 0,
          },
        });
      }
    }

    // ---- the column of air: a tall faint glow that comes up with the leaf, and a light for the games that have one.
    if (soft) {
      fx.shape(glow, {
        name: 'updraft', at: RUN - 0.1, dur: LIFT + 1, pos: [AXIS, 0.5 * lift], size: [0.9 * width, 0.62 * lift + 0.4], color: 'accent', color2: 'core', glow: 1,
        alpha: keys([0, 0], [0.2, 0.3], [0.7, 0.2], [1, 0]), p: { power: 1.5 },
      });
    }
    fx.light({
      name: 'updraft', at: RUN - 0.1, dur: LIFT + 0.9, pos: [AXIS, 0.4 * lift], color: 'accent', radius: 2 + lift,
      intensity: keys([0, 0], [0.2, 0.7], [0.7, 0.4], [1, 0]),
    });

    // ---- streaks of air winding up the column: bands that run up the helix and thin away at its top.
    const turns = Math.max(1, Math.round(spin * 1.1));
    for (let i = 0; i < wisps; i += 1) {
      const off = (i / Math.max(1, wisps)) * TAU + 0.6;
      const rf = 1.15 + 0.25 * (i % 2);
      const dir = i % 2 === 0 ? 1 : -1;
      fx.ribbon({
        name: 'wisps', at: RUN - 0.1 + 0.06 * i, dur: LIFT + 0.7,
        path: (sx) => {
          const q = sx;
          const theta = off + dir * TAU * turns * q * 0.8;
          const r = Rw * rf * (0.8 + 0.2 * q);
          return [AXIS + r * Math.cos(theta), lift * 1.05 * ease.out(q), r * Math.sin(theta)];
        },
        head: keys([0, 0.02], [0.4, 0.9], [0.75, 1], [1, 1]),
        tail: keys([0, 0], [0.4, 0], [1, 1]),
        width: keys([0, 0], [0.15, 0.09 * (flat ? chunk : 1)], [0.7, 0.07 * (flat ? chunk : 1)], [1, 0]),
        color: ['core', 'accent', 'primary'], alpha: 1, glow: 0.8, segments: 48,
      });
    }

    // ---- dust: kicked up where the leaf touches the ground, where the updraft catches it and where it lands.
    const puff = (at: number, x: number, count: number, spread: number): void => {
      if (count < 0.5) return;
      fx.sprites({
        name: 'dust', sprite: 'puff', at, count: count * n, emit: 0.12, life: [0.35, 0.7],
        depthOffset: p => (p.r[3] - 0.5) * spread * (0.5 + p.u),
        from: { shape: 'box', w: spread, h: 0.06, at: [x, 0.05] }, dir: Math.PI / 2, spread: 1.3, speed: [0.4, 1.3 * chunk], gravity: -0.15, drag: 2.2,
        size: [0.13, 0.24], sizeOver: pix || flat ? keys([0, 0.6], [0.2, 1], [0.8, 0.7], [1, 0]) : keys([0, 0.4], [0.3, 1], [1, 0.8]),
        alphaOver: flat ? undefined : keys([0, 0], [0.12, 0.45], [1, 0]), color: ['accent', 'accent', 'core'], glow: soft ? 0.4 : 0,
      });
    };
    for (let k = 1; k <= 3; k += 1) {
      const s = k / 3;
      puff(RUN * s, lerp(-run, mouth(1), s), D0 * 0.25, 0.3);
    }
    puff(RUN - 0.02, mouth(1), D0 * 0.5, 0.8);
    // Where it comes down, worked out for the leaf let go at the drop angle with no wind.
    const fallTime = Math.min(2.2, lift / (FALL / AIR) + 0.25);
    puff(RUN + LIFT + fallTime, 1.62 * Math.sin(dropA) - 0.95, D0 * 0.4, 0.5);

    fx.sound('whoosh', { at: RUN - 0.15, volume: 0.45 });
    fx.sound('rise', { at: RUN, volume: 0.35 });
    fx.sound('sparkle', { at: RUN + LIFT + fallTime, volume: 0.2 });
  },
});
