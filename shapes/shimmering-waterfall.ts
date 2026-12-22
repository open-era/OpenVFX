import { defineShape } from '../core/define.ts';

// Warp: a falling veil of water bends the rock behind it in descending ripples and wavering vertical strands.
// The sheet is anchored at the effect origin (the cliff lip) and runs down -y for `height`.
export const fallingSheet = defineShape({
  name: 'falling-sheet',
  about: 'A falling sheet of water refracts the scene behind it in descending ripples and side-wavering strands.',
  warp: true,
  channels: [1.15, 1, 0.87],
  params: { width: 0.8, height: 3, flare: 0.35, sway: 0.1, strands: 3, ripples: 2.4, strength: 0.15, phase: 0, time: 0 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 pos = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float H = max(p_height, 0.05);
  float s = -pos.y / H;
  float W = max(p_width, 0.02);
  float widen = W * (1.0 + p_flare * clamp(s, 0.0, 1.1));
  float ph = 6.2831853 * p_time;
  float cx = p_sway * W * clamp(s, 0.0, 1.0) * sin(3.2 * s + p_phase + ph);
  float xn = (pos.x - cx) / max(widen, 0.01);
  // Ragged margins: strands break the edge, so the bent picture ends in a streaky fall rather than a straight band.
  float ragged = 0.055 * sin(9.0 * xn + 13.0 * s + p_phase + ph) + 0.03 * sin(19.0 * xn - 7.0 * s);
  float edge = abs(xn) + ragged;
  float mask = (1.0 - smoothstep(0.84, 1.0, edge))
    * smoothstep(-0.05, 0.03, s) * (1.0 - smoothstep(0.93, 1.06, s));
  if (mask <= 0.001) return vec2(0.0);
  // Crests slide down the sheet; strands waver sideways around the fall.
  float crest = s * 6.2831853 * p_ripples - ph + xn * 2.2;
  float strand = crest + xn * 6.2831853 * p_strands;
  float lat = sin(strand) + 0.55 * sin(2.0 * strand + 1.7 + 0.6 * sin(crest));
  float vert = cos(crest + 0.45 * sin(3.0 * xn + 5.0 * s + p_phase + ph)) + 0.35 * sin(2.0 * strand - 0.8);
  // A glassy cylinder of water gathers the picture gently toward the middle of the sheet.
  float lens = xn * 0.38;
  return vec2(p_strength * (0.72 * lat + lens), p_strength * 0.46 * vert) * (0.5 * UNIT * mask);
}`,
});

// Visible water: a veil of falling strands with bright foam threads, a frothy lip and ragged margins. Gaps and the
// glassy soft-theme body leave the refracted cliff visible behind it.
export const waterSheet = defineShape({
  name: 'water-sheet',
  about: 'A falling veil of water: wavering strands, bright foam threads, a frothy lip and ragged edges over the scene.',
  params: { hw: 1, hh: 1.74, w: 0.8, h: 3, flare: 0.35, sway: 0.1, streaks: 6, bands: 2, phase: 0, time: 0, body: 0.62, surge: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = 6.2831853 * p_time;
  float y = uv.y * p_hh - 0.5 * p_h;
  float s = -y / max(p_h, 0.05);
  float widen = max(p_w, 0.02) * (1.0 + p_flare * clamp(s, 0.0, 1.15));
  float cx = p_sway * p_w * clamp(s, 0.0, 1.0) * sin(3.2 * s + p_phase + ph);
  float xn = (uv.x * p_hw - cx) / max(widen, 0.01);
  float soft = step(0.2001, EDGE);
  // Ragged margins and a broken foot, crisp in flat themes.
  float sb = s + 0.022 * sin(xn * 13.0 + p_phase + ph) + 0.012 * sin(xn * 29.0 + 2.0 * ph);
  float vert = fillw(max(-0.035 - sb, sb - 1.0), 0.5);
  float edge = abs(xn) + 0.06 * sin(9.0 * xn + 6.0 * s + p_phase + ph) + 0.035 * sin(21.0 * xn - 5.0 * s + 2.0 * ph);
  float sideD = edge - 0.92;
  float side = fillw(sideD, 0.5);
  float inside = vert * side;
  if (inside <= 0.001) return vec4(0.0);
  // Falling water: broad streams waver and swell as they drop, with fine foam threads crossing them.
  float lanes = max(p_streaks, 1.0);
  float meander = 0.62 * sin(2.4 * s + p_phase + ph) + 0.3 * sin(5.1 * s - p_phase + 2.0 * ph);
  float curl = (xn + 0.085 * meander) * 6.2831853 * 0.5 * lanes;
  float fall = 6.2831853 * (s * p_bands - p_time);
  float f1 = sin(curl + fall + 1.1 * sin(3.0 * s + p_phase));
  float f2 = sin(1.55 * curl - 2.0 * fall + 2.0 * sin(4.0 * s + p_phase) + 1.3);
  float wave1 = 0.5 + 0.5 * f1;
  float wave2 = 0.5 + 0.5 * f2;
  float st1 = fillw((0.03 - 0.15 * p_surge) - f1, 0.5);
  float st2 = fillw(0.52 - f2, 0.5);
  // Frothy lip along the cliff edge.
  float lipD = max(-0.045 - s, s - 0.06) - 0.016 * (sin(xn * 19.0 + p_phase + ph) * 0.5 + 0.5);
  float lip = fillw(lipD, 0.5);
  // Bright margins where the sheet closes.
  float rim = stroke(sideD, (0.03 + 0.022 * p_surge) + 0.018 * sin(5.0 * s + p_phase + ph)) * vert;
  // Flat themes: crisp solid bands with clear gaps onto the warped cliff. Soft themes: a glassy veil too.
  float crisp = max(max(st1, st2), max(lip, rim)) * inside;
  float bodyA = clamp(p_body * (0.55 + 0.78 * wave1 * (0.55 + 0.45 * wave2)), 0.0, 0.95) * inside;
  float alpha = mix(crisp, max(crisp * 0.92, bodyA), soft);
  alpha = clamp(alpha + soft * 0.22 * lip * inside, 0.0, 1.0);
  vec3 water = mix(c1, c0, clamp(0.1 + 0.38 * wave1, 0.0, 1.0));
  water = mix(water, mix(c2, c0, 0.35), clamp(0.62 * st2 + 0.36 * wave2 + 0.85 * lip, 0.0, 1.0));
  water = mix(water, c2, 0.4 * rim);
  return vec4(inked(water, sideD * 2.2), alpha);
}`,
});
