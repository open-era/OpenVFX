// A slim, faceted crystal ice dart with spinning bevel shading and a sharp specular glint.
import { defineShape } from '../core/define.ts';

/**
 * An asymmetric kite-shaped crystal shard pointing along +x.
 * Built from an exact convex-polygon SDF so edges stay razor-sharp in toon and pixel themes and glow cleanly in neon.
 */
export const iceShard = defineShape({
  name: 'ice-shard',
  about: 'A slim, faceted crystal dart pointing along +x with spinning bevel shading and a frosty glint.',
  params: {
    /** Half-length of the shard along +x, as a share of the quad half-size; leave margin for the soft glow. */
    len: 0.78,
    /** Half-width at the widest crystal shoulder, as a share of the quad half-size. */
    width: 0.24,
    /** Longitudinal position of the widest shoulder along x (-0.4..0.5). */
    shoulder: 0.16,
    /** Roll angle in radians for spinning bevel highlights and slight 3D width breathing. */
    roll: 0,
    /** Specular glint sweep position (-1.5..1.5) across the crystal bevels. */
    glint: 0,
    /** Strength of the soft icy aura in soft-edged themes. */
    bloom: 1,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float L = clamp(p_len, 0.2, 0.88);
  // Subtle 3D prism turning: slight width breathing as the crystal rotates around its flight axis.
  float wBase = p_width * (0.82 + 0.18 * abs(cos(p_roll)));
  float W = max(wBase, PIXEL * 1.15);
  float S = clamp(p_shoulder, -L * 0.4, L * 0.55);

  vec2 q = vec2(uv.x, abs(uv.y));
  vec2 A = vec2(L, 0.0);
  vec2 B = vec2(S, W);
  vec2 C = vec2(-L * 0.84, 0.0);

  vec2 e1 = B - A;
  vec2 e2 = C - B;
  float c1s = e1.x * (q.y - A.y) - e1.y * (q.x - A.x);
  float c2s = e2.x * (q.y - B.y) - e2.y * (q.x - B.x);
  float dist = min(segDist(q, A, B), segDist(q, B, C));
  float d = (c1s >= 0.0 && c2s >= 0.0) ? -dist : dist;

  float body = fillw(d, 0.42);
  // Soft frosty aura only in soft-edged themes, faded strictly to zero before the quad border.
  float border = (1.0 - smoothstep(0.74, 0.98, max(abs(uv.x), abs(uv.y))));
  float aura = EDGE * p_bloom * border * 0.58 * halo(max(d, 0.0), 0.15);
  float a = max(body, aura);

  // Faceted crystal bevel shading: a longitudinal ridge shifts smoothly with p_roll to show spin.
  float ridgeY = sin(p_roll) * W * 0.45;
  float upper = smoothstep(-0.018, 0.018, uv.y - ridgeY);
  float fore = smoothstep(-L * 0.65, L * 0.85, uv.x);
  vec3 upperFace = mix(c0, c1, 0.48 + 0.34 * fore);
  vec3 lowerFace = mix(c2, c0, 0.45 + 0.25 * fore);
  vec3 col = mix(lowerFace, upperFace, upper);

  // Crisp bright longitudinal ridge line + sweeping diagonal specular glint.
  float ridgeLine = 1.0 - smoothstep(0.0, max(W * 0.28, PIXEL * 0.9 + 0.014), abs(uv.y - ridgeY));
  float glintBand = 1.0 - smoothstep(0.0, 0.22, abs((uv.x - uv.y * 0.7) - p_glint));
  float tipHot = smoothstep(S, L, uv.x);
  col = mix(col, c1, clamp(ridgeLine * 0.6 + glintBand * 0.7 + tipHot * 0.4, 0.0, 1.0));

  return vec4(inked(col, d), a);
}`,
});
