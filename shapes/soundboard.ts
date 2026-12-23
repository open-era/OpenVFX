import { defineShape } from '../core/index.ts';

// A wooden soundboard seen from a low three-quarter view: the far edge narrows, the front edge shows
// the thickness of the slab, and the belly arches toward the viewer as the strings pull on the bridge.
export const soundboard = defineShape({
  name: 'soundboard',
  about: 'Soundboard belly in three-quarter perspective with grain, bridge, hitch pins and a projected ground shadow.',
  params: { bow: 0.6, rim: 0.11, grain: 5, fan: 0.62, strings: 6, sweep: 0, strain: 0.5, detail: 1, salt: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float bow = clamp(p_bow, 0.0, 1.2);
  float ax = max(0.0, 1.0 - x * x / 0.8836);
  float tt = clamp((y + 0.74) / 1.40, 0.0, 1.0);
  float hw = mix(0.97, 0.72, tt);
  float topY = 0.66 + 0.18 * bow * ax;
  float botY = -0.74 - 0.075 * bow * ax;
  float dFace = max(abs(x) - hw, max(y - topY, botY - y));
  float rimH = p_rim * (0.45 + 0.75 * bow) * (0.55 + 0.45 * ax);
  float dRim = max(abs(x) - 0.97, max(y - botY, (botY - rimH) - y));
  float dAll = min(dFace, dRim);
  float nS = max(1.0, floor(p_strings + 0.5));
  float spreadB = 0.86 * p_fan;
  float spreadT = spreadB * 0.76;
  float cwB = 2.0 * spreadB / nS;
  float cwT = 2.0 * spreadT / nS;
  float dxB = (fract((x + spreadB) / cwB) - 0.5) * cwB;
  float dxT = (fract((x + spreadT) / cwT) - 0.5) * cwT;
  float dBotPin = length(vec2(dxB, y + 0.58)) - 0.030;
  float dTopPin = length(vec2(dxT, y - 0.54)) - 0.030;
  float maskB = step(abs(x), spreadB);
  float maskT = step(abs(x), spreadT);
  float dPin = min(dBotPin + (1.0 - maskB) * 4.0, dTopPin + (1.0 - maskT) * 4.0);
  float bz = -0.16 + (0.085 + 0.075 * bow) * (1.0 - x * x / 0.49);

  if (p_detail < 0.5) {
    float r = length(vec2(x / 0.94, y / 0.90));
    float d = (r - 1.0) * 0.42;
    vec3 col = mix(c1, c0, 0.42 + 0.28 * (1.0 - smoothstep(0.15, 0.95, r)));
    return vec4(col, fill(d));
  }
  if (p_detail < 1.5) {
    float gy = y - 0.10 * bow * ax - 0.02;
    float wave = 0.035 * sin(x * 4.2 + p_salt * 6.0) + 0.02 * vnoise(vec2(x * 3.1 + p_salt * 4.0, gy * 2.2));
    float bands = gy * p_grain * 0.5 + wave * p_grain;
    float line = abs(fract(bands) - 0.5) * 2.0;
    float grainLine = 1.0 - smoothstep(0.18, 0.42, line);
    float dome = bow * ax * (0.55 + 0.45 * smoothstep(-0.78, 0.66, y));
    float shade = 0.20 + 0.58 * dome + 0.20 * smoothstep(-0.78, 0.58, y);
    float grain = grainLine * 0.46 + 0.16 * vnoise(vec2(x * 2.3 + p_salt * 7.0, gy * 9.0));
    vec3 wood = mix(c1, c0, clamp(shade - grain * 0.34, 0.0, 1.0));
    float crown = (1.0 - smoothstep(0.0, 0.30, abs(y + 0.14 - 0.16 * ax))) * ax * bow;
    wood = mix(wood, c2, 0.68 * crown);
    vec3 bridgeCol = mix(c1, c0, clamp(0.12 + (y - bz) * 13.0, 0.0, 1.0));
    bridgeCol = mix(bridgeCol, c2, 0.72 * clamp((y - bz) / 0.040, 0.0, 1.0));
    vec3 rimCol = mix(c1, c0, clamp(0.62 - (botY - y) / max(rimH, 0.001) * 0.58, 0.0, 1.0));
    rimCol = mix(rimCol, c2, 0.52 * clamp(1.0 - (botY - y) / max(rimH, 0.001), 0.0, 1.0));
    float sideW = 0.030 + 0.012 * bow;
    float sideMask = fillw((hw - sideW) - abs(x), 0.03);
    vec3 rgb = mix(rimCol, wood, fillw(dFace, 0.03));
    rgb = mix(rgb, rimCol, sideMask * 0.8);
    rgb = mix(rgb, c1, fillw(abs(y - botY) - 0.006, 0.02) * 0.7);
    rgb = mix(rgb, c0, fillw(abs(y - (topY - 0.020)) - 0.010, 0.03) * 0.42);
    rgb = mix(rgb, bridgeCol, fillw(max(abs(x) - 0.70, abs(y - bz) - 0.040), 0.055));
    rgb = mix(rgb, c1, fillw(max(abs(x) - 0.70, abs(y - (bz - 0.054)) - 0.009), 0.03) * 0.65);
    rgb = mix(rgb, mix(c2, c0, 0.12), fillw(dPin, 0.03));
    return vec4(inked(rgb, dAll), fill(dAll));
  }
  float faceMask = fillw(dFace, 0.03);
  float sdist = x + 0.12 * y - p_sweep;
  float sheen = fillw(abs(sdist) - (0.030 + 0.016 * p_strain), 0.075) * ax * faceMask;
  float topLine = fillw(abs(y - (topY - 0.024)) - 0.012, 0.035) * ax;
  float arcLine = fillw(abs(y - (0.30 + 0.13 * ax)) - 0.007, 0.03) * ax * (0.25 + 0.75 * p_strain);
  float bridgeLine = fillw(max(abs(x) - 0.69, abs(y - (bz + 0.034)) - 0.010), 0.03) * (0.30 + 0.70 * p_strain);
  float m = clamp(max(max(topLine, bridgeLine), max(sheen * 0.55, arcLine)), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, m);
  float a = clamp(sheen * 0.68 + topLine * (0.45 + 0.4 * p_strain) + arcLine * 0.7 + bridgeLine * (0.35 + 0.55 * p_strain), 0.0, 1.0);
  return vec4(rgb, a);
}`,
});
