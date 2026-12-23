import { defineShape } from '../core/define.ts';

// The reflected moon on still water. Converging wavelets squeeze its outline and bite its near rim.
export const moonMirror = defineShape({
  name: 'moon-inward-mirror',
  about: 'A reflected moon disc with dark lunar seas and a bright rim, squeezed and bitten by converging ripples.',
  params: { phase: 0, chop: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float r = length(uv);
  // Inward pulses squeeze the reflection: radial breathing plus a gentle angular wobble.
  vec2 q = uv * (1.0 + p_chop * 0.05 * cos(5.0 * r - p_phase));
  q += vec2(cos(a), sin(a)) * p_chop * 0.024 * sin(7.0 * r - p_phase);
  float rr = length(q);
  // Lunar seas: darker patches gathered inside the disc, away from the bright rim.
  float blotch = fbm(q * 2.2 + vec2(2.6, 5.1)) + 0.22 * vnoise(q * 7.0 + 3.0);
  float sea = smoothstep(0.5, 0.74, blotch) * (1.0 - smoothstep(0.3, 0.7, rr));
  float limb = smoothstep(0.42, 0.8, rr);
  // The near rim (the bottom in the 2D view) is bitten by wave troughs as ripples arrive.
  float bite = 0.5 + 0.5 * sin(7.0 * uv.x + p_phase * 1.3 + 3.0 * rr);
  float rim = 0.8 - 0.13 * p_chop * bite * smoothstep(0.12, 0.8, -uv.y);
  float d = rr - rim;
  vec3 face = mix(c0, c1, 0.12 + 0.5 * limb);
  face = mix(face, c2, 0.85 * sea);
  float bright = smoothstep(0.58, 0.7, rr) * (1.0 - smoothstep(0.72, 0.8, rr));
  face = mix(face, c0, 0.6 * bright);
  float body = fillw(d, 0.23);
  float soft = step(0.21, EDGE);
  float haze = soft * EDGE * 0.45 * halo(max(d, 0.0), 0.22);
  return vec4(mix(c1, inked(face, d * 2.0), body), max(body, haze));
}`,
});

// One contracting ring of water: a bright leading crest with a fainter wake just behind it.
export const inwardRipple = defineShape({
  name: 'moon-inward-ripple',
  about: 'A contracting water ring with a bright crest and a fainter wake trailing behind it.',
  params: { radius: 0.8, width: 0.085, wobble: 0.05, phase: 0, echo: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float r = length(uv);
  // Water currents push the ring slightly out of round, turning as it contracts.
  float wob = 1.0 + p_wobble * (0.5 * sin(3.0 * a + p_phase) + 0.25 * sin(5.0 * a - 1.6 * p_phase + 0.7));
  float rr = r / wob;
  float lead = abs(rr - p_radius) - p_width * 0.5;
  float wakeD = abs(rr - p_radius * (1.0 + p_width * 0.6)) - p_width * 0.26;
  float crest = fillw(lead, 0.18);
  float wake = fillw(wakeD, 0.11) * p_echo;
  // Crescent brightness: the crest catches the moonlight on the viewer side (below in 2D).
  float near = 0.6 + 0.4 * (1.0 - smoothstep(-0.75, 0.35, uv.y));
  float edge = clamp((p_radius + p_width * 0.5 - rr) / max(p_width, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, edge * edge);
  col = mix(col, c2, 0.55 * (1.0 - smoothstep(0.05, 0.5, edge)));
  col = mix(col, c2, (1.0 - near) * 0.45);
  col = mix(col, c2, 0.6 * wake * (1.0 - crest));
  float body = max(crest, wake);
  float soft = step(0.21, EDGE);
  float glowA = soft * EDGE * 0.42 * halo(max(lead, 0.0), p_width * 0.5 + 0.012) * near;
  return vec4(mix(c2, inked(col, lead * 2.2), body), max(body, glowA));
}`,
});

// The glittering path of moonlight broken into short dashes across the water toward the viewer.
export const moonGlade = defineShape({
  name: 'moon-inward-glade',
  about: 'Broken horizontal dashes of moonlight trailing across water from the moon toward the viewer.',
  params: { phase: 0, rows: 8, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 0.5 - 0.5 * uv.y;
  // Rows are spaced inside a margin at both quad ends so no dash or glow reaches the quad border.
  float y = 0.5 + ((t - 0.08) / 0.84) * (p_rows - 1.0);
  float row = floor(y);
  float h = hash21(vec2(row, PLAY * 9.0));
  float f = fract(y) - 0.5;
  float span = (0.12 + 0.32 * t) * (0.55 + 0.45 * h) * p_spread;
  float centre = (hash21(vec2(row + 5.0, PLAY * 4.0)) - 0.5) * 0.48 * (0.15 + t);
  vec2 q = vec2((uv.x - centre) / max(span, 0.001), f / 0.3);
  float d = (length(q) - 1.0) * 0.2;
  float shimmer = 0.72 + 0.28 * sin(p_phase + row * 2.1);
  float present = step(h, 0.94) * step(0.0, row) * step(row, p_rows - 1.0);
  float body = fillw(d, 0.15) * present;
  float soft = step(0.21, EDGE);
  float glowA = soft * EDGE * 0.4 * halo(max(d, 0.0), 0.05) * present * shimmer;
  vec3 col = mix(c2, mix(c1, c0, 0.45 + 0.55 * shimmer), step(0.16, h));
  return vec4(mix(c1, inked(col, d * 2.2), body), max(body, glowA));
}`,
});
