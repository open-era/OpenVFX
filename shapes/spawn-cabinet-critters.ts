// Shapes for spawn.cabinet-critters: a wooden curio cabinet whose twin doors swing open onto a warm glowing
// interior, and a round little critter with pointed ears and a wagging tail that leaps out and squashes on landing.
import { defineShape } from '../core/define.ts';

const CRITTER_SDF = `
float ccSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float ccTri(vec2 p, float w, float h, float lean) {
  vec2 a = vec2(-w, 0.0);
  vec2 c = vec2(lean, h);
  vec2 b = vec2(w, 0.0);
  vec2 eL = c - a;
  vec2 eR = b - c;
  float dL = (eL.x * p.y - eL.y * (p.x - a.x)) / max(length(eL), 1e-4);
  float dR = (eR.x * (p.y - c.y) - eR.y * (p.x - c.x)) / max(length(eR), 1e-4);
  return max(max(-p.y, dL), dR);
}
float ccEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 ccOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 rgb = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}`;

/**
 * A round little critter: pointed ears with inner ears, big pale eyes with dark pupils that blink and glance,
 * a pale belly, little feet and a tapered tail that sways with p_tail.
 * c0: body, ears and shading (primary); c1: belly and eye whites (core); c2: feet, tail, inner ears and cheeks (accent).
 */
export const cabinetCritter = defineShape({
  name: 'cabinet-critter',
  about: 'A round little critter with pointed ears, a swaying tail and big eyes, widest when squashed on landing.',
  params: {
    /** Vertical squash: positive flattens and widens on landing, negative stretches skinny in flight. */
    squash: 0,
    /** Tail sway from -1 to 1. */
    tail: 0,
    /** Eyelid blink from 0 (open) to 1 (shut). */
    blink: 0,
    /** Ear length multiplier 0.6..1.4. */
    ear: 1,
    /** Where the pupils glance, -1..1 across the face. */
    look: 0,
  },
  glsl: `${CRITTER_SDF}
vec4 shape(vec2 uv) {
  float sq = clamp(p_squash, -0.45, 0.45);
  vec2 q = uv * vec2(1.0 / (1.0 + 0.36 * sq), 1.0 / (1.0 - 0.48 * sq));
  vec3 dark = c0 * 0.14;
  vec3 bodyRgb = mix(c0, c0 * 0.74, (1.0 - smoothstep(-0.62, 0.16, q.y)));

  // Tail: two tapering capsules that swing with p_tail, behind the body.
  float t = clamp(p_tail, -1.0, 1.0);
  vec2 t0 = vec2(0.36, -0.26);
  vec2 t1 = vec2(0.70 + 0.05 * t, -0.05 + 0.20 * t);
  vec2 t2 = vec2(0.56 + 0.22 * t, 0.30 + 0.16 * t);
  float dTail = min(ccSeg(q, t0, t1) - 0.09, ccSeg(q, t1, t2) - 0.05);
  vec4 col = vec4(inked(c2, dTail), fill(dTail));

  // Little feet peeking out beneath the body.
  float dFeet = min(ccEll(q, vec2(-0.27, -0.57), vec2(0.20, 0.115)),
                    ccEll(q, vec2(0.27, -0.57), vec2(0.20, 0.115)));
  col = ccOver(vec4(inked(c2 * 0.92, dFeet), fill(dFeet)), col);

  // Pointed ears with a brighter inner ear.
  float earH = 0.46 * clamp(p_ear, 0.55, 1.45);
  vec2 qL = q - vec2(-0.30, 0.28);
  vec2 qR = vec2(-(q.x - 0.30), q.y - 0.28);
  float dEars = min(ccTri(qL, 0.20, earH, -0.08 * p_ear), ccTri(qR, 0.20, earH, -0.08 * p_ear));
  col = ccOver(vec4(inked(mix(c0, c2, 0.18), dEars), fill(dEars)), col);
  float dInL = ccTri(qL - vec2(0.0, 0.04), 0.095, max(earH - 0.10, 0.05), -0.03 * p_ear);
  float dInR = ccTri(qR - vec2(0.0, 0.04), 0.095, max(earH - 0.10, 0.05), -0.03 * p_ear);
  float dInner = min(dInL, dInR);
  col = ccOver(vec4(c2, fillw(dInner, 0.25)), col);

  // Round body.
  float dBody = ccEll(q, vec2(0.0, -0.04), vec2(0.58, 0.55));
  col = ccOver(vec4(inked(bodyRgb, dBody), fill(dBody)), col);

  // Pale belly.
  float dBelly = ccEll(q, vec2(0.0, -0.22), vec2(0.33, 0.26));
  col = ccOver(vec4(mix(c1, c0, 0.12), fillw(dBelly, 0.35)), col);

  // Cheeks.
  float dCheek = min(ccEll(q, vec2(-0.37, -0.11), vec2(0.085, 0.06)),
                     ccEll(q, vec2(0.37, -0.11), vec2(0.085, 0.06)));
  col = ccOver(vec4(c2, fillw(dCheek, 0.25) * 0.85), col);

  // Big eyes: pale ovals that blink shut, with dark pupils that glance with p_look.
  float bl = clamp(p_blink, 0.0, 1.0);
  float eyeH = mix(0.155, 0.035, bl);
  float dEye = min(ccEll(q, vec2(-0.21, 0.10), vec2(0.135, eyeH)),
                   ccEll(q, vec2(0.21, 0.10), vec2(0.135, eyeH)));
  col = ccOver(vec4(c1, fillw(dEye, 0.28)), col);
  float dPup = min(ccEll(q, vec2(-0.20 + 0.045 * p_look, 0.075), vec2(0.066, 0.072 * (1.0 - 0.85 * bl))),
                   ccEll(q, vec2(0.22 + 0.045 * p_look, 0.075), vec2(0.066, 0.072 * (1.0 - 0.85 * bl))));
  col = ccOver(vec4(dark, fillw(dPup, 0.22)), col);

  // A tiny open smile.
  float dMouth = ccEll(q, vec2(0.0, -0.14), vec2(0.055, 0.032));
  col = ccOver(vec4(dark, fillw(dMouth, 0.2) * 0.9), col);

  return col;
}`,
});

const CABINET_SDF = `
float cbRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float cbRect(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return max(q.x, q.y);
}
vec4 cbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 rgb = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}
/* One open door leaf: hinged at px = 0.50, swung out so its foreshortened free edge sits at 0.50 - leafW. */
float cbDoor(vec2 p, float leafW) {
  float xin = 0.50 - leafW;
  float dx = max(xin - p.x, p.x - 0.505);
  float u = clamp((0.50 - p.x) / max(leafW, 1e-4), 0.0, 1.0);
  float yc = -0.01 + 0.022 * u;
  float yh = 0.650 - 0.048 * u;
  return max(dx, abs(p.y - yc) - yh);
}
/* The recessed panel on a door leaf. */
float cbPanel(vec2 p, float leafW) {
  float u = clamp((0.50 - p.x) / max(leafW, 1e-4), 0.0, 1.0);
  float du = (abs(u - 0.5) - 0.28) * leafW;
  float yc = -0.01 + 0.022 * u;
  float yh = 0.650 - 0.048 * u;
  return max(du, abs(p.y - yc) - yh * 0.74);
}`;

/**
 * A tall wooden curio cabinet: carved feet, carcass, cornice with a finial, a framed doorway, shelves with little
 * curios, and twin doors that swing open by p_open (0 shut, 1 flung wide) around a warm glowing interior (p_glow).
 * c0: cabinet timber (secondary); c1: trim, doors and shelves (primary); c2: glowing interior, knob and glints (accent).
 */
export const curioCabinet = defineShape({
  name: 'curio-cabinet',
  about: 'A wooden curio cabinet with twin doors that swing open on a glowing, shelf-lined interior.',
  params: {
    /** Door opening 0 (shut) to 1 (flung wide). */
    open: 0,
    /** Warmth and brightness of the glowing interior 0..2.5. */
    glow: 1,
  },
  glsl: `${CABINET_SDF}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float open = clamp(p_open, 0.0, 1.0);
  float g = clamp(p_glow, 0.0, 2.5);

  // Feet.
  float dFeet = min(cbRBox(q - vec2(-0.45, -0.865), vec2(0.115, 0.075), 0.03),
                    cbRBox(q - vec2(0.45, -0.865), vec2(0.115, 0.075), 0.03));
  vec4 col = vec4(inked(c0 * 0.82, dFeet), fill(dFeet));

  // Carcass with shading toward the floor and beveled sides, plus a carved base rail.
  float dBody = cbRBox(q - vec2(0.0, -0.03), vec2(0.63, 0.785), 0.055);
  vec3 bodyRgb = mix(c0, c0 * 0.78, (1.0 - smoothstep(-0.82, 0.22, q.y)));
  bodyRgb = mix(bodyRgb, c0 * 0.66, smoothstep(0.50, 0.63, abs(q.x)));
  col = cbOver(vec4(inked(bodyRgb, dBody), fill(dBody)), col);
  float dRail = cbRect(q, vec2(0.0, -0.755), vec2(0.55, 0.028));
  col = cbOver(vec4(mix(c1 * 0.82, c0 * 0.72, 0.45), fillw(dRail, 0.3)), col);
  float dGrainL = cbRect(q, vec2(-0.575, 0.08), vec2(0.012, 0.42));
  float dGrainR = cbRect(q, vec2(0.575, 0.08), vec2(0.012, 0.42));
  col = cbOver(vec4(c0 * 0.6, fillw(min(dGrainL, dGrainR), 0.15) * 0.8), col);

  // Cornice and round finial.
  float dTop = min(cbRBox(q - vec2(0.0, 0.79), vec2(0.70, 0.06), 0.035),
                   length(q - vec2(0.0, 0.875)) - 0.05);
  col = cbOver(vec4(inked(c1, dTop), fill(dTop)), col);

  // Door frame around the opening.
  float dFrame = cbRBox(q - vec2(0.0, -0.01), vec2(0.52, 0.685), 0.05);
  col = cbOver(vec4(inked(c1 * 0.92, dFrame), fill(dFrame)), col);

  // Interior cavity: dark back wall warmed by a glow from within.
  float dGap = cbRBox(q - vec2(0.0, -0.01), vec2(0.455, 0.625), 0.04);
  float warm = pow(clamp(1.0 - length((q - vec2(0.0, 0.0)) / vec2(0.62, 0.80)), 0.0, 1.0), 1.35) * g;
  vec3 dark = mix(c0 * 0.16, c1 * 0.18, 0.45);
  vec3 lit = mix(c1, c2, 0.14);
  vec3 gapRgb = mix(dark, lit, clamp(warm * 0.8, 0.0, 0.93));
  vec4 gap = vec4(gapRgb, fill(dGap));

  // Two shelves inside.
  float dShelf = min(cbRBox(q - vec2(0.0, 0.14), vec2(0.455, 0.022), 0.01),
                     cbRBox(q - vec2(0.0, -0.30), vec2(0.455, 0.022), 0.01));
  gap = cbOver(vec4(mix(c1 * 0.82, c2, 0.22), fillw(dShelf, 0.3)), gap);

  // Curios sitting on the shelves: an orb, a little box, a narrow vase and a star token.
  float dCurio = min(
    min(length(q - vec2(-0.21, -0.20)) - 0.078, cbRBox(q - vec2(0.16, -0.225), vec2(0.085, 0.055), 0.02)),
    min(cbRBox(q - vec2(-0.15, 0.235), vec2(0.05, 0.075), 0.045), length(q - vec2(0.18, 0.215)) - 0.055)
  );
  float mCurio = fillw(dCurio, 0.25);
  gap = cbOver(vec4(mix(c1 * 0.34, c0 * 0.52, 0.4), mCurio), gap);
  // Little glints on the curios when the cabinet glows.
  float dGlint = min(length(q - vec2(-0.24, -0.17)) - 0.022, length(q - vec2(0.205, 0.245)) - 0.018);
  gap = cbOver(vec4(c1, fillw(dGlint, 0.15) * clamp(g, 0.0, 1.0)), gap);
  col = cbOver(gap, col);

  // Twin doors hinged at the sides; each leaf foreshortens as it swings open.
  float theta = open * 1.25;
  float leafW = 0.50 * cos(theta) + 0.045;
  vec2 qL = vec2(-q.x, q.y);
  float dDoor = min(cbDoor(q, leafW), cbDoor(qL, leafW));
  float uR = clamp((0.50 - q.x) / max(leafW, 1e-4), 0.0, 1.0);
  float uL = clamp((0.50 + q.x) / max(leafW, 1e-4), 0.0, 1.0);
  float uDoor = q.x >= 0.0 ? uR : uL;
  vec3 doorRgb = mix(c1 * 0.72, c1, uDoor);
  col = cbOver(vec4(inked(doorRgb, dDoor), fill(dDoor)), col);

  // Inset panels on the doors, only when the leaf is wide enough to read.
  float leafMask = smoothstep(0.16, 0.24, leafW);
  float dPanel = min(cbPanel(q, leafW), cbPanel(qL, leafW));
  col = cbOver(vec4(mix(c1 * 0.62, c0 * 0.78, 0.5), fillw(dPanel, 0.32) * leafMask * 0.9), col);

  // Round door knobs near the free edges.
  float knobX = 0.50 - leafW * 0.78;
  float dKnob = min(length(q - vec2(knobX, -0.02)) - 0.038, length(q - vec2(-knobX, -0.02)) - 0.038);
  col = cbOver(vec4(inked(c2, dKnob), fillw(dKnob, 0.14)), col);
  // A fine highlight line on each hinge strip.
  float dHinge = min(cbRect(q, vec2(0.495, -0.01), vec2(0.01, 0.63)), cbRect(q, vec2(-0.495, -0.01), vec2(0.01, 0.63)));
  col = cbOver(vec4(c2, fillw(dHinge, 0.1) * 0.75), col);

  return col;
}`,
});
