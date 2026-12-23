// Grappling hook arrowhead with two swept barbs and a tapered four-point specular glint.
// Pointed along +x; stays well inside the quad border so halos never clip.
import { defineShape } from '../core/define.ts';

export const grappleHook = defineShape({
  name: 'grapple-hook',
  about: 'A sharp grappling claw head with swept barbs and a tapered four-point tip glint, pointing along +x.',
  params: {
    /** How wide the swept barbs open, 0.5..1.2 (clamps tighter when latched). */
    open: 1,
    /** Strength of the four-point glint at the hook tip, 0..1.2. */
    glint: 0.9,
    /** Halo strength on soft themes, 0..1. */
    bloom: 0.85,
  },
  glsl: `float hookSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, abs(uv.y));
  float spread = clamp(p_open, 0.45, 1.25);

  // Central tapered shaft and spearhead along +x, kept comfortably inside +-0.62 for clean halo headroom.
  float tShaft = clamp((p.x + 0.36) / 0.94, 0.0, 1.0);
  float rShaft = mix(0.092, 0.032, tShaft);
  float dShaft = hookSeg(p, vec2(-0.36, 0.0), vec2(0.58, 0.0)) - rShaft;

  // Swept grappling barbs and hooked tips, symmetric across y.
  vec2 shoulder = vec2(0.32, 0.06);
  vec2 elbow = vec2(-0.16, 0.44 * spread);
  vec2 barbTip = vec2(-0.35, 0.30 * spread);
  float dArm = hookSeg(p, shoulder, elbow) - 0.082;
  float dClaw = hookSeg(p, elbow, barbTip) - 0.062;
  float dBody = min(dShaft, min(dArm, dClaw));

  // Tapered four-point diamond star glint at the arrowhead tip (narrow needles tapering to sharp points).
  vec2 g = uv - vec2(0.36, 0.0);
  float gs = max(p_glint, 0.0);
  float dRayH = abs(g.x) * 0.46 + abs(g.y) * 2.5 - 0.16 * gs;
  float dRayV = abs(g.y) * 0.46 + abs(g.x) * 2.5 - 0.16 * gs;
  float dGlint = min(dRayH, dRayV);

  float bodyFill = fill(dBody);
  float glintFill = gs > 0.02 ? fillw(dGlint, 0.22) : 0.0;

  // Generous outer fade inside the quad border so glow never clips on a straight edge.
  float quadMask = (1.0 - smoothstep(0.72, 0.94, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * p_bloom * max(0.52 * halo(max(dBody, 0.0), 0.14), 0.65 * gs * halo(max(dGlint, 0.0), 0.12));

  // Colour: c0 (accent) on the barbs, c2 (primary) along the shaft, c1 (core) at the hot tip and star glint.
  float tipMix = smoothstep(0.04, 0.54, uv.x);
  vec3 metal = mix(c0, c2, smoothstep(0.05, 0.24, dArm - dShaft + 0.12));
  metal = mix(metal, c1, 0.52 * tipMix);
  vec3 bodyCol = inked(metal, dBody);
  vec3 col = mix(bodyCol, c1, clamp(glintFill * 0.92, 0.0, 1.0));
  col = mix(mix(c2, c1, 0.45), col, clamp(max(bodyFill, glintFill), 0.0, 1.0));

  float a = clamp(max(max(bodyFill, glintFill), glowA), 0.0, 1.0) * quadMask;
  return vec4(col, a);
}`,
});
