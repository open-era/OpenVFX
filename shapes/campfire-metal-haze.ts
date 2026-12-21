import { defineShape } from '../core/define.ts';

// The same moving optical depth softens the polished bands and the reflected fire.
const shadow = `
  float grain = vnoise(vec2(uv.x * 4.0, uv.y * 95.0 + PLAY * 14.0));
  vec2 q = vec2((uv.x - p_front) / p_width, uv.y * 0.93);
  float curl = vnoise(uv * 4.0 - vec2(p_front * 3.0, PLAY));
  float soot = p_cover * (1.0 - smoothstep(0.12, 1.25, length(q) + 0.42 * (curl - 0.5)));
  float shine = (1.0 - soot) * (1.0 - soot);
`;

export const hearthSteel = defineShape({
  name: 'hearth-steel',
  about: 'Brushed steel with a rolled bevel and slanting reflections muted under a moving smoke bank.',
  params: { front: 0, width: 0.5, cover: 1, polish: 1 },
  glsl: `vec4 shape(vec2 uv) {
  ${shadow}
  vec2 box = abs(uv) - vec2(0.79, 0.72);
  float d = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.14;
  float x = uv.x - uv.y * 0.28 + 0.02 * (grain - 0.5);
  float gleam = 0.73 * halo(abs(x + 0.29), 0.13) + 0.88 * halo(abs(x - 0.37), 0.085);
  gleam += 0.7 * stroke(x - 0.49, 0.022) + 0.63 * stroke(x + 0.13, 0.033);
  float sky = 0.4 + 0.29 * uv.y + 0.14 * sin(9.0 * x) + 0.13 * grain;
  vec3 iron = mix(c1 * 0.65, c0, sky) * (1.0 - 0.48 * soot);
  vec3 silver = c2 * 1.28 + c0 * 0.18;
  float broad = 0.34 * halo(abs(x + 0.24), 0.31) + 0.32 * halo(abs(x - 0.42), 0.24);
  vec3 metal = mix(iron, silver, clamp((gleam + broad) * p_polish * shine, 0.0, 1.0));
  float lip = stroke(d + 0.046, 0.038);
  metal = mix(metal, mix(c1 * 0.25, c2, (0.52 + 0.38 * sin(10.0 * x)) * shine), lip);
  metal *= 1.0 - 0.65 * stroke(d + 0.087, 0.014);
  return vec4(inked(metal, d * 1.6), fillw(d, 0.18));
}`,
});

export const reflectedCoals = defineShape({
  name: 'reflected-coals',
  about: 'Long broken tongues of reflected fire, scattered by brushed grooves and extinguished under soot.',
  params: { front: 0, width: 0.5, cover: 1, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  ${shadow}
  float t = U * 6.2831853;
  float y = uv.y + 0.06 * sin(t * 4.0 + PLAY * 7.0);
  float x = uv.x + 0.56 + y * 0.15 + (grain - 0.5) * 0.12;
  float flick = 0.045 * sin(11.0 * y + 3.0 * t) + 0.022 * cos(16.0 * y - t * 5.0);
  float tongue = abs(x + flick) - (0.12 + 0.11 * y) * p_heat;
  float side = abs(x - 0.23 + flick * 0.6) - (0.049 + 0.045 * y) * p_heat;
  float d = min(max(tongue, abs(y - 0.06) - 0.58), max(side, abs(y - 0.17) - 0.34));
  vec3 hue = mix(c1, c0, smoothstep(-0.55, 0.46, y));
  hue = mix(hue, c2, fillw(tongue + 0.075, 0.1) * smoothstep(-0.2, 0.4, y));
  float a = max(fillw(d, 0.14), EDGE * 0.56 * halo(max(d, 0.0), 0.13));
  return vec4(hue, a * shine);
}`,
});
