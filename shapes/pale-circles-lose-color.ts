import { defineShape } from '../core/index.ts';

export const paleCircle = defineShape({
  name: 'pale-circle',
  about: 'A pale painted circle with concentric pigment bands that drain away to a pale ring.',
  params: { radius: 0.82, drain: 0, rim: 0.08, bands: 3, wobble: 0.55, pale: 0.22, mode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.1);
  float t = clamp(p_drain, 0.0, 1.0);
  float seed = PLAY * 17.3;
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  // A slightly hand-painted outline shared by both layers so they line up exactly.
  float wob = p_wobble * (0.030 * sin(ang * 3.0 + seed) + 0.019 * sin(ang * 5.0 - seed * 1.7) + 0.010 * sin(ang * 2.0 + seed * 0.6));
  float Rc = R * (1.0 + wob);
  float dEdge = r - Rc;
  float n1 = vnoise(uv * 3.1 + vec2(seed, 2.7));
  float n2 = vnoise(uv * 6.9 - vec2(5.3, seed * 0.7));
  float n3 = vnoise(uv * 14.0 + vec2(seed * 1.3, 1.9));
  float rimW = clamp(p_rim, 0.02, 0.2);

  if (p_mode < 0.5) {
    // The pale circle: a pale body that bleaches paler as color drains, a ring line and a rim that loses its tint.
    float tint = 1.0 - 0.5 * t;
    vec3 pale = mix(c0, c1, 0.52 + 0.12 * (n2 - 0.5));
    pale = mix(pale, c0, 0.22 * t);
    pale = mix(pale, c2, 0.16 * (0.25 + 0.75 * tint));
    pale = mix(pale, c0, 0.14 * smoothstep(0.45, 0.92, n1));
    vec3 rimCol = mix(mix(c0, c2, 0.52), c0, smoothstep(0.15, 0.85, t));
    float bodyA = fill(dEdge) * (EDGE < 0.2 ? 1.0 : 0.86);
    float dRim = abs(r - (Rc - rimW * 0.52)) - rimW * 0.44;
    float dRing = abs(r - Rc * 0.54) - rimW * 0.30;
    float dLine = max(min(dRim, dRing), dEdge);
    float lineA = fillw(dLine, 0.2);
    float a = max(bodyA, lineA);
    vec3 col = mix(pale, rimCol, lineA);
    return vec4(inked(col, dEdge), a);
  }

  // The pigment: concentric colored bands that recede from the rim toward the centre and bleach pale.
  float innerR = max(Rc - rimW, 0.05) * 0.96;
  float fn = p_wobble * (0.34 * (n1 - 0.5) + 0.22 * sin(ang * 4.0 - seed * 2.1) + 0.13 * sin(ang * 7.0 + seed));
  float fR = innerR * (1.0 - t) * (1.0 + 0.6 * fn * smoothstep(0.05, 0.35, t));
  fR = clamp(fR, 0.0, innerR);
  float dP = r - fR + 0.004;
  dP += p_wobble * 0.028 * (n2 - 0.5);
  float band = 0.5 + 0.5 * sin(r / max(Rc, 0.05) * p_bands * 3.6 + ang * 2.0 + n1 * 2.8 - n2 * 1.6 + seed);
  vec3 rich = mix(c0, c1, smoothstep(0.12, 0.88, band));
  rich = mix(rich, c1, 0.34 * smoothstep(0.50, 0.94, n2));
  rich = mix(rich, c0, 0.26 * smoothstep(0.52, 0.95, n3));
  vec3 pig = mix(rich, c2, clamp(p_pale + 0.52 * smoothstep(0.52, 1.0, t), 0.0, 1.0));
  float a = fill(dP);
  return vec4(inked(pig, dP), a);
}`,
});
