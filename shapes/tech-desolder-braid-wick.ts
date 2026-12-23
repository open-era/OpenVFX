// Custom shapes for tech.desolder-braid-wick: a PCB solder joint pad with a shrinking molten solder blob,
// a flat woven copper desoldering braid with an advancing silver capillary climb front, and a bright meniscus flare.
import { defineShape } from '../core/define.ts';

const ROUND_BOX_GLSL = `
float dbwRoundBox(vec2 p, vec2 b, float r) {
  vec2 k = abs(p) - b + r;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
}`;

export const solderPad = defineShape({
  name: 'tech-desolder-braid-wick-solder-pad',
  about:
    'A circuit board through-hole solder joint: c1 deep solder-mask board patch with traces, c0 plated copper pad ring, ' +
    'and a c2 glossy molten solder dome that shrinks cleanly away as the braid wicks it up.',
  params: {
    /** Board patch radius in uv units (leaves >= 0.28 margin so halos and ink never clip). */
    radius: 0.70,
    /** Remaining molten solder blob amount 0..1 (1 full plump dome, 0 clean dry pad). */
    blob: 1,
    /** Metallic specular gloss strength of the molten solder, 0.3..1.8. */
    sheen: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = p_radius;
  // Chamfered PCB board patch around the solder joint.
  float dBoard = dbwRoundBox(uv, vec2(R * 0.96, R * 0.90), R * 0.26);
  float boardA = fillw(dBoard, 0.35);

  // Deep solder-mask substrate in c1 (secondary), with crisp copper circuit traces running into the pad.
  vec3 boardCol = c1 * mix(0.60, 0.96, smoothstep(-R, R, uv.y));
  float dTrace1 = dbwRoundBox(uv - vec2(-R * 0.56, 0.0), vec2(R * 0.38, max(0.05, 0.9 * PIXEL)), 0.02);
  float dTrace2 = dbwRoundBox(uv - vec2(0.0, -R * 0.54), vec2(max(0.05, 0.9 * PIXEL), R * 0.36), 0.02);
  float dTrace3 = dbwRoundBox(uv - vec2(-R * 0.42, R * 0.46), vec2(R * 0.28, max(0.04, 0.8 * PIXEL)), 0.02);
  float traceA = fillw(min(min(dTrace1, dTrace2), dTrace3), 0.25) * boardA;
  boardCol = mix(boardCol, c0 * 0.90, traceA * 0.85);

  // Bold plated copper circular pad ring in c0 (primary) with a crisp dark through-hole center barrel.
  float r = length(uv);
  float padR = R * 0.56;
  float holeR = R * 0.24;
  float dPad = r - padR;
  float padA = fillw(dPad, 0.35);
  float holeA = fillw(r - holeR, 0.3);
  vec3 padCol = mix(c0 * 0.82, c0 * 1.18, smoothstep(-padR, padR, uv.y));
  padCol = mix(padCol, c1 * 0.38, holeA);

  vec3 rgb = mix(boardCol, padCol, padA);

  // Shrinking glossy molten solder blob sitting domed over the pad in c2 (accent), with curved specular sheen.
  float blobAmt = clamp(p_blob, 0.0, 1.0);
  float blobR = padR * (0.36 + 0.72 * sqrt(blobAmt)) * step(0.04, blobAmt);
  float dBlob = r - blobR;
  float blobA = fillw(dBlob, 0.35) * step(0.04, blobAmt);
  vec2 norm = uv / max(blobR, 1e-3);
  float domeLight = clamp(1.0 - length(norm - vec2(-0.26, 0.28)), 0.0, 1.0);
  float spec = mix(pow(domeLight, 3.0), step(0.56, domeLight), S) * clamp(p_sheen, 0.3, 1.8);
  vec3 solderCol = mix(c2 * 0.76, c2 * 1.14, smoothstep(-1.0, 0.8, norm.y));
  solderCol = mix(solderCol, mix(c2, c0, 0.2) * 1.38, clamp(spec * 0.75, 0.0, 1.0));
  rgb = mix(rgb, solderCol, blobA);

  float haloA = (1.0 - S) * EDGE * (0.28 + 0.30 * blobAmt) * halo(max(dBoard, 0.0), 0.16);
  float a = max(boardA, haloA);
  vec3 outRgb = mix(mix(c0, c2, blobAmt), inked(rgb, dBoard), boardA);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const copperBraid = defineShape({
  name: 'copper-braid',
  about:
    'A flat woven copper desoldering braid strip: c0 braided copper strands and c1 deep weave grooves ahead of the ' +
    'wetting front, a sharp blazing c2 silver capillary climb line, and tinned dull-copper weave behind the front.',
  params: {
    /** Half-thickness of the flat braid ribbon in vertical uv units (leaves >= 0.34 vertical margin). */
    thick: 0.46,
    /** Advancing capillary front position along isotropic q.x (climbs from left pad end toward right tip). */
    frontX: -1.0,
    /** Weave mesh frequency multiplier. */
    weave: 1,
    /** Metallic sheen and capillary front brightness, 0.3..1.8. */
    sheen: 1,
    /** Active capillary front heat 0..1 (1 while climbing, cools gently as solder solidifies). */
    heat: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${ROUND_BOX_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  // Generous >= 0.30 quad margin so halos and ink never clip on quad edges.
  float halfLen = asp - 0.30;
  float halfH = clamp(p_thick, 0.22, 0.62);
  float d = dbwRoundBox(q, vec2(halfLen, halfH), min(0.10, halfH * 0.36));
  float body = fillw(d, 0.35);

  // Diagonal criss-cross herringbone copper braid weave texture (readable in neon, toon and pixel).
  float freq = 13.0 * clamp(p_weave, 0.5, 1.8);
  float wA = sin((q.x + q.y * 1.15) * freq);
  float wB = sin((q.x - q.y * 1.15) * freq);
  float diamond = 0.5 + 0.5 * (wA * wB);
  float strand = mix(0.64 + 0.36 * diamond, 0.70 + 0.30 * step(0.45, diamond), S);
  float groove = 1.0 - smoothstep(0.0, 0.22, abs(wA)) * smoothstep(0.0, 0.22, abs(wB));

  // Capillary wetting meniscus curves forward along the center of the flat weave.
  float normY = clamp(q.y / max(halfH, 1e-3), -1.0, 1.0);
  float meniscusX = p_frontX - 0.16 * normY * normY;
  float behind = 1.0 - smoothstep(meniscusX - 0.12, meniscusX + 0.05, q.x);
  // Thin razor-bright silver advancing front line climbing up the weave.
  float frontLine = exp(-pow(abs((q.x - meniscusX) / 0.13), 2.0));

  // Dry matte copper braid ahead of the front: c0 copper strands over c1 deep woven grooves.
  vec3 dryCopper = mix(c1 * 0.58, c0 * strand, 0.38 + 0.62 * (1.0 - 0.45 * groove));
  dryCopper *= mix(0.84, 1.14, smoothstep(-1.0, 0.8, normY));

  // Behind the advancing silver line: tinned silver crowns over dull warm copper weave grooves & selvedge edges.
  float selvedge = smoothstep(0.56, 0.94, abs(normY));
  float tinnedCrowns = mix(0.45 + 0.55 * diamond, 0.40 + 0.60 * step(0.45, diamond), S);
  vec3 dullCopperBase = mix(c1 * 0.64, c0 * 0.82, 0.52);
  vec3 wetTinned = mix(dullCopperBase, c2 * (0.88 + 0.20 * diamond), clamp(tinnedCrowns * (0.68 + 0.22 * (1.0 - selvedge)), 0.0, 1.0));
  // Specular metallic sheen down the tinned braid scaled by solderSheen.
  float specBand = exp(-pow(abs((normY - 0.22) * 2.4), 2.0)) * clamp(p_sheen, 0.3, 1.8);
  wetTinned = mix(wetTinned, c2 * 1.32 + c0 * 0.18, clamp(specBand * 0.42, 0.0, 1.0));

  vec3 rgb = mix(dryCopper, wetTinned, behind);

  // Crisp bright silver advancing capillary front line that cools softly to satin once the climb completes.
  float frontBoost = clamp(frontLine * (0.30 + 0.70 * clamp(p_heat, 0.0, 1.0)) * (0.70 + 0.45 * clamp(p_sheen, 0.3, 1.8)), 0.0, 1.0);
  rgb = mix(rgb, c2 * 1.42 + c0 * 0.22, frontBoost * 0.90);

  float haloA = (1.0 - S) * EDGE * (0.26 + 0.26 * behind + 0.32 * frontLine * clamp(p_heat, 0.25, 1.0)) * halo(max(d, 0.0), 0.16);
  float a = max(body, haloA);
  vec3 outRgb = mix(mix(c0, c2, clamp(behind * 0.65 + frontLine, 0.0, 1.0)), inked(rgb, d), body);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const wettingMeniscus = defineShape({
  name: 'wetting-meniscus',
  about:
    'A bright molten silver capillary front flare riding along the advancing solder line on the braid: ' +
    'c1 blazing core meniscus arc, c0 silver-accent glow, c2 copper rim reflection.',
  params: {
    /** Arc radius in uv units (leaves >= 0.32 margin so halos never clip). */
    radius: 0.56,
    /** Gloss/flare intensity 0.3..1.8. */
    sheen: 1,
    /** 1 for flat themes (crisp opaque curved chevron); 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  // Curved capillary crescent leaning forward (+x) along the advancing weave front.
  float curveX = uv.x + 0.22 * uv.y * uv.y - 0.06;
  float spanY = abs(uv.y) - p_radius;
  float thick = max(0.11, 0.95 * PIXEL);
  float dBar = max(abs(curveX) - thick, spanY);
  float coreA = fillw(dBar, 0.28);

  // Soft glowing molten wetting halo on soft themes; crisp opaque crescent on flat themes.
  float sh = clamp(p_sheen, 0.3, 1.8);
  float softHalo = (1.0 - S) * EDGE * (0.64 * min(1.3, sh)) * halo(max(dBar, 0.0), 0.26);
  float a = clamp(max(coreA, softHalo), 0.0, 1.0);

  vec3 col = mix(c0, c1, clamp(coreA * 0.88 + (1.0 - smoothstep(0.0, 0.14, abs(curveX))) * 0.35, 0.0, 1.0));
  col = mix(c2, col, clamp(coreA + 0.55, 0.0, 1.0));
  return vec4(mix(col, inked(col, dBar), S), a);
}`,
});
