import { defineShape } from '../core/define.ts';

// The two halves share a cut. In this local pattern x measures distance from the button line.
export const shirtCollar = defineShape({
  name: 'shirt-collar-spring',
  about: 'A split shirt yoke, arched neckband and two folding collar points with inset seams.',
  params: { panel: 0, open: 0, kick: 0, reach: 0.42, drop: 0.29, neck: 0.32, buttons: 2, hem: 0.026, bias: 0 },
  glsl: `float seamDist(vec2 q, vec2 a, vec2 b) {
  vec2 line = b - a;
  return dot(q - a, normalize(vec2(line.y, -line.x)));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float side = sign(uv.x);
  float spread = p_open + p_kick * (1.0 + side * p_bias);
  float neck = p_neck;
  vec2 root = vec2(neck, 0.49);
  vec2 notch = vec2(0.026 + 0.21 * spread, 0.055 + 0.09 * spread);
  float split = 0.04 - 0.34 * p_open;
  if (p_panel < 0.5) {
    // Curved shoulder caps and a V that deepens down the button stand as the top comes loose.
    float shoulder = q.y - 0.36 + 0.55 * q.x - 0.14 * p_open * (1.0 - smoothstep(0.36, 0.83, q.x));
    float sleeve = q.x - 0.83 + 0.16 * (q.y + 0.35);
    float bottom = -0.73 - q.y + 0.13 * q.x * q.x;
    float cut = q.y < notch.y ? -seamDist(q, vec2(0.0, split), notch) : -seamDist(q, notch, root);
    float d = max(max(sleeve, bottom), max(shoulder, cut));
    float fold = max(0.0, q.y - split) * notch.x / max(0.015, notch.y - split);
    float facing = q.x - 0.088 - min(notch.x, fold) * p_open;
    vec3 cloth = mix(c0, c1, 0.32 * smoothstep(0.22, 0.81, q.x));
    cloth = mix(cloth, c1, 0.68 * fillw(facing, 0.1));
    cloth = mix(cloth, c2, 0.74 * stroke(facing, 0.011));
    float piping = abs(shoulder + 0.057);
    cloth = mix(cloth, c1, stroke(piping, 0.023));
    float spacing = 0.25 / max(1.0, p_buttons - 1.0);
    float idx = clamp(floor((-q.y - 0.38) / spacing + 0.5), 0.0, p_buttons - 1.0);
    vec2 b = vec2(q.x, q.y + 0.38 + spacing * idx);
    float button = length(b) - 0.048;
    cloth = mix(cloth, c2, fillw(button, 0.055));
    cloth = mix(cloth, c0, fillw(length(b - vec2(0.016, 0.0)) - 0.009, 0.015));
    // The fastening stays sewn to one side of the opening, unlike the fixed buttons below.
    vec2 stud = uv - vec2(-0.042 - 0.145 * spread, -0.045 - 0.04 * p_open);
    float rim = length(stud);
    cloth = mix(cloth, c1, fillw(rim - 0.067, 0.07));
    cloth = mix(cloth, c2, fillw(rim - 0.047, 0.05));
    cloth = mix(cloth, c0, fillw(length(vec2(abs(stud.x) - 0.016, stud.y)) - 0.009, 0.015));
    return vec4(inked(cloth, 2.0 * d), fillw(d, 0.2));
  }
  if (p_panel < 1.5) {
    float arch = q.y + 0.10 * pow(abs(q.x / neck), 2.0);
    float band = max(abs(arch - 0.49) - 0.105, q.x - neck - 0.015);
    vec3 lining = mix(c0, c1, smoothstep(0.40, 0.59, arch));
    lining = mix(lining, c2, stroke(arch - 0.553, 0.018));
    return vec4(inked(lining, band * 2.0), fillw(band, 0.18));
  }
  // The tip swings farther than the root, exposing the underside at full extension.
  vec2 tip = vec2(0.235 + p_reach * spread, -p_drop + 0.225 * spread + 0.22 * p_kick + side * p_bias * 0.09);
  vec2 elbow = vec2(neck + 0.17 + 0.128 * spread, 0.142 + 0.14 * spread);
  float lower = seamDist(q, notch, tip);
  float outer = seamDist(q, tip, elbow);
  float roll = seamDist(q, elbow, root);
  float inner = seamDist(q, root, notch);
  float edge = max(max(lower, outer), max(roll, inner));
  float crease = seamDist(q, notch, elbow);
  vec3 face = mix(c0, c1, 0.48 * smoothstep(-0.04, 0.22, crease));
  face = mix(face, c1, 0.8 * fillw(crease + 0.01, 0.1));
  face = mix(face, c2, 0.68 * stroke(crease, 0.016));
  float trim = abs(max(lower, outer) + p_hem);
  face = mix(face, c2, stroke(trim, p_hem * 0.48) * fillw(max(roll, inner) + p_hem, 0.03));
  return vec4(inked(face, 2.5 * edge), fillw(edge, 0.25));
}`,
});
