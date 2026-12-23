// Shapes for vehicle.race-transporter-trailers: an open race transporter's rear bay frame, dual-tyre bogie wheel,
// telescoping hydraulic cylinder arm and segmented aluminium ramp lowering onto the tarmac, plus warm bay work light.
import { defineShape } from '../core/define.ts';

/**
 * Rear race-transporter chassis with tarmac-grounded wheel, telescoping hydraulic arm, hinge seal and segmented
 * aluminium ramp lowering smoothly onto tarmac. All geometry stays inside [-0.80, 0.80] uv so glow never clips.
 * c0 is primary (brushed aluminium ramp plates & deck), c1 secondary (steel frame, tyre, barrel & grooves), c2 accent (piston rod, rim hub, edge lights & work lamp).
 */
export const transporterRamp = defineShape({
  name: 'vehicle-race-transporter-trailers-ramp',
  about: 'A rear race-transporter trailer with wheel, hydraulic piston arm and segmented aluminium ramp lowering onto tarmac.',
  thin: '',
  params: {
    /** Current ramp inclination in radians above horizontal (positive raised .. -0.22 settled on tarmac). */
    angle: 0.5,
    /** Number of segmented aluminium tread plates along the ramp (3..8). */
    plates: 5,
    /** Illuminated edge glow strength once the ramp settles onto the tarmac (0..2). */
    edgeGlow: 1,
    /** Hinge seal highlight pulse during hydraulic vapour release (0..1). */
    sigh: 0.5,
    /** Clean scale-out near end so flat themes leave zero ghost (1 standing .. 0 gone). */
    vis: 1,
  },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float minVis = mix(0.36, 0.18, smoothstep(0.05, 0.3, EDGE));
  float sc = max(p_vis, 0.001);
  if (p_vis <= minVis) return vec4(0.0);

  vec2 p = uv / sc;
  if (max(abs(p.x), abs(p.y)) > 0.98) return vec4(0.0);

  // ---- 1. Open race transporter rear bay frame, deck sill & tarmac-grounded wheel on the left.
  float dDeck = sdRoundBox(p - vec2(-0.56, -0.20), vec2(0.22, 0.09), 0.025);
  float dPost = sdRoundBox(p - vec2(-0.64, 0.18), vec2(0.10, 0.35), 0.025);
  float dRoof = sdRoundBox(p - vec2(-0.56, 0.49), vec2(0.20, 0.055), 0.02);
  float dTrailer = min(min(dDeck, dPost), dRoof);

  // Rear transporter tyre resting solidly on the tarmac (y = -0.45) with gleaming alloy rim hub.
  vec2 wheelC = vec2(-0.62, -0.32);
  float dWheel = length(p - wheelC) - 0.125;
  float dHub = length(p - wheelC) - 0.052;

  // Work-marker lamp perched on the upper rear corner + rear tail-light strip.
  float dLamp = length(p - vec2(-0.48, 0.49)) - 0.048;

  // ---- 2. Segmented aluminium ramp pivoted at hinge H = (-0.34, -0.20).
  vec2 hinge = vec2(-0.34, -0.20);
  float rampLen = 1.08;
  float rampHalfT = 0.060;
  // rot2(+p_angle) rotates clockwise, mapping a ramp raised at +p_angle back onto local +x.
  vec2 rLoc = rot2(p_angle) * (p - hinge);
  float dRamp = sdRoundBox(rLoc - vec2(rampLen * 0.5, 0.0), vec2(rampLen * 0.5, rampHalfT), 0.018);

  // Hinge pin & hydraulic pressure seal collar at H.
  float dHinge = length(p - hinge) - 0.064;

  // ---- 3. Telescoping hydraulic cylinder arm from upper post anchor A to ramp attachment lug B.
  vec2 anchorA = vec2(-0.54, 0.28);
  float cA = cos(p_angle);
  float sA = sin(p_angle);
  vec2 lugB = hinge + vec2(cA, sA) * (rampLen * 0.48) + vec2(-sA, cA) * 0.05;
  vec2 armMid = mix(anchorA, lugB, 0.52);
  float dBarrel = segD(p, anchorA, armMid) - 0.036;
  float dPiston = segD(p, armMid, lugB) - 0.019;

  // ---- 4. Coverage & soft edge-light halo along the settled aluminium ramp.
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(p.x), abs(p.y)));
  float trailerA = fillw(dTrailer * sc, 0.18);
  float wheelA = fillw(dWheel * sc, 0.14);
  float hubA = fillw(dHub * sc, 0.10);
  float rampA = fillw(dRamp * sc, 0.15);
  float barrelA = fillw(dBarrel * sc, 0.10);
  float pistonA = fillw(dPiston * sc, 0.09);
  float hingeA = fillw(dHinge * sc, 0.12);
  float lampA = fillw(dLamp * sc, 0.10);

  float rampEdgeHalo = EDGE * clamp(0.32 + 0.44 * p_edgeGlow, 0.0, 0.95) * halo(max(dRamp, 0.0), 0.10) * edgeFade;
  float lampHalo = EDGE * 0.76 * halo(max(dLamp, 0.0), 0.14) * edgeFade;
  float hingeHalo = EDGE * p_sigh * 0.80 * halo(max(dHinge, 0.0), 0.13) * edgeFade;

  float solidParts = max(max(max(trailerA, wheelA), max(rampA, barrelA)), max(max(pistonA, hingeA), lampA));
  float a = max(solidParts, max(rampEdgeHalo, max(lampHalo, hingeHalo)));
  if (a <= 0.001) return vec4(0.0);

  // ---- 5. Industrial metallic shading strictly from c0 (primary), c1 (secondary), c2 (accent).
  float sillStripe = (1.0 - smoothstep(0.01, 0.055, abs(p.y + 0.19)));
  float postStripe = (1.0 - smoothstep(0.01, 0.045, abs(p.y - 0.18))) * step(p.x, -0.50);
  vec3 trailerCol = mix(c1, c0, 0.35 + 0.45 * sillStripe);
  trailerCol = mix(trailerCol, c2, clamp(postStripe * 0.85 + sillStripe * 0.42, 0.0, 1.0));
  vec3 wheelCol = mix(c1 * 0.72, c0, 0.12);
  vec3 hubCol = mix(c0, c2, 0.82);

  // Segmented aluminium ramp plates with crisp grooves and luminous edge-light strips.
  float nPlates = max(3.0, floor(p_plates + 0.5));
  float plateU = clamp(rLoc.x / rampLen, 0.0, 1.0);
  float seam = abs(fract(plateU * nPlates) - 0.5);
  float groove = smoothstep(0.41, 0.5, seam);
  float tread = 0.5 + 0.5 * sin(plateU * nPlates * 12.566);
  float topLip = smoothstep(rampHalfT * 0.18, rampHalfT * 0.78, abs(rLoc.y));
  vec3 rampCol = mix(c0, c1, clamp(groove * 0.78 + (1.0 - tread) * 0.18 + step(rLoc.y, -0.01) * 0.22, 0.0, 1.0));
  rampCol = mix(rampCol, c2, clamp(topLip * (0.52 + 0.48 * clamp(p_edgeGlow * 0.72, 0.0, 1.0)), 0.0, 1.0));

  vec3 barrelCol = c1;
  vec3 pistonCol = mix(c0, c2, 0.75);
  vec3 hingeCol = mix(c1, c2, 0.35 + 0.65 * p_sigh);

  // Composite cleanly back-to-front.
  vec3 haloCol = mix(c0, c2, clamp((rampEdgeHalo + lampHalo + hingeHalo) * 0.85, 0.0, 1.0));
  vec3 col = mix(haloCol, wheelCol, wheelA);
  col = mix(col, hubCol, hubA);
  col = mix(col, trailerCol, trailerA);
  col = mix(col, barrelCol, barrelA);
  col = mix(col, pistonCol, pistonA);
  col = mix(col, rampCol, rampA);
  col = mix(col, hingeCol, hingeA);
  col = mix(col, c2, lampA);

  float dAll = min(min(min(dTrailer, dWheel), dRamp), min(min(dBarrel, dPiston), dHinge)) * sc;
  float inkD = dAll * max(1.0, 0.55 / sc);
  vec3 inkedCol = mix(col, inked(col, inkD), clamp(solidParts / max(a, 0.0001), 0.0, 1.0));
  return vec4(inkedCol, a);
}`,
});

/**
 * Warm open-bay paddock work light spilling out onto the lowering ramp and tarmac landing strip.
 * c0 is accent (warm bay glow), c1 core (hot landing strip), c2 secondary (outer twilight wash).
 */
export const rampBayGlow = defineShape({
  name: 'vehicle-race-transporter-trailers-bay',
  about: 'A warm paddock work-light wash spilling from an open transporter bay onto the tarmac.',
  thin: 'width',
  params: {
    /** Tarmac landing strip thickness; animates to 0 cleanly at end so flat themes leave no ghost. */
    width: 0.075,
    /** Work-light glow intensity (0.3..2). */
    glow: 1,
    /** Horizontal reach of the tarmac light strip (0.3..0.85). */
    reach: 0.78,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.01) return vec4(0.0);

  // Crisp tarmac reflection line at wy = -0.44 where the wheel and lowered aluminium ramp settle.
  float wy = -0.44;
  float halfW = p_reach;
  float nx = clamp((uv.x - 0.08) / max(halfW, 0.1), -1.0, 1.0);
  float env = pow(max(1.0 - nx * nx, 0.0), 0.7);
  float dx = abs(uv.x - 0.08) - halfW;
  float dy = abs(uv.y - wy) - p_width * 0.5 * env;
  float dStrip = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  float cut = mix(step(0.85 * px, p_width), 1.0, smoothstep(0.05, 0.25, EDGE));
  float stripA = fillw(dStrip, max(p_width * 2.2, 0.08)) * cut;

  // Soft work-light cone spilling out from the open rear bay toward the ramp & tarmac (soft themes only).
  vec2 coneP = (uv - vec2(-0.14, -0.04)) / vec2(0.76, 0.66);
  float coneR = length(coneP);
  float edgeFade = 1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y)));
  float coneA = EDGE * clamp(0.30 + 0.28 * p_glow, 0.0, 0.85) * pow(clamp(1.0 - coneR, 0.0, 1.0), 1.65) * edgeFade;

  float a = max(stripA, coneA);
  if (a <= 0.001) return vec4(0.0);

  vec3 stripCol = mix(c0, c1, smoothstep(0.2, 0.85, env));
  vec3 coneCol = mix(c2, c0, smoothstep(0.0, 0.72, 1.0 - coneR));
  vec3 col = mix(coneCol, stripCol, clamp(stripA / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
