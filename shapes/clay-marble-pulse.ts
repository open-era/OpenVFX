// Shapes for earth.clay-marble-pulse: a shaded clay marble with glowing amber fissures, its pulsing aura, the pool
// of amber light on the ground and the expanding ripples each pulse sends out across the floor.
import { defineShape } from '../core/define.ts';

/**
 * A lit clay marble seen as a sphere on its resting spot. `c0` is the lit clay, `c1` its shaded side and `c2` the
 * amber heat in the fissures and the warm bounce around the rim; `heat` widens and brightens the fissures.
 */
export const clayMarble = defineShape({
  name: 'clay-marble',
  about: 'A shaded clay marble: mottled clay in c0 and c1, with fissures and inner heat in c2 that widen and brighten as heat rises.',
  params: { radius: 0.78, heat: 0.6, fissures: 1, sheen: 0.55, grit: 0.7, warm: 0.65, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.12);
  vec2 q = uv / R;
  float rr = length(q);
  float edge = (rr - 1.0) * R;
  float soft = step(0.2, EDGE);
  float nz = sqrt(max(1.0 - rr * rr, 0.0));
  vec3 n = vec3(q.x, q.y, nz);
  vec3 L = normalize(vec3(-0.46, 0.60, 0.66));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);

  // Mottled earthen clay: c1 on the shaded side, c0 where the key light falls.
  float mott = fbm(uv * (1.6 + 2.4 * p_grit) + vec2(p_phase * 1.7, p_phase * 0.9));
  float lit = smoothstep(0.16, 0.98, diff);
  vec3 clay = mix(c1, c0, 0.06 + 0.94 * lit);
  clay *= clamp(0.88 + (mott - 0.5) * 0.85 * p_grit, 0.35, 1.40);
  // Soft themes get a deeper clay body so the bright fissures read against it.
  clay *= mix(1.0, 0.80, soft);

  // Warm light wrapping up from the glowing cracks and the floor.
  float wrap = smoothstep(0.15, 1.0, 1.0 - nz) * (0.35 + 0.65 * diff);
  clay += c2 * (p_warm * (0.06 + 0.24 * heat) * wrap);

  // Soft sheen on the upper left.
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float spec = pow(clamp(dot(n, H), 0.0, 1.0), 26.0) * p_sheen;
  clay = mix(clay, c2, spec * 0.32);

  // Two contour networks of noise read as fissures of cracked clay.
  float f1 = fbm(q * 1.35 + vec2(p_phase, 3.1));
  float f2 = fbm(q * 2.20 + vec2(7.7, p_phase * 0.6));
  float w = (0.038 + 0.038 * heat) * p_fissures;
  float veinA = smoothstep(w, 0.0, abs(f1 - 0.50));
  float veinB = 0.80 * smoothstep(w * 0.80, 0.0, abs(f2 - 0.46));
  float vein = max(veinA, veinB);
  float spill = max(smoothstep(w * 3.2, 0.0, abs(f1 - 0.50)), 0.75 * smoothstep(w * 2.8, 0.0, abs(f2 - 0.46)));
  if (soft < 0.5) {
    // Flat themes: crisp solid veins with a dark baked rim so they read as glowing cracks in the clay.
    vein = step(0.34, vein);
    clay *= 1.0 - 0.30 * step(0.10, spill);
  } else {
    // Soft themes: a warm bleed of light round each fissure.
    clay *= 1.0 - 0.34 * spill;
    clay += c2 * (spill * 0.12 * heat);
  }
  vec3 veinCol = mix(c2, c0, 0.10 * heat);
  clay = mix(clay, veinCol, clamp(vein * (0.45 + 0.55 * heat), 0.0, 1.0));
  if (soft < 0.5) clay = mix(clay, c2, clamp(vein * (0.35 + 0.65 * heat), 0.0, 1.0));

  float cov = fill(edge);
  vec3 col = clamp(inked(clamp(clay, 0.0, 1.0), edge), 0.0, 1.0);
  return vec4(col, cov);
}`,
});

/**
 * The soft pulsing aura around the marble. `c0` is the outer amber light, `c1` the hot heart; flat themes draw a
 * solid two-band disc with an ink rim.
 */
export const amberHalo = defineShape({
  name: 'amber-halo',
  about: 'A round glow aura: c0 outer amber fading to the hot centre c1; flat themes draw a solid banded disc.',
  params: { radius: 0.94, power: 1.8, strength: 0.8, hot: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float rad = max(p_radius, 0.05);
  float x = clamp(1.0 - r / rad, 0.0, 1.0);
  float fall = pow(x, max(p_power, 0.2));
  vec3 sc = mix(c0, c1, smoothstep(0.22, 1.0, fall) * (0.40 + 0.60 * p_hot));
  float sa = fall * p_strength * (0.55 + 0.45 * p_hot);
  // Flat themes: a solid ring aura around the marble with an ink rim, brighter on its inner edge.
  float bandR = rad * 0.72;
  float bandW = rad * 0.26;
  float d = abs(r - bandR) - bandW * 0.5;
  float t = clamp((r - (bandR - bandW * 0.5)) / max(bandW, 1e-3), 0.0, 1.0);
  vec3 fc = mix(c1, c0, t);
  fc *= 0.70 + 0.30 * p_strength;
  float inkD = d * max(1.0, 0.12 / max(bandW * 0.5, 1e-4));
  float fa = fill(d);
  return soft > 0.5 ? vec4(sc, sa) : vec4(inked(clamp(fc, 0.0, 1.0), inkD), fa);
}`,
});

/**
 * The pool of amber light on the ground. `c0` is the warm gold body, `c1` the outer reach, `c2` the hot heart; flat
 * themes draw a solid banded disc with an ink rim.
 */
export const amberPool = defineShape({
  name: 'amber-pool',
  about: 'A pool of ground light: c0 gold fading to outer c1 with a hot c2 centre; flat themes draw a solid banded disc.',
  params: { radius: 0.94, power: 1.7, strength: 0.85, hot: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float rad = max(p_radius, 0.05);
  float x = clamp(1.0 - r / rad, 0.0, 1.0);
  float fall = pow(x, max(p_power, 0.2));
  vec3 sc = mix(c1, c0, smoothstep(0.0, 0.30, fall));
  sc = mix(sc, c2, smoothstep(0.48, 0.96, fall) * (0.45 + 0.40 * p_hot));
  float sa = fall * p_strength;
  // Flat themes: solid disc, outer band c1, middle c0, hot centre c2, inked rim.
  float d = r - rad * 0.88;
  float band = 1.0 - r / max(rad * 0.88, 1e-3);
  vec3 fc = mix(c1, c0, step(0.26, band));
  fc = mix(fc, c2, step(0.66, band) * (0.55 + 0.35 * p_hot));
  fc *= 0.68 + 0.32 * p_strength;
  return soft > 0.5 ? vec4(sc, sa) : vec4(inked(fc, d), fill(d));
}`,
});

/**
 * An expanding ripple of amber light on the ground. `c0` is the bright leading edge, `c1` the trailing edge, `c2` the
 * hot core stripe on the leading side; flat themes draw a solid inked band.
 */
export const amberRipple = defineShape({
  name: 'amber-ripple',
  about: 'An expanding ground ring of light: c0 bright leading edge, c1 trailing edge, c2 hot core stripe; flat themes draw a solid inked band.',
  params: { radius: 0.5, width: 0.14, bloom: 1, hot: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float w = max(p_width * 0.5, 1e-4);
  float sd = r - p_radius;
  float vis = smoothstep(0.0, 0.018, p_width);
  if (soft > 0.5) {
    float band = abs(sd) - w;
    float a = max(fill(band), EDGE * 0.55 * p_bloom * halo(max(band, 0.0), w * 1.5 + 0.03)) * vis;
    float t = clamp(sd / w * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(c1, c0, t);
    col = mix(col, c2, p_hot * t * 0.7);
    return vec4(col, a);
  }
  // Flat themes: a solid band, inked on both edges, that vanishes once thinner than a pixel.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float a = stroke(sd, max(w, 0.75 * PIXEL)) * step(0.75 * px, w) * vis;
  float inkD = (abs(sd) - w) * max(1.0, 0.12 / max(w, 1e-4));
  vec3 col = mix(c1, c0, step(0.0, sd));
  col = mix(col, c2, p_hot * step(0.0, sd) * 0.7);
  col *= 0.70 + 0.30 * p_hot;
  return vec4(inked(clamp(col, 0.0, 1.0), inkD), a);
}`,
});
