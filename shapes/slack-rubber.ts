import { defineShape } from '../core/define.ts';

// A slack rubber sheet pinned at its four corners. Without tension the edges sag inward, and a front of fine
// creases spreads across the skin from one corner. All four passes share the same bending edges and wrinkle field, so
// the body, the shadowed grooves, the bright ridges and the glints always sit on the same surface.
export const slackRubber = defineShape({
  name: 'slack-rubber',
  about: 'A loose rubber sheet with a spreading web of fine creases, shaded ridges, grooves and glossy glints.',
  params: {
    pass: 0, grow: 0, folds: 5, crinkles: 7, depth: 0.7, slack: 0.22, sheen: 0.65, bend: 0.5,
    tilt: 0, salt: 0, sweep: 0.2, phase: 0,
  },
  glsl: `vec4 slackField(vec2 q) {
  // The crease front sweeps diagonally from the lower-left corner as p_grow runs 0 to 1.
  vec2 qq = vec2(q.x / 0.74, q.y / 0.62);
  float f = clamp((p_grow * 1.36 - (0.30 + 0.40 * qq.x + 0.18 * qq.y)) / 0.42, 0.0, 1.0);
  float front = f * f * (3.0 - 2.0 * f);
  float wob = vnoise(vec2(qq.x * 1.6 + p_salt, qq.y * 1.8 - p_salt * 0.6)) - 0.5;
  float wob2 = vnoise(vec2(qq.x * 2.9 - p_salt * 0.8, qq.y * 2.6 + p_salt)) - 0.5;
  // Long creases across the skin, bowed and fanned strongly by p_bend.
  float f1 = p_folds * 4.1;
  float a1 = (q.x * 0.95 + q.y * 0.26) * f1 + p_bend * (2.4 * sin(q.y * 4.1 + p_salt + 2.4 * wob) + 9.0 * wob * q.y) + p_salt + p_phase;
  float v1 = abs(sin(a1 * 0.5));
  // Finer cross creases at another angle, bending the other way.
  float f2 = p_crinkles * 7.6;
  float a2 = (q.x * 0.42 - q.y * 0.91) * f2 + p_bend * (2.2 * sin(q.x * 4.8 - p_salt * 0.7 + 2.0 * wob2) + 7.5 * wob2 * q.x) + p_salt * 1.7 - 0.7 * p_phase;
  float v2 = abs(sin(a2 * 0.5));
  // A very fine third family that only ruffles the crests.
  float f3 = p_crinkles * 13.5;
  float a3 = (q.x * 0.80 + q.y * 0.60) * f3 + p_bend * (1.8 * sin(q.y * 6.2 + p_salt * 1.3)) + p_salt * 0.6 + 0.5 * p_phase;
  float v3 = abs(sin(a3 * 0.5));
  // Amplitude envelopes: each family fades in and out along its own direction, so creases start and stop
  // and the families cross only here and there instead of forming a regular grid.
  float e1 = 0.28 + 0.72 * smoothstep(0.18, 0.82, 0.5 + 0.5 * sin(q.y * 3.3 + 1.1 * sin(q.x * 2.2 + p_salt * 1.4) + p_salt * 1.9));
  float e2 = 0.20 + 0.80 * smoothstep(0.22, 0.80, 0.5 + 0.5 * sin((q.x * 0.9 + q.y * 0.4) * 4.6 - p_salt * 1.3 + 1.2 * wob));
  float e3 = 0.25 + 0.75 * smoothstep(0.30, 0.85, 0.5 + 0.5 * sin(q.x * 5.1 - q.y * 2.0 + p_salt * 0.9));
  float dscale = 0.4 + 0.6 * p_depth;
  float h = (0.58 * e1 * pow(v1 + 0.06, 0.78) + 0.34 * e2 * pow(v2 + 0.06, 0.80) + 0.16 * e3 * pow(v3 + 0.06, 0.82)) * p_depth * front;
  float valley = max(max(e1 * exp(-v1 * v1 * 13.0), 0.66 * e2 * exp(-v2 * v2 * 16.0)), 0.36 * e3 * exp(-v3 * v3 * 20.0)) * front * dscale;
  float crest = max(e1 * pow(v1, 5.0), 0.78 * e2 * pow(v2, 5.5)) * front * dscale;
  return vec4(h, clamp(valley, 0.0, 1.0), clamp(crest, 0.0, 1.0), front);
}

vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * uv;
  // Normalised sheet coordinates; four corners pinned at (+-0.74, +-0.62).
  vec2 n = vec2(q.x / 0.74, q.y / 0.62);
  float ax = clamp(n.x, -1.0, 1.0);
  float ay = clamp(n.y, -1.0, 1.0);
  float wx = 1.0 - p_slack * (1.0 - ay * ay);
  float wy = 1.0 - p_slack * 0.82 * (1.0 - ax * ax);
  float ripX = 0.05 * (1.0 - ay * ay) * sin(ay * 8.5 + p_salt + p_grow * 2.2);
  float ripY = 0.042 * (1.0 - ax * ax) * sin(ax * 7.5 - p_salt * 0.8 - p_grow * 1.8);
  float ex = abs(q.x) - 0.74 * (wx + p_slack * ripX);
  float ey = abs(q.y) - 0.62 * (wy + p_slack * ripY);
  float d = max(ex, ey);
  // Soften the pinned corners a little.
  vec2 cr = vec2(abs(q.x) - (0.74 - 0.055), abs(q.y) - (0.62 - 0.055));
  d = max(d, length(max(cr, vec2(0.0))) - 0.055);

  float e = max(0.008, PIXEL * 0.7);
  vec4 f0 = slackField(q);
  float hx = slackField(q + vec2(e, 0.0)).x;
  float hy = slackField(q + vec2(0.0, e)).x;
  vec2 grad = vec2(hx - f0.x, hy - f0.x) / e;
  grad = clamp(grad * 0.20, vec2(-1.6), vec2(1.6));
  vec3 nrm = normalize(vec3(-grad, 1.0));
  vec3 L = normalize(vec3(-0.52, 0.70, 0.50));
  float lambert = dot(nrm, L);

  if (p_pass < 0.5) {
    // The rubber skin itself: a matte base with one broad glossy sheen band and shaded crease valleys.
    vec3 base = mix(c1, c0, clamp(0.28 + 1.75 * (lambert - 0.50) + 0.14 * f0.z, 0.0, 1.0));
    base = mix(base, c1 * 0.50, 0.52 * f0.y);
    float dir = (q.x / 0.74 * 0.74 + q.y / 0.62 * 0.67) * 0.5;
    float sheenPos = 0.30 - 0.34 * p_grow;
    float sb = (dir - sheenPos) / 0.20;
    float band = exp(-sb * sb);
    base = mix(base, mix(c2, c0, 0.22), clamp(0.62 * band * p_sheen + 0.34 * p_sheen * f0.z, 0.0, 0.78));
    base *= 1.0 - 0.22 * smoothstep(-0.10, 0.0, d);
    return vec4(inked(base, d * 0.9), fillw(d, 0.16));
  }
  if (p_pass < 1.5) {
    // Bright shoulders of the creases where they face the light, whitened to core along the crests.
    // They fade in just behind the advancing front so the front itself does not speckle.
    float reveal = smoothstep(0.55, 0.95, f0.w);
    float lit = smoothstep(0.53, 0.80, lambert);
    float crestLine = smoothstep(0.24, 0.72, f0.z);
    float hi = clamp((0.55 * lit * f0.w + 0.55 * crestLine * f0.w + 0.14 * lit * lit) * reveal, 0.0, 1.0);
    vec3 col = mix(c1, c0, smoothstep(0.10, 0.58, hi));
    col = mix(col, c2, 0.90 * smoothstep(0.48, 0.95, hi));
    float mask;
    if (EDGE < 0.2) {
      // Flat styles: only thin bright lines along the crests, tinted by which side faces the light.
      float line = crestLine * f0.w * reveal * (0.6 + 0.4 * lit);
      mask = step(0.42, line);
      col = mix(c0, c2, smoothstep(0.55, 0.95, lit + 0.35 * crestLine));
    } else {
      mask = smoothstep(0.16, 0.70, hi);
    }
    return vec4(col, mask * fillw(d, 0.10));
  }
  if (p_pass < 2.5) {
    // Shadowed valleys and the flanks turned away from the light.
    float reveal = smoothstep(0.50, 0.92, f0.w);
    float shadow = (1.0 - smoothstep(0.20, 0.48, lambert)) * f0.w * reveal;
    float groove = clamp((0.95 * f0.y + 0.55 * shadow) * reveal, 0.0, 1.0);
    vec3 col = mix(c1 * 0.74, c0 * 0.34, smoothstep(0.18, 0.82, groove));
    float mask;
    if (EDGE < 0.2) {
      mask = step(0.40, (f0.y + 0.30 * shadow) * reveal);
    } else {
      mask = smoothstep(0.16, 0.68, groove);
    }
    return vec4(col, mask * fillw(d, 0.10));
  }
  // Glossy catches: a diagonal band sliding over the rubber plus bright points on the lit crests.
  float reveal = smoothstep(0.55, 0.95, f0.w);
  float dir = (q.x / 0.74 * 0.72 + q.y / 0.62 * 0.68) * 0.5 + 0.5;
  float pos = 0.12 + 0.76 * p_sweep;
  float gb = (dir - pos) / 0.13;
  float band = exp(-gb * gb);
  float catchGlint = smoothstep(0.58, 0.84, lambert) * f0.z * f0.w * reveal;
  float glint = clamp((band * (0.07 * f0.w + 0.60 * f0.z) * reveal + 1.05 * catchGlint) * (0.45 + 0.55 * p_sheen), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.72, glint));
  float mask = EDGE < 0.2 ? step(0.36, glint) : smoothstep(0.10, 0.60, glint);
  return vec4(col, mask * fillw(d, 0.08));
}`,
});
