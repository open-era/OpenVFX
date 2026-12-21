import { defineShape } from '../core/define.ts';

// Shared blister layout so the puffed domes on the bread and the glowing contours around them sit on exactly the
// same rings. The bread needs at most six blisters, and its shader loops over six slots.
const LAYOUT = `
float blisterA(float i, float count, float grain) {
  return 0.165 * pow(6.0 / max(count, 1.0), 0.25) * (1.0 + 0.22 * sin(i * 1.9 + grain));
}
vec2 blisterAt(float i, float count, float phase) {
  float th = phase + i * 2.39996323;
  float rr = 0.62 * sqrt((i + 0.5) / max(count, 1.0));
  return rr * vec2(cos(th), sin(th));
}
float rimPhaseAt(float i, float phase) {
  return phase * 1.7 + i * 1.31;
}
float rimProfile(float th, float ph, float wob) {
  return 1.0 + wob * (0.52 * sin(3.0 * th + ph) + 0.26 * sin(5.0 * th + 1.7 * ph) + 0.14 * sin(2.0 * th + 2.4 * ph) + 0.08 * sin(7.0 * th + 0.7 * ph));
}
float rimSigned(vec2 uv, float radius, float ph, float wob) {
  float th = atan(uv.y, uv.x);
  float r = length(uv);
  float R = radius * rimProfile(th, ph, wob);
  float R1 = radius * rimProfile(th + 0.02, ph, wob);
  float R2 = radius * rimProfile(th - 0.02, ph, wob);
  float slope = (R1 - R2) / (0.04 * max(R, 1e-4));
  return (r - R) / sqrt(1.0 + slope * slope);
}
float rimCut(float th, float start, float trace, float R) {
  float ua = fract((th - start) / 6.2831853 + 1.0);
  float full = smoothstep(0.985, 0.999, trace);
  float feather = clamp(0.035 / max(6.2831853 * R, 0.12), 0.004, 0.09);
  float softCut = smoothstep(0.0, feather, ua) * (1.0 - smoothstep(trace - feather, trace + feather, ua));
  float hardCut = step(ua, trace);
  float cut = mix(softCut, hardCut, step(EDGE, 0.2));
  return mix(cut, 1.0, full);
}
`;

export const blisterBread = defineShape({
  name: 'blister-bread',
  about: 'A round griddled flatbread with a rolled crust and raised toasted blisters laid out on a golden-angle spiral.',
  params: { depth: 0.56, wide: 1.06, grain: 0.5, toast: 1, count: 5, phase: 0, wobble: 0.18 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / p_wide, (uv.y - 0.04) / p_depth);
  vec2 g = vec2(p_grain * 7.3, p_grain * 2.9);
  float edge = (vnoise(q * 4.1 + g) - 0.5) * 0.10 + (vnoise(q * 11.0 + g) - 0.5) * 0.032;
  float rimD = length(q) - 0.895 + edge;
  float baseD = length(q + vec2(0.0, 0.10)) - 0.888 + edge;
  float d = min(rimD, baseD);
  float dome = 0.0;
  float ring = 0.0;
  float glint = 0.0;
  float puff = 0.0;
  float sideLit = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float act = step(fi, p_count - 0.5);
    float a = blisterA(fi, p_count, p_grain);
    vec2 c = blisterAt(fi, p_count, p_phase);
    vec2 rel = q - c;
    float rr = length(rel);
    float th = atan(rel.y, rel.x);
    float R = a * rimProfile(th, rimPhaseAt(fi, p_phase), p_wobble);
    float inside = fillw(rr - R, 0.12) * act;
    float k = clamp(rr / max(R, 1e-4), 0.0, 1.0);
    float charBand = smoothstep(0.58, 0.88, k) * (1.0 - smoothstep(0.94, 1.03, k));
    float spot = 1.0 - smoothstep(0.0, 0.52, length(rel + vec2(0.24, -0.30) * R));
    float li = clamp(0.5 + 0.5 * dot(rel / max(rr, 1e-4), vec2(-0.45, 0.89)), 0.0, 1.0);
    dome = max(dome, inside * (1.0 - k * k));
    ring = max(ring, inside * charBand);
    glint = max(glint, inside * spot);
    puff = max(puff, inside * smoothstep(0.0, 0.45, k) * (1.0 - smoothstep(0.55, 0.95, k)));
    sideLit = max(sideLit, inside * mix(li, 0.5, smoothstep(0.85, 1.0, k)));
  }
  float flour = vnoise(q * 17.0 + g);
  float crumb = vnoise(q * 49.0 + g);
  float toast = clamp(p_toast, 0.0, 2.0);
  vec3 lightCol = min(c2 * 1.45, vec3(1.0));
  vec3 charCol = mix(c1, c2, 0.24 + 0.32 * crumb) * 0.58;
  float shade = 0.26 + 0.26 * flour + 0.14 * q.y;
  vec3 dough = mix(c0, mix(c1, c2, 0.22), clamp(shade, 0.0, 1.0)) * (0.88 + 0.14 * crumb);
  dough = mix(dough, mix(c0, lightCol, 0.34), 0.42 * dome * sideLit);
  dough = mix(dough, charCol, 0.30 * dome * (1.0 - sideLit));
  dough = mix(dough, charCol, clamp(ring * 0.85 * toast, 0.0, 0.92));
  dough = mix(dough, lightCol, clamp(glint * 0.52 * toast, 0.0, 0.82));
  float freckle = smoothstep(0.58, 0.90, vnoise(q * 8.5 + g)) * smoothstep(0.42, 0.80, flour);
  dough = mix(dough, charCol, clamp(freckle * 0.42 * toast, 0.0, 0.80));
  dough = mix(dough, charCol * 0.85, 0.25 * puff * toast);
  float rimToast = smoothstep(-0.16, -0.015, rimD);
  dough = mix(dough, charCol, clamp(rimToast * 0.34 * toast, 0.0, 0.62));
  float toastPatch = smoothstep(0.50, 0.82, vnoise(q * 3.1 + g * 1.7));
  dough = mix(dough, charCol * 1.1, clamp(toastPatch * 0.22 * toast, 0.0, 0.55));
  float side = smoothstep(-0.075, -0.01, rimD);
  vec3 crust = mix(c1 * 0.55, mix(c1, c2, 0.26) * 0.72, smoothstep(-0.045, 0.06, rimD));
  crust *= 0.86 + 0.26 * flour + 0.12 * crumb;
  vec3 col = mix(dough, crust, side);
  col *= 0.90 + 0.12 * smoothstep(-0.75, 0.35, q.y);
  return vec4(inked(col, d * 1.8), fillw(d, 0.16));
}`,
});

export const blisterContour = defineShape({
  name: 'blister-contour',
  about: 'A glowing band tracing around a blister rim, with a hot centre, coloured flanks and a bright sweeping head.',
  params: { radius: 0.36, phase: 0, wobble: 0.18, width: 1, trace: 1, start: 0, heat: 1, glow: 1 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  float th = atan(uv.y, uv.x);
  float R = p_radius * rimProfile(th, p_phase, p_wobble);
  float d = rimSigned(uv, p_radius, p_phase, p_wobble);
  float cut = rimCut(th, p_start, p_trace, R);
  float full = smoothstep(0.985, 0.999, p_trace);
  float da = mod(th - (p_start + p_trace * 6.2831853) + 3.14159265, 6.2831853) - 3.14159265;
  float head = exp(-da * da * 32.0) * (1.0 - full) * cut;
  float wBase = p_width * 0.045 * p_heat * (1.0 + 0.38 * head);
  float w = mix(wBase, max(wBase * 1.35, 1.1 * PIXEL), step(EDGE, 0.2));
  float on = step(0.0012, w) * step(0.004, p_heat);
  float band = stroke(d, w) * cut * on;
  float hot = stroke(d, w * 0.34) * cut * on;
  float flank = 1.0 - clamp(abs(d) / max(w, 1e-4), 0.0, 1.0);
  vec3 body = mix(mix(c0, c2, 0.22 * (1.0 - flank)), c1, clamp(hot * (0.34 + 0.30 * p_heat) + head * 0.55, 0.0, 1.0));
  return vec4(body, clamp(band, 0.0, 1.0));
}`,
});

export const blisterBloom = defineShape({
  name: 'blister-bloom',
  about: 'A soft accent halo around a glowing blister contour, drawn as a crisp outer rim in flat themes.',
  params: { radius: 0.36, phase: 0, wobble: 0.18, width: 1, trace: 1, start: 0, heat: 1, glow: 1 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  float th = atan(uv.y, uv.x);
  float R = p_radius * rimProfile(th, p_phase, p_wobble);
  float d = rimSigned(uv, p_radius, p_phase, p_wobble);
  float cut = rimCut(th, p_start, p_trace, R);
  float wBase = p_width * 0.045 * p_heat;
  float w = mix(wBase, max(wBase * 1.35, 1.1 * PIXEL), step(EDGE, 0.2));
  float on = step(0.0012, w) * step(0.004, p_heat);
  float soft = smoothstep(0.2, 0.6, EDGE);
  float reach = max(w * (2.2 + 1.8 * p_glow), 0.03);
  float haloA = halo(max(abs(d) - w * 0.7, 0.0), reach) * 1.05 * p_glow * cut * on * clamp(p_heat * 1.25, 0.0, 1.0);
  float skirtW = max(w * (1.28 + 0.34 * p_glow), 0.6 * PIXEL);
  float flatA = stroke(d, skirtW) * cut * on;
  float a = clamp(mix(flatA, haloA, soft), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.22 * soft * smoothstep(0.1, 0.8, haloA));
  return vec4(col, a);
}`,
});
