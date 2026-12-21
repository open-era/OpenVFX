import { defineShape } from '../core/define.ts';

// Shared silhouette for a conical glass flask: a tapered body with a rounded foot, a short neck and a rolled lip.
// uv spans -1..1; the flask stands on y = -0.83 and its lip tops out at y = 0.75.
const FLASK = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float flaskSdf(vec2 uv) {
  float slope = 0.4019608;
  float t = clamp(uv.y + 0.80, 0.0, 1.02);
  float w = 0.60 - slope * t + 0.022 * sin(t * 3.1415927);
  float dSide = (abs(uv.x) - w) / 1.07775;
  float dBot = -0.80 - uv.y;
  float r = 0.065;
  vec2 q = vec2(dSide + r, dBot + r);
  float dBody = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  dBody = max(dBody, uv.y - 0.22);
  float dNeck = sdRoundBox(uv - vec2(0.0, 0.46), vec2(0.165, 0.24), 0.03);
  float k = 0.07;
  float h = clamp(0.5 + 0.5 * (dNeck - dBody) / k, 0.0, 1.0);
  float d = mix(dNeck, dBody, h) - k * h * (1.0 - h);
  float dLip = sdRoundBox(uv - vec2(0.0, 0.72), vec2(0.248, 0.033), 0.03);
  float dLip2 = sdRoundBox(uv - vec2(0.0, 0.668), vec2(0.196, 0.020), 0.018);
  float dFoot = sdRoundBox(uv - vec2(0.0, -0.79), vec2(0.642, 0.042), 0.038);
  return min(min(min(d, dLip), dLip2), dFoot);
}
float flaskWidth(float y) {
  float t = clamp(y + 0.80, 0.0, 1.02);
  return 0.60 - 0.4019608 * t + 0.022 * sin(t * 3.1415927);
}
`;

export const beadFlaskGlass = defineShape({
  name: 'sinking-beads-flask-glass',
  about: 'The glass of a conical flask: a wall and rolled lip in c0, a diagonal reflection and foot glint in c1, a deeper tint in c2.',
  params: { wall: 0.046, sheen: 1 },
  glsl: `${FLASK}
vec4 shape(vec2 uv) {
  float d = flaskSdf(uv);
  float w = max(p_wall, 1.25 * PIXEL);
  float wall = abs(d + w) - w;
  float base = max(abs(d + 0.026) - 0.012, -0.66 - uv.y);
  float sh1 = max(abs(d + 0.155) - 0.021, max(uv.y - 0.06, -0.62 - uv.y));
  sh1 = max(sh1, uv.x + 0.01);
  float sh2 = max(abs(d + 0.132) - 0.013, max(abs(uv.y - 0.49) - 0.10, uv.x + 0.02));
  float shine = min(sh1, sh2);
  float lipTop = max(abs(uv.y - 0.744) - 0.007, abs(uv.x) - 0.225);
  float dAll = min(min(wall, base * 0.9), min(shine, lipTop));
  vec3 col = mix(c0, c2, smoothstep(-0.55, 0.35, uv.y) * 0.38);
  col = mix(col, c1, fillw(shine, 0.10) * p_sheen);
  col = mix(col, c1, fillw(base, 0.08) * 0.7);
  col = mix(col, c1, fillw(lipTop, 0.05) * 0.85);
  float a = max(max(fillw(wall, 0.18), fillw(base, 0.08)), max(fillw(shine, 0.10) * p_sheen, fillw(lipTop, 0.05) * 0.85));
  return vec4(inked(col, dAll * 2.2), a);
}`,
});

export const beadTonic = defineShape({
  name: 'sinking-beads-tonic',
  about: 'Glowing liquid in the flask: a rippling bright meniscus over a body that deepens toward the base and lights up from below.',
  params: { level: -0.106, wall: 0.046, phase: 0, wave: 0.010, glow: 0.7 },
  glsl: `${FLASK}
vec4 shape(vec2 uv) {
  float w = max(p_wall, 1.25 * PIXEL);
  float d = flaskSdf(uv);
  float waveY = p_level + p_wave * sin(uv.x * 16.0 + p_phase);
  float inside = d + 1.45 * w;
  float dLiq = max(inside, uv.y - waveY);
  float body = fillw(dLiq, 0.18);
  float depth = clamp((waveY - uv.y) / 0.62, 0.0, 1.0);
  float bottom = smoothstep(0.42, 1.0, depth);
  vec3 col = mix(c0, c2, 0.62 * depth);
  col *= 0.80;
  col = mix(col, c1, bottom * 0.14 * clamp(p_glow, 0.0, 2.0));
  col = mix(col, c2, smoothstep(-0.10, 0.0, inside) * 0.55);
  float caust = sin(uv.x * 25.0 + sin(uv.y * 9.5 + p_phase * 0.7) * 1.7 + p_phase * 0.4);
  caust = smoothstep(0.62, 0.96, caust) * smoothstep(0.10, 0.55, depth);
  col = mix(col, c1, caust * 0.09 * clamp(p_glow, 0.0, 2.0));
  float surf = max(abs(uv.y - waveY) - 0.008, inside);
  float surfA = fillw(surf, 0.05);
  col = mix(col, mix(c1, c0, 0.40), surfA);
  return vec4(col, max(body, surfA));
}`,
});

export const sinkingBeads = defineShape({
  name: 'sinking-beads',
  about: 'Glowing beads that drop just below a liquid surface, sway down trailing light and settle near the foot, each entry throwing a ripple.',
  params: {
    count: 6,
    size: 0.08,
    sink: 0.9,
    sway: 0.055,
    wake: 0.30,
    rate: 1,
    level: -0.106,
    glow: 1,
    gravity: 1,
    wind: 0,
  },
  glsl: `${FLASK}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float clip = fillw(max(flaskSdf(uv) + 0.045, uv.y - (p_level + 0.075)), 0.14);
  float surfW = flaskWidth(p_level);
  float grav = clamp(p_gravity, 0.0, 1.8);
  float span = 0.42 / max(0.45, p_rate);
  vec3 outCol = c1;
  float outA = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float r1 = hash21(vec2(PLAY * 91.7 + fi * 7.31 + 0.3, SEED * 37.1 + 1.7));
      float r2 = hash21(vec2(PLAY * 53.3 + fi * 11.7 + 3.1, SEED * 71.9 + 0.4));
      float r3 = hash21(vec2(PLAY * 77.1 + fi * 5.3 + 8.4, SEED * 29.3 + 2.2));
      float r4 = hash21(vec2(PLAY * 41.9 + fi * 13.9 + 1.9, SEED * 83.7 + 5.6));
      float startU = 0.05 + 0.26 * r1;
      float t = clamp((U - startU) / span, 0.0, 1.0);
      if (t > 0.0) {
        float born = smoothstep(0.0, 0.10, t);
        float g = t * t * (3.0 - 2.0 * t);
        float rAmt = p_size * (0.72 + 0.42 * r3) * born;
        float yStart = p_level - rAmt - 0.012;
        float yFloor = -0.755 + rAmt + 0.028 * r3;
        float depth = max(yStart - yFloor, 0.04);
        float gx = g * grav;
        float phase = r4 * 6.2831853;
        float drift = (r3 - 0.5) * 0.5;
        float sid = (r2 * 2.0 - 1.0) * 0.46 * surfW;
        float windShift = clamp(p_wind * (U * 3.0) * (U * 3.0), -0.07, 0.07);
        float y = yStart - depth * gx;
        float widen = 1.0 + 0.5 * smoothstep(0.15, 1.0, gx);
        float lim = max(0.02, flaskWidth(y) - rAmt - 0.052);
        float x = clamp(sid * widen + p_sway * (sin(gx * 5.6 + phase) + drift) * sin(gx * 1.5707963) + windShift, -lim, lim);
        vec2 head = vec2(x, y);
        float wakeNow = p_wake * (1.0 - 0.90 * smoothstep(0.68, 1.0, t));
        float travel = grav > 0.01 ? clamp(wakeNow / max(depth * grav, 0.02), 0.0, 0.95) : 0.0;
        float gt = clamp(gx - travel, 0.0, 1.0);
        float ty = yStart - depth * gt;
        float widenT = 1.0 + 0.5 * smoothstep(0.15, 1.0, gt);
        float limT = max(0.02, flaskWidth(ty) - rAmt * 0.6 - 0.052);
        float tx = clamp(sid * widenT + p_sway * (sin(gt * 5.6 + phase) + drift) * sin(gt * 1.5707963) + windShift, -limT, limT);
        vec2 tail = vec2(tx, ty);
        vec2 ab = head - tail;
        float h = clamp(dot(uv - tail, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
        float trailW = rAmt * 0.52 * pow(h, 0.85);
        float dTrail = length(uv - mix(tail, head, h)) - trailW;
        float trailA = fillw(dTrail, 0.12) * step(0.0005, gt);
        trailA *= mix(1.0, smoothstep(0.0, 0.45, h), soft);
        float coreW = rAmt * 0.20 * pow(h, 0.95);
        float dCore = length(uv - mix(tail, head, h)) - coreW;
        float coreA = fillw(dCore, 0.06) * step(0.0005, gt) * smoothstep(0.15, 0.60, h);
        vec3 trailCol = mix(c2, c1, smoothstep(0.05, 0.72, h));
        trailCol = mix(trailCol, c0, max(smoothstep(0.78, 1.0, h) * 0.8, coreA * 0.85));
        float rt = clamp(t / 0.34, 0.0, 1.0);
        float ringOn = step(0.004, t) * step(rt, 0.94);
        float ringR = (0.045 + 0.135 * rt) * (0.80 + 0.32 * r3);
        vec2 rq = vec2(uv.x - sid, (uv.y - (p_level + 0.006)) * 1.9);
        float dRing = abs(length(rq) - ringR) - 0.013 * (1.0 - 0.72 * rt);
        float ringA = fillw(dRing, 0.08) * ringOn;
        ringA *= mix(1.0, 1.0 - smoothstep(0.45, 0.95, rt), soft);
        vec2 oq = uv - head;
        float orn = length(oq) / max(rAmt, 1e-4);
        float dOrb = length(oq) - rAmt;
        float orbA = fillw(dOrb, 0.16) * born;
        float core = 1.0 - smoothstep(0.08, 0.62, orn);
        float rim = smoothstep(0.54, 0.90, orn);
        vec3 orbCol = mix(c1, c0, core);
        orbCol = mix(orbCol, c2, rim * 0.95);
        vec2 hq = (oq - vec2(-0.34, 0.36) * rAmt) / max(rAmt * 0.38, 1e-4);
        float glint = 1.0 - smoothstep(0.2, 1.0, length(hq));
        orbCol = mix(orbCol, c0, glint * 0.9);
        float haloOrb = soft * clamp(p_glow, 0.0, 2.0) * halo(max(dOrb, 0.0), rAmt * 2.0) * 0.32 * born;
        float haloTail = soft * clamp(p_glow, 0.0, 2.0) * halo(max(dTrail, 0.0), max(trailW * 1.3, 0.020)) * 0.18 * smoothstep(0.1, 0.9, h);
        float haloA = max(haloOrb, haloTail);
        float aPart = ringA;
        vec3 cPart = mix(c1, c0, 0.55);
        if (trailA > 0.0 || coreA > 0.0) {
          float ta = max(trailA, coreA);
          cPart = mix(cPart, trailCol, clamp(ta / max(aPart + ta, 1e-4), 0.0, 1.0));
          aPart = max(aPart, ta);
        }
        if (orbA > 0.0) {
          cPart = mix(cPart, orbCol, clamp(orbA, 0.0, 1.0));
          aPart = max(aPart, orbA);
        }
        if (haloA > 0.0) {
          cPart = mix(cPart, trailCol, clamp(haloA * (1.0 - orbA) * 0.55, 0.0, 1.0));
          aPart = max(aPart, haloA * 0.9);
        }
        if (aPart > outA) {
          outA = aPart;
          outCol = cPart;
        }
      }
    }
  }
  return vec4(outCol, clamp(outA * clip, 0.0, 1.0));
}`,
});

export const beadMotes = defineShape({
  name: 'sinking-beads-motes',
  about: 'Tiny suspended lights that drift down through the tonic, swelling in and shrinking away as they go.',
  params: { level: -0.106, wall: 0.046, phase: 0, glow: 0.7 },
  glsl: `${FLASK}
vec4 shape(vec2 uv) {
  float w = max(p_wall, 1.25 * PIXEL);
  float inside = flaskSdf(uv) + 1.55 * w;
  float top = p_level - 0.035;
  float clip = fillw(max(inside, uv.y - top), 0.12);
  vec3 outCol = c0;
  float outA = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float r1 = hash21(vec2(PLAY * 63.1 + fi * 9.7 + 0.7, SEED * 47.3 + 2.1));
    float r2 = hash21(vec2(PLAY * 31.7 + fi * 13.3 + 5.2, SEED * 59.9 + 0.8));
    float r3 = hash21(vec2(PLAY * 83.3 + fi * 5.1 + 1.4, SEED * 19.7 + 4.4));
    float t = fract(r2 + U * (0.16 + 0.14 * r3));
    float life = sin(3.1415927 * t);
    float y = mix(top, -0.73, t);
    float halfW = max(0.05, flaskWidth(y) - 0.11);
    float x = (r1 * 2.0 - 1.0) * halfW + 0.025 * sin(U * 5.0 + r3 * 6.2831853 + p_phase);
    x = clamp(x, -halfW, halfW);
    float rad = (0.013 + 0.011 * r3) * life * (0.82 + 0.22 * clamp(p_glow, 0.0, 2.0));
    float d = length(uv - vec2(x, y)) - rad;
    float m = fillw(d, 0.05) * clip;
    if (m > outA) {
      outA = m;
      outCol = mix(c0, c1, fract(r3 * 3.0) * 0.65);
    }
  }
  return vec4(outCol, outA);
}`,
});
