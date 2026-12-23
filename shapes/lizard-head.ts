import { defineShape } from '../core/index.ts';

// A crested reptile head in profile, facing right. The origin is the middle of the head; each piece
// (head, crest, eye, ghost copy) is drawn in its own layer so a game can restyle or swap it.
export const lizardHead = defineShape({
  name: 'lizard-head',
  about: 'A crested reptile head in profile with a hinged jaw, brow ridge and slit-pupil eye.',
  params: { piece: 0, jaw: 0, crest: 1 },
  glsl: `float oval(vec2 v, vec2 r) {
  return (length(v / r) - 1.0) * min(r.x, r.y);
}
float tiltedOval(vec2 p, vec2 c, vec2 r, float a) {
  return oval(rot2(a) * (p - c), r);
}
float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float plume(vec2 p, vec2 a, vec2 b, float r) {
  vec2 axis = b - a;
  float t = clamp(dot(p - a, axis) / dot(axis, axis), 0.0, 1.0);
  return length(p - a - axis * t) - r * (1.0 - t * t * 0.94);
}
float crestSdf(vec2 p, float crest) {
  float r = 0.66 + 0.34 * crest;
  float d = plume(p, vec2(-0.06, 0.52), vec2(-0.06, 0.52) + vec2(-0.10, 0.20) * crest, 0.115 * r);
  d = min(d, plume(p, vec2(-0.24, 0.49), vec2(-0.24, 0.49) + vec2(-0.15, 0.22) * crest, 0.125 * r));
  d = min(d, plume(p, vec2(-0.43, 0.42), vec2(-0.43, 0.42) + vec2(-0.16, 0.20) * crest, 0.125 * r));
  d = min(d, plume(p, vec2(-0.61, 0.30), vec2(-0.61, 0.30) + vec2(-0.15, 0.16) * crest, 0.115 * r));
  d = min(d, plume(p, vec2(-0.74, 0.14), vec2(-0.74, 0.14) + vec2(-0.11, 0.13) * crest, 0.105 * r));
  return d;
}
float cavitySdf(vec2 p, float jaw) {
  return tiltedOval(p, vec2(0.26, -0.27), vec2(0.34, 0.055 + 0.17 * jaw), -0.12);
}
float headSdf(vec2 p, float jaw) {
  float skull = tiltedOval(p, vec2(-0.04, 0.20), vec2(0.58, 0.40), -0.10);
  float brow = tiltedOval(p, vec2(0.08, 0.36), vec2(0.28, 0.13), -0.28);
  float snout = capsule(p, vec2(0.30, 0.10), vec2(0.72, -0.03), 0.225);
  float tip = tiltedOval(p, vec2(0.80, -0.07), vec2(0.135, 0.125), -0.15);
  float cheek = tiltedOval(p, vec2(-0.12, -0.08), vec2(0.42, 0.28), 0.05);
  float neck = tiltedOval(p, vec2(-0.60, -0.12), vec2(0.34, 0.40), 0.22);
  float d = smin(skull, brow, 0.09);
  d = smin(d, snout, 0.11);
  d = smin(d, tip, 0.08);
  d = smin(d, cheek, 0.12);
  d = smin(d, neck, 0.16);
  // The lower jaw hinges at the back corner of the mouth and swings down when the mouth opens.
  vec2 hinge = vec2(-0.16, -0.24);
  vec2 jp = hinge + rot2(0.36 * jaw) * (p - hinge);
  float jawLine = capsule(jp, vec2(-0.10, -0.30), vec2(0.46, -0.34), 0.155);
  float chin = tiltedOval(jp, vec2(0.62, -0.32), vec2(0.20, 0.12), -0.08);
  float jd = smin(jawLine, chin, 0.08);
  d = smin(d, jd, 0.045);
  return min(d, cavitySdf(p, jaw));
}
vec4 shape(vec2 uv) {
  if (p_piece > 2.5) {
    // Ghost copy: the whole silhouette (head and crest) in the accent tone, with a bright rim and a socket.
    float d = min(headSdf(uv, p_jaw), crestSdf(uv, p_crest));
    vec3 paint = mix(c0 * 0.68, c0, smoothstep(-0.50, 0.45, uv.y + 0.30 * uv.x));
    paint = mix(paint, c2, 0.80 * fillw(-(d + 0.085), 0.10));
    float socket = tiltedOval(uv, vec2(0.10, 0.21), vec2(0.135, 0.108), -0.16);
    paint = mix(paint, c1 * 0.55, 0.85 * fillw(socket, 0.12));
    return vec4(inked(paint, d), fillw(d, 0.55));
  }
  if (p_piece > 1.5) {
    // Eye: pale ball under a bright lid, a vertical slit pupil and one small glint.
    vec2 e = rot2(0.16) * (uv - vec2(0.10, 0.21));
    float lid = oval(e, vec2(0.148, 0.120));
    float ball = oval(e, vec2(0.108, 0.088));
    float pupil = oval(e - vec2(-0.004, 0.0), vec2(0.026, 0.072));
    float glint = length(e - vec2(0.036, 0.034)) - 0.016;
    vec3 paint = c1;
    paint = mix(paint, c2, fillw(ball, 0.25));
    paint = mix(paint, c0, fillw(ball + 0.034, 0.20));
    paint = mix(paint, c2 * 0.13, fillw(pupil, 0.09));
    paint = mix(paint, c0, fillw(glint, 0.05));
    return vec4(paint, fillw(lid, 0.35));
  }
  if (p_piece > 0.5) {
    // Crest: a row of tapering spines along the crown and back of the neck.
    float d = crestSdf(uv, p_crest);
    vec3 paint = mix(c1, c0, smoothstep(0.12, 0.78, uv.y));
    paint = mix(paint, c2, 0.75 * fillw(-(d + 0.045), 0.07));
    return vec4(inked(paint, d), fillw(d, 0.35));
  }
  // Head: shaded from the crown to the throat, with an accent brow band, spots, mouth seam and nostril.
  float d = headSdf(uv, p_jaw);
  float tilt = uv.y + 0.22 * uv.x;
  float light = smoothstep(-0.62, 0.44, tilt);
  vec3 paint = mix(c1, c0, light);
  float throat = (1.0 - smoothstep(-0.88, -0.42, uv.x)) * (1.0 - smoothstep(-0.50, 0.10, uv.y));
  paint = mix(paint, c1 * 0.70, 0.50 * throat);
  float browBand = tiltedOval(uv, vec2(0.04, 0.415), vec2(0.33, 0.07), -0.25);
  paint = mix(paint, c2, 0.85 * fillw(browBand, 0.18));
  float spots = oval(uv - vec2(-0.36, 0.08), vec2(0.10, 0.07));
  spots = min(spots, oval(uv - vec2(-0.58, -0.06), vec2(0.085, 0.06)));
  spots = min(spots, oval(uv - vec2(-0.30, -0.06), vec2(0.07, 0.055)));
  spots = min(spots, oval(uv - vec2(-0.50, 0.22), vec2(0.075, 0.05)));
  paint = mix(paint, c2, 0.72 * fillw(spots, 0.16));
  float seamY = -0.205 - 0.075 * uv.x + 0.02 * uv.x * uv.x;
  float seam = max(abs(uv.y - seamY) - 0.020, max(-0.16 - uv.x, uv.x - 0.86));
  paint = mix(paint, c1 * 0.42, fillw(seam, 0.08));
  float nostril = tiltedOval(uv, vec2(0.805, 0.015), vec2(0.038, 0.024), -0.25);
  paint = mix(paint, c1 * 0.45, fillw(nostril, 0.06));
  float cavity = cavitySdf(uv, p_jaw);
  paint = mix(paint, c1 * 0.36, fillw(cavity, 0.14));
  return vec4(inked(paint, d), fillw(d, 0.42));
}`,
});
