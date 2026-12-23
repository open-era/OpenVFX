import { defineShape } from '../core/define.ts';

export const brightCutMetal = defineShape({
  name: 'bright-cut-metal',
  about: 'Brushed stock, paired triangular graver cuts and the reflection on their lips.',
  params: { pass: 0, points: 8, waist: 0.31, turn: 0, grain: 1, reveal: 1, sweep: 0, band: 0.2, flare: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float lightX = uv.x + uv.y * 0.32 - p_sweep;
  float ray = exp(-pow(abs(abs(lightX) / p_band), 2.0));
  if (p_pass < 0.5) {
    // The outside bevel faces up into the light, the incised border faces down.
    float oct = mod(a + 0.392699, 0.785398) - 0.392699;
    float d = r * cos(oct) - 0.872;
    float sun = cos(a - oct - 2.15);
    float hair = hash21(vec2(floor((uv.y + 0.08 * uv.x) * 154.0), p_grain));
    float grain = (hair - 0.5) * 0.13;
    float reflection = 0.5 + 0.5 * sin(uv.y * 9.0 + uv.x * 3.0 + p_grain);
    vec3 stock = mix(c0, c1, 0.24 + reflection * 0.25) * (0.51 + grain + 0.18 * uv.y);
    stock = mix(stock, c2, 0.16 * ray + reflection * 0.06);
    vec3 bevel = mix(c0 * 0.33, c2, 0.47 + 0.44 * sun);
    stock = mix(stock, bevel, smoothstep(-0.065, -0.06, d));
    stock = mix(stock, c2, stroke(d + 0.064, 0.012) * (0.4 + 0.34 * sun));
    stock = mix(stock, c0 * 0.17, stroke(r - 0.758, 0.028));
    stock = mix(stock, c2, stroke(r - 0.743, 0.012) * (0.46 - 0.41 * sin(a)));
    return vec4(inked(stock, d), fillw(d, 0.18));
  }

  // Fold into one pair of triangles. The centreline is the bottom of the V cut.
  float halfStep = 3.141593 / p_points;
  float local = mod(a - p_turn + halfStep, 2.0 * halfStep) - halfStep;
  float axis = a - local;
  vec2 q = r * vec2(cos(local), sin(local));
  vec2 valley = p_waist * vec2(cos(halfStep), sin(halfStep));
  vec2 n = normalize(vec2(valley.y, 0.69 - valley.x));
  float cut = dot(vec2(q.x - 0.69 * min(1.0, p_reveal / 0.69), abs(q.y)), n);
  float side = q.y < 0.0 ? -1.0 : 1.0;
  float plane = 0.5 + 0.5 * cos(axis + side * 1.27 + 1.03);
  float spec = exp(-pow(abs(abs(lightX + side * 0.09 + 0.08 * sin(axis)) / p_band), 2.0));
  float edge = max(cut, r - p_reveal);
  if (p_pass < 1.5) {
    float shade = 0.16 + 0.73 * plane;
    vec3 face = mix(c1 * 0.28, c0, plane) * (shade + 0.24 * q.x);
    face = mix(face, c2, plane * plane * (0.38 + 0.6 * spec));
    face = mix(face, c1 * 0.14, stroke(q.y, 0.012) * 0.78);
    face = mix(face, c1 * 0.12, smoothstep(-0.004, 0.004, cut));
    return vec4(inked(face, (edge - 0.017) * 3.0), fillw(edge - 0.017, 0.24));
  }

  float lip = stroke(cut + 0.009, 0.014) * (0.35 + 0.65 * plane);
  float flash = fillw(cut, 0.2) * spec * (0.36 + 0.64 * plane);
  vec2 tip = abs(uv - vec2(cos(axis), sin(axis)) * 0.666);
  float catchLight = exp(-pow(abs(abs(0.666 * (cos(axis) + 0.32 * sin(axis)) - p_sweep) / p_band), 2.0));
  float reach = p_flare * (0.69 + 0.22 * cos(3.0 * axis + p_grain));
  float glint = sqrt(tip.x) + sqrt(tip.y) - sqrt(reach * catchLight);
  float star = fillw(glint, 0.16);
  float shine = max(max(lip, flash) * fillw(r - p_reveal, 0.2), star * smoothstep(0.59, 0.69, p_reveal));
  vec3 polish = mix(c0, c2, max(star, spec));
  float peak = max(star, smoothstep(0.8, 1.0, spec));
  polish = mix(polish, c1, max(star, 0.52 * peak)) * (1.0 + 0.75 * peak);
  return vec4(polish, EDGE < 0.2 ? step(0.51, shine) : shine);
}`,
});
