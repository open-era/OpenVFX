import { defineShape } from '../core/define.ts';

// A silk sheet modelled in three dimensions: a three-by-three grid of panels joined by
// creases. Side flaps rotate about vertical creases, then the bottom and top rows rotate
// about horizontal creases, each flap projected with its cosine and shaded on its turned
// face, until the whole drape folds into a compact stack that settles in the palm.
export const silkFoldToPalm = defineShape({
  name: 'silk-fold-into-palm',
  about: 'A billowing silk sheet whose side, bottom and top panels fold over one another into a compact stack.',
  params: { cy: 1.35, base: 0.1, span: 1.35, drop: 1.8, billow: 0.55, sheen: 0.8, pace: 1, settle: 0.5 },
  glsl: `float sfSmooth(float x) { return x * x * (3.0 - 2.0 * x); }

float sfRect(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float sfHeight(vec2 m, float t) {
  float ph = PLAY * 6.2831853;
  float h = 0.50 * sin(m.x * 7.4 + m.y * 2.1 + ph + 0.85 * sin(m.y * 4.2 - t * 1.2));
  h += 0.26 * sin(m.x * 12.6 - m.y * 3.4 + 1.4 * ph + t * 0.9);
  h += 0.12 * sin(m.y * 11.0 + 0.9 * sin(m.x * 6.5 + ph) - t * 1.6);
  return h;
}

vec3 sfCloth(vec2 m, float face, float tilt, float gleam) {
  vec2 mc = clamp(m, vec2(0.0), vec2(1.0));
  float t = T;
  float e = 0.011;
  float hx = sfHeight(mc + vec2(e, 0.0), t) - sfHeight(mc - vec2(e, 0.0), t);
  float hy = sfHeight(mc + vec2(0.0, e), t) - sfHeight(mc - vec2(0.0, e), t);
  float h0 = sfHeight(mc, t);
  float valley = (1.0 - smoothstep(-0.18, 0.12, h0));
  vec3 n = normalize(vec3(-hx * 2.9, -hy * 2.9, 1.0));
  vec3 lDir = normalize(vec3(-0.42, 0.56, 0.72));
  vec3 hDir = normalize(lDir + vec3(0.0, 0.0, 2.0));
  float dif = clamp(dot(n, lDir) * 0.95 + 0.42, 0.0, 1.0);
  float nh = clamp(dot(n, hDir), 0.0, 1.0);
  float spec = clamp((pow(nh, 34.0) * 2.5 + pow(nh, 8.0) * 0.12) * p_sheen * (0.6 + 0.4 * tilt), 0.0, 1.0);
  float gleamAmt = clamp(gleam * (pow(nh, 3.0) * 0.6 + 0.55), 0.0, 1.0);
  float grain = (0.5 + 0.5 * sin(mc.x * 208.0 + 1.3 * sin(mc.y * 46.0)))
    * (0.5 + 0.5 * sin(mc.y * 186.0 + 0.9 * sin(mc.x * 38.0)));
  float edgeM = min(min(mc.x, 1.0 - mc.x) * p_span, min(mc.y, 1.0 - mc.y) * p_drop);
  float trim = 1.0 - smoothstep(0.055, 0.085, edgeM);
  float stitch = (1.0 - smoothstep(0.012, 0.022, abs(edgeM - 0.125)))
    * smoothstep(0.25, 0.5, 0.5 + 0.5 * sin((mc.x * 2.0 + mc.y) * 128.0));
  vec3 col;
  if (EDGE < 0.2) {
    // Flat styles: three crisp tones of each face's own hue, plus the accent band.
    float lvl = step(0.62, dif) + step(0.86, dif);
    vec3 tone;
    if (face > 0.0) {
      tone = lvl > 1.5 ? min(c0 * 1.15, vec3(1.0)) : (lvl > 0.5 ? c0 : c1);
      tone = mix(tone, c1, step(0.6, valley));
    } else {
      tone = lvl > 1.5 ? min(c2 * 1.15, vec3(1.0)) : (lvl > 0.5 ? c2 : c2 * 0.68);
    }
    col = mix(tone, face > 0.0 ? c2 : c0, max(step(0.6, spec), trim));
    col = mix(col, face > 0.0 ? c0 : c2, stitch * trim);
    col = mix(col, face > 0.0 ? c0 : c2, 0.6 * step(0.72, gleamAmt));
  } else {
    float broad = pow(nh, 5.0);
    if (face > 0.0) {
      col = mix(c1, c0, clamp(dif * 0.9 * (1.0 - 0.35 * valley), 0.0, 1.0));
      col = mix(col, c2, clamp(0.8 * trim + 0.72 * spec + 0.55 * gleamAmt, 0.0, 1.0));
      col = mix(col, c0, 0.45 * stitch);
      col = col * (0.91 + 0.11 * grain);
      col += c0 * (0.10 * broad + 0.2 * gleamAmt);
    } else {
      col = mix(c1, c2, 0.42 + 0.56 * dif);
      col = mix(col, c0, clamp(0.75 * spec + 0.8 * trim + 0.55 * gleamAmt, 0.0, 1.0));
      col = mix(col, c2, 0.45 * stitch);
      col = col * (0.9 + 0.13 * grain);
      col += c2 * (0.10 * broad + 0.2 * gleamAmt);
    }
  }
  return col * (0.86 + 0.14 * tilt);
}

vec4 sfPaint(vec4 under, vec3 col, float sdUv) {
  float sdOpen = sdUv - 0.014;
  float a = fillw(sdOpen, 0.16);
  vec3 ink = inked(col, sdOpen);
  float outA = a + under.a * (1.0 - a);
  vec3 outC = outA > 1e-4 ? (ink * a + under.rgb * under.a * (1.0 - a)) / outA : ink;
  return vec4(outC, outA);
}

vec4 shape(vec2 uv) {
  float PI = 3.14159265;
  float span = p_span;
  float drop = p_drop;
  float base = p_base;
  float top = base + drop;
  float rowH = drop / 3.0;
  float r1 = base + rowH;
  float r2 = base + 2.0 * rowH;
  float cL = -span / 3.0;
  float cR = span / 3.0;
  float wSide = span * 2.0 / 3.0;
  float rad = min(0.022, rowH * 0.09);

  vec2 w = vec2(uv.x * SIZE.x, uv.y * SIZE.y + p_cy);

  float q = clamp((U - 0.06) * p_pace / 0.60, 0.0, 1.0);
  float a1 = PI * sfSmooth(clamp((q - 0.01) / 0.21, 0.0, 1.0));
  float a2 = PI * sfSmooth(clamp((q - 0.22) / 0.21, 0.0, 1.0));
  float a3 = PI * sfSmooth(clamp((q - 0.43) / 0.17, 0.0, 1.0));
  float a4 = PI * sfSmooth(clamp((q - 0.60) / 0.17, 0.0, 1.0));

  float descend = sfSmooth(clamp((q - 0.77) / 0.12, 0.0, 1.0));
  float since = max(q - 0.89, 0.0);
  float damp = exp(-11.0 * since);
  float bounce = p_settle * rowH * 0.11 * damp * sin(since * 32.0);
  float squash = p_settle * 0.12 * damp * sin(min(since * 11.0, PI));

  float keep = 1.0 - smoothstep(0.92, 0.995, U);
  if (keep < 0.02) return vec4(0.0);
  vec2 rest = vec2(0.0, base + rowH * 0.5);
  w = rest + (w - rest) / max(keep, 0.02);
  w.y = base + (w.y - base) / max(1.0 - squash, 0.5);
  w.y += rowH * descend - bounce;
  float intro = 0.35 + 0.65 * (1.0 - pow(1.0 - clamp(U / 0.10, 0.0, 1.0), 3.0));
  w.x /= intro;

  float flutter = p_billow * (1.0 - 0.62 * sfSmooth(clamp(q / 0.82, 0.0, 1.0)));
  float ph = PLAY * 6.2831853;
  float t = T;
  float yv = (w.y - base) / max(drop, 0.001);
  float xv = w.x / max(span, 0.001);
  float swayX = 0.035 * span * p_billow * sin(1.55 * t + ph);
  float bx = 0.10 * span * flutter * (
      0.62 * sin(7.4 * yv - 2.3 * t + ph + 0.8 * sin(5.2 * yv + 1.1 * t))
    + 0.36 * sin(6.4 * xv + 4.1 * yv - 3.5 * t + 1.7 * ph));
  float by = drop * flutter * (
      0.036 * sin(3.6 * xv + 2.8 * t + ph + 1.1 * yv)
    - 0.075 * exp(-2.0 * xv * xv));
  vec2 p = vec2(w.x - swayX - bx, w.y - by);

  float px = clamp((p.x + span) / (2.0 * span), 0.0, 1.0);
  float py = clamp((p.y - base) / drop, 0.0, 1.0);
  vec4 acc = vec4(0.0);

  if (q <= 0.01) {
    float sd = sfRect(p, vec2(0.0, base + drop * 0.5), vec2(span, drop * 0.5), rad);
    acc = sfPaint(acc, sfCloth(vec2(px, py), 1.0, 1.0, 0.0), sd / SIZE.x);
  } else if (a2 <= 0.0) {
    float ca = cos(a1);
    float sdBase = sfRect(p, vec2((cL + span) * 0.5, base + drop * 0.5), vec2((span - cL) * 0.5, drop * 0.5), rad);
    acc = sfPaint(acc, sfCloth(vec2(px, py), 1.0, 1.0, 0.0), sdBase / SIZE.x);
    if (abs(ca) > 0.03) {
      float xa = cL;
      float xb = cL - wSide * ca;
      float sdF = sfRect(p, vec2((xa + xb) * 0.5, base + drop * 0.5), vec2(abs(xb - xa) * 0.5, drop * 0.5), rad);
      acc.rgb *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.16, sdF));
      float l = (cL - p.x) / ca;
      float xm = cL - l;
      float mu = clamp(0.5 + xm / (2.0 * span), 0.0, 1.0);
      acc = sfPaint(acc, sfCloth(vec2(mu, py), ca > 0.0 ? 1.0 : -1.0, abs(ca), 0.0), sdF / SIZE.x);
    }
  } else if (a3 <= 0.0) {
    float sdStrip = sfRect(p, vec2(0.0, base + drop * 0.5), vec2(span / 3.0, drop * 0.5), rad);
    float muL = clamp(0.5 + (2.0 * cL - p.x) / (2.0 * span), 0.0, 1.0);
    acc = sfPaint(acc, sfCloth(vec2(muL, py), -1.0, 1.0, 0.0), sdStrip / SIZE.x);
    float ca = cos(a2);
    if (abs(ca) > 0.03) {
      float xa = cR;
      float xb = cR + wSide * ca;
      float sdF = sfRect(p, vec2((xa + xb) * 0.5, base + drop * 0.5), vec2(abs(xb - xa) * 0.5, drop * 0.5), rad);
      acc.rgb *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.16, sdF));
      float l = (p.x - cR) / ca;
      float xm = cR + l;
      float mu = clamp(0.5 + xm / (2.0 * span), 0.0, 1.0);
      acc = sfPaint(acc, sfCloth(vec2(mu, py), ca > 0.0 ? 1.0 : -1.0, abs(ca), 0.0), sdF / SIZE.x);
    }
  } else if (a4 <= 0.0) {
    float sdUp = sfRect(p, vec2(0.0, (r1 + top) * 0.5), vec2(span / 3.0, (top - r1) * 0.5), rad);
    float muR = clamp(0.5 + (2.0 * cR - p.x) / (2.0 * span), 0.0, 1.0);
    float mvUp = clamp((p.y - base) / drop, 0.0, 1.0);
    acc = sfPaint(acc, sfCloth(vec2(muR, mvUp), -1.0, 1.0, 0.0), sdUp / SIZE.x);
    float ca = cos(a3);
    if (abs(ca) > 0.03) {
      float ya = r1;
      float yb = r1 - rowH * ca;
      float sdF = sfRect(p, vec2(0.0, (ya + yb) * 0.5), vec2(span / 3.0, abs(yb - ya) * 0.5), rad);
      acc.rgb *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.16, sdF));
      float l = (r1 - p.y) / ca;
      float ym = r1 - l;
      float mu = ca > 0.0 ? muR : clamp(0.5 + p.x / (2.0 * span), 0.0, 1.0);
      float mv = clamp((ym - base) / drop, 0.0, 1.0);
      acc = sfPaint(acc, sfCloth(vec2(mu, mv), -1.0, abs(ca), 0.0), sdF / SIZE.x);
    }
  } else {
    float sdMid = sfRect(p, vec2(0.0, (r1 + r2) * 0.5), vec2(span / 3.0, rowH * 0.5), rad);
    float mvMid = clamp((2.0 * r1 - p.y - base) / drop, 0.0, 1.0);
    float muC = clamp(0.5 + p.x / (2.0 * span), 0.0, 1.0);
    acc = sfPaint(acc, sfCloth(vec2(muC, mvMid), -1.0, 1.0, 0.0), sdMid / SIZE.x);
    float ca = cos(a4);
    if (abs(ca) > 0.03) {
      float ya = r2;
      float yb = r2 + rowH * ca;
      float sdF = sfRect(p, vec2(0.0, (ya + yb) * 0.5), vec2(span / 3.0, abs(yb - ya) * 0.5), rad);
      acc.rgb *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.16, sdF));
      float l = (p.y - r2) / ca;
      float ym = r2 + l;
      float mu = ca > 0.0 ? clamp(0.5 + (2.0 * cR - p.x) / (2.0 * span), 0.0, 1.0) : muC;
      float mv = clamp((ym - base) / drop, 0.0, 1.0);
      float gleam = 0.0;
      if (ca < 0.0) gleam = 0.85 * exp(-pow(abs((q - 0.92) * 7.0), 2.0));
      vec3 colF = sfCloth(vec2(mu, mv), -1.0, abs(ca), gleam);
      if (ca < -0.35) {
        // The stacked layers peeking out along the folded edges of the bundle.
        float de = min(min(p.x - cL, cR - p.x), p.y - r1);
        float band = (smoothstep(0.085, 0.10, de) - smoothstep(0.13, 0.145, de))
          + (smoothstep(0.015, 0.03, de) - smoothstep(0.06, 0.075, de));
        colF = mix(colF, c1, EDGE < 0.2 ? step(0.5, band) : 0.55 * band);
      }
      acc = sfPaint(acc, colF, sdF / SIZE.x);
    }
  }
  return vec4(clamp(acc.rgb, 0.0, 1.0), clamp(acc.a, 0.0, 1.0));
}`,
});
