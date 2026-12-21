import { defineShape } from '../core/define.ts';

export const posterPeel = defineShape({
  name: 'dotted-poster-peel',
  about: 'A cut-away landscape print with a bowed corner and a dot grid in paper coordinates.',
  params: { face: 0, reach: 1, curl: 0.3, rows: 7, dotRadius: 0.29, sun: 0.31, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 halfPage = vec2(0.735, 0.87);
  vec2 corner = halfPage + vec2(-uv.x, uv.y);
  // Along the crease and back from it, with a slight bow between the ends.
  float span = 0.707107 * p_reach;
  float across = 0.707107 * (corner.x - corner.y);
  float arch = max(0.0, 1.0 - across * across / (span * span));
  float back = 0.707107 * (corner.x + corner.y) - span + 0.2 * p_curl * span * arch;
  vec2 edge = abs(uv) - halfPage;
  float sheet = max(max(edge.x, edge.y), -back);
  if (p_face < 0.5) {
    vec3 paper = mix(c0, c1, 0.13 * (0.9 - uv.y));
    return vec4(inked(paper, sheet * 2.0), fillw(sheet, 0.07));
  }
  if (p_face < 1.5) {
    float border = max(max(edge.x, edge.y) + 0.08, 0.012 - back);
    vec2 sky = uv - vec2(-0.17 + 0.16 * p_phase, 0.365);
    vec3 art = mix(c0, c1, 0.5 * smoothstep(0.05, 0.8, uv.y));
    art = mix(art, c2, fillw(length(sky) - p_sun, 0.12));
    float farPeak = max(0.29 - abs(uv.x - 0.27) * 0.9, 0.14 - abs(uv.x + 0.43) * 0.83);
    float nearPeak = 0.02 - abs(uv.x + 0.22) * 0.8;
    art = mix(art, mix(c0, c1, 0.65), fillw(uv.y - farPeak, 0.06));
    art = mix(art, c1, fillw(uv.y - nearPeak, 0.06));
    float horizon = uv.y + 0.225;
    float ripples = abs(fract(horizon * 9.0) - 0.5) - 0.13;
    float path = abs(sky.x + 0.075 * sin(55.0 * horizon)) - p_sun * (0.45 - horizon);
    vec3 water = mix(c0, c1, 0.22 - horizon);
    water = mix(water, c2, fillw(max(path, ripples / 9.0), 0.04));
    art = mix(art, water, fillw(horizon, 0.05));
    return vec4(art, fillw(border, 0.05));
  }
  // Compress the printed stock near the roll, then flatten it towards the lifted tip.
  float bend = p_curl * span;
  float distanceIn = max(0.0, back);
  float roll = 1.0 - exp(-distanceIn / (0.33 * bend));
  float unfolded = distanceIn + bend * 0.42 * roll;
  float side = 0.707107 * (abs(across) + unfolded - span);
  float fold = max(-back, side);
  if (p_face < 2.5) {
    float drop = (0.025 + 0.28 * p_curl) * distanceIn;
    float shade = max(sheet, max(-back, side - drop));
    return vec4(c0 * 0.42, fillw(shade, 0.1) * (1.0 - 0.55 * EDGE));
  }
  if (p_face < 3.5) {
    vec3 stock = mix(c1, c0, 0.3 + 0.68 * roll);
    float ridge = 1.0 - smoothstep(0.0, 0.16 * bend, abs(distanceIn - 0.23 * bend));
    stock = mix(stock, c2, 0.26 * distanceIn / span);
    stock = mix(stock, c1, 0.65 * ridge);
    return vec4(inked(stock, fold * 2.3), fillw(fold, 0.055));
  }
  vec2 grid = vec2(across, span - unfolded) * p_rows;
  grid.x += 0.5 * mod(floor(grid.y), 2.0) + p_phase;
  float spot = (length(fract(grid) - 0.5) - p_dotRadius) / p_rows;
  return vec4(c0 * (0.55 + 0.42 * roll), fillw(max(spot, fold + 0.018), 0.03));
}`,
});
