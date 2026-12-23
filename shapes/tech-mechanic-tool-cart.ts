// Shapes for tech.mechanic-tool-cart: a side-view rolling workshop swivel caster wheel with
// rotating hub spokes and mounting yoke, plus a separate snapping serrated foot brake lever.
import { defineShape } from '../core/define.ts';

/**
 * Heavy-duty workshop swivel caster wheel + top mounting fork yoke.
 * Wheel spins smoothly via `angle` and catches a metallic rim glint via `glint` when arrested.
 * c0: wheel rim & metallic hub spokes (primary), c1: rubber tire tread & swivel yoke bracket (secondary),
 * c2: axle bolt shine & stop-lock rim glint (core).
 */
export const casterWheel = defineShape({
  name: 'tech-caster-wheel',
  about:
    'A rolling mechanic cart swivel caster wheel with rotating hub spokes, rubber tread, steel mounting fork and stop-lock rim glint.',
  params: {
    /** Wheel rotation angle in radians. */
    angle: 0,
    /** Number of hub spokes (3..8). */
    spokes: 5,
    /** Metallic rim glint flash strength when brake locks, 0..2. */
    glint: 0,
    /** Thickness/scale multiplier (shrinks cleanly to 0 at end). */
    thick: 1,
  },
  thin: 'thick',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - max(b - vec2(r), vec2(0.0));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  vec2 p = uv / max(p_thick, 0.1);

  // Wheel sits centered at (0, -0.18) with radius 0.56 so the top yoke plate & swivel bracket sit above it.
  vec2 wc = vec2(0.0, -0.18);
  vec2 wp = p - wc;
  float r = length(wp);

  // Heavy rubber caster tire (outer ring 0.36..0.56) and metallic inner wheel rim (0.28..0.38).
  float dTire = max(r - 0.56, 0.35 - r);
  float dRim = abs(r - 0.35) - 0.055;
  float dHub = r - 0.15;

  // Rotating metallic hub spokes inside the rim.
  float nSpokes = clamp(floor(p_spokes + 0.5), 3.0, 8.0);
  float seg = 6.2831853 / nSpokes;
  vec2 rp = rot2(-p_angle) * wp;
  float ang = atan(rp.y, rp.x);
  float k = floor(ang / seg + 0.5);
  vec2 sp = rot2(k * seg) * rp;
  float dSpoke = max(abs(sp.y) - 0.042, max(0.1 - sp.x, sp.x - 0.36));

  // Subtle tire tread notches rotating around the outer wheel edge so spin reads unmistakably!
  float treadSeg = 6.2831853 / 12.0;
  float tk = floor(ang / treadSeg + 0.5);
  float treadLocal = abs(ang - tk * treadSeg);
  float treadGroove = (1.0 - smoothstep(0.02, 0.08, treadLocal)) * step(0.47, r) * step(r, 0.57);

  // Steel top mounting plate and angled swivel caster yoke arm descending to the central axle.
  float dPlate = sdRoundBox(p - vec2(-0.08, 0.64), vec2(0.46, 0.095), 0.03);
  float dCollar = sdRoundBox(p - vec2(-0.08, 0.51), vec2(0.24, 0.065), 0.02);
  float dYokeArm = sdSegment(p, vec2(-0.18, 0.48), wc) - 0.12;
  float dYoke = min(dPlate, min(dCollar, dYokeArm));

  float dMetal = min(dRim, min(dHub, dSpoke));
  float dWheel = min(dTire, dMetal);
  float dAll = min(dWheel, dYoke);

  float solid = fillw(dAll, 0.28);

  // Rim glint sweeping along the upper-right rim arc when the brake locks the wheel.
  float rimArc = exp(-pow(abs(r - 0.39), 2.0) * 85.0) * smoothstep(-0.2, 0.65, wp.x * 0.7 + wp.y * 0.7);
  float glintBoost = clamp(rimArc * p_glint, 0.0, 1.0);

  float edgeFade = 1.0 - smoothstep(0.88, 0.995, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * (0.28 + 0.55 * glintBoost) * halo(max(dAll, 0.0), 0.13 + 0.06 * p_glint) * edgeFade;

  // Material separation: rubber tire & yoke (c1 secondary), metallic rim & spokes (c0 primary), bolt & glint (c2 core).
  float isMetal = 1.0 - smoothstep(-0.012, 0.012, dMetal - min(dTire, dYoke));
  float isYoke = 1.0 - smoothstep(-0.012, 0.012, dYoke - dWheel);
  float isBolt = 1.0 - smoothstep(-0.01, 0.01, (r - 0.075));

  vec3 tireRgb = mix(c1 * 0.72, c1 * 1.04, smoothstep(-0.4, 0.4, wp.y) * 0.6) * (1.0 - treadGroove * 0.25);
  vec3 yokeRgb = mix(c1 * 0.85, c0 * 0.85, smoothstep(-0.1, 0.15, p.y - 0.35) * 0.35);
  vec3 metalRgb = mix(c0 * 0.9, c0 * 1.15, smoothstep(-0.2, 0.35, wp.y));
  metalRgb = mix(metalRgb, c2, clamp(0.32 + glintBoost * 0.85, 0.0, 1.0));

  vec3 col = mix(tireRgb, metalRgb, isMetal);
  col = mix(col, yokeRgb, isYoke * (1.0 - isBolt));
  col = mix(col, c2, clamp(isBolt * 0.85 + glintBoost * 0.65, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.14 / max(0.08 * p_thick, 0.005));
  vec3 inkedBody = inked(col, inkD);

  float cover = max(solid, haloA);
  vec3 haloCol = mix(c0, c2, clamp(glintBoost * 0.8, 0.0, 1.0));
  vec3 outCol = mix(haloCol, inkedBody, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Pivoting serrated steel foot brake lever & locking shoe mounted on the caster yoke.
 * Snaps downward onto the wheel tread at `press` 0 -> 1 and flashes bright on lock.
 * c0: serrated foot pedal & lever arm (accent), c1: metallic lock gleam & shoe flash (core), c2: hinge bracket (primary).
 */
export const casterBrakeLever = defineShape({
  name: 'tech-caster-brake-lever',
  about:
    'A pivoting workshop caster foot-brake lever and locking shoe that snaps downward onto the wheel tread with a metallic gleam.',
  params: {
    /** Brake lever depression: 0 raised/unlocked, 1 snapped down/locked onto tread. */
    press: 0,
    /** Lock contact flash glow strength, 0..2. */
    glowFlash: 0,
    /** Thickness/scale multiplier (shrinks cleanly to 0 at end). */
    thick: 1,
  },
  thin: 'thick',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - max(b - vec2(r), vec2(0.0));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  vec2 p = uv / max(p_thick, 0.1);

  // Hinge pivot sits near the upper-right shoulder of the caster fork.
  vec2 hinge = vec2(0.12, 0.36);
  // Lever starts angled crisply upward (-0.64 rad) and snaps firmly down onto the tire (+0.24 rad).
  float leverAng = -0.64 + 0.88 * clamp(p_press, 0.0, 1.0);
  vec2 lp = rot2(-leverAng) * (p - hinge);

  // Lever arm extending rightward out to a wide serrated foot pedal tab.
  float dArm = sdRoundBox(lp - vec2(0.28, 0.0), vec2(0.32, 0.062), 0.025);
  float dPedal = sdRoundBox(lp - vec2(0.56, 0.025), vec2(0.15, 0.092), 0.03);
  // Inner locking brake shoe pressing down toward the top of the wheel tread.
  float dShoe = sdRoundBox(lp - vec2(-0.04, -0.075), vec2(0.12, 0.058), 0.02);
  float dPin = length(p - hinge) - 0.078;

  float dLever = min(dArm, min(dPedal, dShoe));
  float dAll = min(dLever, dPin);

  float solid = fillw(dAll, 0.25);

  // Serrated grip notches on top of the foot pedal.
  float gripTeeth = step(0.42, lp.x) * step(lp.x, 0.7) * step(0.04, lp.y) * smoothstep(0.4, 0.9, sin(lp.x * 75.0));

  // Lock flash highlight concentrated where the brake shoe bites the wheel tread.
  float contactDist = length(p - vec2(0.08, 0.26));
  float flashGlow = clamp(p_glowFlash * exp(-contactDist * contactDist * 14.0), 0.0, 1.0);

  float edgeFade = 1.0 - smoothstep(0.88, 0.995, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * (0.32 + 0.62 * flashGlow) * halo(max(dAll, 0.0), 0.12 + 0.08 * p_glowFlash) * edgeFade;

  float isPin = 1.0 - smoothstep(-0.01, 0.01, dPin - dLever);
  vec3 leverRgb = mix(c0 * 0.92, c1, clamp(smoothstep(-0.04, 0.08, lp.y) * 0.35 + gripTeeth * 0.45 + flashGlow * 0.78, 0.0, 1.0));
  vec3 col = mix(leverRgb, mix(c2, c1, 0.5), isPin);

  float inkD = dAll * max(1.0, 0.14 / max(0.075 * p_thick, 0.005));
  vec3 inkedBody = inked(col, inkD);

  float cover = max(solid, haloA);
  vec3 outCol = mix(c0, inkedBody, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
