import { defineShape } from '../core/define.ts';

/** Revolve a hollow wall about the cloth's lengthwise axis. The batch travels across it. */
export function rollerShell(r: number, length: number) {
  const positions: number[] = [], indices: number[] = [], normals: number[] = [];
  const sides = 28, h = length / 2;
  // Radius, distance along the axle, radial and axial normal components.
  const profile = [
    [1, -h + 0.06 * r, 1, -0.08], [1, h - 0.06 * r, 1, 0.08],
    [0.94, h, 0.4, 1], [0.74, h, -0.35, 1], [0.69, h - 0.05 * r, -1, 0],
    [0.69, -h + 0.05 * r, -1, 0], [0.74, -h, -0.35, -1],
    [0.81, -h, -0.1, -1], [0.85, -h - 0.045 * r, -1, -0.2],
    [0.90, -h - 0.045 * r, 1, -0.2], [0.94, -h, 0.4, -1],
  ] as const;
  for (const [j, [radius, along, radial, axial]] of profile.entries()) {
    for (let i = 0; i < sides; i++) {
      const angle = 2 * Math.PI * i / sides, x = Math.cos(angle), z = Math.sin(angle);
      positions.push(r * radius * x, along - 0.065 * 0.90, r * (1 + radius * z));
      normals.push(x * radial, axial, z * radial);
      const next = (j + 1) % profile.length, k = (i + 1) % sides;
      const a = j * sides + i, b = next * sides + i, c = next * sides + k, d = j * sides + k;
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom' as const, positions, normals, indices };
}

export const rollingGlass = defineShape({
  name: 'rolling-glass',
  about: 'A pressed swatch, a moving focal line and a round glass roller with an elliptical end seen in perspective.',
  params: { radius: 0.174, halfLen: 0.345, shift: 0, folds: 5, loft: 0.047, focus: 0.04, phase: 0, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 v = uv + vec2(0.0, 0.065);
    vec2 cloth = vec2(dot(v, vec2(0.90,-0.436)), dot(v, vec2(0.436,0.90)));
    float r = p_radius;
    float h = p_halfLen;
    float x = cloth.x - p_shift;
    float y = cloth.y;
    float phase = p_phase + p_shift / r;
    float wave = 3.95 * p_folds * cloth.x + p_phase + 0.7 * sin(7.0*y + p_phase) + 0.4 * sin(11.0*y);
    float loose = smoothstep(-0.03, 0.24, x);
    float ridge = exp(-95.0 * (x - 0.18) * (x - 0.18));
    float height = p_loft * (loose * (0.62 + 0.56 * sin(wave)) + 0.48 * ridge);
    vec2 st = vec2(cloth.x - 0.42 * height, y - height + 0.018*sin(6.0*cloth.x+p_phase));
    vec2 edge = vec2(0.786,0.525) - abs(st);
    float border = min(edge.x, edge.y);
    float d = -border;
    if (p_pass < 0.5) {
      float weave = sin(120.0*st.x)*sin(142.0*st.y);
      float light = 0.39 + 0.07*weave + 0.11*st.y + loose*(0.28*cos(wave) + 0.1*sin(2.0*wave));
      vec3 dye = mix(c0, c1, clamp(light,0.0,1.0));
      float hem = max(stroke(edge.y-0.069,0.036), stroke(edge.x-0.058,0.018));
      float stitch = stroke(border-0.022,0.009) * smoothstep(-0.4,0.1,cos(124.0*(st.x+st.y)));
      dye = mix(dye,c2,0.8*hem + 0.18*stitch);
      float weight = exp(-23.0 * abs(x+0.02)) * fillw(abs(y)-h,0.1);
      dye *= (0.82 + 0.2*sin(wave)*loose - 0.55*weight);
      return vec4(inked(dye, d*2.0),fillw(d,0.2));
    }
    if (p_pass < 1.5) {
      float focal = x - 1.53*r - 0.014*sin(11.0*y + phase);
      float width = p_focus * (1.0 + 0.32*cos(13.0*y-phase));
      float band = abs(focal) - width * (1.0 - smoothstep(h*0.6,h+0.07,abs(y)));
      float beam = max(band,abs(y)-h-0.03);
      vec3 col = mix(c0,c1,stroke(focal,width*0.54));
      return vec4(mix(col,c2,smoothstep(h*0.55,h,abs(y))),fillw(max(d,beam),0.09));
    }
    // The lens is centred on the raised axle, not on its contact shadow.
    vec2 q = vec2(x, y);
    float k = q.x/r;
    float body = length(vec2(q.x, max(0.0,abs(q.y)-h)/0.62))-r;
    vec2 face = vec2(q.x,(q.y+h)/0.62);
    float endDist = length(face)-r;
    float farDist = length(vec2(q.x,(q.y-h)/0.62))-r;
    float rim = stroke(endDist+0.085*r,0.17*r);
    float depth = sqrt(max(0.0,1.0-k*k));
    if (p_pass < 2.5) {
      float through = sin(3.95*p_folds*(p_shift-0.74*r*k*depth) + p_phase + sin(8.0*q.y));
      float shade = 0.24 + 0.38*depth + 0.14*through + 0.2*k;
      vec3 glass = mix(c1,c0,shade);
      glass = mix(glass,c2,0.61*depth + 0.31*stroke(farDist,0.13*r));
      glass = mix(glass,c1*0.45,0.84*fillw(endDist,0.12));
      glass = mix(glass,c0,rim);
      glass = mix(glass,c2,0.95*stroke(endDist+0.31*r,0.12*r));
      glass *= 0.48 + 0.52*smoothstep(0.0,0.32,depth);
      float opacity = EDGE > 0.2 ? 0.72 + 0.28*max(rim,1.0-depth) : 1.0;
      return vec4(inked(glass,body*2.5),fillw(body,0.12)*opacity);
    }
    float flank = fillw(-endDist,0.08);
    float streak = q.y - 0.07*h*cos(phase);
    float shineWidth = 0.27*r*(1.0-0.65*smoothstep(0.2*h,0.95*h,abs(streak)));
    float line = stroke(q.x + 0.47*r + 0.023*q.y,shineWidth)*fillw(abs(streak)-0.93*h,0.08);
    line *= smoothstep(0.025,0.065,abs(streak/h+0.43));
    float hair = stroke(q.x - 0.78*r,0.09*r) * fillw(abs(q.y)-h,0.08);
    float wink = stroke(endDist + 0.13*r, 0.18*r)*smoothstep(0.14,0.64,dot(face/r,vec2(cos(phase),-sin(phase))));
    float seam = stroke(k-sin(phase),0.105)*smoothstep(0.0,0.48,cos(phase));
    float shine = max(wink,max(max(line,hair),seam)*flank);
    vec3 reflectColor = mix(c1,c0,max(wink,line));
    return vec4(mix(reflectColor,c2,0.33*seam),fillw(body+0.006,0.08)*shine);
  }`,
});
