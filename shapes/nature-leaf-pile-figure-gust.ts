// Custom shapes for nature.leaf-pile-figure-gust:
// - `hornbeamLeafMound`: scalloped dome heap of overlapping autumn hornbeam leaves whose apron creeps inward and swells to a sunlit crest.
// - `woodenLeafRake`: angled wooden garden leaf-rake (handle, triangular fan collar, crossbar & 5 curved tines) sweeping and lifting beside the heap.
// Both are 100% WGSL-portable (fixed loop <= 7, no discard/while, guarded divisions) with generous quad margin.
import { defineShape } from '../core/define.ts';

const LEAF_HELPERS = `
float leafSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float leafRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Smooth union for organic layered leaf clusters.
float leafSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

export const hornbeamLeafMound = defineShape({
  name: 'hornbeam-leaf-mound',
  about:
    'Loose creeping heap of layered autumn hornbeam leaves resting on a damp lawn with serrated leaf lobes and low-sun rim light: c0 upper autumn leaves, c1 shaded lower heap & lawn base, c2 sunlit crest rim & leaf veins.',
  params: {
    /** 0..1 continuous inward-creeping & crest-breathing phase synced with the rake pull. */
    creep: 0.5,
    /** Normalized dome height multiplier (0.55..1.45). */
    heightScale: 1.0,
    /** Low autumn sun rim intensity (0.35..1.8). */
    sunRim: 1.0,
    /** 0..1 clean geometric close. */
    close: 0,
  },
  glsl: `${LEAF_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  if (abs(p.x) > 0.86 || abs(p.y) > 0.86) return vec4(c0, 0.0);

  float cr = clamp(p_creep, 0.0, 1.0);
  float hMul = clamp(p_heightScale, 0.55, 1.45);
  float rimGain = clamp(p_sunRim, 0.35, 1.85);

  // Lawn ground shadow / damp base strip at y = -0.44.
  float baseY = -0.42;
  float apronPull = 1.0 - 0.09 * cr;
  float crestRise = 0.075 * cr;

  // Build organic mound from 5 overlapping scalloped leaf-cluster domes so silhouette looks genuinely leafy, never a smooth semicircle!
  float rx = 0.66 * apronPull;
  float ry = min(0.62, 0.44 * hMul) + crestRise;

  vec2 q = p - vec2(0.0, baseY);
  // Subtle horizontal scalloped hornbeam leaf ruffles around the heap perimeter.
  float ang = atan(max(q.y, 0.001), q.x);
  float leafScallop = 0.038 * sin(ang * 11.0 + cr * 1.4) + 0.022 * cos(ang * 19.0 - cr * 2.1);

  float dMain = length(vec2(q.x / max(rx, 0.1), (q.y - ry * 0.16) / max(ry, 0.1))) - 1.0;
  dMain = dMain * min(rx, ry) - leafScallop;
  // Twin lower shoulder heaps & crowning crest tuft so the mound hints at a gathering figure silhouette!
  float dLeft = length((q - vec2(-rx * 0.48, ry * 0.22)) * vec2(1.05, 1.35)) - (0.28 + 0.025 * sin(p.x * 22.0));
  float dRight = length((q - vec2(rx * 0.48, ry * 0.22)) * vec2(1.05, 1.35)) - (0.28 + 0.025 * cos(p.x * 22.0));
  float dCrest = length((q - vec2(0.0, ry * 0.86)) * vec2(1.18, 0.96)) - (0.22 + 0.03 * cr + 0.018 * sin(ang * 9.0));

  float dHeap = leafSmin(dMain, min(dLeft, dRight), 0.12);
  dHeap = leafSmin(dHeap, dCrest, 0.11);
  // Flat damp-lawn bottom cut so the pile sits firmly grounded on the lawn.
  float dFloorCut = -q.y - 0.04;
  float dMound = max(dHeap, dFloorCut);

  // Thin damp lawn leaf-bed strip under the mound base.
  float dBed = leafRoundBox(p - vec2(0.0, baseY - 0.03), vec2(0.72 * (0.94 + 0.06 * apronPull), 0.042), 0.028);
  float dAll = min(dMound, dBed);
  if (dAll > 0.16) return vec4(c0, 0.0);

  float moundA = fillw(dMound, 0.40);
  float bedA = fillw(dBed, 0.38);
  float bodyA = max(moundA, bedA);

  float edgeMask = (1.0 - smoothstep(0.62, 0.86, max(abs(p.x), abs(p.y))));
  float glowA = EDGE * 0.38 * min(rimGain, 1.4) * halo(max(dMound, 0.0), 0.13) * edgeMask * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  // Organic tumbled hornbeam foliage shading (non-orthogonal multi-angle leaf overlaps, never a regular grid!).
  float hNorm = clamp(q.y / max(ry * 1.15, 0.2), 0.0, 1.0);
  float w1 = sin(p.x * 19.0 + p.y * 8.5 + sin(p.y * 12.0));
  float w2 = cos(p.x * 12.5 - p.y * 23.0 + sin(p.x * 14.0) * 0.8);
  float w3 = sin(p.x * 29.0 - p.y * 15.0 - cr * 3.14159);
  float leafPatch = smoothstep(-0.75, 0.85, w1 * 0.52 + w2 * 0.36 + w3 * 0.24);
  float veinLine = stroke(sin(p.x * 17.0 + p.y * 19.0 + w2 * 0.6), max(0.08, PIXEL * 0.5));

  // Low-sun golden rim catching the upper-right crest and scalloped outer leaf edges!
  float topRim = smoothstep(-0.14, -0.008, dMound) * smoothstep(0.18, 0.82, hNorm) * moundA;
  float crestGlow = exp(-pow(length(q - vec2(0.05, ry * 0.88)) / 0.34, 2.0)) * moundA;

  // Deep russet base (c1) graduating into bright autumn leaves (c0) and sunlit veins/rim (c2)!
  vec3 baseCol = mix(c1 * 0.52, c1 * 0.86, 0.35 + 0.65 * leafPatch);
  vec3 upperCol = mix(c0 * 0.72, c0, 0.40 + 0.60 * leafPatch);
  vec3 moundCol = mix(baseCol, upperCol, smoothstep(0.08, 0.78, hNorm + 0.22 * leafPatch));
  moundCol = mix(moundCol, c2, clamp((topRim * 0.62 + crestGlow * 0.38 + veinLine * 0.16 * hNorm) * min(rimGain, 1.45), 0.0, 1.0));

  vec3 bedCol = mix(c1 * 0.42, c2 * 0.55, 0.25 + 0.25 * leafPatch);
  vec3 col = mix(bedCol, moundCol, moundA);

  vec3 outCol = mix(mix(c0, c2, 0.45), inked(col, dAll), bodyA);
  return vec4(outCol, a);
}`,
});

export const woodenLeafRake = defineShape({
  name: 'wooden-leaf-rake',
  about:
    'Wooden garden leaf-rake with angled ash handle, fan brace and five curved tines dragging hornbeam leaves into a mound: c0 wooden handle, c1 rake head & tines, c2 sunlit wood highlight.',
  params: {
    /** Tilt angle of the rake in radians as it drags and lifts. */
    tilt: 0.42,
    /** 0..1 clean geometric close. */
    close: 0,
  },
  glsl: `${LEAF_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  vec2 p = rot2(p_tilt) * (uv / scale);
  if (abs(p.x) > 0.86 || abs(p.y) > 0.86) return vec4(c0, 0.0);

  // Long sturdy wooden ash handle extending upward-right, attached to crossbar & 5 fan tines reaching downward-left!
  float dHandle = leafSeg(p, vec2(0.0, -0.18), vec2(0.0, 0.68)) - max(0.056, PIXEL * 0.78);
  // Triangular fan brace joining handle to the wide wooden rake crossbar.
  float dBraceL = leafSeg(p, vec2(0.0, 0.08), vec2(-0.26, -0.20)) - max(0.036, PIXEL * 0.62);
  float dBraceR = leafSeg(p, vec2(0.0, 0.08), vec2(0.26, -0.20)) - max(0.036, PIXEL * 0.62);
  float dBar = leafRoundBox(p - vec2(0.0, -0.20), vec2(0.35, 0.056), 0.026);

  // Five chunky curved wooden rake tines reaching down to rake the lawn!
  float dTines = 1.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i) - 2.0;
    float tx = fi * 0.145;
    float tineW = max(0.032, PIXEL * 0.60);
    float dT = leafSeg(p, vec2(tx, -0.22), vec2(tx * 1.14, -0.58)) - tineW;
    dTines = min(dTines, dT);
  }

  float dHead = min(min(dBar, dTines), min(dBraceL, dBraceR));
  float dAll = min(dHandle, dHead);
  if (dAll > 0.16) return vec4(c0, 0.0);

  float handleA = fillw(dHandle, 0.40);
  float headA = fillw(dHead, 0.38);
  float bodyA = max(handleA, headA);

  float edgeMask = (1.0 - smoothstep(0.60, 0.86, max(abs(p.x), abs(p.y))));
  float glowA = EDGE * 0.34 * halo(max(dAll, 0.0), 0.12) * edgeMask * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  float woodGrain = 0.5 + 0.5 * sin(p.y * 34.0 + p.x * 10.0);
  float rimHi = smoothstep(-0.04, 0.04, p.x);

  vec3 handleCol = mix(c0 * 0.82, c0, 0.40 + 0.60 * woodGrain);
  handleCol = mix(handleCol, c1, 0.22);
  handleCol = mix(handleCol, c2, 0.38 * rimHi);
  vec3 headCol = mix(c1 * 0.82, c1, 0.40 + 0.60 * rimHi);
  headCol = mix(headCol, c2, 0.42 * smoothstep(-0.58, -0.20, p.y));

  vec3 col = mix(handleCol, headCol, headA);
  float inkD = dAll * 1.55;
  vec3 outCol = mix(mix(c0, c1, 0.5), inked(col, inkD), bodyA);
  return vec4(outCol, a);
}`,
});
