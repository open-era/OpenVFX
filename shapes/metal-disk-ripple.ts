import { defineShape } from '../core/define.ts';

export const turnedDisk = defineShape({
  name: 'turned-metal-disk',
  about: 'Lathe marks and opposed specular fans on a chamfered metal disk seen at an angle.',
  params: { tilt: 0.72, depth: 0.09, angle: 2.2, grain: 20, polish: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - 0.5 * p_depth) / p_tilt);
  float r = length(q);
  vec2 n = q / max(r, 0.001);
  float d = length(vec2(uv.x, max(abs(uv.y) - 0.5 * p_depth, 0.0) / p_tilt)) - 0.92;
  vec2 key = vec2(cos(p_angle), sin(p_angle));
  float alignment = dot(n, key);
  float fan = abs(alignment);
  float lobe = pow(fan, 9.0) + 0.32 * pow(1.0 - fan, 3.0);
  float cut = sin(r * p_grain * 6.28318);
  float grain = cut * (0.055 + 0.035 * sin(r * 57.0)) * (1.0 - smoothstep(0.01, 0.045, PIXEL));
  vec3 steel = mix(c1, c0, 0.34 + 0.24 * alignment + grain);
  vec3 face = mix(steel * (0.53 + 0.27 * fan), c2, clamp(p_polish * lobe + grain, 0.0, 1.0));
  face *= 1.0 - 0.45 * stroke(r - 0.836, 0.012);
  vec3 bevel = mix(c1 * 0.48, c2, smoothstep(-0.25, 0.96, alignment));
  face = mix(face, bevel, smoothstep(0.854, 0.878, r));
  float stripe = pow(abs(cos(uv.x * 5.0 + p_angle)), 8.0);
  vec3 wall = mix(c1 * 0.32, c0, 0.12 + 0.64 * stripe);
  vec3 rgb = mix(wall, face, fillw(r - 0.92, 0.08));
  return vec4(inked(rgb, d * 1.8), fillw(d, 0.15));
}`,
});

export const diskCrest = defineShape({
  name: 'metal-disk-crest',
  about: 'An off-centre reflected wave with a sharp crest and a soft inner skirt cut off by the lip of a disk.',
  params: { tilt: 0.72, depth: 0.09, angle: 2.2, offset: 0.24, front: 0.5, band: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - 0.5 * p_depth) / p_tilt);
  vec2 key = vec2(cos(p_angle), sin(p_angle));
  vec2 delta = q - p_offset * key;
  float r = length(delta);
  float arc = abs(dot(delta / max(0.001, r), key));
  float w = max(PIXEL * 1.1, p_band * (0.7 + arc * 0.65));
  float dist = r - p_front;
  float edge = length(q) - 0.906;
  float crest = stroke(dist, w);
  float wake = halo(abs(dist + w * 0.65), w * 2.3);
  float mask = max(crest, EDGE * wake * 0.64) * fillw(edge, 0.07);
  vec3 rgb = mix(c1, c0, smoothstep(-1.6, -0.12, dist / w));
  rgb = mix(rgb, c2, (0.42 + 0.57 * arc) * stroke(dist - 0.2 * w, w * 0.4));
  return vec4(rgb, mask * smoothstep(-0.04, 0.08, p_front));
}`,
});
