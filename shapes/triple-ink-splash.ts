// Ragged trefoil ink stain for a floor impact: three flung ink fingers, satellite beads and a wet gloss.
import { defineShape } from '../core/define.ts';

/**
 * A flat trefoil ink splat lying on the floor. Three long fingers are set 120 degrees apart around a ragged
 * pool, with small satellite beads and a wet specular highlight. `dry` shrinks it to nothing in flat themes.
 */
export const inkSplat = defineShape({
  name: 'triple-ink-splat',
  about: 'A ragged trefoil ink stain on the floor with three flung fingers, satellite beads and a wet gloss. Use with space: "ground".',
  params: {
    /** Opening expansion 0..1 as the splash spreads out from the impact. */
    open: 1,
    /** Number of ragged star lobes around the pool (4..12, rounded). */
    lobes: 7,
    /** How far the ragged edge and the three fingers reach (0.3..1.8). */
    ragged: 1,
    /** Wet specular highlight strength (0 matte ink .. 1.6 glossy). */
    gloss: 1,
    /** Drying contraction 0..1: shrinks the stain solidly to nothing for clean flat-theme exits. */
    dry: 0,
    /** Soft halo bloom on glowing themes. */
    bloom: 0.6,
  },
  glsl: `float inkCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float sPlay = fract(PLAY * 17.31 + 0.11);
  vec2 p = uv;
  float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  float ang = atan(p.y, p.x);

  float nL = clamp(floor(p_lobes + 0.5), 4.0, 12.0);
  float jitter = (vnoise(dir * 2.7 + sPlay * 8.3) - 0.5) * 1.5;
  float lobe = 0.5 + 0.5 * cos(ang * nL + sPlay * 6.2831853 + jitter);
  float star = pow(lobe, 2.3) * (0.55 + 0.45 * vnoise(dir * 5.4 + sPlay * 12.1));
  // Three dominant tongues 120 degrees apart: the triple-hit motif.
  float trio = pow(0.5 + 0.5 * cos(ang * 3.0 + sPlay * 6.2831853 + jitter * 0.4), 5.0);

  float dryK = 1.0 - 0.86 * p_dry;
  float baseR = (0.26 + 0.04 * vnoise(dir * 2.1 + sPlay * 4.3)) * dryK;
  float edgeR = (baseR + (star * 0.11 * p_ragged + trio * 0.20 * p_ragged) * dryK) * p_open;
  float d = r - edgeR;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float aF = sPlay * 6.2831853 + fi * 2.0943951 + (hash21(vec2(fi + 2.7, sPlay)) - 0.5) * 0.45;
    vec2 dd = vec2(cos(aF), sin(aF));
    float reach = (0.20 + 0.11 * hash21(vec2(fi + 5.3, sPlay))) * (0.55 + 0.45 * p_ragged) * p_open * dryK;
    vec2 rootPt = dd * (baseR * 0.55 * p_open);
    vec2 tipPt = dd * (baseR * p_open + reach);
    float dSt = inkCap(p, rootPt, tipPt, 0.100 * p_open * dryK, 0.050 * p_open * dryK);
    vec2 beadPt = dd * (baseR * p_open + reach * 1.10 + 0.03 * p_open);
    float dBead = length(p - beadPt) - (0.034 + 0.018 * hash21(vec2(fi + 8.3, sPlay))) * p_open * dryK;
    d = min(d, min(dSt, dBead));
  }

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float aS = (fi + 0.3 + (hash21(vec2(fi + 1.3, sPlay)) - 0.5) * 0.5) * 1.0471976 + sPlay * 3.7;
    float rr = (0.55 + 0.14 * hash21(vec2(fi + 6.9, sPlay))) * (0.82 + 0.18 * p_ragged) * p_open * dryK;
    vec2 sp = vec2(cos(aS), sin(aS)) * rr;
    float bs = (0.028 + 0.016 * hash21(vec2(fi + 9.1, sPlay))) * p_open * max(0.0, 1.0 - p_dry * 1.25);
    d = min(d, mix(9.0, length(p - sp) - bs, step(0.004, bs)));
  }

  d += p_dry * 0.17;
  float edgeFade = 1.0 - smoothstep(0.92, 0.995, length(uv));
  float alive = smoothstep(0.01, 0.07, p_open) * (1.0 - smoothstep(0.92, 1.0, p_dry));

  float bodyA = fillw(d, max(0.16 * p_open, 0.035));
  float glowA = EDGE * p_bloom * 0.34 * halo(max(d, 0.0), 0.11) * edgeFade;

  float rim = smoothstep(-0.15, -0.01, d);
  vec3 col = mix(c0, c2, 0.82 * rim);
  float glossMask = (1.0 - smoothstep(-0.085, -0.035, d));
  float sh1 = (1.0 - smoothstep(0.03, 0.16, length((p - vec2(-0.10, 0.10) * p_open) * vec2(1.0, 1.55))));
  float sh2 = (1.0 - smoothstep(0.02, 0.09, length(p - vec2(0.13, -0.07) * p_open)));
  float band = smoothstep(-0.16, -0.06, d) * (1.0 - smoothstep(-0.06, -0.01, d)) * smoothstep(-0.4, 0.15, dir.y);
  float g = clamp(((sh1 * 0.95 + sh2 * 0.5) * glossMask + band * 0.65) * p_gloss, 0.0, 0.9);
  col = mix(col, c1, g);

  float inkAmt = 1.0 - smoothstep(0.55, 0.88, p_dry);
  col = mix(col, inked(col, d), inkAmt);

  float cover = max(bodyA, glowA) * edgeFade * alive;
  vec3 outRgb = mix(c0, col, clamp(bodyA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
