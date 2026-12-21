import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

/** Length of the whole play in seconds: the slowest pulse still has its retreat inside it. */
const DUR = 2.6;
/** Seconds the three ends take to grow out of the knot, each one after the one before. */
const GROW = 0.6;
/** Seconds between the first and the second end starting to grow, as the needle teases them out. */
const TEASE = 0.12;
/** When the first end starts to grow, and when the pulse leaves the start of the thread. */
const FIRST = 0.3;
const START = 0.7;
/** Seconds the threads and the knot take to draw themselves back in after the tips have lit. */
const RETREAT = 0.65;
/** The three ends leave the knot at its three lobes, which sit at these angles (before the knot's own turn). */
const LOBE = [Math.PI / 6, Math.PI / 6 + (2 * Math.PI) / 3, Math.PI / 6 + (4 * Math.PI) / 3] as const;
/** The way the ends all point when they are bunched together: up. */
const UP = Math.PI / 2;

export default defineEffect({
  id: 'ambient.paradox',
  title: 'Three-ended thread',
  category: 'ambient',
  kind: 'pathpulse',
  objects: ['lens', 'needle'],
  use: 'A puzzle, a riddle or an impossible object: a knot in a thread teases out three loose ends, and one pulse of light runs the whole thread and lights all three tips at once. Play it where the strange object sits.',
  find: {
    en: ['thread', 'three ends', 'knot', 'paradox', 'impossible object', 'puzzle solved', 'string', 'pulse of light', 'microscope', 'tangle'],
    zh: ['悖论', '线头', '绳结', '三个线端', '脉冲', '谜题', '显微镜'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  extent: 3,
  // Reach 2.5 from a knot of 1 puts the tips 3.5 out, bending 0.4 off the line, with the lens ring round them at 1.4 times that.
  extentMax: 5.6,
  elemental: true,
  params: {
    fiber: { default: 0.16, min: 0.05, max: 0.3, about: 'Thickness of the thread in units: 0.05 a hair, 0.3 a cord. The pulse and the needle follow it.' },
    pulseSpeed: { default: 1, min: 0.8, max: 1.8, about: 'How fast the pulse runs the thread, round the knot and out to the tips: 0.8 a slow crawl, 1.8 a flash. The tips light sooner the faster it runs.' },
    pulseLength: { default: 0.25, min: 0.1, max: 0.5, about: 'How much of the thread the pulse fills as it runs, as a share of its length: 0.1 a bead, 0.5 half the thread at once.' },
    spread: { default: 0.8, min: 0.3, max: 1, about: 'How far apart the three loose ends point: 0.3 bunched together like a frayed tuft, 1 spread evenly round the knot.' },
    reach: { default: 1.4, min: 0.8, max: 2.5, about: 'How far the loose ends reach out of the knot, in units.' },
    knot: { default: 0.75, min: 0.4, max: 1, about: 'Radius of the knot the thread is tied in, in units.' },
    wave: { default: 0.5, min: 0, max: 1, about: 'How much the loose ends wander and sway as they are teased out: 0 holds them straight and still.' },
    fibres: { default: 10, min: 0, max: 24, about: 'Fine fibres that spit off the tips as they light, in all; 0 for none.' },
    tipSize: { default: 1, min: 0.5, max: 2, about: 'Size of the flash at each tip when the pulse lands.' },
    lens: { default: 1.2, min: 1.1, max: 1.4, about: 'Width of the lens ring round the whole thread, as a share of how far the ends reach.' },
  },
  variants: {
    silk: {
      about: 'A single strand of spider silk: a hair-fine golden thread that sways a lot and lights with a tiny glint.',
      colors: ['#ffd36b', '#fff1b8', '#ff9d4a'], params: { fiber: 0.05, wave: 1, tipSize: 0.6, pulseLength: 0.15 },
    },
    rope: {
      about: 'A heavy hemp rope: a thick, stiff cord in a big knot, with a long slow pulse that fills it.',
      colors: ['#d7a46a', '#8b5a2b', '#ffe2a8'], params: { fiber: 0.28, wave: 0.1, knot: 0.9, pulseSpeed: 0.8, pulseLength: 0.45 }, speed: 0.9,
    },
    toxic: {
      about: 'A glowing green strand that spits a cloud of fibres when it lights.',
      colors: ['#8dff3a', '#2f9f2a', '#e6ff9a'], params: { fibres: 24, tipSize: 1.4, wave: 0.8 },
    },
    tangle: {
      about: 'A wild tangle: a big knot and long loose ends that all point their own way, with a quick pulse.',
      colors: ['#ff4fa8', '#6a4bff', '#4de8ff'], params: { knot: 1, reach: 2.2, spread: 1, wave: 1, pulseSpeed: 1.6 },
    },
    quiet: {
      about: 'A quiet test thread: no lens ring, no needle and no fibres, only the knot and its pulse.',
      params: { fibres: 0 }, parts: { lens: { off: true }, needle: { off: true } },
    },
    tapestry: {
      about: 'Glowing golden and crimson knotted threads teased by a luminous needle, with the lens ring removed for cloth.',
      colors: ['#ffcf54', '#c9425c', '#ffdf85', '#ffea94'],
      params: { fiber: 0.15, knot: 0.85, reach: 1.6, spread: 0.9, wave: 0.65, pulseSpeed: 0.95, pulseLength: 0.35, fibres: 14, tipSize: 0.85 },
      parts: { lens: { off: true }, needle: { colors: ['#d8b26e', '#fff2c2'] }, pulse: { colors: ['#ffe070'] } },
      glow: 1.15,
    },
    coolingGold: {
      about: 'A golden light thread that fades into cool grey along its strands as the bright gold pulse passes.',
      colors: ['#ffd700', '#969da8', '#8d949e', '#ffe666'],
      params: { fiber: 0.15, knot: 0.4, reach: 2, spread: 0.35, wave: 0.2, pulseSpeed: 0.85, pulseLength: 0.45, fibres: 0, tipSize: 0.55 },
      parts: { lens: { off: true }, needle: { off: true }, tips: { colors: ['#a6adb8', '#7d8490'], glow: 0.35 } },
      glow: 0.9,
    },
    streamingThreads: {
      about: 'Fine loose threads streaming together in a long wave of sunlit gold and sky light, shedding glowing fibres from their swaying ends.',
      colors: ['#f5b82e', '#e08a1e', '#3db8f5', '#fff0a8'],
      params: { fiber: 0.16, knot: 0.4, reach: 2.3, spread: 0.3, wave: 1, pulseSpeed: 0.9, pulseLength: 0.5, fibres: 24, tipSize: 0.5 },
      parts: {
        lens: { off: true },
        needle: { off: true },
        knot: { off: true },
        tips: { off: true },
        pulse: { colors: ['#ffd84d', '#5cc8ff'], glow: 1.15 },
        fibres: { size: 1.05, glow: 1.1 },
      },
      intensity: 1.35,
      glow: 1.0,
      wind: 12,
    },
    goldStitch: {
      about: 'Glowing gold thread stitched by a gleaming needle into a tight luminous knot, with a warm golden pulse running along the taut strands.',
      colors: ['#ffd700', '#e59f00', '#ffef8a', '#fffce0'],
      params: { fiber: 0.15, knot: 0.52, reach: 1.3, spread: 0.42, wave: 0.12, pulseSpeed: 1.1, pulseLength: 0.45, fibres: 16, tipSize: 0.65 },
      parts: {
        lens: { off: true },
        needle: { colors: ['#e8e2cc', '#fff7cc'], glow: 0.9, size: 1.1 },
        knot: { glow: 1.2 },
        threads: { glow: 1.25 },
        pulse: { colors: ['#fff8bd', '#ffd700'], glow: 1.45 },
        tips: { colors: ['#ffd700', '#fff8bd'], glow: 1.2 },
        fibres: { size: 1.1, glow: 1.3 },
      },
      intensity: 1.15,
      glow: 1.4,
    },
    strainingRope: {
      about: 'Thick taut rope strands straining out of a tight knot, glowing bright blue as electric blue light surges through the fibers and sheds glowing blue filaments.',
      colors: ['#38b6ff', '#1652c8', '#7ce8ff', '#dcf8ff'],
      params: { fiber: 0.28, knot: 0.85, reach: 1.8, spread: 0.45, wave: 0.05, pulseSpeed: 0.9, pulseLength: 0.5, fibres: 24, tipSize: 1.2 },
      parts: {
        lens: { off: true },
        needle: { off: true },
        knot: { glow: 1.2 },
        threads: { glow: 1.3 },
        pulse: { colors: ['#9beeff', '#2ea8ff'], glow: 1.6 },
        tips: { colors: ['#5cd4ff', '#dcf8ff'], glow: 1.3 },
        fibres: { size: 1.25, glow: 1.5 },
      },
      intensity: 1.25,
      glow: 1.5,
      speed: 0.9,
    },
    slippingKnot: {
      about: 'A glowing knot loosening apart: a small bright knot whose long, swaying ends slip wide and flare with big warm tips.',
      colors: ['#ffe066', '#ff8a3d', '#fffbe0', '#ffe58a'],
      params: { fiber: 0.14, knot: 0.4, reach: 2.5, spread: 1, wave: 1, pulseSpeed: 1.3, pulseLength: 0.5, fibres: 20, tipSize: 1.9 },
      parts: {
        lens: { off: true },
        needle: { off: true },
        knot: { glow: 1.5, size: 1.1 },
        threads: { glow: 1.35 },
        pulse: { colors: ['#fff2b0', '#ffcf4a'], glow: 1.6 },
        tips: { colors: ['#fff6c9', '#ffb347'], glow: 1.5 },
        fibres: { size: 1.15, glow: 1.4 },
      },
      intensity: 1.3,
      glow: 1.6,
    },
  },
  source: 'paradox/third-end-of-the-thread',
  build(fx) {
    const { fiber, reach, knot, wave, spread } = fx.p;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    // Flat themes draw thin things as thick as their marks, so the thread is never finer than a mark's weight there.
    const line = (w: number): number => Math.max(w, pix ? 0.1 : flat ? 0.07 : 0);

    // ---- when things happen, in seconds, as the pulse speed sets them
    const speed = fx.p.pulseSpeed;
    const L = fx.p.pulseLength;
    const lap = 0.55 / speed;
    const run = 0.45 / speed;
    const land = START + lap + run / (1 + L);
    const away = land + 0.25;
    const retreat = Math.min(RETREAT, DUR - 0.02 - away);
    const clock = (at: number, dur: number) => (u: number): number => at + u * dur;

    // ---- the thread's geometry
    const turn = fx.rand.range(-0.3, 0.3);
    const phase = [fx.rand.angle(), fx.rand.angle(), fx.rand.angle()];
    const bend = [fx.rand.sign(), fx.rand.sign(), fx.rand.sign()];
    const lenK = [fx.rand.range(0.88, 1), fx.rand.range(0.92, 1.04), fx.rand.range(0.9, 1.02)];
    const dirOf = (a: number): Vec2 => [Math.cos(a), Math.sin(a)];
    /** The knot: a three-lobed 3D trefoil loop, s from 0 to 1 once round, starting at the first lobe. */
    const knotAt = (s: number): Vec3 => {
      const t = Math.PI / 3 + 2 * Math.PI * s;
      const x = (knot / 3) * (Math.sin(t) + 2 * Math.sin(2 * t));
      const y = (knot / 3) * (Math.cos(t) - 2 * Math.cos(2 * t));
      const z = -knot * 0.52 * Math.sin(3 * t);
      return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), z];
    };
    const zTilt = [0.46, -0.48, 0.36] as const;
    const lobeAngle = (k: number): number => (LOBE[k] ?? 0) + turn;
    // Spread 1 sends each end out of its own lobe; less swings all three toward one direction.
    const tipAngle = (k: number): number => {
      let d = lobeAngle(k) - (UP + turn);
      d = Math.atan2(Math.sin(d), Math.cos(d));
      return UP + turn + d * spread;
    };
    /** Where end k is at place s along it (0 in the knot, 1 at its tip) at time t. */
    const strandAt = (k: number, s: number, t: number): Vec3 => {
      const a = lobeAngle(k);
      const p0: Vec2 = [Math.cos(a) * knot, Math.sin(a) * knot];
      const out = reach * (lenK[k] ?? 1);
      const p1: Vec2 = [p0[0] + Math.cos(a) * out * 0.55, p0[1] + Math.sin(a) * out * 0.55];
      const ta = tipAngle(k);
      const p2: Vec2 = [Math.cos(ta) * (knot + out), Math.sin(ta) * (knot + out)];
      const m = 1 - s;
      const x = m * m * p0[0] + 2 * m * s * p1[0] + s * s * p2[0];
      const y = m * m * p0[1] + 2 * m * s * p1[1] + s * s * p2[1];
      // The sideways sway of a loose end, nothing where it leaves the knot.
      const dx = p2[0] - p0[0];
      const dy = p2[1] - p0[1];
      const dl = Math.hypot(dx, dy) || 1;
      const sway = wave * 0.2 * reach * (bend[k] ?? 1) * Math.sin(s * 5.2 + (phase[k] ?? 0) + 2.4 * t) * s * (1 - 0.35 * s);
      const zSway = wave * 0.14 * reach * (bend[k] ?? 1) * Math.cos(s * 4.4 + (phase[k] ?? 0) + 2.4 * t) * s * (1 - 0.3 * s);
      const z = (zTilt[k] ?? 0) * out * s * (0.72 + 0.28 * Math.sin(s * Math.PI * 0.85)) + zSway;
      return [x - (dy / dl) * sway, y + (dx / dl) * sway, z];
    };

    // The colours: unrecoloured, the pulse is the hot core; given colours of its own it takes its first colour.
    const own = (part: string): boolean => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    // ---- the lens ring round everything, the microscope's field
    const lensR = (knot + reach) * fx.p.lens;
    const lensQuad = lensR * 1.2;
    const lensW = line(0.05) / lensQuad;
    fx.shape(ring, {
      name: 'lens', facing: 'upright', dur: DUR, size: lensQuad, color: 'secondary', color2: 'primary', glow: 0.3,
      alpha: soft ? keys([0, 0], [0.08, 0.4], [0.85, 0.4], [1, 0]) : 1,
      p: {
        radius: ramp(0.8 / 1.2, 1 / 1.2, ease.outCubic),
        width: flat ? keys([0, 0], [0.1, lensW], [0.88, lensW], [1, 0]) : lensW,
        bloom: 0.4,
      },
    });

    // ---- the needle that teases the ends out
    const nDir = dirOf(Math.PI * 1.17 + turn);
    const nLen = 1.3;
    const needleDur = Math.min(DUR, FIRST + 2 * TEASE + GROW + 0.4);
    const needleT = clock(0, needleDur);
    // The needle slides in from the lens ring (its length grows as it comes), pokes at the knot while the ends are
    // teased out, then draws back out the way it came.
    const come = (t: number): number => ease.outCubic(clamp01(t / 0.3));
    const go = (t: number): number => ease.in(clamp01((t - (needleDur - 0.35)) / 0.35));
    const dist = (t: number): number => {
      const poke = 0.12 * Math.sin(t * 13) * clamp01((t - 0.3) / 0.1) * (1 - clamp01((t - 0.9) / 0.2));
      return knot * 0.95 + 0.05 + (knot + reach) * 0.9 * (1 - come(t)) + 0.8 * go(t) + poke;
    };
    fx.ribbon({
      name: 'needle', dur: needleDur,
      path: (s, u) => {
        const t = needleT(u);
        const d = dist(t) + nLen * come(t) * (1 - go(t)) * (1 - s);
        return [nDir[0] * d, nDir[1] * d, 0.14 + 0.62 * come(t) * (1 - go(t)) * (1 - s)];
      },
      head: 1, tail: 0, width: line(fiber * 0.9 + 0.04), taper: (s) => 1 - 0.8 * s ** 1.5,
      color: ['secondary', 'accent'], alpha: 1, glow: 0.6, segments: 6,
    });

    // ---- the knot, tied from one end to the other, and the three ends teased out of it
    const knotT = clock(0.05, away + retreat - 0.05);
    fx.ribbon({
      name: 'knot', at: 0.05, dur: away + retreat - 0.05, path: knotAt,
      head: (u) => ease.out(clamp01((knotT(u) - 0.05) / 0.55)),
      width: (u) => line(fiber * 1.25) * (1 - ease.in(clamp01((knotT(u) - away) / retreat))), taper: () => 1, color: ['secondary', 'primary', 'secondary'], alpha: 1, glow: 0.7, segments: 90,
    });
    const strandEnd = Math.min(DUR - FIRST, away + retreat - FIRST);
    for (let k = 0; k < 3; k++) {
      const t = clock(FIRST, strandEnd);
      const t0 = FIRST + TEASE * k;
      fx.ribbon({
        name: 'threads', at: FIRST, dur: strandEnd, path: (s, u) => strandAt(k, s, t(u)),
        head: (u) => ease.outCubic(clamp01((t(u) - t0) / GROW)),
        width: (u) => line(fiber) * (1 - ease.in(clamp01((t(u) - away) / retreat))), taper: (s) => 1 - 0.7 * s * s, color: ['primary', 'accent'], alpha: 1, glow: 0.7, segments: 36,
      });
    }

    // ---- the pulse: once round the knot, then down all three ends together, never branching
    const pulseHead = (u: number): number => Math.min(1, u * (1 + L));
    const pulseTail = (u: number): number => Math.max(0, u * (1 + L) - L);
    const pw = line(fiber * 1.9 + 0.05);
    fx.ribbon({
      name: 'pulse', at: START, dur: lap, path: knotAt, head: pulseHead, tail: pulseTail,
      width: pw, taper: (s) => 0.4 + 0.6 * s, color: hot('pulse'), alpha: 1, glow: 1, segments: 90,
    });
    for (let k = 0; k < 3; k++) {
      const t = clock(START + lap, run);
      fx.ribbon({
        name: 'pulse', at: START + lap, dur: run, path: (s, u) => strandAt(k, s, t(u)), head: pulseHead, tail: pulseTail,
        width: pw, taper: (s) => 0.4 + 0.6 * s, color: hot('pulse'), alpha: 1, glow: 1, segments: 36,
      });
    }

    // ---- the three tips light at the same instant, and spit a few fibres
    const flash = 0.5;
    const tipAt = land - 0.04;
    const size = fx.p.tipSize;
    for (let k = 0; k < 3; k++) {
      const t = clock(tipAt, flash);
      const pos = (u: number): Vec3 => strandAt(k, 1, t(u));
      if (soft) {
        fx.shape(glow, {
          name: 'tips', facing: 'upright', at: tipAt, dur: flash, pos, size: ramp(0.3 * size, 0.85 * size, ease.outCubic), color: 'primary', color2: 'accent',
          alpha: keys([0, 0], [0.12, 0.9], [1, 0]), glow: 1, p: { power: 1.5 },
        });
      }
      fx.shape(burst, {
        name: 'tips', facing: 'upright', at: tipAt, dur: flash * 0.8, pos, size: ramp(0.3 * size, 0.7 * size, ease.outCubic), rot: (phase[k] ?? 0), color: 'accent', color2: hot('tips'),
        alpha: fall(0.4, ease.out), glow: 0.8, p: { spikes: 6, sharp: 1.4, inner: ramp(0.35, 0.12), jitter: 0.3 },
      });
      fx.shape(ring, {
        name: 'tips', facing: 'upright', at: tipAt, dur: flash, pos, size: ramp(0.35 * size, 1 * size, ease.outCubic), color: 'primary', color2: hot('tips'), glow: 0.7,
        alpha: fall(0.2, ease.out), p: { radius: 0.8, width: ramp(0.2, 0.03, ease.out), bloom: 0.6 },
      });
    }
    fx.light({ name: 'tips', at: tipAt, dur: flash, pos: [0, 0], color: 'primary', intensity: keys([0, 0], [0.15, 1.4], [1, 0]), radius: 3 * (knot + reach) });

    // Fibres: loose hairs thrown off each tip as it lights, from where the tip is at that moment. A game's wind may blow them.
    const per = fx.p.fibres / 3;
    if (per > 0) {
      for (let k = 0; k < 3; k++) {
        const tip = strandAt(k, 1, tipAt);
        const ta = tipAngle(k);
        fx.sprites({
          name: 'fibres', sprite: 'spark', at: tipAt, count: per * n, emit: 0.1, life: [0.3, 0.55], from: { shape: 'point', at: [tip[0], tip[1]] },
          depthOffset: (p) => tip[2] + (p.r[3] - 0.5) * 1.1 * p.u,
          dir: ta, spread: 1.7, speed: [0.8, 2.6], drag: 3.5, size: [0.05, 0.09], aspect: [1.8, 3.2], sizeOver: fall(0.3), alphaOver: fall(0.4),
          color: ['core', 'accent', 'primary'], glow: 1,
        });
      }
    }

    fx.sound('rise', { at: 0.2, volume: 0.35 });
    fx.sound('sparkle', { at: tipAt, volume: 0.8 });
  },
});
