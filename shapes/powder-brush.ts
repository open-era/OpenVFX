import { defineShape } from '../core/index.ts';

// End-on view of a bristled roller brush drum: a dense shaggy ring of rounded bristle tufts around a
// spoked face with a hub, turning clockwise as the drum rolls to the right.
export const powderBrush = defineShape({
  name: 'powder-brush',
  about: 'A round bristle roller drum seen end-on, with rounded tufts, spokes and a hub that turn as it rolls.',
  params: { turn: 0, tufts: 20, bend: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float drumR = 0.62;
  // Bristle tips lean back against the roll, so the rim trails behind the rotation.
  float a = ang + p_turn - p_bend * max(r - drumR, 0.0);
  float n = max(p_tufts, 4.0);
  float sector = a / 6.2831853 * n;
  float f = fract(sector) - 0.5;
  float af = abs(f);
  float id = mod(floor(sector), 64.0);
  float lenVar = hash21(vec2(id, 4.0 + floor(PLAY * 7.0)));
  float outerR = drumR + 0.16 + 0.06 * lenVar + 0.02 * cos(f * 6.2831853);
  float d = r - outerR;
  float t = clamp((r - drumR) / max(outerR - drumR, 0.001), 0.0, 1.0);
  float lit = clamp(0.52 - 0.45 * uv.x + 0.38 * uv.y, 0.0, 1.0);
  // Bristle tufts: dark slots between them and lighter tips on the rim.
  float tuft = 1.0 - smoothstep(0.26, 0.44, af);
  vec3 tuftCol = mix(c1, c2, 0.35 + 0.55 * t);
  tuftCol = mix(tuftCol, c0, 0.5 * smoothstep(0.5, 0.95, t) * lit);
  float ridges = 0.5 + 0.5 * cos(f * 44.0);
  tuftCol = mix(tuftCol, c1, 0.22 * ridges * (1.0 - 0.4 * t));
  vec3 bristle = mix(c1, tuftCol, 0.35 + 0.65 * tuft);
  // Spokes, tread grooves, rim and hub turn with the drum so the roll reads in every style.
  float sp = a / 6.2831853 * 6.0;
  float sf = abs(fract(sp) - 0.5);
  float spoke = (1.0 - smoothstep(0.05, 0.14, sf)) * smoothstep(0.2, 0.28, r) * (1.0 - smoothstep(0.55, 0.62, r));
  float groove = max(1.0 - smoothstep(0.0, 0.032, abs(r - 0.31)), 1.0 - smoothstep(0.0, 0.032, abs(r - 0.47)));
  float ring = smoothstep(0.57, 0.60, r) * (1.0 - smoothstep(0.62, 0.65, r));
  vec3 face = mix(c1, c0, 0.3 + 0.7 * lit);
  face = mix(face, c2, 0.75 * spoke);
  face = mix(face, c1, 0.5 * groove);
  face = mix(face, c1, 0.72 * ring);
  vec3 rgb = mix(face, bristle, smoothstep(drumR - 0.012, drumR + 0.02, r));
  rgb = mix(rgb, c2, 0.92 * fill(r - 0.18));
  rgb = mix(rgb, c1, 0.8 * fill(r - 0.08));
  return vec4(inked(rgb, d), fill(d));
}`,
});
