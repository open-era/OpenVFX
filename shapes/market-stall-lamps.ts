import { defineShape } from '../core/index.ts';

// Shapes for light.market-stall-lamps: a row of night-market stalls that stay put and light their lamps one by one.
// The stalls themselves are real 3D solids; `stallFront` is the drawn front elevation 2D hosts use in their place.
// Colours are only ever the layer's roles (c0, c1, c2).

/** Front elevation of one stall: counter, posts, goods, striped awning with a scalloped edge and a hanging lantern. */
export const stallFront = defineShape({
  name: 'market-stall-front',
  about: 'The front of a market stall: a wooden counter with goods, posts, a striped scalloped awning and a hanging lantern that lights up.',
  params: { halfW: 1, halfH: 1.04, cy: 0.96, stallH: 1.95, lampH: 1.4, lit: 0, flash: 0, open: 1 },
  thin: 'open',
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH) + vec2(0.0, p_cy);
  float sc = mix(0.05, 1.0, pow(clamp(p_open, 0.0, 1.0), 0.65));
  vec2 q = w / sc;
  float x = q.x;
  float y = q.y;
  float LH = p_lampH;
  float lit = clamp(p_lit, 0.0, 1.0);
  float fl = clamp(p_flash, 0.0, 1.0);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  // Front posts rising from the counter to the awning.
  float dP = max(abs(abs(x) - 0.72) - 0.055, max(0.72 - y, y - (LH + 0.22)));
  float fP = fillw(dP, 0.22);
  col = mix(col, inked(mix(c1, c0, 0.38), dP), fP);
  cov = max(cov, fP);
  // Striped awning: band with a scalloped lower edge and a darker top ridge.
  float yb = LH + 0.20 - 0.06 * abs(sin(x * 4.7));
  float dR = max(abs(x) - 0.98, max(yb - y, y - (LH + 0.56)));
  float stp = step(0.5, fract((x + 0.98) * 2.06));
  vec3 roofC = mix(c2, c0, 0.78 * stp);
  roofC = mix(roofC, c1, 0.45 * smoothstep(LH + 0.47, LH + 0.56, y));
  float fR = fillw(dR, 0.32);
  col = mix(col, inked(roofC, dR), fR);
  cov = max(cov, fR);
  // Hanger rod and lantern cap.
  float dH = max(abs(x) - 0.024, max(LH + 0.16 - y, y - (LH + 0.24)));
  float fH = fillw(dH, 0.06);
  col = mix(col, inked(c1 * 0.85, dH), fH);
  cov = max(cov, fH);
  float dC = max(abs(x) - mix(0.112, 0.055, clamp((y - (LH + 0.12)) / 0.075, 0.0, 1.0)), max(LH + 0.115 - y, y - (LH + 0.195)));
  float fC = fillw(dC, 0.1);
  col = mix(col, inked(c1 * 0.85, dC), fC);
  cov = max(cov, fC);
  // Glass lantern body: dark until its lamp catches, then hot in the middle.
  vec2 g = vec2(x, y - LH);
  float dG = (length(vec2(g.x / 0.155, g.y / 0.135)) - 1.0) * 0.14;
  float rr = clamp(length(vec2(g.x / 0.155, g.y / 0.135)), 0.0, 1.0);
  vec3 glass = mix(c1, mix(c0, c2, 0.35), lit);
  glass = mix(glass, c2, clamp(lit * (0.62 * (1.0 - rr * rr) + 0.45 * fl), 0.0, 1.0));
  glass = mix(glass, c1 * 0.7, smoothstep(0.82, 1.0, rr) * (1.0 - 0.55 * lit));
  float fG = fillw(dG, 0.22);
  col = mix(col, inked(glass, dG), fG);
  cov = max(cov, fG);
  // Bottom knob of the lantern.
  float dK = max(abs(x) - 0.045, max(LH - 0.19 - y, y - (LH - 0.15)));
  float fK = fillw(dK, 0.08);
  col = mix(col, inked(c1 * 0.8, dK), fK);
  cov = max(cov, fK);
  // Counter body with plank seams, an overhanging top board and goods laid on it.
  float dB = max(abs(x) - 0.74, max(0.08 - y, y - 0.70));
  vec3 wood = mix(c1, c0, 0.20 + 0.34 * clamp((y - 0.08) / 0.62, 0.0, 1.0));
  wood *= 0.84 + 0.16 * step(0.5, fract((x + 1.0) * 3.0));
  float fB = fillw(dB, 0.36);
  col = mix(col, inked(wood, dB), fB);
  cov = max(cov, fB);
  float dT = max(abs(x) - 0.84, max(0.66 - y, y - 0.78));
  float fT = fillw(dT, 0.26);
  col = mix(col, inked(mix(c0, c2, 0.2), dT), fT);
  cov = max(cov, fT);
  float dA = max(abs(x + 0.40) - 0.14, max(0.78 - y, y - 0.99));
  float fA = fillw(dA, 0.16);
  col = mix(col, inked(mix(c2, c0, 0.55), dA), fA);
  cov = max(cov, fA);
  float dBox = max(abs(x - 0.34) - 0.16, max(0.78 - y, y - 1.02));
  float fBox = fillw(dBox, 0.16);
  col = mix(col, inked(mix(c2, c0, 0.3), dBox), fBox);
  cov = max(cov, fBox);
  // Dark plinth line along the paving.
  float dS = max(abs(x) - 0.88, max(-0.05 - y, y - 0.03));
  float fS = fillw(dS, 0.2);
  col = mix(col, inked(mix(c1, c0, 0.1) * 0.75, dS), fS);
  cov = max(cov, fS);
  // In soft themes keep the timber deep so the lit lamps carry the brightest light.
  if (EDGE > 0.2) col *= 0.78;
  return vec4(col, cov);
}`,
});

/** Halo around one hanging lamp: soft light plus an ignition ring in soft themes, a solid inked disc in flat ones. */
export const stallHalo = defineShape({
  name: 'market-stall-halo',
  about: 'A lamp halo that flares with an expanding ring when the lamp catches, then flickers as steady light.',
  params: { flash: 0, pulse: 0, flicker: 0.3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float fl = 1.0 - clamp(p_flicker, 0.0, 1.0) * (0.5 + 0.5 * sin(T * 17.0 + p_phase * 6.2831853) * sin(T * 7.31 + p_phase * 2.3));
  float pu = clamp(p_pulse, 0.0, 1.0);
  float ringR = mix(0.30, 0.96, pu);
  float ringW = mix(0.24, 0.07, pu);
  float fa = clamp(p_flash, 0.0, 1.0);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  if (EDGE > 0.2) {
    float inner = halo(r, 0.44 + 0.10 * fa);
    float mid = halo(r, 0.74);
    float outer = halo(r, 0.99);
    float ring = halo(abs(r - ringR), ringW) * fa;
    float a = clamp(0.68 * inner + 0.36 * mid + 0.24 * outer + 0.50 * ring, 0.0, 1.0);
    vec3 body = mix(c1, c0, clamp(0.50 + 0.30 * mid + 0.25 * inner + 0.15 * fa, 0.0, 1.0));
    body = mix(body, c2, clamp(0.48 * inner + 0.40 * ring, 0.0, 1.0));
    col = body * fl;
    cov = a;
  } else {
    float bodyR = 0.56 + 0.08 * fa;
    float d = (r - bodyR) * 0.9;
    float b = fillw(d, 0.5);
    if (b > 0.0) {
      float rr = clamp(r / bodyR, 0.0, 1.0);
      float inner = 1.0 - smoothstep(0.15, 0.72, rr);
      vec3 body = mix(c1, c0, clamp(0.15 + 0.75 * (1.0 - rr * rr), 0.0, 1.0));
      body = mix(body, c2, clamp(0.72 * inner * inner + 0.35 * fa, 0.0, 1.0));
      body = mix(body, c0 * 0.55, smoothstep(-0.11, -0.035, d) * (1.0 - 0.65 * inner));
      col = inked(body, d) * fl;
      cov = b;
    }
    float rd = (abs(r - ringR) - ringW * 0.42) * 0.9;
    float rc = fillw(rd, 0.28) * step(0.05, fa);
    if (rc > 0.0) {
      col = mix(col, c2 * fl, rc);
      cov = max(cov, rc);
    }
  }
  return vec4(col, cov);
}`,
});

/** Pools of lamp light on the floor under a row of stalls, each igniting in turn and flickering with its lamp. */
export const stallPools = defineShape({
  name: 'market-stall-pools',
  about: 'Elliptical pools of warm lamp light lying on the floor beneath a row of stalls, igniting one after another.',
  params: {
    count: 3, spacing: 2.4, glow: 0.95, start: 0.26, step: 0.42, attack: 0.42,
    halfW: 3.4, halfD: 0.55, poolY: -0.05, flicker: 0.3, phase: 0, fade: 1,
  },
  thin: 'fade',
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfD);
  float rx = p_glow * 0.95;
  float ry = p_glow * 0.50;
  float open = clamp(p_fade, 0.0, 1.0);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float asum = 0.0;
  vec3 csum = vec3(0.0);
  float best = 1e9;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float cx = (fi - 0.5 * (p_count - 1.0)) * p_spacing;
    float age = T - (p_start + fi * p_step);
    float grow = clamp(age / max(p_attack, 0.01), 0.0, 1.0);
    float lit = live * step(0.0, age) * (grow * grow * (3.0 - 2.0 * grow));
    float pu = clamp(age / 0.55, 0.0, 1.0);
    float flash = sin(3.14159265 * pu) * step(0.0, age) * live;
    float fl = 1.0 - clamp(p_flicker, 0.0, 1.0) * 0.5 * (0.5 + 0.5 * sin(T * 16.3 + fi * 2.71 + p_phase * 6.2831853) * sin(T * 6.9 + fi * 1.93 + p_phase * 3.1));
    float rad = (0.35 + 0.65 * lit) * open;
    vec2 q = w - vec2(cx, p_poolY);
    vec2 e = q / vec2(max(rx * rad, 0.0001), max(ry * rad, 0.0001));
    float dd = length(e);
    float span = min(rx, ry) * rad * 0.4;
    if (lit > 0.001) {
      float rn = abs(dd - mix(0.22, 0.98, pu));
      if (EDGE > 0.2) {
        float pool = halo(dd, 1.0);
        float hot = halo(dd, 0.55);
        float a = clamp((0.60 * pool + 0.34 * hot) * lit * fl, 0.0, 1.0);
        vec3 pc = mix(c0, c1, clamp(0.30 + 0.50 * pool, 0.0, 1.0));
        pc = mix(pc, c2, clamp(0.30 * hot + 0.35 * flash * pool, 0.0, 1.0));
        csum += pc * a;
        asum += a;
        float ra = halo(rn, 0.16) * flash * 0.50;
        csum += mix(c2, c1, 0.3) * ra;
        asum += ra;
      } else {
        vec3 pcol = vec3(0.0);
        float pcov = 0.0;
        float d1 = (dd - 1.0) * span;
        float b1 = fillw(d1, 0.35);
        if (b1 > 0.0) {
          pcol = inked(mix(c0, c1, 0.12 + 0.25 * flash) * fl, d1);
          pcov = b1;
        }
        float d2 = (dd - 0.68) * span;
        float b2 = fillw(d2, 0.25);
        if (b2 > 0.0) {
          pcol = mix(pcol, inked(mix(c1, c2, 0.18 + 0.3 * flash) * fl, d2), b2);
          pcov = max(pcov, b2);
        }
        float d3 = (dd - 0.34) * span;
        float b3 = fillw(d3, 0.2);
        if (b3 > 0.0) {
          pcol = mix(pcol, inked(mix(c2, c0, 0.12 + 0.3 * flash) * fl, d3), b3);
          pcov = max(pcov, b3);
        }
        float rc = fillw((rn - 0.05) * 0.22, 0.22) * step(0.05, flash);
        if (rc > 0.0) {
          pcol = mix(pcol, c2 * fl, rc);
          pcov = max(pcov, rc);
        }
        if (pcov > 0.0 && dd < best) {
          best = dd;
          col = pcol;
          cov = pcov;
        }
      }
    }
  }
  if (EDGE > 0.2) {
    if (asum < 0.001) return vec4(col, 0.0);
    return vec4(csum / max(asum, 0.001), clamp(asum, 0.0, 1.0));
  }
  return vec4(col, cov);
}`,
});
