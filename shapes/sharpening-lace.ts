import { defineShape } from '../core/index.ts';

// One canonical panel space (q.x across, q.y hem -1 to heading +1) is sampled by the hanging lace
// and by its cast shadow on the floor, swung about the same heading pivot. The shadow pass blurs
// from a diffuse smear to a crisp openwork pattern as the sun breaks through.
export const lacyShadow = defineShape({
  name: 'sharpening-lace',
  about: 'A scalloped lace panel with rosette openwork, a diamond net hem and its cast floor shadow sharpening from diffuse to crisp in sunlight.',
  params: { pass: 0, columns: 5, open: 1, soft: 1, swing: 0, phase: 0, rate: 1, light: 1, aspect: 1.51 },
  glsl: `float laceSolid(vec2 q, float M, float C, float open, float w) {
  float pitch = 2.0 * M / C;
  float ph = fract((q.x + M) / pitch);
  float sc = sqrt(max(0.0, 1.0 - (2.0 * ph - 1.0) * (2.0 * ph - 1.0)));
  float depth = min(0.26, pitch * 0.42);
  float hemY = -0.92 + depth * (1.0 - sc);
  float sIn = max(max(abs(q.x) - M, q.y - 0.94), hemY - q.y);

  float ex = (ph - 0.5) * pitch;
  float rEye = clamp(0.028 + 0.03 * open, 0.024, 0.07);
  float hBand = 0.12;
  float eyeHem = length(vec2(ex, (q.y - hemY) - hBand * 0.5)) - rEye;
  float dHem = max((q.y - hemY) - hBand, -eyeHem);
  float eyeHead = length(vec2(ex, q.y - 0.865)) - rEye;
  float dHead = max(0.79 - q.y, -eyeHead);
  float dSide = abs(abs(q.x) - (M - 0.05)) - 0.05;

  float bodyLo = -0.56;
  float bodyHi = 0.78;
  float rows = clamp(floor(C * 0.62 + 0.5), 2.0, 5.0);
  float rowH = (bodyHi - bodyLo) / rows;
  float ry = (q.y - bodyLo) / rowH;
  float ri = floor(ry);
  float rowOn = step(-0.5, ri) * step(ri, rows - 0.5);
  float ly = (fract(ry) - 0.5) * rowH;
  float sx = q.x / pitch + 0.5 * mod(ri, 2.0);
  float lx = (fract(sx) - 0.5) * pitch;

  float R = min(0.30 * pitch, 0.40 * rowH) * clamp(open, 0.5, 1.6);
  float rad = length(vec2(lx, ly));
  float ang = atan(ly, lx + 1e-4);
  float pa = mod(ang + 0.523599, 1.047198) - 0.523599;
  vec2 pl = vec2(rad * cos(pa), rad * sin(pa));
  float petal = abs(length(pl - vec2(0.58 * R, 0.0)) - 0.27 * R) - w * 0.80;
  float ring = abs(rad - 0.34 * R) - w * 0.80;
  float core = rad - 0.11 * R;
  float dRose = mix(1.0, min(min(petal, ring), core), rowOn);

  float seg = length(vec2(2.0 * rowH, pitch));
  float dNet = min(abs(pitch * ly - 2.0 * rowH * lx), abs(pitch * ly + 2.0 * rowH * lx)) / seg;
  dNet = min(dNet, abs(ly));
  dNet -= w * 0.72;
  dNet = mix(1.0, dNet, rowOn);

  float dThreads = min(min(dHem, dHead), min(dSide, min(dRose, dNet)));
  return max(sIn, dThreads);
}

vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float M = max(p_aspect, 0.5);
  float C = max(2.0, floor(p_columns + 0.5));
  float open = clamp(p_open, 0.5, 1.6);
  float px = PIXEL * 1.709;
  float w = max(0.048 * (0.72 + 0.30 * open), 0.45 * px);
  float softT = step(0.2, EDGE);
  float light = clamp(p_light, 0.0, 1.5);

  if (p_pass > 1.5) {
    // Sunlit patch on the floor, warm at its heart and dimmer while the sun is veiled.
    float scaleR = 0.78 + 0.10 * min(light, 1.2);
    float rad = length(uv) / scaleR;
    float lum = clamp(1.0 - rad, 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.02, 0.55, lum));
    col = mix(col, c2, smoothstep(0.42, 0.95, lum) * 0.85);
    if (softT > 0.5) {
      float a = (1.0 - smoothstep(0.55, 0.98, rad)) * (0.30 + 0.42 * lum) * (0.55 + 0.45 * min(light, 1.0));
      return vec4(col, clamp(a, 0.0, 1.0));
    }
    return vec4(col, fillw((length(uv) - 0.88 * scaleR) * 0.8, 0.10));
  }

  if (p_pass < 0.5) {
    // Cast shadow on the floor: hem toward the lace at uv.y = +1, heading away at uv.y = -1.
    vec2 q = vec2(uv.x / 0.66 * M, -uv.y / 0.585);
    float cs = cos(p_swing), sn = sin(p_swing);
    vec2 loc = q - vec2(0.0, 1.0);
    q = vec2(cs * loc.x + sn * loc.y, -sn * loc.x + cs * loc.y) + vec2(0.0, 1.0);
    float th = tau * (p_rate * U + p_phase);
    q.x += 0.045 * sin(th - 1.2 * q.y - 0.6) * (0.5 - 0.5 * q.y);
    float d = laceSolid(q, M, C, open, w);
    float sd = clamp(p_soft, 0.0, 1.0);
    float pen = mix(0.010, 0.30, sd);
    if (softT > 0.5) {
      float aa = max(fwidth(d) * 0.75, 0.0008);
      float ww = max(pen, aa);
      float cov = 1.0 - smoothstep(-ww, ww, d);
      float body = 1.0 - smoothstep(-ww * 2.0, ww * 2.0, d);
      cov = mix(cov, max(cov, body * 0.72), sd);
      float dens = mix(0.86, 0.52, sd);
      vec3 col = mix(c0, c1, 0.10 + 0.42 * sd);
      col = mix(col, c2, 0.14 * sd);
      return vec4(col, clamp(cov * dens * (0.74 + 0.26 * min(light, 1.0)), 0.0, 1.0));
    }
    float fat = fillw(d - 0.62 * pen, 0.06);
    vec3 col = mix(c0, c1, 0.12 + 0.16 * sd);
    return vec4(col, fat);
  }

  // Hanging lace panel in the air: hem at uv.y = -1, heading at uv.y = +1.
  vec2 q = vec2(uv.x / 0.66 * M, uv.y / 0.585);
  float cs = cos(p_swing), sn = sin(p_swing);
  vec2 loc = q - vec2(0.0, 1.0);
  q = vec2(cs * loc.x + sn * loc.y, -sn * loc.x + cs * loc.y) + vec2(0.0, 1.0);
  float th = tau * (p_rate * U + p_phase);
  q.x += 0.045 * sin(th - 1.2 * q.y) * (0.5 - 0.5 * q.y);
  float d = laceSolid(q, M, C, open, w);
  float cov = fillw(d, 0.05);
  float fold = 0.5 + 0.5 * sin(th + q.x * 2.2 + q.y * 0.8);
  vec3 col = mix(c0, c1, 0.25 + 0.38 * fold);
  float top = smoothstep(-0.4, 0.9, q.y);
  col = mix(col, c2, clamp(0.16 + 0.40 * light * top + 0.22 * smoothstep(0.55, 1.0, fold), 0.0, 0.9));
  if (softT > 0.5) return vec4(col, cov * (0.90 + 0.10 * fold));
  return vec4(col, cov);
}`,
});
