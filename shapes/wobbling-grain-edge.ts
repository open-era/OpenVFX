import { defineShape } from '../core/define.ts';

/** Three passes sample the same moving contour over a fixed bed of stipple. */
export const grainShadow = defineShape({
  name: 'wobbling-grain-edge',
  about: 'A cast shadow breaking into progressively sparser grains towards the far edge.',
  params: { band: 0, phase: 0, swing: 0.1, feather: 0.16, pitch: 0.03, density: 1, tone: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // The near end stays planted while the far end follows a swaying light.
  vec2 floorPoint = uv * 1.12;
  float reach = smoothstep(-0.72, 0.78, floorPoint.x);
  float sweep = sin(p_phase) + 0.28 * sin(2.0 * p_phase + 1.2);
  vec2 q = floorPoint;
  q.y -= p_swing * (reach - 0.17) * sweep;
  q.y *= 1.14 - 0.26 * reach;
  float angle = atan(q.y, q.x + 0.00001);
  float bend = 0.36 * sin(3.0 * angle + p_phase) + 0.27 * sin(5.0 * angle - 2.0 * p_phase)
    + 0.18 * sin(8.0 * angle + p_phase + PLAY * 6.28);
  vec2 anchor = vec2(PLAY * 13.0, PLAY * 29.0);
  float tooth = vnoise(q * 13.0 + anchor) - 0.5;
  float d = length(q) - 0.65 - p_swing * bend * smoothstep(0.18, 0.54, length(q)) - 0.058 * tooth;
  float width = p_feather * (0.55 + 0.65 * reach);
  float edge = d / width;
  float grainSize = max(p_pitch, PIXEL * 1.08);
  vec2 grid = mat2(0.8, 0.6, -0.6, 0.8) * floorPoint / grainSize + anchor;
  grid += 0.42 * vec2(vnoise(grid * 0.79), vnoise(grid.yx * 0.87 + 6.3));
  vec2 cell = floor(grid);
  float toss = hash21(cell);
  float grit = hash21(cell + vec2(9.4, 4.8));
  float fade = smoothstep(-1.0, 1.0, edge);
  if (p_band < 0.5) {
    float body = d + width * (0.17 + 0.48 * toss);
    float shade = smoothstep(-0.66, -0.05, d) * (0.63 + 0.3 * reach);
    // The grazing light lifts a grainy crescent along the unanchored side.
    float crescent = smoothstep(-0.43, -0.12, d + 0.13 * (grit - 0.5)) * reach;
    vec3 ink = mix(c0, c1, 0.68 * shade);
    ink = mix(ink, c2, 0.8 * crescent) * (0.58 + 0.58 * shade + 0.1 * grit);
    return vec4(inked(ink * p_tone, body), fillw(body, 0.16));
  }
  if (p_band < 1.5) {
    float border = max(-d - width, d + width * (toss - 0.5));
    vec3 tint = mix(c0, c1, 0.25 + 0.58 * fade);
    tint = mix(tint, c2, fade * (0.28 + grit * 0.51));
    return vec4(tint * p_tone, fillw(border, 0.12));
  }
  vec2 offset = 0.38 * (vec2(grit, hash21(cell - 5.1)) - 0.5);
  float dotDist = length(fract(grid) - 0.5 - offset) - (0.21 + 0.35 * grit);
  float cover = fillw(dotDist * grainSize, grainSize);
  if (PIXEL > 0.0) cover = 1.0;
  float specks = step(hash21(cell + 3.76), p_density * (1.0 - fade)) * smoothstep(-1.0, -0.35, edge);
  return vec4(mix(c0, c1, 0.42 * grit) * p_tone, cover * specks);
}`,
});
