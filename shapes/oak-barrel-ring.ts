import { defineShape } from '../core/define.ts';
import type { MeshSpec } from '../core/index.ts';
type SolidSpec = Exclude<MeshSpec['geometry'], string>;

/** Coopered oak barrel solid standing on z = 0 with stave grooves, raised hoops and a recessed lid. */
export function caskSolid(boards: number, bow: number, hoop: number): SolidSpec {
  const h = 0.49;
  const baseR = 0.62;
  const staves = Math.max(8, Math.round(boards) * 2);
  const segs = staves <= 14 ? staves * 2 : Math.min(28, staves);
  const hoopLow = Math.max(0.08, h - 0.305);
  const hoopHigh = h + 0.305;
  const hw = Math.max(0.03, Math.min(0.12, hoop));
  const rAt = (z: number) => {
    const t = (z - h) / h;
    return baseR + bow * Math.max(0, 1 - t * t);
  };
  // Profile points: [z, extraRadius, isHoop]
  const rings: readonly [number, number, boolean][] = [
    [0, -0.015, false],
    [0.03, 0, false],
    [Math.max(0.04, hoopLow - hw), 0, false],
    [Math.max(0.045, hoopLow - hw), 0.026, true],
    [Math.min(h - 0.05, hoopLow + hw), 0.026, true],
    [Math.min(h - 0.045, hoopLow + hw), 0, false],
    [h, 0, false],
    [Math.max(h + 0.045, hoopHigh - hw), 0, false],
    [Math.max(h + 0.05, hoopHigh - hw), 0.026, true],
    [Math.min(2 * h - 0.04, hoopHigh + hw), 0.026, true],
    [Math.min(2 * h - 0.035, hoopHigh + hw), 0, false],
    [2 * h, 0, false],
    [2 * h, -0.065, true],
    [2 * h - 0.055, -0.072, true],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j < rings.length; j++) {
    const [z, extra, smooth] = rings[j]!;
    const r0 = Math.max(0.2, rAt(z) + extra);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const groove = smooth ? 0 : (staves <= 14 ? (i % 2 === 0 ? -0.014 : 0.004) : Math.cos(a * staves) * 0.008);
      const r = r0 + groove;
      positions.push(r * Math.cos(a), r * Math.sin(a), z);
    }
  }
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      const a = j * segs + i;
      const b = j * segs + k;
      const c = (j + 1) * segs + k;
      const d = (j + 1) * segs + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  const footCenter = positions.length / 3;
  positions.push(0, 0, 0);
  for (let i = 0; i < segs; i++) {
    indices.push(footCenter, (i + 1) % segs, i);
  }
  const lidCenter = positions.length / 3;
  const lidRing = (rings.length - 1) * segs;
  positions.push(0, 0, 2 * h - 0.055);
  for (let i = 0; i < segs; i++) {
    indices.push(lidCenter, lidRing + i, lidRing + ((i + 1) % segs));
  }
  return { kind: 'custom', positions, indices };
}

/** Raised horizontal ring (or broken triple-arc echo) sitting on the barrel lid. */
export function lightTraceSolid(ripple: number, broken: boolean, relWidth: number): SolidSpec {
  const half = Math.max(0.04, Math.min(0.24, relWidth));
  const positions: number[] = [];
  const indices: number[] = [];
  const pushRingCross = (a: number, rMid: number, w: number) => {
    const h = Math.max(0.02, w * 0.55);
    const rOut = rMid + w;
    const rIn = Math.max(0.15, rMid - w);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(
      rOut * ca, rOut * sa, 0,
      rMid * ca, rMid * sa, h,
      rIn * ca, rIn * sa, 0,
    );
  };
  if (!broken) {
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const noise = Math.sin(a * 8) + 0.54 * Math.sin(a * 13);
      const rMid = Math.max(0.4, 1 - noise * ripple * 1.4);
      const w = Math.max(0.02, half * (0.65 + 0.65 * (0.5 + 0.5 * Math.cos(2 * a))));
      pushRingCross(a, rMid, w);
    }
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      for (let j = 0; j < 3; j++) {
        const jn = (j + 1) % 3;
        const a = i * 3 + j;
        const b = k * 3 + j;
        const c = k * 3 + jn;
        const d = i * 3 + jn;
        indices.push(a, b, c, a, c, d);
      }
    }
  } else {
    const arcSegs = 6;
    const span = 1.15;
    for (let arc = 0; arc < 3; arc++) {
      const start = (arc * Math.PI * 2) / 3 - span * 0.5;
      const base = positions.length / 3;
      for (let i = 0; i <= arcSegs; i++) {
        const s = i / arcSegs;
        const a = start + s * span;
        const noise = Math.sin(a * 8) + 0.54 * Math.sin(a * 13);
        const rMid = Math.max(0.4, 1 - noise * ripple * 1.4);
        const w = Math.max(0.02, half * (0.3 + 0.7 * Math.sin(s * Math.PI)));
        pushRingCross(a, rMid, w);
      }
      for (let i = 0; i < arcSegs; i++) {
        for (let j = 0; j < 3; j++) {
          const jn = (j + 1) % 3;
          const a = base + i * 3 + j;
          const b = base + (i + 1) * 3 + j;
          const c = base + (i + 1) * 3 + jn;
          const d = base + i * 3 + jn;
          indices.push(a, b, c, a, c, d);
        }
      }
      // Close arc ends with outward-facing triangular caps.
      indices.push(base, base + 1, base + 2);
      const e = base + arcSegs * 3;
      indices.push(e, e + 2, e + 1);
    }
  }
  return { kind: 'custom', positions, indices };
}

/** The near half of each iron hoop follows the bow of the staves. */
export const cask = defineShape({
  name: 'oak-cask',
  about: 'Coopered staves with curved hoops and a recessed plank lid.',
  params: { boards: 7, hoop: 0.065, tilt: 0.5, bow: 0.1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = 0.49;
  float r = 0.62;
  float x = uv.x;
  float y = uv.y;
  float radius = r + p_bow * max(0.0, 1.0 - y*y/(h*h));
  float lid = length(vec2(x, (y-h)/p_tilt));
  float foot = length(vec2(x, min(y+h,0.0)/p_tilt));
  float side = max(abs(x)-radius, max(y-h, -h-y));
  float d = min(lid-r, min(side, max(foot-r, y+0.12)));
  float flank = x / radius;
  float front = sqrt(max(0.0, 1.0-flank*flank));
  float z = y + r*p_tilt*front;
  float board = asin(clamp(flank,-1.0,1.0))*p_boards/3.14159;
  float seam = abs(fract(board + 0.5)-0.5);
  float band = abs(abs(z)-0.305) - p_hoop;
  float glint = smoothstep(0.0,1.0,front*0.86-x*0.45);
  float line = board*12.0 + sin(y*6.0+floor(board)*3.0+p_grain)*0.8;
  float grain = sin(line)*0.06 + sin(2.3*line+sin(y*18.0))*0.04;
  vec3 timber = mix(c1,c0,0.58+0.11*sin(floor(board)*7.0));
  vec3 wood = timber * (0.36+glint*0.58+grain) * (0.45+0.55*smoothstep(0.01,0.06,seam));
  vec3 iron = mix(c1*0.31, c2, glint*0.68+0.15*cos(x*17.0));
  iron *= 0.48+0.52*smoothstep(0.0,0.02,-band);
  iron += c0*0.39*fillw(length(vec2(seam*0.26, abs(z)-0.305))-0.018,0.025);
  vec3 body = mix(wood, iron, fillw(band,0.07));
  float panel = x*p_boards*0.65 + 0.5;
  float join = min(fract(panel),1.0-fract(panel));
  float vein = sin(panel*17.0 + sin(y*11.0+p_grain)*1.3 + sin(panel*8.0));
  vec3 deck = mix(c1,c0,0.74+0.08*sin(floor(panel)*4.0));
  deck *= (0.67+0.05*vein-0.18*x)*(0.64+0.36*smoothstep(0.0,0.045,join));
  vec3 rim = mix(c1*0.4, c0, smoothstep(r-0.062,r-0.045,lid));
  body = mix(body, mix(deck,rim,smoothstep(r-0.087,r-0.079,lid)),fillw(lid-r,0.1));
  return vec4(inked(body,d*1.6),fillw(d,0.14));
}`,
});

export const lightTrace = defineShape({
  name: 'cask-light-trace',
  about: 'A fine reflected circle with a shifting highlight and a softer broken echo.',
  params: { radius: 0.6, width: 0.04, angle: 0, ripple: 0, broken: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y,uv.x+0.00001);
  float phase = a-p_angle;
  float crest = 0.5+0.5*cos(2.0*phase);
  float noise = sin(phase*8.0)+0.54*sin(a*13.0+p_angle);
  float d = length(uv)-p_radius + noise*p_ripple;
  float w = p_width*(0.65+0.65*crest);
  float bright = pow(crest,6.0);
  vec3 light = mix(mix(c0,c1,crest),c2,bright);
  float mask = mix(1.0,smoothstep(-0.1,0.28,cos(phase*3.0)+noise*0.34),p_broken);
  float ring = stroke(d,w);
  return vec4(light,mask*max(ring,EDGE*0.36*halo(abs(d),w*2.8)));
}`,
});
