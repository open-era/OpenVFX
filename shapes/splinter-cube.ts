import { defineShape } from '../core/define.ts';

// Flat (2D) view of one ice block, drawn as the projection of the solid cube mesh: an oblique block
// with a lit top cap, a faceted front face, a shaded right wall, frosted bevels and growing cracks.
export const splinterCube = defineShape({
  name: 'splinter-cube',
  about: 'An oblique ice block: bright top cap, faceted front face, shaded side wall, frosted bevels and cracks that grow across it. c0 primary, c1 secondary, c2 accent.',
  params: { crack: 0, frost: 0.55 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float cubeD(vec2 uv, out float face) {
  // Front face: x -0.62..0.38, y -0.68..0.32. Top cap is its top edge shifted by (0.24, 0.28);
  // the right wall is the right edge swept along the same shift.
  vec2 fd = abs(uv - vec2(-0.12, -0.18)) - vec2(0.5, 0.5);
  float f = max(fd.x, fd.y);
  vec2 n1 = vec2(0.7593, -0.6508);
  float top = max(max(0.32 - uv.y, uv.y - 0.60),
    max(-dot(uv - vec2(-0.62, 0.32), n1), dot(uv - vec2(0.38, 0.32), n1)));
  vec2 n3 = vec2(-0.7593, 0.6508);
  float side = max(max(0.38 - uv.x, uv.x - 0.62),
    max(-dot(uv - vec2(0.38, -0.68), n3), dot(uv - vec2(0.38, 0.32), n3)));
  float d = min(f, min(top, side));
  face = f <= top && f <= side ? 0.0 : (top <= side ? 1.0 : 2.0);
  return d;
}
vec4 shape(vec2 uv) {
  float face;
  float d = cubeD(uv, face);
  float cov = fillw(d, 0.55);
  // Face tones: a lit top, a faceted front and a shaded wall.
  float grain = vnoise(uv * 4.6 + vec2(3.1, 1.7) * PLAY);
  float facet = smoothstep(0.46, 0.54, fract((uv.x + 0.62) * 1.6 + (uv.y + 0.68) * 1.15 + 0.35 * grain + 0.2 * PLAY));
  vec3 topC = mix(c2, c0, 0.38 + 0.24 * smoothstep(0.32, 0.60, uv.y));
  vec3 frontC = mix(c1, c0, 0.36 + 0.22 * facet);
  vec3 sideC = mix(c1, c0, 0.10 + 0.08 * grain);
  vec3 fc = face < 0.5 ? frontC : (face < 1.5 ? topC : sideC);
  // Frost veins inside the ice.
  float vein = abs(fract(uv.x * 2.7 + uv.y * 1.9 + 0.7 * grain + PLAY) - 0.5);
  float veins = (1.0 - smoothstep(0.0, 0.07, vein)) * p_frost;
  fc = mix(fc, mix(c0, c2, 0.55), 0.3 * veins * step(-0.05, d));
  // Frosted bevels along the silhouette and the inner creases between faces.
  float rim = 1.0 - smoothstep(0.0, 0.045, -d);
  vec2 ft = vec2(0.38, 0.32);
  float crease = min(min(segD(uv, vec2(-0.62, 0.32), ft), segD(uv, ft, vec2(0.38, -0.68))), segD(uv, ft, vec2(0.62, 0.60)));
  rim = max(rim, 1.0 - smoothstep(0.0, 0.03, crease));
  fc = mix(fc, mix(c0, c2, 0.5), 0.6 * rim);
  // Fracture lines spread from the front face centre as the break arrives.
  vec2 m = vec2(-0.12, -0.18);
  float k1d = min(segD(uv, m, vec2(-0.28, 0.02)), min(segD(uv, vec2(-0.28, 0.02), vec2(-0.22, 0.18)), segD(uv, vec2(-0.22, 0.18), vec2(-0.34, 0.32))));
  float k2d = min(segD(uv, m, vec2(0.06, -0.34)), min(segD(uv, vec2(0.06, -0.34), vec2(0.0, -0.5)), segD(uv, vec2(0.0, -0.5), vec2(0.1, -0.68))));
  float k3d = min(segD(uv, m, vec2(0.14, -0.06)), min(segD(uv, vec2(0.14, -0.06), vec2(0.38, -0.1)), segD(uv, vec2(0.14, -0.06), vec2(0.26, 0.14))));
  float k1 = smoothstep(0.05, 0.2, p_crack) * (1.0 - smoothstep(0.012, 0.032, k1d));
  float k2 = smoothstep(0.3, 0.5, p_crack) * (1.0 - smoothstep(0.012, 0.032, k2d));
  float k3 = smoothstep(0.55, 0.78, p_crack) * (1.0 - smoothstep(0.01, 0.028, k3d));
  float crack = max(k1, max(k2, k3)) * step(d, 0.002);
  vec3 crackC = mix(c2, c0, 0.55 + 0.35 * p_crack);
  fc = mix(fc, crackC, clamp(crack * 1.15, 0.0, 1.0));
  return vec4(inked(fc, d), cov);
}`,
});
