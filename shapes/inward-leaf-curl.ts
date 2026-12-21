import { defineShape } from '../core/define.ts';

// A broad leaf drawn as a sheet bent across its midrib. Each half rolls up and
// inward through a circular arc whose total angle is p_curl: flat (0) to almost
// closed over the midrib (1). The two halves are symmetric, so both margins
// meet together above the center vein. p_layer 0 paints the blade, 1 adds the
// bright curled margin and crown highlight.
export const inwardLeaf = defineShape({
  name: 'inward-leaf-curl',
  about: 'An ovate leaf whose two margins roll inward together toward the midrib, with a stem, midrib and side veins.',
  params: { layer: 0, curl: 0.86, breadth: 0.62, bend: 0.06, veins: 7, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float u = clamp((x + 0.68) / 1.56, 0.0, 1.0);
  float bend = p_bend * (0.62 - x * x) + 0.018 * sin(5.0 * x + p_seed * 6.2831853);
  float y = uv.y - bend;
  float ay = abs(y);

  // Ovate blade profile: narrow base, broad belly, pointed tip.
  float prof = pow(max(0.0, sin(3.14159265 * u)), 0.68);
  float W = p_breadth * prof * (1.12 - 0.26 * u);
  float th = max(p_curl * 2.95, 0.0001);
  float sTh = sin(th);
  float halfSpan = th <= 1.5707963 ? W * sTh / th : W / th;
  float yEdge = W * sTh / th;

  // Leaf coverage and the short petiole below it, in uv units.
  float dLeaf = max(ay - halfSpan, max(-u, u - 1.0) * 1.4);
  float stemT = clamp((x + 0.90) / 0.27, 0.0, 1.0);
  float stemW = mix(0.030, 0.058, stemT * stemT);
  float dStem = max(ay - stemW, max(-0.90 - x, x + 0.64));
  float d = min(dLeaf, dStem);
  float onLeaf = smoothstep(-0.70, -0.62, x);

  // Arc angle of the bent sheet at this pixel; the free margin sits at phi = th.
  float v = ay * th / max(W, 1e-4);
  float phi;
  if (th <= 1.5707963) {
    phi = asin(clamp(v, 0.0, 1.0));
  } else {
    phi = v <= sTh ? asin(clamp(v, 0.0, 1.0)) : 3.14159265 - asin(clamp(v, 0.0, 1.0));
  }
  float tm = clamp(phi / th, 0.0, 1.0);

  // Shading across the roll: low at the midrib, bright on the crown.
  float shade = clamp(0.44 + 0.56 * sin(phi) + 0.035 * sin(12.566 * u + p_seed * 5.0), 0.0, 1.0);

  // Pinnate side veins growing from the midrib toward the margin and tip.
  float lane = u * p_veins - tm * 0.95 + p_seed * 0.73;
  float rib = abs(fract(lane) - 0.5);
  float vein = (1.0 - smoothstep(0.035, 0.105, rib)) * smoothstep(0.03, 0.14, u)
    * (1.0 - smoothstep(0.84, 1.0, tm)) * smoothstep(0.0, 0.10, tm);

  // Midrib through the blade and the petiole, tapering to the tip.
  float midW = mix(0.048, 0.010, u);
  float mid = (1.0 - smoothstep(midW * 0.45, midW, ay)) * (1.0 - smoothstep(0.95, 1.0, u));
  float stemMid = (1.0 - smoothstep(0.010, 0.024, ay)) * (1.0 - onLeaf) * smoothstep(-0.90, -0.84, x);
  float midAll = max(mid, stemMid);

  // The rolled edge seam: the leaf's free edge lies at |y| = yEdge, and when
  // curled the two margins approach the midrib together.
  float edgeDist = abs(ay - yEdge);
  float crease = (th > 1.5707963 ? 1.0 : 0.0) * (1.0 - smoothstep(0.0, 0.05, edgeDist));
  float crown = (th > 1.5707963 ? 1.0 : 0.0) * smoothstep(0.70, 0.99, sin(phi));

  if (p_layer > 0.5) {
    // Bright seam and crown highlight painted over the blade (c0 core, c1 accent).
    float seamW = mix(0.030, 0.064, clamp(p_curl, 0.0, 1.0));
    float seam = (1.0 - smoothstep(0.0, seamW, edgeDist)) * smoothstep(0.015, 0.12, u)
      * (1.0 - smoothstep(0.92, 1.0, u)) * smoothstep(-0.70, -0.62, x);
    float glint = max(seam, 0.68 * crown);
    float wave = 0.62 + 0.38 * sin(u * 13.0 - T * 2.6 + p_seed * 6.0);
    vec3 rim = mix(c1, c0, clamp(0.45 + 0.55 * wave, 0.0, 1.0));
    rim = mix(rim, c0, 0.5 * (1.0 - smoothstep(0.0, seamW * 0.55, edgeDist)));
    float a = fillw(d, 0.20) * clamp(glint * (0.68 + 0.32 * wave), 0.0, 1.0);
    return vec4(rim, a);
  }

  // Blade face: c0 primary lit surface, c1 secondary shade, c2 accent margin
  // that grows over the rolled margins as the edges curl inward.
  float margin = th <= 1.5707963 ? smoothstep(0.70, 0.95, tm) : smoothstep(0.46, 0.74, tm);
  vec3 face = mix(c1, c0, shade);
  // The rolled margin shades from a deep crease (c1 blended with c2) to a
  // bright c2 crown, so the two margins read as rolling tubes closing in.
  vec3 rollCol = mix(mix(c1, c2, 0.55), c2, clamp(shade * 1.08, 0.0, 1.0));
  face = mix(face, rollCol, 0.90 * margin);
  face = mix(face, mix(c1, c2, 0.35), 0.62 * vein);
  face *= 1.0 - 0.46 * crease;

  float stemShade = 0.42 + 0.58 * (1.0 - clamp(ay / max(stemW, 1e-4), 0.0, 1.0));
  vec3 stemCol = mix(c1, c0, stemShade);
  vec3 col = mix(stemCol, face, onLeaf);
  col = mix(col, mix(c0, c2, 0.40), 0.92 * midAll);
  return vec4(inked(col, d * 1.7), fillw(d, 0.30));
}`,
});
