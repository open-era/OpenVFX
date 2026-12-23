// Shapes for trail.ribbon-knot-unknot:
// - gossamerLoom: taut vertical gossamer warp threads and continuously scrolling woven silk cloth panel
// - weaverShuttle: boat-shaped carved wooden shuttle carrying a glowing wound silk bobbin
import { defineShape } from '../core/define.ts';

export const gossamerLoom = defineShape({
  name: 'gossamer-loom',
  about:
    'Taut vertical gossamer warp threads strung across the loom opening (c1) and scrolling interlaced silk weave (c1/c2), brightest along the fresh weft crest.',
  params: {
    /** Inner loom opening half-width in uv units (the solid frame sits around it). */
    halfW: 0.82,
    /** Inner loom opening half-height in uv units (the solid frame sits around it). */
    halfH: 0.80,
    /** Number of vertical warp threads strung across the loom (5..16). */
    threads: 10,
    /** Shuttle passes per period driving the scrolling cloth weave (whole number 1..4). */
    passes: 2,
    /** Glow intensity of the woven silk cloth (0.35..2.0). */
    clothGlow: 1.0,
    /** Y position in uv units where the active weft settles into the woven cloth. */
    weaveY: -0.05,
  },
  thin: '',
  glsl: `
float sdBoxW(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float nPass = max(1.0, floor(p_passes + 0.5));
  float nThreads = max(4.0, floor(p_threads + 0.5));
  float innerW = p_halfW - 0.11;
  float innerH = p_halfH - 0.15;

  // Interior loom opening mask
  float inOpen = step(abs(uv.x), innerW) * step(abs(uv.y), innerH);

  // Taut vertical gossamer silk warp threads strung across the loom opening
  float colSpan = (innerW * 2.0) / nThreads;
  float tx = fract((uv.x + innerW) / max(colSpan, 1e-4)) - 0.5;
  float threadW = max(0.022, PIXEL * 0.95);
  float dWarp = abs(tx * colSpan) - threadW * 0.5;
  float warpA = fillw(dWarp, 0.065) * inOpen;

  // Woven silk cloth below p_weaveY, scrolling smoothly downward by whole weft rows per period so the loop is seamless
  // (row height, crest width and corner radius are scaled for the taller floor-standing panel)
  float rowH = 0.0774;
  float scrollY = uv.y + U * nPass * rowH * 2.0;
  float rowIdx = floor(scrollY / rowH);
  float colIdx = floor((uv.x + innerW) / max(colSpan, 1e-4));
  float rowF = abs(fract(scrollY / rowH) - 0.5) * 2.0;
  float weftBar = 1.0 - smoothstep(0.66, 0.94, rowF);

  // Over-under interlacing weave check between warp (c1) and weft (c2)
  float interlace = mod(rowIdx + colIdx, 2.0);
  float dCloth = sdBoxW(
    uv - vec2(0.0, (-innerH + p_weaveY) * 0.5),
    vec2(innerW - 0.008, max(0.05, (p_weaveY + innerH) * 0.5)),
    0.0147
  );
  float clothA = fillw(dCloth, 0.08) * inOpen;

  // Bright newly-beaten weft crest right along the active weave line (p_weaveY)
  float crestLine = exp(-pow(abs((uv.y - p_weaveY) / 0.0586), 2.0)) * inOpen;

  // Woven silk colour: luminous interlaced c1 (primary) & c2 (accent), brightest along the fresh weave line
  float g = clamp(p_clothGlow, 0.35, 2.0);
  vec3 clothCol = mix(c1 * 0.88, c2 * 0.96, interlace * 0.76 + 0.12);
  clothCol *= 0.74 + 0.26 * weftBar;
  clothCol = mix(clothCol, mix(c1, c2, 0.68) * min(1.35, 0.96 + 0.35 * g), crestLine * 0.8);

  vec3 warpCol = mix(c1, c2, 0.35) * (0.82 + 0.24 * g);

  // Composite: warp threads over the woven cloth, with a soft halo around the fresh weave
  float underA = max(warpA * (EDGE > 0.2 ? 0.86 : 1.0), clothA);
  vec3 underCol = mix(warpCol, clothCol, clamp(clothA / max(underA, 1e-4), 0.0, 1.0));

  float edgeGuard = 1.0 - smoothstep(0.91, 0.995, max(abs(uv.x), abs(uv.y)));
  float silkHalo = EDGE * 0.36 * g * halo(max(dCloth, 0.0), 0.114) * edgeGuard;
  float a = clamp(max(underA, silkHalo), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 col = mix(c2, underCol, clamp(underA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const weaverShuttle = defineShape({
  name: 'weaver-shuttle',
  about: 'A pointed boat-shaped wooden weaver shuttle carrying a glowing wound silk bobbin (c0 wood hull, c1 silk bobbin, c2 specular crest).',
  params: {
    /** Shuttle half-length along x in uv units. */
    len: 0.82,
    /** Shuttle half-width along y in uv units. */
    thick: 0.36,
    /** Bobbin glow brightness multiplier. */
    glow: 1.0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  // Smooth pointed spindle / boat-shuttle hull via circular arc intersection (vesica)
  vec2 q = abs(uv);
  float archR = (p_len * p_len + p_thick * p_thick) / max(2.0 * p_thick, 0.05);
  float offset = archR - p_thick;
  float dHull = length(vec2(q.x, q.y + offset)) - archR;
  float hullA = fillw(dHull, 0.10);

  // Recessed central bobbin cavity + glowing wound silk pirn inside the shuttle
  vec2 bp = abs(uv) - vec2(p_len * 0.44, p_thick * 0.48);
  float dBobbin = length(max(bp, 0.0)) + min(max(bp.x, bp.y), 0.0) - 0.045;
  float bobA = fillw(dBobbin, 0.08);
  // Fine wound thread ridges along the bobbin
  float wind = 0.78 + 0.22 * cos(uv.x * 36.0);

  float g = clamp(p_glow, 0.35, 2.0);
  vec3 woodCol = c0 * (0.76 + 0.24 * (1.0 - q.y / max(p_thick, 0.05)));
  vec3 bobCol = mix(c1 * wind, c2, clamp(0.32 + 0.35 * g * (1.0 - q.y / max(p_thick * 0.65, 0.04)), 0.0, 0.94));
  vec3 bodyCol = mix(woodCol, bobCol, bobA * 0.96);

  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloGlow = EDGE * 0.58 * g * halo(max(dBobbin, 0.0), 0.24) * edgeGuard;
  float a = clamp(max(hullA, haloGlow), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 col = mix(c1, inked(bodyCol, dHull), clamp(hullA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
