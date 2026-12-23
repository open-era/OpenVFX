// Custom WGSL-portable shapes for earth.stacked-clay-jar-tower:
// 1. caravanseraiGateArch: high roadside inn mudbrick/stone archway with stacked terracotta jars by the piers and a low-sun beam.
// 2. sunlitDustPlume: billowy pale hoof-kicked caravan dust cloud hanging in the low sun over the gateway and slowly thinning.
import { defineShape } from '../core/define.ts';

export const caravanseraiGateArch = defineShape({
  name: 'caravanserai-gate-arch',
  about: 'A high roadside caravanserai archway with flanking stacked clay jars, coursed stone masonry and a slanting low-sun beam.',
  thin: '',
  params: {
    scale: 1,
    width: 1,
    sun: 1,
  },
  glsl: `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdArchOpening(vec2 p, float halfW, float springY, float baseY) {
  float rectD = sdBoxR(p - vec2(0.0, (springY + baseY) * 0.5), vec2(halfW, (springY - baseY) * 0.5), 0.01);
  float capD = length(vec2(p.x, (p.y - springY) * 0.92)) - halfW;
  return min(rectD, capD);
}

float sdClayJar(vec2 p, vec2 c, float r) {
  vec2 q = p - c;
  // Tapered terracotta amphora/jar silhouette: flat foot, rounded shoulder, flared mouth lip.
  float belly = length(vec2(q.x * 1.18, q.y * 0.94)) - r;
  float trimBase = -q.y - r * 0.82;
  float body = max(belly, trimBase);
  float neck = sdBoxR(q - vec2(0.0, r * 0.9), vec2(r * 0.42, r * 0.16), 0.012);
  float lip = sdBoxR(q - vec2(0.0, r * 1.06), vec2(r * 0.56, r * 0.08), 0.015);
  return min(body, min(neck, lip));
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  float aa = EDGE > 0.2 ? 0.02 : max(0.009, PIXEL * 0.85);
  float gw = clamp(p_width, 0.65, 1.45);
  float openHalf = clamp(0.24 * gw, 0.16, 0.36);
  float outerHalf = clamp(openHalf + 0.34, 0.54, 0.72);

  // Main stepped mudbrick caravanserai gatehouse wall + crenellated parapet merlons.
  float wallD = sdBoxR(p - vec2(0.0, 0.04), vec2(outerHalf, 0.52), 0.03);
  float crownD = sdBoxR(p - vec2(0.0, 0.57), vec2(outerHalf + 0.04, 0.048), 0.018);
  // Three classic caravanserai mudbrick merlons crowning the high gateway parapet (zero loops).
  float merlonC = sdBoxR(p - vec2(0.0, 0.65), vec2(0.11, 0.055), 0.015);
  float merlonS = sdBoxR(vec2(abs(p.x) - (outerHalf - 0.1), p.y - 0.65), vec2(0.1, 0.055), 0.015);
  float sillD = sdBoxR(p - vec2(0.0, -0.52), vec2(outerHalf + 0.12, 0.062), 0.025);
  float gateMass = min(min(min(wallD, crownD), min(merlonC, merlonS)), sillD);

  // Carve the high rounded gateway arch opening through the center.
  float openD = sdArchOpening(p, openHalf, 0.14, -0.52);
  float archD = max(gateMass, -openD);

  // Flanking stacked terracotta clay jar towers beside both gate piers!
  float jarX = outerHalf - 0.14;
  float jarL1 = sdClayJar(p, vec2(-jarX, -0.35), 0.125);
  float jarL2 = sdClayJar(p, vec2(-jarX + 0.01, -0.13), 0.098);
  float jarL3 = sdClayJar(p, vec2(-jarX + 0.02, 0.06), 0.072);
  float jarR1 = sdClayJar(p, vec2(jarX, -0.35), 0.122);
  float jarR2 = sdClayJar(p, vec2(jarX - 0.01, -0.13), 0.092);
  float jarsD = min(min(min(jarL1, jarL2), jarL3), min(jarR1, jarR2));

  float solidD = min(archD, jarsD);

  // Coursed sandstone/mudbrick horizontal joints and arch voussoir border (c2 secondary).
  float course = abs(fract((p.y + 0.55) * 5.2) - 0.5);
  float mortar = 1.0 - smoothstep(0.42, 0.48, course);
  float voussoir = 1.0 - smoothstep(0.0, 0.078, abs(openD - 0.048));
  float sunSide = clamp(dot(normalize(p + vec2(0.0001)), vec2(-0.65, 0.76)), -1.0, 1.0);

  vec3 wallCol = mix(c2 * 0.76, c2, 0.45 + 0.35 * (sunSide * 0.5 + 0.5));
  wallCol = mix(wallCol, mix(c2, c0, 0.45), voussoir * 0.65);
  wallCol = mix(wallCol, c2 * 0.6, (1.0 - mortar) * 0.24);

  // Terracotta stacked jars painted in vivid c0 (primary) with warm sunlit c1 (accent) shoulder glints.
  float onJars = 1.0 - smoothstep(-aa, aa, jarsD);
  float jarRim = smoothstep(-0.085, 0.0, jarsD) * smoothstep(-0.2, 0.8, sunSide);
  vec3 jarCol = mix(c0, mix(c0, c2, 0.36), smoothstep(-0.02, 0.09, abs(p.x) - jarX) * 0.42);
  jarCol = mix(jarCol, c1, clamp(jarRim * 0.82 + 0.24 * p_sun, 0.14, 0.88));

  // Sunlit packed-earth threshold strip along the bottom sill.
  float onSill = (1.0 - smoothstep(-aa, aa, sillD)) * smoothstep(-0.56, -0.45, p.y);
  vec3 col = mix(wallCol, mix(c0, c2, 0.32), onSill * 0.68);
  col = mix(col, jarCol, onJars * 0.96);

  // Clean diagonal low-sun light shafts slanting from top-left arch down to bottom-right threshold!
  float sunAmt = clamp(0.35 + 0.55 * p_sun, 0.2, 1.45);
  float rayCoord = p.x + p.y * 0.52;
  float ray1 = exp(-pow(abs((rayCoord - 0.04) / max(0.11, openHalf * 0.55)), 2.0));
  float ray2 = exp(-pow(abs((rayCoord + 0.14) / max(0.075, openHalf * 0.34)), 2.0)) * 0.75;
  float inPortal = 1.0 - smoothstep(-0.015, 0.03, openD);
  float shaftMask = inPortal * max(ray1, ray2) * smoothstep(-0.52, -0.44, p.y);

  if (EDGE > 0.2) {
    float bodyA = (1.0 - smoothstep(-0.024, 0.024, solidD * sc));
    float beamA = shaftMask * clamp(0.46 * sunAmt, 0.16, 0.76);
    float g = halo(max(solidD * sc, 0.0), 0.075) * EDGE * clamp(0.16 * sunAmt, 0.08, 0.32);
    vec3 beamCol = mix(c0, c1, 0.72);
    vec3 outCol = mix(beamCol, col, clamp(bodyA * 1.15, 0.0, 1.0));
    float finalA = clamp(max(bodyA, max(beamA, g)), 0.0, 1.0);
    return vec4(outCol, finalA);
  }
  // Flat themes: crisp diagonal sunlit beam bands slashing cleanly across the open portal down to the sill.
  float bodyA = fill(solidD * sc);
  float flatRay = inPortal * max(step(abs(rayCoord - 0.03), openHalf * 0.26), step(abs(rayCoord + 0.13), openHalf * 0.14));
  float flatBeam = flatRay * smoothstep(-0.51, -0.47, p.y) * (1.0 - bodyA);
  vec3 flatCol = bodyA > 0.5 ? inked(col, solidD * sc) : mix(c0, c1, 0.76);
  return vec4(flatCol, max(bodyA, flatBeam));
}`,
});

export const sunlitDustPlume = defineShape({
  name: 'caravanserai-dust-plume',
  about: 'A billowy pale caravan dust plume rising under a roadside archway, rim-lit by low afternoon sun as it hangs and thins.',
  thin: '',
  params: {
    scale: 1,
    rise: 0.5,
    thin: 0,
    sun: 1,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02 || p_thin > 0.96) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;

  float r = clamp(p_rise, 0.0, 1.35);
  float driftX = (U - 0.32) * 0.28;
  // Five billowing sunlit dust lobes curling up and drifting gently over the gateway (zero loops).
  float b1 = length(p - vec2(-0.26 + driftX * 0.7, -0.14 + r * 0.18)) - (0.29 + 0.07 * r);
  float b2 = length(p - vec2(0.02 + driftX, 0.05 + r * 0.26)) - (0.36 + 0.08 * r);
  float b3 = length(p - vec2(0.3 + driftX * 1.1, -0.1 + r * 0.17)) - (0.27 + 0.06 * r);
  float b4 = length(p - vec2(-0.12 + driftX * 1.2, 0.24 + r * 0.28)) - (0.24 + 0.05 * r);
  float b5 = length(p - vec2(0.2 + driftX * 0.85, 0.2 + r * 0.24)) - (0.23 + 0.05 * r);

  float d = smin(smin(b1, b2, 0.16), b3, 0.16);
  d = smin(d, smin(b4, b5, 0.15), 0.16);
  // Thin the plume smoothly from outer edges inward as the dust settles.
  float thinShrink = clamp(p_thin, 0.0, 1.0) * 0.3;
  d += thinShrink;

  float sunAmt = clamp(0.35 + 0.55 * p_sun, 0.2, 1.5);

  // Soft sunlit golden top-left rim (c1 accent), pale dusty body (c0 primary), shaded threshold belly (c2 secondary).
  float topLight = clamp((p.y - p.x * 0.42 + 0.46) / 0.92, 0.0, 1.0);
  float puffRib = 0.5 + 0.5 * sin(b2 * 18.0 - b4 * 12.0);
  float rimCatch = (1.0 - smoothstep(-0.18, 0.02, d)) * smoothstep(0.3, 0.86, topLight);
  vec3 col = mix(mix(c2, c0, 0.48), c0, smoothstep(0.12, 0.72, topLight));
  col = mix(col, c1, clamp(rimCatch * 0.78 * sunAmt + smoothstep(0.55, 0.94, topLight) * 0.42 * sunAmt + puffRib * 0.12, 0.0, 0.94));

  float fadeThin = 1.0 - smoothstep(0.52, 0.96, clamp(p_thin, 0.0, 1.0));
  if (EDGE > 0.2) {
    float cloudA = (1.0 - smoothstep(-0.14, 0.1, d * sc)) * fadeThin * 0.9;
    float g = halo(max(d * sc, 0.0), 0.11) * EDGE * 0.26 * sunAmt * fadeThin;
    return vec4(col, clamp(max(cloudA, g), 0.0, 0.94));
  }
  float bodyA = fill(d * sc) * step(0.08, fadeThin);
  return vec4(inked(col, d * sc), bodyA);
}`,
});
