// Shapes for the shipwrecks effect: a ship's hull seen from the side, and the bed of sand it settles into.
// Both are drawn in the quad's own units (uv times SIZE), so a game's size and the quad's shape never stretch them.
import { defineShape } from '../core/define.ts';

/**
 * A wooden ship from the side, bow to the right: rounded hull with planking and a trim band, a raised stern deck, portholes,
 * a mast with its yard and a bowsprit. The hull's own centre is (`hx`, `hy`) in the quad, tilted by `tilt` radians (bow up
 * when positive) and scaled by `hs`. `fade` takes it apart from the top down. c0 is the planking, c1 its shade, c2 the trim.
 */
export const shipHull = defineShape({
  name: 'ship-hull',
  about: 'A ship hull in profile with planks, trim, portholes and a mast, tiltable and dissolving from the top down.',
  params: { hx: 0, hy: 0, tilt: 0, hs: 1, fade: 0, bloom: 1 },
  glsl: `float shipEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 0.0001);
}
float shipSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float shipCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float shipBox(vec2 p, vec2 c, vec2 h) {
  vec2 q = abs(p - c) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float shipBody(vec2 q) {
  float e = shipEll(q - vec2(0.0, 0.45), vec2(1.65, 0.95));
  float deck = q.y - (0.38 + 0.07 * q.x);
  float body = max(max(e, deck), -q.x - 1.5);
  body = shipSmin(body, shipBox(q, vec2(-1.0, 0.56), vec2(0.5, 0.2)), 0.05);
  body = shipSmin(body, shipCap(q, vec2(0.15, 0.4), vec2(0.27, 1.55), 0.055), 0.04);
  body = shipSmin(body, shipCap(q, vec2(-0.32, 1.2), vec2(0.82, 1.34), 0.04), 0.03);
  body = shipSmin(body, shipCap(q, vec2(1.5, 0.48), vec2(2.15, 0.85), 0.04), 0.04);
  body = shipSmin(body, shipEll(q - vec2(-1.55, -0.08), vec2(0.07, 0.32)), 0.04);
  return body;
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * (uv * SIZE - vec2(p_hx, p_hy)) / p_hs;
  float d = shipBody(q) * p_hs;
  // Planks follow the hull; a trim band runs along the deck; portholes sit on the planking.
  float plank = smoothstep(0.42, 0.5, abs(fract((q.y + 0.5) / 0.17) - 0.5));
  float rim = smoothstep(-0.28, 0.0, d);
  vec3 col = mix(c0, c1, 0.1 + 0.45 * plank + 0.45 * rim);
  float band = 1.0 - smoothstep(0.03, 0.05, abs(q.y - (0.28 + 0.07 * q.x)));
  float ports = 1.0 - smoothstep(0.06, 0.08, min(min(length(q - vec2(-0.55, 0.06)), length(q - vec2(0.0, 0.07))), min(length(q - vec2(0.55, 0.08)), length(q - vec2(1.05, 0.1)))));
  float spar = step(0.62, q.y);
  col = mix(col, c2, max(band, ports) * (1.0 - spar));
  col = mix(col, mix(c1, c2, 0.35), spar * 0.8);
  col = inked(col, d);
  // It comes apart from the top down, in ragged patches.
  float soft = 0.012 + 0.07 * EDGE;
  float grain = fbm(q * 3.5 + 5.1 + PLAY * 9.0);
  float nOut = 0.55 * grain + 0.45 * (0.5 - 0.5 * clamp((q.y - 0.4) / 1.2, -1.0, 1.0));
  float gone = clamp((nOut - p_fade * (1.0 + soft * 2.0)) / soft + 0.5, 0.0, 1.0);
  float bloom = EDGE * 0.3 * p_bloom * halo(max(d, 0.0), 0.3);
  return vec4(col, max(fill(d), bloom) * gone);
}`,
});

/**
 * The bed of sand the hull settles into: a lens of sand with a berm heaped up along its two ends (`berm`, 0 flat to 1 full),
 * speckled, lit on top. It spans `width` quad units either side of its middle, its top is at `sand`, and it dissolves from
 * the top down with `fade`. c0 is the sand's face, c1 its shade below, c2 its speckle.
 */
export const sandBed = defineShape({
  name: 'ambient-shipwrecks-sand-bed',
  about: 'A lens-shaped bed of speckled sand with a heap along its ends, which dissolves from the top down.',
  params: { sand: 0, width: 3, berm: 1, bx: 1.5, fade: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float x = q.x;
  float ax = abs(x);
  float heap = p_berm * 0.3 * exp(-pow(abs((ax - p_bx) / 0.7), 2.0));
  float ripple = 0.035 * sin(x * 4.0 + PLAY * 6.0) + 0.05 * (fbm(vec2(x * 1.6, PLAY * 9.0)) - 0.5);
  float lens = sqrt(max(1.0 - (x / p_width) * (x / p_width), 0.0));
  float top = p_sand + (heap + ripple) * lens;
  float bottom = p_sand - 0.85 * lens;
  float d = max(q.y - top, bottom - q.y);
  float depth = clamp((top - q.y) / 0.9, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.7 * smoothstep(0.0, 0.8, depth));
  float fleck = step(0.965, hash21(floor(q * 13.0) + 3.0)) * step(0.0, -d);
  col = mix(col, c2, fleck * 0.8);
  col = inked(col, d);
  float soft = 0.012 + 0.07 * EDGE;
  float grain = fbm(q * 2.5 + 9.3 + PLAY * 5.0);
  float nOut = 0.55 * grain + 0.45 * (0.5 - 0.5 * clamp((q.y - p_sand) / 0.8, -1.0, 1.0));
  float gone = clamp((nOut - p_fade * (1.0 + soft * 2.0)) / soft + 0.5, 0.0, 1.0);
  return vec4(col, fill(d) * gone);
}`,
});
