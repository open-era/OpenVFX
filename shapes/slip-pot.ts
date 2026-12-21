import { defineShape } from '../core/define.ts';

// The body is a turned profile. Its front depth bends the slip decoration and
// the reflection, while the projected opening widens on a forward rock.
export const slipPot = defineShape({
  name: 'slip-pot',
  about: 'A glazed earthenware pot with loop handles, a rolled open mouth and a painted slip band.',
  params: { mouth: 0.105, handles: 0.18, band: 0.085, turn: 0, shine: -0.42 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float t = clamp((y + 0.65) / 1.17, 0.0, 1.0);
    float radius = 0.34 + 0.13*t + 0.235*sin(t*3.141593);
    float nx = clamp(x/radius, -1.0, 1.0);
    float z = sqrt(max(0.0, 1.0-nx*nx));
    float belly = max(abs(x)-radius, max(-0.61-y-0.065*z,y-0.55));
    float foot = length(vec2(max(abs(x)-0.295,0.0),y+0.635))-0.052;
    float shell = min(belly,foot);
    vec2 ear = vec2((abs(x)-0.56-p_handles*0.35)/p_handles,(y-0.18)/0.235);
    float loopD = abs(length(ear)-0.84)*min(p_handles,0.235)-0.071;
    float rim = (length(vec2(x/0.535,(y-0.51)/p_mouth))-1.0)*p_mouth;
    float roll = (length(vec2(x/0.54,max(abs(y-0.46)-0.055,0.0)/p_mouth))-1.0)*p_mouth;
    float d = min(min(shell,loopD),roll);
    float lit = smoothstep(-0.18,0.84,0.72*z-0.44*nx+0.22*y);
    vec3 glaze = mix(c1,c0,0.17+0.83*lit);
    float angle = asin(nx)+p_turn;
    float bandY = y+0.115*z+0.055;
    float slip = abs(bandY)-p_band;
    float pattern = abs(bandY + 0.49*p_band*cos(7.0*angle))-max(0.043,0.36*p_band);
    glaze = mix(glaze,c2*(0.64+0.36*lit),fillw(slip,0.12));
    glaze = mix(glaze,c1,fillw(max(slip,pattern),0.06));
    glaze = mix(glaze,c1,fillw(foot,0.14)*0.72);
    float gleam = length(vec2((nx-p_shine)*0.85,(y-0.19)*0.45))-0.067;
    glaze = mix(glaze,c2*1.22,fillw(gleam,0.12)*0.88);
    vec3 handle = mix(c1,c2,smoothstep(-0.5,1.2,ear.y));
    vec3 col = mix(handle,inked(glaze,shell),fillw(shell,0.25));
    col = mix(col,c1*0.66,fillw(roll-0.025,0.1));
    col = mix(col,mix(c0,c2,0.52-0.4*x),fillw(roll,0.15));
    col = mix(col,c2,fillw(rim,0.12));
    float inside = (length(vec2(x/0.437,(y-0.51)/(p_mouth*0.61)))-1.0)*p_mouth;
    col = mix(col,c1*(0.4+0.44*smoothstep(0.44,0.6,y)),fillw(inside,0.09));
    return vec4(inked(col,d),fillw(d,0.29));
  }`,
});
