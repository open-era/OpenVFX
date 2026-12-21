// Shapes for nature.warm-seedling-pulse: a nursery bed of young sprouts planted on a ground grid in depth.
// The soil bed and the warm pulse band lie in the ground plane (`space: 'ground'`); the seedling field is the
// view-space projection of the same 3D planting, so the warm crests on the floor line up with the rows.
// Every colour comes from the layer's roles (c0, c1, c2); nothing is fixed here.
import { defineShape } from '../core/define.ts';

// Shared planting layout in base world units (the quad spans 9.6 base units, so uv 1 is 4.8 base units).
// The bed sits in depth z = -BED_HALF (near) .. +BED_HALF (far); far rows shrink by SHRINK at the back edge.
const LAYOUT = `
const float QOFF = 0.82;
const float QY = 1.98;
const float QPADX = 0.42;
const float BED_HALF = 1.0;
const float SHRINK = 0.34;
const float PITCH = 1.30;
float rowScale(float z) {
  return 1.0 - SHRINK * clamp((z + BED_HALF) / (2.0 * BED_HALF), 0.0, 1.0);
}
float bedMask(vec2 w, float halfW) {
  vec2 b = vec2(halfW, BED_HALF) - vec2(0.24);
  vec2 q = abs(w) - b;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.24;
  d += 0.026 * sin(w.x * 4.6 + PLAY * 6.2831853) * sin(w.y * 8.0 + 1.4);
  return d;
}
float crestDist(float q, float lambda, float pulses, float u) {
  float lm = max(lambda, 0.2);
  float ph = q / lm - pulses * u;
  return abs(fract(ph + 0.5) - 0.5) * lm;
}
`;

/** Furrowed soil patch of the nursery bed, laid flat on the ground plane in depth. */
export const nurseryBed = defineShape({
  name: 'nursery-bed',
  about: 'A dark rounded bed of soil with clods and a shadowed trough between each planting row, its rim gently wavy.',
  params: { halfW: 2.56, rows: 3, zoom: 1 },
  glsl: `${LAYOUT}
float clodAt(vec2 p) {
  float a = vnoise(p * 2.6 + vec2(PLAY * 13.0 + 4.1, 2.3));
  float b = vnoise(p * 6.1 - vec2(1.7, PLAY * 9.0));
  return a * 0.62 + b * 0.38;
}
vec4 shape(vec2 uv) {
  float qx = p_halfW + QPADX;
  vec2 w = uv * vec2(qx, QY) + vec2(0.0, QOFF);
  float k = max(p_zoom, 0.2);
  float halfW = p_halfW + 0.30;
  float d = bedMask(w, halfW);
  if (d > 0.4) return vec4(0.0);
  float R = max(1.0, floor(p_rows + 0.5));
  float z01 = clamp((w.y + BED_HALF) / (2.0 * BED_HALF), 0.0, 1.0);
  float rpos = z01 * R;
  float edge = abs(fract(rpos + 0.5) - 0.5);
  float trough = 1.0 - smoothstep(0.0, 0.30, edge);
  float ridge = smoothstep(0.24, 0.5, edge);
  float n1 = clodAt(w);
  float n2 = vnoise(w * 10.5 + vec2(PLAY * 5.0, 3.0));
  vec3 col = mix(c0 * 0.36, c0 * 0.76, n1);
  col = mix(col, c1 * 0.58, 0.20 * smoothstep(0.64, 0.88, n2));
  col *= 1.0 - 0.42 * trough;
  col = mix(col, c1 * 0.50, 0.12 * ridge * n1);
  col *= 0.86 + 0.20 * z01;
  float cov = fillw(d, 0.18);
  col = inked(col, d * (1.05 * k));
  return vec4(col, cov);
}`,
});

/** Warm light bands travelling across the soil bed in the ground plane, converging with the rows. */
export const warmPulseBand = defineShape({
  name: 'warm-pulse-band',
  about: 'Warm bands of light sweeping across the soil in perspective, with a hot core and a deeper fringe; solid inked bands in flat themes.',
  params: { halfW: 2.56, pulses: 2, wavelength: 2.4, pulseWidth: 0.44, slant: 0.22, zoom: 1 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  float qx = p_halfW + QPADX;
  vec2 w = uv * vec2(qx, QY) + vec2(0.0, QOFF);
  float k = max(p_zoom, 0.2);
  float halfW = p_halfW + 0.30;
  float bed = bedMask(w, halfW);
  if (bed > 0.4) return vec4(0.0);
  float s = max(rowScale(w.y), 0.05);
  float X = w.x / s;
  float P = max(1.0, floor(p_pulses + 0.5));
  float lm = max(p_wavelength, 0.2);
  float q = X + p_slant * w.y + 0.30 * w.y * w.y;
  float dc = crestDist(q, lm, P, U);
  float wb = max(p_pulseWidth, 0.08);
  float pix = PIXEL * QY;
  if (EDGE > 0.2) {
    // soft theme: warm light pooling on the soil with a hot core and a deeper fringe
    float g = exp(-(dc * dc) / (wb * wb));
    float core = exp(-(dc * dc) / (wb * wb * 0.075));
    float a = clamp(0.46 * g + 0.50 * core, 0.0, 1.0) * fillw(bed, 0.20);
    vec3 col = mix(c0, c1, clamp(core * 1.15, 0.0, 1.0));
    col = mix(col, c2, 0.24 * clamp(g * (1.0 - core) * 1.5, 0.0, 1.0));
    return vec4(col, a);
  }
  // flat theme: crisp warm bands with a bright core stripe and a thin ink rim
  float bw = max(wb * 0.60, pix * 0.85);
  float dB = dc - bw;
  float coreHalf = max(bw * 0.32, pix * 0.5);
  float coreMask = fillw(dc - coreHalf, 0.08);
  vec3 col = mix(c0, c1, 0.80 * coreMask);
  col = mix(col, c2, 0.22 * fillw(dc - bw * 0.84, 0.09) * (1.0 - coreMask));
  float speck = smoothstep(0.60, 0.86, vnoise(w * 11.0 + vec2(PLAY * 6.0, 4.0)));
  col = mix(col, c1, 0.45 * speck * (1.0 - coreMask) * fillw(dc - bw * 0.72, 0.10));
  float cov = fillw(dB, 0.16) * fillw(bed, 0.22);
  if (cov <= 0.001) return vec4(0.0);
  float inkK = 0.0352 * k / max(min(0.032, bw * 0.15), 0.006);
  col = inked(col, dB * inkK);
  return vec4(col, cov);
}`,
});

/** Rows of seedlings seen in the 3D projection: curved stems, paired leaves, a bud, and warm light response. */
export const seedlingField = defineShape({
  name: 'seedling-field',
  about: 'A grid of young seedlings receding in depth, each with a curved stem and paired leaves that lift and open as a warm pulse passes and light up gold.',
  params: {
    perRow: 4, rows: 3, height: 1.5, leafLength: 0.44,
    pulses: 2, wavelength: 2.4, pulseWidth: 0.44, slant: 0.22, amplitude: 0.55, zoom: 1,
  },
  glsl: `${LAYOUT}
vec4 leafAt(vec2 q, vec2 node, vec2 dir, float L, float W, float warm, float k) {
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 rel = q - node;
  float u = dot(rel, dir);
  float v = dot(rel, perp);
  float lu = clamp(u / max(L, 1e-3), 0.0, 1.0);
  float prof = pow(max(sin(3.14159265 * lu), 0.0), 0.72);
  float hw = W * prof;
  float dv = abs(v) - hw;
  float du = max(-u, u - L);
  float d = max(dv, du);
  float cov = fillw(d, 0.05);
  if (cov <= 0.001) return vec4(0.0);
  float mid = 1.0 - clamp(abs(v) / max(hw, 1e-3), 0.0, 1.0);
  float along = smoothstep(0.05, 0.62, lu);
  vec3 base = mix(c0 * 0.50, c0, along);
  base = mix(base, c0 * 0.66, 0.22 * smoothstep(0.86, 1.0, mid) * (0.35 + 0.65 * lu));
  base = mix(base, c0 * 0.64, 0.26 * (1.0 - smoothstep(0.25, 0.75, mid)));
  vec3 warmCol = mix(c1, c2, clamp(warm * (0.10 + 0.45 * along * mid), 0.0, 1.0));
  float wmix = clamp(warm * (0.44 + 0.28 * mid + 0.16 * along), 0.0, 0.86);
  vec3 col = mix(base, warmCol, wmix);
  col = mix(col, c2, 0.26 * clamp(warm * smoothstep(0.70, 1.0, mid) * along, 0.0, 1.0));
  col = inked(col, d * (1.45 * k));
  return vec4(col, cov);
}
vec4 overP(vec4 top, vec4 bottom) {
  return vec4(top.rgb + bottom.rgb * (1.0 - top.a), top.a + bottom.a * (1.0 - top.a));
}
vec4 premul(vec3 col, float a) {
  return vec4(col * a, a);
}
vec4 shape(vec2 uv) {
  float R = clamp(floor(p_rows + 0.5), 1.0, 4.0);
  float C = max(1.0, floor(p_perRow + 0.5));
  float qx = 0.5 * C * PITCH + QPADX;
  vec2 w = uv * vec2(qx, QY) + vec2(0.0, QOFF);
  float k = max(p_zoom, 0.2);
  float lm = max(p_wavelength, 0.2);
  float P = max(1.0, floor(p_pulses + 0.5));
  float wb = max(p_pulseWidth, 0.08);
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 4; j++) {
    float r = R - 1.0 - float(j);
    if (r >= 0.0) {
      float z = -BED_HALF + (r + 0.5) * (2.0 * BED_HALF) / R;
      float s = max(rowScale(z), 0.05);
      float sx = w.x / s;
      float col = floor(sx / PITCH + C * 0.5);
      if (col >= 0.0 && col < C) {
        float Xc = (col + 0.5 - C * 0.5) * PITCH;
        vec2 q = vec2(sx - Xc, (w.y - z) / s);
        if (q.x > -1.15 && q.x < 1.65 && q.y > -0.2 && q.y < 3.25) {
          float h1 = hash21(vec2(col + 3.0 + PLAY * 11.0, r + 1.0 + PLAY * 5.0));
          float h2 = hash21(vec2(col + 13.0 + PLAY * 7.0, r + 8.0 + PLAY * 3.0));
          float h3 = hash21(vec2(col + 23.0 + PLAY * 5.0, r + 17.0 + PLAY * 9.0));
          float h4 = hash21(vec2(col + 31.0 + PLAY * 3.0, r + 29.0 + PLAY * 13.0));
          float qc = Xc + p_slant * z + 0.30 * z * z + (h1 - 0.5) * lm * 0.08;
          float dc = crestDist(qc, lm, P, U);
          float xw = dc / wb;
          float pulse = exp(-xw * xw);
          float pulseF = EDGE > 0.2 ? pulse : smoothstep(0.16, 0.70, pulse);
          float warm = pulseF;
          float lift = p_amplitude * pulseF;
          float H = p_height * (0.86 + 0.26 * h2) * (1.0 + 0.20 * lift);
          float topX = H * (0.05 * (h3 - 0.5) + 0.18 * lift + 0.045 * p_amplitude * sin(6.2831853 * U + h3 * 6.2831853));
          float hn = clamp(q.y / max(H, 1e-3), 0.0, 1.0);
          float stemX = topX * pow(hn, 1.7);
          vec4 sp = vec4(0.0);
          if (EDGE > 0.2) {
            float rC = length(q - vec2(stemX, H * 0.86));
            float ha = clamp(pulseF * 0.42 * halo(rC, 0.42 + 0.55 * pulseF), 0.0, 1.0);
            sp = premul(mix(c1, c2, 0.5 * pulseF), ha);
          }
          float ws = 0.075 * (1.0 - 0.32 * hn);
          float ds = max(abs(q.x - stemX) - ws, max(-q.y, q.y - H));
          float cvs = fillw(ds, 0.05);
          if (cvs > 0.001) {
            vec3 baseS = mix(c0 * 0.42, c0 * 0.70, hn);
            vec3 warmS = mix(c1, c2, 0.55 * warm);
            vec3 colS = mix(baseS, warmS, clamp(warm * 0.60, 0.0, 1.0));
            colS = inked(colS, ds * (1.55 * k));
            sp = overP(premul(colS, cvs), sp);
          }
          float open = 0.36 * lift;
          float th1 = 0.32 + open;
          vec2 n1 = vec2(topX * pow(0.44, 1.7), 0.44 * H);
          float room = max(0.60 - n1.x, 0.22);
          float L1 = min(p_leafLength * (0.88 + 0.22 * h4) * (1.0 + 0.06 * lift), room / max(cos(th1), 0.45));
          float W1 = 0.08 + 0.24 * L1;
          sp = overP(leafAt(q, n1, vec2(-cos(th1), sin(th1)), L1, W1, warm, k), sp);
          sp = overP(leafAt(q, n1, vec2(cos(th1), sin(th1)), L1, W1, warm, k), sp);
          float L2 = L1 * 0.60;
          float W2 = W1 * 0.72;
          float th2 = 0.76 + open * 0.8;
          vec2 n2 = vec2(topX * pow(0.71, 1.7), 0.71 * H);
          sp = overP(leafAt(q, n2, vec2(-cos(th2), sin(th2)), L2, W2, warm, k), sp);
          sp = overP(leafAt(q, n2, vec2(cos(th2), sin(th2)), L2, W2, warm, k), sp);
          float L3 = 0.20 + 0.20 * p_leafLength;
          float W3 = 0.060 + 0.16 * L3;
          vec2 n3 = vec2(topX, H * 0.98);
          vec2 d3 = normalize(vec2(topX / max(H, 0.1) * 1.4 + (h4 - 0.5) * 0.25, 1.0));
          sp = overP(leafAt(q, n3, d3, L3, W3, warm, k), sp);
          if (EDGE <= 0.2) {
            float vis = smoothstep(0.28, 0.60, pulseF);
            vec2 g = q - vec2(topX, H + 0.20);
            float gs = (0.070 + 0.080 * pulseF) * vis;
            if (gs > 0.002) {
              float dg = min((abs(g.x) + abs(g.y)) * 0.7071 - gs,
                min(max(abs(g.x) - gs * 2.1, abs(g.y) - gs * 0.36),
                    max(abs(g.y) - gs * 2.1, abs(g.x) - gs * 0.36)));
              float cvg = fillw(dg, 0.08);
              if (cvg > 0.001) {
                vec3 gc = inked(c2, dg * (1.8 * k));
                sp = overP(premul(gc, cvg), sp);
              }
            }
          }
          acc = overP(sp, acc);
        }
      }
    }
  }
  if (acc.a <= 0.001) return vec4(0.0);
  return vec4(acc.rgb / acc.a, clamp(acc.a, 0.0, 1.0));
}`,
});
