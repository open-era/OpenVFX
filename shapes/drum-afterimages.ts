// Shapes for screen.drum-afterimages: fading ghost copies of the screen frame that peel off on the drum beat,
// the beat shock rings and border rim pulse that drive them, and a multi-tap warp that echoes the scene image
// into offset copies. Every colour comes from c0, c1 and c2; no colour is written into the GLSL.
import { defineShape } from '../core/define.ts';

/**
 * One ghost copy of the screen: a rounded frame outline in c0, corner registration brackets in c2, and inner
 * scan bands alternating c1 and c2, with a faint ghost fill in soft themes only so flat themes stay crisp.
 * `thin: ''` lets a flat theme shrink the whole copy as it fades instead of thinning one band.
 */
export const drumAfterimage = defineShape({
  name: 'drum-afterimage',
  about: 'A fading ghost copy of a screen frame with corner brackets and alternating echo scan bands.',
  thin: '',
  params: { weight: 0.082, inset: 0.8, corner: 0.2, bands: 6, echo: 0.72, phase: 0, shift: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float inr = clamp(p_inset, 0.25, 0.96);
  float w = max(p_weight, 0.012);
  float soft = smoothstep(0.2, 0.55, EDGE);
  float rad = min(0.12, inr * 0.3);

  // Rounded frame boundary: dBox < 0 inside.
  vec2 d2 = abs(uv) - vec2(inr - rad);
  float dBox = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) - rad;
  float frame = stroke(dBox, w * 0.5);

  // Interior of the ghost copy.
  float inner = max(0.06, inr - w * 0.9);
  float inside = fillw(max(abs(uv.x), abs(uv.y)) - inner, 0.55);

  // Horizontal echo scan bands alternating c1 (secondary) and c2 (accent).
  float nb = max(2.0, floor(p_bands + 0.5));
  float cell = 2.0 * inner / nb;
  float yy = (uv.y + inner) / cell + p_shift;
  float rowf = floor(yy);
  float fr = (fract(yy) - 0.5) * cell;
  float bh = cell * 0.16 * clamp(p_echo, 0.0, 1.0);
  float bandA = stroke(fr, bh) * step(0.0015, bh) * inside;
  float parity = mod(rowf + floor(clamp(p_phase, 0.0, 1.0) * 2.0 + 0.5), 2.0);
  vec3 bandCol = mix(c1, c2, parity);

  // Faint interior ghost fill: soft themes only.
  float tintA = inside * soft * 0.2 * clamp(p_echo, 0.0, 1.0);

  // Corner registration brackets in c2 (accent).
  float cpos = inr + w * 0.55;
  float arm = max(p_corner, 0.03);
  float tw = w * 0.55;
  vec2 a = abs(uv) - vec2(cpos);
  float tickH = max(abs(a.x + arm * 0.5) - arm * 0.5, abs(a.y) - tw);
  float tickV = max(abs(a.x) - tw, abs(a.y + arm * 0.5) - arm * 0.5);
  float corners = fillw(min(tickH, tickV), 0.1);

  // Compose bottom (tint, bands) to top (frame, brackets, halo).
  float interiorA = max(tintA, bandA);
  vec3 rgb = mix(c1, bandCol, clamp(bandA / max(interiorA, 0.0001), 0.0, 1.0));
  float alpha = interiorA;

  float dOver = max(frame + alpha * (1.0 - frame), 0.0001);
  rgb = mix(rgb, c0, clamp(frame / dOver, 0.0, 1.0));
  alpha = frame + alpha * (1.0 - frame);

  float dCor = max(corners + alpha * (1.0 - corners), 0.0001);
  rgb = mix(rgb, c2, clamp(corners / dCor, 0.0, 1.0));
  alpha = corners + alpha * (1.0 - corners);

  float g = clamp(EDGE * p_bloom * 0.5 * halo(max(abs(dBox) - w * 0.5, 0.0), 0.14), 0.0, 1.0);
  float dGlow = max(g + alpha * (1.0 - g), 0.0001);
  rgb = mix(rgb, mix(c2, c0, 0.35), clamp(g / dGlow, 0.0, 1.0));
  alpha = g + alpha * (1.0 - g);

  if (alpha <= 0.0005) return vec4(0.0);
  return vec4(rgb, alpha);
}`,
});

/**
 * Beat shock rings and frame rim pulse: a rounded shock ring in c0 (accent) racing from the centre toward the
 * screen edge on every beat, a thinner trailing ring in c1 (secondary), and a border rim in c2 (core) that
 * swells on the beat and settles. Thickness shrinks to zero so every ring vanishes cleanly in flat themes.
 */
export const drumBeatRing = defineShape({
  name: 'drum-beat-ring',
  about: 'On-beat expanding round shock rings inside a frame rim that swells and settles.',
  thin: '',
  params: { beat: 0.22, life: 0.24, weight: 0.075, start: 0.22, reach: 1.04, rim: 0.05, ring2: 0.55, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float beat = max(p_beat, 0.04);
  float life = clamp(p_life, 0.05, beat * 1.5);
  float cyc = T / beat;
  float lt = (cyc - floor(cyc)) * beat;
  float t = clamp(lt / life, 0.0, 1.0);
  float w = max(p_weight, 0.008);
  vec2 a = abs(uv);
  float r = length(uv);

  // Main round shock ring racing outward from the screen centre.
  float rr = mix(p_start, p_reach, 1.0 - pow(1.0 - t, 2.6));
  float thick = w * (0.35 + 0.65 * (1.0 - t)) * (1.0 - smoothstep(0.72, 1.0, t));
  float ring = stroke(r - rr, thick * 0.5) * step(0.001, thick);

  // Thinner trailing ring one step behind.
  float t2 = clamp((t - 0.18) / 0.82, 0.0, 1.0);
  float rr2 = mix(p_start, p_reach * 0.86, 1.0 - pow(1.0 - t2, 2.2));
  float thick2 = w * 0.55 * p_ring2 * (0.3 + 0.7 * (1.0 - t2)) * (1.0 - smoothstep(0.72, 1.0, t2)) * step(0.181, t);
  float ring2 = stroke(r - rr2, thick2 * 0.5) * step(0.001, thick2);

  // Border rim that swells on the beat and settles.
  float pulse = 1.0 - smoothstep(0.0, max(0.05, life * 0.72), lt);
  float rth = p_rim * pulse * 1.6;
  float ir = 0.92;
  float rcr = 0.12;
  vec2 d3 = a - vec2(ir - rcr);
  float dRim = length(max(d3, 0.0)) + min(max(d3.x, d3.y), 0.0) - rcr;
  float rim = stroke(dRim, rth * 0.5) * step(0.0015, rth);

  // Compose: ring2 under main ring, then rim, then soft halo.
  vec3 rgb = c1;
  float alpha = ring2;
  float d1 = max(ring + alpha * (1.0 - ring), 0.0001);
  rgb = mix(rgb, c0, clamp(ring / d1, 0.0, 1.0));
  alpha = ring + alpha * (1.0 - ring);

  float dR = max(rim + alpha * (1.0 - rim), 0.0001);
  rgb = mix(rgb, c2, clamp(rim / dR, 0.0, 1.0));
  alpha = rim + alpha * (1.0 - rim);

  float g = clamp(EDGE * p_bloom * 0.5 * halo(max(abs(r - rr) - thick * 0.5, 0.0), 0.1), 0.0, 1.0);
  float dG = max(g + alpha * (1.0 - g), 0.0001);
  rgb = mix(rgb, mix(c0, c2, 0.4), clamp(g / dG, 0.0, 1.0));
  alpha = g + alpha * (1.0 - g);

  if (alpha <= 0.0005) return vec4(0.0);
  return vec4(rgb, alpha);
}`,
});

export const drumEchoShift = defineShape({
  name: 'drum-echo-shift',
  about: 'Copies the game picture into several offset ghost echoes along the drum beat direction.',
  params: { angle: 0.55, distance: 0.2 },
  warp: true,
  taps: 5,
  symmetric: true,
  glsl: `vec2 warp(vec2 uv) {
  return vec2(cos(p_angle), sin(p_angle)) * p_distance;
}`,
});
