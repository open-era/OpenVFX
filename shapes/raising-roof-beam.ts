import { defineShape } from '../core/define.ts';

// A cast shadow of a timber roof frame on the ground plane. The lamp sits high to the right and in front, so
// the beam's shadow band and the two post shadows slide away from the frame and grow shorter as the lamp rises
// and brightens. Coordinates are the ground plane's own units (x right, y away); SIZE is the layer's half-size.
export const roofShadow = defineShape({
  name: 'roof-shadow',
  about: 'A soft cast shadow of two posts and a beam on the ground, its bar and legs sliding and shrinking with the lamp.',
  params: { span: 0.92, half: 1.22, reachX: 1.05, reachZ: 0.44, postR: 0.32, beamD: 0.19, noise: 0, ox: -0.62, oz: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE + vec2(p_ox, p_oz);
  // The beam's shadow: a rounded band parallel to the beam, shifted away from the lamp.
  vec2 q = abs(w - vec2(-p_reachX, p_reachZ)) - vec2(p_half, p_beamD) + 0.03;
  float dBeam = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.03;
  // Two post shadows: capsules from each post foot to the beam shadow band.
  vec2 ba = vec2(-p_reachX, p_reachZ);
  float len2 = max(dot(ba, ba), 1e-5);
  vec2 pa = w - vec2(p_span, 0.0);
  float h1 = clamp(dot(pa, ba) / len2, 0.0, 1.0);
  float dPost1 = length(pa - ba * h1) - p_postR;
  vec2 pa2 = vec2(-w.x - p_span, w.y);
  float h2 = clamp(dot(pa2, ba) / len2, 0.0, 1.0);
  float dPost2 = length(pa2 - ba * h2) - p_postR;
  float d = min(dBeam, min(dPost1, dPost2));
  float rag = vnoise(w * vec2(3.2, 5.1) + p_noise) * 0.62 + vnoise(w * vec2(8.3, 7.1) - p_noise) * 0.38;
  d += (rag - 0.5) * 0.055;
  float inv = 1.0 / max(SIZE.x, 0.05);
  float dn = d * inv;
  float grain = 0.88 + 0.14 * vnoise(w * vec2(12.0, 2.1) + p_noise * 1.7);
  vec3 body = mix(c0, c1, smoothstep(-0.10, 0.02, dn)) * grain * 0.50;
  float cov = max(fillw(dn, 0.35), EDGE * 0.30 * halo(max(dn, 0.0), 0.22));
  return vec4(inked(body, dn), cov);
}`,
});

// A hewn timber roof beam seen from the front with its top face, end grain, two iron straps and rivets.
// Parameter light carries the lamp's brightness for the sheen on the top edge; seat is the knock pulse.
export const roofBeam = defineShape({
  name: 'roof-beam',
  about: 'A squared timber beam with wood grain, visible top face, end grain rings, iron straps and rivets.',
  params: { grain: 2.3, light: 0, seat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  // Front face, top face and the two end caps.
  vec2 fq = vec2(ax - 0.885, abs(uv.y + 0.14) - 0.46);
  float dFront = max(fq.x, fq.y);
  dFront = max(dFront, (fq.x + fq.y) * 0.7071 - 0.115);
  float ty = clamp((uv.y - 0.32) / 0.52, 0.0, 1.0);
  float dTop = max(ax - mix(0.885, 0.845, ty), max(0.32 - uv.y, uv.y - 0.84));
  float dCap = max(max(0.885 - ax, ax - 0.985), max(-0.58 - uv.y, uv.y - 0.70));
  float dAll = min(min(dFront, dTop), dCap);

  // Wood grain and shading down the front face.
  float streak = vnoise(vec2(uv.x * 3.0 + p_grain, uv.y * 14.0 + p_grain * 1.3));
  float fine = fbm(vec2(uv.x * 8.0 - p_grain, uv.y * 30.0 + 2.0));
  float line = smoothstep(0.56, 0.68, streak);
  float lower = 1.0 - smoothstep(-0.36, -0.12, uv.y);
  vec3 wood = mix(c0, c1, lower) * (0.86 + 0.20 * fine);
  wood = mix(wood, c1, 0.34 * line);

  // Top face catches the lamp from the right; the end caps show rings.
  vec3 topc = mix(c0, c1, 0.10) * (0.96 + 0.16 * p_light) * (0.88 + 0.24 * (uv.x * 0.5 + 0.5));
  topc = mix(topc, c2, 0.08 + 0.14 * p_light);
  topc = mix(topc, c1, 0.10 * line);
  vec2 gc = vec2((ax - 0.94) * 13.0, (uv.y + 0.04) * 3.4);
  float ring = 0.5 + 0.5 * sin(length(gc) * 7.5 + p_grain);
  vec3 capc = mix(c1, c0, 0.30 + 0.30 * ring);
  capc = mix(capc, c2, 0.10 + 0.14 * p_light);

  vec3 col = mix(wood, topc, fillw(dTop, 0.4));
  col = mix(col, capc, fillw(dCap, 0.25));
  col = mix(col, c1, 0.48 * fillw(abs(uv.y - 0.32) - 0.018, 0.05) * fillw(dFront, 0.4));

  // Two iron straps across the front and top, with rivets.
  float strapD = max(abs(ax - 0.575) - 0.050, max(-0.62 - uv.y, uv.y - 0.86));
  float strap = fillw(strapD, 0.12);
  vec3 iron = mix(c2, c1, 0.25) * (0.72 + 0.22 * vnoise(vec2(uv.y * 22.0, p_grain)));
  iron = mix(iron, c0, 0.30 * smoothstep(0.10, 0.50, uv.y + 0.20 * p_light));
  col = mix(col, iron, strap);
  float r1 = length(vec2((ax - 0.575) * 1.35, uv.y - 0.10)) - 0.034;
  float r2 = length(vec2((ax - 0.575) * 1.35, uv.y + 0.34)) - 0.034;
  float rivet = fillw(min(r1, r2), 0.06);
  col = mix(col, mix(c2, c0, 0.55), rivet);

  // Lamp glint along the top edge and a warm seam pulse when the beam seats.
  float glint = fillw(abs(uv.y - 0.36) - 0.022, 0.06) * fillw(ax - 0.85, 0.1);
  col = mix(col, mix(c0, c2, 0.5), 0.34 * p_light * glint);
  float seatLine = fillw(uv.y - 0.80, 0.08) * fillw(ax - 0.84, 0.1);
  col = mix(col, mix(c0, c2, 0.55), 0.34 * p_seat * seatLine);

  float cov = max(fillw(dAll, 0.6), max(strap, rivet));
  return vec4(inked(col, dAll), cov);
}`,
});

// A small hanging work lamp: hot glass, brass cap and base, two guard bars and a cord running off the top.
export const workLamp = defineShape({
  name: 'work-lamp',
  about: 'A hanging work lantern with a glowing glass body, brass cap and base, guard bars and cord.',
  params: { bright: 0.2, grain: 1.7 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  // Glass body, rounded rectangle.
  vec2 g = abs(vec2(uv.x, uv.y + 0.05)) - vec2(0.40, 0.42);
  float dGlass = length(max(g, 0.0)) + min(max(g.x, g.y), 0.0) - 0.06;
  // Tapered cap and base.
  float capW = mix(0.36, 0.16, clamp((uv.y - 0.42) / 0.26, 0.0, 1.0));
  float dCap = max(ax - capW, max(0.42 - uv.y, uv.y - 0.68));
  float baseW = mix(0.30, 0.38, clamp((uv.y + 0.68) / 0.20, 0.0, 1.0));
  float dBase = max(ax - baseW, max(-0.68 - uv.y, uv.y + 0.48));
  // Guard bars and cord.
  float dGuard = max(abs(ax - 0.455) - 0.038, max(-0.52 - uv.y, uv.y - 0.46));
  float dCord = max(ax - 0.036, max(0.68 - uv.y, uv.y - 1.0));
  float dAll = min(min(dGlass, dCap), min(dBase, dCord));

  // Hot glass: bright core, cooler rim.
  float r = length(vec2(uv.x * 1.05, (uv.y + 0.05) * 0.92));
  float heat = clamp(1.0 - r / 0.68, 0.0, 1.0);
  vec3 glass = mix(c1, c0, pow(heat, 0.72) * (0.50 + 0.50 * p_bright));
  glass *= 0.72 + 0.50 * p_bright;
  float fil = max(ax - 0.24, abs(uv.y + 0.05) - 0.035);
  glass = mix(glass, c0, fillw(fil, 0.08) * (0.5 + 0.5 * p_bright));

  // Brass frame with a soft top sheen.
  vec3 brass = mix(c2, c1, 0.30) * 0.80;
  brass += c2 * 0.16 * smoothstep(-0.2, 0.6, uv.y);
  vec3 col = glass;
  col = mix(col, brass, fillw(dCap, 0.2));
  col = mix(col, brass, fillw(dBase, 0.2));
  col = mix(col, brass * 0.85, fillw(dGuard, 0.18));
  col = mix(col, brass * 0.9, fillw(dCord, 0.2));

  float cov = max(fillw(dAll, 0.6), fillw(dGuard, 0.2));
  return vec4(inked(col, dAll), cov);
}`,
});

// Upright timber post for the Canvas fallback of the mesh column: front face, plinth, capital and iron band.
export const postTimber = defineShape({
  name: 'post-timber',
  about: 'An upright squared timber post with a plinth, a capped top and an iron band, shaded toward the lamp.',
  params: { grain: 3.1, light: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float dBody = max(ax - 0.62, max(-0.94 - uv.y, uv.y - 0.72));
  float plinthW = mix(0.82, 0.74, clamp((uv.y + 1.0) / 0.18, 0.0, 1.0));
  float dPlinth = max(ax - plinthW, max(-1.0 - uv.y, uv.y + 0.82));
  float capW = mix(0.80, 0.70, clamp((uv.y - 0.70) / 0.22, 0.0, 1.0));
  float dCap = max(ax - capW, max(0.70 - uv.y, uv.y - 0.92));
  float dBand = max(abs(uv.y - 0.46) - 0.065, ax - 0.64);
  float dAll = min(min(dBody, dPlinth), dCap);

  float g1 = vnoise(vec2(uv.x * 9.0 + p_grain, uv.y * 2.6 + p_grain));
  float g2 = fbm(vec2(uv.x * 18.0 - p_grain, uv.y * 5.0 + 1.7));
  vec3 wood = mix(c1, c0, smoothstep(-0.62, 0.62, uv.x));
  wood *= 0.82 + 0.24 * g1 + 0.10 * g2;
  wood = mix(wood, c1, 0.28 * (1.0 - smoothstep(0.20, 0.75, uv.y)) * smoothstep(0.0, 0.5, g2));
  vec3 capc = mix(c1, c2, 0.30 + 0.25 * p_light) * (0.86 + 0.20 * g1);
  vec3 plinth = mix(c1, c0, 0.30) * (0.80 + 0.18 * g2);
  vec3 col = mix(wood, capc, fillw(dCap, 0.25));
  col = mix(col, plinth, fillw(dPlinth, 0.25));
  float band = fillw(dBand, 0.2);
  col = mix(col, mix(c2, c1, 0.35) * 0.80, band);
  col = mix(col, c2, 0.22 * p_light * smoothstep(-0.1, 0.7, uv.x));
  float cov = max(fillw(dAll, 0.6), band);
  return vec4(inked(col, dAll), cov);
}`,
});

// A round pool of lamp light. Soft in soft themes, a crisp disc without an outline in flat themes, so it
// brightens with the lamp without a coin-like ring.
export const lampHalo = defineShape({
  name: 'lamp-halo',
  about: 'A round pool of lamp light around the lantern, soft in soft themes and a clean disc in flat ones.',
  params: { radius: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float hard = fillw(d, 1.0);
  float soft = clamp(1.0 - r / max(p_radius, 1e-3), 0.0, 1.0);
  float mixv = smoothstep(0.06, 0.40, EDGE);
  float a = mix(hard, soft * soft * (3.0 - 2.0 * soft), mixv);
  vec3 col = mix(mix(c1, c0, 0.30), mix(c1, c0, soft), mixv);
  return vec4(col, a);
}`,
});
