// Shapes for an ink drop landing on absorbent paper: a deckled fibrous sheet that dampens as it soaks,
// a concave dimple pressed into the sheet with a raised lip and ripple, a spreading ink stain with fibrous
// wicking, and the falling teardrop of ink.
import { defineShape } from '../core/define.ts';

/**
 * A hand-torn deckled sheet of absorbent paper. c0 is the sheet body, c1 the fibre sheen or tint,
 * c2 the tooth shadow, damp darkening and deckle border.
 */
export const absorbentPaper = defineShape({
  name: 'absorbent-paper',
  about: 'A deckled sheet of fibrous absorbent paper whose centre dampens and darkens as ink soaks in. c0 sheet, c1 fibre tint, c2 shade and edge.',
  params: { grain: 0.7, soak: 0, tint: 0.12, edge: 0.7, swell: 0, damp: 0.33 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = fract(PLAY) * 13.7 + fract(SEED) * 4.1;
  vec2 q = uv;
  // Hand-torn deckled border with a ragged paper-fibre edge.
  vec2 halfBox = vec2(0.84, 0.80);
  vec2 dv = abs(q) - halfBox;
  float boxD = length(max(dv, 0.0)) + min(max(dv.x, dv.y), 0.0);
  float edgeN = vnoise(q * 5.0 + vec2(ph, ph * 0.6)) * 0.64 + vnoise(q * 14.0 + vec2(ph * 1.3, 3.9)) * 0.36;
  float rag = (edgeN - 0.5) * 0.09 * clamp(p_edge, 0.0, 1.0);
  float d = boxD - 0.02 + rag;

  // Absorbent paper tooth: crossing cellulose fibres, faint laid lines and a soft felt cloud.
  float laid = sin((q.y + 0.02 * edgeN) * 54.0 + ph) * 0.5 + 0.5;
  float fib1 = vnoise(vec2(q.x * 6.5, q.y * 29.0) + vec2(ph, 1.7));
  float fib2 = vnoise(vec2(q.x * 27.0, q.y * 7.0) + vec2(4.3, ph * 1.4));
  float micro = vnoise(q * 17.0 + vec2(2.1, ph * 2.0));
  float felt = fib1 * 0.42 + fib2 * 0.33 + micro * 0.17 + laid * 0.08;
  float g = clamp(p_grain, 0.0, 1.0);
  float fibreHi = smoothstep(0.56, 0.88, fib1) * 0.6 + smoothstep(0.60, 0.90, fib2) * 0.4;
  float tooth = (1.0 - smoothstep(0.06, 0.40, felt));
  float streak = smoothstep(0.60, 0.90, vnoise(vec2(q.x * 3.2, q.y * 21.0) + vec2(ph * 0.7, 5.0)));

  // Damp stain soaking outward along fibres, with a soft wrinkle ring where wet paper swells.
  float so = clamp(p_soak, 0.0, 1.0);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float dampN = (vnoise(q * 4.2 + vec2(ph * 1.1, 2.3)) - 0.5) * 0.26 + (vnoise(q * 11.0 + vec2(5.1, ph)) - 0.5) * 0.12;
  float dampEdge = so * (0.92 + dampN) + sin(ang * 3.0 + ph) * 0.04 * so;
  float damp = smoothstep(dampEdge, dampEdge - 0.16, r) * smoothstep(0.0, 0.10, so);
  float sw = clamp(p_swell, 0.0, 1.0);
  float wr = sin((r - dampEdge) * 24.0 + dampN * 6.0) * 0.5 + 0.5;
  float wrinkle = (1.0 - smoothstep(0.0, 0.15, abs(r - dampEdge))) * wr * sw * damp;

  float tMix = clamp(p_tint, 0.0, 0.6) * (0.35 + 0.85 * fibreHi);
  vec3 col = mix(c0, c1, tMix * (0.35 + 0.65 * g));
  col = mix(col, c1, streak * 0.16 * g);
  col = mix(col, c2, tooth * 0.20 * g + wrinkle * 0.22);
  col = mix(col, c2, damp * clamp(p_damp, 0.0, 0.9));
  float border = smoothstep(-0.16, 0.0, boxD + rag);
  col = mix(col, c2, border * 0.40);

  float body = fill(d);
  return vec4(inked(col, d), body);
}`,
});

/**
 * A concave dimple pressed into paper: a shaded bowl, a raised lip, a cast shadow and an expanding compression
 * ripple. c0 is the shadow tone, c1 the lit highlight, c2 a deep rim accent.
 */
export const paperDent = defineShape({
  name: 'paper-dent',
  about: 'A concave dimple pressed into a sheet: shadowed bowl wall, lit opposite wall, raised lip, cast shadow and an expanding ripple. c0 shadow, c1 highlight, c2 rim.',
  params: { radius: 0.52, lip: 0.12, depth: 0.8, wobble: 0.7, ripple: 0, rippleAmp: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.985) return vec4(0.0);
  float dd = clamp(p_depth, 0.0, 1.2);
  float ra = clamp(p_rippleAmp, 0.0, 1.2);
  float hasBowl = p_radius > 0.02 && dd > 0.004 ? 1.0 : 0.0;
  float hasRip = p_ripple > 0.02 && ra > 0.004 ? 1.0 : 0.0;
  if (hasBowl < 0.5 && hasRip < 0.5) return vec4(0.0);

  float ph = fract(PLAY) * 11.3 + fract(SEED) * 5.1;
  vec2 dir = uv / max(r, 1e-4);
  vec2 L = normalize(vec2(-0.62, 0.78));
  float lit = dot(dir, L);
  float side = dot(uv, L);
  float wob = ((vnoise(uv * 2.8 + vec2(ph, 1.3)) - 0.5) * 0.15
            + (vnoise(uv * 6.1 + vec2(3.7, ph)) - 0.5) * 0.06) * clamp(p_wobble, 0.0, 1.0);

  if (EDGE > 0.2) {
    // Soft styles: smooth shaded paint over the paper, never a solid disc.
    float aSh = 0.0;
    float aHi = 0.0;
    if (hasBowl > 0.5) {
      float rad = max(0.06, p_radius * (1.0 + wob));
      float lipW = max(0.015, p_lip);
      float rn = r / rad;
      float wall = smoothstep(0.02, 0.92, rn) * (1.0 - smoothstep(0.94, 1.04, rn));
      float bowlSh = clamp(lit, 0.0, 1.0) * wall * 0.75 * dd
                   + (1.0 - smoothstep(0.72, 0.98, rn)) * smoothstep(0.0, 0.55, rn) * 0.10 * dd;
      float bowlHi = clamp(-lit, 0.0, 1.0) * wall * 0.70 * dd;
      float rp = (r - rad) / lipW;
      float lipIn = smoothstep(0.0, 0.35, rp) * (1.0 - smoothstep(0.62, 1.0, rp));
      float lipLit = lipIn * clamp(lit, 0.0, 1.0) * 0.78 * dd;
      float lipDark = lipIn * clamp(-lit, 0.0, 1.0) * 0.66 * dd;
      float rp2 = (r - (rad + lipW)) / (lipW * 1.7);
      float castBand = smoothstep(0.0, 0.14, rp2) * (1.0 - smoothstep(0.25, 1.0, rp2)) * clamp(-lit, 0.0, 1.0) * 0.38 * dd;
      aSh = clamp(bowlSh + lipDark + castBand, 0.0, 0.92);
      aHi = clamp(bowlHi + lipLit, 0.0, 0.92);
      // A touch of deep rim accent right at the bowl's edge.
      float rimBand = smoothstep(0.90, 1.0, rn) * (1.0 - smoothstep(1.0, 1.10, rn)) * 0.30 * dd;
      aSh = clamp(aSh + rimBand, 0.0, 0.92);
    }
    if (hasRip > 0.5) {
      float rw = max(0.025, 0.11 * p_ripple);
      float rb = abs(r - p_ripple) / rw;
      float prof = (1.0 - smoothstep(0.2, 1.0, rb)) * (1.0 - smoothstep(0.90, 0.99, r));
      aSh += prof * clamp(-lit, 0.0, 1.0) * 0.42 * ra;
      aHi += prof * clamp(lit, 0.0, 1.0) * 0.46 * ra;
    }
    float a = clamp(aSh + aHi, 0.0, 0.94);
    a *= (1.0 - smoothstep(0.93, 0.985, r));
    vec3 col = mix(c0, c1, aHi / max(aSh + aHi, 1e-4));
    col = mix(col, c2, smoothstep(0.90, 1.0, r / max(p_radius * (1.0 + wob), 0.06)) * (1.0 - smoothstep(1.0, 1.10, r / max(p_radius * (1.0 + wob), 0.06))) * 0.35 * hasBowl);
    return vec4(col, a);
  }

  // Flat styles: crisp hard shapes only, shrinking with depth so no partial paint or ghost appears.
  float aSh = 0.0;
  float aHi = 0.0;
  if (hasBowl > 0.5) {
    float ss = clamp(dd, 0.0, 1.1);
    vec2 u2 = uv / max(ss, 1e-3);
    float r2 = length(u2);
    float s2 = dot(u2, L);
    float rad = max(0.06, p_radius * (1.0 + wob));
    float lipW = max(0.015, p_lip);
    float rimD = abs(r2 - (rad + lipW * 0.5)) - lipW * 0.5;
    float dSh = max(max(r2 - rad * 0.97, 0.40 * rad - r2), 0.18 * r2 - s2);
    float dHi = max(max(r2 - rad * 0.97, 0.40 * rad - r2), s2 + 0.18 * r2);
    float dRimLo = max(rimD, s2);
    float dRimHi = max(rimD, -s2);
    float castR = rad + lipW * 1.75;
    float dCast = max(abs(r2 - (castR - lipW * 0.45)) - lipW * 0.55, s2);
    aSh = fill(dSh) + fill(dRimLo) + fill(dCast);
    aHi = fill(dHi) + fill(dRimHi);
  }
  if (hasRip > 0.5) {
    float rw = max(0.028, 0.11 * p_ripple) * clamp(ra, 0.0, 1.0);
    if (rw > 0.012) {
      float ripD = abs(r - p_ripple) - rw;
      aSh += fill(max(ripD, side));
      aHi += fill(max(ripD, -side));
    }
  }
  float a = clamp(aSh + aHi, 0.0, 1.0);
  a *= 1.0 - step(0.985, r);
  vec3 col = mix(c0, c1, aHi / max(aSh + aHi, 1e-4));
  return vec4(col, a);
}`,
});

/**
 * A spreading ink stain on absorbent paper: a dense core, a ragged feathered outer bleed wicking along
 * crossing fibres, and a pigment tide rim. c0 is the outer bleed, c1 the dense core, c2 the rim accent.
 */
export const inkBlot = defineShape({
  name: 'ink-blot',
  about: 'A ragged ink stain wicking outward through paper fibres with a dense core, feathered outer bleed and a pigment tide rim. c0 outer bleed, c1 core, c2 rim.',
  params: { radius: 0.62, feather: 0.65, coreMix: 0.66, rim: 0.7, fibre: 0.85, hollow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius;
  if (R < 0.005) return vec4(0.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float feath = clamp(p_feather, 0.0, 1.0);
  float fib = clamp(p_fibre, 0.0, 1.0);
  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 2.9;
  float phN = fract(PLAY) * 21.0 + fract(SEED) * 9.0;

  // Loose organic warp so the stain is never a perfect circle.
  vec2 w1 = vec2(vnoise(uv * 3.1 + vec2(phN, 1.9)), vnoise(uv * 3.1 + vec2(6.1, phN * 1.1))) - 0.5;
  vec2 q = uv + w1 * (0.20 + 0.20 * feath);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float lobe = 0.10 * sin(ang * 2.0 + ph) + 0.08 * sin(ang * 3.0 - ph * 1.6) + 0.045 * sin(ang * 5.0 + ph * 2.3);

  // Anisotropic fibre wicking: ink runs further along crossing cellulose fibres.
  float fibH = vnoise(vec2(q.x * 5.5, q.y * 23.0) + vec2(phN, 2.3)) - 0.5;
  float fibV = vnoise(vec2(q.x * 21.0, q.y * 6.5) + vec2(4.1, phN * 1.4)) - 0.5;
  float micro = vnoise(q * 27.0 + vec2(phN * 1.7, 6.4)) - 0.5;
  float wick = (fibH * 0.50 + fibV * 0.36 + micro * 0.22) * (0.10 + 0.42 * feath) * (0.35 + 0.65 * fib);
  float edgeR = max(0.03, R * (1.0 + lobe) + wick * (0.20 + 0.40 * R));
  float dOut = r - edgeR;
  float holeR = p_hollow > 0.01 ? clamp(p_hollow, 0.01, 0.9) * edgeR : -1.0;
  float d = max(dOut, holeR - r);
  float body = fillw(d, 0.7);

  // Feathered edge and paper-tooth pinholes, only in soft styles; flat styles stay crisp ragged fills.
  float fringe = soft * halo(max(dOut, 0.0), 0.03 + 0.09 * feath) * (0.35 + 0.65 * (micro + 0.5)) * 0.55;
  float tooth = vnoise(q * 34.0 + vec2(3.3, phN * 1.1));
  float rimZone = smoothstep(edgeR * 0.55, edgeR, r);
  float pinhole = soft * smoothstep(0.72, 0.90, tooth) * rimZone * feath * 0.5;

  float rn = r / max(edgeR, 0.02);
  float outerMask = smoothstep(clamp(p_coreMix, 0.15, 0.88), 0.97, rn + (fibH + fibV) * 0.20);
  float tideW = 0.035 + 0.055 * clamp(p_rim, 0.0, 1.0);
  float tide = smoothstep(tideW, 0.0, abs(dOut + 0.02)) * clamp(p_rim, 0.0, 1.0);
  vec3 col = mix(c1, c0, outerMask);
  col = mix(col, c2, tide);
  float pool = vnoise(q * 8.5 + vec2(phN * 0.6, 3.2));
  col = mix(col, c1, smoothstep(0.55, 0.9, pool) * 0.22);

  float alpha = clamp(max(body, fringe) - pinhole * body, 0.0, 1.0);
  return vec4(col, alpha);
}`,
});

/**
 * A glossy ink drop: round head below, drawn-out tail tapering above, with a wet glint.
 * c0 is the body, c1 the deep shade, c2 the glint.
 */
export const inkDrop = defineShape({
  name: 'ink-drop',
  about: 'A glossy teardrop of ink with a round head below and a tapering tail above. c0 body, c1 deep shade, c2 glint.',
  params: { radius: 0.26, tail: 0.88, gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = max(0.05, p_radius);
  float y0 = -rr * 0.25;
  float tip = clamp(p_tail, 0.0, 1.6);
  vec2 c = vec2(0.0, y0);
  float dCircle = length(uv - c) - rr;
  float span = max(tip - y0, 1e-3);
  float t = clamp((uv.y - y0) / span, 0.0, 1.0);
  float w = rr * pow(1.0 - t, 0.82);
  float dCone = max(max(abs(uv.x) - w, uv.y - tip), y0 - uv.y);
  // Smooth union of the round head and the tapering tail.
  float kk = 0.10 * rr;
  float h = clamp(0.5 + 0.5 * (dCone - dCircle) / max(kk, 1e-4), 0.0, 1.0);
  float d = mix(dCone, dCircle, h) - kk * h * (1.0 - h);
  float body = fill(d);

  float rn = clamp(length(uv - c) / rr, 0.0, 1.0);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.25, 1.0, rn)) * 0.85 + 0.15);
  // Wet glint: small bright oval on the upper-left of the head.
  vec2 g = (uv - vec2(-rr * 0.34, y0 + rr * 0.34)) / max(rr, 1e-3);
  float glint = (1.0 - smoothstep(0.05, 0.42, length(g * vec2(1.0, 1.35))));
  col = mix(col, c2, glint * clamp(p_gloss, 0.0, 1.0) * 0.85);
  // A faint reflected rim light low on the right.
  vec2 dn = (uv - c) / max(length(uv - c), 1e-4);
  float rim = smoothstep(0.90, 1.0, rn) * (1.0 - smoothstep(-0.5, 0.1, dn.x));
  col = mix(col, c2, rim * 0.25 * clamp(p_gloss, 0.0, 1.0));

  return vec4(inked(col, d), body);
}`,
});
