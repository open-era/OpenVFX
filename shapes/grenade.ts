// Tumbling grenade / bomb body shape: round canister with top collar, short fuse stem, and a blinking beacon light.
import { defineShape } from '../core/define.ts';

/**
 * A small round bomb / grenade silhouette drawn with a shaded round body, top collar, curved fuse stem so tumbling
 * rotation is clearly visible in mid-air, and a warning beacon (`blink`) that pulses bright hot `c1` before blast.
 */
export const grenadeBody = defineShape({
  name: 'grenade-body',
  about: 'A round grenade or bomb body of c0/c2 with a top collar, fuse stem and a blinking c1 beacon light.',
  params: {
    /** Radius of the round body as a share of the quad half-size. */
    radius: 0.56,
    /** Warning light blink intensity (0..1): pulses bright c1 on the body before detonation. */
    blink: 0,
    /** Soft outer glow strength on glowing themes (0..1). */
    bloom: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = max(p_radius, 0.12);
  // Shift body slightly down so the collar and fuse stem fit cleanly inside -1..1.
  vec2 bodyP = uv - vec2(0.0, -0.08);
  float dBody = length(bodyP) - r;

  // Top collar / neck cap sitting on the upper rim of the sphere.
  vec2 capP = uv - vec2(0.0, -0.08 + r * 0.96);
  vec2 capQ = abs(capP) - vec2(r * 0.34, r * 0.16);
  float dCap = length(max(capQ, 0.0)) + min(max(capQ.x, capQ.y), 0.0);

  // Short curved fuse stem sticking up and slightly right from the collar so tumble rotation reads immediately.
  vec2 f0 = vec2(0.0, -0.08 + r * 1.08);
  vec2 f1 = vec2(r * 0.36, -0.08 + r * 1.48);
  vec2 pa = uv - f0;
  vec2 ba = f1 - f0;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  float dFuse = length(pa - ba * h) - max(r * 0.09, PIXEL * 0.65);

  float dShell = min(dBody, dCap);
  float dAll = min(dShell, dFuse);

  float coverBody = fill(dShell);
  float coverFuse = fillw(dFuse, r * 0.25);
  float solidCover = max(coverBody, coverFuse);

  // Subtle rim glow and bright warning blink beacon halo on glowing themes.
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float blink = clamp(p_blink, 0.0, 1.0);
  float baseGlow = EDGE * 0.45 * p_bloom * halo(max(dShell, 0.0), 0.24) * edgeFade;
  float blinkGlow = EDGE * 0.85 * blink * halo(length(bodyP), r * 1.45) * edgeFade;
  float cover = max(solidCover, max(baseGlow, blinkGlow));

  // Spherical 3D shading: bright specular dot upper-left, rich c0 midtone, deeper c2 underside, plus equatorial band.
  vec2 n = bodyP / max(r, 1e-4);
  float shade = clamp(0.55 - 0.38 * n.y - 0.22 * n.x, 0.0, 1.0);
  float spec = (1.0 - smoothstep(0.08, 0.45, length(n - vec2(-0.34, 0.34))));
  float band = (1.0 - smoothstep(0.04, 0.14, abs(n.y + 0.05)));
  vec3 shellRgb = mix(c0, c2, shade * 0.65);
  shellRgb = mix(shellRgb, c2 * 0.8, band * 0.32);
  shellRgb = mix(shellRgb, c1, spec * 0.45);

  // Warning beacon dot right in the middle of the body, flaring hot c1 on each blink.
  float dDot = length(bodyP - vec2(0.0, r * 0.1)) - r * (0.22 + 0.16 * blink);
  float dotMask = fillw(dDot, r * 0.35);
  shellRgb = mix(shellRgb, c1, clamp(dotMask * (0.35 + 0.65 * blink) + blink * 0.55, 0.0, 1.0));

  vec3 inkedShell = inked(shellRgb, dShell);
  vec3 fuseRgb = mix(c2, c1, h * 0.85);
  vec3 solidRgb = mix(fuseRgb, inkedShell, clamp(coverBody / max(solidCover, 1e-4), 0.0, 1.0));
  vec3 glowRgb = mix(c0, c1, clamp(blink * 0.85 + 0.15, 0.0, 1.0));
  vec3 outRgb = mix(glowRgb, solidRgb, clamp(solidCover / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
