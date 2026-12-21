// Curved translucent half-shield for shield.guard: hangs facing +x in front of a character, with a bright leading
// rim, slow drifting inner sheen (seamless over U), reactive fracture cracks driven by stress (0..1), and a clean
// inward fold animation toward -x on stop.
import { defineShape } from '../core/define.ts';

export const guardShield = defineShape({
  name: 'guard-shield',
  about:
    'A curved translucent half-shield facing +x: pass 0 draws body+cracks (c0 main face, c1 hot stress cracks, c2 ' +
    'deeper back rail and structural ribs), pass 1 draws the leading rim (c0 main rim, c1 hot filament, c2 accent ' +
    'tip caps and outer edge), pass 2 draws the drifting sheen (c0 accent sheen, c1 core glint); fold 1->0 tucks it ' +
    'back toward the character on stop.',
  params: {
    /** Half-height of the shield arc in quad half-size units. */
    height: 0.72,
    /** Curvature 0..1: 0 is nearly flat, 1 is a deep wrapping half-dome bowing toward +x. */
    curve: 0.55,
    /** Half-thickness of the curved shield face in quad half-size units. */
    thick: 0.14,
    /** Leading rim width in quad half-size units. */
    rim: 0.036,
    /** Drifting inner sheen strength (> 0 drifts slowly upward over U; < 0 calm reduced-motion breath). */
    sheen: 1,
    /** Guard strain 0..1: brightens the shield and grows jagged cracks of light across its face. */
    stress: 0,
    /** Open/fold factor 0..1: 1 is full guard held out in front, 0 folds back toward -x and shrinks shut. */
    fold: 1,
    /** Horizontal pivot in quad half-size units left of the quad centre that fold scales the shield toward. */
    pivot: 0.28,
    /** Which layer pass to draw: 0 = translucent body + stress cracks, 1 = bright leading rim, 2 = drifting sheen. */
    pass: 0,
    /** 1 draws opaque flat-theme geometry with clear interior (pass 1 when fx.look.solid > 0). */
    solid: 0,
  },
  glsl: `
vec4 guardOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

// Distance to a crisp line segment from a to b.
float guardSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

// Jagged branching cracks of light radiating across the curved shield face (0 = no crack, 1 = bright crack).
// Uses local shield coordinates: s along the arc (-1..1), t across the thickness (-1..1).
float guardCracks(vec2 st, float stress, float px) {
  float sOn = smoothstep(0.05, 0.22, stress);
  float reach = clamp(stress * 1.15, 0.0, 1.0);
  float d = 10.0;

  // Six crisp crooked fracture veins branching from the front-centre impact zone (t ~ 0.4, s ~ 0).
  // Vein 1: upper-front diagonal jag
  vec2 o1 = vec2(0.06, 0.35);
  vec2 m1 = vec2(0.32 * reach, -0.05 * reach);
  vec2 e1 = vec2(0.66 * reach, -0.58 * reach);
  d = min(d, min(guardSeg(st, o1, m1), guardSeg(st, m1, e1)));
  // Secondary spur off vein 1
  vec2 b1 = vec2(0.56 * reach, 0.28 * reach);
  d = min(d, guardSeg(st, m1, mix(m1, b1, smoothstep(0.35, 0.9, stress))));

  // Vein 2: lower-front diagonal jag
  vec2 o2 = vec2(-0.08, 0.32);
  vec2 m2 = vec2(-0.36 * reach, -0.08 * reach);
  vec2 e2 = vec2(-0.70 * reach, -0.62 * reach);
  d = min(d, min(guardSeg(st, o2, m2), guardSeg(st, m2, e2)));
  // Secondary spur off vein 2
  vec2 b2 = vec2(-0.54 * reach, 0.25 * reach);
  d = min(d, guardSeg(st, m2, mix(m2, b2, smoothstep(0.4, 0.95, stress))));

  // Vein 3: centre horizontal split across thickness
  vec2 o3 = vec2(0.0, 0.42);
  vec2 m3 = vec2(0.07 * reach, -0.1 * reach);
  vec2 e3 = vec2(-0.04 * reach, -0.78 * reach);
  d = min(d, min(guardSeg(st, o3, m3), guardSeg(st, m3, e3)));

  // Vein 4: high-stress outer fractures appearing above stress 0.45
  float hi = smoothstep(0.42, 0.95, stress);
  vec2 o4 = vec2(0.28, 0.22);
  vec2 e4 = vec2(0.76, -0.18);
  vec2 o5 = vec2(-0.30, 0.20);
  vec2 e5 = vec2(-0.78, -0.22);
  float dHi = min(guardSeg(st, o4, mix(o4, e4, hi)), guardSeg(st, o5, mix(o5, e5, hi)));
  d = min(d, mix(10.0, dHi, step(0.43, stress)));

  float w = mix(0.036, 0.058, stress) + max(0.0, px * 1.6);
  float line = 1.0 - smoothstep(w * 0.35, w, d);
  return line * sOn;
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float f = clamp(p_fold, 0.0, 1.0);
  float stress = clamp(p_stress, 0.0, 1.0);

  // Fold inward toward -x (toward the character) as fold goes 1 -> 0: the whole arc scales about a pivot left of
  // the quad centre, so the solid body behind it (which scales about the same pivot) stays aligned.
  float g = 0.08 + 0.92 * f;
  float h = p_height * g;
  float thick = p_thick * (0.15 + 0.85 * f);
  float rimW = p_rim * (0.2 + 0.8 * f);
  float on = step(max(0.02, 1.2 * px), f) * step(max(0.015, 1.1 * px), h);

  // Shift shield back toward the character (-x) as it folds in.
  float theta = mix(0.18, 1.24, clamp(p_curve, 0.0, 1.0));
  float rArc = max(h / max(sin(theta), 0.05), 0.1);
  float bow = rArc * (1.0 - cos(theta));
  // Centre the curved arc horizontally inside the quad at fold = 1, then tuck back toward -x as fold -> 0.
  vec2 p = uv + vec2(bow * 0.42 - g * p_pivot, 0.0);
  float cx = -rArc * cos(theta);

  vec2 q = p - vec2(cx, 0.0);
  float angSigned = atan(q.y, q.x);
  float ang = abs(angSigned);
  float r = length(q);

  // Signed distance along the circular arc (positive outside the front curve, negative inside toward the character).
  float frac = clamp(ang / max(theta, 0.01), 0.0, 1.0);
  // Broad curved face in the centre, tapering smoothly to bevelled upper and lower tips (bounded derivative at tips).
  float taper = 0.26 + 0.74 * cos(frac * 1.5707963);
  float localT = thick * taper;

  // Exact distance to the finite circular arc spine, then thickened into the curved half-shield body.
  vec2 tip = vec2(cos(theta), sin(theta)) * rArc;
  vec2 qAbs = vec2(q.x, abs(q.y));
  float dSpine = ang < theta ? abs(r - rArc) : length(qAbs - tip);
  float dShield = dSpine - localT;
  // Front-outer and back-inner signed edge distances (signed along the arc so fwidth never collapses across the line).
  float tipT = thick * 0.26;
  float frontR = rArc + localT;
  vec2 frontTip = vec2(cos(theta), sin(theta)) * (rArc + tipT - rimW * 0.5);
  vec2 backTip = vec2(cos(theta), sin(theta)) * (rArc - tipT + rimW * 0.35);
  float dFrontS = ang < theta ? (r - (frontR - rimW * 0.5)) : length(qAbs - frontTip);
  float dBackS = ang < theta ? (r - (rArc - localT + rimW * 0.35)) : length(qAbs - backTip);
  float dFront = abs(dFrontS);
  float dBack = abs(dBackS);

  // Local shield surface coordinates: s along height (-1..1), t across thickness (-1 back .. +1 front).
  float sCoord = clamp(angSigned / max(theta, 0.01), -1.0, 1.0);
  float tCoord = clamp((r - rArc) / max(localT, 0.01), -1.0, 1.0);

  float body = fillw(dShield, max(thick * 1.4, 0.02)) * on;
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // ---- Pass 0: Translucent curved half-shield body + reactive stress cracks.
  if (p_pass < 0.5) {
    // At rest: quiet translucent energy glass, deeper c2 in the back, denser c0 toward the curved front rim.
    float frontGrad = smoothstep(-0.75, 0.85, tCoord);
    float baseAlpha = mix(0.28, 0.58, stress) * (0.42 + 0.58 * frontGrad);
    // Subtle translucent structural ribs near the top & bottom thirds of the shield face.
    float rib = (1.0 - smoothstep(0.0, 0.085, abs(abs(sCoord) - 0.52))) * smoothstep(-0.85, 0.8, tCoord);
    // Flat themes keep the interior clear at rest (zero grey/checkerboard!), with bold front bevel + crisp c2 back rail & ribs.
    float flatBack = S * stroke(dBackS, max(rimW * 0.85, 1.05 * PIXEL)) * step(ang, theta + 0.02) * on;
    float flatBevel = S * body * smoothstep(0.22, 0.26, tCoord) * step(ang, theta + 0.01);
    float flatRib = S * body * step(0.42, rib);
    float flatStress = S * body * step(0.45, stress) * step(-0.35, tCoord);
    float bodyA = mix(body * clamp(baseAlpha + 0.18 * rib, 0.0, 0.88), max(max(flatBack, flatBevel), max(flatRib, flatStress)), S);
    vec3 softBodyC = mix(c2, mix(c0, c1, 0.22 + 0.52 * stress), frontGrad);
    softBodyC = mix(softBodyC, mix(c2, c0, 0.35), 0.55 * rib);
    // In flat themes, paint back rail, ribs and deeper inner bevel band in c2 (secondary) so 2- and 3-colour palettes read clearly.
    float flatInner = max(max(flatBack, flatRib), S * body * step(tCoord, 0.52) * flatBevel);
    vec3 flatBodyC = mix(c0, c2, clamp(flatInner + 0.55 * step(0.45, stress), 0.0, 1.0));
    vec3 bodyC = mix(softBodyC, flatBodyC, S);
    vec4 col = vec4(bodyC, clamp(bodyA, 0.0, 1.0));

    // Soft glass inner contour along the back edge in deeper c2 (signed-distance stroke + gentle halo, never dotted).
    float backW = max(rimW * 0.55, 1.65 * px);
    float backLine = (1.0 - S) * max(stroke(dBackS, backW), EDGE * 0.48 * halo(dBack, backW * 2.4)) * (0.45 + 0.38 * stress) * step(ang, theta + 0.03) * on;
    col = guardOver(vec4(mix(c2, c0, 0.22 + 0.35 * stress), clamp(backLine, 0.0, 1.0)), col);

    // Stress impact bloom near the front-centre when guard weakens.
    float stressBloom = (1.0 - S) * body * stress * 0.55 * (1.0 - smoothstep(0.0, 0.85, length(vec2(sCoord, tCoord - 0.35))));
    col = guardOver(vec4(c1, clamp(stressBloom, 0.0, 1.0)), col);

    // Reactive cracks of light as stress rises (0..1): crisp jagged veins in hot c1.
    float cracks = guardCracks(vec2(sCoord, tCoord), stress, px) * body;
    float crackA = mix(cracks * (0.75 + 0.25 * stress), step(0.28, cracks), S);
    vec3 crackC = mix(c0, c1, mix(0.78 + 0.22 * stress, 0.96, S));
    col = guardOver(vec4(crackC, clamp(crackA, 0.0, 1.0)), col);

    float inkD = dShield * max(1.0, 0.14 / max(rimW * 2.0, 1e-4));
    return vec4(inked(col.rgb, inkD), col.a);
  }

  // ---- Pass 1: Bright leading rim along the curved +x face of the shield (c0 main rim, c1 hot filament, c2 accent tips).
  if (p_pass < 1.5) {
    float rw = max(rimW, mix(0.012, max(1.1 * px, 0.85 * PIXEL), S));
    float dRimBand = dFront - rw * 0.5;
    float rimFill = fillw(dRimBand, rw * 2.0) * on;
    // Cap the rim cleanly around the tips too so flat themes show a complete crisp outer contour.
    float dOuterRim = abs(dShield + rw * 0.45) - rw * 0.45;
    float contour = fillw(dOuterRim, rw * 2.0) * on;
    float rimMask = mix(max(rimFill, contour * 0.42), max(rimFill, contour * 0.85), S);
    float rimHalo = (1.0 - S) * EDGE * (0.55 + 0.45 * stress) * halo(max(dRimBand, 0.0), rw * 2.6 + 0.025) * edgeFade * on;
    float tipBright = 0.72 + 0.28 * (1.0 - frac * frac);
    float rimA = max(rimMask * mix(0.8 + 0.2 * stress, 1.0, S), rimHalo) * tipBright;
    // Smooth hot filament inside the leading rim (signed distance + >= 1.35 px width so it never aliases into dashes).
    float hotW = max(rw * 0.42, mix(1.35 * px, 0.75 * PIXEL, S));
    float hotLine = max(stroke(dFrontS, hotW), (1.0 - S) * EDGE * 0.55 * halo(dFront, hotW * 1.9)) * on;
    // Upper and lower bevelled tip caps pick up c2 (accent) so a 3-colour palette lights the tips cleanly in every theme.
    float tipAccent = smoothstep(0.5, 0.82, frac);
    vec3 baseRimC = mix(c0, c2, tipAccent * mix(0.85, 1.0, S));
    vec3 rimC = mix(baseRimC, c1, clamp(0.18 + 0.48 * hotLine * (1.0 - 0.55 * tipAccent) + 0.36 * stress, 0.0, 1.0));
    float inkD = dShield * max(1.0, 0.14 / max(rw * 2.0, 1e-4));
    return vec4(inked(rimC, inkD), clamp(rimA, 0.0, 1.0));
  }

  // ---- Pass 2: Faint inner sheen drifting slowly upward across the curved shield every 2 s (seamless over U).
  float shAmt = abs(p_sheen);
  float band = 0.0;
  float bandSharp = 0.0;
  if (p_sheen > 0.001) {
    float swY = mix(-1.45, 1.45, U);
    float along = sCoord + tCoord * 0.32;
    float bw = 0.36 + 0.14 * min(shAmt, 2.2);
    float env = sin(U * 3.14159265);
    band = env * (1.0 - smoothstep(0.0, bw, abs(along - swY)));
    bandSharp = env * (1.0 - smoothstep(0.0, bw * 0.38, abs(along - swY)));
  } else if (p_sheen < -0.001) {
    float breath = 0.5 - 0.5 * cos(U * TURN);
    band = 0.45 * breath;
    bandSharp = 0.25 * breath;
  }

  float softSheen = body * (0.28 * band + 0.52 * bandSharp) * min(shAmt, 2.2) * (0.72 + 0.5 * stress);
  float flatSheen = S * body * step(0.3, bandSharp * min(shAmt, 1.6));
  float sA = mix(softSheen, flatSheen, S);
  // Keep sheen clearly tinted in c0 (accent), with only a delicate c1 glint core, so accent colour reads in every theme.
  vec3 sC = mix(c0, c1, clamp(0.28 * bandSharp * (1.0 - 0.45 * S), 0.0, 1.0));
  return vec4(sC, clamp(sA, 0.0, 1.0));
}
`,
});
