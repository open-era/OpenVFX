// A faint tilted elliptical orbit ring tracing the path of circling stun stars above a character's head.
// Uses 3-step Newton projection for uniform band thickness around the entire ellipse (no pole pinching).
// Uses c0 (gold/front arc), c1 (secondary/back arc shading) and c2 (accent/travelling highlight glint).
import { defineShape } from '../core/define.ts';

export const stunOrbit = defineShape({
  name: 'stun-orbit',
  about:
    'A tilted elliptical path ring shading from c0 in front to c1 behind, with a travelling c2 glint. Uniform thickness at every tilt.',
  params: {
    /** Horizontal semi-axis in uv units (keep <= 0.78 so glow never clips the quad). */
    rx: 0.74,
    /** Perspective tilt ratio ry / rx (0.18..0.62). */
    tilt: 0.36,
    /** Ring line half-width in uv units. */
    width: 0.028,
    /** Whole turns the subtle highlight glint makes per period (0 holds steady). */
    turns: 1,
    /** Constant phase offset in turns (0..1) so the highlight lines up with the stars. */
    phase: 0,
    /** Opacity multiplier 0..1 on soft themes (flat themes draw solid to avoid grey ghosts or checkerboards). */
    strength: 0.62,
  },
  glsl: `// Exact Euclidean distance to ellipse (a, b) via 3 Newton steps in quadrant I (uniform line width everywhere).
float stunEllipseDist(vec2 p, float a, float b) {
  vec2 q = abs(p);
  float t = atan(q.y * a, q.x * b);
  for (int i = 0; i < 3; i++) {
    float cs = cos(t);
    float sn = sin(t);
    vec2 e = vec2(a * cs, b * sn);
    vec2 d = e - q;
    vec2 et = vec2(-a * sn, b * cs);
    vec2 ett = vec2(-a * cs, -b * sn);
    float f = dot(d, et);
    float df = dot(et, et) + dot(d, ett);
    float denom = max(abs(df), 1e-4) * (df < 0.0 ? -1.0 : 1.0);
    t = clamp(t - f / denom, 0.0, 1.5707963);
  }
  vec2 e = vec2(a * cos(t), b * sin(t));
  return length(q - e);
}

vec4 shape(vec2 uv) {
  float a = max(p_rx, 0.05);
  float b = max(a * clamp(p_tilt, 0.12, 0.9), 0.04);
  float dist = stunEllipseDist(uv, a, b);

  // Ensure crisp, unbroken ring thickness in pixel and toon themes without heavy ink turning it black.
  float w = max(p_width, PIXEL * 0.85);
  float dBand = dist - w;
  float lineA = fillw(dBand, 0.14);
  float glowA = EDGE * 0.45 * halo(max(dBand, 0.0), w * 2.8 + 0.03);

  // Front of the tilted orbit (uv.y < 0) reads warmer/closer in c0; back arc deepens cleanly into c1.
  float ang = atan(uv.y / max(b, 0.01), uv.x / max(a, 0.01));
  float front = (1.0 - smoothstep(-0.75, 0.65, sin(ang)));

  // Highlight wave travelling round the ring in lockstep with the stars (whole turns -> seamless loop).
  float rot = 6.2831853 * (p_turns * U + p_phase);
  float wave = 0.5 + 0.5 * cos(ang - rot);
  float glint = pow(wave, 2.5) * 0.65;

  vec3 baseCol = mix(c1, c0, 0.3 + 0.7 * front);
  vec3 col = mix(baseCol, c2, clamp(glint, 0.0, 1.0));

  // Flat themes (toon & pixel, EDGE <= 0.2) draw solid alpha = 1 so there are zero translucent ghosts or checkerboards;
  // soft themes (neon) draw delicately translucent with a soft glow.
  float isSoft = smoothstep(0.15, 0.45, EDGE);
  float bandOpacity = mix(1.0, p_strength * (0.68 + 0.32 * front), isSoft);
  float alpha = max(lineA * bandOpacity, glowA * p_strength * (0.55 + 0.45 * front));
  alpha *= 1.0 - smoothstep(0.9, 0.99, length(uv));
  return vec4(col, alpha);
}`,
});
