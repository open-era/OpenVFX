import { clamp01, defineEffect, ease, keys, lerp, pulse, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec3 } from '../../core/index.ts';
import { progressFill, progressFlash, progressHead, progressTrack } from '../../shapes/progress-fill.ts';

type Params = 'length' | 'shape' | 'thickness' | 'headGlow' | 'sparkles' | 'ticks' | 'sheen' | 'response';

/** Two seconds: whole frames at 15 fps (30) and 12 fps (24) so stepped themes loop cleanly. */
const PERIOD = 2;
/** Clean shrink-shut release after stop(). */
const RELEASE = 0.45;
/** Fixed simulation step for sparkles and live-input smoothing. */
const STEP = 1 / 60;
/** Fraction of a 2 s demo cycle spent filling to 100%, and when the one-shot completion flash ends. */
const FULL_AT = 0.7;
const FLASH_END = 0.86;
/** Starting fill of the seamless demo cycle (matches u = 0 and u = 1 with zero slope). */
const BASE_FILL = 0.08;

/** Unit facing normal for the upright gauge panel (right, up, toward the viewer). */
function gaugeNormal(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// 3D-first: the gauge hangs in space as a lit upright panel turned about a fifth of a turn off-axis
// and leaning back a little, its parts stacked at distinct depths along the panel normal: the track
// recess at the back, the fill band standing proud of it, the leading bead hovering furthest forward
// and the completion wave riding out in depth. The 2D view ignores z and facing and draws the same
// x, y, size, colour and timing.
const GAUGE_FACE = gaugeNormal(-0.24, 0.10, 0.96);
const TRACK_Z = -0.02;
const FILL_Z = 0.03;
const HEAD_Z = 0.09;
const FLASH_Z = 0.035;
const FLASH_LIFT = 0.06;

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  r: number;
  role: Role;
}

interface SimState {
  rng: Rng;
  shown: number;
  prevShown: number;
  owed: number;
  flashed: boolean;
  sparkleList: Sparkle[];
  t: number;
}

/**
 * Default demo fill curve when the game has not set a live 'progress' input.
 * Fills from BASE_FILL to 1.0 in two smooth eased surges, holds at full for the flash,
 * then glides smoothly back to BASE_FILL so u = 0 and u = 1 meet seamlessly.
 */
function demoFill(u: number, response: number): number {
  const snap = clamp01((response - 2.5) / (16 - 2.5));
  if (u < FULL_AT) {
    const s = u / FULL_AT;
    const glide = ease.inOut(s);
    const surged = s < 0.48
      ? 0.5 * ease.outCubic(s / 0.48)
      : 0.5 + 0.5 * ease.outCubic((s - 0.48) / 0.52);
    return BASE_FILL + (1 - BASE_FILL) * lerp(glide, surged, 0.25 + 0.75 * snap);
  }
  if (u < FLASH_END) return 1;
  return 1 - (1 - BASE_FILL) * ease.inOut((u - FLASH_END) / (1 - FLASH_END));
}

/** Progress (0..1) through the demo completion flash, or 0 outside the flash window. */
function demoFlash(u: number): number {
  if (u < FULL_AT || u > FLASH_END) return 0;
  return (u - FULL_AT) / (FLASH_END - FULL_AT);
}

/** Leading-edge world position and forward tangent direction for a bar (isRing=false) or clockwise ring (isRing=true). */
function tipPose(fill: number, isRing: boolean, halfLen: number, ringR: number): { x: number; y: number; tx: number; ty: number; nx: number; ny: number } {
  const f = clamp01(fill);
  if (!isRing) {
    return { x: lerp(-halfLen, halfLen, f), y: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  }
  const ang = f * TAU;
  const sa = Math.sin(ang);
  const ca = Math.cos(ang);
  // Clockwise from top (0, +R): position = (R sin a, R cos a), tangent = (cos a, -sin a), outward normal = (sin a, cos a).
  return { x: ringR * sa, y: ringR * ca, tx: ca, ty: -sa, nx: sa, ny: ca };
}

/** Solid shrink-shut curve over the release, reaching 0 cleanly before the last stepped drawing. */
function closeShrink(e: number): number {
  return e >= 0.82 ? 0 : 1 - ease.in(e / 0.82);
}

/**
 * Per-layer live progress smoother.
 * When no 'progress' input is set (raw < 0), returns the pure demo curve with zero mutation.
 * When a game drives handle.set('progress', v), smoothly eases toward each new value and triggers one flash at full.
 */
function makeTracker(response: number): (u: number, raw: number) => { fill: number; flash: number } {
  let shown = 0;
  let lastU = -1;
  let flashAge = 99;
  let wasFull = false;
  return (u, raw) => {
    if (raw < 0) return { fill: demoFill(u, response), flash: demoFlash(u) };
    const target = clamp01(raw);
    if (lastU < 0) {
      shown = target * 0.05;
      lastU = u;
    } else {
      const du = u >= lastU ? u - lastU : u + 1 - lastU;
      const dt = Math.min(0.1, du * PERIOD);
      lastU = u;
      if (dt > 0) {
        const k = 1 - Math.exp(-response * dt);
        shown += (target - shown) * k;
        if (Math.abs(target - shown) < 0.002) shown = target;
        flashAge += dt;
      }
    }
    if (shown >= 0.995 && !wasFull) {
      wasFull = true;
      flashAge = 0;
    } else if (shown < 0.92) {
      wasFull = false;
    }
    const flashDur = 0.34;
    return { fill: shown, flash: flashAge < flashDur ? flashAge / flashDur : 0 };
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const isRing = fx.p.shape >= 0.5;
  const halfLen = fx.p.length * 0.5;
  const ringR = fx.p.length * 0.42;
  const geomLen = isRing ? ringR : halfLen;
  const halfThick = fx.p.thickness * 0.5;
  const fillThick = halfThick * 0.76;
  const ticks = Math.round(fx.p.ticks);
  const headGlow = fx.p.headGlow;
  const sheen = calm ? fx.p.sheen * 0.25 : fx.p.sheen;
  const response = fx.p.response;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const mode = isRing ? 1 : 0;

  // Quad sizes with safe margin for soft glow halos and outward completion flash so nothing clips the quad edge.
  const padTrack = soft ? 0.24 : 0.16;
  const trackHw = geomLen + halfThick + padTrack;
  const trackHh = (isRing ? ringR : 0) + halfThick + padTrack;
  const flashExpandMax = 0.2 + halfThick * 0.45;
  const padFlash = flashExpandMax + (soft ? 0.24 : 0.16);
  const flashHw = geomLen + halfThick + padFlash;
  const flashHh = (isRing ? ringR : 0) + halfThick + padFlash;
  const headQuad = 0.19 + halfThick * 0.72 + headGlow * 0.095;
  const glintBaseAngle = pix ? 0 : fx.rand.range(-0.18, 0.18);
  const closeGeom = { size: closeShrink, p: { len: closeShrink, thick: closeShrink } };
  const closeQuick = keys([0, 1], [0.38, 0]);

  // ---- 1. Track: standing track channel (secondary + primary rim) with subtle breathing rim; shrinks cleanly on stop.
  const trackGlow = flat ? 0 : 0.48;
  const trackBreath = pulse(1);
  fx.shape(progressTrack, {
    name: 'track',
    size: [trackHw, trackHh],
    pos: [0, 0, TRACK_Z], facing: GAUGE_FACE,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: trackGlow,
    p: { mode, len: geomLen, thick: halfThick, ticks, rim: (u) => 0.24 + 0.05 * trackBreath(u) },
    close: closeGeom,
  });

  // ---- 2. Fill: three-role active fill (secondary base -> primary body -> accent front) tracking live 'progress'.
  const fillTrack = makeTracker(response);
  const fillGlow = flat ? 0 : 0.8;
  fx.shape(progressFill, {
    name: 'fill',
    size: [trackHw, trackHh],
    pos: [0, 0, FILL_Z], facing: GAUGE_FACE,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: fillGlow,
    p: {
      mode, len: geomLen, thick: fillThick, sheen,
      fill: (u) => fillTrack(u, fx.input('progress', -1)).fill,
      pulse: (u) => {
        const fl = fillTrack(u, fx.input('progress', -1)).flash;
        return fl > 0 ? Math.sin(fl * Math.PI) : 0;
      },
    },
    close: closeGeom,
  });

  // ---- 3. Head: bright leading-edge bead with a 4-point diamond glint and scalable head glow.
  const headTrack = makeTracker(response);
  const headPos = (u: number): Vec3 => {
    const { fill, flash } = headTrack(u, fx.input('progress', -1));
    const pose = tipPose(fill, isRing, halfLen, ringR);
    const push = flash > 0 ? 0.04 * Math.sin(flash * Math.PI) : 0;
    return [pose.x, pose.y, HEAD_Z + push];
  };
  const headSize = (u: number): number => {
    const { fill, flash } = headTrack(u, fx.input('progress', -1));
    const show = clamp01(fill / 0.04);
    const boost = flash > 0 ? 1 + 0.35 * Math.sin(flash * Math.PI) : 1;
    const shimmer = calm ? 1 : 0.94 + 0.06 * Math.sin(u * TAU * 4);
    return headQuad * show * boost * shimmer;
  };
  fx.shape(progressHead, {
    name: 'head', pos: headPos, size: headSize,
    facing: GAUGE_FACE,
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0 : 0.95,
    p: {
      glint: (pix ? 0.34 : 0.38) + 0.14 * clamp01(headGlow / 1.8),
      coreSize: 0.16 + 0.07 * clamp01(headGlow / 1.8),
      haloGain: headGlow,
      spin: calm || pix ? glintBaseAngle : (u) => glintBaseAngle + 0.28 * Math.sin(u * TAU * 2),
    },
    close: { size: closeQuick },
  });

  // ---- 4. Sparkles: stepped sim shedding bright sparks/motes from the leading edge whenever it moves.
  // Responds to real gravity (io.gravity), wind (io.wind), and floor bounces (io.floor).
  const simSeed = fx.rand.int(0x7fffffff);
  const baseRate = fx.p.sparkles;
  const roles: readonly Role[] = ['core', 'accent', 'primary'];
  if (baseRate > 0) {
    fx.sim<SimState>({
      name: 'sparkles',
      init: () => ({ rng: new Rng(simSeed), shown: BASE_FILL, prevShown: BASE_FILL, owed: 0, flashed: false, sparkleList: [], t: 0 }),
      step(s, dt, t, _rng, io: SimIo) {
        s.t = t + dt;
        const rng = s.rng;
        const floor = io.floor;
        const raw = io.input('progress', -1);
        const u = ((t % PERIOD) + PERIOD) % PERIOD / PERIOD;
        s.prevShown = s.shown;
        if (raw < 0) {
          s.shown = demoFill(u, response);
        } else {
          const target = clamp01(raw);
          const k = 1 - Math.exp(-response * dt);
          s.shown += (target - s.shown) * k;
          if (Math.abs(target - s.shown) < 0.002) s.shown = target;
        }
        const delta = s.shown - s.prevShown;
        const moving = Math.abs(delta) / dt;
        const pose = tipPose(s.shown, isRing, halfLen, ringR);
        const spawnOne = (burst: boolean): void => {
          const back = delta >= 0 ? -1 : 1;
          const side = rng.sign();
          const fan = rng.range(0.35, 1.15) * side;
          const dirX = pose.tx * back * Math.cos(fan) - pose.ty * back * Math.sin(fan);
          const dirY = pose.tx * back * Math.sin(fan) + pose.ty * back * Math.cos(fan);
          const spd = (burst ? rng.range(0.9, 1.6) : rng.range(0.55, 1.2)) * (calm ? 0.55 : 1);
          const edgeSign = isRing ? 1 : side;
          const off = edgeSign * rng.range(fillThick * 0.55, fillThick * 1.05);
          const sx = pose.x + pose.nx * off;
          let sy = pose.y + pose.ny * off;
          if (floor && sy < floor.y) sy = floor.y;
          const vx = (burst ? pose.nx * edgeSign * 0.65 + dirX * 0.65 : dirX * 0.85 + pose.nx * edgeSign * 0.35) * spd;
          const vy = (burst ? pose.ny * edgeSign * 0.65 + dirY * 0.65 : dirY * 0.85 + pose.ny * edgeSign * 0.35) * spd + rng.range(0.28, 0.68);
          const life = burst ? rng.range(0.22, 0.34) : rng.range(0.2, 0.36);
          const size = rng.range(0.042, 0.072) * (0.85 + 0.15 * clamp01(headGlow / 1.5));
          const role = roles[rng.int(roles.length)] ?? 'accent';
          const r = rng.next();
          s.sparkleList.push({ x: sx, y: sy, vx, vy, age: 0, life, size, r, role });
        };

        // Shed sparkles while moving; emit a crisp micro-burst the instant progress hits full.
        if (!io.stopped) {
          const motionScale = clamp01(moving * 1.4);
          if (motionScale > 0.04) {
            s.owed += baseRate * motionScale * io.intensity * io.density * (calm ? 0.45 : 1) * dt;
          }
          while (s.owed >= 1 && s.sparkleList.length < Math.max(8, Math.round(90 * io.density))) {
            s.owed -= 1;
            spawnOne(false);
          }
          if (s.shown >= 0.992 && !s.flashed) {
            s.flashed = true;
            const n = Math.max(2, Math.round(Math.min(10, baseRate * 0.45) * io.intensity * io.density * (calm ? 0.5 : 1)));
            for (let i = 0; i < n; i += 1) spawnOne(true);
          } else if (s.shown < 0.9) {
            s.flashed = false;
          }
        }

        const grav = 1.65 * io.gravity;
        const drag = 2.4;
        for (let i = s.sparkleList.length - 1; i >= 0; i -= 1) {
          const p = s.sparkleList[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.sparkleList.splice(i, 1);
          } else {
            p.vx += io.wind * dt;
            p.vy -= grav * dt;
            const damp = Math.max(0, 1 - drag * dt);
            p.vx *= damp;
            p.vy *= damp;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < -0.2) p.vx *= 1 - floor.friction;
              p.vy = p.vy < 0 ? -p.vy * floor.bounce : p.vy;
            }
          }
        }
      },
      draw(s, pen: Pen, lt: number, io: SimIo) {
        const stopFade = !io.stopped ? 1 : clamp01(1 - io.sinceStop / (RELEASE * 0.42));
        if (stopFade <= 0) return;
        const since = Math.max(0, Math.min(STEP, lt - s.t));
        const floorY = io.floor ? io.floor.y : -Infinity;
        for (const p of s.sparkleList) {
          const u = p.age / p.life;
          const x = p.x + p.vx * since;
          const y = Math.max(floorY, p.y + p.vy * since);
          const shrink = u < 0.14 ? 0.45 + 0.55 * (u / 0.14) : 1 - ease.in((u - 0.14) / 0.86);
          const sz = p.size * shrink * stopFade;
          if (sz > 0.004) {
            const rot = Math.atan2(p.vy, p.vx);
            if (soft) {
              const a = (1 - u) * stopFade;
              pen.mark({ x, y, size: sz * 2.2, sprite: 'glow', color: p.role, alpha: 0.48 * a, rand: p.r });
              pen.mark({ x, y, size: sz * 1.05, aspect: 1.85, rot, sprite: 'spark', color: u < 0.25 ? 'core' : p.role, alpha: a, glow: 1, rand: p.r });
            } else {
              // Flat & pixel themes: crisp solid marks that shrink cleanly to nothing with zero alpha dither.
              pen.mark({ x, y, size: sz * (pix ? 0.8 : 0.82), aspect: pix ? 1 : 1.35, rot: pix ? 0 : rot, sprite: u < 0.35 ? 'spark' : 'mote', color: u < 0.2 ? 'core' : p.role, alpha: 1, glow: 0, rand: p.r });
            }
          }
        }
      },
    });
  }

  // ---- 5. Completion flash: crisp one-shot expanding wave around the full bar or ring when progress reaches 100%.
  const flashTrack = makeTracker(response);
  const flashWidthBase = Math.max(0.06, halfThick * 0.55) * (flat ? Math.max(1, fx.look.chunk * 0.72) : 1);
  fx.shape(progressFlash, {
    name: 'flash',
    size: [flashHw, flashHh],
    pos: (u: number): Vec3 => {
      const fl = flashTrack(u, fx.input('progress', -1)).flash;
      const lift = fl > 0 && fl < 1 ? FLASH_LIFT * ease.outCubic(fl) : 0;
      return [0, 0, FLASH_Z + lift];
    },
    facing: GAUGE_FACE,
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0 : 0.95,
    alpha: (u) => {
      const fl = flashTrack(u, fx.input('progress', -1)).flash;
      if (fl <= 0 || fl >= 1) return 0;
      return flat ? 1 : keys([0, 0], [0.14, 1], [1, 0])(fl);
    },
    p: {
      mode, len: geomLen, thick: halfThick,
      expand: (u) => {
        const fl = flashTrack(u, fx.input('progress', -1)).flash;
        return fl > 0 ? flashExpandMax * ease.outCubic(fl) : 0;
      },
      width: (u) => {
        const fl = flashTrack(u, fx.input('progress', -1)).flash;
        if (fl <= 0 || fl >= 1) return 0;
        return flashWidthBase * (1 - ease.out(fl));
      },
      wash: (u) => {
        const fl = flashTrack(u, fx.input('progress', -1)).flash;
        return fl > 0 && !flat ? 0.65 * (1 - ease.outCubic(fl)) : 0;
      },
    },
    close: { size: closeShrink, p: { len: closeShrink, thick: closeShrink, expand: closeShrink, width: closeQuick } },
  });

  // ---- 6. Light: subtle UI glow following the active fill and peaking on the completion flash.
  const lightTrack = makeTracker(response);
  fx.light({
    name: 'light', color: 'primary', radius: fx.p.length * 1.4,
    intensity: (u) => {
      const { fill, flash } = lightTrack(u, fx.input('progress', -1));
      const flashBoost = flash > 0 ? 0.75 * Math.sin(flash * Math.PI) : 0;
      return 0.35 + 0.55 * fill + flashBoost;
    },
    close: { alpha: closeShrink },
  });

  // ---- Audio & subtle tactile camera feel on completion.
  fx.sound('charge', { loop: true, volume: 0.25, pitch: 1.1 });
  fx.sound('sparkle', { at: PERIOD * FULL_AT, volume: 0.55, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.4 });
  fx.feel({ at: PERIOD * FULL_AT, zoom: 0.018 });
}

export default defineEffect({
  id: 'ui.progress-fill',
  title: 'Progress fill',
  category: 'ui',
  use: 'A bar or ring fills smoothly toward a live progress input as something loads, charges or is captured, shedding sparkles at the moving head and flashing once at full.',
  find: {
    en: ['progress bar', 'progress ring', 'loading bar', 'capture gauge', 'charge meter', 'fill bar', 'radial progress', 'cast bar', 'progress'],
    zh: ['进度条', '进度环', '加载条', '占领进度', '蓄力条', '读条', '充能条'],
  },
  events: ['charge.gather'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.7,
  extentMax: 2.5,
  elemental: true,
  params: {
    length: { default: 2.2, min: 1, max: 3.4, about: 'Total length of the bar in units, or overall size of the ring (ring radius is 0.42 times length).' },
    shape: { default: 0, min: 0, max: 1, about: 'Gauge shape: under 0.5 draws a horizontal bar along x, 0.5 or above draws a clockwise ring.' },
    thickness: { default: 0.32, min: 0.18, max: 0.46, about: 'Band thickness of the track and fill in units.' },
    headGlow: { default: 1, min: 0.2, max: 1.8, about: 'Size and brightness of the leading-edge head glint and its glow.' },
    sparkles: { default: 14, min: 0, max: 32, about: 'Sparkles shed per second from the leading edge while it moves; 0 for none.' },
    ticks: { default: 5, min: 0, max: 10, about: 'Segment tick notches along the track; 0 for a smooth track. Rounded to a whole number.' },
    sheen: { default: 0.8, min: 0, max: 1.5, about: 'Strength of the forward-gliding energy sheen along the filled bar or ring; 0 for a steady solid fill.' },
    response: { default: 7, min: 2.5, max: 16, about: 'How briskly the fill eases toward each new progress value: low glides slowly, high snaps tightly.' },
  },
  variants: {
    ring: {
      about: 'A circular capture or loading ring with eight segment notches and a bright leading glint.',
      params: { shape: 1, length: 2.3, thickness: 0.3, ticks: 8, headGlow: 1.2 },
    },
    charge: {
      about: 'An energetic golden-orange power charge bar with dense trailing sparkles and a brisk response.',
      colors: ['#ff9f1a', '#7c2400', '#fff066'],
      params: { length: 2.6, thickness: 0.34, headGlow: 1.5, sparkles: 26, sheen: 1.3, response: 13 },
    },
    capture: {
      about: 'An emerald-cyan capture ring that fills smoothly with a steady sheen and gentle sparkles.',
      colors: ['#16e89a', '#0a4f66', '#9effe8'],
      params: { shape: 1, length: 2.6, thickness: 0.34, ticks: 6, response: 4.5, sparkles: 12 },
    },
    minimal: {
      about: 'A slim, quiet HUD bar with no track ticks and no shedding sparkles.',
      params: { length: 1.8, thickness: 0.18, ticks: 0, sparkles: 0, sheen: 0.2, headGlow: 0.55 },
    },
    overdrive: {
      about: 'A wide magenta-violet overdrive gauge with heavy head glow and vivid energy sparkles.',
      colors: ['#ff2d95', '#5a12b8', '#ffe36e'],
      params: { length: 3, thickness: 0.4, headGlow: 1.7, sparkles: 30, sheen: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
