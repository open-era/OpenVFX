import { defineShape } from '../core/define.ts';

// Layout and timing shared by the shader and the effect builder.
export const MARSH = {
  waterY: -0.55,
  t0: 0.45,
  inDur: 0.32,
  outStagger: 0.18,
  outDur: 0.32,
  sceneOut: 0.42,
  poolDepth: 1.25,
} as const;

export const marshScene = defineShape({
  name: 'numbered-marsh-lights',
  about: 'A shallow marsh pool with a reed bank, and a row of hovering wisps that bloom in sequence.',
  params: {
    layer: 0, count: 5, spacing: 1.45, arch: 0.32, hover: 0.95, size: 0.62,
    glow: 1, sweep: 1.7, hold: 1.25, reeds: 6, seed: 0, calm: 0,
  },
  glsl: `
const float WATER_Y = -0.55;
const float T0 = 0.45;
const float IN_DUR = 0.32;
const float OUT_STAGGER = 0.18;
const float OUT_DUR = 0.32;
const float SCENE_OUT = 0.42;
const float POOL_DEPTH = 1.5;
const float PI = 3.14159265;

float easeOutCubic(float x) {
  x = clamp(x, 0.0, 1.0);
  float q = 1.0 - x;
  return 1.0 - q * q * q;
}
float easeInOut(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
float capsuleDist(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float nearestLight(float x) {
  float n = max(p_count, 2.0);
  return clamp(floor(x / max(p_spacing, 0.1) + (n - 1.0) * 0.5 + 0.5), 0.0, n - 1.0);
}

struct Wisp {
  vec2 pos;
  float f;
  float heat;
  float scale;
  float phase;
  float age;
  float h;
};

Wisp wispInfo(float fi, float tm) {
  float n = max(p_count, 2.0);
  float f = fi / (n - 1.0);
  float h = hash21(vec2(fi + 1.0, p_seed * 17.0 + 3.0));
  float phase = h * 6.2831853;
  float x = (fi - (n - 1.0) * 0.5) * p_spacing;
  float archY = p_arch * (1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0));
  float calmK = 1.0 - p_calm;
  float bob = calmK * (0.045 * sin(tm * 1.45 + phase) + 0.02 * sin(tm * 2.5 + phase * 1.7));
  float y = WATER_Y + p_hover + archY + bob;
  float tIn = T0 + f * p_sweep + calmK * 0.035 * (h - 0.5);
  float tOut = T0 + p_sweep + p_hold + (1.0 - f) * OUT_STAGGER;
  float scIn = clamp((tm - tIn) / IN_DUR, 0.0, 1.0);
  float inK = easeOutCubic(scIn);
  float pop = 1.0;
  if (p_calm < 0.5) {
    pop = 1.0 + 0.32 * sin(PI * scIn) * (1.0 - scIn);
  }
  float outK = 1.0 - easeInOut(clamp((tm - tOut) / OUT_DUR, 0.0, 1.0));
  float heat = inK * outK;
  Wisp w;
  w.pos = vec2(x + calmK * 0.03 * sin(tm * 0.9 + phase), y);
  w.f = f;
  w.heat = heat;
  w.scale = heat * pop;
  w.phase = phase;
  w.age = tm - tIn;
  w.h = h;
  return w;
}

float sceneOpen(float tm) {
  return easeOutCubic(clamp(tm / 0.5, 0.0, 1.0));
}
float sceneLife(float tm) {
  float tEnd = T0 + p_sweep + p_hold + OUT_STAGGER + OUT_DUR;
  return easeInOut(clamp((tEnd - tm) / SCENE_OUT, 0.0, 1.0));
}

vec4 poolLayer(vec2 q, float tm, float S) {
  float open = sceneOpen(tm);
  float life = sceneLife(tm);
  float grow = easeOutCubic(clamp((tm - 0.05) / 0.42, 0.0, 1.0));
  float sy = grow * life;
  if (open < 0.01 || sy < 0.01) {
    return vec4(0.0);
  }
  float halfRow = (max(p_count, 2.0) - 1.0) * 0.5 * p_spacing;
  float poolHalf = halfRow + p_size * 1.5 + 0.55;
  vec2 pq = vec2(q.x / max(open, 1e-3), WATER_Y + (q.y - WATER_Y) / max(sy, 1e-3));
  float wave = 0.035 * sin(pq.x * 2.1 + tm * 0.8) + 0.018 * sin(pq.x * 4.7 - tm * 1.25);
  float top = WATER_Y + wave;
  float yy = pq.y - top;
  float bed = 0.08 * sin(pq.x * 1.9 + p_seed * 7.0) + 0.04 * sin(pq.x * 3.7 - p_seed * 3.0);
  vec2 bp = vec2(pq.x / max(poolHalf, 0.2), (yy + bed) / POOL_DEPTH);
  float dp = max((length(bp) - 1.0) * POOL_DEPTH, yy);
  float body = fillw(dp / S, 0.45);
  if (body < 0.002) {
    return vec4(0.0);
  }
  float deep = smoothstep(0.0, 1.0, -yy);
  vec3 col = mix(c0, mix(c0, c1, 0.45), deep);
  float surface = 1.0 - smoothstep(0.0, 0.24, -yy);
  col = mix(col, c2, surface * 0.72);
  float rimD = abs(yy + 0.03 + 0.022 * sin(pq.x * 3.3 + tm * 1.1)) - 0.028;
  float rim = fillw(rimD / S, 0.05);
  col = mix(col, mix(c2, c1, 0.2), rim);
  float rip = sin(pq.x * 1.4 + yy * 17.0 + tm * 1.5);
  col = mix(col, mix(c0, c2, 0.3), 0.18 * smoothstep(0.0, 0.9, rip));

  float hr = p_size * (1.25 + 0.7 * p_glow);
  float spill = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count - 0.5) {
      Wisp w = wispInfo(float(i), tm);
      float dd = length(vec2(pq.x - w.pos.x, yy * 0.85));
      spill = max(spill, w.heat * halo(dd, hr));
      float rw = p_size * (0.26 + 0.10 * w.h);
      float rh = p_size * (0.78 + 0.25 * w.h);
      vec2 rq = vec2((pq.x - w.pos.x - 0.04 * sin(tm * 1.6 + w.phase)) / rw, (yy + 0.16 + rh * 0.78) / rh);
      float reflD = (length(rq) - 1.0) * min(rw, rh);
      float bands = 0.5 + 0.5 * sin(yy * 15.0 - tm * 2.4 + w.phase + w.h * 5.0);
      float reflMask = fillw(reflD / S, 0.12) * smoothstep(0.05, 0.85, w.heat) * (0.5 + 0.5 * bands);
      col = mix(col, mix(c2, c1, 0.25 + 0.4 * bands), reflMask);
      float age = w.age;
      if (age > 0.0 && age < 0.7) {
        float e = clamp(age / 0.7, 0.0, 1.0);
        float rr = p_size * (0.55 + (1.0 + 0.75 * p_glow) * easeOutCubic(e));
        float thick = p_size * 0.10 * (1.0 - e) + 0.012;
        vec2 riq = vec2(pq.x - w.pos.x, (yy + 0.04) / 0.34);
        float rD = (abs(length(riq) - rr) - thick) * 0.34;
        float ring = fillw(rD / S, 0.06);
        col = mix(col, mix(c2, c1, 0.2), ring);
      }
    }
  }
  float glint = smoothstep(0.45, 0.95,
    sin(pq.x * 4.7 + yy * 19.0 + p_seed * 9.0 + tm * 1.2) * sin(pq.x * 2.3 - yy * 11.0 - tm * 0.8));
  col = mix(col, c2, 0.55 * glint * spill * (0.4 + 0.6 * p_glow));
  vec4 res = vec4(inked(col, dp / S * 1.2), body);
  float glowA = EDGE * 0.35 * spill;
  if (glowA > res.a) {
    res = vec4(mix(c2, c1, 0.3), glowA);
  }
  return res;
}

vec4 reedLayer(vec2 q, float tm, float S) {
  float grow = easeOutCubic(clamp((tm - 0.04) / 0.6, 0.0, 1.0));
  float life = sceneLife(tm);
  float k = grow * life;
  if (k < 0.01) {
    return vec4(0.0);
  }
  float halfRow = (max(p_count, 2.0) - 1.0) * 0.5 * p_spacing;
  float spanX = halfRow + p_size * 1.1 + 0.25;
  float nReeds = max(p_reeds, 1.0);
  float calmK = 1.0 - p_calm;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) < nReeds - 0.5) {
      float idx = float(i);
      float h1 = hash21(vec2(idx + 1.0, p_seed * 23.0 + 1.0));
      float h2 = hash21(vec2(idx + 8.0, p_seed * 31.0 + 2.0));
      float h3 = hash21(vec2(idx + 14.0, p_seed * 41.0 + 3.0));
      float frac = (idx + 0.18 + 0.64 * h1) / nReeds;
      float baseX = (frac * 2.0 - 1.0) * spanX;
      float topH = (1.0 + 0.85 * h2) * k;
      float lean = ((h3 * 2.0 - 1.0) * 0.26
        + calmK * (0.07 + 0.07 * h2) * sin(tm * (1.2 + 0.6 * h3) + h1 * 6.2831)) * k;
      vec2 base = vec2(baseX, WATER_Y - 0.05);
      vec2 tip = vec2(baseX + lean, WATER_Y + topH);
      float dStem = capsuleDist(q, base, tip, 0.062 + 0.045 * h3);
      float aStem = fillw(dStem / S, 0.08);
      vec2 leafStart = mix(base, tip, 0.3);
      vec2 leafTip = vec2(baseX + (h2 * 2.0 - 1.0) * (0.24 + 0.2 * h1) * k + lean * 0.45,
        WATER_Y + topH * (0.62 + 0.24 * h1));
      float dLeaf = capsuleDist(q, leafStart, leafTip, 0.048 + 0.03 * h1);
      float aLeaf = fillw(dLeaf / S, 0.06);
      float dHead = capsuleDist(q, mix(base, tip, 0.82), tip, 0.105 + 0.05 * h2);
      float aHead = fillw(dHead / S, 0.08) * step(0.42, h3);
      float a = max(max(aStem, aLeaf), aHead);
      if (a > 0.002) {
        Wisp w = wispInfo(nearestLight(baseX), tm);
        float dx = abs(baseX - w.pos.x);
        float fall = 1.0 / (1.0 + dx * dx * 1.5);
        float up = smoothstep(WATER_Y, WATER_Y + 1.1, q.y);
        float lit = clamp(w.heat * (0.3 + 0.7 * fall) * (0.4 + 0.6 * up), 0.0, 1.0);
        float along = clamp((q.y - WATER_Y) / max(topH, 0.3), 0.0, 1.0);
        vec3 stemCol = mix(c0, c1, 0.34 + 0.5 * lit + 0.16 * along);
        vec3 leafCol = mix(c0, c1, 0.4 + 0.42 * lit + 0.12 * along);
        vec3 headCol = mix(c1, c2, 0.4 + 0.5 * lit);
        vec3 rgb = mix(stemCol, leafCol, aLeaf);
        rgb = mix(rgb, headCol, aHead);
        if (a > acc.a) {
          acc = vec4(rgb, a);
        }
      }
    }
  }
  return acc;
}

vec4 wispLayer(vec2 q, float tm, float S) {
  float calmK = 1.0 - p_calm;
  float hr = p_size * (1.25 + 0.7 * p_glow);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count - 0.5) {
      Wisp w = wispInfo(float(i), tm);
      if (w.scale > 0.004) {
        float r = p_size * max(w.scale, 0.001);
        vec2 v = (q - w.pos) / r;
        float sway = calmK * 0.15 * sin(tm * 3.2 + w.phase) + calmK * 0.05 * sin(tm * 1.3 + w.f * 9.0);
        float belly = length(v * vec2(1.0, 0.94)) - 0.62;
        float tuft = length((v - vec2(0.05 * sway, 0.44)) * vec2(1.75, 1.28)) - 0.33;
        float tail = length((v - vec2(-0.07 * sway, -0.48)) * vec2(1.85, 1.05)) - 0.28;
        float dv = min(belly, min(tuft, tail));
        float dw = dv * r;
        float duv = dw / S;
        float rN = length(v * vec2(1.0, 0.9));
        vec3 paint = mix(c1, c0, smoothstep(0.12, 0.58, rN));
        paint = mix(paint, c1, smoothstep(0.18, 0.55, v.y) * 0.35);
        float hd = (length((v - vec2(0.0, -0.04)) * vec2(1.0, 1.06)) - 0.26) * r / S;
        paint = mix(paint, c2, fillw(hd, 0.12));
        float glintD = (length((v - vec2(-0.13, 0.14 + 0.05 * sway)) * vec2(1.7, 2.0)) - 0.10) * r / S;
        paint = mix(paint, c2, fillw(glintD, 0.07) * 0.65);
        vec3 inkPaint = inked(paint, duv * 1.8);
        float bodyA = fillw(duv, 0.24);
        float dc = length(q - w.pos);
        float glowA = EDGE * (0.28 + 0.34 * w.heat) * halo(dc, hr);
        vec3 glowCol = mix(c1, c2, 0.55);
        vec3 rgb = mix(glowCol, inkPaint, bodyA);
        float a = max(bodyA, glowA);
        if (w.age > 0.0 && w.age < 0.6) {
          float e = clamp(w.age / 0.6, 0.0, 1.0);
          float rr = r * (1.0 + (0.3 + 0.25 * p_glow) * easeOutCubic(e));
          float thick = r * 0.09 * (1.0 - e) + 0.01;
          float rd = abs(length(q - w.pos) - rr) - thick;
          float ringA = fillw(rd / S, 0.07);
          rgb = mix(rgb, mix(c2, c1, e), ringA);
          a = max(a, ringA);
        }
        if (a > acc.a) {
          acc = vec4(rgb, a);
        }
      }
    }
  }
  return acc;
}

vec4 shape(vec2 uv) {
  float S = max(SIZE.x, 1e-4);
  vec2 q = uv * SIZE;
  if (p_layer < 0.5) {
    return poolLayer(q, T, S);
  }
  if (p_layer < 1.5) {
    return reedLayer(q, T, S);
  }
  return wispLayer(q, T, S);
}`,
});
