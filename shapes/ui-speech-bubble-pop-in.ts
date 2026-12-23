// Shapes for ui.speech-bubble-pop-in: a plump, wobbly marshmallow speech bubble with a curved pointer tail,
// and three sequentially popping round typing dots inside it.
import { defineShape } from '../core/define.ts';

/** Extruded solid outline: a flat [right, up] outline pushed to a depth, with an optional bevel. */
type Solid = { kind: 'extrude'; outline: [number, number][]; depth: number; bevel?: number };

/** UV-space layout of the marshmallow cushion and its curved tail, shared by the shader and the solid mesh. */
interface BubbleLayout {
  baseQuadW: number;
  baseQuadH: number;
  hw: number;
  hh: number;
  cornerR: number;
  bodyY: number;
  tailBase: readonly [number, number];
  tailTip: readonly [number, number];
  tailRadius: (t: number) => number;
}

function layoutOf(S: number, W: number, tail: number): BubbleLayout {
  const baseQuadW = S * (0.88 + 0.36 * W);
  const baseQuadH = S * (1.06 + 0.1 * tail);
  const hw = Math.min(0.72, Math.max(0.28, 0.44 + 0.18 * W));
  const hh = 0.5;
  const bodyY = 0.12;
  const tl = Math.min(0.48, Math.max(0.08, 0.15 + 0.17 * tail));
  const r0 = 0.145 * Math.min(hw, hh) * 2.0;
  return {
    baseQuadW, baseQuadH, hw, hh, cornerR: Math.min(hw, hh) * 0.78, bodyY,
    tailBase: [-hw * 0.34, bodyY - hh * 0.58],
    tailTip: [-hw * 0.56 - tl * 0.32, bodyY - hh - tl * 0.88],
    tailRadius: (t) => r0 + (0.022 - r0) * Math.pow(t, 0.85),
  };
}

/** Rounded cushion outline in local effect units (right, up), matching the shader's rounded rectangle. */
function cushionOutline(L: BubbleLayout): [number, number][] {
  const { baseQuadW, baseQuadH, hw, hh, cornerR, bodyY } = L;
  const hx = hw - cornerR;
  const hy = hh - cornerR;
  const pts: [number, number][] = [];
  const seg = 2;
  for (let c = 0; c < 4; c += 1) {
    const cx = c === 0 || c === 3 ? hx : -hx;
    const cy = c === 0 || c === 1 ? hy : -hy;
    const a0 = (c * Math.PI) / 2;
    for (let j = 0; j <= seg; j += 1) {
      const a = a0 + (j / seg) * (Math.PI / 2);
      const ux = cx + Math.cos(a) * cornerR;
      const uy = bodyY + cy + Math.sin(a) * cornerR;
      pts.push([ux * baseQuadW, uy * baseQuadH]);
    }
  }
  return pts;
}

/** Curved tapered tail outline in local effect units, following the shader's curved capsule. */
function tailOutline(L: BubbleLayout): [number, number][] {
  const { baseQuadW, baseQuadH, tailBase, tailTip, tailRadius } = L;
  const dx = tailTip[0] - tailBase[0];
  const dy = tailTip[1] - tailBase[1];
  const steps = 8;
  const uv: [number, number][] = [];
  const point = (t: number): [number, number] => {
    const w = t * Math.PI;
    return [tailBase[0] + dx * t - 0.048 * Math.sin(w), tailBase[1] + dy * t];
  };
  const side = (t: number, sign: number): [number, number] => {
    const w = t * Math.PI;
    const tx = dx - 0.048 * Math.PI * Math.cos(w);
    const ty = dy;
    const len = Math.hypot(tx, ty) || 1;
    const [px, py] = point(t);
    const r = tailRadius(t);
    return [px + (sign * -ty * r) / len, py + (sign * tx * r) / len];
  };
  for (let i = 0; i <= steps; i += 1) uv.push(side(i / steps, 1));
  const w1 = Math.PI;
  const tx = dx - 0.048 * Math.PI * Math.cos(w1);
  const ty = dy;
  const len = Math.hypot(tx, ty) || 1;
  const at = Math.atan2(ty, tx);
  const [px, py] = point(1);
  const r1 = tailRadius(1);
  for (let j = 1; j < 4; j += 1) {
    const a = at + Math.PI / 2 - (j * Math.PI) / 4;
    uv.push([px + Math.cos(a) * r1, py + Math.sin(a) * r1]);
  }
  for (let i = steps; i >= 0; i -= 1) uv.push(side(i / steps, -1));
  return uv.map(([x, y]) => [x * baseQuadW, y * baseQuadH]);
}

/** Solid cushion and curved tail for the 3D marshmallow bubble, in local effect units before `size` scales them. */
export function speechBubbleSolids(S: number, W: number, tail: number): { body: Solid; tail: Solid; depth: number; tailDepth: number } {
  const L = layoutOf(S, W, tail);
  const depth = 0.5 * S;
  const tailDepth = 0.31 * S;
  return {
    depth, tailDepth,
    body: { kind: 'extrude', outline: cushionOutline(L), depth, bevel: 0.15 * S },
    tail: { kind: 'extrude', outline: tailOutline(L), depth: tailDepth },
  };
}

/**
 * A plump marshmallow speech bubble cushion smoothly joined to a curved lower-left speech tail.
 * During inflation its outer edge wobbles softly like an air-filled marshmallow, then settles plump and still.
 * Uses c0 (primary) for the main cushion, c1 (core) for the top-left glossy highlight & rim accent, and c2 (secondary)
 * for the pillowy lower cushion bevel and depth.
 */
export const speechBubble = defineShape({
  name: 'speech-bubble',
  about:
    'A plump marshmallow speech bubble with a curved pointer tail, soft inflation edge wobble, pillow bevel and top-left gloss.',
  params: {
    /** Half-width of the rounded bubble cushion in quad uv units (0.35..0.74). */
    halfW: 0.64,
    /** Half-height of the rounded bubble cushion in quad uv units (0.34..0.60). */
    halfH: 0.50,
    /** Organic marshmallow perimeter wobble amplitude in uv units (decays to 0 as it settles). */
    wobble: 0.045,
    /** Angular speed of the edge wobble waves over the layer duration. */
    wobbleFreq: 3.0,
    /** Tail reach below the lower-left edge (0.12..0.46). */
    tail: 0.28,
    /** Constant per-play phase offset 0..1 from fx.rand. */
    phase: 0,
    /** 1 for flat themes (fx.look.solid > 0), 0 for soft-light themes. */
    solid: 0,
    /** Strength of the top-left specular bean (1 on dark/flat, lower on light soft backdrops where core is dark). */
    gloss: 1,
  },
  glsl: `float sminBubble(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdSegmentBubble(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  vec2 bodyPos = vec2(0.0, 0.12);
  vec2 q = uv - bodyPos;

  float hw = clamp(p_halfW, 0.28, 0.76);
  float hh = clamp(p_halfH, 0.26, 0.60);
  float cornerR = min(hw, hh) * 0.78;

  // Soft low-frequency marshmallow wobble while inflating.
  float ang = atan(q.y, q.x);
  float wt = U * p_wobbleFreq * tau + p_phase * tau;
  float ripple = sin(ang * 4.0 + wt) * 0.62 + cos(ang * 2.0 - wt * 1.2) * 0.38;
  float wob = p_wobble * ripple;

  vec2 b = max(vec2(hw - cornerR, hh - cornerR), vec2(0.01));
  vec2 e = abs(q) - b;
  float dBody = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - cornerR + wob;

  // Clean curved teardrop speech tail tucked under the lower-left edge pointing down-left toward the speaker.
  float tl = clamp(p_tail, 0.08, 0.48);
  vec2 tBase = bodyPos + vec2(-hw * 0.34, -hh * 0.58);
  vec2 tTip = bodyPos + vec2(-hw * 0.56 - tl * 0.32, -hh - tl * 0.88);
  vec2 tDir = tTip - tBase;
  float tLen2 = max(dot(tDir, tDir), 0.0001);
  float tProj = clamp(dot(uv - tBase, tDir) / tLen2, 0.0, 1.0);
  vec2 curveOff = vec2(0.048 * sin(tProj * 3.1415926), 0.0);
  float tailRad = mix(0.145 * min(hw, hh) * 2.0, 0.022, pow(tProj, 0.85));
  float dTail = sdSegmentBubble(uv + curveOff, tBase, tTip) - tailRad;

  float d = sminBubble(dBody, dTail, 0.095);

  vec2 nq = q / max(vec2(hw, hh), vec2(0.01));
  float shadowBand = (1.0 - smoothstep(-0.76, 0.05, nq.y - 0.14 * nq.x * nq.x));
  vec2 gq = (q - vec2(-hw * 0.38, hh * 0.46)) * rot2(-0.34);
  float dGloss = length(vec2(gq.x / max(hw * 0.24, 0.02), gq.y / max(hh * 0.12, 0.02))) - 1.0;
  float dRim = abs(d + 0.032) - 0.026;

  if (p_solid > 0.5) {
    float cov = fillw(d, 0.42);
    if (cov < 0.002) return vec4(0.0);
    float isShadow = step(0.46, shadowBand);
    float isGloss = fillw(dGloss * 0.12, 0.18) * p_gloss;
    vec3 col = mix(c0, c2, isShadow * 0.86);
    col = mix(col, c1, isGloss * 0.92);
    return vec4(inked(col, d), cov);
  }

  float bodyCov = fillw(d, 0.30);
  float quadGuard = (1.0 - smoothstep(0.88, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.99, abs(uv.y)));
  float outerHalo = EDGE * 0.32 * halo(max(d, 0.0), 0.15) * quadGuard;
  float rimGlow = max(fillw(dRim, 0.18), EDGE * 0.5 * halo(max(dRim, 0.0), 0.065)) * step(d, 0.04);
  float glossCov = fillw(dGloss * 0.12, 0.22) * step(d, 0.0) * p_gloss;

  float alpha = clamp(max(bodyCov * 0.92, outerHalo), 0.0, 1.0);
  vec3 cushion = mix(c0, c2, smoothstep(0.14, 0.9, shadowBand) * 0.84);
  cushion = mix(cushion, c1, clamp(glossCov * 0.88 + rimGlow * 0.36, 0.0, 1.0));
  vec3 haloCol = mix(c0, c2, 0.45);
  vec3 col = mix(haloCol, cushion, clamp(bodyCov / max(alpha, 0.001), 0.0, 1.0));
  return vec4(col, alpha);
}`,
});

/**
 * Three bold, perfectly round speech typing dots that pop in left-to-right and hop inside the bubble.
 * Aspect-corrected with ASPECT so dots stay crisp circles at any bubble width.
 * Painted with c0 (accent), c1 (core specular glint), and c2 (secondary lower rim shade).
 */
export const speechDots = defineShape({
  name: 'speech-dots',
  about: 'Three round animated speech-bubble typing dots with individual pop scales and cheerful hop offsets.',
  params: {
    /** Horizontal spacing between adjacent dots in aspect-corrected height units. */
    spacing: 0.72,
    /** Base dot radius in quad half-height units. */
    radius: 0.20,
    /** Scale of left, middle, and right dots (0..1.4). */
    d0: 1,
    d1: 1,
    d2: 1,
    /** Vertical hop offset of left, middle, and right dots in uv units. */
    h0: 0,
    h1: 0,
    h2: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
    /** Specular glint strength (1 on dark/flat, 0.15 on light soft backdrops where core is dark). */
    gloss: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.25);
  vec2 q = vec2(uv.x * asp, uv.y);
  float rBase = max(p_radius, 0.85 * PIXEL);
  float sp = p_spacing;

  float d = 10.0;
  vec2 localP = vec2(0.0);
  float chosenR = rBase;

  if (p_d0 > 0.02) {
    float r0 = rBase * p_d0;
    vec2 p0 = q - vec2(-sp, p_h0);
    float dist0 = length(p0) - r0;
    if (dist0 < d) { d = dist0; localP = p0; chosenR = r0; }
  }
  if (p_d1 > 0.02) {
    float r1 = rBase * p_d1;
    vec2 p1 = q - vec2(0.0, p_h1);
    float dist1 = length(p1) - r1;
    if (dist1 < d) { d = dist1; localP = p1; chosenR = r1; }
  }
  if (p_d2 > 0.02) {
    float r2 = rBase * p_d2;
    vec2 p2 = q - vec2(sp, p_h2);
    float dist2 = length(p2) - r2;
    if (dist2 < d) { d = dist2; localP = p2; chosenR = r2; }
  }

  if (d > 0.5) return vec4(0.0);

  vec2 n = localP / max(chosenR, 0.01);
  float glint = fillw(length(n - vec2(-0.30, 0.30)) - 0.28, 0.24) * p_gloss;
  float shade = (1.0 - smoothstep(-0.75, 0.15, n.y));

  if (p_solid > 0.5) {
    float cov = fillw(d, 0.22);
    if (cov < 0.002) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.62, shade) * 0.35);
    col = mix(col, c1, glint * 0.82);
    float inkD = d * max(1.0, 0.11 / max(chosenR, 0.02));
    return vec4(inked(col, inkD), cov);
  }

  float cov = fillw(d, 0.20);
  float glowA = EDGE * 0.42 * halo(max(d, 0.0), chosenR * 0.85);
  float alpha = clamp(max(cov, glowA), 0.0, 1.0);
  vec3 col = mix(c0, c2, shade * 0.28);
  col = mix(col, c1, clamp(glint * 0.72 + cov * 0.12 * p_gloss, 0.0, 1.0));
  return vec4(col, alpha);
}`,
});
