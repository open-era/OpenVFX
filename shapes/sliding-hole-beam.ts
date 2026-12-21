import { defineShape } from '../core/define.ts';

// A fixed lamp at the foot of a square frame throws a fan of light through a
// hole in a rail plate. The hole sits in a raised slider that runs sideways
// along the plate, so the beam pivots about the lamp as it moves, while a bank
// of louver blades turns about its own fixed pins to follow the beam's tilt.
// Local coordinates run -1..1 across the layer.

export const slidingHoleOptics = defineShape({
  name: 'sliding-hole-optics', about: 'A lamp beam tilting through a sliding hole in a rail plate, the raised slider, a pivoting louver bank and their sparkles.',
  params: { count: 5, slide: 0.32, opening: 0.10, spread: 0.22, pivot: 1, glint: 0.7, phase: 0, calm: 0, pass: 0 },
  glsl: `float rbox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 over(vec4 dst, vec3 rgb, float a) {
  float outA = a + dst.a * (1.0 - a);
  vec3 outRgb = outA > 0.0001 ? (rgb * a + dst.rgb * dst.a * (1.0 - a)) / outA : rgb;
  return vec4(outRgb, outA);
}
float slatSd(vec2 p, float i, float span, float spacing, float hl, float ht, float rr, vec2 sa, vec2 sn) {
  float cx = -span + i * spacing;
  vec2 q = vec2(dot(p - vec2(cx, 0.42), sa), dot(p - vec2(cx, 0.42), sn));
  return rbox(q, vec2(hl, ht), rr);
}
vec2 slatQ(vec2 p, float i, float span, float spacing, vec2 sa, vec2 sn) {
  float cx = -span + i * spacing;
  return vec2(dot(p - vec2(cx, 0.42), sa), dot(p - vec2(cx, 0.42), sn));
}
float starD(vec2 q, float span) {
  return min(length(q * vec2(0.22, 1.25)), length(q * vec2(1.25, 0.35))) - span * 0.30;
}
vec4 shape(vec2 uv) {
  vec2 P = uv * 1.16;
  float cnt = floor(p_count + 0.5);
  float amp = mix(1.0, 0.22, clamp(p_calm, 0.0, 1.0));
  float cyc = 6.2831853 * U + p_phase;
  float hx = p_slide * amp * sin(cyc);
  float yS = -0.78;
  float yT = 0.02;
  vec2 S = vec2(0.0, yS);
  vec2 H = vec2(hx, yT);
  vec2 dv = H - S;
  float L = length(dv);
  vec2 axis = dv / L;
  vec2 nrm = vec2(-axis.y, axis.x);
  float phi = atan(hx, yT - yS);
  float yTop = 0.64;
  float qTop = (yTop - yT) / max(axis.y, 0.001);
  float op = max(p_opening, 0.01);
  vec4 outC = vec4(c0, 0.0);

  if (p_pass < 0.5) {
    // Beam: a narrow cone from the lamp that fans out past the hole and ends in a rounded tip.
    vec2 r = P - H;
    float along = dot(r, axis);
    float across = dot(r, nrm);
    float w;
    if (along < 0.0) {
      float t = clamp((along + L) / max(L, 0.001), 0.0, 1.0);
      w = mix(0.032, op, t);
    } else {
      w = op + p_spread * along;
    }
    float cap = 0.11;
    float aN = across / max(w, 0.0001);
    float tN = (along - (qTop - cap)) / cap;
    float dTop = tN > 0.0 ? (length(vec2(aN, tN)) - 1.0) * cap * 0.55 : -10.0;
    float d = max(max(abs(across) - w, -(along + L)), dTop);
    float ac = abs(across) / max(w, 0.02);
    float grain = 0.06 * sin(ac * 7.0 + p_phase * 3.0 + along * 9.0);
    vec3 col = mix(c1, c0, clamp(1.10 - ac * 0.78 + grain, 0.0, 1.0));
    float dh = length(P - H);
    float hot = 1.0 - smoothstep(0.0, op * 2.4, dh);
    float core = 1.0 - smoothstep(0.0, 0.42, ac);
    col = mix(col, c2, clamp(0.82 * core + 0.48 * hot, 0.0, 1.0));
    float a = max(fillw(d, 0.35), EDGE * 0.5 * halo(max(d, 0.0), 0.095));
    outC = vec4(col, clamp(a, 0.0, 1.0));
    float dS = length(P - S) - 0.048;
    float aS = max(fillw(dS, 0.06), EDGE * 0.85 * halo(max(dS, 0.0), 0.14));
    vec3 colS = mix(c0, c2, 0.85);
    outC = over(outC, colS, clamp(aS, 0.0, 1.0));
  } else if (p_pass < 1.5) {
    // Aperture: a fixed rail plate with the moving hole cut out, the raised slider around it, and the rim.
    float dBar = rbox(P - vec2(0.0, yT), vec2(0.94, 0.17), 0.03);
    float dHole = length(P - H) - op;
    float dPlate = max(dBar, -dHole);
    vec3 colF = c0;
    float dTrim = min(abs(P.y - (yT + 0.125)), abs(P.y - (yT - 0.125))) - 0.013;
    dTrim = max(dTrim, max(abs(P.x) - 0.90, dPlate));
    if (dTrim < 0.0) colF = mix(colF, c2, 0.82);
    float dBolt = min(length(P - vec2(-0.885, yT + 0.075)), length(P - vec2(-0.885, yT - 0.075)));
    dBolt = min(dBolt, min(length(P - vec2(0.885, yT + 0.075)), length(P - vec2(0.885, yT - 0.075))));
    colF = mix(colF, c2, 0.9 * (1.0 - smoothstep(0.016, 0.024, dBolt)));
    outC = over(outC, colF, fillw(dPlate, 0.35));
    float cw = op + 0.115;
    float ch = 0.222;
    float dCar = rbox(P - H, vec2(cw, ch), 0.045);
    float dShell = max(dCar, -dHole);
    vec3 colS = mix(c0, c1, 0.80);
    colS = mix(colS, c1, 0.55 * (1.0 - smoothstep(0.0, ch, abs(P.y - yT))));
    float grip = abs(abs(P.x - H.x) - cw + 0.032);
    colS = mix(colS, c2, 0.55 * (1.0 - smoothstep(0.0, 0.02, grip)));
    outC = over(outC, colS, fillw(dShell, 0.30));
    float rimW = 0.014 + 0.07 * op;
    float dRim = max(dHole - rimW, -dHole);
    dRim = max(dRim, dCar);
    vec3 colR = mix(c2, c0, 0.22);
    outC = over(outC, colR, fillw(dRim, 0.08));
  } else if (p_pass < 2.5) {
    // Louvers: a fixed axle, broad blades turning about their own centres, and fixed pivot pins.
    float y0 = 0.42;
    vec2 sAxis = vec2(sin(p_pivot * phi), cos(p_pivot * phi));
    vec2 sNrm = vec2(-sAxis.y, sAxis.x);
    float span = 0.72;
    float spacing = (2.0 * span) / max(cnt - 1.0, 1.0);
    float hl = clamp(spacing * 0.60, 0.14, 0.30);
    float ht = clamp(spacing * 0.16, 0.038, 0.075);
    float rr = ht * 0.55;
    float dAx = rbox(P - vec2(0.0, y0), vec2(span + 0.03, 0.025), 0.012);
    vec3 colA = mix(c1, c2, 1.0 - smoothstep(0.0, 0.022, abs(P.y - y0)));
    outC = over(outC, colA, fillw(dAx, 0.12));
    float ci = clamp(floor((P.x + span) / max(spacing, 0.001) + 0.5), 0.0, cnt - 1.0);
    float i0 = max(ci - 1.0, 0.0);
    float i1 = ci;
    float i2 = min(ci + 1.0, cnt - 1.0);
    float d0 = slatSd(P, i0, span, spacing, hl, ht, rr, sAxis, sNrm);
    float d1 = slatSd(P, i1, span, spacing, hl, ht, rr, sAxis, sNrm);
    float d2 = slatSd(P, i2, span, spacing, hl, ht, rr, sAxis, sNrm);
    float best = d0;
    float bi = i0;
    if (d1 < best) { best = d1; bi = i1; }
    if (d2 < best) { best = d2; bi = i2; }
    vec2 bq = slatQ(P, bi, span, spacing, sAxis, sNrm);
    float side = clamp(bq.y / ht * 0.5 + 0.5, 0.0, 1.0);
    vec3 colSl = mix(c1, c0, side);
    float edge = 1.0 - smoothstep(0.0, ht * 0.55, abs(bq.y - ht * 0.55));
    colSl = mix(colSl, c2, 0.82 * edge);
    float groove = 1.0 - smoothstep(0.0, ht * 0.35, abs(bq.x * 0.55 - bq.y * 0.2 + ht * 0.35));
    colSl = mix(colSl, c1, 0.22 * groove);
    outC = over(outC, colSl, fillw(best, 0.25));
    float pcx = -span + ci * spacing;
    float dp = length(P - vec2(pcx, y0));
    float dPin = dp - ht * 0.95;
    vec3 colPin = mix(c2, c0, smoothstep(0.0, ht * 0.95, dp));
    colPin = mix(colPin, c1, 0.3 * (1.0 - smoothstep(0.0, ht * 0.38, dp)));
    outC = over(outC, colPin, fillw(dPin, 0.10));
  } else {
    // Glints: pulsing four-point sparkles at the slider ends, the lamp and the axle ends.
    float calm = clamp(p_calm, 0.0, 1.0);
    float cw = op + 0.115;
    float w1 = 6.2831853 * U * 2.0 + p_phase * 1.7;
    float p0 = mix(0.55 + 0.45 * sin(w1), 0.62, calm);
    float p1 = mix(0.55 + 0.45 * sin(w1 + 1.93), 0.62, calm);
    float p2 = mix(0.55 + 0.45 * sin(w1 + 3.86), 0.62, calm);
    float p3 = mix(0.55 + 0.45 * sin(w1 + 5.79), 0.62, calm);
    float p4 = mix(0.55 + 0.45 * sin(w1 + 7.72), 0.62, calm);
    float gm = 0.45 + 0.55 * clamp(p_glint, 0.0, 1.0);
    float s0 = (0.048 + 0.044 * p0) * gm;
    float s1 = (0.048 + 0.044 * p1) * gm;
    float s2 = (0.048 + 0.044 * p2) * gm;
    float s3 = (0.048 + 0.044 * p3) * gm;
    float s4 = (0.048 + 0.044 * p4) * gm;
    float g0 = starD(P - vec2(hx - cw, yT), s0);
    float g1 = starD(P - vec2(hx + cw, yT), s1);
    float g2 = starD(P - vec2(0.0, yS + 0.062), s2);
    float g3 = starD(P - vec2(-0.75, 0.42), s3);
    float g4 = starD(P - vec2(0.75, 0.42), s4);
    float gd = g0;
    float gs = s0;
    if (g1 < gd) { gd = g1; gs = s1; }
    if (g2 < gd) { gd = g2; gs = s2; }
    if (g3 < gd) { gd = g3; gs = s3; }
    if (g4 < gd) { gd = g4; gs = s4; }
    float k = clamp(-gd / max(gs, 0.001), 0.0, 1.0);
    vec3 colG = mix(c1, c0, smoothstep(0.0, 0.55, k));
    colG = mix(colG, c2, 0.35);
    float aG = max(fillw(gd, 0.08), EDGE * 0.55 * halo(max(gd, 0.0), gs * 1.5));
    aG *= clamp(0.45 + 0.55 * clamp(p_glint, 0.0, 1.0), 0.0, 1.0);
    outC = vec4(colG, clamp(aG, 0.0, 1.0));
  }
  return outC;
}`,
});
