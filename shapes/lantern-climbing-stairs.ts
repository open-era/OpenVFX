import { defineShape } from '../core/index.ts';

// One shape draws the whole climbing lamp: the flight of oblique slabs, the halo, the lantern and the loose embers.
// layer picks which part; every part shares the lantern path and its cyclic phase so they stay in step.
export const lanternClimb = defineShape({
  name: 'lantern-climb',
  about: 'A climbing flight of stone slabs with a lantern, its halo and rising embers travelling up the treads.',
  params: {
    layer: 0, steps: 6, run: 0.6, rise: 0.46, tread: 1.04, thick: 0.26, depth: 0.24, glow: 0.74,
    lantern: 0.26, linger: 0.55, flicker: 0.16, phase: 0, calm: 0, power: 1, nominal: 3.7, onlyStep: -1,
  },
  glsl: `float boxSd(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
}
// Signed distance to an oblique-projected slab: front face, top face and right face in one convex hexagon.
float slabSd(vec2 q, float hw, float th, vec2 dv) {
  float L = max(length(dv), 0.0001);
  vec2 nBG = vec2(dv.y, -dv.x) / L;
  vec2 nED = vec2(-dv.y, dv.x) / L;
  float d = max(q.x - (hw + dv.x), -hw - q.x);
  d = max(d, max(-th - q.y, q.y - dv.y));
  d = max(d, dot(q - vec2(hw, -th), nBG));
  d = max(d, dot(q - vec2(-hw + dv.x, dv.y), nED));
  return d;
}
// 1 front, 2 top, 3 right.
float slabFace(vec2 q, float hw, float th, vec2 dv) {
  if (abs(q.x) <= hw && q.y <= 0.0 && q.y >= -th) return 1.0;
  float sT = q.y / max(dv.y, 0.0001);
  float wT = (q.x + hw - sT * dv.x) / max(2.0 * hw, 0.0001);
  if (sT >= 0.0 && sT <= 1.0 && wT >= 0.0 && wT <= 1.0) return 2.0;
  float sR = (q.x - hw) / max(dv.x, 0.0001);
  float vR = (sR * dv.y - q.y) / max(th, 0.0001);
  if (sR >= 0.0 && sR <= 1.0 && vR >= 0.0 && vR <= 1.0) return 3.0;
  return 0.0;
}
vec4 shape(vec2 uv) {
  float nom = max(p_nominal, 0.5);
  float N = max(2.0, floor(p_steps + 0.5));
  float run = p_run;
  float rise = max(p_rise, 0.05);
  float hw = 0.5 * p_tread;
  float th = max(p_thick, 0.02);
  vec2 dv = vec2(max(p_depth, 0.02), max(p_depth, 0.02) * 0.82);
  float glow = max(p_glow, 0.05);
  float lampSize = max(p_lantern, 0.04);
  float linger = max(p_linger, 0.08);
  // Keep the whole flight, halo and loose sparks inside the quad at every parameter value.
  float xStairs = 0.5 * (N - 1.0) * run + hw + dv.x;
  float xLamp = 0.5 * (N - 1.0) * run + dv.x * 0.5 + max(glow * 0.95, 0.62) + 0.10;
  float yTopStairs = 0.5 * (N - 1.0) * rise + dv.y;
  float yBotStairs = 0.5 * (N - 1.0) * rise + th;
  float yTopLamp = 0.5 * (N - 1.0) * rise + dv.y * 0.5 + 1.05 * lampSize
    + max(glow * 0.95, max(1.51 * lampSize, 0.88));
  float yBotLamp = 0.5 * (N - 1.0) * rise + th
    + max(0.0, glow * 0.95 - dv.y * 0.5 - 1.05 * lampSize) + 0.05;
  float reach = max(max(xStairs, xLamp), max(max(yTopStairs, yTopLamp), max(yBotStairs, yBotLamp)));
  float fit = min(1.0, (nom * 0.94) / max(reach, 0.1));
  vec2 P = uv * nom * fit;
  float isFlat = EDGE <= 0.2 ? 1.0 : 0.0;
  float M = 0.35;
  float span = (N - 1.0) + 2.0 * M;
  float u2 = fract(U + p_phase);
  float sClimb = -M + u2 * span;
  float envClimb = smoothstep(0.0, 0.09, u2) * (1.0 - smoothstep(0.91, 1.0, u2));
  float sCalm = floor((N - 1.0) * 0.5) + 0.16 * sin(U * 6.2831853);
  float s = mix(sClimb, sCalm, p_calm);
  float env = mix(envClimb, 1.0, p_calm);
  float fl = 1.0 + p_flicker * (1.0 - 0.72 * p_calm) * (
    0.55 * sin(U * 6.2831853 * 9.0 + PLAY * 21.0) +
    0.30 * sin(U * 6.2831853 * 15.0 - PLAY * 13.0) +
    0.15 * sin(U * 6.2831853 * 23.0 + PLAY * 7.0));
  fl = max(0.35, fl);
  float power = max(p_power, 0.1);
  float kf = floor(s);
  float fr = s - kf;
  float lift = smoothstep(0.5, 0.96, fr);
  float cx = (s - 0.5 * (N - 1.0)) * run;
  float baseY = (kf - 0.5 * (N - 1.0)) * rise + lift * rise;
  vec2 lamp = vec2(cx + dv.x * 0.5, baseY + dv.y * 0.5 + lampSize * 1.05);

  if (p_layer < 0.5) {
    float yMid = 0.5 * (N - 1.0) * rise;
    float k0 = clamp(floor((P.y + yMid) / rise + 0.5), 0.0, N - 1.0);
    float bestD = 100.0;
    float bestK = 0.0;
    float bestF = 1.0;
    vec2 bestQ = vec2(0.0);
    for (int j = 0; j < 3; j++) {
      float k = k0 + float(j - 1);
      float matchOnly = p_onlyStep < -0.5 ? 1.0 : step(abs(k - p_onlyStep), 0.25);
      float valid = (k >= -0.25 && k <= N - 0.75) ? matchOnly : 0.0;
      float kk = clamp(k, 0.0, N - 1.0);
      vec2 q = P - vec2((kk - 0.5 * (N - 1.0)) * run, (kk - 0.5 * (N - 1.0)) * rise);
      float d = valid > 0.5 ? slabSd(q, hw, th, dv) : 100.0;
      if (d < bestD) {
        bestD = d;
        bestK = kk;
        bestQ = q;
        bestF = slabFace(q, hw, th, dv);
      }
    }
    float ds = s - bestK;
    ds = ds - span * floor(ds / span + 0.5);
    float lit = ds >= 0.0 ? exp(-ds / linger) : exp(ds / 0.30);
    float glowLit = pow(max(lit, 0.0), 0.62);
    float nearL = exp(-pow(length(P - lamp) / max(0.05, glow * 0.9 * fit), 2.0));
    float heat = clamp((glowLit * 0.95 + nearL * 0.45) * fl * env * power, 0.0, 1.5);
    vec3 stoneTop = mix(c1, c0, 0.80);
    vec3 stoneFront = mix(c1, c0, 0.10) * 0.62;
    vec3 stoneSide = mix(c1, c0, 0.38) * 0.80;
    float fj = fract((P.x / max(fit, 0.01) + 0.19) / 0.38);
    float joint = (1.0 - smoothstep(0.0, 0.075, min(fj, 1.0 - fj) * 0.38));
    float lip = smoothstep(th * 0.22, 0.0, -bestQ.y) * (bestQ.y <= 0.01 ? 1.0 : 0.0);
    vec3 litTint = mix(c0, c2, 0.55);
    vec3 topCol = stoneTop * (1.0 - 0.16 * joint) + litTint * (0.90 * heat);
    vec3 frontCol = stoneFront * (1.0 - 0.28 * joint) + litTint * (0.55 * heat) * (0.55 + 0.45 * lip);
    frontCol = mix(frontCol, mix(c0, c2, 0.4), 0.34 * lip * (1.0 + 0.5 * heat));
    vec3 sideCol = stoneSide * (1.0 - 0.22 * joint) + litTint * (0.72 * heat);
    vec3 col = bestF == 1.0 ? frontCol : (bestF == 2.0 ? topCol : sideCol);
    col = inked(col, bestD / (nom * fit) * 2.6);
    return vec4(col, fillw(bestD, 0.14));
  }
  if (p_layer < 1.5) {
    vec2 dq = P - lamp;
    float r = length(dq);
    float R = glow * (0.92 + 0.18 * (fl - 1.0));
    if (EDGE > 0.2) {
      float rn = r / max(0.02, R * (0.45 + 0.55 * env));
      float a = pow(clamp(1.0 - rn, 0.0, 1.0), 2.0) * env * (0.55 + 0.35 * fl) * power * 0.95;
      vec3 col = mix(mix(c1, c2, smoothstep(0.0, 0.35, rn)), c0, smoothstep(0.30, 0.95, rn));
      return vec4(col, clamp(a, 0.0, 1.0));
    }
    float Rf = R * 0.80 * env;
    vec2 qn = dq / max(Rf, 0.001);
    float ang = atan(qn.y, qn.x);
    float rad = 0.70 + 0.30 * pow(abs(cos(ang * 2.0)), 2.0);
    float dStar = (length(qn) - rad) * Rf;
    float dIn = r - Rf * 0.30;
    float guard = step(0.004, Rf);
    float cov = fillw(dStar, 0.05) * guard;
    vec3 col = mix(c0, c2, (1.0 - smoothstep(0.35, 0.90, length(qn))));
    col = mix(col, c1, fillw(dIn, 0.04) * guard);
    return vec4(col, cov);
  }
  if (p_layer < 2.5) {
    float ls = lampSize * env;
    vec2 q = (P - lamp) / max(ls, 0.0001);
    float body = boxSd(q, vec2(0.46, 0.62));
    float inner = boxSd(q, vec2(0.35, 0.50));
    float roofW = mix(0.60, 0.15, clamp((q.y - 0.62) / 0.46, 0.0, 1.0));
    float roof = max(abs(q.x) - roofW, max(0.62 - q.y, q.y - 1.10));
    float foot = boxSd(q - vec2(0.0, -0.73), vec2(0.54, 0.13));
    float ring = abs(length(q - vec2(0.0, 1.30)) - 0.15) - 0.055;
    float dAll = min(min(body, roof), min(foot, ring));
    float flameS = length((q - vec2(0.0, -0.06)) * vec2(1.55, 0.80)) + 0.16 * (q.y + 0.06)
      - 0.30 * (0.82 + 0.36 * (fl - 1.0));
    vec3 glassCol = mix(c1, c2, 0.62 + 0.18 * clamp((fl - 1.0) * 2.0, -0.5, 0.5));
    glassCol = mix(glassCol, c2, fillw(flameS * ls, 0.04));
    float frameBody = max(body, -inner);
    float dMetal = min(min(frameBody, roof), min(foot, ring));
    vec3 metal = mix(c1, c0, 0.30 + 0.45 * clamp(0.5 + q.x, 0.0, 1.0));
    metal = mix(metal, c2, 0.18 * smoothstep(0.9, 1.1, q.y));
    float mCov = fillw(dMetal * ls, 0.05);
    vec3 col = mix(glassCol, metal, mCov);
    col = inked(col, dAll * ls / (nom * fit) * 4.0);
    float guard = step(0.004, ls);
    float cov = fillw(dAll * ls, 0.10) * guard;
    return vec4(col, cov * (isFlat > 0.5 ? 1.0 : env));
  }
  float acc = 0.0;
  vec3 accC = c0;
  for (int j = 0; j < 3; j++) {
    float jf = float(j);
    float h = hash21(vec2(jf + 1.3, PLAY * 7.1 + 0.7));
    float cyc = 4.0 + floor(h * 4.0);
    float age = fract(U * cyc + h * 3.0);
    vec2 pos = lamp + fit * vec2((h - 0.5) * 0.62 + 0.14 * sin(U * 6.2831853 * cyc + h * 25.0),
                                 0.06 + age * (0.55 + 0.30 * h));
    float fade = sin(age * 3.14159);
    float rad = fit * (0.045 + 0.035 * h) * fade * (isFlat > 0.5 ? env : 1.0);
    float d = length(P - pos) - rad;
    float cov = fillw(d, 0.025) * step(0.002, rad);
    float a = cov * (isFlat > 0.5 ? 1.0 : env * (0.45 + 0.55 * fade) * (0.75 + 0.25 * fl));
    vec3 sc = mix(c0, c2, 0.45 * age);
    if (a > acc) { acc = a; accC = sc; }
  }
  vec2 cs = vec2(0.34, 0.32) * fit;
  vec2 cid = floor(P / cs);
  float h1 = hash21(cid + vec2(PLAY * 11.3, 2.7));
  float h2 = hash21(cid * 1.37 + vec2(3.1, PLAY * 5.9));
  float cycM = 1.0 + floor(h2 * 2.0);
  float my = fract(0.15 + 0.5 * h1 + U * cycM);
  float mx = 0.25 + 0.5 * h2 + 0.05 * sin(U * 6.2831853 * cycM + h1 * 20.0);
  vec2 mp = (cid + vec2(mx, my)) * cs;
  float xHalf = 0.5 * (N - 1.0) * run + hw + dv.x;
  float yHalf = 0.5 * (N - 1.0) * rise + th + dv.y;
  float mask = step(abs(mp.x), (xHalf + 0.05) * fit) * step(abs(mp.y + 0.1 * fit), (yHalf + 0.05) * fit);
  float nearL = exp(-pow(length(mp - lamp) / max(0.08, glow * 1.5 * fit), 2.0));
  float show = clamp(0.10 + 0.90 * nearL, 0.0, 1.0) * env * mask;
  float mrad = fit * (0.030 + 0.026 * h1) * (isFlat > 0.5 ? show : 1.0);
  float md = length(P - mp) - mrad;
  float mcov = fillw(md, 0.02) * step(0.001, mrad);
  float ma = mcov * (isFlat > 0.5 ? 1.0 : show);
  vec3 mcol = mix(c0, c1, clamp(length(mp - lamp) / max(0.1 * fit, glow * fit), 0.0, 1.0));
  if (ma > acc) { acc = ma; accC = mcol; }
  return vec4(accC, acc);
}`,
});
