import { defineShape } from '../core/index.ts';

// Mirror the joinery about the centre seam. Together the crown, side rails,
// plinth and two short feet form one continuous perimeter, with no inner seams.
export const cabinetRim = defineShape({
  name: 'cabinet-rim',
  about: 'A stepped cabinet silhouette with a luminous rim and a travelling highlight.',
  params: { span: 0.48, height: 0.68, width: 0.03, overhang: 0.05, reveal: 1, heat: 1, gleam: 0 },
  glsl: `float joinery(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float w = p_span;
  float h = p_height;
  vec2 q = abs(uv);
  float body = joinery(uv, vec2(w,h-0.045));
  float trim = joinery(q-vec2(0.0,h-0.039), vec2(w+p_overhang,0.039));
  float foot = joinery(vec2(q.x-w+0.065,uv.y+h+0.026), vec2(0.054,0.058));
  float d = abs(min(min(body,trim),foot));
  float band = stroke(d,p_width);
  float beam = 1.0-smoothstep(0.0,0.46,abs(uv.y+0.48*uv.x-p_gleam));
  float hot = 1.0-smoothstep(0.0,p_width*0.49,d);
  vec3 paint = mix(c1,c0,0.22+0.65*p_heat);
  paint = mix(paint,c2,hot*(0.2+0.74*p_heat)+beam*0.18);
  float aura = halo(d,p_width*2.2)*(0.25+0.53*p_heat)*smoothstep(0.2,0.6,EDGE);
  float mask = step(q.y+0.28*q.x,p_reveal*(h+0.28*w+0.15));
  return vec4(mix(c0,paint,band),max(aura,band)*mask);
}`,
});

export const cabinetDoors = defineShape({
  name: 'cabinet-doors',
  about: 'Twin recessed door panels with chamfered mouldings, matching pulls and rails.',
  params: { span: 0.48, height: 0.68, width: 0.016, inset: 0.055, pull: 0.08, reveal: 1, heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float w = p_span;
  float h = p_height;
  vec2 q = abs(uv);
  vec2 b = vec2(w*0.5-p_inset,h-0.08-p_inset);
  vec2 t = abs(vec2(q.x-w*0.5,uv.y))-b;
  float bevel = max(max(t.x,t.y),(t.x+t.y+0.058)*0.7071);
  float panel = stroke(bevel,p_width);
  float rail = max(q.y-h+0.08,q.x-w);
  float seam = stroke(min(abs(rail),max(q.x,q.y-h+0.08)),p_width*1.22);
  float grip = length(vec2(q.x-w*0.255,max(q.y-p_pull,0.0)));
  float hardware = fillw(grip-max(0.016,0.58*PIXEL),0.035);
  float shine = smoothstep(0.0,0.5,uv.y+0.28*uv.x+0.18);
  vec3 wood = mix(c0,c2,0.27+shine*0.61);
  vec3 paint = mix(mix(wood,mix(c0,c1,0.44*p_heat),seam),c2,hardware);
  float mask = step(q.y+0.28*q.x,p_reveal*(h+0.28*w+0.15));
  return vec4(paint,max(max(panel,seam),hardware)*mask);
}`,
});

// Canvas 2D fallback for the solid cabinet: the same silhouette the extruded solid projects, filled as a dark
// lacquered body with recessed door panels and a light edge, so flat hosts keep the outline effect readable.
export const cabinetBody = defineShape({
  name: 'cabinet-body',
  about: 'The cabinet carcass, crown and feet as a shaded fill behind the glowing outline.',
  params: { span: 0.48, height: 0.66, trim: 0.052, inset: 0.054, reveal: 1, heat: 0.5 },
  glsl: `float carcass(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float w = p_span;
  float h = p_height;
  vec2 q = abs(uv);
  float body = carcass(uv, vec2(w, h - 0.045));
  float crown = carcass(uv - vec2(0.0, h - 0.039), vec2(w + p_trim, 0.039));
  float foot = carcass(vec2(q.x - w + 0.065, uv.y + h + 0.026), vec2(0.054, 0.058));
  float d = min(min(body, crown), foot);
  float mask = step(q.y + 0.28 * q.x, p_reveal * (h + 0.28 * w + 0.15));
  if (mask < 0.5 || d > 0.03) return vec4(0.0);
  float inside = fillw(d, 0.006);
  vec2 pb = vec2(w * 0.5 - p_inset, h - 0.08 - p_inset);
  float panel = carcass(vec2(q.x - w * 0.5, uv.y), pb);
  float recess = fillw(panel, 0.014);
  float shade = smoothstep(-h, h, uv.y);
  vec3 paint = mix(c0 * 0.34, c0 * 0.88, 0.2 + 0.8 * shade);
  paint = mix(paint, c1, 0.08 + 0.22 * shade * p_heat);
  paint = mix(paint, mix(c0 * 0.28, c2 * 0.62, 0.55), recess * 0.84);
  float seam = max((1.0 - smoothstep(0.0, 0.012, abs(uv.x))), (1.0 - smoothstep(0.0, 0.011, abs(q.y - (h - 0.08)))));
  paint = mix(paint, c0 * 0.16, seam * 0.72);
  paint = mix(paint, c1, stroke(d, 0.008) * (0.3 + 0.45 * p_heat));
  return vec4(paint, inside * mask);
}`,
});

// Canvas 2D fallback for the solid door slabs: the twin recessed panels, aligned with the door lines.
export const cabinetPanels = defineShape({
  name: 'cabinet-panels',
  about: 'The recessed door panels as a shaded fill on the solid doors.',
  params: { span: 0.48, height: 0.66, inset: 0.054, reveal: 1, heat: 0.5 },
  glsl: `float pane(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float w = p_span;
  float h = p_height;
  vec2 q = abs(uv);
  float mask = step(q.y + 0.28 * q.x, p_reveal * (h + 0.28 * w + 0.15));
  float panel = pane(vec2(q.x - w * 0.5, uv.y), vec2(w * 0.5 - p_inset, h - 0.08 - p_inset));
  if (mask < 0.5 || panel > 0.03) return vec4(0.0);
  float fillp = fillw(panel, 0.010);
  float shade = smoothstep(-h, h, uv.y);
  vec3 paint = mix(c0 * 0.42, c0 * 0.82, 0.25 + 0.7 * shade);
  paint = mix(paint, c1 * 0.72, 0.2 + 0.18 * shade);
  paint = mix(paint, c2, stroke(panel, 0.008) * (0.3 + 0.35 * p_heat));
  return vec4(paint, fillp * mask);
}`,
});

export const cabinetGlint = defineShape({
  name: 'cabinet-glint',
  about: 'A four-point reflection caught on polished cabinet trim.',
  params: { x: 0.53, y: 0.66, radius: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv-vec2(p_x,p_y));
  float r = max(0.001,p_radius);
  float d = q.x+q.y+q.x*q.y*8.0/r-0.86*r;
  float star = fillw(d,r*0.3);
  float body = halo(length(q),0.72*r)*smoothstep(0.2,0.6,EDGE);
  return vec4(mix(c0,c1,1.0-smoothstep(0.0,0.26*r,length(q))),max(star,body));
}`,
});

type Pt2 = readonly [number, number];

/**
 * Solid cabinet in shape-space units (right, up, and depth toward the viewer), matching the drawn outline's
 * proportions. `frame` is the bevelled carcass, overhanging crown and two short feet; `doors` is the pair of proud
 * door slabs with raised inset panels and paired vertical pulls. Built as convex prisms so every face is closed.
 */
export function cabinetSolid(p: { span: number; height: number; trim: number; inset: number; pull: number }, part: 'frame' | 'doors'):
  { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const at = (x: number, y: number, t: number): number => {
    // Local solid axes are [right, away, up]: +t toward the viewer is local away = -t.
    positions.push(x, -t, y);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  const quad = (a: number, b: number, c: number, d: number): void => { tri(a, b, c); tri(a, c, d); };
  // Convex outline in the front (x right, y up) plane, counterclockwise. With bevel > 0 the front face is
  // inset and the rim between it and the outer edge is chamfered toward the viewer.
  const prism = (outer: readonly Pt2[], inner: readonly Pt2[], tFront: number, tBack: number, bevel: number): void => {
    const n = outer.length;
    const ring = outer.map(([x, y]) => at(x, y, tFront - bevel));
    const front = bevel > 0 ? inner.map(([x, y]) => at(x, y, tFront)) : ring;
    for (let i = 1; i < n - 1; i += 1) tri(front[0]!, front[i]!, front[i + 1]!);
    if (bevel > 0) for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; quad(ring[i]!, ring[j]!, front[j]!, front[i]!); }
    const back = outer.map(([x, y]) => at(x, y, tBack));
    for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; quad(ring[i]!, back[i]!, back[j]!, ring[j]!); }
    for (let i = 1; i < n - 1; i += 1) tri(back[0]!, back[i + 1]!, back[i]!);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, tBack: number, tFront: number, bevel: number): void => {
    const b = Math.max(0, Math.min(bevel, (x1 - x0) * 0.35, (y1 - y0) * 0.35));
    prism(
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
      [[x0 + b, y0 + b], [x1 - b, y0 + b], [x1 - b, y1 - b], [x0 + b, y1 - b]],
      tFront, tBack, b,
    );
  };
  const bar = (cx: number, cy: number, hx: number, hy: number, tBack: number, tFront: number, bevel: number): void => {
    const b = Math.max(0, Math.min(bevel, hx * 0.45, hy * 0.3));
    const oct = (ax: number, ay: number, c: number): Pt2[] => [
      [ax, -ay + c], [ax, ay - c], [ax - c, ay], [-ax + c, ay], [-ax, ay - c], [-ax, -ay + c], [-ax + c, -ay], [ax - c, -ay],
    ];
    const c = Math.min(0.010, hx * 0.55, hy * 0.4);
    const outer = oct(hx, hy, c).map(([x, y]) => [cx + x, cy + y] as Pt2);
    const inner = oct(hx - b, hy - b, Math.min(c, (hx - b) * 0.85, (hy - b) * 0.85)).map(([x, y]) => [cx + x, cy + y] as Pt2);
    prism(outer, inner, tFront, tBack, b);
  };
  const w = p.span, h = p.height, tr = p.trim, inset = p.inset, pull = p.pull;
  const half = 0.17;
  const crownH = 0.078;
  const bodyTop = h - crownH;
  const bodyBottom = -h + 0.032;
  if (part === 'frame') {
    // Carcass.
    box(-w, w, bodyBottom, bodyTop, -half, half, 0.012);
    // Crown moulding, overhanging on every side.
    box(-(w + tr), w + tr, bodyTop, h, -half - 0.024, half + 0.024, 0.012);
    // Two short feet, recessed from the front and back faces.
    for (const side of [-1, 1]) {
      const cx = side * (w - 0.065);
      box(cx - 0.054, cx + 0.054, -h - 0.084, bodyBottom, -half + 0.024, half - 0.02, 0.01);
    }
  } else {
    // Twin door slabs proud of the front face.
    const doorFront = half + 0.034, doorBack = half - 0.028;
    const doorBottom = bodyBottom + 0.068, doorTop = bodyTop - 0.016;
    for (const side of [-1, 1]) {
      box(side < 0 ? -(w - 0.010) : 0.012, side < 0 ? -0.012 : w - 0.010, doorBottom, doorTop, doorBack, doorFront, 0.012);
    }
    // Raised inset panels on the doors.
    const panelFront = doorFront + 0.02, panelBack = doorFront - 0.016;
    const panY = Math.max(0.06, h - 0.08 - inset - 0.012);
    const panX0 = inset + 0.014, panX1 = Math.max(panX0 + 0.05, w - inset - 0.014);
    for (const side of [-1, 1]) {
      box(side < 0 ? -panX1 : panX0, side < 0 ? -panX0 : panX1, -panY, panY, panelBack, panelFront, 0.011);
    }
    // Paired vertical pulls on the panel fronts.
    const pullFront = panelFront + 0.03, pullBack = panelFront - 0.012;
    for (const side of [-1, 1]) bar(side * w * 0.255, 0, 0.017, pull, pullBack, pullFront, 0.007);
  }
  return { kind: 'custom', positions, indices };
}
