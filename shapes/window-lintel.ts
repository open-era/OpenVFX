// Shapes for the window lintel effect: the dressed stone blocks of the window frame and the carved lintel beam
// that drops onto them. Colours arrive as roles: c0 is the dressed stone face, c1 its recesses and shaded stone,
// c2 the moulded trim and raised carving.
import { defineShape } from '../core/define.ts';

/** A dressed rectangular stone block with chamfered edges, mottled grain, recessed panels along its long axis and a moulded accent band on top. `aspect` is the quad's half-width over half-height. */
export const stoneBlock = defineShape({
  name: 'stone-block',
  about: 'A dressed stone block with chamfered edges, mottled grain, recessed carved panels along its long axis and a moulded accent band at the top.',
  params: { aspect: 1, bevel: 0.26, panels: 2, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float hx = 0.95 * p_aspect;
  float hy = 0.88;
  float shortSide = min(hx, hy);
  float r = clamp(p_bevel, 0.02, 0.5) * 0.55 * shortSide;
  vec2 b = abs(q) - vec2(hx - r, hy - r);
  float sd = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - r;

  float aaX = fwidth(q.x) * 0.9 + 0.0015;
  float aaY = fwidth(q.y) * 0.9 + 0.0015;
  // A horizontal block runs along x, an upright jamb along y.
  float hz = clamp(step(1.0, p_aspect), 0.0, 1.0);
  float along = mix(q.y, q.x, hz);
  float across = mix(q.x, q.y, hz);
  float halfAlong = mix(hy, hx, hz);
  float halfAcross = mix(hx, hy, hz);
  float aaAlong = mix(aaY, aaX, hz);
  float aaAcross = mix(aaX, aaY, hz);

  // Mottled stone grain and a top-lit roll.
  float n1 = vnoise(vec2(q.x * 4.4, q.y * 7.4));
  float n2 = vnoise(vec2(q.x * 10.5 + 3.7, q.y * 4.1 + 5.2));
  float grain = (n1 * 0.62 + n2 * 0.38 - 0.5) * p_grain;
  float roll = smoothstep(-hy, hy, q.y);
  vec3 col = mix(c1, c0, clamp(0.40 + 0.60 * roll + grain, 0.0, 1.0));

  // Recessed panels along the long axis, leaving dressed end blocks.
  float g = max(1.0, floor(p_panels + 0.5));
  float spanA = halfAlong * 0.70;
  float spanC = halfAcross * 0.44;
  float cellW = (2.0 * spanA) / g;
  float cx = (fract((along + spanA) / max(cellW, 1e-3)) - 0.5) * cellW;
  float inSpan = step(-spanA, along) * step(along, spanA);
  float mA = 1.0 - smoothstep(cellW * 0.34 - aaAlong, cellW * 0.34 + aaAlong, abs(cx));
  float mC = 1.0 - smoothstep(spanC - aaAcross, spanC + aaAcross, abs(across + 0.05));
  float panel = inSpan * mA * mC;
  float inner = smoothstep(-spanC, spanC, across);
  vec3 rec = mix(c1 * 0.72, c1 * 0.94, inner);
  col = mix(col, rec, panel * 0.92);

  // Accent moulded band across the top with a shadow groove beneath it.
  float groove = smoothstep(0.46 * hy - aaY, 0.46 * hy + aaY, q.y) * (1.0 - smoothstep(0.54 * hy - aaY, 0.54 * hy + aaY, q.y));
  col = mix(col, c1 * 0.78, groove * 0.9);
  float cap = smoothstep(0.54 * hy - aaY, 0.54 * hy + aaY, q.y) * (1.0 - smoothstep(0.76 * hy - aaY, 0.76 * hy + aaY, q.y));
  col = mix(col, c2, cap * 0.95);

  return vec4(inked(col, sd * 1.6 * SIZE.y), fillw(sd, 0.62));
}`,
});

/** The carved lintel beam: a long dressed stone with a moulded accent cap, a shadowed drip edge and a dentil frieze of raised blocks. `aspect` is the quad's half-width over half-height. */
export const lintelBeam = defineShape({
  name: 'lintel-beam',
  about: 'A long carved stone lintel beam with a moulded accent cap, a shadowed underside and a frieze of raised dentil blocks along its face.',
  params: { aspect: 6, bevel: 0.28, panels: 5, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float hx = 0.95 * p_aspect;
  float hy = 0.88;
  float r = clamp(p_bevel, 0.02, 0.5) * 0.55 * hy;
  vec2 b = abs(q) - vec2(hx - r, hy - r);
  float sd = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - r;

  float aaX = fwidth(q.x) * 0.9 + 0.0015;
  float aaY = fwidth(q.y) * 0.9 + 0.0015;

  // Mottled stone grain and a top-lit roll.
  float n1 = vnoise(vec2(q.x * 3.6, q.y * 8.5));
  float n2 = vnoise(vec2(q.x * 9.0 + 4.1, q.y * 3.2 + 1.7));
  float grain = (n1 * 0.62 + n2 * 0.38 - 0.5) * p_grain;
  float roll = smoothstep(-hy, hy, q.y);
  vec3 col = mix(c1, c0, clamp(0.42 + 0.58 * roll + grain, 0.0, 1.0));

  // Shadowed drip edge along the underside.
  float drip = 1.0 - smoothstep(-0.72 * hy - aaY, -0.72 * hy + aaY, q.y);
  col = mix(col, c1 * 0.92, drip * 0.8);

  // Recessed frieze band carrying raised dentil blocks.
  float g = max(1.0, floor(p_panels + 0.5));
  float margin = hy * 0.66;
  float spanF = max(0.1, hx - margin);
  float bandTop = 0.44 * hy;
  float bandBot = -0.44 * hy;
  float inBand = smoothstep(bandBot - aaY, bandBot + aaY, q.y) * (1.0 - smoothstep(bandTop - aaY, bandTop + aaY, q.y));
  float inSpan = 1.0 - smoothstep(spanF - aaX, spanF + aaX, abs(q.x));
  float cellW = 2.0 * spanF / (2.0 * g + 1.0);
  float f = abs(fract((q.x + spanF) / max(cellW, 1e-3)) - 0.5);
  float edge = aaX / max(cellW, 1e-3);
  float dentil = 1.0 - smoothstep(0.29 - edge, 0.29 + edge, f);
  vec3 rec = mix(c1 * 0.70, c1 * 0.88, smoothstep(bandBot, bandTop, q.y));
  col = mix(col, rec, inBand * inSpan * 0.9);
  vec3 dent = mix(c1, c0, clamp(0.62 + 0.38 * roll + grain * 0.6, 0.0, 1.0));
  col = mix(col, dent, inBand * inSpan * dentil);

  // Shadow groove and accent moulded cap along the top.
  float groove = smoothstep(0.50 * hy - aaY, 0.50 * hy + aaY, q.y) * (1.0 - smoothstep(0.58 * hy - aaY, 0.58 * hy + aaY, q.y));
  col = mix(col, c1 * 0.78, groove * 0.9);
  float cap = smoothstep(0.58 * hy - aaY, 0.58 * hy + aaY, q.y) * (1.0 - smoothstep(0.80 * hy - aaY, 0.80 * hy + aaY, q.y));
  col = mix(col, mix(c2, c0, 0.16 * (1.0 - roll)), cap * 0.95);

  return vec4(inked(col, sd * 1.6 * SIZE.y), fillw(sd, 0.62));
}`,
});
