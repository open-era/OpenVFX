import { defineShape } from '../core/define.ts';

/** A wet mud pit seen from above: a dark sinking throat ringed by a raised, uneven bank. */
export const mudPit = defineShape({
  name: 'mud-pit',
  about: 'A wet mud pit from above: a dark sinking throat circled by a raised mud bank with a lit wet lip.',
  params: { mouth: 0.5, rim: 0.24, gnarl: 1, wob: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 1e-5);
  float r = length(uv);
  float seed = PLAY * 6.2831853;
  float g = 0.6 * sin(3.0 * a + seed) + 0.32 * sin(5.0 * a - seed * 1.7) + 0.22 * sin(8.0 * a + seed * 0.6) + 0.16 * sin(12.0 * a + seed * 2.3);
  float gn = 1.0 + 0.062 * p_gnarl * g;
  float hi = 0.5 * sin(2.0 * a - seed * 1.1) + 0.3 * sin(7.0 * a + seed) + 0.2 * sin(11.0 * a - seed * 2.0);
  float rIn = p_mouth * (1.0 + 0.055 * p_gnarl * hi);
  float rOut = (p_mouth + p_rim) * gn * (1.0 + 0.035 * p_wob * sin(4.0 * a + seed * 3.0));
  float dOut = r - rOut;
  float dIn = r - rIn;

  vec2 ldir = normalize(vec2(-0.55, 0.68));
  float lit = dot(uv / max(r, 1e-3), ldir);
  float ridge = clamp((r - rIn) / max(rOut - rIn, 1e-3), 0.0, 1.0);
  float clod = 0.5 + 0.5 * sin(a * 8.0 + seed * 1.3 + ridge * 4.0);

  // Raised mud bank around the hole, lit on its upper-left side and shaded on the far foot.
  vec3 mound = mix(c1 * 0.5, c0, clamp(0.4 + 0.42 * lit + 0.34 * (1.0 - ridge) + 0.14 * (clod - 0.5), 0.0, 1.0));
  // Wet lip catching light as a crescent around the upper-left of the hole.
  float crest = fillw(abs(ridge - 0.3) - 0.26, 0.28) * smoothstep(-0.05, 0.75, lit + 0.12 * (clod - 0.5));
  mound = mix(mound, c2, 0.88 * crest);
  // Brief bright ripple flashing along the lip when the arriving crack jolts the rim.
  mound = mix(mound, c2, 0.55 * fillw(abs(ridge - 0.14) - 0.1, 0.2) * p_wob);
  // Shadow tucked under the lip on the upper-left, and a dark foot on the far side.
  float lipShadow = (1.0 - smoothstep(0.0, 0.22, ridge)) * (1.0 - smoothstep(-0.7, 0.15, lit));
  mound = mix(mound, c1 * 0.45, 0.55 * lipShadow);
  mound = mix(mound, c1 * 0.55, 0.55 * smoothstep(0.7, 1.0, ridge) * (1.0 - smoothstep(-0.8, 0.1, lit)));

  // Dark slick throat: the lower-right inner wall catches the light and the centre deepens.
  float depth = clamp(r / max(rIn, 1e-3), 0.0, 1.0);
  vec3 hole = mix(c1 * 0.32, mix(c1, c0, 0.14), smoothstep(0.25, 0.98, depth));
  hole = mix(hole, c0, 0.52 * smoothstep(0.56, 0.99, depth) * smoothstep(0.0, 0.85, -lit) * (0.55 + 0.45 * clod));
  // Wet sheen streak across the sinking mud surface.
  float slick = fillw(abs(r - rIn * 0.6) - 0.09 * rIn, 0.22) * smoothstep(0.1, 0.85, lit) * (0.45 + 0.55 * smoothstep(0.15, 0.9, sin(a * 1.5 + seed)));
  hole = mix(hole, c2, 0.7 * slick);
  // Ripple in the mud when the rim jolts.
  float wring = fillw(abs(r - rIn * (0.86 - 0.18 * p_wob)) - 0.035 * rIn, 0.16) * p_wob;
  hole = mix(hole, c2, 0.55 * wring);

  vec3 rgb = mix(hole, mound, smoothstep(-0.012, 0.012, dIn));
  rgb = inked(rgb, dOut);
  return vec4(rgb, fill(dOut));
}`,
});
