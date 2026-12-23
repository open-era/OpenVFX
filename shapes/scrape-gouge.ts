// Shapes for vehicle.scrape-sparks: a glowing friction gouge line and a directional hot contact bead.
import { defineShape } from '../core/define.ts';

/**
 * A molten friction gouge scraped along -x behind the contact point.
 * Widest and hottest at its leading right tip (+0.76 in uv.x), tapering and cooling along -x toward -0.80.
 * Uses c1 for the white-hot tip, c0 for the molten body, and c2 for the cooling ember tail.
 * Multiply `heat` (1 -> 0) on close to cool the entire gouge down to dark ember as it dies out.
 * Flat themes draw a crisp tapered silhouette with no soft alpha fade; soft themes add a guarded warm halo.
 */
export const scrapeGouge = defineShape({
  name: 'scrape-gouge',
  about: 'A glowing metal scrape gouge line trailing behind a moving contact point, cooling from c1 through c0 to c2.',
  params: { width: 0.28, len: 1, scroll: 1, heat: 1, onLight: 0, halo: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float xHead = 0.76;
  float xTail = xHead - 1.56 * clamp(p_len, 0.02, 1.0);
  float span = max(0.02, xHead - xTail);
  float t = clamp((uv.x - xTail) / span, 0.0, 1.0);
  float sc = mod(T * 8.5 * p_scroll, 64.0);
  float wave = (vnoise(vec2(uv.x * 7.5 + sc, PLAY * 13.7)) - 0.5) * 0.07 * p_width * (0.25 + 0.75 * t);
  float grit = vnoise(vec2(uv.x * 18.0 + sc * 1.6, uv.y * 10.0 + PLAY * 7.3));
  float profile = pow(t, 0.58) * (1.0 - 0.14 * smoothstep(0.9, 1.0, t));
  float halfW = p_width * 0.5 * profile * (0.84 + 0.32 * grit);
  float minW = PIXEL > 0.0 ? max(halfW, 0.72 * PIXEL * smoothstep(0.03, 0.14, t)) : halfW;
  float cx = clamp(uv.x, xTail, xHead);
  float segDist = length(vec2(uv.x - cx, uv.y - wave));
  float d = segDist - minW;
  float temp = clamp(t * p_heat, 0.0, 1.0);
  vec3 hotBand = mix(c0, c1, smoothstep(0.62, 0.92, temp));
  vec3 midBand = mix(c2, hotBand, smoothstep(0.24, 0.64, temp));
  float charDim = mix(0.28, 0.7, p_onLight);
  vec3 col = mix(c2 * charDim, midBand, smoothstep(0.0, 0.34, temp));
  float live = step(0.016, p_width);
  float bodyA = fill(d) * live;
  float softMask = smoothstep(0.18, 0.25, EDGE);
  float edgeGuard = (1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y))));
  float glowA = softMask * p_halo * 0.68 * halo(max(d, 0.0), 0.18 + p_width * 0.72) * (0.25 + 0.75 * temp) * edgeGuard * live;
  float inkD = d * max(1.0, 0.14 / max(p_width, 0.002));
  return vec4(inked(col, inkD), max(bodyA, glowA));
}`,
});

/**
 * A sharp, backward-swept hot friction flare at the scrape contact point.
 * Uses c1 at its incandescent heart, c0 through its molten core, and c2 along its outer directional spurs.
 */
export const scrapePoint = defineShape({
  name: 'scrape-point',
  about: 'A sharp, backward-sheared white-hot friction contact flare for scraping metal.',
  params: { size: 0.44, flicker: 1, halo: 1 },
  thin: 'size',
  glsl: `vec4 shape(vec2 uv) {
  float sc = mod(T * 18.0 * p_flicker, 64.0);
  float pulseW = 1.0 + 0.14 * p_flicker * (vnoise(vec2(sc, PLAY * 19.3)) - 0.5);
  float sx = uv.x > 0.0 ? uv.x * 1.65 : uv.x * 0.68;
  vec2 q = vec2(sx, uv.y * 1.25);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float backBias = (1.0 - smoothstep(-0.75, 0.35, cos(ang)));
  float ridge = pow(abs(sin(ang * 3.0 + sc * 0.28 + PLAY * 6.283)), 2.2);
  float spk = ridge * 0.42 * backBias;
  float rad = p_size * pulseW * (0.58 + spk);
  float d = r - rad;
  float f = clamp(r / max(rad, 0.004), 0.0, 1.0);
  vec3 inner = mix(c1, c0, smoothstep(0.24, 0.58, f));
  vec3 col = mix(inner, c2, smoothstep(0.55, 0.96, f));
  float live = step(0.01, p_size);
  float bodyA = fill(d) * live;
  float softMask = smoothstep(0.18, 0.25, EDGE);
  float edgeGuard = (1.0 - smoothstep(0.7, 0.95, length(uv)));
  float glowA = softMask * p_halo * 0.65 * halo(max(d, 0.0), 0.25) * edgeGuard * live;
  float inkD = d * max(1.0, 0.14 / max(p_size, 0.01));
  return vec4(inked(col, inkD), max(bodyA, glowA));
}`,
});
