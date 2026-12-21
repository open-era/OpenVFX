import { defineShape } from '../core/define.ts';

export const tubeOptics = defineShape({
  name: 'glass-tube-refraction',
  about: 'Hollow cylindrical lenses, a ray turning at each wall, its spectral envelope and the focal streaks on the glass.',
  params: { count: 3, height: 0.56, thickness: 0.64, bend: 0.14, spread: 0.31, width: 0.035, travel: 0.37, fin: 0, phase: 0, calm: 0, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 1.06 / p_count;
  float r = pitch * p_thickness * 0.5;
  float t = U * 6.2831853 + p_phase;
  float motion = 1.0 - 0.89 * p_calm;
  // Leave room around the deflected fan for its soft fringe at wide settings.
  float x = uv.x * 1.18;
  float y = uv.y * 1.18;
  float i = clamp(floor((x + 0.59) / pitch), 0.0, p_count - 1.0);
  float cx = -0.59 + (i + 0.5) * pitch;
  float dx = x - cx;
  float side = 1.0 - 2.0 * mod(i, 2.0);
  float h = p_height * (0.89 + 0.11 * cos(5.1 * cx + 0.35 * sin(p_phase)));
  float rise = 0.055 * sin(4.8 * cx + p_phase);
  float v = (y - rise) / h;
  float sheen = sin(t + i * 1.6) * motion;
  if (p_pass < 0.5) {
    // A bowed centreline and taper turn the same tube section into a gill lamella.
    float bow = p_fin * pitch * (0.11 - 0.55 * v * v);
    float radius = r * mix(1.0, max(0.02, 0.82 - 0.81 * v * v), p_fin);
    float z = (dx - bow) / radius;
    float endX = dx + 0.44 * p_fin * pitch;
    float endR = r * max(0.02, 1.0 - 0.99 * p_fin);
    float lip = max(0.006, endR * 0.44);
    float top = length(vec2(endX / endR, (y - rise - h) / lip));
    float bottom = length(vec2(endX / endR, (y - rise + h) / lip));
    float wall = abs(dx - bow) - radius;
    float body = max(wall, abs(y - rise) - h);
    float rim = min(abs(top - 0.87), abs(bottom - 0.87)) * r;
    float mouth = (1.0 - p_fin) * fillw((top - 0.77) * lip, 0.035);
    float edge = max(max(0.012, 0.18 * r), PIXEL);
    float outline = stroke(abs(wall + edge * 0.45), edge) * fillw(abs(y - rise) - h, 0.04);
    float rings = (1.0 - p_fin) * stroke(rim, edge * 1.7);
    float streak = abs(z + 0.53 - 0.085 * sheen);
    float shine = (1.0 - smoothstep(0.055, 0.17, streak)) * (1.0 - smoothstep(0.65, 0.92, abs(v + 0.12 * sheen)));
    float band = (1.0 - smoothstep(0.1, 0.26, abs(z - 0.57))) * (0.38 + 0.3 * cos(v * 4.0 - t * motion));
    float glass = fillw(body, 0.06) * (1.0 - mouth);
    float tint = max(shine, band);
    float coverage = EDGE > 0.2 ? 0.12 + 0.27 * z * z + tint * 0.55 : step(0.38, tint);
    float a = max(glass * clamp(coverage + p_fin * 0.6, 0.0, 1.0), max(rings, outline * (1.0 - mouth)));
    vec3 col = mix(c0, c1, clamp(0.36 - z * 0.32 + tint * 0.45, 0.0, 1.0));
    col = mix(col, c2, clamp(0.7 * shine + rings * (0.55 - 0.42 * dx / r), 0.0, 1.0));
    return vec4(col, a);
  }

  // Smoothly steer the incident ray. Across an air gap the previous exit
  // and the next entrance share a height, even when the lens count changes.
  float first = -0.59 + pitch * 0.5 - r;
  float last = 0.47 - pitch * 0.5 + r;
  float outside = max(0.0, x - last);
  float drift = 0.056 * sin(p_phase + 0.7) + motion * 0.083 * sin(t * 1.4);
  float turn = p_bend * (0.9 + 0.1 * motion * cos(t * 1.7));
  float across = clamp(dx / r, -1.0, 1.0);
  float axis = drift + side * turn * across + 0.46 * max(first - x, 0.0) - side * 0.48 * outside;
  float slope = abs(dx) < r ? min(1.55, turn / r) : 0.0;
  float d = abs(y - axis) / sqrt(1.0 + slope * slope);
  float fan = outside / (0.99 - last);
  float progress = (x + 0.99) / 1.98;
  float arrival = 0.075 + progress * p_travel * mix(1.0, 0.24, p_calm);
  float on = smoothstep(arrival, arrival + 0.065, U) * (1.0 - smoothstep(0.65 + progress * 0.13, 0.81 + progress * 0.1, U));
  float taper = smoothstep(0.0, 0.13, 1.0 - abs(x));
  float w = p_width * on * taper;
  if (w < 0.0005) return vec4(c0, 0.0);
  if (p_pass < 1.5) {
    float split = p_fin * smoothstep(first - 0.05, first + 0.17, x);
    float opening = (p_spread * fan + 0.025 * progress) * on * taper + w * (1.35 + 0.95 * split);
    float q = (y - axis) / (opening * sqrt(1.0 + slope * slope));
    vec3 spectrum = mix(c0, c1, smoothstep(-0.85, 0.0, q));
    spectrum = mix(spectrum, c2, smoothstep(0.0, 0.85, q));
    float lanes = 1.0 - smoothstep(0.18, 0.46, abs(fract(q * 2.55 + 0.5) - 0.5));
    float bands = EDGE > 0.2 ? 0.32 + lanes * 0.68 : step(0.16, lanes + 1.0 - smoothstep(0.22, 0.52, fan));
    float cover = fillw(d - opening, 0.09) * mix(1.0, bands, smoothstep(0.0, 0.32, fan));
    float aura = EDGE > 0.2 ? 0.32 * halo(max(0.0, d - opening), w * 2.9) : 0.0;
    return vec4(spectrum, max(cover, aura));
  }
  if (p_pass < 2.5) {
    float hot = 1.0 - smoothstep(0.0, 0.1, U - arrival);
    float shaft = w * (0.73 + 0.32 * hot) * (1.0 - 0.65 * fan);
    vec3 col = mix(c0, c1, smoothstep(0.1, 1.2, d / shaft) * 0.74);
    return vec4(col, fillw(d - shaft, 0.028));
  }
  float wallX = abs(dx) - r;
  float wallY = y - drift - side * turn * sign(dx);
  float flare = on * (0.78 + 0.22 * sheen) * sqrt(p_width / 0.035);
  vec2 f = abs(vec2(wallX, wallY));
  float diamond = f.x * 1.9 + f.y * 0.53;
  float spot = fillw(diamond - 0.069 * flare, 0.035);
  float bloom = EDGE > 0.2 ? 0.58 * halo(length(f * vec2(1.3, 0.63)), 0.12 * flare) : 0.0;
  return vec4(mix(c0, c1, smoothstep(0.01, 0.09, diamond)), max(spot, bloom));
}`,
});

/**
 * One lens cell of the same optics: the identical shading of tubeOptics, addressed to a single tube's strip of
 * the panel (index, cell centre xc and half width hw in shader units) so each hollow tube can stand in space
 * as its own upright, depth-placed plate. The rays' steering, spectrum, shaft and flares still span the cells.
 */
export const tubeWall = defineShape({
  name: 'glass-tube-refraction-wall',
  about: 'One hollow cylindrical lens of the array, its spectral fan, the ray turning at its wall and the flare on its glass.',
  params: { count: 3, height: 0.56, thickness: 0.64, bend: 0.14, spread: 0.31, width: 0.035, travel: 0.37, fin: 0, phase: 0, calm: 0, pass: 0, index: 0, xc: -0.413, hw: 0.177 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 1.06 / p_count;
  float r = pitch * p_thickness * 0.5;
  float t = U * 6.2831853 + p_phase;
  float motion = 1.0 - 0.89 * p_calm;
  // The tube this cell belongs to: identical shading to tubeOptics, mapped onto the cell's own strip.
  float i = p_index;
  float cx = -0.59 + (i + 0.5) * pitch;
  float rise = 0.055 * sin(4.8 * cx + p_phase);
  float x = p_xc + uv.x * p_hw;
  float y = rise + uv.y * 1.18;
  float dx = x - cx;
  float side = 1.0 - 2.0 * mod(i, 2.0);
  float h = p_height * (0.89 + 0.11 * cos(5.1 * cx + 0.35 * sin(p_phase)));
  float v = (y - rise) / h;
  float sheen = sin(t + i * 1.6) * motion;
  if (p_pass < 0.5) {
    // A bowed centreline and taper turn the same tube section into a gill lamella.
    float bow = p_fin * pitch * (0.11 - 0.55 * v * v);
    float radius = r * mix(1.0, max(0.02, 0.82 - 0.81 * v * v), p_fin);
    float z = (dx - bow) / radius;
    float endX = dx + 0.44 * p_fin * pitch;
    float endR = r * max(0.02, 1.0 - 0.99 * p_fin);
    float lip = max(0.006, endR * 0.44);
    float top = length(vec2(endX / endR, (y - rise - h) / lip));
    float bottom = length(vec2(endX / endR, (y - rise + h) / lip));
    float wall = abs(dx - bow) - radius;
    float body = max(wall, abs(y - rise) - h);
    float rim = min(abs(top - 0.87), abs(bottom - 0.87)) * r;
    float mouth = (1.0 - p_fin) * fillw((top - 0.77) * lip, 0.035);
    float edge = max(max(0.012, 0.18 * r), PIXEL);
    float outline = stroke(abs(wall + edge * 0.45), edge) * fillw(abs(y - rise) - h, 0.04);
    float rings = (1.0 - p_fin) * stroke(rim, edge * 1.7);
    float streak = abs(z + 0.53 - 0.085 * sheen);
    float shine = (1.0 - smoothstep(0.055, 0.17, streak)) * (1.0 - smoothstep(0.65, 0.92, abs(v + 0.12 * sheen)));
    float band = (1.0 - smoothstep(0.1, 0.26, abs(z - 0.57))) * (0.38 + 0.3 * cos(v * 4.0 - t * motion));
    float glass = fillw(body, 0.06) * (1.0 - mouth);
    float tint = max(shine, band);
    float coverage = EDGE > 0.2 ? 0.12 + 0.27 * z * z + tint * 0.55 : step(0.38, tint);
    float a = max(glass * clamp(coverage + p_fin * 0.6, 0.0, 1.0), max(rings, outline * (1.0 - mouth)));
    vec3 col = mix(c0, c1, clamp(0.36 - z * 0.32 + tint * 0.45, 0.0, 1.0));
    col = mix(col, c2, clamp(0.7 * shine + rings * (0.55 - 0.42 * dx / r), 0.0, 1.0));
    return vec4(col, a);
  }

  // Smoothly steer the incident ray. Across an air gap the previous exit
  // and the next entrance share a height, even when the lens count changes.
  float first = -0.59 + pitch * 0.5 - r;
  float last = 0.47 - pitch * 0.5 + r;
  float outside = max(0.0, x - last);
  float drift = 0.056 * sin(p_phase + 0.7) + motion * 0.083 * sin(t * 1.4);
  float turn = p_bend * (0.9 + 0.1 * motion * cos(t * 1.7));
  float across = clamp(dx / r, -1.0, 1.0);
  float axis = drift + side * turn * across + 0.46 * max(first - x, 0.0) - side * 0.48 * outside;
  float slope = abs(dx) < r ? min(1.55, turn / r) : 0.0;
  float d = abs(y - axis) / sqrt(1.0 + slope * slope);
  float fan = outside / (0.99 - last);
  float progress = (x + 0.99) / 1.98;
  float arrival = 0.075 + progress * p_travel * mix(1.0, 0.24, p_calm);
  float on = smoothstep(arrival, arrival + 0.065, U) * (1.0 - smoothstep(0.65 + progress * 0.13, 0.81 + progress * 0.1, U));
  float taper = smoothstep(0.0, 0.13, 1.0 - abs(x));
  float w = p_width * on * taper;
  if (w < 0.0005) return vec4(c0, 0.0);
  if (p_pass < 1.5) {
    float split = p_fin * smoothstep(first - 0.05, first + 0.17, x);
    float opening = (p_spread * fan + 0.025 * progress) * on * taper + w * (1.35 + 0.95 * split);
    float q = (y - axis) / (opening * sqrt(1.0 + slope * slope));
    vec3 spectrum = mix(c0, c1, smoothstep(-0.85, 0.0, q));
    spectrum = mix(spectrum, c2, smoothstep(0.0, 0.85, q));
    float lanes = 1.0 - smoothstep(0.18, 0.46, abs(fract(q * 2.55 + 0.5) - 0.5));
    float bands = EDGE > 0.2 ? 0.32 + lanes * 0.68 : step(0.16, lanes + 1.0 - smoothstep(0.22, 0.52, fan));
    float cover = fillw(d - opening, 0.09) * mix(1.0, bands, smoothstep(0.0, 0.32, fan));
    float aura = EDGE > 0.2 ? 0.32 * halo(max(0.0, d - opening), w * 2.9) : 0.0;
    return vec4(spectrum, max(cover, aura));
  }
  if (p_pass < 2.5) {
    float hot = 1.0 - smoothstep(0.0, 0.1, U - arrival);
    float shaft = w * (0.73 + 0.32 * hot) * (1.0 - 0.65 * fan);
    vec3 col = mix(c0, c1, smoothstep(0.1, 1.2, d / shaft) * 0.74);
    return vec4(col, fillw(d - shaft, 0.028));
  }
  float wallX = abs(dx) - r;
  float wallY = y - drift - side * turn * sign(dx);
  float flare = on * (0.78 + 0.22 * sheen) * sqrt(p_width / 0.035);
  vec2 f = abs(vec2(wallX, wallY));
  float diamond = f.x * 1.9 + f.y * 0.53;
  float spot = fillw(diamond - 0.069 * flare, 0.035);
  float bloom = EDGE > 0.2 ? 0.58 * halo(length(f * vec2(1.3, 0.63)), 0.12 * flare) : 0.0;
  return vec4(mix(c0, c1, smoothstep(0.01, 0.09, diamond)), max(spot, bloom));
}`,
});
