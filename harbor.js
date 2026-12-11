import {add, mul, sub, randomSequence} from './geometry.js'

const black = '#21282d', steel='#45545b', orange='#eaa230', zinc='#88979b'
const lamps = [
  [-7.54, 1.5, 7.65, 2.55], [-.46,-11, 7.9, -2.26],
  [-7.6,-23, 8.1, 2.4], [-.46,-39, 8.5,-2.5],
  [-7.6,-55,8.1,2.4], [-.46,-72,8.5,-2.5], [-7.6,-89,8.1,2.4]
]
export const anchors = lamps.map(([x,z,h,arm])=>[x+arm,h-1.15,z])
const amber='#ffae53', white='#c3edff'
function sag(g,a,b,drop,r,c=black,count=16) {
  let start=a
  for(let i=1;i<=count;i++){
    const t=i/count
    const end=add(add(a,mul(sub(b,a),t)),[0,-4*t*(1-t)*drop,0])
    g.beam(start,end,r,c)
    start=end
  }
}
function poles(g) {
  lamps.forEach(([x,z,h,arm],i)=>{
    const d=Math.sign(arm)
    g.box([x,.115,z],[.55,.23,.56], '#767877',2)
    for(let s of [-1,1]) for(let t of [-1,1]) g.rod([x+s*.2,.23,z+t*.2],[x+s*.2,.285,z+t*.2],.029,zinc,0,6)
    g.rod([x,.2,z],[x,1.4,z],.158,black,0,12)
    for(let k=0;k<3;k++) g.rod([x,.42+k*.31,z],[x,.58+k*.31,z],.16,orange,5,12)
    g.rod([x,1.4,z],[x,h+.2,z],.102,steel,0,12)
    g.rod([x-.12*d,h,z],[x+arm+.14*d,h,z],.086,steel)
    g.rod([x,h-1.4,z],[x+arm*.67,h,z],.047,steel)
    for(let y of [1.4,3,h-1.4,h,h+.18]) g.rod([x,y-.05,z],[x,y+.05,z],.122,zinc)
    g.box([x,h+.235,z],[.22,.065,.22],black)
    g.box([x+.115*d,1.89,z],[.18,.57,.31],steel)
    g.box([x+.115*d,1.93,z+.157],[.12,.065,.01],orange,5)
    sag(g,[x,h+.16,z],[x+arm,h+.11,z],.19,.025)
    if(i>=2) sag(g,[x,h-.32,z], [x,lamps[i-2][2]-.32,lamps[i-2][1]],1.65,.028,black,20)
  })
}

export function pendants(g,time,wind) {
  return lamps.map(([x,z,h,arm],i)=>{
    const pivot=[x+arm,h-.05,z], t=time*1.48+i*3.3
    const a=(Math.sin(t*1.36)*.157+Math.cos(t*.78)*.07+.052)*wind
    const b=Math.cos(.98*t)*.085*wind
    const axis=[a,-Math.sqrt(1-a*a-b*b),b]
    const at=v=>add(pivot,mul(axis,v))
    g.rod(pivot,at(.77),.026,black,0,6)
    g.rod(at(.72),at(.85),.095,steel)
    g.rod(at(.82),at(.93),.195,black)
    g.rod(at(.91),at(.99),.285,steel,0,12)
    g.rod(at(.985),at(1.046),.365,black,0,16)
    g.rod(at(1.04),at(1.13),.302,'#ffdd91',1,16)
    g.rod(at(1.126),at(1.16),.24,'#fff7bc',1,16)
    g.glow(at(1.21),amber,6.5,i<3?1.16:.88)
    g.glow(at(1.26),'#ff9343',11.7,.2)
    g.glow(at(1.21),'#ffdea3',1.8,1.2)
    return at(1.14)
  })
}

function bollard(g,x,z) {
  g.box([x,.052,z],[.72,.105,.88],black)
  for(const s of [-1,1]) for(const t of [-1,1]) g.rod([x+s*.28,.1,z+t*.362],[x+s*.28,.166,z+t*.362],.039,zinc,0,6)
  g.rod([x,.1,z],[x,.17,z],.317,orange,5,14)
  g.rod([x,.17,z],[x,.62,z],.208,'#cc791b',5,16)
  g.rod([x,.56,z],[x,.645,z],.278,orange,5,16)
  g.rod([x,.643,z],[x,.684,z],.255,'#dd9025',5,16)
  g.rod([x,.505,z-.32],[x,.505,z+.32],.087,orange,5,10)
}

function quay(g) {
  // Segmented concrete coping, rubber fenders and painted steel edge protection.
  for(let j=0; j<44; j++){
    const z=20-j*3
    g.box([-.14,-1.04,z],[.315,2.05,2.99],'#787775',2)
    g.box([-.126,.058,z],[.264,.134,2.99],black)
    for(let k=-2;k<=2;k++) g.box([-.125,.059,z+.6*k],[.27,.14,.307],'#e39224',5)
    if(j%2===0){
      g.box([.13,-.71,z],[.32,1.2,.61],black,3)
      g.box([.31,-.69,z],[.095,.94,.72],'#191d21',3)
    }
    if (j%4===1) bollard(g,-.67,z)
  }
  // Thick hawser wound around the closest bollard with a slack length along the quay.
  const rope='#90816b'
  let prev
  for(let j=0;j<=96;j++) {
    const a=j*.226, r=.25+.27*(j/96)**6
    let p=[-.67+Math.cos(a)*r,.43-.29*j/96+Math.sin(a)*.018,5+Math.sin(a)*r]
    if (prev) g.rod(prev,p,.046,rope,0,6)
    prev=p
  }
  for(let i=1;i<=64;i++){
    const t=i/64,p=[-1.15-.63*Math.sin(t*8)-.14*Math.sin(t*19),.048+.09*Math.exp(-16*t),5.2+5.1*t]
    g.rod(prev,p,.045,rope,0,6);prev=p
  }
  for(let z of [8,-3,-27,-51]) {
    for(let k of [-1,1]){
      let prev=[-.38,0,z+k*.27]
      for(let i=0;i<=10;i++){
        const p=[-.03-.35*Math.cos(i*.31416),.38+.35*Math.sin(i*.31416),z+k*.27]
        g.rod(prev,p,.036,orange,5)
        prev=p
      }
      g.rod(prev,[.32,-1.9,z+k*.27],.036,orange,5)
    }
    for(let j=0;j<6;j++)g.rod([.32,.26-j*.29,z-.27],[.32,.26-j*.29,z+.27],.028,zinc)
  }
  for(let j=-1;j<18;j++) {
    const z=7-6*j
    g.box([-6.53,.003,z],[.48,.016,.85],black,3)
    for(let k=-5;k<=5;k++)g.box([-6.53,.016,z+k*.075],[.47,.018,.027],steel)
  }
}

function floodTower(g,x,z,h,lit=true) {
  g.rod([x,0,z],[x,h,z],.24,steel)
  g.box([x,h,z],[4.55,.22,1.14],steel)
  for(let s of [-1,1])g.beam([x,h-1.9,z],[x+s*1.96,h,z],.1,zinc)
  for(let j=-2;j<=2;j++) {
    const px=x+j*.84
    g.box([px,h+.46,z],[.75,.88,.68],black)
    if(lit){
      g.box([px,h+.46,z+.38],[.66,.76,.12],white,1)
      g.glow([px,h+.46,z+.62],white,5.25,.33)
    }
  }
  if(lit)g.glow([x,h+.5,z+.9],'#87d1ff',26,.43)
  g.glow([x,h+1.1,z],'#ff3622',1.9,1,true)
}

export function buildHarbor(g) {
  quay(g)
  poles(g)
  const rnd=randomSequence(789)
  // Concrete seawalls and distant terminal.
  g.box([77,-2.08,-108],[204,4.1,62],'#66696b',2)
  g.box([-54,-2.08,-131],[150,4.1,48],'#505862',2)
  for(let i=0;i<92;i++) {
    const x=-100+3*i, z=x<-19?-106.8:-76.84
    g.box([x,-.46,z],[.86,.98,.45],black,3)
    if(i%2===1){
      const c=i%6===1?amber:white
      g.box([x,.49,z],[.26,.16,.32],c,1)
      g.glow([x,.5,z+.24],c,2.9,.75)
    }
  }
  for(const [x,z,h] of [[-22,-28,15.3],[-9,-58,19],[3,-103,11],[12,-97,18],[34,-90,21],[88,-107,19],[119,-89,19],[-48,-94,20]]) floodTower(g,x,z,h)
  const colors=['#8e3423','#225465','#32586c','#823f2e','#b3aba0','#99712f','#274456']
  for(let i=0;i<58;i++) {
    const x=-50+i*3.1, z=(x<-21?-115:-93)-rnd()*7
    for(let j=0;j<1+rnd()*3;j++) g.box([x,1.3+j*2.61,z],[3,2.6,9],colors[Math.floor(rnd()*7)],6)
  }
  // The shoreline is layered so silhouettes fade into the low cloud.
  for(let i=0;i<155;i++){
    const x=rnd()*510-180, z=-146-rnd()*96, w=5+rnd()*18, d=9+rnd()*16
    const h=4+Math.pow(rnd(),2)*46
    g.box([x,h*.5-1.3,z],[w,h,d],rnd()<.5?'#202d39':'#303943',0)
    if(rnd()<.5) {
      g.box([x,h-1.25,z],[.48,9,.48],black)
      g.glow([x,h+3.4,z],'#ff3922',2.3,1,true)
    }
    for(let j=0;j<10;j++){
      const px=x+w*(rnd()-.5)*.83,y=h*(rnd()*.8+.1)-1
      g.box([px,y,z+d/2+.03],[.44+rnd()*.64,.54,.07],rnd()>.5?'#ffc585':'#95d4ff',1)
    }
  }
  // Low breakwater and tank farm seen from the far end of the basin.
  g.box([173,-1.9,-5],[38,4,147],'#313844',2)
  for(let i=0;i<20;i++) {
    const z=65-i*7.25
    if(i%4===1) floodTower(g,157,z,10+rnd()*7)
    const color=i%3===0?amber:white
    g.box([154,.42,z],[.4,.52,.38],color,1)
    g.glow([153.7,.67,z],color,4.4,.84)
    if(i%2===0) {
      const h=7+rnd()*8
      g.rod([168,.1,z],[168,h,z],6.2,steel,0,16)
      g.rod([168,h,z],[168,h+.5,z],6.3,zinc,0,16)
      g.rod([164,h,z],[164,h+3,z],.17,black)
      g.glow([164,h+3.1,z],'#ff3521',3,1,true)
    }
    const height=8+rnd()*29
    g.box([199,height*.5-2,z],[14,height,7.6],'#2a323d')
    if(i%5===0){
      g.rod([177,0,z],[177,33,z],.84,steel)
      g.rod([177,31,z],[177,32.8,z],.86,'#813222',5)
      g.glow([177,33.3,z],'#ff291c',3.9,1,true)
    }
  }

  for(let j=0;j<10;j++){
    const x=1.7+j*5, z=-133-rnd()*6,h=13+rnd()*17
    g.rod([x,0,z],[x,h,z],.87,steel)
    g.rod([x,h-2,z],[x,h-.5,z],.89,'#bf482f',5)
    g.glow([x,h+.3,z],'#ff3322',2.9,1,j%3===0)
  }
}
