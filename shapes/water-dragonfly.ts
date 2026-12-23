import { defineShape } from '../core/define.ts';

// A dragonfly rising from a pond: the body and each wing are drawn as smooth forms in theme roles and placed as
// separate cards at different depths, so the far wings sit behind the body and the near wings in front of it.
// The pond itself is one ground card carrying the ripple rings, the churned froth at the break and the small rings
// where drips land.

const SDF = `
float segDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * h) - mix(ra, rb, h);
}
float ovalDist(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float solidA(float a) { return EDGE <= 0.2 ? step(0.42, a) : a; }
`;

export const dragonflyBody = defineShape({
  name: 'dragonfly-body',
  about: 'A dragonfly in side profile facing right: long banded abdomen, stout thorax, folded legs, and two huge compound eyes; clipped by a waterline while it emerges.',
  params: { lean: 0, arch: 0.14, water: -2, sheen: 0.6 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = rot2(p_lean) * uv;
  float arch = p_arch;

  // Slender segmented abdomen trailing back from the thorax.
  vec2 t0 = vec2(-0.02, 0.06);
  vec2 t1 = vec2(-0.36, 0.02 - 0.12 * arch);
  vec2 t2 = vec2(-0.68, -0.03 - 0.30 * arch);
  vec2 t3 = vec2(-0.96, -0.05 - 0.50 * arch);
  float tailD = segDist(p, t0, t1, 0.118, 0.088);
  tailD = min(tailD, segDist(p, t1, t2, 0.088, 0.056));
  tailD = min(tailD, segDist(p, t2, t3, 0.056, 0.026));
  tailD = min(tailD, segDist(p, t3, t3 + vec2(-0.056, -0.036 - 0.02 * arch), 0.020, 0.008));
  tailD = min(tailD, segDist(p, t3, t3 + vec2(-0.052, 0.042 + 0.01 * arch), 0.020, 0.008));

  // Stout thorax, neck and head with a small jaw.
  float thoraxD = ovalDist(p, vec2(-0.04, 0.065), vec2(0.245, 0.215));
  thoraxD = min(thoraxD, ovalDist(p, vec2(0.02, 0.090), vec2(0.180, 0.180)));
  float neckD = segDist(p, vec2(0.18, 0.095), vec2(0.30, 0.115), 0.118, 0.115);
  float headD = ovalDist(p, vec2(0.355, 0.085), vec2(0.158, 0.140));
  float jawD = ovalDist(p, vec2(0.375, -0.045), vec2(0.072, 0.058));

  // Two short folded legs under the thorax.
  float legD = segDist(p, vec2(-0.04, -0.10), vec2(-0.10, -0.25), 0.014, 0.010);
  legD = min(legD, segDist(p, vec2(-0.10, -0.25), vec2(-0.21, -0.30), 0.010, 0.007));
  legD = min(legD, segDist(p, vec2(0.08, -0.10), vec2(0.13, -0.24), 0.014, 0.010));
  legD = min(legD, segDist(p, vec2(0.13, -0.24), vec2(0.23, -0.28), 0.010, 0.007));

  // Short antennae.
  float antD = segDist(p, vec2(0.46, 0.17), vec2(0.61, 0.24), 0.012, 0.007);
  antD = min(antD, segDist(p, vec2(0.43, 0.22), vec2(0.55, 0.33), 0.012, 0.007));

  // Two huge compound eyes on the head.
  vec2 eNear = p - vec2(0.435, 0.205);
  vec2 eFar = p - vec2(0.285, 0.250);
  float nearD = length(eNear) - 0.165;
  float farD = length(eFar) - 0.118;
  float eyeD = min(nearD, farD);
  vec2 e = nearD < farD ? eNear : eFar;
  float eRad = nearD < farD ? 0.165 : 0.118;

  float bodyD = min(min(tailD, thoraxD), min(min(headD, neckD), jawD));
  float d = min(min(bodyD, eyeD), min(legD, antD));

  // Body shading: lit back, deep belly, banded abdomen.
  vec3 col = mix(c1, c0, smoothstep(-0.22, 0.10, p.y - 0.08 * p.x));
  float tailW = 1.0 - smoothstep(-0.015, 0.015, tailD - min(min(thoraxD, headD), jawD));
  float seg = abs(fract(p.x * 5.0 + 0.35) - 0.5);
  col = mix(col, c1 * 0.62, 0.70 * tailW * smoothstep(0.33, 0.43, seg));
  col = mix(col, c0, 0.42 * tailW * smoothstep(-0.02, 0.06, p.y + 0.07 * p.x));
  col = mix(col, c1 * 0.70, 0.55 * (1.0 - tailW) * (1.0 - smoothstep(-0.16, 0.0, p.y)));
  float chestW = 1.0 - smoothstep(-0.02, 0.03, thoraxD - min(tailD, headD));
  float chestBand = abs(fract(p.x * 4.2 + p.y * 2.1 + 0.3) - 0.5);
  col = mix(col, c1 * 0.78, 0.32 * chestW * smoothstep(0.36, 0.47, chestBand));

  // Head: slightly deeper than the thorax, with a crease where the neck joins.
  float headW = 1.0 - smoothstep(-0.015, 0.015, headD - min(thoraxD, jawD));
  col = mix(col, c1, 0.35 * headW);
  float crease = abs(p.x - 0.19 + 0.20 * (p.y - 0.10));
  col = mix(col, c1 * 0.62, 0.60 * (1.0 - smoothstep(0.012, 0.030, crease)) * (1.0 - smoothstep(-0.02, 0.06, neckD)));
  // Legs and antennae in the deeper role.
  col = mix(col, c1 * 0.72, 0.85 * (1.0 - smoothstep(-0.012, 0.0, min(legD, antD) - bodyD)));

  // Glassy compound eyes with a wet glint and facet shimmer.
  float er = length(e) / max(eRad, 1e-3);
  vec3 eyeCol = mix(c1, c2, smoothstep(0.15, 0.95, er));
  eyeCol = mix(eyeCol, c0, 0.55 * smoothstep(0.72, 1.0, er));
  eyeCol = mix(eyeCol, c0, 0.10 * (0.5 + 0.5 * sin(e.x * 46.0) * sin(e.y * 46.0)));
  float glint = length(e - vec2(0.050, 0.058) * (eRad / 0.16)) - 0.042 * (eRad / 0.16);
  eyeCol = mix(eyeCol, c0, (1.0 - smoothstep(-0.015, 0.015, glint)));
  col = mix(col, eyeCol, (1.0 - smoothstep(-0.02, 0.02, eyeD - bodyD)));

  // Wet sheen on the thorax.
  float wet = length((p - vec2(0.015, 0.155)) / vec2(0.105, 0.050)) - 1.0;
  col = mix(col, c0, 0.55 * p_sheen * fillw(wet, 0.12) * chestW);

  // Clip below the waterline while it is still emerging.
  float wl = p_water - 0.040 * (0.5 + 0.5 * sin(uv.x * 9.0 + PLAY * 6.2832));
  float rim = (1.0 - smoothstep(0.0, 0.10, uv.y - wl)) * step(wl, uv.y);
  col = mix(col, mix(c0, c2, 0.3), 0.55 * rim);
  d = max(d, wl - uv.y);
  return vec4(inked(col, d * 1.3), fillw(d, 0.16));
}`,
});

export const dragonflyWing = defineShape({
  name: 'dragonfly-wing',
  about: 'One long narrow dragonfly wing rooted near the quad centre, with a lit leading edge, veins and a dark tip mark.',
  params: { bend: 0.28, sheen: 0.55, vein: 0.65 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.0, 0.085);
  float b = p_bend;
  vec2 s0 = vec2(-0.88, 0.0);
  vec2 s1 = vec2(-0.34, 0.42 * b);
  vec2 s2 = vec2(0.30, 0.78 * b);
  vec2 s3 = vec2(0.74, 0.62 * b);
  vec2 s4 = vec2(0.95, 0.16 * b);
  float d = segDist(p, s0, s1, 0.050, 0.125);
  d = min(d, segDist(p, s1, s2, 0.125, 0.152));
  d = min(d, segDist(p, s2, s3, 0.152, 0.100));
  d = min(d, segDist(p, s3, s4, 0.100, 0.024));

  float along = clamp((p.x + 0.88) / 1.83, 0.0, 1.0);
  float sy = b * 0.80 * sin(3.14159 * along);
  float lead = p.y - sy;

  // Membrane from root shade through body colour to a bright tip.
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.42, along));
  col = mix(col, c0, smoothstep(0.32, 0.96, along) * 0.80);
  // Lit leading edge and shaded trailing edge.
  col = mix(col, c0, 0.42 * smoothstep(0.0, 0.10, lead));
  col = mix(col, c2 * 0.72, 0.34 * smoothstep(0.0, 0.12, -lead));
  // Veins: a thin main rib and cross veins toward the trailing edge.
  float cross = abs(fract((p.x + 0.90) * 5.2) - 0.5);
  float vein = max(stroke(p.y - sy, 0.010), (1.0 - smoothstep(0.40, 0.46, cross)) * (1.0 - smoothstep(-0.05, 0.0, lead)));
  vein *= 1.0 - smoothstep(-0.02, 0.0, d);
  col = mix(col, c2 * 0.78, 0.55 * p_vein * vein);
  // Small dark tip mark on the leading edge.
  vec2 st = p - vec2(0.70, 0.62 * b + 0.075);
  float stigma = segDist(p, st, st + vec2(0.105, -0.012), 0.030, 0.022);
  col = mix(col, c2 * 0.70, 0.75 * p_vein * (1.0 - smoothstep(-0.008, 0.008, stigma)));
  // Wet sheen along the wing.
  col = mix(col, c0, 0.30 * p_sheen * (1.0 - smoothstep(0.0, 0.07, abs(lead - 0.045))) * smoothstep(0.0, 0.2, along));

  return vec4(inked(col, d * 1.35), fillw(d, 0.16));
}`,
});

export const pondRipple = defineShape({
  name: 'pond-ripple',
  about: 'Water surface on the ground: ripple rings spreading from the break, churned froth, and small rings where drips land.',
  params: { frameW: 2.0, frameH: 0.68, depth: 0.34, reach: 2.0, rings: 3, band: 0.095, froth: 1, drips: 3, t0: 0.02 },
  thin: '',
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_frameW, p_frameH);
  float dep = max(p_depth, 0.06);
  vec2 q = vec2(p.x, p.y / dep);
  float r = length(q);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float scale = p_reach / 2.0;

  // Churned wake at the break, settling back in the first third.
  vec3 wakeCol = c1;
  float wakeCov = 0.0;
  float wa = U / 0.30;
  if (wa < 1.0) {
    float wenv = smoothstep(0.0, 0.06, wa) * (1.0 - smoothstep(0.38, 1.0, wa));
    float wn = vnoise(q * 5.2 + vec2(SEED * 17.0, 3.1 + U * 3.0));
    float wr = (0.28 + 0.26 * wa + (wn - 0.47) * 0.14) * scale;
    float wd = abs(r - wr) - (0.075 + 0.075 * wn) * p_froth * scale;
    wakeCov = fillw(wd, 0.3) * wenv;
    wakeCol = mix(c1, c0, 0.35 + 0.5 * wn);
    wakeCol = mix(wakeCol, c2, 0.45 * smoothstep(0.52, 0.88, wn));
  }

  // Froth scattered over the churned ring.
  vec3 frothCol = c2;
  float frothCov = 0.0;
  float fa = U / 0.36;
  if (fa < 1.0) {
    float fenv = smoothstep(0.0, 0.05, fa) * (1.0 - smoothstep(0.36, 1.0, fa));
    float fn = fbm(q * 7.0 + vec2(PLAY * 11.0, SEED * 9.0));
    float frad = (0.32 + 0.30 * fa) * scale;
    float fd = abs(r - frad) - (0.075 + 0.070 * fn) * p_froth * scale;
    frothCov = fillw(fd, 0.3) * (0.55 + 0.45 * smoothstep(0.35, 0.7, fn)) * fenv;
    frothCol = mix(c0, c2, 0.45 + 0.45 * fn);
    frothCol = mix(frothCol, c1, 0.30 * smoothstep(0.6, 0.9, fn));
  }

  // Expanding ripple rings from the break.
  vec3 ringCol = c0;
  float ringCov = 0.0;
  float nr = floor(p_rings + 0.5);
  for (int i = 0; i < 5; i++) {
    if (float(i) < nr) {
      float t0 = p_t0 + float(i) * 0.15;
      float a = (U - t0) / 0.58;
      if (a > 0.0 && a < 1.0) {
        float env = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.32, 0.92, a));
        float grow = 1.0 - pow(max(1.0 - a, 0.0), 2.1);
        float rr = p_reach * (0.90 - 0.16 * float(i)) * grow;
        float w = p_band * (1.0 - 0.36 * a) * (1.0 + 0.08 * float(i));
        float wob = 1.0 + 0.020 * sin(5.0 * atan(q.y, q.x + 0.00001) + float(i) * 1.7 + 5.5 * U + SEED * 6.0);
        float dd = abs(r - rr * wob) - w;
        float line = fillw(dd, 0.10) * env;
        float glow = soft * 0.40 * halo(max(abs(r - rr * wob) - w, 0.0), w * 3.0 + 0.04) * env;
        float cov = max(line, glow);
        if (cov > ringCov) {
          ringCov = cov;
          float crest = 1.0 - smoothstep(0.0, w * 1.5, abs(r - rr * wob));
          vec3 rc = mix(c1, c0, 0.40 + 0.35 * float(i) / 3.0);
          rc = mix(rc, c2, clamp(0.20 + 0.70 * crest, 0.0, 1.0));
          ringCol = rc;
        }
      }
    }
  }

  // Small rings where falling drips land back on the pond.
  vec3 dripCol = mix(c1, c2, 0.60);
  float dripCov = 0.0;
  float nd = floor(p_drips + 0.5);
  for (int i = 0; i < 5; i++) {
    if (float(i) < nd) {
      float h1 = hash21(vec2(float(i) + 1.7, SEED * 3.1 + 0.5));
      float h2 = hash21(vec2(float(i) + 7.3, SEED * 1.7 + 2.9));
      float h3 = hash21(vec2(float(i) + 13.1, SEED * 2.3 + 5.2));
      float ang = h1 * 6.2831853;
      float rad = (0.40 + 0.55 * h2) * scale;
      vec2 c = vec2(cos(ang), sin(ang)) * rad;
      float t0 = 0.28 + 0.40 * h3;
      float a = (U - t0) / 0.19;
      if (a > 0.0 && a < 1.0) {
        float env = smoothstep(0.0, 0.10, a) * (1.0 - smoothstep(0.32, 1.0, a));
        float rr = 0.045 + 0.150 * (1.0 - pow(max(1.0 - a, 0.0), 2.0));
        float w = 0.028 * (1.0 - 0.35 * a);
        float dd = abs(length(q - c) - rr) - w;
        float cov = max(fillw(dd, 0.07), soft * 0.35 * halo(max(abs(length(q - c) - rr) - w, 0.0), 0.07)) * env;
        if (cov > dripCov) {
          dripCov = cov;
        }
      }
    }
  }

  // Compose: the wake sits under the froth, the rings and drip rings read on top.
  float sFroth = frothCov * 1.05;
  float sRing = ringCov * 1.15;
  float sDrip = dripCov * 1.20;
  vec3 col = wakeCol;
  float best = wakeCov;
  if (sFroth > best) { best = sFroth; col = frothCol; }
  if (sRing > best) { best = sRing; col = ringCol; }
  if (sDrip > best) { best = sDrip; col = dripCol; }
  float alpha = max(max(wakeCov, frothCov), max(ringCov, dripCov));
  return vec4(col, solidA(alpha));
}`,
});
