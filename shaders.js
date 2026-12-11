// Each pass shares the same perspective and time base. Colors are lit in
// linear space, then compressed for the filterable, 8-bit reflection targets.
export const camera = `#version 300 es
precision highp float;
precision highp sampler2DArrayShadow;
uniform vec3 eye, forward, right, up;
uniform vec2 lens, resolution;
uniform float time, driftTime, wind, rain, mirror, exposure;
uniform vec3 light[7], anchor[3];
uniform sampler2D noiseTex, fontTex, rippleTex, reflected, source, bloom;
uniform sampler2DArrayShadow shadows;
const vec3 sodium = vec3(1.,.395,.098);
const vec3 ice = vec3(.33,.68,1.);
vec4 project(vec3 p){
    vec3 d = p-eye;
    float z = dot(d,forward);
    return vec4(dot(d,right)/lens.x, dot(d,up)/lens.y, z*1.00033-.11999, z);
}
float noise2(vec2 p) { return texture(noiseTex, p*(1./512.)).r; }
float fbm(vec2 p){
    mat2 turn = mat2(1.7,1.2,-1.2,1.7);
    return noise2(p)*.5 + noise2(p*turn)*.26 + noise2(p*turn*turn)*.15 + noise2(p*turn*turn*turn)*.09;
}
float square(float x){return x*x;}
vec3 develop(vec3 x){
    x *= exposure;
    return sqrt(max(vec3(0.),1.13*x/(x+vec3(.85))));
}
vec3 mist(vec3 p) {
    float band = exp(-abs(p.y-2.)*.055);
    return vec3(.147,.25,.307)+vec3(.102,.136,.139)*band;
}
vec3 haze(vec3 c,vec3 p,float d) {
    float density = .003 + .0022*exp(-abs(p.y)*.15);
    float f = 1.-exp(-density*d*(.54+.004*d));
    vec3 fog=mist(p);
    if(d>20.){
        vec2 coord=p.xz*.044+vec2(-driftTime*.039,p.y*.113);
        float drift=fbm(coord);
        float low=exp(-abs(p.y-2.5)*.115)*smoothstep(21.,86.,d);
        f+=low*smoothstep(.23,.82,drift)*.24*(1.-f);
        fog+=vec3(.12,.154,.16)*(drift-.42)*low;
    }
    return mix(c,fog,f);
}
`

export const full = camera+`
out vec2 uv;
void main() {
    uv = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(uv*2.-1.,0.,1.);
}`

export const sky = camera+`
in vec2 uv;
out vec4 frag;
void main(){
    vec2 v=(uv*2.-1.)*lens;
    vec3 r=normalize(forward+v.x*right+v.y*up);
    float height=max(.005,r.y);
    vec2 p=r.xz/(height+.13);
    float move=driftTime*.012;
    vec2 drift=vec2(move,move*.31);
    float a=fbm(p*1.35+drift);
    float b=fbm(p*3.2+a*2.3+drift*1.65);
    float c=fbm(p*11.+b*1.8+drift*2.);
    float billow=smoothstep(.15,.84,a*.42+b*.4+c*.18);
    float glow=pow(max(0.,dot(r,normalize(vec3(.45,.34,-1.)))),9.);
    vec3 col=mix(vec3(.137,.246,.336), vec3(.015,.035,.067),billow);
    col*=1.-.62*smoothstep(.13,.78,height);
    col+=vec3(.14,.218,.239)*glow*(1.37-billow);
    col=mix(col,vec3(.28,.415,.49),exp(-height*6.6)*(.92+b*.08));
    frag=vec4(col*sqrt(exposure),1.);
}`

export const shadowVertex = camera+`
layout(location=0) in vec3 position;
uniform vec3 origin;
void main(){
    vec3 v=position-origin;
    gl_Position=vec4(v.xz*.4,-v.y*1.005-.10025,-v.y);
}`
export const shadowFragment = camera+`
void main(){}`

export const modelVertex = camera+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 data;
layout(location=3) in vec2 tex;
out vec3 P;
flat out vec3 N;
flat out vec4 paint;
out vec2 uv;
void main(){
    P=position; N=normal; paint=data; uv=tex;
    gl_Position=project(P);
}`

const lighting = `
float occlusion(vec3 p,int i){
    vec3 v=p-anchor[i];
    float z=-v.y;
    if (z<.1 || z>19.9 || any(greaterThan(abs(v.xz),vec2(2.48*z)))) return 1.;
    vec2 q=v.xz*.2/z+.5;
    return texture(shadows,vec4(q,float(i),1.0025-.050125/(z-.042)));
}
vec3 lamplight(vec3 p,vec3 n,vec3 view,float shine) {
    vec3 sum=vec3(0.);
    for(int i=0; i<7; i++){
        vec3 l=light[i]-p;
        float d2=dot(l,l);
        if(d2>340.)continue;
        vec3 dir=l*inversesqrt(d2+.0001);
        float cone = smoothstep(-.22, .88, dir.y);
        float atten = (1.-smoothstep(150.,340.,d2))*(.13+cone)*57./(d2+2.);
        float shade=1.;
        if(i<3) shade=.13+.87*occlusion(p+n*.025,i);
        float spec=pow(max(0.,dot(normalize(dir+view),n)),45.);
        sum+=sodium*atten*shade*(max(dot(dir,n),0.)+.022+spec*shine);
    }
    return sum;
}
vec3 spot(vec3 L,vec3 p,vec3 n,vec3 col,float power){
    vec3 q=L-p;
    return col*power*(.07+max(dot(n,normalize(q)),0.))/(dot(q,q)+3.);
}`

export const modelFragment = camera + lighting + `
in vec3 P;
flat in vec3 N;
flat in vec4 paint;
in vec2 uv;
out vec4 frag;
void main(){
    if(mirror<2. && P.y<mirror-.02) discard;
    vec3 n=gl_FrontFacing?N:-N;
    if(mirror<2.)n=-n;
    int m=int(paint.w+.1);
    if(m==7 && texture(fontTex,uv).a<.42)discard;
    float d=length(eye-P);
    if(m==1){
        frag=vec4(min(paint.rgb*1.48,1.)*(1.-.18*smoothstep(65.,200.,d)),1.);
        return;
    }
    vec3 V=(eye-P)/d;
    vec2 q=abs(n.y)>.7?P.xz:vec2(abs(n.x)>.65?P.z:P.x,P.y);
    vec3 albedo=paint.rgb*paint.rgb;
    float coarse=fbm(q*vec2(3.,.46));
    float rust=fbm(q*vec2(17.,2.1));
    float fine=noise2(q*222.);
    float decay=.5*coarse+.31*rust+.19*fine;
    albedo*=.23+1.24*decay;
    albedo=mix(albedo,vec3(dot(albedo,vec3(.28,.55,.17))),.06);
    float sheen=.32;
    if(m==5||m==6||m==0){
        float stain=smoothstep(.594,.75,decay);
        albedo=mix(albedo,vec3(.095,.033,.015),stain*.77);
        albedo*=.42+rust*.69;
        float pit=fbm(q*37.)*.55+.45*rust;
        albedo*=1.-smoothstep(.625,.76,pit)*.72;
        if(P.x<-.3 && P.z>-30.){
            float flank=abs(fract((P.y-.015)/2.617)-.5)*2.;
            albedo*=1.-.64*smoothstep(.71,1.,flank+.2*(coarse-.5));
        }
        if(m==6 && abs(n.y)<.3){
            float w=6.283185*4.*q.x;
            vec3 tangent=abs(n.x)>.65?vec3(0,0,1):vec3(1,0,0);
            n=normalize(n+cos(w)*.53*tangent);
            albedo*=.85+.15*sin(w);
        }
    }else if(m==3) sheen=.05;
    else if(m==4) {albedo*=.42;sheen=1.3;}
    else if(m==7) albedo*=.94;
    vec3 key=normalize(vec3(-.45,.76,-.63));
    float hemi=.48+.52*n.y;
    vec3 lux=vec3(.008,.015,.025)+hemi*vec3(.017,.046,.077);
    lux+=vec3(.057,.122,.21)*max(0.,dot(n,key));
    vec3 glint=vec3(.017,.042,.065)*pow(clamp(1.-dot(n,V),0.,1.),4.);
    if(P.x<7.){
        lux+=lamplight(P,n,V,sheen*3.)*.61;
        lux+=spot(vec3(-4.,5.,7.),P,n,ice,6.8);
        lux+=spot(vec3(-18.,14.,-28.),P,n,ice,54.);
        lux+=spot(vec3(-7.,12.,-54.),P,n,ice,76.);
        glint+=sodium*.024*square(rust)*smoothstep(.52,.74,coarse);
    }
    if(P.z < -45.){
        lux+=spot(vec3(32.,21.,-58.),P,n,ice,67.);
        lux+=spot(vec3(60.,20.,-52.),P,n,ice,55.);
        lux+=spot(vec3(75.,25.,-90.),P,n,sodium,164.);
        lux+=spot(vec3(18.,13.,-61.),P,n,sodium,32.);
        lux+=spot(vec3(41.,8.,-52.),P,n,sodium,22.);
        lux+=spot(vec3(68.,15.,-57.),P,n,sodium,36.);
        lux+=spot(vec3(9.,19.,-64.),P,n,ice,33.);
        lux+=spot(vec3(38.,28.,-89.),P,n,sodium,54.);
        if(P.z>-73. && P.x>18. && P.y<16.) {
            // Running lights rake across the ribbed cargo and steel plating.
            float dx=mod(P.x-38.33+6.17,12.34)-6.17;
            if(P.x<35.)dx=P.x-32.;
            float dy=P.y-7.54;
            float falloff=exp(-abs(dy)*.36-dx*dx/(1.15+.63*abs(dy)));
            vec3 lightTint=P.x>61.?ice:sodium;
            lux+=lightTint*falloff*1.92*smoothstep(-58.,-55.,P.z);
            float wash=smoothstep(-1.,1.3,P.y)*(1.-smoothstep(1.3,5.,P.y));
            glint+=ice*wash*pow(.23+rust,3.)*.024;
            albedo*=.46+.54*smoothstep(-1.2,1.74,P.y);
        }
    }
    vec3 wet=vec3(.0);
    if (P.z>-55.) {
        vec3 bump=texture(noiseTex,q*vec2(.126,.062)).xyz-.5;
        vec3 glossN=normalize(n+bump*.135);
        vec3 R=reflect(-V,glossN);
        for(int i=0;i<3;i++){
            vec3 L=light[i]-P;
            wet+=sodium*pow(max(0.,dot(R,normalize(L))),57.)*min(1.,9./(dot(L,L)+.01));
        }
        wet+=ice*.55*pow(max(0.,dot(R,key)),24.);
        wet+=vec3(.049,.091,.125)*max(0.,R.y)*pow(1.-max(0.,dot(n,V)),2.);
    }
    vec3 col=albedo*lux+(glint+wet)*sheen;
    col*=.27+.73*smoothstep(-.04,.79,abs(P.y));
    frag=vec4(haze(develop(col),P,d),1.);
}`


export const ripples = camera+`
in vec2 uv;
out vec4 frag;
void main(){
    // Each texel stores a signed slope and the brightness of the initial impact.
    vec2 field=uv*14.;
    vec2 cell=floor(field);
    vec3 seed=texture(noiseTex,(cell+.5)/512.).xyz;
    vec2 p=fract(field)-.5-(seed.xy-.5)*.38;
    float dist=length(p);
    float f=fract(time*(1.13+seed.y*.75)+seed.z*9.);
    float rad=.016+f*.36;
    float profile=(dist-rad)*102.;
    float ring=sin(profile)*exp(-.038*profile*profile)*(1.-f);
    vec2 slope=p/max(dist,.001)*ring;
    float impact=exp(-dist*dist*165.)*max(0.,1.-f*4.);
    frag=vec4(.5+.5*slope,impact,1.);
}`

export const surfaceVertex = camera+`
layout(location=0) in vec3 position;
out vec3 P;
out vec2 slope;
void swell(vec2 heading,float k,float speed,float a){
    float phi=dot(position.xz,heading)*k+time*speed;
    P.y+=sin(phi)*a;
    slope+=cos(phi)*a*k*heading;
}
void main(){
    P=position;
    slope=vec2(0.);
    if(P.y<-.5){
        swell(vec2(.8,.6),.84,1.56,.116);
        swell(vec2(-.47,.88),1.33,2.1,.065);
        swell(vec2(.97,-.24),2.04,2.68,.026);
        swell(vec2(-.31,-.95),3.52,3.2,.014);
        slope*=.19+.81*wind;
        P.y=position.y+(P.y-position.y)*(.19+.81*wind);
    }
    gl_Position=project(P);
}`

const surface = `
in vec3 P;
in vec2 slope;
out vec4 frag;
uniform sampler2D waves;
vec3 mirrorColor(vec2 offset, float level) {
    vec2 coord=.5+(gl_FragCoord.xy/resolution+offset-.5)/1.16;
    return textureLod(reflected, clamp(coord,.002,.998),level).rgb;
}
vec3 impacts(vec2 p,float d){
    vec3 a=texture(rippleTex,p*.205).xyz;
    vec3 b=texture(rippleTex,p.yx*.137+.3).yxz;
    return vec3((a.xy+b.xy-1.)*rain,(a.z+b.z)*rain)*(1.-smoothstep(7.,30.,d));
}
// Anisotropic lobe for highlights from small bright sources on rough surfaces.
float path(vec3 L,vec3 V,float width,float spread){
    vec2 a=normalize(L.xz), b=normalize(-V.xz);
    float e=dot(a-b,a-b)/(width*width);
    float v=normalize(L).y-V.y;
    float t=e+v*v/(spread*spread);
    return 1./square(1.+t);
}`
export const pavement = camera+lighting+surface+`
void main(){
    vec2 p=P.xz;
    float dist=length(eye-P);
    vec3 V=(eye-P)/dist;
    vec3 rings=impacts(p,dist);
    float stone=fbm(p*1.6), wear=fbm(p*11.);
    vec3 grit=texture(noiseTex,p*.37).rgb;
    float fleck=texture(noiseTex,p*.089).r;
    float rough=clamp(.46*stone+.22*wear+.15*fleck+.17*grit.b,0.,1.);
    float water=smoothstep(.47,.59,rough);
    float chip=smoothstep(.34,.59,.53*wear+.22*fleck+.25*grit.g);
    vec2 grooves=abs(fract((p+vec2(.2,.0))/vec2(4.,5.))-.5)*vec2(4.,5.);
    float joint=1.-smoothstep(.006,.02,min(grooves.x,grooves.y)+.012*(fleck-.5));
    float edge=1.-smoothstep(.005,.055,min(grooves.x,grooves.y));
    float track=abs(abs(p.x+4.2)-.91);
    float tire=(1.-smoothstep(.095,.23,track+.12*(grit.r-.5)))*noise2(vec2(p.x*64.,p.y*.17));
    float line=1.-smoothstep(.056,.072,abs(p.x+1.41));
    line=max(line,(1.-smoothstep(.054,.067,abs(p.x+7.06)))*.86);
    float dash=(1.-smoothstep(.046,.06,abs(p.x+4.22)))*(1.-step(1.57,mod(p.y+1.9,5.5)));
    float safety=step(-.89,p.x)*step(p.x,-.39)*step(.56,fract((p.y+p.x)*1.35));
    vec3 diffuse=vec3(.059,.069,.072)*(.24+.91*rough);
    diffuse=mix(diffuse,vec3(.89,.54,.114),chip*max(line,safety*.89));
    diffuse=mix(diffuse,vec3(.55,.56,.52),chip*dash*.85);
    diffuse*=1.-.54*tire;
    diffuse*=1.-.46*edge;
    vec2 warp=texture(noiseTex,p*.01).xy-.5;
    vec2 n=(grit.xy-.5)*.079+warp*.041+(texture(noiseTex,p*.05).xy-.5)*.065;
    n*=1.-.92*water;
    n+=rings.xy*(.029+.036*water);
    vec3 N=normalize(vec3(n.x,1.,n.y));
    vec3 lit=vec3(.028,.06,.096)+lamplight(P,N,V,0.)*.72;
    lit+=spot(vec3(-4.,5.,7.),P,N,ice,5.);
    vec3 lighting=develop(diffuse*lit);
    vec2 jitter=vec2(dot(n,right.xz),dot(n,forward.xz));
    float blur=mix(3.1,.45,water)+.025*dist;
    vec3 refl=mirrorColor(jitter*vec2(.32,.85),blur);
    float fresnel=pow(1.-clamp(dot(V,N),0.,1.),3.);
    float gloss=clamp(.105+.62*water+.71*fresnel-.12*edge,.04,.96);
    vec3 streak=vec3(0.);
    for(int i=0;i<5;i++){
        vec3 L=light[i]-P;
        float str=path(L,V,.052+.37*abs(n.x),.095+.18*(1.-water));
        streak+=vec3(1.,.49,.126)*str*(.74+2.21*grit.y)*min(1.,55./(dot(L,L)+1.));
    }
    streak+=ice*path(vec3(-9.,19.,-58.)-P,V,.045,.25)*(.36+grit.z);
    vec3 col=mix(lighting,refl,gloss)+streak*mix(.75,.43,water);
    col+=rings.z*(.23+lit*.33);
    col*=1.-.61*joint;
    col*=.75+.36*grit.y;
    col*=1.-.57*smoothstep(.53,.87,.31*fleck+.45*wear+.24*noise2(p*vec2(19.,.95)));
    col*=.52+.48*smoothstep(.09,.5,-p.x);
    col*=.54+.46*smoothstep(.02,.47,abs(p.x+8.));
    float toPost=length(p-vec2(-7.54,1.5));
    float toBollard=length(vec2(p.x+.67,mod(p.y+1.,12.)-6.));
    col*=.31+.69*smoothstep(.22,.78,min(toPost,toBollard));
    frag=vec4(haze(col,P,dist),1.);
}`

export const sea = camera+surface+`
vec2 wavelets(vec2 p){
    return texture(waves,p).rg*2.-1.;
}
void main(){
    vec2 p=P.xz;
    float d=length(eye-P);
    vec3 v=(eye-P)/d;
    vec3 rings=impacts(p,d);
    float t=driftTime*.041;
    vec2 drift=vec2(t,t*.39);
    vec2 cap=wavelets(p*.068+drift)
             +.54*wavelets(p.yx*vec2(.17,.135)-drift*.89).yx
             +.29*wavelets(p*.45+drift*1.42);
    vec2 tilt=slope+cap*.155*(.18+.82*wind)+rings.xy*.096;
    vec3 n=normalize(vec3(-tilt.x,1.,-tilt.y));
    float f=clamp(dot(n,v),0.,1.);
    vec2 warp=vec2(dot(tilt,right.xz),dot(tilt,forward.xz));
    vec2 offset=-warp*vec2(.123,.462);
    offset.y-=(P.y+1.15)/(max(d,1.)*lens.y);
    float blur=clamp(.2+.016*d,.3,2.1);
    vec3 refl=mirrorColor(offset,blur);
    vec3 water=vec3(.006,.044,.067)*(.92+tilt.x*1.4+P.y*.18);
    float crest=smoothstep(.18,.51,abs(tilt.x)+abs(tilt.y));
    float fresnel=.15+.76*pow(1.-f,2.94);
    vec3 col=water+refl*vec3(.79,.92,1.)*fresnel;
    vec3 V=normalize(v+vec3(tilt.x,.0,tilt.y)*.25);
    float glints=.08+smoothstep(-.06,.14,warp.y)*1.74;
    vec3 streaks = vec3(.95,.42,.087)*(
        path(light[1]-P,V,.066,.36)*.95+
        path(light[3]-P,V,.054,.27)*.72+
        path(vec3(22.5,12.65,-63.)-P,V,.027,.235)*.87+
        path(vec3(38.33,7.54,-54.87)-P,V,.024,.21)*.69+
        path(vec3(50.67,7.54,-54.87)-P,V,.025,.21)*.59);
    streaks+=vec3(.54,.81,1.)*(
        path(vec3(12.,18.,-97.)-P,V,.032,.19)*.76+
        path(vec3(32.,21.,-62.)-P,V,.024,.26)*.6+
        path(vec3(60.,20.,-54.)-P,V,.031,.24)*.85);
    if(eye.x>5. || forward.x>.61){
        for(int i=0;i<5;i++){
            vec3 L=vec3(157.,14.,57.75-float(i)*29.)-P;
            streaks+=vec3(.23,.57,.9)*path(L,V,.023,.15)*.57;
        }
    }
    col+=streaks*glints;
    col+=vec3(.9,.13,.06)*path(vec3(62.,13.4,-55.)-P,V,.021,.19)*glints*.55;
    float hullDistance=abs(p.y+55.+max(0.,31.-p.x)*.42);
    float dockEdge=exp(-max(p.x,0.)*1.8);
    float wake=exp(-hullDistance*1.9)*step(19.,p.x)*step(p.x,104.);
    float foam=(dockEdge+wake)*smoothstep(.1,.43,abs(cap.x)+crest);
    col+=vec3(.28,.4,.48)*(.13*crest+.38*foam+.24*rings.z);
    col*=.55+.45*smoothstep(.0,1.2,p.x);
    col*=1.-.44*smoothstep(45.,55.,-p.y)*smoothstep(15.,23.,p.x);
    vec3 farWater=haze(col,P,d*.74);
    frag=vec4(mix(farWater,vec3(.28,.415,.49)*sqrt(exposure),smoothstep(110.,291.,d)),1.);
}`


const billboards=`
out vec2 uv;
out vec3 intensity;
vec2 corner(){
    return vec2((gl_VertexID==0||gl_VertexID==2)?-1.:1., gl_VertexID<2?-1.:1.);
}
`
export const flareVertex=camera+billboards+`
layout(location=0) in vec3 center;
layout(location=1) in vec3 color;
layout(location=2) in vec3 size;
void main(){
    uv=corner();
    gl_Position=project(center);
    gl_Position.xy+=uv*size.x*.613/lens;
    float blink=mix(1.,.09+.91*smoothstep(.36,.81,cos(time*2.8+center.z*.65)),size.z);
    gl_Position.z-=.12*min(size.x*.23,2.)/max(gl_Position.w,.2);
    intensity=pow(color,vec3(1.66))*size.y*blink;
    if(size.z>.5)intensity*=1.76;
}`
export const flareFragment=camera+`
in vec2 uv;
in vec3 intensity;
out vec4 frag;
void main(){
    float r=length(uv);
    float glow=max(0.,.44*exp(-r*3.85)+1.2*exp(-r*19.)-.01);
    float streak=exp(-abs(uv.y)*145.-abs(uv.x)*5.4);
    frag=vec4(intensity*(glow+.35*streak),0.);
}`

export const rainVertex=camera+billboards+`
uniform bool spray;
float hash(uint k) {
    k ^= k >> 16;
    k *= 0x7feb352du;
    k ^= k >> 15;
    k *= 0x846ca68bu;
    k ^= k >> 16;
    return float(k)/4294967296.;
}
void main(){
    uv=corner();
    uint id=uint(gl_InstanceID)*7u;
    float a=hash(id+1u), b=hash(id+2u), c=hash(id+3u), r=hash(id+4u);
    float speed=(.78+.43*c);
    vec3 vel=vec3(2.25*wind,-13.*speed,-.77*wind);
    vec3 p;
    float alpha;
    float w;
    vec3 tail;
    if(!spray){
        // Repeat the drop field in world space as the camera moves.
        vec3 cell=vec3(39.,23.,39.);
        p=mod(vec3(a,b,r)*cell+vec3(driftTime*2.25,time*vel.y,-.77*driftTime)-eye+cell*.5,cell)-cell*.5+eye;
        w=.0028+c*c*.0063;
        tail=vel*mix(.008,.021,r);
        alpha=mix(.046,.227,c*c);
    }else{
        float life=fract(c+time*(2.+b));
        p=vec3(a*22.-12.,0.,r*23.-15.)+vec3(eye.x,0,eye.z);
        p.y=.012;
        if(p.x>=0.){
            float swell=.116*sin(dot(p.xz,vec2(.8,.6))*.84+time*1.56)
                       +.065*sin(dot(p.xz,vec2(-.47,.88))*1.33+time*2.1)
                       +.026*sin(dot(p.xz,vec2(.97,-.24))*2.04+time*2.68);
            p.y=-1.13+swell*(.19+.81*wind);
        }
        p.y+=life*(1.-life)*(.04+.26*b);
        w=.005+.014*b;
        tail=vec3(.013*(a-.5),.035*(1.-life),.0);
        alpha=.42*(1.-life);
    }
    float d=length(p-eye);
    float pixel=2.*lens.y*d/resolution.y;
    float thickness=max(.7*pixel,w);
    alpha*=min(1.,w*1.8/thickness)*smoothstep(.52,2.15,d)*(1.-smoothstep(12.,23.,d));
    vec3 col=vec3(.63,.8,1.)*.76;
    for(int i=0;i<3;i++){
        vec3 q=light[i]-p;
        col+=vec3(1.,.57,.27)*48./(dot(q,q)+2.);
    }
    intensity=alpha*col;
    gl_Position=project(p+uv.x*right*thickness+tail*uv.y);
}`
export const rainFragment=camera+`
in vec2 uv;
in vec3 intensity;
out vec4 frag;
void main(){
    frag=vec4(intensity*(1.-abs(uv.x))*(1.-uv.y*uv.y),0.);
}`

export const filter=camera+`
in vec2 uv;
out vec4 frag;
uniform vec2 stepSize;
uniform bool extract;
void main(){
    vec3 c=texture(source,uv).rgb*.227;
    c+=.3162*(texture(source,uv+1.3846*stepSize).rgb+texture(source,uv-1.3846*stepSize).rgb);
    c+=.0703*(texture(source,uv+3.23077*stepSize).rgb+texture(source,uv-3.23077*stepSize).rgb);
    if(extract)c*=smoothstep(.42,.93,max(c.r,max(c.g,c.b)));
    frag=vec4(c,1.);
}`

export const finish=camera+`
in vec2 uv;
out vec4 frag;
uniform sampler2D depthTex;
float depth(vec2 p){return .11999/(1.00033-(texture(depthTex,p).x*2.-1.));}
vec3 point(vec2 p){return vec3((p*2.-1.)*lens,1.)*depth(p);}
float contactShadow(vec3 pos, vec2 px){
    // Reconstruct the local surface plane from the closer depth differences.
    vec3 a=point(uv+vec2(px.x,0))-pos, b=pos-point(uv-vec2(px.x,0));
    vec3 c=point(uv+vec2(0,px.y))-pos, d=pos-point(uv-vec2(0,px.y));
    vec3 n=normalize(cross(abs(c.z)<abs(d.z)?c:d,abs(a.z)<abs(b.z)?a:b));
    float angle=6.283*texture(noiseTex,gl_FragCoord.xy/512.).g;
    vec2 stepDir=vec2(cos(angle),sin(angle));
    float radius=min(1.2,pos.z*.053);
    float sum=0.;
    for(int i=0;i<10;i++){
        vec2 k=stepDir*((float(i)+1.)*.047*radius)/(lens*pos.z);
        vec3 delta=point(uv+k)-pos;
        float l=length(delta)+.0001;
        sum+=max(0.,dot(delta,n)/l-.096)*(1.-smoothstep(.04,radius,l));
        stepDir=mat2(-.7374,.6755,-.6755,-.7374)*stepDir;
    }
    return 1.-min(.62,sum*.193);
}
float shaft(vec3 sourcePosition,vec3 ray,float limit,float spread){
    vec3 delta=sourcePosition-eye;
    float t=dot(delta,ray);
    vec3 offset=ray*t-delta;
    float h=-offset.y;
    float radius=.36+max(h,0.)*spread;
    float visibility=smoothstep(-radius,radius,limit-t)*smoothstep(.0,2.,t);
    return visibility*exp(-dot(offset.xz,offset.xz)/(radius*radius)*1.45)
           *smoothstep(-.065,.42,h)*exp(-.32*h);
}
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
    vec2 px=1./resolution;
    vec3 c=texture(source,uv).rgb;
    float a=luma(texture(source,uv+px*vec2(-.7,.7)).rgb);
    float b=luma(texture(source,uv+px*vec2(.7,.7)).rgb);
    float d=luma(texture(source,uv+px*vec2(-.7,-.7)).rgb);
    float e=luma(texture(source,uv+px*vec2(.7,-.7)).rgb);
    vec2 dir=vec2(d+e-a-b,a+d-b-e);
    float contrast=max(max(a,b),max(d,e))-min(min(a,b),min(d,e));
    dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.06),-3.,3.)*px;
    vec3 edge=.5*(texture(source,uv+dir*.26).rgb+texture(source,uv-dir*.26).rgb);
    c=mix(c,edge,.76*smoothstep(.04,.26,contrast));
    vec3 halo=texture(bloom,uv).rgb;
    vec3 pos=point(uv);
    vec3 ray=normalize(pos.x*right+pos.y*up+pos.z*forward);
    if(pos.z<145.)c*=contactShadow(pos,px);
    float limit=length(pos);
    float pool=0.;
    for(int i=0;i<6;i++) pool+=shaft(light[i],ray,limit,.64);
    vec3 rays=vec3(1.,.575,.23)*pool*.155;
    rays+=vec3(1.,.58,.22)*.117*(
        shaft(vec3(38.33,7.54,-54.87),ray,limit,.67)+shaft(vec3(50.67,7.54,-54.87),ray,limit,.62));
    rays+=vec3(.43,.74,1.)*.177*(
        shaft(vec3(-9.,19.,-58.),ray,limit,.91)+shaft(vec3(-22.,15.3,-28.),ray,limit,1.)+
        shaft(vec3(12.,18.,-97.),ray,limit,1.2)+shaft(vec3(34.,21.,-90.),ray,limit,1.1));
    c+=rays*(.66+rain*.34);
    c+=halo*.55;
    c=clamp((c-.195)*1.17+.191,.0,1.);
    c*=vec3(.971,1.026,1.028);
    vec2 q=uv*2.-1.;
    c*=1.-.235*pow(dot(q,q)*.64,1.48);
    float grain=texture(noiseTex,(gl_FragCoord.xy+floor(time*19.)*37.)/512.).b;
    frag=vec4(c+(grain-.5)*.025,1.);
}`
