// Shapes for ambient.napkin-flaps-open: a folded linen napkin flapping open across a seated lap, the trousered
// lap it settles on, and the soft contact shadow beneath. All three share one 3/4 orthographic camera so they sit
// in the same space: the cloth is folded front-to-back about a hinge across the lap, the near half lifts like a
// wave and rolls forward over the knees, and every fragment is mapped through the 3D sheet and projected.
import { defineShape } from '../core/define.ts';

// Design space: 1 unit is one napkin half-width at size 1; x right, y up, z toward the viewer. The quad is drawn
// at QMAX design units so parameters and `scale` can grow the scene without clipping it.
const CAMERA = `
const float PI = 3.14159265;
const float Y0 = 0.26;
const float QMAX = 2.1;

vec2 camV(vec3 P, float ca, float sa, float cp, float sp, float off) {
  float xr = P.x * ca + P.z * sa;
  float zr = -P.x * sa + P.z * ca;
  return vec2(xr, P.y * cp - zr * sp - off);
}
float camD(vec3 P, float ca, float sa, float cp, float sp) {
  float zr = -P.x * sa + P.z * ca;
  return P.y * sp + zr * cp;
}
float lapVal(float x, float kx, float kw, float drape) {
  float d1 = (x - kx) / kw;
  float d2 = (x + kx) / kw;
  float env = 1.0 - smoothstep(kx + 1.05 * kw, kx + 1.7 * kw, abs(x));
  return Y0 + drape * env * (exp(-d1 * d1) + exp(-d2 * d2));
}
`;

const SHADE = `
// Two-sided cloth shading: lit from the upper left front, pushed into flat bands in cel styles.
vec3 clothCol(float lit, float stripe, float crease, float weave, float cel, vec3 cA, vec3 cB, vec3 cC) {
  float l = clamp(lit, 0.0, 1.0);
  if (cel > 0.5) l = floor(l * 3.0 + 0.5) / 3.0;
  vec3 dye = mix(cB, cA, l);
  dye = mix(dye, cC, clamp(stripe, 0.0, 1.0));
  dye *= 1.0 - 0.34 * crease;
  dye *= 1.0 - 0.05 * weave;
  dye *= 0.9 + 0.1 * l;
  return dye;
}
// Border stripe, hem line, centre-fold crease and fine weave. s runs 0 at the fold to 1 at the free hem,
// u across the cloth from -1 to 1.
vec3 napkinPattern(float s, float u, float lit, float stripeW, float cel, vec3 cA, vec3 cB, vec3 cC) {
  float edge = min((1.0 - s) * 0.9, 1.0 - abs(u));
  float gap = 0.028;
  float band = 0.0;
  if (stripeW > 0.006) {
    band = smoothstep(gap, gap + 0.012, edge) * (1.0 - smoothstep(gap + stripeW, gap + stripeW + 0.012, edge));
  }
  float crease = exp(-pow(abs(s / 0.06), 2.0));
  float weave = (0.5 + 0.5 * sin(u * 96.0 + s * 9.0) * sin(s * 48.0 - u * 8.0)) * (1.0 - cel);
  return clothCol(lit, band, crease, weave, cel, cA, cB, cC);
}
`;

export const napkinCloth = defineShape({
  name: 'napkin-flaps-open-cloth',
  about: 'A square linen napkin folded in half across a lap: the near half lifts in 3D like a curved wave about the fold across the lap, rolls forward over the knees with ripples and edge flutter, and settles flat with a woven border.',
  params: { half: 0, fold: 0, lag: 0, wave: 0, flut: 0, stripe: 0.12, size: 1, drape: 0.28, knee: 1, turn: 0.22, tilt: 0.6, thick: 0.035, solid: 0 },
  glsl: `${CAMERA}${SHADE}

// Vertical bend of the cloth over the lap, in cloth units (s = 0 at the fold, 1 at the free hem; u across).
float bendAt(float u, float s, float size, float wave, float flut, float lag) {
  float sb = clamp(s, 0.0, 1.0);
  float raw = lag * pow(sb, 1.15) * (0.85 + 0.15 * sin(2.3 * u + 0.7))
    + wave * pow(sb, 1.25) * sin(6.2831853 * 1.35 * sb - 11.0 * T + 1.1 * u + 0.5)
    + flut * sb * sb * sin(4.6 * u - 9.5 * T + 1.7 * sb)
    + 0.018 * size * sb * sin(2.9 * u + 4.0 * T + 1.0);
  float cap = 0.95 * size;
  raw = raw * cap / sqrt(cap * cap + raw * raw);
  return raw
    - 0.09 * size * smoothstep(0.72, 1.0, abs(u))
    - 0.05 * size * smoothstep(0.86, 1.0, sb);
}

// Vertical bend of the resting far half (base); weaker ripples and no trailing curl.
float baseBend(float u, float s, float size, float wave, float flut) {
  float sb = clamp(s, 0.0, 1.0);
  float raw = wave * 0.55 * pow(sb, 1.15) * sin(6.2831853 * 1.05 * sb - 10.0 * T + 0.9 * u + 1.3)
    + flut * 0.35 * sb * sb * sin(4.2 * u - 8.0 * T + 2.2 * sb)
    + 0.016 * size * sb * sin(3.1 * u + 3.4 * T + 0.4);
  float cap = 0.85 * size;
  raw = raw * cap / sqrt(cap * cap + raw * raw);
  return raw
    - 0.09 * size * smoothstep(0.72, 1.0, abs(u))
    - 0.05 * size * smoothstep(0.86, 1.0, sb);
}

// World position of the swinging near half at cloth coords (u across, s from the fold to the free hem).
vec3 flapPos(float u, float s, float size, float kx, float kw, float drape, float fold, float lag, float wave, float flut, float thick) {
  float Lx = size;
  float Lz = 0.9 * size;
  float x = u * Lx;
  float h0 = lapVal(x, kx, kw, drape);
  float d = s * Lz;
  float b = bendAt(u, s, size, wave, flut, lag);
  float cf = cos(fold);
  float sf = sin(fold);
  float z = d * cf + b * sf;
  float yRaw = h0 + d * sf + b * cf;
  float yRest = h0 + thick * smoothstep(0.0, 0.15, s);
  float dd = yRaw - yRest;
  float y = yRest + 0.5 * (dd + sqrt(dd * dd + 0.0009));
  return vec3(x, y, z);
}

// The point of the folded sheet that projects to screen x = px at cloth coordinate s, with u refined to match.
vec4 flapSlice(float px, float s, float ca, float sa, float size, float kx, float kw, float drape, float fold, float lag, float wave, float flut, float thick) {
  float Lx = size;
  float Lz = 0.9 * size;
  float cf = cos(fold);
  float sf = sin(fold);
  float d = s * Lz;
  float u = px / max(Lx * ca, 0.05);
  float b = bendAt(u, s, size, wave, flut, lag);
  float z = d * cf + b * sf;
  float x = (px - z * sa) / ca;
  u = x / Lx;
  b = bendAt(u, s, size, wave, flut, lag);
  z = d * cf + b * sf;
  x = (px - z * sa) / ca;
  u = x / Lx;
  float h0 = lapVal(x, kx, kw, drape);
  float yRaw = h0 + d * sf + b * cf;
  float yRest = h0 + thick * smoothstep(0.0, 0.15, s);
  float dd = yRaw - yRest;
  float y = yRest + 0.5 * (dd + sqrt(dd * dd + 0.0009));
  return vec4(x / Lx, y, z, x);
}

// Find the cloth point of the flap under a screen pixel: trace the sheet along s at this screen x and take the
// front-most crossing. Returns (s, u, depth, hit).
vec4 flapHit(vec2 p, float ca, float sa, float cp, float sp, float off, float size, float kx, float kw, float drape, float fold, float lag, float wave, float flut, float thick) {
  float Lx = size;
  float Lz = 0.9 * size;
  float bestS = -1.0;
  float bestU = 0.0;
  float bestDep = -1e9;
  float bestLo = 0.0;
  float bestHi = 0.0;
  float bestPy = 0.0;
  float prevS = 0.0;
  vec4 PL = flapSlice(p.x, 0.0, ca, sa, size, kx, kw, drape, fold, lag, wave, flut, thick);
  float prevPy = PL.y * cp + PL.w * sa * sp - PL.z * ca * sp - off;
  for (int k = 1; k <= 8; k++) {
    float s1 = float(k) / 8.0;
    vec4 P1 = flapSlice(p.x, s1, ca, sa, size, kx, kw, drape, fold, lag, wave, flut, thick);
    float py1 = P1.y * cp + P1.w * sa * sp - P1.z * ca * sp - off;
    float dg = py1 - prevPy;
    if (abs(dg) > 1e-6) {
      float tt = (p.y - prevPy) / dg;
      if (tt >= 0.0 && tt <= 1.0) {
        float ss = clamp(prevS + (s1 - prevS) * tt, 0.0, 1.0);
        vec4 Pc = flapSlice(p.x, ss, ca, sa, size, kx, kw, drape, fold, lag, wave, flut, thick);
        float uc = Pc.x;
        if (abs(uc) <= 1.04) {
          float dep = Pc.y * sp + (-Pc.w * sa + Pc.z * ca) * cp;
          if (dep > bestDep) {
            bestDep = dep;
            bestS = ss;
            bestU = uc;
            bestLo = prevS;
            bestHi = s1;
            bestPy = prevPy + dg * tt;
          }
        }
      }
    }
    prevS = s1;
    prevPy = py1;
  }
  if (bestS >= 0.0) {
    float eps = 0.02;
    float sA = clamp(bestS - eps, bestLo, bestHi);
    float sB = clamp(bestS + eps, bestLo, bestHi);
    vec4 PA = flapSlice(p.x, sA, ca, sa, size, kx, kw, drape, fold, lag, wave, flut, thick);
    float pyA = PA.y * cp + PA.w * sa * sp - PA.z * ca * sp - off;
    vec4 PB = flapSlice(p.x, sB, ca, sa, size, kx, kw, drape, fold, lag, wave, flut, thick);
    float pyB = PB.y * cp + PB.w * sa * sp - PB.z * ca * sp - off;
    float slope = (pyB - pyA) / max(sB - sA, 1e-4);
    if (abs(slope) > 1e-4) {
      bestS = clamp(bestS + (p.y - pyA) / slope, bestLo, bestHi);
      vec4 PC = flapSlice(p.x, bestS, ca, sa, size, kx, kw, drape, fold, lag, wave, flut, thick);
      bestU = PC.x;
    }
  }
  return vec4(bestS, bestU, bestDep, bestS >= 0.0 ? 1.0 : 0.0);
}

vec4 shape(vec2 uv) {
  vec2 p = uv * QMAX;
  float psz = max(p_size, 0.3);
  float ca = cos(p_turn);
  float sa = sin(p_turn);
  float cp = cos(p_tilt);
  float sp = sin(p_tilt);
  float off = 0.465 * psz;
  float kx = 0.58 * p_knee * psz;
  float kw = 0.46 * psz;
  float Lx = psz;
  float Lz = 0.9 * psz;
  float drape = p_drape;
  float cel = max(step(0.5, p_solid), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float stripeW = p_stripe;
  vec3 LGT = normalize(vec3(-0.55, 0.80, 0.35));
  vec3 V = normalize(vec3(-sa * cp, sp, ca * cp));

  if (p_half > 0.5) {
    // -------- flap (near half): folded over the far half, then lifts and rolls forward across the lap
    vec4 h = flapHit(p, ca, sa, cp, sp, off, psz, kx, kw, drape, p_fold, p_lag, p_wave, p_flut, p_thick);
    if (h.w < 0.5) return vec4(c0, 0.0);
    float s = clamp(h.x, 0.0, 1.0);
    float u = clamp(h.y, -1.05, 1.05);
    float dUnits = max((abs(u) - 1.0) * Lx, max(-s * Lz, (s - 1.0) * Lz));
    float duv = dUnits / QMAX;
    float dInk = max((abs(u) - 1.0) * Lx, (s - 1.0) * Lz) / QMAX;
    float hs = 0.025;
    float hu = 0.025;
    vec3 Pc = flapPos(u, s, psz, kx, kw, drape, p_fold, p_lag, p_wave, p_flut, p_thick);
    vec3 Pu0 = flapPos(max(u - hu, -1.0), s, psz, kx, kw, drape, p_fold, p_lag, p_wave, p_flut, p_thick);
    vec3 Pu1 = flapPos(min(u + hu, 1.0), s, psz, kx, kw, drape, p_fold, p_lag, p_wave, p_flut, p_thick);
    vec3 Ps0 = flapPos(u, max(s - hs, 0.0), psz, kx, kw, drape, p_fold, p_lag, p_wave, p_flut, p_thick);
    vec3 Ps1 = flapPos(u, min(s + hs, 1.0), psz, kx, kw, drape, p_fold, p_lag, p_wave, p_flut, p_thick);
    vec3 N = normalize(cross(Ps1 - Ps0, Pu1 - Pu0));
    if (dot(N, V) < 0.0) N = -N;
    float diff = dot(N, LGT);
    float lit = clamp(0.5 + 0.56 * diff, 0.0, 1.0);
    float under = smoothstep(0.0, 0.5, -cos(p_fold));
    lit *= 1.0 - 0.34 * under;
    vec3 dye = napkinPattern(s, u, lit, stripeW, cel, c0, c1, c2);
    return vec4(inked(dye, dInk), fill(duv * 2.2));
  }

  // -------- base (far half): resting over the lap from the start, rippling when the flap lands
  float syw = p.y + off;
  float A = syw + p.x * sp * ca / sa;
  float Kf = sa / sp;
  float x = (A - Y0 * cp) * Kf;
  for (int i = 0; i < 5; i++) {
    float zz = (p.x - x * ca) / sa;
    float yy = lapVal(x, kx, kw, drape) + baseBend(x / Lx, -zz / Lz, psz, p_wave, p_flut);
    x = mix(x, (A - yy * cp) * Kf, 0.7);
  }
  float z = (p.x - x * ca) / sa;
  float u = x / Lx;
  float s = -z / Lz;
  float y = lapVal(x, kx, kw, drape) + baseBend(u, s, psz, p_wave, p_flut);
  float dUnits = max((abs(u) - 1.0) * Lx, max(z, -z - Lz));
  float duv = dUnits / QMAX;
  float dInk = max((abs(u) - 1.0) * Lx, -z - Lz) / QMAX;
  float h = 0.03 * psz;
  float dydu = (baseBend(u + 0.03, s, psz, p_wave, p_flut) - baseBend(u - 0.03, s, psz, p_wave, p_flut)) / (0.06 * Lx);
  float dyds = (baseBend(u, s + 0.03, psz, p_wave, p_flut) - baseBend(u, s - 0.03, psz, p_wave, p_flut)) / (0.06 * Lz);
  float dydx = dydu + (lapVal(x + h, kx, kw, drape) - lapVal(x - h, kx, kw, drape)) / (2.0 * h);
  float dydz = -dyds;
  vec3 N = normalize(vec3(-dydx, 1.0, -dydz));
  float diff = dot(N, LGT);
  float lit = clamp(0.5 + 0.56 * diff, 0.0, 1.0);
  vec3 dye = napkinPattern(s, u, lit, stripeW, cel, c0, c1, c2);
  return vec4(inked(dye, dInk), fill(duv * 2.2));
}
`,
});

export const trouserLap = defineShape({
  name: 'napkin-flaps-open-lap',
  about: 'A seated lap in 3D: two rounded trousered thighs running toward the viewer with a centre valley, a tall front face and a seam between the knees.',
  params: { size: 1, drape: 0.28, knee: 1, turn: 0.22, tilt: 0.6, solid: 0 },
  glsl: `${CAMERA}
vec4 shape(vec2 uv) {
  vec2 p = uv * QMAX;
  float psz = max(p_size, 0.3);
  float ca = cos(p_turn);
  float sa = sin(p_turn);
  float cp = cos(p_tilt);
  float sp = sin(p_tilt);
  float off = 0.465 * psz;
  float kx = 0.58 * p_knee * psz;
  float kw = 0.46 * psz;
  float drape = p_drape;
  float xLap = 1.24 * psz;
  float zNear = 1.15 * psz;
  float zFar = -0.94 * psz;
  float yBot = -0.1 * psz;
  float syw = p.y + off;
  float cel = max(step(0.5, p_solid), 1.0 - smoothstep(0.1, 0.4, EDGE));
  vec3 LGT = normalize(vec3(-0.55, 0.80, 0.35));

  // Top face: solve the lap surface height under this pixel.
  float A = syw + p.x * sp * ca / sa;
  float Kf = sa / sp;
  float x = (A - Y0 * cp) * Kf;
  for (int i = 0; i < 4; i++) {
    float yy = lapVal(x, kx, kw, drape);
    x = mix(x, (A - yy * cp) * Kf, 0.7);
  }
  float yT = lapVal(x, kx, kw, drape);
  float zT = (p.x - x * ca) / sa;
  float dTop = max(max(abs(x) - xLap, zFar - zT), zT - zNear);

  // Front face at z = zNear.
  float xF = (p.x - zNear * sa) / ca;
  float zrF = -xF * sa + zNear * ca;
  float yF = (syw + zrF * sp) / cp;
  float yLapF = lapVal(xF, kx, kw, drape);
  float dFront = max(max(abs(xF) - xLap, max(yBot - yF, yF - yLapF)), 0.0);
  float d = min(dTop, dFront);
  float duv = d / QMAX;

  vec3 col;
  if (yF <= yLapF && abs(xF) <= xLap && dFront <= 0.0) {
    float windF = exp(-pow(abs((xF - kx) / kw), 2.0)) + exp(-pow(abs((xF + kx) / kw), 2.0));
    float seamF = exp(-pow(abs(xF / (0.05 * psz)), 2.0));
    float litF = (0.12 + 0.52 * windF + 0.14 * (yF - yBot) / max(yLapF - yBot, 0.2)) * (1.0 - 0.55 * seamF);
    if (cel > 0.5) litF = floor(clamp(litF, 0.0, 1.0) * 3.0 + 0.5) / 3.0;
    col = mix(c1, c0, clamp(litF, 0.0, 1.0));
    col *= 1.0 - 0.3 * seamF;
    col = mix(col, c2, 0.4 * seamF);
  } else {
    float k1 = exp(-pow(abs((x - kx) / kw), 2.0));
    float k2 = exp(-pow(abs((x + kx) / kw), 2.0));
    float dydx = drape * (-2.0 * (x - kx) / (kw * kw) * k1 - 2.0 * (x + kx) / (kw * kw) * k2);
    vec3 N = normalize(vec3(-dydx, 1.0, 0.0));
    float diff = dot(N, LGT);
    float wind = k1 + k2;
    float ao = 0.4 + 0.6 * smoothstep(0.0, 0.5, wind);
    float frontFade = 0.84 + 0.16 * clamp((zT - zFar) / max(zNear - zFar, 0.1), 0.0, 1.0);
    float seam = exp(-pow(abs(x / (0.05 * psz)), 2.0));
    float foldLine = (0.5 + 0.5 * sin((zT / psz) * 7.2 + 0.8 * sin((x / psz) * 4.0))) * smoothstep(0.12, 0.42, wind);
    float litT = clamp((0.5 + 0.6 * diff) * ao * frontFade, 0.0, 1.0);
    litT *= 1.0 - 0.42 * seam;
    litT *= 1.0 - 0.1 * foldLine;
    if (cel > 0.5) litT = floor(litT * 3.0 + 0.5) / 3.0;
    col = mix(c1, c0, clamp(litT, 0.0, 1.0));
    col *= 1.0 - 0.25 * seam;
    col = mix(col, c2, 0.35 * seam);
  }
  return vec4(inked(col, duv), fill(duv * 2.2));
}
`,
});

export const lapShadow = defineShape({
  name: 'napkin-flaps-open-shadow',
  about: 'A soft flattened contact shadow under the lap: a crisp cel ellipse in flat styles and a translucent dark pool in soft ones.',
  params: { radius: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float soft = step(0.2, EDGE);
  float rim = clamp(1.0 - r / max(p_radius, 0.1), 0.0, 1.0);
  vec3 col = c0 * (0.26 + 0.22 * rim);
  float a = fill(d) * mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.55, rim), soft);
  return vec4(col, a);
}`,
});
