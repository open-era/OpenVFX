// Shore ice closing inward over open water: the frozen ice sheet (mode 0), the crystalline freeze front
// with inward-pointing ice needles (mode 1) and the bright fracture lines that open across the frozen sheet (mode 2).
// All three modes share one shoreline outline and one closing front, so the layers line up exactly.
import { defineShape } from '../core/define.ts';

export const shoreIce = defineShape({
  name: 'shore-ice',
  about:
    'Ice growing inward from an irregular shoreline over open water (c0 ice body, c1 bright shore bank, rime and crystal ' +
    'tips, c2 deep shaded ice). Set mode 0 for the ice sheet, mode 1 for the crystalline freeze front and mode 2 for ' +
    'bright fracture lines. Animate spread 0..1 to freeze inward from the shore and melt 0..1 to thaw back out to it.',
  params: {
    /** 0 draws the ice sheet, 1 the crystalline front, 2 the fracture lines. */
    mode: 0,
    /** How far the freeze has closed in from the shore, 0 (open water) to 1 (sealed at the centre). */
    spread: 0,
    /** How far the thaw has eaten back out from the centre to the shore, 0 to 1. */
    melt: 0,
    /** Number of bays and points around the shoreline; rounded to a whole number. */
    lobes: 5,
    /** Irregularity of the shoreline and the wandering front, and the length scatter of the ice needles. */
    jagged: 1,
    /** Thickness of the bright slush bank along the shore, in quad units. */
    rim: 0.14,
    /** Length of the crystal needles thrust inward from the freeze front. */
    fringe: 1,
    /** Weight of the fracture lines; 0 leaves no lines. */
    cracks: 1,
    /** Per-play angle offset in turns, 0..1. */
    phase: 0,
    /** 1 for flat themes with no translucent paint; 0 for soft glowing ice. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float PI = 3.14159265;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float ang = atan(uv.y, uv.x);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // ---- Shared shoreline outline and closing freeze front.
  float NL = max(2.0, floor(p_lobes + 0.5));
  float a1 = p_phase * TURN;
  float a2 = fract(p_phase * 3.17 + 0.21) * TURN;
  vec2 offN = vec2(fract(p_phase * 7.3) * 31.0, fract(p_phase * 4.9) * 17.0);
  float lobe = 0.55 * cos(ang * NL + a1) + 0.45 * cos(ang * 2.0 + a2);
  float nA = vnoise(dir * max(2.0, NL * 0.85) + offN + 5.3) - 0.5;
  float nB = vnoise(dir * max(4.0, NL * 1.9) + offN * 1.3 + 11.1) - 0.5;
  float shoreR = 0.74 + p_jagged * (0.045 * lobe + 0.10 * nA + 0.055 * nB);
  shoreR = min(shoreR, 0.93);

  // Per-direction lead and lag of the front: every direction starts at the shore together and seals together.
  float n2 = vnoise(dir * 3.4 + offN * 1.7 + 4.0) - 0.5;
  float n3 = vnoise(dir * 7.6 + offN * 2.6 + 9.0) - 0.5;
  float lobe2 = 0.5 * cos(ang * (NL + 1.0) + a2) + 0.25 * cos(ang * (NL + 3.0) + a1);
  float wig = p_jagged * (0.12 * lobe2 + 0.26 * n2 + 0.17 * n3);
  float sp = clamp(p_spread, 0.0, 1.0);
  float me = clamp(p_melt, 0.0, 1.0);
  float pEff = clamp(sp + wig * sin(PI * sp), 0.0, 1.0);
  float mEff = clamp(me + wig * 0.75 * sin(PI * me), 0.0, 1.0);
  float holeFrac = max(pow(max(1.0 - pEff, 0.0), 0.94), mEff);
  float frontR = shoreR * holeFrac;
  float band = max(shoreR - frontR, 0.0);
  float dIce = max(frontR - r, r - shoreR);
  if (band <= max(0.004, 0.55 * px)) return vec4(0.0);

  // ---- Mode 0: the ice sheet filling in from the shore, its bank at the rim and its glaze at the front.
  if (p_mode < 0.5) {
    float cov = fillw(dIce, 0.6);
    if (cov <= 0.0) return vec4(0.0);
    float shoreDist = shoreR - r;
    float t = clamp(shoreDist / max(band, 1e-3), 0.0, 1.0);
    float grain = 0.5 * vnoise(uv * 12.0 + offN) + 0.5 * vnoise(uv * 27.0 - offN);
    float patchy = vnoise(uv * 4.2 + offN + 9.0);
    float bankNoise = (vnoise(uv * 12.0 + offN * 2.3) - 0.5) * 0.06 * p_jagged;
    float bank = (1.0 - smoothstep(p_rim * 0.30, p_rim, shoreDist + bankNoise)) * smoothstep(0.0, 0.015, band);

    // Crystalline radial sheen: long icicle facets streaking inward from the shore.
    float rayN = max(4.0, floor(p_lobes * 2.0 + 4.0));
    float rayWarp = 1.5 * (vnoise(dir * 3.0 + offN + 7.0) - 0.5) + 0.55 * sin(r * 5.2 + offN.x);
    float ray = 0.5 + 0.5 * cos(ang * rayN + rayWarp);
    float sheen = clamp(0.15 + 0.26 * ray + 0.26 * grain + 0.30 * t + 0.32 * (patchy - 0.5), 0.0, 1.0);
    vec3 body = mix(c2, c0, smoothstep(0.06, 0.54, sheen));
    body = mix(body, c1, smoothstep(0.66, 0.98, sheen + 0.14 * ray + 0.14 * t * t));

    // Bright slush bank along the outer shore, with a glazed lip on its very edge.
    body = mix(body, c1, clamp(bank * (0.84 + 0.28 * grain), 0.0, 0.97));
    float lip = smoothstep(p_rim * 0.32, 0.0, shoreDist + bankNoise) * smoothstep(-0.01, 0.02, shoreDist);
    body = mix(body, c1, clamp(lip * 0.8, 0.0, 0.8));

    // Worn plate seams: darker fracture lines through the sheet, and a shadow just inside the slush bank.
    float w1 = vnoise(uv * 3.8 + offN * 1.2);
    float w2 = vnoise(uv * 7.4 + offN * 2.1 + 3.0);
    float seam = max(1.0 - smoothstep(0.0, 0.055, abs(w1 - 0.5)), 0.6 * (1.0 - smoothstep(0.0, 0.04, abs(w2 - 0.5))));
    body = mix(body, c2, clamp(seam * mix(0.5, 0.34, S) * (1.0 - bank * 0.6), 0.0, 0.62));
    float bankEdge = smoothstep(p_rim * 0.75, p_rim * 1.1, shoreDist + bankNoise) * (1.0 - smoothstep(p_rim * 1.1, p_rim * 1.7, shoreDist + bankNoise));
    body = mix(body, c2, clamp(bankEdge * 0.34, 0.0, 0.4));

    // Snow flecks frozen into the sheet (larger and fewer in flat themes so they do not turn to noise).
    float fleck = smoothstep(0.84, 0.94, vnoise(uv * mix(20.0, 6.5, S) + offN)) * (1.0 - 0.82 * S);
    body = mix(body, c1, clamp(fleck * 0.7, 0.0, 0.85));

    // Soft glow along the fresh inner glaze of the advancing front.
    float glaze = smoothstep(band - 0.08, band, shoreDist) * (1.0 - S) * EDGE;
    body = mix(body, c1, clamp(glaze * 0.55, 0.0, 0.6));

    float a = cov * mix(0.9, 1.0, S);
    return vec4(inked(body, dIce), a);
  }

  // ---- Mode 1: crystalline freeze front, jagged ice needles thrust inward into the open water.
  if (p_mode < 1.5) {
    float dF = r - frontR;
    float NT = max(8.0, floor(p_lobes * 5.0 + 0.5));
    float sec = ang / TURN * NT;
    float cell = floor(sec);
    float ua = fract(sec) - 0.5;
    float rnd = hash21(vec2(mod(cell, NT) + 3.1, 11.7 + floor(p_phase * 23.0)));
    float grow = smoothstep(0.0, 0.16, frontR) * mix(1.0, 0.5, me);
    float toothLen = p_fringe * (0.06 + 0.20 * rnd) * grow;
    float prof = 1.0 - min(abs(ua) * 2.0, 1.0);
    float toothEdge = -toothLen * pow(prof, 1.4);
    float dTooth = max(toothEdge - dF, dF - 0.06);
    float cov = fillw(dTooth, 0.5);
    float rimLine = stroke(dF, 0.011 + 0.009 * p_fringe);
    float glow = (1.0 - S) * EDGE * 0.8 * halo(max(max(dTooth, 0.0), abs(dF) - 0.025), 0.11);
    float hot = clamp((-dF) / max(toothLen, 0.012), 0.0, 1.0);
    float a = S > 0.5 ? max(cov, rimLine) : clamp(max(cov * (0.55 + 0.45 * hot), max(rimLine, glow)), 0.0, 1.0);
    if (a <= 0.002) return vec4(0.0);
    vec3 col = mix(c2, c0, clamp(0.32 + 0.68 * hot + 0.6 * rimLine, 0.0, 1.0));
    col = mix(col, c1, clamp(hot * hot * 0.85 + rimLine * 0.8 + 0.08, 0.0, 1.0));
    return vec4(col, a);
  }

  // ---- Mode 2: bright fracture lines opening across the frozen sheet, revealed behind the front.
  float inIce = smoothstep(frontR + 0.015, frontR + 0.13, r) * smoothstep(shoreR - 0.008, shoreR - 0.07, r);
  if (inIce <= 0.001) return vec4(0.0);
  float w = clamp(p_cracks, 0.0, 3.0);
  float AA = 0.020 * w;
  float N1 = max(3.0, floor(p_lobes + 2.0));
  float N2 = max(5.0, floor(p_lobes * 2.0 + 3.0));
  float kink1 = 0.16 * (vnoise(uv * 5.0 + offN) - 0.5);
  float kink2 = 0.18 * (vnoise(uv * 7.5 + offN * 2.0 + 3.0) - 0.5);
  float s1 = ang / TURN * N1 + p_phase + kink1;
  float s2 = ang / TURN * N2 + p_phase * 1.7 + kink2;
  float d1 = abs(fract(s1 + 0.5) - 0.5) * (TURN / N1) * r;
  float d2 = abs(fract(s2 + 0.5) - 0.5) * (TURN / N2) * r;
  float rings = r * 4.6 + 1.1 * vnoise(dir * 3.2 + offN + 6.0) + p_phase * 5.0;
  float d3 = abs(fract(rings + 0.5) - 0.5) / 4.6;
  float m1 = smoothstep(0.28, 0.46, vnoise(dir * 3.6 + offN + 1.5)) * smoothstep(0.03, 0.15, r);
  float m2 = smoothstep(0.56, 0.74, vnoise(dir * 6.5 + offN + 8.0));
  float m3 = smoothstep(0.50, 0.68, vnoise(dir * 3.0 + offN + 13.0));
  float l1 = stroke(d1, AA) * m1;
  float l2 = stroke(d2, AA * 0.72) * m2;
  float l3 = stroke(d3, AA * 0.75) * m3;
  float line = max(max(l1, l2), l3);
  float hotLine = max(stroke(d1, AA * 0.42) * m1, stroke(d3, AA * 0.38) * m3);
  float glowA = (1.0 - S) * EDGE * 0.32 * max(halo(d1, AA * 4.5) * m1, halo(d3, AA * 4.2) * m3);
  float softCov = clamp(max(line, glowA), 0.0, 1.0);
  float cov = (S > 0.5 ? clamp(line, 0.0, 1.0) : softCov) * (S > 0.5 ? step(0.5, inIce) : inIce);
  if (cov <= 0.002) return vec4(0.0);
  vec3 col = mix(c0, c1, clamp(hotLine * 0.85 + 0.12, 0.0, 1.0));
  col = mix(c2, col, clamp(0.25 + 0.75 * line, 0.0, 1.0));
  return vec4(col, cov);
}`,
});
