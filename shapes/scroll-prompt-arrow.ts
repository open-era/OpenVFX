import { defineShape } from '../core/define.ts';

// A chunky downward-pointing chevron with a bright inner ridge, a shaded outer bevel and a soft glow.
// Role order kept by the effect: c0 primary body, c1 accent ridge, c2 secondary outer bevel.
export const scrollChevron = defineShape({
  name: 'scroll-prompt-chevron',
  about: 'A bold downward chevron arrow with a hot inner ridge, a shaded outer bevel and a soft glow.',
  params: { fit: 1, band: 1, heat: 0.55, glow: 0.6 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv / max(p_fit, 0.015);
  float soft = smoothstep(0.2, 0.24, EDGE);
  float band = clamp(p_band, 0.35, 1.25);
  float t = 0.21 * band;
  float d0 = min(sdSeg(q, vec2(-0.62, 0.40), vec2(0.0, -0.42)), sdSeg(q, vec2(0.62, 0.40), vec2(0.0, -0.42)));
  float d = d0 - t;
  float depth = t - d0;
  float heat = clamp(p_heat, 0.0, 1.0);
  float o1 = t * 0.46;
  float o2 = t * (0.8 - 0.16 * heat);
  float bw = mix(0.006, t * 0.09, soft);
  float outer = 1.0 - smoothstep(o1 - bw, o1 + bw, depth);
  float ridge = smoothstep(o2 - bw, o2 + bw, depth);
  vec3 paint = c0;
  paint = mix(paint, c2, outer);
  paint = mix(paint, c1, ridge);
  float coreD = abs(depth - t) - t * 0.11;
  paint = mix(paint, c1, fillw(coreD, 0.14) * heat * 0.85);
  float body = fillw(d, 0.5);
  vec3 bodyCol = inked(paint, d * max(1.0, t / 0.12));
  float glowA = min(soft * p_glow * halo(max(d, 0.0), 0.13 * band + 0.04), 0.85);
  vec3 glowCol = mix(c0, c1, 0.45);
  float a = max(body, glowA);
  return vec4(mix(glowCol, bodyCol, body), a);
}`,
});

// The pulsing glow behind the arrow: a soft layered radial light in lit themes, a double-coloured ring in flat ones.
export const scrollHalo = defineShape({
  name: 'scroll-prompt-halo',
  about: 'A pulsing round glow behind the arrow: a soft radial light in lit themes and a double-coloured ring in flat ones.',
  params: { fit: 1, pulse: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / max(p_fit, 0.015);
  float soft = smoothstep(0.2, 0.24, EDGE);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float r = length(q);
  float rad = 0.64 + 0.12 * pulse;
  float cone = 1.0 - smoothstep(0.0, 0.94, r);
  vec3 glowCol = mix(c0, c1, smoothstep(0.05, 0.42, r));
  glowCol = mix(glowCol, c2, smoothstep(0.52, 0.9, r));
  float glowA = soft * (0.24 + 0.42 * pulse) * cone * cone;
  float band = rad * 0.16;
  float rr = rad * 0.78;
  float dRing = abs(r - rr) - band;
  float inner = fillw(r - rr, 0.3);
  vec3 flatCol = mix(c1, c0, inner);
  flatCol = inked(flatCol, dRing * max(1.0, band / 0.05));
  float flatA = fill(dRing) * (1.0 - soft);
  float a = max(glowA, flatA);
  vec3 col = mix(glowCol, flatCol, flatA);
  return vec4(col, a);
}`,
});

// A slim vertical scroll rail with a bright centre line and short scale ticks across it.
export const scrollRail = defineShape({
  name: 'scroll-prompt-rail',
  about: 'A slim vertical glowing scroll rail with a bright centre line and short scale ticks across it.',
  params: { top: 2.2, w: 0.085, ticks: 3, pulse: 0.3, fit: 1, glow: 0.5 },
  glsl: `float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  vec2 w = (uv * SIZE) / max(p_fit, 0.015);
  float y = w.y + 0.5 * p_top;
  float x = w.x;
  float hw = max(p_w, 0.008);
  float top = max(p_top, hw * 2.0 + 0.05);
  float soft = smoothstep(0.2, 0.24, EDGE);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float d = sdCap(vec2(x, y), vec2(0.0, hw), vec2(0.0, top - hw), hw);
  float body = fill(d);
  float cr = hw * (0.30 + 0.14 * pulse);
  float dc = sdCap(vec2(x, y), vec2(0.0, hw * 1.35), vec2(0.0, top - hw * 1.35), cr);
  float core = fillw(dc, 0.25);
  float tickMark = 0.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_ticks) {
      float ty = top * mix(0.24, 0.78, (float(i) + 0.5) / max(p_ticks, 1.0));
      float dt = abs(y - ty) - hw * 0.16;
      float dx = abs(x) - hw * 1.55;
      tickMark = max(tickMark, fillw(max(dt, dx), 0.2));
    }
  }
  vec3 paint = c0;
  paint = mix(paint, c1, core);
  paint = mix(paint, c2, tickMark);
  vec3 bodyCol = inked(paint, d * max(1.0, hw / 0.025));
  float paintA = max(body * mix(1.0, 0.38, soft), max(core, tickMark));
  float glowA = min(soft * p_glow * halo(max(d, 0.0), hw * 1.6), 0.85);
  vec3 glowCol = mix(c0, c1, 0.5);
  float a = max(paintA, glowA);
  return vec4(mix(glowCol, bodyCol, paintA), a);
}`,
});

// A flattened elliptical landing pulse: a core flash inside two expanding rings.
export const scrollLanding = defineShape({
  name: 'scroll-prompt-landing',
  about: 'A flattened elliptical landing pulse: a bright core flash inside two expanding rings that thin as they spread.',
  params: { rad: 0.5, thick: 0.24, flash: 0.6, bloom: 1, fit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / max(p_fit, 0.015);
  float soft = smoothstep(0.2, 0.24, EDGE);
  float r = length(q);
  float rad = max(p_rad, 0.03);
  float th = max(p_thick, 0.006);
  float flash = clamp(p_flash, 0.0, 1.0);
  float alive = step(0.008, p_thick);
  float inkK = max(1.0, 0.7 / th);
  float dRing = abs(r - rad) - th * 0.5;
  float sIn = clamp((r - (rad - th * 0.5)) / th, 0.0, 1.0);
  vec3 ringCol = inked(mix(c1, c0, sIn), dRing * inkK);
  float dEcho = abs(r - rad * 0.60) - th * 0.15;
  vec3 echoCol = inked(c2, dEcho * inkK);
  float flashR = rad * (0.12 + 0.42 * flash);
  float dFlash = r - flashR;
  vec3 flashCol = inked(mix(c1, c0, smoothstep(0.0, max(flashR, 1e-3), r)), dFlash * 1.2);
  float aRing = fill(dRing);
  float aEcho = fill(dEcho);
  float aFlash = fill(dFlash) * step(0.04, flash);
  float body = max(max(aRing, aEcho), aFlash);
  vec3 paint = mix(flashCol, echoCol, aEcho);
  paint = mix(paint, ringCol, aRing);
  float glowA = soft * p_bloom * (0.62 * halo(max(dRing, 0.0), th + 0.10) + 0.38 * flash * halo(max(dFlash, 0.0), flashR * 0.7 + 0.08));
  glowA = min(glowA, 0.85) * (1.0 - smoothstep(0.80, 0.99, r));
  vec3 glowCol = mix(c1, c0, 0.35);
  float a = max(body, glowA) * alive;
  return vec4(mix(glowCol, paint, body), a);
}`,
});
