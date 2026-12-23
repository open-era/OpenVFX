// Shapes for cosmic.wormhole-nose-stretch: the caught spaceship hull and the spinning wormhole throat.
import { defineShape } from '../core/index.ts';

/** A sleek spaceship fuselage pointing along +x: a pointed nose, a canopy and swept tail fins. */
export const spaceshipHull = defineShape({
  name: 'spaceship-hull',
  about: 'A spaceship hull pointing along +x with a pointed nose, canopy and swept tail fins; c0 fuselage, c1 belly shade, c2 nose, canopy and fin trim.',
  params: { fin: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float ay = abs(uv.y);
  // Long tapered fuselage with a pointed nose.
  float nx = clamp((uv.x + 0.64) / 1.40, 0.0, 1.0);
  float rad = 0.175 * (1.0 - pow(nx, 2.4) * 0.96);
  float dBody = max(max(-0.64 - uv.x, uv.x - 0.76), ay - rad);
  // Swept tail fins that widen toward the back of the hull.
  float ft = clamp((-0.20 - uv.x) / 0.42, 0.0, 1.0);
  float finH = mix(0.10, p_fin, pow(ft, 1.1));
  float dFin = max(max(-0.62 - uv.x, uv.x + 0.20), ay - finH);
  float d = min(dBody, dFin);
  float belly = (1.0 - smoothstep(-0.14, -0.01, uv.y)) * smoothstep(-0.56, -0.34, uv.x);
  float canopy = 1.0 - smoothstep(0.0, 0.085, length((uv - vec2(0.16, 0.10)) * vec2(1.0, 2.0)));
  float nose = smoothstep(0.44, 0.70, uv.x);
  float nozzle = (1.0 - smoothstep(-0.64, -0.58, uv.x)) * (1.0 - smoothstep(0.07, 0.13, ay));
  vec3 col = mix(c0, c1, max(belly * 0.9, nozzle * 0.8));
  col = mix(col, c2, max(nose, canopy * 0.95));
  float a = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.11));
  return vec4(inked(col, d), a);
}`,
});

/** A spinning wormhole throat: spiral arms winding into a hot core inside a bright rim. */
export const wormholeMouth = defineShape({
  name: 'wormhole-mouth',
  about: 'A spinning wormhole throat with spiral arms winding into a hot core and a bright rim; c0 arms, c1 deep gaps, c2 hot core and rim.',
  params: { radius: 0.8, arms: 3, twist: 3.2, turn: 0, core: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float rr = max(r, 1e-4);
  float outer = max(p_radius, 1e-3);
  float arms = max(p_arms, 1.0);
  // Logarithmic spiral coordinate: arms wound tightly as they fall toward the throat.
  float swirl = arms * ang + p_turn + p_twist * log(rr + 0.15);
  float armWave = 0.5 + 0.5 * cos(swirl);
  float armMask = smoothstep(0.18, 0.82, armWave);
  // Pinwheel silhouette: arms reach the rim while the gaps between them recede inward.
  float edgeR = outer * (0.66 + 0.34 * smoothstep(0.10, 0.92, armMask));
  float d = r - edgeR;
  float coreMask = 1.0 - smoothstep(p_core * 0.30, max(p_core, 1e-3), r);
  float radial = r / outer;
  float rimBand = smoothstep(0.52, 0.72, radial) * (1.0 - smoothstep(0.84, 0.97, radial));
  float crest = smoothstep(0.80, 0.98, armWave);
  vec3 col = mix(c1, c0, smoothstep(0.22, 0.78, armWave));
  col = mix(col, c2, crest * 0.85);
  col = mix(col, c2, max(coreMask, 0.6 * rimBand * (0.25 + 0.75 * armMask)));
  col = mix(col, c1, (1.0 - armMask) * smoothstep(0.20, 0.85, radial) * 0.55);
  float a = max(fillw(d, 0.34), EDGE * 0.75 * halo(max(d, 0.0), 0.1) * (0.25 + 0.75 * armMask));
  return vec4(inked(col, d), a);
}`,
});
