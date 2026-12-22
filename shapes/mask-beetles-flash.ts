import { defineShape } from '../core/index.ts';

/**
 * A beetle seen from above, crawling with alternating tripods while its wing covers flash bright.
 * The body runs along +x (head forward); legs and antennae sit symmetrically about y = 0.
 */
export const maskBeetle = defineShape({
  name: 'mask-beetles-flash-beetle',
  about: 'A top-down crawling beetle with six jointed legs, swaying feelers and wing covers that flash bright.',
  params: { gait: 0, flash: 0, stride: 0.16, sway: 0.5 },
  glsl: `float mbLink(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0));
}
float mbOval(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  const float K = 0.84;
  vec2 q0 = uv / K;
  float side = sign(uv.y);
  vec2 q = vec2(q0.x, abs(q0.y));
  float swing = sin(p_gait);
  float lift = cos(p_gait);
  float lw = max(0.092, 0.64 * PIXEL / K);

  // Six legs in an alternating tripod gait: rear and front legs on one side swing with the middle leg of the other.
  float limb = 1.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float group = i == 1 ? -1.0 : 1.0;
    float hx = -0.30 + 0.27 * fi;
    float reach = -0.16 + 0.20 * fi;
    float dx = p_stride * group * swing;
    vec2 hip = vec2(hx, 0.20);
    vec2 knee = vec2(hx + 0.45 * reach + dx * 0.42 + 0.04, 0.47 + (fi - 1.0) * 0.025);
    vec2 foot = vec2(hx + reach + dx, 0.66 - 0.09 * max(0.0, lift * group));
    limb = min(limb, mbLink(q, hip, knee) - lw);
    limb = min(limb, mbLink(q, knee, foot) - lw * 0.88);
  }

  // Feeler pair, swaying as the beetle moves.
  float wag = (p_sway - 0.5) * 0.11;
  vec2 ab = vec2(0.60, 0.09);
  vec2 bk = vec2(0.70, 0.16 + wag);
  vec2 bt = vec2(0.78, 0.25 + 1.4 * wag);
  limb = min(limb, mbLink(q, ab, bk) - 0.042);
  limb = min(limb, mbLink(q, bk, bt) - 0.03);
  limb = min(limb, length(q - bt) - 0.06);

  // Domed wing covers, thorax, head and eye.
  float shell = mbOval(q, vec2(-0.16, 0.0), vec2(0.56, 0.42));
  float thorax = mbOval(q, vec2(0.28, 0.0), vec2(0.24, 0.30));
  float head = mbOval(q, vec2(0.50, 0.0), vec2(0.15, 0.19));
  float eyeD = length(q - vec2(0.555, 0.125)) - 0.056;
  float body = min(min(shell, thorax), head);
  float d = min(min(body, eyeD), limb);

  float f = clamp(p_flash, 0.0, 1.0);
  float haloK = clamp(p_flash, 0.0, 1.7);
  float flick = f * (0.82 + 0.18 * sin(p_gait * 2.0 + side * 1.1));

  // Wing covers: shaded dome, seam and rim groove, travelling sheen, then the bright flash over them.
  float vault = clamp(-shell * 3.4, 0.0, 1.0);
  vec3 wing = mix(c1, c0, 0.42 + 0.58 * vault);
  float seam = min(q.y - 0.022, abs(shell + 0.05) - 0.016);
  wing = mix(wing, c1, 0.8 * fillw(seam * K, 0.05));
  float band = abs(q0.x - 0.34 * q0.y - (p_sway - 0.5) * 0.7 - 0.06) - 0.055;
  wing = mix(wing, c2, 0.42 * fillw(band * K, 0.09) * vault);
  wing = mix(wing, c2, 0.92 * flick);
  wing = mix(wing, c2, 0.5 * flick * fillw((shell + 0.08) * K, 0.12));

  vec3 paint = mix(c1, c0, 0.35);
  paint = mix(paint, mix(mix(c1, c0, 0.5), c2, 0.5 * flick), fillw(thorax * K, 0.2));
  paint = mix(paint, mix(c1, c0, 0.22), fillw(head * K, 0.16));
  paint = mix(paint, wing, fillw(shell * K, 0.22));
  paint = mix(paint, c2, fillw(eyeD * K, 0.06) * (0.55 + 0.45 * f));

  float limbA = fillw(limb * K, 0.10);
  float bodyA = fillw(body * K, 0.14);
  float eyeA = fillw(eyeD * K, 0.07);
  float a = max(max(limbA, bodyA), eyeA);
  vec3 colBody = inked(paint, d * K);
  vec3 col = mix(inked(mix(c1, c0, 0.32), limb * K), colBody, max(bodyA, eyeA));

  // A soft halo around the wing covers carries the flash into soft styles; flat styles brighten the shell itself.
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float glowA = softTheme * min(1.0, 0.48 * haloK) * halo(max(shell * K, 0.0), 0.34);
  float alpha = max(a, glowA);
  col = mix(c2, col, a / max(alpha, 1e-4));
  return vec4(col, alpha);
}`,
});

/**
 * The two slanted eye sockets of the mask, each with a glint that flashes with the beetles' shells.
 */
export const maskEyes = defineShape({
  name: 'mask-beetles-flash-eyes',
  about: 'Two slanted almond eye sockets on a mask, with a bright glint flashing inside them.',
  params: { flash: 0, tilt: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x) - 0.588, uv.y);
  float c = cos(p_tilt), s = sin(p_tilt);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float d = (length(p / vec2(0.34, 0.175)) - 1.0) * 0.175;
  float f = clamp(p_flash, 0.0, 1.0);
  vec3 paint = mix(c0, c1, 0.42 * fillw(d + 0.075, 0.18));
  paint = mix(paint, c2, 0.28 * f);
  float glint = length(p - vec2(-0.035, 0.012)) - (0.03 + 0.07 * f);
  paint = mix(paint, c2, fillw(glint, 0.11) * (0.45 + 0.55 * f));
  return vec4(inked(paint, d), fillw(d, 0.16));
}`,
});

/**
 * A cast contact shadow under the standing mask: a feathered dark pool in soft styles and two flat tones in flat ones.
 */
export const maskShadow = defineShape({
  name: 'mask-beetles-flash-shadow',
  about: 'A soft ground contact shadow ellipse of a standing mask: feathered pool in soft styles, crisp two tones in flat ones.',
  params: { soft: 0.55, dense: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rimR = 0.82 + 0.12 * p_soft;
  float innerR = rimR - mix(0.10, 0.44, p_soft);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.32, innerR, r);
  float aSoft = clamp(pen * mix(0.34, 0.84, p_dense) + umb * mix(0.05, 0.15, p_dense), 0.0, 0.95);
  vec3 softCol = mix(mix(c1, c0, 0.2) * 0.22, mix(c0, c1, 0.24) * 0.40, smoothstep(0.0, max(innerR, 0.05), r));
  float dIn = r - innerR;
  float dOut = r - rimR;
  vec3 colInner = mix(c1, c0, 0.16) * mix(0.5, 0.18, p_dense);
  vec3 colOuter = mix(c0, c1, 0.4) * mix(0.96, 0.54, p_dense);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);
  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
