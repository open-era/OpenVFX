// Custom shapes for ambient.kids-story-circle:
// 1. storyCirclePool: stitched ground mat with a warm lamplight pool and a dashed ring of seats for the children.
// 2. storyCircleChild: a chibi child in a tunic who runs in, sits cross-legged, leans toward the storyteller and claps.
// 3. storyCircleTeller: a seated elder storyteller in a wide-brimmed hat and shawl, one hand sweeping the tale.
// 4. storyCircleFlame: a small teardrop flame with a bright heart that sways as it burns.
import { defineShape } from '../core/define.ts';

/** Stitched round mat flooded with warm lamplight and a dashed ring of seats around the storyteller. */
export const storyCirclePool = defineShape({
  name: 'kids-story-pool',
  about:
    'A stitched round mat flooded with a warm pool of lamplight, a bright inner heart and a dashed ring of seats. ' +
    'c0 paints the warm lamplight pool, c1 the woven mat and c2 the stitched rings, rays and seat dashes.',
  params: {
    /** Warmth and reach of the lamplight pool, 0.3..2. */
    warm: 1,
    /** Radius of the dashed seat ring as a share of the mat, 0.5..0.9. */
    ring: 0.72,
    /** Story-beat pulse 0..1 that widens the pool and brightens its heart. */
    pulse: 0,
    /** Line and stitch thickness scale for flat themes. */
    line: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.985) return vec4(0.0);
  float warm = clamp(p_warm, 0.3, 2.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float line = max(p_line, 0.5);

  float mat = fillw(r - 0.92, 0.5);
  vec3 col = c1;

  // Stitched outer border ring.
  float border = fillw(abs(r - 0.885) - max(0.034 * line, PIXEL * 0.7), 0.12);
  col = mix(col, c2, border);

  // Wide woven accent band between the mat edge and the lamplight pool.
  float band = fillw(abs(r - 0.80) - 0.040 * line, 0.16);
  col = mix(col, c2, band * mat);

  // Warm lamplight tinting the dark mat without drowning the figures.
  float poolR = clamp(0.54 + 0.08 * warm + 0.03 * pulse, 0.48, 0.82);
  float pool = fillw(r - poolR, 0.4);
  vec3 poolCol = mix(c1, c0, 0.16 + 0.10 * clamp(warm - 0.4, 0.0, 1.4) + 0.06 * pulse);
  col = mix(col, poolCol, pool * (1.0 - band * 0.75));

  // Warm inner heart of lamplight and its primary ring around the lamp base.
  float heart = fillw(r - (0.24 + 0.035 * warm), 0.25);
  col = mix(col, c2, heart * 0.9);
  float heartRing = fillw(abs(r - (0.26 + 0.035 * warm)) - max(0.026 * line, PIXEL * 0.65), 0.09);
  col = mix(col, c0, heartRing * 0.95);

  // Spokes of warm light from the heart out toward the seats.
  float ang = atan(uv.y, uv.x);
  float a8 = abs(fract(ang / 6.2831853 * 6.0 + 0.5) - 0.5) / 6.0 * 6.2831853 * r;
  float ray = fillw(a8 - max(0.026 * line, PIXEL * 0.5), 0.08) * pool * (1.0 - heart * 0.7);
  col = mix(col, c2, ray * 0.6);

  // Dashed ring of seats where the children sit around the teller.
  float dash = step(0.42, fract(ang / 6.2831853 * 16.0 + 0.5));
  float seat = fillw(abs(r - p_ring) - max(0.024 * line, PIXEL * 0.62), 0.09);
  col = mix(col, c2, seat * dash * mat);

  col = inked(col, r - 0.92);

  // Soft outer lamplight halo only in soft themes, gone before the quad edge.
  float haloA = clamp(EDGE, 0.0, 1.0) * halo(max(r - 0.88, 0.0), 0.10) * (0.22 + 0.30 * warm);
  vec3 haloCol = mix(c1, c0, 0.45);
  vec3 outCol = mix(haloCol, col, mat);
  float outA = mat + haloA * (1.0 - mat);
  return vec4(outCol, outA);
}`,
});

/** A chibi child in a tunic who runs in, sits cross-legged, leans in and claps along with the story. */
export const storyCircleChild = defineShape({
  name: 'kids-story-child',
  about:
    'A round-headed child in a little tunic with swinging legs, arms and scarf, sitting cross-legged and clapping. ' +
    'c0 paints the tunic and sleeves, c1 the legs, hair, collar and face marks, c2 the face and hands.',
  params: {
    /** Seated pose, 0 standing/running to 1 cross-legged. */
    sit: 0,
    /** Running leg and arm swing, -1..1. */
    stride: 0,
    /** Lean toward the storyteller, -1..1 (signed across the screen). */
    lean: 0,
    /** Raise hands together to clap, 0..1. */
    clap: 0,
    /** Gentle seated sway, -1..1. */
    sway: 0,
  },
  glsl: `float sdSegC(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdCircC(vec2 p, vec2 c, float r) { return length(p - c) - r; }
vec4 shape(vec2 uv) {
  float ground = -0.86;
  float ss = clamp(p_sit, 0.0, 1.0);
  ss = ss * ss * (3.0 - 2.0 * ss);
  float stride = clamp(p_stride, -1.0, 1.0);
  float clap = clamp(p_clap, 0.0, 1.0);
  float sway = clamp(p_sway, -1.0, 1.0);
  float lean = clamp(p_lean, -1.0, 1.0);

  // Lean and rock about the feet.
  vec2 v = uv;
  float tilt = lean * 0.34 + sway * 0.10;
  v.x -= tilt * (uv.y - ground);

  // Limbs stay at least one art pixel thick in pixel themes.
  float lw = max(0.100, PIXEL * 0.78);
  float aw = max(0.088, PIXEL * 0.68);

  float hipY = mix(-0.10, -0.40, ss);
  float shY = mix(0.24, 0.04, ss) + 0.015 * sway;
  float headY = mix(0.50, 0.32, ss) + 0.025 * sway;
  vec2 headC = vec2(0.05 * sway, headY);

  // Legs: swinging run stride standing, folded cross-legged when seated.
  vec2 hipL = vec2(-0.09, hipY);
  vec2 hipR = vec2(0.09, hipY);
  vec2 knL = mix(vec2(-0.11 + 0.03 * stride, -0.48 + 0.05 * max(0.0, stride)), vec2(-0.34, -0.60), ss);
  vec2 knR = mix(vec2(0.11 + 0.03 * stride, -0.48 + 0.05 * max(0.0, -stride)), vec2(0.34, -0.60), ss);
  vec2 ftL = mix(vec2(-0.11 + 0.05 * stride, ground + 0.02 + 0.10 * max(0.0, stride)), vec2(0.10, -0.68), ss);
  vec2 ftR = mix(vec2(0.11 + 0.05 * stride, ground + 0.02 + 0.10 * max(0.0, -stride)), vec2(-0.10, -0.68), ss);
  float legL = min(sdSegC(v, hipL, knL, lw, lw * 0.9), sdSegC(v, knL, ftL, lw * 0.9, lw * 0.82));
  float legR = min(sdSegC(v, hipR, knR, lw, lw * 0.9), sdSegC(v, knR, ftR, lw * 0.9, lw * 0.82));
  float legs = min(legL, legR);

  // Tunic torso and scarf collar.
  float torso = sdSegC(v, vec2(0.0, hipY - 0.01), vec2(0.0, shY), 0.25, 0.19);
  float collar = sdCircC(v, vec2(0.0, shY + 0.05), 0.14);

  // Arms: swing while running, rest on the knees seated, clap together at the story beats.
  vec2 shL = vec2(-0.17, shY + 0.02);
  vec2 shR = vec2(0.17, shY + 0.02);
  vec2 runHandL = vec2(-0.27 + 0.10 * stride, -0.04 - 0.05 * max(0.0, stride));
  vec2 runHandR = vec2(0.27 + 0.10 * stride, -0.04 - 0.05 * max(0.0, -stride));
  vec2 sitHandL = vec2(-0.28, -0.30);
  vec2 sitHandR = vec2(0.28, -0.30);
  vec2 clapHandL = vec2(-(0.075 + 0.13 * (1.0 - clap)), 0.09);
  vec2 clapHandR = vec2(0.075 + 0.13 * (1.0 - clap), 0.09);
  vec2 handL = mix(mix(runHandL, sitHandL, ss), clapHandL, clap);
  vec2 handR = mix(mix(runHandR, sitHandR, ss), clapHandR, clap);
  float armL = sdSegC(v, shL, handL, aw, aw * 0.86);
  float armR = sdSegC(v, shR, handR, aw, aw * 0.86);
  float arms = min(armL, armR);
  float hands = min(sdCircC(v, handL, aw * 1.05), sdCircC(v, handR, aw * 1.05));

  // Big round head, hair cap and tuft, eyes and mouth.
  float headR = 0.215;
  float head = sdCircC(v, headC, headR);
  float hair = max(sdCircC(v, headC + vec2(0.0, 0.03), headR + 0.022), (headC.y - 0.015) - v.y);
  hair = min(hair, sdCircC(v, headC + vec2(0.07, headR + 0.03), 0.062));
  float er = max(0.028, PIXEL * 0.38);
  float mr = max(0.024, PIXEL * 0.32);
  float eyes = min(sdCircC(v, headC + vec2(-0.075, 0.015), er), sdCircC(v, headC + vec2(0.075, 0.015), er));
  float mouth = sdCircC(v, headC + vec2(0.0, -0.075), mr);
  float marks = min(eyes, mouth);

  float d = min(min(min(torso, arms), legs), min(min(head, hands), hair));

  vec3 col = c0;
  col = mix(col, c1, fillw(legs, 0.2));
  col = mix(col, c0, fillw(torso, 0.22));
  col = mix(col, c2, fillw(arms, 0.2));
  col = mix(col, c2, fillw(collar, 0.14));
  col = mix(col, c2, fillw(head, 0.2));
  col = mix(col, c1, fillw(hair, 0.16));
  col = mix(col, c2, fillw(hands, 0.13));
  col = mix(col, c1, fillw(marks, 0.05));
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

/** A seated elder storyteller in a wide-brimmed hat and shawl, one hand sweeping as the tale is told. */
export const storyCircleTeller = defineShape({
  name: 'kids-story-teller',
  about:
    'A seated elder storyteller in a wide straw hat and draped shawl, one hand resting on a knee and the other sweeping up with the tale. ' +
    'c0 paints the robe and sleeves, c1 the hat, beard, legs and face marks, c2 the face, hands and shawl trim.',
  params: {
    /** Sweeping gesture of the right hand, 0 resting to 1 raised. */
    gesture: 0,
    /** Sideways lean of the upper body, -1..1. */
    lean: 0,
    /** Head nod and tilt, -1..1. */
    nod: 0,
    /** Gentle breathing swell, -1..1. */
    breath: 0,
  },
  glsl: `float sdSegT(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdCircT(vec2 p, vec2 c, float r) { return length(p - c) - r; }
vec4 shape(vec2 uv) {
  float ground = -0.86;
  float g = clamp(p_gesture, 0.0, 1.0);
  float lean = clamp(p_lean, -1.0, 1.0);
  float nod = clamp(p_nod, -1.0, 1.0);
  float breath = clamp(p_breath, -1.0, 1.0);

  vec2 v = uv;
  v.x -= lean * 0.13 * (uv.y - ground);

  float lw = max(0.09, PIXEL * 0.72);
  float aw = max(0.085, PIXEL * 0.66);

  float shY = 0.18 + 0.015 * breath;
  vec2 headC = vec2(0.055 * nod, 0.50 + 0.012 * breath + 0.03 * abs(nod));

  // Crossed legs peeking from under the robe.
  float kneeL = sdCircT(v, vec2(-0.46, -0.62), 0.20);
  float kneeR = sdCircT(v, vec2(0.46, -0.62), 0.20);
  float feet = min(sdCircT(v, vec2(-0.12, -0.70), 0.13), sdCircT(v, vec2(0.12, -0.70), 0.13));
  float legs = min(min(kneeL, kneeR), feet);

  // Long robe from the seated base up to the shoulders, kept inside the quad.
  float robe = sdSegT(v, vec2(0.0, -0.52), vec2(0.0, shY), 0.42, 0.29);

  // Wide shawl across the shoulders with two hanging ends.
  float shawl = sdSegT(v, vec2(-0.28, shY + 0.10), vec2(0.28, shY + 0.10), 0.095, 0.095);
  shawl = min(shawl, sdSegT(v, vec2(-0.10, shY + 0.06), vec2(0.02, -0.16), 0.085, 0.045));
  shawl = min(shawl, sdSegT(v, vec2(0.12, shY + 0.06), vec2(0.06, -0.10), 0.085, 0.045));

  // Resting arm on the left knee.
  vec2 shL = vec2(-0.27, shY + 0.02);
  vec2 elL = vec2(-0.46, -0.16);
  vec2 haL = vec2(-0.32, -0.50);
  float armL = min(sdSegT(v, shL, elL, aw, aw * 0.9), sdSegT(v, elL, haL, aw * 0.9, aw * 0.82));

  // Sweeping right arm rises and opens with the gesture.
  vec2 shR = vec2(0.27, shY + 0.02);
  vec2 elR = mix(vec2(0.44, -0.14), vec2(0.52, 0.06), g);
  vec2 haR = mix(vec2(0.34, -0.44), vec2(0.60, 0.30), g);
  float armR = min(sdSegT(v, shR, elR, aw, aw * 0.9), sdSegT(v, elR, haR, aw * 0.9, aw * 0.82));
  float arms = min(armL, armR);
  float hands = min(sdCircT(v, haL, aw * 1.05), sdCircT(v, haR, aw * 1.05));

  // Head, wide-brimmed hat with pointed crown, beard and face.
  float headR = 0.185;
  float head = sdCircT(v, headC, headR);
  vec2 hatC = headC + vec2(0.0, 0.14);
  float brim = (length((v - hatC) / vec2(0.46, 0.095)) - 1.0) * 0.095;
  float crown = sdSegT(v, hatC + vec2(0.0, 0.01), hatC + vec2(0.0, 0.22), 0.23, 0.035);
  float hat = min(brim, crown);
  float beard = sdSegT(v, headC + vec2(0.0, -0.10), headC + vec2(0.0, -0.30), 0.135, 0.07);
  float er = max(0.026, PIXEL * 0.36);
  float eyes = min(sdCircT(v, headC + vec2(-0.065, 0.02), er), sdCircT(v, headC + vec2(0.065, 0.02), er));
  float brow = min(
    sdSegT(v, headC + vec2(-0.10, 0.085), headC + vec2(-0.04, 0.10), 0.018, 0.018),
    sdSegT(v, headC + vec2(0.04, 0.10), headC + vec2(0.10, 0.085), 0.018, 0.018));
  float mouth = sdCircT(v, headC + vec2(0.0, -0.075), mix(0.018, 0.040, g));
  float features = min(min(eyes, brow), mouth);

  float robeBody = min(robe, arms);
  float d = min(min(min(robeBody, legs), hat), min(min(head, hands), beard));

  vec3 col = c0;
  col = mix(col, c1, fillw(legs, 0.2));
  col = mix(col, c0, fillw(robe, 0.24));
  col = mix(col, c2, fillw(arms, 0.22));
  col = mix(col, c2, fillw(shawl, 0.14));
  col = mix(col, c2, fillw(head, 0.2));
  col = mix(col, c1, fillw(beard, 0.16));
  col = mix(col, c2, fillw(hat, 0.18));
  col = mix(col, c2, fillw(hands, 0.13));
  col = mix(col, c1, fillw(features, 0.05));
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

/** A small warm teardrop flame with a bright heart that sways as it burns. */
export const storyCircleFlame = defineShape({
  name: 'kids-story-flame',
  about:
    'A small teardrop flame with a bright heart and a leaning tip that flickers as it burns. ' +
    'c0 paints the hot heart, c1 the outer flame and c2 the base glow.',
  params: {
    /** Flicker 0..1 that stretches and bends the flame. */
    flick: 0,
    /** Sideways lean of the tip, -1..1. */
    lean: 0,
  },
  glsl: `float sdSegF(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  float f = clamp(p_flick, 0.0, 1.0);
  float lean = clamp(p_lean, -1.0, 1.0);
  float w = 0.64 + 0.16 * f;
  vec2 v = uv;

  float base = (length((v - vec2(0.0, -0.34)) / vec2(0.46 * w, 0.52)) - 1.0) * 0.46;
  float tip = sdSegF(v, vec2(0.0, -0.22), vec2(0.32 * lean + 0.10 * f, 0.62 + 0.08 * f), 0.42 * w, 0.03);
  float outer = min(base, tip);

  float innerBase = (length((v - vec2(0.0, -0.36)) / vec2(0.24 * w, 0.28)) - 1.0) * 0.24;
  float innerTip = sdSegF(v, vec2(0.0, -0.28), vec2(0.22 * lean + 0.06 * f, 0.34 + 0.05 * f), 0.20 * w, 0.03);
  float inner = min(innerBase, innerTip);

  vec3 col = mix(c1, c0, fillw(inner, 0.14));
  float wickGlow = fillw(base + 0.10, 0.2) * (1.0 - fillw(inner, 0.14)) * 0.4;
  col = mix(col, c2, wickGlow);
  return vec4(inked(col, outer), fillw(outer, 0.30));
}`,
});
