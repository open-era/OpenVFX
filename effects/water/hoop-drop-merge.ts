import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hoopBand, hoopBead } from '../../shapes/hoop-bead.ts';

const DURATION = 2.4;
const HOVER = 1.18; // hoop centre above the floor, as a share of its radius
const MAJOR = 0.93; // rim circle (where the beads ride) as a share of the radius
const TUBE = 0.07; // tube thickness as a share of the radius
const RELEASE = 1.06; // rim angle, radians from +x, where the merged drop lets go
const FALL_TIME = 0.46; // seconds the big drop falls
const RIPPLE_TIME = 0.36;
const ECHO_DELAY = 0.07;
const ECHO_TIME = 0.33;
const DEPTH = 0.085; // how far in front of the hoop plane the beads sit, as a share of the radius
const CENTER_Y = 1.1;

type Knob = 'radius' | 'spin' | 'beadSize' | 'mergeAt' | 'sheen' | 'ripple' | 'spray' | 'fan';

interface HoopGeometry {
  kind: 'custom';
  positions: number[];
  indices: number[];
  normals: number[];
}

/** A closed torus in local right/away/up coordinates, its ring standing upright in the right/up plane. */
function torus(major: number, tube: number, around: number, through: number): HoopGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < around; i += 1) {
    const a = (i / around) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let j = 0; j < through; j += 1) {
      const b = (j / through) * TAU;
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const r = major + tube * cb;
      positions.push(r * ca, tube * sb, r * sa);
      normals.push(cb * ca, sb, cb * sa);
    }
  }
  const at = (i: number, j: number): number => (i % around) * through + (j % through);
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < through; j += 1) {
      const a = at(i, j);
      const b = at(i, j + 1);
      const c = at(i + 1, j + 1);
      const d = at(i + 1, j);
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

const HOOP = torus(MAJOR, TUBE, 28, 8);

const smooth01 = (x: number): number => ease.smooth(clamp01(x));
const easeInOut = (x: number): number => ease.inOut(clamp01(x));

/** 0 outside (a, b), rising over `grow` and falling over `absorb` inside it. */
const envelope = (u: number, a: number, b: number, grow: number, absorb: number): number => {
  if (u <= a || u >= b) return 0;
  return smooth01((u - a) / grow) * smooth01((b - u) / absorb);
};

/** The hoop grows in at the start and closes away at the end by size, so the fallback ring is always there. */
const hoopEnv = (u: number): number => smooth01(u / 0.075) * smooth01((0.975 - u) / 0.115);

interface SplashDrop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  color: Role;
  dead: boolean;
}

function draw(calm: boolean) {
  return function build(fx: Fx<Knob>): void {
    const { radius, spin, beadSize, mergeAt, sheen, ripple, spray, fan } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const H = HOVER * R;
    const Rc = MAJOR * R;
    const rb = beadSize * R;
    const turns = spin * (calm ? 0.32 : 1);
    const S0 = fx.rand.angle();
    const gapScaleA = fx.rand.range(0.86, 1.12);
    const gapScaleB = fx.rand.range(0.86, 1.12);
    const sizeJ = [fx.rand.range(0.92, 1.08), fx.rand.range(0.92, 1.08), fx.rand.range(0.92, 1.08), fx.rand.range(0.92, 1.08)] as const;

    const u0 = 0.035;
    const uA = mergeAt;
    const uB = uA + 0.06;
    const uC = uA + 0.14;
    const uRel = uA + 0.23;
    const uLand = uRel + FALL_TIME / DURATION;
    const tLand = uLand * DURATION;

    const spinAt = (u: number): number => S0 + TAU * turns * u;
    const offF = RELEASE - spinAt(uRel);
    const offA = offF - 0.62;
    const offB = offF + 0.62;
    const gapA = 0.44 * gapScaleA;
    const gapB = 0.44 * gapScaleB;

    const r0 = rb * sizeJ[0];
    const r1 = rb * sizeJ[1];
    const r2 = rb * sizeJ[2];
    const r3 = rb * sizeJ[3];
    const rA = Math.hypot(r0, r1);
    const rB = Math.hypot(r2, r3);
    const rF = Math.hypot(rA, rB);

    const zFront = DEPTH * R;
    const rim = (angle: number): Vec3 => [Rc * Math.cos(angle), H + Rc * Math.sin(angle), zFront];
    const wobble = (u: number, birth: number, amp: number, decay: number): number => {
      const dt = (u - birth) * DURATION;
      return dt > 0 ? amp * Math.exp(-dt / decay) * Math.cos(dt * 33) : 0;
    };
    const glint = (u: number, at: number): number => {
      const d = (u - at) * DURATION;
      return 1.05 + 0.75 * Math.exp(-(d * d) / 0.004);
    };

    const bead = (sizeAt: (u: number) => [number, number], posAt: (u: number) => Vec3, shine: (u: number) => number): void => {
      fx.shape(hoopBead, {
        name: 'droplets',
        dur: DURATION,
        pos: posAt,
        size: [(u: number): number => Math.max(0, sizeAt(u)[0]), (u: number): number => Math.max(0, sizeAt(u)[1])],
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        glow: 0.32,
        p: { shine },
      });
    };

    // The hoop: a real solid torus standing upright above the floor. In flat hosts the mesh draws its ring fallback.
    fx.mesh({
      name: 'hoop',
      geometry: HOOP,
      pos: [0, 0, H] as const,
      size: (u: number): number => R * hoopEnv(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.9,
      emissive: 0.16,
      fallback: {
        shape: hoopBand,
        spec: {
          name: 'hoop',
          dur: DURATION,
          pos: [0, H] as const,
          size: (u: number): number => R * hoopEnv(u),
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          glow: 0.5,
          p: { radius: 0.89, thickness: 0.22 },
        },
      },
    });

    // A wet glint streak travels round the front of the rim with the spin.
    const Rs = R * 0.95;
    const zSheen = 0.082 * R;
    const spanArc = sheen * TAU;
    const offHead = offF + 0.62;
    fx.ribbon({
      name: 'sheen',
      dur: DURATION,
      segments: 32,
      path(s: number, u: number): Vec3 {
        const a = spinAt(u) + offHead - spanArc * (1 - s);
        return [Rs * Math.cos(a), H + Rs * Math.sin(a), zSheen];
      },
      width: (u: number): number => 0.1 * R * envelope(u, 0.02, 0.95, 0.11, 0.14),
      taper: (s: number): number => Math.pow(s, 0.6),
      alpha: keys([0, 0], [0.05, 1], [0.8, 1], [0.93, 0]),
      color: ['core', 'accent', 'accent'],
      glow: 0.6,
    });

    // Ground ripples where the big drop lands: they lie on the floor at its landing spot.
    const reach = ripple * R;
    const xRel = Rc * Math.cos(RELEASE);
    const yRel = H + Rc * Math.sin(RELEASE);
    const rippleAt = (delay: number, scale: number, dur: number): void => {
      fx.shape(ring, {
        name: 'ripples',
        space: 'ground',
        at: tLand + delay,
        dur,
        pos: [xRel, 0, 0.015 * R] as const,
        size: (u: number): number => ((reach * scale) / 0.82) * (0.24 + 0.76 * ease.outCubic(u)),
        color: 'secondary',
        color2: 'accent',
        alpha: keys([0, 0], [0.1, 0.95], [0.55, 0.62], [1, 0]),
        glow: 0.4,
        p: { radius: 0.82, width: keys([0, 0.24], [0.25, 0.16], [0.7, 0.06], [1, 0.02]), bloom: 0.4 },
      });
    };
    rippleAt(0, 1, RIPPLE_TIME);
    rippleAt(ECHO_DELAY, 0.62, ECHO_TIME);

    // Droplets: two pairs slide along the spinning rim and fuse, then the two larger beads meet and fuse
    // into one heavy drop that rides to the release angle, lets go and falls to the floor.
    const slideA = (u: number): number => easeInOut((u - u0) / (uA - u0));
    const slideB = (u: number): number => easeInOut((u - u0) / (uB - u0));
    const slideToC = (u: number, start: number, from: number): number => from + (offF - from) * easeInOut((u - start) / (uC - start));
    const pending = (u: number, end: number): number => envelope(u, u0, end, 0.07, 0.022);

    bead(
      (u: number) => { const e = pending(u, uA) * r0; return [e, e]; },
      (u: number) => rim(spinAt(u) + offA - gapA * (1 - slideA(u))),
      () => 1.05,
    );
    bead(
      (u: number) => { const e = pending(u, uA) * r1; return [e, e]; },
      (u: number) => rim(spinAt(u) + offA + gapA * (1 - slideA(u))),
      () => 1.05,
    );
    bead(
      (u: number) => { const e = pending(u, uB) * r2; return [e, e]; },
      (u: number) => rim(spinAt(u) + offB - gapB * (1 - slideB(u))),
      () => 1.05,
    );
    bead(
      (u: number) => { const e = pending(u, uB) * r3; return [e, e]; },
      (u: number) => rim(spinAt(u) + offB + gapB * (1 - slideB(u))),
      () => 1.05,
    );
    bead(
      (u: number) => {
        const e = envelope(u, uA, uC, 0.03, 0.02) * rA;
        const w = wobble(u, uA, 0.22, 0.15);
        return [e * (1 + w), e * (1 - 0.8 * w)];
      },
      (u: number) => rim(spinAt(u) + slideToC(u, uA, offA)),
      (u: number) => glint(u, uA + 0.015),
    );
    bead(
      (u: number) => {
        const e = envelope(u, uB, uC, 0.03, 0.02) * rB;
        const w = wobble(u, uB, 0.22, 0.15);
        return [e * (1 + w), e * (1 - 0.8 * w)];
      },
      (u: number) => rim(spinAt(u) + slideToC(u, uB, offB)),
      (u: number) => glint(u, uB + 0.015),
    );
    const fall = (u: number): number => clamp01((u - uRel) / Math.max(1e-4, uLand - uRel));
    const landSquash = (u: number): number => smooth01((u - (uLand - 0.035)) / 0.035);
    bead(
      (u: number) => {
        const env = envelope(u, uC, uLand, 0.03, 0.018);
        const w = wobble(u, uC, 0.28, 0.16);
        const f = fall(u);
        const land = landSquash(u);
        const sx = 1 - 0.18 * f + 0.42 * land;
        const sy = 1 + 0.44 * f - 1.24 * land;
        const r = env * rF;
        return [r * (1 + w) * sx, r * (1 - 0.8 * w) * sy];
      },
      (u: number): Vec3 => {
        if (u <= uRel) return rim(spinAt(u) + offF);
        const f = fall(u);
        return [xRel, yRel * (1 - f * f) + 0.3 * rF * f * f, zFront * (1 - f)];
      },
      (u: number) => glint(u, uC + 0.02),
    );

    // Splash droplets thrown up and outward from the landing spot; stepped in real height with the game's gravity and wind.
    const totalDrops = Math.max(1, Math.round(spray * fx.intensity));
    const soft = fx.look.solid <= 0;
    const splashColor: readonly Role[] = ['core', 'primary', 'accent'];
    fx.sim<SplashDrop[]>({
      name: 'spray',
      at: tLand,
      init(rng) {
        const list: SplashDrop[] = [];
        for (let i = 0; i < totalDrops; i += 1) {
          const speed = rng.range(1.5, 2.5) * R;
          const cone = Math.min(1.38, Math.max(0.16, fan)) * rng.range(0.25, 1);
          const dir = rng.angle();
          const horiz = speed * Math.sin(cone);
          const lift = speed * Math.cos(cone);
          list.push({
            x: xRel,
            y: 0.02 * R,
            z: 0,
            vx: horiz * Math.cos(dir),
            vy: lift,
            vz: horiz * Math.sin(dir),
            age: 0,
            life: (2 * lift) / (12 * R) + 0.03,
            size: R * rng.range(0.05, 0.085),
            rot: rng.angle(),
            spin: rng.range(-7, 7),
            color: splashColor[i % splashColor.length]!,
            dead: false,
          });
        }
        return list;
      },
      step(list, dt, t, rng, io) {
        const g = 12 * R * io.gravity;
        const floorY = io.floor ? io.floor.y : 0;
        for (const d of list) {
          if (!d.dead) {
            d.age += dt;
            if (d.age >= d.life) {
              d.dead = true;
            } else {
              d.vx += io.wind * dt;
              d.vy -= g * dt;
              d.x += d.vx * dt;
              d.y += d.vy * dt;
              d.z += d.vz * dt;
              d.rot += d.spin * dt;
              if (d.y <= floorY && d.vy < 0) {
                if (io.floor && io.floor.bounce > 0.08) {
                  d.y = floorY;
                  d.vy = -d.vy * io.floor.bounce;
                  d.vx *= Math.max(0, 1 - io.floor.friction);
                  d.vz *= Math.max(0, 1 - io.floor.friction);
                } else {
                  d.dead = true;
                }
              }
            }
          }
        }
      },
      draw(list, pen, t, io) {
        const shown = Math.min(list.length, Math.round(list.length * io.density));
        for (let i = 0; i < shown; i += 1) {
          const d = list[i]!;
          if (!d.dead) {
            const u = clamp01(d.age / d.life);
            const fade = 1 - u * u;
            if (fade > 0.03) {
              pen.mark({
                x: d.x,
                y: d.y,
                z: d.z,
                size: d.size * (0.4 + 0.6 * fade),
                sprite: 'drop',
                color: d.color,
                alpha: soft ? fade : 1,
                rot: d.rot,
                aspect: 1.25,
                glow: soft ? 0.4 : 0,
              });
            }
          }
        }
      },
    });

    fx.sound('drip', { at: uA * DURATION, volume: 0.26, pitch: 1.28 });
    fx.sound('drip', { at: uB * DURATION, volume: 0.3, pitch: 0.98 });
    fx.sound('pop', { at: uC * DURATION, volume: 0.22, pitch: 1.35 });
    fx.sound('splash', { at: tLand, volume: 0.52, pitch: 1.04 });
  };
}

export default defineEffect({
  id: 'water.hoop-drop-merge',
  title: 'Droplets merging on a spinning hoop',
  category: 'water',
  use: 'Play where a spinning hoop or ring carries water droplets that slide together, merge into a heavy drop and drip to the floor.',
  find: {
    en: [
      'droplets merge on spinning hoop',
      'water drops merging on a spinning ring',
      'coalescing beads on a rotating hoop',
      'spinning hoop of water beads',
      'drops slide together on a spinning ring',
    ],
    zh: ['旋转圆环上水滴汇合', '水滴在旋转的圈上合并', '旋转水环上的水珠', '圆环上滑落汇聚的水滴'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.95,
  center: [0, CENTER_Y],
  kind: 'drops',
  objects: ['hoop'],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.78, max: 1.24, about: 'Radius of the spinning hoop in units.' },
    spin: { default: 1.5, min: 0.55, max: 2.5, about: 'Full turns the hoop makes over the play.' },
    beadSize: { default: 0.13, min: 0.085, max: 0.17, about: 'Radius of a starting droplet as a share of the hoop radius.' },
    mergeAt: { default: 0.31, min: 0.26, max: 0.38, about: 'Share of the play when the first two droplets join.' },
    sheen: { default: 0.34, min: 0.12, max: 0.6, about: 'Length of the wet glint streak travelling round the rim, in turns.' },
    ripple: { default: 0.45, min: 0.28, max: 0.58, about: 'Reach of the ground ripple as a share of the hoop radius.' },
    spray: { default: 10, min: 4, max: 20, about: 'Splash droplets thrown out where the big drop lands.' },
    fan: { default: 1.2, min: 0.5, max: 2, about: 'How wide the splash fan spreads out from the landing spot, in radians.' },
  },
  variants: {
    slowHeavy: {
      about: 'A slow heavy hoop gathers big drops that fall with a wide ripple.',
      speed: 0.82,
      params: { spin: 0.9, beadSize: 0.162, ripple: 0.56, sheen: 0.26, spray: 8, mergeAt: 0.33 },
    },
    fastWhip: {
      about: 'A fast taut spin flings the merged drop down quickly with a long bright glint.',
      speed: 1.3,
      params: { spin: 2.4, beadSize: 0.095, sheen: 0.55, ripple: 0.34, spray: 15, fan: 1.55 },
    },
    splashDay: {
      about: 'A small drop lands in a wide fan of bright spray.',
      params: { beadSize: 0.105, spray: 20, fan: 1.9, ripple: 0.55, sheen: 0.2 },
    },
    roseQuartz: {
      about: 'A rosy pink pair of large beads fuses on a slow, large hoop.',
      colors: ['#ff7fae', '#8f2358', '#ffd36b', '#fff0f6'],
      speed: 0.9,
      params: { radius: 1.15, beadSize: 0.155, spin: 1.1, sheen: 0.45, ripple: 0.52, spray: 14 },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
