// main.js — Cyber intro + Matrix + WD2 HUD + cursor-hack + notifs + transitions
import * as THREE from 'three'
import { gsap } from 'gsap'
import { useRouter } from 'next/navigation'

// ---------- DOM elements ----------
const threeCanvas = document.getElementById('three-canvas')
const matrixCanvas = document.getElementById('matrix-canvas')
const matrixCtx = matrixCanvas?.getContext('2d')

const startBtn = document.getElementById('startBtn')
const hint = document.getElementById('hint')
const siteContent = document.getElementById('site-content')
const transition = document.getElementById('transition')

// WD2 / HUD elements
const hudEl = document.getElementById('hud')
const hudOpenBtn = document.getElementById('hud-open')
const hudCloseBtn = document.getElementById('hud-close') || document.getElementById('hud-close-footer')
const hudItems = document.querySelectorAll('.hud-item')

const notifContainer = document.getElementById('notif-container')
const notifyBtn = document.getElementById('notify-btn') // optional
const cursor = document.getElementById('cursor')
const cursorCanvas = document.getElementById('cursor-lines')
const cursorCtx = cursorCanvas?.getContext('2d')

// ---------- Safety ----------
if (!threeCanvas) throw new Error('three-canvas not found')
if (!matrixCanvas || !matrixCtx) throw new Error('matrix-canvas not found or context unavailable')

// ---------- resize ----------
let columns = 0, drops = []

function resize() {
  threeCanvas.width = window.innerWidth
  threeCanvas.height = window.innerHeight
  matrixCanvas.width = window.innerWidth
  matrixCanvas.height = window.innerHeight
  if (cursorCanvas) {
    cursorCanvas.width = window.innerWidth
    cursorCanvas.height = window.innerHeight
  }
  columns = Math.floor(matrixCanvas.width / 14)
  drops = new Array(columns).fill(0)
  if (renderer && camera) {
    renderer.setSize(window.innerWidth, window.innerHeight)
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
  }
}
window.addEventListener('resize', resize)

// ---------- THREE scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: threeCanvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
renderer.setSize(window.innerWidth, window.innerHeight)

const scene = new THREE.Scene()
scene.fog = new THREE.FogExp2(0x030010, 0.02)

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000)
camera.position.set(0, 5, 18)

const amb = new THREE.AmbientLight(0xffffff, 0.6); scene.add(amb)
const p1 = new THREE.PointLight(0xff2fa6, 1.2, 200); p1.position.set(12, 18, 10); scene.add(p1)
const p2 = new THREE.PointLight(0x33d7ff, 0.9, 200); p2.position.set(-12, 12, 8); scene.add(p2)

// plane waves
const seg = 120
const planeGeo = new THREE.PlaneGeometry(60, 60, seg, seg)
const planeMat = new THREE.MeshStandardMaterial({
  color: 0x6a2cff, metalness: 0.2, roughness: 0.6, emissive: 0x2b0d6a,
  transparent:true, opacity:0.36, side: THREE.DoubleSide
})
const plane = new THREE.Mesh(planeGeo, planeMat)
plane.rotation.x = -Math.PI / 2.2
plane.position.y = -2.4
scene.add(plane)

// particles
const particleCount = 260
const pGeo = new THREE.BufferGeometry()
const pPos = new Float32Array(particleCount*3)
const pCol = new Float32Array(particleCount*3)
for (let i=0;i<particleCount;i++){
  pPos[i*3] = (Math.random()-0.5)*80
  pPos[i*3+1] = Math.random()*16-4
  pPos[i*3+2] = (Math.random()-0.5)*120
  const c = new THREE.Color().setHSL(0.78+Math.random()*0.15,0.9,0.5)
  pCol[i*3] = c.r; pCol[i*3+1] = c.g; pCol[i*3+2] = c.b
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos,3))
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol,3))
const pMat = new THREE.PointsMaterial({ size:0.22, vertexColors:true, transparent:true, opacity:0.9 })
const points = new THREE.Points(pGeo,pMat)
scene.add(points)

// fly-in
gsap.fromTo(camera.position,{z:28},{z:14,duration:4.4,ease:'power2.out'})

// ---------- matrix ----------
columns = Math.floor(matrixCanvas.width/14)
drops = new Array(columns).fill(0)
const symbols = "абвгдеёжзийклмнопрстуфхцчшщьыэюяABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789▒▓█░<>#@%&$¥"
function matrixTick(){
  if(!matrixCtx) return
  matrixCtx.fillStyle='rgba(3,3,6,0.14)'
  matrixCtx.fillRect(0,0,matrixCanvas.width,matrixCanvas.height)
  matrixCtx.font='13px monospace'
  const grad = matrixCtx.createLinearGradient(0,0,matrixCanvas.width,0)
  grad.addColorStop(0,'#ff2fa6'); grad.addColorStop(0.5,'#8a2cff'); grad.addColorStop(1,'#33d7ff')
  matrixCtx.fillStyle=grad
  for(let i=0;i<drops.length;i++){
    const text=symbols.charAt(Math.floor(Math.random()*symbols.length))
    matrixCtx.fillText(text,i*14,drops[i]*14)
    if(Math.random()>0.975)drops[i]=0
    drops[i]++
  }
}

// ---------- audio ----------
let audioCtx=null, analyser=null, dataArray=null, sourceNode=null
async function initAudio(){
  try{
    audioCtx = new (window.AudioContext||window.webkitAudioContext)()
    const stream = await navigator.mediaDevices.getUserMedia({audio:true})
    sourceNode = audioCtx.createMediaStreamSource(stream)
    analyser = audioCtx.createAnalyser()
    analyser.fftSize = 2048
    sourceNode.connect(analyser)
    dataArray = new Uint8Array(analyser.frequencyBinCount)
    if(hint) hint.textContent='Микрофон подключён — визуализация реагирует на звук'
  }catch(e){
    console.warn('microphone init failed',e)
    if(hint) hint.textContent='Нет доступа к микрофону — эффект по умолчанию'
  }
}
function applyAudio(){
  if(!analyser||!dataArray) return
  analyser.getByteFrequencyData(dataArray)
  let low=0,mid=0,high=0
  const len = dataArray.length
  for(let i=0;i<len;i++){
    if(i<len*0.15) low+=dataArray[i]
    else if(i<len*0.6) mid+=dataArray[i]
    else high+=dataArray[i]
  }
  low/=(len*0.15); mid/=(len*0.45); high/=(len*0.4)
  const pos=plane.geometry.attributes.position
  const time=performance.now()*0.001
  for(let i=0;i<pos.count;i++){
    const ix=i*3
    const x=pos.array[ix]
    const base=Math.sin((x*0.12)+time*1.8+i*0.008)*0.45
    const audioInf=(low/180)*Math.cos(i*0.02+time*1.6)+(mid/240)*Math.sin(i*0.035+time*2.2)
    pos.array[ix+1]=base+audioInf
  }
  pos.needsUpdate=true
  pMat.size=0.18+(high/255)*0.9
  pMat.opacity=0.5+(mid/255)*0.5
}

// ---------- animation loop ----------
function tick(){
  requestAnimationFrame(tick)
  const arr=points.geometry.attributes.position.array
  for(let i=0;i<particleCount;i++){
    arr[i*3+2]+=0.03+Math.sin(i*0.01+performance.now()*0.0006)*0.02
    if(arr[i*3+2]>80) arr[i*3+2]=-80
  }
  points.geometry.attributes.position.needsUpdate=true
  applyAudio()
  camera.position.x=Math.sin(performance.now()*0.0007)*0.7
  camera.position.y=5+Math.sin(performance.now()*0.0013)*0.5
  renderer.render(scene,camera)
  matrixTick()
}
tick()

// ---------- start button ----------
let clicked=false
startBtn?.addEventListener('click',async()=>{
  if(clicked) return
  clicked=true
  await initAudio()
  gsap.to(startBtn,{scale:1.4,opacity:0,duration:0.8})
  gsap.to(camera.position,{z:28,duration:1.2})
  gsap.to(matrixCanvas,{opacity:0.22,duration:1.2})
  gsap.to(threeCanvas,{opacity:0.8,duration:1.2})
  if(transition){ transition.classList.add('active'); setTimeout(()=>transition.classList.remove('active'),300)}
  setTimeout(()=>{
    if(siteContent){ siteContent.classList.remove('hidden'); siteContent.style.pointerEvents='auto'; gsap.fromTo('#site-content',{opacity:0,y:40},{opacity:1,y:0,duration:1.2}) }
    if(hudEl){ hudEl.classList.add('shown'); hudEl.setAttribute('aria-hidden','false') }
  },1200)
})

// ---------- HUD routing via Next.js ----------
const router = useRouter()
const routes = { home:'/', projects:'/projects', music:'/about', contacts:'/contacts' }
hudItems.forEach(item=>{
  item.addEventListener('click',()=>{ 
    const r=item.dataset.route
    if(routes[r]) router.push(routes[r])
    gsap.to(hudEl,{autoAlpha:0,duration:0.35,onComplete:()=>{hudEl.classList.remove('shown'); hudEl.setAttribute('aria-hidden','true')}})
  })
})

// ---------- notifications ----------
function showNotif(title,subtitle='',timeMs=3200){
  if(!notifContainer) return
  const n=document.createElement('div')
  n.className='notif'
  n.innerHTML=`<div class="title">${title}</div><div class="muted">${subtitle}</div>`
  notifContainer.appendChild(n)
  gsap.fromTo(n,{x:60,autoAlpha:0,scale:0.96},{x:0,autoAlpha:1,scale:1,duration:0.45,ease:'back.out(1.1)'})
  setTimeout(()=>gsap.to(n,{autoAlpha:0,y:-8,duration:0.45,ease:'power2.in',onComplete:()=>n.remove()}),timeMs)
}
if(notifyBtn) notifyBtn.addEventListener('click',()=>showNotif('DEDSEC','Тестовое уведомление — hack complete'))
setTimeout(()=>showNotif('Привет, агент','Интро + HUD активированы'),900)

// ---------- initial resize ----------
resize()
