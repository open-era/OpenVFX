import { defineShape } from '../core/define.ts';

/** The dark coating left ahead of the blade, with a rolled bead of pushed film along the cutting edge. */
export const wetBladeFilm = defineShape({
  name: 'wet-blade-dark-film',
  about: 'A dark mottled wet coating ahead of a moving front, rolled into a glossy ridge of pushed sludge.',
  params: { front: -10, seed: 1, ridge: 0.16, gloss: 0.75, mottle: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float hw = SIZE.x * 0.92;
  float hh = SIZE.y * 0.86;
  vec2 rc = vec2(hw, hh) - 0.07;
  float box = length(max(abs(p) - rc, 0.0)) + min(max(abs(p.x) - rc.x, abs(p.y) - rc.y), 0.0) - 0.07;
  float gap = p.x - p_front;
  float d = max(box, -gap);
  float blot = fbm(vec2(p.x * 1.15 + p_seed * 7.0, p.y * 1.9 + p_seed * 3.0));
  float drag = vnoise(vec2(p.x * 1.1 + p_seed * 4.0, p.y * 5.0 + 0.7 * blot));
  float body = 0.56 + 0.55 * p_mottle * (blot - 0.5) + 0.16 * (drag - 0.5);
  float sheen = 1.0 - smoothstep(0.02, 0.34, abs(p.x * 0.8 + p.y * 0.55 - (p_front - 0.55)));
  float rim = 1.0 - smoothstep(0.0, 0.05, -box);
  float ridge = 1.0 - smoothstep(0.0, p_ridge, gap);
  vec3 col = mix(c1, c0, clamp(0.72 + 0.28 * blot, 0.0, 1.0));
  col *= max(0.2, body);
  col = mix(col, c2, p_gloss * 0.26 * sheen * (0.35 + 0.65 * drag));
  col = mix(col, mix(c2, c1, 0.4), p_gloss * 0.3 * rim * (0.4 + 0.6 * drag));
  float crest = 1.0 - smoothstep(0.0, p_ridge * 0.34, abs(gap - p_ridge * 0.52));
  col = mix(col, col * 0.42, ridge * 0.8);
  col = mix(col, mix(c2, c1, 0.3), p_gloss * 0.85 * crest * ridge);
  if (EDGE < 0.2) {
    float band = 0.5 + 0.4 * floor(clamp(body + 0.5 * sheen + 0.4 * ridge, 0.0, 1.6) * 3.0 + 0.5) / 3.0;
    col = mix(c0, c1, clamp(0.16 + 0.26 * blot, 0.0, 1.0)) * band;
    col = mix(col, c2, max(step(0.54, crest) * p_gloss, 0.6 * rim * p_gloss));
  }
  return vec4(inked(col, d * 0.5), fillw(d, 0.26));
}`,
});

/** The freshly cleared wet strip behind the blade: long drag streaks, a wet gleam at the lip and stray beads. */
export const wetBladeSwath = defineShape({
  name: 'wet-blade-cleared-strip',
  about: 'A clean glistening strip wiped clear behind a blade, with drag streaks, stray beads and a drying rear edge.',
  params: { front: 10, rear: -10, seed: 1, streaks: 6, gloss: 0.75, beads: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float hw = SIZE.x * 0.92;
  float hh = SIZE.y * 0.86;
  vec2 rc = vec2(hw, hh) - 0.07;
  float box = length(max(abs(p) - rc, 0.0)) + min(max(abs(p.x) - rc.x, abs(p.y) - rc.y), 0.0) - 0.07;
  float gap = p.x - p_front;
  float rag = 0.085 * vnoise(vec2(p.y * 2.1 + p_seed * 3.0, p.x * 0.55 + p_seed));
  float span = max(gap, p_rear + rag - p.x);
  float d = max(box, span);
  float lane = p.y * 3.6 + 0.9 * vnoise(vec2(p.y * 1.7 + p_seed * 3.0, p.x * 0.4));
  float streak = vnoise(vec2(p.x * 0.85 + p_seed * 5.0, lane * (1.0 + 0.17 * p_streaks)));
  float fine = vnoise(vec2(p.x * 3.1 + p_seed, lane * 4.6));
  float wet = 0.62 * streak + 0.38 * fine;
  float edge = 1.0 - smoothstep(0.0, 0.55, -gap);
  float dry = 1.0 - smoothstep(0.0, 0.14, p.x - (p_rear + rag));
  float rim = 1.0 - smoothstep(0.0, 0.05, -box);
  vec3 col = mix(c0, c2, 0.2 + 0.55 * streak);
  col = mix(col, c1, 0.42 * smoothstep(0.62, 0.95, wet) + p_gloss * 0.5 * edge * edge);
  col = mix(col, c1, p_gloss * 0.52 * dry * dry);
  col = mix(col, c2, p_gloss * 0.3 * rim);
  col *= 0.62 + 0.48 * wet;
  vec2 g = p * vec2(2.0, 2.6);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(cell + p_seed * 13.0);
  float rad = 0.06 + 0.1 * hash21(cell * 1.7 + 4.0 + p_seed);
  vec2 off = (vec2(hash21(cell + 7.0), hash21(cell + 12.0)) - 0.5) * 0.44;
  float bd = length(f - off) - rad * p_beads;
  float bead = step(0.68, h) * step(bd, 0.0) * smoothstep(0.2, 0.55, -gap);
  col = mix(col, c1, 0.72 * bead);
  float glint = length(f - off + vec2(0.22, 0.25) * rad) - rad * 0.36 * p_beads;
  col = mix(col, c2, 0.75 * bead * step(glint, 0.0));
  if (EDGE < 0.2) {
    float band = 0.55 + 0.45 * floor(clamp(0.35 + 0.85 * wet + 0.5 * edge, 0.0, 1.5) * 3.0 + 0.5) / 3.0;
    col = mix(mix(c0, c2, 0.25), c1, step(0.76, wet)) * band;
    col = mix(col, c1, max(bead, 0.7 * rim * p_gloss));
  }
  return vec4(inked(col, d * 0.5), fillw(d, 0.26));
}`,
});

/** The wet blade itself: a rubber lip with a wet gleam, a brushed metal channel and a short grip stub. */
export const wetBlade = defineShape({
  name: 'wet-blade-squeegee',
  about: 'A top-down floor squeegee: wet rubber lip at the leading edge, brushed metal channel and a short grip.',
  params: { seed: 1 },
  glsl: `float wbBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - (h - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float L = SIZE.y * 0.9;
  float dLip = wbBox(p, vec2(0.05, 0.0), vec2(0.1, L), 0.08);
  float dCh = wbBox(p, vec2(-0.14, 0.0), vec2(0.095, L * 0.93), 0.065);
  float dNeck = wbBox(p, vec2(-0.32, 0.0), vec2(0.12, 0.07), 0.05);
  float dGrip = wbBox(p, vec2(-0.47, 0.0), vec2(0.07, 0.3), 0.065);
  float d = min(min(dLip, dCh), min(dNeck, dGrip));
  float wet = vnoise(vec2(p.y * 3.4 + p_seed * 7.0, p.x * 10.0));
  float band = 1.0 - smoothstep(0.0, 0.06, abs(p.x + 0.19));
  float band2 = 1.0 - smoothstep(0.0, 0.026, abs(p.x + 0.09));
  float edge = 1.0 - smoothstep(0.0, 0.03, abs(p.x + 0.235));
  float brush = 0.5 + 0.5 * vnoise(vec2(p.x * 26.0, p.y * 2.6 + p_seed * 3.0));
  vec3 metal = mix(c0 * 0.45, c0, 0.26 + 0.52 * band + 0.28 * band2 + 0.2 * (brush - 0.5));
  metal = mix(metal, c2, 0.42 * band * (0.4 + 0.6 * brush) + 0.3 * edge);
  vec3 lip = mix(c0 * 0.55, c1, 0.32 + 0.58 * smoothstep(-0.06, 0.14, p.x));
  float gleam = 1.0 - smoothstep(0.0, 0.03, abs(p.x - 0.105));
  lip = mix(lip, c2, 0.78 * gleam * (0.55 + 0.45 * wet));
  vec3 grip = mix(c0 * 0.62, c1 * 0.82, 0.38);
  grip *= 0.82 + 0.16 * sin(p.y * 46.0);
  vec3 col = metal;
  col = mix(col, lip, fillw(dLip, 0.18));
  col = mix(col, grip, fillw(dNeck, 0.18));
  col = mix(col, mix(grip, c2, 0.28 * (1.0 - smoothstep(0.0, 0.022, abs(p.x + 0.47)))), fillw(dGrip, 0.18));
  if (EDGE < 0.2) col = floor(col * 5.0 + 0.5) / 5.0;
  return vec4(inked(col, d * 1.15), fillw(d, 0.2));
}`,
});
