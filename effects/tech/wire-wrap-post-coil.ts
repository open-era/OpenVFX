import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { squarePost, wrapTool } from '../../shapes/tech-wire-wrap-post-coil.ts';

type Params = 'turns' | 'wrapPitch' | 'wireTension' | 'postSize' | 'wireWidth' | 'glintSpeed' | 'glints' | 'flecks';

/** Total play duration in seconds: bend tail, wind turns up the post, lock snap + edge glint, and clean exit. */
const DURATION = 0.92;
/** When the wire starts winding around the post, and when the final turn locks tight. */
const WRAP_START = 0.07;
const WRAP_END = 0.54;
/** Extra margin around soft rings so their outer halo is never clipped by the quad edge. */
const ROOM = 1.24;

/**
 * Superellipse radial scale around a square post at angle `a`:
 * higher `squareness` pulls the wire crisply into the four sharp square corners.
 */
function squareRadius(a: number, squareness: number): number {
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const p = 2 + 4.2 * clamp01(squareness);
  return 1 / (c ** p + s ** p) ** (1 / p);
}

/** Shared builder for full and reduced-motion versions (`calm` softens tool swing, wobble and spark burst). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { wrapPitch, wireTension, postSize, wireWidth, glintSpeed } = fx.p;
  const turns = Math.round(fx.p.turns);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Post dimensions scaled cleanly so all turns fit on the vertical square column with chamfered tip showing above.
  const pitch = wrapPitch * (0.78 + 0.22 * postSize);
  const stackH = turns * pitch;
  const postHalfH = Math.max(0.82 * postSize, stackH * 0.62 + 0.36 * postSize);
  const postQuad = postHalfH / 0.72;
  const postHalfW = 0.24 * postSize;
  const yBottom = -stackH * 0.46;
  const yTop = yBottom + stackH;

  // Wire tension controls how tightly the coil hugs the square corners (and how sharply each turn snaps inward).
  const tensNorm = clamp01((wireTension - 0.3) / (1.8 - 0.3));
  const coilRx = postHalfW * lerp(1.56, 1.14, tensNorm);
  const coilRy = coilRx * 0.3;
  const wireW = Math.min(wireWidth * (0.85 + 0.15 * postSize), pitch * 0.76);

  // Common entry/exit scale envelope shared by the post AND seated coil so they shrink together as one locked piece.
  const holdDur = 0.8;
  const exitCurve = (u: number): number => {
    if (u < 0.08) return 0.45 + 0.55 * ease.out(u / 0.08);
    if (u < 0.78) return 1;
    const x = clamp01((u - 0.78) / 0.2);
    const v = Math.max(0, 1 - ease.inCubic(x));
    return flat && v < 0.24 ? 0 : v;
  };
  const exitAlpha = (u: number): number => {
    if (flat) return exitCurve(u) <= 0 ? 0 : 1;
    return keys([0, 0.3], [0.08, 1], [0.8, 1], [0.97, 0])(u);
  };

  /** 3D-projected point along turn `i` at angle `ang` (0..TAU), scaled by `sc` so coil stays locked to the post. */
  const turnPoint = (i: number, ang: number, snap: number, sc: number): Vec2 => {
    const sq = squareRadius(ang, tensNorm);
    const loose = 1 + (1 - snap) * (0.28 + 0.16 * (1 - tensNorm));
    const x = Math.cos(ang) * coilRx * sq * loose * sc;
    const y = (yBottom + (i + ang / TAU) * pitch + Math.sin(ang) * coilRy * sq * loose) * sc;
    return [x, y];
  };

  const turnDur = (WRAP_END - WRAP_START) / turns;

  // ---- 1. Back half of every wire coil turn (drawn BEHIND the square post for genuine 3D wrap occlusion).
  for (let i = 0; i < turns; i += 1) {
    const t0 = WRAP_START + i * turnDur;
    const dur = holdDur - t0;
    const segDur = turnDur * 0.55;
    const backHead = (u: number): number => ease.out(clamp01((u * dur) / Math.max(0.02, segDur)));
    const backWidth = (u: number): number => {
      const globalU = (t0 + u * dur) / holdDur;
      return wireW * 0.92 * exitCurve(globalU);
    };
    const backAlpha = (u: number): number => {
      const globalU = (t0 + u * dur) / holdDur;
      return exitAlpha(globalU);
    };
    fx.ribbon({
      name: 'coil', at: t0, dur,
      path: (s, u) => {
        const globalU = (t0 + u * dur) / holdDur;
        const snap = ease.outCubic(clamp01((u * dur) / Math.max(0.04, turnDur)));
        // Back arc sweeps seamlessly from right corner (-0.18) behind the post to left corner (PI + 0.18).
        return turnPoint(i, lerp(-0.18, Math.PI + 0.18, s), snap, exitCurve(globalU));
      },
      head: backHead, tail: 0, width: backWidth,
      taper: () => 1,
      color: own('coil') ? ['secondary', 'primary'] : ['secondary', 'secondary'],
      alpha: backAlpha, glow: soft ? 0.3 : 0, segments: 12,
    });
  }

  // ---- 2. Completion lock ring behind/around the seated post at the moment the final turn locks tight.
  const lockAt = WRAP_END - 0.02;
  const ringR = (postHalfH * 0.92 + coilRx * 1.15) * Math.min(k, 1.28);
  const ringPos: Vec2 = [0, yBottom + stackH * 0.52];
  if (flat) {
    fx.shape(solidRing, {
      name: 'seatRing', at: lockAt, dur: 0.28, pos: ringPos, size: ringR,
      color: own('seatRing') ? 'primary' : 'accent', color2: hot('seatRing'), glow: 0,
      p: { radius: ramp(0.24, 0.9, ease.outCubic), width: keys([0, 0.16], [0.52, 0.09], [0.92, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'seatRing', at: lockAt, dur: 0.3, pos: ringPos, size: ringR * ROOM,
      color: own('seatRing') ? 'primary' : 'accent', color2: hot('seatRing'),
      alpha: fall(0.18, ease.out), glow: 0.9,
      p: { radius: ramp(0.22 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.14 / ROOM, 0.024 / ROOM, ease.out), bloom: 0.85 },
    });
    fx.shape(glow, {
      name: 'seatRing', at: lockAt - 0.02, dur: 0.28, pos: ringPos, size: postHalfH * 0.95,
      color: own('seatRing') ? 'primary' : 'accent', color2: hot('seatRing'),
      alpha: keys([0, 0], [0.2, 0.55], [1, 0]), glow: 1, p: { power: 1.8 },
    });
  }

  // ---- 3. Vertical 3/4 square terminal post with running vertical corner glint as the wire seats.
  const glintStart = WRAP_START + turnDur * 0.7;
  const glintSpan = 0.42 / glintSpeed;
  fx.shape(squarePost, {
    name: 'post', dur: holdDur,
    size: (u) => postQuad * exitCurve(u),
    color: own('post') ? 'primary' : 'secondary',
    color2: own('post') ? 'secondary' : 'primary',
    color3: hot('post'),
    alpha: exitAlpha,
    glow: soft ? 0.35 : 0,
    p: {
      width: postHalfW / postQuad,
      height: 0.72,
      // Thin bright glint runs crisply down the sharp vertical corner edge as the wire seats.
      glintY: (u) => {
        const t = u * holdDur;
        const g = clamp01((t - glintStart) / Math.max(0.08, glintSpan));
        return lerp(0.68, -0.68, ease.inOut(g));
      },
      glintOn: (u) => {
        const t = u * holdDur;
        const g = clamp01((t - glintStart) / Math.max(0.08, glintSpan));
        if (t < glintStart || g >= 1) return 0;
        return Math.sin(g * Math.PI);
      },
      bloom: soft ? 0.65 : 0,
    },
  });

  // ---- 4. Bare copper tail pressed flush against the first corner + front halves of all wire turns (IN FRONT of post).
  fx.ribbon({
    name: 'coil', at: 0, dur: holdDur,
    path: (s, u) => {
      const t = u * holdDur;
      const sc = exitCurve(u);
      const bend = ease.outCubic(clamp01((t - WRAP_START) / Math.max(0.05, turnDur * 0.9)));
      const anchor = turnPoint(0, Math.PI, bend, sc);
      const tailLen = lerp(coilRx * 1.35, coilRx * 0.48, bend) * sc;
      const x0 = anchor[0] - tailLen * (1 - s);
      const y0 = anchor[1] - 0.07 * (1 - bend) * (1 - s) * sc;
      return [x0, y0];
    },
    head: 1, tail: 0,
    width: (u) => wireW * 0.95 * exitCurve(u),
    taper: (s) => 0.72 + 0.28 * s,
    color: ['primary', 'primary', hot('coil')],
    alpha: exitAlpha,
    glow: soft ? 0.72 : 0.1, segments: 10,
  });

  for (let i = 0; i < turns; i += 1) {
    const t0 = WRAP_START + i * turnDur + turnDur * 0.42;
    const dur = holdDur - t0;
    const segDur = turnDur * 0.58;
    const frontHead = (u: number): number => ease.outCubic(clamp01((u * dur) / Math.max(0.02, segDur)));
    const frontWidth = (u: number): number => {
      const globalU = (t0 + u * dur) / holdDur;
      const seatPop = 1 + 0.16 * Math.exp(-Math.abs((u * dur) / Math.max(0.02, segDur) - 1) * 4);
      return wireW * seatPop * exitCurve(globalU);
    };
    const frontAlpha = (u: number): number => {
      const globalU = (t0 + u * dur) / holdDur;
      return exitAlpha(globalU);
    };
    fx.ribbon({
      name: 'coil', at: t0, dur,
      path: (s, u) => {
        const globalU = (t0 + u * dur) / holdDur;
        const snap = ease.outCubic(clamp01((u * dur) / Math.max(0.04, segDur * 1.2)));
        // Front arc sweeps across the front square corner from left (PI - 0.12) to right (TAU + 0.12), locked to exitCurve.
        return turnPoint(i, lerp(Math.PI - 0.12, TAU + 0.12, s), snap, exitCurve(globalU));
      },
      head: frontHead, tail: 0, width: frontWidth,
      taper: () => 1,
      // Specular core highlight sits right over the sharp front corner ridge, with primary wrapping both outer bends.
      color: ['primary', hot('coil'), 'primary'],
      alpha: frontAlpha, glow: soft ? 0.78 : 0.15, segments: 14,
    });
  }

  // ---- 5. Precision wire-wrap tool sleeve orbiting the active winding tip, then lifting away cleanly.
  const toolDur = WRAP_END + 0.18;
  const toolSizeBase = (0.36 + 0.14 * postSize) * (0.94 + 0.06 * Math.min(k, 1.3));
  const toolPos = (u: number): Vec2 => {
    const t = u * toolDur;
    if (t < WRAP_START) {
      const p = t / WRAP_START;
      return [lerp(-coilRx * 2.1, -coilRx * 1.35, ease.outCubic(p)), yBottom + 0.35 * postSize];
    }
    if (t <= WRAP_END) {
      const prog = (t - WRAP_START) / (WRAP_END - WRAP_START);
      const ang = calm ? Math.PI * 1.35 : prog * TAU * Math.min(turns, 4) + Math.PI;
      const orbitX = Math.cos(ang) * (coilRx * 1.35);
      const y = lerp(yBottom, yTop, prog) + 0.24 * postSize;
      return [orbitX, y];
    }
    const lift = clamp01((t - WRAP_END) / Math.max(0.06, toolDur - WRAP_END));
    const endAng = calm ? Math.PI * 1.35 : TAU * Math.min(turns, 4) + Math.PI;
    return [Math.cos(endAng) * (coilRx * 1.35) + 0.28 * lift, yTop + (0.24 + 0.55 * ease.outCubic(lift)) * postSize];
  };
  const toolSize = (u: number): number => {
    const grow = u < 0.1 ? 0.4 + 0.6 * ease.out(u / 0.1) : 1;
    const hide = u > 0.76 ? Math.max(0, 1 - ease.inCubic((u - 0.76) / 0.22)) : 1;
    const v = toolSizeBase * grow * hide;
    return flat && hide < 0.26 ? 0 : v;
  };
  fx.shape(wrapTool, {
    name: 'tool', dur: toolDur,
    pos: toolPos,
    rot: (u) => {
      const t = u * toolDur;
      if (calm || t < WRAP_START || t > WRAP_END) return -0.22;
      const prog = (t - WRAP_START) / (WRAP_END - WRAP_START);
      return -0.28 * Math.cos(prog * TAU * Math.min(turns, 4));
    },
    size: toolSize,
    color: own('tool') ? 'primary' : 'accent',
    color2: 'secondary',
    color3: hot('tool'),
    alpha: flat ? (u) => (toolSize(u) <= 0 ? 0 : 1) : keys([0, 0.3], [0.08, 1], [0.8, 1], [0.98, 0]),
    glow: soft ? 0.45 : 0,
    p: {
      flash: (u) => {
        const t = u * toolDur;
        return t >= WRAP_START && t <= WRAP_END ? 0.65 + 0.35 * Math.sin(((t - WRAP_START) / turnDur) * TAU) : 0.2;
      },
      bloom: soft ? 0.55 : 0,
    },
  });

  // ---- 6. Crisp metallic glint stars winking along the seated post corner edge (buoyant negative gravity).
  if (fx.p.glints > 0) {
    const glintCount = Math.max(1, Math.round(fx.p.glints * fx.intensity));
    const glintCol: readonly Role[] = own('glints')
      ? ['primary', 'primary', 'secondary']
      : onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'];
    const gs = (soft ? 1.35 : 1) * (0.85 + 0.2 * postSize);
    fx.sprites({
      name: 'glints', at: glintStart, emit: Math.min(0.32, glintSpan * 0.85),
      sprite: 'flare', count: glintCount,
      life: [0.16, 0.32],
      from: { shape: 'line', from: [-0.04 * postSize, yTop], to: [-0.04 * postSize, yBottom] },
      spread: 2.4, speed: [0.35 * (calm ? 0.45 : 1), 1.15 * (calm ? 0.45 : 1)],
      gravity: -1.1, drag: 3.2,
      size: pix ? [0.065 * gs, 0.095 * gs] : [0.07 * gs, 0.115 * gs],
      sizeOver: keys([0, 0.2], [0.22, 1], [0.68, 0.8], [1, 0]),
      rot: [-0.3, 0.3], spin: calm ? 0 : [-2, 2],
      alphaOver: pix ? undefined : fade(0.06, 0.38),
      color: glintCol, glow: 1,
    });
  }

  // ---- 7. Fine copper shavings & corner-bite sparks snapping off under real downward gravity.
  if (fx.p.flecks > 0) {
    const fleckCount = Math.max(1, Math.round(fx.p.flecks * fx.intensity));
    const fleckCol: readonly Role[] = own('flecks')
      ? ['primary', 'primary', 'secondary']
      : onDark ? ['core', 'primary', 'accent'] : ['primary', 'accent', 'secondary'];
    fx.sprites({
      name: 'flecks', at: WRAP_START + 0.04, emit: 0.34,
      sprite: 'spark', count: fleckCount,
      life: [0.18, 0.38],
      from: { shape: 'box', w: coilRx * 2.1, h: stackH * 0.9, at: [0, yBottom + stackH * 0.5] },
      spread: 6.28, speed: [1.4 * (calm ? 0.5 : 1), 3.6 * (calm ? 0.5 : 1)],
      gravity: 9.2, drag: 2.8,
      size: pix ? [0.048, 0.075] : [0.05, 0.082],
      aspect: pix ? [1, 1.4] : soft ? [2.0, 3.6] : [1.3, 2.0],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.8], [0.2, 1], [0.7, 0.75], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.04, 0.38),
      color: fleckCol, glow: 1,
    });
  }

  // ---- 8. Workbench point light, crisp lock feel, and mechanical audio cues.
  fx.light({
    name: 'light', at: 0.1, dur: 0.65, pos: ringPos, color: 'accent',
    intensity: keys([0, 0], [0.16, 1.15], [0.68, 1.5], [1, 0]), radius: postHalfH * 3.2,
  });
  fx.feel({ at: lockAt, shake: 0.08, zoom: 0.02 });
  fx.sound('whoosh', { at: 0.05, volume: 0.45, pitch: 1.35 });
  fx.sound('hit', { at: WRAP_START + turnDur * 0.8, volume: 0.5, pitch: 1.5 });
  fx.sound('coin', { at: lockAt, volume: 0.65, pitch: 1.4 });
}

export default defineEffect({
  id: 'tech.wire-wrap-post-coil',
  title: 'Wire-Wrap Post Coil',
  category: 'tech',
  kind: 'cord',
  objects: ['post', 'tool'],
  use: 'A bare copper wire tail snaps tight around a square terminal post as a wrap tool winds neat turns and a sharp glint runs down the edge; place it on the circuit post or node.',
  find: {
    en: ['wire wrap', 'copper coil', 'square post', 'electronics', 'circuit pin', 'terminal post', 'workbench', 'wire winding'],
    zh: ['绕线柱', '铜线绕圈', '方柱接线', '电子焊接', '电路引脚', '导线缠绕'],
  },
  events: ['ui.confirm', 'ui.ready', 'hit.blocked'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  // With all parameters at their largest together (turns 8, wrapPitch 0.36, postSize 1.55), reaches ~3.72 units.
  extentMax: 3.8,
  elemental: true,
  params: {
    turns: { default: 5, min: 2, max: 8, about: 'Number of wire turns wound neatly up the square post; rounded to a whole number.' },
    wrapPitch: { default: 0.24, min: 0.14, max: 0.36, about: 'Vertical spacing between consecutive coil turns up the post, in units.' },
    wireTension: { default: 1, min: 0.3, max: 1.8, about: 'How tightly the wire snaps against the square post corners: 0.3 is a loose round coil, 1.8 a crisp corner-biting wrap.' },
    postSize: { default: 1, min: 0.6, max: 1.55, about: 'Overall scale of the square terminal post and coil diameter.' },
    wireWidth: { default: 0.11, min: 0.055, max: 0.19, about: 'Gauge thickness of the bare copper wire ribbon, in units.' },
    glintSpeed: { default: 1, min: 0.55, max: 1.7, about: 'How briskly the specular glint runs down the sharp corner edge once the wire seats.' },
    glints: { default: 10, min: 0, max: 24, about: 'Sharp metallic glint stars winking along the seated post edge; 0 for none.' },
    flecks: { default: 14, min: 0, max: 32, about: 'Tiny copper shavings and contact sparks snapping off the corners; 0 for none.' },
  },
  variants: {
    copperBench: {
      about: 'Classic bare copper wire wrapped tightly around a brass-gold square post with warm bench glints.',
      colors: ['#f08c3a', '#7c4a21', '#ffd43b', '#fff4d6'],
      params: { turns: 6, wireTension: 1.5, wireWidth: 0.12, glints: 16, flecks: 18 },
    },
    silverWrap: {
      about: 'Fine silver-tinned high-density wire: eight tightly pitched turns with crisp cyan-white edge glints.',
      colors: ['#c5f6fa', '#495057', '#38d9a9', '#ffffff'],
      params: { turns: 8, wrapPitch: 0.17, wireWidth: 0.08, wireTension: 1.7, glints: 20, flecks: 8 },
    },
    heavyLug: {
      about: 'A thick heavy-gauge terminal coil: big post, wide pitch, sturdy wire and a lively shower of sparks.',
      colors: ['#ff6b6b', '#5c2b29', '#ffa94d', '#fff5f5'],
      params: { postSize: 1.35, turns: 4, wrapPitch: 0.32, wireWidth: 0.17, flecks: 28 },
      shake: 1.6,
    },
    ropeOnTimber: {
      about: 'Thick hemp rope winds upward in four turns around a square wooden post.',
      colors: ['#c7a77d', '#87613c', '#af8254', '#e1c69c'],
      speed: 0.62,
      glow: 0,
      params: { turns: 4, wrapPitch: 0.23, wireTension: 1.48, postSize: 1.3, wireWidth: 0.19, glints: 0, flecks: 4 },
      parts: {
        post: { colors: ['#814522', '#4e2917', '#a86436', '#b67b4c'] },
        tool: { off: true }, seatRing: { off: true }, light: { off: true },
        flecks: { colors: ['#b88753', '#90623d'], size: 0.6 },
      },
    },
    quickTest: {
      about: 'A brisk two-turn prototype tack wrap with fast edge glint and no loose copper flecks.',
      colors: ['#69db7c', '#2b8a3e', '#ffd43b', '#ebfbee'],
      speed: 1.35,
      params: { turns: 2, wrapPitch: 0.28, glintSpeed: 1.6, flecks: 0, glints: 12 },
      parts: { seatRing: { off: true } },
    },
    verdigrisPatina: {
      about: 'Bare copper wire winds tight and turns verdigris green behind the leading tip as a patina spreads along the coil.',
      colors: [
        { at: 0, color: '#2f9e78' },
        { at: 0.35, color: '#4ab08a' },
        { at: 0.58, color: '#9e8b56' },
        { at: 0.78, color: '#d98a45' },
        { at: 1, color: '#e68038' },
      ],
      speed: 0.85,
      glow: 0.85,
      params: { turns: 5, wrapPitch: 0.22, wireTension: 1.25, glints: 12, flecks: 10 },
      parts: {
        post: { colors: { primary: '#8a5a2e', secondary: '#d38a45', core: '#ffe3b0' } },
        tool: { colors: { accent: '#57636e', secondary: '#93a3ae', core: '#e6f0f8' } },
      },
    },
    winchDrum: {
      about: 'Thick hemp mooring rope builds up in round turns around a steel winch drum, riding loose of the square core instead of biting corners.',
      colors: ['#c9a36a', '#7d5a32', '#e8c995', '#f7e6c4'],
      speed: 0.72,
      glow: 0,
      params: { turns: 7, wrapPitch: 0.2, wireTension: 0.3, postSize: 1.15, wireWidth: 0.19, glintSpeed: 0.65, glints: 0, flecks: 0 },
      parts: {
        post: { colors: ['#7a848f', '#3a424a', '#aab4be', '#e2e8ee'] },
        tool: { off: true },
        seatRing: { off: true },
      },
    },
    steelCableDrum: {
      about: 'Thick steel winch cable spools in eight dense round layers onto a steel drum with cold metallic glints and no sparks.',
      colors: ['#7f8d9b', '#3b444e', '#c9d5e0', '#f2f7fb'],
      speed: 0.85,
      glow: 0.15,
      params: { turns: 8, wrapPitch: 0.21, wireTension: 0.34, postSize: 1.15, wireWidth: 0.19, glintSpeed: 0.85, glints: 6, flecks: 0 },
      parts: {
        post: { colors: ['#5d6975', '#2b333b', '#93a1ad', '#dde6ee'] },
        tool: { off: true }, seatRing: { off: true },
      },
    },
    seaweedSwirl: {
      about: 'A thick green kelp frond swirls loosely upward around a weathered wooden piling, drifting to rest with no metal glint or sparks.',
      colors: [
        { at: 0, color: '#1f5a3d' },
        { at: 0.42, color: '#3f7a38' },
        { at: 0.72, color: '#7d9a36' },
        { at: 1, color: '#c6d98c' },
      ],
      speed: 0.56,
      glow: 0,
      params: { turns: 6, wrapPitch: 0.21, wireTension: 0.3, postSize: 1.22, wireWidth: 0.19, glintSpeed: 0.6, glints: 0, flecks: 0 },
      parts: {
        coil: { size: 1.16 },
        post: { colors: ['#6b5540', '#3a2e24', '#92785b', '#b8a184'] },
        tool: { off: true }, seatRing: { off: true }, light: { off: true },
      },
    },
  },
  source: 'wire-wrap-post-coil/first-turn-round-square-post',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
