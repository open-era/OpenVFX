// Shapes for a wind turbine's rotor and the shadows it throws on a field. Distances are in uv units (the quad is 2 high).
import { defineShape } from '../core/define.ts';

/**
 * A rotor seen face on: a hub and `n` tapered blades turned by `turn` radians. c0 is the blade, c1 the hub and the
 * root of each blade, c2 the band at each blade tip. len, width and hub are fractions of the quad's half-size.
 */
export const bladeRotor = defineShape({
  name: 'blade-rotor',
  about: 'A turbine rotor face on: n tapered blades round a hub, a coloured band on each tip.',
  params: { turn: 0, n: 3, len: 0.86, width: 0.11, hub: 0.1, tip: 0.2 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_n, 2.0);
  float sector = 6.2831853 / n;
  float a = mod(atan(uv.y, uv.x) - p_turn + sector * 0.5, sector) - sector * 0.5;
  float r = length(uv);
  vec2 q = vec2(cos(a), sin(a)) * r;
  float t = clamp(q.x / max(p_len, 0.01), 0.0, 1.0);
  float hw = p_width * (1.0 - 0.86 * pow(t, 0.8)) * (0.6 + 0.4 * smoothstep(0.0, 0.18, t));
  float db = max(max(abs(q.y) - hw, q.x - p_len), -q.x);
  float dh = r - p_hub;
  float d = min(db, dh);
  vec3 col = c0;
  col = mix(col, c1, 0.45 * (1.0 - smoothstep(0.0, 0.22, t)));
  col = mix(col, c2, step(p_len * (1.0 - p_tip), q.x));
  col = mix(col, c1, step(dh, 0.0));
  float a0 = max(fillw(d, 0.15), EDGE * 0.25 * halo(max(d, 0.0), 0.05));
  return vec4(inked(col, d), a0);
}`,
});

/**
 * The shadows of the blades on the ground: n thin wedges that start at the tower's foot, `len` long, and a disc under
 * the hub. pen widens and softens their far ends. c0 is the shadow (already darkened here).
 */
export const bladeShadows = defineShape({
  name: 'blade-shadows',
  about: 'Needle shadows radiating from the centre over the ground, softer and wider the further out; pen sets the soft edge.',
  params: { turn: 0, n: 3, len: 0.6, width: 0.09, pen: 0.6, foot: 0.07, dark: 0.45 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_n, 2.0);
  float sector = 6.2831853 / n;
  float a = mod(atan(uv.y, uv.x) - p_turn + sector * 0.5, sector) - sector * 0.5;
  float r = length(uv);
  vec2 q = vec2(cos(a), sin(a)) * r;
  float t = clamp(q.x / max(p_len, 0.01), 0.0, 1.0);
  float hw = p_width * (1.0 - 0.9 * t) + p_pen * 0.03 * t;
  float d = max(max(abs(q.y) - hw, q.x - p_len), -q.x * 2.0);
  d = min(d, r - p_foot);
  float s = p_pen * (0.012 + 0.07 * t);
  float cov = EDGE > 0.2 ? 1.0 - smoothstep(-s, s + 0.004, d) : fill(d);
  return vec4(c0 * p_dark, cov);
}`,
});

/**
 * A patch of lit turf: a ragged disc with mown stripes and flecks. c0 is the grass, c1 the shaded stripe, c2 the
 * flecks.
 */
export const turf = defineShape({
  name: 'turf',
  about: 'A ragged patch of grass with light and dark mown stripes and a few flecks of another colour.',
  params: { radius: 0.9, stripes: 5, flecks: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rag = (vnoise(uv * 4.5 + 3.0) - 0.5) * 0.16;
  float d = r - p_radius - rag;
  float st = 0.5 + 0.5 * sin((uv.x * 0.8 + uv.y * 0.6) * p_stripes * 3.14159);
  float shade = smoothstep(-0.3, 0.9, -uv.y * 0.7 + uv.x * 0.3);
  vec3 col = mix(c0, c1, clamp(0.32 * step(0.5, st) + 0.3 * shade, 0.0, 0.85));
  col = mix(col, c2, 0.6 * smoothstep(-0.2, 0.8, uv.y * 0.6 - uv.x * 0.5));
  vec2 g = uv * 13.0;
  vec2 cell = floor(g);
  float h = hash21(cell);
  vec2 off = (vec2(hash21(cell + 7.0), hash21(cell + 13.0)) - 0.5) * 0.5;
  float dot = length(fract(g) - 0.5 - off) - 0.17;
  float fleck = step(dot, 0.0) * step(1.0 - 0.45 * p_flecks, h);
  col = mix(col, c2, fleck * 0.9);
  float a = max(fill(d), EDGE * 0.3 * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});

/**
 * A scalloped hedgerow along the far side of the turf: an arc of bushes at radius `radius`, `arc` radians either side
 * of straight up. c0 the hedge, c1 its shaded base, c2 pale blossom.
 */
export const hedgerow = defineShape({
  name: 'hedgerow',
  about: 'A row of rounded bushes along the top arc of a circle, with a shaded base and pale blossom.',
  params: { radius: 0.9, height: 0.16, bumps: 9, arc: 1.15 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.x, uv.y);
  float scallop = sqrt(abs(sin(ang * p_bumps * 0.5 + 0.7)));
  float outer = p_radius + p_height * (0.35 + 0.65 * scallop);
  float d = max(r - outer, p_radius - 0.1 - r);
  d = max(d, (abs(ang) - p_arc) * r);
  float up = clamp((r - p_radius) / max(p_height, 0.02), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.5, up)) * 0.75;
  float bloom = step(0.88, vnoise(uv * 30.0)) * step(0.4, up);
  col = mix(col, c2, bloom * 0.8);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A tapering mast, tall and thin, in a quad as tall as the tower. c0 is the mast, c1 its band of light; glint (0..1)
 * lifts a bright band up it, seen only in the middle of its climb. width is a fraction of the quad's half-width.
 */
export const towerMast = defineShape({
  name: 'tower-mast',
  about: 'A thin tapering mast standing on the bottom edge, with a band of light that climbs it.',
  params: { width: 0.5, glint: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float h = (uv.y / 0.92) * 0.5 + 0.5;
  float hw = p_width * (1.0 - 0.45 * h);
  float d = max(abs(uv.x) - hw, abs(uv.y) - 0.92);
  float g = fract(p_glint);
  float band = exp(-pow(abs((h - g) * 7.0), 2.0)) * sin(3.14159 * g);
  vec3 col = mix(c0, c1, clamp(band, 0.0, 1.0));
  return vec4(col, fillw(d, 0.1));
}`,
});
