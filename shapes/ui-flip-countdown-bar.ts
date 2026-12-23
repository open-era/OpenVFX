import { defineShape } from '../core/define.ts';

// Parts for the split-flap countdown board: a digit card, the housing, a draining segmented bar,
// a backlight halo and the zero alarm ring. Roles: c0 body, c1 trim or digits, c2 highlight.
const BOX = `
float sdBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

const SEG = `
float sevenMask(float d) {
  return d < 0.5 ? 63.0 : d < 1.5 ? 6.0 : d < 2.5 ? 91.0 : d < 3.5 ? 79.0 : d < 4.5 ? 102.0
    : d < 5.5 ? 109.0 : d < 6.5 ? 125.0 : d < 7.5 ? 7.0 : d < 8.5 ? 127.0 : 111.0;
}
float segOn(float mask, float bit) {
  return mod(floor(mask / bit + 0.001), 2.0);
}
float segPick(float on, float d) {
  return mix(1e4, d, on);
}
float digitSdf(vec2 q, float digit, float weight) {
  float m = sevenMask(floor(digit + 0.5));
  float t = 0.055 * weight;
  float W = 0.245;
  float H = 0.40;
  float r = t * 0.45;
  float gx = W - t * 1.15;
  float gy = H * 0.5 - t * 1.15;
  float d = 1e4;
  d = min(d, segPick(segOn(m, 1.0), sdBox(q, vec2(0.0, H), vec2(gx, t), r)));
  d = min(d, segPick(segOn(m, 2.0), sdBox(q, vec2(W, H * 0.5), vec2(t, gy), r)));
  d = min(d, segPick(segOn(m, 4.0), sdBox(q, vec2(W, -H * 0.5), vec2(t, gy), r)));
  d = min(d, segPick(segOn(m, 8.0), sdBox(q, vec2(0.0, 0.0), vec2(gx, t), r)));
  d = min(d, segPick(segOn(m, 16.0), sdBox(q, vec2(-W, -H * 0.5), vec2(t, gy), r)));
  d = min(d, segPick(segOn(m, 32.0), sdBox(q, vec2(-W, H * 0.5), vec2(t, gy), r)));
  d = min(d, segPick(segOn(m, 64.0), sdBox(q, vec2(0.0, -H), vec2(gx, t), r)));
  return d;
}
`;

export const flipCountdownCard = defineShape({
  name: 'flip-countdown-card',
  about: 'One split-flap countdown card whose upper or lower leaf folds on the centre hinge to turn its digit.',
  params: { fromDigit: 0, toDigit: 0, flap: 0, gloss: 0.65, flash: 0, weight: 1, phase: 0.3 },
  glsl: `${BOX}${SEG}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float cx = 0.92 * ASPECT;
  float cy = 0.92;
  float dCard = sdBox(p, vec2(0.0), vec2(cx, cy), 0.11);
  float cov = fillw(dCard, 0.15);
  if (cov <= 0.0) return vec4(0.0);

  float grad = smoothstep(-cy, cy, p.y);
  vec3 face = c0 * mix(0.84, 0.58, soft) * mix(1.0, 0.88 + 0.20 * grad, soft);
  float sw = exp(-pow(abs((p.x * 0.8 + p.y * 0.6 - (p_phase - 0.5) * 1.05) / 0.34), 2.0));
  face = mix(face, c2, clamp(p_gloss * sw * mix(0.08, 0.22, soft), 0.0, 0.5));

  float f = clamp(p_flap, 0.0, 1.0);
  float dig = p_toDigit;
  vec2 sp = p;
  float shade = 1.0;
  float edgeLine = 0.0;
  if (f <= 0.001) {
    dig = p_fromDigit;
  } else if (f >= 0.999) {
    dig = p_toDigit;
  } else if (f < 0.5) {
    float c = max(cos(f * 3.14159265), 0.0);
    float topEdge = cy * c;
    if (p.y > topEdge) {
      dig = p_toDigit;
    } else if (p.y >= 0.0) {
      dig = p_fromDigit;
      sp = vec2(p.x, p.y / max(c, 0.04));
      shade = mix(0.52, 1.0, smoothstep(0.0, 1.0, c));
      edgeLine = fillw(abs(p.y - topEdge) - 0.026, 0.08);
    } else {
      dig = p_fromDigit;
    }
  } else {
    float s = max(sin((f - 0.5) * 3.14159265), 0.0);
    float botEdge = -cy * s;
    if (p.y > 0.0) {
      dig = p_toDigit;
    } else if (p.y >= botEdge) {
      dig = p_toDigit;
      sp = vec2(p.x, p.y / max(s, 0.04));
      shade = mix(0.52, 1.0, smoothstep(0.0, 1.0, s));
      edgeLine = fillw(abs(p.y - botEdge) - 0.026, 0.08);
    } else {
      dig = p_fromDigit;
    }
  }

  float dc = fillw(digitSdf(sp / 1.32, dig, p_weight), 0.10);
  vec3 digCol = mix(c1, c2, clamp(0.16 + 0.55 * p_flash, 0.0, 0.9));
  vec3 rgb = mix(face * shade, digCol * shade, dc);

  // Centre hinge slit and the two pivot pins.
  float slit = max(0.018, 0.5 * PIXEL);
  rgb = mix(rgb, rgb * 0.30, fillw(abs(p.y) - slit, 0.07));
  float pinX = cx - 0.10;
  float pinD = min(length(p - vec2(pinX, 0.0)), length(p - vec2(-pinX, 0.0))) - 0.05;
  rgb = mix(rgb, rgb * 0.34, fillw(pinD, 0.09));
  rgb = mix(rgb, c2, fillw(abs(pinD) - 0.016, 0.07) * clamp(0.35 + 0.5 * p_gloss, 0.0, 1.0));

  // Turning leaf edge and landing rim flash.
  rgb = mix(rgb, c2, edgeLine * clamp(0.35 + 0.5 * p_gloss, 0.0, 1.0));
  float rimFlash = fillw(abs(dCard + 0.05) - 0.04, 0.11);
  rgb = mix(rgb, c2, clamp(p_flash * 0.60 * rimFlash, 0.0, 0.85));

  // Slim bevel around the card edge.
  float bevel = fillw(dCard + 0.035, 0.09);
  rgb = mix(rgb, mix(c1, c2, 0.5), bevel * clamp(0.16 + 0.28 * p_gloss, 0.0, 0.6) * mix(1.0, 0.6, soft));

  rgb = inked(rgb, dCard);
  return vec4(rgb, cov);
}`,
});

export const flipCountdownHousing = defineShape({
  name: 'flip-countdown-housing',
  about: 'Backplate for the countdown board: beveled rim, recessed bed, segmented bar trough and corner rivets.',
  params: { troughY: 0, troughH: 0.1, troughW: 0.76, gloss: 0.65, phase: 0.3, pulse: 0 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 hp = vec2(0.92 * ASPECT, 0.92);
  float dOut = sdBox(p, vec2(0.0), hp, 0.16);
  float cov = fillw(dOut, 0.14);
  if (cov <= 0.0) return vec4(0.0);

  float grad = smoothstep(-hp.y, hp.y, p.y);
  vec3 body = c0 * mix(0.96, 0.80 + 0.20 * grad, soft);

  // Recessed bed that holds the cards and bar.
  vec2 inH = max(hp - vec2(0.10), vec2(0.05));
  float dIn = sdBox(p, vec2(0.0), inH, 0.10);
  body = mix(body, body * 0.44, fillw(dIn, 0.13));

  // Bar trough.
  float rT = min(max(p_troughH, 0.02) * 0.7, 0.07);
  float dT = sdBox(p, vec2(0.0, p_troughY), vec2(max(p_troughW, 0.05), max(p_troughH, 0.02)), rT);
  body = mix(body, body * 0.28, fillw(dT, 0.10));
  body = mix(body, c1, fillw(abs(dT + 0.016) - 0.014, 0.07) * 0.45);

  // Gloss sweep across the face.
  float sw = exp(-pow(abs((p.x * 0.75 + p.y * 0.65 - (p_phase - 0.5) * 1.3) / 0.55), 2.0));
  body = mix(body, c2, clamp(p_gloss * sw * mix(0.07, 0.20, soft), 0.0, 0.45));

  // Corner rivets.
  vec2 rv = vec2(hp.x - 0.115, hp.y - 0.115);
  float pinD = min(min(length(p - rv), length(p + rv)), min(length(p - vec2(rv.x, -rv.y)), length(p - vec2(-rv.x, rv.y)))) - 0.045;
  body = mix(body, body * 0.34, fillw(pinD, 0.09));
  body = mix(body, c2, fillw(abs(pinD) - 0.014, 0.06) * clamp(0.35 + 0.45 * p_gloss, 0.0, 1.0));

  // Trim band, brightened by the alarm pulse.
  float trim = fillw(abs(dOut + 0.075) - 0.045, 0.11);
  vec3 trimCol = mix(c1, c2, clamp(p_pulse, 0.0, 1.0));
  body = mix(body, trimCol, trim * (0.78 + 0.15 * soft));
  body = mix(body, c2, clamp(p_pulse * 0.16, 0.0, 0.35));

  vec3 rgb = inked(body, dOut);
  return vec4(rgb, cov);
}`,
});

export const flipCountdownBar = defineShape({
  name: 'flip-countdown-bar',
  about: 'Draining segmented progress bar: fills from the left and empties toward the left with a hot drain head.',
  params: { fill: 1, segments: 10, gloss: 0.6, flash: 0, phase: 0.3 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float hx = 0.92 * ASPECT;
  float hy = 0.92;
  float f = clamp(p_fill, 0.0, 1.0);
  if (f <= 0.002) return vec4(0.0);

  float dBar = sdBox(p, vec2(0.0), vec2(hx, hy), 0.52);
  float fillW = max(2.0 * hx * f, 0.001);
  float frontX = -hx + fillW;
  float dFill = max(dBar, p.x - frontX);
  float cov = fillw(dFill, 0.12);
  if (cov <= 0.0) return vec4(0.0);

  float t = clamp((p.x + hx) / fillW, 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(t * t, 0.0, 1.0));
  float warn = (1.0 - smoothstep(0.04, 0.26, f));
  col = mix(col, c1, warn * 0.66);

  float head = exp(-pow(abs((p.x - frontX) / max(0.14, 0.08 * fillW)), 2.0));
  col = mix(col, c2, clamp(head * (0.30 + 0.45 * p_gloss) + p_flash * 0.35, 0.0, 0.9));

  float sw = exp(-pow(abs((p.x * 0.45 + p.y * 0.85 - (p_phase - 0.5) * 1.6) / 0.55), 2.0));
  col = mix(col, c2, clamp(p_gloss * sw * 0.16, 0.0, 0.35));
  col = col * mix(1.0, 0.9 + 0.16 * smoothstep(-hy, hy, p.y), soft);

  // Divider slots between segments.
  float segW = 2.0 * hx / max(p_segments, 1.0);
  float local = (p.x + hx) / segW;
  float bd = min(fract(local), 1.0 - fract(local)) * segW;
  float interior = step(0.5, local) * step(local, p_segments - 0.5);
  float gap = fillw(bd - segW * 0.085, 0.06) * interior;
  col = mix(col, col * 0.18, clamp(gap, 0.0, 1.0));

  col = inked(col, dFill);
  return vec4(col, cov);
}`,
});

export const flipCountdownHalo = defineShape({
  name: 'flip-countdown-halo',
  about: 'Soft backlight halo behind the countdown board, or a bold accent rim in flat themes.',
  params: { hx: 0.7, hy: 0.67, strength: 1 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 h = vec2(max(p_hx, 0.05), max(p_hy, 0.05));
  float d = sdBox(p, vec2(0.0), h, 0.18);
  if (soft > 0.5) {
    float x = clamp(1.0 - max(d, 0.0) / 0.34, 0.0, 1.0);
    float a = pow(x, 2.2) * clamp(0.34 * p_strength, 0.0, 0.85);
    vec3 rgb = mix(c0, c1, x);
    return vec4(rgb, a);
  }
  float dOut = sdBox(p, vec2(0.0), h + vec2(0.075), 0.20);
  float rim = max(dOut, -d);
  float cov = fillw(rim, 0.11);
  vec3 rgb = mix(c1, c0, clamp(0.25 + 0.55 * p_strength, 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

export const flipCountdownFlash = defineShape({
  name: 'flip-countdown-flash',
  about: 'Rounded-rectangle alarm ring that expands away from the countdown board when the timer hits zero.',
  params: { hx: 0.55, hy: 0.6, spread: 0, width: 1, strength: 1 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 h = vec2(max(p_hx, 0.05), max(p_hy, 0.05)) * (1.0 + max(p_spread, 0.0));
  float th = max(0.012, 0.058 * p_width);
  float dOut = sdBox(p, vec2(0.0), h + vec2(th), 0.16);
  float dIn = sdBox(p, vec2(0.0), max(h - vec2(th), vec2(0.02)), 0.12);
  float d = max(dOut, -dIn);
  float cov = fillw(d, 0.07);
  if (cov <= 0.0) return vec4(0.0);
  vec3 rgb = mix(c1, c0, clamp(1.0 - p_spread * 4.2, 0.0, 1.0));
  rgb = mix(rgb, c0, clamp(0.2 * p_strength, 0.0, 0.8));
  return vec4(rgb, cov);
}`,
});
