// Shapes for Race Wheel Button Glow: the curved left steering-wheel rim & spoke bezel
// and the round tactile backlit motorsport thumb key cap.
import { defineShape } from '../core/define.ts';

/**
 * Curved left steering-wheel rim arc joining a tapered horizontal motorsport spoke with a
 * machined circular button socket in the centre.
 * c0 is the deep carbon spoke body, c1 the chamfered metallic trim, c2 the bezel lip catching the key's glow.
 */
export const wheelSpoke = defineShape({
  name: 'wheel-spoke',
  about: 'A curved motorsport steering-wheel rim and left spoke plate with a recessed circular button socket.',
  params: {
    scale: 1,
    glowLip: 0.5,
    back: 0,
  },
  glsl: `float spokeBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);

  vec2 p = uv / max(p_scale, 0.02);
  float edgeMargin = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.85, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Curved circular steering-wheel rim segment on the left (-x), centred toward the right wheel hub (0.86, 0).
  vec2 hub = p - vec2(0.86, 0.0);
  float rimR = 1.46;
  float ang = atan(hub.y, -hub.x);
  float angClamped = clamp(ang, -0.46, 0.46);
  vec2 arcClosest = vec2(-cos(angClamped), sin(angClamped)) * rimR;
  float dRim = length(hub - arcClosest) - 0.145;

  // Tapered horizontal left steering-wheel spoke joining the curved rim to the right-side wheel hub.
  float spokeHalfH = mix(0.28, 0.35, smoothstep(-0.6, 0.6, p.x));
  float dBar = spokeBox(p - vec2(0.06, 0.0), vec2(0.68, spokeHalfH), 0.12);
  float dSpoke = min(dBar, dRim);

  // Machined circular key socket collar at the centre (0, 0).
  float r = length(p);
  float dCollar = r - 0.44;
  float dWell = r - 0.34;
  float dAll = min(dSpoke, dCollar);

  float bodyFill = fill(dAll);
  float wellFill = fill(dWell);
  if (p_back > 0.01) {
    float shade = 1.0 - 0.30 * p_back;
    vec3 slab = mix(c0 * 0.62, c1 * 0.72, clamp(0.14 + (1.0 - smoothstep(-0.28, 0.32, p.y)) * 0.24, 0.0, 0.65)) * shade;
    slab = inked(slab, dAll * max(1.0, 0.14 / max(p_scale, 0.05)));
    return vec4(slab, bodyFill * mix(edgeMargin, 1.0, hard));
  }
  float haloA = EDGE * 0.32 * halo(max(dAll, 0.0), 0.15) * edgeMargin;

  // Subtle diagonal carbon-fibre weave on the spoke face + rim contour highlight.
  float weave = 0.5 + 0.5 * sin((p.x + p.y) * 28.0) * sin((p.x - p.y) * 28.0);
  float bevel = (1.0 - smoothstep(-0.28, 0.32, p.y)) * 0.24;
  float rimSheen = step(dRim, dBar + 0.01) * (1.0 - smoothstep(-0.05, 0.14, dRim)) * 0.14;
  float rimGlow = exp(-pow(abs((r - 0.38) * 11.0), 2.0)) * (0.42 + 0.58 * clamp(p_glowLip, 0.0, 1.5));

  vec3 spokeRgb = mix(c0, c1, clamp(0.14 + bevel + rimSheen + weave * 0.12 * (1.0 - hard * 0.5), 0.0, 0.65));
  spokeRgb = mix(spokeRgb, c0 * 0.56, wellFill * 0.65);
  spokeRgb = mix(spokeRgb, c2, clamp(rimGlow * 0.72, 0.0, 0.9));
  spokeRgb = inked(spokeRgb, dAll * max(1.0, 0.14 / max(p_scale, 0.05)));

  float a = bodyFill + haloA * (1.0 - bodyFill);
  vec3 rgb = (spokeRgb * bodyFill + mix(c1, c2, 0.5) * haloA * (1.0 - bodyFill)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});

/**
 * The round tactile steering-wheel thumb key cap with a backlit LED collar ring and centre emblem pip.
 * Depresses cleanly inward under `depress`, flares bright white on initial press (`flare`), and settles
 * into a rich, calmer held glow without washing out to white.
 * c0 is the backlit LED ring and key glow, c1 the white-hot flare/filament core, c2 the bevelled cap collar.
 */
export const thumbKey = defineShape({
  name: 'thumb-key',
  about: 'A round tactile race-wheel key cap with a backlit LED ring that depresses, flares white and settles into a hold glow.',
  params: {
    scale: 1,
    depress: 0.6,
    flare: 0,
    ringW: 0.12,
    breath: 0.5,
    back: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);

  // Subtle inward shrink when pressed by the driver's thumb.
  float pressScale = 1.0 - 0.10 * clamp(p_depress, 0.0, 1.6);
  vec2 p = uv / max(p_scale * pressScale, 0.02);
  float edgeMargin = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  float r = length(p);
  float outerR = 0.62;
  float rw = clamp(p_ringW, 0.05, 0.22);
  float capR = outerR - rw;

  // Outer backlit LED collar ring + recessed tactile thumb cap + small centred tactile ring emblem.
  float dOuter = r - outerR;
  float dRing = abs(r - (outerR - rw * 0.5)) - rw * 0.5;
  float dCap = r - capR;
  float dPip = abs(r - capR * 0.42) - 0.042;

  float outerFill = fill(dOuter);
  float ringFill = fill(dRing);
  float pipFill = fill(dPip);
  if (p_back > 0.01) {
    float shade = 1.0 - 0.24 * p_back;
    vec3 barrel = mix(c2 * 0.60, c0 * 0.85, clamp(0.28 + 0.32 * smoothstep(outerR, 0.0, r), 0.0, 0.85)) * shade;
    barrel = inked(barrel, dOuter * max(1.0, 0.14 / max(p_scale, 0.05)));
    return vec4(barrel, outerFill * mix(edgeMargin, 1.0, hard));
  }

  float fl = clamp(p_flare, 0.0, 1.5);
  float pulse = 0.60 + 0.28 * p_breath + 0.65 * fl;
  float haloA = EDGE * clamp(0.44 * pulse, 0.0, 0.90) * halo(max(dOuter, 0.0), 0.24 + 0.10 * fl) * edgeMargin;

  // Rich cap shading during sustained hold; brightens strongly during initial white-hot press flare.
  float dome = smoothstep(capR, 0.0, length(p - vec2(-0.08, 0.10))) * (0.40 - 0.12 * clamp(p_depress, 0.0, 1.5));
  vec3 capRgb = mix(c2, c0, clamp(0.24 + dome, 0.0, 0.82));
  capRgb = mix(capRgb, c1, clamp(pipFill * (0.50 + 0.50 * fl) + fl * 0.52, 0.0, 0.95));

  // Backlit LED ring: flares bright white-hot (c1) on press, then settles into rich primary glow with subtle core thread.
  float ringMid = 1.0 - clamp(abs(r - (outerR - rw * 0.5)) / max(rw * 0.5, 0.01), 0.0, 1.0);
  vec3 ringRgb = mix(c0, c1, clamp(ringMid * (0.22 + 0.72 * fl) + fl * 0.62, 0.0, 1.0));

  vec3 col = mix(capRgb, ringRgb, clamp(ringFill, 0.0, 1.0));
  col = inked(col, dOuter * max(1.0, 0.14 / max(p_scale, 0.05)));
  if (hard > 0.5) {
    col = mix(col, c1, stroke(dCap, 0.018) * 0.5 * outerFill);
  }

  float a = outerFill + haloA * (1.0 - outerFill);
  vec3 haloRgb = mix(c0, c1, clamp(0.18 + 0.68 * fl, 0.0, 0.95));
  vec3 rgb = (col * outerFill + haloRgb * haloA * (1.0 - outerFill)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});
