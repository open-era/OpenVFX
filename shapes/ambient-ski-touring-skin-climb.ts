// Custom shapes for ambient.ski-touring-skin-climb:
// - `climbingSkinStrip`: horizontal woven nylon ski-climbing skin with stitched edge trim and sturdy metal tip bail loop.
// - `adhesiveGlueStripe`: squeezed tacky glue bead extruding along +x, flattening into a glossy ribbon and turning dull matte as it cools.
// - `glueTubeNozzle`: clearly legible angled aluminum squeeze-tube applicator gliding along the advancing adhesive bead.
// All three are 100% WGSL-portable (no loops > 8, no discard/while, guarded divisions) with generous quad margin.
import { defineShape } from '../core/define.ts';

const SKIN_HELPERS = `
float skinRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float skinSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const climbingSkinStrip = defineShape({
  name: 'climbing-skin-strip',
  about:
    'Woven nylon ski-climbing skin strip with diagonal mohair grip texture, stitched edge binding and sturdy metal tip clip loop: c0 nylon backing, c1 stitched edge & tip clip, c2 surface highlight.',
  params: {
    /** 0..1 clean geometric close/dissolve at end of play so flat themes vanish with zero ghosts. */
    close: 0,
    /** Half-height of the skin strip in vertical uv units (0.28..0.52). */
    stripHalfH: 0.42,
  },
  glsl: `${SKIN_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 p = vec2(uv.x, uv.y * invAsp) / scale;
  float halfW = 0.68;
  float halfH = clamp(p_stripHalfH, 0.18, 0.56) * invAsp;
  float cornerR = min(halfH * 0.44, 0.14);

  // Main horizontal climbing skin body.
  float dSkin = skinRoundBox(p, vec2(halfW, halfH), cornerR);

  // Sturdy curved metal ski-tip wire bail loop projecting neatly off the left end (-halfW).
  vec2 bailC = vec2(-halfW - 0.04, 0.0);
  float dBail = abs(length((p - bailC) * vec2(1.05, 1.0)) - halfH * 0.64) - max(0.032, PIXEL * 0.66);
  float bailClip = step(p.x, -halfW + 0.02);
  float dLoop = mix(0.5, dBail, bailClip);

  float dAll = min(dSkin, dLoop);
  if (dAll > 0.16) return vec4(c0, 0.0);

  float skinA = fillw(dSkin, 0.45);
  float loopA = fillw(dLoop, 0.34);
  float bodyA = max(skinA, loopA);
  float glowA = EDGE * 0.24 * halo(max(dAll, 0.0), 0.10) * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  // Deepened woven mohair/nylon backing grain so the bright extruded glue stripe pops cleanly over every theme!
  float weave = 0.5 + 0.5 * sin(p.x * 38.0 + p.y * 26.0) * cos(p.x * 22.0 - p.y * 32.0);
  float stitchEdge = smoothstep(halfH * 0.60, halfH * 0.94, abs(p.y));
  float dash = step(0.40, fract(p.x * 14.0));
  float stitchLine = stroke(abs(p.y) - halfH * 0.78, max(0.014, PIXEL * 0.48)) * dash;

  vec3 nylonCol = mix(c0 * 0.56, c0 * 0.80, 0.45 + 0.55 * weave);
  nylonCol = mix(nylonCol, c2 * 0.85, clamp(0.10 + 0.16 * smoothstep(-halfH, halfH, p.y), 0.0, 1.0));
  // Crisp stitched nylon edge rail & sturdy tip clip loop in c1 (accent).
  nylonCol = mix(nylonCol, c1, clamp(stitchEdge * 0.54 + stitchLine * 0.90, 0.0, 1.0));

  vec3 col = mix(c1, nylonCol, skinA);
  float inkD = loopA > skinA ? dLoop * 1.85 : dSkin;
  vec3 outCol = mix(mix(c0, c1, 0.45), inked(col, inkD), bodyA);
  return vec4(outCol, a);
}`,
});

export const adhesiveGlueStripe = defineShape({
  name: 'adhesive-glue-stripe',
  about:
    'Squeezed bead of tacky climbing-skin adhesive extruding along +x, spreading into a glossy ribbon and cooling to a dull matte finish: c0 adhesive body, c1 wet gloss core, c2 specular rim.',
  params: {
    /** 0..1 extrusion progress of the glue stripe from left (-0.58) to right (+0.58). */
    extrude: 0.65,
    /** Bead radius multiplier (0.5..1.8). */
    beadSize: 1,
    /** Ribbon spread width multiplier behind the nozzle (0.4..1.75). */
    spread: 1,
    /** Wet specular gloss sheen strength (0.25..1.85). */
    sheen: 1,
    /** Cooling wave rate (0.5..1.8): faster cooling dulls the ribbon sooner behind the nozzle. */
    coolRate: 1,
    /** 0..1 overall elapsed cooling progress after extrusion finishes. */
    coolAge: 0.3,
    /** 0..1 clean geometric close/dissolve at end of play. */
    close: 0,
  },
  glsl: `${SKIN_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  float ex = clamp(p_extrude, 0.0, 1.0);
  if (ex <= 0.01) return vec4(c0, 0.0);

  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 p = vec2(uv.x, uv.y * invAsp) / scale;

  float xStart = -0.58;
  float xHead = mix(xStart + 0.04, 0.58, ex);
  float cx = clamp(p.x, xStart, xHead);
  // Gentle hand-squeezed organic wave along the nylon edge.
  float edgeY = 0.025 * invAsp + 0.018 * invAsp * sin(cx * 9.5 + PLAY * 6.2831853);

  float distBehind = max(0.0, xHead - cx);
  float settled = clamp(distBehind / 0.52 + clamp(p_coolAge, 0.0, 1.0) * 0.78, 0.0, 1.0);

  // Narrow plump bead at the nozzle tip spreads wider into a flat glossy ribbon as it settles behind the tip!
  float beadR = 0.044 * clamp(p_beadSize, 0.45, 1.9);
  float spreadMult = mix(0.86, 1.18 + 0.62 * clamp(p_spread, 0.35, 1.85), smoothstep(0.0, 0.62, settled));
  float tipBulge = 1.0 + 0.34 * exp(-pow(distBehind / 0.08, 2.0)) * (1.0 - clamp(p_coolAge * 2.2, 0.0, 1.0));
  float halfW = clamp(beadR * spreadMult * tipBulge, 0.026, 0.165 * invAsp);

  float ripple = 1.0 + 0.07 * sin(cx * 24.0 + PLAY * 13.0) * smoothstep(0.0, 0.2, settled);
  float dRibbon = length(vec2(p.x - cx, p.y - edgeY)) - halfW * ripple;
  if (dRibbon > 0.16) return vec4(c0, 0.0);

  float bodyA = fillw(dRibbon, 0.38);
  // Wetness drops from 1.0 (fresh glossy bead at nozzle) down to 0.08 (dull cool matte ribbon) as it cools!
  float cool = clamp((distBehind * 0.92 + clamp(p_coolAge, 0.0, 1.0) * 1.18) * clamp(p_coolRate, 0.45, 1.9), 0.0, 1.0);
  float wetness = 1.0 - smoothstep(0.16, 0.90, cool);
  float sheenGain = clamp(p_sheen, 0.2, 2.0);

  float glowA = EDGE * (0.22 + 0.46 * wetness * min(sheenGain, 1.4)) * halo(max(dRibbon, 0.0), halfW * 1.35 + 0.03) * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  // Glossy liquid highlight ridge running along the upper dome of the wet ribbon, shrinking cleanly away as it cools matte!
  float domeY = (p.y - edgeY) / max(halfW, 0.01);
  float glossBand = exp(-pow(abs((domeY - 0.24) / 0.34), 2.0)) * wetness * min(sheenGain, 1.6);
  float wetRim = smoothstep(-halfW * 0.38, -halfW * 0.04, dRibbon) * (0.38 + 0.62 * wetness);

  vec3 matteCol = mix(c0 * 0.84, c0, smoothstep(-0.75, 0.75, domeY));
  vec3 col = mix(matteCol, mix(c0, c2, 0.35), wetness * 0.72);
  col = mix(col, c2, clamp(wetRim * 0.68 * min(sheenGain, 1.3), 0.0, 1.0));
  float specMask = EDGE < 0.2 ? smoothstep(0.32, 0.50, glossBand) : clamp(glossBand * 0.92, 0.0, 1.0);
  col = mix(col, c1, specMask);

  vec3 outCol = mix(mix(c0, c2, 0.5), inked(col, dRibbon), bodyA);
  return vec4(outCol, a);
}`,
});

export const glueTubeNozzle = defineShape({
  name: 'glue-tube-nozzle',
  about:
    'Angled aluminum adhesive squeeze-tube applicator gliding along the climbing skin edge: c0 tube barrel, c1 nozzle cone accent, c2 metallic sheen.',
  params: {
    /** 0..1 squeeze compression pulse while extruding glue. */
    squeeze: 1,
    /** 0..1 clean retraction at end of stroke. */
    close: 0,
  },
  glsl: `${SKIN_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.92 || (EDGE < 0.2 && scale < 0.32)) return vec4(c0, 0.0);

  // Tilt squeeze tube ~36 deg pointing down-left directly onto the advancing glue bead (fits cleanly inside |uv| <= 0.74).
  vec2 p = rot2(0.64) * (uv / scale - vec2(0.06, 0.06));

  float tipD = skinSeg(p, vec2(0.0, -0.46), vec2(0.0, -0.06)) - mix(0.052, 0.16, clamp((p.y + 0.46) / 0.40, 0.0, 1.0));
  float neckD = skinRoundBox(p - vec2(0.0, 0.0), vec2(0.19, 0.085), 0.035);
  float bodyW = 0.27 - 0.035 * clamp(p_squeeze, 0.0, 1.0);
  float bodyD = skinRoundBox(p - vec2(0.0, 0.28), vec2(bodyW, 0.26), 0.06);
  float crimpD = skinRoundBox(p - vec2(0.0, 0.52), vec2(bodyW * 1.12, 0.055), 0.025);
  float d = min(min(tipD, neckD), min(bodyD, crimpD));
  if (d > 0.16) return vec4(c0, 0.0);

  float bodyA = fillw(d, 0.42);
  float glowA = EDGE * 0.30 * halo(max(d, 0.0), 0.12) * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  float cyl = 0.5 + 0.5 * cos(clamp(p.x / 0.28, -1.0, 1.0) * 3.14159265);
  float spec = pow(max(0.0, 1.0 - abs(p.x + 0.09) / 0.12), 2.0);
  float onTip = fillw(tipD, 0.35);
  float onNeck = fillw(neckD, 0.35);
  float onCrimp = fillw(crimpD, 0.32);

  vec3 barrel = mix(c0 * 0.65, c0, 0.35 + 0.65 * cyl);
  vec3 col = mix(barrel, c1, clamp(onTip * 0.88 + onNeck * 0.62 + onCrimp * 0.72, 0.0, 1.0));
  col = mix(col, c2, clamp(spec * 0.82, 0.0, 1.0));

  vec3 outCol = mix(mix(c0, c1, 0.5), inked(col, d), bodyA);
  return vec4(outCol, a);
}`,
});
