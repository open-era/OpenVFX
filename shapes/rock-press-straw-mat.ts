import { defineShape } from '../core/define.ts';

// A foreshortened woven straw mat seen from a shallow top-down view. Rows of braided rush lie inside a bound
// hem. Under `press` the lace gathers toward the boulder, a deep bowl sinks in the middle and a buckled lip
// rises around it.
export const pressMat = defineShape({
  name: 'rock-press-mat',
  about: 'A foreshortened woven straw mat with a bound hem, bowing into a compressed bowl and raised lip under a heavy press.',
  params: { press: 0, dentR: 0.7, dentY: 0.14, reeds: 15, hem: 0.095, squeeze: 0.55, shadow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;                       // effect units from the mat centre
  vec2 dc = vec2(0.0, p_dentY);             // where the boulder sits
  vec2 rel = p - dc;
  float rr = length(rel);
  float R = max(p_dentR, 0.001);
  float press = clamp(p_press, 0.0, 1.3);
  vec2 dir = rr > 0.0001 ? rel / rr : vec2(1.0, 0.0);

  // Straw is gathered inward under the load; just outside the bowl it buckles outward into a lip.
  float pull = exp(-rr * rr / (R * R * 1.6));
  float swell = exp(-rr * rr / (R * R * 5.0));
  vec2 qw = p + dir * press * p_squeeze * R * (0.52 * pull - 0.26 * swell);
  vec2 s = qw / SIZE;

  // Foreshortened plane: the far edge is narrower than the near edge.
  vec2 g = vec2(s.x / (0.90 - 0.11 * s.y), s.y);
  vec2 bb = abs(g) - vec2(0.845, 0.795);
  float sd = length(max(bb, 0.0)) + min(max(bb.x, bb.y), 0.0) - 0.055;

  // Braided rows of split rush.
  float rows = max(p_reeds, 2.0);
  float v = (g.y + 0.86) / 1.72;
  float rowf = v * rows;
  float row = floor(rowf);
  float fy = fract(rowf) - 0.5;
  float alt = mod(row, 2.0);
  float bx = g.x * 6.4 + 0.45 * alt + 0.62 * abs(fy) + 0.35 * PLAY;
  float strand = abs(fract(bx) - 0.5);
  float gapS = smoothstep(0.34, 0.49, strand);
  float seam = smoothstep(0.36, 0.5, abs(fy));
  float crown = 0.5 + 0.5 * cos(6.2831853 * fy);
  float weave = (1.0 - 0.58 * gapS) * (1.0 - 0.4 * seam) * (0.6 + 0.4 * crown);

  // Alternate rows lean on the secondary colour so the braid reads as two tones of rush.
  float pick01 = clamp(0.12 + 0.80 * weave + 0.26 * (0.5 - alt), 0.0, 1.0);
  vec3 straw = mix(c1, c0, pick01);
  straw = mix(straw, c2, 0.32 * smoothstep(0.5, 0.95, weave));
  straw *= (0.78 + 0.30 * weave) * (0.86 + 0.16 * g.y - 0.05 * g.x);

  // Bound hem with a stamped twine pattern.
  float edge = -sd;
  float hemW = p_hem;
  float hemM = (1.0 - smoothstep(hemW - 0.012, hemW + 0.012, edge)) * smoothstep(0.0, 0.02, edge);
  float twine = abs(fract((g.x - g.y) * 10.5 + 0.5 * alt + PLAY) - 0.5);
  vec3 bind = mix(c1, c2, 0.25 + 0.55 * smoothstep(0.30, 0.48, twine));
  bind *= 0.84 + 0.16 * sin((g.x + g.y) * 24.0 + PLAY * 9.0);

  // Crushed pale fibres in the bowl, darkened under the rock.
  float bowl = press * (1.0 - smoothstep(R * 0.62, R * 1.12, rr));
  float fibre = 0.4 + 0.6 * crown;
  straw = mix(straw, c2, 0.42 * bowl * fibre);
  straw = mix(straw, c1, 0.3 * bowl * gapS);
  vec3 col = mix(straw, bind, hemM);
  col *= 1.0 - 0.48 * bowl;

  // Buckled lip ring: lit on the upper-left flank, shaded on the lower-right.
  float lipT = (rr - R * 1.72) / (R * 0.46);
  float lip = exp(-lipT * lipT) * press;
  float lipSide = 0.5 + 0.5 * dot(dir, vec2(-0.42, 0.91));
  col += c2 * 0.55 * lip * lipSide;
  col *= 1.0 - 0.32 * lip * (1.0 - lipSide);

  // Fold crease where the lip meets the bowl.
  float creaseT = (rr - R * 1.16) / (R * 0.16);
  col *= 1.0 - 0.32 * press * exp(-creaseT * creaseT);

  // Soft cast shadow of the incoming boulder.
  float sr = R * (0.55 + 0.75 * p_shadow);
  float sh = 1.0 - smoothstep(sr * 0.25, sr, rr);
  col *= 1.0 - 0.42 * sh * p_shadow;

  return vec4(inked(col, sd), fillw(sd, 0.16));
}`,
});

// Short split-straw blades squeezed up around the rim of the dent, radiating outward from the press.
export const pressCollar = defineShape({
  name: 'rock-press-collar',
  about: 'Short split-straw blades buckled up in a ring around a heavy press.',
  params: { press: 0, strands: 30, curl: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 2.25;                       // units of the dent radius, so radius 1 is the bowl rim
  float rr = length(q);
  float ang = atan(q.y, q.x);
  float press = clamp(p_press, 0.0, 1.3);
  float grow = clamp((press - 0.08) / 0.5, 0.0, 1.0);
  grow = grow * grow * (3.0 - 2.0 * grow);
  float n = max(p_strands, 6.0);
  float seg0 = floor(ang / 6.2831853 * n);
  float best = 10.0;
  vec3 col = c0;
  for (int k = 0; k < 3; k++) {
    float seg = seg0 + float(k) - 1.0;
    float id = mod(seg, n);
    float h1 = hash21(vec2(id + 1.3, PLAY * 17.0 + 0.7));
    float h2 = hash21(vec2(id + 5.1, PLAY * 23.0 + 2.1));
    float sa = (seg + 0.5) / n * 6.2831853 + (h1 - 0.5) * 0.16;
    vec2 ax = vec2(cos(sa), sin(sa));
    vec2 tg = vec2(-ax.y, ax.x);
    float along = dot(q, ax);
    float across = dot(q, tg);
    float r0 = 0.92 + 0.14 * h2;
    float reach = grow * (0.42 + 0.40 * h1);
    float r1 = r0 + reach;
    float t = clamp((along - r0) / max(reach, 0.001), 0.0, 1.0);
    float bend = (h1 - 0.5) * 0.55 * p_curl * sin(3.14159265 * t);
    float ctr = (h2 - 0.5) * 0.14 + bend;
    float halfW = 0.060 * (1.0 - 0.45 * t) + 0.012;
    float dAcross = abs(across - ctr) - halfW;
    float dAlong = max(r0 - along, along - r1);
    float d = max(dAcross, dAlong);
    if (d < best) {
      best = d;
      float sheen = 0.5 + 0.5 * sin(3.14159265 * t);
      vec3 sc = mix(c1, c0, 0.30 + 0.55 * sheen);
      sc = mix(sc, c2, 0.36 * smoothstep(0.55, 1.0, sheen) * (1.0 - 0.5 * abs(across - ctr) / halfW));
      sc = mix(sc, c1, 0.42 * smoothstep(0.55, 0.96, abs(across - ctr) / halfW));
      sc *= 0.84 + 0.24 * sheen;
      col = sc;
    }
  }
  float duv = best * 0.4444;                // back to the quad's uv units
  float lim = (1.95 - rr) * 0.4444;
  float a = fillw(duv, 0.14) * fillw(lim, 0.3) * grow;
  return vec4(inked(col, duv), a);
}`,
});

// A chunky faceted boulder with a flattened base that settles into the mat.
export const pressRock = defineShape({
  name: 'rock-press-boulder',
  about: 'A faceted boulder with a flattened base, chiselled planes catching the light and dark cracks at its pressed base.',
  params: { sunk: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = PLAY * 6.2831853;
  float pick = floor(PLAY * 97.0);
  vec2 q = uv;
  // Seven irregular chiselled planes give an angular stone silhouette.
  float d = -2.0;
  float lit = 0.0;
  float rnd = 0.5;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 1.7, pick + 3.1));
    float h2 = hash21(vec2(fi + 4.3, pick + 8.9));
    float a = fi * 0.8976 + (h1 - 0.5) * 0.5 + sd;
    vec2 n = vec2(cos(a), sin(a));
    float rad = 0.80 - 0.14 * h2;
    float pl = dot(q, n) - rad;
    if (pl > d) {
      d = pl;
      lit = dot(n, vec2(-0.48, 0.88));
      rnd = h1;
    }
  }
  // Flattened base resting in the straw.
  float cut = -(q.y + 0.60 + 0.02 * sin(q.x * 6.0 + sd));
  if (cut > d) {
    d = cut;
    lit = 0.18;
    rnd = 0.5;
  }
  float face = clamp(lit * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.16, 0.60, face));
  col = mix(col, c2, smoothstep(0.70, 0.96, face) * 0.9);
  col *= 0.88 + 0.26 * rnd;

  // Chiselled fracture line.
  float cr = abs(q.x * 0.55 + q.y - 0.10 + 0.07 * sin(q.y * 9.0 + sd));
  float crack = (1.0 - smoothstep(0.0, 0.035, cr)) * (1.0 - smoothstep(0.34, 0.68, length(q))) * smoothstep(-0.55, -0.28, q.y);
  col = mix(col, c1 * 0.65, crack * 0.7);

  // Speckled stone grain.
  float g = vnoise(q * 9.0 + vec2(sd * 1.3, -sd * 0.7)) - 0.5;
  col *= 1.0 + 0.2 * g;

  // The base darkens where the boulder pushes into the straw.
  float pressed = 1.0 - smoothstep(-0.60, -0.14, q.y);
  col = mix(col, c0 * 0.5, clamp(p_sunk, 0.0, 1.0) * pressed * 0.75);
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});
