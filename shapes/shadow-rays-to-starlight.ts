import { defineShape } from '../core/index.ts';

// Shared by the dark ray veil and the starlight it breaks into: the same fan of rays around an umbral hub,
// the same radial front that crumbles inward from the ray tips, and the same palette coordinates.
const rayLib = `
const float RAY_TAU = 6.2831853;
vec2 rayVec(vec2 uv, float slant, float rise) {
  return vec2((uv.x - slant) * ASPECT, uv.y - rise);
}
// A smooth fan coordinate: whole numbers are ray centres, 0.5 is a gap centre. Integer rays keep it continuous.
float rayFan(vec2 p, float rays, float curl, float phase, float wob) {
  float r = length(p);
  float ang = atan(p.x, p.y + 0.0001);
  return (ang + phase) * rays / RAY_TAU + curl * r + wob * sin(r * 1.35 + PLAY * 5.7);
}
// 1 while the shadow at radius r is still whole, 0 once the crumble front has passed it inward.
float rayFront(float brk) {
  return mix(4.1, -0.85, brk);
}
float rayIntact(float r, float brk, float ang) {
  float front = rayFront(brk);
  vec2 q = vec2(cos(ang), sin(ang)) * (0.9 + r * 1.1) + PLAY * 7.3;
  float tear = fbm(q + vec2(0.0, -T * 0.05));
  float jag = front + (tear - 0.5) * 1.15;
  return 1.0 - smoothstep(jag - 0.34, jag + 0.05, r);
}
// Half-width of one ray's dark core at radius r, in fan-cell units.
float rayWidth(float r, float width, float rank) {
  float taper = mix(1.18, 0.28, smoothstep(0.1, 1.8, r));
  return width * (0.52 + 0.96 * rank) * taper;
}
`;

export const rayVeil = defineShape({
  name: 'shadow-ray-veil',
  about: 'A deepening night sky of distinct dark fog rays fanning from an umbral hub, with twilight in the gaps.',
  params: { slant: 0, rise: 0.36, rays: 7, phase: 0, curl: 0.16, width: 0.24, reach: 4.1, fill: 0, brk: 0, hub: 0.3, feather: 1, tint: 0 },
  glsl: `${rayLib}
vec4 shape(vec2 uv) {
  vec2 p = rayVec(uv, p_slant, p_rise);
  float r = length(p);
  float ang = atan(p.x, p.y + 0.0001);
  float fan = rayFan(p, p_rays, p_curl, p_phase, 0.16);
  float cell = floor(fan);
  float cellId = mod(cell, p_rays);
  float edge = abs(fract(fan) - 0.5);
  float rank = hash21(vec2(cellId, 7.13) + PLAY * 3.0);
  float soft = (0.028 + 0.05 * EDGE) * p_feather;
  // Dark core of each ray, measured without the cover widening so the rays stay distinct at full cover.
  float hwTone = rayWidth(r, p_width, rank);
  float tone = 1.0 - smoothstep(hwTone - soft, hwTone + soft, edge);
  // Widen the fingers to close every gap as the shadow covers the whole sky.
  float hw = mix(hwTone, 0.75, p_fill);
  float ray = 1.0 - smoothstep(hw - soft, hw + soft, edge);
  // Finger reach, with a swaying, serrated tip.
  float reach = p_reach * (0.68 + 0.32 * rank);
  float wig = 0.07 * sin(ang * 23.0 + rank * 17.0 + T * 0.8)
    + 0.12 * (vnoise(vec2(cellId * 2.7 + 4.0, r * 1.5 - T * 0.22 + rank * 3.0)) - 0.5);
  float len = reach + wig * smoothstep(0.3, 1.5, r);
  float caps = 1.0 - smoothstep(len - 0.18, len + 0.08, r);
  float hubR = p_hub * clamp(p_reach / 3.4, 0.0, 1.0);
  float hub = hubR > 0.0 ? 1.0 - smoothstep(hubR - 0.16, hubR + 0.02, r) : 0.0;
  float body = max(hub, ray * caps);
  float intact = rayIntact(r, p_brk, ang);
  float alpha = body * intact;
  // Palette: deep night in the ray cores, dusk glow in the gaps, a pale rim around the hub.
  float grad = smoothstep(-1.0, 1.0, uv.y + 0.22 * uv.x);
  float sweep = 0.88 + 0.16 * sin(ang * 6.0 + r * 1.4 + PLAY * 5.0);
  // A game's own colours paint the sky bright enough to read as those colours; the theme's stay a deep night.
  float fDusk = mix(0.26 + 0.09 * grad, 0.66 + 0.14 * grad, p_tint);
  float fNight = mix(0.13 + 0.07 * (1.0 - grad), 0.60 + 0.12 * (1.0 - grad), p_tint);
  vec3 dusk = mix(c2, c0, mix(0.12 + 0.22 * grad, 0.10 + 0.12 * grad, p_tint)) * fDusk * sweep;
  vec3 night = mix(c1, c0, mix(0.08 + 0.14 * grad, 0.08 + 0.10 * grad, p_tint)) * fNight;
  vec3 rgb = mix(dusk, night, max(tone, hub * 0.9));
  float rim = halo(abs(r - hubR), 0.22) * 0.34 * (1.0 - 0.55 * p_fill) * step(0.001, hubR);
  rgb = mix(rgb, c0 * 0.75, rim);
  return vec4(rgb, alpha);
}`,
});

export const rayStars = defineShape({
  name: 'shadow-ray-stars',
  about: 'Seeded pinpoints and four-point sparkles that light up along the dissolving shadow rays as the front passes.',
  params: { slant: 0, rise: 0.36, rays: 7, phase: 0, curl: 0.16, width: 0.24, cells: 9, size: 1, twinkle: 2.2, brk: 0, fine: 0, seed: 0, minR: 0 },
  glsl: `${rayLib}
vec4 shape(vec2 uv) {
  vec2 grid = vec2(ASPECT, 1.0) * p_cells;
  vec2 pos = uv * grid + PLAY * 7.0 + p_seed * 17.3;
  vec2 cell = floor(pos);
  float rank = hash21(cell + 5.1);
  vec2 site = 0.18 + 0.64 * vec2(hash21(cell + 1.8), hash21(cell + 8.7));
  vec2 off = fract(pos) - site;
  vec2 centre = uv - off / grid;
  vec2 p = rayVec(centre, p_slant, p_rise);
  float r = length(p);
  float fan = rayFan(p, p_rays, p_curl, p_phase, 0.16);
  float cellId = mod(floor(fan), p_rays);
  float edge = abs(fract(fan) - 0.5);
  float rankB = hash21(vec2(cellId, 7.13) + PLAY * 3.0);
  float hwTone = rayWidth(r, p_width, rankB);
  float onRay = 1.0 - smoothstep(hwTone * 0.55, hwTone * 1.15 + 0.05, edge);
  // The crumble front travels inward from the tips; a star lights as it passes its radius.
  float front = rayFront(p_brk);
  float seen = smoothstep(front - 0.05, front + 0.55, r);
  float fieldRank = hash21(cell + 3.3);
  float inField = smoothstep(0.42, 0.82, fieldRank);
  float along = smoothstep(0.25, 0.82, rank) * onRay;
  float lit = max(inField * (0.55 + 0.45 * along), along);
  lit *= mix(1.0, 0.55, step(0.5, p_fine));
  float pulse = 0.78 + 0.22 * sin(T * p_twinkle * (1.4 + 2.6 * rank) + rank * 61.0);
  vec2 ad = abs(off);
  float radius = (0.045 + 0.10 * rank) * p_size * (0.72 + 0.8 * onRay) * pulse;
  radius = max(radius, p_minR * (0.75 + 0.35 * onRay));
  radius = max(radius, min(0.20, 0.49 * PIXEL * p_cells));
  float pin = fillw(length(off) - radius, radius);
  float rayD = min(ad.x, ad.y) + max(ad.x, ad.y) * 0.17;
  float shine = fillw(rayD - radius * 0.68, radius * 0.46) * smoothstep(0.35, 0.9, rank + 0.5 * onRay);
  float mist = halo(length(off), 3.4 * radius) * EDGE * 0.52;
  float mask = 1.0 - smoothstep(0.42, 0.495, max(ad.x, ad.y));
  float cover = max(max(pin, shine), mist) * lit * seen * mask;
  vec3 tint = mix(c0, c1, smoothstep(0.15, 0.82, hash21(cell + 12.7)));
  vec3 rgb = mix(tint, c2, clamp(pin * (0.35 + 0.5 * along) + shine * 0.8, 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

export const rayHalo = defineShape({
  name: 'shadow-ray-halo',
  about: 'The umbral hub blooming into a bright four-point star while the dark rays break apart.',
  params: { slant: 0, rise: 0.36, radius: 0.3, glow: 1, phase: 0, star: 1, brk: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2((uv.x - p_slant) * ASPECT, uv.y - p_rise) / max(0.05, p_radius);
  vec2 q = rot2(p_phase) * p;
  vec2 qd = rot2(0.785398) * q;
  float r = length(q);
  float core = halo(r, 0.80 * p_glow);
  float ring = halo(abs(r - 0.58), 0.34) * 0.22 * EDGE;
  // Two long crux spikes and two shorter diagonal ones, ending well inside the screen.
  float hsp = pow(max(0.0, 1.0 - abs(q.y) * 5.5), 2.8) * max(0.0, 1.0 - abs(q.x) * 0.82);
  float vsp = pow(max(0.0, 1.0 - abs(q.x) * 5.5), 2.8) * max(0.0, 1.0 - abs(q.y) * 0.82);
  float dsp = (pow(max(0.0, 1.0 - abs(qd.y) * 6.5), 2.8) * max(0.0, 1.0 - abs(qd.x) * 1.45)
    + pow(max(0.0, 1.0 - abs(qd.x) * 6.5), 2.8) * max(0.0, 1.0 - abs(qd.y) * 1.45)) * 0.5;
  float rays = (hsp + vsp + dsp) * p_star * smoothstep(0.02, 0.28, p_brk + 0.12);
  float body = clamp(max(pow(core, 1.35), max(rays, ring)) + core * 0.5, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.08, 0.85, r));
  rgb = mix(rgb, c2, (1.0 - smoothstep(0.0, 0.45, r)) * 0.85);
  return vec4(rgb, body);
}`,
});
