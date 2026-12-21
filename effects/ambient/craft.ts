import { clamp01, defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

/** One drawing of the pear, in seconds: three seconds is a whole number of drawings in the stepped themes. */
const PERIOD = 3;
/** Samples round the pear's body and up its stem. */
const BODY = 180;
const STEM = 36;
/** Pieces the ink ribbons are cut into along the path. */
const SEGMENTS = 96;

export default defineEffect({
  id: 'ambient.craft',
  title: 'Nib on the bend',
  category: 'ambient',
  kind: 'trace',
  objects: ['nib'],
  use: 'A pen draws a pear again and again: the line swells round the heavy base and thins to a hairline up the stem. Place it where the drawing should appear; the game can press harder live with handle.set("pressure", n).',
  find: {
    en: ['pen stroke', 'ink drawing', 'calligraphy', 'nib', 'pressure sensitive line', 'sketch', 'hand drawn', 'brush stroke', 'draw line', 'doodle'],
    zh: ['钢笔', '笔触', '墨水', '书法', '手绘', '压感线条', '素描'],
  },
  events: ['ui.target', 'objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.5,
  extent: 1.9,
  center: [0, 0.3],
  extentMax: 3.9,
  params: {
    size: { default: 1, min: 0.6, max: 1.8, about: 'Size of the pear, as a share of the usual: its height is about 2.6 units at 1.' },
    tipWidth: { default: 0.3, min: 0.08, max: 0.6, about: 'Width of the line where the pen presses hardest, in units; the rest of the line is thinner by the pressure.' },
    pressure: { default: 1, min: 0, max: 1.5, about: 'How much the pressure changes the line: 0 draws one even width, 1 swells round the base to a hairline at the stem, 1.5 swings harder. The game can press live with handle.set("pressure", n), which scales the whole line.' },
    nibAngle: { default: 0.8, min: 0, max: 3.1, about: 'Angle of the broad nib in radians: strokes running along it come out thin, strokes across it thick.' },
    nibEdge: { default: 0.45, min: 0, max: 1, about: 'How much the nib\'s angle counts: 0 is a round pen, 1 a flat calligraphy nib.' },
    drawTime: { default: 1.6, min: 0.8, max: 2.2, about: 'Seconds the pen takes to go round the pear; the line then holds and dries away.' },
    wobble: { default: 0.3, min: 0, max: 1, about: 'How much the hand trembles: 0 is a clean line, 1 a shaky one.' },
    stem: { default: 1, min: 0.3, max: 1.2, about: 'Length of the stem the pen climbs at the end, as a share of the usual.' },
    splatter: { default: 5, min: 0, max: 16, about: 'Ink drops flicked off at the base and the stem\'s tip: 0 for none.' },
    grain: { default: 10, min: 0, max: 30, about: 'Specks of paper grain and dry pigment lifted where the line is heaviest: 0 for none.' },
  },
  variants: {
    calligraphy: {
      about: 'A broad flat nib: strong thick and thin strokes, a steady hand and little splatter.',
      params: { nibEdge: 1, nibAngle: 0.6, tipWidth: 0.32, wobble: 0.1, splatter: 2 },
    },
    scribble: {
      about: 'A fast shaky doodle: a thin, trembling line drawn quickly, with no shade.',
      speed: 1.4, params: { wobble: 1, tipWidth: 0.1, pressure: 0.5, drawTime: 1 }, parts: { shade: { off: true } },
    },
    blueprint: {
      about: 'A draughtsman\'s pen in blue ink: an even, steady line with no trembling and no splatter.',
      colors: ['#3a7bff', '#17338f', '#9fc6ff'], params: { pressure: 0, wobble: 0, splatter: 0, grain: 4 },
    },
    brush: {
      about: 'A loaded brush: a wide, heavy line in warm red that swells hard at the base and spits drops.',
      colors: ['#e0442b', '#7d1d12', '#ffb199'], scale: 1.2, params: { tipWidth: 0.45, pressure: 1.4, splatter: 14, nibEdge: 0.1 },
    },
    tiny: {
      about: 'A little margin doodle: a small pear in a thin line with almost no drops or grain.',
      colors: ['#ff8a1f', '#b33a00', '#ffd37a'], params: { size: 0.7, tipWidth: 0.22, splatter: 1, grain: 3 },
    },
    echoes: {
      about: 'Fading pen stroke echoes: a swift ink stroke trailed by staggered, progressively fainter offset echoes that dry away.',
      colors: ['#96a8ff', '#4b59a8', '#c6d1ff'],
      params: { size: 0.9, tipWidth: 0.28, pressure: 0.45, nibEdge: 0.35, drawTime: 0.9, wobble: 0.15, stem: 0.8, splatter: 0, grain: 0 },
      parts: {
        shade: { delay: 0.28, offset: [0.24, -0.08], rotation: -0.04, glow: 0.25, colors: ['#7f8ee0'] },
        sheen: { delay: 0.56, offset: [0.5, -0.16], rotation: -0.08, glow: 0.15, colors: ['#8b99e0'] },
        nib: { size: 0.65 },
      },
    },
    offsetCopy: {
      about: 'A blue pen draws a pear with one faint copy of the stroke just below and to the right.',
      colors: ['#86beff', '#6099ed', '#577ba7'],
      glow: 0.1,
      params: { tipWidth: 0.14, pressure: 0.3, nibEdge: 0.1, drawTime: 1.3, wobble: 0.18, splatter: 0, grain: 0 },
      parts: {
        shade: { offset: [0.1, -0.06], glow: 0, size: 0.85 },
        sheen: { off: true },
        nib: { size: 0.7 },
      },
    },
    pencil: {
      about: 'A graphite pencil sketching a wobbling outline with dry paper grain and no ink splatter.',
      colors: ['#b8beca', '#5f6673', '#e2e6ed'],
      glow: 0.15,
      params: { tipWidth: 0.16, pressure: 0.35, nibEdge: 0, drawTime: 1.8, wobble: 1, splatter: 0, grain: 26 },
      parts: {
        shade: { off: true },
        sheen: { off: true },
        nib: { colors: ['#d9b372'], size: 0.75, glow: 0.2 },
      },
    },
  },
  source: 'craft/nib-on-the-bend',
  build(fx) {
    const { size, tipWidth, pressure, nibAngle, nibEdge, drawTime, wobble, stem, splatter, grain } = fx.p;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const W = 1.15 * size;
    const H = 1.25 * size;
    const L = 0.55 * size * stem;
    const phase = fx.rand.range(0, TAU);

    // ---- the pear, as a table of points along the pen's path, walked by arc length. The pen starts at the top of the
    // neck, goes down the left side, round the base, up the right side and then climbs the stem to its tip.
    const px: number[] = [];
    const py: number[] = [];
    const pz: number[] = [];
    const raw: number[] = [];
    for (let i = 0; i <= BODY + STEM; i += 1) {
      let x: number;
      let y: number;
      let z: number;
      let r: number;
      if (i <= BODY) {
        const a = (TAU * i) / BODY;
        const c = (1 - Math.cos(a)) / 2;
        const k = Math.min(1, Math.max(0, (c - 0.1) / 0.75));
        const w = W * (0.16 + 0.84 * (k * k * (3 - 2 * k)) ** 0.9);
        x = -Math.sin(a) * w;
        y = H * Math.cos(a);
        // Sculpt the stroke in depth: left cheek swings forward, right back, heavy base bows outward.
        z = 0.38 * w * Math.sin(a) + 0.16 * size * c;
        const h = Math.sin(a / 2);
        // The pen builds pressure down the left side, is heaviest at the base and lets go on the way up.
        r = a <= Math.PI ? 0.3 + 0.7 * h ** 1.5 : 0.2 + 0.8 * h ** 2.5;
      } else {
        const t = (i - BODY) / STEM;
        x = 0.5 * L * t * t;
        y = H + L * t;
        z = 0.24 * L * t * t;
        r = 0.2 * (1 - t) ** 1.5;
      }
      px.push(x);
      py.push(y);
      pz.push(z);
      raw.push(r);
    }
    // A hand's tremble, along each point's normal.
    const amp = 0.035 * size * wobble;
    if (amp > 0) {
      const sx = px.slice();
      const sy = py.slice();
      for (let i = 0; i < px.length; i += 1) {
        const a = Math.max(0, i - 1);
        const b = Math.min(px.length - 1, i + 1);
        const dx = sx[b]! - sx[a]!;
        const dy = sy[b]! - sy[a]!;
        const d = Math.hypot(dx, dy) || 1;
        const off = amp * (0.6 * Math.sin(i * 0.37 + phase) + 0.4 * Math.sin(i * 0.91 + 2 * phase));
        px[i] = sx[i]! - (dy / d) * off;
        py[i] = sy[i]! + (dx / d) * off;
      }
    }
    const n = px.length;
    const cum: number[] = [0];
    const dir: number[] = [];
    for (let i = 1; i < n; i += 1) cum.push(cum[i - 1]! + Math.hypot(px[i]! - px[i - 1]!, py[i]! - py[i - 1]!));
    for (let i = 0; i < n; i += 1) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      dir.push(Math.atan2(py[b]! - py[a]!, px[b]! - px[a]!));
    }
    const total = cum[n - 1]!;
    /** Index and blend of the table sample at place s (0 to 1 by arc length). */
    const find = (s: number): [number, number] => {
      const d = clamp01(s) * total;
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid]! <= d) lo = mid;
        else hi = mid;
      }
      const span = cum[hi]! - cum[lo]!;
      return [lo, span > 0 ? (d - cum[lo]!) / span : 0];
    };
    const at = (s: number): Vec2 => {
      const [i, f] = find(s);
      const j = Math.min(n - 1, i + 1);
      return [lerp(px[i]!, px[j]!, f), lerp(py[i]!, py[j]!, f)];
    };
    const at3 = (s: number, dz = 0): Vec3 => {
      const [i, f] = find(s);
      const j = Math.min(n - 1, i + 1);
      return [lerp(px[i]!, px[j]!, f), lerp(py[i]!, py[j]!, f), lerp(pz[i]!, pz[j]!, f) + dz];
    };
    const heading = (s: number): number => {
      const [i, f] = find(s);
      const j = Math.min(n - 1, i + 1);
      const d = dir[j]! - dir[i]!;
      // Interpolate the turn the short way round.
      return dir[i]! + f * Math.atan2(Math.sin(d), Math.cos(d));
    };
    /** The share of the full line width the pen puts down at place s: pressure, then the flat nib's angle. */
    const weight = (s: number): number => {
      const [i, f] = find(s);
      const j = Math.min(n - 1, i + 1);
      const r = lerp(raw[i]!, raw[j]!, f);
      const press = Math.max(0.04, 1 - pressure * (1 - r));
      const flat = Math.max(0.16, Math.abs(Math.sin(heading(s) - nibAngle)));
      return press * lerp(1, flat, nibEdge);
    };
    // Flat themes draw nothing thinner than a mark: the hairline keeps a width the theme can show.
    const least = 0.045 * chunk;
    const wide = (s: number): number => Math.max(weight(s), least / tipWidth);

    // ---- the timing: the pen goes round in d of the period, the line holds a while, then dries away from where it began.
    const d = Math.min(0.8, drawTime / PERIOD);
    const draw = (u: number): number => {
      const t = clamp01(u / d);
      return 0.5 * t + 0.5 * ease.inOut(t);
    };
    const dryFrom = d + 0.45 * (1 - d);
    const dryTo = 0.985;
    const head = (u: number): number => draw(u);
    const tail = (u: number): number => ease.in(clamp01((u - dryFrom) / (dryTo - dryFrom)));
    // The place where the pen is lowest, and when it gets there.
    const sBase = cum[BODY / 2]! / total;
    const sTip = 1;
    const reach = (s: number): number => {
      let lo = 0;
      let hi = d;
      for (let k = 0; k < 24; k += 1) {
        const mid = (lo + hi) / 2;
        if (draw(mid) < s) lo = mid;
        else hi = mid;
      }
      return ((lo + hi) / 2) * PERIOD;
    };
    const whenBase = reach(sBase);
    const whenTip = d * PERIOD;

    // The pen presses as the game says (handle.set('pressure', n)); everything it draws scales with it.
    const press = (): number => Math.min(2.5, Math.max(0.3, fx.input('pressure', 1)));
    const widthOf = (k: number) => (): number => tipWidth * k * press();
    const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

    // ---- the shade: the same line printed a little off the register in the contrast colour, behind the ink.
    const nudge = 0.07 * size;
    const shift = (s: number): Vec3 => {
      const [x, y, z] = at3(s, -0.12 * size);
      return [x + nudge, y - nudge, z];
    };
    const lag = 0.04;
    fx.ribbon({
      name: 'shade', path: shift, head: (u) => draw(u - lag), tail: (u) => tail(u + lag), width: widthOf(0.75),
      taper: wide, color: 'accent', alpha: soft ? 0.55 : 1, glow: 0.3, segments: SEGMENTS,
      close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });

    // ---- the ink: the line itself, in the main colour with the deep colour toward the end.
    fx.ribbon({
      name: 'line', path: (s) => at3(s), head, tail, width: widthOf(1), taper: wide,
      color: ['primary', 'primary', 'secondary', 'secondary'], alpha: 1, glow: 0.5, segments: SEGMENTS,
      close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });

    // ---- the sheen: a pale thread of light along the heavy stretches of the line, a little to one side.
    const lit = (s: number): number => Math.max(0, weight(s) - 0.4) / 0.6;
    const glint = (s: number): Vec3 => {
      const [x, y, z] = at3(s, 0.055 * size);
      const a = heading(s) + Math.PI / 2;
      const off = 0.2 * tipWidth * press() * weight(s);
      return [x + Math.cos(a) * off, y + Math.sin(a) * off, z];
    };
    fx.ribbon({
      name: 'sheen', path: glint, head: (u) => draw(u - 0.02), tail: (u) => tail(u + 0.02), width: widthOf(0.22), taper: (s) => lit(s),
      color: hot('sheen'), alpha: 1, glow: 1, segments: SEGMENTS,
      close: { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.6, 0]) },
    });

    // ---- the nib: a bright point riding the head of the line while the pen is down. When the pen lifts it glides back to
    // where it began and hovers small there, so the loop joins up with nothing jumping at the seam.
    fx.shape(disc, {
      name: 'nib', pos: (u) => { const [x, y, z] = at3(head(u), 0.08 * size); const [x0, y0, z0] = at3(0, 0.08 * size); const k = ease.inOut(clamp01((u - d) / (1 - d))); return [lerp(x, x0, k), lerp(y, y0, k), lerp(z, z0, k)]; }, size: (u) => keys([0, 0.35], [0.03, 1], [d, 1], [d + 0.06, 0.35], [1, 0.35])(u) * 1.0 * Math.max(0.16, tipWidth * press() * weight(head(u)) * 1.4 + 0.07 * chunk),
      color: hot('nib'), color2: 'primary', glow: 1, alpha: 1, p: { radius: 0.35, hole: 0, bloom: 0.9 },
      close: { size: 0 },
    });

    // ---- drops flicked off where the pen is heaviest and where it lifts from the stem.
    const [bx, by, bz] = at3(sBase);
    const [tx, ty, tz] = at3(sTip);
    const drops = Math.round(splatter);
    if (drops > 0) {
      fx.sprites({
        name: 'drops', sprite: 'mote', at: whenBase, count: drops * fx.intensity, emit: 0.1, life: [0.3, 0.5],
        from: { shape: 'disc', r: 0.1 * size, at: [bx, by] }, depthOffset: (p) => bz + (p.r[3] - 0.5) * 0.9 * size * p.u,
        dir: Math.PI / 2, spread: 2.4, speed: [1.2, 2.4], gravity: 6, drag: 0.8,
        size: [0.04, 0.075], sizeOver: fall(0.5), color: ['accent', 'primary', 'secondary'], glow: 0.4,
        close: { size: keys([0, 1], [0.4, 0]) },
      });
      fx.sprites({
        name: 'drops', sprite: 'mote', at: whenTip, count: Math.max(1, Math.round(drops * 0.4)) * fx.intensity, emit: 0.08, life: [0.35, 0.6],
        from: { shape: 'point', at: [tx, ty] }, depthOffset: (p) => tz + (p.r[3] - 0.5) * 0.7 * size * p.u,
        dir: Math.PI / 2, spread: 2, speed: [0.8, 1.6], gravity: 5, drag: 0.8,
        size: [0.04, 0.07], sizeOver: fall(0.5), color: ['primary', 'accent'], glow: 0.4,
        close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    // ---- grain: specks lifted from the paper in the stretch where the pen is heaviest.
    const specks = Math.round(grain);
    if (specks > 0) {
      const [ax, ay] = at(sBase - 0.07);
      const [cx, cy] = at(sBase + 0.07);
      fx.sprites({
        name: 'grain', sprite: 'mote', at: Math.max(0, whenBase - 0.15), count: specks * fx.intensity, emit: 0.3, life: [0.5, 0.9],
        from: { shape: 'line', from: [ax, ay], to: [cx, cy] }, depthOffset: (p) => bz + (p.r[3] - 0.5) * 0.6 * size * p.u,
        dir: 0, spread: TAU, speed: [0.2, 0.7], gravity: 0.6, drag: 1.5,
        size: [0.04, 0.07], sizeOver: fall(0.3), color: ['secondary', 'accent', 'secondary'], glow: 0.3,
        close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    // The scratch of the nib as it goes round, and a small tick as it lifts.
    fx.sound('sweep', { volume: 0.35 });
    fx.sound('pop', { at: whenTip, volume: 0.2, pitch: 1.4 });
  },
});
