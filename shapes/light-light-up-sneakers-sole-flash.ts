// Custom shapes for light.light-up-sneakers-sole-flash: a waxed tiled school-hallway floor pool illuminated by each
// heel tap, a translucent 90s light-up sneaker sole footprint with glowing heel LED pips, and a soft-edged cascading
// pastel pulse ring.
import { defineShape } from '../core/define.ts';

export const sneakerTileFloor = defineShape({
  name: 'sneaker-tile-floor',
  about:
    'A subdued glowing pool of waxed school-hallway floor tiles illuminated beneath a landing light-up sneaker, ' +
    'providing high contrast under the bright glowing sole and cascading rings. Painted with c0 deep tile base, ' +
    'c1 reflected step light, c2 tile-edge sheen.',
  thin: '',
  params: {
    /** Outer lit pool radius in uv units (kept well inside 0.85 so soft falloff never clips the quad). */
    radius: 0.72,
    /** Number of tiles across the pool diameter (2..7). */
    tiles: 4,
    /** Pulse softness 0.15..1.0 (softens pool edge and waxed floor glow). */
    softness: 0.65,
    /** Current step glow brightness 0..1.4 (bright on heel tap, dims before next step). */
    glow: 1,
    /** Floor orientation angle in radians. */
    angle: 0.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float r = max(p_radius, 0.04);
  float dPool = rad - r;

  // Rotated hallway checkerboard tile grid with clean grout seams.
  vec2 tp = rot2(p_angle) * uv * max(p_tiles, 1.5);
  vec2 cell = floor(tp);
  vec2 f = fract(tp);
  float checker = mod(cell.x + cell.y, 2.0);
  float groutDist = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float grout = 1.0 - smoothstep(0.025, 0.075, groutDist);

  // Waxed hallway tile sheen catching the heel light diagonally across each tile.
  float tileSheen = smoothstep(0.32, 0.88, 0.5 + 0.5 * sin((f.x + f.y) * 3.1415926));
  float centerFalloff = clamp(1.0 - rad / max(r * 1.12, 0.1), 0.0, 1.0);
  float softFalloff = pow(centerFalloff, mix(1.35, 0.68, p_softness));

  // Soft-theme radial pool with gentle feathered falloff + quad-edge guard; crisp solid pool on flat themes.
  float edgeGuard = 1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y)));
  float softA = halo(max(dPool + r * 0.22 * p_softness, 0.0), max(r * (0.24 + 0.32 * p_softness), 0.08));
  float bodyA = mix(fill(dPool), max(fill(dPool) * 0.48, softA * 0.84), EDGE);
  float a = bodyA * clamp(p_glow, 0.0, 1.15) * (0.32 + 0.58 * softFalloff) * edgeGuard;

  // Subdued floor shading so the bright sneaker sole and expanding rings read with strong figure-ground contrast,
  // while keeping c0 (secondary) clearly visible in soft themes on both dark and light backdrops.
  vec3 tileA = mix(c0 * 0.76, c1 * 0.85, 0.25 + 0.30 * centerFalloff);
  vec3 tileB = mix(c0 * 0.54, c1 * 0.65, 0.20 + 0.25 * centerFalloff);
  vec3 col = mix(tileA, tileB, checker);
  col = mix(col, c2 * 0.90, tileSheen * centerFalloff * 0.32);
  col = mix(col, c0 * 0.30, grout * 0.62);

  if (EDGE < 0.2) {
    // Subdued darker hallway checkerboard in toon/pixel so bright sole & pastel rings pop sharply off the tiles.
    float flatPool = fill(dPool) * step(0.08, p_glow);
    vec3 flatA = mix(c0 * 0.56, c1 * 0.66, 0.35 * centerFalloff);
    vec3 flatB = c0 * 0.42;
    vec3 flatCol = mix(flatA, flatB, checker);
    flatCol = mix(flatCol, mix(c0, c2, 0.72), step(0.56, tileSheen * centerFalloff));
    flatCol = mix(flatCol, c0 * 0.26, step(0.5, grout));
    col = flatCol;
    a = flatPool;
  }

  return vec4(inked(col, dPool), clamp(a, 0.0, 1.0));
}`,
});

export const sneakerHeelSole = defineShape({
  name: 'sneaker-heel-sole',
  about:
    'A chunky 90s kids sneaker sole footprint with a glowing translucent heel LED pod, curved rim bulb pips ' +
    'and lit herringbone tread grooves. Painted with c0 translucent rubber, c1 bright heel LED core, c2 forefoot tread accent.',
  thin: '',
  params: {
    /** Overall sole scale inside quad uv units. */
    scale: 0.78,
    /** Heel LED ignition brightness 0..1.4 (bright on heel strike, dims gently). */
    ignite: 1,
    /** Wave progress of light cascading from heel toward toe (0..1.2). */
    cascade: 0.4,
    /** Number of glowing LED pips around the heel rim (1..5). */
    pips: 3,
    /** Sneaker step rotation angle in radians. */
    angle: 0.25,
  },
  glsl: `float sminSneaker(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float s = max(p_scale, 0.1);
  // Rotate so rounded heel sits at -x and broader sneaker forefoot/toe points toward +x.
  vec2 p = (rot2(-p_angle) * uv) / s;

  // Cohesive chunky 90s sneaker sole footprint (full rounded heel + sturdy arch + wide forefoot toe box).
  vec2 qHeel = vec2((p.x + 0.44) / 1.06, p.y / 0.90);
  float dHeel = length(qHeel) - 0.38;
  vec2 qArch = vec2((p.x + 0.04) / 0.62, (p.y - 0.04) / 0.80);
  float dArch = length(qArch) - 0.37;
  vec2 qToe = vec2((p.x - 0.36) / 1.24, (p.y - 0.02) / 1.00);
  float dToe = length(qToe) - 0.46;
  float dSole = sminSneaker(sminSneaker(dHeel, dArch, 0.22), dToe, 0.24) * s;

  // Molded rubber bumper lugs around the sole edge.
  float perimWave = 0.011 * s * sin(p.x * 24.0 + sign(p.y) * 1.1);
  float dOuter = dSole + perimWave;
  float soleA = fill(dOuter);

  // Subtle translucent rubber sidewall border around the entire shoe outline.
  float sidewall = smoothstep(-0.095 * s, -0.025 * s, dOuter) * soleA;

  // Chevron/herringbone sneaker tread grooves across the forefoot that light up as the cascade travels heel -> toe.
  float treadPos = clamp((p.x + 0.82) / 1.64, 0.0, 1.0);
  float chevron = 0.5 + 0.5 * sin((p.x + abs(p.y) * 0.45) * 22.0);
  float treadGrooves = smoothstep(0.38, 0.82, chevron) * step(-0.18, p.x);
  float cascadeWave = exp(-pow(abs((treadPos - p_cascade) / 0.36), 2.0));

  // Translucent heel LED chamber glowing brightly at (-0.44, 0).
  float heelDist = length(p - vec2(-0.44, 0.0));
  float chamber = clamp(1.0 - heelDist / 0.35, 0.0, 1.0);
  float bulbGlow = chamber * chamber * clamp(p_ignite, 0.2, 1.4);

  // Individual glowing LED bulb pips tucked around the curved back of the sneaker heel (1..5 pips).
  float nPips = clamp(floor(p_pips + 0.5), 1.0, 5.0);
  float pipMask = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < nPips) {
      float frac = nPips > 1.5 ? (fi / (nPips - 1.0) - 0.5) : 0.0;
      float pa = 3.1415926 + frac * 1.80;
      vec2 pipPos = vec2(-0.44, 0.0) + vec2(cos(pa) * 0.27, sin(pa) * 0.23);
      float dp = (length(p - pipPos) - 0.068) * s;
      pipMask = max(pipMask, fillw(dp, 0.16));
    }
  }

  // Colour: c0 translucent sole -> c2 lit herringbone tread & sidewall -> c1 bright heel LED chamber & pips.
  vec3 col = mix(c0 * 0.80, c0 * 1.05, 0.45 + 0.55 * (1.0 - treadPos * 0.35));
  col = mix(col, c2, clamp(treadGrooves * (0.42 + 0.58 * cascadeWave) + sidewall * 0.52, 0.0, 1.0));
  col = mix(col, c1, clamp(bulbGlow * 0.90 + pipMask * 0.96, 0.0, 1.0));

  if (EDGE < 0.2) {
    vec3 flatCol = mix(c0, c2, step(0.32, treadGrooves * (0.48 + 0.52 * cascadeWave) + sidewall * 0.55));
    flatCol = mix(flatCol, c1, step(0.42, max(bulbGlow * 0.85, pipMask)));
    col = flatCol;
  }

  float edgeGuard = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float softHalo = EDGE * 0.28 * halo(max(dOuter, 0.0), 0.12) * clamp(p_ignite, 0.2, 1.2) * edgeGuard;
  return vec4(inked(col, dOuter), max(soleA, softHalo));
}`,
});

export const sneakerPulseRing = defineShape({
  name: 'sneaker-pulse-ring',
  about:
    'A slow, soft-edged pastel ring of light expanding outward from a sneaker heel across the floor and fading ' +
    'before the next step. Painted with c0 main pastel ring, c1 hot inner core, c2 trailing rim accent.',
  thin: 'width',
  params: {
    /** Ring radius in quad uv units (kept <= 0.72 so bloom never clips the quad edge). */
    radius: 0.5,
    /** Ring half-width in quad uv units (animates to 0 on flat themes for clean ghost-free exit). */
    width: 0.09,
    /** Softness 0.15..1.0 (widens soft pastel bloom halo around the ring). */
    softness: 0.65,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float w = max(p_width, 0.0);
  float alive = smoothstep(0.003, 0.018, w);
  float d = abs(rad - p_radius) - w * 0.5;

  // Soft pastel bloom scales with pulseSoftness while staying guarded cleanly inside the quad border.
  float edgeGuard = 1.0 - smoothstep(0.78, 0.97, max(abs(uv.x), abs(uv.y)));
  float bloomR = max(w * (1.2 + 2.2 * p_softness) + 0.025, 0.035);
  float coreBand = fillw(d, 0.28);
  float softHalo = EDGE * (0.48 + 0.44 * p_softness) * halo(max(d, 0.0), bloomR);
  float a = max(coreBand, softHalo) * alive * edgeGuard;

  // Gradient across ring thickness: c2 outer trailing rim -> c0 main pastel -> c1 bright centre line.
  float innerHot = 1.0 - clamp(abs(rad - p_radius) / max(w * 0.55, 0.02), 0.0, 1.0);
  float outerSide = smoothstep(p_radius - w, p_radius + w, rad);
  vec3 col = mix(c0, c2, outerSide * 0.52);
  col = mix(col, c1, innerHot * innerHot * 0.78);

  if (EDGE < 0.2) {
    // Crisp luminous flat-theme ring without heavy ink darkening so pastel glow rings pop off the darker tiles.
    float flatBand = fillw(d, 0.20) * smoothstep(0.012, 0.030, w);
    vec3 flatCol = mix(c0, c1, step(0.45, innerHot));
    return vec4(flatCol, flatBand);
  }

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
