import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

type ExtrudeSpec = { kind: 'extrude'; outline: Vec2[]; depth: number };

/** Scalloped CCW outline of N stacked round speaker cones joined by a central column when separated. */
export function buildConesStackExtrude(count: number, radius: number, gap: number, baseZ: number, arcSegs = 6): ExtrudeSpec {
  const poleW = radius * 0.36;
  const halfGap = gap / 2;
  const touches = halfGap < radius && Math.sqrt(Math.max(0, radius * radius - halfGap * halfGap)) > poleW;
  const joinAng = touches ? Math.asin(Math.min(1, halfGap / radius)) : -Math.acos(Math.min(1, poleW / radius));
  const rightPts: Vec2[] = [];

  for (let c = 0; c < count; c++) {
    const zc = baseZ + c * gap;
    const startAng = c === 0 ? -Math.PI / 2 : (touches ? -joinAng : joinAng);
    const endAng = c === count - 1 ? Math.PI / 2 : (touches ? joinAng : -joinAng);
    for (let i = 0; i <= arcSegs; i++) {
      // Avoid duplicating seam points between consecutive circles or the vertical center pole.
      if (!(i === 0 && c > 0 && touches)) {
        const a = startAng + ((endAng - startAng) * i) / arcSegs;
        const x = Math.max(0, Math.cos(a) * radius);
        const z = zc + Math.sin(a) * radius;
        const prev = rightPts[rightPts.length - 1];
        if (!prev || Math.hypot(x - prev[0], z - prev[1]) >= 1e-4) {
          rightPts.push([x, z]);
        }
      }
    }
  }

  const outline: Vec2[] = [...rightPts];
  // Mirror back down the left side, omitting the top and bottom poles so no vertex repeats.
  for (let i = rightPts.length - 2; i >= 1; i--) {
    const p = rightPts[i]!;
    if (p[0] > 1e-4) outline.push([-p[0], p[1]]);
  }
  return { kind: 'extrude', outline, depth: radius * 0.72 };
}

/** Single connected CCW outline of M rounded-box pool speaker cabinets resting on a thin bottom stage rail. */
export function buildPoolRowExtrude(count: number, gap: number, bw: number, bh: number): ExtrudeSpec {
  const cr = bh * 0.34;
  const railH = bh * 0.14;
  const railZ = -bh + railH;
  const cornerSegs = 2;
  const outline: Vec2[] = [];
  const pushPt = (x: number, z: number): void => {
    const prev = outline[outline.length - 1];
    if (prev && Math.hypot(x - prev[0], z - prev[1]) < 1e-4) return;
    outline.push([x, z]);
  };
  const arc = (cx: number, cz: number, a0: number, a1: number): void => {
    for (let i = 0; i <= cornerSegs; i++) {
      const a = a0 + ((a1 - a0) * i) / cornerSegs;
      pushPt(cx + Math.cos(a) * cr, cz + Math.sin(a) * cr);
    }
  };
  const xOf = (j: number): number => (j - 0.5 * (count - 1)) * gap;

  // Flat bottom edge resting on z = -bh (placed flush on the floor z = 0).
  const xFirst = xOf(0);
  const xLast = xOf(count - 1);
  pushPt(xFirst - bw + cr, -bh);
  pushPt(xLast + bw - cr, -bh);
  // Right outer corner up onto the top of the rightmost cabinet.
  arc(xLast + bw - cr, -bh + cr, -Math.PI / 2, 0);
  for (let j = count - 1; j >= 0; j--) {
    const xc = xOf(j);
    arc(xc + bw - cr, bh - cr, 0, Math.PI / 2);
    arc(xc - bw + cr, bh - cr, Math.PI / 2, Math.PI);
    if (j > 0) {
      pushPt(xc - bw, railZ);
      pushPt(xOf(j - 1) + bw, railZ);
    }
  }
  // Left outer side down to the bottom-left rounded corner.
  arc(xFirst - bw + cr, -bh + cr, Math.PI, Math.PI * 1.5);
  return { kind: 'extrude', outline, depth: bw * 1.1 };
}

/** Three expanding echo rings around one speaker cone (circular in 3D via facing: 'floor', elliptical in 2D via size). */
export const climbingPulseRing = defineShape({
  name: 'climbing-pulse-ring',
  about: 'Three expanding pulse echoes leaving one lit speaker cone.',
  params: {
    cone: 0, count: 4, radius: 0.334, reach: 0.6, band: 0.177, climbs: 1, phase: 0, calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float N = max(2.0, floor(p_count + 0.5));
  float soft = step(0.2, EDGE);
  float pxW = PIXEL * 0.5;
  float climbs = max(1.0, floor(p_climbs + 0.5));
  float u = fract(U * climbs + p_phase);
  float uAct = clamp(u / 0.9, 0.0, 1.0);
  float sClimb = -0.5 + uAct * (N + 2.3);
  float envClimb = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.80, 0.965, u));
  float sHold = (N - 1.0) * 0.58 + 0.09 * sin(U * 6.2831853 + PLAY * 6.2831853);
  float s = mix(sClimb, sHold, p_calm);
  float env = mix(envClimb, 1.0, p_calm);
  float k = p_cone;
  float dk = s - k;
  if (p_calm > 0.5) {
    float kC = clamp(floor(sHold + 0.5), 0.0, N - 1.0);
    dk = abs(k - kC) < 0.5 ? fract(U + PLAY) * 1.95 : -1.0;
  }
  float R = max(p_radius, 0.01);
  float r = length(uv);
  float cov = 0.0;
  vec3 col = c0;
  for (int m = 0; m < 3; m++) {
    float tt;
    if (p_calm > 0.5) {
      float phaseM = fract(U + PLAY + float(m) * 0.33);
      tt = clamp((phaseM * 1.95) / 1.9, 0.0, 1.0);
    } else {
      float dj = dk - float(m) * 0.42;
      tt = clamp(dj / 1.9, 0.0, 1.0);
      if (dj < 0.0) tt = 0.0;
    }
    float gate = p_calm > 0.5 ? 1.0 : step(0.0, dk - float(m) * 0.42);
    float live = smoothstep(0.0, 0.10, tt) * (1.0 - tt) * gate * mix(env, 1.0, p_calm);
    if (live > 0.004) {
      float rx = R * 0.94 + p_reach * (1.0 - (1.0 - tt) * (1.0 - tt));
      float dist = r - rx;
      float wWorld = p_band * (0.24 + 0.12 * float(m)) * (0.6 + 0.4 * live);
      float halfW = wWorld * 0.5;
      if (soft > 0.5) {
        float d = abs(dist) - halfW;
        float coreC = fillw(d, clamp(wWorld * 2.5, 0.05, 0.5));
        float glowA = EDGE * 0.55 * halo(max(d, 0.0), halfW * 2.6 + 0.012);
        float a = max(coreC, glowA) * live;
        vec3 rcol = mix(mix(c0, c1, 0.78 * (1.0 - tt)), c2, tt * 0.75);
        if (m > 0) rcol = mix(rcol, c2, 0.25 * float(m));
        if (a > cov) { cov = a; col = rcol; }
      } else {
        float wF = max(wWorld, pxW * 2.1);
        float d = abs(dist) - wF * 0.5;
        float a = fillw(d, clamp(wF * 2.2, 0.06, 0.5)) * step(0.22, live * (m == 0 ? 1.0 : 0.86));
        vec3 rcol = mix(mix(c0, c1, 0.7 * (1.0 - tt)), c2, tt * 0.75);
        if (m > 0) rcol = mix(rcol, c2, 0.25 * float(m));
        if (a > cov) { cov = a; col = rcol; }
      }
    }
  }
  return vec4(col, cov);
}`,
});

// Two shaders draw the whole climbing-cone light show.
//
// `climbingCones` owns the vertical stack of speaker cones (layer 0), the band of light climbing them (layer 1) and
// the pulse rings each lit cone throws off (layer 2). `climbingPoolRow` owns the low pool speakers on the ground
// (layer 0) and the lamps around their cones that light left to right as the light climbs (layer 1). Every length
// is passed as a fraction of the quad's half-width (`ratio` is its half-height over that width) so the effect scales
// with its quad and Styling.scale.
export const climbingCones = defineShape({
  name: 'climbing-cones',
  about: 'A stack of speaker cones with a light climbing up them and elliptical pulse rings leaving each lit cone.',
  params: {
    layer: 0, count: 4, radius: 0.334, gap: 0.584, base: -0.876, cy: -0.035, ratio: 1.49,
    reach: 0.6, band: 0.177, climbs: 1, phase: 0, calm: 0, power: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float N = max(2.0, floor(p_count + 0.5));
  float soft = step(0.2, EDGE);
  float pxW = PIXEL * max(p_ratio, 0.05);
  // W is the world position divided by the quad's half-width, so lengths stay round on a non-square quad.
  vec2 W = vec2(uv.x, uv.y * p_ratio + p_cy);
  float climbs = max(1.0, floor(p_climbs + 0.5));
  float u = fract(U * climbs + p_phase);
  float uAct = clamp(u / 0.9, 0.0, 1.0);
  float sClimb = -0.5 + uAct * (N + 2.3);
  float envClimb = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.80, 0.965, u));
  float sHold = (N - 1.0) * 0.58 + 0.09 * sin(U * 6.2831853 + PLAY * 6.2831853);
  float s = mix(sClimb, sHold, p_calm);
  float env = mix(envClimb, 1.0, p_calm);
  float power = max(p_power, 0.2);
  float R = max(p_radius, 0.01);

  if (p_layer < 0.5) {
    // ---- the stacked speaker cones, each a grooved paper cone with a dust cap.
    float bestD = 20.0;
    float bestK = -1.0;
    vec2 bestQ = vec2(0.0);
    for (int j = 0; j < 7; j++) {
      float k = float(j);
      vec2 q = W - vec2(0.0, p_base + k * p_gap);
      float d = length(q) - R;
      if (k < N - 0.5 && d < bestD) { bestD = d; bestK = k; bestQ = q; }
    }
    if (bestK < 0.0) return vec4(0.0);
    float r = length(bestQ);
    float nr = clamp(r / R, 0.0, 1.0);
    float g = fract(nr * 4.0 - 0.22 + PLAY * 0.25);
    float ridge = mix(step(0.5, g), smoothstep(0.34, 0.72, g), soft);
    vec3 paper = mix(c1, c0, 0.16 + 0.66 * ridge);
    float roll = mix(step(0.84, nr), smoothstep(0.80, 0.89, nr), soft);
    paper = mix(paper, mix(c0, c2, 0.32), roll * 0.85);
    float capR = R * 0.34;
    float capEdge = r - capR;
    float capM = 1.0 - mix(step(0.0, capEdge), smoothstep(-R * 0.03, R * 0.03, capEdge), soft);
    float dome = clamp(1.0 - length(bestQ - vec2(-capR * 0.32, capR * 0.34)) / max(capR * 1.15, 1e-4), 0.0, 1.0);
    vec3 capCol = mix(mix(c2, c1, 0.28), mix(c2, c0, 0.82), mix(step(0.42, dome), dome * dome, soft) * 0.85);
    vec3 col = mix(paper, capCol, capM);
    float seam = 1.0 - mix(step(R * 0.045, abs(capEdge)), smoothstep(R * 0.025, R * 0.06, abs(capEdge)), soft);
    col = mix(col, c1 * 0.55, seam * (0.6 - 0.3 * soft));
    // heat from the climbing light: the cone near the light warms and its rim catches it.
    float dk = s - bestK;
    float glowK = dk >= 0.0 ? exp(-dk * 1.45) : exp(dk * 7.0);
    float lit = clamp(glowK * env * (0.7 + 0.3 * power), 0.0, 1.0);
    col = mix(col, mix(c0, c2, 0.5), lit * 0.72);
    col = mix(col, c2, lit * 0.35 * roll);
    return vec4(inked(col, bestD), fillw(bestD, 0.16));
  }

  if (p_layer < 1.5) {
    // ---- the climbing light: a glow that follows the climb height, or solid discs in flat styles.
    float yL = p_base + clamp(s, 0.0, N - 1.0) * p_gap;
    vec2 dq = W - vec2(0.0, yL);
    float r = length(dq);
    if (soft > 0.5) {
      float rx = max(R + p_band * 1.35, 1e-3);
      float rr = length(dq / vec2(1.0, 0.84)) / rx;
      float a = pow(clamp(1.0 - rr, 0.0, 1.0), 2.0) * env * power * 0.95;
      vec3 lc = mix(c0, c1, smoothstep(0.0, 0.55, rr));
      lc = mix(lc, c2, smoothstep(0.5, 1.05, rr) * 0.65);
      return vec4(lc, clamp(a, 0.0, 1.0));
    }
    float q = (R + p_band * 0.9) * env;
    if (q <= 1e-4) return vec4(0.0);
    float cOut = fillw(r - q, 0.45);
    float cMid = fillw(r - q * 0.64, 0.40);
    float cIn = fillw(r - q * 0.34, 0.35);
    float cov = max(cOut, max(cMid, cIn));
    vec3 lc = cIn > 0.02 ? c0 : (cMid > 0.02 ? c1 : c2);
    return vec4(lc, cov);
  }

  // ---- pulse rings: each lit cone throws three echoes outward across the pool row.
  float cov = 0.0;
  vec3 col = c0;
  for (int j = 0; j < 7; j++) {
    float k = float(j);
    float onK = step(k, N - 0.5);
    float dk = s - k;
    if (p_calm > 0.5) {
      float kC = clamp(floor(sHold + 0.5), 0.0, N - 1.0);
      dk = abs(k - kC) < 0.5 ? fract(U + PLAY) * 1.95 : -1.0;
    }
    vec2 dq = W - vec2(0.0, p_base + k * p_gap);
    for (int m = 0; m < 3; m++) {
      float tt;
      if (p_calm > 0.5) {
        float phaseM = fract(U + PLAY + float(m) * 0.33);
        tt = clamp((phaseM * 1.95) / 1.9, 0.0, 1.0);
      } else {
        float dj = dk - float(m) * 0.42;
        tt = clamp(dj / 1.9, 0.0, 1.0);
        if (dj < 0.0) tt = 0.0;
      }
      float gate = p_calm > 0.5 ? 1.0 : step(0.0, dk - float(m) * 0.42);
      float live = smoothstep(0.0, 0.10, tt) * (1.0 - tt) * onK * gate * mix(env, 1.0, p_calm);
      if (live > 0.004) {
        float rx = R * 0.94 + p_reach * (1.0 - (1.0 - tt) * (1.0 - tt));
        float ry = rx * 0.5;
        vec2 q = dq / vec2(max(rx, 1e-3), max(ry, 1e-3));
        float e = length(q);
        float dist = (e - 1.0) * (rx + ry) * 0.5;
        float wWorld = p_band * (0.24 + 0.12 * float(m)) * (0.6 + 0.4 * live);
        float halfW = wWorld * 0.5;
        if (soft > 0.5) {
          float d = abs(dist) - halfW;
          float coreC = fillw(d, clamp(wWorld * 2.5, 0.05, 0.5));
          float glowA = EDGE * 0.55 * halo(max(d, 0.0), halfW * 2.6 + 0.012);
          float a = max(coreC, glowA) * live;
          vec3 rcol = mix(mix(c0, c1, 0.78 * (1.0 - tt)), c2, tt * 0.75);
          if (m > 0) rcol = mix(rcol, c2, 0.25 * float(m));
          if (a > cov) { cov = a; col = rcol; }
        } else {
          float wF = max(wWorld, pxW * 2.1);
          float d = abs(dist) - wF * 0.5;
          float a = fillw(d, clamp(wF * 2.2, 0.06, 0.5)) * step(0.22, live * (m == 0 ? 1.0 : 0.86));
          vec3 rcol = mix(mix(c0, c1, 0.7 * (1.0 - tt)), c2, tt * 0.75);
          if (m > 0) rcol = mix(rcol, c2, 0.25 * float(m));
          if (a > cov) { cov = a; col = rcol; }
        }
      }
    }
  }
  return vec4(col, cov);
}`,
});

export const climbingPoolRow = defineShape({
  name: 'climbing-pool-row',
  about: 'A row of low pool speakers with lamps around their cones that snap on left to right.',
  params: {
    layer: 0, count: 5, gap: 0.412, bw: 0.157, bh: 0.115, cy: 0.115, ratio: 0.135, face: 0.092,
    climbs: 1, phase: 0, calm: 0, power: 1,
  },
  glsl: `float roundBoxD(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + vec2(r);
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float M = max(2.0, floor(p_count + 0.5));
  float soft = step(0.2, EDGE);
  float pxW = PIXEL * max(p_ratio, 0.05);
  vec2 W = vec2(uv.x, uv.y * p_ratio + p_cy);
  float climbs = max(1.0, floor(p_climbs + 0.5));
  float u = fract(U * climbs + p_phase);
  float power = max(p_power, 0.2);

  if (p_layer < 0.5) {
    // ---- the pool speaker cabinets: rounded boxes with a grille face and bright dust cap.
    float bestD = 20.0;
    float bestJ = -1.0;
    vec2 bestQ = vec2(0.0);
    for (int j = 0; j < 7; j++) {
      float jj = float(j);
      float xj = (jj - 0.5 * (M - 1.0)) * p_gap;
      vec2 q = vec2(W.x - xj, W.y - p_bh);
      float d = roundBoxD(q, vec2(p_bw, p_bh), p_bh * 0.34);
      if (jj < M - 0.5 && d < bestD) { bestD = d; bestJ = jj; bestQ = q; }
    }
    if (bestJ < 0.0) return vec4(0.0);
    vec3 cab = mix(c0, c1, 0.30 + 0.42 * clamp(bestQ.y / max(p_bh, 1e-4), 0.0, 1.0));
    float lip = mix(step(p_bh * 0.72, bestQ.y), smoothstep(p_bh * 0.60, p_bh * 0.78, bestQ.y), soft);
    cab = mix(cab, c1, lip * 0.55);
    float r = length(bestQ);
    float nr = clamp(r / max(p_face, 1e-4), 0.0, 1.0);
    float fd = r - p_face;
    float faceM = 1.0 - mix(step(0.0, fd), smoothstep(-p_bh * 0.06, p_bh * 0.06, fd), soft);
    float g = fract(nr * 3.0 - 0.2 + PLAY * 0.2);
    float ridge = mix(step(0.5, g), smoothstep(0.34, 0.72, g), soft);
    vec3 faceCol = mix(mix(c0, c1, 0.42), c2, 0.30 * (0.3 + 0.7 * ridge));
    float capM = 1.0 - mix(step(r, p_face * 0.34), smoothstep(p_face * 0.30, p_face * 0.38, r), soft);
    faceCol = mix(faceCol, mix(c2, c0, 0.35), capM * 0.85);
    vec3 col = mix(cab, faceCol, faceM);
    float seam = 1.0 - mix(step(p_bh * 0.12, abs(fd)), smoothstep(p_bh * 0.05, p_bh * 0.14, abs(fd)), soft);
    col = mix(col, c1, seam * 0.5);
    return vec4(inked(col, bestD), fillw(bestD, 0.15));
  }

  // ---- the lamps around each pool speaker cone, lighting left to right.
  float cov = 0.0;
  vec3 col = c0;
  float denom = max(M - 1.0, 1.0);
  for (int j = 0; j < 7; j++) {
    float jj = float(j);
    float onJ = step(jj, M - 0.5);
    float tj = 0.08 + 0.56 * (jj / denom) + (PLAY - 0.5) * 0.04;
    float lit = smoothstep(tj - 0.01, tj + 0.045, u) * (1.0 - smoothstep(tj + 0.15, tj + 0.32, u)) * onJ;
    lit = mix(lit, onJ * (0.55 + 0.25 * sin(U * 6.2831853 + jj * 1.7 + PLAY * 6.2831853)), p_calm);
    if (lit > 0.02) {
      float xj = (jj - 0.5 * (M - 1.0)) * p_gap;
      vec2 dq = vec2(W.x - xj, W.y - p_bh);
      float r = length(dq);
      if (soft > 0.5) {
        float rr = r / max(p_face * 1.85, 1e-4);
        float haloA = pow(clamp(1.0 - rr, 0.0, 1.0), 2.0) * lit * power * 0.85;
        float discR = p_face * (0.62 + 0.26 * clamp(lit, 0.0, 1.0));
        float discC = fillw(r - discR, 0.35) * clamp(lit * 1.35, 0.0, 1.0);
        float rimC = fillw(abs(r - discR) - max(p_face * 0.11, pxW * 0.95), 0.35) * clamp(lit * 1.1, 0.0, 1.0);
        float a = max(haloA, max(discC, rimC));
        vec3 lc = discC > 0.05 ? mix(c0, c1, 0.22)
          : (rimC > 0.05 ? c2 : mix(mix(c0, c1, smoothstep(0.0, 0.42, rr)), c2, smoothstep(0.45, 0.98, rr) * 0.7));
        if (a > cov) { cov = a; col = lc; }
      } else {
        float on = step(0.18, lit);
        float cA = fillw(r - p_face * 1.02, 0.35);
        float cB = fillw(r - p_face * 0.78, 0.35);
        float cC = fillw(r - p_face * 0.48, 0.32);
        float a = max(cA, max(cB, cC)) * on;
        vec3 lc = cC > 0.02 ? c0 : (cB > 0.02 ? c1 : c2);
        if (a > cov) { cov = a; col = lc; }
      }
    }
  }
  return vec4(col, cov);
}`,
});
