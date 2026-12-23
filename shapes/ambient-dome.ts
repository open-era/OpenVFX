// An observatory dome with a slit, and the wedge of light it spills on the ground. Lengths are in uv units (the quad is
// 2 across); the effect turns the units it thinks in into these.
import { defineShape } from '../core/define.ts';

/**
 * A dome on a short drum, seen from the front, in two modes by `mode`: 0 the dark body with a rim of dusk light, 1 the
 * slit cut down its front, with a bright seam along its edges and the warm light inside. Both share one outline, so
 * layers drawn with the same numbers stay together. `g` is where the ground is, `r` the dome's radius and `drum` the
 * height of the cylinder under it. `w` is the slit's half-width (0 is shut, so only the seam shows), `sw` the half-width
 * of the seam's line and `seam` how bright it is.
 */
export const observatoryDome = defineShape({
  name: 'observatory-dome',
  about: 'A dome on a drum: a dark body with a rim light, or the slit down its front with a seam and warm light inside.',
  params: { g: -0.4, r: 0.6, drum: 0.2, w: 0, sw: 0.014, seam: 1, mode: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 q) {
  float yg = q.y - p_g;
  float rr = max(p_r, 0.0001);
  float dCircle = length(vec2(q.x, yg - p_drum)) - rr;
  float dCap = max(dCircle, -(yg - p_drum));
  vec2 bq = abs(vec2(q.x, yg - p_drum * 0.5)) - vec2(rr, max(p_drum * 0.5, 0.0001));
  float d = min(dCap, length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0));
  float h = clamp(yg / (p_drum + rr), 0.0, 1.0);

  if (p_mode > 0.5) {
    // The slit runs from the top of the dome down to the drum. A seam of light draws its edges, then the warm light
    // from inside shows between them.
    float yBot = p_drum * 0.8;
    float inDome = fill(d + 0.004) * step(yBot, yg);
    float dEdge = abs(q.x) - p_w;
    // Thin lines keep their own sharp edge: the theme's softness is a share of the whole quad and would melt them.
    float sw = p_sw * max(p_seam, 0.2);
    float seamA = (1.0 - smoothstep(sw * 0.6, sw * 1.4, abs(dEdge))) * inDome * clamp(p_seam, 0.0, 1.0);
    float dSlit = max(max(dEdge, yBot - yg), d + 0.004);
    float cov = (1.0 - smoothstep(-0.004, 0.004, dSlit)) * step(0.003, p_w);
    float hot = exp(-(q.x * q.x) / max(p_w * p_w * 2.0, 0.0004));
    vec3 inner = mix(c0, c1, hot * (0.35 + 0.65 * h));
    return vec4(mix(c2, inner, cov), max(cov, seamA));
  }

  // The body: darkest at the top, lit a little by the dusk (c1) along its lower edge and down one side, with a band where the
  // dome sits on the drum.
  vec3 col = mix(c2 * 0.6, c2 * 0.3, smoothstep(0.0, 1.0, h));
  float rim = (1.0 - smoothstep(0.0, 0.06, -d)) * (0.3 + 0.5 * (1.0 - h)) * (0.55 + 0.45 * clamp(q.x / rr, -1.0, 1.0));
  col = mix(col, c1, clamp(rim, 0.0, 1.0));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.75, h)) * 0.45);
  float band = stroke(yg - p_drum, 0.008);
  col = mix(col, c2 * 0.08, band * 0.7);
  float cover = max(fill(d), EDGE * p_bloom * 0.3 * smoothstep(0.0, 0.05, rr) * halo(max(d, 0.0), 0.08));
  return vec4(inked(col, d), cover);
}`,
});

/**
 * A wedge of light on the ground that starts at a point and spreads along +x: `len` long in units (0 is nothing), `ang`
 * the half angle of its sides and `apex` how far in from the quad's left edge it starts, in units. The quad may be wider
 * than tall; the wedge is worked out in units. Its colour runs from c1 at the point to c0 at the far end; in soft styles
 * it also fades toward the far end, in flat ones it stays solid and the end is cut square.
 */
export const lightWedge = defineShape({
  name: 'light-wedge',
  about: 'A wedge of light on the ground, hot at its point and spreading and cooling to its far end.',
  params: { len: 1.5, ang: 0.3, apex: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float lx = q.x + SIZE.x - p_apex;
  float s = sin(p_ang);
  float c = cos(p_ang);
  float d = max(max(abs(q.y) * c - lx * s, lx - p_len), -lx) / max(SIZE.x, SIZE.y);
  float t = clamp(lx / max(p_len, 0.001), 0.0, 1.0);
  float soft = smoothstep(0.1, 0.4, EDGE);
  float across = 1.0 - abs(q.y) / max(lx * s + 0.01, 0.01);
  float a = fill(d) * mix(1.0, pow(1.0 - t, 0.8) * (0.4 + 0.6 * across), soft) * step(0.002, p_len);
  float bands = mix(floor(t * 3.0) / 3.0, t, soft);
  return vec4(mix(c1, c0, bands), a);
}`,
});
