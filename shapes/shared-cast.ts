import { defineShape } from '../core/define.ts';

// Fold the floor about the moving centre line. Taking the nearer of the two
// identical projections this way gives one umbra, even while the legs overlap.
export const sharedCast = defineShape({
  name: 'shared-cast',
  about: 'Two human shadows peel apart from crown to heel in a single pool of light.',
  params: { layer: 0, heads: 0, heels: 0, lean: 0, build: 1, fringe: 0.06, reach: 1 },
  glsl: `float castLimb(vec2 q, vec2 a, vec2 b, float r, float endR) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v*t) - mix(r, endR, t);
}
vec4 shape(vec2 uv) {
  float y = uv.y + 0.77;
  float h = clamp(y / 1.54, 0.0, 1.0);
  float x = abs(uv.x - p_lean * h);
  float gap = mix(p_heels, p_heads, h);
  float dx = x - gap;
  if (p_layer < 0.5) {
    // A single widening shaft of light stays under both projections.
    float halfSpan = min(0.90, (0.42 + 0.10*h) * p_reach + gap * 0.9);
    vec2 floorUV = vec2(x / halfSpan, (uv.y + 0.012) / 0.98);
    float d = length(floorUV * floorUV) - 0.97;
    float hot = 1.0 - smoothstep(0.08, 0.95, abs(floorUV.x));
    vec3 light = mix(c1, c0, hot * (1.0 - h * 0.45));
    light = mix(light, c2, (1.0 - h) * (0.45 + 0.55*hot));
    return vec4(light, fillw(d, 0.4) * (1.0 - EDGE * smoothstep(-0.97, 0.0, d)));
  }
  // Wider shoulders at the far end of the projection, tapering to the feet.
  vec2 q = vec2(abs(dx) / p_build, y);
  float head = length((q - vec2(0.0, 1.385)) * vec2(1.12, 0.95)) - 0.132;
  float neck = castLimb(q, vec2(0.0, 1.14), vec2(0.0, 1.30), 0.085, 0.058);
  float chest = castLimb(q, vec2(0.0, 0.71), vec2(0.0, 1.025), 0.128, 0.174);
  // The inner arm tucks toward the hip as the two hands let go.
  float tuck = smoothstep(0.04, 0.24, -dx) * smoothstep(0.1, 0.29, gap);
  float hand = 0.302 - 0.069 * tuck;
  float elbow = 0.253 - 0.019 * tuck;
  float arm = castLimb(q, vec2(0.128, 1.08), vec2(elbow, 0.841), 0.072, 0.047);
  float wrist = castLimb(q, vec2(elbow, 0.841), vec2(hand, 0.621), 0.047, 0.038);
  float thigh = castLimb(q, vec2(0.057, 0.699), vec2(0.095, 0.37), 0.083, 0.057);
  float shin = castLimb(q, vec2(0.095, 0.37), vec2(0.126, 0.045), 0.057, 0.038);
  float toe = length((q - vec2(0.136, 0.02)) * vec2(0.72, 1.3)) - 0.048;
  float contact = length(vec2(q.x * 0.245, y + 0.006)) - 0.045;
  float d = min(contact, min(min(head, neck), min(min(arm, wrist), min(chest, min(thigh, min(shin, toe))))));
  float w = p_fringe * (0.37 + h);
  if (p_layer < 1.5) {
    float edge = smoothstep(0.0, w, d);
    vec3 rim = mix(c0, c1, edge);
    rim = mix(rim, c2, smoothstep(0.0, 0.25, -dx) * (1.0 - edge));
    return vec4(rim, fillw(d - w, 0.12) * (1.0 - EDGE * edge));
  }
  vec3 shade = mix(c1, c0, h * h);
  shade = mix(shade, c2, 0.31 * smoothstep(-0.055, 0.0, d));
  return vec4(inked(shade * (0.12 + 0.18*h), d * 3.0), fillw(d, 0.095));
}`,
});
