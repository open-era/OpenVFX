import { defineShape } from '../core/define.ts';

type AmberDomeSolid = {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
  readonly normals: readonly number[];
};

/** Closed ovoid dome backing the upright amber resin skin. Local axes are [right, away, up]. */
export function buildAmberDomeSolid(height: number): AmberDomeSolid {
  const rings = 6;
  const segs = 28;
  const rx = 0.82;
  const rz = 0.82 * height;
  const frontAway = 0.03;
  const backDepth = 0.68;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    const id = positions.length / 3;
    const len = Math.hypot(nx, ny, nz) || 1;
    positions.push(x, y, z);
    normals.push(nx / len, ny / len, nz / len);
    return id;
  };

  const backApex = pushVert(0, frontAway + backDepth, 0, 0, 1, 0);
  const backRings: number[][] = [];
  const rimPts: [number, number][] = [];

  for (let k = 1; k <= rings; k += 1) {
    const t = k / rings;
    const awayZ = Math.sqrt(Math.max(0, 1 - t * t));
    const ring: number[] = [];
    for (let j = 0; j < segs; j += 1) {
      const a = (j / segs) * Math.PI * 2;
      const px = Math.cos(a) * t;
      const py = Math.sin(a) * t;
      const ux = px * rx;
      const uz = py * rz;
      if (k === rings) rimPts.push([ux, uz]);
      ring.push(pushVert(ux, frontAway + backDepth * awayZ, uz, px / rx, awayZ / backDepth, py / rz));
    }
    backRings.push(ring);
  }

  const firstRing = backRings[0]!;
  for (let j = 0; j < segs; j += 1) {
    const jn = (j + 1) % segs;
    indices.push(backApex, firstRing[jn]!, firstRing[j]!);
  }
  for (let k = 0; k < rings - 1; k += 1) {
    const r0 = backRings[k]!;
    const r1 = backRings[k + 1]!;
    for (let j = 0; j < segs; j += 1) {
      const jn = (j + 1) % segs;
      indices.push(r0[j]!, r1[jn]!, r1[j]!, r0[j]!, r0[jn]!, r1[jn]!);
    }
  }

  const frontCenter = pushVert(0, frontAway, 0, 0, -1, 0);
  const frontRing = rimPts.map(([ux, uz]) => pushVert(ux, frontAway, uz, 0, -1, 0));
  for (let j = 0; j < segs; j += 1) {
    const jn = (j + 1) % segs;
    indices.push(frontCenter, frontRing[j]!, frontRing[jn]!);
  }

  return { kind: 'custom', positions, indices, normals };
}

export const amberSkin = defineShape({
  name: 'drying-amber-skin',
  about: 'A domed resin skin with a scalloped drying line, rolled lip and narrowing window reflections.',
  params: { dry: 0, rim: 0.13, phase: 0, ripples: 0.6, gloss: 1, drift: 1, layer: 0, tinted: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float r = length(q);
  float z = sqrt(max(0.0, 1.0 - r*r));
  float wave = 0.08*sin(q.x*8.0 + p_phase) + 0.045*sin(16.0*q.x - p_phase + q.y*3.0);
  float front = q.y + 0.32*(1.0-z) + wave*p_ripples + 2.65*p_dry - 1.45;
  float setSkin = smoothstep(-0.026, 0.026, front);
  float edge = r - 1.0;
  float lip = 1.0 - smoothstep(0.0, p_rim, -edge);
  float key = clamp(0.5 + dot(q,vec2(-0.44,0.39)), 0.0, 1.0);
  if (p_layer < 0.5) {
    vec3 shade = mix(c0*0.31, c1, 0.1 + 0.9*p_tinted);
    vec3 sun = mix(c0, c2, 0.07 + 0.93*p_tinted);
    float light = clamp(0.26 + 0.63*z - 0.42*q.y + 0.2*q.x, 0.0, 1.0);
    float grain = vnoise(3.4*q + vec2(p_phase,1.3));
    float vein = sin(14.0*(q.y+0.4*q.x+0.29*q.x*q.x+0.43*grain)+p_phase);
    float bands = smoothstep(0.76,1.0,vein)*smoothstep(0.24,0.73,grain);
    vec3 wet = mix(shade, c0, light*light);
    vec3 hard = mix(shade, c0, 0.13 + 0.38*z + 0.32*key + 0.14*bands);
    hard = mix(hard,sun,0.34*bands + 0.27*(1.0-key)*z);
    vec3 body = mix(wet, hard, setSkin);
    float pool = abs(length((q-vec2(0.08,-0.05))*vec2(1.04,1.0))-0.8);
    body = mix(body, sun, (1.0-smoothstep(0.018,0.12,pool))*(1.0-key)*0.85);
    body = mix(body, shade, lip*0.92);
    return vec4(inked(body, edge), fillw(edge,0.2));
  }
  if (p_layer < 1.5) {
    float roll = abs(edge + 0.64*p_rim) - p_rim*(0.15+0.11*key);
    float seam = max(edge+0.64*p_rim,abs(front) - (0.028 + 0.024*z)*p_gloss);
    float d = max(edge+0.035, min(roll,seam));
    vec3 shine = mix(c0, c2, smoothstep(0.0,0.05,front)*0.55);
    vec3 border = mix(c0, c1, (0.15+0.53*p_tinted)*(1.0-key));
    return vec4(mix(border,shine,step(seam,roll)),fillw(d,0.07));
  }
  // The reflected window contracts to a thin fixed catchlight as each patch sets.
  float sweep = 0.22*p_drift*(p_dry-0.5);
  vec2 w = vec2(0.78*q.x+0.626*q.y, -0.626*q.x+0.78*q.y);
  float curve = w.y + 0.57*w.x*w.x - 0.66 + sweep;
  float span = p_gloss * mix(1.0,0.37,setSkin);
  float broad = length(vec2((w.x+0.12)*0.33,curve))-0.135*span;
  float small = length(vec2((w.x-0.39)*0.68,curve+0.045))-0.058*span;
  float bounce = abs(r-0.78) - 0.036*span + 0.32*pow(max(0.0,w.y+0.84),2.0);
  float d = max(edge+0.055,min(min(broad,small),bounce));
  vec3 color = mix(c0 * 1.85, c1 * 1.24, step(w.y,0.0));
  color = mix(color, mix(c0,c2,0.38),p_tinted);
  return vec4(color,fillw(d,0.1));
}`,
});

export const resinBead = defineShape({
  name: 'drying-resin-bead',
  about: 'A spiral of pinned drops with dark shoulders and bright lower edges, drying from the top down.',
  params: { start: 0, count: 8, phase: 0, dry: 0, beadSize: 0.068, height: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float best = 2.0;
  vec2 spot = vec2(0.0);
  for (int i=0; i<8; i++) {
    float n = p_start + float(i);
    if (n < p_count) {
      float seed = hash21(vec2(n+0.3,p_phase));
      float a = p_phase + 2.4*n + 0.28*(seed-0.5);
      vec2 centre = vec2(cos(a),sin(a))*0.79*sqrt((n+0.6)/p_count);
      float setAt = 0.5 - 0.36*centre.y + 0.1*(seed-0.5);
      float width = p_beadSize * (0.62+0.53*seed) * (1.0-smoothstep(setAt-0.13,setAt+0.09,p_dry));
      vec2 delta = (q-centre)*vec2(1.0,p_height/1.13);
      float dist = length(delta)-width;
      if (width>0.001 && dist<best) {
        best = dist;
        spot = delta/width;
      }
    }
  }
  vec3 drop = mix(c0*1.32,c0*0.46,smoothstep(-0.48,0.36,spot.y));
  float gleam = length(spot - vec2(-0.27,0.36)) - 0.29;
  return vec4(inked(mix(drop,c0*2.0,fillw(gleam,0.3)),best*6.0),fillw(best,0.05));
}`,
});
