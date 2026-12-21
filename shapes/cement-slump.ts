import { defineShape } from '../core/define.ts';

// Shapes for wet cement slumping after unmolding: the block itself drawn in three-quarter view from three
// shaded faces that sag, round off and spread in 3D, and the wet pool it spreads into on the ground.

const SMAX = `
float cementSmax(float a, float b, float k) {
  k = max(k, 0.0008);
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(b, a, h) + k * h * (1.0 - h);
}
`;

const BODY = `
float cementW(float v, float Wb, float Wt, float sag) {
  return mix(Wb, Wt, smoothstep(0.0, 0.9, v)) + 0.07 * Wb * sag * sin(3.14159 * clamp(v, 0.0, 1.0));
}
float cementD(float v, float Db, float Dt, float sag) {
  return mix(Db, Dt, smoothstep(0.0, 0.9, v)) + 0.05 * Db * sag * sin(3.14159 * clamp(v, 0.0, 1.0));
}
float cementXoff(float v, float lean, float sag) {
  return lean * 0.10 * sag * v * v;
}
`;

export const slumpBlock = defineShape({
  name: 'wet-cement-block',
  about: 'A freshly unmolded block of wet cement seen three-quarter on, drawn from three shaded faces: c0 on the lit front, c1 on the shaded right side, c2 the wet top with gloss highlights.',
  params: { sag: 0, spread: 0, tall: 1, gloss: 0.72, lean: 0, phase: 0 },
  glsl: `
${SMAX}
${BODY}
vec4 shape(vec2 uv) {
  float s = clamp(p_sag, 0.0, 1.0);
  float sp = clamp(p_spread, 0.0, 2.0);
  float gloss = clamp(p_gloss, 0.0, 1.0);
  float ph = p_phase;
  float gy = -0.52;
  float H = max(0.74 * p_tall * (1.0 - 0.58 * s), 0.08);
  float Wb = 0.345 * (1.0 + 0.40 * sp + 0.10 * s);
  float Wt = 0.345 * (1.0 + 0.12 * sp - 0.24 * s);
  float Db = 0.22 * (1.0 + 0.36 * sp + 0.08 * s);
  float Dt = 0.22 * (1.0 + 0.10 * sp - 0.22 * s);
  float droop = 0.22 * s * H;
  float cr = 0.014 + 0.14 * s * min(Wb, H);

  // ---- Front face (Z = 0): X = x, Y = gy + H * v.
  float vf = clamp((uv.y - gy) / H, -0.25, 1.45);
  float vfc = clamp(vf, 0.0, 1.0);
  float xf = uv.x - cementXoff(vfc, p_lean, s);
  float Wf = cementW(vfc, Wb, Wt, s);
  float xtf = clamp(xf / max(Wt, 0.02), -1.6, 1.6);
  float yTopF = gy + H - droop * 0.5 * xtf * xtf;
  float dFSide = abs(xf) - Wf;
  float dFTop = uv.y - yTopF;
  float dFBot = gy - uv.y;
  float dFront = cementSmax(cementSmax(dFSide, dFTop, cr), dFBot, 0.025);

  // ---- Right side face (X = W(v)): x = Xoff + Wv + Dv * w, y = gy + H*v + 0.62*Dv*w - droop*v^2*(0.5 + 0.5*w).
  float vR = clamp((uv.y - gy) / H, 0.0, 1.0);
  float wR = (uv.x - cementXoff(vR, p_lean, s) - cementW(vR, Wb, Wt, s)) / max(cementD(vR, Db, Dt, s), 0.02);
  float wcR = clamp(wR, 0.0, 1.0);
  float vR1 = clamp((uv.y - gy - 1.5 * cementD(vR, Db, Dt, s) * wcR + droop * vR * vR * (0.5 + 0.5 * wcR)) / H, 0.0, 1.0);
  float wR1 = (uv.x - cementXoff(vR1, p_lean, s) - cementW(vR1, Wb, Wt, s)) / max(cementD(vR1, Db, Dt, s), 0.02);
  float wc1 = clamp(wR1, 0.0, 1.0);
  float DvR = cementD(vR1, Db, Dt, s);
  float xFrontR = cementXoff(vR1, p_lean, s) + cementW(vR1, Wb, Wt, s);
  float dRLeft = xFrontR - uv.x;
  float dRRight = uv.x - (xFrontR + DvR);
  float yTopR = gy + H + 1.5 * DvR * wc1 - droop * (0.5 + 0.5 * wc1);
  float yBotR = gy + 1.5 * cementD(0.0, Db, Dt, s) * wc1;
  float dRTop = uv.y - yTopR;
  float dBotR = yBotR - uv.y;
  float dRight = cementSmax(cementSmax(dRLeft, dRRight, cr), cementSmax(dRTop, dBotR, cr), 0.02);

  // ---- Top face (Y = H): x = Xoff + X + Dt * w, y = gy + H + 0.62*Dt*w - droop*(0.5*(X/Wt)^2 + 0.5*w).
  float xoff1 = cementXoff(1.0, p_lean, s);
  float yDen = max(1.5 * Dt - 0.5 * droop, 0.01);
  float wT = (uv.y - gy - H) / yDen;
  float xT = uv.x - xoff1 - Dt * wT;
  float txt = clamp(xT / max(Wt, 0.02), -1.6, 1.6);
  float wT2 = (uv.y - gy - H + droop * 0.5 * txt * txt) / yDen;
  float xT2 = uv.x - xoff1 - Dt * wT2;
  float txt2 = clamp(xT2 / max(Wt, 0.02), -1.6, 1.6);
  float dTSide = abs(xT2) - Wt;
  float dTFront = (gy + H - droop * 0.5 * txt2 * txt2) - uv.y;
  float dTBack = uv.y - (gy + H + 1.5 * Dt - droop * (0.5 * txt2 * txt2 + 0.5));
  float dTop = cementSmax(cementSmax(dTSide, dTFront, cr), dTBack, cr);

  // ---- Concrete grain and wet sheen.
  float gr = vnoise(vec2(uv.x * 15.0 + ph * 9.0, uv.y * 15.0 - ph * 7.0));
  float spk = hash21(floor(vec2(uv.x * 44.0, uv.y * 44.0) + ph * 13.0));
  float grain = (gr - 0.5) * 0.17 + (step(0.88, spk) - 0.06) * 0.22;

  // Front face: lit from the upper left, wet streaks catching the light.
  float litF = clamp(0.66 - 0.40 * (xf / max(Wb, 0.05)) - 0.14 * vfc, 0.0, 1.0);
  vec3 colF = mix(c1, c0, clamp(0.22 + 0.78 * litF, 0.0, 1.0));
  float wetF = fbm(vec2(xf * 5.5 + ph * 5.0, uv.y * 4.2 - ph * 3.0));
  colF = mix(colF, c2, gloss * smoothstep(0.5, 0.8, wetF) * 0.6);
  colF *= (1.0 + grain * 0.8) * (1.0 - 0.28 * smoothstep(-0.05, -0.005, dFSide));
  colF = mix(colF, c1, 0.35 * smoothstep(-0.06, 0.0, dFBot) * s);

  // Right side face: mostly shade.
  vec3 colR = c1 * (0.58 + 0.24 * (1.0 - wc1));
  colR = mix(colR, c0, 0.16 * (1.0 - vR1));
  colR *= (1.0 + grain * 0.7);

  // Top face: brightest, wet and glossy.
  float wetT = fbm(vec2(xT2 * 5.0 + ph * 4.0, wT2 * 4.0 - ph * 2.0));
  vec3 colT = mix(c0, c2, 0.42 + 0.38 * gloss);
  colT = mix(colT, c2, gloss * smoothstep(0.42, 0.72, wetT) * 0.7);
  float sheen = pow(clamp(1.0 - abs(xT2 / max(Wt, 0.05) - 0.3) * 1.7 - (wT2 - 0.4) * (wT2 - 0.4) * 1.4, 0.0, 1.0), 3.0);
  colT = mix(colT, c2, gloss * sheen * 0.85);
  colT *= (1.0 + grain * 0.65);
  colT = mix(colT, c2, 0.3 * smoothstep(-0.05, 0.0, dTFront));

  float aF = fillw(dFront, 0.4);
  float aR = fillw(dRight, 0.4);
  float aT = fillw(dTop, 0.4);
  vec3 col = mix(colF, colR, aR);
  col = mix(col, colT, aT);
  float cov = max(max(aF, aR), aT);
  float dAll = min(dFront, min(dRight, dTop));
  return vec4(inked(col, dAll), cov);
}`,
});

export const cementSpread = defineShape({
  name: 'wet-cement-spread',
  about: 'The wet cement spreading on the ground: a squarish footprint rounding out into a glossy puddle, lit from the upper left, with a bright wet rim.',
  params: { grow: 0.3, gloss: 0.72, phase: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  float gloss = clamp(p_gloss, 0.0, 1.0);
  float ph = p_phase * 6.2831853;
  float ang = atan(uv.y, uv.x);
  float n = mix(4.2, 2.15, g);
  float rr = pow(pow(abs(uv.x), n) + pow(abs(uv.y), n), 1.0 / n);
  float wob = 0.07 * (vnoise(vec2(ang * 2.2 + ph, 0.7 + g * 2.6)) - 0.5)
    + 0.05 * (vnoise(vec2(ang * 5.1 - ph * 1.7, 2.3 + g * 2.2)) - 0.5) * g;
  float d = rr - (0.86 + wob * g);

  float lit = clamp(0.58 - 0.38 * uv.x - 0.22 * uv.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.82 * lit, 0.0, 1.0));
  float wet = fbm(vec2(uv.x * 4.5 + ph * 0.3, uv.y * 4.5 - ph * 0.2));
  col = mix(col, c2, gloss * smoothstep(0.48, 0.8, wet) * 0.62);
  float pulse = 0.5 + 0.5 * sin(rr * 15.0 - g * 8.0 + ph);
  col = mix(col, c2, 0.14 * pulse * smoothstep(0.1, 0.7, g));
  // Inner tone and bright wet meniscus along the spreading edge.
  col *= 0.88 + 0.16 * smoothstep(0.0, 0.75, -d);
  col = mix(col, c2, (0.28 + 0.3 * gloss) * smoothstep(-0.13, -0.015, d) * (0.35 + 0.65 * g));
  col = mix(col, c1, 0.55 * smoothstep(-0.03, 0.0, d));
  return vec4(inked(col, d), fillw(d, 0.7));
}`,
});
