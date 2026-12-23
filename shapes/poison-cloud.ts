// Shapes for poison cloud: a churning low toxic gas bank and a subtle creeping ground mist beneath it.
import { defineShape } from '../core/define.ts';

/**
 * A low, heavy bank of churning toxic gas over an area. Seven billowing lobes roll over each other across U (0..1)
 * using periodic trig orbits so 3 s loops join with zero seam. Uses c0 (main toxic colour) for the heavy rolling
 * puffs, a deeper inner shade derived from c0 and c1 inside the dense heart of the cloud, and c2 for upper-crest
 * highlights. Scaling the whole cloud by `keep` keeps it one cohesive billowing body while opening and dispersing.
 */
export const toxicCloud = defineShape({
  name: 'toxic-cloud',
  about: 'A churning low bank of heavy toxic gas puffs with a deeper inner shade that thins outward and lifts on stop.',
  params: { churn: 1, billow: 1, keep: 1, spread: 1, lift: 1, opening: 0.3, solid: 0 },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float phase = U * 6.2831853;
  float ch = p_churn;
  float sp = max(p_spread, 0.5);
  float expanding = 1.0 - 0.78 * pow(1.0 - clamp(T / p_opening, 0.0, 1.0), 3.0);
  float shrink = clamp(p_keep, 0.0, 1.0) * expanding;
  float kSize = max(0.08, 0.12 + 0.88 * shrink);
  float rise = max(0.0, p_lift - 1.0) * 0.42;
  vec2 q = vec2(uv.x / (sp * kSize), (uv.y - rise) / kSize);
  float b = 0.8 + 0.2 * p_billow;

  // Seven rolling billowing puffs orbiting smoothly over one period (U 0..1) for a heavy churning silhouette.
  float s1 = sin(phase + 0.3);
  float c1p = cos(phase + 0.3);
  float s2 = sin(phase + 2.1);
  float c2p = cos(phase + 2.1);
  float s3 = sin(phase + 4.2);
  float c3p = cos(phase + 4.2);
  float s4 = sin(phase * 2.0 + 1.1);

  vec2 o0 = vec2(0.09 * ch * c1p, 0.14 * b + 0.07 * ch * s1);
  vec2 o1 = vec2(-0.30 + 0.09 * ch * s2, 0.07 * b + 0.06 * ch * c2p);
  vec2 o2 = vec2(0.30 + 0.09 * ch * c3p, 0.08 * b + 0.06 * ch * s3);
  vec2 o3 = vec2(-0.50 + 0.07 * ch * c2p, -0.09 + 0.05 * ch * s1);
  vec2 o4 = vec2(0.50 + 0.07 * ch * s3, -0.09 + 0.05 * ch * c1p);
  vec2 o5 = vec2(-0.18 + 0.08 * ch * s3, -0.15 + 0.05 * ch * c1p);
  vec2 o6 = vec2(0.18 + 0.08 * ch * c2p, -0.15 + 0.05 * ch * s4);

  float d0 = (length((q - o0) / vec2(0.30, 0.34 * b)) - 1.0) * 0.28;
  float d1 = (length((q - o1) / vec2(0.28, 0.30 * b)) - 1.0) * 0.26;
  float d2 = (length((q - o2) / vec2(0.28, 0.30 * b)) - 1.0) * 0.26;
  float d3 = (length((q - o3) / vec2(0.24, 0.23 * b)) - 1.0) * 0.22;
  float d4 = (length((q - o4) / vec2(0.24, 0.23 * b)) - 1.0) * 0.22;
  float d5 = (length((q - o5) / vec2(0.30, 0.23 * b)) - 1.0) * 0.24;
  float d6 = (length((q - o6) / vec2(0.30, 0.23 * b)) - 1.0) * 0.24;

  float d = smin(d0, d1, 0.14);
  d = smin(d, d2, 0.14);
  d = smin(d, d3, 0.12);
  d = smin(d, d4, 0.12);
  d = smin(d, d5, 0.14);
  d = smin(d, d6, 0.14);
  d *= kSize;

  float ripple = 0.024 * sin(q.x * 7.0 + phase) * cos(q.y * 6.0 - phase);
  d += ripple * (0.35 + 0.65 * EDGE);

  // Fade completely before quad edges so glow never clips on any side.
  float edgeFade = (1.0 - smoothstep(0.80, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.97, abs(uv.y)));
  float softBody = (1.0 - smoothstep(-0.10, 0.16, d)) * edgeFade;
  float body = mix(fill(d) * edgeFade, softBody, EDGE);
  float mist = EDGE * 0.52 * halo(max(d, 0.0), 0.24) * edgeFade;
  float a = p_solid > 0.5 ? fill(d) * step(0.055, shrink) : max(body, mist) * smoothstep(0.0, 0.14, shrink);

  // Continuous deeper inner shade across the whole cloud belly (never separate dark lobe dimples).
  float belly = (1.0 - smoothstep(0.14, 0.76, length(q / vec2(0.82, 0.48)))) * (1.0 - smoothstep(-0.20, 0.34, q.y));
  float deepCore = belly * smoothstep(0.18, 0.78, shrink);
  vec3 deepShade = mix(c0 * 0.42, c1 * 0.65, 0.48);
  vec3 crest = mix(c0, c2, 0.22 * smoothstep(-0.06, 0.38, q.y) * smoothstep(-0.18, 0.04, d));
  vec3 tint = mix(crest, deepShade, deepCore * mix(0.62, 0.78, EDGE));
  vec3 col = inked(tint, d);
  return vec4(mix(mix(c0, deepShade, 0.30), col, clamp(body / max(a, 0.0001), 0.0, 1.0)), a);
}`,
});

/**
 * Subtle creeping toxic mist hugging the floor beneath the churning cloud. Kept low and delicate (no hard bowl or
 * heavy rim) so it grounds the puffs cleanly in both top-down and side views, and in neon, toon and pixel themes.
 */
export const toxicGround = defineShape({
  name: 'toxic-ground',
  about: 'A subtle low creeping toxic ground mist beneath the churning poison cloud.',
  params: { radius: 0.78, wave: 0.07, keep: 1, opening: 0.3, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float phase = U * 6.2831853;
  float wobble = p_wave * (0.6 * sin(ang * 5.0 + phase) + 0.4 * cos(ang * 3.0 - phase));
  float expanding = 1.0 - 0.8 * pow(1.0 - clamp(T / p_opening, 0.0, 1.0), 3.0);
  float rad = (p_radius + wobble) * clamp(p_keep, 0.0, 1.0) * expanding;
  float d = r - rad;
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);

  // Keep one return so ANGLE's D3D compiler can see a defined result on both paths.
  vec4 result = vec4(0.0);
  if (p_solid > 0.5) {
    // A broken outline grounds the gas without a translucent bowl beneath it.
    float dash = step(-0.15, sin(ang * 7.0 + phase));
    float fringe = stroke(d, max(0.052, PIXEL * 0.72)) * dash;
    result = vec4(mix(c0, c1, 0.16), fringe * step(0.08, p_keep) * step(r, 0.98));
  } else {
    float softMist = EDGE * 0.44 * pow(clamp(1.0 - r / max(rad, 0.01), 0.0, 1.0), 1.35) * edgeFade;
    float glowA = EDGE * 0.26 * halo(max(d, 0.0), 0.2) * edgeFade;
    float a = max(softMist, glowA) * smoothstep(0.0, 0.1, p_keep);
    float core = smoothstep(rad * 0.85, 0.0, r);
    vec3 deepShade = mix(c0 * 0.45, c1 * 0.55, 0.12);
    // Un-inked so the ground mist stays light and atmospheric rather than looking like a solid cartoon bowl.
    vec3 col = mix(c0, deepShade, core * 0.65);
    result = vec4(col, a);
  }
  return result;
}`,
});
