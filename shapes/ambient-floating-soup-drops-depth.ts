import { defineShape } from '../core/index.ts';

// The table under the glowing bowl: warm soup light spilled around the foot, a deep contact shadow beneath the
// bowl and a rippling ring that echoes the broth's own ripple. Soft styles feather it into a glow; flat styles keep
// opaque ink-rimmed tones so the decal never reads as a see-through smudge.
export const soupTablePool = defineShape({
  name: 'soup-table-pool',
  about: 'A pool of spilled soup light on the table under the bowl with a contact shadow and a rippling ring.',
  params: { shadow: 1, ripple: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  // The bowl's foot and low body shade the table right under it.
  float foot = length(uv / vec2(0.46, 0.58));
  float umbra = 1.0 - smoothstep(0.3, 1.2, foot);
  // A ring of light rippling outward through the spill, echoing the broth's surface ring, and a fainter outer echo.
  float ringR = 0.60 + 0.1 * p_ripple;
  float ring = abs(r - ringR) - 0.038;
  float outer = abs(r - ringR - 0.17) - 0.024;
  float ringCov = max(fillw(ring, 0.09), fillw(outer, 0.08) * 0.6);

  // Soft styles: a feathered pool of light, deeper toward the rim, with a dark umbra and a bright ripple ring.
  float body = halo(r, 1.0);
  vec3 glow = mix(c0, c1, smoothstep(0.35, 0.98, r) * 0.56);
  vec3 shade = mix(c1, c0, 0.16) * 0.2;
  vec3 softCol = mix(glow, shade, clamp(umbra * p_shadow, 0.0, 1.0) * 0.84);
  softCol = mix(softCol, c2, ringCov * 0.68);
  float aSoft = clamp(body * 0.62 + umbra * p_shadow * 0.24 + ringCov * 0.42, 0.0, 0.92);

  // Flat styles: an opaque puddle, bright light at the rim and a deeper tone toward the bowl, with an ink rim,
  // a crisp ripple ring and a darker foot patch.
  float d = r - 0.9;
  vec3 colFlat = mix(c1, c0, fillw(0.6 - r, 0.45));
  colFlat = mix(colFlat, c2, ringCov * 0.9);
  colFlat = mix(colFlat, mix(c1, c0, 0.15) * 0.3, fillw(foot - 1.02, 0.35) * p_shadow * 0.9);
  float aFlat = fill(d);

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
