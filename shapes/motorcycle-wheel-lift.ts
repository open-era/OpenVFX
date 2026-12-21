import { defineShape } from '../core/define.ts';

// A side view: the tread pattern and cast spokes turn, the light on the sidewall stays put.
export const frontWheel = defineShape({
  name: 'motorcycle-front-wheel',
  about: 'Grooved tire, pinstriped rim, swept spokes and a drilled brake rotor.',
  params: { spin: 0, bead: 0.64, spokes: 5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.9;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001) + p_spin;
  float sky = clamp(0.48 + q.y * 0.48 - q.x * 0.24, 0.0, 1.0);
  float cut = abs(fract(a * 4.77465 - 2.3 * abs(r - 0.946)) - 0.5);
  float groove = fillw(cut - 0.115, 0.12) * smoothstep(0.88, 0.95, r);
  float rubber = max(r - 1.0 + 0.023 * groove, p_bead - r);
  float shoulder = smoothstep(0.83, 0.93, r) * (1.0 - smoothstep(0.93, 1.0, r));
  vec3 tyre = c1 * (0.19 + sky * 0.22 + shoulder * 0.28 - groove * 0.13);
  tyre += c0 * (stroke(r - 0.969, 0.021) * sky * (1.0 - groove) + 0.33 * stroke(r - p_bead - 0.052, 0.016));
  float rim = abs(r - p_bead + 0.043) - 0.054;
  float blade = abs(fract((a + 0.82 * r) * p_spokes / 6.2831853) - 0.5) * 6.2831853 / p_spokes;
  float spoke = max(r * sin(blade) - (0.05 + 0.056 * r), r - p_bead + 0.055);
  float holes = abs(fract(a * 2.22817) - 0.5) * 0.155;
  float rotor = max(abs(r - 0.338) - 0.058, 0.023 - length(vec2(holes, r - 0.342)));
  float alloy = min(min(rim, spoke), min(rotor, r - 0.19));
  vec3 metal = mix(c0, c2, 0.25 + 0.65 * sky);
  metal = mix(metal, c0, fillw(rim, 0.1));
  metal = mix(metal, c2, stroke(r - p_bead + 0.014, 0.025));
  metal = mix(metal, c1, fillw(rotor, 0.12));
  float d = min(rubber, alloy);
  return vec4(inked(mix(tyre, metal, fillw(alloy, 0.1)), d * 1.75), fillw(d, 0.15));
}`,
});

export const frontFork = defineShape({
  name: 'motorcycle-front-fork',
  about: 'A raked telescopic fork over the front mudguard with an exposed axle nut.',
  params: { rake: 0.4, travel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.8;
  vec2 axis = vec2(-sin(p_rake), cos(p_rake));
  vec2 v = vec2(dot(q, vec2(axis.y, -axis.x)), dot(q, axis));
  float r = length(v);
  float fender = max(abs(r - 1.106) - 0.066, max(0.28 - v.y, v.x - 0.9));
  float sleeve = max(abs(v.x) - 0.109, abs(v.y - 0.455) - 0.485);
  float tube = max(abs(v.x) - 0.067, abs(v.y - 1.08) - 0.46 - p_travel);
  float clampBar = max(abs(v.x) - 0.157, abs(v.y - 1.49 - p_travel) - 0.08);
  float leg = min(min(sleeve, tube), min(clampBar, r - 0.156));
  vec3 paint = mix(c0, c1, smoothstep(-0.06, 0.095, v.x));
  paint = mix(paint, c2, fillw(tube, 0.12) * smoothstep(0.9, 0.97, v.y));
  paint = mix(paint, c0, fillw(clampBar, 0.1));
  paint = mix(paint, c2, max(stroke(v.y - 0.82, 0.055), fillw(r - 0.082, 0.1)));
  paint = mix(paint, c1 * 0.32, fillw(r - 0.042, 0.07));
  vec3 guard = mix(c1, c0, smoothstep(1.055, 1.12, r));
  float d = min(fender, leg);
  return vec4(inked(mix(guard, paint, fillw(leg, 0.13)), d * 1.55), fillw(d / 1.8, 0.08));
}`,
});

export const asphaltStrip = defineShape({
  name: 'motorcycle-asphalt-strip',
  about: 'A broken strip of asphalt, lane paint and a contact shadow that draws in under the wheel.',
  params: { roll: 0, gap: 0, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x + p_roll, uv.y);
  float grain = hash21(floor(q * vec2(74.0, 9.0)) + PLAY);
  float edge = abs(uv.x) + 0.16 * abs(uv.y) + 0.07 * grain;
  float d = max(edge - 0.97, abs(uv.y) - 0.69 + 0.19 * grain);
  float dash = max(abs(q.y + 0.29) - 0.155, abs(fract(q.x * 1.75) - 0.5) - 0.27);
  vec3 road = c1 * (0.26 + grain * 0.19) + c0 * step(0.95, grain) * 0.28;
  road = mix(road, c2, fillw(dash, 0.1));
  road = mix(road, c0, stroke(q.y - 0.41, 0.089));
  float shadow = length(vec2((uv.x - p_offset) / (0.37 - 0.18 * p_gap), (uv.y - 0.24) / 0.23));
  road *= 1.0 - (0.86 - 0.42 * p_gap) * (1.0 - smoothstep(0.58, 1.0, shadow));
  return vec4(inked(road, d * 1.7), fillw(d, 0.1));
}`,
});
