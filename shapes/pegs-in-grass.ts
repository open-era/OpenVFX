import { defineShape } from '../core/index.ts';

// A carved wooden peg: a straight tapered stake with a rounded head, a shaved groove band round its middle,
// wood grain on the shaded right side and a little star glint that the effect switches on as it hops.
export const woodenPeg = defineShape({
  name: 'wooden-peg',
  about: 'A round-headed wooden stake with a carved band, lit from the left, that can flash a star glint.',
  params: { seed: 0, taper: 0.14, band: 0.3, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float sd = p_seed * 31.0;
  float t = (y + 1.0) * 0.5;
  float groove = 1.0 - smoothstep(0.02, 0.1, abs(y - p_band));
  float halfW = 0.78 - p_taper * t - 0.07 * groove;
  float body = max(abs(x) - halfW, -0.88 - y);
  float head = (length(vec2(x / halfW, max(y - 0.46, 0.0) / 0.44)) - 1.0) * halfW;
  float d = max(body, head);
  // Lit from the left: the right side falls into shade.
  float lit = 1.0 - smoothstep(-0.22, 0.6, x);
  vec3 wood = mix(c1, c0, 0.1 + 0.8 * lit);
  float grain = sin(y * 19.0 + sin(x * 5.0 + sd) * 1.3 + sd);
  wood = mix(wood, c1, 0.14 * smoothstep(0.32, 0.95, grain) * smoothstep(-0.1, 0.5, x));
  wood *= 0.9 + 0.14 * t;
  // The rounded head and the shaved groove band take the accent colour.
  float cap = smoothstep(0.42, 0.49, y) * (1.0 - 0.25 * groove);
  vec3 paint = mix(wood, c2, cap);
  paint = mix(paint, c2, groove * 0.92);
  // A thin lit grain line down the left face.
  float line = (1.0 - smoothstep(0.0, 0.05, abs(x + halfW * 0.5 + 0.03 * sin(y * 8.0 + sd))));
  paint = mix(paint, c0, line * 0.3 * (1.0 - cap));
  // Star glint on the crown, shown only while the peg hops.
  float gl = clamp(p_glint, 0.0, 1.0);
  vec2 sp = uv - vec2(0.06, 0.58);
  float circ = length(sp) - 0.13 * gl;
  float bar1 = max(abs(sp.x) - 0.35 * gl, abs(sp.y) - 0.05 * gl);
  float bar2 = max(abs(sp.y) - 0.32 * gl, abs(sp.x) - 0.05 * gl);
  float starD = min(circ, min(bar1, bar2));
  float star = p_glint > 0.01 ? fillw(starD * 3.0, 0.12) : 0.0;
  float glow = p_glint > 0.01 ? EDGE * 0.5 * halo(max(circ, 0.0), 0.2 * gl) : 0.0;
  paint = mix(paint, mix(c0, c2, 0.18), star);
  float bodyA = fill(d);
  float alpha = max(max(bodyA, star), glow * (1.0 - bodyA));
  return vec4(inked(paint, d), alpha);
}`,
});

// A bank of curved grass blades: three blades share a root, in slots across the patch, all swaying in a
// travelling wave. Roots lie in the shade colour, bodies in the main and tips in the accent colour.
// The geometry is read from the quad's own SIZE, so it shrinks and grows with the quad and keeps a wide
// margin of empty quad at every border.
export const meadowGrass = defineShape({
  name: 'meadow-grass',
  about: 'A dense bank of curved grass blades leaning together in a swaying wave.',
  params: { blades: 12, bend: 0.16, seed: 0, depth: 0, shade: 1, thick: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Content for one quad: x spans [-span, span] inside 82% of the quad's width, and y spans [0, height]
  // inside 80% of the quad's height, centred, so no blade reaches the quad border.
  float span = SIZE.x * 0.82;
  float height = SIZE.y * 2.0 * 0.80;
  vec2 q;
  q.x = uv.x * SIZE.x;
  q.y = ((uv.y + 1.0) * 0.5 - 0.10) / 0.80 * height;
  float hy = height * 0.5;
  float slot = (uv.x / 0.82 + 1.0) * 0.5 * p_blades;
  float cell = 2.0 * span / p_blades;
  float unit = height / 1.5;
  float dist = 2.0;
  vec3 leaf = c0;
  for (int j = -2; j <= 2; j++) {
    float k = floor(slot) + float(j);
    float valid = step(0.0, k) * (1.0 - step(p_blades, k));
    float f = (k + 0.5) * 2.0 / p_blades - 1.0;
    float s1 = hash21(vec2(k, p_seed * 23.0 + 1.3));
    float s2 = hash21(vec2(k + 4.0, p_seed * 13.0 + 7.1));
    float local = (slot - k - 0.5) * cell;
    float rootOff = (s1 - 0.5) * cell * 0.35;
    float rootY = 0.035 * height + 0.03 * height * f * f + 0.025 * height * (s2 - 0.5);
    float hk = height * (0.56 + 0.32 * s1);
    float sway = p_bend * height * (0.72 + 0.52 * s2)
      * sin(6.2831853 * (U + p_depth) + s1 * 6.1 - f * 2.3);
    sway = clamp(sway, -0.16 * span, 0.16 * span);
    sway = clamp(sway, -0.42, 0.42);
    for (int i = 0; i < 3; i++) {
      float n = float(i) - 1.0;
      float r = hash21(vec2(k * 3.3 + n * 7.7, s1 * 29.0 + 2.0));
      float len = hk * (0.78 + 0.22 * r);
      float t = (q.y - rootY) / len;
      float axis = rootOff + n * (0.05 + 0.1 * t) * unit - sway * t * t - 0.28 * f * span;
      axis = clamp(axis, -0.84 * span - f * span, 0.84 * span - f * span);
      float w = (0.085 + 0.05 * r) * unit * p_thick * (1.0 - t * t * 0.94);
      float hd = (abs(local - axis) - w) / span;
      float vd = max(-t * len / hy, (t - 1.0) * len / hy);
      vec3 side = mix(c1, c0, smoothstep(0.02, 0.42, t));
      vec3 tip = mix(side, c2, smoothstep(0.46, 0.82, t) * 0.95);
      tip *= p_shade * (0.84 + 0.22 * smoothstep(0.0, 0.55, t) - 0.09 * step(0.0, local - axis));
      float dd = max(hd, vd) * 7.0;
      dd = mix(2.0, dd, valid);
      if (dd < dist) {
        dist = dd;
        leaf = tip;
      }
    }
  }
  return vec4(inked(leaf, dist), fillw(dist, 0.14));
}`,
});
