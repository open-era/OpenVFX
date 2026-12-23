// Shapes for ui.access-badge-flip: a 3D-turning plastic access badge card with extruded edge catching window light,
// a flat foreshortened desk contact shadow with expanding rounded clack ripple, and a diagonal window-light glint.
import { defineShape } from '../core/define.ts';

/** Plastic ID access badge card turning around its vertical axis with visible front, glowing extruded edge and blank back. */
export const accessBadge = defineShape({
  name: 'access-badge',
  about: 'A plastic lanyard access badge turning in 3D: front clearance stripe and photo inset, bright window-lit plastic edge at 90 deg, and magnetic-striped back.',
  params: {
    /** Rotation angle in radians around the vertical card axis (0 front, PI/2 edge-on, PI face-down back). */
    turn: 0.0,
    /** Extruded plastic edge thickness scale. */
    thickness: 1.0,
    /** Window-light glare strength sweeping across the card and its edge. */
    glint: 1.0,
    /** Overall shrink/settle scale inside quad (0..1) for crisp flat-theme exit. */
    scale: 1.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.55,
  },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  if (sc < 0.01) return vec4(0.0);
  vec2 p = uv / max(sc, 0.01);

  float c = cos(p_turn);
  float s = sin(p_turn);
  float faceW = max(abs(c), 0.02);
  float edgeW = clamp(0.052 * p_thickness, 0.018, 0.12) * abs(s);
  float halfW = 0.52 * faceW;
  float halfH = 0.66;
  float cornerR = min(0.08, halfW * 0.85);

  // Perspective foreshorten shift of the extruded side edge.
  float edgeSign = s >= 0.0 ? 1.0 : -1.0;
  vec2 faceCenter = vec2(-edgeSign * edgeW * 0.5, -0.04);
  vec2 edgeCenter = vec2(edgeSign * edgeW * 0.5, -0.04);

  // Main card face + extruded edge slab.
  float dFace = sdRoundBox(p - faceCenter, vec2(halfW, halfH), cornerR);
  float dEdgeSlab = sdRoundBox(p - edgeCenter, vec2(halfW + edgeW * 0.72, halfH), cornerR);

  // Metal lanyard swivel clip & ring at the top of the card.
  float dClipOuter = length(p - vec2(0.0, 0.71)) - 0.105;
  float dClipInner = length(p - vec2(0.0, 0.71)) - 0.045;
  float dClip = max(dClipOuter, -dClipInner);
  float dClasp = sdRoundBox(p - vec2(0.0, 0.61), vec2(0.095, 0.055), 0.02);

  float dCard = min(dFace, dEdgeSlab);
  float dMetal = min(dClip, dClasp);
  float dAll = min(dCard, dMetal);

  // Un-foreshortened local card UV (-1..1 across the printed face) for crisp graphics on front & back.
  vec2 cardUv = vec2((p.x - faceCenter.x) / max(halfW, 0.025), (p.y - faceCenter.y) / halfH);
  float isFront = step(0.0, c);
  float onEdge = (1.0 - smoothstep(-0.008, 0.008, dEdgeSlab - dFace)) * step(0.006, edgeW);

  // --- Front face graphics: clearance header bar (c1), photo box (c1), bright chip & ID lines (c2). ---
  float dHeader = sdRoundBox(cardUv - vec2(0.0, 0.74), vec2(0.92, 0.18), 0.05);
  float dPhoto = sdRoundBox(cardUv - vec2(-0.3, 0.1), vec2(0.38, 0.36), 0.06);
  float dChip = sdRoundBox(cardUv - vec2(0.44, 0.16), vec2(0.22, 0.18), 0.04);
  float dLine1 = sdRoundBox(cardUv - vec2(0.0, -0.46), vec2(0.74, 0.075), 0.02);
  float dLine2 = sdRoundBox(cardUv - vec2(-0.18, -0.7), vec2(0.54, 0.065), 0.02);
  float dSlot = sdRoundBox(cardUv - vec2(0.0, 0.82), vec2(0.26, 0.06), 0.02);

  vec3 frontCol = c0;
  frontCol = mix(frontCol, c1, clamp(max(fillw(dHeader, 0.24), fillw(dPhoto, 0.24)), 0.0, 1.0));
  frontCol = mix(frontCol, c2, clamp(max(fillw(dChip, 0.2), max(fillw(dLine1, 0.18), fillw(dLine2, 0.18))), 0.0, 1.0));
  frontCol = mix(frontCol, c1 * 0.72, fillw(dSlot, 0.15) * 0.82);

  // --- Back face graphics (lands face-down): clean matte back with bold magnetic stripe (c1) & holo seal (c2). ---
  float dMagStripe = sdRoundBox(cardUv - vec2(0.0, 0.4), vec2(0.96, 0.22), 0.02);
  float dSigBar = sdRoundBox(cardUv - vec2(-0.12, -0.1), vec2(0.68, 0.15), 0.03);
  float dBackSeal = length(cardUv - vec2(0.46, -0.54)) - 0.2;
  vec3 backCol = mix(c0, c1, 0.24);
  backCol = mix(backCol, c1, fillw(dMagStripe, 0.22) * 0.96);
  backCol = mix(backCol, c2, clamp(max(fillw(dSigBar, 0.2) * 0.8, fillw(dBackSeal, 0.2)), 0.0, 1.0));

  vec3 faceCol = mix(backCol, frontCol, isFront);

  // Diagonal window-light specular sweep across the card face & intense sheen along the turning plastic edge.
  float sweepPos = sin(p_turn) * 1.1;
  float sheenBand = exp(-pow(abs((cardUv.x * 0.7 + cardUv.y * 0.45 - sweepPos) * 3.2), 2.0));
  float sheenAmt = clamp(p_glint * (0.3 + 0.55 * abs(s)) * sheenBand, 0.0, 0.88);
  faceCol = mix(faceCol, c2, sheenAmt * 0.72);

  // Extruded plastic edge flashes bright with window light right at 90 deg (abs(s) ~ 1).
  vec3 edgeCol = mix(c1, c2, clamp(0.42 + 0.58 * abs(s) * clamp(p_glint, 0.4, 1.8), 0.0, 1.0));
  vec3 col = mix(faceCol, edgeCol, onEdge);

  // Metallic lanyard clasp & clip ring.
  float metalMask = 1.0 - smoothstep(-0.01, 0.01, dMetal - dCard);
  col = mix(col, mix(c1, c2, 0.58), metalMask);

  float bodyA = fill(dAll * sc);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float edgeGlow = EDGE * 0.55 * p_bloom * clamp(p_glint, 0.3, 1.8) * (0.25 + 0.75 * abs(s)) * halo(max(dCard * sc, 0.0), 0.14) * quadFade;
  float a = max(bodyA, edgeGlow);
  vec3 outCol = mix(c2, inked(col, dAll * sc), clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** Crisp diagonal 4-point specular window-light glint flashing off the turning badge edge. */
export const windowGlint = defineShape({
  name: 'window-glint',
  about: 'A sharp 4-point specular window-light reflection glint: c0 core star, c1 soft cross rays and c2 outer halo tint.',
  params: {
    /** Star radius inside quad (0..0.82). */
    radius: 0.76,
    /** Sharpness of the cross rays. */
    sharp: 0.14,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.85,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.0, 0.84);
  if (rad < 0.01) return vec4(0.0);
  vec2 q = abs(uv) / max(rad, 0.01);
  float w = clamp(p_sharp, 0.06, 0.3);
  float dVert = max(q.x / w + q.y - 1.0, q.y - 1.0) * w * rad;
  float dHorz = max(q.y / (w * 0.85) + q.x / 0.72 - 1.0, q.x / 0.72 - 1.0) * w * rad;
  float dStar = min(dVert, dHorz);
  float dCore = length(uv) - rad * 0.18;
  float d = min(dStar, dCore);

  float bodyA = fill(d);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float glowA = EDGE * 0.7 * p_bloom * halo(max(d, 0.0), 0.16) * quadFade;
  float a = max(bodyA, glowA);
  float coreMask = smoothstep(rad * 0.35, 0.0, length(uv));
  vec3 col = mix(c1, c0, coreMask);
  col = mix(col, c2, smoothstep(0.3, 0.9, length(uv) / max(rad, 0.01)) * 0.45);
  float inkD = d * 1.8;
  vec3 outCol = mix(c0, inked(col, inkD), clamp(bodyA / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** Sleek flat desk contact shadow strip and subtle expanding rounded clack ripple on touchdown. */
export const badgeShadow = defineShape({
  name: 'badge-shadow',
  about: 'A flat foreshortened desk contact shadow beneath the swinging badge and an expanding rounded clack ripple on touchdown: c0 shadow, c1 inner rim and c2 clack wave.',
  params: {
    /** Horizontal width scale following the badge's 3D turn foreshortening. */
    widthX: 0.56,
    /** Overall shadow scale (0..1) for crisp flat-theme fade-out. */
    scale: 1.0,
    /** Expanding clack ring radius (0 before landing, ramps outward on touchdown). */
    ringR: 0.0,
    /** Expanding clack ring band width (0 when hidden or finished). */
    ringW: 0.0,
    /** Soft glow strength in soft-edged themes. */
    bloom: 0.45,
  },
  thin: '',
  glsl: `float sdRoundBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float wx = clamp(p_widthX, 0.14, 0.68) * sc;
  // Sleek low oval/pill shadow cast onto the desk plane (never a giant tall square).
  float wy = 0.16 * sc;

  vec2 shP = uv - vec2(0.0, -0.28 * sc);
  float dShadow = sc > 0.01 ? sdRoundBox2(shP, vec2(wx, wy), min(wy * 0.9, wx * 0.7)) : 1.0;
  float shadowA = sc > 0.01 ? fill(dShadow) * mix(0.88, 0.58, EDGE) : 0.0;

  // Clean expanding rounded-rectangle clack ripple centred around the landed badge.
  float visRing = smoothstep(0.002, 0.008, p_ringW);
  float rR = clamp(p_ringR, 0.15, 0.78);
  float dRing = abs(sdRoundBox2(uv, vec2(rR * 0.88, rR * 0.88), 0.16)) - p_ringW * 0.5;
  float quadFade = 1.0 - smoothstep(0.84, 0.97, length(uv));
  float ringA = max(fill(dRing), EDGE * 0.48 * p_bloom * halo(max(dRing, 0.0), p_ringW * 1.4 + 0.025) * quadFade) * visRing;

  float a = max(shadowA, ringA);
  float ringMask = clamp(ringA / max(a, 0.001), 0.0, 1.0) * smoothstep(0.1, 0.6, ringA);
  vec3 shadowCol = mix(c0 * 0.68, c1 * 0.82, smoothstep(0.0, max(wx, 0.1), abs(shP.x)) * 0.4);
  vec3 ringCol = mix(c1, c2, 0.72);
  vec3 col = mix(shadowCol, ringCol, ringMask);

  float dInk = ringMask > 0.5 ? dRing * max(1.6, 0.24 / max(p_ringW, 0.002)) : dShadow * 1.5;
  return vec4(inked(col, dInk), a);
}`,
});
