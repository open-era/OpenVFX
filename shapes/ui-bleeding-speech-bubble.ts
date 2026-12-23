// Shapes and solid outliners for ui.bleeding-speech-bubble: one clean speech balloon whose paint outline
// bleeds outward in ragged wet fingers, hangs in drips, runs down the front face and pools on the floor below.
import { defineShape } from '../core/define.ts';

/** Extruded solid outline: a flat [right, up] outline pushed to a depth, with an optional bevel. */
type Solid = { kind: 'extrude'; outline: [number, number][]; depth: number; bevel?: number };

/** Square quad half-size in effect units per unit of bubble scale; uv -1..1 spans it, so uv is isotropic. */
export const BALLOON_QUAD = 1.25;

/** Balloon layout in shape uv (-1..1), shared by the shaders and the 3D solids. */
export const BALLOON = {
  hw: 0.6,
  hh: 0.42,
  cr: 0.34,
  y: 0.06,
} as const;

const UNIT = BALLOON_QUAD;

function tailLayout(tail: number): { base: [number, number]; tip: [number, number] } {
  return {
    base: [-BALLOON.hw * 0.3, -BALLOON.hh * 0.62],
    tip: [-BALLOON.hw * 0.62 - tail * 0.28, -BALLOON.hh - tail * 0.9],
  };
}

function tailRadius(t: number): number {
  const r0 = 0.145 * Math.min(BALLOON.hw, BALLOON.hh) * 2;
  return r0 + (0.022 - r0) * Math.pow(t, 0.85);
}

/** Rounded cushion outline in local solid units (right, up), centred on the body. */
function cushionOutline(): [number, number][] {
  const hw = BALLOON.hw * UNIT;
  const hh = BALLOON.hh * UNIT;
  const r = BALLOON.cr * UNIT;
  const hx = hw - r;
  const hy = hh - r;
  const seg = 4;
  const pts: [number, number][] = [];
  for (const [cx, cy, a0] of [[hx, -hy, -Math.PI / 2], [hx, hy, 0], [-hx, hy, Math.PI / 2], [-hx, -hy, Math.PI]] as const) {
    for (let j = 0; j <= seg; j += 1) {
      const a = a0 + (j / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Curved tapered tail outline in local solid units, following the shader's curved capsule. */
function tailOutline(tail: number): [number, number][] {
  const { base, tip } = tailLayout(tail);
  const dx = tip[0] - base[0];
  const dy = tip[1] - base[1];
  const steps = 9;
  const point = (t: number): [number, number] => [base[0] + dx * t - 0.045 * Math.sin(t * Math.PI), base[1] + dy * t];
  const side = (t: number, sign: number): [number, number] => {
    const w = t * Math.PI;
    const tx = dx - 0.045 * Math.PI * Math.cos(w);
    const ty = dy;
    const len = Math.hypot(tx, ty) || 1;
    const [px, py] = point(t);
    const r = tailRadius(t);
    return [px + (sign * -ty * r) / len, py + (sign * tx * r) / len];
  };
  const uv: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) uv.push(side(i / steps, 1));
  const tx = dx - 0.045 * Math.PI * Math.cos(Math.PI);
  const ty = dy;
  const len = Math.hypot(tx, ty) || 1;
  const ang = Math.atan2(ty, tx);
  const [px, py] = point(1);
  const r1 = tailRadius(1);
  for (let j = 1; j < 4; j += 1) {
    const a = ang + Math.PI / 2 - (j * Math.PI) / 4;
    uv.push([px + Math.cos(a) * r1, py + Math.sin(a) * r1]);
  }
  for (let i = steps; i >= 0; i -= 1) uv.push(side(i / steps, -1));
  return uv.map(([x, y]) => [x * UNIT, y * UNIT]);
}

/** Solid 3D cushion and curved tail, in unit-size effect units before `size` scales them. */
export function balloonSolids(tail: number): { body: Solid; tail: Solid; depth: number; tailDepth: number } {
  return {
    depth: 0.42,
    tailDepth: 0.3,
    body: { kind: 'extrude', outline: cushionOutline(), depth: 0.42, bevel: 0.1 },
    tail: { kind: 'extrude', outline: tailOutline(tail), depth: 0.3 },
  };
}

/** Shared signed distance of the balloon silhouette (rounded cushion smoothly joined to the curved tail) in uv. */
const BALLOON_SDF = `
float sdSegB(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}
float sminB(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float balloonSdf(vec2 uv) {
  vec2 bodyPos = vec2(0.0, 0.06);
  vec2 q = uv - bodyPos;
  float hw = 0.60, hh = 0.42, cr = 0.34;
  vec2 b = max(vec2(hw - cr, hh - cr), vec2(0.01));
  vec2 e = abs(q) - b;
  float dBody = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - cr;
  float tl = p_tail;
  vec2 tBase = bodyPos + vec2(-hw * 0.30, -hh * 0.62);
  vec2 tTip = bodyPos + vec2(-hw * 0.62 - tl * 0.28, -hh - tl * 0.90);
  vec2 tDir = tTip - tBase;
  float tLen2 = max(dot(tDir, tDir), 0.0001);
  float tProj = clamp(dot(uv - tBase, tDir) / tLen2, 0.0, 1.0);
  float r0 = 0.145 * min(hw, hh) * 2.0;
  float tRad = mix(r0, 0.022, pow(tProj, 0.85));
  float dTail = sdSegB(uv + vec2(0.045 * sin(tProj * 3.1415926), 0.0), tBase, tTip) - tRad;
  return sminB(dBody, dTail, 0.095);
}
`;

/**
 * The clean inner face of the speech balloon, under the bleeding paint. c0 the clean surface and gloss bean,
 * c1 a soft lower shade.
 */
export const cleanBalloon = defineShape({
  name: 'clean-balloon',
  about: 'A clean, glossy speech balloon face: a rounded cushion smoothly joined to its curved tail, with a soft lower shade and a top-left gloss bean.',
  params: {
    /** Tail length in uv units (0.08..0.36). */
    tail: 0.22,
    /** 1 for flat themes (hard fill with ink), 0 for soft ones. */
    solid: 0,
    /** Gloss bean strength. */
    gloss: 1,
  },
  glsl: `${BALLOON_SDF}
vec4 shape(vec2 uv) {
  float d = balloonSdf(uv);
  float cov = fillw(d, 0.3);
  if (cov < 0.002) return vec4(0.0);
  vec2 bodyPos = vec2(0.0, 0.06);
  vec2 q = uv - bodyPos;
  float hw = 0.60, hh = 0.42;
  vec2 nq = q / vec2(hw, hh);
  float shade = (1.0 - smoothstep(-0.78, 0.22, nq.y - 0.16 * nq.x * nq.x));
  vec2 gq = (q - vec2(-hw * 0.36, hh * 0.46)) * rot2(-0.36);
  float dGloss = length(vec2(gq.x / max(hw * 0.26, 0.02), gq.y / max(hh * 0.11, 0.02))) - 1.0;
  float glossCov = fillw(dGloss * 0.16, 0.22) * p_gloss;
  vec3 col = mix(c0, c1, 0.18 + shade * 0.44);
  col = mix(col, c0, glossCov * 0.9);
  if (p_solid > 0.5) {
    return vec4(inked(col, d), cov);
  }
  float glowA = EDGE * 0.1 * halo(max(d, 0.0), 0.14);
  float alpha = clamp(max(cov, glowA), 0.0, 1.0);
  return vec4(mix(c0, col, clamp(cov / max(alpha, 0.001), 0.0, 1.0)), alpha);
}`,
});

/**
 * The bleeding paint outline of the balloon: a thick wet band around the silhouette that seeps outward in ragged
 * fingers, hangs in tapered drips from the lower edge and the tail tip, and leaves the inner face clear.
 * c0 main wet paint, c1 deeper paint shade, c2 fresh wet bleed edge and sheen.
 */
export const bleedingPaint = defineShape({
  name: 'bleeding-paint',
  about: 'A thick wet paint outline around a speech balloon that bleeds outward in ragged fingers and hangs in tapered drips, with a clear middle.',
  params: {
    /** Tail length in uv units, matching the clean face. */
    tail: 0.22,
    /** Outer bleed reach in uv units before raggedness (0..0.4). */
    bleed: 0.12,
    /** Inner wall of the paint band in uv units (0..0.14). */
    inner: 0.07,
    /** Longest hanging drip in uv units (0..0.5). */
    drip: 0.27,
    /** Ragged finger strength (0..2). */
    rough: 1,
    /** Per-play seed 0..1 shifting the fingers and drip positions. */
    phase: 0,
    /** 1 for flat themes, 0 for soft ones. */
    solid: 0,
  },
  glsl: `${BALLOON_SDF}
vec4 shape(vec2 uv) {
  vec2 bodyPos = vec2(0.0, 0.06);
  vec2 q = uv - bodyPos;
  float hw = 0.60, hh = 0.42, cr = 0.34;
  float d = balloonSdf(uv);
  if (d > 0.62) return vec4(0.0);

  // Ragged bleed amount around the perimeter, continuous in angle and seeded per play.
  vec2 dir = q / max(length(q), 0.001);
  float n1 = vnoise(dir * 2.3 + vec2(p_phase * 9.7, 2.1));
  float n2 = vnoise(dir * 5.2 + vec2(4.3, p_phase * 15.3));
  float n3 = vnoise(dir * 9.1 + vec2(p_phase * 21.1, 7.7));
  float rag = clamp(0.5 * n1 + 0.34 * n2 + 0.16 * n3, 0.0, 1.0);
  float fingers = pow(rag, 1.55);
  float bottomBias = (1.0 - smoothstep(-0.80, 0.25, q.y / hh));
  float outer = p_bleed * (0.20 + 0.95 * fingers * p_rough + 0.38 * bottomBias);
  float inner = max(p_inner, 0.004);
  float dBand = abs(d - 0.5 * (outer - inner)) - 0.5 * (outer + inner);

  // Tapered drips hanging from the lower outline, placed by the play seed.
  float dDrip = 1.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float hx = hash21(vec2(fi * 2.7 + 1.0, p_phase * 11.3 + 0.7));
    float hl = hash21(vec2(fi * 1.3 + 4.0, p_phase * 7.1 + 2.0));
    float xr = -hw * 0.72 + hx * hw * 1.44;
    float bx = abs(xr);
    float straight = hw - cr;
    float dropY = (bx <= straight) ? hh : (hh - cr + sqrt(max(cr * cr - (bx - straight) * (bx - straight), 0.0)));
    float yTop = -dropY + 0.07;
    float yBot = -dropY - p_drip * (0.30 + 0.70 * hl);
    float rad = (0.052 + 0.026 * hx) * (0.55 + 0.45 * min(p_drip / 0.25, 1.0));
    float t = clamp((yTop - q.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
    float rr = rad * (0.52 + 0.68 * t * t);
    float dd = length(vec2(q.x - xr, q.y - clamp(q.y, yBot, yTop))) - rr;
    dDrip = min(dDrip, dd);
  }
  // One shorter drip off the tail tip.
  float tlx = -hw * 0.62 - p_tail * 0.28 - 0.02;
  float tly = -hh - p_tail * 0.90;
  {
    float yTop = tly + 0.05;
    float yBot = tly - p_drip * 0.55;
    float t = clamp((yTop - q.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
    float rr = 0.056 * (0.52 + 0.68 * t * t);
    float dd = length(vec2(q.x - tlx, q.y - clamp(q.y, yBot, yTop))) - rr;
    dDrip = min(dDrip, dd);
  }

  float dPaint = min(dBand, dDrip);
  float cov = fillw(dPaint, 0.16);
  if (cov < 0.002) return vec4(0.0);

  // Wet paint shading: deeper shade hugs the clean face, primary body, accent on the fresh outer bleed.
  float inT = clamp((d + inner) / max(inner + outer, 0.001), 0.0, 1.0);
  vec3 paint = mix(c1, c0, smoothstep(0.12, 0.92, inT) * 0.88);
  float fresh = smoothstep(0.0, max(outer * 0.82, 0.05), d);
  paint = mix(paint, c2, fresh * 0.82);
  float sheen = smoothstep(0.30, 0.82, (-q.x * 0.5 + q.y * 0.85) / hh)
    * exp(-pow(abs((d + inner * 0.45) / max(inner * 0.36, 0.02)), 2.0));
  paint = mix(paint, c2, clamp(sheen * 0.55, 0.0, 1.0));

  // Hanging drips read as a deep body with a brighter leading bead.
  if (dDrip < dBand) {
    float bead = smoothstep(-0.10, 0.05, -dDrip);
    paint = mix(c1, c0, 0.55 + 0.45 * bead);
    paint = mix(paint, c2, 0.22 * bead);
  }

  if (p_solid > 0.5) {
    return vec4(inked(paint, dPaint), cov);
  }
  float glowA = EDGE * 0.18 * halo(max(dPaint, 0.0), 0.09);
  float alpha = clamp(max(cov, glowA), 0.0, 1.0);
  return vec4(mix(c0 * 0.7 + c2 * 0.3, paint, clamp(cov / max(alpha, 0.001), 0.0, 1.0)), alpha);
}`,
});

/**
 * A glossy wet paint splat pooled on the floor: a ragged puddle with a couple of satellite blobs, scattered dots
 * and a wet sheen. c0 outer meniscus, c1 deeper shade, c2 fresh paint body.
 */
export const paintPool = defineShape({
  name: 'paint-pool',
  about: 'A ragged glossy paint splat pooled on the floor with satellite blobs, scattered dots and a wet sheen, expanding with its grow input.',
  params: {
    /** Pool fill 0..1: 0 empty, 1 full splat. */
    grow: 1,
    /** Per-play seed 0..1 shifting the blob outline and satellites. */
    phase: 0,
    /** 1 for flat themes, 0 for soft ones. */
    solid: 0,
    /** Sheen strength. */
    gloss: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  float r = length(uv);
  vec2 dir = uv / max(r, 0.001);

  // Main ragged puddle.
  float rn = 0.56 + 0.24 * vnoise(dir * 2.1 + vec2(p_phase * 13.0, 1.2))
    + 0.12 * vnoise(dir * 4.7 + vec2(3.3, p_phase * 7.0));
  float dPool = r - rn * g;

  // Satellite blobs flung out as the pool spreads.
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float a = p_phase * 6.2831 + fi * 2.4 + 0.8;
    float dist = 0.72 + 0.16 * hash21(vec2(fi + 3.0, p_phase * 9.1));
    float br = 0.13 + 0.06 * hash21(vec2(fi + 7.0, p_phase * 5.3));
    vec2 c = vec2(cos(a), sin(a)) * dist;
    float k = clamp((g - 0.35) / 0.55, 0.0, 1.0);
    float dd = length(uv - c) - br * k;
    dPool = min(dPool, mix(1.0, dd, step(0.02, k)));
  }
  // Small flung dots.
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float a = p_phase * 12.4 + fi * 1.7 + 0.3;
    float dist = 0.86 + 0.22 * hash21(vec2(fi + 11.0, p_phase * 8.3));
    float br = 0.035 + 0.03 * hash21(vec2(fi + 17.0, p_phase * 4.7));
    float k = clamp((g - 0.50) / 0.45, 0.0, 1.0);
    vec2 c = vec2(cos(a), sin(a)) * dist;
    float dd = length(uv - c) - br * k;
    dPool = min(dPool, mix(1.0, dd, step(0.02, k)));
  }
  float cov = fillw(dPool, 0.22);
  if (cov < 0.002) return vec4(0.0);

  // Fresh accent body inside, primary meniscus at the rim, deeper shade toward the far side.
  vec3 col = mix(c0, c2, (1.0 - smoothstep(-0.32, -0.01, dPool)));
  col = mix(col, c1, (1.0 - smoothstep(-0.75, 0.15, uv.y)) * 0.5);
  vec2 gq = (uv - vec2(-0.22, 0.16)) * rot2(-0.3);
  float sheen = fillw(length(vec2(gq.x / 0.26, gq.y / 0.09)) - 1.0, 0.3) * p_gloss;
  float sheen2 = fillw(length(vec2((uv.x - 0.18) / 0.10, (uv.y - 0.06) / 0.045)) - 1.0, 0.3) * p_gloss;
  col = mix(col, c0, clamp((sheen + sheen2 * 0.7) * 0.65, 0.0, 1.0));
  if (p_solid > 0.5) {
    return vec4(inked(col, dPool), cov);
  }
  float glowA = EDGE * 0.14 * halo(max(dPool, 0.0), 0.1);
  float alpha = clamp(max(cov, glowA), 0.0, 1.0);
  return vec4(mix(c2 * 0.75 + c1 * 0.25, col, clamp(cov / max(alpha, 0.001), 0.0, 1.0)), alpha);
}`,
});
