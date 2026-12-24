import { defineShape } from '../core/define.ts';

/** A thick sword-shaped agave leaf: folded blade, parallel fibers, marginal teeth, and a pale wave that turns it glassy. */
export const agaveLeaf = defineShape({
  name: 'agave-pale-leaf',
  about: 'A sword-shaped succulent agave leaf whose front sweeps pale and translucent from base to tip, lighting its fibers.',
  params: { breadth: 0.24, bend: 0.08, front: 0, lit: 1, teeth: 0.03 },
  thin: 'breadth',
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 0.86) / 1.74, 0.0, 1.0);
  float y = uv.y - p_bend * (t * t * 1.1 - 0.08 * t);
  float prof = pow(sin(3.141593 * pow(max(t, 0.0001), 0.56)), 0.78);
  float edge = p_breadth * (0.07 + 0.93 * prof) * (1.0 - 0.20 * t);
  float tooth = abs(fract(t * 12.0) - 0.5) * 2.0;
  float teeth = p_teeth * tooth * smoothstep(0.04, 0.12, t) * (1.0 - smoothstep(0.84, 0.98, t));
  float w = edge + teeth;
  float cap = max(-(uv.x + 0.86) - 0.02, uv.x - 0.9);
  float d = max(abs(y) - w, cap);
  float inside = fillw(d, 0.32);
  float q = clamp(y / max(w, 0.001), -1.0, 1.0);
  // Pale front travels from the base (t = 0) to the tip (t = 1).
  float front = p_front - 0.12 - t;
  float pale = smoothstep(0.0, 0.22, front);
  float seam = (1.0 - smoothstep(0.0, 0.16, abs(front))) * smoothstep(0.02, 0.12, p_front) * (1.0 - smoothstep(1.30, 1.40, p_front));
  float fold = smoothstep(-0.22, 0.22, q);
  float rim = smoothstep(0.56, 1.0, abs(q));
  // Lengthwise parallel fibers and a thick central midrib.
  float fq = fract(q * 2.5 + 0.5) - 0.5;
  float ribD = abs(fq) * (w / 2.5);
  float band = 1.0 - smoothstep(0.78, 1.0, abs(q));
  float fib = (1.0 - smoothstep(0.0, 0.019, ribD)) * band;
  float mid = 1.0 - smoothstep(0.0, 0.028 * (1.15 - 0.45 * t), abs(y));
  float rimLine = (1.0 - smoothstep(0.0, 0.024, abs(abs(y) - w))) * (1.0 - smoothstep(0.88, 0.99, t));
  // Opaque succulent leaf before the wave.
  vec3 dark = mix(c1, c0, 0.16 + 0.72 * fold + 0.10 * t);
  dark = mix(dark, c1, 0.46 * rim);
  dark = mix(dark, c0, 0.26 * fib + 0.20 * mid);
  // Pale translucent leaf behind the wave: light washes through the centre and along the fibers.
  float inner = 1.0 - smoothstep(0.0, 0.86, abs(q));
  vec3 glass = mix(c0, c2, 0.32 + 0.28 * inner + 0.10 * fold);
  glass = mix(glass, c1, 0.30 * rim + 0.24 * (1.0 - fold));
  glass = mix(glass, c2, 0.50 * fib);
  glass = mix(glass, c2, max(0.62 * mid, 0.50 * rimLine));
  glass = mix(glass, c2, 0.38 * seam);
  vec3 paint = mix(dark, glass, pale);
  float ripple = 0.5 + 0.5 * sin(19.0 * t - 13.0 * U + 4.0 * q + p_bend * 9.0);
  if (EDGE > 0.2) {
    paint = mix(paint, c2, pale * p_lit * (0.06 * inner + 0.05 * ripple * inner));
  } else {
    paint = mix(paint, c2, pale * p_lit * 0.10 * step(0.72, ripple) * inner);
  }
  float a = inside;
  if (EDGE > 0.2) {
    float spill = 0.12 * pale * p_lit * halo(max(d, 0.0), 0.22);
    if (spill > a) paint = mix(c0, c2, 0.8);
    a = max(a, spill);
  }
  return vec4(inked(paint, 1.25 * d), a);
}`,
});

/** A pale sunburst of light behind the rosette: soft glow in soft themes, flat rays in solid ones. */
export const agaveHalo = defineShape({
  name: 'agave-pale-halo',
  about: 'A radial glow with pointed leaf-gap rays around the plant, soft or flat by theme.',
  params: { radius: 0.95, rays: 11, power: 2 },
  thin: 'radius',
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv) / max(p_radius, 0.05);
  float ang = atan(uv.y, uv.x) / 6.2831853;
  float ray = pow(abs(sin(ang * 3.141593 * p_rays)), 3.0);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - rr, 0.0, 1.0);
    float a = pow(x, p_power) * (0.40 + 0.60 * ray);
    vec3 col = mix(c0, c2, clamp(x * (0.45 + 0.55 * ray), 0.0, 1.0));
    return vec4(col, a);
  }
  float reach = p_radius * (0.34 + 0.58 * ray);
  float d = length(uv) - reach;
  vec3 col = mix(c1, c0, 0.30 + 0.55 * ray);
  return vec4(col, fill(d));
}`,
});

/** The pool of pale light thrown on the ground through the translucent leaves. */
export const agavePool = defineShape({
  name: 'agave-pale-pool',
  about: 'A patch of transmitted light on the floor crossed by soft rays from the gaps between leaves.',
  params: { radius: 0.95, rays: 11, power: 1.7 },
  thin: 'radius',
  glsl: `vec4 shape(vec2 uv) {
  float rr = length(uv) / max(p_radius, 0.05);
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.08;
  float ray = pow(abs(sin(ang * 3.141593 * p_rays)), 2.0);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - rr, 0.0, 1.0);
    float a = pow(x, p_power) * (0.50 + 0.50 * ray);
    vec3 col = mix(c0, c2, x * (0.42 + 0.58 * ray));
    return vec4(col, a);
  }
  float reach = p_radius * (0.56 + 0.30 * ray);
  float d = length(uv) - reach;
  vec3 col = mix(c1, c2, 0.30 + 0.44 * ray);
  return vec4(col, fill(d));
}`,
});
