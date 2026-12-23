// Shapes for shield.armor-break: a jagged fracture crack star, heavy opaque beveled armor plates, and a contracting
// stagger ring with inward-pointing vulnerability clamps.
import { defineShape } from '../core/define.ts';

/** A jagged crack star that snaps open on impact: kinked fracture rays radiating from a bright broken hub. */
export const armorCrack = defineShape({
  name: 'armor-crack',
  about: 'A jagged fracture crack star: c0 bright core hub, c1 main fracture blades, c2 outer fractured bevels.',
  params: {
    radius: 0.9,
    rays: 6,
    width: 0.08,
    hub: 0.2,
    phase: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float wBase = p_width;
  if (wBase <= 0.001 || p_radius <= 0.01) return vec4(0.0);
  if (S > 0.5 && wBase < 0.7 * px) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase;
  float count = max(3.0, floor(p_rays + 0.5));
  float sector = TURN / count;
  float idx = floor((ang + 0.5 * sector) / sector);
  float rayA = idx * sector - p_phase;
  float wrapIdx = mod(idx, count);
  float h1 = hash21(vec2(wrapIdx + 3.1, floor(PLAY * 97.0) + 1.7));
  float h2 = hash21(vec2(wrapIdx + 11.7, floor(PLAY * 61.0) + 4.3));

  // Rotate uv into this ray's local frame (+x along the ray, y across it).
  float ca = cos(rayA);
  float sa = sin(rayA);
  vec2 q = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);

  float rayLen = p_radius * (0.72 + 0.28 * h1);
  float tAlong = clamp(q.x / max(rayLen, 0.001), 0.0, 1.0);

  // Piecewise jagged fracture kink: breaks sharply out and back like cracked metal plate.
  float kDir = h2 > 0.5 ? 1.0 : -1.0;
  float kAmt = (0.045 + 0.035 * h1) * rayLen * kDir;
  float kink = tAlong < 0.42
    ? mix(0.0, kAmt, tAlong / 0.42)
    : (tAlong < 0.74 ? mix(kAmt, -kAmt * 0.65, (tAlong - 0.42) / 0.32) : mix(-kAmt * 0.65, 0.0, (tAlong - 0.74) / 0.26));

  float halfW = wBase * (1.0 - 0.85 * tAlong) * (0.85 + 0.3 * h2);
  float dSide = abs(q.y - kink) - halfW;
  float dEnd = max(-q.x, q.x - rayLen);
  float dRay = max(dSide, dEnd);

  // Sharp angular central impact polygon where the fracture starts.
  float hubR = p_hub * (0.85 + 0.15 * cos((ang - p_phase) * count));
  float dHub = r - hubR;
  float d = min(dRay, dHub);

  float body = fillw(d, 0.45);
  float glowA = (1.0 - S) * EDGE * 0.5 * halo(max(d, 0.0), wBase * 2.2 + 0.04) * (1.0 - smoothstep(0.88, 1.0, r));
  float alpha = max(body, glowA);

  // Hot c0 hub and spine, c1 main fracture blades, c2 outer jagged bevels.
  float spine = 1.0 - smoothstep(0.0, max(halfW * 0.55, 0.008), abs(q.y - kink));
  float inHub = 1.0 - smoothstep(hubR * 0.5, hubR * 1.15, r);
  float outerBand = smoothstep(0.45, 0.85, tAlong);
  vec3 bladeCol = mix(c1, c2, outerBand * 0.75);
  vec3 rgb = mix(bladeCol, c0, clamp(max(inHub, spine * (1.0 - tAlong * 0.75) * 0.85), 0.0, 1.0));

  float inkD = d * max(1.0, 0.09 / max(wBase, 0.005));
  return vec4(inked(rgb, inkD), alpha);
}`,
});

/** A heavy, opaque curved/beveled armor plate (pauldron, cuirass slab or greave) with tumbling metallic sheen. */
export const armorPlate = defineShape({
  name: 'armor-plate',
  about: 'A heavy, opaque beveled armor plate: c0 main plate face, c1 deep beveled shadow and trim, c2 metallic sheen and crest.',
  params: {
    kind: 0,
    glint: 0.5,
    bevel: 0.22,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float k = clamp(p_kind, 0.0, 1.0);

  // Arch the coordinates so the plate reads as a forged curved pauldron or breastplate segment.
  float arch = mix(0.24, 0.1, k);
  vec2 q = vec2(uv.x, uv.y + arch * uv.x * uv.x - arch * 0.35);

  // Subtle taper toward the lower rim on cuirass slabs, wider slat on greaves.
  float hx = mix(0.74, 0.8, k) - mix(0.0, 0.12, 1.0 - abs(k - 0.5) * 2.0) * (1.0 - smoothstep(-0.55, 0.15, q.y));
  float hy = mix(0.46, 0.36, k) + 0.08 * (1.0 - abs(k - 0.5) * 2.0);
  float cham = mix(0.96, 1.02, k);

  vec2 a = abs(q);
  float dBox = max(a.x - hx, a.y - hy);
  float dDiag = (a.x * 0.74 + a.y * 0.96) - cham;
  // Slightly scalloped underside on pauldrons so the silhouette reads as curved armor, not a plain rectangle.
  float notch = (1.0 - k) * 0.09 * (1.0 - smoothstep(0.0, 0.45, a.x));
  float d = max(max(dBox, dDiag), -(q.y + hy - notch));

  float body = fillw(d, 0.65);
  float edgeGlow = (1.0 - S) * EDGE * 0.16 * halo(max(d, 0.0), 0.1);
  float alpha = max(body, edgeGlow);

  // Heavy forged surface shading: bold main plate face (c0), crisp beveled lower trim & rim shadow (c1),
  // bright metallic crest highlight, tumbling specular sheen band and forged studs (c2).
  float bev = clamp(p_bevel, 0.08, 0.36);
  float isRim = smoothstep(-bev * 0.68, -bev * 0.14, d);
  float lowerShade = (1.0 - smoothstep(-0.34, -0.04, q.y));
  float ridgeLine = 1.0 - smoothstep(0.018, 0.068, abs(q.x * 0.3 + q.y * 0.95 + 0.04));

  // Diagonal metallic sheen sweeping across the face as the plate tumbles.
  float diag = q.x * 0.65 + q.y * 0.76;
  float sheenPos = mix(-0.92, 0.92, fract(p_glint));
  float sheenBand = 1.0 - smoothstep(0.045, 0.2, abs(diag - sheenPos));
  float topCrest = smoothstep(0.06, 0.34, q.y) * (1.0 - isRim) * 0.58;

  // Forged armor rivet studs on the two sides (kept crisp and visible even at small sizes).
  float rivX = hx * 0.64;
  float dRiv = min(length(q - vec2(-rivX, 0.06)), length(q - vec2(rivX, 0.06))) - max(0.075, 0.95 * PIXEL);
  float rivet = 1.0 - smoothstep(-0.02, 0.02, dRiv);

  // Crisp cel-stepped metallic shading on flat/pixel themes, clean beveled shading on soft themes.
  float shadeW = clamp(max(isRim * 0.92, lowerShade * 0.78), 0.0, 1.0);
  float shadeAmt = mix(shadeW, step(0.52, shadeW), S);
  vec3 baseCol = mix(c0, c1, shadeAmt);

  float hiW = clamp(max(max(sheenBand * 0.88, topCrest * 0.85), max(ridgeLine * 0.6, rivet * 0.92)), 0.0, 1.0);
  float hiAmt = mix(hiW, step(0.56, hiW), S);
  vec3 rgb = mix(baseCol, c2, hiAmt);

  return vec4(inked(rgb, d), alpha);
}`,
});

/** A contracting vulnerability ring with inward-pointing stagger clamp notches. */
export const armorBreakRing = defineShape({
  name: 'armor-break-ring',
  about: 'A contracting vulnerability ring with inward stagger clamps: c0 bad-role ring body, c1 accent clamp notches, c2 hot inner edge.',
  params: {
    radius: 0.82,
    width: 0.09,
    notches: 4,
    notchLen: 0.18,
    spin: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  if (w <= 0.001) return vec4(0.0);
  if (S > 0.5 && w < 1.15 * px) return vec4(0.0);

  float r = length(uv);
  float dCircle = r - p_radius;
  float dRing = abs(dCircle) - w;

  // Inward-pointing stagger clamp chevrons seated around the inside of the ring.
  float count = max(2.0, floor(p_notches + 0.5));
  float sector = TURN / count;
  float ang = atan(uv.y, uv.x) + p_spin;
  float idx = floor((ang + 0.5 * sector) / sector);
  float notchA = idx * sector - p_spin;
  float ca = cos(notchA);
  float sa = sin(notchA);
  vec2 q = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);

  float nLen = max(0.0, p_notchLen);
  float tipX = p_radius - w - nLen;
  float baseX = p_radius - w * 0.25;
  float tN = clamp((q.x - tipX) / max(baseX - tipX, 0.001), 0.0, 1.0);
  float nHalfW = (w * 1.45) * tN;
  float dNotch = nLen > 0.01 ? max(abs(q.y) - nHalfW, max(tipX - q.x, q.x - baseX)) : 1.0;

  float d = min(dRing, dNotch);
  float ringCov = S > 0.5
    ? max(stroke(dCircle, max(w, 0.85 * PIXEL)), fillw(dNotch, 0.4))
    : max(fillw(d, 0.45), EDGE * 0.36 * halo(max(d, 0.0), p_width * 0.95 + 0.02));

  float isNotch = 1.0 - smoothstep(-0.01, 0.01, dNotch - dRing);
  float innerRim = 1.0 - smoothstep(-w * 0.35, w * 0.45, dCircle);
  vec3 ringCol = mix(c0, c2, innerRim * 0.45);
  vec3 notchCol = mix(c1, c2, (1.0 - tN) * 0.4);
  vec3 rgb = mix(ringCol, notchCol, isNotch);

  float inkD = d * max(1.0, 0.12 / max(w, 0.005));
  return vec4(inked(rgb, inkD), ringCov);
}`,
});
