// Custom shapes for vehicle.coach-luggage-bay:
// 1. bayLightWedge: a warm architectural light wedge pouring DOWNWARD and OUTWARD from the ceiling bay lamp
//    beneath the rising rear hatch lip straight onto the tarmac.
// 2. hatchShadow: a cast tarmac shadow slab that physically slides off the bumper along +x as warm bay light
//    spills onto the tarmac behind it.
// 3. coachHatch: a side-profile pivoting rear touring-coach hatch panel with roof overhang, recessed bay lamp,
//    grab handle trim, bumper sill, and extending telescopic gas stay strut.
import { defineShape } from '../core/define.ts';

/**
 * Wedge of warm bay light pouring downward and outward from the ceiling lamp beneath the rising hatch onto the tarmac.
 * Upper ray tracks the hatch door opening angle 1-to-1; bottom edge terminates flush on the tarmac floor plane.
 * c0 = warm light wedge (primary), c1 = hot interior bay lamp core (core), c2 = crisp beam edge & sill highlight (accent).
 */
export const bayLightWedge = defineShape({
  name: 'bay-light-wedge',
  about: 'A warm wedge of interior luggage-bay light spilling downward beneath a rising hatch onto the tarmac.',
  params: {
    /** Opening progress 0 (closed) to 1 (fully open). */
    open: 1,
    /** Current hatch angle in radians (0 = closed vertical, ~1.5 = wide open). */
    angle: 1.25,
    /** Close / retract progress 0..1 at the end of the effect. */
    close: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float cl = clamp(p_close, 0.0, 1.0);
  if (op <= 0.03 || cl >= 0.95) {
    return vec4(c0, 0.0);
  }
  // Ceiling bay lamp sits tucked beneath the upper-left hatch hinge: (-0.64, +0.46)
  vec2 lamp = vec2(-0.64, 0.46);
  vec2 d = uv - lamp;
  float r = length(d);

  // Measure angle from straight-down (-y) counterclockwise toward +x:
  // 0 = straight down along the rear bay wall, +PI/2 = horizontal forward along +x
  float ang = atan(d.x, -d.y);

  // Upper ray of the spilled light tracks the underside of the rising hatch door (clamped to tarmac horizon)
  float maxAng = min(1.36, clamp(p_angle, 0.25, 1.65) * 0.86 * op + 0.06 * op);
  float reach = mix(0.45, 1.68, op) * (1.0 - 0.85 * cl);

  // Wedge bounded by rear bay wall (ang >= -0.02), underside of rising hatch (ang <= maxAng),
  // tarmac ground plane (uv.y >= -0.66), and outer light falloff reach
  float dLeft = (-0.02 - ang) * max(r, 0.14);
  float dHatchClip = (ang - maxAng) * max(r, 0.14);
  float dTarmac = -0.66 - uv.y;
  float dFar = r - reach;
  float dWedge = max(max(dLeft, dHatchClip), max(dTarmac, dFar));

  // Subtle architectural light shafts fanning downward from the bay lamp
  float shaft = 0.5 + 0.5 * sin(ang * 13.0 + fract(SEED * 5.7) * 6.0);
  float falloff = 1.0 - smoothstep(0.18, max(reach, 0.35), r);
  float hotLamp = exp(-r * 2.5);

  // Colouring: c0 (primary) warm spilled light wedge, c1 (core) hot ceiling lamp glow, c2 (accent) upper hatch-clip ray, beam shafts & tarmac splash
  vec3 col = mix(c0 * (0.86 + 0.16 * shaft), c2, clamp(shaft * 0.34, 0.0, 1.0));
  col = mix(col, c1, clamp(hotLamp * 0.85, 0.0, 1.0));
  float edgeRim = smoothstep(-0.22, 0.02, max(dHatchClip, dTarmac)) * step(0.06, r);
  col = mix(col, c2, clamp(edgeRim * 0.9, 0.0, 1.0));

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));

  float bodyA = fillw(dWedge, 0.16);
  float softA = bodyA * (0.28 + 0.68 * falloff) * (1.0 - cl);
  float glowA = softMode * EDGE * 0.32 * halo(max(dWedge, 0.0), 0.1) * (1.0 - cl);
  float a = clamp(max(softA, glowA) * quadMask, 0.0, 1.0);
  // Keep flat themes 100% crisp solid (0 or 1 alpha) so toon/pixel have zero grey ghosting
  a = mix(step(0.45, bodyA) * step(0.12, quadMask), a, softMode);

  float inkD = dWedge * 1.45;
  vec3 finalCol = mix(c0, inked(col, inkD), bodyA);
  return vec4(finalCol, a);
}`,
});

/**
 * Cast hatch shadow resting beside the bumper on the tarmac (space: 'ground').
 * Slides smoothly outward along +x off the bumper as p_lift rises from 0 to 1, while warm bay light
 * pools across the tarmac behind it.
 * c0 = tarmac shadow slab (secondary), c1 = warm spilled tarmac pool (primary), c2 = kerb/bumper threshold seam (accent).
 */
export const hatchShadow = defineShape({
  name: 'hatch-shadow',
  about: 'A cast tarmac hatch shadow that slides off the coach bumper as warm light spills beneath it.',
  params: {
    /** Hatch lift progress 0 (tucked at bumper) to 1 (slid outward across tarmac). */
    lift: 0,
    /** Shadow slab scale/depth 0..1. */
    depth: 1,
    /** Close scale 0..1 (reaches 0 cleanly at end for zero flat-theme ghosts). */
    open: 1,
  },
  thin: '',
  glsl: `float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.04) {
    return vec4(c0, 0.0);
  }
  float lift = clamp(p_lift, 0.0, 1.0);
  float dep = clamp(p_depth, 0.35, 1.0);

  // Shadow slides smoothly rightward off the bumper as the hatch lifts on its stay
  float slideX = mix(-0.36, 0.28, lift);
  float shadW = mix(0.38, 0.54, dep) * mix(1.0, 0.76, lift) * op;
  float shadH = mix(0.24, 0.38, dep) * op;
  float dShadow = sdRoundRect(uv - vec2(slideX, 0.0), vec2(shadW, shadH), 0.12 * op);

  // Warm spilled tarmac light pool expanding from the bumper on the left as the shadow slides clear
  float poolW = mix(0.14, 0.54, lift) * op;
  float poolH = mix(0.2, 0.42, lift) * op;
  float dPool = sdRoundRect(uv - vec2(-0.5 + poolW * 0.52, 0.0), vec2(poolW, poolH), 0.14 * op);

  // Crisp bumper threshold strip at the left edge (c2 = accent)
  float dSill = sdRoundRect(uv - vec2(-0.64, 0.0), vec2(0.06 * op, 0.44 * op), 0.022);

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y))));

  float shadA = fillw(dShadow, 0.22);
  float poolA = fillw(dPool, 0.22) * step(0.05, lift);
  float sillA = fillw(dSill, 0.2);

  // Colouring: c1 (primary) warm tarmac light pool, c0 (secondary) sliding cast shadow, c2 (accent) bumper sill & bright pool rim
  float poolRim = stroke(dPool, max(0.055 * op, PIXEL * 1.4)) * step(0.05, lift);
  vec3 col = mix(c1, c2, clamp(poolRim * 0.9, 0.0, 1.0));
  col = mix(col, c0 * (0.78 + 0.2 * smoothstep(-shadW, shadW, uv.x - slideX)), shadA);
  col = mix(col, c2, clamp(sillA * 0.95, 0.0, 1.0));

  float bodyA = clamp(max(max(shadA, poolA * 0.85), sillA), 0.0, 1.0);
  float glowA = softMode * EDGE * 0.34 * halo(max(min(dPool, dSill), 0.0), 0.12);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, max(max(shadA, poolA), sillA)) * step(0.1, quadMask), a, softMode);

  float dAll = min(min(dShadow, dPool), dSill);
  return vec4(inked(col, dAll * 1.25), a);
}`,
});

/**
 * Side-profile pivoting coach rear hatch panel, coach roof overhang, recessed bay lamp, bumper sill,
 * and extending telescopic gas stay strut.
 * Hinged at (-0.52, 0.38) so the hatch sweeps upward in a true circular arc from 0 to p_angle.
 * c0 = coach body & hatch door panel (secondary), c1 = telescopic gas stay, hinge & handle trim (accent),
 * c2 = glowing interior bay ceiling lamp & lamp-lit underside lip (primary).
 */
export const coachHatch = defineShape({
  name: 'coach-hatch',
  about: 'A pivoting touring-coach rear hatch door rising on an extending telescopic gas stay above a recessed bay.',
  params: {
    /** Current hatch opening angle in radians (0 = closed vertical, ~1.5 = swung wide open). */
    angle: 0,
    /** Show / close scale of the assembly, 0..1. */
    open: 1,
  },
  thin: '',
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.04) {
    return vec4(c0, 0.0);
  }
  vec2 hinge = vec2(-0.5, 0.38) * op;
  float doorLen = 0.88 * op;
  float ang = clamp(p_angle, 0.0, 1.75);

  // Coach rear body pillar, upper roof overhang lip, and rear bumper block
  vec2 pillarCenter = hinge + vec2(-0.15 * op, -doorLen * 0.5);
  float dPillar = sdBoxR(uv - pillarCenter, vec2(0.14 * op, doorLen * 0.54), 0.035 * op);
  vec2 roofCenter = hinge + vec2(-0.14 * op, 0.09 * op);
  float dRoof = sdBoxR(uv - roofCenter, vec2(0.24 * op, 0.09 * op), 0.035 * op);
  vec2 bumperCenter = hinge + vec2(-0.04 * op, -doorLen - 0.06 * op);
  float dBumper = sdBoxR(uv - bumperCenter, vec2(0.24 * op, 0.08 * op), 0.03 * op);
  float dFrame = min(min(dPillar, dRoof), dBumper);

  // Recessed interior bay ceiling lamp tucked right under the roof overhang
  vec2 lampPos = hinge + vec2(0.03 * op, -0.05 * op);
  float dLamp = sdBoxR(uv - lampPos, vec2(0.09 * op, 0.045 * op), 0.02 * op);

  // Hatch door vector: at ang=0 points straight down (0, -1); as ang rises swings outward & up (+sin, -cos)
  vec2 dir = vec2(sin(ang), -cos(ang));
  vec2 nrm = vec2(cos(ang), sin(ang));
  vec2 tip = hinge + dir * doorLen;
  vec2 doorMid = (hinge + tip) * 0.5;
  vec2 rel = uv - doorMid;
  vec2 doorP = vec2(dot(rel, nrm), dot(rel, dir));
  float dDoor = sdBoxR(doorP, vec2(0.085 * op, doorLen * 0.5), 0.032 * op);

  // Grab handle & chrome latch trim near the outer tip of the hatch
  vec2 handleP = doorP - vec2(0.042 * op, doorLen * 0.34);
  float dHandle = sdBoxR(handleP, vec2(0.042 * op, 0.1 * op), 0.016 * op);

  // Telescopic gas stay rod connecting bay anchor to mid-underside of the rising hatch
  vec2 stayBase = hinge + vec2(0.02 * op, -doorLen * 0.44);
  vec2 stayAttach = hinge + dir * (doorLen * 0.54) - nrm * (0.04 * op);
  float dStay = sdSeg(uv, stayBase, stayAttach, max(0.028 * op, PIXEL * 0.9));
  vec2 stayMid = mix(stayBase, stayAttach, 0.5);
  float dCylinder = sdSeg(uv, stayBase, stayMid, max(0.046 * op, PIXEL * 1.2));
  float dStrut = min(dStay, dCylinder);

  // Hinge pivot knuckle pin
  float dHinge = length(uv - hinge) - 0.065 * op;

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.8, 0.97, max(abs(uv.x), abs(uv.y))));

  float frameA = fillw(dFrame, 0.22);
  float lampA = fillw(dLamp, 0.2);
  float doorA = fillw(dDoor, 0.2);
  float strutA = fillw(dStrut, 0.18);
  float trimA = max(fillw(dHandle, 0.18), fillw(dHinge, 0.18));

  // Colouring: c0 (secondary) coach frame & hatch, c2 (primary) glowing bay lamp & lit underside, c1 (accent) gas stay, hinge & handle
  float innerFace = smoothstep(0.03 * op, -0.08 * op, doorP.x);
  vec3 doorCol = mix(c0 * (0.86 + 0.18 * smoothstep(-doorLen * 0.5, doorLen * 0.5, doorP.y)), c2, innerFace * 0.65);
  vec3 frameCol = mix(c0 * 0.72, c2, smoothstep(-0.08 * op, 0.08 * op, uv.x - pillarCenter.x) * 0.5);

  vec3 col = frameCol;
  float aAcc = frameA;
  // Layer recessed bay lamp over frame
  float aLamp = lampA + aAcc * (1.0 - lampA);
  col = (c2 * lampA + col * aAcc * (1.0 - lampA)) / max(aLamp, 1e-4);
  aAcc = aLamp;
  // Layer telescopic gas stay over frame
  float a2 = strutA + aAcc * (1.0 - strutA);
  col = (c1 * strutA + col * aAcc * (1.0 - strutA)) / max(a2, 1e-4);
  aAcc = a2;
  // Layer pivoting hatch door on top
  float a3 = doorA + aAcc * (1.0 - doorA);
  col = (doorCol * doorA + col * aAcc * (1.0 - doorA)) / max(a3, 1e-4);
  aAcc = a3;
  // Accent handle and hinge knuckle on top
  col = mix(col, c1, clamp(trimA * 0.95, 0.0, 1.0));
  aAcc = clamp(max(aAcc, trimA), 0.0, 1.0);

  float dAll = min(min(dFrame, dDoor), min(min(dStrut, dLamp), min(dHandle, dHinge)));
  float glowA = softMode * EDGE * (0.32 * halo(max(dAll, 0.0), 0.08) + 0.45 * halo(max(dLamp, 0.0), 0.14));
  float a = clamp(max(aAcc, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, aAcc) * step(0.1, quadMask), a, softMode);

  vec3 finalCol = mix(c2, inked(col, dAll * 1.25), aAcc);
  return vec4(finalCol, a);
}`,
});
