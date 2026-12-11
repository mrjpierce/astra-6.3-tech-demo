/* Small, right-handed, Y-up mesh builder. All dimensions are in metres.
   Static objects share a batch. Only the suspended fixtures are rebuilt at runtime. */
export const add = (a,b) => a.map((x,i) => x + b[i])
export const sub = (a,b) => a.map((x,i) => x - b[i])
export const mul = (a,b) => a.map(x => x * b)
export const cross = ([x,y,z],[a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a]
const unit = a => mul(a,1/(Math.hypot(...a)||1))
export function randomSequence(seed) {
  return () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296
}

const palette = new Map()
function rgb(color) {
  if (!palette.has(color)) {
    const n = parseInt(color.slice(1), 16)
    palette.set(color, [(n>>16)/255, ((n>>8)&255)/255, (n&255)/255])
  }
  return palette.get(color)
}

const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-. /+'
export function glyphTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')
  ctx.font = '900 96px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'
  for (let i=0; i<chars.length; i++) {
    ctx.save()
    ctx.translate((i%12)*84+42, Math.floor(i/12)*128+98)
    ctx.scale(68/ctx.measureText(chars[i]).width,1.03)
    ctx.fillText(chars[i],0,0)
    ctx.restore()
  }
  return c
}

export class Geometry {
  constructor(capacity=8192) {
    this.data = new Float32Array(capacity*12)
    this.count = 0
    this.glows = []
  }
  clear() {this.count=0; this.glows.length=0}
  vertex(p,n,c,m,u=0,v=0) {
    const i = this.count++*12
    if (i === this.data.length) {
      const buf = new Float32Array(i*2)
      buf.set(this.data)
      this.data = buf
    }
    const arr=this.data
    arr[i]=p[0]; arr[i+1]=p[1]; arr[i+2]=p[2]
    arr[i+3]=n[0]; arr[i+4]=n[1]; arr[i+5]=n[2]
    arr[i+6]=c[0]; arr[i+7]=c[1]; arr[i+8]=c[2]
    arr[i+9]=m; arr[i+10]=u; arr[i+11]=v
  }
  tri(a,b,c,color,m=0) {
    const n = unit(cross(sub(b,a),sub(c,a))), col=rgb(color)
    this.vertex(a,n,col,m); this.vertex(b,n,col,m); this.vertex(c,n,col,m)
  }
  quad(a,b,c,d,color,m=0) {
    const n = unit(cross(sub(b,a),sub(c,a))), col=rgb(color)
    this.vertex(a,n,col,m); this.vertex(b,n,col,m); this.vertex(c,n,col,m)
    this.vertex(a,n,col,m); this.vertex(c,n,col,m); this.vertex(d,n,col,m)
  }
  cuboid(p,x,y,z,col,m) {
    const corner = (i,j,k) => [0,1,2].map(l => p[l]+(x[l]*i+y[l]*j+z[l]*k)*.5)
    const a=corner(-1,-1,1), b=corner(1,-1,1), c=corner(1,1,1), d=corner(-1,1,1)
    const e=corner(-1,-1,-1), f=corner(1,-1,-1), h=corner(1,1,-1), k=corner(-1,1,-1)
    this.quad(a,b,c,d,col,m); this.quad(f,e,k,h,col,m)
    this.quad(b,f,h,c,col,m); this.quad(e,a,d,k,col,m)
    this.quad(d,c,h,k,col,m); this.quad(e,f,b,a,col,m)
  }
  box(p,[w,h,d],color,m=0,yaw=0) {
    const a=Math.cos(yaw), b=Math.sin(yaw)
    this.cuboid(p,[w*a,0,-w*b],[0,h,0],[d*b,0,d*a],color,m)
  }
  beam(a,b,w,color,m=0,d=w) {
    const y=sub(b,a), x=unit(cross(y,Math.abs(y[1])>.99*Math.hypot(...y)?[0,0,1]:[0,1,0]))
    this.cuboid(mul(add(a,b),.5),mul(x,w),y,mul(unit(cross(x,y)),d),color,m)
  }
  rod(a,b,r,color,m=0,sides=8) {
    const y=unit(sub(b,a)), x=unit(cross(y,Math.abs(y[1])>.99?[0,0,1]:[0,1,0])),z=cross(x,y)
    const radial = i => add(mul(x,r*Math.cos(i*2*Math.PI/sides)),mul(z,r*Math.sin(i*2*Math.PI/sides)))
    let v=radial(0)
    for(let i=1;i<=sides;i++) {
      const w=radial(i), av=add(a,v), aw=add(a,w), bv=add(b,v), bw=add(b,w)
      this.quad(av,bv,bw,aw,color,m)
      this.tri(a,av,aw,color,m)
      this.tri(b,bw,bv,color,m)
      v=w
    }
  }
  glow(p,c,size,intensity=1,blink=false) {
    this.glows.push(...p,...rgb(c),size,intensity,blink?1:0)
  }
  text(p,s,width,height,color,yaw=0) {
    const x=[Math.cos(yaw),0,-Math.sin(yaw)], n=[Math.sin(yaw),0,Math.cos(yaw)], col=rgb(color)
    const w=width/s.length
    for(let i=0;i<s.length;i++) {
      const k=chars.indexOf(s[i].toUpperCase())
      if (k<0 || s[i]===' ') continue
      const point = (a,b) => add(add(p,mul(x,w*(i+.5-s.length/2+a))),[0,height*b,0])
      const u=k%12*84, v=Math.floor(k/12)*128
      const put=(a,b) => this.vertex(point(a*.49,b*.575),n,col,7,(u+42+40*a)/1024,(v+64-42*b)/512)
      put(-1,-1);put(1,-1);put(1,1);put(-1,-1);put(1,1);put(-1,1)
    }
  }
}
