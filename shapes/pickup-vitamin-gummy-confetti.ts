// Custom shapes for pickup.vitamin-gummy-confetti: translucent gummy octopus, tipped sweet bowl, and sloping counter.
// All GLSL converts cleanly to WGSL (bounded loops <= 8, finite math, pure role colours).
import { defineShape } from '../core/define.ts';

/**
 * A cute translucent vitamin-gummy octopus with a plump glossy dome head and five curling, flicking tentacles.
 * c0 is main gummy body (primary), c1 subsurface depth/shadow (secondary), c2 tentacle tips & stripes (accent).
 */
export const gummyOctopus = defineShape({
  name: 'pickup-gummy-octopus',
  about: 'A translucent glossy vitamin-gummy octopus with five loosely flicking tentacles and rubbery squash.',
  thin: '',
  params: {
    size: 1,
    flick: 1,
    wobble: 0,
    squash: 0,
    gloss: 1,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float segDist(vec2 p, vec2 a, vec2 b, out float h) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float sc = max(0.001, p_size);
  // Rubbery squash-and-stretch on bounce impact.
  float sx = 1.0 + 0.26 * p_squash;
  float sy = max(0.65, 1.0 - 0.22 * p_squash);
  vec2 q = vec2(uv.x / (sc * sx), uv.y / (sc * sy));

  // Plump gummy dome head slightly above centre.
  vec2 hp = q - vec2(0.0, 0.22);
  float dHead = length(hp * vec2(1.02, 0.94)) - 0.36;

  // Five plump, chewy curling gummy tentacles fanning downward and whipping loosely with wobble * flick.
  float dTent = 1e3;
  float tipMask = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i) - 2.0; // -2, -1, 0, 1, 2
    float baseAng = fi * 0.45;
    float sway = sin(p_wobble + fi * 1.18) * 0.25 * p_flick;
    float curl = cos(p_wobble * 1.15 + fi * 0.95) * 0.22 * p_flick;
    vec2 a = vec2(sin(baseAng) * 0.24, -0.02);
    vec2 mid = a + vec2(sin(baseAng + sway) * 0.27, -cos(baseAng * 0.65) * 0.27);
    vec2 tip = mid + vec2(sin(baseAng + sway * 1.4 + curl) * 0.26, -cos(baseAng * 0.55 + sway * 0.45) * 0.21 + abs(fi) * 0.05);

    float h1;
    float h2;
    float seg1 = segDist(q, a, mid, h1) - mix(0.135, 0.105, h1);
    float seg2 = segDist(q, mid, tip, h2) - mix(0.105, 0.076, h2);
    float dt = min(seg1, seg2);
    if (dt < dTent) {
      dTent = dt;
      tipMask = seg2 < seg1 ? (0.45 + 0.55 * h2) : (0.45 * h1);
    }
  }

  float d = smin(dHead, dTent, 0.12) * sc;
  float bodyA = fill(d) * step(0.08, p_size);

  // Translucent gummy shading: bright sugary inner core, deeper chewy rim, accent tint along tentacle tips.
  float inner = clamp(smoothstep(0.0, -0.26 * sc, d), 0.0, 1.0);
  float rim = clamp(1.0 - inner, 0.0, 1.0);
  float isTent = (1.0 - smoothstep(-0.14, 0.06, q.y));
  vec3 gummy = mix(c1, c0, 0.36 + 0.64 * inner);
  // Rich accent tint along the plump curling tentacles and tips so 3-colour palettes shine.
  gummy = mix(gummy, c2, clamp(isTent * (0.34 + 0.52 * tipMask), 0.0, 0.82));

  // Cute subtle candy eye dimples on the dome.
  float eyeL = length(q - vec2(-0.12, 0.20));
  float eyeR = length(q - vec2(0.14, 0.20));
  float eyes = (1.0 - smoothstep(0.03, 0.06, min(eyeL, eyeR)));
  gummy = mix(gummy, c1 * 0.38, eyes * 0.78);

  // Wet-glossy specular highlight bean on upper-left of the gummy dome.
  vec2 sp = (q - vec2(-0.12, 0.35)) * rot2(0.55);
  float spec = (1.0 - smoothstep(0.03, 0.14, length(sp * vec2(1.0, 1.85))));
  float specDot = (1.0 - smoothstep(0.015, 0.065, length(q - vec2(0.06, 0.42))));
  float sheen = clamp((spec + specDot * 0.7) * (0.55 + 0.45 * p_gloss), 0.0, 1.0);
  vec3 hiRgb = mix(c0, vec3(1.0), 0.64);
  gummy = mix(gummy, hiRgb, sheen * 0.75);
  gummy = mix(gummy, c2, rim * 0.24 * clamp(p_gloss, 0.4, 1.4));

  // Keep ink outline crisp and thin enough that chubby tentacles stay coloured inside in flat themes.
  vec3 solidRgb = inked(gummy, d * 1.35);

  // Soft translucent candy glow halo in soft themes.
  float softHalo = EDGE * halo(max(d, 0.0), 0.22 * p_gloss) * clamp(0.42 * p_gloss, 0.15, 0.75) * step(0.08, p_size);
  vec3 haloRgb = mix(c0, c2, 0.35 * isTent);

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + haloRgb * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A small tilted sweet bowl sitting at the top of the counter that tips forward to spill the gummy octopus.
 * c0 is bowl body (secondary), c1 decorative rim & interior (accent), c2 ceramic gloss highlight (core/primary).
 */
export const tippedBowl = defineShape({
  name: 'pickup-gummy-bowl',
  about: 'A small rounded sweet bowl with a flared rim that tips forward to spill gummy treats.',
  thin: '',
  params: {
    size: 1,
    gloss: 1,
  },
  glsl: `float bowlSdf(vec2 p) {
  // Deep rounded sweet-bowl basin clipped cleanly at y <= 0.22 with a flat foot underneath.
  float outerR = length(p * vec2(0.88, 1.02) - vec2(0.0, 0.14)) - 0.60;
  float topCut = p.y - 0.22;
  float foot = -p.y - 0.46;
  float basin = max(max(outerR, topCut), foot);

  // Flared lip ring along the top rim (y near 0.22).
  vec2 rp = abs(p - vec2(0.0, 0.22)) - vec2(0.62, 0.065);
  float rim = length(max(rp, 0.0)) + min(max(rp.x, rp.y), 0.0) - 0.045;
  return min(basin, rim);
}
vec4 shape(vec2 uv) {
  float sc = max(0.001, p_size);
  vec2 q = uv / sc;
  float d = bowlSdf(q) * sc;
  float bodyA = fill(d) * step(0.1, p_size);

  // Curved ceramic shading: lighter on top-left face, deeper underneath, accent stripe under the rim.
  float lit = (1.0 - smoothstep(-0.45, 0.55, q.x * 0.7 - q.y * 0.6));
  float rimBand = smoothstep(0.04, 0.14, q.y) * (1.0 - smoothstep(0.18, 0.28, q.y));
  float topLip = smoothstep(0.13, 0.22, q.y);
  vec3 body = c0 * mix(0.44, 0.88, lit);
  body = mix(body, c1, clamp(rimBand * 0.72 + topLip * 0.35, 0.0, 0.85));

  // Crisp glossy streak on the curved ceramic belly.
  float streak = (1.0 - smoothstep(0.02, 0.12, length((q - vec2(-0.22, -0.06)) * vec2(1.6, 0.85))));
  body = mix(body, c2, clamp(streak * 0.68 * p_gloss + topLip * lit * 0.35, 0.0, 0.85));

  vec3 solidRgb = inked(body, d);
  float softHalo = EDGE * halo(max(d, 0.0), 0.16) * 0.25 * clamp(p_gloss, 0.4, 1.4) * step(0.1, p_size);
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + c1 * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A clean sloping kitchen/shop counter surface that grounds the gummy tumble and catches soft bounce reflections.
 * c0 is counter body (secondary), c1 glossy bounce catch-light (primary), c2 edge trim (accent).
 */
export const slopingCounter = defineShape({
  name: 'pickup-gummy-counter',
  about: 'A sleek chamfered sloping counter slab that grounds a tumbling spill and catches soft bounce reflections.',
  thin: '',
  params: {
    hw: 1.85,
    hh: 0.42,
    halfLen: 1.58,
    thick: 0.12,
    bounceX: 0,
    bounceGlow: 0,
    open: 1,
  },
  glsl: `float slabSdf(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float halfL = max(0.15, p_halfLen * (0.35 + 0.65 * p_open));
  float th = max(0.01, p_thick * p_open);
  float d = slabSdf(p, vec2(halfL, th), min(th * 0.45, 0.05));
  float bodyA = fill(d * 2.2) * step(0.14, p_open);

  float yN = clamp(p.y / max(th, 0.01), -1.0, 1.0);
  float topFace = smoothstep(0.15, 0.72, yN);
  float edgeLine = smoothstep(0.55, 0.92, yN);

  // Smooth polished counter tone + accent edge trim + warm catch-light where the gummy bounces.
  vec3 slab = c0 * mix(0.38, 0.74, topFace);
  slab = mix(slab, c2, edgeLine * 0.42);
  float hitPool = exp(-pow(abs((p.x - p_bounceX) * 2.2), 2.0)) * clamp(p_bounceGlow, 0.0, 1.4);
  slab = mix(slab, c1, clamp(hitPool * (0.35 + 0.55 * topFace), 0.0, 0.85));

  float inkD = d * max(1.4, 0.14 / max(th, 0.02));
  vec3 solidRgb = inked(slab, inkD);

  float softHalo = EDGE * halo(max(d, 0.0), 0.14) * clamp(0.18 + 0.52 * hitPool, 0.0, 0.75) * step(0.14, p_open);
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + c1 * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
