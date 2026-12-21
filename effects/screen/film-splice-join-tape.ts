import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { filmStrip, spliceGuide } from '../../shapes/screen-film-splice-join-tape.ts';

type Param =
  | 'cutAngle'
  | 'bladeSpeed'
  | 'stripLength'
  | 'stripHeight'
  | 'slotWidth'
  | 'curlSize'
  | 'shavings'
  | 'glints';

const DURATION = 0.96;
const BLADE_AT = 0.13;
const ROOM = 1.38;
const PIECES = 5;

/** Shared builder for normal and reduced-motion (`calm` holds a composed gentle score without fast slash snap). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { cutAngle, bladeSpeed, stripLength, stripHeight, slotWidth, curlSize, shavings, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // When a single part is recoloured on its own, paint its hot highlights in primary so that colour leads.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const sa = Math.sin(cutAngle);
  const ca = Math.cos(cutAngle);

  // Timing of the cut: guide clamps down (0..0.14s), blade drags cleanly along the diagonal slot (BLADE_AT..cutEnd),
  // diagonal offcut splits & curls away, then bench clears cleanly before DURATION ends (zero ghosts in flat themes).
  const activeDur = DURATION - 0.07;
  const bladeDur = Math.min(0.46, 0.3 / bladeSpeed);
  const cutEnd = BLADE_AT + bladeDur;

  // Endpoints of the diagonal bias-cut slot across the film strip
  const slotSpan = (stripHeight * 1.18) / Math.max(0.55, Math.abs(ca));
  const cutPt = (t: number): [number, number] => {
    const d = lerp(-slotSpan, slotSpan, t);
    return [d * sa, d * ca];
  };
  const liftRand = fx.rand.range(0.85, 1.15);

  // ---- 1. Perforated 35mm film strip laid flat on the bench, splitting cleanly along the bias cut ----
  const stripQuadW = stripLength * 1.18 * k;
  const stripQuadH = stripHeight * 1.24 * k;
  const ratio = stripQuadW / Math.max(0.2, stripQuadH);
  const cutStartU = clamp01(BLADE_AT / activeDur);
  const cutEndU = clamp01(cutEnd / activeDur);
  const closeStartU = Math.min(0.84, Math.max(cutEndU + 0.24, 0.72));

  fx.shape(filmStrip, {
    name: 'filmStrip',
    space: 'ground',
    at: 0,
    dur: activeDur,
    pos: [0, 0, 0.02],
    size: [stripQuadW, stripQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    alpha: 1,
    p: {
      angle: cutAngle,
      cut: (u) => {
        if (u <= cutStartU) return 0;
        const t = clamp01((u - cutStartU) / Math.max(0.05, cutEndU - cutStartU));
        return calm ? ease.smooth(t) : ease.inOut(t);
      },
      split: (u) => {
        if (u <= cutEndU - 0.04) return 0;
        const t = clamp01((u - (cutEndU - 0.04)) / Math.max(0.08, closeStartU - (cutEndU - 0.04)));
        return (calm ? 0.55 : 1) * ease.outCubic(t);
      },
      open: (u) => {
        if (u < 0.1) return ease.outBack(u / 0.1);
        if (u <= closeStartU) return 1;
        const t = clamp01((u - closeStartU) / Math.max(0.06, 0.92 - closeStartU));
        return flat && t > 0.8 ? 0 : 1 - ease.inCubic(t);
      },
      ratio,
    },
  });

  // ---- 2. Machined metal guide slot lowering down onto the film strip ----
  const guideDur = Math.min(activeDur - 0.06, cutEnd + 0.3);
  const guideQuadH = slotSpan * 1.18 * k;
  const guideQuadW = Math.max(0.65, 0.78 * slotWidth) * k;
  const guideClamp = keys([0, 0.05], [0.14, 1], [0.76, 1], [0.95, 0], [1, 0]);

  fx.shape(spliceGuide, {
    name: 'guide',
    space: 'ground',
    at: 0,
    dur: guideDur,
    pos: (u) => [0, 0, 0.14 + 0.36 * (1 - guideClamp(u))],
    size: [guideQuadW, guideQuadH],
    rot: -cutAngle,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.55 : 0.08,
    alpha: 1,
    p: {
      clamp: guideClamp,
      lineGlow: keys([0, 0.2], [0.16, 1], [0.78, 0.9], [0.96, 0], [1, 0]),
    },
  });

  // ---- 3. Clean diagonal blade stroke dragging along the guide slot ----
  const bladeTrailDur = bladeDur + 0.16;
  const strokeEndFrac = clamp01(bladeDur / Math.max(0.05, bladeTrailDur));
  const bladeHead = (u: number): number => ease.inOut(clamp01(u / Math.max(0.08, strokeEndFrac)));
  const bladeTail = keys([0, 0], [Math.min(0.68, strokeEndFrac * 0.72), 0], [0.95, 1], [1, 1]);
  const bladeW = (0.14 + 0.05 * slotWidth) * (flat ? Math.max(1, chunk * 0.78) : 1);

  fx.ribbon({
    name: 'blade',
    space: 'ground',
    at: BLADE_AT,
    dur: bladeTrailDur,
    path: (s) => { const [px, py] = cutPt(s); return [px, py, 0.19]; },
    head: bladeHead,
    tail: bladeTail,
    width: keys([0, bladeW], [strokeEndFrac, bladeW * 0.92], [0.94, 0], [1, 0]),
    taper: (s) => 0.32 + 0.68 * Math.sin(clamp01(s) * Math.PI),
    color: own('blade') ? ['primary', 'secondary'] : ['primary', 'core', 'accent'],
    alpha: flat ? 1 : keys([0, 0.98], [0.74, 0.9], [1, 0]),
    glow: soft ? 0.95 : 0.25,
    segments: 20,
  });

  // Razor-sharp inner specular core line
  fx.ribbon({
    name: 'blade',
    space: 'ground',
    at: BLADE_AT,
    dur: bladeTrailDur * 0.94,
    path: (s) => { const [px, py] = cutPt(s); return [px, py, 0.21]; },
    head: bladeHead,
    tail: keys([0, 0], [Math.min(0.62, strokeEndFrac * 0.6), 0], [0.93, 1], [1, 1]),
    width: keys([0, bladeW * 0.42], [strokeEndFrac, bladeW * 0.36], [0.92, 0], [1, 0]),
    taper: (s) => 0.25 + 0.75 * Math.sin(clamp01(s) * Math.PI),
    color: own('blade') ? 'primary' : ['core', 'core', 'primary'],
    alpha: flat ? 1 : keys([0, 1], [0.7, 0.95], [1, 0]),
    glow: 1,
    segments: 18,
  });

  // Moving blade-tip glint ring tracking the scoring edge
  const tipPos = (u: number): [number, number, number] => {
    const [px, py] = cutPt(ease.inOut(clamp01(u)));
    return [px, py, 0.23];
  };
  const tipSize = Math.max(0.28, 0.36 * Math.sqrt(slotWidth)) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'blade',
      space: 'ground',
      at: BLADE_AT,
      dur: bladeDur,
      pos: tipPos,
      size: tipSize,
      color: 'accent',
      color2: hot('blade'),
      glow: 0.15,
      p: {
        radius: keys([0, 0.25], [0.18, 0.72], [0.82, 0.72], [1, 0.15]),
        width: keys([0, 0.22], [0.8, 0.18], [0.96, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'blade',
      space: 'ground',
      at: BLADE_AT,
      dur: bladeDur,
      pos: tipPos,
      size: tipSize * ROOM,
      color: 'accent',
      color2: hot('blade'),
      glow: 0.95,
      alpha: keys([0, 0], [0.15, 0.95], [0.8, 0.9], [1, 0]),
      p: {
        radius: keys([0, 0.2], [0.2, 0.54], [0.82, 0.56], [1, 0.34]),
        width: keys([0, 0.15], [0.8, 0.11], [1, 0.02]),
        bloom: 0.85,
      },
    });
  }

  // ---- 4. Glinting diagonal offcut curl peeling upward off the bench into a 3D coil ----
  if (curlSize > 0) {
    const curlAt = Math.min(DURATION - 0.36, cutEnd - 0.03);
    const curlDur = Math.max(0.24, DURATION - 0.13 - curlAt);
    const curlW = (0.13 + 0.06 * curlSize) * (flat ? Math.max(1, chunk * 0.78) : 1);

    fx.ribbon({
      name: 'curl',
      space: 'ground',
      at: curlAt,
      dur: curlDur,
      path: (s, u) => {
        // Peels boldly off the diagonal cut edge and coils upward into a tight glinting 3D spiral
        const drop = ease.in(u) * (calm ? 0.52 : 1.18) * curlSize;
        const driftX = ease.out(u) * (calm ? 0.42 : 0.92) * curlSize;
        const coil = (0.5 + 3.8 * ease.outCubic(u)) * s;
        const r = (0.18 + 0.34 * (1 - 0.45 * ease.out(u)) * (1 - 0.32 * s)) * curlSize;
        const base = cutPt(0.5 + 0.38 * (1 - s));
        const x = base[0] + driftX + Math.sin(coil) * r;
        const y = base[1] - drop + (Math.cos(coil) - 1) * r * 0.9;
        const z = 0.08 + (0.44 * ease.out(u) + 0.2 * (1 - Math.cos(coil))) * curlSize * (0.25 + 0.75 * s);
        return [x, y, z];
      },
      width: keys([0, curlW * 0.45], [0.14, curlW], [0.7, curlW * 0.85], [0.9, 0], [1, 0]),
      taper: (s) => 0.38 + 0.62 * Math.sin(clamp01(s) * Math.PI * 0.85),
      color: own('curl') ? ['primary', 'secondary'] : ['accent', 'accent', 'core'],
      alpha: flat ? 1 : keys([0, 0.98], [0.7, 0.9], [0.94, 0], [1, 0]),
      glow: soft ? 0.95 : 0.25,
      segments: 24,
    });
  }

  // ---- 5. Staggered acetate shavings (real downward gravity) and cutting-room glints (buoyant rise) ----
  const share = (total: number, i: number): number =>
    Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);
  const gone = DURATION - 0.11;

  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const s0 = i / PIECES;
    const s1 = (i + 1) / PIECES;
    const at = BLADE_AT + bladeDur * s0 * 0.9;
    const emit = Math.max(0.025, (bladeDur / PIECES) * 0.85);
    return { from: cutPt(s0), to: cutPt(s1), at, emit };
  });

  if (shavings > 0) {
    const total = Math.max(1, Math.round(shavings));
    const sSize = pix ? [0.065, 0.1] as const : [0.075, 0.125] as const;
    pieces.forEach((p, i) => {
      const count = share(total, i);
      if (count <= 0) return;
      const maxLife = Math.max(0.18, Math.min(0.42, gone - p.at - p.emit));
      fx.sprites({
        name: 'shavings',
        space: 'ground',
        sprite: 'shard',
        at: p.at,
        emit: p.emit,
        count: count * n,
        life: [maxLife * 0.56, maxLife],
        depthOffset: (pt) => 0.16 + Math.sin(pt.u * Math.PI) * liftRand * (0.32 + 0.42 * pt.r[3]!),
        from: { shape: 'line', from: p.from, to: p.to },
        dir: 0.35,
        spread: 1.8,
        speed: calm ? [0.7, 1.4] : [1.3, 2.8],
        gravity: 6.8,
        drag: 1.6,
        size: sSize,
        aspect: pix ? [1, 1.3] : [1.3, 2.2],
        sizeOver: keys([0, 0.45], [0.16, 1], [0.75, 0.8], [1, 0]),
        alphaOver: pix ? undefined : fade(0.06, 0.25),
        spin: [-5, 5],
        color: own('shavings') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
        glow: soft ? 0.65 : 0.12,
      });
    });
  }

  if (glints > 0) {
    const total = Math.max(1, Math.round(glints));
    const gSize = pix ? [0.065, 0.1] as const : [0.075, 0.13] as const;
    pieces.forEach((p, i) => {
      const count = share(total, i);
      if (count <= 0) return;
      const at = p.at + 0.02;
      const maxLife = Math.max(0.18, Math.min(0.44, gone - at - p.emit));
      fx.sprites({
        name: 'glints',
        space: 'ground',
        sprite: 'flare',
        at,
        emit: p.emit,
        count: count * n,
        life: [maxLife * 0.56, maxLife],
        depthOffset: (pt) => 0.18 + pt.u * liftRand * (0.42 + 0.58 * pt.r[3]!),
        from: { shape: 'line', from: p.from, to: p.to },
        dir: Math.PI * 0.5,
        spread: 1.5,
        speed: calm ? [0.25, 0.7] : [0.45, 1.2],
        gravity: -1.4,
        drag: 1.3,
        size: gSize,
        sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0]),
        alphaOver: pix ? undefined : fade(0.08, 0.28),
        color: own('glints') ? ['primary', 'secondary'] : [hot('glints'), 'accent', 'primary'],
        glow: soft ? 0.9 : 0.18,
      });
    });
  }

  // ---- 6. Cutting-bench light, subtle metallic shear feel, and audio ----
  fx.light({
    name: 'light',
    at: 0,
    dur: activeDur,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.4], [cutStartU, 1.1 * k], [cutEndU, 1.8 * k], [0.95, 0], [1, 0]),
    radius: (stripLength + stripHeight) * 1.4,
  });

  if (!calm) {
    fx.feel({ at: BLADE_AT, shake: 0.09, zoom: 0.03 });
  }

  fx.sound('pop', { at: 0.04, volume: 0.4 });
  fx.sound('slash', { at: BLADE_AT, volume: 0.78, pitch: 1.25 });
  fx.sound('sparkle', { at: Math.min(cutEnd, DURATION - 0.18), volume: 0.45 });
}

export default defineEffect({
  id: 'screen.film-splice-join-tape',
  title: 'Film Splice Join Tape',
  category: 'screen',
  kind: 'trace',
  use: 'A metal bias-cut guide slot clamps across a 35mm film strip and a blade scores cleanly along the diagonal light line, splitting the emulsion and releasing a curling offcut. Place centred on the cut or transition point.',
  find: {
    en: ['film splice', 'splice cut', 'film strip', 'cinema edit', 'bias cut', 'tape splice', 'celluloid', 'reel cut', 'cutting bench'],
    zh: ['胶片剪接', '胶片拼接', '电影胶片', '斜切胶片', '剪辑台', '接片'],
  },
  events: ['attack.slash', 'ui.confirm', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  attack: 0.14,
  extent: 3.1,
  extentMax: 4.5,
  elemental: true,
  source: 'film-splice-join-tape/splice-bias-cut-guide-slot',
  params: {
    cutAngle: {
      default: 0.42,
      min: -0.78,
      max: 0.78,
      about: 'Diagonal bias angle of the metal guide slot and blade cut across the film strip, in radians; 0 is straight vertical.',
    },
    bladeSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How fast the blade drags along the guide slot: 0.55 is a careful slow score, 1.75 a crisp snap cut.',
    },
    stripLength: {
      default: 2.6,
      min: 1.6,
      max: 3.6,
      about: 'Half-length of the 35mm perforated film strip laid across the editing bench, in units.',
    },
    stripHeight: {
      default: 1.05,
      min: 0.65,
      max: 1.5,
      about: 'Half-height of the film strip and its sprocket borders, in units.',
    },
    slotWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Rail breadth and visual weight of the metal cutting guide clamped over the film.',
    },
    curlSize: {
      default: 1.0,
      min: 0,
      max: 1.7,
      about: 'Size of the glinting offcut curl that peels away from the diagonal cut; 0 for none.',
    },
    shavings: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Acetate shavings and micro-chips flicked off along the blade stroke; 0 for none.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Light glints and cutting-room dust motes rising off the scored seam; 0 for none.',
    },
  },
  variants: {
    biasSplice: {
      about: 'The classic clear-film bias splice: cool silver-cyan guide light, slate celluloid strip and crisp steel glint.',
      colors: ['#a8e6ff', '#5c6b78', '#e6f7ff', '#ffffff'],
      params: { cutAngle: 0.48, bladeSpeed: 1.0, curlSize: 1.15 },
    },
    sepiaReel: {
      about: 'An archival sepia reel cut: warm amber emulsion, deep bronze guide rails and a slow, steep diagonal trim.',
      colors: ['#ffbe55', '#7a4b24', '#ffe49e', '#fff8e0'],
      speed: 0.8,
      params: { cutAngle: -0.62, bladeSpeed: 0.68, curlSize: 1.5, glints: 20 },
    },
    straightCut: {
      about: 'A fast vertical butt-splice: straight 90-degree guillotine cut with crimson guide rails and no offcut curl.',
      colors: ['#ff4d5a', '#6b2030', '#ffb8bf', '#ffffff'],
      speed: 1.35,
      params: { cutAngle: 0, bladeSpeed: 1.65, curlSize: 0, shavings: 26 },
    },
    workprint: {
      about: 'An emerald workprint splice: a tall green leader strip with broad clamp rails and lively bench glints.',
      colors: ['#4ee896', '#24664a', '#c4ffe0', '#f4fff8'],
      params: { stripHeight: 1.38, slotWidth: 1.45, glints: 24, shavings: 8 },
    },
    microTrim: {
      about: 'A compact 16mm quick trim: narrow film strip and swift shallow bias stroke with light shavings.',
      scale: 0.76,
      speed: 1.25,
      params: { stripLength: 1.85, stripHeight: 0.72, cutAngle: 0.25, shavings: 6, glints: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
