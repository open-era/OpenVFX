// Moss carpet and branching ground split shapes for nature.flattening-moss.
import { defineShape } from '../core/index.ts';

/**
 * A lumpy moss carpet on a thin pad of soil, built from overlapping tuft clumps. `front` is the radius of the
 * flattening wave in uv units: raised fluffy tufts inside it are pressed flat into a matted mat, leaving a pale
 * compressed rim at the wave front.
 */
export const mossCarpet = defineShape({
  name: 'moss-carpet',
  about: 'A mossy ground patch whose raised tufts are pressed flat behind an expanding pressing wave.',
  params: { tufts: 7, front: 1.3, press: 0.86, turn: 0 },
  glsl: `float clump(vec2 q, float t) {
  vec2 g = q * t;
  vec2 gi = floor(g);
  vec2 gf = fract(g) - 0.5;
  float h = hash21(mod(gi, 64.0) + 3.0);
  vec2 off = (vec2(fract(h * 13.7), fract(h * 7.3)) - 0.5) * 0.38;
  float rad = 0.25 + 0.16 * h;
  return (1.0 - smoothstep(-0.14, 0.10, length(gf - off) - rad));
}

float mossHeight(vec2 p, float t, float flatK) {
  vec2 q = p + (vec2(vnoise(p * 1.6 + 3.0), vnoise(p * 1.6 + 9.0)) - 0.5) * 0.26;
  vec2 qr = vec2(q.x * 0.80 - q.y * 0.60, q.x * 0.60 + q.y * 0.80);
  float ha = clump(q, t);
  float hb = clump(qr + vec2(0.37, 0.61), t * 1.57);
  float big = vnoise(p * t * 0.35 + 13.0);
  float raised = 0.60 * ha + 0.44 * hb + 0.16 * big;
  float pressed = 0.10 * ha + 0.08 * hb + 0.10 * big;
  return mix(raised, pressed, flatK);
}

vec4 shape(vec2 uv) {
  float ca = cos(p_turn), sa = sin(p_turn);
  vec2 p = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  float r = length(uv);
  float edgeK = smoothstep(p_front + 0.075, p_front - 0.075, r);
  float flat0 = clamp(p_press, 0.0, 1.0) * edgeK;

  // Lumpy organic patch edge, kept well inside the quad so it never touches the border.
  float edgeNb = vnoise(p * 2.7 + 9.0) + 0.5 * vnoise(p * 6.4 + 3.0);
  float patchR = 0.71 + 0.10 * (edgeNb - 0.75) + 0.022 * edgeK;
  float soilR = patchR + 0.032 + 0.052 * vnoise(p * 7.0 + 4.0);
  float dMoss = r - patchR;
  float dSoil = r - soilR;

  // Relief shading from a finite-difference slope of the tuft height.
  float e = 0.016;
  float h0 = mossHeight(p, p_tufts, flat0);
  vec2 px = p + vec2(e * ca, e * sa);
  vec2 py = p + vec2(-e * sa, e * ca);
  float flatX = clamp(p_press, 0.0, 1.0) * smoothstep(p_front + 0.075, p_front - 0.075, length(uv + vec2(e, 0.0)));
  float flatY = clamp(p_press, 0.0, 1.0) * smoothstep(p_front + 0.075, p_front - 0.075, length(uv + vec2(0.0, e)));
  float hx = mossHeight(px, p_tufts, flatX) - h0;
  float hy = mossHeight(py, p_tufts, flatY) - h0;
  float slope = (hx * (-0.62) + hy * 0.78) / e;
  float lit = clamp(0.52 + slope * 0.085, 0.0, 1.0);

  // Raised tufts: shaded crevices, rounded green clumps and bright tips.
  float tone = clamp(0.18 + 0.82 * (0.42 * h0 + 0.58 * lit), 0.0, 1.0);
  vec3 raised = mix(c1 * 0.55, c0, tone);
  float tip = smoothstep(0.58, 0.95, h0) * smoothstep(0.40, 0.85, lit);
  raised = mix(raised, c2, 0.56 * tip);
  // Pressed moss: matted, smoother and paler, with broad flattened clumps.
  float mat = smoothstep(0.38, 0.78, vnoise(p * p_tufts * 0.42 + 17.0));
  vec3 pressed = mix(c1 * 0.78, c0, 0.40 + 0.42 * lit);
  pressed = mix(pressed, c2, 0.20 * mat * (0.40 + 0.60 * lit));
  vec3 moss = mix(raised, pressed, flat0);
  // Pale compressed rim right at the pressing front.
  float lipQ = (r - p_front) / 0.06;
  float lip = exp(-lipQ * lipQ);
  moss = mix(moss, c2, 0.44 * lip * (0.4 + 0.6 * p_press));

  // Thin dark soil rim around the moss mat, with a few lit crumbs.
  float soilTone = 0.38 + 0.32 * vnoise(p * 13.0 + 4.0);
  vec3 soil = mix(c1 * 0.42, INK, 0.44 + 0.18 * soilTone);
  soil = mix(soil, c1 * 0.85, 0.30 * smoothstep(0.60, 0.90, vnoise(p * 19.0 + 8.0)));

  vec3 rgb = mix(soil, moss, fillw(dMoss + 0.012, 0.04));
  return vec4(inked(rgb, dSoil), fill(dSoil));
}`,
});

/** Zigzag lateral centreline of one split arm in its own (along, across) coordinates. */
const splitHelper = `
float crackCentre(float a, float fk, float seedRow, float jag, float tipA) {
  float s1 = a * 3.4;
  float i1 = floor(s1);
  float w1 = mix(hash21(vec2(i1 + fk * 7.0, seedRow)), hash21(vec2(i1 + 1.0 + fk * 7.0, seedRow)), s1 - i1) * 2.0 - 1.0;
  float s2 = a * 7.6;
  float i2 = floor(s2);
  float w2 = mix(hash21(vec2(i2 + 41.0 + fk * 5.0, seedRow + 3.0)), hash21(vec2(i2 + 42.0 + fk * 5.0, seedRow + 3.0)), s2 - i2) * 2.0 - 1.0;
  float t = clamp(a / max(tipA, 0.001), 0.0, 1.0);
  float env = smoothstep(0.0, 0.09, a) * (1.0 - smoothstep(0.84, 1.0, t));
  return (0.19 * w1 + 0.07 * w2) * jag * env;
}`;

/**
 * Five jagged splits radiating from the origin, each with a side fork, opening wide behind the tip.
 * `reach` is the tip radius, `open` the crack gap, `turn` the play rotation, `rim` the lifted soil lip.
 */
export const radialSplit = defineShape({
  name: 'radial-split',
  about: 'Jagged ground splits radiating out from a centre point, opening over time behind the tip.',
  params: { reach: 0.4, open: 0.7, jag: 1, rim: 0.5, turn: 0 },
  glsl: `${splitHelper}
vec4 shape(vec2 uv) {
  vec2 gp = uv;
  float dAll = 9.0;
  float seedRow = floor(fract(PLAY * 0.73 + SEED * 0.21) * 83.0);
  float open = clamp(p_open, 0.0, 1.5);
  float reach = clamp(p_reach, 0.001, 1.05) * 0.80;
  float jag = clamp(p_jag, 0.0, 2.0);
  if (open > 0.004) {
    for (int k = 0; k < 5; k++) {
      float fk = float(k);
      float ang = p_turn + fk * 1.25663706 + (hash21(vec2(fk + 2.0, seedRow)) - 0.5) * 0.72;
      vec2 u = vec2(cos(ang), sin(ang));
      vec2 v = vec2(-u.y, u.x);
      float a = dot(gp, u);
      float b = dot(gp, v);
      float tipA = reach * (0.84 + 0.12 * hash21(vec2(fk + 9.0, seedRow + 5.0)));
      float cy = crackCentre(a, fk, seedRow, jag, tipA);
      float t = clamp(a / max(tipA, 0.001), 0.0, 1.0);
      float tipTaper = pow(clamp((tipA - a) / 0.26, 0.0, 1.0), 0.72);
      float belly = mix(0.55, 1.0, smoothstep(0.0, 0.38, t)) * mix(1.0, 0.42, smoothstep(0.58, 1.0, t));
      float wseg = a * 7.0;
      float wi = floor(wseg);
      float wn = mix(hash21(vec2(wi + 23.0, seedRow + 7.0)), hash21(vec2(wi + 24.0, seedRow + 7.0)), wseg - wi);
      float halfW = 0.036 * open * tipTaper * belly * (0.68 + 0.60 * wn);
      float dMain = max(abs(b - cy) - halfW, max(-a, a - tipA));
      dAll = min(dAll, dMain);

      // Side fork starting partway out, opening once the tip has passed it.
      float aF = tipA * (0.42 + 0.16 * hash21(vec2(fk + 31.0, seedRow + 11.0)));
      float fOpen = clamp((tipA - aF) / 0.16, 0.0, 1.0);
      if (fOpen > 0.002) {
        float side = mod(fk + seedRow, 2.0) < 0.5 ? 1.0 : -1.0;
        float ang2 = ang + side * (0.62 + 0.30 * hash21(vec2(fk + 47.0, seedRow + 13.0)));
        vec2 dir2 = vec2(cos(ang2), sin(ang2));
        vec2 startPt = u * aF + v * crackCentre(aF, fk, seedRow, jag, tipA);
        float flen = 0.26 * reach * fOpen * (0.7 + 0.6 * hash21(vec2(fk + 53.0, seedRow + 17.0)));
        vec2 fe = startPt + dir2 * flen;
        vec2 pa = gp - startPt;
        vec2 ba = fe - startPt;
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
        float sd = length(pa - ba * h) - 0.020 * open * fOpen * (1.0 - 0.66 * h);
        dAll = min(dAll, sd);
      }
    }
  }

  float rimW = p_rim * 0.05 * open * (0.70 + 0.50 * vnoise(gp * 13.0 + 5.0));
  float dOuter = dAll - rimW;
  float inGap = fillw(dAll, 0.02);
  vec3 deep = mix(c0 * 0.22, INK, 0.62);
  vec3 lipBase = mix(c0 * 0.55, c2, 0.30 + 0.48 * vnoise(gp * 18.0 + 3.0));
  vec3 rgb = mix(lipBase, deep, inGap);
  return vec4(inked(rgb, dOuter * 1.2), fillw(dOuter, 0.09));
}`,
});
