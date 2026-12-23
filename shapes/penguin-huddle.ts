// Shapes for the slowly circling penguin huddle: the upright penguin, the ice floe it shuffles on and a snow heap.
import { defineShape } from '../core/define.ts';

/**
 * A plump penguin standing upright, front on: dark back and head, pale belly and cheeks, flippers hinged at the
 * shoulders, a short beak and two flat feet. c0 is the back, c1 the belly and cheeks, c2 the beak, feet and flipper
 * tint. `flap` lifts the flippers out from the body, `turn` shifts the face to one side, `blink` closes the eyes,
 * `shade` darkens the whole bird for the far side of the huddle. Colours come from the layer, so a game's colours
 * reach every part of it.
 */
export const penguin = defineShape({
  name: 'huddle-penguin',
  about: 'A plump upright penguin facing the viewer: dark back and head, pale belly and cheeks, flippers, beak and feet.',
  params: { flap: 0.35, turn: 0, blink: 0, shade: 1 },
  glsl: `float ell(vec2 q, vec2 ax) { return (length(q / ax) - 1.0) * min(ax.x, ax.y); }
float sunion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 turn2(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 m = vec2(abs(p.x), p.y);
  // Body: an upright teardrop trunk, narrow through the chest, with a round head on top.
  float lower = ell(p - vec2(0.0, -0.22), vec2(0.46, 0.50));
  float chest = ell(p - vec2(0.0, 0.04), vec2(0.36, 0.40));
  float head = ell(p - vec2(0.0, 0.55), vec2(0.28, 0.27));
  float trunk = sunion(sunion(lower, chest, 0.14), head, 0.12);
  // Flipper: hinged at the shoulder; pressed to the body at flap 0 and lifted out at 1.
  float aF = 0.10 + 0.72 * clamp(p_flap, 0.0, 1.0);
  vec2 fq = turn2(m - vec2(0.36, 0.06), -aF) - vec2(0.0, -0.24);
  float flip = ell(fq, vec2(0.080, 0.235));
  float dBody = sunion(trunk, flip, 0.05);
  // Feet: two flat ovals resting at the bottom.
  float feet = ell(m - vec2(0.21, -0.79), vec2(0.175, 0.072));
  float body = sunion(dBody, feet, 0.035);

  // Markings: pale belly low on the front, a small pale ring round each eye, a short beak between them.
  float belly = max(ell(p - vec2(0.0, -0.26), vec2(0.29, 0.36)), trunk + 0.02);
  vec2 hp = p - vec2(p_turn * 0.10, 0.0);
  float face = max(length(vec2(abs(hp.x), hp.y) - vec2(0.115, 0.585)) - 0.078, head - 0.02);
  vec2 eq = vec2(abs(hp.x), hp.y) - vec2(0.115, 0.595);
  float eye = ell(eq, vec2(0.048, 0.046 * (1.0 - 0.88 * clamp(p_blink, 0.0, 1.0)) + 0.012));
  float beak = ell(hp - vec2(0.0, 0.455), vec2(0.105, 0.075));

  vec3 col = c0;
  col = mix(col, c1, fillw(belly, 0.38));
  col = mix(col, c1, fillw(face, 0.18));
  col = mix(col, inked(mix(c0, c2, 0.45), flip), fillw(flip, 0.30));
  col = mix(col, inked(c2, feet), fillw(feet, 0.20));
  col = mix(col, inked(c2, beak), fillw(beak, 0.18));
  col = mix(col, c0, fillw(eye, 0.10));
  // Slight grounding shade: the lower body sits darker in its own shadow.
  col *= mix(0.86, 1.0, smoothstep(-0.7, 0.4, p.y));
  col *= clamp(p_shade, 0.4, 1.2);
  return vec4(inked(col, body), fill(body));
}`,
});

/**
 * A rounded sheet of ice lying on the floor: mottled ice body, pale frozen veins, a scuffed ring where the huddle
 * shuffles, a soft contact shade at its heart and a frosted rim. c0 is the ice, c1 its lighter mottling and scuffs,
 * c2 the frost and veins. `rim`, `shade`, `shadeR`, `track`, `trackR` and `phase` size the details in uv units.
 */
export const floe = defineShape({
  name: 'huddle-floe',
  about: 'A rounded ice floe on the floor with frosted rim, pale veins, a scuffed ring and soft contact shade.',
  params: { rim: 0.11, shade: 0.6, shadeR: 0.45, track: 0.35, trackR: 0.52, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float wob = 0.035 * vnoise(dir * 2.3 + vec2(p_phase, 1.7)) + 0.018 * vnoise(dir * 4.9 + vec2(3.1, p_phase * 1.3));
  float edge = 0.80 + wob;
  float d = r - edge;
  float n1 = fbm(uv * 2.0 + vec2(p_phase * 0.6, 2.3));
  float n2 = vnoise(uv * 4.6 + vec2(7.1, p_phase * 1.1));
  vec3 col = mix(c0, c1, smoothstep(0.32, 0.74, n1) * 0.42);
  col = mix(col, c2, 0.16 * smoothstep(0.62, 0.80, n2) * (1.0 - smoothstep(0.35, 0.76, r)));
  // The ice sits dark under the huddle so the birds stand out from it.
  col *= 0.78 + 0.22 * smoothstep(0.35, 0.78, n1);
  float track = exp(-pow(abs((r - p_trackR) / 0.075), 2.0));
  col = mix(col, c1, p_track * track * (0.5 + 0.5 * n2));
  float shade = 1.0 - smoothstep(0.18, p_shadeR, r);
  col *= 1.0 - p_shade * 0.34 * shade;
  float rim = smoothstep(edge - p_rim, edge - 0.012, r);
  col = mix(col, c2, rim * (0.50 + 0.5 * n2));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A low rounded snow heap with a shaded base: the flat stand-in for the solid drift lumps. c0 is the lit top,
 * c1 the body, c2 the crest highlight.
 */
export const mound = defineShape({
  name: 'huddle-mound',
  about: 'A low rounded snow heap, lit on top and shaded along its base.',
  params: { phase: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float hump = 0.52 - 0.75 * x * x + 0.09 * (vnoise(vec2(x * 2.8 + p_phase * 3.0, 1.7)) - 0.5);
  float d = max(uv.y - hump, abs(x) - 0.92);
  d = max(d, max(length(uv * vec2(0.94, 1.06)) - 0.95, -uv.y - 0.86));
  float n = vnoise(uv * 4.0 + vec2(p_phase * 5.0, 3.0));
  vec3 col = mix(c1, c0, smoothstep(-0.35, hump * 0.85, uv.y + (n - 0.5) * 0.2));
  col = mix(col, c2, 0.30 * smoothstep(0.55, 0.95, uv.y / max(hump, 0.15)) * (0.5 + n));
  col *= 1.0 - 0.24 * (1.0 - smoothstep(-0.85, -0.2, uv.y));
  return vec4(inked(col, d), fill(d));
}`,
});
