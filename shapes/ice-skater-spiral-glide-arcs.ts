// Custom shapes for ice.skater-spiral-glide-arcs: a graceful figure-skater spiral silhouette transitioning
// from first push into a low tilted one-leg arabesque glide, plus a gleaming carved-ice rink sheen arc.
import { defineShape } from '../core/define.ts';

/**
 * A figure skater in a one-leg spiral glide pose, facing right (+x) with the standing blade anchored near (0, -0.58).
 * `p_lift` (0..1) smoothly lifts the free leg from the push-off stroke straight back into a low tilted spiral line
 * while pitching the chest forward and sweeping the arms wide; `p_lean` tilts the figure forward into the edge lean.
 * c0 is the skater's costume & torso silhouette, c1 is the shaded tights/legs contour,
 * and c2 is the flowing skirt sash, sleeve highlights & gleaming steel skate blades.
 */
export const skaterSpiralPose = defineShape({
  name: 'ice-skater-spiral-pose',
  about: 'A figure skater transitioning from push-off into a low tilted one-leg spiral glide pose.',
  thin: '',
  params: {
    lift: 1,
    lean: 0.25,
    bloom: 0.5,
  },
  glsl: `float sdCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float lift = clamp(p_lift, 0.0, 1.0);
  // rot2(a) is column-major clockwise on uv, so -tilt pitches the drawn skater forward into the low edge lean.
  vec2 piv = vec2(0.0, -0.58);
  float tilt = p_lean * (0.25 + 0.75 * lift);
  vec2 p = piv + rot2(-tilt) * (uv - piv);

  // Graceful anatomical landmarks transitioning from crouched push-off (lift=0) into low horizontal spiral (lift=1).
  vec2 hip = mix(vec2(-0.04, -0.02), vec2(-0.02, -0.06), lift);
  vec2 ankle = vec2(0.02, -0.49);
  vec2 kneeStand = mix(vec2(0.09, -0.27), vec2(0.04, -0.28), lift);
  // Arched torso pitches low and forward while head stays gracefully lifted gazing along the glide.
  vec2 chest = mix(vec2(0.04, 0.18), vec2(0.20, 0.02), lift);
  vec2 shoulder = mix(vec2(0.08, 0.34), vec2(0.38, 0.11), lift);
  vec2 headPos = shoulder + mix(vec2(0.04, 0.16), vec2(0.16, 0.09), lift);
  vec2 bunPos = headPos + mix(vec2(-0.09, 0.04), vec2(-0.11, 0.05), lift);

  // Free leg sweeps smoothly from trailing push foot straight back and high into a sleek arabesque spiral line.
  vec2 freeFoot = mix(vec2(-0.34, -0.46), vec2(-0.78, 0.34), lift);
  vec2 freeKnee = mix(hip, freeFoot, 0.50) + vec2(0.0, mix(-0.04, 0.03, lift));

  // Graceful outstretched figure-skating wingspan: leading arm sweeps forward-low, balance arm sweeps elegantly back-wide.
  vec2 armLeadElbow = shoulder + mix(vec2(0.15, -0.04), vec2(0.22, -0.02), lift);
  vec2 armLeadTip = shoulder + mix(vec2(0.32, -0.02), vec2(0.44, 0.04), lift);
  vec2 armBackElbow = shoulder + mix(vec2(-0.14, 0.02), vec2(-0.18, 0.10), lift);
  vec2 armBackTip = shoulder + mix(vec2(-0.30, 0.08), vec2(-0.38, 0.24), lift);

  // Standing leg, lifted free leg, arched torso, head, and outstretched arms.
  float dStand = min(
    sdCap(p, hip, kneeStand, 0.072, 0.054),
    sdCap(p, kneeStand, ankle, 0.054, 0.042)
  );
  float dFreeLeg = min(
    sdCap(p, hip, freeKnee, 0.068, 0.050),
    sdCap(p, freeKnee, freeFoot, 0.050, 0.032)
  );
  float dTorso = min(
    sdCap(p, hip, chest, 0.088, 0.082),
    sdCap(p, chest, shoulder, 0.082, 0.068)
  );
  float dHead = min(length(p - headPos) - 0.098, length(p - bunPos) - 0.048);
  float dArms = min(
    min(sdCap(p, shoulder, armLeadElbow, 0.038, 0.030), sdCap(p, armLeadElbow, armLeadTip, 0.030, 0.020)),
    min(sdCap(p, shoulder, armBackElbow, 0.036, 0.028), sdCap(p, armBackElbow, armBackTip, 0.028, 0.018))
  );

  // Flowing pleated figure-skating dress skirt draping gracefully back from the hip (accent colour c2).
  vec2 skirtBack = hip + mix(vec2(-0.20, -0.10), vec2(-0.28, 0.08), lift);
  vec2 skirtLow = hip + mix(vec2(-0.14, -0.18), vec2(-0.22, -0.12), lift);
  float dSkirt = min(
    sdCap(p, hip + vec2(0.02, 0.0), skirtBack, 0.095, 0.055),
    sdCap(p, hip + vec2(0.0, -0.02), skirtLow, 0.090, 0.048)
  );

  // Standing skate boot + gleaming steel runner blade, plus pointed rear free-leg skate blade.
  float dBootStand = sdCap(p, ankle, ankle + vec2(0.11, -0.04), 0.046, 0.032);
  float dBladeStand = sdCap(p, vec2(-0.09, -0.58), vec2(0.21, -0.58), 0.022, 0.022);
  vec2 freeDir = normalize(freeFoot - freeKnee);
  float dBladeFree = sdCap(p, freeFoot + freeDir * 0.02 - vec2(0.0, 0.03), freeFoot + freeDir * 0.16, 0.020, 0.015);

  float dLegs = min(dStand, dFreeLeg);
  float dBody = min(min(dTorso, dHead), dArms);
  float dAccent = min(min(dSkirt, dBladeStand), min(dBladeFree, dBootStand));
  float d = min(min(dBody, dLegs), dAccent);

  // Material colour zones: primary leotard/head (c0), secondary tights/legs (c1), accent flowing skirt/blades/sleeves (c2).
  float onBody = (1.0 - smoothstep(-0.015, 0.015, dBody - dLegs));
  float onAccent = (1.0 - smoothstep(-0.015, 0.015, dAccent - min(dBody, dLegs)));
  float tipAccent = (1.0 - smoothstep(0.04, 0.24, min(length(p - armLeadTip), length(p - armBackTip))));

  vec3 legCol = mix(c1 * 0.84, c1 * 1.10, smoothstep(-0.5, 0.25, p.y));
  vec3 torsoCol = mix(c0 * 0.88, c0 * 1.14, smoothstep(-0.1, 0.40, p.y));
  vec3 col = mix(legCol, torsoCol, onBody);
  col = mix(col, c2, clamp(onAccent + tipAccent * 0.78, 0.0, 1.0));

  // Crisp metallic gleam along the standing steel blade.
  float bladeGleam = (1.0 - smoothstep(0.0, 0.024, dBladeStand));
  col = mix(col, c2 * 1.25, bladeGleam * 0.68);

  float bodyA = fillw(d, 0.38);
  float rimGlow = EDGE * p_bloom * 0.46 * halo(max(d, 0.0), 0.13)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d * 1.15), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A sleek curved gleaming rink-ice reflection lane swept out along the spiral glide path.
 * Catches the overhead rink spotlight behind the blade and shows parallel carved frost ridges,
 * without looking like a heavy solid pancake on flat themes.
 * c0 is the engraved blade-arc glow, c1 is the cool polished ice reflection, and c2 is the moving spotlight sheen.
 */
export const iceRinkReflection = defineShape({
  name: 'ice-rink-reflection',
  about: 'A sleek curved rink-ice reflection sheen and engraved frost lane beneath the spiral glide.',
  thin: '',
  params: {
    sweep: 0.5,
    curve: 0.5,
    bloom: 0.5,
    flatMode: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(U, 0.0, 1.0);
  // Curved spiral lane following the exact blade arc across the ice, padded inside [-0.74, 0.74] so halo never clips quad edge.
  float nx = clamp(uv.x / 0.76, -1.0, 1.0);
  float arcY = -0.12 + clamp(p_curve, 0.1, 1.0) * 0.38 * (1.0 - nx * nx);

  // Reveal smoothly from left push-off behind the advancing blade sweep, then taper cleanly at exit.
  float headX = mix(-0.70, 0.74, clamp(p_sweep, 0.0, 1.0));
  float tailX = mix(-0.74, 0.70, smoothstep(0.28, 0.86, t));
  float xSpan = max(0.0, headX - tailX);
  float along = clamp((uv.x - tailX) / max(xSpan, 0.02), 0.0, 1.0);
  float endTaper = sin(along * 3.1415926);

  // Sleek tapered ice-sheen ribbon around the carved spiral groove: thickness scales with xSpan so it never turns into a ball.
  float spanCap = smoothstep(0.08, 0.48, xSpan);
  float halfBand = mix(0.02, 0.20, pow(max(endTaper, 0.0), 0.7)) * spanCap;
  float dY = abs(uv.y - arcY) - halfBand;
  float dX = max(tailX - uv.x, uv.x - headX);
  float dLane = max(dY, dX) - 0.010;

  // Engraved bright blade groove down the centre + two parallel scraped frost ridges.
  float groove = (1.0 - smoothstep(0.0, 0.050, abs(uv.y - arcY)));
  float ridge = (1.0 - smoothstep(0.0, 0.028, abs(uv.y - (arcY + 0.10)))) * 0.60
    + (1.0 - smoothstep(0.0, 0.026, abs(uv.y - (arcY - 0.09)))) * 0.60;
  float spot = exp(-pow(abs((uv.x - (headX - 0.10)) * 3.2), 2.0));

  vec3 col = mix(c1 * 0.82, c1 * 1.08, smoothstep(max(halfBand, 0.03), 0.0, abs(uv.y - arcY)));
  col = mix(col, c0, clamp(groove * 0.90 + ridge * 0.55, 0.0, 0.94));
  col = mix(col, c2, clamp(spot * 0.72 * (0.45 + 0.55 * groove), 0.0, 0.86));

  float quadSafe = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float envIn = smoothstep(0.05, 0.14, t);
  float envOut = 1.0 - smoothstep(0.68, 0.88, t);
  float softMask = (1.0 - smoothstep(-0.05, 0.05, dLane)) * (0.45 + 0.55 * clamp(groove + spot * 0.85, 0.0, 1.0)) * envIn * envOut * spanCap * quadSafe;

  // On flat/pixel themes, crisp hard-cut curved frost lane vanishing cleanly at t > 0.82 (zero checkerboard dither or puck).
  float flatMask = (t < 0.07 || t > 0.82 || xSpan < 0.18) ? 0.0 : fillw(dLane, 0.30) * step(0.01, quadSafe);

  float a = mix(softMask, flatMask, step(0.5, p_flatMode));
  float glowA = EDGE * p_bloom * 0.34 * (groove + spot * 0.5) * halo(max(dLane, 0.0), 0.13) * envIn * envOut * spanCap * quadSafe;
  float outA = max(a, glowA);
  vec3 rgb = mix(c1, inked(col, dLane * 1.15), clamp(a / max(outA, 1e-4), 0.0, 1.0));
  return vec4(rgb, outA);
}`,
});
