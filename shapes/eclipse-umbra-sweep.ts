// Shapes for shadow.eclipse-umbra-sweep: a broad lunar umbra racing across the ground and the sunlit diamond ring
// that runs ahead of it.
import { defineShape } from '../core/define.ts';

/**
 * A broad ovoid lunar umbra lying on the ground: a crisp rounded front along +x, a long feathered penumbra trailing
 * behind, a little terrain wobble on the outline and faint cloud mottling inside the darkness. The shape fills its
 * quad so the shadow reads large against the effect's extent.
 * c0 is the deep umbra body (dark, or secondary when recoloured), c1 the inner penumbra (accent), c2 the sunlit
 * trailing fringe (primary).
 */
export const eclipseUmbra = defineShape({
  name: 'eclipse-umbra',
  about: 'A broad ovoid cast shadow with a crisp leading edge, a two-step feathered penumbra and mottled darkness.',
  params: { depth: 1, soft: 0.5, scallop: 0.5, seed: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Low-frequency wobble of the shadow outline, like terrain and cloud tops breaking the edge.
  float w1 = vnoise(vec2(uv.y * 2.4 + p_seed * 9.0, uv.x * 1.8 - 2.0));
  float w2 = vnoise(vec2(uv.y * 5.2 - p_seed * 6.0, uv.x * 4.0 + 5.0));
  float wob = ((w1 - 0.5) * 0.075 + (w2 - 0.5) * 0.040) * clamp(p_scallop, 0.0, 1.5);
  // Elliptical radius: longer along the track, slightly taller across the ground.
  float r = length(vec2(uv.x, uv.y / 1.04));
  float boundary = 0.74 + wob;
  // Approximate signed distance to the umbra edge in uv units, negative inside.
  float d = (r - boundary) * 0.95;
  // Penumbra is tight at the leading edge and long and feathered behind the retreating shadow.
  float tail = 1.0 - smoothstep(-0.65, 0.35, uv.x);
  float penW = mix(0.06, 0.14, clamp(p_soft, 0.0, 1.0)) * (0.06 + 0.94 * tail);
  float depthK = clamp(p_depth, 0.35, 1.8);
  // Three nested masks: solid umbra, inner penumbra, outer fringe (two crisp steps in flat themes).
  float bodyCov = fill(d);
  float midCov = fill(d - penW * 0.55);
  float outCov = fill(d - penW);
  float b1 = clamp(midCov - bodyCov, 0.0, 1.0);
  float b2 = clamp(outCov - midCov, 0.0, 1.0);
  // Cloud mottling inside the umbra so the darkness is not a flat pancake.
  float mott = fbm(vec2(uv.x * 2.2 + p_seed * 13.0, uv.y * 4.4 - p_seed * 7.0));
  vec3 bodyRgb = mix(c0, c1, clamp((0.04 + 0.28 * (mott - 0.42)) * depthK, 0.0, 0.20));
  // The inner penumbra carries the accent, warming toward the primary light on the trailing fringe.
  vec3 midRgb = mix(c0, c1, 0.60 + 0.15 * tail);
  vec3 outRgb = mix(c0, c2, 0.20 + 0.45 * tail);
  vec3 rgb = mix(bodyRgb, midRgb, b1);
  rgb = mix(rgb, outRgb, b2);
  // Soft haze beyond the trailing fringe in soft themes only.
  float haze = EDGE * halo(max(d - penW, 0.0), penW * 0.4 + 0.025) * (0.2 + 0.8 * tail) * (0.4 + 0.25 * clamp(depthK, 0.0, 1.2));
  float a = bodyCov * clamp(0.84 + 0.16 * depthK, 0.80, 1.0);
  a = max(a, max(b1 * 0.86, b2 * 0.66));
  a = max(a, haze);
  // Keep the quad's border clean.
  a *= 1.0 - smoothstep(0.90, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The sunlit diamond ring racing along the umbra's leading edge: a tapering crescent hugging the front of the
 * shadow, a white-hot bead on the front and a few short corona glints escaping it.
 * c0 is the hot bead (core), c1 the crescent body (primary), c2 the outer corona haze (accent).
 */
export const eclipseSunRim = defineShape({
  name: 'eclipse-sun-rim',
  about: 'A bright crescent hugging the leading edge of the shadow with a hot bead and short corona glints.',
  params: { open: 1, width: 1, bead: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  float ra = length(vec2(uv.x, uv.y / 1.04));
  float ang = atan(uv.y / 1.04, uv.x);
  float spreadA = 0.9;
  float reach = 1.0 - smoothstep(0.0, spreadA, abs(ang));
  float taper = pow(max(reach, 0.0), 0.75);
  // Crescent arc hugging the umbra edge, thickest at the front and tapering to hairline ends.
  float rad = 0.765 + 0.028 * (1.0 - reach);
  float halfW = 0.062 * p_width * taper * p_open;
  float dArc = abs(ra - rad) - max(halfW, 0.004);
  dArc = max(dArc, (abs(ang) - spreadA) * 0.42);
  float arcCov = fillw(dArc, 0.14);
  // Thin accent fringe just inside the crescent, like a chromosphere band glimpsed past the edge.
  float radF = 0.695 + 0.02 * (1.0 - reach);
  float dFringe = abs(ra - radF) - max(0.030 * p_width * taper * p_open, 0.004);
  dFringe = max(dFringe, (abs(ang) - spreadA * 0.85) * 0.42);
  float fringeCov = fillw(dFringe, 0.12);
  // Diamond-ring bead: the brilliant point on the front edge.
  vec2 bp = vec2(0.80, 0.0);
  float dBead = length(uv - bp) - 0.060 * p_bead * (0.55 + 0.45 * p_open);
  float beadCov = fillw(dBead, 0.16);
  // A few short corona glints escaping the bead.
  float ray = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float angR = (fi - 1.0) * 0.5;
    vec2 dir = vec2(cos(angR), sin(angR));
    vec2 pr = uv - bp;
    float along = dot(pr, dir);
    float across = abs(dot(pr, vec2(-dir.y, dir.x)));
    float len = (0.06 + 0.018 * fi) * p_bead;
    float w = 0.012 * (1.0 - clamp(along / max(len, 0.01), 0.0, 1.0)) * p_width;
    float inside = step(0.0, along) * (1.0 - step(len, along));
    ray = max(ray, inside * (1.0 - smoothstep(0.0, max(w, 0.004), across)) * (1.0 - smoothstep(0.62, 1.0, along / max(len, 0.01))));
  }
  // Soft corona haze in soft themes; flat themes keep the crisp arc and bead.
  float haloA = EDGE * (halo(max(dArc, 0.0), 0.09) * 0.5 * taper + halo(max(dBead, 0.0), 0.16) * 0.85);
  float coreSolid = max(arcCov, max(beadCov, ray * 0.6));
  float solid = max(coreSolid, fringeCov * 0.85);
  float a = max(solid, haloA) * p_open;
  vec3 arcRgb = mix(c1, c0, clamp(reach * reach * 0.85, 0.0, 0.9));
  vec3 rgb = mix(arcRgb, c0, clamp(beadCov, 0.0, 1.0));
  rgb = mix(c2, rgb, clamp(coreSolid / max(solid, 0.0001), 0.0, 1.0));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
