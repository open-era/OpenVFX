import { defineShape } from '../core/define.ts';

// Floor contact for the amber drop: the warm pool of light the resin spills onto the relic floor around its foot,
// with a soft caustic ring that breathes outward with the seed's beat. Soft styles feather it into the floor; flat
// styles keep two opaque amber tones so it never reads as a see-through smudge.
export const amberFloorPool = defineShape({
  name: 'amber-floor-pool',
  about: 'A warm pool of amber light spilled on the floor around the foot of the resin drop, with a breathing caustic ring.',
  params: { wave: 0.5, heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // A slightly squashed ring with a slow wobble fixed per play, so the loop closes seamlessly.
  vec2 q = uv * vec2(1.0, 1.07);
  float ang = atan(q.y, q.x);
  float wob = 0.028 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.018 * cos(ang * 5.0 - PLAY * 3.3);
  float r = length(q) + wob;
  float k = clamp(p_heat, 0.0, 1.2);
  float ringR = 0.46 + 0.26 * clamp(p_wave, 0.0, 1.0);
  float band = stroke(r - ringR, 0.07);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  // Soft styles: the light falls off from the foot of the drop; the heart is c0, the rim settles to a deeper c1 and
  // the breathing caustic ring is picked out bright in c2.
  float fall = clamp(1.0 - r / 0.92, 0.0, 1.0);
  float softA = pow(fall, 1.35) * (0.44 + 0.36 * k);
  vec3 softCol = mix(c1 * 0.82, c0, smoothstep(0.12, 0.68, fall));
  softCol = mix(softCol, c2 * 1.14, band * (0.34 + 0.4 * k) * smoothstep(0.15, 0.55, fall));
  softA = clamp(softA + band * 0.18 * (0.4 + 0.6 * k) * fall, 0.0, 1.0);
  // Flat styles: opaque amber bands, a deeper c1 apron, a hot c0 inner pool and a c2 caustic ring.
  float inner = fillw(r - 0.52, 0.5);
  float outer = fillw(r - 0.86, 0.5);
  vec3 flatCol = mix(c1 * 0.78, c0, inner);
  flatCol = mix(flatCol, c2 * 1.12, band * 0.85);
  vec3 col = mix(flatCol, softCol, softMix);
  float a = mix(outer, softA, softMix);
  return vec4(col, a);
}`,
});
