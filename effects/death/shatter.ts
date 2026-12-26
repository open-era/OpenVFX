import { bump, defineEffect, ease, fade, fall, keys, ramp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { shatterBody } from '../../shapes/shatter.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'shards' | 'shardSize' | 'throw' | 'bounce' | 'crackTime' | 'motes' | 'floor';

interface Shard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  size: number;
  aspect: number;
  age: number;
  life: number;
  bounces: number;
  bounceFlash: number;
  bounceX: number;
  bounceY: number;
  bounceZ: number;
  phase: number;
  role: Role;
  rand: number;
}

interface ShardState {
  rng: Rng;
  shards: Shard[];
  spawned: boolean;
}

/** Both versions share one builder; `calm` is the reduced-motion one: gentler separation, slower spin, no flash pop. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const crackTime = fx.p.crackTime;
  const remain = Math.max(0.25, fx.duration - crackTime);
  const floorY = -fx.p.floor * S;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // The body quad is sized so the faceted silhouette (0.78 half-height in uv) reads clearly as a creature's body.
  const bodyQuad = 1.05 * S;

  // ---- 1. Cracking body silhouette: bright jagged fracture lines race across the creature's outline in crackTime,
  // then the facets flare and split apart cleanly right as the burst launches.
  const crackDur = crackTime + (calm ? 0.08 : 0.055);
  const breakU = crackTime / crackDur;
  fx.shape(shatterBody, {
    name: 'cracks',
    at: 0,
    dur: crackDur,
    size: (u) => bodyQuad * (u < breakU ? 1 + 0.05 * ease.in(u / breakU) : 1.05 + 0.16 * ease.out((u - breakU) / (1 - breakU))),
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.45 : 0.1,
    alpha: 1,
    p: {
      crack: (u) => (u < breakU ? ease.outCubic(u / breakU) : 1),
      crackWidth: 0.03 * Math.sqrt(chunk),
      flare: (u) => (u < breakU ? ease.in(Math.max(0, (u / breakU - 0.35) / 0.65)) * (calm ? 0.4 : 0.9) : (1 - (u - breakU) / (1 - breakU)) * (calm ? 0.4 : 0.9)),
      split: (u) => (u < breakU ? 0 : ease.in((u - breakU) / (1 - breakU))),
      rim: 0.04 * Math.sqrt(chunk),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Shatter flash: a sharp crystalline starburst at the exact breaking instant (no soft wash on flat themes).
  if (!calm) {
    if (soft) {
      fx.shape(glow, {
        name: 'flash', at: crackTime, dur: 0.1, size: ramp(0.65 * S * k, 1.15 * S * k, ease.outExpo),
        color: 'primary', color2: 'core', alpha: ramp(0.65, 0, ease.out), glow: 0.7, p: { power: 2.1 },
      });
    }
    fx.shape(burst, {
      name: 'flash', at: crackTime, dur: 0.13,
      size: flat
        ? keys([0, 0.4 * S * k], [0.22, 1.1 * S * k], [1, 0])
        : ramp(0.45 * S * k, 1.2 * S * k, ease.outExpo),
      rot: fx.rand.angle(), color: 'accent', color2: 'core',
      alpha: flat ? 1 : fall(0.25, ease.out), glow: soft ? 0.55 : 0.12,
      p: { spikes: 9, sharp: 2.5, inner: ramp(0.24, 0.08), jitter: 0.55 },
    });
  }

  // ---- 3. Shatter shock ring: a razor-crisp radial pressure ring snapping outward from the breaking body.
  const ringDur = Math.min(0.22, remain * 0.36);
  const ringSize = 1.45 * S * Math.sqrt(fx.p.throw) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'shock', at: crackTime, dur: ringDur, size: ringSize, facing: [0.45, 0.25, 0.85],
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.26, 0.94, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'shock', at: crackTime, dur: ringDur, size: ringSize, facing: [0.45, 0.25, 0.85],
      color: 'accent', color2: 'core', alpha: fall(0.18, ease.out), glow: 0.5,
      p: { radius: ramp(0.24, 0.94, ease.outCubic), width: ramp(0.13, 0.02, ease.out), bloom: 0.65 },
    });
  }

  // ---- 4. Angular shards (fx.sim): 20..40 shards burst outward and up from the creature's body outline,
  // spin and glint, fall under gravity (scaled by io.gravity, pushed by io.wind), bounce once on the floor line and fade.
  const simSeed = fx.rand.int(0x7fffffff);
  const throwMul = fx.p.throw * (calm ? 0.52 : 1);
  // simLayer multiplies size by look.chunk; keep flat-theme shards crisp and distinct without turning into blobs.
  const shardScale = fx.p.shardSize * S / Math.pow(chunk, 0.78);
  const restitution = fx.p.bounce;
  const baseGrav = 19.5 * S;
  const roles: readonly Role[] = ['primary', 'secondary', 'accent'];

  const init = (): ShardState => ({ rng: new Rng(simSeed), shards: [], spawned: false });

  const step = (s: ShardState, dt: number, _t: number, _rng: Rng, io: SimIo): void => {
    const rng = s.rng;
    if (!s.spawned) {
      s.spawned = true;
      const count = Math.max(4, Math.round(fx.p.shards * io.intensity * io.density));
      for (let i = 0; i < count; i += 1) {
        // Place each shard across the faceted crystal body silhouette so the burst starts from the body's own outline.
        const ny = rng.range(-0.68, 0.7);
        const maxW = ny > 0.36
          ? 0.48 * Math.max(0.1, (0.78 - ny) / 0.42)
          : ny < -0.06
            ? 0.52 - 0.18 * ((-0.06 - ny) / 0.7)
            : 0.5;
        // Bias slightly toward the outer rim/facets so the outline clearly bursts outward into chunks.
        const side = rng.sign();
        const nx = side * (0.2 + 0.8 * Math.sqrt(rng.next())) * maxW;
        const x = nx * bodyQuad;
        const y = ny * bodyQuad;
        const z = rng.range(-0.42, 0.42) * maxW * bodyQuad;
        // Outward fan from the body centre plus a crisp upward lift so shards fly outward and up in 3D, then arc onto the floor.
        const outAng = Math.atan2(y + 0.12 * S, x + side * 0.08 * S);
        const spd = rng.range(1.9, 4.4) * throwMul * S;
        const depthTilt = rng.range(-0.68, 0.68);
        const radial = spd * rng.range(0.82, 1.2);
        const vx = Math.cos(outAng) * Math.cos(depthTilt) * radial;
        const vy = Math.max(0.6 * throwMul * S, Math.sin(outAng) * spd * 0.35 + rng.range(1.1, 3.0) * throwMul * S);
        const vz = Math.sin(depthTilt) * radial;
        const life = rng.range(0.76, 0.94) * remain;
        const sz = rng.range(0.095, 0.175) * shardScale;
        const aspect = rng.range(1.4, 2.45);
        const spin = calm ? rng.range(-2.4, 2.4) : rng.sign() * rng.range(6.5, 15.5);
        const role = roles[i % roles.length] ?? 'primary';
        s.shards.push({
          x, y, z,
          vx, vy, vz, rot: rng.angle(), spin, size: sz, aspect,
          age: 0, life, bounces: 0, bounceFlash: 0, bounceX: x, bounceY: floorY, bounceZ: z, phase: rng.angle(), role, rand: rng.next(),
        });
      }
    }

    const g = baseGrav * io.gravity;
    const hDrag = Math.exp(-1.45 * dt);
    const vDrag = Math.exp(-(Math.abs(io.gravity) < 0.05 ? 1.45 : 0.25) * dt);
    const activeFloorY = io.floor ? io.floor.y : floorY;
    const activeBounce = io.floor ? io.floor.bounce : restitution;
    const activeFriction = io.floor ? io.floor.friction : 0.65;
    const bounceActive = io.gravity > 0.05 || Boolean(io.floor);

    for (let i = s.shards.length - 1; i >= 0; i -= 1) {
      const p = s.shards[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        s.shards.splice(i, 1);
      } else {
        if (p.bounceFlash > 0) p.bounceFlash = Math.max(0, p.bounceFlash - dt * 7);

        p.vx += io.wind * dt;
        p.vy -= g * dt;
        p.vx *= hDrag;
        p.vy *= vDrag;
        p.vz *= hDrag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rot += p.spin * dt;

        if (bounceActive && p.y <= activeFloorY) {
          p.y = activeFloorY;
          if (p.bounces === 0 && p.vy < -0.25 * S) {
            p.bounces = 1;
            p.bounceFlash = 1;
            p.bounceX = p.x;
            p.bounceY = activeFloorY;
            p.bounceZ = p.z;
            if (activeBounce > 0.02) {
              p.vy = Math.abs(p.vy) * activeBounce * rng.range(0.84, 1.16);
              p.vx *= Math.max(0.1, 1 - 0.5 * activeFriction);
              p.vz *= Math.max(0.1, 1 - 0.5 * activeFriction);
              p.spin = -p.spin * 0.55;
            } else {
              p.vy = 0;
              p.vx *= Math.max(0.05, 1 - 0.85 * activeFriction);
              p.vz *= Math.max(0.05, 1 - 0.85 * activeFriction);
              p.spin *= 0.15;
            }
          } else {
            // After the single bounce, shards settle and slide briefly along the floor line before fading.
            p.bounces = 2;
            p.vy = 0;
            p.vx *= Math.exp(-(4 + 6 * activeFriction) * dt);
            p.vz *= Math.exp(-(4 + 6 * activeFriction) * dt);
            p.spin *= Math.exp(-9 * dt);
          }
        }
      }
    }
  };

  const draw = (s: ShardState, pen: Pen): void => {
    for (const p of s.shards) {
      const u = p.age / p.life;
      if (u < 1) {
        // Specular glint as each angular facet turns toward the light, plus a crisp catch-light on floor bounce.
        const glintWave = Math.max(0, Math.sin(p.rot * 2 + p.phase));
        const glint = Math.max(glintWave ** 5, p.bounceFlash * 0.95);
        const hot = glint > 0.72;
        const color: Role = hot ? 'core' : p.role;

        if (flat) {
          // Flat themes (toon, pixel): stay fully opaque and shrink cleanly away at the end — no grey smudge or checker.
          const grow = Math.min(1, p.age / 0.025);
          const shrink = u < 0.74 ? 1 : Math.max(0, 1 - (u - 0.74) / 0.26);
          const sz = p.size * grow * shrink * (1 + 0.16 * glint);
          if (sz > 0.004) {
            pen.mark({
              x: p.x, y: p.y, z: p.z, size: sz, aspect: p.aspect, rot: p.rot,
              sprite: 'shard', color, alpha: 1, glow: hot ? 0.45 : 0.08, rand: p.rand,
            });
            // Crisp floor-bounce catch-light glint at the impact point on the floor line.
            if (p.bounceFlash > 0.22 && u < 0.88) {
              pen.mark({
                x: p.bounceX, y: p.bounceY, z: p.bounceZ, size: p.size * 0.75 * p.bounceFlash, aspect: 1, rot: 0,
                sprite: 'flare', color: 'core', alpha: 1, glow: 0.4, rand: p.rand,
              });
            }
          }
        } else {
          const alpha = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3);
          const sz = p.size * (1 - 0.18 * u);
          if (alpha > 0.004) {
            pen.mark({
              x: p.x, y: p.y, z: p.z, size: sz, aspect: p.aspect, rot: p.rot,
              sprite: 'shard', color, alpha, glow: hot ? 0.85 : 0.32, rand: p.rand,
            });
            // Inner bright specular facet highlight when a facet catches the light.
            if (glint > 0.25) {
              pen.mark({
                x: p.x, y: p.y, z: p.z, size: sz * 0.5, aspect: p.aspect * 0.9, rot: p.rot,
                sprite: 'shard', color: 'core', alpha: alpha * glint * 0.75, glow: 0.85, rand: p.rand,
              });
            }
            if (glint > 0.62 && u < 0.88) {
              pen.mark({
                x: p.x, y: p.y, z: p.z, size: sz * 1.25, aspect: 1, rot: p.rot * 0.4,
                sprite: 'flare', color: 'core', alpha: alpha * glint * 0.9, glow: 1, rand: p.rand,
              });
            }
            // Floor-bounce catch-light spark marking the floor line when each shard bounces.
            if (p.bounceFlash > 0.1 && u < 0.9) {
              pen.mark({
                x: p.bounceX, y: p.bounceY, z: p.bounceZ, size: sz * 1.05 * p.bounceFlash, aspect: 1, rot: 0,
                sprite: 'flare', color: 'core', alpha: p.bounceFlash * 0.9, glow: 1, rand: p.rand,
              });
            }
          }
        }
      }
    }
  };

  fx.sim<ShardState>({ name: 'shards', at: crackTime, init, step, draw });

  // ---- 5. Fast splinter sparks and specular glints spraying off the shatter break in 3D.
  fx.sprites({
    name: 'glints', at: crackTime, sprite: 'spark', count: Math.round(fx.p.shards * 0.42) * k, emit: 0.025,
    life: [0.15, 0.28], from: { shape: 'box', w: 0.85 * S, h: 1.15 * S },
    speed: calm ? [1.2 * S, 2.4 * S] : [3.8 * S * fx.p.throw, 7.2 * S * fx.p.throw],
    drag: 5.2, gravity: 5 * S, size: [0.05 * S, 0.08 * S], aspect: [2.2, 4.2],
    sizeOver: fall(0.25), alphaOver: fall(0.4), color: ['accent', 'primary', 'core'], glow: 0.65,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.3 * S * Math.min(1.2, fx.p.throw) * ease.out(p.u),
  });
  fx.sprites({
    name: 'glints', at: crackTime + 0.01, sprite: 'flare', count: Math.round(5 + fx.p.shards * 0.14) * k, emit: 0.06,
    life: [0.16, 0.3], from: { shape: 'box', w: 0.95 * S, h: 1.25 * S },
    speed: [0.4 * S, 1.5 * S], drag: 3.5, size: [0.08 * S, 0.145 * S],
    sizeOver: bump(0.25), spin: calm ? 0 : [-4, 4], color: ['accent', 'core'], glow: 0.75,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * S * (0.3 + 0.7 * p.u),
  });

  // ---- 6. Cold puff of motes hanging at the centre after the shatter.
  if (fx.p.motes >= 1) {
    const moteCount = fx.p.motes;
    // Soft themes only: a delicate cold vapour mist at the centre; flat themes keep the motes crisp without a solid blob.
    if (soft) {
      fx.shape(glow, {
        name: 'motes', at: crackTime, dur: remain * 0.72,
        size: ramp(0.65 * S, 1.25 * S, ease.outCubic),
        color: 'secondary', color2: 'primary', glow: 0.45,
        alpha: keys([0, 0], [0.12, 0.28 * Math.min(1.4, moteCount / 16)], [1, 0]),
        p: { power: 1.8 },
      });
    }
    // Hanging cold crystal motes lingering in the centre volume, gently drifting and sinking in cold air.
    fx.sprites({
      name: 'motes', at: crackTime, sprite: 'mote', count: moteCount * n, emit: 0.06,
      life: [0.52 * remain, 0.88 * remain], from: { shape: 'box', w: 1.05 * S, h: 1.3 * S },
      speed: [0.45 * S, 1.45 * S], drag: 3.1, gravity: 0.65 * S,
      size: [0.048 * S, 0.088 * S], sizeOver: keys([0, 0.25], [0.14, 1], [0.76, 0.82], [1, 0]),
      alphaOver: fade(0.08, 0.36), wobble: { amp: 0.09 * S, freq: 1.9 },
      color: ['primary', 'secondary', 'accent'], glow: 0.45,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.35 * S * (0.35 + 0.65 * p.u),
    });
  }

  // ---- 7. Light, feel and glassy crash sound.
  fx.light({
    name: 'light', at: crackTime, dur: Math.min(0.36, remain * 0.5), color: 'primary',
    intensity: calm ? keys([0, 0], [0.2, 1.2], [1, 0]) : keys([0, 0.6], [0.12, 2.2], [1, 0]),
    radius: 4.5 * S,
  });
  fx.feel(calm ? { at: crackTime, hitstop: 40 } : { at: crackTime, shake: 0.28, hitstop: 55, zoom: 0.035 });
  // Brittle crack as the lines race, main glassy crash at shatter, secondary tinkle as shards bounce on the floor.
  fx.sound('pop', { at: 0, pitch: 1.75, volume: 0.45 });
  fx.sound('hit', { at: crackTime, pitch: 1.55, volume: 0.85 });
  fx.sound('sparkle', { at: crackTime + 0.01, pitch: 1.45, volume: 0.7 });
  fx.sound('sparkle', { at: Math.min(fx.duration - 0.15, crackTime + 0.38), pitch: 1.85, volume: 0.35 });
}

export default defineEffect({
  id: 'death.shatter',
  title: 'Shatter',
  category: 'death',
  kind: 'spray',
  objects: [],
  use: 'A frozen, crystal or glass creature breaks apart on death: place it at the creature\'s centre above its floor line.',
  find: {
    en: ['shatter', 'crystal death', 'ice shatter', 'frozen death', 'glass break', 'creature shatter', 'splinter', 'shards'],
    zh: ['碎裂', '冰碎', '水晶破碎', '冰冻击碎', '玻璃碎裂', '死亡碎裂', '碎片'],
  },
  events: ['death.enemy', 'break.glass'],
  timing: 'once',
  duration: 1,
  extent: 2.4,
  center: [0, 0.1],
  // Combined extremes (size 2, throw 1.7, shardSize 1.8, floor 1.5): shards reach ~6.4 units single-param, ~7.8 together.
  extentMax: 6.6,
  elemental: true,
  params: {
    size: { default: 1, min: 0.5, max: 2, about: 'Overall size of the shattering body and burst in units; 1 suits a character one unit wide.' },
    shards: { default: 28, min: 12, max: 48, about: 'Number of angular shards the body bursts into.' },
    shardSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the flying crystal shards, from fine splinters to heavy chunks.' },
    throw: { default: 1, min: 0.5, max: 1.7, about: 'How fast and far the shards fly outward and upward when the body bursts.' },
    bounce: { default: 0.36, min: 0, max: 0.7, about: 'How high shards bounce off the floor line; 0 lands dead, 0.7 skips lively.' },
    crackTime: { default: 0.08, min: 0.04, max: 0.22, about: 'Seconds the bright crack lines race across the body before it bursts.' },
    motes: { default: 16, min: 0, max: 36, about: 'How many cold motes and frost vapour hang at the centre after the shatter; 0 for none.' },
    floor: { default: 0.95, min: 0.4, max: 1.5, about: 'Distance below the centre to the floor line where shards bounce, as a share of size.' },
  },
  variants: {
    ice: {
      about: 'A frozen creature shattering in pale cyan ice with a thick hanging frost cloud and lively bouncing shards.',
      colors: ['#7ce8ff', '#2878d8', '#e6fbff'],
      params: { shards: 36, motes: 32, bounce: 0.5, crackTime: 0.11 },
    },
    glass: {
      about: 'A brittle clear-pale glass break: an instant snap into many fine, high-bouncing splinters with no hanging cold mist.',
      colors: ['#d8f4ff', '#7aa4c4', '#ffffff'],
      params: { shards: 44, shardSize: 0.65, crackTime: 0.04, throw: 1.3, bounce: 0.6, motes: 0 },
      parts: { motes: { off: true } },
      pitch: 1.25,
    },
    obsidian: {
      about: 'A heavy dark-violet crystal monolith crumbling into huge, slow, dead-falling chunks with a deep tremor.',
      colors: ['#a855ff', '#3c1366', '#ff94e8'],
      params: { size: 1.35, shards: 16, shardSize: 1.65, throw: 0.65, bounce: 0.08, crackTime: 0.16, motes: 10 },
      shake: 1.6,
      pitch: 0.72,
      speed: 0.85,
    },
    emerald: {
      about: 'A radiant jade crystal bursting wide in an energetic spray of bright faceted gems.',
      colors: ['#3df296', '#0d8a55', '#d9ffea'],
      params: { shards: 32, shardSize: 1.2, throw: 1.45, bounce: 0.52, motes: 22 },
    },
    mini: {
      about: 'A small crystal or tiny ice sprite popping into a handful of light chips with no shock ring.',
      colors: ['#1ec8ff', '#164ea8', '#7c5cff'],
      params: { size: 0.72, shards: 20, shardSize: 1, throw: 0.82, bounce: 0.46, motes: 16 },
      parts: { shock: { off: true } },
      volume: 0.7,
      shake: 0.4,
      pitch: 1.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
