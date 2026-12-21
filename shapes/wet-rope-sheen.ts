import { defineShape } from '../core/define.ts';

// A wet twisted rope drawn on a sagging curve: the same curve drives the travelling sheen
// so the reflection stays registered with the twisted fibres as the rope sags.
export const wetRope = defineShape({
  name: 'wet-rope',
  about: 'A sagging wet twisted rope with a damp underside, water beads and glistening strand ridges.',
  params: { sag: 0.96, radius: 0.336, turns: 16, wet: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.92;
  float cy = p_sag * (x * x - 0.5);
  float y = uv.y - cy;
  float capT = clamp((abs(x) - 0.84) / 0.12, 0.0, 1.0);
  float taper = sqrt(max(0.0, 1.0 - capT * capT));
  float rr = p_radius * taper;
  float z = clamp(y / max(rr, 1e-4), -1.0, 1.0);
  float angle = asin(z);
  float phase = 3.141593 * p_turns * x + 2.7 * angle + PLAY * 5.0;
  float ridge = 0.5 + 0.5 * cos(phase);
  float d = abs(y) - rr * (0.80 + 0.20 * ridge);
  d = max(d, (abs(x) - 0.96) * 3.0);
  float top = smoothstep(-0.95, 0.85, z);
  float wet = p_wet;
  float fibre = 0.5 + 0.5 * sin(38.0 * x + 2.4 * angle + PLAY * 11.0);
  vec3 body = mix(c1, c0, 0.05 + 0.72 * top);
  body *= 0.76 + 0.20 * fibre * (0.35 + 0.65 * top);
  float groove = 1.0 - smoothstep(0.0, 0.45, ridge);
  body = mix(body, c1 * 0.55, 0.55 * groove);
  float gloss = smoothstep(0.45, 0.98, ridge) * smoothstep(-0.3, 0.75, z);
  body = mix(body, c2, 0.75 * wet * gloss);
  float bcell = x * 11.0 + 0.37 * p_turns;
  float bfrac = fract(bcell);
  float bslot = floor(bcell);
  float bz = -0.58 + 0.16 * sin(bslot * 2.3 + PLAY * 6.0);
  float bx = bfrac - 0.5;
  float bd = length(vec2(bx, (z - bz) * 0.9));
  float bead = (1.0 - smoothstep(0.08, 0.22, bd)) * step(0.15, hash21(vec2(bslot, 3.7))) * wet;
  body = mix(body, c2, 0.9 * bead);
  float glint = (1.0 - smoothstep(0.0, 0.08, length(vec2(bx + 0.06, (z - bz - 0.07) * 0.9)))) * wet;
  body = mix(body, c0, 0.55 * glint);
  return vec4(inked(body, d * 0.95), fillw(d, max(rr, 0.04)));
}`,
});

// The silver reflection itself: a band with a sharp leading edge and a long tail behind it,
// catching the twisted strand crests and the film of water on top of the rope.
export const wetRopeSheen = defineShape({
  name: 'wet-rope-sheen',
  about: 'A travelling silver reflection band that catches the crests of a wet twisted rope.',
  params: { sag: 0.96, radius: 0.336, turns: 16, pos: -1.12, width: 0.22, gain: 1, silver: 1, light: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.92;
  float cy = p_sag * (x * x - 0.5);
  float y = uv.y - cy;
  float capT = clamp((abs(x) - 0.84) / 0.12, 0.0, 1.0);
  float taper = sqrt(max(0.0, 1.0 - capT * capT));
  float rr = p_radius * taper;
  float z = clamp(y / max(rr, 1e-4), -1.0, 1.0);
  float angle = asin(z);
  float phase = 3.141593 * p_turns * x + 2.7 * angle + PLAY * 5.0;
  float ridge = 0.5 + 0.5 * cos(phase);
  float d = abs(y) - rr * (0.80 + 0.20 * ridge);
  d = max(d, (abs(x) - 0.96) * 3.0);
  float dx = x - p_pos;
  float behind = exp(-max(0.0, -dx) / max(0.02, p_width));
  float ahead = 1.0 - smoothstep(0.0, 0.07, max(0.0, dx));
  float band = mix(ahead, behind, step(dx, 0.0)) * p_gain;
  float top = smoothstep(-0.9, 0.85, z);
  float crest = smoothstep(0.3, 0.95, ridge);
  float hair = 0.5 + 0.5 * sin(96.0 * x + 7.0 * angle + SEED * 17.0);
  float shine = band * (0.24 + 0.76 * crest) * (0.32 + 0.68 * top) * (0.82 + 0.30 * hair);
  float broad = band * (0.62 + 0.38 * top) * (0.5 + 0.5 * crest);
  float film = band * smoothstep(0.35, 0.95, z) * (0.45 + 0.55 * top);
  vec3 col = mix(c2, c1, clamp(band * 1.15, 0.0, 1.0));
  col = mix(col, c0, clamp(0.55 * film + 0.75 * shine + 0.55 * broad, 0.0, 1.0));
  float value = (col.r + 2.0 * col.g + col.b) * 0.25;
  vec3 silverTone = vec3(sqrt(sqrt(max(0.0, value))));
  if (p_light > 0.5) silverTone = vec3(clamp(value * 0.5 + 0.08, 0.0, 0.8));
  col = mix(col, silverTone, p_silver * 0.9);
  float cover = fillw(d, max(rr, 0.04));
  float a = cover * clamp(0.9 * broad + 1.1 * shine + 0.5 * film, 0.0, 1.0);
  float haloA = EDGE * 0.5 * halo(max(d, 0.0), 0.16) * band * (0.35 + 0.35 * top);
  a = max(a, haloA);
  if (EDGE < 0.2) {
    float hard = step(0.12, band) * step(0.20, 0.16 + 0.48 * crest + 0.48 * top);
    a = cover * hard;
    col = mix(c1, c0, step(0.45, band * (0.45 + 0.55 * crest)));
    col = mix(col, c2, step(band, 0.30));
    float flatValue = (col.r + 2.0 * col.g + col.b) * 0.25;
    vec3 flatTone = vec3(sqrt(sqrt(max(0.0, flatValue))));
    if (p_light > 0.5) flatTone = vec3(clamp(flatValue * 0.5 + 0.08, 0.0, 0.8));
    col = mix(col, flatTone, p_silver * 0.9);
  }
  return vec4(col, a);
}`,
});
