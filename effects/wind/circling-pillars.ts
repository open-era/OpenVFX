import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, RngLike, SimIo, Sprite } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'count' | 'radius' | 'height' | 'rise' | 'arc' | 'motes' | 'swirl' | 'afterglow';

const DURATION = 3.2;
/** Seconds the gust takes for one lap around the pillar ring. */
const LAP = 1.98;

interface Wisp {
  lag: number;
  dr: number;
  h: number;
  z0: number;
  size: number;
  aspect: number;
  jitter: number;
  phase: number;
  bob: number;
  sprite: Sprite;
  role: Role;
  dust: boolean;
  vz: number;
  dz: number;
}

interface GustState {
  wisps: Wisp[];
  wx: number;
}

interface Skin {
  phase: number;
  tilt: number;
}

interface LitState {
  skins: Skin[];
}

function make(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { count, radius: R, height: H, rise, arc, motes, swirl, afterglow } = fx.p as Record<Param, number>;
    const n = Math.max(3, Math.round(count));
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    // Seeded start angle: the ring and the gust begin at a different pillar on each play.
    const start = fx.rand.angle();
    const lap = LAP * (calm ? 1.12 : 1);
    const pillarR = 0.22 * H;
    const ringOut = R + pillarR;
    // Everything has faded before the last frame so nothing pops at the end of a one-shot.
    const fadeOut = D - 0.08;
    /** Seconds a lit pillar takes to fade away after its afterglow. */
    const FADE = 0.38;

    const spot = (i: number): { a: number; x: number; y: number } => {
      const a = start + (TAU * i) / n;
      return { a, x: R * Math.cos(a), y: R * Math.sin(a) };
    };
    const timing = (i: number): { t0: number; climb: number; tFull: number; tFadeStart: number; tFadeEnd: number } => {
      const t0 = (lap * i) / n;
      const climb = Math.min(rise, Math.max(0.16, D - 0.5 - t0));
      const tFull = t0 + climb;
      const tFadeEnd = Math.min(fadeOut, Math.max(tFull + 0.05, tFull + afterglow + FADE));
      const tFadeStart = Math.max(tFull, tFadeEnd - FADE);
      return { t0, climb, tFull, tFadeStart, tFadeEnd };
    };

    // ---- 1. The standing ring of stone pillars on the floor (the object the effect lights). Its stone
    //         body is the secondary role so both palette roles read over it; it fades out with the play.
    fx.mesh({
      name: 'pillars', geometry: 'column', count: n, radius: R, size: H,
      rot: start, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.36, emissive: 0.05,
      erode: soft ? 0 : keys([0, 0], [0.88, 0], [0.985, 1]),
      alpha: soft ? keys([0, 1], [0.84, 1], [0.975, 0]) : 1,
      fallback: {
        shape: glow, spec: {
          dur: D, pos: [0, H * 0.48], size: [ringOut * 0.92, H * 0.62],
          color: 'secondary', color2: 'primary', glow: 0,
          alpha: keys([0, 0], [0.06, 0.9], [0.8, 0.85], [0.99, 0]),
          p: { radius: 1, power: 1.45 },
        },
      },
    });

    // ---- 2. A pillar lights up the moment the climbing light reaches its tip: a glowing column that
    //         holds, then fades out (by alpha in soft themes, by erode in flat themes so nothing ghosts).
    for (let i = 0; i < n; i++) {
      const { x, y } = spot(i);
      const { tFull, tFadeEnd } = timing(i);
      const at = Math.min(D - 0.16, tFull);
      const dur = Math.max(0.18, D - at);
      const hold = clamp01((Math.max(tFadeEnd - FADE, at) - at) / dur);
      const uEnd = clamp01((tFadeEnd - at) / dur);
      const hPoint = Math.min(0.94, Math.max(0.01, hold));
      const ePoint = Math.min(0.995, Math.max(hPoint + 0.004, uEnd));
      fx.mesh({
        name: 'litPillars', geometry: 'column', count: 1, pos: [x, y, 0],
        size: H * 1.07, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
        at, dur, color: 'core', color2: 'primary', color3: 'accent',
        rim: 0.75, emissive: 0.28,
        erode: soft ? 0 : keys([0, 0], [hPoint, 0], [ePoint, 1]),
        alpha: soft ? keys([0, 1], [hPoint, 1], [ePoint, 0]) : 1,
        fallback: {
          shape: glow, spec: {
            at, dur, pos: [x, y * 0.5 + H * 0.52], size: [pillarR * 2.4, H * 0.58],
            color: 'core', color2: 'accent', glow: 0.9,
            alpha: keys([0, 0], [0.03, 0.95], [Math.min(0.9, hPoint + 0.01), 0.8], [1, 0]),
            p: { radius: 1, power: 1.6 },
          },
        },
      });
    }

    // ---- 3. The light itself: a bright band of sparks and a glow climbing each pillar from its base to
    //         its tip, a tip flare when it arrives, and a slow shimmer while the pillar stays lit. All in
    //         ground space, so every mark sits at its true height around its pillar in a 3D scene.
    fx.sim<LitState>({
      name: 'litPillars', space: 'ground',
      init(rng: RngLike): LitState {
        return { skins: Array.from({ length: n }, () => ({ phase: rng.range(0, TAU), tilt: rng.range(0.7, 1.25) })) };
      },
      step(): void { /* every mark is placed from the clock in draw */ },
      draw(state, pen, t, io) {
        if (t <= 0 || t >= D - 0.05) return;
        const dens = clamp01(io.density);
        for (let i = 0; i < n; i++) {
          const { t0, climb, tFull, tFadeStart, tFadeEnd } = timing(i);
          if (t >= t0) {
            const { x, y } = spot(i);
            const skin = state.skins[i] ?? { phase: 0, tilt: 1 };
            const p = clamp01((t - t0) / climb);
            const after = t - tFull;
            const fade = clamp01((tFadeEnd - t) / Math.max(0.05, tFadeEnd - tFadeStart));
            if (p < 1) {
              const z = p * H;
              const m = Math.max(4, Math.round((calm ? 6 : 11) * Math.max(0.5, dens)));
              const spin = (calm ? 1.2 : 3.0) * t + skin.phase;
              for (let j = 0; j < m; j++) {
                const ang = (TAU * j) / m + spin;
                const rr = pillarR * 1.2;
                const role: Role = j % 3 === 0 ? 'core' : j % 3 === 1 ? 'accent' : 'primary';
                pen.mark({
                  x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr, z: z + 0.03,
                  size: pillarR * (0.5 + 0.14 * Math.sin(j * 2.2 + skin.phase)) * k,
                  aspect: 1.9, rot: ang + Math.PI / 2, sprite: 'spark', color: role, glow: 0.95,
                });
              }
              pen.mark({ x, y, z, size: pillarR * 2.6 * k, sprite: 'glow', color: 'core', alpha: soft ? 0.5 : 1, glow: 1 });
              if (!flat) {
                for (let j = 0; j < 3; j++) {
                  const f = (j + 0.45) / 3.2;
                  pen.mark({
                    x, y, z: Math.max(0.04, z * f), size: pillarR * (1.7 + 0.3 * j) * k,
                    sprite: 'glow', color: j === 2 ? 'accent' : 'primary', alpha: 0.36 * (0.45 + 0.55 * f), glow: 0.9,
                  });
                }
              }
              for (let j = 0; j < 3; j++) {
                const ang = spin * 0.6 + j * 2.2 + skin.phase;
                const rr = pillarR * (1.25 + 0.2 * j);
                pen.mark({
                  x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr, z: Math.min(H, z + 0.12 + 0.1 * j),
                  size: pillarR * 0.32 * k, aspect: 1.6, rot: ang, sprite: 'mote',
                  color: j % 2 === 0 ? 'accent' : 'primary', glow: 0.9,
                });
              }
            }
            if (after >= 0 && after < 0.52) {
              const fc = after / 0.52;
              const f = 1 - fc;
              const grow = ease.outCubic(fc);
              const vis = flat ? Math.max(0, f * f) : 1;
              const base = pillarR * (1.4 + 2.1 * grow) * k;
              pen.mark({
                x, y, z: H * 1.06 + pillarR * 0.4, size: Math.max(0.0001, base * (flat ? vis : 0.75 + 0.25 * f) * vis),
                sprite: 'flare', color: 'core', alpha: soft ? 0.95 * f : 1, glow: 1, rot: skin.phase,
              });
              const rays = calm ? 2 : 4;
              for (let j = 0; j < rays; j++) {
                const ang = (TAU * j) / rays + skin.phase + fc * 0.5;
                const rr = pillarR * (0.6 + 0.95 * grow);
                pen.mark({
                  x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr,
                  z: H * 1.04 + pillarR * 0.4 + 0.14 * (j % 2 === 0 ? 1 : -1) * grow,
                  size: Math.max(0.0001, pillarR * 0.36 * k * (0.5 + 0.5 * f) * vis),
                  aspect: 2.1, rot: ang, sprite: j % 2 === 0 ? 'spark' : 'mote',
                  color: j % 2 === 0 ? 'accent' : 'core', alpha: soft ? 0.9 * f * f : 1, glow: 0.9,
                });
              }
            }
            if (after > 0.04 && fade > 0.02) {
              const cnt = calm ? 2 : 3;
              for (let j = 0; j < cnt; j++) {
                const rise = (t * (0.42 + 0.05 * j) + j * 0.37 + skin.tilt * 0.2) % 1;
                const ang = skin.phase + j * 2.3 + t * (calm ? 0.25 : 0.7);
                const rr = pillarR * (0.85 + 0.4 * j);
                const e = fade * (1 - rise);
                if (e > 0.02) {
                  pen.mark({
                    x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr, z: H * (0.2 + 0.95 * rise),
                    size: Math.max(0.0001, pillarR * (0.26 + 0.14 * e) * k * (flat ? e : 1)),
                    aspect: 1.2, rot: ang, sprite: 'mote', color: j % 2 === 0 ? 'accent' : 'core',
                    alpha: soft ? 0.75 * e : 1, glow: 0.88,
                  });
                }
              }
            }
          }
        }
      },
    });

    // ---- 4. The circling gust: a trailing arc of wind streaks, motes and dust puffs orbiting the pillar
    //         ring in space at varying heights, brightest at its leading edge, spiralling upward.
    const gustCount = Math.max(10, Math.round(motes * fx.intensity * (calm ? 0.62 : 1)));
    fx.sim<GustState>({
      name: 'gust', space: 'ground',
      init(rng: RngLike): GustState {
        const hReach = H * (0.22 + 0.78 * swirl);
        const wisps: Wisp[] = [];
        for (let i = 0; i < gustCount; i++) {
          const lag = Math.pow((i + rng.next()) / gustCount, 1.3);
          const sr = rng.next();
          const sprite: Sprite = sr < 0.44 ? 'mote' : sr < 0.72 ? 'spark' : 'puff';
          const rr = rng.next();
          const role: Role = sprite === 'puff'
            ? (rr < 0.55 ? 'primary' : 'secondary')
            : rr < 0.28 ? 'core' : rr < 0.64 ? 'primary' : rr < 0.88 ? 'accent' : 'secondary';
          const h = rng.range(0.14, 1);
          const z0 = hReach * (0.2 + 0.8 * h) * (1 - 0.5 * lag);
          const dust = sprite === 'puff' && rng.next() < 0.72;
          wisps.push({
            lag, dr: rng.range(-0.22, 0.3) * R, h, z0,
            size: rng.range(0.07, 0.15), aspect: rng.range(1.6, 3.4),
            jitter: rng.range(-0.2, 0.2), phase: rng.range(0, TAU), bob: rng.range(0, TAU),
            sprite, role, dust, vz: 0, dz: 0,
          });
        }
        return { wisps, wx: 0 };
      },
      step(state, dt, _t, _rng, io: SimIo): void {
        // The game's wind pushes the whole gust along +x, and gravity pulls the loose dust down.
        state.wx += (io.wind * 0.05 - state.wx) * Math.min(1, dt * 2.2);
        for (let i = 0; i < state.wisps.length; i++) {
          const w = state.wisps[i]!;
          if (w.dust) {
            if (w.z0 + w.dz > 0.06) {
              w.vz -= 1.5 * io.gravity * dt;
              w.dz += w.vz * dt;
            }
            if (w.z0 + w.dz <= 0.06) {
              w.dz = 0.06 - w.z0;
              w.vz = 0;
            }
          }
        }
      },
      draw(state, pen, t, io) {
        if (t <= 0 || t >= D - 0.05) return;
        const fin = ease.outCubic(clamp01(t / 0.18));
        const fout = clamp01((lap + 0.55 - t) / 0.55);
        const envG = fin * fout * fout;
        if (envG > 0.02) {
          const front = start + TAU * clamp01(t / lap);
          const arcRad = arc * TAU;
          const total = state.wisps.length;
          const dens = clamp01(io.density);
          for (let i = 0; i < total; i++) {
            if ((i + 0.5) / total <= dens) {
              const w = state.wisps[i]!;
              const theta = front - w.lag * arcRad + 0.07 * Math.sin(t * 2.1 + w.phase) + w.jitter * 0.35;
              const rr = R + w.dr + 0.05 * Math.sin(t * 1.6 + w.bob);
              const z = Math.max(0.05, Math.min(H * 1.04, w.z0 + 0.045 * H * Math.sin(t * 1.9 + w.phase) + w.dz));
              const x = rr * Math.cos(theta) + state.wx;
              const y = rr * Math.sin(theta);
              const head = 1 - 0.72 * w.lag;
              const amp = envG * (0.3 + 0.7 * head);
              if (amp > 0.02) {
                const puff = w.sprite === 'puff';
                const baseSize = w.size * k * (puff ? 1.8 : 1) * (0.5 + 0.5 * head);
                const size = baseSize * (flat ? Math.min(1, amp * 1.7) : 0.55 + 0.45 * amp);
                if (size > 0.004) {
                  pen.mark({
                    x, y, z, size,
                    aspect: puff ? 1 : w.aspect,
                    rot: w.sprite === 'spark' ? theta + Math.PI / 2 + w.jitter : w.phase + t * 0.4,
                    sprite: w.sprite, color: w.role, alpha: flat ? 1 : Math.min(1, amp * 1.15),
                    glow: puff ? 0.14 : 0.9,
                  });
                }
              }
            }
          }
        }
      },
    });

    // ---- 5. The gust's wake on the floor: two thin streamlines sweeping around the pillar bases.
    const wakeDur = Math.min(D, lap * (1 + arc));
    const wakeWidth = 0.19 * k;
    const ribbons: readonly (readonly [number, number, Role, Role, Role])[] = [
      [0.1, 0.4, 'secondary', 'primary', 'accent'],
      [-0.16, 2.3, 'primary', 'accent', 'core'],
    ];
    for (const [off, ph, c0, c1, c2] of ribbons) {
      fx.ribbon({
        name: 'wake', space: 'ground', dur: wakeDur, segments: 44, glow: 0.72,
        head: (u) => clamp01((u * wakeDur) / lap),
        tail: (u) => clamp01((u * wakeDur - arc * lap) / lap),
        width: (u) => {
          const tt = u * wakeDur;
          const f = Math.min(ease.outCubic(clamp01(tt / 0.16)), clamp01((wakeDur - tt) / 0.4));
          return wakeWidth * f * (0.72 + 0.28 * Math.sin(tt * 5.5 + ph));
        },
        taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.4) * (0.6 + 0.4 * Math.sin(TAU * s * 5 + ph)),
        path: (s, u) => {
          const ang = start + TAU * s;
          const rr = R + off + 0.13 * Math.sin(TAU * s * 3 + ph + u * 2.0);
          return [rr * Math.cos(ang), rr * Math.sin(ang)];
        },
        color: [c0, c1, c2],
        alpha: 1,
      });
    }

    // ---- 6. Light spilling across the floor beneath the ring as the gust passes. A soft glow pool on
    //         glowing themes, and a ring on the floor in every theme.
    if (soft) {
      const poolS = ringOut * 1.0 * k;
      fx.shape(glow, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: D, size: poolS,
        color: 'primary', color2: 'accent', glow: 0.72,
        alpha: keys([0, 0], [0.1, 0.22], [0.24, 0.55], [0.58, 0.4], [0.82, 0.26], [1, 0]),
        p: { radius: 1, power: 1.85 },
      });
    }
    const ringS = ringOut * 1.12 * k;
    const sweepR = keys([0, 0.35], [0.26, 0.78], [0.6, 0.84], [1, 0.88]);
    if (flat) {
      fx.shape(solidRing, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: D, size: ringS,
        color: 'primary', color2: 'accent', glow: 0,
        p: { radius: sweepR, width: keys([0, 0], [0.12, 0.1], [0.58, 0.085], [0.9, 0.04], [1, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: D, size: ringS,
        color: 'primary', color2: 'accent', glow: 0.85,
        alpha: keys([0, 0], [0.08, 0.35], [0.26, 0.95], [0.62, 0.8], [1, 0]),
        p: { radius: sweepR, width: keys([0, 0.03], [0.26, 0.085], [0.62, 0.065], [1, 0.02]), bloom: 0.9 },
      });
    }

    // ---- 7. Sound and camera feel: the gust whooshes past, then each pillar chimes as its light tops out.
    fx.sound('whoosh', { at: 0, volume: 0.7, pitch: calm ? 0.8 : 0.92 });
    fx.sound('wind', { at: 0.02, volume: 0.42, pitch: 0.82 });
    for (let i = 0; i < n; i++) {
      const { tFull } = timing(i);
      fx.sound('chime', { at: Math.min(D - 0.1, tFull), pitch: 1.02 + (0.55 * i) / n, volume: 0.22 });
    }
    fx.feel({ shake: calm ? 0 : 0.05, zoom: calm ? 0 : 0.015 });
  };
}

export default defineEffect({
  id: 'wind.circling-pillars',
  title: 'Circling wind lighting pillars',
  category: 'wind',
  use: 'Place at the centre of a ring of standing pillars as a gust of wind sweeps around them and lights each one from base to tip.',
  find: {
    en: ['circling wind lights up pillars', 'gust circles the pillars and lights them', 'wind sweep lighting standing stones', 'swirling breeze ignites pillars', 'ring of pillars lighting up in turn'],
    zh: ['旋风绕柱点亮', '风吹过石柱依次亮起', '绕圈的阵风点亮柱子', '风环点亮石柱', '气旋扫过立柱发光'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.4,
  kind: 'lamprow',
  objects: ['pillars'],
  elemental: true,
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of pillars standing in the ring.' },
    radius: { default: 1.75, min: 1.3, max: 2.15, about: 'Radius of the pillar ring on the floor.' },
    height: { default: 1.85, min: 1.3, max: 2.5, about: 'Height of each pillar in units.' },
    rise: { default: 0.5, min: 0.26, max: 0.8, about: 'Seconds for the light to climb a pillar from base to tip.' },
    arc: { default: 0.42, min: 0.2, max: 0.66, about: 'Share of the circle the gust trails behind its leading edge.' },
    motes: { default: 110, min: 48, max: 160, about: 'Number of wind streaks, motes and dust puffs in the circling gust.' },
    swirl: { default: 0.8, min: 0.35, max: 1, about: 'How high the gust spirals up the pillars, as a share of their height.' },
    afterglow: { default: 0.55, min: 0.2, max: 1.05, about: 'Seconds a lit pillar holds its glow before dimming away.' },
  },
  variants: {
    gale: {
      about: 'A wide, fast blue gale with a long tail lights eight tall pillars in quick succession.',
      colors: ['#7fe9ff', '#2b6fd6', '#b9f6ff', '#f4fdff'],
      params: { count: 8, radius: 2, height: 2.1, rise: 0.36, arc: 0.62, motes: 150, swirl: 1, afterglow: 0.45 },
      speed: 1.12,
    },
    ember: {
      about: 'Four squat pillars glow amber in a slow, low swirl of warm air.',
      colors: ['#ffb347', '#8a3d1f', '#ff7a2f', '#fff4c7'],
      params: { count: 4, radius: 1.35, height: 2.25, rise: 0.68, arc: 0.28, motes: 62, swirl: 0.5, afterglow: 0.95 },
      speed: 0.86,
    },
    shrine: {
      about: 'Eight slim violet posts flare up fast as a thin ribbon of wind whips round the shrine.',
      colors: ['#c79bff', '#5a3aa8', '#ff9bd6', '#fdf2ff'],
      params: { count: 8, radius: 1.95, height: 1.5, rise: 0.3, arc: 0.24, motes: 82, swirl: 0.45, afterglow: 0.4 },
      speed: 1.08,
    },
    slowDusk: {
      about: 'The whole play drifts at a languid pace, with a long lingering glow on six teal pillars.',
      colors: ['#6ff2c8', '#1d6f78', '#a6fff0', '#f2fffb'],
      params: { radius: 1.6, height: 2.05, rise: 0.78, arc: 0.65, motes: 120, swirl: 0.95, afterglow: 1.05 },
      speed: 0.72,
    },
  },
  build: make(false),
  reduced: make(true),
});
