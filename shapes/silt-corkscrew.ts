import { defineShape } from '../core/index.ts';

// The projected column of a three-start helix winding down to the seabed. Used both as the
// ordinary fallback of the silt volume and as the winding veil in flat hosts.
export const siltCorkscrew = defineShape({
  name: 'silt-corkscrew',
  about: 'Three windings of suspended silt corkscrew down a tall column and fray into murk.',
  params: { turn: 2.4, tighten: 0.3, spin: 0, drift: 0.6, width: 0.08, grain: 0.6, reach: 0.84, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float down = clamp(0.5 - 0.5 * uv.y, 0.0, 1.0);
  float grow = smoothstep(0.0, 0.22, U) * (1.0 - smoothstep(0.74, 0.94, U));
  float amp = max(p_reach * mix(1.0, p_tighten, down) * (0.45 + 0.55 * smoothstep(0.0, 0.12, down)), 0.02);
  float phase = p_spin + p_drift * U + p_turn * 6.2831853 * down;
  float wob = fbm(vec2(down * 2.6 + PLAY * 3.0 - U * 2.2, uv.x * 2.2 + p_spin * 0.4)) - 0.5;
  float dArm = 4.0;
  float lit = 0.5;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float a = phase + fi * 2.0943951;
    float cx = amp * cos(a) + wob * 0.07;
    float z = sin(a);
    float w = p_width * mix(1.0, 0.58, down) * mix(0.7, 1.18, 0.5 + 0.5 * z);
    float di = abs(uv.x - cx) - w * grow;
    if (di < dArm) { dArm = di; lit = 0.5 + 0.5 * z; }
  }
  float grain = fbm(vec2(uv.x * 6.0 + wob * 1.8, down * 9.0 - p_spin * 0.3 + PLAY * 5.0));
  dArm -= (grain - 0.5) * p_grain * 0.16;
  float d = dArm;
  float shade = lit;
  d += (1.0 - grow) * 0.3;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.96);
  // Flat themes draw the three winding arms solid; soft themes let the murk break up along them.
  float softCover = fillw(d, 0.32) * (0.42 + 0.36 * shade + 0.22 * grain);
  float body = mix(softCover, fill(d), p_flat);
  vec3 col = mix(mix(c2, c1, smoothstep(0.08, 0.55, shade)), c0, smoothstep(0.62, 1.0, shade));
  float inkD = d * max(1.0, 0.09 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), body);
}`,
});

// The fan of settled silt lying on the seabed, its spiral bands still turning as the stream lands.
export const siltDeposit = defineShape({
  name: 'silt-deposit',
  about: 'A silt fan swirling out across the seabed with spiral bands and a broken rim.',
  params: { reach: 0.86, twist: 2.3, spin: 0, arms: 3, grain: 0.62, grow: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float g = clamp(p_grow, 0.0, 1.0);
  float R = max(p_reach * pow(g, 0.7), 0.0);
  float n = fbm(uv * 3.1 + vec2(PLAY * 7.0, p_spin * 0.35));
  float band = smoothstep(-0.15, 0.5, sin(ang * p_arms + r * p_twist * 5.0 - p_spin * 1.1 + n * 2.4));
  float rim = R * (0.76 + 0.24 * n + 0.14 * (band - 0.5));
  float d = r - rim;
  d -= (n - 0.5) * p_grain * 0.12 * max(R, 0.04);
  d += (1.0 - smoothstep(0.0, 0.14, g)) * 0.22;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.95);
  float cover = mix(fillw(d, 0.34) * (0.58 + 0.42 * band), fill(d), p_flat);
  vec3 col = mix(mix(c1, c0, 0.25 + 0.65 * band), c2, smoothstep(0.55, 1.0, band) * 0.68);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.35, r)) * 0.35);
  return vec4(inked(col, d), cover);
}`,
});
