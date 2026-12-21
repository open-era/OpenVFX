// Shapes for a rank of young stick-insect nymphs standing upright like short twigs, and the contact shadows under
// their feet. Both shapes are drawn relative to their quad's half-size (`SIZE`), so the card can shrink toward its
// ground centre on stop without clipping, and the same figure reads in the 2D projection and in the 3D scene.
import { defineShape } from '../core/define.ts';

export const stickNymphRow = defineShape({
  name: 'stick-nymph-row',
  about: 'A rank of upright twig-shaped stick insect nymphs standing in a row on the ground line at the quad centre. count, spacing and height place the nymphs, sway and waves bend them in a passing wave.',
  params: {
    count: 5, spacing: 0.4, height: 0.65, sway: 0.14, waves: 1, phase: 0, jitter: 0.5, salt: 0, twitch: 1,
  },
  thin: '',
  glsl: `
float snSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float snEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float snCov(float dUv, float share) {
  return fillw(dUv, share);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float UU = max(SIZE.y, 0.05);
  float C = max(1.0, floor(p_count + 0.5));
  float W = max(1.0, floor(p_waves + 0.5));
  float H = max(0.05, p_height * UU);
  float sp = max(0.01, p_spacing * UU);
  float swe = max(0.0, p_sway);
  float jit = clamp(p_jitter, 0.0, 1.0);
  vec3 outCol = vec3(0.0);
  float outA = 0.0;
  float bestD = 1e3;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < C) {
      float s1 = hash21(vec2(fi * 1.7 + 1.3 + p_salt * 9.0, p_salt * 17.0 + 2.1));
      float s2 = hash21(vec2(fi * 2.3 + 5.2 + p_salt * 9.0, p_salt * 11.0 + 4.7));
      float s3 = hash21(vec2(fi * 3.1 + 9.4 + p_salt * 9.0, p_salt * 7.0 + 8.3));
      float colT = (C > 1.5) ? (fi / (C - 1.0) - 0.5) : 0.0;
      float phase = 6.2831853 * (W * U - colT * 1.15 - p_phase) + (s2 - 0.5) * jit * 1.7;
      float wave = 0.84 * sin(phase) + 0.16 * sin(2.0 * phase + s3 * 6.2831853);
      float theta = swe * wave + swe * 0.16 * (s3 - 0.5);
      float lift = 1.0 + 0.06 * (swe / 0.24) * cos(phase);
      float h = H * (1.0 + 0.16 * jit * (s1 - 0.5) * 2.0) * lift;
      if (h > 0.004) {
        float x0 = (fi - (C - 1.0) * 0.5) * sp;
        vec2 rel = w - vec2(x0, 0.0);
        float ct = cos(theta), st = sin(theta);
        vec2 q = vec2(ct * rel.x + st * rel.y, -st * rel.x + ct * rel.y);
        float bq = max(q.y / max(h, 0.05), 0.0);
        q.x -= 0.20 * theta * h * bq * bq;
        vec2 v = q / max(h, 0.05);

        // Long twig body: tail, abdomen, thorax and neck, with swollen twig nodes.
        vec2 b0 = vec2(0.012, 0.050), b1 = vec2(0.034, 0.235), b2 = vec2(0.004, 0.465), b3 = vec2(0.024, 0.685), b4 = vec2(0.010, 0.835);
        float dAb = snSeg(v, b0, b1, 0.036, 0.050);
        dAb = min(dAb, snSeg(v, b1, b2, 0.050, 0.048));
        dAb = min(dAb, snSeg(v, b2, b3, 0.048, 0.058));
        dAb = min(dAb, snSeg(v, b3, b4, 0.058, 0.040));
        float dNode = min(snEll(v, b1, vec2(0.060, 0.052)), min(snEll(v, b2, vec2(0.058, 0.050)), snEll(v, b3, vec2(0.068, 0.058))));
        // Small twig spurs on the thorax and abdomen and two tail claspers.
        float dSpur = min(snSeg(v, vec2(0.046, 0.730), vec2(0.082, 0.800), 0.013, 0.003),
          min(snSeg(v, vec2(-0.022, 0.505), vec2(-0.056, 0.568), 0.011, 0.003),
            snSeg(v, vec2(0.010, 0.240), vec2(0.044, 0.178), 0.010, 0.003)));
        float dClasp = min(snSeg(v, b0, vec2(0.038, 0.018), 0.011, 0.003), snSeg(v, b0, vec2(-0.016, 0.026), 0.010, 0.003));
        float dBody = min(min(dAb, dNode), min(dSpur, dClasp));

        // Rounded head with a small jaw bump and two eyes.
        float dHead = min(snEll(v, vec2(0.016, 0.900), vec2(0.070, 0.078)), snEll(v, vec2(0.078, 0.872), vec2(0.034, 0.034)));
        float dEye = min(snEll(v, vec2(0.050, 0.916), vec2(0.016, 0.016)), snEll(v, vec2(0.002, 0.924), vec2(0.013, 0.013)));

        // Two long antennae that twitch in the breeze, with the row's columns slightly out of step.
        float tw = sin(6.2831853 * (2.0 * U + colT * 1.6) + s2 * 6.2831853) * 0.040 * p_twitch;
        vec2 a0 = vec2(0.020, 0.952), a1 = vec2(0.060 + tw * 0.3, 1.090), a2 = vec2(0.102 + tw * 0.7, 1.215), a3 = vec2(0.148 + tw, 1.330);
        vec2 e0 = vec2(0.006, 0.952), e1 = vec2(-0.032 + tw * 0.3, 1.075), e2 = vec2(-0.072 + tw * 0.6, 1.190), e3 = vec2(-0.108 + tw * 0.9, 1.295);
        float dAnt = min(min(snSeg(v, a0, a1, 0.014, 0.011), snSeg(v, a1, a2, 0.011, 0.007)), snSeg(v, a2, a3, 0.007, 0.0025));
        dAnt = min(dAnt, min(min(snSeg(v, e0, e1, 0.014, 0.011), snSeg(v, e1, e2, 0.011, 0.007)), snSeg(v, e2, e3, 0.007, 0.0025)));

        // Raised forelegs reaching up like small arms, the far ones a touch thinner.
        float dForeN = min(min(snSeg(v, vec2(0.034, 0.735), vec2(0.140, 0.845), 0.022, 0.017), snSeg(v, vec2(0.140, 0.845), vec2(0.206, 0.775), 0.017, 0.012)), snSeg(v, vec2(0.206, 0.775), vec2(0.230, 0.700), 0.012, 0.007));
        float dForeF = min(min(snSeg(v, vec2(0.006, 0.735), vec2(-0.086, 0.825), 0.020, 0.015), snSeg(v, vec2(-0.086, 0.825), vec2(-0.142, 0.750), 0.015, 0.010)), snSeg(v, vec2(-0.142, 0.750), vec2(-0.162, 0.672), 0.010, 0.006));

        // Middle legs braced out to the sides; hind legs long and planted on the ground with small feet.
        float dMidN = min(min(snSeg(v, vec2(0.030, 0.560), vec2(0.166, 0.606), 0.017, 0.013), snSeg(v, vec2(0.166, 0.606), vec2(0.236, 0.456), 0.013, 0.009)), snSeg(v, vec2(0.236, 0.456), vec2(0.256, 0.286), 0.009, 0.005));
        float dMidF = min(min(snSeg(v, vec2(0.008, 0.560), vec2(-0.116, 0.586), 0.016, 0.012), snSeg(v, vec2(-0.116, 0.586), vec2(-0.181, 0.431), 0.012, 0.008)), snSeg(v, vec2(-0.181, 0.431), vec2(-0.201, 0.252), 0.008, 0.004));
        float dHindN = min(min(snSeg(v, vec2(0.022, 0.272), vec2(0.160, 0.330), 0.019, 0.015), snSeg(v, vec2(0.160, 0.330), vec2(0.216, 0.120), 0.015, 0.010)), snSeg(v, vec2(0.216, 0.120), vec2(0.234, 0.004), 0.010, 0.006));
        dHindN = min(dHindN, snEll(v, vec2(0.240, 0.010), vec2(0.034, 0.014)));
        float dHindF = min(min(snSeg(v, vec2(0.006, 0.272), vec2(-0.126, 0.306), 0.018, 0.014), snSeg(v, vec2(-0.126, 0.306), vec2(-0.171, 0.106), 0.014, 0.009)), snSeg(v, vec2(-0.171, 0.106), vec2(-0.182, 0.004), 0.009, 0.006));
        dHindF = min(dHindF, snEll(v, vec2(-0.186, 0.010), vec2(0.030, 0.013)));

        // A pale ridge down the lit side of the twig and darker knuckle rings at its joints.
        float dRidge = min(snSeg(v, b0 - vec2(0.012, 0.0), b1 - vec2(0.014, 0.0), 0.010, 0.012), snSeg(v, b1 - vec2(0.014, 0.0), b2 - vec2(0.014, 0.0), 0.012, 0.012));
        dRidge = min(dRidge, min(snSeg(v, b2 - vec2(0.014, 0.0), b3 - vec2(0.016, 0.0), 0.012, 0.013), snSeg(v, b3 - vec2(0.016, 0.0), b4 - vec2(0.014, 0.0), 0.013, 0.010)));
        float dBand = min(snSeg(v, vec2(0.000, 0.238), vec2(0.066, 0.238), 0.011, 0.011),
          min(snSeg(v, vec2(-0.032, 0.468), vec2(0.038, 0.468), 0.011, 0.011),
            snSeg(v, vec2(-0.012, 0.688), vec2(0.060, 0.688), 0.011, 0.011)));

        // Paint: abdomen primary with secondary shade on the far side, accent thorax, head, raised forelegs,
        // antennae, twig spurs, knuckle rings and lit ridge, secondary walking legs, dark eyes from the shade tone.
        float lightSide = clamp(0.5 + 1.9 * (v.x - 0.018), 0.0, 1.0);
        vec3 abdCol = mix(c0, c1, 0.12 + 0.68 * smoothstep(0.30, 0.90, lightSide));
        vec3 thorCol = mix(c2, c0, 0.22 * (1.0 - smoothstep(0.30, 0.90, lightSide)));
        vec3 bodyCol = mix(abdCol, thorCol, smoothstep(0.54, 0.61, v.y));
        bodyCol = mix(bodyCol, c2, 0.82 * snCov(dRidge * h / UU, 0.10));
        bodyCol = mix(bodyCol, c2, 0.72 * snCov((dBand - 0.004) * h / UU, 0.07));
        vec3 headCol = mix(c2, c0, 0.24 * (1.0 - smoothstep(0.30, 0.90, lightSide)));
        vec3 nCol = mix(c1, c0, 0.05);
        nCol = mix(nCol, mix(c1, c0, 0.10) * 0.80, snCov(dHindF * h / UU, 0.07));
        nCol = mix(nCol, mix(c1, c0, 0.10) * 0.84, snCov(dMidF * h / UU, 0.07));
        nCol = mix(nCol, mix(c2, c1, 0.50), snCov(dForeF * h / UU, 0.09));
        nCol = mix(nCol, mix(c1, c0, 0.16), snCov(dHindN * h / UU, 0.07));
        nCol = mix(nCol, mix(c1, c0, 0.20), snCov(dMidN * h / UU, 0.07));
        nCol = mix(nCol, mix(c2, c0, 0.20), snCov(dForeN * h / UU, 0.09));
        nCol = mix(nCol, mix(c2, c0, 0.25), snCov(dSpur * h / UU, 0.07));
        nCol = mix(nCol, mix(c2, c1, 0.30), snCov(dClasp * h / UU, 0.07));
        nCol = mix(nCol, bodyCol, snCov(dBody * h / UU, 0.22));
        nCol = mix(nCol, headCol, snCov(dHead * h / UU, 0.18));
        nCol = mix(nCol, c1 * 0.30, snCov(dEye * h / UU, 0.06));
        nCol = mix(nCol, mix(c2, c0, 0.18), snCov(dAnt * h / UU, 0.08));

        float dAll = min(min(dBody, dHead), min(dAnt, min(dForeN, min(dForeF, min(dMidN, min(dMidF, min(dHindN, dHindF)))))));
        float dUv = dAll * h / UU;
        float aN = fillw(dUv, 0.22);
        // Outline only the thick body and head; the thin legs and antennae stay coloured strokes.
        float dBHUv = min(dBody, dHead) * h / UU;
        nCol = mix(nCol, inked(nCol, dBHUv * 2.0), fillw(dBHUv, 0.18));
        if (aN > 0.002 && dUv < bestD) {
          bestD = dUv;
          outCol = nCol;
          outA = aN;
        }
      }
    }
  }
  if (outA < 0.002) return vec4(0.0);
  return vec4(outCol, outA);
}`,
});

export const stickNymphShadowRow = defineShape({
  name: 'stick-nymph-shadow-row',
  about: 'A row of contact shadow ellipses under the feet of a rank of standing nymphs. count, spacing and the half-size fractions place each shadow, lift raises them to the ground line, and waves rolls a soft ripple through them.',
  params: { count: 5, spacing: 0.42, rx: 0.14, ry: 0.65, lift: 0.35, shift: 0.02, waves: 1, phase: 0 },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float C = max(1.0, floor(p_count + 0.5));
  float W = max(1.0, floor(p_waves + 0.5));
  float lift = p_lift;
  float cov = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < C) {
      float colT = (C > 1.5) ? (fi / (C - 1.0) - 0.5) : 0.0;
      float ph = 6.2831853 * (W * U - colT * 1.15 - p_phase);
      float wave = 0.84 * sin(ph) + 0.16 * sin(2.0 * ph);
      float ux = (fi - (C - 1.0) * 0.5) * p_spacing + p_shift * wave;
      float pulse = 1.0 + 0.05 * cos(ph);
      float rx = max(p_rx * pulse, 1e-4);
      float ry = max(p_ry * pulse, 1e-4);
      float q = length(vec2((uv.x - ux) / rx, (uv.y - lift) / ry));
      float a;
      if (EDGE > 0.2) {
        float r = min(rx, ry);
        a = halo(max(q - 0.1, 0.0) * r, 1.05 * r) * 0.62;
      } else {
        float r = min(rx, ry);
        a = fillw((q - 1.0) * r, max(2.0 * r, 0.02));
      }
      cov = max(cov, a);
    }
  }
  if (cov < 0.002) return vec4(0.0);
  return vec4(c0, cov);
}`,
});
