import { defineShape } from '../core/define.ts';

// A patch of raised hexagonal cells: bevelled rims stand above shallow floors,
// and a low slanting light drags the rim shadows across every cell.
export const honeycombRelief = defineShape({
  name: 'honeycomb-relief',
  about: 'Raised hexagonal honeycomb cells with cast rim shadows shifting inside each well and broad drifting shade bands.',
  params: { cols: 7, wall: 0.2, relief: 0.62, angle: 0.6, sway: 1.5, motion: 0, pace: 2, cloud: 0.55, bands: 2, seed: 0, pass: 0, glint: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float scale = p_cols * 0.5;
  vec2 q = uv * scale + vec2(p_seed * 1.37, p_seed * 2.11);
  vec2 pitch = vec2(1.0, 1.7320508);
  vec2 a = mod(q + pitch * 0.5, pitch) - pitch * 0.5;
  vec2 b = mod(q, pitch) - pitch * 0.5;
  vec2 v = dot(a, a) < dot(b, b) ? a : b;
  vec2 cellId = mod(floor((q - v) / pitch * 2.0 + 0.5), 97.0);
  float grain = hash21(cellId + vec2(p_seed, 3.7));
  float grain2 = hash21(cellId.yx + vec2(2.3, p_seed * 1.4));

  float ax = abs(v.x);
  float ay = abs(v.y);
  float sx = v.x < 0.0 ? -1.0 : 1.0;
  float sy = v.y < 0.0 ? -1.0 : 1.0;
  float slanted = 0.5 * ax + 0.8660254 * ay;
  float hex = max(ax, slanted);
  vec2 an = ax >= slanted ? vec2(sx, 0.0) : vec2(0.5 * sx, 0.8660254 * sy);
  float gap = 0.5 - hex;
  float wallW = 0.02 + p_wall * 0.42;
  float hIn = 0.5 - wallW;

  float ph = p_motion * 6.2831853 * p_pace;
  float ang = p_angle + p_sway * sin(ph);
  vec2 L = vec2(cos(ang), sin(ang));
  float reach = p_relief * 0.5 * (1.0 + 0.16 * cos(ph));

  // Distance from this point toward the light to the inner rim of the cell.
  float toRim = 80.0;
  for (int i = 0; i < 6; ++i) {
    float ia = float(i) * 1.04719755;
    vec2 n = vec2(cos(ia), sin(ia));
    float dl = dot(n, L);
    if (dl > 0.001) {
      toRim = min(toRim, (hIn - dot(v, n)) / dl);
    }
  }
  float sdShadow = toRim - reach;
  float sh = EDGE > 0.2 ? 1.0 - smoothstep(-0.07, 0.07, sdShadow) : fillw(sdShadow, 0.12);

  float wallEdge = gap - wallW;
  float isWall = fillw(wallEdge, 0.35);
  float topT = clamp((gap - wallW * 0.42) / max(wallW * 0.58, 0.001), 0.0, 1.0);
  float lit = clamp(0.5 - 0.5 * dot(an, L), 0.0, 1.0);

  float floorTint = 0.88 + 0.12 * grain2;
  vec3 litFloor = mix(c1, c0, 0.38 + 0.32 * grain2) * floorTint;
  vec3 darkFloor = mix(c1, c0, 0.1) * (0.24 + 0.08 * grain2);
  vec3 floorCol = mix(litFloor, darkFloor, sh);

  vec3 topCol = mix(c2, c0, 0.26 + 0.1 * dot(an, L));
  vec3 bevelCol = mix(mix(c1, c0, 0.16) * 0.5, mix(c2, c0, 0.6), smoothstep(0.12, 0.86, lit));
  vec3 wallCol = mix(topCol, bevelCol, topT);

  // Soft crease where two neighbouring rims meet.
  float crease = 1.0 - smoothstep(0.0, 0.05, gap);
  wallCol *= mix(1.0, 0.7, crease);
  floorCol *= mix(1.0, 0.82, crease);

  vec3 relief = mix(floorCol, wallCol, isWall);
  float disc = length(uv) - 0.93;

  if (p_pass < 0.5) {
    return vec4(inked(relief, disc), fill(disc));
  }
  if (p_pass < 1.5) {
    // Broad drifting cloud shade crossing the comb.
    float w1 = 0.5 + 0.5 * sin(dot(q, vec2(0.82, 0.57)) * p_bands + ph + p_seed);
    float w2 = 0.5 + 0.5 * sin(dot(q, vec2(-0.51, 0.86)) * p_bands * 1.63 - ph + p_seed * 2.1);
    float w3 = 0.5 + 0.5 * sin(dot(q, vec2(0.31, -0.95)) * p_bands * 0.71 + ph * 2.0 + p_seed * 3.7);
    float field = w1 * 0.52 + w2 * 0.3 + w3 * 0.18;
    float th = mix(0.68, 0.44, p_cloud);
    float cov = EDGE > 0.2 ? smoothstep(th - 0.16, th + 0.16, field) : fillw(th - field, 0.2);
    vec3 shadeCol = mix(relief * 0.62, mix(c1, c0, 0.3) * 0.5, 0.34);
    return vec4(shadeCol, fill(disc) * cov);
  }
  // Bright glints running along the lit inner rim of the single face turned to the light.
  float gw = max(wallW * (0.2 + 0.35 * p_glint), PIXEL * scale);
  float gd = abs(gap - wallW * 0.68) - gw;
  float inside = fillw(gap - wallW * 0.99, 0.4);
  float glintMask = fillw(gd, 0.45) * inside;
  float side = EDGE > 0.2 ? smoothstep(0.86, 0.98, lit) : step(0.82, lit);
  float coreT = clamp(1.0 - abs(gap - wallW * 0.68) / max(gw, 0.0001), 0.0, 1.0);
  vec3 glintCol = mix(c1, c0, 0.35 + 0.65 * coreT);
  return vec4(glintCol, fill(disc) * glintMask * side);
}`,
});
