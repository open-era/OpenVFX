import { defineShape } from '../core/define.ts';

/**
 * A woven laundry basket seen from slightly above: a tapered tub with a cross-woven wall and an elliptical mouth.
 * `front: 0` draws the body and the shaded mouth behind the load; `front: 1` draws the near wall and lip that
 * overlap whatever spills out.
 */
export const laundryBasket = defineShape({
  name: 'laundry-basket',
  about: 'A woven laundry basket with a checkered rib wall, a shaded open mouth and a raised front lip.',
  params: { front: 0, slats: 8, bands: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float yb = -0.90;
  float cy = 0.56;
  float rx = 0.88;
  float ry = 0.20;
  float lip = 0.085;
  float bx = abs(uv.x);
  float t = clamp((uv.y - yb) / (cy - yb), 0.0, 1.0);
  float w = mix(0.60, rx, t);
  float span = sqrt(max(0.0, 1.0 - (uv.x / rx) * (uv.x / rx)));
  float dE = (length(vec2(uv.x / rx, (uv.y - cy) / ry)) - 1.0) * ry;
  float yLow = cy - ry * span;
  float dBody = max(max(bx - w, yb - uv.y), uv.y - (cy + ry * span));
  // Checker weave across the outer wall.
  float cols = max(1.0, floor(p_slats + 0.5));
  float fx = ((uv.x / max(w, 0.05) + 1.0) * 0.5) * cols;
  float fy = (uv.y - yb) * p_bands / 1.46;
  float cell = mod(floor(fx) + floor(fy), 2.0);
  float seamX = min(fract(fx), 1.0 - fract(fx));
  float seamY = min(fract(fy), 1.0 - fract(fy));
  float groove = (1.0 - smoothstep(0.0, 0.10, min(seamX, seamY)));
  float shade = 0.74 + 0.26 * (1.0 - bx / max(w, 0.05));
  vec3 weave = mix(c0, c1, cell) * (1.0 - 0.42 * groove) * shade;
  if (p_front > 0.5) {
    // Near wall and the raised lip along the lower arc of the mouth.
    float dF = max(max(bx - w, yb - uv.y), uv.y - (yLow + lip));
    vec3 dye = weave;
    dye = mix(dye, c2, fillw(uv.y - yLow - lip, 0.10));
    dye = mix(dye, c2 * 1.16, fillw(uv.y - (yLow + lip * 0.55), 0.06) * 0.65);
    return vec4(inked(dye, dF), fill(dF));
  }
  // Far side: outer weave, shaded open mouth, and the inner rim lip.
  float inside = fillw(dE, 0.10);
  float depth = clamp((uv.y - cy) / ry, -1.0, 1.0);
  vec3 inner = mix(c1 * 0.46, c1 * 0.84, smoothstep(-1.0, 1.0, depth));
  vec3 dye = mix(weave, inner, inside);
  float lipRing = fillw(abs(dE) - 0.05, 0.12);
  dye = mix(dye, c2, lipRing * inside);
  return vec4(inked(dye, dBody), fill(dBody));
}`,
});

/** One tumbling sock: a knit leg with a folded cuff, two bands, a contrasting heel and toe, bending at the ankle. */
export const tumbleSock = defineShape({
  name: 'tumble-sock',
  about: 'A soft single sock with a cuff, two stripes, a heel patch and a toe cap, bending at the ankle as it tumbles.',
  params: { bend: 0.36, foot: 0.62, cuff: 0.25, stripe: 0.052 },
  glsl: `float sockCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sockUnion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  // Sock geometry is authored at full size in q, then shrunk so the ink outline stays inside the quad.
  float sc = 0.80;
  vec2 q = uv / sc;
  float bend = clamp(p_bend, -0.15, 1.35);
  vec2 ankle = vec2(-0.17, -0.21);
  vec2 top = vec2(-0.17, 0.82);
  vec2 dir = vec2(cos(bend), -sin(bend));
  vec2 toe = ankle + dir * p_foot;
  float leg = sockCapsule(q, ankle, top, 0.292);
  float foot = sockCapsule(q, ankle + dir * 0.05, toe, 0.296);
  float d = sockUnion(leg, foot, 0.13);
  // Heel bulge at the back of the ankle.
  d = sockUnion(d, length(q - (ankle + vec2(-0.115, -0.02))) - 0.285, 0.10);
  // Knit shading and ribs along the leg.
  float rib = 0.89 + 0.11 * cos((q.x + 0.17) * 36.0);
  float light = 0.80 + 0.20 * smoothstep(-0.80, 0.36, q.y - 0.34 * q.x);
  vec3 dye = c0 * rib * light;
  // Contrasting toe cap, heel patch, cuff and two stripes below it.
  dye = mix(dye, c1, fillw(length(q - toe) - 0.325, 0.13));
  dye = mix(dye, c2, fillw(length(q - (ankle + vec2(-0.155, -0.055))) - 0.245, 0.12));
  float yCuff = 0.82 - p_cuff;
  dye = mix(dye, c1, fillw(yCuff - q.y, 0.14));
  float bands = min(abs(q.y - (yCuff - 0.085)), abs(q.y - (yCuff - 0.185))) - p_stripe * 0.5;
  dye = mix(dye, c2, fillw(bands, 0.10));
  float duv = d * sc;
  return vec4(inked(dye, duv * 1.35), fillw(duv, 0.30));
}`,
});
