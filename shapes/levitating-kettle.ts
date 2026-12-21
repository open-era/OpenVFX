import { defineShape } from '../core/define.ts';

export const enamelKettle = defineShape({
  name: 'enamel-kettle',
  about: 'A bellied stove kettle with a rolled spout, arching bail, spun lid and polished foot.',
  params: { shine: 0, arch: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.11, 0.0);
  float x = q.x;
  float y = q.y;
  // An arched handle disappears behind the two shoulder rivets.
  vec2 h = vec2(x, (y - 0.025) * 0.46 / p_arch);
  float bail = max(abs(length(h) - 0.46) - 0.044, 0.012 - y);
  float grip = max(max(abs(length(h) - 0.46) - 0.072, abs(x) - 0.29), -y);
  float d = min(bail, grip);
  vec3 paint = mix(c2, c1 * 0.64, fillw(grip, 0.09));
  paint += c0 * 0.48 * stroke(length(h) - 0.49, 0.015) * fillw(grip, 0.08);
  // The spout bends out of the low shoulder and flares at its mouth.
  float t = clamp((y + 0.27) / 0.54, 0.0, 1.0);
  float curve = 0.45 + 0.49 * (t + 0.13 * sin(6.283185 * t));
  float span = 0.21 - 0.15 * t + 0.07 * smoothstep(0.8, 1.0, t);
  float neck = max(abs(x - curve) - span, abs(y) - 0.27);
  vec2 mouth = vec2(x - 0.94, (y - 0.27) * 2.9);
  float lip = length(mouth) - 0.15;
  float spout = min(neck, lip * 0.52);
  vec3 tube = mix(c0, c1, smoothstep(-0.7, 0.3, (x - curve) / span));
  tube = mix(tube, c2, fillw(lip, 0.08));
  tube = mix(tube, c1 * 0.28, fillw(lip + 0.06, 0.045));
  paint = mix(paint, tube, fillw(spout, 0.1));
  d = min(d, spout);
  // Convex enamel belly with a dark reflected horizon and a moving softbox highlight.
  vec2 b = vec2(x, (y + 0.225) * 1.23);
  float bowl = max(length(b) - 0.635, max(y - 0.16, -0.625 - y));
  float foot = max(abs(x) - 0.435, abs(y + 0.626) - 0.038);
  float shell = min(foot, bowl);
  float rim = length(b);
  vec3 enamel = mix(c0, c1, smoothstep(-0.29, 0.32, x - y * 0.84 - 0.17));
  enamel *= 1.0 - 0.47 * smoothstep(0.34, 0.61, rim);
  enamel = mix(enamel, c2, 0.84 * smoothstep(0.555, 0.635, rim));
  float band = y + 0.46 - 0.18 * x * x;
  enamel = mix(enamel, c2, max(stroke(band, 0.039), stroke(band + 0.075, 0.013)));
  vec2 shine = vec2(x + 0.327 - p_shine * 0.06 - 0.62 * (y + 0.24) * (y + 0.24), (y + 0.125) * 0.55);
  enamel += c0 * 0.61 * fillw(length(shine) - 0.074, 0.08);
  enamel = mix(enamel, c2, fillw(foot, 0.08));
  paint = mix(paint, enamel, fillw(shell, 0.24));
  d = min(d, shell);
  float pin = length(vec2(abs(x) - 0.45, y - 0.04));
  paint = mix(paint, c2, fillw(pin - 0.067, 0.08));
  paint = mix(paint, c1, fillw(pin - 0.029, 0.04));
  float cap = max(length(vec2(x, (y - 0.128) * 2.8)) - 0.401, 0.14 - y);
  float seam = max(abs(x) - 0.45, abs(y - 0.148) - 0.034);
  float knob = min(length(vec2(x, y - 0.336)) - 0.078, max(abs(x) - 0.045, abs(y - 0.273) - 0.049));
  float lid = min(cap, min(seam, knob));
  vec3 top = mix(c0, c1, smoothstep(-0.28, 0.14, x));
  top = mix(top, c2, fillw(min(seam, knob), 0.07));
  paint = mix(paint, top, fillw(lid, 0.09));
  d = min(d, lid);
  return vec4(inked(paint, 1.85 * d), fillw(d, 0.24));
}`,
});

export const giltNimbus = defineShape({
  name: 'gilt-nimbus',
  about: 'A continuous aureole with moving chased arcs around its outer edge.',
  params: { band: 0.048, turn: 0, chase: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) + p_turn;
  float crest = cos(p_chase * a);
  float line = abs(r - 0.76) - p_band * (0.52 + 0.12 * crest);
  float chase = max(abs(r - 0.85) - 0.011, 0.16 * (0.06 - crest));
  float dist = min(line, chase);
  float heat = 0.5 + 0.5 * cos(3.0 * a);
  vec3 metal = mix(c0, c1, 0.45 * heat * heat);
  float light = EDGE * 0.56 * halo(max(line, 0.0), 0.102);
  return vec4(metal, max(fillw(dist, 0.065), light));
}`,
});

export const kettleStar = defineShape({
  name: 'kettle-star',
  about: 'A concave four-pointed glint with a bright heart.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv) * vec2(1.12, 1.0);
  float d = 0.42 * (p.x + p.y) + 0.79 * p.x * p.y - 0.382;
  return vec4(mix(c0, c1, fillw(d + 0.19, 0.3)), max(fill(d), EDGE * 0.44 * halo(length(uv), 0.52)));
}`,
});
