import { defineShape } from '../core/define.ts';

// The soft wax slab: an irregular poured pat with a thick rounded rim, glossy sheen and pour rings.
export const waxSlab = defineShape({
  name: 'wax-press-slab',
  about: 'A soft wax slab lying on the ground, with an uneven glossy rim and broad wet sheen.',
  params: { seed: 1, lump: 1, gloss: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  vec2 rad = uv / max(r, 1e-5);
  float wob = 0.068 * sin(3.0 * a + p_seed * 2.1) + 0.044 * sin(5.0 * a - p_seed * 1.7)
            + 0.026 * sin(8.0 * a + p_seed * 4.3) + 0.016 * sin(13.0 * a - p_seed);
  float R = 0.73 * (1.0 + wob * p_lump);
  float d = r - R;
  float bevel = smoothstep(-0.13, 0.0, d);
  float grain = vnoise(uv * 7.0 + vec2(p_seed * 2.3, p_seed * 1.1)) * 0.6
              + vnoise(uv * 19.0 - p_seed) * 0.4;
  float pour = 0.5 + 0.5 * sin(r * 26.0 + 2.2 * vnoise(uv * 3.0 + p_seed) + p_seed * 5.0);
  vec3 col = mix(c1, c0, clamp(0.68 + 0.20 * grain + 0.06 * pour, 0.0, 1.0));
  float L = dot(rad, vec2(-0.58, 0.81));
  col = mix(col, c1, bevel * (0.62 - 0.28 * L));
  float rimLight = (1.0 - smoothstep(0.0, 0.06, abs(d + 0.058))) * max(0.0, L + 0.15);
  col = mix(col, c2, 0.55 * p_gloss * rimLight);
  vec2 s1 = (uv - vec2(-0.26, 0.28)) * vec2(1.0, 1.9);
  float sheen1 = exp(-dot(s1, s1) * 14.0);
  vec2 s2 = (uv - vec2(0.30, -0.34)) * vec2(1.2, 1.8);
  float sheen2 = exp(-dot(s2, s2) * 34.0);
  float sheen = clamp((0.62 * sheen1 + 0.34 * sheen2) * p_gloss, 0.0, 1.0) * (1.0 - 0.55 * bevel);
  col = mix(col, c2, sheen);
  float speck = smoothstep(0.86, 0.93, vnoise(uv * 41.0 + p_seed * 7.0));
  col = mix(col, c2, 0.22 * speck * (1.0 - bevel));
  return vec4(inked(col, d * 2.2), fillw(d, 0.14));
}`,
});

// The pressed groove: a shaded circular trough which swells in width as the ring sinks into the wax.
export const waxGroove = defineShape({
  name: 'wax-press-groove',
  about: 'The circular trough pressed into soft wax, with a lit wall, a deep seam and a wet glint.',
  params: { ring: 0.625, cut: 0.1, press: 1, depth: 0.55, gloss: 0.75, seed: 1 },

  glsl: `vec4 shape(vec2 uv) {
  if (p_press <= 0.02) return vec4(c0, 0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 rad = uv / max(r, 1e-4);
  float wob = p_cut * 0.05 * sin(ang * 5.0 + p_seed * 3.0) + p_cut * 0.025 * sin(ang * 9.0 - p_seed);
  float w = p_cut * (0.20 + 0.80 * smoothstep(0.0, 0.55, p_press)) * (0.78 + 0.46 * p_depth);
  float rr = r - p_ring - wob;
  float d = abs(rr) - w * 0.5;
  float s = clamp(rr / max(w * 0.5, 1e-4), -1.0, 1.0);
  float deep = 1.0 - s * s;
  float face = dot(rad * (-s), vec2(-0.58, 0.81));
  float lit = clamp(0.5 + 0.62 * face, 0.0, 1.0);
  float grain = 0.95 + 0.10 * vnoise(uv * 15.0 + p_seed);
  vec3 col = mix(c0 * 0.76, c1, 0.10 + 0.62 * lit) * grain;
  col = mix(col, c2, 0.62 * p_gloss * smoothstep(0.58, 1.0, lit) * (0.35 + 0.65 * deep));
  float rim = smoothstep(0.55, 1.0, abs(s));
  col = mix(col, c0 * 0.50, 0.55 * rim * p_depth);
  float sink = clamp(p_press, 0.0, 1.0);
  col = mix(col * (1.0 - 0.46 * p_depth), col, sink);
  return vec4(col, fillw(d, 0.07));
}`,
});

// The squeezed lip: outer and inner ridges of wax pushed up around the groove, lit from the upper left.
export const waxLip = defineShape({
  name: 'wax-press-lip',
  about: 'Raised ridges of wax squeezed up around the pressed groove, with a bright ridge glint.',
  params: { ring: 0.625, cut: 0.1, lip: 0.095, raise: 1, gloss: 0.75, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_raise <= 0.02) return vec4(c0, 0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 rad = uv / max(r, 1e-4);
  float wob = p_cut * 0.05 * sin(ang * 5.0 + p_seed * 3.0) + p_cut * 0.025 * sin(ang * 9.0 - p_seed);
  float w = p_cut * (0.20 + 0.80 * smoothstep(0.0, 0.55, p_raise));
  float grow = 0.24 + 0.76 * smoothstep(0.0, 0.55, p_raise);
  float co = p_ring + wob + w * 0.5 + p_lip * 0.45 * grow;
  float ho = p_lip * 0.50 * grow;
  float so = clamp((r - co) / max(ho, 1e-4), -1.0, 1.0);
  float dob = abs(r - co) - ho;
  float ci = p_ring + wob - w * 0.5 - p_lip * 0.27 * grow;
  float hi = p_lip * 0.30 * grow;
  float si = clamp((r - ci) / max(hi, 1e-4), -1.0, 1.0);
  float dib = abs(r - ci) - hi;
  float useOuter = step(dob, dib);
  float d = min(dob, dib);
  float s = mix(si, so, useOuter);
  float face = dot(rad, vec2(-0.58, 0.81)) * s;
  float lit = clamp(0.5 + 0.66 * face, 0.0, 1.0);
  float h = 1.0 - s * s;
  float rise = smoothstep(0.0, 0.8, p_raise);
  vec3 col = mix(c1, c0, 0.28 + 0.68 * lit);
  col = mix(col, c2, p_gloss * smoothstep(0.45, 0.95, lit) * (0.35 + 0.65 * h) * rise);
  col = mix(c1, col, 0.30 + 0.70 * rise);
  col *= 0.95 + 0.10 * vnoise(uv * 16.0 + p_seed);
  return vec4(col, fillw(d, 0.06));
}`,
});

// Gold ring band: the flat-view stand-in for the ring3 torus, drawn in the 30 degree floor projection.
export const waxBand = defineShape({
  name: 'wax-press-band',
  about: 'A polished gold ring band with a rounded tube highlight and a bright specular sweep.',
  params: { radius: 0.92, width: 0.16, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 rad = uv / max(r, 1e-4);
  float rr = r - p_radius;
  float d = abs(rr) - p_width * 0.5;
  float s = clamp(rr / max(p_width * 0.5, 1e-4), -1.0, 1.0);
  float top = 1.0 - s * s;
  float side = dot(rad, vec2(-0.56, 0.83));
  float light = 0.48 + 0.38 * top + 0.26 * side * (0.45 + 0.55 * top);
  vec3 col = mix(c1, c0, clamp(light, 0.0, 1.0));
  float spec = pow(clamp(0.5 + 0.5 * side, 0.0, 1.0), 5.0) * top;
  float rim = smoothstep(0.70, 0.98, s) * max(0.0, side);
  col = mix(col, c2, clamp(p_gloss * (0.72 * spec + 0.16 * top * top + 0.30 * rim), 0.0, 1.0));
  return vec4(inked(col, d * max(1.0, 0.30 / max(p_width, 0.06))), fillw(d, 0.12));
}`,
});

// The domed gem set on the band: its flat-view stand-in, with a facet glint and dark rim.
export const waxGem = defineShape({
  name: 'wax-press-gem',
  about: 'A small domed gem on the gold band, with a bright facet glint and dark bezel rim.',
  params: { gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(r, 1e-4);
  float d = r - 0.76;
  float dome = clamp(1.0 - (r * r) / 0.58, 0.0, 1.0);
  float L = dot(n, vec2(-0.56, 0.83));
  vec3 col = mix(c1, c0, clamp(0.34 + 0.46 * dome + 0.34 * L * r, 0.0, 1.0));
  float glint = smoothstep(0.25, 0.9, dot(n, vec2(-0.50, 0.87)))
              * smoothstep(0.12, 0.42, r) * (1.0 - smoothstep(0.44, 0.72, r));
  col = mix(col, c2, clamp(p_gloss * (0.85 * glint + 0.28 * dome * dome), 0.0, 1.0));
  col = mix(col, c1, 0.55 * smoothstep(0.56, 0.76, r));
  return vec4(inked(col, d * 2.2), fillw(d, 0.14));
}`,
});

// The gleam: a bright arc of golden light sliding round the pressed groove after the ring lifts away.
export const waxGleam = defineShape({
  name: 'wax-press-gleam',
  about: 'A bright arc of golden light sweeping along the pressed ring groove.',
  params: { ring: 0.625, width: 0.055, sweep: 0, arc: 0.8, gloss: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float da = atan(sin(a - p_sweep), cos(a - p_sweep));
  float taper = da / max(p_arc, 1e-3);
  float arc = exp(-taper * taper);
  float w = p_width * (0.16 + 0.84 * arc);
  float rr = r - p_ring;
  float d = abs(rr) - w * 0.5;
  float line = rr / max(w * 0.34, 1e-4);
  float core = exp(-line * line) * arc;
  vec3 col = mix(c0, c1, arc * 0.24);
  col = mix(col, c2, clamp(p_gloss * (core * 1.1 + 0.35 * arc), 0.0, 1.0));
  return vec4(col, fillw(d, 0.05));
}`,
});
