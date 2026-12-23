import { defineShape } from '../core/define.ts';

// Ground-plane shapes for an ice turret thawing away: a plan-view turret footprint outline and the shallow
// meltwater pool around its base. Both are wiped clean along a straight front that sweeps left to right.
export const turretOutline = defineShape({
  name: 'ice-turret-outline',
  about: 'A turret footprint traced on the ground: a scalloped base ring, an inner head ring and a barrel slot sticking out right, wiped clean along a straight front.',
  params: { trace: 1, wipe: -1.2, width: 0.072, phase: 0 },
  glsl: `
float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float w = max(p_width, 0.012);
  float ph = p_phase * 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  // Scalloped base footprint ring.
  float baseR = 0.62 + 0.020 * cos(ang * 6.0 + ph) + 0.014 * cos(ang * 3.0 - ph * 1.7);
  float dB = abs(r - baseR);
  // Inner ring of the turret head.
  float headR = 0.36 + 0.010 * cos(ang * 4.0 - ph * 2.1);
  float dT = abs(r - headR);
  // Barrel slot pointing right, with a rounded muzzle end.
  float dBar = abs(roundBox(uv - vec2(0.64, 0.0), vec2(0.26, 0.072), 0.05));
  float d = min(min(dB, dT), dBar);
  // Trace appears from the outside in as p_trace goes 0..1.
  float appear = fillw((1.0 - clamp(p_trace, 0.0, 1.0)) * 1.02 - r, 0.16);
  // The wipe front erases everything left of p_wipe.
  float keep = fillw(p_wipe - uv.x, 0.14);
  float lineCov = stroke(d, w * 0.5) * appear * keep;
  vec3 lineCol = mix(c1, c0, clamp(0.45 + 0.55 * r / 0.9, 0.0, 1.0));
  float soft = step(0.2, EDGE);
  float glow = soft * EDGE * 0.30 * halo(d, 0.10) * appear * keep;
  vec3 col = mix(lineCol, c0, clamp(glow, 0.0, 1.0));
  return vec4(col, clamp(lineCov + glow, 0.0, 1.0));
}`,
});

export const meltPool = defineShape({
  name: 'ice-melt-pool',
  about: 'A shallow meltwater pool on the ground with a scalloped wet rim, rolling ripples and a bright wet lead edge at the wipe front.',
  params: { spread: 1, wipe: -1.2, ripple: 0.55, phase: 0, width: 0.085 },
  glsl: `
vec4 shape(vec2 uv) {
  float sp = clamp(p_spread, 0.0, 1.0);
  float ph = p_phase * 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float lobes = 0.048 * cos(ang * 3.0 + ph) + 0.028 * cos(ang * 5.0 - ph * 1.6 + 1.1) + 0.014 * cos(ang * 8.0 + ph * 2.2);
  float reach = (0.735 + lobes) * sp;
  float d = r - reach;
  float keep = fillw(p_wipe - uv.x, 0.14);
  float body = fillw(d, 0.16) * keep;
  // Shallow at the rim, deeper at the centre.
  float deep = clamp(-d / max(reach, 0.02), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.7, 1.0 - deep));
  // A broad shallow band of the second colour just inside the rim.
  col = mix(col, c1, smoothstep(-0.26, -0.08, d) * (1.0 - smoothstep(-0.04, 0.02, d)) * 0.6);
  // Ripples rolling outward from the melting turret.
  float rip = sin(r * 19.0 - p_ripple * 9.0 + ph);
  col = mix(col, c1, clamp(max(rip, 0.0) * 0.65 * p_ripple, 0.0, 1.0) * smoothstep(-0.34, -0.06, d) * 0.55);
  // Bright wet rim lip.
  float rim = stroke(d + p_width * 0.28, p_width * 0.34);
  col = mix(col, c0, clamp(rim, 0.0, 1.0) * 0.85);
  // Bright wet lead edge along the wipe front, inside the remaining pool.
  float lead = fillw(p_wipe + 0.15 - uv.x, 0.1) * fillw(uv.x - p_wipe - 0.02, 0.1);
  float leadCov = lead * fillw(d, 0.14);
  col = mix(col, c1, clamp(lead, 0.0, 1.0) * 0.9);
  float cov = max(body, leadCov);
  return vec4(col, cov);
}`,
});
