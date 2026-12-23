// The screen shape of the memory effect (ambient.memory): a colour grade wash with configurable front direction
// (global, radial, edge or horizon), hue shift, desaturation, vignette, film grain and subtle projector flicker.
// uv is -1..1 across the screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round coordinates centred on the effect,
// in which the screen is 2 high. Use it with fx.post and `anchored: true`.
import { defineShape } from '../core/define.ts';

/**
 * A colour grade wash over the screen. `reach` is how far the front has travelled (0 to `whole`); `dir` chooses the
 * spatial mask (0 global crossfade, 1 radial outward from anchor, 2 inward from screen edges, 3 rising from the
 * bottom horizon); `soft` feathers the front and `rag` adds organic noise. Inside the reached area, `fill` sets the
 * body wash, `vig` darkens screen edges, `grain` dusts sparse 12 Hz flecks, and `flick` adds subtle cinema-lamp
 * modulation and vertical scratches. `dim` scales c0, `warm` turns it toward brown, `hue` rotates the hue in radians
 * with a gentle travelling tide, and `desat` drains the colour toward neutral grey.
 */
export const memoryWash = defineShape({
  name: 'memory-wash',
  about: 'A screen colour grade wash spreading globally, radially, from edges or from the horizon, with feather, raggedness, vignette, film grain, hue shift, desaturation and subtle projector flicker.',
  params: {
    reach: 0, soft: 0.2, rag: 0.12, fill: 0.5, vig: 0, grain: 0, dim: 1, warm: 0,
    dir: 1, whole: 1.2, desat: 0, hue: 0, flick: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float full = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float rRad = length(q) / full;
  // Noise on the unit circle so radial and edge fronts have no angle seam.
  vec2 udir = q / max(length(q), 1e-4);
  float wRad = (vnoise(udir * 1.6 + vec2(PLAY * 17.0, rRad * 2.0 - T * 0.3)) - 0.5) * 2.0;
  float soft = max(p_soft, 0.01);
  // 0: global full-frame crossfade; 1: radial outward; 2: edge inward; 3: horizon bottom-up.
  float prog = clamp(p_reach / max(p_whole, 0.01), 0.0, 1.0);
  float wGlob = (vnoise(uv * 2.0 + vec2(PLAY * 17.0, T * 0.2)) - 0.5) * 0.16;
  float inGlob = clamp(prog * (1.0 + wGlob * p_rag), 0.0, 1.0);
  float inRad = smoothstep(0.0, soft, p_reach * (1.0 + wRad * p_rag) - rRad);
  float rEdge = clamp(1.0 - length(uv) / 1.4142136, 0.0, 1.0);
  float inEdge = smoothstep(0.0, soft, p_reach * (1.0 + wRad * p_rag) - rEdge);
  float rHor = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float wHor = (vnoise(vec2(uv.x * 2.2 + PLAY * 17.0, rHor * 2.2 - T * 0.3)) - 0.5) * 2.0;
  float inHor = smoothstep(0.0, soft, p_reach * (1.0 + wHor * p_rag) - rHor);
  float d01 = mix(inGlob, inRad, clamp(p_dir, 0.0, 1.0));
  float d12 = mix(d01, inEdge, clamp(p_dir - 1.0, 0.0, 1.0));
  float inside = mix(d12, inHor, clamp(p_dir - 2.0, 0.0, 1.0));

  float edge = smoothstep(0.4, 1.25, length(uv));
  // Flecks: sparse, a few screen pixels across, new ones twelve times a second.
  vec2 cellp = floor(uv * vec2(ASPECT, 1.0) * 70.0);
  float fleck = step(0.93, hash21(cellp + mod(floor(T * 12.0), 60.0) * 13.7 + PLAY * 11.3));
  // Subtle projector-gate flicker (< 2 Hz smooth lamp wave + organic gate shimmer and sparse vertical scratches).
  float flWave = 0.5 * sin(T * 8.4 + PLAY * 6.2831853) + 0.5 * sin(T * 5.1 + PLAY * 2.7);
  float fStep = mod(floor(T * 10.0), 60.0);
  float gate = vnoise(vec2(uv.y * 3.2 + PLAY * 7.0, fStep * 1.7));
  float scratch = step(0.962, hash21(vec2(floor((uv.x + 1.0) * 110.0), fStep * 2.3 + PLAY * 7.0)));
  float flMod = 1.0 + p_flick * (0.22 * flWave + 0.16 * (gate - 0.5));
  float flFill = p_fill * (1.0 + 0.35 * p_desat) * flMod;
  float flAdd = p_flick * (0.10 * gate + 0.34 * scratch) * step(0.001, p_fill + p_grain);
  float a = inside * (flFill + p_vig * edge * (1.0 + p_flick * 0.18 * flWave) + p_grain * fleck + flAdd);

  float warmAmt = p_warm * (1.0 - p_desat);
  vec3 tone = vec3(1.0);
  tone.g -= 0.2 * warmAmt;
  tone.b -= 0.45 * warmAmt;
  vec3 col = c0 * p_dim * tone;
  // Rodrigues hue rotation around luminance axis, with a rolling chromatic tide when hue shift is non-zero.
  float hueMag = min(1.0, abs(p_hue));
  float tide = 0.52 * sin((uv.x * 1.3 + uv.y * 1.6 + rRad) * 1.8 - T * 1.6 + PLAY * 6.2831853) * sign(p_hue) * hueMag;
  float ang = p_hue + tide;
  vec3 k = vec3(0.57735027);
  float ca = cos(ang);
  float sa = sin(ang);
  col = clamp(col * ca + cross(k, col) * sa + k * dot(k, col) * (1.0 - ca), 0.0, 1.0);
  // Drain toward neutral monochrome grey as desaturation increases.
  float luma = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
  vec3 grey = vec3(mix(luma, 0.52, 0.28));
  col = mix(col, grey, p_desat);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
