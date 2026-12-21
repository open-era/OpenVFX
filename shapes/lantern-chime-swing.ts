import { defineShape } from '../core/define.ts';

/** Ribbed glass, a curled roof and a hanging eye share the same turning frame. */
export const cageLamp = defineShape({
  name: 'chime-cage-lamp',
  about: 'A hanging lantern with a domed canopy, side rails and a bright cut-glass lens.',
  params: { heat: 1, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float wall = x - (0.51 + 0.13 * y);
  float pane = max(wall, abs(y + 0.075) - 0.47);
  float roof = max(abs(y - 0.52) - 0.155, x - 0.71 + 1.54 * (y - 0.37));
  float eave = max(x - 0.75, abs(y - 0.37 - 0.14 * pow(x, 4.0)) - 0.055);
  float base = max(x - 0.57 + 0.65 * (-y - 0.52), abs(y + 0.60) - 0.115);
  float foot = abs(uv.x) + abs(y + 0.75) - 0.17;
  float eye = abs(length(uv - vec2(0.0, 0.76)) - 0.137) - 0.055;
  float d = min(min(min(roof, eave), min(base, foot)), min(eye, pane));
  float arch = abs(uv.x - p_turn) + 0.44 * abs(y + 0.08);
  float rail = min(-wall, abs(abs(uv.x - p_turn) - (0.29 + 0.07*y)) + 0.055);
  vec3 glass = mix(c0, c2, 0.34 + 0.66 * (1.0 - smoothstep(0.09, 0.42, arch)) * p_heat);
  glass = mix(c1, glass, smoothstep(0.055, 0.095, rail));
  float trim = max(1.0 - smoothstep(0.018, 0.049, abs(y + 0.58)), fillw(eave, 0.1));
  vec3 metal = mix(c1, c0, 0.22 + 0.75 * trim);
  metal = mix(metal, c2, 0.78 * fillw(foot, 0.12));
  vec3 col = mix(metal, glass, fillw(pane, 0.15));
  return vec4(inked(col, d), fillw(d, 0.23));
}`,
});

/** Coordinates run from the hanging eye at the top to the open lip below. */
export const singingTube = defineShape({
  name: 'chime-singing-tube',
  about: 'A polished tubular bell with a rolled mouth and a travelling reflection.',
  params: { note: 0, wave: 0, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x) * 1.45;
  float y = uv.y * 1.42;
  float shoulder = abs(y + 0.045) - 0.766;
  float shell = max((x - 0.58)*0.36, shoulder);
  float lip = max((x - 0.82)*0.36, abs(y + 0.77 - 0.073*x*x) - 0.079);
  float collar = max((x - 0.75)*0.36, abs(y - 0.635) - 0.055);
  float loopD = length(vec2(x*0.36, y - 0.77)) - 0.135;
  float eye = abs(loopD) - 0.042;
  float hook = max((x - 0.14)*0.36, abs(y - 1.02) - 0.15);
  float d = min(hook, min(min(shell, lip), min(collar, eye)));
  float facet = 1.0 - smoothstep(0.04, 0.36, abs(uv.x*1.45 + 0.24 + p_gleam));
  float band = 1.0 - smoothstep(0.018, 0.044, abs(abs(y + 0.05) - 0.52));
  float trim = max(band, max(fillw(collar, 0.09), fillw(lip, 0.12)));
  vec3 body = mix(c0, c1, 0.12 + 0.53 * facet + 0.24 * x);
  body = mix(body, c1, trim * 0.89);
  float wave = 1.0 - smoothstep(0.035, 0.42, abs(y - 0.78 + 1.58 * p_wave));
  vec3 lit = mix(c1, c2, clamp(0.42 + 0.46 * facet + 0.58 * wave, 0.0, 1.0));
  vec3 col = mix(body, lit, p_note);
  col = mix(col, c2, wave * p_note);
  return vec4(inked(col, 1.45*d), fillw(d, 0.14));
}`,
});
