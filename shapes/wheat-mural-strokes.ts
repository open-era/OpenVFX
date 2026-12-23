import { defineShape } from '../core/define.ts';

// The plaster wall the mural is painted on: pale lime plaster with soft trowel sweeps, faint stains and a ragged
// hand-cut edge, revealed from the foot upward at the start and brushed away diagonally at the end.
export const plasterWall = defineShape({
  name: 'wheat-mural-wall',
  about: 'A pale lime-plaster wall panel with trowel sweeps, faint warm stains and a ragged hand-cut edge.',
  params: { seed: 1, presence: 1, erase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv * vec2(ASPECT, 1.0);
  float seed = p_seed;
  float big = fbm(pt * 1.8 + seed * 0.7);
  float mid = vnoise(pt * 5.0 - seed * 1.3);
  float grain = vnoise(pt * 44.0 + seed * 2.1);
  float trowel = vnoise(vec2(pt.x * 2.2 + pt.y * 1.4, pt.y * 11.0 - pt.x * 3.2) + seed * 0.9);
  float chip = (vnoise(pt * 17.0 + seed) - 0.5) * 0.028 + (vnoise(pt * 43.0 - seed) - 0.5) * 0.012;
  float d = max(abs(pt.x) - 1.05, abs(pt.y) - 0.955) + chip;
  // Reveal from the foot upward, ragged along the brush front.
  float rise = clamp((pt.y + 1.0) * 0.5 + (vnoise(vec2(pt.x * 6.0, pt.y * 4.0) + seed) - 0.5) * 0.12, 0.0, 1.0) * 0.94;
  d = max(d, (rise - p_presence) * 2.4);
  // Diagonal dry-brush wipe away at the end.
  float cut = uv.x * 0.78 + uv.y * 0.62 + (vnoise(uv * 6.0 + seed * 1.7) - 0.5) * 0.26;
  d = max(d, cut - mix(1.95, -1.95, p_erase));
  vec3 plaster = mix(c0, c1, 0.16 + 0.36 * big + 0.14 * mid);
  plaster *= 0.88 + 0.09 * grain + 0.08 * mid;
  plaster = mix(plaster, c0, 0.30 * smoothstep(0.55, 0.88, trowel));
  plaster = mix(plaster, c2, 0.09 * smoothstep(0.62, 0.92, vnoise(pt * 2.8 - seed)));
  return vec4(inked(plaster, d * 2.4), fillw(d, 0.12));
}`,
});

// Broad dry-brush swash bands painted across the plaster behind the wheat, sweeping in left to right one after
// the other with ragged bristle edges and streaky paint.
export const paintWash = defineShape({
  name: 'wheat-mural-wash',
  about: 'Three broad dry-brush swash bands swept across a wall in streaks of paint.',
  params: { progress: 0, wash: 1, seed: 1, erase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv * vec2(ASPECT, 1.0);
  float seed = p_seed;
  float washP = clamp(p_progress / 0.32, 0.0, 1.0);
  float d = 2.0;
  vec3 col = c0;
  for (int j = 0; j < 3; j++) {
    float fj = float(j);
    float yc = mix(-0.58, 0.42, fj * 0.5) + (hash21(vec2(fj + 2.0, seed)) - 0.5) * 0.12;
    float hb = mix(0.31, 0.20, fj * 0.5) * p_wash;
    float bp = clamp((washP - fj * 0.08) / 0.74, 0.0, 1.0);
    float xlimit = mix(-1.35, 1.45, bp);
    float wave = 0.024 * sin(pt.x * (1.6 + fj * 0.4) + fj * 1.9 + seed) + (vnoise(vec2(pt.x * 2.6, fj * 3.0 + seed)) - 0.5) * 0.10;
    float off = pt.y - yc - wave;
    float rag = (vnoise(vec2(pt.x * 3.8, off * 19.0) + seed) - 0.5) * 0.10 + (vnoise(vec2(pt.x * 9.0, off * 54.0) - seed) - 0.5) * 0.035;
    float dEye = abs(off) - hb + rag;
    float head = pt.x - xlimit + (vnoise(vec2(off * 17.0, fj + seed)) - 0.5) * 0.20;
    float dj = max(dEye, head);
    dj = max(dj, max(abs(pt.x) - 1.03, abs(pt.y) - 0.94));
    if (bp > 0.0 && dj < d) {
      float streak = vnoise(vec2((pt.x + fj * 1.7) * 4.6, off * 30.0 + seed));
      float fine = vnoise(vec2((pt.x - fj) * 10.0, off * 74.0 - seed));
      vec3 base = fj < 0.5 ? mix(mix(c0, c1, 0.18 + 0.50 * streak), c2, 0.22) : (fj < 1.5 ? mix(mix(c1, c0, 0.26 + 0.44 * streak), c2, 0.20) : mix(mix(c0, c1, 0.10 + 0.40 * streak), c2, 0.42));
      float edge = clamp(1.0 - abs(off) / max(hb, 0.02), 0.0, 1.0);
      d = dj;
      col = base * (0.78 + 0.30 * edge + 0.10 * fine * edge);
    }
  }
  float cut = uv.x * 0.78 + uv.y * 0.62 + (vnoise(uv * 6.0 + seed * 1.7) - 0.5) * 0.26;
  d = max(d, cut - mix(1.95, -1.95, p_erase));
  return vec4(inked(col, d * 3.0), fillw(d, 0.10));
}`,
});

// The wheat stems and long tapering leaves, each painted bottom to top with a bristly brush stroke and a wet brush
// tip at the head. Stalks are painted one after another from left to right.
export const wheatStalks = defineShape({
  name: 'wheat-mural-stalks',
  about: 'Wheat stems and long curved leaves brushed up from the foot of a wall in staggered strokes.',
  params: { progress: 0, count: 6, spread: 0.60, height: 1.0, stroke: 1, sway: 0.12, seed: 1, erase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv * vec2(ASPECT, 1.0);
  float dStem = 2.0;
  float dLeaf = 2.0;
  vec3 colStem = c0;
  vec3 colLeaf = c2;
  for (int i = 0; i < 8; i++) {
    float ix = float(i);
    if (ix < p_count) {
      float r1 = hash21(vec2(ix * 7.3 + 1.0, p_seed * 3.1));
      float r2 = hash21(vec2(ix * 13.7 + 5.0, p_seed * 1.7));
      float r3 = hash21(vec2(ix * 3.9 + 9.0, p_seed * 5.3));
      float fi = p_count > 1.5 ? ix / (p_count - 1.0) : 0.5;
      float bx = mix(-p_spread, p_spread, fi) + (r1 - 0.5) * 0.06;
      float h = p_height * (0.84 + 0.14 * r2);
      float bend = (r3 - 0.5) * 2.0 * p_sway + 0.04 * sin(ix * 1.7 + p_seed);
      float ph = ix * 2.1 + p_seed;
      float start = 0.05 + 0.045 * ix;
      float stemSpan = 0.27;
      float prog = clamp((p_progress - start) / stemSpan, 0.0, 1.0);
      if (prog > 0.0) {
        float tc = clamp((pt.y + 0.94) / h, 0.0, 1.0);
        float cx = bx + bend * tc * tc + 0.035 * sin(tc * 4.5 + ph);
        float slope = (2.0 * bend * tc + 0.1575 * cos(tc * 4.5 + ph)) / h;
        float sw = p_stroke * mix(0.070, 0.042, tc);
        float brist = vnoise(vec2(pt.x * 44.0 + ix * 3.7, pt.y * 6.0 + p_seed));
        float d = abs(pt.x - cx) / sqrt(1.0 + slope * slope) - sw * (0.86 + 0.26 * brist);
        float ylimit = -0.94 + h * prog;
        d = max(d, pt.y - ylimit + (brist - 0.5) * 0.05);
        d = max(d, -0.94 - pt.y);
        if (prog < 0.999) {
          float ty = clamp((ylimit + 0.94) / h, 0.0, 1.0);
          float tx = bx + bend * ty * ty + 0.035 * sin(ty * 4.5 + ph);
          d = min(d, length(pt - vec2(tx, ylimit)) - sw * 1.15);
        }
        if (d < dStem) {
          dStem = d;
          float edgeS = clamp(abs(pt.x - cx) / max(sw, 0.001), 0.0, 1.0);
          float streak = vnoise(vec2((pt.x - cx) * 95.0 + ix, pt.y * 5.0 + p_seed));
          colStem = mix(mix(c0, c1, 0.24 + 0.38 * edgeS), c2, 0.22 * smoothstep(0.52, 0.88, streak));
        }
      }
      for (int m = 0; m < 2; m++) {
        float mf = float(m);
        float tA = m == 0 ? 0.24 + 0.12 * r1 : 0.50 + 0.10 * r2;
        float yA = -0.94 + h * tA;
        float xA = bx + bend * tA * tA + 0.035 * sin(tA * 4.5 + ph);
        float sgn = mod(ix + mf + floor(r3 * 3.0), 2.0) < 0.5 ? -1.0 : 1.0;
        float ang = 0.55 + 0.38 * hash21(vec2(ix * 5.1 + mf * 3.3, p_seed * 2.7));
        vec2 ldir = vec2(sgn * sin(ang), cos(ang));
        vec2 lperp = vec2(-ldir.y, ldir.x);
        float L = (0.22 + 0.10 * hash21(vec2(ix * 2.3 + mf * 6.1, p_seed))) * (0.88 + 0.14 * p_height);
        float wLeaf = 0.070 * p_stroke;
        float lprog = clamp((p_progress - (start + stemSpan * tA + 0.025)) / 0.12, 0.0, 1.0);
        if (lprog > 0.0 && prog > 0.01) {
          vec2 l = pt - vec2(xA, yA);
          float along = dot(l, ldir);
          float perp = dot(l, lperp);
          float s = clamp(along / L, 0.0, 1.0);
          float hw = wLeaf * max(sin(s * 3.14159), 0.20) * (1.0 - 0.20 * s);
          perp -= sgn * 0.06 * L * sin(s * 3.14159);
          float dl = abs(perp) - hw;
          dl = max(dl, max(-along, along - L * lprog));
          dl += (vnoise(vec2(along * 28.0, perp * 55.0 + p_seed)) - 0.5) * 0.012;
          if (dl < dLeaf) {
            dLeaf = dl;
            float spine = clamp(abs(perp) / max(hw, 0.001), 0.0, 1.0);
            colLeaf = mix(mix(c2, c0, 0.22 + 0.38 * spine), c1, 0.12 * (1.0 - spine));
          }
        }
      }
    }
  }
  float d = min(dStem, dLeaf);
  vec3 col = dStem <= dLeaf ? colStem : colLeaf;
  d = max(d, max(abs(pt.x) - 1.06, abs(pt.y) - 0.95));
  float cut = uv.x * 0.78 + uv.y * 0.62 + (vnoise(uv * 6.0 + p_seed * 1.7) - 0.5) * 0.26;
  d = max(d, cut - mix(1.95, -1.95, p_erase));
  return vec4(inked(col, d * 4.5), fillw(d, 0.085));
}`,
});

// The wheat ears: chevrons of plump brush-dab kernels in two alternating columns up each stalk head, with long
// splayed awns that flick out as the brush reaches the top of the ear.
export const wheatEars = defineShape({
  name: 'wheat-mural-ears',
  about: 'Golden wheat ears of alternating kernel dabs and long splayed awns painted onto the stalk tops.',
  params: { progress: 0, count: 6, spread: 0.60, height: 1.0, stroke: 1, earLen: 1, sway: 0.12, seed: 1, erase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv * vec2(ASPECT, 1.0);
  float dEar = 2.0;
  vec3 colEar = c0;
  for (int i = 0; i < 8; i++) {
    float ix = float(i);
    if (ix < p_count) {
      float r1 = hash21(vec2(ix * 7.3 + 1.0, p_seed * 3.1));
      float r2 = hash21(vec2(ix * 13.7 + 5.0, p_seed * 1.7));
      float r3 = hash21(vec2(ix * 3.9 + 9.0, p_seed * 5.3));
      float r4 = hash21(vec2(ix * 4.1 + 2.0, p_seed * 2.3));
      float r5 = hash21(vec2(ix * 8.3 + 6.0, p_seed * 4.1));
      float fi = p_count > 1.5 ? ix / (p_count - 1.0) : 0.5;
      float bx = mix(-p_spread, p_spread, fi) + (r1 - 0.5) * 0.06;
      float h = p_height * (0.84 + 0.14 * r2);
      float bend = (r3 - 0.5) * 2.0 * p_sway + 0.04 * sin(ix * 1.7 + p_seed);
      float ph = ix * 2.1 + p_seed;
      float start = 0.05 + 0.045 * ix;
      float stemSpan = 0.27;
      float eprog = clamp((p_progress - (start + stemSpan)) / 0.24, 0.0, 1.0);
      if (eprog > 0.0) {
        float xe = bx + bend + 0.035 * sin(4.5 + ph);
        float ye = -0.94 + h;
        vec2 tang = normalize(vec2((2.0 * bend + 0.1575 * cos(4.5 + ph)) / h, 1.0));
        float et = (r4 - 0.5) * 0.32;
        float ca = cos(et);
        float sa = sin(et);
        vec2 e = vec2(ca * tang.x - sa * tang.y, sa * tang.x + ca * tang.y);
        vec2 e2 = vec2(-e.y, e.x);
        vec2 q = pt - vec2(xe, ye);
        float a = dot(q, e);
        float s = dot(q, e2);
        float L = 0.46 * p_earLen * (0.86 + 0.20 * r5);
        float aLimit = L * eprog;
        float brist = vnoise(vec2((a + p_seed * 0.7) * 26.0, s * 55.0 + ix));
        float uA = clamp(a / L, 0.0, 1.0);
        float bw = 0.098 * p_stroke * pow(sin(clamp(uA * 0.90 + 0.10, 0.0, 1.0) * 3.14159), 0.72);
        float dBody = abs(s) - bw;
        dBody = max(dBody, max(-a - 0.03, a - aLimit + (brist - 0.5) * 0.035));
        float sp = L / 7.0;
        float kf = clamp(floor(a / sp), 0.0, 6.0);
        float side = mod(kf, 2.0) < 0.5 ? -1.0 : 1.0;
        float ac = (kf + 0.5) * sp;
        float da = a - ac;
        float ds = s - side * 0.044 * p_stroke;
        float krot = side * 0.85;
        float kx = da * cos(krot) + ds * sin(krot);
        float ky = -da * sin(krot) + ds * cos(krot);
        float kl = sp * 0.82;
        float kw = 0.044 * p_stroke * (0.92 + 0.14 * hash21(vec2(ix * 3.1 + kf, p_seed)));
        float rr = length(vec2(kx / kl, ky / kw));
        float kd = (rr - 1.0) * kw + (brist - 0.5) * 0.006;
        kd = max(kd, a - aLimit + (brist - 0.5) * 0.03);
        float dE = min(dBody, kd);
        if (eprog < 0.999) {
          dE = min(dE, length(vec2(a - aLimit, s)) - 0.062 * p_stroke);
        }
        if (dE < dEar) {
          dEar = dE;
          vec3 bodyC = mix(c2, c0, 0.42 + 0.34 * smoothstep(-0.9, 0.9, s / max(bw, 0.02)));
          bodyC *= 0.86 + 0.18 * vnoise(vec2(a * 55.0, s * 40.0 + ix));
          vec3 kc = mix(c0, c1, (1.0 - smoothstep(0.10, 0.62, rr)) * 0.58);
          kc = mix(kc, c2, smoothstep(0.72, 1.02, rr) * 0.65);
          colEar = mix(bodyC, kc, (1.0 - smoothstep(-0.006, 0.006, kd)));
        }
        for (int j = 0; j < 4; j++) {
          float fj = float(j);
          float sgn = mod(fj, 2.0) < 0.5 ? -1.0 : 1.0;
          float ab = L * (0.48 + 0.14 * fj);
          float sq = sgn * (0.030 + 0.010 * fj) * p_stroke;
          float aa = 0.22 + 0.15 * fj;
          vec2 adir = vec2(cos(aa), sgn * sin(aa));
          vec2 adperp = vec2(-adir.y, adir.x);
          vec2 al = vec2(a - ab, s - sq);
          float along = dot(al, adir);
          float perp = dot(al, adperp);
          float La = 0.24 * p_earLen * (0.82 + 0.28 * hash21(vec2(ix * 7.0 + fj, p_seed * 1.9)));
          float ap = clamp((aLimit - ab) / (La * 0.65), 0.0, 1.0);
          if (ap > 0.0) {
            float sA = clamp(along / La, 0.0, 1.0);
            float ad = abs(perp) - 0.019 * p_stroke * (1.0 - 0.68 * sA);
            ad = max(ad, max(-along, along - La * ap));
            if (ad < dEar) {
              dEar = ad;
              colEar = mix(c2, c0, 0.32 + 0.44 * sA);
            }
          }
        }
      }
    }
  }
  float d = dEar;
  d = max(d, max(abs(pt.x) - 1.06, abs(pt.y) - 0.95));
  float cut = uv.x * 0.78 + uv.y * 0.62 + (vnoise(uv * 6.0 + p_seed * 1.7) - 0.5) * 0.26;
  d = max(d, cut - mix(1.95, -1.95, p_erase));
  return vec4(inked(colEar, d * 5.5), fillw(d, 0.08));
}`,
});

// A spill of the same paint pooled on the floor at the foot of the wall, brushed outward from the base in broad
// horizontal streaks with a wet glossy front edge.
export const paintSpill = defineShape({
  name: 'wheat-mural-spill',
  about: 'A dry-brushed pool of paint spilled on the floor at the foot of a painted wall.',
  params: { progress: 0, seed: 1, erase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_seed;
  // uv.y = 0.82 is the wall foot line; the pool runs forward toward the viewer (lower uv.y).
  float v = (0.82 - uv.y) / 1.30;
  float wob = (vnoise(vec2(uv.x * 3.4 + seed, v * 2.2)) - 0.5) * 0.20;
  float fine = (vnoise(vec2(uv.x * 9.0 - seed, v * 6.0)) - 0.5) * 0.06;
  float r = sqrt(pow(abs(uv.x / 0.78), 2.0) + pow(max(v, 0.0) / 0.94, 2.0));
  float d = (r - 1.0 + wob + fine) * 2.4;
  float spillP = clamp((p_progress - 0.06) / 0.30, 0.0, 1.0);
  float front = 1.10 * spillP + (vnoise(vec2(uv.x * 5.0, seed)) - 0.5) * 0.10;
  d = max(d, v - front);
  d = max(d, -v * 2.4);
  float streak = vnoise(vec2(uv.x * 4.4 + seed, uv.y * 15.0 - seed));
  float pool = vnoise(uv * vec2(7.0, 3.0) + seed);
  vec3 col = mix(c0, c1, 0.22 + 0.48 * streak + 0.18 * pool);
  col = mix(col, c2, 0.20 * smoothstep(0.62, 0.9, streak));
  float wet = smoothstep(-0.34, -0.12, d) * (1.0 - smoothstep(-0.06, 0.05, d));
  col = mix(col, c2, 0.36 * wet);
  col *= 0.80 + 0.26 * pool;
  float cut = uv.x * 0.78 + uv.y * 0.62 + (vnoise(uv * 6.0 + seed * 1.7) - 0.5) * 0.26;
  d = max(d, cut - mix(1.95, -1.95, p_erase));
  return vec4(inked(col, d * 2.2), fillw(d, 0.7));
}`,
});
