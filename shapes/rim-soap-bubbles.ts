import { defineShape } from '../core/define.ts';

export const rimFilm = defineShape({
  name: 'rim-soap-film',
  about: 'A transparent soap cap with a flattened foot, interference fringe and paired window reflections.',
  params: { skin: 0.08, shine: 1, shift: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float r = length(q);
  float h = sqrt(max(0.0, 1.0 - r*r));
  float band = 0.5 + 0.5 * sin(8.0*h + 3.4*q.y + 1.7*q.x + p_phase);
  float wide = max(p_skin, 0.92*PIXEL) * (1.0 + 0.44*band - 0.25*q.y);
  float edge = max(r - 1.0, -0.91 - q.y);
  float lip = abs(edge + 0.5*wide) - 0.5*wide;
  float shell = fillw(lip, 0.38);
  float veil = EDGE > 0.2 ? (0.055 + 0.32*pow(r, 4.0) + 0.15*band*r) * fillw(edge, 0.42) : 0.0;
  vec3 film = mix(c0, c1, smoothstep(0.12, 0.88, band));
  vec2 axis = normalize(vec2(-0.61 + p_shift, 0.8));
  vec2 v = vec2(dot(q, axis), dot(q, vec2(axis.y, -axis.x)));
  float bow = length(vec2((r - 0.74)*3.3, v.y)) - 0.305*p_shine;
  float pane = fillw(max(bow, -v.x), 0.18);
  float spot = fillw(length(v - vec2(0.53, 0.41)) - 0.082*p_shine, 0.10);
  float glint = max(pane, spot);
  float bounce = fillw(max(abs(r - 0.8) - 0.044*p_shine, length(v + vec2(0.74,0.16)) - 0.32), 0.14);
  vec3 surface = mix(film, inked(film, lip*4.0), shell);
  vec3 paint = mix(surface, c2, max(glint, 0.72*bounce));
  return vec4(paint, max(max(shell, veil), max(glint, bounce)));
}`,
});

export const wetLip = defineShape({
  name: 'soap-rim-ledge',
  about: 'A short rolled edge with a glazed bevel, rounded ends and a narrow reflected stripe.',
  params: { round: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = max(0.0, abs(uv.x) - (0.98 - p_round)) / p_round;
  float d = length(vec2(x, uv.y)) - 0.92;
  float bevel = smoothstep(-0.64, 0.28, uv.y);
  vec3 base = mix(c0, c1, 0.2 + 0.72*bevel);
  float stripe = stroke(uv.y - 0.42, 0.19) * (1.0 - smoothstep(0.65, 0.94, abs(uv.x)));
  return vec4(inked(mix(base, c2, 0.84*stripe), d), fillw(d, 0.45));
}`,
});
