import { defineShape } from '../core/define.ts';

// The strike is at the origin. Unroll the visible cylinder into arc length and
// height so a fold crossing the shoulder foreshortens instead of ending abruptly.
export const bagLeather = defineShape({
  name: 'bag-leather',
  about: 'A suspended leather cylinder with a travelling compression front and buckling seams.',
  params: { pass: 0, radius: 0.38, swing: 0, dent: 0, front: 0, pressure: 0, folds: 5, curl: 0.5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = p_radius;
  vec2 point = uv * 1.15;
  vec2 q = point - vec2((0.93 - point.y) * p_swing, 0.0);
  float x = abs(q.x);
  if (p_pass > 0.5 && p_pass < 1.5) {
    vec2 a = vec2(0.026, 0.874);
    vec2 b = vec2(r * 0.72, 0.494);
    vec2 v = b - a;
    vec2 w = vec2(x, q.y) - a;
    float s = clamp(dot(w, v) / dot(v, v), 0.0, 1.0);
    float strap = length(w - s * v) - mix(0.016, 0.035, s);
    float loopD = abs(length((q - vec2(0.0, 0.904)) * vec2(1.0, 0.83)) - 0.046) - 0.014;
    float stud = length(vec2(x, q.y) - b);
    float edge = min(loopD, strap);
    vec3 leather = mix(c1 * 0.42, c0, 0.32 + 0.62 * smoothstep(-0.023, 0.0, strap));
    vec3 col = mix(leather, c2, 1.0 - smoothstep(0.011, 0.018, stud));
    if (loopD < strap) col = mix(c0, c2, smoothstep(-0.04, 0.04, q.x));
    return vec4(inked(col, edge * 6.0), fillw(edge, 0.055));
  }
  float y = q.y + 0.144;
  float side = q.x / r;
  float depth = sqrt(max(0.0, 1.0 - side * side));
  float h = y + 0.054 * depth;
  float edgeY = abs(h) - 0.734;
  float pinch = p_dent * 0.068 * exp(-46.0 * q.y * q.y) * (0.5 - 0.5 * clamp(side, -1.0, 1.0));
  float buckling = sin(q.y * 35.0 + p_seed) * 0.011 * p_pressure * (1.0 - smoothstep(0.16, 0.53, abs(q.y)));
  vec2 box = vec2(x - r + pinch + buckling, edgeY) + 0.072;
  float d = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.072;
  float arc = asin(clamp(side, -1.0, 1.0)) * r;
  vec3 normal = vec3(side, 0.0, depth);
  vec3 key = normalize(vec3(-0.54, 0.65, 0.58));
  float lambert = max(0.0, dot(normal, key));
  float gloss = exp(-32.0 * (side + 0.46) * (side + 0.46));
  float rim = 1.0 - smoothstep(0.0, 0.55, depth);
  float grain = vnoise(q * 86.0 + p_seed) - 0.5;
  vec3 hide = mix(c1, c0, pow(lambert, 1.4)) * (0.52 + 0.4 * lambert + 0.06 * grain);
  hide = mix(hide, c2, 0.24 * gloss + 0.38 * rim);
  if (p_pass < 0.5) {
    float cuff = smoothstep(0.55, 0.56, abs(h));
    float piping = abs(abs(h) - 0.589) - 0.037;
    float seam = abs(abs(h) - 0.535) - 0.006;
    float thread = step(0.36, fract(arc * 23.0));
    vec3 band = mix(c1, c0, lambert * 0.42) * (0.37 + 0.33 * gloss);
    vec3 col = mix(hide, band, cuff);
    col = mix(col, c2 * (0.58 + 0.42 * lambert), fillw(piping, 0.035));
    col = mix(col, c2, fillw(seam, 0.012) * thread);
    col = mix(col, c0, 0.5 * fillw(abs(abs(h) - 0.678) - 0.008, 0.02));
    return vec4(inked(col, d * 2.6), fillw(d, 0.13));
  }
  vec2 st = vec2(arc + 0.11 * r, q.y * 1.09);
  float rho = length(st);
  float flank = smoothstep(-0.06, 0.06, st.x);
  float along = abs(st.x);
  float bend = p_curl * (0.14 * sin(9.0 * st.y + p_seed) + 0.1 * sin(15.0 * st.x + p_seed));
  float angle = atan(st.y, along + 0.055);
  float phase = p_folds * (angle + bend) * 2.0 + 1.7 * flank + 0.4 * sin(p_seed + 25.0 * rho);
  float sweep = p_front - rho * (1.0 + 0.12 * sin(3.0 * angle + p_seed));
  float release = smoothstep(0.32, 0.74, U);
  float envelope = smoothstep(0.0, 0.105, sweep) * (1.0 - smoothstep(0.32, 0.61, rho));
  envelope *= smoothstep(-0.16, 0.08, rho - 0.46 * release);
  float width = 0.24 + 0.84 * rho;
  float groove = exp(-width * 12.0 * (1.0 - cos(phase)));
  float lip = exp(-width * 9.0 * (1.0 - cos(phase - 1.08)));
  float pleat = (groove - 0.66 * lip) * smoothstep(0.02, 0.18, along);
  float wave = sin(48.0 * sweep + 0.32 * sin(phase)) * exp(-12.0 * abs(sweep - 0.12));
  float fold = pleat * smoothstep(0.06, 0.14, rho) + 0.53 * wave;
  float hollow = exp(-58.0 * rho * rho) * p_dent;
  float relief = fold * p_pressure * envelope;
  float shade = clamp(1.3 * relief + hollow, 0.0, 1.0);
  float ridge = clamp(-1.35 * relief, 0.0, 1.0);
  vec3 col = mix(hide, c1 * 0.23, shade);
  vec3 highlight = mix(c2, c0, 0.22) + 0.38 * hide;
  col = mix(col, highlight, ridge * 0.84);
  float cover = max(shade, ridge);
  float mask = fillw(max(d + 0.014, abs(h) - 0.528), 0.045);
  return vec4(col, mask * smoothstep(0.012, 0.19, cover));
}`,
});
