import { defineShape } from '../core/define.ts';

// A fan shell hinged at the bottom, with fluted ribs, scalloped lip, growth arcs and a travelling pearly sheen.
const fan = `
  vec2 h = uv - vec2(0.0, -0.66);
  float reach = length(h);
  float a = atan(h.x, h.y);
  float rib = 0.5 + 0.5 * cos(a * p_ribs * 3.4);
  float rLim = 1.10 + 0.065 * rib;
  float dRim = reach - rLim;
  float dSide = (abs(a) - 0.985) * reach;
  float ear = max(abs(uv.x) - 0.30, abs(uv.y + 0.66) - 0.075);
  float fan = max(dRim, dSide);
  float d = min(fan, ear);`;

export const skiddingShell = defineShape({
  name: 'skidding-shell',
  about: 'A fluted fan shell with a scalloped lip, growth rings, a hinge tab and a sheen band.',
  params: { ribs: 7, glint: 0.6 },
  glsl: `vec4 shape(vec2 uv) {${fan}
  float ridge = smoothstep(0.2, 0.9, rib);
  float span = clamp(reach / 1.15, 0.0, 1.0);
  float ring = fract(reach * 4.6 + 0.12 * rib);
  float ringLine = smoothstep(0.34, 0.46, ring) * (1.0 - smoothstep(0.54, 0.66, ring));
  vec3 col = mix(c1, c0, 0.24 + 0.66 * ridge);
  col = mix(col, c1, 0.30 * ringLine * span);
  col = mix(col, c1, 0.52 * (1.0 - ridge) * smoothstep(0.08, 0.62, span));
  float band = abs(reach - p_glint) - 0.105;
  float sheen = (1.0 - smoothstep(0.0, 0.035, band)) * (0.35 + 0.65 * ridge);
  col = mix(col, c2, clamp(0.58 * sheen + 0.22 * ridge * ridge * span, 0.0, 1.0));
  float ball = length(uv - vec2(0.0, -0.66)) - 0.105;
  if (ball < 0.0) col = mix(c0, c2, 0.42);
  return vec4(inked(col, d), fill(d));
}`,
});
