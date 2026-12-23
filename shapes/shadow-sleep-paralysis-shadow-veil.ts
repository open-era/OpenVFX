// Shapes for shadow.sleep-paralysis-shadow-veil: a quiet bedroom wardrobe-gap veil and a low skirting-board haze pool.
// Both animate with exact 2*pi periodicity in U * p_drift so sustained loops close seamlessly, stay strictly inside
// their quads with zero flat-edge clipping, and draw crisp layered graphic forms in flat themes (p_solid > 0.5).
import { defineShape } from '../core/define.ts';

/**
 * A dim, organic shadow veil pooled inside the narrow gap beside a bedroom wardrobe: resting softly along the
 * wardrobe side on the left, billowing into gentle mist folds on the right, and dissolving into an uneven hazy crest.
 * Bottom floor line sits at uv.y = -0.52 so it aligns flush with skirtingPool.
 * c0 = primary veil body, c1 = secondary deeper recess shadow, c2 = accent quiet room-light rim.
 */
export const wardrobeVeil = defineShape({
  name: 'wardrobe-veil',
  about: 'A soft, organic shadow veil pooling inside a narrow wardrobe gap with gentle vertical folds and a hazy crest.',
  thin: '',
  params: {
    density: 1,
    drift: 1,
    softness: 1,
    breath: 1,
    solid: 0,
    phase: 0,
    reach: 1,
    shade: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 corner = vec2(-0.39 - 0.055 * p_density, -0.65);
  uv = corner + (uv - corner) / max(p_reach, 0.001);
  if (max(abs(uv.x), abs(uv.y)) > 1.0 || p_reach <= 0.0) return vec4(0.0);
  float ph = U * 6.2831853 * p_drift + p_phase * 6.2831853;
  // Exact periodic breath (0 at U=0 and U=1, 1 at U=0.5) so loops close seamlessly.
  float br = 0.5 - 0.5 * cos(U * 6.2831853);
  float swell = 1.0 + 0.08 * p_breath * (br - 0.5);

  // Height progress 0 at skirting floor (-0.52), 1 near top crest (+0.52).
  float hT = clamp((uv.y + 0.52) / 1.04, 0.0, 1.0);
  // Organic mist billowing along the open right side and soft cloud-like crest above.
  float rightBillow = (0.065 + 0.03 * p_softness) * (
    sin(uv.y * 5.2 + ph) * 0.6 +
    cos(uv.y * 9.0 - ph) * 0.4
  );
  float leftWave = 0.03 * sin(uv.y * 4.2 - ph);
  float topCrest = (0.055 + 0.025 * p_softness) * sin(uv.x * 6.5 + ph)
    + 0.03 * cos(uv.x * 11.0 - ph);

  float baseFlare = pow(1.0 - hT, 2.0);
  float topRound = smoothstep(0.55, 1.0, hT);
  float leftWall = -0.26 - 0.055 * p_density + leftWave;
  float rightEdge = (0.1 + 0.095 * p_density + 0.22 * baseFlare - 0.14 * topRound) * swell + rightBillow;
  float topY = (0.48 - 0.12 * clamp((uv.x - leftWall) / 0.55, 0.0, 1.0)) * swell + topCrest;
  float botY = -0.52;

  float dx = max(leftWall - uv.x, uv.x - rightEdge);
  float dy = max(uv.y - topY, botY - uv.y);
  float d = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.13;

  // Vertical silk-like mist folds inside the shadow, strictly periodic in U.
  float fold = 0.5 + 0.5 * sin(uv.x * 9.0 + uv.y * 2.8 + ph + sin(uv.y * 4.5 - ph) * 0.65);
  float recess = 1.0 - smoothstep(leftWall, rightEdge, uv.x);
  // Deep occlusion in the recess; only the open lip catches room light.
  vec3 shadow = mix(c0, c1, recess) * mix(0.21 + 0.08 * fold, 0.06, recess);
  shadow += c2 * (0.035 + 0.055 * fold) * (1.0 - recess);

  if (p_solid > 0.5) {
    // Flat themes (toon/pixel): organic billowing graphic veil with deep recess shade and soft accent highlight rim.
    float outer = fill(d);
    float innerFold = fill(d + 0.08 + 0.035 * fold);
    float deepMask = innerFold * step(0.42, recess + 0.25 * baseFlare);
    float rimWidth = 0.058 + 0.032 * p_softness;
    float rimMask = clamp(outer - fill(d + rimWidth), 0.0, 1.0) * smoothstep(-0.18, 0.12, uv.x - leftWall);
    vec3 col = mix(mix(c0, c1, deepMask), shadow * (1.0 - 0.36 * deepMask), p_shade);
    col = mix(col, c2, rimMask * 0.56);
    return vec4(inked(col, d), outer);
  }

  // Soft themes: velvety bedroom shadow haze with guaranteed zero quad-edge clipping.
  float quadSafe = (1.0 - smoothstep(0.68, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.68, 0.98, abs(uv.y)));
  float feather = 0.1 + 0.16 * p_softness;
  float bodyA = smoothstep(feather, -0.14, d);
  float coreA = (1.0 - smoothstep(-0.24, 0.05, d));
  float topFade = (1.0 - smoothstep(0.16, 0.76, uv.y));
  float rimGlow = exp(-pow(abs((d + 0.02) / (0.075 + 0.065 * p_softness)), 2.0))
    * smoothstep(leftWall - 0.04, leftWall + 0.3, uv.x) * smoothstep(-0.62, -0.28, uv.y);

  float grain = vnoise(vec2(uv.x * 3.8 + sin(ph) * 0.35, uv.y * 3.0 + cos(ph) * 0.35) + PLAY * 7.0);
  float veilA = clamp(bodyA * (0.58 + 0.42 * grain) * (0.56 + 0.32 * p_density) * (0.42 + 0.58 * topFade), 0.0, 0.94);

  vec3 col = mix(mix(c0, c1, recess), shadow * (1.0 - 0.24 * baseFlare), p_shade);
  col = mix(col, c2, clamp(rimGlow * 0.56 + fold * 0.10 * (1.0 - coreA), 0.0, 1.0));
  float a = clamp(max(veilA, rimGlow * 0.5 * clamp(p_density, 0.4, 1.3)) * quadSafe, 0.0, 0.94);
  return vec4(col, a);
}`,
});

/**
 * A low, finger-width skirting-board haze creeping horizontally from the wardrobe gap and tapering smoothly into a
 * feathered mist tongue along the bedroom floor.
 * Bottom floor line sits at uv.y = -0.32 so it aligns flush with wardrobeVeil.
 * c0 = secondary pool body, c1 = primary deep base near the gap, c2 = accent faint floor-light lip.
 */
export const skirtingPool = defineShape({
  name: 'skirting-pool',
  about: 'A low, tapered tongue of skirting-board haze spilling a finger\'s width from the wardrobe gap along the floor.',
  thin: '',
  params: {
    density: 1,
    drift: 1,
    softness: 1,
    breath: 1,
    solid: 0,
    phase: 0,
    reach: 1,
    shade: 1,
    seam: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 corner = vec2(-0.65, -0.43);
  uv = corner + (uv - corner) / max(p_reach, 0.001);
  if (max(abs(uv.x), abs(uv.y)) > 1.0 || p_reach <= 0.0) return vec4(0.0);
  float ph = U * 6.2831853 * p_drift + p_phase * 6.2831853;
  float br = 0.5 - 0.5 * cos(U * 6.2831853);
  float swell = 1.0 + 0.08 * p_breath * (br - 0.5);

  // Horizontal progress 0 tucked inside the wardrobe gap (-0.56), 1 at the faint far tip (+0.62).
  float along = clamp((uv.x + 0.56) / 1.18, 0.0, 1.0);
  // Smooth organic wedge taper: fuller at the gap, low and feathery along the skirting board.
  float wedge = pow(max(0.0, 1.0 - along), 0.85) * swell;
  float wave = (0.055 + 0.035 * p_softness) * sin(uv.x * 6.0 - ph) + 0.025 * cos(uv.x * 10.5 + ph);

  float topY = (-0.16 + (0.4 + 0.14 * p_density) * wedge) + wave * (0.3 + 0.7 * (1.0 - along));
  float botY = -0.32;
  float leftX = -0.54;
  float rightX = (0.6 - 0.04 * sin(ph)) * swell;

  float dx = max(leftX - uv.x, uv.x - rightX);
  float dy = max(uv.y - topY, botY - uv.y);
  float d = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.11 * (0.35 + 0.65 * (1.0 - along));

  if (p_seam > 0.5) {
    float taper = smoothstep(0.12, 0.38, along) * (1.0 - smoothstep(0.68, 0.96, along));
    float lip = topY + 0.11 * (1.0 - 0.65 * along);
    float line = stroke(uv.y - lip, (0.055 + 0.025 * p_softness) * taper);
    vec3 glint = mix(c0, c1, along);
    glint = mix(glint, c2, 0.38 * br * taper);
    return vec4(glint * 0.72, line * (p_solid > 0.5 ? step(0.18, taper) : taper * 0.72));
  }
  vec3 shadow = mix(c1, c0, along) * (0.085 + 0.14 * along);
  if (p_solid > 0.5) {
    float outer = fill(d);
    float inner = fill(d + 0.075 + 0.025 * p_softness);
    float topRim = clamp(outer - inner, 0.0, 1.0) * smoothstep(-0.24, 0.04, uv.y);
    vec3 col = mix(mix(c0, c1, inner * (1.0 - 0.58 * along)),
      shadow * (1.0 - 0.3 * inner) + 0.065 * c2 * inner, p_shade);
    col = mix(col, c2, topRim * 0.43);
    return vec4(inked(col, d), outer);
  }

  // Soft themes: feathered skirting mist with guaranteed zero quad-edge clipping.
  float quadSafe = (1.0 - smoothstep(0.68, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.62, 0.98, abs(uv.y)));
  float feather = 0.09 + 0.15 * p_softness;
  float poolA = smoothstep(feather, -0.11, d);
  float innerA = (1.0 - smoothstep(-0.18, 0.02, d));
  float tipFade = (1.0 - smoothstep(0.58, 1.0, along));
  float topLip = exp(-pow(abs((uv.y - topY) / (0.075 + 0.065 * p_softness)), 2.0))
    * smoothstep(-0.68, -0.38, uv.x) * (1.0 - smoothstep(0.28, 0.74, uv.x));
  float n = vnoise(vec2(uv.x * 3.8 - sin(ph) * 0.4, uv.y * 4.5 + cos(ph) * 0.3) + PLAY * 11.0);
  float a = clamp((poolA * (0.56 + 0.44 * n) * (0.56 + 0.32 * p_density) * (0.38 + 0.62 * tipFade) + topLip * 0.36) * quadSafe, 0.0, 0.94);
  vec3 col = mix(mix(c0, c1, innerA * (0.85 - 0.45 * along)), shadow * (1.0 - 0.3 * innerA), p_shade);
  col = mix(col, c2, clamp(topLip * 0.38, 0.0, 1.0));
  return vec4(col, a);
}`,
});
