// Custom shapes for energy.stethoscope-rim-heartbeat: a brushed-metal stethoscope chestpiece, a crawling heartbeat
// light on its rim, and a crisp pulse ring for the diaphragm and ground ripples. Pure role colours, WGSL portable.
import { defineShape } from '../core/define.ts';

/**
 * A front-facing round stethoscope chestpiece: brushed diaphragm face with concentric grooves and a breathing
 * heartbeat sheen, machined outer bezel rim, recessed centre button and an angled stem lug.
 * c0 is the metal face (primary), c1 the darker bezel, lug and grooves (secondary), c2 the polished highlights (accent).
 */
export const chestpiece = defineShape({
  name: 'stethoscope-chestpiece',
  about: 'A round brushed-metal stethoscope chestpiece with a machined bezel, diaphragm grooves, stem lug and a pulsing face sheen.',
  thin: '',
  params: {
    pulse: 0,
    glow: 1,
    seedShift: 0,
  },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float r = length(p);
  float ang = atan(p.y, p.x);
  // Round chestpiece body and angled stem lug exiting toward upper-right.
  float dDisc = r - 0.78;
  vec2 lugDir = normalize(vec2(0.72, 0.69));
  vec2 lugPerp = vec2(-lugDir.y, lugDir.x);
  float along = dot(p, lugDir);
  float across = abs(dot(p, lugPerp));
  float dLug = rbox(vec2(along - 0.83, across), vec2(0.13, 0.115), 0.03);
  float d = min(dDisc, dLug);

  // Brushed radial sheen across the diaphragm face.
  float sheen = 0.5 + 0.5 * cos(ang * 2.0 - 1.15 + p_seedShift);
  float fine = 0.5 + 0.5 * sin(r * 32.0 - ang * 2.0 + p_seedShift);
  float face = clamp(0.2 + 0.46 * sheen + 0.24 * fine, 0.0, 1.0);
  vec3 rgb = mix(c1 * 0.58, c0, face);

  // Diaphragm groove ring and fine brushed outer groove.
  float grooveA = (1.0 - smoothstep(0.007, 0.024, abs(r - 0.52)));
  float grooveB = (1.0 - smoothstep(0.004, 0.014, abs(r - 0.4)));
  rgb = mix(rgb, c1 * 0.52, clamp((grooveA + grooveB * 0.55) * 0.5, 0.0, 0.65));

  // Heartbeat sheen breathing over the diaphragm.
  float hd = r - 0.34;
  float heartRing = exp(-(hd * hd) * 28.0) * clamp(p_pulse, 0.0, 1.6);
  rgb = mix(rgb, c2, clamp(heartRing * 0.52, 0.0, 0.72));

  // Recessed centre button ring and bright centre.
  float hub = (1.0 - smoothstep(0.08, 0.105, r));
  float hubRim = (1.0 - smoothstep(0.105, 0.135, r)) * (1.0 - hub);
  rgb = mix(rgb, c1 * 0.5, clamp(hubRim * 0.8, 0.0, 0.8));
  vec3 hubRgb = mix(c0, c2, 0.5 + 0.4 * clamp(p_pulse, 0.0, 1.0));
  rgb = mix(rgb, hubRgb, hub * 0.92);

  // Soft specular highlight on the upper-left of the face.
  float sg = (1.0 - smoothstep(0.05, 0.3, length(p - vec2(-0.28, 0.33))));
  rgb = mix(rgb, c2, clamp(sg * 0.52, 0.0, 0.72));

  // Recessed seam where the face meets the outer bezel.
  float seam = smoothstep(0.625, 0.645, r) * (1.0 - smoothstep(0.648, 0.668, r));
  rgb = mix(rgb, c1 * 0.42, clamp(seam * 0.85, 0.0, 0.85));

  // Machined outer bezel, polished highlight line and stem lug.
  float bez = smoothstep(0.648, 0.672, r);
  float bezSheen = 0.5 + 0.5 * cos(ang * 2.0 - 0.95 + p_seedShift);
  vec3 bezRgb = mix(c1 * 0.46, mix(c0, c1, 0.35), 0.25 + 0.75 * bezSheen);
  float bezHi = (1.0 - smoothstep(0.005, 0.021, abs(r - 0.722)));
  bezRgb = mix(bezRgb, c2, bezHi * 0.55);
  vec3 lugRgb = mix(c1 * 0.5, c0, 0.42 + 0.25 * smoothstep(-0.1, 0.1, across));
  float lugHi = (1.0 - smoothstep(0.004, 0.021, abs(across - 0.085)));
  lugRgb = mix(lugRgb, c2, lugHi * 0.4);

  float isLug = step(dLug, dDisc);
  rgb = mix(rgb, mix(lugRgb, bezRgb, step(0.66, r)), clamp(bez * 0.95 + isLug * 0.9, 0.0, 0.97));

  float bodyA = fill(d * 1.25);
  vec3 solid = inked(rgb, d * 1.15);
  float haloA = EDGE * halo(max(d, 0.0), 0.16) * clamp(0.16 + 0.36 * p_pulse, 0.05, 0.6) * p_glow;
  vec3 haloRgb = mix(c0, c2, 0.35 + 0.35 * clamp(p_pulse, 0.0, 1.0));
  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 outRgb = (solid * bodyA + haloRgb * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(outRgb, a);
}`,
});

/**
 * A glowing heartbeat light that circles a rim: a thin pulsing rim band all the way round, a bright moving head
 * with a soft trailing comet arc behind it, a hot inner crest and a soft halo/flare.
 * c0 is the base rim band (primary), c1 the trailing chase light (accent), c2 the hot head and crest (core).
 */
export const rimChase = defineShape({
  name: 'stethoscope-rim-chase',
  about: 'A pulsing rim band with a bright heartbeat light and fading comet trail circling around it.',
  thin: 'width',
  params: {
    radius: 0.559,
    width: 0.093,
    head: 0,
    span: 0.4,
    pulse: 0.5,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pix = step(0.0001, PIXEL);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float behind = mod(p_head - ang, 6.2831853);
  float span = max(p_span, 0.03);
  // Trail falls away behind the moving head (clockwise), wrapping at the angle seam.
  float tail = exp(-behind / (span * 0.7)) * (1.0 - smoothstep(span * 0.75, span * 1.15, behind));
  float d1 = behind / 0.18;
  float d2 = (behind - 6.2831853) / 0.18;
  float head = clamp(exp(-(d1 * d1)) + exp(-(d2 * d2)), 0.0, 1.3);
  float chase = clamp(tail + head * 1.25, 0.0, 1.45);
  float beat = clamp(p_pulse, 0.0, 2.0);
  float swell = 0.62 + 0.55 * min(beat, 1.2);
  float wEff = max(PIXEL * 3.0, p_width * swell * (0.78 + 0.3 * chase));
  float d = abs(r - p_radius) - wEff * 0.5;

  float body = fill(d * 2.2);
  float cw = max(wEff * 0.18, PIXEL * 0.6);
  float crest = fill(abs(r - p_radius) - cw) * step(0.001, p_width) * (1.0 - pix);
  float isFlat = step(EDGE, 0.2);
  vec3 baseCol = mix(c0 * 0.55, c0, isFlat);
  vec3 col = mix(mix(baseCol, c1, clamp(chase, 0.0, 1.0)), c2, clamp(head * 0.95, 0.0, 1.0));
  col = mix(col, c2, clamp(crest * 0.72, 0.0, 0.9));
  float inkD = d * max(2.6, 0.3 / max(wEff, 0.016));
  col = mix(inked(col, inkD), col, pix);

  float haloA = EDGE * halo(max(d, 0.0), max(0.05, p_width * 1.4 + 0.035))
    * clamp((0.2 + 0.45 * chase) * (0.55 + 0.6 * min(beat, 1.5)) * p_glow, 0.0, 1.0);
  vec2 hp = vec2(cos(p_head), sin(p_head)) * p_radius;
  vec2 fq = uv - hp;
  float sig = max(0.055, p_width * 1.5);
  float flare = EDGE * exp(-dot(fq, fq) / (sig * sig)) * clamp(head * (0.3 + 0.65 * min(beat, 1.4)) * p_glow, 0.0, 1.0);
  vec3 haloCol = mix(c1, c2, 0.35 + 0.45 * clamp(head, 0.0, 1.0));

  float a = clamp(body + (haloA + flare) * (1.0 - body), 0.0, 1.0);
  vec3 outRgb = (col * body + haloCol * (haloA + flare) * (1.0 - body)) / max(a, 1e-4);
  return vec4(outRgb, a);
}`,
});

/**
 * A crisp heartbeat pulse ring that expands and thins to nothing cleanly in every theme, with a crest line and a
 * soft halo. c0 is the ring body (primary), c1 the inner crest (core).
 */
export const pulseRing = defineShape({
  name: 'stethoscope-pulse-ring',
  about: 'A crisp heartbeat pulse ring with an inner crest and soft halo that thins cleanly away.',
  thin: 'width',
  params: {
    radius: 0.5,
    width: 0.08,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pix = step(0.0001, PIXEL);
  float r = length(uv);
  float live = step(0.001, p_width);
  float wEff = max(PIXEL * 2.6, p_width);
  float d = abs(r - p_radius) - wEff * 0.5;
  float body = fill(d * 2.2) * live;
  float cw = max(wEff * 0.18, PIXEL * 0.55);
  float crest = fill(abs(r - p_radius) - cw) * live * (1.0 - pix);
  vec3 col = mix(c0, c1, clamp(crest * 0.8, 0.0, 0.9));
  float inkD = d * max(2.4, 0.3 / max(wEff, 0.016));
  col = mix(inked(col, inkD), col, pix);
  float haloA = EDGE * halo(max(d, 0.0), max(0.04, p_width * 1.5 + 0.025)) * clamp(0.6 * p_glow, 0.0, 1.0) * live;
  float a = clamp(body + haloA * (1.0 - body), 0.0, 1.0);
  vec3 rgb = (col * body + mix(c0, c1, 0.4) * haloA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
