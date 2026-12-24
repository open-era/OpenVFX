import { defineShape } from '../core/define.ts';

// A metallic dye film lying on the floor: swirling iridescent bands, a broad specular
// sheen that sweeps across as it is played, and a rolled bright rim at its wavy edge.
export const dyeFilm = defineShape({
  name: 'metallic-dye-film',
  about: 'A wavy pool of metallic dye with swirling iridescent bands and a sweeping specular sheen.',
  params: { radius: 0.93, lobes: 7, bulge: 0.055, swirl: 1.2, phase: 0, spin: 0, sheen: 0.3, gloss: 1, wave: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float lobe = sin(a * p_lobes + p_phase + 0.8 * sin(a * 2.0 + p_phase * 0.5));
  float R = p_radius * (1.0 + p_bulge * lobe);
  float d = r - R;
  if (d > 0.06) return vec4(0.0);
  float t = clamp(r / max(R, 0.001), 0.0, 1.0);
  // Swirling dye coordinates: twist harder with radius, turning slowly with spin.
  float tw = p_swirl * 1.9 * t + p_spin * 0.45;
  vec2 q1 = rot2(a + tw + p_phase) * uv;
  vec2 q2 = rot2(a * 2.0 - tw * 1.25 + p_phase * 1.7) * (uv * 1.38);
  float m1 = fbm(q1 * (1.6 + 0.7 * p_swirl) + vec2(p_phase * 2.1, p_spin * 0.45));
  float m2 = fbm(q2 * (2.1 + 0.9 * p_swirl) + vec2(p_spin * 0.3, 3.7 + p_phase));
  float marble = smoothstep(0.24, 0.78, m1 * 0.62 + m2 * 0.38);
  // Broad iridescent bands bent by the marbled dye.
  float band = 0.5 + 0.5 * sin(r * (7.5 + 5.5 * p_swirl) - p_spin * 2.2 + marble * 9.5 + a * 2.0 + p_phase);
  vec3 body = mix(c1, c0, 0.2 + 0.66 * marble);
  body = mix(body, c2, 0.6 * smoothstep(0.35, 0.9, band));
  // Metallic troughs and bright veins.
  float trough = (1.0 - smoothstep(0.3, 0.7, band)) * smoothstep(0.6, 0.25, marble);
  body *= 1.0 - 0.26 * trough;
  float vein = smoothstep(0.62, 0.86, m1 * 0.35 + m2 * 0.65);
  body = mix(body, c2 * 1.14, vein * 0.42);
  // Surface ripples catching the light.
  float rip = sin(r * 27.0 - p_spin * 4.2 + m1 * 8.0 + p_phase * 2.0);
  body *= 1.0 + p_wave * 0.11 * rip;
  body = mix(body, c2, p_wave * 0.22 * max(rip, 0.0) * (0.3 + 0.7 * t));
  // Broad metallic sheen sweeping across, plus a narrow glint.
  float dir = uv.x * 0.78 + uv.y * 0.62 + 0.34 * (uv.x * uv.x - uv.y * uv.y);
  float bw = 0.085 * p_gloss + 0.026;
  float bx = (dir - mix(-1.06, 1.06, p_sheen)) / bw;
  float sheen = exp(-bx * bx);
  float gw = 0.03 * p_gloss + 0.012;
  float gx = (dir - mix(-0.88, 0.88, p_sheen) + 0.1) / gw;
  float glint = exp(-gx * gx);
  vec3 hot = mix(c0, c2, 0.4) * 1.38;
  body = mix(body, hot, clamp(sheen * 0.66 * p_gloss, 0.0, 0.88));
  body += c2 * glint * 0.3 * p_gloss;
  // Rolled bright rim where the film beads at its edge.
  float rimB = smoothstep(0.86, 0.955, t) * (1.0 - smoothstep(0.985, 1.0, t));
  body = mix(body, c2 * 1.18, rimB * 0.5);
  body *= 0.86 + 0.18 * (1.0 - t * t);
  float cov = fillw(d, 0.4);
  float op = EDGE > 0.2 ? 0.9 : 1.0;
  return vec4(inked(body, d), cov * op);
}`,
});

// A metallic dye bubble: an iridescent marbled sphere with a bright rolled rim, a crescent
// highlight and a small companion glint. As it bursts it flashes and shatters into arcs.
export const dyeBubble = defineShape({
  name: 'metallic-dye-bubble',
  about: 'A glossy metallic dye bubble with iridescent bands, a bright rim and a specular highlight that shatters as it bursts.',
  params: { rim: 0.16, swirl: 1.6, phase: 0, glint: 0.6, wobble: 1, pop: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = 1.0 + 0.026 * p_wobble * (sin(a * 3.0 + p_phase + U * 6.0) + 0.6 * sin(a * 5.0 - U * 9.0 + p_phase * 2.0));
  float R = 0.9 * wob;
  float d = r - R;
  if (d > 0.05) return vec4(0.0);
  float t = clamp(r / max(R, 0.001), 0.0, 1.0);
  float ang = p_phase + a + p_swirl * 1.5 * t + 0.45 * sin(t * 4.0 - U * 3.2);
  vec2 q = rot2(ang) * uv;
  float m = fbm(q * (2.3 + 0.75 * p_swirl) + vec2(p_phase * 1.3, U * 0.7));
  float band = 0.5 + 0.5 * sin(t * (8.0 + 5.0 * p_swirl) + a * 2.0 + m * 6.0 - U * 2.4 + p_phase);
  vec3 body = mix(c2, c1, 0.32 + 0.72 * smoothstep(0.2, 0.78, m));
  body = mix(body, c1, 0.55 * smoothstep(0.35, 0.88, band));
  body *= 0.86 + 0.14 * smoothstep(0.0, 0.7, t);
  // Rolled bright rim, wider as p_rim grows.
  float rim = smoothstep(1.0 - 1.4 * p_rim, 1.0 - 0.25 * p_rim, t);
  body = mix(body, c0, clamp(rim * 0.82, 0.0, 0.9));
  // Specular crescent upper-left and a small companion glint lower-right.
  vec2 h1 = uv - vec2(-0.4, 0.44) * R;
  float s1 = exp(-dot(h1, h1) / (0.05 * p_glint + 0.01)) * smoothstep(0.25, 0.7, t) * (1.0 - smoothstep(0.93, 1.0, t));
  body = mix(body, c0, clamp(s1 * 0.95, 0.0, 0.92));
  vec2 h2 = uv - vec2(0.36, -0.42) * R;
  float s2 = exp(-dot(h2, h2) / 0.008) * 0.55;
  body = mix(body, c0, clamp(s2, 0.0, 0.55));
  // Bright burst flash and radial shattering arcs as it pops.
  body = mix(body, c0, clamp(p_pop * 0.5, 0.0, 0.7));
  float shard = step(p_pop * 1.03, 0.5 + 0.5 * sin(a * 5.0 + p_phase * 2.0 + p_pop * 1.5));
  float cov = fillw(d, 0.4) * shard;
  return vec4(inked(body, d), cov);
}`,
});

// A broken ring on the film where a bubble burst: a scalloped beaded metallic rim around
// a clearing that closes again as the dye settles, with a bright flash at the break.
export const dyeBurst = defineShape({
  name: 'metallic-dye-burst',
  about: 'A scalloped metallic rim around a clearing in a dye film where a bubble burst, with a brief bright flash.',
  params: { ring: 0.6, width: 0.14, clear: 0.7, lobes: 7, bulge: 0.07, phase: 0, spin: 0, flash: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float bead = pow(0.5 + 0.5 * cos(a * p_lobes + p_phase + p_spin), 2.0);
  float ringR = p_ring * (1.0 + p_bulge * (bead - 0.42));
  float rw = p_width * (0.62 + 0.62 * bead) * 0.5;
  float dr = abs(r - ringR) - rw;
  float onRing = step(0.014, p_width);
  // Clearing left in the film where the bubble broke open.
  float Rc = p_ring * p_clear;
  float dClear = r - Rc;
  float hasClear = step(0.015, p_clear);
  float sw = p_phase + p_spin * 0.8;
  vec2 q = rot2(a * 1.5 + sw) * uv;
  float m = fbm(q * 3.4 + vec2(p_phase * 1.9, sw * 0.4));
  vec3 dye = mix(c1, c0, 0.3 * smoothstep(0.28, 0.85, m));
  dye *= 0.78;
  // Scalloped rim: accent with a bright core on the bead crests and a lit inner lip.
  vec3 ringCol = mix(c0, c2, smoothstep(0.3, 0.92, bead));
  float lip = smoothstep(0.0, rw * 1.25, abs(r - ringR));
  ringCol = mix(c2, ringCol, clamp(lip + 0.2, 0.0, 1.0));
  float inkScale = max(1.0, 0.12 / max(2.0 * rw, 1e-4));
  vec3 ringInk = inked(ringCol, dr * inkScale);
  // Thin echo ring inside, rippling out from the break.
  float eR = ringR * 0.58;
  float eW = rw * 0.5;
  float dE = abs(r - eR) - eW;
  float ec = fillw(dE, 0.25) * onRing;
  vec3 echoCol = mix(c0, c2, 0.45);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  if (hasClear > 0.5) {
    float cc = fillw(dClear, 0.3);
    col = mix(col, inked(dye, dClear), cc);
    cov = max(cov, cc);
  }
  if (ec > 0.0) {
    col = mix(col, echoCol, ec);
    cov = max(cov, ec);
  }
  float rc = fillw(dr, 0.28) * onRing;
  if (rc > 0.0) {
    col = mix(col, ringInk, rc);
    cov = max(cov, rc);
  }
  // Burst flash at the centre.
  float dSpark = r - p_ring * 0.42 * p_flash;
  float sc = fillw(dSpark, 0.35) * step(0.012, p_flash);
  if (sc > 0.0) {
    col = mix(col, c2, sc);
    cov = max(cov, sc);
  }
  if (cov <= 0.0) return vec4(0.0);
  return vec4(col, cov);
}`,
});
