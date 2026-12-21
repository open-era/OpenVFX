// Shapes for debuff.dizzy-head-off-center:
// - dizzyHead: the round dazed face rolled about an off-centre pivot pin.
// - dizzyGear: a square-toothed cog with an axle hole and three spoke windows.
// - dizzySwirl: a single-arm spiral curl marking confusion.
// - dizzyOrbit: the tilted elliptical track the gears and curls circle on.
// Each takes three colour roles (c0, c1, c2) and no fixed colours.
import { defineShape } from '../core/define.ts';

// A round cartoon head with a swept hair cap, two crossed-out eyes and a hanging open mouth.
// It is drawn in the head layer's own frame, so the effect can roll it about an off-centre pivot pin.
// Uses c0 for the face, c1 for the hair and c2 for the eyes and mouth.
export const dizzyHead = defineShape({
  name: 'dizzy-head',
  about: 'A round dazed face with x-shaped eyes, an open mouth and a swept hair cap, in three colour roles.',
  params: {
    /** How far the mouth hangs open: 0 a thin line, 1 a wide oval. */
    gulp: 0.55,
  },
  glsl: `// Signed distance to an x-shaped eye, half-diagonal L and bar half-width w.
float dizzyXEye(vec2 p) {
  vec2 d = vec2(p.x + p.y, p.x - p.y) * 0.70710678;
  float L = 0.15;
  float w = 0.052;
  float b1 = max(abs(d.x) - L, abs(d.y) - w);
  float b2 = max(abs(d.y) - L, abs(d.x) - w);
  return min(b1, b2);
}

vec4 shape(vec2 uv) {
  // Slightly tall round face centred a touch below the quad centre.
  vec2 q = uv - vec2(0.0, -0.03);
  float dFace = (length(q / vec2(0.78, 0.84)) - 1.0) * 0.80;

  // Hair cap: the part of the face above a wavy fringe that sweeps down to the right.
  float fringe = 0.25 + 0.09 * sin(q.x * 5.2 + 0.8) - 0.14 * q.x;
  float dHair = max(dFace, fringe - q.y);

  // X-shaped eyes and a lopsided open mouth.
  vec2 el = q - vec2(-0.29, 0.05);
  vec2 er = q - vec2(0.29, 0.05);
  float dEyes = min(dizzyXEye(el), dizzyXEye(er));
  float jaw = 0.075 + 0.075 * clamp(p_gulp, 0.0, 1.0);
  vec2 mq = (q - vec2(0.02, -0.37)) / vec2(0.16, jaw);
  float dMouth = (length(mq) - 1.0) * min(0.16, jaw);

  float aFace = fill(dFace);
  float aHair = fill(dHair);
  float aFeat = max(fillw(dEyes, 0.16), fillw(dMouth, 0.13));

  vec3 col = inked(c0, dFace);
  col = mix(col, inked(c1, dHair), aHair);
  col = mix(col, c2, aFeat);

  float alpha = max(aFace, max(aHair, aFeat));
  alpha *= 1.0 - smoothstep(0.9, 0.99, length(uv));
  return vec4(col, alpha);
}`,
});

// A toothed cog with square-cut teeth, a centre axle hole and three round spoke windows.
// Rotates itself from the `turn` parameter; colours run from c0 on the toothed rim, through c1 on the web,
// to c2 on the collar around the axle hole.
export const dizzyGear = defineShape({
  name: 'dizzy-gear',
  about: 'A chunky cog with square teeth, a hub collar and cut-through windows, in three colour roles.',
  params: {
    /** Number of teeth around the rim; rounded to a whole number. */
    teeth: 8,
    /** Rotation of the gear in radians. */
    turn: 0,
    /** Half-height of the teeth beyond the rim radius. */
    depth: 0.11,
    /** Radius of the centre axle hole. */
    hole: 0.12,
    /** Radius of each round spoke window; 0 for none. */
    window: 0.04,
    /** Distance of the spoke windows from the centre. */
    ring: 0.22,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_turn);
  float sn = sin(p_turn);
  vec2 q = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Squared-off teeth around the rim.
  float teeth = max(round(p_teeth), 3.0);
  float tooth = smoothstep(-0.22, 0.22, cos(ang * teeth));
  float rOuter = 0.37 + p_depth * tooth;

  // Centre hole and three round spoke windows cut through the web (positive inside a cut).
  float cut = p_hole - r;
  for (int i = 0; i < 3; i++) {
    float wa = 2.0943951 * float(i) + 0.45;
    float wd = p_window - length(q - vec2(cos(wa), sin(wa)) * p_ring);
    cut = max(cut, wd);
  }
  float dBody = max(r - rOuter, cut);

  // Outer rim in c0, inner web in c1, bright collar around the axle hole in c2.
  float web = 1.0 - smoothstep(0.27, 0.295, r);
  vec3 col = mix(c0, c1, web);
  float collar = 1.0 - smoothstep(p_hole + 0.04, p_hole + 0.07, r);
  col = mix(col, c2, collar);

  float body = fill(dBody);
  float glow = EDGE * 0.32 * halo(max(dBody, 0.0), 0.04);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float alpha = mix(body, max(body, glow), soft);
  // Fade cleanly to nothing well inside the quad so a shrinking gear never touches its quad edge.
  alpha *= 1.0 - smoothstep(0.46, 0.58, length(uv));
  return vec4(inked(col, dBody), alpha);
}`,
});

// A bold spiral curl: the classic swirling confusion mark that circles a dazed head.
// One continuous spiral arm, shaded from c0 on the outer coil through c1 on the inner coil,
// with a c2 sheen along the middle of the stroke.
export const dizzySwirl = defineShape({
  name: 'dizzy-swirl',
  about: 'A single-arm spiral curl for confusion marks, in three colour roles.',
  params: {
    /** Half-width of the spiral stroke in quad units. */
    width: 0.07,
    /** Radial tightness: number of turns over the spiral span. */
    tight: 13,
    /** Rotation of the curl in radians. */
    turn: 0,
    /** Outer radius of the spiral in quad units. */
    span: 0.58,
    /** Inner radius where the spiral starts, leaving a small open eye. */
    inner: 0.1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_turn);
  float sn = sin(p_turn);
  vec2 q = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Zero lines of sin(k r - a) make one continuous Archimedean spiral; the asin gives phase distance
  // to the nearest coil, and sin is 2pi periodic so the atan branch cut is seamless.
  float phase = p_tight * r - ang;
  float phaseDist = asin(clamp(abs(sin(phase)), 0.0, 1.0));
  float d = phaseDist / max(p_tight, 1.0) - p_width;
  float dEdge = max(d, max(p_inner - r, r - p_span));
  float body = fillw(dEdge, 0.22);

  // Inner coil c1, outer coil c0, c2 sheen down the centre of the stroke.
  float t = clamp((r - p_inner) / max(p_span - p_inner, 0.01), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.8, t));
  float sheen = 1.0 - smoothstep(0.0, p_width * 0.55, abs(d + p_width));
  col = mix(col, c2, 0.45 * sheen);

  float glow = EDGE * 0.5 * halo(max(dEdge, 0.0), 0.06);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float alpha = mix(body, max(body, glow), soft);
  // Fade cleanly to nothing well inside the quad so a shrinking curl never touches its quad edge.
  alpha *= 1.0 - smoothstep(0.58, 0.7, length(uv));
  return vec4(col, alpha);
}`,
});

// A thin tilted elliptical track marking the path of the gears and confusion curls above the head.
// Thickness is uniform around the ellipse; a glint travels round it in step with the orbiting pieces.
// Uses c0 in front, c1 behind, and c2 for the travelling glint.
export const dizzyOrbit = defineShape({
  name: 'dizzy-orbit',
  about: 'A tilted elliptical orbit line with a travelling glint, in three colour roles.',
  params: {
    /** Horizontal semi-axis in quad units. */
    rx: 0.8,
    /** Perspective squash: vertical semi-axis over horizontal. */
    tilt: 0.36,
    /** Half-width of the orbit line in quad units. */
    width: 0.03,
    /** Whole turns the glint makes over the layer period; 0 holds it still. */
    turns: 1,
    /** Starting phase of the glint in turns. */
    phase: 0,
    /** Opacity on soft themes; flat styles always draw the line solid. */
    strength: 0.72,
  },
  glsl: `// Distance from p to the ellipse with semi-axes a and b, by Newton steps on the quadrant point.
float dizzyEllipse(vec2 p, float a, float b) {
  vec2 q = vec2(abs(p.x), abs(p.y));
  float t = atan(q.y * a, q.x * b);
  for (int i = 0; i < 3; i++) {
    float ct = cos(t);
    float st = sin(t);
    vec2 e = vec2(a * ct, b * st);
    vec2 d = e - q;
    vec2 et = vec2(-a * st, b * ct);
    vec2 ett = vec2(-a * ct, -b * st);
    float f = dot(d, et);
    float df = dot(et, et) + dot(d, ett);
    float den = abs(df) < 1e-4 ? (df < 0.0 ? -1e-4 : 1e-4) : df;
    t -= f / den;
  }
  t = clamp(t, 0.0, 1.5707963);
  vec2 e = vec2(a * cos(t), b * sin(t));
  return length(q - e);
}

vec4 shape(vec2 uv) {
  float a = max(p_rx, 0.05);
  float b = max(a * clamp(p_tilt, 0.1, 0.9), 0.04);
  float dist = dizzyEllipse(uv, a, b);
  float w = max(p_width, PIXEL * 0.9);
  float dBand = dist - w;
  float lineA = fillw(dBand, 0.16);
  float glowA = EDGE * 0.62 * halo(max(dBand, 0.0), w * 2.6 + 0.03);

  // Near arc (bottom of the tilted ring) takes c0; far arc dips toward c1.
  float ang = atan(uv.y / max(b, 0.01), uv.x / max(a, 0.01));
  float front = 1.0 - smoothstep(-0.7, 0.7, sin(ang));
  // A narrow glint runs with the orbit in whole turns so the loop closes.
  float glint = pow(0.5 + 0.5 * cos(ang - 6.2831853 * (p_turns * U + p_phase)), 8.0);

  vec3 col = mix(c1, c0, 0.55 + 0.45 * front);
  col = mix(col, c2, clamp(glint * 0.85, 0.0, 1.0));

  float soft = smoothstep(0.15, 0.45, EDGE);
  float opacity = mix(1.0, p_strength * (0.65 + 0.35 * front), soft);
  float alpha = max(lineA * opacity, glowA * p_strength * (0.55 + 0.45 * front));
  alpha *= 1.0 - smoothstep(0.9, 0.99, length(uv));
  return vec4(col, alpha);
}`,
});
