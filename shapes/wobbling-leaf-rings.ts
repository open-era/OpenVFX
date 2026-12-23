// Shapes for a shallow pond surface where wobbly water rings spread while leaves rock and flex on top.
// All four shapes lie flat on the water floor (`space: 'ground'`) and share the same seeded source points,
// so the crests, the glints and the droplet spray all read as one surface. Colours come only from the layer's
// three role slots (c0, c1, c2), never from fixed values.
import { defineShape } from '../core/index.ts';

// Shared ring-source parameters (identical on the rings and glints layers so their crests line up).
const RING_PARAMS = {
  /** Number of ripple rings in rotation across the pond. */
  count: 4,
  /** Radius in quad uv units within which the ripple sources scatter. */
  area: 0.42,
  /** Largest ring radius in quad uv units. */
  ring: 0.56,
  /** Crest half-width in quad uv units. */
  width: 0.038,
  /** Share of the loop each ring stays visible, 0.3..0.98. */
  life: 0.72,
  /** Ring wobble depth: 0 draws perfect circles. */
  wob: 0.9,
  /** 1 in flat themes (opaque bands with ink), 0 in soft themes (glowing fades). */
  solid: 0,
  /** Soft halo strength around each crest in soft themes. */
  bloom: 0.95,
  /** Pond rim in quad uv units; rings fade before they cross the shore. */
  edge: 0.94,
};

const RING_GLSL = `
struct RingSpot {
  vec2 c;
  float r;
  float ang;
  float age;
  float alive;
  float seed;
  float sizeVar;
  float shore;
  float width;
};

// A wobbling ripple crest: three travelling lobes so each ring is an irregular, gently hand-drawn loop.
float ringWobble(float a, float ph, float age) {
  return 1.0 + p_wob * (0.085 * sin(3.0 * a + ph * 6.2831853 + age * 4.6)
    + 0.050 * sin(5.0 * a - ph * 4.1 - age * 3.1)
    + 0.028 * sin(7.0 * a + ph * 8.7 + age * 2.2));
}

float ringReach(float age, float sizeVar) {
  return p_ring * sizeVar * (0.06 + 0.94 * (1.0 - pow(max(1.0 - age, 0.0001), 2.0)));
}

RingSpot ringSpot(vec2 uv, int idx) {
  RingSpot s;
  float id = float(idx);
  float used = step(id, p_count - 0.5);
  float play = fract(PLAY);
  float h0 = hash21(vec2(id * 0.71 + 0.13, play * 11.3 + 0.29));
  float h1 = hash21(vec2(id * 1.37 + 0.41, play * 17.9 + 0.63));
  float h2 = hash21(vec2(id * 1.93 + 0.77, play * 5.41 + 0.53));
  float birth = fract((id + 0.5) / max(p_count, 1.0) + (h0 - 0.5) * 0.22 / max(p_count, 1.0) + play);
  float cyc = fract(U - birth);
  s.alive = used * step(cyc, p_life);
  s.age = clamp(cyc / max(p_life, 0.01), 0.0, 1.0);
  float ang = id * 2.3999632 + play * 6.2831853 + (h1 - 0.5) * 1.08;
  float rad = p_area * sqrt(clamp(fract(id * 0.618034 + play * 0.71) * 0.55 + h2 * 0.45, 0.05, 1.0));
  s.c = vec2(cos(ang), sin(ang)) * rad;
  s.seed = h1;
  s.sizeVar = mix(0.84, 1.1, h2);
  s.width = p_width * mix(1.0, 0.72, h2);
  vec2 d = uv - s.c;
  s.r = length(d);
  s.ang = atan(d.y, d.x + 0.000001);
  s.shore = 1.0 - smoothstep(p_edge - 0.09, p_edge, length(uv));
  return s;
}

float flatCut(float px) {
  return mix(px * 0.8, PIXEL * 0.28, step(0.0001, PIXEL));
}

// Flat themes: a crisp band that grows in, then thins out with age.
float flatHalf(float baseW, float age, float px) {
  float isPix = step(0.0001, PIXEL);
  float startW = mix(max(baseW * 1.3, px * 2.2), max(baseW * 0.72, PIXEL * 0.85), isPix);
  float grow = 0.55 + 0.45 * smoothstep(0.0, 0.08, age);
  float decay = pow(max(1.0 - age, 0.0001), 0.72);
  return startW * grow * decay;
}
`;

export const wobblePond = defineShape({
  name: 'wobble-pond',
  about: 'A shallow pond surface seen from above with a slowly wobbling shore and moving sheen bands.',
  params: {
    /** Pond radius in quad uv units. */
    reach: 0.94,
    /** How wavy the shore outline and the sheen bands are. */
    swell: 0.6,
    /** 1 in flat themes (opaque pool), 0 in soft themes (translucent sheen). */
    solid: 0,
    /** Number of soft sheen bands drifting across the water. */
    bands: 3,
    /** Strength of the moving sheen in soft themes. */
    sheen: 0.7,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x + 0.000001);
  float r = length(uv);
  float play = fract(PLAY);
  float rim = 1.0 + 0.035 * sin(ang * 3.0 + play * 6.2831853 + U * 12.5663706)
    + 0.022 * sin(ang * 5.0 - play * 4.2 - U * 18.8495559)
    + 0.02 * p_swell * sin(ang * 7.0 + play * 9.1);
  float reach = p_reach * rim;
  float d = r - reach;
  float bandPos = r / max(reach, 0.05) * p_bands * 6.2831853 - U * 12.5663706
    + 0.35 * sin(ang * 2.0 + play * 6.2831853);
  float sheen = 0.5 + 0.5 * cos(bandPos);
  float rimLight = halo(abs(d), 0.055);
  vec3 deep = mix(c0, c1, 0.16 + 0.16 * p_swell * sin(ang * 2.0 - U * 12.5663706 + play * 6.2831853));
  if (p_solid >= 0.5) {
    vec3 flatCol = mix(deep, c1, 0.06 + 0.14 * step(0.68, sheen));
    flatCol = mix(flatCol, c2, 0.36 * step(0.5, rimLight) + 0.2 * step(0.84, sheen));
    return vec4(inked(flatCol, d), fill(d));
  }
  float inside = fill(d);
  float rimA = halo(abs(d), 0.05) * 0.38;
  float veil = inside * (0.20 + 0.15 * sheen * p_sheen);
  float alpha = clamp(max(veil, rimA), 0.0, 1.0) * 0.84;
  vec3 rgb = mix(deep, c1, 0.30 * sheen * p_sheen);
  rgb = mix(rgb, c2, 0.45 * rimA + 0.35 * sheen * sheen * p_sheen);
  return vec4(rgb, alpha);
}`,
});

export const wobbleRings = defineShape({
  name: 'wobble-rings',
  about: 'Wobbling water rings spreading in rotation across a pond, each with a thin trailing echo crest.',
  params: { ...RING_PARAMS },
  thin: '',
  glsl: `${RING_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sumA = 0.0;
  vec3 sumC = vec3(0.0);
  float flatCover = 0.0;
  vec3 flatCol = vec3(0.0);
  float minInkD = 1.0;
  for (int i = 0; i < 8; i++) {
    RingSpot s = ringSpot(uv, i);
    float reach = ringReach(s.age, s.sizeVar) * ringWobble(s.ang, s.seed, s.age);
    float dr = s.r - reach;
    float hw = s.width * mix(1.35, 0.62, s.age);
    float eAge = clamp((s.age - 0.16) / 0.84, 0.0, 1.0);
    float eOn = step(0.18, s.age);
    float reachE = ringReach(eAge, s.sizeVar) * 0.68 * ringWobble(s.ang, s.seed + 0.37, eAge);
    float drE = s.r - reachE;
    float hwE = hw * 0.5;
    vec2 n = s.r > 0.0001 ? (uv - s.c) / s.r : vec2(1.0, 0.0);
    float shade = 0.5 + 0.5 * dot(n, vec2(0.64, 0.77));
    if (p_solid >= 0.5) {
      float hwF = flatHalf(hw, s.age, px) * s.shore * s.alive;
      float show = step(flatCut(px), hwF);
      float band = stroke(dr, max(hwF, 0.52 * PIXEL)) * show;
      float inkD = mix(1.0, (abs(dr) - hwF) * max(1.0, 0.16 / max(hwF, 0.0001)), show);
      flatCol = mix(flatCol, mix(c0, c1, 0.45 + 0.5 * shade), band);
      minInkD = min(minInkD, inkD);
      flatCover = max(flatCover, band);
      float eF = flatHalf(hwE, eAge, px) * s.shore * eOn * 0.6 * s.alive;
      float showE = step(flatCut(px), eF);
      float bandE = stroke(drE, max(eF, 0.52 * PIXEL)) * showE;
      float inkDE = mix(1.0, (abs(drE) - eF) * max(1.0, 0.16 / max(eF, 0.0001)), showE);
      flatCol = mix(flatCol, mix(c2, c0, 0.3), bandE);
      minInkD = min(minInkD, inkDE);
      flatCover = max(flatCover, bandE);
    } else {
      float env = s.alive * s.shore * smoothstep(0.0, 0.06, s.age) * pow(max(1.0 - s.age, 0.0001), 0.95);
      float crest = stroke(dr, hw);
      float glow = EDGE * 0.62 * p_bloom * halo(abs(dr), hw * 3.0 + 0.022);
      float a = max(crest, glow) * env;
      sumC += mix(c0, c1, clamp(0.2 + 0.75 * crest * (0.55 + 0.45 * shade), 0.0, 1.0)) * a;
      sumA += a;
      float envE = s.alive * s.shore * eOn * smoothstep(0.0, 0.1, eAge) * pow(max(1.0 - eAge, 0.0001), 1.2) * 0.62;
      float aE = max(stroke(drE, hwE), EDGE * 0.36 * p_bloom * halo(abs(drE), hwE * 2.8 + 0.016)) * envE;
      sumC += mix(c2, c0, 0.25) * aE;
      sumA += aE;
    }
  }
  if (p_solid >= 0.5) {
    return vec4(inked(flatCol, minInkD), flatCover);
  }
  float alpha = clamp(sumA, 0.0, 1.0);
  vec3 rgb = alpha > 0.001 ? sumC / max(sumA, 0.001) : c0;
  return vec4(rgb, alpha);
}`,
});

export const wobbleGlints = defineShape({
  name: 'wobble-glints',
  about: 'Specular arcs and bright water beads crowning the lit side of each wobbling ring.',
  params: {
    ...RING_PARAMS,
    /** Direction of the light across the pond, in radians. */
    lightAngle: 2.25,
    /** Strength and width of the glints, 0.4..1.6. */
    strength: 1,
  },
  thin: '',
  glsl: `${RING_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 L = vec2(cos(p_lightAngle), sin(p_lightAngle));
  float sumA = 0.0;
  vec3 sumC = vec3(0.0);
  float flatCover = 0.0;
  vec3 flatCol = vec3(0.0);
  float minInkD = 1.0;
  for (int i = 0; i < 8; i++) {
    RingSpot s = ringSpot(uv, i);
    float reach = ringReach(s.age, s.sizeVar) * ringWobble(s.ang, s.seed, s.age);
    float dr = s.r - reach;
    vec2 n = s.r > 0.0001 ? (uv - s.c) / s.r : vec2(1.0, 0.0);
    float facing = dot(n, L);
    float arc = smoothstep(0.42, 0.96, facing);
    float twinkle = 0.74 + 0.26 * sin(s.age * 15.0 + s.seed * 21.0);
    float ageEnv = s.alive * s.shore * smoothstep(0.0, 0.07, s.age) * pow(max(1.0 - s.age, 0.0001), 1.15);
    float env = ageEnv * twinkle * p_strength;
    float hw = s.width * mix(1.15, 0.46, s.age) * 0.66;
    // A bead sits where the crest faces the light.
    float la = atan(L.y, L.x + 0.000001);
    float rl = ringReach(s.age, s.sizeVar) * ringWobble(la, s.seed, s.age);
    vec2 gp = s.c + L * rl;
    float db = length(uv - gp);
    float br = (0.025 + 0.018 * s.sizeVar) * (0.6 + 0.5 * (1.0 - s.age)) * (0.45 + 0.55 * p_strength);
    if (p_solid >= 0.5) {
      float hwF = flatHalf(hw, s.age, px) * arc * s.shore * p_strength * s.alive;
      float show = step(flatCut(px), hwF);
      float band = stroke(dr, max(hwF, 0.52 * PIXEL)) * show;
      float inkD = mix(1.0, (abs(dr) - hwF) * max(1.0, 0.16 / max(hwF, 0.0001)), show);
      flatCol = mix(flatCol, mix(c1, c0, 0.35), band);
      minInkD = min(minInkD, inkD);
      flatCover = max(flatCover, band);
      float brF = br * ageEnv * s.shore;
      float bShow = step(0.45 * px, brF);
      float bead = fillw(db - brF, 0.14) * bShow;
      float bInkD = mix(1.0, (db - brF) * max(1.0, 0.16 / max(brF, 0.0001)), bShow);
      flatCol = mix(flatCol, mix(c1, c2, 0.25), bead);
      minInkD = min(minInkD, bInkD);
      flatCover = max(flatCover, bead);
    } else {
      float crest = stroke(dr, hw * p_strength);
      float glow = EDGE * 0.72 * p_bloom * halo(abs(dr), hw * 4.0 + 0.03) * p_strength;
      float a = max(crest, glow) * env * arc;
      sumC += mix(c1, c0, 0.35) * a;
      sumA += a;
      float brE = br * ageEnv;
      float beadCore = fillw(db - brE, 0.14) * smoothstep(0.0, 0.06, env);
      float beadGlow = EDGE * 0.9 * halo(db, brE * 2.8 + 0.02) * env;
      float bA = max(beadCore, beadGlow) * s.shore;
      sumC += mix(c1, c2, 0.3) * bA;
      sumA += bA;
    }
  }
  if (p_solid >= 0.5) {
    return vec4(inked(flatCol, minInkD), flatCover);
  }
  float alpha = clamp(sumA, 0.0, 1.0);
  vec3 rgb = alpha > 0.001 ? sumC / max(sumA, 0.001) : c1;
  return vec4(rgb, alpha);
}`,
});

export const wobbleLeaf = defineShape({
  name: 'wobble-leaf',
  about: 'A broad wet leaf with a stem, centre rib and side veins that rocks, bends and ripples on the water, with its own contact ripple ring.',
  params: {
    /** How much the leaf bends, ripples and its contact ring wobbles: 0 holds it still. */
    wobble: 1,
    /** Phase offset of this leaf's rocking, in radians. */
    phase: 0,
    /** Rocking and flexing cycles per loop period (a whole number keeps the loop seamless). */
    cycles: 3,
    /** Contact ripple rings emitted around the leaf per loop period. */
    rings: 2,
    /** Radius of the largest contact ripple ring in quad uv units. */
    ring: 0.9,
    /** 1 in flat themes, 0 in soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float flatCut(float px) {
  return mix(px * 0.8, PIXEL * 0.28, step(0.0001, PIXEL));
}
float leafBend(float x, float ph, float t) {
  float s = clamp((x + 0.86) / 1.72, 0.0, 1.0);
  return p_wobble * (0.18 * sin(x * 2.1 + ph + t) + 0.055 * sin(x * 4.6 - t + ph * 1.7)) * (0.32 + 0.68 * s);
}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float t = U * p_cycles * 6.2831853;
  float ph = p_phase;
  // Shrink the whole drawing a little inside the quad so nothing meets the quad edge.
  vec2 p = uv * 1.1363;

  // Contact ripple ring around the leaf on the water.
  float th = atan(p.y, p.x + 0.000001);
  float rc = fract(U * p_rings + fract(ph * 0.37 + PLAY * 0.61));
  float rAge = rc;
  float rr = p_ring * mix(0.40, 1.0, 1.0 - pow(max(1.0 - rAge, 0.0001), 1.7));
  rr *= 1.0 + p_wobble * (0.075 * sin(3.0 * th + rAge * 5.6 + ph) + 0.038 * sin(5.0 * th - rAge * 4.2 + ph * 2.1));
  float rd = length(p) - rr;
  float rhw = 0.034 * mix(1.0, 0.55, rAge);
  float rEnv = smoothstep(0.0, 0.08, rAge) * pow(max(1.0 - rAge, 0.0001), 1.2);

  // Leaf body: two lens lobes meeting at the tips, flexing and rippling as it rocks.
  vec2 q = p;
  float s = clamp((q.x + 0.86) / 1.72, 0.0, 1.0);
  float bend = leafBend(q.x, ph, t);
  vec2 r = q;
  r.y -= bend;
  float ragged = 1.0 + p_wobble * (0.07 * sin(q.x * 5.0 + t * 0.5 + ph * 2.3) + 0.035 * sin(q.y * 8.0 - t + ph));
  float hA = 0.42;
  float hB = 0.56;
  float RA = sqrt(0.86 * 0.86 + hA * hA);
  float RB = sqrt(0.86 * 0.86 + hB * hB);
  float d1 = length(r - vec2(0.0, -hA)) - RA * ragged;
  float d2 = length(r - vec2(0.0, hB)) - RB * ragged;
  float dBody = max(d1, d2);
  vec2 pa = vec2(-0.84, leafBend(-0.84, ph, t));
  vec2 pb = vec2(-1.06, leafBend(-1.06, ph, t) - 0.05);
  float sdStem = length(r - pa - (pb - pa) * clamp(dot(r - pa, pb - pa) / max(dot(pb - pa, pb - pa), 0.0001), 0.0, 1.0)) - 0.04;
  // Distances in quad uv units, so edges and ink match the rest of the shape.
  float duv = dBody * 0.88;
  float stemUv = sdStem * 0.88;

  // Centre rib and herringbone side veins.
  float ribW = 0.04 * (0.45 + 0.55 * smoothstep(0.0, 0.16, s)) * (1.0 - 0.55 * s);
  float rib = fillw(abs(r.y) - ribW, 0.08) * smoothstep(0.0, 0.05, s);
  float sv = abs(fract((r.x - abs(r.y) * 1.15) * 2.8 + 0.35) - 0.5) / 2.8 - 0.04 * (1.0 - 0.4 * s);
  float side = fillw(sv, 0.09) * smoothstep(0.06, 0.2, s) * smoothstep(0.02, 0.07, abs(r.y));
  float vein = clamp(max(rib, side * 0.75), 0.0, 1.0) * (1.0 - smoothstep(-0.06, -0.005, dBody));

  // Wet sheen sliding across the rocking leaf.
  float slide = 0.28 * sin(t + ph * 2.0);
  float sheen = exp(-pow(abs((q.x - 0.08 - slide) * 2.1), 2.0)) * (1.0 - smoothstep(0.12, 0.36, abs(r.y + 0.06)));

  float bodyCov = fillw(duv, 0.4);
  float stemCov = fillw(stemUv, 0.12);
  float leafA = max(bodyCov, stemCov);
  float shade = smoothstep(-0.42, 0.5, r.y);

  if (p_solid >= 0.5) {
    float rCut = flatCut(px);
    float rhwF = rhw * rEnv * 1.8;
    float rShow = step(rCut, rhwF);
    float rBand = stroke(rd, max(rhwF, 0.52 * PIXEL)) * rShow;
    float rInkD = mix(1.0, (abs(rd) - rhwF) * max(1.0, 0.16 / max(rhwF, 0.0001)), rShow);
    vec3 flatCol = mix(c0, c1, 0.16 + 0.42 * shade);
    flatCol = mix(flatCol, c1, 0.24 * smoothstep(-0.12, 0.0, dBody));
    flatCol = mix(flatCol, c2, vein * 0.7);
    flatCol = mix(flatCol, c0, step(0.62, sheen) * 0.55);
    vec3 leafCol = mix(mix(c1, c2, 0.25), inked(flatCol, duv * 1.2), bodyCov);
    vec3 ringCol = inked(mix(c2, c0, 0.4), rInkD);
    vec3 rgb = mix(ringCol, leafCol, step(0.5, leafA));
    return vec4(rgb, max(leafA, rBand));
  }

  vec3 bodyCol = mix(c0, c1, 0.16 + 0.42 * shade);
  bodyCol = mix(bodyCol, c1, 0.24 * smoothstep(-0.12, 0.0, dBody));
  bodyCol = mix(bodyCol, c2, vein * 0.7);
  bodyCol = mix(bodyCol, c2, sheen * 0.38);
  vec3 stemCol = mix(c1, c2, 0.25);
  vec3 ringC = mix(c2, c0, 0.4);
  float rSoft = max(stroke(rd, rhw), EDGE * 0.45 * halo(abs(rd), rhw * 3.0 + 0.02)) * rEnv;
  float leafMix = smoothstep(0.0, 0.5, leafA);
  vec3 rgb = mix(ringC, mix(stemCol, bodyCol, bodyCov), leafMix);
  float alpha = clamp(leafA + rSoft * (1.0 - leafA), 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});
