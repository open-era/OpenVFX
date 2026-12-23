// Shapes for earth.wasteland-dust-storm-wall: a sculpted rolling haboob dust wall with
// cauliflower cloud billows and an open overhanging curling leading-edge lip, plus a dimming sun disc.
import { defineShape } from '../core/define.ts';

/**
 * A rolling wasteland dust storm wall surging toward +x: low trailing dust wedge behind,
 * rising into towering cauliflower billows and an open C-shaped curling overhanging lip.
 * c0: main dust body (primary), c1: deep shadowed rolling barrel & lower billows (secondary),
 * c2: sunlit upper billow crests & curling lip highlight (accent).
 */
export const dustWall = defineShape({
  name: 'earth-wasteland-dust-storm-wall-dust-wall',
  about: 'A towering rolling haboob dust storm wall with cauliflower billows and an open curling overhanging lip.',
  params: { height: 0.85, curl: 0.6, roll: 0.5, density: 1, fade: 1 },
  thin: 'height',
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.55 * PIXEL : 0.75 * px;
  float env = clamp(p_fade, 0.0, 1.0);
  float h = clamp(p_height * env, 0.0, 0.96);
  if (h < cut * 2.5) return vec4(c0, 0.0);

  float baseY = -0.78;
  float span = max(1.44 * h, 0.08);
  float seedOff = PLAY * 13.7;
  float curl = clamp(p_curl, 0.05, 1.15);

  // Rolling flow field advected forward along +x and curling over at the top
  float rollA = p_roll * 2.4;
  vec2 flow = vec2(uv.x * 2.4 - rollA + seedOff, uv.y * 2.1 + sin(uv.x * 2.4 - rollA) * 0.25);
  float n1 = fbm(flow);
  float n2 = vnoise(vec2(uv.x * 5.0 - rollA * 1.6 + seedOff, uv.y * 4.4 - rollA * 0.5));

  // Scale horizontal spread with env so the wall surges in cleanly instead of flattening into a pancake
  float sX = mix(0.45, 1.0, smoothstep(0.0, 0.45, env));

  // Sculpt the haboob out of 5 overlapping rolling cloud billows along a rising wave spine,
  // shifted slightly left so even at max leadingEdgeCurl the overhanging nose stays well inside uv.x < 0.86.
  float wob1 = sin(rollA * 1.4 + seedOff) * 0.035;
  float wob2 = cos(rollA * 1.7 + seedOff * 1.3) * 0.035;

  // 1. Trailing low dust wedge (-x)
  vec2 cBack = vec2(-0.56 * sX, baseY + span * 0.26 + wob1);
  float d1 = length((uv - cBack) * vec2(0.86, 1.18)) - (0.32 * sX * (0.65 + 0.35 * h));

  // 2. Rear rising shoulder billow
  vec2 cRear = vec2(-0.28 * sX, baseY + span * 0.54 - wob2);
  float d2 = length((uv - cRear) * vec2(0.96, 1.02)) - (0.4 * (0.55 + 0.45 * h));

  // 3. Tall central cauliflower crown
  vec2 cCrown = vec2(-0.02 * sX, baseY + span * 0.72 + wob1);
  float d3 = length((uv - cCrown) * vec2(0.96, 1.0)) - (0.44 * (0.55 + 0.45 * h));

  // 4. Overhanging curling leading-edge barrel head (+x, thrust forward by p_curl, guaranteed inside quad)
  float lipX = (0.18 + 0.25 * curl) * sX;
  float lipY = baseY + span * (0.64 - 0.05 * curl) + wob2;
  vec2 cLip = vec2(lipX, lipY);
  float rLip = (0.28 + 0.08 * curl) * (0.55 + 0.45 * h);
  float d4 = length((uv - cLip) * vec2(0.9, 1.08)) - rLip;

  // 5. Lower ground-hugging gust foot tucked behind the curling lip overhang
  vec2 cFoot = vec2((0.06 + 0.06 * curl) * sX, baseY + span * 0.2);
  float d5 = length((uv - cFoot) * vec2(0.75, 1.35)) - (0.28 * (0.6 + 0.4 * h));

  float dCloud = smin(d1, d2, 0.16);
  dCloud = smin(dCloud, d3, 0.18);
  dCloud = smin(dCloud, d4, 0.15);
  dCloud = smin(dCloud, d5, 0.14);

  // Carve an OPEN breaking-wave undercut beneath the curling lip that opens all the way out to +x
  // (never a closed hole inside the cloud!)
  float hollowStart = (0.22 + 0.12 * curl) * sX;
  float hollowY = baseY + span * 0.22;
  vec2 qCut = vec2(min(uv.x - hollowStart, 0.0), (uv.y - hollowY) * 1.25);
  float dHollow = length(qCut) - (0.12 + 0.11 * curl) * h;
  dCloud = max(dCloud, -dHollow);

  // Add organic turbulent dust edges + flat mesa floor cut at baseY
  float turb = (n1 - 0.48) * 0.17 + (n2 - 0.5) * 0.065;
  float dFloor = baseY - uv.y + (n2 - 0.5) * 0.035;
  float d = max(dCloud + turb, dFloor);

  // Coverage: soft misty edge & outer haze in soft themes; bold opaque cel-shaded billows in flat themes
  float softOnly = step(0.2, EDGE);
  float bodyCov = EDGE < 0.2
    ? fillw(d, 0.65) * step(cut, h * 0.22)
    : max(
        fillw(d, 0.8),
        softOnly * EDGE * 0.44 * p_density * halo(max(d, 0.0), 0.14) * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))))
      );

  // Billowing curved cloud shading (NO horizontal stripes!):
  float fold = fbm(vec2(uv.x * 3.6 - rollA * 1.35 + seedOff, uv.y * 3.4 - uv.x * 0.6));
  float yn = clamp((uv.y - baseY) / span, 0.0, 1.2);

  // Shadowed churning underside: inside the open curl overhang + swirling lower billow cavities
  float underLip = (1.0 - smoothstep(-0.02, 0.32, dHollow)) * 0.62;
  float lowCavity = (1.0 - smoothstep(0.08, 0.54, yn + (fold - 0.5) * 0.4)) * 0.85;
  float darkRoll = clamp(max(underLip, lowCavity) + (0.5 - fold) * 0.34, 0.0, 1.0);

  // Sunlit crest rim: catches the upper-right edges of the billowing cloud lobes & curling lip
  float nearTopEdge = smoothstep(-0.22, -0.01, d) * smoothstep(0.34, 0.88, yn);
  float frontCrest = smoothstep(-0.12, 0.52, uv.x) * smoothstep(0.45, 0.92, yn + (fold - 0.48) * 0.34);
  float brightRim = clamp(nearTopEdge * 0.92 + frontCrest * 0.54, 0.0, 1.0);

  float lowMix = EDGE < 0.2 ? smoothstep(0.46, 0.58, darkRoll) : clamp(darkRoll * 0.92, 0.0, 1.0);
  float hiMix = EDGE < 0.2 ? smoothstep(0.52, 0.64, brightRim) : clamp(brightRim * 0.88, 0.0, 1.0);

  vec3 col = mix(c0, c1, lowMix * 0.86);
  col = mix(col, c2, hiMix * 0.82);
  col = mix(col, mix(c1, c2, fold), softOnly * 0.24);
  col = inked(col, d);

  // Keep quad edges clean in soft themes
  float edgeFade = EDGE < 0.2 ? 1.0 : (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(col, bodyCov * edgeFade);
}`,
});

/**
 * The desert sun disc standing behind the storm wall, dimming down like a lamp turned down.
 * c0: hot sun core (core), c1: warm solar rim (accent), c2: dusty sky halo (primary).
 */
export const dimmingSun = defineShape({
  name: 'dimming-sun',
  about: 'A glowing sun disc that dims and shrinks behind an advancing dust storm wall.',
  params: { radius: 0.44, dim: 1 },
  thin: 'radius',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float rad = p_radius * clamp(p_dim, 0.0, 1.2);
  if (rad < cut) return vec4(c0, 0.0);

  float r = length(uv);
  float d = r - rad;
  float softOnly = step(0.2, EDGE);

  float discCov = EDGE < 0.2
    ? fill(d) * step(cut, rad)
    : fillw(d, 0.6);
  float corona = softOnly * EDGE * 0.75 * clamp(p_dim, 0.0, 1.0)
    * halo(max(d, 0.0), rad * 1.45 + 0.14)
    * (1.0 - smoothstep(0.88, 1.0, r));
  float cover = max(discCov, corona);

  float rn = clamp(r / max(rad, 0.01), 0.0, 1.0);
  vec3 discCol = mix(c0, c1, smoothstep(0.35, 0.95, rn));
  discCol = inked(discCol, d);
  vec3 haloCol = mix(c1, c2, clamp((r - rad) / max(1.0 - rad, 0.1), 0.0, 1.0));
  vec3 rgb = mix(haloCol, discCol, clamp(discCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
