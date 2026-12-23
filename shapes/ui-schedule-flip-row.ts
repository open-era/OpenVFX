import { defineShape } from '../core/define.ts';

// A split-flap card, its rail housing and the glow/rim behind the row.
// Colours arrive as roles: c0 is the card or housing body, c1 the digit or trim, c2 the gloss/highlight.
const BOX = `
float sdBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

export const flapCard = defineShape({
  name: 'flap-card',
  about: 'One split-flap card whose top or bottom half folds on the centre hinge to change its digit.',
  params: { fromDigit: 0, toDigit: 0, flap: 0, gloss: 0.65, flash: 0, weight: 1, phase: 0.3 },
  glsl: `${BOX}
float digitMask(float d) {
  return d < 0.5 ? 119.0 : d < 1.5 ? 36.0 : d < 2.5 ? 93.0 : d < 3.5 ? 109.0 : d < 4.5 ? 46.0
    : d < 5.5 ? 107.0 : d < 6.5 ? 123.0 : d < 7.5 ? 37.0 : d < 8.5 ? 127.0 : 111.0;
}
float bitOn(float mask, float bit) {
  return mod(floor(mask / bit + 0.0001), 2.0);
}
float digitSdf(vec2 g, float digit, float weight) {
  float t = 0.105 * weight;
  float r = t * 0.42;
  float w = 0.285;
  float h = 0.255;
  float cx = 0.30;
  float cy = 0.275;
  float mask = digitMask(floor(digit + 0.5));
  float d = 1e4;
  d = mix(d, min(d, sdBox(g, vec2(0.0, 0.535), vec2(w, t), r)), bitOn(mask, 1.0));
  d = mix(d, min(d, sdBox(g, vec2(-cx, cy), vec2(t, h), r)), bitOn(mask, 2.0));
  d = mix(d, min(d, sdBox(g, vec2(cx, cy), vec2(t, h), r)), bitOn(mask, 4.0));
  d = mix(d, min(d, sdBox(g, vec2(0.0, 0.0), vec2(w, t), r)), bitOn(mask, 8.0));
  d = mix(d, min(d, sdBox(g, vec2(-cx, -cy), vec2(t, h), r)), bitOn(mask, 16.0));
  d = mix(d, min(d, sdBox(g, vec2(cx, -cy), vec2(t, h), r)), bitOn(mask, 32.0));
  d = mix(d, min(d, sdBox(g, vec2(0.0, -0.535), vec2(w, t), r)), bitOn(mask, 64.0));
  return d;
}
float digitCov(vec2 q, float digit, float weight) {
  vec2 g = q / 0.95;
  return fillw(digitSdf(g, digit, weight), 0.12);
}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float cx = 0.86;
  float cy = 0.88;
  vec2 hp = vec2(cx * ASPECT, cy);
  float dCard = sdBox(p, vec2(0.0), hp, 0.11);
  float cov = fillw(dCard, 0.16);
  if (cov <= 0.0) return vec4(0.0);

  float grad = smoothstep(-cy, cy, p.y);
  vec3 face = c0 * mix(0.82, 0.54, soft) * mix(1.0, 0.88 + 0.20 * grad, soft);
  float sw = exp(-pow(abs((p.x * 0.85 + p.y * 0.55 - (p_phase - 0.5) * 0.95) / 0.32), 2.0));
  face = mix(face, c2, clamp(p_gloss * sw * mix(0.10, 0.26, soft), 0.0, 0.55));

  float f = clamp(p_flap, 0.0, 1.0);
  float dig = p_fromDigit;
  vec2 samplePos = p;
  float shade = 1.0;
  float edgeLine = 0.0;
  if (f <= 0.0005) {
    dig = p_fromDigit;
  } else if (f >= 0.9995) {
    dig = p_toDigit;
  } else if (f < 0.5) {
    float th = f * 3.14159265;
    float c = max(cos(th), 0.0);
    float topEdge = cy * c;
    if (p.y > topEdge) {
      dig = p_toDigit;
    } else if (p.y > 0.0) {
      dig = p_fromDigit;
      samplePos = vec2(p.x, p.y / max(c, 0.035));
      shade = mix(0.56, 1.0, smoothstep(0.0, 1.0, c));
      edgeLine = fillw(abs(p.y - topEdge) - 0.024, 0.08);
    } else {
      dig = p_fromDigit;
    }
  } else {
    float ph = (f - 0.5) * 3.14159265;
    float s = max(sin(ph), 0.0);
    float botEdge = -cy * s;
    if (p.y > 0.0) {
      dig = p_toDigit;
    } else if (p.y > botEdge) {
      dig = p_toDigit;
      samplePos = vec2(p.x, p.y / max(s, 0.035));
      shade = mix(0.56, 1.0, smoothstep(0.0, 1.0, s));
      edgeLine = fillw(abs(p.y - botEdge) - 0.024, 0.08);
    } else {
      dig = p_fromDigit;
    }
  }

  float dc = digitCov(samplePos, dig, p_weight);
  vec3 digCol = mix(c1, c2, clamp(0.55 * p_flash, 0.0, 0.9));
  vec3 rgb = mix(face * shade, digCol * shade, dc);

  // Centre hinge slit and two pivot pins.
  float slit = max(0.022, 0.52 * PIXEL);
  float slitMask = fillw(abs(p.y) - slit, 0.08);
  rgb = mix(rgb, rgb * 0.32, slitMask);
  float pinX = hp.x - 0.095;
  float pinD = min(length(p - vec2(pinX, 0.0)), length(p - vec2(-pinX, 0.0))) - 0.055;
  rgb = mix(rgb, rgb * 0.36, fillw(pinD, 0.10));
  float pinRim = fillw(abs(pinD) - 0.018, 0.08);
  rgb = mix(rgb, c2, pinRim * clamp(0.35 + 0.55 * p_gloss, 0.0, 1.0));

  // Free edge of the turning half catches the light.
  rgb = mix(rgb, c2, edgeLine * clamp(0.35 + 0.5 * p_gloss, 0.0, 1.0));

  // Landing pulse around the card rim.
  float rimFlash = fillw(abs(dCard + 0.05) - 0.045, 0.12);
  rgb = mix(rgb, c2, clamp(p_flash * 0.55 * rimFlash, 0.0, 0.8));

  // Slim bevel around the card edge.
  float bevel = fillw(dCard + 0.035, 0.10);
  rgb = mix(rgb, mix(c1, c2, 0.5), bevel * clamp(0.18 + 0.3 * p_gloss, 0.0, 0.65) * mix(1.0, 0.6, soft));

  rgb = inked(rgb, dCard);
  return vec4(rgb, cov);
}`,
});

export const flipHousing = defineShape({
  name: 'flip-housing',
  about: 'Rounded rail backplate behind the row with a trim band, recessed bed and two rivets.',
  params: { gloss: 0.65, phase: 0.3 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 hp = vec2(0.90 * ASPECT, 0.86);
  float dOut = sdBox(p, vec2(0.0), hp, 0.16);
  float cov = fillw(dOut, 0.15);
  if (cov <= 0.0) return vec4(0.0);

  float grad = smoothstep(-hp.y, hp.y, p.y);
  vec3 body = c0 * mix(1.0, 0.86 + 0.18 * grad, soft);
  float trim = fillw(abs(dOut + 0.08) - 0.05, 0.12);
  body = mix(body, c1, trim * (0.82 + 0.14 * soft));
  vec2 inH = max(hp - vec2(0.105), vec2(0.05));
  float dIn = sdBox(p, vec2(0.0), inH, 0.10);
  body = mix(body, body * 0.42, fillw(dIn, 0.14));
  float sw = exp(-pow(abs((p.x * 0.22 + p.y * 0.9 - (p_phase - 0.5) * 1.2) / 0.9), 2.0));
  body = mix(body, c2, clamp(p_gloss * sw * mix(0.10, 0.28, soft), 0.0, 0.55));

  vec2 rv = vec2(hp.x - 0.095, 0.0);
  float pinD = min(length(p - rv), length(p + rv)) - 0.058;
  body = mix(body, body * 0.35, fillw(pinD, 0.11));
  float pinRim = fillw(abs(pinD) - 0.02, 0.09);
  body = mix(body, c2, pinRim * clamp(0.4 + 0.5 * p_gloss, 0.0, 1.0));

  vec3 rgb = inked(body, dOut);
  return vec4(rgb, cov);
}`,
});

export const flipBackGlow = defineShape({
  name: 'flip-back-glow',
  about: 'Soft backlight halo behind the rail, or a bold accent rim around it in flat themes.',
  params: { hx: 2.5, hy: 0.75, strength: 1 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  float soft = step(0.21, EDGE);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 h = vec2(max(p_hx, 0.05), max(p_hy, 0.05));
  float d = sdBox(p, vec2(0.0), h, 0.16);
  if (soft > 0.5) {
    float x = clamp(1.0 - max(d, 0.0) / 0.36, 0.0, 1.0);
    float a = pow(x, 2.4) * clamp(0.36 * p_strength, 0.0, 0.8);
    vec3 rgb = mix(c0, c1, 1.0 - x);
    return vec4(rgb, a);
  }
  float dOut = sdBox(p, vec2(0.0), h + vec2(0.085), 0.19);
  float rim = max(dOut, -d);
  float cov = fillw(rim, 0.14);
  vec3 rgb = mix(c1, c0, clamp(0.25 + 0.45 * p_strength, 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
