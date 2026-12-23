// Dappled sunlight on a forest floor, drawn as two shapes that share one row of trunks: `sunflecks` is the bright coins
// of light that slide to and fro as the leaves above move, thinning to a line where they pass a trunk and flaring on
// the far side; `trunkShade` is the shadow the trunks lay across the same patch.
//
// Both work in effect units, not uv: `SIZE` is the quad's half-size in units, so the coins and trunks keep their real
// size whatever shape the patch is. Give both layers the same `gap` and `trunk`, and the shadows sit where the coins
// thin. Nothing reads T or SEED: the coins turn on `sway` whole swings per layer period, read from U, so a loop closes.
import { defineShape } from '../core/define.ts';

// Shared GLSL: where the trunks stand. Trunk k sits near the middle of the k-th slot of width `gap`, moved a little
// by a hash so the row is not regular; its half-width varies too. `trunkNear` gives (gap to the nearest trunk's edge,
// its centre, its half-width) for a position x in units.
const TRUNKS = `
float trunkCentre(float k) { return (k + 0.5 + 0.7 * (hash21(vec2(k, 3.0 + PLAY * 31.0)) - 0.5)) * p_gap; }
float trunkHalf(float k) { return p_trunk * p_open * (0.7 + 0.6 * hash21(vec2(k + 17.0, 5.0 + PLAY * 13.0))); }
vec3 trunkNear(float x) {
  float k0 = floor(x / p_gap);
  vec3 best = vec3(1000.0, 0.0, 0.0);
  float ka = k0 - 1.0;
  float kb = k0;
  float kc = k0 + 1.0;
  float ga = abs(x - trunkCentre(ka)) - trunkHalf(ka);
  float gb = abs(x - trunkCentre(kb)) - trunkHalf(kb);
  float gc = abs(x - trunkCentre(kc)) - trunkHalf(kc);
  if (ga < best.x) best = vec3(ga, trunkCentre(ka), trunkHalf(ka));
  if (gb < best.x) best = vec3(gb, trunkCentre(kb), trunkHalf(kb));
  if (gc < best.x) best = vec3(gc, trunkCentre(kc), trunkHalf(kc));
  return best;
}`;

export const sunflecks = defineShape({
  name: 'sunflecks',
  about:
    'Coins of light on a floor patch (c0 hot middle, c1 body, c2 warm fringe) that slide to and fro, thin to a line ' +
    'where they pass a trunk and flare on the far side. Units are effect units: give the layer size [halfWidth, halfHeight].',
  params: {
    /** Slot width between trunks, units. */
    gap: 5,
    /** Typical trunk half-width, units. */
    trunk: 0.3,
    /** Width of the grid the coins sit on, units. */
    spacing: 1.8,
    /** Coin radius, units. */
    radius: 0.5,
    /** How far a coin slides each way, units. */
    slide: 0.4,
    /** Whole swings per layer period. */
    sway: 2,
    /** Strength of the quick shimmer in a coin's size. */
    flutter: 0.35,
    /** Share of its width a coin keeps at the middle of a trunk. */
    pinch: 0.15,
    /** 1 open; the closing curve takes it to 0. */
    open: 1,
    /** Which set of coins: another number moves every coin. */
    salt: 0,
  },
  thin: '',
  glsl: `${TRUNKS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cell = p_spacing;
  vec2 base = floor(q / cell - 0.5);
  float sw = floor(p_sway + 0.5);
  float best = 0.0;
  float halo_ = 0.0;
  vec3 col = vec3(0.0);
  float wsum = 0.0;
  for (int j = 0; j < 2; j++) {
    for (int i = 0; i < 2; i++) {
      vec2 id = base + vec2(float(i), float(j));
      vec2 hid = id + vec2(p_salt * 3.7, p_salt * 1.3);
      float live = hash21(hid + vec2(7.3, 1.9 + PLAY * 17.0));
      float h2 = hash21(hid + vec2(2.1, 9.7 + PLAY * 11.0));
      float h3 = hash21(hid + vec2(13.7, 4.3 + PLAY * 23.0));
      float h4 = hash21(hid + vec2(5.9, 21.1 + PLAY * 3.0));
      float h5 = hash21(hid + vec2(31.3, 8.8 + PLAY * 29.0));
      float turn = 6.2831853 * (sw * U + h3);
      float amp = min(p_slide, 0.3 * cell);
      vec2 c = (id + 0.5 + 0.24 * (vec2(h4, h5) - 0.5)) * cell;
      c += vec2(amp * sin(turn), 0.1 * amp * sin(2.0 * turn + 1.0));
      // The coin's size: its own, shimmering quickly, shrinking toward the edge of the patch and as the effect closes.
      float shimmer = 1.0 + p_flutter * 0.2 * sin(6.2831853 * (5.0 * U + h5 * 3.0)) + p_flutter * 0.1 * sin(6.2831853 * (8.0 * U + h2));
      float m = length(c / SIZE) * 1.4;
      float r = min(p_radius * (0.65 + 0.5 * h2) * shimmer, 0.3 * cell) * (1.0 - smoothstep(0.9, 1.05, m)) * step(live, 0.82) * p_open;
      // Thinning at a trunk: a coin narrows as its middle nears a trunk's middle, to a line, and spreads again.
      vec3 tn = trunkNear(c.x);
      float dc = abs(c.x - tn.y);
      float s = smoothstep(tn.z * 0.3, tn.z + r * 1.5, dc);
      // It flares on the far side: bigger and whiter while it is still opening and moving away from the trunk.
      float away = smoothstep(-0.2, 0.5, cos(turn) * sign(c.x - tn.y + 1e-4));
      float flare = 4.0 * s * (1.0 - s) * away;
      r = min(r * (1.0 + 0.35 * flare), 0.4 * cell);
      float wf = mix(p_pinch, 1.0, s);
      vec2 pp = q - c;
      pp.x /= wf;
      float a2 = atan(pp.y, pp.x);
      float edge = r * (1.0 + 0.09 * sin(a2 * 3.0 + h5 * 6.0) + 0.05 * sin(a2 * 5.0 + h3 * 9.0));
      float len = length(pp);
      float d = (len - edge) * sqrt(wf) / SIZE.y;
      float cov = r > 0.001 ? fillw(d, clamp(0.9 * r / SIZE.y * sqrt(wf), 0.02, 1.0)) : 0.0;
      halo_ = max(halo_, r > 0.001 ? EDGE * 0.4 * halo(max(d, 0.0), 0.14) : 0.0);
      best = max(best, cov);
      {
        float t = len / max(r, 0.001);
        vec3 body = mix(c0, c1, smoothstep(0.0, 0.75, t));
        body = mix(body, c2, 0.7 * smoothstep(0.45, 0.95, t));
        body = mix(body, c0, 0.7 * flare);
        col += body * (0.85 + 0.25 * h2) * cov;
        wsum += cov;
      }
    }
  }
  col = wsum > 0.0001 ? col / wsum : c1;
  return vec4(col, max(best, halo_ * (1.0 - best)));
}`,
});

export const trunkShade = defineShape({
  name: 'trunk-shade',
  about:
    'Shadows of tree trunks across a floor patch: upright bands of c0 that taper to points at the patch ends. Same ' +
    'gap and trunk parameters as sunflecks puts them where its coins thin.',
  params: {
    /** Slot width between trunks, units. */
    gap: 5,
    /** Typical trunk half-width, units. */
    trunk: 0.3,
    /** How strong the shadow is, 0..1. */
    shade: 0.6,
    /** 1 open; the closing curve takes it to 0. */
    open: 1,
  },
  thin: '',
  glsl: `${TRUNKS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec3 tn = trunkNear(q.x);
  // A band that narrows to a point at the patch ends, so it needs no fade to leave.
  float taper = (1.0 - smoothstep(0.35, 0.72, abs(uv.y))) * (1.0 - smoothstep(0.55, 0.7, abs(uv.x)));
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float body = tn.z * taper * (soft > 0.5 ? 1.0 : 0.55 + 0.45 * p_shade);
  float d = (abs(q.x - tn.y) - body) / SIZE.y;
  float a = fill(d);
  // A soft penumbra beside a trunk's shadow, in themes that have soft light.
  a = max(a, EDGE * 0.5 * halo(max(d, 0.0), 0.12) * taper);
  return vec4(c0, a * (soft > 0.5 ? p_shade : 1.0));
}`,
});
