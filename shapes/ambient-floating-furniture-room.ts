// Custom shapes for ambient.floating-furniture-room: an ornate levitating brass bedstead and its wobbling cast shadow.
import { defineShape } from '../core/define.ts';

const BOX_GLSL = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - vec2(r)) - r;
}`;

/**
 * Stylized brass bedstead silhouette: tall headboard post and finial on the left, footboard post on the right,
 * crossbars, decorative vertical spindles, mattress frame body, and a sweeping lamplight specular sheen.
 */
export const bedsteadFrame = defineShape({
  name: 'bedstead-frame',
  about:
    'A brass bedstead frame with posts, finials, vertical spindles, mattress body (c1), polished rails (c0) and sweeping lamplight glint (c2).',
  params: {
    /** Strength of the sweeping metallic lamplight sheen and finial glints (0.3..2). */
    glint: 1,
    /** Phase of the lamplight sheen sweep across the rails (0..1). */
    sweep: 0.5,
    /** Outer soft glow on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  // Minimum bar thickness keeps every spindle crisp in pixel themes and legible at 96px.
  float minT = max(PIXEL * 0.9, 0.044);

  // Outer brass posts (left tall headboard, right medium footboard) + round corner finials.
  float dLeftPost = sdRoundBox(uv - vec2(-0.68, 0.06), vec2(max(0.065, minT), 0.56), 0.024);
  float dRightPost = sdRoundBox(uv - vec2(0.68, -0.06), vec2(max(0.065, minT), 0.44), 0.024);
  float dLeftFinial = length(uv - vec2(-0.68, 0.66)) - max(0.098, minT * 1.45);
  float dRightFinial = length(uv - vec2(0.68, 0.42)) - max(0.090, minT * 1.35);

  // Headboard arch rail + lower mattress frame crossbar + foot base bar.
  float dHeadTop = sdRoundBox(uv - vec2(-0.22, 0.42), vec2(0.48, max(0.055, minT)), 0.022);
  float dFrameBar = sdRoundBox(uv - vec2(0.0, -0.18), vec2(0.72, max(0.070, minT * 1.15)), 0.025);
  float dUnderBar = sdRoundBox(uv - vec2(0.0, -0.34), vec2(0.66, max(0.044, minT * 0.9)), 0.018);

  // Three decorative vertical headboard/rail spindles.
  float dSpindle1 = sdBox(uv - vec2(-0.42, 0.14), vec2(max(0.038, minT * 0.8), 0.28));
  float dSpindle2 = sdBox(uv - vec2(-0.14, 0.14), vec2(max(0.038, minT * 0.8), 0.28));
  float dSpindle3 = sdBox(uv - vec2(0.14, 0.12), vec2(max(0.038, minT * 0.8), 0.26));

  float dRails = min(dLeftPost, dRightPost);
  dRails = min(dRails, min(dLeftFinial, dRightFinial));
  dRails = min(dRails, min(dHeadTop, min(dFrameBar, dUnderBar)));
  dRails = min(dRails, min(dSpindle1, min(dSpindle2, dSpindle3)));

  // Soft mattress & pillow bolster resting on the brass frame (painted in c1 = secondary).
  float dMattress = sdRoundBox(uv - vec2(0.02, -0.02), vec2(0.60, 0.14), 0.065);
  float dPillow = sdRoundBox(uv - vec2(-0.38, 0.13), vec2(0.20, 0.09), 0.055);
  float dBody = min(dMattress, dPillow);

  float dAll = min(dRails, dBody);
  // Use fillw scaled to rail/body thickness so thin brass spindles stay razor-sharp in soft/neon themes too.
  float coverRails = fillw(dRails, max(0.16, PIXEL * 1.4));
  float coverBody = fillw(dBody, max(0.26, PIXEL * 1.4));
  float coverAll = max(coverRails, coverBody);

  // Sweeping metallic lamplight sheen across the brass rails and finials.
  float sheenPos = mix(-0.95, 0.95, p_sweep);
  float diag = (uv.x * 0.85 + uv.y * 0.45) - sheenPos;
  float sheenBand = exp(-diag * diag * 14.0);
  float finialSpot = exp(-pow(length(uv - vec2(-0.68, 0.66)) * 6.0, 2.0))
                   + exp(-pow(length(uv - vec2(0.68, 0.42)) * 6.0, 2.0));
  float gStrength = clamp(p_glint, 0.2, 2.2);
  float sheen = clamp((sheenBand * 0.9 + finialSpot * 0.65) * (0.45 + 0.45 * gStrength), 0.0, 1.0);

  // Shading: c1 for mattress/bolster body, c0 for polished brass rails, c2 for bright lamplight glint.
  float railTone = 0.92 + 0.18 * (uv.y + 0.45);
  vec3 railCol = mix(c0 * railTone, c2, sheen * 0.88);
  vec3 bodyCol = mix(c1 * (0.90 + 0.20 * (uv.y + 0.3)), c2, sheen * 0.28);
  vec3 col = mix(bodyCol, railCol, smoothstep(-0.015, 0.015, dBody - dRails));

  // Scale ink distance so thin spindles keep their brass colour in toon themes.
  float inkD = dAll * max(1.0, 0.08 / max(minT, 0.01));
  vec3 inkedCol = inked(col, inkD);

  // Tight luminous brass glow around the rails on soft themes (tapered well before quad edge).
  float haloA = EDGE * p_bloom * (0.34 + 0.18 * min(gStrength, 1.8)) * halo(max(dAll, 0.0), 0.16)
              * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(coverAll, haloA);
  vec3 outCol = mix(mix(c0, c2, 0.5), inkedCol, clamp(coverAll / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Long wobbling floor/wall shadow and warm lamplight pool cast beneath the lifting bedstead.
 * Painted in c0 (secondary) and c1 (accent) so recolours reach every pixel on dark and light backdrops.
 */
export const wobbleShadow = defineShape({
  name: 'wobble-shadow',
  about:
    'A wobbling cast bedstead shadow (c0) inside a warm lamplight floor halo (c1) with subtle rail glints (c2).',
  params: {
    /** Stretch factor of the cast shadow as the bedstead rises (0.5..1.4). */
    stretch: 1,
    /** Lateral wobble phase in radians. */
    wobble: 0,
    /** Soft glow strength on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  float sway = 0.08 * sin(p_wobble);
  float shear = 0.14 * cos(p_wobble * 0.8);
  vec2 q = vec2((uv.x - sway - uv.y * shear) / max(p_stretch, 0.4), uv.y * 1.45);

  // Cast shadow of the bedstead frame + outer lamplight pool ellipse, sized with margin so stretch never clips quad edges.
  float dShadow = sdRoundBox(q, vec2(0.48, 0.21), 0.13);
  float dPool = length(vec2(q.x * 0.96, q.y * 1.15)) - 0.64;
  float dRing = abs(dPool) - max(0.044, PIXEL * 0.85);

  // Projected brass rail bars across the floor shadow.
  float slats = 0.5 + 0.5 * cos(q.x * 19.0 + sway * 4.0);
  float slatBand = smoothstep(0.42, 0.82, slats) * (1.0 - smoothstep(0.04, 0.26, abs(q.y)));

  float shadowCover = fillw(dShadow, max(0.26, PIXEL * 1.4));
  float poolRing = fillw(dRing, max(0.14, PIXEL * 1.4));
  float softPool = EDGE * p_bloom * 0.40 * halo(max(dPool, 0.0), 0.16) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float softFill = EDGE * 0.28 * fillw(dPool, 0.42);

  float a = max(max(shadowCover, poolRing), max(softPool, softFill));
  vec3 shadowCol = mix(c0, c2, slatBand * 0.36);
  vec3 poolCol = mix(c1, c2, 0.28);
  vec3 baseCol = mix(poolCol, shadowCol, clamp(shadowCover / max(a, 1e-4), 0.0, 1.0));
  vec3 finalCol = inked(baseCol, min(dShadow, dRing));
  return vec4(finalCol, a);
}`,
});
