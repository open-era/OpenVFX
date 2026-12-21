import { clamp01, defineEffect, ease, fall, keys, lerp, Rng } from '../../core/index.ts';
import type { Pen, Role, SimIo, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { bladeSteel, smithChisel } from '../../shapes/arcane-enchanted-items.ts';

/** The whole play, in seconds. */
const D = 2.3;
/** When the first stroke starts, and the blade geometry constants (in units). */
const FIRST = 0.16;
const HALF = 2.4;
const BELLY = 0.25;
const XA = -1.92;
const XB = 1.65;
/** The chisel's own half-length (tip to the end of its quad) and the lean it works at. */
const CHISEL = 0.7;
const LEAN = -0.7;

/** Mirror of bladeSteel's bottom edge curve so engraved strokes always stay inside the blade face. */
function bladeBottom(x: number, hh: number): number {
  const e0 = BELLY * HALF - HALF * 0.2;
  const u = clamp01((x - e0) / (HALF - e0));
  const s = u * u * (3 - 2 * u);
  return lerp(-hh, hh, s ** 1.35);
}

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; r: number }
interface State { rng: Rng; sparks: Spark[]; owed: number }

export default defineEffect({
  id: 'arcane.enchanted-items',
  title: 'Chisel line glow',
  category: 'arcane',
  kind: 'trace',
  objects: ['blade', 'chisel'],
  use: 'A smith engraves a blade, or a rune is cut into a weapon or an artifact: play it on the middle of the blade as it is enchanted, forged or inscribed.',
  find: {
    en: ['chisel', 'engraving', 'etching', 'forge', 'blacksmith', 'enchant weapon', 'rune carving', 'sword', 'glowing line', 'sparks'],
    zh: ['凿刻', '雕刻', '铁匠', '锻造', '附魔', '剑刃', '火花', '符文'],
  },
  events: ['spell.cast', 'item.drop'],
  timing: 'once',
  duration: D,
  extent: 3,
  extentMax: 4.2,
  source: 'enchanted-items/chisel-line-glow',
  params: {
    strokes: { default: 2, min: 1, max: 3, about: 'How many lines the chisel draws along the blade, one after another. Rounded to a whole number.' },
    depth: { default: 1, min: 0.4, max: 2, about: 'How deep the groove is cut: a deeper groove is a wider, darker cut with a broader glow in it.' },
    sparks: { default: 46, min: 8, max: 120, about: 'How many sparks the chisel throws each second while it cuts.' },
    cooling: { default: 1, min: 0.3, max: 1.6, about: 'How long each line stays hot before it cools: short snaps back to dark steel, long keeps a slow ember.' },
    reach: { default: 1, min: 0.5, max: 1.2, about: 'How much of the blade each line covers, from the heel toward the point.' },
    wave: { default: 0.35, min: 0, max: 1, about: 'How much the line wanders as the chisel cuts a rune: 0 is a ruled straight line, 1 a snaking script.' },
    bladeWidth: { default: 1, min: 0.6, max: 1.5, about: 'Width of the blade, as a share of the usual width; the lines are spread to fit it.' },
    scatter: { default: 1, min: 0.4, max: 2, about: 'How hard the sparks are flung: low drops them near the chisel, high throws them far.' },
  },
  variants: {
    forge: {
      about: 'Hot forge work: orange sparks thrown in a big shower and long, slowly cooling lines.',
      colors: ['#ff8a1f', '#a8240c', '#ffe08a', '#fff4d0'], params: { sparks: 100, cooling: 1.5, scatter: 1.5 },
    },
    runic: {
      about: 'Runic script: three winding lines of violet fire on a broad blade, with few sparks.',
      colors: ['#b56bff', '#4f2dff', '#7dfcff', '#f0e6ff'], params: { strokes: 3, wave: 0.9, depth: 0.7, sparks: 20, bladeWidth: 1.3 },
    },
    frost: {
      about: 'Frost etching: a single cold line on pale steel, throwing few slow sparks.',
      colors: ['#7fe7ff', '#2f6bff', '#e8fbff', '#ffffff'], params: { strokes: 1, cooling: 1.5, sparks: 14, scatter: 0.5, wave: 0 },
    },
    gouge: {
      about: 'A rough, deep gouge: wide cuts through a thick blade with a storm of flung sparks.',
      params: { depth: 2, scatter: 1.8, sparks: 90, bladeWidth: 1.4, wave: 0.15 }, speed: 0.85,
    },
    firelight: {
      about: 'A single winding line of warm firelight with drifting embers and no blade or chisel.',
      colors: ['#ff981f', '#e03c0e', '#ffdc73', '#fff7d6'],
      params: { strokes: 1, wave: 1, bladeWidth: 1.5, reach: 1.2, depth: 1.55, cooling: 1.6, sparks: 34, scatter: 0.85 },
      scale: 1.2, speed: 0.8, intensity: 1.2, glow: 1.5,
      parts: { blade: { off: true }, chisel: { off: true }, groove: { off: true } },
    },
    woodRune: {
      about: 'Three honey-gold strokes trace a rune over wood and cool to curling chestnut grooves.',
      colors: ['#ffbb47', '#b96726', '#e89845', '#fff2b2'],
      params: { strokes: 3, wave: 1, bladeWidth: 1.5, reach: 1.14, depth: 1.05, cooling: 1.6, sparks: 12, scatter: 0.45 },
      scale: 1.22, glow: 1.15,
      parts: { blade: { off: true }, chisel: { off: true }, groove: { colors: ['#663115'], size: 2.1 } },
    },
    chalkRune: {
      about: 'Three pale glowing chalk rune lines traced across bare space with soft drifting dust.',
      colors: ['#bfe4ff', '#489eff', '#edf3fa', '#ffffff'],
      params: { strokes: 3, wave: 1, bladeWidth: 1.5, reach: 0.98, depth: 1.35, cooling: 1.6, sparks: 20, scatter: 0.48 },
      scale: 1.28, glow: 2.0, intensity: 1.15,
      parts: { blade: { off: true }, chisel: { off: true }, groove: { colors: ['#edf2f7'], size: 0.95 }, sparks: { size: 0.72 } },
    },
  },
  build(fx) {
    const K = Math.round(fx.p.strokes);
    const depth = fx.p.depth;
    const bw = fx.p.bladeWidth;
    const hh = 0.45 * bw;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Sequential stroke timing: chisel finishes each cut, lifts cleanly to the next, and leaves time to cool.
    const drawDur = K === 1 ? 0.84 : K === 2 ? 0.48 : 0.36;
    const gapDur = K === 1 ? 0 : K === 2 ? 0.15 : 0.12;
    const stagger = drawDur + gapDur;
    // Reach: at min (0.5) covers ~35% of the blade; at max (1.2) reaches close to the tip.
    const xb = lerp(XA + 1.25, XB + 0.25, clamp01((fx.p.reach - 0.5) / 0.7));
    const cool = (K === 3 ? 0.45 : 0.52) * fx.p.cooling;
    const waveAmp = 0.24 * fx.p.wave * hh;
    const phase = [fx.rand.range(0, 6.28), fx.rand.range(0, 6.28), fx.rand.range(0, 6.28)];
    // Vertical row targets as fractions of half-height hh, well inside the steel face.
    const ROWS: readonly (readonly number[])[] = [[0.06], [0.28, -0.22], [0.42, 0.0, -0.40]];
    const rows = (ROWS[K - 1] ?? ROWS[0] ?? [0.06]).map((r) => r * hh);

    /** When stroke k starts, in seconds. */
    const start = (k: number): number => FIRST + stagger * k;
    /** How far along stroke k the chisel is at time t, 0 to 1: a steady drag that eases in and out a little. */
    const along = (k: number, t: number): number => {
      const x = clamp01((t - start(k)) / drawDur);
      return 0.65 * x + 0.35 * ease.smooth(x);
    };
    /** A point on stroke k, a share f of the way along it, kept strictly inside the blade face. */
    const line = (k: number, f: number): Vec2 => {
      const x = lerp(XA, xb, f);
      const yBot = bladeBottom(x, hh);
      const pad = 0.16 * hh;
      const yMin = yBot + pad;
      const yMax = hh - pad;
      const yMid = 0.5 * (yMin + yMax);
      const ySpan = Math.max(0.02, 0.5 * (yMax - yMin));
      const normRow = (rows[k] ?? 0) / Math.max(0.01, hh);
      const wave = waveAmp * Math.sin(f * 10 + (phase[k] ?? 0)) * Math.sin(Math.PI * clamp01(f)) ** 0.5;
      const y = yMid + normRow * ySpan * 0.9 + wave * (ySpan / Math.max(0.01, hh));
      return [x, Math.max(yMin, Math.min(yMax, y))];
    };
    const lastEnd = start(K - 1) + drawDur;
    const bladeOutTime = Math.min(D * 0.91, Math.max(D * 0.80, lastEnd + cool + 0.04));
    const bladeOutU = bladeOutTime / D;
    const bladeEndU = Math.min(0.96, bladeOutU + 0.07);

    // ---- the blade, lying flat with an extruded thickness backing slab in 3D
    // Steel is grey unless recoloured: whole-effect recolour uses accent+secondary so 3-colour lists show all 3;
    // a per-part recolour of blade itself uses primary+secondary so it takes the exact colour asked for.
    const bladeC0: Role = fx.recoloured('blade', true) ? 'primary' : fx.recoloured('blade') ? 'accent' : 'dark';
    const bladeC1: Role = fx.recoloured('blade') ? 'secondary' : 'light';
    const bladeInOut = keys([0, 0], [0.06, 1], [bladeOutU, 1], [bladeEndU, 0]);
    const bladeW = HALF + 0.35;
    const bladeH = hh * 1.55 + 0.3;
    fx.shape(bladeSteel, {
      name: 'blade', dur: D, pos: [0, 0, -0.1], facing: 'upright',
      size: soft ? [bladeW, bladeH] : [(u) => bladeW * bladeInOut(u), (u) => bladeH * bladeInOut(u)],
      color: bladeC0, color2: bladeC0, color3: bladeC0,
      alpha: soft ? bladeInOut : (u) => (bladeInOut(u) > 0.02 ? 1 : 0),
      p: { len: HALF, hh, belly: BELLY, guard: 1 },
    });
    fx.shape(bladeSteel, {
      name: 'blade', dur: D, pos: [0, 0, 0.02], facing: 'upright',
      size: soft ? [bladeW, bladeH] : [(u) => bladeW * bladeInOut(u), (u) => bladeH * bladeInOut(u)],
      color: bladeC0, color2: bladeC1, color3: 'core',
      alpha: soft ? bladeInOut : (u) => (bladeInOut(u) > 0.02 ? 1 : 0),
      p: { len: HALF, hh, belly: BELLY, guard: 1 },
    });

    const grooveColor: Role = fx.recoloured('groove', true) ? 'primary' : fx.recoloured('groove') ? 'secondary' : 'ink';
    for (let k = 0; k < K; k += 1) {
      const at = start(k);
      const grooveEndTime = bladeOutTime - 0.02;
      const dur = Math.max(drawDur + 0.12, grooveEndTime - at);
      const sec = (u: number): number => u * dur;
      const head = (u: number): number => along(k, at + sec(u));
      const path = (z: number) => (s: number): Vec3 => {
        const p = line(k, s);
        return [p[0], p[1], z];
      };
      // The dark cut itself: opens behind the chisel and closes cleanly before the blade withdraws.
      const wCut = 0.085 * depth * chunk ** 0.5;
      const closeStart = Math.max(drawDur / dur, (dur - 0.22) / dur);
      const cutEnv = keys([0, 1], [closeStart, 1], [0.98, 0]);
      fx.ribbon({
        name: 'groove', at, dur, path: path(0.045), head, tail: 0,
        width: (u) => wCut * cutEnv(u),
        color: grooveColor, alpha: soft ? cutEnv : (u) => (cutEnv(u) > 0.02 ? 1 : 0), segments: 28,
      });
      // The cooling line: hot where the chisel has just been and cooler back toward where it began.
      // Rubs out from the cool end before the blade withdraws, keeping full alpha in flat themes.
      const maxGlowDur = Math.max(drawDur + 0.08, bladeOutTime - at);
      const glowDur = Math.min(maxGlowDur, drawDur + cool + 0.04);
      const done = drawDur / glowDur;
      const gone = Math.min(0.97, (drawDur + cool) / glowDur);
      const glowTail = (u: number): number => ease.in(clamp01((u - done) / Math.max(0.01, gone - done)));
      fx.ribbon({
        name: 'glow', at, dur: glowDur, path: path(0.058),
        head: (u) => along(k, at + u * glowDur),
        tail: glowTail,
        width: (u) => (0.16 * depth + 0.055) * (0.45 + 0.55 * fall(done, ease.out)(u)) * (1 - glowTail(u) * 0.55) * chunk ** 0.5,
        color: ['secondary', 'primary', 'core'],
        alpha: soft ? fall(done, ease.out) : (u) => (glowTail(u) < 0.99 ? 1 : 0),
        glow: 1, segments: 28,
      });
      // The hot comet: a short bright bar riding the chisel's tip.
      const heatDur = drawDur + 0.1;
      const heatEnv = keys([0, 1], [drawDur / heatDur, 1], [1, 0]);
      fx.ribbon({
        name: 'heat', at, dur: heatDur,
        path: (s, u): Vec3 => {
          const p = line(k, clamp01(along(k, at + u * heatDur) - 0.24 * (1 - s)));
          return [p[0], p[1], 0.072];
        },
        head: 1, tail: 0,
        width: (u) => 0.21 * depth * chunk ** 0.5 * heatEnv(u),
        color: ['primary', 'core'], alpha: soft ? heatEnv : (u) => (heatEnv(u) > 0.02 ? 1 : 0), glow: 1, segments: 10,
      });
    }

    // ---- the chisel: comes in, cuts each line in turn, lifts in a 3D arc between them and withdraws
    const lift = (p: Vec2, h: number): Vec3 => [p[0] - 0.55 * h, p[1] + 0.55 * h, 0.09 + 0.85 * h];
    const tip = (t: number): Vec3 => {
      const p0 = line(0, 0);
      if (t < start(0)) {
        const a = ease.outCubic(clamp01(t / start(0)));
        return lift(p0, 1 - a);
      }
      for (let k = 0; k < K; k += 1) {
        const s = start(k);
        if (t <= s + drawDur) {
          const p = line(k, along(k, t));
          return [p[0], p[1], 0.09];
        }
        const nextAt = k + 1 < K ? start(k + 1) : D;
        if (t < nextAt) {
          const end = line(k, 1);
          const e = (t - (s + drawDur)) / Math.max(0.01, nextAt - (s + drawDur));
          if (k + 1 < K) {
            const to = line(k + 1, 0);
            const m = ease.inOut(clamp01(e));
            const h = Math.sin(Math.PI * clamp01(e)) * 0.65;
            return [lerp(end[0], to[0], m) - 0.25 * h, lerp(end[1], to[1], m) + h, 0.09 + 0.8 * h];
          }
          return lift(end, ease.in(clamp01(e * 2.2)) * 1.4);
        }
      }
      return lift(line(K - 1, 1), 1.6);
    };
    const chiselDur = Math.min(D - 0.08, lastEnd + 0.36);
    const chiselEnv = keys([0, 0], [0.09 / chiselDur, 1], [(chiselDur - 0.24) / chiselDur, 1], [1, 0]);
    const chiselOwn = fx.recoloured('chisel', true);
    const chiselPos = (zOff: number) => (u: number): Vec3 => {
      const t = tip(u * chiselDur);
      return [t[0] - CHISEL * Math.cos(LEAN), t[1] - CHISEL * Math.sin(LEAN), t[2] + zOff];
    };
    fx.shape(smithChisel, {
      name: 'chisel', dur: chiselDur, pos: chiselPos(-0.04), facing: 'upright',
      rot: LEAN,
      size: soft ? [CHISEL + 0.1, 0.3] : [(u) => (CHISEL + 0.1) * chiselEnv(u), (u) => 0.3 * chiselEnv(u)],
      color: chiselOwn ? 'primary' : 'secondary',
      color2: chiselOwn ? 'secondary' : 'dark',
      color3: chiselOwn ? 'core' : 'primary',
      alpha: soft ? chiselEnv : (u) => (chiselEnv(u) > 0.02 ? 1 : 0),
      p: { len: CHISEL, wide: 0.11 },
    });
    fx.shape(smithChisel, {
      name: 'chisel', dur: chiselDur, pos: chiselPos(0.01), facing: 'upright',
      rot: LEAN,
      size: soft ? [CHISEL + 0.1, 0.3] : [(u) => (CHISEL + 0.1) * chiselEnv(u), (u) => 0.3 * chiselEnv(u)],
      color: chiselOwn ? 'primary' : 'core',
      color2: chiselOwn ? 'secondary' : 'accent',
      color3: chiselOwn ? 'core' : 'primary',
      alpha: soft ? chiselEnv : (u) => (chiselEnv(u) > 0.02 ? 1 : 0),
      p: { len: CHISEL, wide: 0.11 },
    });

    // The point of the chisel glows where it bites.
    const biteDur = lastEnd - FIRST + 0.04;
    const biteAt = (u: number): Vec3 => {
      const t = tip(FIRST + u * biteDur);
      return [t[0], t[1], t[2] + 0.01];
    };
    const biting = (t: number): number => {
      let b = 0;
      for (let k = 0; k < K; k += 1) b = Math.max(b, t >= start(k) && t <= start(k) + drawDur ? 1 : 0);
      return b;
    };
    if (soft) {
      fx.shape(glow, {
        name: 'heat', at: FIRST, dur: biteDur, pos: (u) => biteAt(u), size: 0.46 * depth ** 0.5, color: 'primary', color2: 'core',
        alpha: (u) => 0.9 * biting(FIRST + u * biteDur), glow: 1, p: { power: 1.5 },
      });
    } else {
      fx.shape(burst, {
        name: 'heat', at: FIRST, dur: biteDur, pos: (u) => biteAt(u),
        size: (u) => 0.34 * chunk ** 0.5 * depth ** 0.5 * biting(FIRST + u * biteDur), rot: (u) => u * 20,
        color: 'core', color2: 'primary', glow: 0.8, p: { spikes: 5, sharp: 1.3, inner: 0.35, jitter: 0.2 },
      });
    }
    fx.light({
      name: 'heat', at: FIRST, dur: Math.min(D - FIRST, biteDur + cool), pos: [0, 0], color: 'primary', radius: 3.4,
      intensity: (u) => {
        const lDur = Math.min(D - FIRST, biteDur + cool);
        return 0.95 * Math.max(biting(FIRST + u * lDur) * 0.9, 0.28 * (1 - u));
      },
    });

    // ---- the sparks: thrown back off the point of the chisel while it cuts
    const seed = fx.rand.int(0x7fffffff);
    const colour = (u: number): Role => (u < 0.25 ? 'core' : u < 0.62 ? 'primary' : 'secondary');
    fx.sim<State>({
      name: 'sparks',
      init: () => ({ rng: new Rng(seed), sparks: [], owed: 0 }),
      step(s: State, dt: number, t: number, _r, io: SimIo): void {
        const rng = s.rng;
        let active = -1;
        for (let k = 0; k < K; k += 1) if (t >= start(k) && t <= start(k) + drawDur) active = k;
        if (active >= 0 && !io.stopped) {
          s.owed += fx.p.sparks * io.intensity * io.density * dt;
          while (s.owed >= 1 && s.sparks.length < 320) {
            s.owed -= 1;
            const at = line(active, along(active, t));
            const a = Math.PI - 0.15 + rng.range(-0.85, 0.85) + 0.35;
            const v = rng.range(1.1, 3.2) * fx.p.scatter;
            s.sparks.push({
              x: at[0], y: at[1], vx: Math.cos(a) * v + 0.85, vy: Math.abs(Math.sin(a)) * v * 0.85 + rng.range(0.1, 1.0), age: 0,
              life: rng.range(0.24, 0.5), size: rng.range(0.065, 0.115), r: rng.next(),
            });
          }
        }
        const floor = io.floor;
        for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
          const p = s.sparks[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.sparks.splice(i, 1);
          } else {
            p.vy -= 6.5 * io.gravity * dt;
            p.vx += io.wind * dt;
            p.vx *= 1 - 1.8 * dt;
            p.vy *= 1 - 1.3 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              p.vy = p.vy < 0 ? -p.vy * floor.bounce : p.vy;
              p.vx *= 1 - floor.friction;
            }
          }
        }
      },
      draw(s: State, pen: Pen): void {
        for (const p of s.sparks) {
          const u = p.age / p.life;
          const sp = Math.hypot(p.vx, p.vy);
          const keep = 1 - u * u;
          pen.mark({
            x: p.x, y: p.y, size: p.size * (soft ? 1.05 : 1.25) * (soft ? 0.6 + 0.4 * keep : 0.4 + 0.6 * keep), sprite: 'spark', color: colour(u),
            alpha: soft ? keep : 1, rot: Math.atan2(p.vy, p.vx), aspect: pixel ? 1.4 : 1 + Math.min(3.5, sp * 0.8), glow: 1, rand: p.r,
          });
        }
      },
    });

    fx.feel({ at: FIRST, shake: 0.06 });
    fx.sound('hit', { at: FIRST, pitch: 1.6, volume: 0.5 });
    for (let k = 1; k < K; k += 1) fx.sound('hit', { at: start(k), pitch: 1.6, volume: 0.4 });
    fx.sound('sweep', { at: FIRST, pitch: 1.4, volume: 0.25 });
  },
});
