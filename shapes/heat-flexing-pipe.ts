import { defineShape } from '../core/define.ts';

/**
 * The metal pipe itself: a long horizontal barrel clamped by raised steel collars near both ends, sagging in the
 * middle as the heat softens it. `pass` 0 draws the brushed steel body with a scorched hot blush; `pass` 1 draws
 * only the incandescent band over the hottest stretch so the effect can paint it with its own roles.
 * c0 is the lit steel face (or the hottest glow in pass 1), c1 the shaded underside (or the warm rim in pass 1),
 * c2 the hot blush.
 */
export const flexPipe = defineShape({
  name: 'heat-flexing-pipe',
  about: 'A long steel pipe with clamped collars that sags in the middle from heat and carries a glowing hot band.',
  params: { pass: 0, bow: 0.16, radius: 0.105, heat: 0.7, spread: 0.55, sheen: 1, collar: 1 },
  glsl: `float pipeY(float x) {
  float r = clamp(x / 0.86, -1.0, 1.0);
  return -p_bow * (1.0 - r * r);
}
float pipeD(vec2 q) {
  float r = clamp(q.x / 0.86, -1.0, 1.0);
  float slope = p_bow * 2.0 * r / 0.86;
  float dh = abs(q.y - pipeY(q.x)) / sqrt(1.0 + slope * slope) - p_radius;
  return max(dh, abs(q.x) - 0.88);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float d = pipeD(q);
  float hw = max(p_spread * 0.5, 0.04);
  float t = q.x / hw;
  float hot = clamp(p_heat * exp(-t * t * 1.15), 0.0, 1.6);
  float yc = pipeY(q.x);
  float ny = clamp((q.y - yc) / max(p_radius, 0.015), -1.0, 1.0);

  // Raised steel collars clamp the barrel near both ends.
  float colX = 0.76;
  float colR = p_radius * (1.0 + 0.26 * p_collar);
  float colN = clamp((q.y - pipeY(colX)) / max(colR, 0.015), -1.0, 1.0);
  float colD = max(abs(abs(q.x) - colX) - 0.055 * p_collar, abs(q.y - pipeY(colX)) - colR);
  float colM = step(0.05, p_collar) * fillw(colD, 0.08);
  float dAll = min(d, colD);

  if (p_pass < 0.5) {
    // Brushed steel barrel: shaded underside to lit crown, with a bright reflected strip high on the curve.
    vec3 rgb = mix(c1, c0, smoothstep(-1.0, 0.72, ny));
    float sheen = fillw(abs(ny - 0.40) - 0.10, 0.13);
    rgb = mix(rgb, c0 * 1.26, p_sheen * 0.52 * sheen);
    rgb = mix(rgb, c1 * 0.72, 0.38 * fillw(ny + 0.7, 0.2));
    // Scorched hot blush spreading out from the heated middle.
    rgb = mix(rgb, c2, clamp(hot * (0.42 + 0.4 * smoothstep(-0.5, 0.6, ny)), 0.0, 0.92));
    // Collars read as a bright steel ring with a shadowed lower edge, and the pipe darkens just inboard of them.
    vec3 colRgb = mix(c1, c0, smoothstep(-1.0, 0.82, colN));
    colRgb = mix(colRgb, c0 * 1.2, 0.4 * fillw(abs(colN - 0.45) - 0.16, 0.14));
    colRgb = mix(colRgb, c1 * 0.68, 0.45 * fillw(colN + 0.7, 0.22));
    colRgb = mix(colRgb, c2, 0.28 * clamp(hot, 0.0, 1.0));
    rgb = mix(rgb, colRgb, colM);
    float shadowX = colX - 0.085 * p_collar;
    float shadow = step(0.05, p_collar) * fillw(abs(abs(q.x) - shadowX) - 0.06 * p_collar, 0.08);
    rgb = mix(rgb, c1 * 0.62, 0.42 * shadow * (1.0 - colM));
    return vec4(inked(rgb, dAll * 2.4), fillw(dAll, 0.11));
  }

  // Pass 1: incandescent band over the hottest stretch.
  float core = clamp(hot * 1.05 - 0.32 * abs(ny - 0.12), 0.0, 1.0);
  vec3 hrgb = mix(c1, c0, smoothstep(0.06, 0.92, core));
  hrgb = mix(hrgb, c0, 0.85 * fillw(abs(ny - 0.16) - 0.15, 0.22));
  float hotMask = mix(step(0.26, hot), smoothstep(0.10, 0.72, hot), EDGE);
  float band = fillw(dAll, 0.11) * hotMask;
  float aura = EDGE * (0.26 + 0.4 * clamp(hot, 0.0, 1.3)) * hotMask * halo(max(dAll, 0.0), 0.2);
  return vec4(hrgb, max(band, aura));
}`,
});

/**
 * Rising heat waves: a fan of wavy strokes lifting off the hot stretch of the pipe. Everything is periodic in U so
 * a looping play stays seamless. c0 is the hot foot, c1 the body, c2 the cooling tip.
 */
export const heatRipple = defineShape({
  name: 'heat-flexing-ripple',
  about: 'A fan of wavy rising heat strokes lifting off a hot surface, tallest in the middle and pinched at both ends.',
  params: { phase: 0, lanes: 5, reach: 0.5, rise: 0.72, width: 0.055, sway: 0.075 },
  glsl: `vec4 shape(vec2 uv) {
  float reach = clamp(p_reach, 0.05, 0.96);
  float lanes = clamp(p_lanes, 1.0, 6.0);
  float baseY = -0.14;
  float topY = clamp(p_rise, -0.04, 0.96);
  float d = 1.0;
  float h = 0.0;
  float pinch = 1.0;
  float laneSeed = floor(PLAY * 29.0) * 0.41;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, lanes);
    float center = (fi + 0.5) / lanes * 2.0 - 1.0;
    float topI = baseY + (topY - baseY) * (0.7 + 0.3 * (1.0 - abs(center)));
    float hi = clamp((uv.y - baseY) / max(topI - baseY, 0.05), 0.0, 1.0);
    float pi = pow(max(sin(3.14159 * hi), 0.0), 0.75);
    float halfW = max(p_width * (0.06 + 0.94 * pi), 0.55 * PIXEL);
    float laneX = center * reach;
    float ph = U * 6.2831853 + p_phase + fi * 1.93 + laneSeed;
    float wave = sin(hi * 6.4 - ph) * 0.7 + sin(hi * 14.2 - ph * 1.6 + fi * 0.9) * 0.3;
    float x = laneX + wave * p_sway * (0.2 + 0.8 * hi);
    float di = max(abs(uv.x - x) - halfW, max(baseY - uv.y, uv.y - topI));
    di = mix(1.0, di, on);
    if (di < d) {
      d = di;
      h = hi;
      pinch = pi * on;
    }
  }
  vec3 rgb = mix(c0, c1, smoothstep(0.0, 0.72, h));
  rgb = mix(rgb, c2, smoothstep(0.35, 1.0, h) * 0.85);
  float aura = EDGE * 0.32 * (0.4 + 0.6 * pinch) * halo(max(d, 0.0), 0.13);
  return vec4(inked(rgb, d * 3.0), max(fillw(d, 0.12), aura));
}`,
});
