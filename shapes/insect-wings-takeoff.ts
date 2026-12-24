import { defineShape } from '../core/define.ts';

/**
 * One insect wing whose hinge sits at the centre of its square quad. The crisp membrane points along
 * `sweep` (radians from +x) and a motion-blur fan of ghost sweeps opens around the mean stroke direction
 * as `smear` rises. Colours: c0 membrane, c1 inner shade, c2 spar, veins and rim highlight.
 *
 * Soft styles draw a translucent swept fan with ghost wings at both turning points; flat styles draw one
 * solid fan silhouette that grows out from the wing itself, with ink outline and hard ghost arcs, so no
 * see-through paint appears in toon or pixel themes.
 */
export const insectWing = defineShape({
  name: 'insect-wing',
  about: 'A veined insect wing that smears into a motion-blur fan across its beating arc.',
  params: {
    sweep: 0.6,
    fan: 0.4,
    smear: 0.4,
    length: 0.9,
    chord: 0.21,
    bend: 0.08,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float R = max(p_length, 0.2);
  float r = length(uv);
  float t = clamp(r / R, 0.0, 1.0);
  // Narrow petiole at the hinge, widest past the middle, rounded tip.
  float prof = pow(t, 1.28) * pow(max(1.0 - t * t * t, 0.0), 0.62);
  float hw = p_chord * prof;
  float alpha = asin(clamp(hw / max(r, 0.045), 0.0, 0.96));
  float phi = atan(uv.y, uv.x);
  float bend = -p_bend * t * t;
  float fanW = max(p_fan, 0.0);
  // Wrap angular offsets to -pi..pi so a sweep across the wrap seam stays continuous.
  float dC = mod(phi - p_sweep - bend + 3.14159265, 6.2831853) - 3.14159265;
  float dF = mod(phi - bend + 3.14159265, 6.2831853) - 3.14159265;
  float dCrisp = max((abs(dC) - alpha) * r, r - R);
  float v = clamp(dC / max(alpha, 1e-3), -1.0, 1.0);
  float chordSpan = alpha * r;
  float veinD = min(abs(v + 0.56 - 0.18 * t), min(abs(v + 0.06 - 0.08 * t), abs(v - 0.46 + 0.16 * t))) * chordSpan;
  float sparD = abs(v + 0.80 - 0.10 * t) * chordSpan;
  float rimD = 1.0 - smoothstep(0.0, 0.08, -dCrisp);
  float vein = fillw(veinD - 0.012, 0.09);
  float spar = fillw(sparD - 0.022, 0.11);
  vec3 crisp = mix(c1, c0, 0.64 + 0.36 * smoothstep(-1.0, 0.8, v));
  crisp = mix(crisp, c2, 0.85 * max(spar, vein * 0.70));
  crisp = mix(crisp, c2, 0.42 * rimD);
  if (flatMode > 0.5) {
    // Solid swept fan around the wing's current stroke angle: it grows straight out of the crisp wing.
    float dUn = min(dCrisp, max((abs(dC) - (fanW + alpha)) * r, r - R));
    vec3 fanCol = mix(c1, c0, 0.58 + 0.42 * t);
    float arcD = abs(abs(dC) - fanW * 0.80) * r;
    float arcs = step(arcD, 0.034) * step(0.20, p_smear) * step(0.10, fanW);
    fanCol = mix(fanCol, c2, 0.85 * arcs);
    // The crisp wing stays bright on top of the fan.
    vec3 shell = mix(fanCol, crisp, fill(dCrisp));
    return vec4(inked(shell, dUn * 1.15), fill(dUn));
  }
  // Soft styles: translucent swept fan around the mean stroke direction, with a denser leading edge.
  float dFan = max((abs(dF) - (fanW + alpha)) * r, r - R);
  float spanF = max(fanW, 0.001);
  float lo = clamp(dF - alpha, -spanF, spanF);
  float hi = clamp(dF + alpha, -spanF, spanF);
  float overlap = clamp((hi - lo) / (2.0 * spanF), 0.0, 1.0);
  // Normalise the swept density so the middle of the fan stays bright even when it is wide.
  float dens = clamp(overlap * spanF / max(alpha, 0.09), 0.0, 1.0);
  float aFan = fillw(dFan, 0.75) * p_smear * (0.24 + 0.38 * dens);
  float edgeW = smoothstep(0.30, 1.0, abs(dF) / max(fanW + alpha, 0.02));
  vec3 fanCol = mix(c1, c0, 0.52 + 0.48 * t);
  fanCol = mix(fanCol, c2, 0.45 * edgeW);
  // Ghost wings where the beat slows at the two turning points of the arc.
  float ghostAt = fanW * 0.86;
  float dGp = max((abs(dF - ghostAt) - alpha) * r, r - R);
  float dGm = max((abs(dF + ghostAt) - alpha) * r, r - R);
  float aGhost = fillw(min(dGp, dGm), 0.32) * p_smear * 0.50 * step(0.05, p_smear);
  vec3 ghostCol = mix(c0, c2, 0.55 * rimD);
  float aCrisp = fillw(dCrisp, 0.32);
  float a = 1.0 - (1.0 - aFan) * (1.0 - aGhost) * (1.0 - aCrisp);
  vec3 col = (fanCol * aFan + ghostCol * aGhost + crisp * aCrisp) / max(aFan + aGhost + aCrisp, 1e-4);
  return vec4(inked(col, dCrisp * 2.2), a);
}`,
});

/**
 * A perched fly-like insect in profile, facing right, standing upright in the scene. `tuck` folds the six
 * jointed legs up under the thorax and sweeps the antennae back as it lifts off. Colours: c0 body (thorax,
 * head, abdomen), c1 abdomen bands, legs, antennae and underside shade, c2 compound eye and rim glints.
 */
export const insectBody = defineShape({
  name: 'insect-body',
  about: 'A small fly-like insect in profile with a striped abdomen, compound eye, antennae and jointed legs.',
  params: { tuck: 0.0 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b, float w) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * h) - w;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float tk = clamp(p_tuck, 0.0, 1.0);
  // Abdomen: a tilted teardrop hanging back and down from the thorax.
  vec2 ap = rot2(0.13) * (p - vec2(-0.47, 0.015));
  float ta = clamp(ap.x / 0.47, -1.0, 1.0);
  float taper = mix(0.40, 1.0, smoothstep(-1.0, 0.45, ta));
  float dAbd = (length(vec2(ap.x / 0.47, ap.y / (0.265 * taper))) - 1.0) * 0.265;
  // Thorax and head.
  float dThor = (length((p - vec2(0.03, 0.06)) / vec2(0.275, 0.29)) - 1.0) * 0.29;
  float dHead = length((p - vec2(0.45, 0.11)) / vec2(0.95, 1.0)) - 0.195;
  float dEye = length((p - vec2(0.505, 0.155)) / vec2(1.05, 1.18)) - 0.105;
  // Three jointed legs: planted and splayed at rest, tucked under the body once airborne.
  float legs = min(
    min(limb(p, mix(vec2(0.17, -0.16), vec2(0.16, -0.13), tk), mix(vec2(0.31, -0.42), vec2(0.29, -0.23), tk), 0.052),
        limb(p, mix(vec2(0.31, -0.42), vec2(0.29, -0.23), tk), mix(vec2(0.35, -0.86), vec2(0.23, -0.33), tk), 0.038)),
    min(limb(p, mix(vec2(0.02, -0.19), vec2(0.03, -0.15), tk), mix(vec2(0.10, -0.46), vec2(0.09, -0.25), tk), 0.052),
        limb(p, mix(vec2(0.10, -0.46), vec2(0.09, -0.25), tk), mix(vec2(0.05, -0.90), vec2(0.00, -0.35), tk), 0.038)));
  legs = min(legs, min(
    limb(p, mix(vec2(-0.13, -0.16), vec2(-0.09, -0.13), tk), mix(vec2(-0.22, -0.43), vec2(-0.15, -0.24), tk), 0.052),
    limb(p, mix(vec2(-0.22, -0.43), vec2(-0.15, -0.24), tk), mix(vec2(-0.31, -0.84), vec2(-0.26, -0.32), tk), 0.038)));
  // Two antennae sweeping up and back with speed.
  vec2 t0 = mix(vec2(0.70, 0.50), vec2(0.52, 0.58), tk);
  vec2 t1 = mix(vec2(0.85, 0.43), vec2(0.68, 0.64), tk);
  float ants = min(limb(p, vec2(0.53, 0.27), t0, 0.036), limb(p, t0, t1, 0.028));
  float dAll = min(min(dAbd, min(dThor, dHead)), min(legs, ants));
  float mAbd = fillw(dAbd, 0.35);
  float mThor = fillw(dThor, 0.35);
  float mHead = fillw(dHead, 0.35);
  // Colour: secondary limbs and shade, primary body, accent eye and rim glints.
  vec3 col = c1;
  col = mix(col, c0, mAbd);
  float band = min(abs(ap.x + 0.30), min(abs(ap.x - 0.02), abs(ap.x - 0.34)));
  col = mix(col, c1, 0.88 * fillw(band - 0.036, 0.15) * mAbd);
  col = mix(col, c1, 0.50 * smoothstep(-0.04, 0.23, ap.y) * mAbd);
  col = mix(col, c0, mThor);
  col = mix(col, c1, 0.52 * smoothstep(0.02, 0.24, p.y - 0.06) * mThor);
  float rimThor = 1.0 - smoothstep(0.0, 0.12, -dThor);
  col = mix(col, c2, 0.45 * rimThor * smoothstep(0.02, 0.30, p.y));
  col = mix(col, c0, mHead);
  float rimHead = 1.0 - smoothstep(0.0, 0.10, -dHead);
  col = mix(col, c2, 0.40 * rimHead * smoothstep(0.12, 0.31, p.y));
  col = mix(col, c2, fillw(dEye, 0.30));
  col = mix(col, c0, 0.85 * fillw(length(p - vec2(0.472, 0.190)) - 0.028, 0.22) * fillw(dEye + 0.02, 0.25));
  return vec4(inked(col, dAll * 1.8), fillw(dAll, 0.30));
}`,
});
