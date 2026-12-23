// Ground that heaves: a ridge (a ring of lifted earth) and a dome (the whole plain swelling). Both are lit from the
// upper left, so the side of a lift that faces the light is bright and the far side is in shade, which is what makes
// flat colour read as raised ground. Nothing here reads T or SEED: the look is a function of U and PLAY alone.
import { defineShape } from '../core/define.ts';

/** A lifted ring of ground. radius and width are fractions of the quad's half-size. */
export const ridge = defineShape({
  name: 'ridge',
  about:
    'A ring of raised earth: c0 its body, c1 the lit slope, c2 the shaded slope and the shadow it throws. relief is how ' +
    'steep it looks (0 flat colour), rough how ragged its line is.',
  params: { radius: 0.7, width: 0.12, relief: 1, rough: 0.3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(r, 1e-4);
  // A ragged line: the radius wanders with the direction, smooth all the way round (no seam).
  float wob = vnoise(n * 2.3 + vec2(PLAY * 17.0 + p_phase * 5.0, p_phase * 3.0)) - 0.5;
  float rr = r + wob * p_rough * 0.14;
  float hw = max(p_width * 0.5, 1e-4);
  float x = clamp((rr - p_radius) / hw, -1.0, 1.0);
  float d = abs(rr - p_radius) - hw;
  // The slope of a rounded ridge: -1 on the inner foot, 0 on the crest, +1 on the outer foot. Lit where it faces the light.
  float lit = dot(n, vec2(-0.55, 0.83));
  float s = clamp(lit * x * 2.0 * p_relief, -1.0, 1.0);
  vec3 body = s > 0.0 ? mix(c0, c1, s) : mix(c0, c2, -s);
  // A bright line along the crest.
  body = mix(body, c1, 0.55 * pow(abs(1.0 - abs(x)), 2.0) * clamp(p_relief, 0.0, 1.0));
  // The ink outline is a fixed share of the quad; scaled like the ring's, it stays a sliver of a thin band.
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  float a = fill(d);
  // A soft shadow thrown just outside, on the side away from the light (soft themes only).
  float shadow = EDGE * 0.4 * clamp(0.5 - lit * 0.5, 0.0, 1.0) * halo(max(d, 0.0), hw * 1.3 + 0.02);
  vec3 rgb = a >= shadow ? inked(body, inkD) : c2;
  return vec4(rgb, max(a, shadow));
}`,
});

/** A swelling disc of ground. radius is a fraction of the quad's half-size. */
export const dome = defineShape({
  name: 'dome',
  about:
    'A low dome of earth seen from above: c0 its body, c1 the lit side, c2 the shaded side. relief is how steep it looks.',
  params: { radius: 0.8, relief: 1, rough: 0.3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(r, 1e-4);
  float wob = vnoise(n * 2.0 + vec2(PLAY * 11.0 + p_phase * 5.0, p_phase * 3.0)) - 0.5;
  float rr = r + wob * p_rough * 0.12;
  float d = rr - p_radius;
  // A dome slopes outward everywhere, steeper toward its rim.
  float slope = clamp(rr / max(p_radius, 1e-4), 0.0, 1.0);
  float lit = dot(n, vec2(-0.55, 0.83));
  float s = clamp(lit * slope * slope * 1.5 * p_relief, -1.0, 1.0);
  vec3 body = s > 0.0 ? mix(c0, c1, s) : mix(c0, c2, -s);
  float a = fill(d);
  return vec4(inked(body, d), a);
}`,
});
