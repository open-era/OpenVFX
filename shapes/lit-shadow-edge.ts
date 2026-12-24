import { defineShape } from '../core/define.ts';

/**
 * A pine shadow lying across the snow, split into two passes:
 * mode 0 fills the silhouette with a deep shade that catches a cool inner sheen close to its edge;
 * mode 1 draws the luminous rim along that edge as layered bands with a soft halo and
 * twinkling frost glints, breathing and swaying in the wind.
 */
export const litShadowEdge = defineShape({
  name: 'lit-shadow-edge',
  about: 'A cast pine shadow on snow, filled dark (mode 0) or ringed with a glowing edge (mode 1).',
  params: {
    mode: 0,
    spread: 0.95,
    thickness: 0.075,
    halo: 0.34,
    sway: 0.085,
    phase: 0,
    pulse: 0.45,
    sheen: 0.62,
  },
  glsl: `// One triangular bough: root edge at xb of half-breadth w, tapering to a tip at xa.
float litBough(vec2 q, float xb, float xa, float w) {
  float l = max(xa - xb, 1e-4);
  float side = (abs(q.y) * l + w * (q.x - xa)) * inversesqrt(l * l + w * w);
  return max(xb - q.x, side);
}
float litSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// Signed distance (in design units) to the layered pine silhouette, sheared by the wind toward its tip.
float litPine(vec2 uv) {
  float along = clamp((uv.x + 0.48) / 1.20, 0.0, 1.0);
  float bend = along * along * (3.0 - 2.0 * along);
  float wave = sin(6.2831853 * U + p_phase) + 0.32 * sin(12.56637 * U + 2.6 * uv.x + p_phase * 1.7);
  vec2 q = vec2(uv.x, uv.y - p_sway * bend * wave + 0.006 * sin(21.0 * uv.x + p_phase * 1.3 + 6.2831853 * U));
  float sp = p_spread;
  float d = litBough(q, -0.48, -0.08, 0.50 * sp);
  d = litSmin(d, litBough(q, -0.24, 0.16, 0.40 * sp), 0.028);
  d = litSmin(d, litBough(q, 0.02, 0.40, 0.30 * sp), 0.026);
  d = litSmin(d, litBough(q, 0.26, 0.60, 0.21 * sp), 0.024);
  d = litSmin(d, litBough(q, 0.45, 0.72, 0.12 * sp), 0.022);
  vec2 tp = abs(vec2(uv.x + 0.55, uv.y)) - vec2(0.17, 0.036);
  float trunk = length(max(tp, 0.0)) + min(max(tp.x, tp.y), 0.0);
  d = litSmin(d, trunk, 0.022);
  // a slight uneven roughness like the tips of snow-dusted branches
  d += 0.010 * (vnoise(q * 9.0 + vec2(p_phase, PLAY * 5.0)) - 0.5);
  return d;
}
vec4 shape(vec2 uv) {
  // The silhouette is drawn in a design space inset from the quad, leaving room for its halo and sparkles.
  float d = litPine(uv * 1.33) / 1.33;
  if (p_mode < 0.5) {
    // The shadow body: deep shade that warms to a cool inner sheen close to the rim.
    float a = fill(d);
    float inner = smoothstep(-0.062, -0.005, d);
    float grain = vnoise(uv * 7.0 + vec2(PLAY * 11.0, p_phase)) - 0.5;
    float shade = clamp(inner * p_sheen + 0.1 * grain, 0.0, 1.0);
    return vec4(mix(c0, c1, shade), a);
  }
  // The glowing edge: crisp layered bands (accent sheath, primary line, hot core) and a soft halo.
  float S = max(SIZE.x, 1e-4);
  float breathe = 0.5 + 0.5 * sin(6.2831853 * U + p_phase);
  float swell = 1.0 + p_pulse * (breathe - 0.5) * 1.1;
  float w = p_thickness * 0.5 * swell / S;
  if (PIXEL > 0.0) w = max(w, PIXEL * 0.55);
  float haloR = max(p_halo, 0.01) / S;
  float soft = smoothstep(0.18, 0.32, EDGE);
  float r = abs(d);
  float cover = stroke(d, w * 1.7);
  float sheathT = smoothstep(w * 0.95, w * 1.35, r);
  float hotT = 1.0 - smoothstep(w * 0.34, w * 0.66, r);
  vec3 band = mix(c0, c1, sheathT);
  band = mix(band, c2, hotT);
  float gateOut = smoothstep(w * 0.1, w * 0.9, d);
  float gateIn = 1.0 - smoothstep(-w * 0.9, -w * 0.1, d);
  float glowOut = gateOut * halo(max(d - w * 0.4, 0.0), haloR);
  float glowIn = gateIn * halo(max(-d - w * 0.4, 0.0), haloR * 0.7) * 0.32;
  float dim = 0.86 + 0.34 * p_pulse * (breathe - 0.5);
  float aGlow = soft * max(glowOut, glowIn) * dim;
  vec3 glowCol = mix(c0, c1, clamp(d / max(haloR, 1e-3), 0.0, 1.0));
  vec3 col = mix(glowCol, band, cover);
  float alpha = max(cover, aGlow);
  // twinkling frost glints pinned just outside the glowing line, in soft themes only
  if (soft > 0.02) {
    vec2 cellF = uv * 22.0;
    vec2 cell = floor(cellF);
    vec2 fr = fract(cellF) - 0.5;
    float h = hash21(cell + p_phase * 7.13);
    vec2 jit = (vec2(hash21(cell + 11.3), hash21(cell + 17.7)) - 0.5) * 0.5;
    float dot0 = smoothstep(0.16, 0.02, length(fr - jit));
    float beat = pow(max(sin(6.2831853 * (2.0 * U + h * 3.0) + p_phase), 0.0), 6.0);
    float onEdge = 1.0 - smoothstep(0.0, 0.075 / S, abs(d - w * 0.9));
    float tw = dot0 * beat * onEdge * step(0.5, h) * soft;
    col = mix(col, c2, tw);
    alpha = max(alpha, tw);
  }
  return vec4(col, alpha);
}`,
});
