// Shapes for an ink spiral transferred onto a paper sheet: the sheet itself, the spiral ink stroke with its
// soak bleed and wet sheen, and the wet transfer bead riding the growing front of the stroke.
import { defineShape } from '../core/define.ts';

/**
 * A hand-cut sheet of laid paper lying on the surface.
 * c0 is the paper body, c1 the fibre highlight/tint, c2 the edge shade and crease.
 */
export const transferSheet = defineShape({
  name: 'transfer-sheet',
  about: 'A laid paper sheet with a deckled edge, fibre grain, a soft crease and a shaded corner. c0 paper, c1 fibre tint, c2 edge shade.',
  params: { open: 1, grain: 0.55, tintMix: 0.1, fold: 0.6, stain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open < 0.005) return vec4(0.0);
  float sc = mix(0.30, 1.0, open);
  vec2 q = uv / max(sc, 0.05);
  vec2 iso = q * vec2(ASPECT, 1.0);
  float ph = fract(PLAY) * 19.3 + fract(SEED) * 7.1;
  float softT = step(0.2, EDGE);

  // Near-square note sheet half extents in the quad: |x| <= 0.74, |y| <= 0.64 (about 1.16 : 1).
  vec2 b = vec2(0.74, 0.64);
  vec2 dv = abs(q) - b;
  float boxD = length(max(dv, 0.0)) + min(max(dv.x, dv.y), 0.0);
  // Ragged deckle along the cut edge on soft themes; a clean card edge on flat ones.
  float rag = vnoise(iso * 7.5 + vec2(ph, ph * 0.7)) * 0.6 + vnoise(iso * 17.0 + vec2(ph * 1.4, 4.2)) * 0.4;
  float d = boxD - 0.014 + (rag - 0.5) * 0.052 * softT;

  // Laid paper chain lines and crossed cellulose fibres.
  float grainIn = clamp(p_grain, 0.0, 1.0);
  float laid = sin((iso.y + 0.02 * rag) * 64.0 + ph) * 0.5 + 0.5;
  float fH = vnoise(vec2(iso.x * 7.0, iso.y * 30.0) + vec2(ph, 2.1));
  float fV = vnoise(vec2(iso.x * 26.0, iso.y * 8.0) + vec2(5.3, ph));
  float grain = mix(0.5, fH * 0.5 + fV * 0.32 + laid * 0.18, grainIn);

  // One soft crease off-centre and a shaded corner give the sheet its size and tilt in the light.
  float foldK = clamp(p_fold, 0.0, 1.0);
  float crease = (1.0 - smoothstep(0.0, 0.034, abs(q.x + 0.27))) * foldK;
  float corner = smoothstep(-0.45, 1.0, dot(q / b, vec2(0.55, -0.72)));
  float edgeShade = smoothstep(-0.13, 0.0, boxD + (rag - 0.5) * 0.052 * softT);

  float tint = clamp(p_tintMix, 0.0, 0.5);
  vec3 col = mix(c0, c1, tint * (0.35 + 1.15 * grain));
  col = mix(col, c2, crease * 0.32 + edgeShade * (0.15 + 0.30 * tint) + corner * 0.17 * foldK);

  // A faint damp ring where the wet transfer soaked into the fibres.
  float damp = (1.0 - smoothstep(0.12, 0.92, length(iso))) * clamp(p_stain, 0.0, 1.0);
  col = mix(col, c2, damp * 0.10);

  float body = fillw(d, 0.22);
  float inkD = d * max(1.0, 0.10 / max(0.55, max(b.x, b.y)));
  vec3 fin = inked(col, inkD);
  float shad = softT * (1.0 - smoothstep(0.0, 0.06, d - 0.01)) * (1.0 - body) * 0.22;
  float a = max(body, shad) * smoothstep(0.0, 0.08, open);
  if (a < 0.002) return vec4(0.0);
  return vec4(fin, a);
}`,
});

/**
 * The spiral ink stroke transferred onto the sheet, growing outward from the centre.
 * c0 is the ink body, c1 the wet soak rim and bleed halo, c2 the wet sheen highlight.
 */
export const spiralInk = defineShape({
  name: 'spiral-ink',
  about: 'An Archimedean ink spiral with brushed pressure, a soak bleed rim and a wet sheen, revealed outward from its centre by radius.',
  params: { arms: 2, turns: 2.6, inner: 0.08, reach: 0.82, width: 0.08, reveal: 1, wobble: 0.55, bleed: 0.55, sheen: 0.75, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.004) return vec4(0.0);
  float arms = clamp(floor(p_arms + 0.5), 1.0, 4.0);
  float ph = p_phase;
  float wob = clamp(p_wobble, 0.0, 1.0);
  float softT = step(0.2, EDGE);

  // Gentle drag wobble in the line, as if drawn by a steadied hand.
  vec2 wv = vec2(vnoise(uv * 4.2 + vec2(ph * 2.7, 1.3)), vnoise(uv * 4.2 + vec2(5.9, ph * 2.1))) - 0.5;
  vec2 q = uv + wv * (0.055 * wob);
  float r = length(q);
  float ang = atan(q.y, q.x);

  float r0 = max(0.015, p_reach * p_inner);
  float rMax = p_reach;
  float span = max(1e-4, rMax - r0);
  float rn = clamp((r - r0) / span, 0.0, 1.0);
  float sMax = max(0.5, p_turns) * 6.28318530718;
  float gap = 6.28318530718 / arms;

  // Spiral radius-angle for this radius; wrap to the nearest arm.
  float aSp = ang - ph - sMax * rn;
  float da = aSp - gap * floor(aSp / gap + 0.5);
  // The coil's radial pitch per radian; the perpendicular distance to the spiral is the radial offset
  // (da times the pitch) corrected for the coil's slope.
  float kstep = span / sMax;
  float sdS = kstep * da * r / sqrt(r * r + kstep * kstep);
  float dist = abs(sdS);

  // Brush pressure: the stroke swells and thins as it travels.
  float along = rn * sMax;
  float press = 0.72 + 0.52 * vnoise(vec2(along * 0.9, ph * 5.3 + 1.1));
  press *= 0.86 + 0.28 * vnoise(vec2(along * 2.4 + 3.7, ph * 3.1));
  float w0 = max(0.004, p_width);
  float w = w0 * press;
  // Taper the outer end to a point and start from a small wet pool at the centre.
  float outerTaper = 1.0 - smoothstep(rMax - 2.4 * w0, rMax, r);
  float innerTaper = 0.35 + 0.65 * smoothstep(r0 - 0.3 * w0, r0 + 1.6 * w0, r);
  w *= outerTaper * innerTaper;

  // Reveal front by radius, with a small wet bulge just behind the head.
  float frontR = r0 + span * rev;
  float tip = exp(-pow(abs((r - frontR) / max(1.25 * w0, 1e-4)), 2.0));
  w *= 1.0 + 0.20 * tip;

  float dCurve = dist - w;
  float dFront = r - frontR;
  float dRad = max(r0 - r, r - rMax);
  float sd = max(max(dCurve, dFront), dRad);

  // Small pool at the centre where the spiral starts.
  float poolR = r0 * (0.55 + 0.35 * smoothstep(0.0, 0.2, rev));
  float dPool = r - poolR * (0.82 + 0.25 * vnoise(vec2(ang * 2.0 + ph, ph)));
  sd = min(sd, dPool);

  // Wet soak halo around the ink: a solid wet rim at the stroke, fading out into the fibres.
  float bleedK = clamp(p_bleed, 0.0, 1.0);
  float bw = min(0.26, w0 * (0.18 + 0.85 * bleedK) * (0.75 + 0.35 * press) * (1.0 + 0.5 * tip));
  float outD = max(sd, 0.0);

  // Band coverage: in soft themes the edge softens in proportion to the stroke, never swallowing a thin stroke.
  float aa = fwidth(sd) * 0.75 + 0.0005;
  float soft = softT * min(0.22 * w0, EDGE * 0.12);
  float band = PIXEL > 0.0 ? step(sd, 0.0) : 1.0 - smoothstep(-2.0 * max(aa, soft), 0.0, sd);
  float outU = outD / max(bw, 1e-4);
  float soakT = clamp(1.0 - outU, 0.0, 1.0);
  float haloA = softT * min(1.0, soakT * 2.2) * (0.38 + 0.30 * bleedK);

  // Paint across the band: c0 body (the main ink), c1 soak on one flank, c2 wet sheen running on the other.
  // Soft themes blend the zones smoothly; flat themes cut them into crisp strips.
  float cq = clamp(sdS / max(w, 1e-4), -1.0, 1.0);
  float sheenK = clamp(p_sheen * 1.2, 0.0, 1.0);
  // Wet sheen flank (about 30% of the band), soak flank (about 24%), body the rest.
  float hl = mix(step(0.42, -cq), 1.0 - smoothstep(-0.52, -0.22, cq), softT) * sheenK;
  float rimMix = mix(step(0.32, cq), smoothstep(0.34, 0.74, cq), softT) * 0.9;
  vec3 bodyCol = mix(c0, c1, rimMix);
  bodyCol = mix(bodyCol, c2, hl * 0.94);

  // Wet soak around the ink: a thin wet edge hugging the stroke catches the light (c2), then the soak (c1)
  // soaks out into the fibres and fades. Flat themes keep the same two zones as crisp solid rings.
  float rimOuter = min(bw * 1.05, w * 0.90);
  float rimInner = min(bw * 0.48, w * 0.32);
  float wetRim = (1.0 - smoothstep(0.10, 0.20, outU)) * sheenK;
  float flatInner = fill(outD - rimInner) * step(0.04, bleedK);
  vec3 haloCol = softT > 0.5 ? mix(c1, c2, wetRim) : mix(c1, c2, flatInner);
  float haloMask = softT > 0.5 ? haloA : fill(outD - rimOuter) * step(0.04, bleedK);

  // Keep the ink outline thin on the stroke so the colour zones stay readable in flat themes.
  float inkD = sd * max(1.0, 0.40 / max(w0, 1e-4));
  vec3 inkCol = inked(bodyCol, inkD);
  vec3 col = haloCol;
  if (softT > 0.5) {
    col = mix(haloCol, inkCol, clamp(band, 0.0, 1.0));
  } else {
    col = band > 0.5 ? inkCol : haloCol;
  }
  float a = max(band, haloMask);
  if (a < 0.002) return vec4(0.0);
  return vec4(col, a);
}`,
});

/**
 * A wet bead of ink riding the growing front of the spiral, one per arm.
 * c0 is the hot bead, c1 its soft wet halo, c2 its rim.
 */
export const inkTransferTip = defineShape({
  name: 'ink-transfer-tip',
  about: 'A glossy wet bead of ink sitting at the leading tip of each spiral arm as the stroke transfers onto the sheet.',
  params: { arms: 2, turns: 2.6, inner: 0.08, reach: 0.82, phase: 0, reveal: 0.5, radius: 0.07, wobble: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.004) return vec4(0.0);
  float arms = clamp(floor(p_arms + 0.5), 1.0, 4.0);
  float ph = p_phase;
  // Same gentle drag warp as the spiral, so the bead rides exactly on the stroke's head.
  vec2 wv = vec2(vnoise(uv * 4.2 + vec2(ph * 2.7, 1.3)), vnoise(uv * 4.2 + vec2(5.9, ph * 2.1))) - 0.5;
  vec2 q = uv + wv * (0.055 * clamp(p_wobble, 0.0, 1.0));
  float r0 = max(0.015, p_reach * p_inner);
  float rMax = p_reach;
  float span = max(1e-4, rMax - r0);
  float sMax = max(0.5, p_turns) * 6.28318530718;
  float gap = 6.28318530718 / arms;
  float rF = r0 + span * rev;
  float phi0 = ph + sMax * rev;

  float d = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, arms);
    float a = phi0 + fi * gap;
    vec2 tip = vec2(cos(a), sin(a)) * rF;
    d = min(d, length(q - tip) + (1.0 - on) * 8.0);
  }

  float softT = step(0.2, EDGE);
  float rad = max(0.006, p_radius);
  // The wet bead on the tip: solid body, soft halo in soft themes only.
  float bd = d - rad;
  float aa = fwidth(bd) * 0.75 + 0.0005;
  float soft = softT * min(0.25 * rad, EDGE * 0.12);
  float bead = PIXEL > 0.0 ? step(bd, 0.0) : 1.0 - smoothstep(-2.0 * max(aa, soft), 0.0, bd);
  float gl = softT * halo(max(bd, 0.0), rad * 3.0) * 0.58;

  vec3 core = mix(c0, c2, clamp(d / rad, 0.0, 1.0) * 0.72);
  vec3 col = softT > 0.5 ? mix(c1, core, clamp(bead, 0.0, 1.0)) : core;
  float a = max(bead, gl);
  if (a < 0.002) return vec4(0.0);
  float inkD = (d - rad) * max(1.0, 0.32 / rad);
  return vec4(inked(col, inkD), a);
}`,
});
