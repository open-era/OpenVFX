import { defineShape } from '../core/define.ts';

// All three passes share a local frame so the light stays on the metal during release.
export const turningTankard = defineShape({
  name: 'turning-tankard',
  about: 'A fluted metal cup with a projected ear handle, polished facets and a rim catch.',
  params: { angle: 0, depth: 0.25, flutes: 9, grip: 0.35, polish: 0.16, gleam: 0.2, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float side = sin(p_angle);
  float nearSide = cos(p_angle);
  float mouth = 0.5;
  float lip = 0.59;
  float h = p_depth * mouth;
  float x = uv.x;
  float y = uv.y;
  if (p_pass > 1.5) {
    float catchX = -0.21+0.095*sin(p_angle*2.0);
    float catchY = lip - p_depth*sqrt(mouth*mouth-catchX*catchX);
    vec2 q = abs(uv-vec2(catchX,catchY));
    float reach = p_gleam*(0.32+0.68*pow(0.5+0.5*cos(2.0*p_angle+0.6),3.0));
    float star = sqrt(q.x)+sqrt(q.y*0.78);
    float flare = fillw((star*star-reach)*0.4,0.03);
    float bloom = EDGE*halo(length(q), reach*1.25);
    return vec4(mix(c1,max(c0,1.85*c1),flare),max(flare,bloom));
  }
  float rim = (length(vec2(x, (y-lip)/p_depth)) - mouth) * p_depth;
  float foot = (length(vec2(x, (y+lip)/p_depth)) - 0.54) * p_depth;
  float radius = 0.5 + 0.04 * clamp((lip-y)/1.18, 0.0, 1.0);
  float nx = clamp(x/radius, -0.9999, 0.9999);
  float nz = sqrt(max(0.0, 1.0-nx*nx));
  float faceY = y + p_depth*radius*nz;
  float line = abs(faceY) - 0.48;
  float wall = max(abs(x)-radius, abs(y)-lip);
  float outline = min(wall, min(rim, foot));
  float longitude = asin(nx);
  float groove = (longitude-p_angle)*p_flutes;
  float ripple = sin(groove);
  float normal = longitude + 0.14*ripple;
  float beam = abs(normal + 0.39 + 0.09*faceY + 0.19*sin(2.0*p_angle));
  float reflection = 1.0-smoothstep(p_polish*0.22, p_polish, beam);
  float bounce = 1.0-smoothstep(0.02, p_polish*1.8, abs(normal-0.83));
  float bevel = abs(faceY+0.025) - 0.38;
  float band = 1.0-smoothstep(0.045, 0.058, abs(bevel));
  float metal = 0.32+0.18*cos(groove)+0.16*nz+0.21*sin(5.0*normal+0.45);
  vec3 body = mix(c1*0.34, c0, clamp(metal, 0.0, 1.0));
  body = mix(body, c2, 0.65*bounce);
  body *= 1.0-0.38*smoothstep(0.72, 1.0, -cos(groove));
  vec3 trim = mix(c2*0.48, c2, 0.5+0.5*cos(8.0*longitude+1.9));
  body = mix(body, trim, max(band, smoothstep(-0.025, 0.0, line)));
  body = mix(body, c1*0.22, stroke(abs(bevel)-0.059, 0.018));
  body = mix(body, c0, stroke(bevel-0.025, 0.021));
  // A stamped lozenge on the side opposite the handle foreshortens at the edges.
  float stampAngle = longitude - p_angle - 3.14159265;
  float stamp = 0.53*abs(sin(stampAngle)) + 0.72*abs(faceY+0.02) - 0.146;
  float badge = fillw(stamp,0.08)*step(0.0,cos(stampAngle));
  vec3 enamel = mix(c1*0.28,trim,stroke(stamp+0.028,0.038));
  body = mix(body,mix(enamel,c2,fillw(stamp+0.088,0.035)),badge);
  vec3 hollow = mix(c1*0.14, c0*0.78, smoothstep(-0.8, 0.95, (y-lip)/h));
  float inside = fillw(rim+0.025, 0.035);
  body = mix(body, hollow, inside);
  body = mix(body, trim, stroke(rim+0.012, 0.029));
  body = mix(body, c1*0.24, stroke(faceY+0.52, 0.023));

  // Project the centre line of a C-shaped grip into the same oblique view as the lip.
  float handle = 2.0;
  vec2 prev = vec2(side*0.48, 0.35-p_depth*nearSide*0.48);
  for (int j=1; j<=8; ++j) {
    float t = float(j)*0.39269908;
    float reach = 0.48 + p_grip*sin(t) + 0.018*(1.0-cos(t));
    vec2 pt = vec2(side*reach, 0.38*cos(t)-0.03-p_depth*nearSide*reach);
    vec2 ab = pt-prev;
    vec2 ap = uv-prev;
    float along = clamp(dot(ap,ab)/max(dot(ab,ab),0.00001),0.0,1.0);
    handle = min(handle, length(ap-along*ab));
    prev = pt;
  }
  float gripD = handle - 0.067;
  float visible = nearSide >= 0.0 ? 1.0 : 1.0-fillw(outline,0.03);
  float onGrip = fillw(gripD,0.08)*visible;
  float d = min(outline,gripD);
  vec3 ear = mix(c1*0.3, c2, 1.0-smoothstep(0.018,0.06,handle));
  if (p_pass < 0.5) {
    return vec4(inked(mix(body,ear,onGrip),d*1.7),fillw(d,0.12));
  }
  float lipLight = stroke(rim+0.009,0.025)*(0.62+0.38*cos(11.0*x+p_angle));
  float shine = max(reflection,0.46*bounce)*(1.0-inside)*(1.0-0.88*badge);
  shine = max(shine,lipLight)*fillw(outline,0.06)*(1.0-onGrip);
  shine = max(shine, onGrip*(1.0-smoothstep(0.006,0.022,handle))*0.75);
  if (EDGE < 0.2) shine = step(0.44,shine);
  vec3 stripe = mix(c1,c0,reflection);
  vec3 hot = max(1.65*c2,1.2*c1+0.6*c0);
  return vec4(mix(stripe,hot,1.0-smoothstep(0.018,0.082,beam)),shine);
}`,
});
