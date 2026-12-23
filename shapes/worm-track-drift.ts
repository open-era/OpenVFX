import { defineShape } from '../core/index.ts';

// Both passes share the patch boundary and the advancing lip, so the drift settles exactly over the groove it buries.
export const wormTrackDrift = defineShape({
  name: 'worm-track-drift',
  about: 'A winding groove pressed into a patch of sand, and the rippled sand sheet that fills it behind a scalloped lip.',
  params: { coat: 0, phase: 0, front: -1.4, curl: 0.115, bend: 0.38, turns: 1.35, width: 0.075, beads: 18, ripples: 5 },
  glsl: `float patchEdge(vec2 uv, float phase) {
  vec2 box = abs(uv) - vec2(0.78, 0.67);
  float e = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.13;
  e += 0.038 * (vnoise(uv * 4.6 + phase) - 0.5) + 0.02 * (vnoise(uv * 11.3 - phase * 0.7) - 0.5);
  return e;
}
float lipAt(vec2 uv, float front, float curl, float phase) {
  float wav = sin(uv.y * 5.4 + phase) + 0.52 * sin(uv.y * 11.7 - phase * 1.3 + 1.1)
    + 0.18 * sin(uv.y * 23.0 + phase * 0.9 + 0.4);
  return front + curl * wav - 0.16 * uv.y + 0.055 * (vnoise(uv * vec2(3.1, 7.0) + phase) - 0.5);
}
vec4 shape(vec2 uv) {
  float phase = p_phase;
  float edge = patchEdge(uv, phase);
  float grit = vnoise(uv * 35.0 + phase);
  float fine = vnoise(uv * 63.0 - phase * 0.6);
  float grain = hash21(floor(uv * 74.0) + phase);
  vec3 col;
  float cut = edge;
  if (p_coat < 0.5) {
    // Raw sand carrying the winding groove.
    float lump = vnoise(uv * 3.5 + vec2(phase * 0.6, phase * 0.35));
    vec3 sand = mix(c1, c0, 0.24 + 0.56 * lump + 0.16 * (grit - 0.5));
    sand = mix(sand, c2, 0.2 * smoothstep(0.68, 0.95, fine * 0.55 + lump * 0.52));
    sand *= 0.86 + 0.26 * grit;
    sand = mix(sand, c2, 0.24 * step(0.94, grain));

    float a1 = uv.x * p_turns * 3.14159 + phase;
    float wave = p_bend * (sin(a1) + 0.24 * sin(a1 * 2.07 + 0.9) + 0.08 * sin(a1 * 3.9 + 0.4));
    float slope = p_bend * p_turns * 3.14159 * (cos(a1) + 0.24 * 2.07 * cos(a1 * 2.07 + 0.9) + 0.08 * 3.9 * cos(a1 * 3.9 + 0.4));
    float s = (uv.y - wave) / sqrt(1.0 + slope * slope);
    float taper = sqrt(max(0.0, 1.0 - pow(abs(uv.x) / 0.9, 12.0)));
    float hw = p_width * taper * (0.88 + 0.2 * sin(uv.x * 4.6 + phase * 1.3)) + 0.002;
    float ragged = (vnoise(uv * 21.0 + phase * 1.7) - 0.5) * 0.02 + (vnoise(uv * 52.0 - phase) - 0.5) * 0.008;
    float g = abs(s) - hw + ragged;
    float wall = clamp(s / max(hw, 0.004), -1.0, 1.0);
    float litSide = smoothstep(0.1, 0.95, -wall);
    vec3 pressed = mix(c1 * 0.8, c0 * 0.94, 0.18 + 0.38 * litSide);
    pressed = mix(pressed, c2, 0.34 * smoothstep(0.5, 1.0, litSide));
    float seg = 0.5 + 0.5 * sin(uv.x * p_beads * 6.2832 + 3.2 * wall + phase * 2.0);
    float ridge = smoothstep(0.4, 0.86, seg);
    pressed = mix(pressed, c2, 0.24 * ridge) * (0.78 + 0.34 * ridge);

    float outside = 1.0 - smoothstep(-0.005, 0.005, g);
    float near = (1.0 - smoothstep(0.0, 0.078, g)) * outside;
    float crumb = smoothstep(0.46, 0.72, vnoise(uv * 43.0 + phase * 2.3));
    float upSide = smoothstep(-0.35, 0.45, s);
    vec3 shoulder = mix(sand, c2, 0.6 * near * upSide * (0.45 + 0.55 * crumb));
    shoulder = mix(shoulder, c1, 0.42 * near * (1.0 - upSide) * (0.5 + 0.5 * crumb));
    col = mix(shoulder, pressed, 1.0 - smoothstep(-0.006, 0.006, g));
  } else {
    // Fresh drift sheet, from the upwind edge to the scalloped lip.
    float lip = lipAt(uv, p_front, p_curl, phase);
    float across = uv.x - lip;
    cut = max(edge, across);
    float rough = vnoise(uv * vec2(4.2, 7.6) + phase);
    float swell = vnoise(uv * 2.4 + vec2(phase * 0.4, phase * 0.7));
    float roll = uv.x * 0.92 + 0.24 * uv.y + 0.15 * sin(uv.y * 2.8 + phase * 0.8 + 0.4)
      + 0.065 * sin(uv.y * 6.3 - phase * 0.5 + 1.7) + 0.09 * (rough - 0.5) + 0.05 * (swell - 0.5);
    float rp = fract(roll * p_ripples + phase * 0.31 + 0.18 * sin(uv.y * 1.7 + phase * 0.6));
    float crestR = 1.0 - smoothstep(0.0, 0.22, rp);
    float lee = smoothstep(0.22, 0.5, rp) * (1.0 - smoothstep(0.76, 0.98, rp));
    float fresh = smoothstep(-0.16, -0.02, across);
    float rippled = 1.0 - 0.78 * fresh;
    vec3 sand = mix(c0, c1, 0.18 + 0.4 * lee * rippled + 0.12 * rough + 0.14 * (1.0 - swell) * rippled);
    sand = mix(sand, c2, 0.34 * crestR * rippled);
    sand = mix(sand, c2, 0.28 * step(0.94, grain));
    sand *= 0.9 + 0.13 * grit + 0.07 * grain;
    float rollCrest = exp(-pow(abs((across + 0.028) / 0.026), 2.0));
    float under = exp(-pow(abs((across + 0.1) / 0.05), 2.0));
    float second = exp(-pow(abs((across + 0.17 + 0.03 * sin(uv.y * 9.0 + phase)) / 0.035), 2.0));
    sand = mix(sand, c2, 0.75 * rollCrest);
    sand = mix(sand, c1 * 0.7, 0.6 * under);
    sand = mix(sand, c2, 0.3 * second * rippled);
    col = sand;
  }
  return vec4(inked(col, cut), fillw(cut, 0.12));
}`,
});
