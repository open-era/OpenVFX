// Shapes for smoke.hot-water-bottle-steam: a classic ribbed rubber hot water bottle that fills
// with glowing warmth, a classic tilted stovetop kettle pouring into the neck, and a cozy subsurface lamp glow.
import { defineShape } from '../core/define.ts';

/** Classic ribbed rubber hot water bottle with flared funnel neck, rising fill level and subsurface lamp glow. */
export const rubberBottle = defineShape({
  name: 'rubber-bottle',
  about: 'A classic ribbed rubber hot water bottle with a flared funnel neck, rising warm fill and subsurface lamp glow.',
  params: { fill: 0.5, glowTint: 0.65, ribDepth: 0.52, pulse: 0.5 },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  // Leave generous margin inside uv -1..1 so the soft outer subsurface glow never clips the quad border.
  vec2 p = uv * 1.26;

  // Classic rounded rectangular rubber hot water bottle body.
  float dBody = sdRoundBox(p - vec2(0.0, -0.14), vec2(0.58, 0.62), 0.25);

  // Flared rubber funnel neck at the top of the bottle.
  float ny = clamp((p.y - 0.36) / 0.48, 0.0, 1.0);
  float neckHalfW = mix(0.18, 0.33, ny * ny);
  float dNeck = sdRoundBox(p - vec2(0.0, 0.58), vec2(neckHalfW, 0.24), 0.07);

  // Rolled lip collar at the very top of the funnel neck.
  float dLip = sdRoundBox(p - vec2(0.0, 0.80), vec2(0.37, 0.075), 0.055);

  // Small rubber hanging tab at the bottom base of the bottle.
  float dTab = sdRoundBox(p - vec2(0.0, -0.80), vec2(0.15, 0.075), 0.045);

  // Smooth rubber union between body, funnel neck, lip and hanging tab.
  float k1 = 0.12;
  float h1 = clamp(0.5 + 0.5 * (dNeck - dBody) / k1, 0.0, 1.0);
  float dMain = mix(dNeck, dBody, h1) - k1 * h1 * (1.0 - h1);
  float d = min(min(dMain, dLip), dTab) / 1.26;

  // Classic moulded rubber seam border and crisp horizontal ribs across the front face.
  float innerBox = sdRoundBox(p - vec2(0.0, -0.14), vec2(0.43, 0.47), 0.16);
  float ribMask = (1.0 - smoothstep(-0.05, 0.03, innerBox));
  float ribWave = 0.5 + 0.5 * sin(p.y * 26.0);
  float ribs = ribMask * smoothstep(0.28, 0.72, ribWave) * clamp(p_ribDepth, 0.0, 1.0);

  // Rising warm liquid fill inside the rubber bottle (bottom -0.68 up to shoulder +0.34).
  float fillY = mix(-0.68, 0.34, clamp(p_fill, 0.0, 1.0));
  float slosh = 0.022 * sin(p.x * 7.5 + T * 6.0);
  float belowFill = smoothstep(fillY + 0.065 + slosh, fillY - 0.065 + slosh, p.y);

  // Subsurface lamp glow shining through the filled rubber belly (brightest at centre, warm edge).
  float bellyDist = length((p - vec2(0.0, mix(-0.34, -0.1, clamp(p_fill, 0.0, 1.0)))) * vec2(1.08, 0.95));
  float subGlow = (1.0 - smoothstep(0.05, 0.68, bellyDist)) * belowFill;
  float tint = clamp(p_glowTint, 0.0, 1.0);

  // Unfilled rubber uses deeper c1 (secondary); filled rubber glows warmly through c0 (primary) toward c2 (accent).
  vec3 unfilledCol = mix(c1, c0, 0.24 + 0.22 * ribs);
  vec3 filledCol = mix(c0, c2, clamp(subGlow * (0.28 + 0.64 * tint) + ribs * 0.24 * tint, 0.0, 1.0));
  vec3 rgb = mix(unfilledCol, filledCol, belowFill);

  // Warm glowing meniscus highlight band riding right at the rising fill surface.
  float dMeniscus = abs(p.y - (fillY + slosh)) - 0.034;
  float meniscus = fillw(dMeniscus / 1.26, 0.22) * (1.0 - smoothstep(-0.12, -0.04, dBody)) * smoothstep(0.08, 0.2, p_fill);
  rgb = mix(rgb, c2, meniscus * (0.48 + 0.45 * tint));

  // Crisp glossy shoulder highlight along the left rubber curve & funnel lip collar.
  float dSheen = length((p - vec2(-0.32, 0.14)) * vec2(2.2, 0.88)) - 0.22;
  float sheen = fillw(dSheen / 1.26, 0.24) * (1.0 - smoothstep(-0.06, 0.0, dBody));
  rgb = mix(rgb, mix(c0, c2, 0.62), sheen * 0.45);

  float lipHi = fillw(sdRoundBox(p - vec2(0.0, 0.81), vec2(0.3, 0.034), 0.025) / 1.26, 0.24);
  rgb = mix(rgb, c2, lipHi * (0.48 + 0.36 * clamp(p_pulse, 0.0, 1.0)));

  // Soft outer subsurface rubber radiance in soft themes only (zero semi-transparent ghost in toon/pixel).
  float body = fill(d);
  float glowA = soft * (0.28 + 0.44 * tint * clamp(p_fill, 0.0, 1.0)) * halo(max(d, 0.0), 0.2);
  float a = max(body, glowA);
  vec3 outCol = body > 0.01 ? inked(rgb, d) : mix(c0, c2, 0.55);
  return vec4(outCol, a);
}`,
});

/** Classic stovetop kettle with flat base, domed body, lid knob, arched top handle, and curved pouring spout. */
export const kettleSpout = defineShape({
  name: 'kettle-spout',
  about: 'A classic domed stovetop kettle with a curved top handle, lid knob and S-curved pouring spout.',
  params: { tilt: 0.5, sheen: 0.75 },
  thin: '',
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);

  // Pivot around the kettle body centre on the right so tipping lowers the spout cleanly.
  vec2 piv = vec2(0.24, -0.04);
  float ang = (clamp(p_tilt, 0.0, 1.0) - 0.5) * 0.42;
  vec2 p = rot2(ang) * (uv - piv) + piv;

  // Classic domed stovetop kettle body (flat base, tapered dome shoulders).
  vec2 kb = p - vec2(0.24, -0.12);
  float dDome = length(kb * vec2(1.0, 1.18)) - 0.46;
  float dFlatBase = -kb.y - 0.30;
  float dKettle = max(dDome, dFlatBase);
  // Subtle rounded base trim plate.
  float dBaseTrim = sdBox(kb - vec2(0.0, -0.26), vec2(0.41, 0.07), 0.05);
  dKettle = min(dKettle, dBaseTrim);

  // Small domed kettle lid and rounded top knob.
  float dLid = sdBox(kb - vec2(0.0, 0.34), vec2(0.22, 0.065), 0.045);
  float dKnob = length(kb - vec2(0.0, 0.46)) - 0.075;

  // Classic arched kettle handle curving over the top-right of the body.
  vec2 hp = kb - vec2(0.12, 0.18);
  float dHandleRing = abs(length(hp * vec2(0.88, 0.92)) - 0.42) - 0.058;
  // Keep only the upper-right arch of the handle outside the body.
  float handleClip = max(dHandleRing, -hp.y - 0.16);
  handleClip = max(handleClip, -hp.x - 0.24);

  // S-curved pouring spout sweeping out from the lower-left belly up-left to the pouring lip.
  vec2 s0 = vec2(-0.12, -0.22);
  vec2 s1 = vec2(-0.46, -0.08);
  vec2 s2 = vec2(-0.76, -0.18);
  float dSp1 = sdSeg(p, s0, s1) - mix(0.15, 0.10, clamp((s0.x - p.x) / 0.34, 0.0, 1.0));
  float dSp2 = sdSeg(p, s1, s2) - mix(0.10, 0.065, clamp((s1.x - p.x) / 0.30, 0.0, 1.0));
  float dSpout = min(dSp1, dSp2);

  // Smooth union of spout and kettle body, then add lid, knob and arched handle.
  float k = 0.09;
  float h = clamp(0.5 + 0.5 * (dSpout - dKettle) / k, 0.0, 1.0);
  float dMain = mix(dSpout, dKettle, h) - k * h * (1.0 - h);
  float d = min(min(dMain, min(dLid, dKnob)), handleClip);

  // Enamel/metallic kettle shading: c0 secondary body, c1 primary warm belly glow, c2 accent specular sheen.
  float shade = smoothstep(-0.36, 0.36, kb.y - kb.x * 0.35);
  vec3 rgb = mix(c0, c1, clamp(0.24 + 0.56 * shade, 0.0, 1.0));

  // Slightly deeper tone on handle and knob for crisp kettle readability.
  float isHandle = fillw(min(handleClip, dKnob), 0.25);
  rgb = mix(rgb, mix(c0, c2, 0.25), isHandle * 0.45);

  // Glossy curved highlight across kettle shoulder and upper spout edge.
  float dGleam1 = length((kb - vec2(-0.12, 0.12)) * vec2(1.4, 2.2)) - 0.15;
  float dGleam2 = sdSeg(p, vec2(-0.22, -0.06), vec2(-0.68, -0.14)) - 0.036;
  float gleam = max(fillw(dGleam1, 0.22), fillw(dGleam2, 0.22)) * (1.0 - smoothstep(-0.04, 0.02, dMain));
  rgb = mix(rgb, c2, gleam * clamp(0.55 + 0.42 * p_sheen, 0.0, 1.0));

  // Crisp bright rim glint at the pouring spout tip.
  rgb = mix(rgb, c2, fillw(length(p - s2) - 0.065, 0.2) * 0.78);

  float body = fill(d);
  float glowA = soft * 0.26 * halo(max(d, 0.0), 0.16);
  float a = max(body, glowA);
  vec3 outCol = body > 0.01 ? inked(rgb, d) : mix(c1, c2, 0.5);
  return vec4(outCol, a);
}`,
});

/** Cozy subsurface lamp radiance glowing outward around the filled rubber bottle. */
export const bottleLampGlow = defineShape({
  name: 'bottle-lamp-glow',
  about: 'A soft warm lamp halo in soft themes and crisp stylized warmth arcs in flat themes.',
  params: { spread: 0.75, warmth: 0.7, arcW: 0.075 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  vec2 q = uv * vec2(1.06, 0.94);
  float r = length(q);

  if (soft > 0.2) {
    // Soft themes: rich radial subsurface lamp bloom radiating gently around the bottle belly.
    float rad = max(0.2, p_spread);
    float coreBloom = halo(r, rad * 0.74);
    float outerBloom = halo(r, rad * 1.15) * 0.58;
    float a = clamp(max(coreBloom, outerBloom) * (0.58 + 0.42 * clamp(p_warmth, 0.0, 1.0)), 0.0, 1.0);
    vec3 rgb = mix(c1, c0, clamp(smoothstep(rad, 0.12, r) * (0.52 + 0.48 * p_warmth), 0.0, 1.0));
    return vec4(rgb, a);
  }

  // Flat themes (toon/pixel): crisp solid warmth radiance arcs hugging the left and right shoulders of the bottle.
  float ang = atan(q.y, q.x);
  float sideArcs = smoothstep(0.22, 0.62, abs(cos(ang)));
  float w = max(p_arcW, PIXEL * 0.9);
  float d1 = abs(r - p_spread * 0.76) - w * 0.5;
  float d2 = abs(r - p_spread * 0.94) - w * 0.4;
  float cov1 = fillw(d1, 0.3) * step(0.35, sideArcs);
  float cov2 = fillw(d2, 0.3) * step(0.58, sideArcs);
  float a = max(cov1, cov2);
  vec3 rgb = mix(c1, c0, clamp(cov1 + 0.35 * p_warmth, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
