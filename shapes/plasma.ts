// Shapes for a clean sci-fi plasma explosion:
//   `plasmaShell`: an energy sphere that inflates from a hot core and hollows out from the inside into a thinning shell.
//   `plasmaArcs`: short jagged electric arcs crackling off the shell's surface, folded into polar sectors (3 iterations).
import { defineShape } from '../core/define.ts';

export const plasmaShell = defineShape({
  name: 'plasma-shell',
  about:
    'A sci-fi plasma sphere that hollows from the centre as `hole` overtakes `radius`: c0 main shell, c1 hot core ' +
    'and inner rim, c2 deeper outer edge. Leave margin outside `radius` inside the quad for soft glow.',
  params: {
    /** Outer radius of the shell, as a fraction of the quad half-size (keep <= 0.76 for glow margin). */
    radius: 0.72,
    /** Inner hollow radius, 0..radius. As hole approaches radius, the shell thins to a crisp ring and vanishes. */
    hole: 0,
    /** Strength of the inner hot core glow while the sphere is still inflating (0..1). */
    core: 1,
    /** Soft outer halo strength in glowing themes, 0..1.5. */
    halo: 1,
    /** 1 draws opaque cel bands with no translucent interior (for flat/pixel themes where solid > 0). */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = max(p_radius, 1e-4);
  float H = clamp(p_hole, 0.0, R);
  float wall = R - H;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float S = clamp(p_solid, 0.0, 1.0);
  // Cut cleanly to zero once the thinning shell is narrower than ~1 pixel so flat/pixel themes never leave dots.
  float minWall = mix(0.004, max(0.85 * px, 0.75 * PIXEL), S);
  float on = step(minWall, wall) * step(0.01, R);

  // Signed distance to the hollow shell (negative inside the shell wall).
  float dOut = r - R;
  float dIn = H - r;
  float d = H > 0.002 ? max(dOut, dIn) : dOut;
  float fillA = fillw(d, clamp(wall * 1.4, 0.14, 0.7)) * on;

  // Normalised position across the shell wall: 0 at inner edge (or centre), 1 at outer rim.
  float t = clamp((r - H) / max(wall, 1e-4), 0.0, 1.0);
  // Subtle geometric energy banding on the sphere so it reads as contained plasma rather than a plain circle.
  float ang = atan(uv.y, uv.x);
  float band = 0.5 + 0.5 * cos(r * 22.0 - U * 12.56637 + PLAY * 19.0) * cos(ang * 3.0 + PLAY * 11.0);

  // Colour shading: blazing c1 inner rim/core -> vivid c0 body -> deeper c2 outer rim.
  float innerHot = (1.0 - smoothstep(0.0, 0.42, t)) * mix(0.65, 1.0, clamp(p_core, 0.0, 1.0));
  vec3 col = mix(c0, c2, smoothstep(0.55, 1.0, t));
  col = mix(col, c1, clamp(innerHot + 0.16 * band * (1.0 - 0.5 * t), 0.0, 1.0));

  // Interior fill in soft themes fades slightly toward the middle once hollowing begins, creating a 3D bubble feel.
  float shellDensity = mix(1.0, 0.72 + 0.28 * smoothstep(0.3, 0.9, t), (1.0 - S) * smoothstep(0.0, 0.25, H / R));
  float bodyA = fillA * shellDensity;

  // Proportional ink outline on the outer edge only so a thinning shell stays bright instead of turning black.
  float inkD = dOut * max(1.0, 0.09 / max(wall, 1e-4));
  vec3 inkedCol = inked(col, inkD);

  // Soft outer halo in glowing themes, fading cleanly before the quad border.
  float edgeMask = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float haloR = clamp(wall * 0.65 + 0.14, 0.08, 0.26);
  float haloA = (1.0 - S) * EDGE * p_halo * 0.72 * halo(max(d, 0.0), haloR) * edgeMask * on;

  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 haloCol = mix(c2, c0, clamp(haloA * 1.4, 0.0, 1.0));
  vec3 rgb = (inkedCol * bodyA + haloCol * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

export const plasmaArcs = defineShape({
  name: 'plasma-arcs',
  about:
    'Short jagged electric arcs crackling radially off a sphere of radius `inner` out by `reach` (in quad half-size ' +
    'units). Uses 3-sector polar folding so up to 12 arcs draw cleanly in 3 iterations. c0 core, c1 primary, c2 accent.',
  params: {
    /** Number of arcs around the shell (rounded; 0 draws nothing). */
    arcs: 6,
    /** Inner shell radius where the arcs root, in quad half-size units. */
    inner: 0.48,
    /** Radial length of each arc beyond `inner`, in quad half-size units. */
    reach: 0.28,
    /** Half-width of each jagged arc line, in quad half-size units. */
    width: 0.022,
    /** Sideways jag amplitude, in quad half-size units. */
    jag: 0.075,
    /** Re-randomisation rate in Hz (0 holds static arcs for reduced motion). */
    crackle: 18,
    /** Soft glow strength on glowing themes. */
    halo: 1,
  },
  glsl: `// Returns (distance to segment, parameter t along segment 0..1) so arcs can taper to a sharp electric tip.
vec2 plasmaSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return vec2(length(pa - ba * h), h);
}
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float N = floor(p_arcs + 0.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float on = step(0.5, N) * step(0.004, p_width) * step(0.02, p_reach);

  float sector = TAU / max(N, 1.0);
  float spin = PLAY * TAU;
  float ang = mod(atan(uv.y, uv.x) - spin + TAU, TAU);
  float base = floor(ang / sector);
  float tick = p_crackle > 0.0 ? floor(T * p_crackle) : 0.0;
  float sBase = floor(PLAY * 97.0) + tick * 13.0;

  float dMin = 1e3;
  float tMin = 0.0;
  // Check the fragment's own sector and both neighbours so kinks never clip at sector edges (3 steps).
  for (int j = -1; j <= 1; j++) {
    float k = mod(base + float(j) + N, N);
    float h0 = hash21(vec2(k + 1.0, floor(PLAY * 73.0) + 3.0));
    float h1 = hash21(vec2(k + 5.0, sBase + 1.0));
    float h2 = hash21(vec2(k + 9.0, sBase + 2.0));
    float h3 = hash21(vec2(k + 13.0, sBase + 3.0));
    float a0 = spin + (k + 0.3 + 0.4 * h0) * sector;
    vec2 dir = vec2(cos(a0), sin(a0));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = p_reach * (0.64 + 0.36 * h1);
    vec2 p0 = dir * max(0.02, p_inner - 0.02);
    vec2 p1 = dir * (p_inner + len * 0.35) + perp * ((h2 - 0.5) * 2.1 * p_jag);
    vec2 p2 = dir * (p_inner + len * 0.70) + perp * ((h3 - 0.5) * 2.1 * p_jag);
    vec2 p3 = dir * (p_inner + len) + perp * ((h1 - 0.5) * 1.4 * p_jag);
    vec2 s0 = plasmaSeg(uv, p0, p1);
    vec2 s1 = plasmaSeg(uv, p1, p2);
    vec2 s2 = plasmaSeg(uv, p2, p3);
    float d = s0.x;
    float t = s0.y * 0.35;
    if (s1.x < d) { d = s1.x; t = 0.35 + s1.y * 0.35; }
    if (s2.x < d) { d = s2.x; t = 0.70 + s2.y * 0.30; }
    if (d < dMin) { dMin = d; tMin = t; }
  }

  float edgeMask = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  // Taper each arc from full root width down to a sharp crackling needle tip.
  float taper = mix(1.0, 0.24, tMin);
  float w = max(p_width * taper, 0.6 * PIXEL);
  float live = on * step(PIXEL > 0.0 ? 0.4 * px : 0.0, p_width);
  float bodyA = stroke(dMin, w * 1.3) * live;
  float coreA = stroke(dMin, w * 0.56) * live;
  float glowA = EDGE * p_halo * 0.8 * halo(max(dMin - w, 0.0), w * 5.0 + 0.06) * edgeMask * live;

  vec3 lineCol = mix(c1, c0, clamp(coreA / max(bodyA, 1e-4), 0.0, 1.0));
  // Keep ink outline delicate so sharp arcs stay vivid in flat themes.
  float inkD = (dMin - w * 1.3) * max(1.0, 0.18 / max(w * 1.3, 1e-4));
  lineCol = inked(lineCol, inkD);

  float a = bodyA + glowA * (1.0 - bodyA);
  vec3 glowCol = mix(c2, c1, clamp(glowA * 1.3, 0.0, 1.0));
  vec3 rgb = (lineCol * bodyA + glowCol * glowA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
