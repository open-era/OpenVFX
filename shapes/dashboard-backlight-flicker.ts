import { defineShape } from '../core/index.ts';

// Shapes for light.dashboard-backlight-flicker: an amber gauge cluster seen in space.
// The panel and gauge dishes are real solids in the effect file; these shapes draw the soft backlight halo, the lit
// gauge faces with ticks, the exposed filament loops and the sweeping needles, all on vertical cards parallel to the
// panel. Every layer computes its own colour from its three roles (c0, c1, c2); no colour is written into the GLSL.

// Soft amber flicker of a warm backlight: a slow swell plus two shallow dips and three light flutters per cycle.
// t is the layer time 0..1, periodic, so the loop closes exactly; depth 0 is a steady light.
const FLICKER = `float dashFlick(float t, float phase, float depth) {
  float w0 = 0.5 + 0.5 * sin(6.2831853 * (t + phase));
  float w1 = 0.5 + 0.5 * sin(6.2831853 * (2.0 * t + 2.0 * phase + 0.11));
  float w2 = 0.5 + 0.5 * sin(6.2831853 * (3.0 * t + 3.0 * phase + 0.37));
  return clamp(1.0 - depth * 0.90 * (0.30 * w0 + 0.40 * w1 + 0.30 * w2), 0.15, 1.0);
}`;

/** Flat-host silhouette of the dashboard housing: a wide rounded panel with a bevelled rim. */
export const dashboardHousing = defineShape({
  name: 'dashboard-housing',
  about: 'A wide rounded dashboard panel with a lit bezel rim, the 2D stand-in for the extruded housing.',
  params: { halfW: 1.9, halfH: 0.85, rc: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec2 q = abs(w) - vec2(max(p_halfW - p_rc, 0.0), max(p_halfH - p_rc, 0.0));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_rc;
  float grad = clamp(0.5 - w.y / max(2.0 * p_halfH, 1e-4), 0.0, 1.0);
  float across = clamp(0.5 + w.x / max(2.0 * p_halfW, 1e-4), 0.0, 1.0);
  vec3 body = mix(mix(c0, c1, 0.42), c0, 0.30 * (1.0 - grad));
  body = mix(body, c1, 0.16 * across * grad);
  float rim = smoothstep(-0.055, -0.012, d) * (1.0 - smoothstep(-0.022, 0.0, d));
  vec3 fc = mix(body, c2, 0.5 * rim);
  fc = inked(fc, d);
  return vec4(fc, fillw(d, 0.28));
}`,
});

/** Flat-host silhouette of one round gauge body: the accent bezel ring around the dial. */
export const dashboardBezel = defineShape({
  name: 'dashboard-bezel',
  about: 'A round gauge bezel with a raised glinting bevel, the 2D stand-in for the extruded gauge body.',
  params: { halfW: 0.62, halfH: 0.62, radius: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  float R = max(p_radius, 1e-4);
  float r = length(w);
  float rn = clamp(r / R, 0.0, 1.0);
  float d = r - R * 0.985;
  vec3 body = mix(c1, c0, smoothstep(0.58, 0.74, rn));
  body = mix(body, c2, 0.55 * smoothstep(0.86, 0.93, rn) * (1.0 - smoothstep(0.94, 0.985, rn)));
  body = mix(body, c1, 0.40 * (1.0 - smoothstep(0.60, 0.76, rn)));
  vec3 fc = inked(body, d);
  return vec4(fc, fillw(d, 0.9));
}`,
});

/** Soft amber backlight glow: the halo behind the panel and the pool of light on the floor below. */
export const dashboardBacklight = defineShape({
  name: 'dashboard-backlight',
  about: 'Soft flickering amber glow: an elliptical halo behind a dashboard panel or a pool of light on the floor.',
  params: { halfW: 2.05, halfH: 1.4, phase: 0.3, depth: 0.55 },
  glsl: `${FLICKER}
vec4 shape(vec2 uv) {
  float lv = dashFlick(U, p_phase, p_depth);
  vec3 col = mix(c0, c1, 0.14) * mix(0.55, 1.05, lv);
  if (EDGE > 0.2) {
    float r = length(uv);
    col = mix(col, c2, 0.28 * smoothstep(0.40, 0.95, r));
    float a = pow(max(1.0 - r, 0.0), 1.45) * (0.52 + 0.40 * lv);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  // Flat themes: one solid rounded aura, deepest at its rim, with the theme's ink outline.
  vec2 e = vec2(uv.x * p_halfW, uv.y * p_halfH);
  float rx = max(p_halfW * 0.94, 1e-4);
  float ry = max(p_halfH * 0.80, 1e-4);
  float q = length(vec2(e.x / rx, e.y / ry));
  float d = (q - 1.0) * ry;
  float cov = fillw(d, 0.45);
  vec3 fc = mix(col, c2, 0.22 * smoothstep(0.55, 1.0, q));
  fc = inked(fc, d);
  return vec4(fc, cov);
}`,
});

/** The three lit amber gauge faces with tick marks, each flickering slightly out of step. */
export const gaugeFaces = defineShape({
  name: 'dashboard-gauge-faces',
  about: 'Three round amber-lit gauge faces in a row with tick marks, flickering softly with the backlight.',
  params: { halfW: 2.06, halfH: 0.88, spread: 1.06, radius: 0.5, phase: 0.3, depth: 0.55 },
  glsl: `${FLICKER}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float best = 1e9;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = w - vec2((fi - 1.0) * p_spread, 0.0);
    float R = max(p_radius, 1e-4);
    float rf = R * 0.66;
    float rd = length(g);
    if (rd < rf + R * 0.55 && rd < best + R * 0.55) {
      float lv = dashFlick(U, p_phase + fi * 0.06, p_depth);
      float bd = rd - rf;
      float rn = clamp(rd / rf, 0.0, 1.0);
      vec3 face = mix(c0, c2, 0.16 * rn);
      face = mix(face, c1, 0.10 * (1.0 - rn * rn));
      face *= mix(0.55, 0.98, lv);
      // Nine ticks along the upper arc, measured clockwise from straight up.
      float ang = atan(g.x, g.y);
      float span = 2.0;
      float n = 9.0;
      float k = clamp(floor((ang + span) / (2.0 * span) * (n - 1.0) + 0.5), 0.0, n - 1.0);
      float ta = -span + k * (2.0 * span) / (n - 1.0);
      float da = abs(ang - ta) * rd;
      float odd = mod(k, 2.0);
      float r1 = rf * mix(0.725, 0.795, odd);
      float r2 = rf * 0.950;
      float tw = rf * mix(0.018, 0.030, odd);
      float dTick = max(max(r1 - rd, rd - r2), da - tw);
      float faceCov = fillw(bd, 0.36);
      vec3 fc = face;
      if (EDGE <= 0.2) fc = inked(fc, bd);
      float tickCov = fillw(dTick, 0.07) * faceCov;
      fc = mix(fc, mix(c2, c0, 0.16), tickCov);
      float a = faceCov;
      if (EDGE > 0.2) {
        float gl = EDGE * 0.32 * halo(max(bd, 0.0), R * 0.16) * (0.35 + 0.65 * lv) * mix(0.55, 0.98, lv);
        a = max(a, gl);
      }
      if (a > 0.004 && rd < best) { best = rd; col = fc; cov = a; }
    }
  }
  return vec4(col, cov);
}`,
});

/** Three sweeping needles with hubs, one per gauge, each at its own resting angle and sweep phase. */
export const gaugeNeedles = defineShape({
  name: 'dashboard-gauge-needles',
  about: 'Three tapered needles with round hubs that sweep across the gauge faces at their own angles.',
  params: { halfW: 2.06, halfH: 0.88, spread: 1.06, radius: 0.5, sweep: 0.55, rate: 2, phase: 0.3, depth: 0.55 },
  glsl: `${FLICKER}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float best = 1e9;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = w - vec2((fi - 1.0) * p_spread, 0.0);
    float R = max(p_radius, 1e-4);
    float rg = length(g);
    if (rg < R * 0.95 && rg < best) {
      float lv = dashFlick(U, p_phase + fi * 0.06, p_depth);
      float seedA = hash21(vec2(fi + 1.7, PLAY * 17.3));
      float seedB = hash21(vec2(fi + 5.1, PLAY * 9.7));
      float base = (fi - 1.0) * 0.62 + (seedA - 0.5) * 0.44;
      float amp = p_sweep * (0.72 + 0.28 * seedB);
      float ang = base + amp * sin(6.2831853 * (p_rate * U + PLAY + fi * 0.31));
      vec2 dir = vec2(sin(ang), cos(ang));
      float py = dot(g, dir);
      float px = dot(g, vec2(dir.y, -dir.x));
      float tip = R * 0.66;
      float tail = -R * 0.20;
      float t = clamp(py / tip, 0.0, 1.0);
      float hw = mix(R * 0.095, R * 0.042, t);
      float dPtr = max(abs(px) - hw, max(tail - py, py - tip));
      float dHub = rg - R * 0.145;
      float pc = fillw(dPtr, 0.07);
      float hc = fillw(dHub, 0.10);
      float a = max(pc, hc);
      if (a > 0.004) {
        vec3 ptr = mix(c1, c0, clamp(0.55 + 0.35 * lv, 0.0, 1.0)) * mix(0.78, 1.08, lv);
        ptr = mix(ptr, c0, 0.15 * t);
        vec3 hub = mix(c1, c0, 0.50);
        ptr = inked(ptr, dPtr);
        hub = inked(hub, dHub);
        best = rg;
        col = mix(ptr, hub, hc);
        cov = a;
      }
    }
  }
  return vec4(col, cov);
}`,
});

/** Exposed filament loops: three small coiled loops per gauge that glow and flicker with the backlight. */
export const gaugeFilaments = defineShape({
  name: 'dashboard-gauge-filaments',
  about: 'Exposed amber filament coils of three loops per gauge, glowing and flickering; reveal sets how bright and thick they are.',
  params: { halfW: 2.06, halfH: 0.88, spread: 1.06, radius: 0.5, phase: 0.3, depth: 0.55, reveal: 0.45 },
  glsl: `${FLICKER}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  float on = smoothstep(0.02, 0.14, p_reveal);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float best = 1e9;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = w - vec2((fi - 1.0) * p_spread, 0.0);
    float R = max(p_radius, 1e-4);
    float rg = length(g);
    if (rg < R * 0.95 && rg < best) {
      float lv = dashFlick(U, p_phase + fi * 0.06, p_depth);
      float dLoop = 1e9;
      for (int k = 0; k < 3; k++) {
        float fk = float(k);
        vec2 o = g - vec2((fk - 1.0) * R * 0.21, 0.0);
        float tl = (fk - 1.0) * 0.16 + (hash21(vec2(fi * 3.0 + fk + 1.3, PLAY * 11.0)) - 0.5) * 0.12;
        vec2 p = rot2(-tl) * o;
        float rx = R * 0.19;
        float ry = R * 0.36;
        float q = length(vec2(p.x / rx, p.y / ry)) - 1.0;
        vec2 gr = vec2(p.x / (rx * rx), p.y / (ry * ry));
        float d = q / max(length(gr), 1e-4);
        dLoop = min(dLoop, abs(d));
      }
      float hw = R * (0.024 + 0.085 * p_reveal) * on;
      float dWire = dLoop - hw;
      float core = fillw(dWire, 0.05);
      float a = core;
      if (EDGE > 0.2) {
        float gl = EDGE * 0.70 * halo(max(dWire, 0.0), R * 0.12) * on * (0.25 + 0.75 * p_reveal) * (0.50 + 0.50 * lv);
        a = max(a, gl);
      }
      if (a > 0.004) {
        vec3 hot = mix(c1, c0, 0.75) * mix(0.68, 1.08, lv);
        vec3 wireCol = mix(mix(c2, c1, 0.55), hot, clamp(0.45 + 0.55 * p_reveal, 0.0, 1.0));
        best = rg;
        col = wireCol;
        cov = a;
      }
    }
  }
  return vec4(col, cov * on);
}`,
});
