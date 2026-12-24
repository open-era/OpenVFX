import { defineShape } from '../core/index.ts';

// A round patch of cell membrane lying on the floor: a soft shaded pad with repeating bright crests sweeping
// across it along the quad's local x axis (the wave direction) and a little trailing ripple texture behind each.
export const ciliaMembrane = defineShape({
  name: 'cilia-membrane',
  about: 'A round cell membrane patch on the floor, crossed by bright wave crests that sweep across it.',
  params: { radius: 0.86, lam: 0.9, width: 0.14, travel: 0, bow: 0.16, ripple: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float cover = fill(d);
  float inside = 1.0 - smoothstep(p_radius - 0.18, p_radius, r);
  // Base pad: mostly c1, with a little c0 glowing at the centre, so the cilia stand out in front of it.
  vec3 col = mix(c1, c0, 0.5 * (1.0 - smoothstep(0.0, p_radius, r)));
  // Repeating crests, bowed back along local y and travelling along local x. Every crest repeats in phase, so
  // the pad loops cleanly whenever p_travel moves a whole number of crests.
  float dx = uv.x - p_bow * (uv.y * uv.y - 0.22);
  float lam = max(p_lam, 0.05);
  float f = fract(dx / lam - p_travel);
  float dist = min(f, 1.0 - f) * lam;
  float w = max(p_width, 0.01);
  float wave = exp(-(dist * dist) / (w * w)) * inside;
  // Fine ripples trailing off the crests.
  float grain = vnoise(vec2(uv.x * 5.0 - p_travel * 6.0, uv.y * 5.0) + PLAY * 17.0);
  float trail = grain * (1.0 - 0.35 * wave) * inside * p_ripple;
  col = mix(col, c2, clamp(wave * 0.88 + trail * 0.14, 0.0, 1.0));
  // A thin brighter rim grounds the patch on the floor.
  float rim = fillw(abs(r - p_radius * 0.94) - 0.014, 0.035);
  col = mix(col, c0, rim * 0.45);
  float a = max(cover, EDGE * 0.5 * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});
