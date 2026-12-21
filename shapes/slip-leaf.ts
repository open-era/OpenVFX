import { defineShape } from '../core/define.ts';

/** A pointed autumn leaf on a short stalk, along local +y from the stalk (uv.y near -0.92) to the tip (uv.y near 0.94). */
export const slipLeaf = defineShape({
  name: 'slip-leaf',
  about: 'A pointed yellow leaf with a bowed midrib, fine side veins and a wet sheen; it bends and can turn edge-on.',
  params: { curl: 0.1, turn: 0.15, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.86) / 1.8, 0.0, 1.0);
  float bow = 4.0 * t * (1.0 - t);
  float x = uv.x - p_curl * bow;
  // Lanceolate blade: broad low down, drawn out to a pointed tip, with a faintly serrated rim.
  float w = 0.9 * pow(max(t, 0.0), 0.56) * pow(max(1.0 - t, 0.0), 0.9);
  w *= 1.0 + 0.05 * sin(t * 39.0 + 0.7);
  w *= mix(1.0, 0.5, clamp(p_turn, 0.0, 1.0));
  float blade = max(abs(x) - w, max(-0.86 - uv.y, uv.y - 0.94));
  float stalk = max(abs(uv.x) - 0.032, abs(uv.y + 0.9) - 0.075);
  float d = min(blade, stalk);
  float r = abs(x) / max(0.025, w);
  // The lit half changes side as the leaf rolls in the air.
  float flip = mix(1.0, -1.0, smoothstep(0.34, 0.66, clamp(p_turn, 0.0, 1.0)));
  float lit = clamp(0.62 - 0.46 * (x / max(0.05, w)) * flip + 0.16 * (t - 0.5), 0.0, 1.0);
  vec3 leaf = mix(c1, c0, lit);
  leaf = mix(leaf, c1, 0.3 * smoothstep(0.7, 1.0, r) * p_turn);
  float mid = fillw(abs(x) - 0.028 * (1.0 - 0.74 * t), 0.045);
  float phase = 4.8 * t - abs(x) * (1.05 + 0.5 * t) + 0.24;
  float ribs = fillw(abs(fract(phase) - 0.5) - 0.05, 0.06) * step(r, 0.88) * step(0.08, t) * step(t, 0.85);
  leaf = mix(leaf, c2, 0.9 * max(mid, ribs) * step(0.01, t));
  // A long gloss down the lit face and a hanging bead of water.
  float streakD = length((vec2(x + 0.26, uv.y - 0.2)) * vec2(0.75, 2.3)) - 0.08;
  float beadD = length((vec2(x - 0.17, uv.y + 0.11)) * vec2(0.95, 1.2)) - 0.058;
  float shine = max(fillw(streakD, 0.09), 0.85 * fillw(beadD, 0.06));
  leaf = mix(leaf, c2, clamp(0.72 * shine * p_gloss * (1.0 - 0.55 * p_turn), 0.0, 1.0));
  return vec4(inked(mix(mix(c1, c2, 0.4), leaf, step(blade, stalk)), d), fillw(d, 0.3));
}`,
});

/**
 * Small ripple rings spreading across the floor at staggered times, each growing and thinning out to nothing.
 * Use with space: 'ground'; SIZE gives the patch's half-width and half-depth in units, so the rings stay round.
 */
export const slipRipples = defineShape({
  name: 'slip-ripples',
  about: 'Four little ripple rings across a floor patch, each spreading and thinning out at its own moment.',
  params: { reach: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 world = vec2(uv.x * SIZE.x, uv.y * SIZE.y);
  float cover = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float ui = (U - fi * 0.075) / 0.62;
    if (ui > 0.0 && ui < 1.0) {
      float h1 = hash21(vec2(fi * 2.7 + 0.31, PLAY * 9.1));
      float h2 = hash21(vec2(fi * 4.3 + 1.73, PLAY * 5.7 + 2.0));
      vec2 c = vec2((h1 - 0.5) * 1.45 * SIZE.x, (h2 - 0.5) * 0.42 * SIZE.y);
      float r = p_reach * (0.12 + 0.88 * (1.0 - (1.0 - ui) * (1.0 - ui)));
      float wWorld = 0.024 * sin(3.14159265 * ui);
      // PIXEL is in uv.y units; the patch quad is wide, so one art pixel across x is narrower in uv.x.
      float xPixel = PIXEL * SIZE.y / max(SIZE.x, 0.001);
      float wu = max(wWorld / max(SIZE.x, 0.001), 0.55 * xPixel);
      float d = (length(world - c) - r) / max(SIZE.x, 0.001);
      float ringA = fillw(abs(d) - wu, 0.04) * step(0.0004, wWorld);
      if (ringA > cover) {
        cover = ringA;
        col = mix(c1, c0, clamp(1.0 - ui, 0.0, 1.0));
      }
    }
  }
  return vec4(col, cover);
}`,
});
