// Shapes for a horizon scene with a second, mirage sun flickering below the horizon: a banded dusk sky standing
// on the horizon (the middle of the quad), a low sun cut by it, the broken and rippling mirage sun under it, and
// the wavy heat shimmer lines crossing the ground. Each quad is centred on the horizon and every shape is laid
// out in the quad's own coordinates, so a growing or closing layer opens out from or folds back into the line.
import { defineShape } from '../core/define.ts';

/**
 * Bands of dusk sky in a dome standing on the horizon (the middle of the quad): c0 at the top, c1 in the middle,
 * c2 at the horizon, with a warm strip hugging the line. In a soft theme the bands blur into each other.
 */
export const secondSunSky = defineShape({
  name: 'second-sun-sky',
  about: 'Bands of sky in a dome on the horizon (the middle of the quad): c0 top, c1 middle, c2 at the horizon, and a warm strip along the line.',
  params: { grow: 1, bands: 4, blur: 0.6, haze: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float grow = max(p_grow, 0.02);
  float e = length(vec2(uv.x / 0.97, uv.y / (0.92 * grow)));
  float dDome = (e - 1.0) * 0.5;
  float cover = fillw(dDome, 0.4) * fillw(-uv.y, 0.05);
  float t = clamp(uv.y / (0.92 * grow), 0.0, 1.0);
  float n = max(p_bands, 1.0);
  float pos = min(t * n, n - 0.001);
  float k = floor(pos);
  float bl = p_blur * EDGE * 0.55;
  float toNext = step(0.001, bl) * smoothstep(1.0 - max(bl, 0.001), 1.0, fract(pos));
  float last = max(n - 1.0, 1.0);
  float m0 = k / last;
  float m1 = min(k + 1.0, n - 1.0) / last;
  vec3 a = mix(mix(c2, c1, clamp(m0 * 2.0, 0.0, 1.0)), c0, clamp(m0 * 2.0 - 1.0, 0.0, 1.0));
  vec3 b = mix(mix(c2, c1, clamp(m1 * 2.0, 0.0, 1.0)), c0, clamp(m1 * 2.0 - 1.0, 0.0, 1.0));
  vec3 rgb = mix(a, b, toNext);
  float strip = halo(t, 0.4) * p_haze;
  rgb = mix(rgb, mix(c2, c0, 0.3), clamp(strip * 0.62, 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A low sun: a disc (c1 hot centre, c0 rim) with a soft halo and a fan of rays, cut straight off by the horizon
 * (the middle of the quad). x, h and r are fractions of the quad's half-height.
 */
export const secondSunAbove = defineShape({
  name: 'second-sun-above',
  about: 'A sun disc (c1 centre, c0 rim) with halo and rays cut by the horizon (the middle of the quad); x, h, r are fractions of the half-height.',
  params: { x: 0, h: 0.35, r: 0.2, rays: 6, rayLen: 0.8, rayWidth: 0.3, halo: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * ASPECT, uv.y);
  vec2 v = P - vec2(p_x, p_h);
  float r = max(p_r, 0.02);
  float rr = length(v);
  float dD = rr - r;
  float dH = -uv.y;
  float above = fillw(dH, 0.04);
  float body = fillw(max(dD, dH), 0.5);
  float cells = max(p_rays, 1.0);
  float sector = abs(fract(atan(v.y, v.x) * cells / 6.2831853 + 0.5) - 0.5) * 2.0;
  float dA = (sector - p_rayWidth) * 3.14159265 / cells * max(rr, 0.001);
  float dR = max(rr - r * (1.0 + p_rayLen), r * 0.95 - rr);
  float rays = fillw(max(dA, dR), 0.25) * above * step(0.5, p_rays);
  float bloom = (1.0 - p_solid) * EDGE * 0.6 * p_halo * halo(max(dD, 0.0), r * 1.65) * above;
  float cover = max(body, max(rays, bloom));
  vec3 disc = mix(c1, c0, smoothstep(0.0, r, rr));
  vec3 rgb = mix(c1, disc, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The mirage second sun below the horizon: an elongated sun image hanging under the line, broken into rippling
 * horizontal slices that wobble sideways, pulse in width and shiver in brightness, with the outer slices paling
 * toward c2, the body c0 and the hot centre c1. All measures are fractions of the quad's half-height; p_depth is
 * how far the centre hangs below the horizon.
 */
export const secondSunMirage = defineShape({
  name: 'second-sun-mirage',
  about: 'A mirage sun disc below the horizon (the middle of the quad), broken into wobbling flickering slices: c1 hot centre, c0 body, c2 rim.',
  params: { x: 0, depth: 0.4, r: 0.32, stretch: 1.5, slices: 7, wobble: 0.6, flicker: 1, gap: 0.34, halo: 1, solid: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * ASPECT, uv.y);
  float below = fillw(uv.y, 0.04);
  float rx = max(p_r, 0.02);
  float ry = rx * max(p_stretch, 0.2);
  vec2 c = vec2(p_x, -p_depth);
  vec2 v = P - c;
  float a = v.y / ry;
  float ac = clamp(a, -1.0, 1.0);
  float hw = rx * sqrt(max(1.0 - ac * ac, 0.0));
  float n = max(p_slices, 1.0);
  float s = clamp(a * 0.5 + 0.5, 0.0, 1.0);
  float ph = PLAY * 6.2831853 + SEED * 1.7;
  float motion = mix(1.0, 0.35, p_calm);
  float warp = 0.16 * p_wobble * sin(T * (2.4 * p_flicker) * motion + s * 7.0 + ph);
  float z = min(max(s * n + warp * n, 0.0), n - 0.001);
  float k = floor(z);
  float f = fract(z);
  float sliceH = 2.0 * ry / n;
  float w1 = sin(T * (1.9 * p_flicker) * motion + k * 1.7 + ph) * 0.6
           + sin(T * (3.3 * p_flicker) * motion - k * 0.9 + ph * 1.9) * 0.4;
  float wob = p_wobble * rx * 0.5 * mix(0.45, 1.0, s) * w1;
  float fl = 0.5 + 0.5 * sin(T * (4.4 * p_flicker) * motion + k * 2.15 + ph * 2.3);
  float tw = 0.5 + 0.5 * sin(T * (2.6 * p_flicker) * motion + k * 0.73 + ph);
  float bright = mix(fl, tw, 0.45);
  if (p_solid > 0.5) bright = step(0.18, 0.22 + 0.78 * bright);
  float gap = clamp(p_gap * mix(0.55, 1.35, s), 0.02, 0.85);
  float th = 1.0 - gap;
  float wr = hw * (0.56 + 0.44 * bright);
  float dx = P.x - c.x - wob;
  float dSlice = abs(f - 0.5) * sliceH - 0.5 * th * sliceH;
  float dVert = max(abs(a) - 1.0, 0.0) * ry;
  float d = max(max(abs(dx) - wr, dSlice), dVert);
  float cov = fillw(d, 0.08) * below;
  float core = clamp(1.0 - length(vec2(dx / (rx * 0.86), v.y / (ry * 0.86))), 0.0, 1.0);
  vec3 softRgb = mix(c2, mix(c0, c1, smoothstep(0.55, 0.95, core)), smoothstep(0.0, 0.3, core));
  vec3 flatRgb = core > 0.7 ? c1 : (core > 0.18 ? c0 : c2);
  vec3 rgb = mix(softRgb, flatRgb, p_solid);
  float lv = 1.0;
  if (p_solid < 0.5) lv = 0.4 + 0.6 * bright;
  float alpha = cov * lv;
  float bloom = (1.0 - p_solid) * EDGE * 0.62 * p_halo * halo(max(d, 0.0), rx * 1.25) * below * (0.4 + 0.6 * bright);
  return vec4(rgb, max(alpha, bloom));
}`,
});

/**
 * Rows of wavy heat shimmer lines over the ground below the horizon (the middle of the quad), drifting sideways
 * and pulsing brighter under the mirage column at x. c0 the shimmer, c1 the hot pulse, c2 the dim fringe.
 */
export const secondSunHeat = defineShape({
  name: 'second-sun-heat',
  about: 'Rows of wavy shimmer lines rippling and drifting below the horizon (the middle of the quad), strongest near x: c0 lines, c1 pulses, c2 fringe.',
  params: { x: 0, rows: 4, band: 1, wobble: 0.6, speed: 1, solid: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float below = fillw(uv.y, 0.04);
  float inside = fillw(abs(uv.x) - 0.95, 0.2);
  float s = clamp(-uv.y, 0.0, 1.0);
  float n = max(p_rows, 1.0);
  float z = min(s * n, n - 0.001);
  float k = floor(z);
  float yc = (k + 0.5) / n;
  float motion = mix(1.0, 0.35, p_calm);
  float amp = 0.045 * p_wobble * mix(0.55, 1.0, yc);
  float xw = uv.x * (5.0 + 0.8 * k) + k * 2.7 + PLAY * 6.2831853;
  float wave = sin(xw + T * (1.4 + 0.25 * k) * p_speed * motion);
  float yline = -yc * 0.86 + wave * amp;
  float th = (0.013 + 0.007 * yc) * p_band;
  th = max(th, (0.55 + 0.35 * p_solid) * PIXEL);
  if (p_solid > 0.5) th *= 1.5;
  float line = fillw(abs(uv.y - yline) - th, 0.15);
  float ripple = 0.55 + 0.45 * sin(uv.x * 8.0 - T * (2.2 + 0.3 * k) * p_speed * motion + k * 1.9 + PLAY * 6.2831853);
  float col = clamp(1.0 - abs(uv.x - p_x) / 0.62, 0.0, 1.0);
  float weight = mix(0.35, 1.0, col * col * (3.0 - 2.0 * col));
  vec3 softRgb = mix(c2, mix(c0, c1, ripple * ripple * col), smoothstep(0.0, 0.6, col * 1.1));
  vec3 flatRgb = (col > 0.45 && ripple > 0.52) ? c1 : c0;
  vec3 rgb = mix(softRgb, flatRgb, p_solid);
  float a = line * inside * below * weight * (0.55 + 0.45 * ripple);
  if (p_solid > 0.5) a = step(0.5, ripple * weight + 0.25) * line * inside * below;
  return vec4(rgb, a);
}`,
});
