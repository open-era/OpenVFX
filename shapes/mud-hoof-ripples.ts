import { defineShape } from '../core/define.ts';

/** The wet mud bed under a track of prints: dark soaked middle, ragged edge and streaks of sheen. */
export const mudBed = defineShape({
  name: 'mud-bed',
  about: 'An irregular patch of wet mud with a dark soaked middle, lumpy drying edge and streaks of wet sheen.',
  params: { phase: 1.3, rough: 0.8, wet: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float a = atan(dir.y, dir.x);
  vec2 ring = vec2(cos(a), sin(a));
  float lump = vnoise(ring * 2.1 + vec2(p_phase, 3.7));
  float bump = vnoise(ring * 5.3 - vec2(p_phase, 1.4));
  float edge = 0.80 + p_rough * (0.24 * (lump - 0.5) + 0.12 * (bump - 0.5)) - 0.07 * uv.y;
  float d = r - edge;
  float swell = vnoise(uv * 3.2 + vec2(p_phase, 7.2));
  float fine = vnoise(uv * 9.0 - vec2(p_phase, 2.5));
  float blot = vnoise(uv * 4.4 + vec2(p_phase, 9.1));
  float depth = smoothstep(0.04, 0.84, r * 0.82 + 0.36 * blot + 0.14 * (swell - 0.5));
  vec3 col = mix(c0 * 0.78, c1, depth);
  col = mix(col, c0 * 0.70, 0.5 * smoothstep(0.64, 0.98, r));
  float sheenArc = smoothstep(0.35, 0.9, 0.5 + 0.5 * sin(a * 2.0 + p_phase + 2.7 * swell));
  float gloss = smoothstep(0.35, 0.70, 0.52 * swell + 0.48 * fine + 0.22 * (sheenArc - 0.5));
  col = mix(col, c2, clamp(p_wet * gloss * 1.25, 0.0, 0.9));
  col *= 0.93 + 0.14 * vnoise(uv * 13.0 + vec2(p_phase, 0.7));
  return vec4(inked(col, d * 1.7), fillw(d, 0.55));
}`,
});

/** A sunken horse hoof mark: raised crescent wall open at the heels, dark wet pit and soft frog ridge. */
export const hoofPress = defineShape({
  name: 'hoof-press',
  about: 'A sunken horse hoof mark: raised mud lip, deep U-shaped wall groove open at the heels, and a lighter frog pad.',
  params: { phase: 0.7, wet: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float n1 = vnoise(uv * 5.2 + vec2(p_phase, 2.3)) - 0.5;
  float n2 = vnoise(uv * 12.5 - vec2(p_phase, 4.1)) - 0.5;
  vec2 q = uv + vec2(n1 * 0.04, n2 * 0.035);
  // Broad rounded toe up front, drawn a little narrower toward the heels.
  float r = length(vec2(q.x * (1.13 + 0.09 * q.y), (q.y - 0.02) * 0.96));
  // V notch between the two heel ends at the bottom.
  float nw = 0.10 + 0.22 * (-q.y - 0.30);
  float notch = max(q.y + 0.30, abs(q.x) - nw);
  float d = max(r - 0.88, -notch);
  vec2 ldir = q / max(length(q), 0.0001);
  float light = clamp(0.5 + 0.5 * dot(ldir, vec2(-0.42, 0.91)), 0.0, 1.0);
  float grain = vnoise(uv * 15.0 + vec2(p_phase, 5.2)) - 0.5;
  // Pressed sole between the groove and the frog.
  vec3 col = mix(c1 * 0.68, c0, 0.30 + 0.22 * light);
  col = mix(col, c1 * 0.42, 0.7 * smoothstep(0.40, 0.53, r));
  // Raised frog pad pointing out of the heel notch.
  float frog = max(length(vec2(q.x * 2.1, (q.y + 0.06) * 0.92)) - 0.34, -(q.y + 0.52));
  vec3 frogCol = mix(c1 * 0.55, c0, 0.35 + 0.45 * light);
  frogCol = mix(frogCol, c2, 0.35 * light);
  col = mix(col, frogCol, 1.0 - smoothstep(-0.03, 0.03, frog));
  // Deep U-shaped wall groove, darkest at its floor.
  float groove = abs(r - 0.635) - 0.115;
  vec3 grooveCol = mix(c1 * 0.48, c1 * 0.30, 1.0 - smoothstep(0.0, 0.115, abs(r - 0.635)));
  float grooveMask = 1.0 - smoothstep(-0.028, 0.028, groove);
  col = mix(col, grooveCol, grooveMask);
  // Raised lip of displaced mud around the outside, wet on the lit side.
  vec3 lipCol = mix(c1, c0, 0.35 + 0.65 * light);
  lipCol = mix(lipCol, c2, smoothstep(0.76, 0.87, r) * (0.32 + 0.68 * light) * 0.9);
  col = mix(col, lipCol, smoothstep(0.735, 0.775, r));
  // A wet glint on the sole.
  float glint = (1.0 - smoothstep(0.015, 0.10, length((q - vec2(0.10, 0.22)) * vec2(1.5, 1.0))));
  col = mix(col, c2, p_wet * glint * 0.8 * (1.0 - grooveMask) * (1.0 - smoothstep(0.74, 0.78, r)));
  col *= 0.92 + 0.16 * grain;
  return vec4(inked(col, d * 1.6), fillw(d, 0.30));
}`,
});

/** A set of staggered concentric muddy ripple crests around one hoofprint, drawn in a single shape. */
export const mudRings = defineShape({
  name: 'mud-rings',
  about: 'Staggered concentric muddy ripple crests with dark troughs, bright wet lips and broken sheen.',
  params: { radius: 0.18, reach: 0.86, width: 0.11, spacing: 0.13, waves: 3, life: 1.66, wobble: 0.04, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float a = atan(dir.y, dir.x);
  vec2 ring = vec2(cos(a), sin(a));
  float wob = vnoise(ring * 2.6 + vec2(p_phase, 1.7)) - 0.5;
  float wob2 = vnoise(uv * 3.6 + vec2(p_phase, 4.9)) - 0.5;
  float light = dot(dir, vec2(-0.35, 0.94));
  float gleam = smoothstep(0.15, 0.85, 0.5 + 0.5 * light + 0.5 * (vnoise(ring * 4.4 + p_phase) - 0.5));
  float grain = vnoise(uv * 7.0 + p_phase);
  float flatTone = step(EDGE, 0.2);
  float count = floor(p_waves + 0.5);
  float cover = 0.0;
  float best = 1.0;
  float softHalo = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float tj = T - fi * p_spacing;
    float on = step(fi + 0.5, count) * step(0.0, tj) * step(tj, p_life);
    float uj = clamp(tj / max(p_life, 0.0001), 0.0, 1.0);
    float rad = p_radius + (p_reach - p_radius) * (1.0 - (1.0 - uj) * (1.0 - uj) * (1.0 - uj));
    float fadej = smoothstep(0.0, 0.06, uj) * (1.0 - smoothstep(0.55, 0.93, uj));
    float thin = mix(1.0, fadej, flatTone);
    float wj = max(PIXEL, p_width * (1.06 - 0.22 * uj) * thin);
    float crest = r - rad + p_wobble * (wob + 0.55 * wob2);
    float d = abs(crest) - 0.5 * wj;
    float alphaJ = mix(fadej, step(0.1, fadej), flatTone);
    float covj = fillw(d, 0.15) * alphaJ * on;
    softHalo = max(softHalo, 0.16 * halo(abs(crest), wj * 1.5) * alphaJ * on * (1.0 - flatTone) * step(0.2, EDGE));
    if (covj > cover) {
      cover = covj;
      best = d;
      float slope = crest / max(wj, 0.0001);
      vec3 c = mix(c1 * 0.50, c0, smoothstep(-0.5, 0.12, slope));
      c = mix(c, c2, smoothstep(0.0, 0.45, slope) * (0.55 + 0.45 * gleam));
      c *= 0.9 + 0.14 * grain;
      col = c;
    }
  }
  cover = max(cover, softHalo);
  return vec4(inked(col, best * 3.2), cover);
}`,
});
