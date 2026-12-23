// Ground scorch ring: a dark, ragged charred blast ring with radial soot streaks and a cooling ember lip.
// Use with space: 'ground'. Colour with c0 (secondary/ember), c1 (primary/hot core), c2 (dark/char).
import { defineShape } from '../core/define.ts';

export const scorchRing = defineShape({
  name: 'scorch-ring',
  about: 'A dark, ragged scorch ring on the floor with radial blast-soot streaks and a cooling ember edge.',
  params: {
    /** Outer radius of the scorch ring as a share of the quad half-size. */
    radius: 0.82,
    /** Inner opening as a share of the outer radius; raising it past 1 breaks up and dissolves the ring in place. */
    hole: 0.58,
    /** How hot the glowing blast edge is: 1 right after ignition, 0 once cooled to dark char. */
    heat: 0.75,
    /** Roughness of the radial soot streaks, in uv units. */
    rough: 0.18,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Sample noise on the unit circle so the radial blast streaks wrap seamlessly across -pi..pi.
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 seedOff = vec2(fract(PLAY * 7.31) * 5.0, fract(PLAY * 13.7) * 5.0);
  float lobes = fbm(dir * 2.8 + seedOff) - 0.5;
  float rays = vnoise(dir * 9.0 + seedOff * 1.4) - 0.5;
  float jag = (lobes * 1.35 + rays * 0.75) * p_rough;

  float outerR = max(0.04, p_radius + jag);
  // Inner edge uses smaller roughness so as p_hole approaches 1 the thinner parts break open first.
  float innerR = max(0.0, p_radius * p_hole + jag * 0.35);
  float dOuter = r - outerR;
  float dInner = innerR - r;
  float dRing = max(dOuter, dInner);

  float body = fill(dRing);
  // Faint radial soot dusting inside the ring on soft themes, fading as the ring opens.
  float keepCenter = clamp(1.0 - max(0.0, p_hole - 0.7) * 4.0, 0.0, 1.0);
  float innerSoot = EDGE * 0.22 * keepCenter * fill(dOuter) * smoothstep(0.1, max(innerR, 0.12), r);
  // Hot glowing ember rim hugging the inner blast lip right after ignition, cooling quickly to dark char.
  float lip = (1.0 - smoothstep(0.0, 0.14, abs(dInner))) * 0.85 + (1.0 - smoothstep(0.0, 0.1, abs(dOuter))) * 0.45;
  float heatGlow = p_heat * clamp(lip, 0.0, 1.0);
  float bloom = EDGE * p_heat * 0.32 * halo(max(dRing, 0.0), 0.14) * (1.0 - smoothstep(0.88, 1.0, r));

  float cover = max(max(body, innerSoot), bloom);
  float tex = 0.5 + 0.5 * fbm(uv * 4.5 + seedOff);
  // Dark charred soot with a subtle tint of c0 (secondary) so recolours shift it without making it neon-bright.
  vec3 charRgb = mix(c2, c0, 0.16 + 0.14 * tex);
  vec3 hotRgb = mix(c0, c1, clamp(heatGlow * 0.85, 0.0, 1.0));
  vec3 col = mix(charRgb, hotRgb, clamp(heatGlow * 0.9, 0.0, 1.0));
  vec3 finalRgb = mix(c0, inked(col, dRing), clamp(max(body, innerSoot) / max(cover, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
