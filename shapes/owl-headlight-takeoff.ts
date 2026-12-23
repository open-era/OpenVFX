import { defineShape } from '../core/define.ts';

/** The perched owl's body: rounded torso, speckled breast, fanned tail and gripping talons that crouch and push off. */
export const headlightOwl = defineShape({
  name: 'headlight-owl',
  about: 'A crouching owl torso with speckled breast, fanned tail and talons pushing off the perch.',
  params: { crouch: 0, legs: 1, tail: 0.4 },
  glsl: `float owlSeg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
float owlOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float crouch = p_crouch;
  vec2 bc = vec2(0.0, 0.18 - 0.13 * crouch);
  vec2 br = vec2(0.36 + 0.06 * crouch, 0.44 - 0.12 * crouch);
  vec2 bp = q - bc;
  float body = owlOval(bp, br);
  vec2 mp = q - (bc + vec2(0.0, 0.14));
  float mantle = owlOval(mp, vec2(br.x + 0.05, br.y * 0.72));
  float tailLen = 0.22 + 0.16 * p_tail;
  vec2 tp = q - vec2(0.0, -0.18 - 0.80 * tailLen);
  float tail = owlOval(tp, vec2(0.17 + 0.15 * p_tail, tailLen));
  float footY = -0.20 - mix(0.10, 0.56, p_legs);
  vec2 lq = vec2(abs(q.x), q.y);
  float leg = owlSeg(lq, vec2(0.14, -0.14), vec2(0.165, footY)) - 0.062;
  float t1 = owlSeg(lq, vec2(0.165, footY), vec2(0.07, footY - 0.055)) - 0.030;
  float t2 = owlSeg(lq, vec2(0.165, footY), vec2(0.255, footY - 0.035)) - 0.030;
  float t3 = owlSeg(lq, vec2(0.165, footY), vec2(0.175, footY - 0.085)) - 0.032;
  float talon = min(leg, min(t1, min(t2, t3)));
  float d = min(min(body, tail), talon);

  vec3 col = mix(c1, c0, smoothstep(-0.42, 0.46, q.y - bc.y));
  float bib = owlOval(bp - vec2(0.0, 0.01), vec2(br.x * 0.74, br.y * 0.80));
  vec3 bibc = mix(c0, c2, 0.34);
  col = mix(col, bibc, fillw(bib, 0.35));
  for (int i = 0; i < 3; i++) {
    float row = float(i);
    vec2 f = vec2(abs(bp.x) - 0.062 * mod(row, 2.0), bp.y + 0.17 - row * 0.105);
    f.x = abs(mod(f.x + 0.064, 0.128) - 0.064);
    float barb = owlSeg(f, vec2(0.0, -0.020), vec2(0.040, 0.014)) - 0.013;
    col = mix(col, c1 * 0.62, fillw(max(barb, abs(bp.x) - 0.19), 0.05));
  }
  vec3 backc = mix(c1 * 0.82, mix(c1, c2, 0.22), smoothstep(-0.1, 0.35, mp.y));
  col = mix(col, backc, fillw(mantle, 0.25) * 0.9);
  float tailT = tp.y / max(tailLen, 0.01);
  vec3 tailc = mix(c1, c0, smoothstep(-0.05, 0.09, tailT));
  float band = abs(fract((tailT + 0.5) * 2.4) - 0.5);
  tailc = mix(tailc, c1 * 0.55, fillw(band * 0.2 - 0.045, 0.05));
  tailc = mix(tailc, c2, fillw(owlOval(tp, vec2(0.11 + 0.1 * p_tail, tailLen - 0.07)), 0.15) * 0.4);
  col = mix(col, tailc, fillw(tail, 0.2));
  col = mix(col, mix(c0, c2, 0.55), fillw(leg, 0.07));
  col = mix(col, c2, fillw(min(t1, min(t2, t3)), 0.05));
  return vec4(inked(col, d * 1.6), fillw(d, 0.3));
}`,
});

/** The owl's head: tufted skull, heart-shaped facial disc, round eyes turned on the lights, and a hooked bill. */
export const headlightHead = defineShape({
  name: 'headlight-head',
  about: 'A tufted owl head with a facial disc and big round eyes that turns toward the light before takeoff.',
  params: { turn: 0, tufts: 1 },
  glsl: `float owlOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float turn = p_turn;
  vec2 hq = q - vec2(0.05 * turn, 0.0);
  vec2 aq = vec2(abs(hq.x), hq.y);
  float hood = owlOval(hq - vec2(0.0, 0.02), vec2(0.52 - 0.035 * abs(turn), 0.47));
  float crest = max(abs(aq.x - 0.33 - 0.22 * aq.y) - (0.13 - 0.27 * aq.y / max(p_tufts, 0.4)), 0.11 - aq.y);
  float head = min(hood, crest);
  vec2 fq = q - vec2(0.085 * turn, 0.0);
  vec2 fside = vec2(abs(fq.x), fq.y);
  float disc = min(owlOval(fq - vec2(0.20, 0.00), vec2(0.31, 0.345)),
    owlOval(fq + vec2(0.20, 0.00), vec2(0.31, 0.345)));
  float seam = min(owlOval(fq - vec2(0.20, 0.00), vec2(0.255, 0.30)),
    owlOval(fq + vec2(0.20, 0.00), vec2(0.255, 0.30)));
  vec2 eye = fside - vec2(0.205, 0.015);
  float ring = length(eye) - 0.162;
  float iris = length(eye) - 0.122;
  float pupil = length(eye - vec2(0.030 * turn, 0.010)) - 0.066;
  float glint = length(eye - vec2(0.030 * turn - 0.038, 0.048)) - 0.023;
  vec2 bq = q - vec2(0.085 * turn, 0.0);
  float billY = clamp((bq.y + 0.34) / 0.19, 0.0, 1.0);
  float bill = max(abs(bq.x) - 0.090 * billY, max(-(bq.y + 0.35), bq.y + 0.14));

  vec3 col = mix(c1 * 0.72, c0, smoothstep(-0.40, 0.42, hq.y));
  col = mix(col, c2, fillw(abs(head + 0.045) - 0.018, 0.05) * smoothstep(-0.22, 0.24, hq.y) * 0.5);
  vec3 discc = mix(c2 * 0.78, c2, smoothstep(-0.32, 0.30, fq.y));
  col = mix(col, discc, fillw(disc, 0.3));
  col = mix(col, c1 * 0.70, fillw(seam, 0.15) * 0.4);
  float brow = min(owlOval(fq - vec2(0.205, 0.215), vec2(0.21, 0.058)),
    owlOval(fq + vec2(0.205, 0.215), vec2(0.21, 0.058)));
  col = mix(col, c1, fillw(brow, 0.08));
  col = mix(col, c1 * 0.62, fillw(ring, 0.12));
  col = mix(col, c0, fillw(iris, 0.10));
  col = mix(col, c2 * 0.60, fillw(iris + 0.014, 0.08) * 0.45);
  col = mix(col, c0 * 0.10, fillw(pupil, 0.08));
  col = mix(col, mix(c2, c0, 0.70), fillw(glint, 0.03));
  col = mix(col, mix(c0, c2, 0.35), fillw(bill, 0.07));
  return vec4(inked(col, head * 1.6), fillw(head, 0.3));
}`,
});

/** One wing, mirrored by side: folded down along the body, or fanned out into a beating flight wing. */
export const headlightWing = defineShape({
  name: 'headlight-wing',
  about: 'A barred wing that hangs folded on the perch and fans its primaries wide to flap.',
  params: { side: 1, open: 0, beat: 0, spread: 1 },
  glsl: `float quill(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  float k = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - k * v) - r * (1.0 - 0.55 * k * k);
}
float owlOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  vec2 sh = vec2(-0.50, 0.06);
  float open = p_open;
  float d = 2.0;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    float f = float(i) / 7.0;
    float openAng = mix(-0.72, 0.34, f) - 0.16 * p_beat * (0.30 + 0.70 * f);
    float foldAng = -1.42 + 0.27 * f;
    float ang = mix(foldAng, openAng, open);
    float len = mix(0.72, 0.84, open) * (0.90 + 0.28 * f) * (0.92 + 0.10 * p_spread);
    vec2 root = sh + mix(vec2(0.02, 0.06 * f), vec2(0.04 + 0.36 * f, 0.02 + 0.14 * f), open);
    vec2 tip = root + vec2(cos(ang), sin(ang)) * len;
    float feather = quill(q, root, tip, 0.115);
    float band = clamp(length(q - root) / length(tip - root), 0.0, 1.0);
    float bars = smoothstep(0.64, 0.68, band) - smoothstep(0.78, 0.82, band);
    vec3 vane = mix(c1 * 0.85, c0, 0.30 + 0.55 * bars);
    vane = mix(vane, c2, 0.75 * smoothstep(0.88, 0.96, band));
    col = mix(col, vane, fillw(feather, 0.13));
    d = min(d, feather);
  }
  vec2 armC = mix(vec2(-0.26, -0.12), vec2(-0.10, 0.16), open);
  vec2 armR = mix(vec2(0.20, 0.44), vec2(0.46, 0.18), open);
  float arm = owlOval(q - armC, armR);
  vec3 cover = mix(c1 * 0.80, c0, smoothstep(-0.2, 0.35, q.y - armC.y));
  cover = mix(cover, c2, fillw(owlOval(q - armC - vec2(0.02, 0.02), armR * vec2(0.62, 0.50)), 0.12) * 0.45);
  col = mix(col, cover, fillw(arm, 0.24));
  d = min(d, arm);
  return vec4(inked(col, 2.0 * d), fillw(d, 0.22));
}`,
});

/** A pair of headlight cones widening through the night haze, hottest right in front of the lamp. */
export const headBeam = defineShape({
  name: 'headlight-beam',
  about: 'A cone of headlight widening through the dark, hot at the lamp and fading into haze.',
  params: { aperture: 0.03, width: 0.42, rise: 1.02, drop: -0.80, fold: 1, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float axis = p_drop + p_rise * t;
  float halfW = (p_aperture + (p_width - p_aperture) * pow(t, 0.92)) * p_fold;
  float y = uv.y - axis;
  float d = abs(y) - halfW;
  float q = y / max(halfW, 0.001);
  float near = 1.0 - smoothstep(0.0, 0.22, t);
  float far = 1.0 - smoothstep(0.70, 0.99, t);
  float streak = vnoise(vec2(t * 9.0 - T * 0.35, q * 2.4 + PLAY * 7.0));
  if (EDGE < 0.2) {
    float farFlat = 1.0 - smoothstep(0.55, 0.95, t);
    float hw = halfW * 0.40 * farFlat;
    float od = abs(y) - hw;
    float id = abs(y) - hw * 0.48;
    vec3 wedge = mix(c1, c0, fillw(id, 0.10));
    wedge = mix(wedge, c2, near * 0.85);
    return vec4(wedge, fillw(od, 0.12));
  }
  float inside = 1.0 - smoothstep(0.35, 1.0, abs(q));
  float core = exp(-q * q * 6.0);
  vec3 rgb = mix(c1, c0, 0.30 + 0.45 * t + 0.15 * (1.0 - streak));
  rgb = mix(rgb, c2, clamp(core * 0.32 + near * 0.72, 0.0, 0.9));
  float a = inside * (0.13 + 0.09 * streak + 0.16 * core + near * 0.38) * p_power * far;
  a *= smoothstep(0.0, 0.05, t);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/** A bright headlight lens with a hot core and short glare spikes. */
export const headLamp = defineShape({
  name: 'headlight-lamp',
  about: 'A bright projector lens with a hot core and short horizontal and vertical glare.',
  params: { flare: 1, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q);
  float lens = r - 0.42;
  float hbar = max(abs(q.y) - 0.055 * max(0.0, 1.0 - abs(q.x) * 0.55), abs(q.x) - 0.96 * p_flare) - 0.015;
  float vbar = max(abs(q.x) - 0.045, abs(q.y) - 0.78 * p_flare) - 0.015;
  float spike = min(hbar, vbar);
  float core = r - 0.22;
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.20, 0.44, r)));
  col = mix(col, c2, (1.0 - smoothstep(0.05, 0.30, r)));
  if (EDGE < 0.2) {
    float a = max(fillw(lens, 0.28), fillw(spike, 0.05));
    return vec4(inked(col, min(lens, spike) * 2.0), a);
  }
  float a = max(fillw(lens, 0.28), fillw(spike, 0.05) * 0.7);
  float glowA = halo(max(lens, 0.0), 0.62) * 0.85;
  col = mix(col, c2, fillw(core, 0.15) * 0.8);
  return vec4(col, clamp(a + glowA * (1.0 - a), 0.0, 1.0) * p_power);
}`,
});

/** Two overlapping pools of headlight thrown across the ground on either side of the perch. */
export const headPool = defineShape({
  name: 'headlight-pool',
  about: 'Twin patches of headlight spread across the ground with bright spots near the lamps.',
  params: { spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, abs(uv.y));
  float sep = 0.478 * p_spread;
  vec2 pc = p - vec2(0.02, sep);
  float pool = (length(pc / vec2(0.82, 0.24)) - 1.0) * 0.24;
  vec2 lc = p - vec2(-0.78, sep + 0.01);
  float lampPool = (length(lc / vec2(0.20, 0.15)) - 1.0) * 0.15;
  vec2 sc = p - vec2(-0.10, 0.0);
  float spill = (length(sc / vec2(0.62, 0.66)) - 1.0) * 0.62;
  float d = min(pool, spill);
  if (EDGE < 0.2) {
    vec2 pp = vec2(uv.x, abs(uv.y));
    float flatPool = (length((pp - vec2(0.02, sep)) / vec2(0.76, 0.17)) - 1.0) * 0.17;
    vec3 flatc = mix(c1, c0, clamp(0.55 - pc.x * 0.45, 0.0, 1.0));
    flatc = mix(flatc, c2, fillw(lampPool, 0.15) * 0.85);
    return vec4(inked(flatc, flatPool * 2.0), fillw(flatPool, 0.22));
  }
  float hot = max(fillw(pool, 0.25), fillw(lampPool, 0.16));
  float soft = fillw(spill, 0.5) * 0.16 + halo(max(pool, 0.0), 0.18) * 0.20;
  float win = (1.0 - smoothstep(0.86, 0.97, max(abs(uv.x), abs(uv.y))));
  float a = clamp(soft + hot * 0.30, 0.0, 1.0) * win;
  vec3 rgb = mix(c1, c0, clamp(0.55 - pc.x * 0.45, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(fillw(lampPool, 0.16) * 0.55, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
