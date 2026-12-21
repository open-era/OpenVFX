// Shapes for ink threads creeping across woven fabric: a woven cloth swatch, the wicking capillary
// network that creeps along its yarns, and the dark ink bead that starts it.
import { defineShape } from '../core/define.ts';

/**
 * A rectangular swatch of hand-cut woven cloth with a visible plain weave, a folded hem with running
 * stitches and a soft drape fold. c0 is the cloth body, c1 the shadowed under-threads and hem, c2 the
 * raised yarn highlights and stitches.
 */
export const wovenFabric = defineShape({
  name: 'woven-fabric',
  about: 'A hand-cut swatch of plain-woven cloth with a stitched hem and soft drape fold.',
  params: { phase: 0, tilt: 0, weave: 0.62, wander: 0.55, drape: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float ph = p_phase;

  // Rounded swatch silhouette with an uneven hand-cut edge.
  vec2 e = abs(q) - vec2(0.77, 0.65);
  float boxD = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.05;
  float edgeN = vnoise(q * 7.0 + vec2(ph * 3.7, ph * 1.9)) - 0.5;
  float d = boxD + edgeN * 0.022;

  // Woven lattice: warp yarns at integer w.x, weft yarns at integer w.y. Both the fabric and the ink
  // threads shapes build this same lattice, so the ink follows the visible yarns.
  float weave = clamp(p_weave, 0.0, 1.0);
  float N = min(mix(11.0, 23.0, weave), 1.0 / max(PIXEL * 1.05, 0.001));
  float wav = 0.85 * clamp(p_wander, 0.0, 1.0);
  vec2 g = q * N;
  vec2 w = vec2(g.x + wav * sin(g.y * 0.5 + ph), g.y + wav * sin(g.x * 0.5 - ph));
  float ix = floor(w.x + 0.5);
  float iy = floor(w.y + 0.5);
  float fx = abs(w.x - ix) * 2.0;
  float fy = abs(w.y - iy) * 2.0;
  float par = fract((ix + iy) * 0.5) * 2.0;
  float ridgeX = clamp(1.0 - fx * fx, 0.0, 1.0);
  float ridgeY = clamp(1.0 - fy * fy, 0.0, 1.0);
  float ridge = mix(ridgeX, ridgeY, par);
  float ratio = PIXEL * N;
  float detail = 1.0 - 0.75 * smoothstep(0.55, 1.05, ratio);
  ridge = mix(0.5, ridge, detail);

  // Slubs, drape fold and light across the cloth.
  float slub = vnoise(w * vec2(1.7, 3.1) + vec2(ph * 2.3, 0.7));
  float fold = 0.5 + 0.5 * sin(q.x * 2.3 + q.y * 1.4 + ph + 0.7 * sin(q.y * 2.1 + ph * 0.6));
  float drape = clamp(p_drape, 0.0, 1.0);
  float light = 0.52 + 0.30 * (q.x * 0.55 - q.y * 0.45) + 0.22 * drape * (fold - 0.5);
  float shade = light + 0.42 * detail * (ridge - 0.5) + 0.12 * detail * (slub - 0.5);

  // Folded hem band and dashed running stitches just inside the edge.
  float inside = -d;
  float hem = (1.0 - smoothstep(0.072, 0.092, inside)) * smoothstep(0.004, 0.022, inside);
  float stitch = (1.0 - smoothstep(0.004, 0.016, abs(inside - 0.054)))
               * smoothstep(0.25, 0.55, fract((q.x + q.y * 0.8) * 9.0 + ph));

  vec3 col = mix(c1, c0, smoothstep(0.30, 0.58, shade));
  col = mix(col, c2, smoothstep(0.58, 0.84, shade + 0.16 * detail * (ridge - 0.5)));
  col = mix(col, c1, 0.45 * hem);
  col = mix(col, c2, 0.85 * stitch);
  col = inked(col, d);
  return vec4(col, fill(d));
}`,
});

/**
 * The dark ink bead that lands on the cloth: an irregular glossy drop with a soft wet rim in soft
 * themes and a crisp outline in flat themes. c0 is the ink body, c1 the deep rim, c2 the wet glint.
 */
export const inkDropPool = defineShape({
  name: 'ink-drop-pool',
  about: 'A glossy dark ink bead spreading slightly into the cloth with a wet rim.',
  params: { phase: 0, tilt: 0, radius: 0.14, gloss: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float sc = max(SIZE.x, 0.05);
  float rad = p_radius / sc;
  if (rad < 0.0012) return vec4(0.0);
  float ph = p_phase;
  vec2 p = q * sc;
  float r = length(q) * sc;
  float a = atan(q.y, q.x);
  float lobes = 0.16 * sin(a * 4.0 + ph * 2.0) + 0.10 * sin(a * 3.0 - ph) + 0.06 * sin(a * 7.0 + ph);
  float edgeN = (vnoise(q * 14.0 + vec2(ph * 2.1, ph)) - 0.5) * 0.30;
  float rn = rad * (1.0 + lobes + edgeN);
  float d = r - rn;

  // Wet gloss crescent near the upper-left of the drop.
  vec2 hp = p - vec2(-0.34, 0.34) * rad;
  float gl = fillw(length(hp) - rad * 0.30, 0.22);

  vec3 col = mix(c1, c0, smoothstep(0.0, 0.75, (rn - r) / max(rn, 0.001)));
  col = mix(col, c2, clamp(p_gloss * gl, 0.0, 1.0));
  float body = fill(d);
  if (EDGE >= 0.2) {
    float rim = halo(max(d, 0.0), max(rn * 0.75, 0.004)) * 0.30 * clamp(p_gloss + 0.35, 0.0, 1.0);
    float alpha = max(body, rim * (1.0 - body));
    col = mix(c1, col, body);
    return vec4(col, alpha);
  }
  return vec4(inked(col, d), body);
}`,
});

/**
 * Thin ink capillaries creeping outward from the drop along the cloth's warp and weft yarns, with
 * irregular per-yarn reach, pointed tips, pooling nodes at crossings and a damp fringe in soft themes.
 * c0 is the ink thread core, c1 its wet edge and damp halo, c2 the ink pooled at yarn crossings.
 */
export const inkWeaveThreads = defineShape({
  name: 'ink-weave-threads',
  about: 'Thin dark ink strands wicking along woven yarns, branching at crossings with pointed tips.',
  params: { phase: 0, tilt: 0, weave: 0.62, wander: 0.55, reach: 0.45, grow: 0, density: 0.45, width: 0.5, soak: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float ph = p_phase;

  // Clip the ink to the same swatch silhouette the fabric shape draws.
  vec2 e = abs(q) - vec2(0.77, 0.65);
  float boxD = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.05;
  float edgeN = vnoise(q * 7.0 + vec2(ph * 3.7, ph * 1.9)) - 0.5;
  float clothMask = fill(boxD + edgeN * 0.022);

  // Shared woven lattice with the fabric shape.
  float weave = clamp(p_weave, 0.0, 1.0);
  float N = min(mix(11.0, 23.0, weave), 1.0 / max(PIXEL * 1.05, 0.001));
  float wav = 0.85 * clamp(p_wander, 0.0, 1.0);
  vec2 g = q * N;
  vec2 w = vec2(g.x + wav * sin(g.y * 0.5 + ph), g.y + wav * sin(g.x * 0.5 - ph));
  float ix = floor(w.x + 0.5);
  float iy = floor(w.y + 0.5);
  float dx = abs(w.x - ix) / N;
  float dy = abs(w.y - iy) / N;
  float hw = 0.30 * clamp(p_width, 0.1, 1.4) / N;

  // Creeping distance from the drop at the centre, in effect units, eased between a round front and
  // the diamond path that ink takes along warp and weft.
  float sc = max(SIZE.x, 0.05);
  vec2 m = vec2(abs(q.x), abs(q.y)) * sc;
  float dm = 0.55 * (m.x + m.y) + 0.45 * length(m);
  float front = max(p_reach, 0.0) * clamp(p_grow, 0.0, 1.0);
  float dens = clamp(p_density, 0.02, 1.0);

  // Warp yarns carry ink from the drop outward to their own ragged reach.
  float hW = hash21(vec2(ix * 1.37 + 3.1, ph * 7.3 + 0.5));
  float lenW = mix(0.38, 1.0, hash21(vec2(ix * 2.11 + 6.3, ph * 3.7 + 4.1)));
  float onW = step(hW, dens);
  float reachW = front * lenW - 0.05 * (vnoise(vec2(ix * 2.7, w.y * 0.8 + ph)) - 0.5);

  // Weft yarns.
  float hF = hash21(vec2(ph * 5.1 + 8.7, iy * 1.37 + 2.9));
  float lenF = mix(0.38, 1.0, hash21(vec2(ph * 2.3 + 1.7, iy * 2.11 + 9.4)));
  float onF = step(hF, dens);
  float reachF = front * lenF - 0.05 * (vnoise(vec2(iy * 2.7, w.x * 0.8 - ph)) - 0.5);

  // Per-yarn width, tapering to a point at the creeping tip.
  float widthW = hw * mix(0.72, 1.28, hash21(vec2(ix * 3.3 + 1.1, ph * 9.0)));
  float widthF = hw * mix(0.72, 1.28, hash21(vec2(ph * 4.9 + 2.2, iy * 3.3 + 5.5)));
  float tipW = clamp((reachW - dm) / 0.16, 0.0, 1.0);
  float tipF = clamp((reachF - dm) / 0.16, 0.0, 1.0);
  widthW *= mix(0.12, 1.0, sqrt(tipW));
  widthF *= mix(0.12, 1.0, sqrt(tipF));

  float maskW = step(dm, reachW) * onW;
  float maskF = step(dm, reachF) * onF;
  if (EDGE >= 0.2) {
    maskW = smoothstep(0.0, 0.02, reachW - dm) * onW;
    maskF = smoothstep(0.0, 0.02, reachF - dm) * onF;
  }

  float lineW = stroke(dx, widthW) * maskW;
  float lineF = stroke(dy, widthF) * maskF;

  // Ink pools a little where two live yarns cross.
  float nodeR = hw * 1.4;
  float node = fillw(length(vec2(dx, dy)) - nodeR, 0.2) * maskW * maskF;
  float ink = max(max(lineW, lineF), node);

  float dline = mix(9.0, dx, step(0.5, maskW));
  dline = min(dline, mix(9.0, dy, step(0.5, maskF)));
  float core = 1.0 - smoothstep(0.0, hw * 1.15, clamp(dline, 0.0, 1.0));
  vec3 inkCol = mix(c1, c0, clamp(0.45 + 0.55 * core, 0.0, 1.0));
  inkCol = mix(inkCol, c2, 0.55 * clamp(node, 0.0, 1.0));

  float alpha = ink;
  if (EDGE >= 0.2) {
    // Damp halo hugging the inked yarns, ahead of and beside the dark line.
    float haloR = 0.03 + 0.04 * clamp(p_soak, 0.0, 1.0);
    float dampW = halo(max(dx - widthW, 0.0), haloR) * maskW;
    float dampF = halo(max(dy - widthF, 0.0), haloR) * maskF;
    float damp = max(dampW, dampF) * (0.14 + 0.22 * clamp(p_soak, 0.0, 1.0)) * (1.0 - ink);
    float total = ink + damp;
    inkCol = mix(c1, inkCol, ink / max(total, 0.001));
    alpha = total;
  }
  alpha *= clothMask;
  if (alpha < 0.003) return vec4(0.0);
  return vec4(inkCol, alpha);
}`,
});
