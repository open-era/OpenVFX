// Flat floor splatter puddle and organic wet impact splash collar. Drawn in ground space.
import { defineShape } from '../core/define.ts';

/**
 * A flat ragged star-shaped liquid stain on the floor with directional streaks toward +x and a wet glossy highlight.
 * Uses unit-circle noise (cos/sin) so the polar boundary is 100% seamless with zero branch-cut jumps.
 * Dry/shrink via `dry` (0..1) on flat themes so the stain disappears cleanly without grey patches or checkerboards.
 */
export const liquidSplat = defineShape({
  name: 'liquid-splat',
  about: 'A flat ragged star-shaped liquid splatter on the floor with forward +x streaks and wet specular shine. Use with space: "ground".',
  params: {
    /** Opening expansion 0..1 as the blob flattens on impact. */
    open: 1,
    /** Number of ragged star lobes around the perimeter (5..12). */
    lobes: 8,
    /** How deep and ragged the splash fingers reach (0.25..1.8). */
    ragged: 1,
    /** Forward streak bias along +x (0..2). */
    forward: 1,
    /** Wet specular highlight strength (0 matte ink .. 1.8 glossy paint). */
    gloss: 1,
    /** Drying contraction 0..1: shrinks the stain solidly to nothing for clean flat-theme exits. */
    dry: 0,
    /** Soft halo bloom on glowing themes. */
    bloom: 0.7,
  },
  glsl: `float capDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float sPlay = fract(PLAY * 17.23 + 0.31);
  // Shift the puddle slightly toward -x inside the quad so forward +x streaks have generous room.
  vec2 p = uv + vec2(0.14 * clamp(p_forward, 0.0, 1.5), 0.0);
  float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  float ang = atan(p.y, p.x);

  float nL = clamp(floor(p_lobes + 0.5), 5.0, 12.0);
  float jitter = (vnoise(dir * 2.6 + sPlay * 7.3) - 0.5) * 1.55;
  float lobe = 0.5 + 0.5 * cos(ang * nL + sPlay * 6.2831853 + jitter);
  float tip = pow(lobe, 2.2) * (0.55 + 0.45 * vnoise(dir * 5.2 + sPlay * 13.7));
  float micro = (vnoise(dir * 7.5 + sPlay * 3.9) - 0.5) * 0.055 * p_ragged;

  // Main ragged star puddle radius (fingers soften gently as the stain dries so it never collapses into sharp needles).
  float dryMelt = 1.0 - 0.72 * p_dry;
  float baseR = (0.35 + 0.055 * vnoise(dir * 2.1 + sPlay * 5.1)) * (1.0 - 0.85 * p_dry);
  float fwdBias = pow(max(0.0, dir.x), 2.4) * 0.14 * min(p_forward, 2.0) * dryMelt;
  float edgeR = (baseR + (tip * 0.22 * p_ragged + micro) * dryMelt + fwdBias) * p_open;
  float d = r - edgeR;

  // Three chunky paint tongues shooting forward along +x with round surface-tension tips (wide enough to hold colour inside toon ink).
  float fwd = clamp(p_forward, 0.0, 2.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float aOff = (fi - 1.0) * 0.44 + (hash21(vec2(fi + 3.1, sPlay)) - 0.5) * 0.16;
    float sLen = (0.28 + 0.2 * hash21(vec2(fi + 7.7, sPlay))) * (0.42 + 0.58 * fwd) * p_open * dryMelt;
    vec2 tipPt = vec2(cos(aOff), sin(aOff)) * (baseR * p_open + sLen);
    vec2 rootPt = vec2(cos(aOff), sin(aOff)) * (baseR * 0.58 * p_open);
    float dStr = capDist(p, rootPt, tipPt, 0.105 * p_open * dryMelt, 0.062 * p_open * dryMelt);
    float dBead = length(p - tipPt) - (0.068 + 0.018 * hash21(vec2(fi + 11.3, sPlay))) * p_open * dryMelt;
    float dArm = min(dStr, dBead);
    d = min(d, mix(9.0, dArm, step(0.08, fwd) * step(0.05, dryMelt)));
  }

  // Ring of 6 plump satellite paint beads around the puddle tips (wide enough to stay coloured in toon/pixel).
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float aSat = (fi + 0.35 + (hash21(vec2(fi + 1.9, sPlay)) - 0.5) * 0.5) * 6.2831853 / 6.0 + sPlay * 6.2831853;
    float fPush = 1.0 + 0.32 * max(0.0, cos(aSat)) * fwd;
    float satR = (0.56 + 0.14 * hash21(vec2(fi + 6.3, sPlay))) * fPush * (0.86 + 0.14 * p_ragged) * p_open;
    vec2 satPos = vec2(cos(aSat), sin(aSat)) * satR;
    float beadSize = (0.052 + 0.024 * hash21(vec2(fi + 9.7, sPlay))) * p_open * max(0.0, 1.0 - p_dry * 1.15);
    float dSat = length(p - satPos) - beadSize;
    d = min(d, mix(9.0, dSat, step(0.006, beadSize)));
  }

  // Smooth solid drying contraction (shrinks cleanly to nothing in toon/pixel).
  float dryShift = p_dry * 0.16;
  d += dryShift;
  float edgeFade = 1.0 - smoothstep(0.92, 0.99, length(uv));
  float alive = smoothstep(0.01, 0.08, p_open) * (1.0 - smoothstep(0.92, 1.0, p_dry));

  float bodyA = fillw(d, max(0.18 * p_open, 0.04));
  float glowA = EDGE * p_bloom * 0.38 * halo(max(d, 0.0), 0.12) * edgeFade;

  // Wet shading: rich primary body, deeper secondary rim, crisp glossy crescent highlight in c1.
  float rimDepth = smoothstep(-0.16, -0.01, d);
  vec3 col = mix(c0, c2, 0.78 * rimDepth);

  float glossMask = (1.0 - smoothstep(-0.09, -0.04, d));
  float shine1 = (1.0 - smoothstep(0.04, 0.17, length((p - vec2(-0.11, 0.11) * p_open) * vec2(1.0, 1.55))));
  float shine2 = (1.0 - smoothstep(0.02, 0.1, length(p - vec2(0.14, -0.08) * p_open)));
  // A broad reflected band breaks up along the wet fingers and vanishes with matte ink.
  float band = smoothstep(-0.17, -0.06, d) * (1.0 - smoothstep(-0.06, -0.01, d)) * smoothstep(-0.35, 0.17, dir.y);
  float glossAmt = clamp(((shine1 * 0.9 + shine2 * 0.5) * glossMask + band * 0.72) * p_gloss, 0.0, 0.92);
  col = mix(col, c1, glossAmt);

  // Ease ink outline gently when almost dried away so closing leaves zero hairline dots.
  float inkAmt = 1.0 - smoothstep(0.58, 0.88, p_dry);
  col = mix(col, inked(col, d), inkAmt);

  float cover = max(bodyA, glowA) * edgeFade * alive;
  vec3 outRgb = mix(c0, col, clamp(bodyA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Brief organic wet splash wave snapping outward on impact.
 * Drawn without inked() and modulated with unit-circle noise so it reads as uneven liquid spray, not a crosshair.
 */
export const splatCollar = defineShape({
  name: 'splat-collar',
  about: 'A brief organic broken liquid splash wave snapping outward on impact. Use with space: "ground".',
  params: {
    radius: 0.6,
    width: 0.08,
    bloom: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float sPlay = fract(PLAY * 11.17 + 0.23);
  // Organic uneven splash gaps and wavy radius (no symmetric 4-way crosshair).
  float n1 = vnoise(dir * 3.1 + sPlay * 9.7);
  float n2 = vnoise(dir * 5.8 + sPlay * 4.3);
  float arc = smoothstep(0.32, 0.62, n1 * 0.72 + n2 * 0.28);
  float wav = (n2 - 0.5) * 0.12;
  float d = abs(r - (p_radius + wav));
  float w = max(p_width * (0.65 + 0.7 * n1), PIXEL * 1.1);
  float line = stroke(d, w) * arc;
  float glowA = EDGE * p_bloom * 0.45 * halo(max(d - w * 0.5, 0.0), w * 2.0 + 0.04) * arc;
  float on = smoothstep(0.002, 0.01, p_width);
  float a = max(line, glowA) * on * (1.0 - smoothstep(0.9, 0.99, r));
  vec3 col = mix(c0, c1, clamp(1.0 - d / max(w * 0.7, 0.001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
