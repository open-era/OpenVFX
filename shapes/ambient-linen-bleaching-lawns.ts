// Custom shapes for ambient.linen-bleaching-lawns:
// - wetLawn: organic morning meadow swath with varied grass blade tufts and wet dew track
// - wickerBasket: woven wicker hamper with side handle, braided rim and open mouth paying out linen
// - linenSheet: woven pale linen cloth with selvedge hems and a soft settling wave running near-to-far
// - linenBolt: cylindrical rolled bolt of linen with wooden spool ends, spiral turns and rolling shadow
import { defineShape } from '../core/define.ts';

/** Organic wet morning lawn swath beneath the bleaching cloth. */
export const wetLawn = defineShape({
  name: 'wet-lawn',
  about:
    'A damp strip of morning meadow grass beneath the linen: c0 wet grass surface, c1 deeper wet turf bed, ' +
    'c2 sunlit morning dew sheen. reveal opens smoothly; close settles it vertically to zero.',
  params: {
    reveal: 1,
    close: 0,
    tufts: 12,
    dew: 0.9,
    solid: 0,
  },
  thin: '',
  glsl: `
float lawnRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.4, 5.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float cl = clamp(p_close, 0.0, 1.0);
  float openY = 1.0 - cl;
  if (rev < 0.02 || openY < 0.03) return vec4(0.0);

  // Horizontal span grows smoothly from near edge (-0.90) toward far edge (+0.90)
  float x0 = -0.90;
  float x1 = mix(-0.78, 0.90, rev);
  float cx = 0.5 * (x0 + x1);
  float hx = max(0.04, 0.5 * (x1 - x0));
  float hy = 0.72 * openY * smoothstep(0.0, 0.12, rev);

  // Irregular organic meadow tuft contour (using vnoise + subtle blade spikes, never uniform scallops)
  float freq = max(5.0, p_tufts);
  float seedOff = fract(SEED * 9.31) * 19.0;
  float edgeX = uv.x * freq * 0.45 + seedOff;
  float sideSign = uv.y >= 0.0 ? 1.0 : 3.7;
  float n1 = vnoise(vec2(edgeX, sideSign)) - 0.5;
  float n2 = vnoise(vec2(edgeX * 2.3 + 4.1, sideSign + 1.9)) - 0.5;
  float bladeTips = 0.095 * n1 + 0.055 * n2;
  float endTaper = smoothstep(0.0, 0.24, hx - abs(uv.x - cx));

  vec2 p = vec2((uv.x - cx) * ar, uv.y);
  vec2 b = vec2(hx * ar, max(0.04, hy + bladeTips * endTaper * openY));
  float cornerR = min(0.42 * openY, min(b.x, b.y) * 0.92);
  float d = lawnRoundBox(p, b, cornerR);

  // Inner damp grass track where the bleached cloth sits + dappled dawn dew sheen
  float innerD = lawnRoundBox(p, b * vec2(0.86, 0.62), cornerR * 0.65);
  float inTrack = 1.0 - smoothstep(-0.20, 0.14, innerD);
  float px = max(PIXEL, 0.014);
  float bladeFreq = mix(1.0, 0.6, step(0.035, px));
  float grassGrain = vnoise(vec2(uv.x * freq * 1.4 * bladeFreq + seedOff, uv.y * 6.5 * bladeFreq));
  float dewSheen = exp(-pow(abs((uv.y - 0.22) / 0.46), 2.0)) * p_dew * smoothstep(0.35, 0.85, grassGrain);

  // Colour: c0 wet morning lawn surface, c1 richer damp turf bed, c2 soft dawn dew reflection
  vec3 col = mix(c0, c1, 0.50 * inTrack + 0.22 * (1.0 - grassGrain));
  col = mix(col, c2, clamp(dewSheen * mix(0.46, 0.30, S), 0.0, 0.68));

  float a = max(fill(d), (1.0 - S) * EDGE * 0.24 * halo(max(d, 0.0), 0.15));
  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Woven wicker basket with a curved handle and open mouth at the near edge of the lawn. */
export const wickerBasket = defineShape({
  name: 'wicker-basket',
  about:
    'A woven wicker hamper with side handle turned toward +x where the linen bolt is drawn out: ' +
    'c0 wicker body, c1 woven reed ribs and handle braid, c2 folded linen inside the mouth.',
  params: {
    tug: 0,
    linenIn: 1,
    solid: 0,
  },
  thin: '',
  glsl: `
float basketBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  // Subtle tug/rock as the cloth bolt is drawn out; 1.22 inset keeps handle and soft halo well inside the quad
  vec2 p = rot2(p_tug * 0.12) * (uv * 1.22);
  p.x -= p_tug * 0.035;

  // Curved wicker handle loop on the left base (-0.78)
  vec2 hp = vec2((p.x + 0.64) / 0.26, p.y / 0.34);
  float dHandle = (abs(length(hp) - 1.0) - 0.24) * 0.24;
  // Keep only the left arc protruding past the basket base
  dHandle = max(dHandle, p.x + 0.56);

  // Tapered woven hamper body from left base (-0.64) to open mouth (+0.48)
  float tAlong = clamp((p.x + 0.64) / 1.12, 0.0, 1.0);
  float halfH = mix(0.48, 0.72, smoothstep(0.0, 1.0, tAlong));
  vec2 bp = vec2(p.x + 0.08, p.y);
  float dBody = basketBox(bp, vec2(0.56, halfH), 0.18);

  // Oval open mouth collar facing +x at x = +0.46
  vec2 mp = vec2((p.x - 0.46) / 0.25, p.y / 0.72);
  float dMouth = (length(mp) - 1.0) * 0.25;
  float dRim = abs(dMouth) - 0.082;
  float dWhole = min(min(dBody, dMouth - 0.06), dHandle);

  // Bold basketweave reed pattern (clear even at 96px and pixel art)
  float px = max(PIXEL, 0.016);
  float wScale = mix(1.0, 0.68, step(0.035, px));
  float row = floor((p.y + 1.0) * 6.0 * wScale);
  float hRib = 0.5 + 0.5 * cos((p.y + 1.0) * 37.7 * wScale);
  float vRib = 0.5 + 0.5 * cos((p.x + 1.0) * 28.0 * wScale + row * 1.570796);
  float weave = smoothstep(0.28, 0.72, 0.52 * hRib + 0.48 * vRib);

  // Cylindrical highlight/shade across the wicker curve
  float topLight = clamp(0.55 + 0.45 * (p.y / max(halfH, 0.2)), 0.0, 1.0);
  vec3 bodyCol = mix(c0, c1, 0.48 * weave + 0.25 * (1.0 - topLight));
  // Subtle sunlit highlight along upper reeds
  bodyCol = mix(bodyCol, c2, 0.16 * topLight * weave);

  // Braided lip around the open mouth & handle
  float braid = 0.5 + 0.5 * sin(p.y * 24.0 * wScale + p.x * 16.0);
  vec3 rimCol = mix(c1, c2, 0.38 + 0.34 * braid);

  // Recessed hollow interior + pale linen bolt bundle visible inside mouth
  float inMouth = fill(dMouth + 0.055);
  float clothFill = clamp(p_linenIn, 0.0, 1.0);
  float dLinen = length(vec2((p.x - 0.48) / max(0.06, 0.19 * (0.35 + 0.65 * clothFill)), p.y / max(0.14, 0.56 * (0.45 + 0.55 * clothFill)))) - 1.0;
  float linenMask = fill(dLinen * 0.22) * inMouth * step(0.04, clothFill);

  vec3 col = bodyCol;
  float handleOnly = fill(dHandle) * (1.0 - fill(dBody));
  col = mix(col, rimCol, handleOnly);
  vec3 cavityCol = mix(c0, c1, 0.65) * 0.54;
  col = mix(col, cavityCol, inMouth);
  col = mix(col, c2, linenMask);
  col = mix(col, rimCol, fill(dRim));

  float a = max(fill(dWhole), (1.0 - S) * EDGE * 0.24 * halo(max(dWhole, 0.0), 0.14));
  return vec4(inked(col, dWhole), clamp(a, 0.0, 1.0));
}`,
});

/** Unrolling woven pale linen sheet with a travelling settling ripple wave. */
export const linenSheet = defineShape({
  name: 'linen-sheet',
  about:
    'An unrolling strip of woven pale linen with selvedge hems and a soft settling ripple that runs near-to-far: ' +
    'c0 linen cloth, c1 hems and ripple trough folds, c2 sunlit bleach gleam and ripple crests.',
  params: {
    unroll: 1,
    ripPos: 0,
    ripAmp: 0,
    ripSpread: 1,
    ripWaves: 2,
    weave: 1,
    close: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
float sheetBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.4, 5.0);
  float un = clamp(p_unroll, 0.0, 1.0);
  float cl = clamp(p_close, 0.0, 1.0);
  float openY = 1.0 - cl;
  if (un < 0.015 || openY < 0.03) return vec4(0.0);

  // Horizontal span: emerges from near edge (-0.88) to advancing far edge (+0.88)
  float leftX = -0.88;
  float rightX = mix(-0.85, 0.88, un);
  if (rightX - leftX < 0.02) return vec4(0.0);

  // Normalized coordinate along the full sheet length (0 near .. 1 far)
  float s = clamp((uv.x + 0.88) / 1.76, 0.0, 1.0);

  // Travelling soft settling ripple packet from near edge (0) to far edge (1)
  float spread = max(0.11, 0.18 * p_ripSpread);
  float distR = s - p_ripPos;
  float env = exp(-(distR * distR) / (spread * spread));
  float waves = max(1.0, p_ripWaves);
  float phase = distR * (6.2831853 * waves / max(0.38, p_ripSpread));
  float waveH = env * cos(phase) * p_ripAmp;
  float waveSlope = env * (-sin(phase)) * p_ripAmp;

  // Cloth width gently billows where the air ripple passes, then lies flat and still.
  // At close -> 1, folds/settles smoothly to 0 height (no orphaned bar at the far edge).
  float flutter = 0.018 * sin(s * 13.0 + fract(SEED * 7.3) * 6.2831853) * (0.2 + 0.8 * p_ripAmp);
  float halfH = (0.64 + 0.16 * waveH + flutter) * openY;
  float yShift = 0.07 * waveH * openY;

  float cx = 0.5 * (leftX + rightX);
  float hx = 0.5 * (rightX - leftX);
  vec2 p = vec2((uv.x - cx) * ar, uv.y - yShift);
  vec2 b = vec2(hx * ar, max(0.025, halfH));
  float d = sheetBox(p, b, min(0.055, halfH * 0.45));

  // Normalized across cloth width (-1 bottom hem .. +1 top hem)
  float yRel = clamp((uv.y - yShift) / max(halfH, 0.06), -1.0, 1.0);

  // Woven warp & weft linen cross-grain (scaled cleanly for pixel art)
  float px = max(PIXEL, 0.012);
  float wScale = mix(1.0, 0.52, step(0.03, px));
  float warp = 0.5 + 0.5 * sin(uv.x * 42.0 * wScale);
  float weft = 0.5 + 0.5 * sin((uv.y - yShift) * 30.0 * wScale);
  float weaveTex = (0.5 * warp + 0.5 * weft) * clamp(p_weave, 0.0, 2.0);

  // Woven selvedge border hems along top and bottom edges + end-hem fringe stripe at far edge
  float hemBand = smoothstep(0.68, 0.78, abs(yRel)) * (1.0 - smoothstep(0.90, 0.96, abs(yRel)));
  float endStripe = smoothstep(0.90, 0.94, s) * (1.0 - smoothstep(0.965, 0.99, s));
  float hemStitch = 0.5 + 0.5 * sin(uv.x * 34.0 * wScale);
  float hemLine = max(hemBand * (0.65 + 0.35 * hemStitch), endStripe * 0.85) * clamp(0.45 + 0.55 * p_weave, 0.3, 1.5);

  // Clear cast shadow on the laid sheet immediately behind the rolling linen bolt
  float boltShadow = (1.0 - smoothstep(0.0, 0.22, rightX - uv.x)) * (1.0 - smoothstep(0.90, 1.0, un));

  // Cloth base colour: pale linen body (c0), woven texture & selvedge hems (c1), dawn bleach sheen & crests (c2)
  vec3 col = mix(c0, c2, clamp(0.22 + 0.16 * (1.0 - abs(yRel)) + 0.11 * weaveTex, 0.0, 0.62));
  col = mix(col, c1, clamp(0.16 * (1.0 - weaveTex * 0.5) * p_weave, 0.0, 0.35));

  // Settling ripple 3D fold shading: sunlit crest (c2) + deeper fold trough (c1)
  float crest = clamp(waveSlope * 1.25 + max(0.0, waveH) * 0.8, 0.0, 1.0);
  float trough = clamp(-waveSlope * 1.25 + max(0.0, -waveH) * 0.72, 0.0, 1.0);
  float crestQ = mix(crest, smoothstep(0.20, 0.50, crest), S);
  float troughQ = mix(trough, smoothstep(0.20, 0.50, trough), S);
  col = mix(col, c1, clamp(troughQ * 0.72 + boltShadow * 0.55, 0.0, 0.85));
  col = mix(col, c2, clamp(crestQ * 0.78, 0.0, 0.85));

  // Selvedge hem trim strips
  col = mix(col, c1, clamp(hemLine * 0.66, 0.0, 0.80));

  float a = max(fill(d), (1.0 - S) * EDGE * 0.22 * halo(max(d, 0.0), 0.11));
  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Cylindrical rolled linen bolt advancing along the leading edge of the sheet. */
export const linenBolt = defineShape({
  name: 'linen-bolt',
  about:
    'A rolled cylinder of pale linen with turning spiral end-caps and wooden spool core tips: ' +
    'c0 linen wrap, c1 spiral grooves and underside shadow, c2 sunlit ridge highlight.',
  params: {
    radius: 0.42,
    spin: 0,
    weave: 1,
    solid: 0,
  },
  thin: '',
  glsl: `
float boltBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.25, 4.0);
  float rx = clamp(p_radius, 0.08, 0.72);
  float hy = 0.68;

  // Cylinder body + small protruding wooden roller pegs at top & bottom ends (padded well inside quad)
  vec2 p = vec2(uv.x * ar, uv.y);
  float rIso = rx * ar;
  float dBody = boltBox(p, vec2(rIso, hy), min(rIso * 0.85, 0.15));
  float pegR = max(0.055, rIso * 0.34);
  float dPeg = boltBox(p, vec2(pegR, 0.80), pegR * 0.55);
  float dWhole = min(dBody, dPeg);

  // Cylindrical lighting across x (-1 left dawn-lit .. +1 right shadowed)
  float nx = clamp(uv.x / max(rx, 0.05), -1.0, 1.0);
  float ridge = exp(-pow(abs((nx + 0.34) / 0.38), 2.0));
  float under = smoothstep(-0.02, 0.92, nx);

  // Turning linen wrap seams along the cylinder
  float wrapAngle = asin(clamp(nx, -0.99, 0.99)) + p_spin;
  float wrapLines = 0.5 + 0.5 * sin(wrapAngle * 5.0);
  float wrapBand = smoothstep(0.62, 0.90, wrapLines) * clamp(p_weave, 0.25, 1.6);

  // Top & bottom spiral end-caps showing concentric rolled cloth layers
  float endCap = smoothstep(hy - 0.22, hy - 0.05, abs(uv.y)) * (1.0 - step(hy + 0.02, abs(uv.y)));
  vec2 capUv = vec2(nx, (abs(uv.y) - (hy - 0.13)) / 0.13);
  float capR = length(capUv);
  float capAng = atan(capUv.y, capUv.x) - p_spin;
  float spiral = 0.5 + 0.5 * sin(capR * 13.0 + capAng);
  float spiralGroove = smoothstep(0.50, 0.86, spiral) * endCap;

  vec3 col = c0;
  col = mix(col, c1, clamp(under * 0.65 + wrapBand * 0.34 + spiralGroove * 0.52, 0.0, 0.86));
  col = mix(col, c2, clamp(ridge * mix(0.78, 0.62, S) * (1.0 - 0.4 * endCap), 0.0, 0.88));
  // Roller end pegs in c1/c0 wood tone
  float pegMask = fill(dPeg) * (1.0 - fill(dBody));
  col = mix(col, mix(c1, c0, 0.25), pegMask);

  float a = max(fill(dWhole), (1.0 - S) * EDGE * 0.28 * halo(max(dWhole, 0.0), 0.12));
  return vec4(inked(col, dWhole), clamp(a, 0.0, 1.0));
}`,
});
