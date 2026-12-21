import { defineShape } from '../core/define.ts';

// Orthographic view of a vaulted heater shield. The bevel, rivets and polished
// ribs interrupt the reflection rather than letting it slide over a flat mask.
export const torchlitShield = defineShape({
  name: 'torchlit-shield',
  about: 'Convex steel plate with a folded rim, firelight and a rippling specular return.',
  params: { pass: 0, bow: 0.5, rim: 0.1, source: 0, breadth: 0.4, tremor: 0.1, phase: 0, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv / vec2(0.74, 0.92);
    float x = abs(q.x);
    float foot = -1.0 + 0.55*x + 0.27*x*x + 0.34*pow(x, 6.0);
    float crown = 0.94 - 0.28*x + 0.09*x*x;
    float lower = (q.y-foot) / length(vec2(1.0, 0.55+0.54*x+2.04*pow(x,5.0)));
    float d = min(min(crown-q.y, lower), 1.0-x)*0.8;
    float plate = fillw(-d,0.14);
    float edge = fillw(d-p_rim,0.08);
    float lip = stroke(d-p_rim*0.46,0.026);
    float groove = stroke(d-p_rim-0.034,0.017);
    float keel = abs(q.x) - 0.048*(1.0+q.y*0.48);
    float rib = fillw(keel,0.06)*(1.0-edge);
    float pinX = (1.0-p_rim*0.62);
    vec2 pin = vec2((x-pinX)*0.8, abs(q.y-0.42)-0.16);
    float studs = fillw(length(pin)-0.032,0.05);
    vec2 slope = p_bow*vec2(1.74*q.x, 0.66*q.y);
    float depth = p_bow*(1.0-0.87*q.x*q.x-0.33*q.y*q.y);
    vec3 normal = normalize(vec3(slope,1.0));
    float polish = sin(q.y*124.0+q.x*6.0+p_phase)*0.023 + 0.056*(vnoise(q*vec2(8.0,62.0)+p_phase)-0.5);
    if (p_pass < 0.5) {
      float skylight = clamp(dot(normal,normalize(vec3(-0.72,0.62,0.46))),0.0,1.0);
      float facet = smoothstep(0.0,0.04,q.x);
      float skyBand = smoothstep(0.42,0.93,skylight+polish);
      vec3 metal = mix(c0,c1,0.53*skyBand)*(0.46+0.42*skylight+0.11*facet+polish);
      metal = mix(metal,c2*(0.36+0.43*facet),rib);
      metal = mix(metal,c2*(0.38+0.41*skylight),edge);
      metal *= 1.0-0.64*groove;
      metal = mix(metal,c1,lip*0.62);
      metal = mix(metal,c2,studs);
      return vec4(inked(metal,-d*1.8),plate);
    }
    // Project the reflected view ray onto the moving torch's angular field.
    // Fluting the image in height makes a moving pool and a broken hot tongue.
    vec3 ray = reflect(vec3(0.0,0.0,-1.0),normal);
    float azimuth = atan(ray.x,ray.z);
    float dance = sin(p_phase+5.3*q.y) + 0.48*sin(1.64*p_phase-11.0*q.y);
    float offset = azimuth + 0.23*q.x - p_source + 0.23*q.y - p_tremor*dance*(0.56+q.y*0.42);
    float height = q.y - 0.14*depth + 0.08*sin(p_phase);
    float dist = length(vec2(offset/p_breadth,height*0.94));
    float broad = 1.0-smoothstep(0.16,1.64,dist);
    float bright = 1.0-smoothstep(0.05,0.82,dist);
    if (p_pass > 2.5) {
      float scatter = length(vec2((offset/p_breadth+0.72)*0.76,height*0.88));
      float wash = (1.0-smoothstep(0.32,1.48,scatter))*p_heat;
      vec3 bounce = mix(c0,c1,0.16+0.16*wash+polish)*(0.48+0.43*wash);
      bounce = mix(bounce,c2,0.46*max(lip,studs));
      float mask = EDGE <= 0.2 ? smoothstep(0.36,0.42,wash) : 0.62*wash;
      return vec4(bounce,plate*mask*(1.0-max(edge,max(groove,rib))));
    }
    if (p_pass < 1.5) {
      float coverage = broad*p_heat*(1.0-0.57*groove)*(1.0-0.32*rib);
      vec3 fire = mix(c1,c0,0.76+0.24*bright);
      fire = mix(fire,c2,bright*0.14)*(1.0+0.23*bright);
      if (EDGE <= 0.2) { fire *= 0.6+0.4*bright; coverage = smoothstep(0.29,0.36,coverage); }
      fire = mix(fire,c2*0.74,rib*0.67);
      return vec4(fire,plate*coverage);
    }
    float tongue = length(vec2((offset+0.05*dance*p_tremor)/p_breadth*(3.6+2.1*height), (height+0.12)*1.62));
    float tip = 1.0-smoothstep(0.12,0.93,tongue);
    float catchLight = max(max(lip,studs),stroke(keel,0.019))*broad;
    float glint = max(tip,catchLight)*p_heat;
    if (EDGE <= 0.2) glint = smoothstep(0.34,0.42,glint);
    vec3 hot = mix(c2,c0,0.72+0.28*tip);
    return vec4(mix(hot,c1,0.22*tip*tip)*(1.0+0.45*tip),plate*glint);
  }`,
});
