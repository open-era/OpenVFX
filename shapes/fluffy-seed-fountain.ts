import { defineShape } from '../core/index.ts';

// A dandelion-like fluffy seed: a downy web with fine radiating bristles above a hanging seed.
export const fluffSeed = defineShape({
  name: 'fluff-seed',
  about: 'A fluffy seed head: a downy parachute fan of fine bristles with a small seed hanging at its foot.',
  params: { fan: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.16;
  float soft = smoothstep(0.2, 0.5, EDGE);
  float px = PIXEL * 1.16;
  vec2 hub = vec2(0.0, 0.04);
  vec2 d = q - hub;
  float r = length(d);
  float a = atan(d.x, d.y);
  float span = 1.12 * p_fan;
  float t = (a + span) / (2.0 * span);
  float inside = step(0.0, t) * step(t, 1.0);
  float n = 9.0;
  float ci = clamp(floor(t * n), 0.0, n - 1.0);
  float sa = -span + (ci + 0.5) * (2.0 * span / n);
  float da = a - sa;
  float along = r * cos(da);
  float perp = abs(r * sin(da) + 0.06 * r * r);
  float h = hash21(vec2(ci + SEED * 41.0, 3.7));
  float len = (0.62 + 0.2 * h) * p_fan;
  float w = max(mix(0.05, 0.02, clamp(along / max(len, 0.05), 0.0, 1.0)), px * 0.62);
  float fil = fillw(perp - w, 0.075) * inside * step(0.0, along) * step(along, len);
  float webR = (0.6 + 0.06 * cos(da * 3.0)) * p_fan;
  float web = fillw(r - webR, 0.17) * inside;
  vec2 bd = q - vec2(0.0, -0.43);
  float taper = mix(0.7, 1.16, smoothstep(-0.24, 0.16, bd.y));
  float bodyD = length(vec2(bd.x / taper, bd.y)) - 0.165;
  float body = fillw(bodyD, 0.16);
  float stemW = max(0.03, px * 0.5);
  float stemD = max(abs(q.x) - stemW, max(-0.3 - q.y, q.y - 0.05));
  float stem = fillw(stemD, 0.09);
  vec3 col = mix(mix(c2, c1, (1.0 - smoothstep(0.24, 0.5, r))), c0, (1.0 - smoothstep(0.1, 0.26, r)));
  col = mix(col, c0, fil * 0.8);
  col = mix(col, mix(c2, c0, 0.35), stem * 0.9);
  vec3 bodyCol = inked(mix(c2, c0, (1.0 - smoothstep(-0.15, 0.03, bd.y))), bodyD * 0.86);
  col = mix(col, bodyCol, body);
  float cover = max(max(fil, web), max(body, stem));
  float haloA = soft * 0.42 * halo(max(r - 0.3, 0.0), 0.44);
  col = mix(mix(c0, c1, 0.45), col, smoothstep(0.0, 0.06, cover));
  cover = max(cover, haloA);
  return vec4(col, cover);
}`,
});

// The fountain's spray crown: beads of water marching out along a fan of fine jets from a frothy hub.
export const sprayPlume = defineShape({
  name: 'spray-plume',
  about: 'A fan of fountain spray: small bright beads travelling outward along fine jets from a frothy hub.',
  params: { fan: 1, flow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.16;
  float px = PIXEL * 1.16;
  vec2 hub = vec2(0.0, -0.06);
  vec2 d = q - hub;
  float r = length(d);
  float a = atan(d.x, d.y);
  float span = 1.1 * p_fan;
  float t = (a + span) / (2.0 * span);
  float inside = step(0.0, t) * step(t, 1.0);
  float n = 11.0;
  float ci = clamp(floor(t * n), 0.0, n - 1.0);
  float sa = -span + (ci + 0.5) * (2.0 * span / n);
  float da = a - sa;
  float along = r * cos(da);
  float perp = abs(r * sin(da) + 0.045 * r * r);
  float h1 = hash21(vec2(ci + SEED * 53.0, 11.3));
  float len = (0.5 + 0.28 * h1) * p_fan;
  float sw = max(mix(0.055, 0.018, clamp(along / 0.42, 0.0, 1.0)), px * 0.6);
  float stream = fillw(perp - sw, 0.08) * inside * step(0.0, along) * step(along, 0.44);
  float spacing = 0.19;
  float shift = fract(U * p_flow + h1 * 0.83);
  float sAlong = along / spacing - shift;
  float k = floor(sAlong + 0.5);
  float beadAlong = (k + shift) * spacing;
  float beadR = (0.068 - 0.022 * clamp(beadAlong / max(len, 0.05), 0.0, 1.0)) * (0.7 + 0.5 * hash21(vec2(mod(k, 13.0) + ci * 7.0 + SEED * 17.0, 2.1)));
  beadR = max(beadR, px * 0.55);
  float beadD = length(vec2(perp, along - beadAlong)) - beadR;
  float beads = fillw(beadD, 0.09) * inside * step(0.06, beadAlong) * step(beadAlong, len);
  float hubD = r - (0.15 + 0.03 * sin(a * 5.0 + SEED * 13.0));
  float hubF = fillw(hubD, 0.14);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.4, r));
  col = mix(col, c2, smoothstep(0.36, 0.78, r + 0.08 * h1));
  float cover = max(max(stream, beads), hubF);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float haloA = soft * 0.34 * halo(max(r - 0.28, 0.0), 0.42);
  cover = max(cover, haloA);
  return vec4(col, cover);
}`,
});

// A shallow pool on the ground: two ripple rings spreading out from the fountain's splash, with froth at the nozzle.
export const fountainPool = defineShape({
  name: 'fountain-pool',
  about: 'A shallow water pool with two ripple rings spreading outward and a frothy splash at the centre.',
  params: { width: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float px = PIXEL;
  float cover = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 2; ++i) {
    float ph = fract(U * 2.0 + float(i) * 0.5);
    float rr = mix(0.2, 0.84, ph);
    float w = max(p_width, px) * (1.0 - ph) * smoothstep(0.0, 0.08, ph);
    float d = abs(r - rr) - w * 0.5;
    float ring = fillw(d, 0.07);
    col = mix(col, mix(c0, c1, smoothstep(0.0, 0.55, ph)), ring);
    cover = max(cover, ring);
  }
  float a = atan(uv.y, uv.x + 0.00001);
  float fr = 0.085 + 0.02 * sin(U * 12.566371) + 0.022 * cos(a * 5.0 + SEED * 9.0);
  float froth = fillw(r - fr, 0.12);
  col = mix(col, mix(c2, c0, smoothstep(0.0, 0.12, r)), froth);
  cover = max(cover, froth);
  float soft = smoothstep(0.2, 0.5, EDGE);
  cover = max(cover, soft * 0.14 * halo(max(r - 0.3, 0.0), 0.34));
  return vec4(col, cover);
}`,
});
