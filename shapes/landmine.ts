// Shapes for explosion.landmine: a dark charred ground scorch disc and a vertical fountain of dirt and dark smoke.
import { defineShape } from '../core/define.ts';

/**
 * A dark charred scorch crater on the ground. Mostly deep dark char (c0) ringed by a thin ragged displaced-earth
 * edge and soot rays (c1), with a very brief floor-level heat flash (c2) at the moment of detonation. Erodes cleanly
 * via p_erode so flat themes shrink out with no grey smudge or pixel checkerboard.
 */
export const scorchDisc = defineShape({
  name: 'scorch-disc',
  about: 'A dark charred ground scorch disc with a ragged displaced-earth edge and soot streaks.',
  params: { radius: 0.78, heat: 0, erode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ray = vnoise(vec2(cos(ang) * 4.0 + SEED * 7.0, sin(ang) * 4.0 + SEED * 11.0));
  float fine = vnoise(vec2(cos(ang) * 10.0 + 3.1, sin(ang) * 10.0 + SEED * 5.0));
  float edge = p_radius * (0.76 + 0.22 * ray + 0.08 * fine) * (1.0 - p_erode * 0.94);
  float dOuter = r - edge;
  float pitR = edge * 0.78;
  float dPit = r - pitR;
  float mask = fill(dOuter);
  float bound = (1.0 - smoothstep(0.82, 0.97, r));
  float rimSoft = EDGE * 0.28 * halo(max(dOuter, 0.0), 0.12) * bound * (1.0 - p_erode);
  // Mostly dark charred pit c0 with a narrow ragged displaced-dirt rim c1 and a brief central c2 flash.
  float inPit = (1.0 - smoothstep(-0.05, 0.06, dPit));
  vec3 earth = mix(c1, c0, inPit * 0.92);
  float hotCore = smoothstep(edge * 0.55, 0.0, r) * p_heat;
  vec3 col = mix(earth, c2, hotCore * 0.85);
  float a = max(mask, rimSoft) * step(0.02, 1.0 - p_erode);
  return vec4(inked(col, dOuter), a);
}`,
});

/**
 * A tall, narrow vertical fountain of dirt and dark smoke thrown straight upward from floor level (uv.y = -0.9).
 * Widest at the earthen base and tapering upward into a turbulent, ragged geyser plume — never a round fireball and
 * never pinched into a thin stem. Dissolves cleanly from the base upward via p_erode.
 */
export const dirtColumn = defineShape({
  name: 'dirt-column',
  about: 'A tapered vertical geyser of dirt and dark smoke thrown straight up from the ground.',
  params: { rise: 1, width: 0.58, heat: 0, erode: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // h runs 0 at ground level (-0.9) to 1 at the top of the fountain (+0.88).
  float h = (uv.y + 0.9) / 1.78;
  float top = max(0.06, p_rise);
  float hn = h / top;
  // Tapered geyser profile: broad rugged base narrowing upward into a jagged crown, always narrower than high.
  float profile = p_width * (0.95 - 0.42 * smoothstep(0.0, 0.78, hn) - 0.18 * smoothstep(0.78, 1.02, hn));
  float flow = p_calm > 0.5 ? 0.0 : U * 2.8;
  // Strong vertical dirt-spray striations surging upward.
  float streak = fbm(vec2(uv.x * 6.0 + SEED * 13.0, hn * 3.0 - flow + PLAY * 7.0));
  float grit = vnoise(vec2(uv.x * 10.0 + PLAY * 5.0, hn * 5.5 - flow * 1.5));
  float halfW = profile * (0.64 + 0.58 * streak);
  float dx = abs(uv.x) - halfW;
  float capTop = (hn - 1.0) * 1.15 - (streak - 0.45) * 0.28;
  float capBot = -h * 2.0;
  float dBase = max(dx, max(capTop, capBot));
  // Dissolve cleanly by widening pockets from the lower trunk upward so flat themes never leave a thin twig or ghost.
  float pocket = 1.0 - grit * 0.55 - streak * 0.45;
  float liftCut = smoothstep(0.0, 0.55, p_erode) * (1.0 - clamp(hn, 0.0, 1.0)) * 0.42;
  float d = dBase + p_erode * (0.36 + 0.48 * pocket) + liftCut;
  float body = fill(d);
  float bound = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float dustEdge = EDGE * 0.25 * halo(max(d, 0.0), 0.13) * bound * (1.0 - p_erode);
  // Earthy c0 striations through the jet shifting upward into dark smoke c1; tiny brief heat c2 at floor.
  float shade = clamp(0.14 + 0.48 * hn + 0.24 * (1.0 - streak), 0.0, 0.72);
  vec3 earth = mix(c0, c1, shade);
  float baseHeat = p_heat * (1.0 - smoothstep(0.0, 0.24, h)) * smoothstep(halfW * 1.05, 0.0, abs(uv.x));
  vec3 col = mix(earth, c2, baseHeat * 0.85);
  float a = max(body, dustEdge) * step(0.01, 1.0 - p_erode);
  return vec4(inked(col, d), a);
}`,
});
