// Shapes for explosion.mushroom-cloud: the rising narrowing stem and the swelling fireball dome that rolls over
// into an asymmetric billowing mushroom cap (hot underside lit by the core, top cooling to smoke, thinning cleanly).
import { defineShape } from '../core/define.ts';

export const mushroomStem = defineShape({
  name: 'mushroom-stem',
  about:
    'The fiery rising stem of a mushroom cloud: flares at the ground base, narrows through the waist, billows upward, ' +
    'cools from hot c2/c0 core to smoky c1 edges, and thins away by distance erosion.',
  params: {
    /** Height of the stem top above the ground, in effect units. */
    top: 3.2,
    /** Half-width available for the stem where it meets the centre of the cap. */
    shoulder: 0.85,
    /** Base half-width of the stem in effect units. */
    width: 0.62,
    /** How strongly the middle waist pinches narrower (0..1). */
    narrow: 1,
    /** Local half-extents before the player resizes this part. */
    halfW: 2.5,
    halfH: 3.5,
    /** Upward convective roll offset. */
    roll: 0,
    /** 0 = blazing fire core, 1 = cooled smoky column with hot inner glow. */
    cool: 0.4,
    /** 0 = solid column, 1 = eroded away cleanly to nothing. */
    thin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_top <= 0.03 || p_thin >= 0.99) return vec4(0.0);
  float x = uv.x * p_halfW;
  float y = uv.y * p_halfH;
  float top = max(p_top, 0.05);
  float h = clamp(y / top, 0.0, 1.0);

  // Subtle organic sway so the rising column never looks ruler-straight or mirror-symmetric.
  float ph = fract(PLAY * 7.31) * 5.0;
  float sway = p_width * 0.14 * sin(h * 4.5 - p_roll * 0.9 + ph) * sin(3.14159265 * h);
  float xs = x - sway;

  // Iconic narrowing stem: flared skirt foot at ground, pinched waist, flaring into the cap underside.
  float waist = 1.0 - 0.44 * clamp(p_narrow, 0.0, 1.0) * sin(3.14159265 * clamp(h * 1.04, 0.0, 1.0));
  float foot = 1.0 + 0.68 * pow(1.0 - h, 2.3);
  float join = 1.0 + 0.42 * pow(h, 2.5);
  float halfW = max(0.02, p_width * waist * foot * join * (1.0 - 0.48 * p_thin));

  float n1 = fbm(vec2(xs * 1.45 / max(p_width, 0.25) + ph, y * 1.0 - p_roll * 1.8));
  float n2 = fbm(vec2(xs * 2.9 / max(p_width, 0.25) + ph * 1.7 + 2.3, y * 2.0 - p_roll * 3.0));
  float billow = (n1 * 0.62 + n2 * 0.38 - 0.47) * p_width * 0.68;
  float erode = p_thin * p_width * (0.35 + 1.45 * (0.55 * n1 + 0.45 * n2));

  // A broad base can support a very narrow cap. Keep the joint inside the dome as both rise.
  float span = halfW + billow;
  span = mix(span, min(span, p_shoulder), smoothstep(0.54, 0.93, h));
  float dx = abs(xs) - span + erode;
  float dy = max(-y, y - top);
  float du = length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0);
  float d = du / max(p_halfH, 0.25);

  float bodyA = fill(d);
  float coreHeat = (1.0 - smoothstep(0.0, halfW * 0.95, abs(xs))) * (1.0 - 0.66 * p_cool) * (0.48 + 0.52 * h) * (1.0 - 0.72 * p_thin);
  float haloA = EDGE * 0.45 * (0.3 + 0.7 * coreHeat) * halo(max(d, 0.0), 0.12) * step(-0.08, y);
  float a = clamp(max(bodyA, haloA), 0.0, 1.0);

  vec3 smokeDark = c1 * 0.34;
  vec3 smokeMid = mix(c1 * 0.56, c0 * 0.78, 0.38) * (0.76 + 0.46 * n2);
  vec3 fire = mix(c0, c2, smoothstep(0.35, 0.85, coreHeat + 0.25 * (1.0 - n1)));
  float hot = clamp(coreHeat + (1.0 - p_cool) * 0.55 * (1.0 - 0.5 * p_thin), 0.0, 1.0);
  vec3 col = mix(mix(smokeDark, smokeMid, smoothstep(0.28, 0.74, n1)), fire, smoothstep(0.18, 0.68, hot));
  col = mix(col, c0, smoothstep(-0.01, 0.025, d) * (0.4 + 0.6 * hot));
  return vec4(inked(col, d * 1.65), a);
}`,
});

export const mushroomCap = defineShape({
  name: 'mushroom-cap',
  about:
    'A ground dome of fire that lifts and rolls over into a wide, plump, asymmetric mushroom cap: hot underside lit ' +
    'by c2/c0, cooling cauliflower top in smoky c1, breaking into thinning wisps cleanly as thin reaches 1.',
  params: {
    /** Height of the cap centre above the ground, in effect units. */
    cy: 0.4,
    /** Horizontal half-width of the dome/cap in effect units. */
    rx: 1.5,
    /** Vertical half-height of the dome/cap in effect units. */
    ry: 1.1,
    /** Local half-extents before the player resizes this part. */
    halfW: 2.5,
    halfH: 3.5,
    /** 0 = hemispherical ground fire dome, 1 = full curled mushroom cap with tucked underside. */
    curl: 0,
    /** Toroidal convective roll phase. */
    roll: 0,
    /** 0 = blinding fire dome, 1 = underside still lit hot while crown cools to billowing smoke. */
    cool: 0,
    /** 0 = dense cap, 1 = thinned and eroded away cleanly into wisps to nothing. */
    thin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_rx <= 0.03 || p_ry <= 0.03 || p_thin >= 0.99) return vec4(0.0);
  float x = uv.x * p_halfW;
  float y = uv.y * p_halfH + p_cy;
  float rx = max(p_rx, 0.1);
  float ry = max(p_ry, 0.1);
  float qx = x / rx;
  float qy = (y - p_cy) / ry;
  float ax = abs(qx);

  // Asymmetric toroidal convective roll: smooth signed dirX pushes flow outward on both sides without mirror symmetry.
  float ang = atan(qy, ax);
  float fullAng = atan(qy, qx);
  float swirl = ang - p_roll * 2.1;
  float dirX = qx / sqrt(qx * qx + 0.08);
  float ph = fract(PLAY * 11.37) * 5.0;
  vec2 flowUv = vec2(qx * 1.9 + dirX * cos(swirl) * 0.42, qy * 1.9 + sin(swirl) * 0.42);
  float n1 = fbm(flowUv * 1.35 + vec2(ph, ph * 0.6));
  float n2 = fbm(vec2(qx * 3.1 + ph * 1.4 + 3.1, qy * 2.8 - p_roll * 1.45));
  float billow = (n1 * 0.6 + n2 * 0.4 - 0.46);

  // Plump, rounded mushroom crown with broad shoulders and gently curled toroidal underside lobes.
  float arch = p_curl * 0.20 * exp(-ax * ax * 3.2);
  float lipDroop = p_curl * 0.22 * exp(-pow(abs((ax - 0.68) / 0.34), 2.0));
  float qyShaped = qy - arch + lipDroop * (1.0 - smoothstep(-0.45, 0.25, qy));

  // Broad majestic dome top (superellipse shoulders) rather than a narrow pointed peak.
  float yScale = mix(1.18 + 0.12 * p_curl, 0.92, smoothstep(-0.35, 0.3, qyShaped));
  float sx = ax;
  float sy = abs(qyShaped * yScale);
  float rCap = pow(pow(sx, 2.15) + pow(sy, 2.15), 1.0 / 2.15);

  // Asymmetric cauliflower cloud lobes around the crown and rolling rim.
  float lobes = 0.075 * sin(fullAng * 5.0 - p_roll * 2.2 + ph)
    + 0.05 * cos(fullAng * 8.0 + p_roll * 1.7 + ph * 1.9)
    + 0.03 * sin(fullAng * 12.0 - p_roll * 3.0);
  float dNorm = rCap - (0.94 + billow * 0.36 + lobes * (0.42 + 0.58 * p_curl));

  // Cut cleanly along the ground (y >= 0) while swelling as a ground fire dome.
  float dUnits = dNorm * min(rx, ry);
  dUnits = max(dUnits, -y);

  // Break the thinning cap into airy smoke wisps across its whole width (not collapsing into a lone central dot).
  float wispNoise = 0.48 * n1 + 0.52 * n2;
  dUnits += p_thin * min(rx, ry) * (0.18 + 1.62 * wispNoise);
  float d = dUnits / max(p_halfH, 0.25);

  // Underside lit by the hot core, upper crown cooling into billowing cauliflower smoke.
  float under = 1.0 - smoothstep(-0.42, 0.38, qy + 0.22 * ax * ax);
  float cracks = (1.0 - smoothstep(0.22, 0.56, n1)) * (0.42 + 0.58 * under) * (1.0 - 0.52 * p_cool);
  float heat = clamp(mix(1.0, under * 0.95 + cracks * 0.4, p_cool) * (1.0 - 0.6 * p_thin), 0.0, 1.0);

  float bodyA = fill(d);
  float haloA = EDGE * 0.55 * (0.2 + 0.8 * heat) * halo(max(d, 0.0), 0.13) * step(-0.08, y);
  float a = clamp(max(bodyA, haloA), 0.0, 1.0);

  // All colours come from c0 (primary), c1 (secondary), c2 (core) so every recolour transforms fire AND smoke together.
  vec3 smokeDark = c1 * 0.30;
  vec3 smokeMid = mix(c1 * 0.58, c0 * 0.72, 0.36) * (0.74 + 0.50 * n2);
  vec3 smoke = mix(smokeDark, smokeMid, smoothstep(0.24, 0.74, n1 + 0.16 * qy));
  vec3 fire = mix(c0, c2, smoothstep(0.45, 0.9, heat + 0.18 * (1.0 - n1)));
  vec3 col = mix(smoke, fire, smoothstep(0.15, 0.62, heat));

  // Soft cauliflower highlight along upper billow edges + glowing underside tint.
  float rim = smoothstep(-0.15, -0.015, d) * smoothstep(-0.1, 0.85, qy) * (1.0 - heat) * 0.30;
  col += c0 * rim;
  col = mix(col, mix(c0, c2, heat * 0.6), smoothstep(-0.01, 0.025, d));
  return vec4(inked(col, d * 1.75), a);
}`,
});
