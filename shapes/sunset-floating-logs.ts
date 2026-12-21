import { defineShape } from '../core/index.ts';

// Coordinates are measured along the trunk from the sawn end, in units of its radius.
export const sunsetTimber = defineShape({
  name: 'sunset-timber',
  about: 'Half-submerged timber with a knotted bark profile, end grain and a separately lit upper lip.',
  params: { row: 0, span: 1, radius: 1, bob: 1, drift: 1, tilt: 1, spacing: 1, rim: 1, pass: 0, calm: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float i = p_row;
    float dir = i == 1.0 ? -1.0 : 1.0;
    float phase = 6.2831853 * U + p_phase + i * 2.25;
    float roll = p_calm * sin(phase);
    float depth = i == 0.0 ? 0.76 : (i == 1.0 ? 1.0 : 0.88);
    float r = 0.125 * depth * p_radius;
    float len = (i == 0.0 ? 0.43 : 0.48) * p_span * depth;
    vec2 mid = vec2(i == 1.0 ? 0.105 : (i == 0.0 ? -0.24 : -0.135), (1.0-i)*0.343*p_spacing);
    mid += vec2(0.068*p_drift*roll, 0.026*p_bob*p_calm*cos(phase*2.0+i));
    vec2 q = uv - mid;
    float slope = (0.115 + i*0.027)*p_tilt + 0.035*p_bob*roll;
    float x = q.x * dir;
    float y = (q.y - slope*x)/r;
    float a = (x + len)/r;
    float b = (x - len)/r;
    float grain = a + 7.0*i + p_phase*5.0;
    float rough = 0.036*sin(grain*4.0) + 0.022*sin(grain*9.2) + 0.05*sin(grain*1.5);
    float top = 0.88 + rough - 0.09*x/len;
    float water = -0.62 + 0.046*sin(x*36.0 + phase*2.0) + 0.08*roll;
    float side = max(max(-a,b), max(y-top,water-y));
    float farEnd = length(vec2(b*1.86, y*1.18))-1.0;
    vec2 endPos = vec2(a*1.27, y-0.015);
    float cut = length(endPos) - 1.0 + 0.024*sin(y*12.0+i);
    float trunk = max(min(side,min(farEnd,cut)),water-y);
    vec2 stub = vec2((x - len*(0.32-0.32*i))/r, y-0.66);
    stub.x -= stub.y*0.48;
    float branch = max(abs(stub.x) - 0.28 + 0.12*stub.y, max(-stub.y,stub.y-0.83+0.25*stub.x));
    float shell = min(trunk,branch);
    if (p_pass > 1.5) {
      // Two broken crescents lap around the ends, with smaller drifting echoes below them.
      vec2 w = vec2(x/(len + 1.23*r), (y-water+0.09)*3.2);
      float wave = abs(length(w)-1.0);
      float lip = max(wave-0.16*p_rim, min(0.42-abs(w.x),w.y+0.15));
      float echo = max(abs(w.y+2.1+0.13*sin(phase+9.0*x))-0.29, abs(w.x+0.32-0.16*roll)*3.5-1.0);
      float d = min(lip,echo);
      return vec4(mix(c0,c1,smoothstep(-0.8,0.8,w.x+0.4*roll)), fillw(d*r*0.5,0.018));
    }
    if (p_pass > 0.5) {
      float light = max(shell, -shell - p_rim*(0.24+0.085*sin(2.3*grain+phase)));
      light = max(light, 0.36-y);
      float glint = smoothstep(0.48,1.0,cos(phase*2.0+3.4*x+i));
      return vec4(mix(c0,c1,0.28+0.72*glint),fillw(light*r,0.024));
    }
    float knotX = (x+0.24*len)/r;
    float knot = length(vec2(0.57*knotX,y-0.15));
    float curl = y + 0.12*sin(1.42*grain) + 0.26*exp(-knotX*knotX)*sign(y-0.15);
    float grooves = sin(curl*14.0 + 0.52*sin(3.4*grain)) + 0.4*cos(4.7*grain);
    float bark = 0.17+0.26*smoothstep(-0.5,0.85,y)+0.22*smoothstep(0.52,1.15,grooves);
    bark *= 1.0-0.65*max(1.0-smoothstep(0.08,0.16,knot),stroke((knot-0.29)*r,0.007));
    vec3 wood = mix(c0,c1,bark) * (0.48+0.39*smoothstep(-0.48,0.9,y));
    wood = mix(wood,c2,0.42*smoothstep(-0.18,0.7,y+0.1*grooves));
    if (branch < 0.0) wood = mix(c0,c2,0.28+0.36*stub.y)*0.75;
    vec2 corePos = endPos - vec2(0.08,0.095);
    float dist = length(corePos) + 0.043*sin(6.0*endPos.x)*sin(8.0*endPos.y);
    float rings = max(fillw((abs(dist-0.31)-0.075)*r,0.012),fillw((abs(dist-0.63)-0.07)*r,0.012));
    float split = max(abs(corePos.y+0.56*corePos.x)-0.055,0.22-corePos.x);
    vec3 face = mix(c2,c0*0.4,0.11+0.65*max(rings,fillw(split*r,0.01)));
    wood = mix(wood,face,fillw((cut+0.14)*r,0.023));
    return vec4(inked(wood,shell*r),fillw(shell*r,0.07));
  }`,
});

export const sunsetReflections = defineShape({
  name: 'sunset-reflections',
  about: 'A narrow path of sunlight fractured into offset horizontal wavelets.',
  params: { spread: 1, calm: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float row = floor(uv.y*20.0+0.5);
    float seed = hash21(vec2(row, PLAY*13.0));
    float t = 6.2831853*(U+seed);
    float wiggle = p_calm*sin(t*2.0+row);
    float x = uv.x - (seed-0.5)*0.43 - 0.07*wiggle;
    float w = p_spread*(0.13+0.26*seed)*(1.1-abs(uv.y));
    float h = 0.005 + 0.009*seed + 0.003*wiggle;
    float d = max(abs(uv.y-row*0.05)-h*(1.0-0.8*abs(x)/max(w,0.02)),abs(x)-w);
    d = max(d,abs(uv.y)-0.61);
    return vec4(mix(c0,c1,seed),fillw(d,0.022));
  }`,
});
