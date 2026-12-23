// Shapes for ambient.scaffold-lashing-tighten: a strapped timber scaffold frame, a batch of braided
// scaffold lines that sag and pull taut in sequence with a sparkle at each lock, and a coil that
// cinches around one post with a loose tail pulled into the wrap.
import { defineShape } from '../core/index.ts';

/** Three sawn vertical posts and three ledgers, joined by small strapped clamp plates. */
export const scaffoldFrame = defineShape({
  name: 'scaffold-frame',
  about: 'A scaffold frame of three sawn timber posts and three ledgers held by strapped clamps.',
  params: { w: 1.25, h: 1.2, pw: 0.068, sx: 1.1, sy: 1.2 },
  glsl: `float slBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_sx, p_sy);
  float w = max(p_w, 0.2);
  float h = max(p_h, 0.2);
  float ph = clamp(p_pw, 0.03, 0.12);
  float lh = ph * 0.76;
  float top = 0.86 * h;
  float lx = 0.80 * w;
  float l0 = 0.70 * h;
  float pL = -0.72 * w;
  float pM = 0.0;
  float pR = 0.72 * w;
  float dP0 = slBox(q - vec2(pL, 0.0), vec2(ph, top), ph * 0.28);
  float dP1 = slBox(q - vec2(pM, 0.0), vec2(ph, top), ph * 0.28);
  float dP2 = slBox(q - vec2(pR, 0.0), vec2(ph, top), ph * 0.28);
  float dL0 = slBox(q - vec2(0.0, l0), vec2(lx, lh), lh * 0.30);
  float dL1 = slBox(q - vec2(0.0, 0.0), vec2(lx, lh), lh * 0.30);
  float dL2 = slBox(q - vec2(0.0, -l0), vec2(lx, lh), lh * 0.30);
  float dP = min(dP0, min(dP1, dP2));
  float dL = min(dL0, min(dL1, dL2));
  float d = min(dP, dL);
  // Vertical post: grain and shading across its face, lit from the upper left.
  float cx = (dP0 <= dP1 && dP0 <= dP2) ? pL : ((dP1 <= dP2) ? pM : pR);
  float nx = clamp((q.x - cx) / ph, -1.0, 1.0);
  float grP = 0.5 + 0.5 * sin(nx * 6.5 + 0.85 * sin(q.y * 3.4 + nx * 2.6) + PLAY * 5.0);
  float lightP = 0.42 + 0.58 * (1.0 - smoothstep(-0.65, 0.85, nx));
  float edgeP = 1.0 - 0.36 * smoothstep(0.55, 0.98, abs(nx));
  vec3 postCol = mix(c0, c1, 0.14 + 0.62 * lightP);
  postCol = mix(postCol, c2, 0.32 * lightP * smoothstep(0.60, 0.96, grP));
  postCol *= (0.72 + 0.28 * grP) * edgeP;
  // Horizontal ledger: grain runs along x, lit from its top face.
  float ly = (dL0 <= dL1 && dL0 <= dL2) ? l0 : ((dL1 <= dL2) ? 0.0 : -l0);
  float ny = clamp((q.y - ly) / lh, -1.0, 1.0);
  float grL = 0.5 + 0.5 * sin(ny * 6.5 + 0.85 * sin(q.x * 3.1 + ny * 2.5) + PLAY * 5.0);
  float lightL = 0.42 + 0.58 * smoothstep(-0.95, 0.65, ny);
  float edgeL = 1.0 - 0.36 * smoothstep(0.55, 0.98, abs(ny));
  vec3 ledCol = mix(c0, c1, 0.14 + 0.62 * lightL);
  ledCol = mix(ledCol, c2, 0.32 * lightL * smoothstep(0.60, 0.96, grL));
  ledCol *= (0.72 + 0.28 * grL) * edgeL;
  float onPost = smoothstep(-0.008, 0.008, dL - dP);
  vec3 col = mix(ledCol, postCol, onPost);
  // Strapped clamp plates on each post, ledger joint.
  vec2 js = vec2(ph * 1.30, lh * 1.50);
  float jr = ph * 0.30;
  float dJ = slBox(q - vec2(pL, l0), js, jr);
  dJ = min(dJ, slBox(q - vec2(pM, l0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pR, l0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pL, 0.0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pM, 0.0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pR, 0.0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pL, -l0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pM, -l0), js, jr));
  dJ = min(dJ, slBox(q - vec2(pR, -l0), js, jr));
  float rv = length(q - vec2(pL, l0));
  rv = min(rv, length(q - vec2(pM, l0)));
  rv = min(rv, length(q - vec2(pR, l0)));
  rv = min(rv, length(q - vec2(pL, 0.0)));
  rv = min(rv, length(q - vec2(pM, 0.0)));
  rv = min(rv, length(q - vec2(pR, 0.0)));
  rv = min(rv, length(q - vec2(pL, -l0)));
  rv = min(rv, length(q - vec2(pM, -l0)));
  rv = min(rv, length(q - vec2(pR, -l0)));
  float strap = 0.5 + 0.5 * sin((q.x + q.y) * 80.0 + PLAY * 4.0);
  vec3 clampCol = mix(c0 * 0.72, c2, 0.72 + 0.16 * strap);
  clampCol = mix(clampCol, c1, 0.32 * strap);
  clampCol = mix(clampCol, c1, 0.85 * smoothstep(ph * 0.34, ph * 0.20, rv));
  clampCol *= 0.74 + 0.26 * smoothstep(0.0, -ph * 0.45, dJ);
  float isClamp = smoothstep(ph * 0.10, -ph * 0.10, dJ);
  col = mix(col, clampCol, isClamp);
  d = min(d, dJ);
  float duv = d / max(min(p_sx, p_sy), 1e-3);
  return vec4(col, fillw(duv, 0.10));
}`,
});

/** Braided rope shading shared by the scaffold lines and the cinching coil. */
const ROPE_GLSL = `vec3 slRope(float along, float across, float lay) {
  float tw = 6.2831853 * (along / max(lay, 0.03) + 0.72 * across + PLAY * 2.0);
  float ridge = 0.5 + 0.5 * cos(tw);
  float light = smoothstep(-0.95, 0.35, across);
  vec3 col = mix(c0, c1, 0.26 + 0.74 * light);
  col = mix(col, c2, 0.52 * light * ridge);
  col *= 0.60 + 0.40 * ridge;
  col *= 1.0 - 0.30 * smoothstep(0.60, 0.98, abs(across));
  return col;
}`;

/** Every scaffold line in one quad: slack sag, staggered pull, taut twang, lock sparkle and clean exit. */
export const ropeLine = defineShape({
  name: 'scaffold-rope-line',
  about: 'Braided scaffold lines that sag, pull taut one after another and sparkle when each locks.',
  params: {
    w: 1.25, h: 1.2, ties: 4, t0: 0.6, pace: 0.22, dur: 0.3, slack: 0.3, thick: 0.048, lay: 0.12,
    twang: 0.045, sx: 1.1, sy: 1.2,
  },
  glsl: `${ROPE_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_sx, p_sy);
  float w = max(p_w, 0.2);
  float h = max(p_h, 0.2);
  float thBase = max(p_thick, 0.01);
  float dBand = 1e3;
  vec3 colBest = vec3(0.0);
  float dGlint = 1e3;
  vec3 glintCol = c2;
  for (int i = 0; i < 5; ++i) {
      float fi = float(i);
      if (fi < p_ties - 0.5) {
        vec2 A;
        vec2 B;
        if (i == 0) { A = vec2(-0.72 * w, 0.0); B = vec2(0.0, 0.70 * h); }
        else if (i == 1) { A = vec2(0.0, 0.0); B = vec2(0.72 * w, 0.70 * h); }
        else if (i == 2) { A = vec2(-0.72 * w, -0.70 * h); B = vec2(0.0, 0.0); }
        else if (i == 3) { A = vec2(0.0, -0.70 * h); B = vec2(0.72 * w, 0.0); }
        else { A = vec2(-0.72 * w, 0.70 * h); B = vec2(0.72 * w, -0.70 * h); }
        float start = p_t0 + fi * p_pace;
        float lock = start + p_dur;
        float uu = clamp((T - start) / max(p_dur, 0.05), 0.0, 1.0);
        float ee = uu * uu * (3.0 - 2.0 * uu);
        float sag = p_slack * (1.0 - ee) * (1.0 + 0.035 * (1.0 - ee) * sin(T * 2.1 + fi * 1.7 + PLAY * 6.2831853));
        float pop = 0.0;
        if (T > lock) {
          float td = T - lock;
          sag = p_twang * exp(-td * 7.5) * sin(td * 27.0 + fi * 1.1);
          pop = exp(-td * 12.0);
        }
        float th = thBase * (1.0 + 0.10 * ee) * (1.0 + 0.22 * pop);
        float dx = max(B.x - A.x, 1e-4);
        float s = (q.x - A.x) / dx;
        float sc = clamp(s, 0.0, 1.0);
        vec2 P = A + (B - A) * sc + vec2(0.0, -sag * 4.0 * sc * (1.0 - sc));
        vec2 tang = (B - A) + vec2(0.0, -sag * (4.0 - 8.0 * sc));
        float tl = max(length(tang), 1e-4);
        vec2 dq = q - P;
        float cr = dq.x * tang.y - dq.y * tang.x;
        float alongT = (dq.x * tang.x + dq.y * tang.y) / tl;
        float perp = cr / tl;
        float wrap = max((1.0 - smoothstep(0.03, 0.075, abs(s - 0.03))), (1.0 - smoothstep(0.03, 0.075, abs(s - 0.97))));
        float cap = (s < 0.0 || s > 1.0) ? length(vec2(perp, alongT)) : abs(perp);
        float dLine = cap - th * (1.0 + 0.30 * wrap);
        if (dLine < dBand) {
          float acrossN = clamp(perp / max(th, 1e-4), -1.0, 1.0);
          float along = sc * length(B - A) + wrap * 0.22;
          dBand = dLine;
          colBest = slRope(along, acrossN, p_lay);
        }
        float age = T - lock;
        if (age > 0.0 && age < 0.42) {
          float grow = smoothstep(0.0, 0.055, age);
          float fade = 1.0 - smoothstep(0.075, 0.40, age);
          float pulse = grow * fade;
          float R = 0.22 * pulse * clamp(thBase / 0.054, 0.75, 1.30);
          vec2 gm = q - (A + B) * 0.5;
          float rr = length(gm);
          float aa = atan(gm.y, gm.x) + 0.35 + fi * 0.4;
          float rb = R * (0.14 + 0.86 * pow(abs(cos(2.0 * aa)), 5.0));
          float dG = rr - rb;
          if (dG < dGlint) {
            dGlint = dG;
            float coreT = clamp(1.0 - rr / max(R, 1e-3), 0.0, 1.0);
            glintCol = mix(c2, c1, 0.35 * coreT);
          }
        }
      }
    }
  float dFinal = dBand;
  vec3 colFinal = colBest;
  if (dGlint < dFinal) {
    dFinal = dGlint;
    colFinal = glintCol;
  }
  float duv = dFinal / max(min(p_sx, p_sy), 1e-3);
  return vec4(colFinal, fillw(duv, 0.05));
}`,
});

/** A stack of rope turns cinching around one post, with a hanging tail that pulls in and a lock sparkle. */
export const coilWrap = defineShape({
  name: 'scaffold-coil-wrap',
  about: 'Rope turns coil around a post, pull tight with a hanging tail retracting and a glint at the lock.',
  params: {
    t0: 0.1, dur: 0.42, thick: 0.048, lay: 0.12, turns: 3, rxTight: 0.109, rxLoose: 0.214, pitchTight: 0.105,
    pitchLoose: 0.121, ryF: 0.36, tailMax: 0.22, pole: 0.068, sx: 0.31, sy: 0.6,
  },
  glsl: `${ROPE_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_sx, p_sy);
  float th = max(p_thick, 0.005);
  float uu = clamp((T - p_t0) / max(p_dur, 0.05), 0.0, 1.0);
  float ee = uu * uu * (3.0 - 2.0 * uu);
  float rx = mix(p_rxLoose, p_rxTight, ee);
  float pitch = mix(p_pitchLoose, p_pitchTight, ee);
  float ry = rx * p_ryF;
  float n = clamp(p_turns, 1.0, 5.0);
  float thT = th;
  float lockT = p_t0 + p_dur;
  float age = T - lockT;
  float wob = age > 0.0 ? exp(-age * 8.0) * sin(age * 25.0) : 0.0;
  float dBest = 1e3;
  vec3 colBest = vec3(0.0);
  // Stacked turns of the coil.
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float ci = (fi - (n - 1.0) * 0.5) * pitch + wob * 0.016 * cos(fi * 1.3 + PLAY * 4.0);
      vec2 lp = vec2(q.x, q.y - ci);
      float sy = lp.y / p_ryF;
      float k = length(vec2(lp.x, sy));
      float back = lp.y > 0.0 ? 1.0 : 0.0;
      float hidden = back * step(abs(lp.x), p_pole * 0.92);
      if (hidden < 0.5) {
        float g = length(vec2(lp.x, lp.y / (p_ryF * p_ryF))) / max(k, 1e-4);
        float distSigned = (k - rx) / max(g, 1e-4);
        float dL = abs(distSigned) - thT;
        if (dL < dBest) {
          float acrossN = clamp(distSigned / max(thT, 1e-4), -1.0, 1.0);
          float ang = atan(sy, lp.x);
          float along = ang * rx;
          vec3 rc = slRope(along, acrossN, p_lay);
          float front = (1.0 - smoothstep(-0.40, 0.40, lp.y / max(ry, 1e-3)));
          rc *= 0.68 + 0.32 * front;
          dBest = dL;
          colBest = rc;
        }
      }
    }
  }
  // Loose tail hanging from the lowest turn; it retracts as the coil cinches.
  float loose = 1.0 - ee;
  if (loose > 0.035) {
    vec2 p0 = vec2(0.012, -(n - 1.0) * 0.5 * pitch - ry * 0.62);
    float len = max(0.02, p_tailMax * pow(loose, 1.2));
    vec2 p1 = p0 + vec2(0.09 * loose + 0.03, -len);
    float tailK = smoothstep(0.035, 0.12, loose);
    for (int j = 0; j < 4; ++j) {
      float s0 = float(j) / 4.0;
      float s1 = float(j + 1) / 4.0;
      vec2 a = mix(p0, p1, s0) + vec2(0.06 * loose * sin(3.14159 * s0), 0.0);
      vec2 b = mix(p0, p1, s1) + vec2(0.06 * loose * sin(3.14159 * s1), 0.0);
      vec2 dv = b - a;
      float dl = max(length(dv), 1e-4);
      float fRaw = dot(q - a, dv) / (dl * dl);
      float f = clamp(fRaw, 0.0, 1.0);
      vec2 pr = a + dv * f;
      vec2 dq = q - pr;
      float cr = dq.x * dv.y - dq.y * dv.x;
      float perp = cr / dl;
      float alongT = (dq.x * dv.x + dq.y * dv.y) / dl;
      float cap = (fRaw < 0.0 || fRaw > 1.0) ? length(vec2(perp, alongT)) : abs(perp);
      float sb = mix(s0, s1, f);
      float thS = thT * tailK * (1.0 - 0.45 * sb);
      float dT = cap - thS;
      if (dT < dBest) {
        float acrossN = clamp(perp / max(thS, 1e-4), -1.0, 1.0);
        dBest = dT;
        colBest = slRope(sb * len, acrossN, p_lay) * 0.94;
      }
    }
  }
  // Lock sparkle at the front of the cinched coil.
  if (age > 0.0 && age < 0.42) {
    float grow = smoothstep(0.0, 0.055, age);
    float fade = 1.0 - smoothstep(0.08, 0.40, age);
    float pulse = grow * fade;
    float R = 0.18 * pulse * clamp(p_thick / 0.054, 0.75, 1.30);
    vec2 gm = q - vec2(0.0, -p_rxTight * p_ryF * 0.55);
    float rr = length(gm);
    float aa = atan(gm.y, gm.x) + 0.30;
    float rb = R * (0.14 + 0.86 * pow(abs(cos(2.0 * aa)), 5.0));
    float dG = rr - rb;
    if (dG < dBest) {
      dBest = dG;
      float coreT = clamp(1.0 - rr / max(R, 1e-3), 0.0, 1.0);
      colBest = mix(c1, c2, 0.55 + 0.45 * coreT);
    }
  }
  float duv = dBest / max(min(p_sx, p_sy), 1e-3);
  return vec4(colBest, fillw(duv, 0.12));
}`,
});
