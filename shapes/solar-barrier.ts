import { defineShape } from '../core/define.ts';

/**
 * An upright reflective barrier panel: a half-dome bulging to the right, bowing under a stream of solar wind.
 * p_bow: depth of the bow under pressure; p_wrinkle: reflection bands across the face; p_travel: shimmer speed;
 * p_phase: per-play phase offset; p_solid: 1 for flat themes (opaque body), 0 for translucent soft themes.
 */
export const solarBarrier = defineShape({
  name: 'solar-barrier',
  about: 'A right-bulging reflective barrier shell that bows under solar pressure, with sliding reflection bands, pressure rings and a bright curved rim.',
  params: { bow: 0.7, wrinkle: 4, travel: 1.2, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Quad half-size is 1.6 x the barrier radius; p = (x/R, (y - R)/R). Panel is a half disc centred at (-0.5, 0).
  vec2 p = uv * 1.6;
  float hump = exp(-p.y * p.y * 2.2);
  float phase = U * 6.2831853 * p_travel + p_phase * 6.2831853;
  float wave = sin(p.y * p_wrinkle * 1.7 - phase);
  float bulge = p_bow * (0.42 + 0.58 * hump * (0.72 + 0.28 * wave));
  float rimWave = 0.06 * p_bow * sin(p.y * p_wrinkle * 2.4 - phase * 1.4);
  vec2 q = vec2((p.x + 0.5) / (1.0 + 0.5 * bulge + rimWave), p.y);
  float r = length(q);
  float dEdge = r - 1.0;
  float dBack = -0.5 - p.x;
  float d = max(dEdge, dBack);
  float body = fill(d);
  // Face shading: deep near the back edge, lit toward the windward bulge.
  float lit = smoothstep(-0.85, 0.65, q.x + 0.25 * bulge);
  vec3 col = mix(c1, c0, lit);
  // Curved reflection bands that follow the shell.
  float bandC = (q.x * p_wrinkle + 0.55 * q.y * q.y + 1.2 * bulge) * 6.2831853 - phase * 1.3;
  float band = pow(0.5 + 0.5 * cos(bandC), 4.0);
  col = mix(col, c2, band * 0.82);
  // A slow diagonal specular sheen that sweeps across the mirror face.
  float glint = pow(0.5 + 0.5 * cos((q.x * 0.55 + q.y * 0.8) * 6.2831853 - phase * 0.9), 8.0);
  col = mix(col, c2, glint * 0.55);
  // Pressure rings spreading from the windward contact patch.
  float cr = length(q * vec2(1.0, 1.06) - vec2(0.86, 0.0));
  float ring = pow(0.5 + 0.5 * sin(cr * p_wrinkle * 2.4 - phase * 1.8), 4.0) * exp(-cr * 1.2);
  col = mix(col, c2, ring * 0.55);
  // Hot windward contact patch at the apex of the bow.
  float hit = 1.0 - smoothstep(0.0, 0.32, length((q - vec2(0.9, 0.0)) * vec2(1.0, 1.2)));
  col = mix(col, c2, hit * 0.8);
  // Bright rim along the curved edge.
  float rimD = abs(dEdge + 0.05) - 0.03;
  float rim = stroke(rimD, 0.026);
  col = mix(col, c2, rim * 0.9);
  float bodyA = mix(0.24, 1.0, p_solid);
  float a = max(body * bodyA, rim * body) + EDGE * 0.35 * halo(max(d, 0.0), 0.07);
  vec3 rgb = inked(mix(c2, col, smoothstep(0.0, 0.3, body)), d);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
