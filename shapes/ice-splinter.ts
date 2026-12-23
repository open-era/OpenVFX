// A jagged, asymmetric faceted ice splinter with spinning bevel shading and a sharp specular glint.
import { defineShape } from '../core/define.ts';

/**
 * A 5-vertex asymmetric crystal ice splinter pointing along +x.
 * Built from an exact convex-polygon SDF so edges stay razor-sharp in toon and pixel themes and glow cleanly in neon.
 */
export const iceSplinter = defineShape({
  name: 'ice-splinter',
  about: 'A jagged, asymmetric faceted ice splinter with spinning crystal bevels and a crisp specular ridge.',
  thin: '',
  params: {
    /** Half-length of the splinter along +x, as a share of the quad half-size. */
    len: 0.84,
    /** Half-width at the widest crystal shoulder, as a share of the quad half-size. */
    width: 0.30,
    /** Asymmetry flip (-1 or +1) so neighbouring splinters show varied jagged silhouettes. */
    flip: 1,
    /** Roll angle in radians for spinning 3D facet shading and slight prism width breathing. */
    roll: 0,
    /** Specular glint sweep position (-1.2..1.2) across the crystal bevels. */
    glint: 0,
    /** Seconds for the initial crystallization scale-in from T = 0; 0 disables it. */
    opening: 0.20,
    /** Strength of the soft icy halo in soft-edged themes. */
    bloom: 0.9,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float edgeSide(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return e.x * (p.y - a.y) - e.y * (p.x - a.x);
}
vec4 shape(vec2 uv) {
  float openT = p_opening > 0.001 ? clamp(T / p_opening, 0.0, 1.0) : 1.0;
  float invOpen = 1.0 - openT;
  float openS = 1.0 - invOpen * invOpen;
  float s = mix(0.18, 1.0, openS);

  float L = clamp(p_len, 0.22, 0.88) * s;
  // Subtle prism turning as the splinter rolls around its long axis.
  float wBase = p_width * (0.80 + 0.20 * abs(cos(p_roll))) * s;
  float W = max(wBase, PIXEL * 1.15);

  vec2 q = vec2(uv.x, uv.y * (p_flip < 0.0 ? -1.0 : 1.0));

  // Convex 5-vertex jagged crystal splinter in CCW order: needle tip, bold crystal shoulder, chipped rear bevel.
  vec2 p0 = vec2(L, 0.02 * W);
  vec2 p1 = vec2(0.14 * L, W);
  vec2 p2 = vec2(-0.52 * L, 0.56 * W);
  vec2 p3 = vec2(-0.90 * L, -0.06 * W);
  vec2 p4 = vec2(0.08 * L, -0.76 * W);

  float d0 = segDist(q, p0, p1);
  float d1 = segDist(q, p1, p2);
  float d2 = segDist(q, p2, p3);
  float d3 = segDist(q, p3, p4);
  float d4 = segDist(q, p4, p0);
  float dist = min(min(min(d0, d1), min(d2, d3)), d4);

  float s0 = edgeSide(q, p0, p1);
  float s1 = edgeSide(q, p1, p2);
  float s2 = edgeSide(q, p2, p3);
  float s3 = edgeSide(q, p3, p4);
  float s4 = edgeSide(q, p4, p0);
  float inside = (s0 >= 0.0 && s1 >= 0.0 && s2 >= 0.0 && s3 >= 0.0 && s4 >= 0.0) ? -1.0 : 1.0;
  float d = dist * inside;

  float body = fillw(d, 0.45);
  float border = (1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y))));
  float aura = EDGE * p_bloom * border * 0.55 * halo(max(d, 0.0), 0.16);
  float a = max(body, aura) * step(0.01, openT);

  // Three-facet crystal shading: sunlit c0 face, deep c2 bevel, and sharp c1 specular ridge.
  float ridgeY = sin(p_roll) * W * 0.36;
  float upper = smoothstep(-0.02, 0.02, q.y - ridgeY);
  float cut = smoothstep(-0.04, 0.04, q.x * 0.72 + q.y * 0.45 - 0.14 * cos(p_roll) * L);
  float fore = smoothstep(-L * 0.65, L * 0.88, q.x);

  vec3 sunlit = mix(c0, c1, 0.20 + 0.34 * fore);
  vec3 deepBevel = mix(c2, c0, 0.22 * cut);
  vec3 col = mix(deepBevel, sunlit, upper);

  float ridgeLine = 1.0 - smoothstep(0.0, max(W * 0.26, PIXEL * 0.9 + 0.014), abs(q.y - ridgeY));
  float glintBand = 1.0 - smoothstep(0.0, 0.20, abs((q.x - q.y * 0.65) - p_glint));
  float tipHot = smoothstep(0.32 * L, L, q.x);
  col = mix(col, c1, clamp(ridgeLine * 0.58 + glintBand * 0.68 + tipHot * 0.42, 0.0, 1.0));

  return vec4(inked(col, d), a);
}`,
});
