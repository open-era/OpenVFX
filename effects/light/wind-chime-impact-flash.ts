import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { chimeTube, clapperBob } from '../../shapes/wind-chime-impact-flash.ts';

type Param = 'tubes' | 'length' | 'spread' | 'swing' | 'flash' | 'spikes' | 'count' | 'sparkSpeed';

const DURATION = 0.9;
const IMPACT = 0.26;
const CLOSE_FROM = 0.72;
const CLOSE_TO = 0.84;

// The rig is designed in 3D: a hook, a horizontal hoop at depth, tubes around it, and a striker swinging in
// the vertical plane through the struck tube. The 2D view is this 3D scene projected from slightly above.
const YAW = 0.42;
const TILT = 0.26;
const DEPTH_SIZE = 0.1;
const HOOK_Y = 1.42;
const HOOP_Y = 0.96;
const CORD = 0.16;
const STRIKER_LEN = 0.66;
const TUBE_BORE = 0.056;
const BOB_R = 0.12;
const THETA_T = 0.78;
// Visual extents of the custom shapes inside their quads.
const TUBE_PAD_X = 0.67;
const TUBE_PAD_Y = 0.795;
const BOB_PAD = 0.78 / 1.2;

interface Tube {
  target: boolean;
  theta: number;
  radius: number;
  len: number;
  cord: number;
  amp: number;
  delay: number;
  phase: number;
  hit: number;
}

interface Glint {
  frac: number;
  delay: number;
  size: number;
  rot: number;
}

function project3(p: Vec3): Vec2 {
  const c = Math.cos(YAW);
  const s = Math.sin(YAW);
  const depth = -p[0] * s + p[2] * c;
  return [p[0] * c + p[2] * s, p[1] - TILT * depth];
}

function depth3(p: Vec3): number {
  return -p[0] * Math.sin(YAW) + p[2] * Math.cos(YAW);
}

/** Shrinks the whole standing rig cleanly to nothing before the end so stepped themes leave no ghost. */
function closeOut(u: number): number {
  if (u <= CLOSE_FROM) return 1;
  if (u >= CLOSE_TO) return 0;
  return 1 - ease.in((u - CLOSE_FROM) / (CLOSE_TO - CLOSE_FROM));
}

/** Quick pop then shrink to nothing. */
function popCurve(u: number): number {
  if (u < 0.2) return 0.4 + 0.6 * ease.outBack(u / 0.2);
  return Math.max(0, 1 - ease.in((u - 0.2) / 0.7));
}

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { tubes, length, spread, swing, flash: flashReach, spikes, count, sparkSpeed } =
      fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const flashR = flashReach * k;
    const n = Math.max(3, Math.round(tubes));
    const startAngle = -swing * (calm ? 0.34 : 1);
    const solid = fx.look.solid > 0;

    // ---- The 3D rig: hoop, tubes and the striker's plane. ----
    const targetRadius = Math.max(0.12, spread - TUBE_BORE - BOB_R * 0.8);
    const phiHit = Math.asin(Math.min(0.92, targetRadius / STRIKER_LEN));
    const contactY = HOOP_Y - STRIKER_LEN * Math.cos(phiHit);
    const contactRad = spread - TUBE_BORE * 0.55;
    const contact3d: Vec3 = [Math.sin(THETA_T) * contactRad, contactY, Math.cos(THETA_T) * contactRad];
    const contact2d = project3(contact3d);
    const dirU: Vec3 = [Math.sin(THETA_T), 0, Math.cos(THETA_T)];
    const hitLocal = 1 - (2 * (STRIKER_LEN * Math.cos(phiHit) - CORD)) / Math.max(0.2, length);

    const starRot = fx.rand.range(0, TAU);
    const tubeList: Tube[] = [];
    for (let i = 0; i < n; i++) {
      const target = i === 0;
      const theta = target ? THETA_T : THETA_T + (TAU * i) / n + fx.rand.range(-0.1, 0.1);
      const radius = target ? spread : spread * fx.rand.range(0.92, 1.05);
      const lenScale = target ? fx.rand.range(0.98, 1.02) : (1 - 0.075 * i) * fx.rand.range(0.94, 1.02);
      const len = length * lenScale;
      const cord = CORD * fx.rand.range(0.9, 1.1);
      const amp = target ? 0.24 + 0.34 * swing : 0.05 * (0.5 + swing) * fx.rand.range(0.6, 1.1);
      const delay = target ? 0 : 0.035 + 0.028 * i + fx.rand.range(0, 0.02);
      const phase = fx.rand.range(0, TAU);
      const hit = target ? Math.max(-0.35, Math.min(0.65, hitLocal)) : fx.rand.range(-0.1, 0.2);
      tubeList.push({ target, theta, radius, len, cord, amp, delay, phase, hit });
    }
    const targetTube = tubeList[0] as Tube;

    // Short echo glints running down the struck tube after the contact flash.
    const strikeGlints: Glint[] = [];
    for (let j = 0; j < 2; j++) {
      strikeGlints.push({
        frac: 0.33 + j * 0.35 + fx.rand.range(-0.04, 0.04),
        delay: 0.105 + j * 0.175 + fx.rand.range(0, 0.012),
        size: fx.rand.range(0.18, 0.26),
        rot: fx.rand.range(0, TAU),
      });
    }

    // ---- Motion: striker swings in from rest to the contact angle, then rebounds and damps. ----
    const ball3d = (phi: number): Vec3 => {
      const rad = STRIKER_LEN * Math.sin(phi);
      return [dirU[0] * rad, HOOP_Y - STRIKER_LEN * Math.cos(phi), dirU[2] * rad];
    };
    const phiAt = (t: number): number => {
      if (t <= 0) return startAngle;
      if (t < IMPACT) {
        const u = t / IMPACT;
        return startAngle + (phiHit - startAngle) * Math.pow(u, 1.85);
      }
      const s = t - IMPACT;
      if (s <= 0.032) return phiHit;
      const r = s - 0.032;
      const amp = swing * (calm ? 0.38 : 0.72);
      return phiHit - amp * Math.exp(-5.0 * r) * Math.sin(7.6 * r);
    };
    const tubeAngleAt = (t: number, tube: Tube): number => {
      const s = t - IMPACT - tube.delay;
      if (s <= 0) return 0;
      return tube.amp * Math.exp(-4.8 * s) * Math.sin(7.2 * s);
    };
    const tubePoint3 = (tube: Tube, alpha: number, d: number): Vec3 => {
      const sn = Math.sin(tube.theta);
      const cs = Math.cos(tube.theta);
      const sa = Math.sin(alpha);
      const ca = Math.cos(alpha);
      const rad = tube.radius + d * sa;
      return [sn * rad, HOOP_Y - tube.cord - d * ca, cs * rad];
    };
    const hoopAt = (angle: number): Vec3 => [Math.sin(angle) * spread, HOOP_Y, Math.cos(angle) * spread];
    const depthOf = (tube: Tube): number => tube.radius * Math.cos(tube.theta + YAW);
    const ordered = [...tubeList].sort((a, b) => depthOf(a) - depthOf(b));
    const backTubes = ordered.filter((tube) => depthOf(tube) < 0);
    const frontTubes = ordered.filter((tube) => depthOf(tube) >= 0);

    // All tube cords in one consecutive ribbon pass (one draw item), then the tube shapes in depth order.
    const drawCords = (): void => {
      for (const tube of tubeList) {
        fx.ribbon({
          name: 'tubes',
          dur: DURATION,
          segments: 3,
          width: (u) => 0.022 * closeOut(u),
          alpha: closeOut,
          taper: () => 1,
          color: ['secondary', 'primary', 'secondary'],
          path: (s, u) => {
            const alpha = tubeAngleAt(u * DURATION, tube);
            const a = project3([Math.sin(tube.theta) * tube.radius, HOOP_Y, Math.cos(tube.theta) * tube.radius]);
            const b = project3(tubePoint3(tube, alpha, 0));
            return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
          },
        });
      }
    };
    const drawTubes = (list: Tube[]): void => {
      for (const tube of list) {
        fx.shape(chimeTube, {
          name: 'tubes',
          dur: DURATION,
          pos: (u) => {
            const alpha = tubeAngleAt(u * DURATION, tube);
            return project3(tubePoint3(tube, alpha, tube.len * 0.5));
          },
          rot: (u) => {
            const alpha = tubeAngleAt(u * DURATION, tube);
            const a = project3(tubePoint3(tube, alpha, 0));
            const b = project3(tubePoint3(tube, alpha, tube.len));
            return Math.atan2(-(a[0] - b[0]), a[1] - b[1]);
          },
          size: [
            (u) => (TUBE_BORE / TUBE_PAD_X) * (1 + DEPTH_SIZE * depthOf(tube)),
            (u) => {
              const alpha = tubeAngleAt(u * DURATION, tube);
              const a = project3(tubePoint3(tube, alpha, 0));
              const b = project3(tubePoint3(tube, alpha, tube.len));
              const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
              return Math.max(0.02, (span * 0.5) / TUBE_PAD_Y);
            },
          ],
          color: 'primary',
          color2: 'secondary',
          color3: 'core',
          alpha: closeOut,
          glow: 0,
          p: {
            flash: (u) => {
              const s = u * DURATION - IMPACT;
              if (s < 0) return 0;
              if (tube.target) return Math.exp(-s / 0.17) * (0.78 + 0.22 * Math.cos(9.5 * s));
              return 0.22 * Math.exp(-s / 0.16);
            },
            hit: tube.hit,
            shine: (u) => {
              const t = u * DURATION;
              const base = 0.72 * Math.sin(TAU * 0.85 * u + tube.phase);
              const kick = tube.target && t >= IMPACT ? 0.35 * Math.exp(-(t - IMPACT) / 0.2) : 0;
              return base + kick;
            },
          },
        });
      }
    };

    // ---- 1. Hanger: hook eyelet, hanging stem and the hoop behind every tube. ----
    fx.ribbon({
      name: 'hanger',
      dur: DURATION,
      segments: 4,
      width: (u) => 0.034 * closeOut(u),
      alpha: closeOut,
      taper: () => 1,
      color: ['secondary', 'primary', 'accent'],
      path: (s) => [0, HOOK_Y + (HOOP_Y - HOOK_Y) * s],
    });
    fx.ribbon({
      name: 'hanger',
      dur: DURATION,
      segments: 40,
      width: (u) => 0.046 * closeOut(u),
      alpha: closeOut,
      taper: () => 1,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      path: (s) => project3(hoopAt(TAU * s)),
    });
    fx.ribbon({
      name: 'hanger',
      dur: DURATION,
      segments: 16,
      width: (u) => 0.032 * closeOut(u),
      alpha: closeOut,
      taper: () => 1,
      color: ['secondary', 'primary', 'accent'],
      path: (s) => [0.075 * Math.cos(TAU * s), HOOK_Y + 0.085 * Math.sin(TAU * s)],
    });

    // ---- 2. Cords, then the tubes behind the striker's swing plane. ----
    drawCords();
    drawTubes(backTubes);

    // ---- 3. Striker: motion smear along the swing arc, tying string and the round clapper bob. ----
    const trailDur = IMPACT + 0.22;
    const arcPoint = (s: number): Vec3 => {
      const angle = startAngle + (phiHit - startAngle) * s;
      const rad = STRIKER_LEN * 0.96 * Math.sin(angle);
      return [dirU[0] * rad, HOOP_Y - STRIKER_LEN * 0.96 * Math.cos(angle), dirU[2] * rad];
    };
    const arcHead = (u: number): number => {
      const t = u * trailDur;
      return t >= IMPACT ? 1 : Math.pow(t / IMPACT, 1.85);
    };
    fx.ribbon({
      name: 'striker',
      dur: trailDur,
      segments: 28,
      head: arcHead,
      tail: (u) => {
        const t = u * trailDur;
        const h = arcHead(u);
        if (t <= IMPACT) return Math.max(0, h - 0.42);
        return Math.min(1, 0.58 + 0.42 * ((t - IMPACT) / 0.22));
      },
      width: (u) => {
        const t = u * trailDur;
        const rise = Math.min(1, t / 0.1);
        const out = t <= IMPACT ? 1 : Math.max(0, 1 - (t - IMPACT) / 0.22);
        return 0.085 * rise * out;
      },
      taper: (s) => 0.22 + 0.78 * Math.pow(s, 0.7),
      color: ['secondary', 'primary', 'accent'],
      alpha: (u) => {
        const t = u * trailDur;
        if (t <= IMPACT) return 0.5 + 0.4 * Math.min(1, t / IMPACT);
        return 0.9 * Math.max(0, 1 - (t - IMPACT) / 0.22);
      },
      glow: 0.45,
      path: (s) => project3(arcPoint(s)),
    });
    fx.ribbon({
      name: 'striker',
      dur: DURATION,
      segments: 2,
      width: (u) => 0.03 * closeOut(u),
      alpha: closeOut,
      taper: () => 1,
      color: ['secondary', 'accent', 'primary'],
      path: (s, u) => {
        const b = project3(ball3d(phiAt(u * DURATION)));
        return [b[0] * s, HOOP_Y + (b[1] - HOOP_Y) * s];
      },
    });
    fx.shape(clapperBob, {
      name: 'striker',
      dur: DURATION,
      pos: (u) => project3(ball3d(phiAt(u * DURATION))),
      size: (u) => {
        const b = ball3d(phiAt(u * DURATION));
        return (BOB_R / BOB_PAD) * (1 + DEPTH_SIZE * depth3(b));
      },
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      alpha: closeOut,
      glow: 0.22,
      p: {
        heat: (u) => {
          const s = u * DURATION - IMPACT;
          return s <= 0 ? 0 : Math.exp(-s / 0.18);
        },
      },
    });

    // ---- 4. Tubes in front of the striker: the struck tube lights up as the bob touches it. ----
    drawTubes(frontTubes);

    // ---- 5. Flash: soft glow, spiked star, hot core and echo glints down the struck tube. ----
    fx.shape(glow, {
      name: 'flash',
      at: IMPACT,
      dur: 0.28,
      pos: contact2d,
      size: (u) => flashR * (0.5 + 0.5 * ease.outCubic(Math.min(1, u / 0.3))) * (1 - ease.in(u)),
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0.85], [0.1, 1], [1, 0]),
      glow: 0.75,
      p: { radius: 1, power: 2.1 },
    });
    fx.shape(burst, {
      name: 'flash',
      at: IMPACT,
      dur: 0.22,
      pos: contact2d,
      rot: (u) => starRot + 0.38 * ease.outCubic(u),
      size: (u) => flashR * 0.95 * popCurve(u),
      color: 'accent',
      color2: 'core',
      alpha: solid ? 1 : fall(0.22, ease.out),
      glow: 0.95,
      p: {
        radius: 0.86,
        spikes: Math.max(4, Math.round(spikes)),
        sharp: 1.75,
        inner: 0.26,
        jitter: 0.3,
      },
    });
    for (const g of strikeGlints) {
      const gAt = IMPACT + g.delay;
      const gDur = 0.15;
      fx.shape(burst, {
        name: 'flash',
        at: gAt,
        dur: gDur,
        pos: (u) => {
          const alpha = tubeAngleAt(gAt + u * gDur, targetTube);
          return project3(tubePoint3(targetTube, alpha, g.frac * targetTube.len));
        },
        rot: g.rot,
        size: (u) => flashR * g.size * popCurve(u),
        color: 'accent',
        color2: 'core',
        alpha: solid ? 1 : fall(0.2, ease.out),
        glow: 0.92,
        p: {
          radius: 0.86,
          spikes: Math.max(4, Math.round(spikes * 0.55)),
          sharp: 1.9,
          inner: 0.22,
          jitter: 0.35,
        },
      });
    }
    fx.light({
      name: 'flash',
      at: IMPACT,
      dur: 0.26,
      pos: contact2d,
      color: 'primary',
      intensity: (u) => keys([0, 0.35], [0.16, 1], [1, 0])(u) * k,
      radius: flashR * 2.2,
    });

    // ---- 6. Ripple: two rings running out from the contact point. ----
    const collapse = keys([0, 1], [0.7, 1], [0.97, 0], [1, 0]);
    fx.shape(ring, {
      name: 'ripple',
      at: IMPACT,
      dur: 0.36,
      pos: contact2d,
      size: (u) => flashR * 0.88 * (0.34 + 0.66 * ease.outCubic(Math.min(1, u / 0.75))) * collapse(u),
      color: 'primary',
      color2: 'core',
      alpha: solid ? 1 : keys([0, 0.9], [0.08, 1], [0.5, 1], [0.95, 0]),
      glow: 0.78,
      p: { radius: ramp(0.18, 0.8, ease.outCubic), width: ramp(0.14, 0.06, ease.inOut), bloom: 0.6 },
    });
    fx.shape(ring, {
      name: 'ripple',
      at: IMPACT + 0.055,
      dur: 0.34,
      pos: contact2d,
      size: (u) => flashR * 0.68 * (0.34 + 0.66 * ease.outCubic(Math.min(1, u / 0.75))) * collapse(u),
      color: 'accent',
      color2: 'core',
      alpha: solid ? 1 : keys([0, 0.8], [0.08, 1], [0.5, 1], [0.95, 0]),
      glow: 0.68,
      p: { radius: ramp(0.16, 0.78, ease.outCubic), width: ramp(0.13, 0.07, ease.inOut), bloom: 0.45 },
    });

    // ---- 7. Sparks: 3D spray from the contact point, plus a few buoyant glints. ----
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: IMPACT,
      count: count * fx.intensity,
      life: [0.22, 0.46],
      from: { shape: 'point', at: contact2d },
      flight: { from3d: { shape: 'sphere', at: contact3d, r: 0.035 }, dragZ: 1.8 },
      speed: [sparkSpeed * 0.35, sparkSpeed],
      gravity: 2.6,
      drag: 2.3,
      size: [0.028 * k, 0.058 * k],
      aspect: [1.5, 3],
      rot: 'velocity',
      velocityStretch: { amount: 0.6, max: 3.2 },
      sizeOver: (u) => 1 - u * u,
      alphaOver: (u) => Math.pow(1 - u, 1.4),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.9,
    });
    fx.sprites({
      name: 'sparks',
      sprite: 'flare',
      at: IMPACT,
      count: Math.max(1, count * 0.35 * fx.intensity),
      life: [0.3, 0.5],
      from: { shape: 'point', at: contact2d },
      flight: { from3d: { shape: 'sphere', at: contact3d, r: 0.05 }, dragZ: 1.1 },
      speed: [sparkSpeed * 0.18, sparkSpeed * 0.55],
      gravity: -0.35,
      drag: 1.1,
      size: [0.05 * k, 0.1 * k],
      rot: [0, TAU],
      spin: [-2.4, 2.4],
      sizeOver: (u) => 0.55 + 0.45 * Math.sin(Math.PI * u),
      alphaOver: fade(0.14, 0.35),
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
    });

    // ---- Feel and sound: the chime note rings and echoes with the light. ----
    fx.feel({ at: IMPACT, shake: 0.14, hitstop: 28, zoom: 0.02 });
    fx.sound('whoosh', { at: 0.02, volume: 0.33, pitch: 1.6 });
    fx.sound('chime', { at: IMPACT, volume: 0.8, pitch: 1.2 });
    fx.sound('sparkle', { at: IMPACT + 0.02, volume: 0.4, pitch: 1.35 });
    fx.sound('chime', { at: IMPACT + 0.16, volume: 0.34, pitch: 1.68 });
  };
}

export default defineEffect({
  id: 'light.wind-chime-impact-flash',
  title: 'Wind chime strike flash',
  category: 'light',
  use: 'Play where a suspended wind chime hangs when its swinging striker strikes a tube and flashes at the contact point.',
  find: {
    en: [
      'wind chime flashes on impact',
      'wind chime struck by striker',
      'hanging chime flash on hit',
      'wind bell strike glint',
      'suspended chime impact flash',
    ],
    zh: ['风铃撞击闪光', '风铃被敲响闪光', '悬挂风铃撞击闪亮', '风铃撞管闪光'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  center: [0.3, 0.45],
  extent: 1.35,
  extentMax: 1.95,
  kind: 'glints',
  objects: ['hanger', 'tubes', 'striker'],
  elemental: true,
  params: {
    tubes: { default: 4, min: 3, max: 5, about: 'Number of hanging chime tubes around the hoop.' },
    length: { default: 0.88, min: 0.62, max: 1.12, about: 'Length of the longest, struck tube in units.' },
    spread: { default: 0.5, min: 0.36, max: 0.62, about: 'Radius of the hoop the tubes hang from in units.' },
    swing: { default: 0.5, min: 0.3, max: 0.72, about: 'How far the striker draws back, in radians, before swinging in.' },
    flash: { default: 0.85, min: 0.55, max: 1.3, about: 'Reach of the contact flash and its ripple in units.' },
    spikes: { default: 8, min: 4, max: 14, about: 'Number of points on the contact star flash.' },
    count: { default: 12, min: 4, max: 28, about: 'Sparks and glints thrown from the contact point.' },
    sparkSpeed: { default: 2, min: 1.2, max: 3, about: 'Flight speed of the thrown sparks in units per second.' },
  },
  variants: {
    gentle: {
      about: 'A light tap on three short tubes with a small soft flash and only a few stray sparks.',
      params: { tubes: 3, length: 0.68, spread: 0.44, swing: 0.32, flash: 0.6, spikes: 6, count: 6, sparkSpeed: 1.4 },
      speed: 0.85,
    },
    brilliant: {
      about: 'A hard strike on five long tubes throws a huge spiky star and a dense shower of glints.',
      params: { tubes: 5, length: 1.1, spread: 0.6, swing: 0.68, flash: 1.24, spikes: 14, count: 28, sparkSpeed: 2.8 },
      speed: 1.12,
    },
    brass: {
      about: 'Warm brass tubes and a golden flash for a sunlit garden or courtyard chime.',
      colors: ['#ffc65c', '#7a3d10', '#fff1b0', '#fffbe6'],
      params: { tubes: 5, length: 0.98, spread: 0.54, flash: 0.95, spikes: 10 },
      speed: 0.95,
    },
    pocket: {
      about: 'A tiny three-tube charm hanging close with a quick small flash and few sparks.',
      params: { tubes: 3, length: 0.62, spread: 0.38, swing: 0.34, flash: 0.55, count: 5, sparkSpeed: 1.3 },
      scale: 0.72,
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
