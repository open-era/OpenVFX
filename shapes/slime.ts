// Shapes for a thick, glossy, wobbly slime splat:
//   `slimePuddle`: organic multi-lobed glossy jelly puddle that squashes, wobbles, shivers and shrinks cleanly.
//   `slimeStrings`: thick sticky blobs pulling stretching goo tendrils from the centre that thin at the waist and snap.
//   `slimeBubble`: a single glossy dome bubble that swells out of the shivering puddle and pops open cleanly.
import { defineShape } from '../core/define.ts';

export const slimePuddle = defineShape({
  name: 'slime-puddle',
  about:
    'A thick, glossy, multi-lobed goo puddle with wet rim shading and curved specular highlight. c0 is the main goo ' +
    'colour, c1 its glossy reflection and c2 the deep rim. Animate radius, stretch and shiver to squash, recoil and shrink cleanly.',
  params: {
    /** Mean radius of the puddle as a fraction of the quad half-size (keep <= 0.72 for bounce/glow room). */
    radius: 0.58,
    /** Organic lobe count (3..8, rounded). */
    lobes: 5,
    /** Lobe lumpiness amplitude (0..0.35). */
    lump: 0.16,
    /** Radial bounce stretch multiplier around 1 (e.g. 1.25 stretched wide, 0.85 recoiled). */
    stretch: 1,
    /** Jelly shiver wobble strength along the rim (0..2). */
    shiver: 1,
    /** Glossy wet highlight strength (0..1). */
    gloss: 0.9,
    /** Soft outer glow in glowing themes (0..1). */
    halo: 0.65,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float R = max(p_radius * p_stretch, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(max(0.012, 1.1 * px), R);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float N = max(3.0, floor(p_lobes + 0.5));
  float ph1 = PLAY * TAU;
  float ph2 = fract(PLAY * 7.13) * TAU;

  // Organic jelly lobes + damped surface shiver rippling around the perimeter.
  float lobe = 0.62 * cos(N * ang + ph1) + 0.38 * cos((N - 2.0) * ang - ph2);
  float wave = sin((N + 1.0) * ang - T * 19.0 + ph1) * 0.55 + cos((N - 1.0) * ang + T * 13.0 + ph2) * 0.45;
  float rimR = R * (1.0 + p_lump * lobe + 0.055 * p_shiver * wave);
  float d = r - rimR;

  float bodyA = fillw(d, clamp(R * 1.1, 0.14, 0.7)) * on;
  float frac = clamp(r / max(rimR, 1e-4), 0.0, 1.0);

  // Thick glossy jelly shading: darker translucent rim, rich body, crisp curved wet specular shine top-left.
  float reflection = smoothstep(-0.24, 0.46, (uv.y - 0.4 * uv.x) / max(R, 1e-4));
  vec3 surface = mix(c0, c1, 0.7 * reflection * p_gloss);
  vec3 body = mix(surface, c2 * 0.74, smoothstep(0.58, 0.98, frac));
  // Curved upper-left wet shine crescent, scaling with the puddle.
  vec2 sp = (uv - vec2(-0.24, 0.26) * R) / max(R, 1e-4);
  vec2 sRot = rot2(0.65) * sp;
  float dShine = (length(sRot / vec2(0.32, 0.14)) - 1.0) * 0.14 * R;
  float dDot = length(uv - vec2(-0.04, 0.42) * R) - 0.065 * R;
  float shine = max(fillw(dShine, 0.25), fillw(dDot, 0.2)) * p_gloss * step(0.16, R / max(px, 0.005));
  vec3 shineCol = mix(c0, c1, 0.5);
  shineCol = shineCol + (1.0 - shineCol) * 0.55;
  body = mix(body, shineCol, shine * 0.88);

  // Keep toon ink outline crisp without swallowing a shrinking puddle.
  float inkD = d * max(1.0, 0.12 / max(R, 1e-4));
  vec3 inkedCol = inked(body, inkD);

  float edgeMask = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * p_halo * 0.55 * halo(max(d, 0.0), 0.18) * edgeMask * on;

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (inkedCol * bodyA + c0 * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

export const slimeStrings = defineShape({
  name: 'slime-strings',
  about:
    'Thick sticky blobs flying outward in polar sectors, each pulling a goo string that thins at its waist and snaps ' +
    'as `snap` crosses 1. Uses 3-sector folding (3 steps). c0 main goo colour, c1 glossy highlight.',
  params: {
    /** Number of sticky tendrils (0..10, rounded). */
    count: 6,
    /** Inner root radius on the puddle, in quad half-size units. */
    inner: 0.24,
    /** Distance the flying blob head has pulled out from `inner`, in quad half-size units. */
    pull: 0.42,
    /** Blob head radius at the outer tip, in quad half-size units. */
    blob: 0.08,
    /** Base thickness of the pulling string, in quad half-size units. */
    thick: 0.042,
    /** 0..1: waist thins; >1..2: string snaps in the middle and both halves recoil cleanly. */
    snap: 0,
    /** Downward gravity sag on the outer blob head, in quad half-size units. */
    sag: 0.06,
    /** Soft outer glow on glowing themes. */
    halo: 0.55,
  },
  glsl: `float slimeSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 slimeSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return vec2(length(pa - ba * h), h);
}
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float N = floor(p_count + 0.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(0.5, N) * step(0.01, p_pull) * step(max(0.008, 0.7 * px), max(p_blob, p_thick));

  float sector = TAU / max(N, 1.0);
  float spin = PLAY * TAU;
  float ang = mod(atan(uv.y, uv.x) - spin + TAU, TAU);
  float base = floor(ang / sector);
  float seedBase = floor(PLAY * 83.0) + 5.0;

  float dMin = 1e3;
  float glossMin = 0.0;

  // Check own sector and both neighbours (3 steps) so sagging blobs never clip across sector boundaries.
  for (int j = -1; j <= 1; j++) {
    float k = mod(base + float(j) + N, N);
    float h0 = hash21(vec2(k + 1.0, seedBase));
    float h1 = hash21(vec2(k + 7.0, seedBase + 1.0));
    float h2 = hash21(vec2(k + 13.0, seedBase + 2.0));
    float a0 = spin + (k + 0.24 + 0.52 * h0) * sector;
    vec2 dir = vec2(cos(a0), sin(a0));
    float reach = p_pull * (0.68 + 0.36 * h1);
    float blobR = p_blob * (0.78 + 0.42 * h2);
    vec2 root = dir * p_inner;
    vec2 head = dir * (p_inner + reach) + vec2(0.0, -p_sag * (0.5 + 0.6 * h1));

    // Per-tendril snap timing so strings snap slightly staggered instead of all on one frame.
    float sn = max(0.0, p_snap - 0.18 * h2);
    float snapped = step(1.0, sn);
    float recoil = clamp(sn - 1.0, 0.0, 1.0);
    // Before snap: one continuous string thinning tightly at its midpoint; after snap: split into two recoiling stubs.
    float gap = snapped * clamp(recoil * 0.48 + 0.08, 0.0, 0.5);
    vec2 seg = slimeSeg(uv, root, head);
    float t = seg.y;
    // Waist pinches down as sn approaches 1.
    float pinch = mix(0.35, 0.94, clamp(sn, 0.0, 1.0));
    float waist = 1.0 - pinch * sin(3.14159265 * t);
    // After snap, cut out the middle gap (0.5 - gap .. 0.5 + gap) and shrink stubs rapidly.
    float cutDist = max(0.0, gap - abs(t - 0.5)) * length(head - root);
    float stubScale = 1.0 - smoothstep(0.0, 0.72, recoil);
    float strW = p_thick * max(0.08, waist) * stubScale;
    float dStr = (seg.x + cutDist * 1.4) - max(strW, 0.0);
    // Keep disconnected stubs gone once recoil finishes.
    dStr = mix(dStr, 1e2, step(0.75, recoil));

    // Plump sticky blob at the outer end, shrinking smoothly after snap.
    float headR = blobR * (1.0 - 0.85 * smoothstep(0.35, 1.0, recoil));
    float dHead = length(uv - head) - headR;
    // Smooth metaball join between string and blob head while attached!
    float d = snapped < 0.5 ? slimeSmin(dStr, dHead, max(blobR * 0.65, 0.02)) : min(dStr, dHead);
    if (d < dMin) {
      dMin = d;
      // Wet specular glint on the upper-left of each sticky blob head.
      float dSpec = length(uv - (head + vec2(-0.28, 0.28) * headR)) - 0.28 * headR;
      glossMin = fillw(dSpec, 0.18) * step(0.02, headR);
    }
  }

  float bodyA = fillw(dMin, 0.2) * on;
  vec3 col = mix(c0 * 0.94, c0 * 0.52, smoothstep(-0.045, 0.0, dMin));
  vec3 specCol = mix(c0, c1, 0.5);
  specCol = specCol + (1.0 - specCol) * 0.55;
  col = mix(col, specCol, glossMin * 0.88);
  float inkD = dMin * max(1.0, 0.16 / max(p_thick, 1e-4));
  vec3 inkedCol = inked(col, inkD);

  float edgeMask = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * p_halo * 0.55 * halo(max(dMin, 0.0), 0.1) * edgeMask * on;

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (inkedCol * bodyA + c0 * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

export const slimeBubble = defineShape({
  name: 'slime-bubble',
  about:
    'A single glossy slime bubble that swells up with a wet crescent highlight and pops open cleanly as `pop` grows ' +
    'from 0 to 1. c0 main goo colour, c1 specular highlight.',
  params: {
    /** Outer radius in quad half-size units (keep <= 0.72 for glow margin). */
    radius: 0.62,
    /** Pop progress: 0 intact glossy dome, >0..1 hole expands cleanly to burst the bubble. */
    pop: 0,
    /** Soft glow strength on glowing themes. */
    halo: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float pop = clamp(p_pop, 0.0, 1.0);
  float hole = R * pop;
  float wall = R - hole;
  float on = step(max(0.012, 1.0 * px), wall) * step(0.015, R);

  float r = length(uv);
  float dOut = r - R;
  float dIn = hole - r;
  float d = pop > 0.01 ? max(dOut, dIn) : dOut;

  float bodyA = fillw(d, clamp(R, 0.15, 0.6)) * on;
  float frac = clamp(r / max(R, 1e-4), 0.0, 1.0);

  // Translucent-looking plump bubble dome: slightly lighter middle, deeper rim, crisp glossy arc highlight.
  vec3 col = mix(mix(c0, c1, 0.25), c0 * 0.62, smoothstep(0.52, 1.0, frac));
  vec2 sp = (uv - vec2(-0.26, 0.28) * R) / max(R, 1e-4);
  vec2 sRot = rot2(0.75) * sp;
  float dShine = (length(sRot / vec2(0.34, 0.15)) - 1.0) * 0.15 * R;
  float shine = fillw(dShine, 0.2) * (1.0 - smoothstep(0.0, 0.25, pop));
  vec3 bShine = mix(c0, c1, 0.5);
  bShine = bShine + (1.0 - bShine) * 0.58;
  col = mix(col, bShine, shine * 0.9);

  float inkD = dOut * max(1.0, 0.12 / max(wall, 1e-4));
  vec3 inkedCol = inked(col, inkD);

  float edgeMask = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * p_halo * 0.55 * halo(max(d, 0.0), 0.16) * edgeMask * on;

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 rgb = (inkedCol * bodyA + c0 * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
