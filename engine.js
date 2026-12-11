import {Geometry, randomSequence, glyphTexture} from './geometry.js'
import {buildContainers} from './containers.js'
import {buildCranes} from './cranes.js'
import {buildShip} from './ship.js'
import {anchors, buildHarbor, pendants} from './harbor.js'
import * as shader from './shaders.js'

function program(gl,vs,fs){
  const p=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type)
    gl.shaderSource(s,code)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p,s)
    gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const locations={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name.replace('[0]','')
    locations[name]=gl.getUniformLocation(p,name)
  }
  return function use(uniforms){
    gl.useProgram(p)
    for(const name in locations){
      const value=uniforms[name]
      if(value===undefined)continue
      const loc=locations[name]
      if(typeof value==='number') gl.uniform1f(loc,value)
      else if(value.length===2)gl.uniform2fv(loc,value)
      else if(value.length%3===0)gl.uniform3fv(loc,value)
      else gl.uniform1i(loc,value.unit)
    }
    return locations
  }
}

function buffer(gl,layout,initial,instances=false){
  const vao=gl.createVertexArray(), b=gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,b)
  const stride=layout.reduce((a,b)=>a+b)*4
  let offset=0,count=0
  layout.forEach((size,i)=>{
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride,offset)
    if(instances)gl.vertexAttribDivisor(i,1)
    offset+=size*4
  })
  function set(data,mode=gl.DYNAMIC_DRAW){
    gl.bindBuffer(gl.ARRAY_BUFFER,b)
    gl.bufferData(gl.ARRAY_BUFFER,data,mode)
    count=data.byteLength/stride
  }
  if(initial)set(initial,gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  return {set, draw(){
    gl.bindVertexArray(vao)
    if(instances)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
    else gl.drawArrays(gl.TRIANGLES,0,count)
    gl.bindVertexArray(null)
  }}
}

function surfaceMesh(gl,water){
  const a=[]
  if(water){
    // Preserve a fine grid beside the quay, then expand it into the horizon fog.
    const x=i=>.0036*i*i-.12+.054*Math.max(0,i-173)**2
    const z=i=>i<0?24-.35*i+.17*i*i:24-.35*i-.002*i*i-.081*Math.max(0,i-110)**2
    for(let i=0;i<240;i++)for(let j=-50;j<178;j++){
      const l=x(i),r=x(i+1),t=z(j),b=z(j+1)
      a.push(l,-1.15,t,r,-1.15,t,r,-1.15,b, l,-1.15,t,r,-1.15,b,l,-1.15,b)
    }
  }else a.push(-140,0,65, 0,0,65, 0,0,-110, -140,0,65, 0,0,-110, -140,0,-110)
  return buffer(gl,[3],new Float32Array(a))
}

function target(gl,depth,mips=false,sampleDepth=false){
  const fb=gl.createFramebuffer(), texture=gl.createTexture()
  const depthBuffer=depth&&!sampleDepth?gl.createRenderbuffer():null
  const depthTex=sampleDepth?gl.createTexture():null
  const self={texture, depthTex, resize(w,h){
    w=Math.max(1,Math.round(w)); h=Math.max(1,Math.round(h))
    if(self.w===w && self.h===h)return
    self.w=w; self.h=h
    self.bind()
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE)
    if(mips)gl.generateMipmap(gl.TEXTURE_2D)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
    if(sampleDepth){
      gl.bindTexture(gl.TEXTURE_2D,depthTex)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthTex,0)
    }else if(depth){
      gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer)
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Could not allocate a frame buffer')
    gl.bindTexture(gl.TEXTURE_2D,null)
  },bind(){
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.viewport(0,0,self.w,self.h)
  }}
  return self
}

function textures(gl){
  const rand=randomSequence(4489), pixels=new Uint8Array(512*512*4)
  const create=data=>{
    const tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    if(data instanceof Uint8Array)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,data)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }
  for(let i=0;i<pixels.length;i++)pixels[i]=rand()*256
  const noiseTex=create(pixels)
  // Synthesize periodic directional wave slopes. The shader advects several
  // differently oriented copies at different speeds above the larger swells.
  const wave=new Float32Array(512*512*2), sin=new Float32Array(512)
  for(let i=0;i<512;i++) sin[i]=Math.sin(i*Math.PI/256)
  for(let i=0;i<55;i++){
    const angle=rand()*Math.PI, k=6+rand()**2*54
    const x=Math.round(Math.cos(angle)*k),y=Math.round(Math.sin(angle)*k), phase=rand()*512|0
    const a=3.8/Math.sqrt(k)/k
    for(let j=0;j<512;j++){
      for(let l=0;l<512;l++){
        const t=sin[(j*y+l*x+phase)&511]*a
        const pos=2*(512*j+l)
        wave[pos]+=t*x; wave[pos+1]+=t*y
      }
    }
  }
  for(let i=0;i<wave.length;i++)pixels[4*(i>>1)+(i&1)]=Math.max(0,Math.min(255,128+wave[i]*16))
  return {noiseTex,waves:create(pixels),fontTex:create(glyphTexture())}
}

function bakeShadows(gl,mesh){
  const draw=program(gl,shader.shadowVertex,shader.shadowFragment)
  const tex=gl.createTexture(),type=gl.TEXTURE_2D_ARRAY
  gl.bindTexture(type,tex)
  gl.texStorage3D(type,1,gl.DEPTH_COMPONENT24,1024,1024,3)
  gl.texParameteri(type,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(type,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  gl.texParameteri(type,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(type,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  const fb=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  gl.viewport(0,0,1024,1024)
  gl.enable(gl.DEPTH_TEST)
  for(let i=0;i<3;i++){
    gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,tex,0,i)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    draw({origin:anchors[i]})
    mesh.draw()
  }
  gl.deleteFramebuffer(fb)
  return tex
}

export function createEngine(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
  if(!gl)throw Error('WebGL 2 is unavailable. Enable hardware acceleration or try another browser.')
  const g=new Geometry(320000)
  buildHarbor(g)
  buildCranes(g)
  buildShip(g)
  buildContainers(g)
  const mesh=buffer(gl,[3,3,4,2],g.data.subarray(0,g.count*12))
  const glow=buffer(gl,[3,3,3],new Float32Array(g.glows),true)
  const moving=new Geometry(), rig=buffer(gl,[3,3,4,2]), bulbs=buffer(gl,[3,3,3],null,true)
  const sea=surfaceMesh(gl,true), ground=surfaceMesh(gl,false)
  const materials=textures(gl), shadows=bakeShadows(gl,mesh)
  const scene=target(gl,true,false,true), dockReflect=target(gl,true,true), seaReflect=target(gl,true,true)
  const drops=target(gl,false), blurA=target(gl,false), blurB=target(gl,false)
  drops.resize(512,512)
  const pass={}
  for(const name of ['sky','ripples','filter','finish'])pass[name]=program(gl,shader.full,shader[name])
  for(const name of ['sea','pavement'])pass[name]=program(gl,shader.surfaceVertex,shader[name])
  for(const name of ['model','rain','flare'])pass[name]=program(gl,shader[name+'Vertex'],shader[name+'Fragment'])
  const u={anchor:anchors.slice(0,3).flat()}
  const bind=(name,unit,tex,type=gl.TEXTURE_2D)=>{
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(type,tex)
    u[name]={unit}
  }
  const triangle=()=>gl.drawArrays(gl.TRIANGLES,0,3)
  function setView(view,mirror){
    const {yaw,pitch,fov,position}=view, [x,y,z]=position
    const dir=mirror<2?-1:1
    const cs=Math.cos(yaw),sn=Math.sin(yaw),h=Math.sin(pitch),d=Math.cos(pitch)
    // Extra coverage leaves room for wave distortion at the viewport edges.
    const tan=Math.tan(fov*.5)*(mirror<2?1.16:1)
    u.mirror=mirror
    u.eye=[x,dir===1?y:2*mirror-y,z]
    u.right=[cs,0,sn]
    u.forward=[sn*d,h*dir,-cs*d]
    u.up=[-sn*h,d*dir,cs*h]
    u.lens=[tan*canvas.width/canvas.height,tan]
  }

  function renderWorld(view,fb,mirror){
    fb.bind()
    setView(view,mirror)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    pass.sky(u)
    triangle()
    gl.enable(gl.DEPTH_TEST)
    pass.model(u)
    mesh.draw()
    rig.draw()
    if(mirror>2){
      bind('reflected',5,dockReflect.texture)
      pass.pavement(u)
      ground.draw()
      bind('reflected',5,seaReflect.texture)
      pass.sea(u)
      sea.draw()
    }
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE)
    gl.depthMask(false)
    pass.flare(u)
    glow.draw()
    bulbs.draw()
    if(mirror>2 && u.rain>.001) {
      const loc=pass.rain(u)
      gl.uniform1i(loc.spray,0)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(24400*u.rain))
      gl.uniform1i(loc.spray,1)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(6000*u.rain))
    }
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    if(mirror<2){
      gl.bindTexture(gl.TEXTURE_2D,fb.texture)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
  }

  function render(view,time,driftTime,options){
    const w=canvas.width,h=canvas.height
    gl.activeTexture(gl.TEXTURE0+7)
    scene.resize(w,h)
    dockReflect.resize(w*.61,h*.61)
    seaReflect.resize(w*.65,h*.65)
    blurA.resize(w/4,h/4)
    blurB.resize(w/4,h/4)
    bind('noiseTex',0,materials.noiseTex)
    bind('waves',1,materials.waves)
    bind('fontTex',2,materials.fontTex)
    bind('shadows',3,shadows,gl.TEXTURE_2D_ARRAY)
    u.resolution=[w,h]
    u.time=time
    u.driftTime=driftTime
    u.rain=options.rain
    u.wind=options.wind
    u.exposure=options.exposure
    moving.clear()
    u.light=pendants(moving,time,options.wind).flat()
    rig.set(moving.data.subarray(0,moving.count*12))
    bulbs.set(new Float32Array(moving.glows))
    gl.disable(gl.DEPTH_TEST)
    drops.bind()
    pass.ripples(u)
    triangle()
    bind('rippleTex',4,drops.texture)
    gl.activeTexture(gl.TEXTURE0+7)
    renderWorld(view,dockReflect,0)
    renderWorld(view,seaReflect,-1.15)
    renderWorld(view,scene,10)
    for(let i=0;i<4;i++){
      const input=i===0?scene:i%2?blurA:blurB, output=i%2?blurB:blurA
      output.bind()
      bind('source',6,input.texture)
      u.stepSize=i%2?[0,(i<2?1:2)/input.h]:[(i<2?1:2)/input.w,0]
      const loc=pass.filter(u)
      gl.uniform1i(loc.extract,i===0)
      triangle()
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,w,h)
    bind('source',6,scene.texture)
    bind('bloom',7,blurB.texture)
    bind('depthTex',8,scene.depthTex)
    pass.finish(u)
    triangle()
  }
  return {render}
}
