import {createEngine} from './engine.js'
import {HarborAudio} from './audio.js'

const byId = id => document.getElementById(id)
const canvas=byId('scene'), panel=byId('settings'), status=byId('status')
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const cameras=[
  {name:'North Quay',position:[-3.52,2.47,12.6],yaw:.183,pitch:.017,fov:.955},
  {name:'Waterline',position:[2.6,.66,-6],yaw:.283,pitch:.11,fov:.977},
  {name:'Cargo Lane',position:[-5.16,1.43,-2.83],yaw:-.064,pitch:.107,fov:1.052},
  {name:'Outer Berth',position:[18,5.7,-14],yaw:.55,pitch:.105,fov:.883}
]
const soundscape=new HarborAudio()
const options={rain:1,wind:1,exposure:1}
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let audioOn=false, paused=motion.matches, dirty=true
let index=0, pan=0, tilt=0, zoom=1, lastPan=0, lastTilt=0, lastZoom=1
let quality=1.18, engine
let statusTimeout
function announce(text,permanent=false){
  clearTimeout(statusTimeout)
  status.textContent=text
  status.style.opacity=1
  if(!permanent)statusTimeout=setTimeout(()=>status.style.opacity=0,2300)
}
function setToggle(id,on,label,key){
  const button=byId(id)
  button.setAttribute('aria-pressed',String(on))
  button.setAttribute('aria-label',label)
  button.title=label+' ('+key+')'
}
function settings(open){
  byId('tune').setAttribute('aria-expanded',String(open))
  panel.hidden=!open
}
function clean(){
  settings(false)
  if(document.body.classList.toggle('clean')){
    canvas.focus()
    announce('Click or press H to show controls')
  }else status.style.opacity=0
}
function resetView(){
  pan=tilt=lastPan=lastTilt=0
  zoom=lastZoom=1
  dirty=true
}
function changeView(next){
  index=(next+cameras.length)%cameras.length
  byId('number').textContent='CAM 0'+(index+1)
  byId('view').textContent=cameras[index].name
  resetView()
  settings(false)
  if(!motion.matches)byId('transition').animate([{opacity:.86},{opacity:0}],{duration:400,easing:'ease-out'})
}
function adjust(){
  for(const name of Object.keys(options)){
    const slider=byId(name)
    options[name]=Number(slider.value)/100
    slider.style.setProperty('--value',(slider.value-slider.min)/(slider.max-slider.min)*100+'%')
    byId(name+'Value').textContent=slider.value+'%'
  }
  soundscape.update(options.rain,options.wind)
  dirty=true
}
function syncAudio(){
  setToggle('sound',audioOn,audioOn?'Mute sound':'Enable sound','M')
  soundscape.setEnabled(audioOn&&!document.hidden).catch(()=>{
    audioOn=false
    setToggle('sound',false,'Enable sound','M')
    announce('Audio is unavailable in this browser')
  })
}
function setPaused(value){
  paused=value
  setToggle('pause',paused,paused?'Play':'Pause','Space')
  if(paused)byId('fps').textContent='PAUSED'
  dirty=true
}
byId('tune').onclick=()=>settings(panel.hidden)
byId('hide').onclick=clean
byId('reset').onclick=()=>{
  for(const name of Object.keys(options))byId(name).value=100
  byId('quality').value='auto'
  quality=1.18
  resetView()
  adjust()
}
byId('quality').onchange=()=>{quality=1.18;dirty=true}
panel.querySelectorAll('input').forEach(slider=>slider.oninput=adjust)
byId('sound').onclick=()=>{audioOn=!audioOn;syncAudio()}
byId('pause').onclick=()=>setPaused(!paused)
byId('previous').onclick=()=>changeView(index-1)
byId('next').onclick=()=>changeView(index+1)
byId('full').hidden=!document.fullscreenEnabled
byId('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{announce('Full screen is unavailable in this browser')}
}
document.addEventListener('fullscreenchange',()=>{
  const on=!!document.fullscreenElement
  setToggle('full',on,on?'Exit full screen':'Full screen','F')
})
document.addEventListener('pointerdown',e=>{
  if(!panel.contains(e.target) && !byId('tune').contains(e.target))settings(false)
})
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'){
    if(document.body.classList.contains('clean'))clean()
    else if(!panel.hidden){settings(false);byId('tune').focus()}
    return
  }
  if(e.target.matches('input,select')||e.repeat)return
  switch(e.key.toLowerCase()){
    case ' ':if(e.target.matches('button'))return;setPaused(!paused);break
    case 'p':setPaused(!paused);break
    case 'm':byId('sound').click();break
    case 'f':if(!byId('full').hidden)byId('full').click();break
    case 'h':clean();break
    case 'r':resetView();break
    case 'arrowleft':changeView(index-1);break
    case 'arrowright':changeView(index+1);break
    case '1':case '2':case '3':case '4':changeView(+e.key-1);break
    default:return
  }
  e.preventDefault()
})

const pointers=new Map()
let moved=0
function pinchDistance(){
  const [a,b]=pointers.values()
  return Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))
}
canvas.onpointerdown=e=>{
  if(e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  moved=0
}
canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return
  const p=pointers.get(e.pointerId), dx=e.clientX-p.x, dy=e.clientY-p.y
  const dist=pointers.size===2?pinchDistance():0
  p.x=e.clientX; p.y=e.clientY
  moved+=Math.abs(dx)+Math.abs(dy)
  if(dist)zoom=clamp(zoom*dist/pinchDistance(),.47,1.19)
  else {
    pan=clamp(pan-dx*zoom*1.18/innerHeight,-.69,.74)
    tilt=clamp(tilt+dy*zoom*1.18/innerHeight,-.51,.39)
  }
  dirty=true
}
canvas.onlostpointercapture=e=>{
  pointers.delete(e.pointerId)
  if(moved<4&&document.body.classList.contains('clean'))clean()
}
canvas.ondblclick=resetView
canvas.onwheel=e=>{
  e.preventDefault()
  zoom=clamp(zoom*Math.exp(e.deltaY*(e.deltaMode===1 ? .036 : .001)),.47,1.19)
  dirty=true
}

let elapsed=1, driftTime=1, previous=0, frames=0, interval=0
function frame(now){
  // Limit rendered frames on high-refresh displays without slowing the simulation.
  if(previous && now-previous<12.4 && !dirty){
    requestAnimationFrame(frame)
    return
  }
  const delta=previous?(now-previous)*.001:0
  previous=now
  if(!paused||dirty){
    const mode=byId('quality').value
    const scale=mode==='high' ? 1.5 : mode==='low' ? .72 : quality
    const limit=mode==='high'?4200000:mode==='low'?950000:2750000
    const w=canvas.clientWidth, h=canvas.clientHeight
    const ratio=Math.min(scale*Math.min(devicePixelRatio,1.65),Math.sqrt(limit/(w*h))*Math.min(scale,1))
    const width=Math.max(1,Math.round(w*ratio)), height=Math.max(1,Math.round(h*ratio))
    if(width!==canvas.width||height!==canvas.height){
      canvas.width=width; canvas.height=height
    }
    const cam=cameras[index]
    const ease=1-Math.exp(-Math.max(.012,delta)*21)
    lastZoom+=(zoom-lastZoom)*ease
    lastPan+=(pan-lastPan)*ease
    lastTilt+=(tilt-lastTilt)*ease
    dirty=(Math.abs(lastZoom-zoom)+Math.abs(lastPan-pan)+Math.abs(lastTilt-tilt))>.00005
    const aspect=width/height
    const narrow=clamp((1.4-aspect)/.96,0,1)
    const fov=(cam.fov+.32*narrow)*lastZoom
    const yaw=cam.yaw+lastPan+(index===0?-.03*narrow:0)
    const pitch=cam.pitch+lastTilt
    if(!paused){
      elapsed+=Math.min(.09,delta)
      driftTime+=Math.min(.09,delta)*options.wind
    }
    engine.render({position:cam.position,yaw,pitch,fov},elapsed,driftTime,options)
    if(!paused && delta>0 && delta<.5){
      frames++
      interval+=delta
      if(interval>1.65){
        const fps=frames/interval
        byId('fps').textContent=Math.round(fps)+' FPS'
        if(mode==='auto'){
          if(fps<29)quality=Math.max(.65,quality-.16)
          else if(fps>53)quality=Math.min(1.18,quality+.06)
        }
        frames=0;interval=0
      }
    }
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize',()=>dirty=true)
document.addEventListener('visibilitychange',()=>{
  previous=0
  if(audioOn)syncAudio()
  dirty=true
})
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  announce('Graphics context lost. Reconnecting…',true)
})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
try{
  setPaused(paused)
  adjust()
  engine=createEngine(canvas)
  frame(performance.now())
  status.style.opacity=0
  status.textContent=""
}catch(error){
  console.error(error)
  announce(error.message,true)
}
