const $=id=>document.getElementById(id)
const assets=new Map()
const draft=JSON.parse($('draft').textContent),files=new Map()
const crop=()=>+$('format').value
let state=draft?.state??structuredClone(initial),page=draft?.page??0,selected=-1,scale=1,mag=1,historyBack=[],future=[],target,gesture
const current=()=>state.pages[page],item=()=>selected===-2?state.background:current().layers[selected]
const slot=i=>paletteSlot(i,state.count||6)
function color(i){
 const index=slot(i)
 // In Difference the near-black ink is almost transparent. Use a light ink in compact sets.
 const base=state.count===3&&index===1?3:state.count===4&&index===1?4:state.count===5&&index===1?5:index
 return palette(state.hue+(state.tones?.[index]||0))[base]
}
function inks(){return Array.from({length:state.count||6},(_,i)=>i)}
function alternate(i,avoid){
 return slot(i)!==slot(avoid)?slot(i):inks().find(n=>n!==slot(avoid))
}
function stops(l,mode=l.gradient){
 const a=slot(l.ink),b=alternate(l.endInk??(a+2)%6,a)
 const c=inks().find(i=>i!==a&&i!==b)
 if(mode==='metal')return [[0,a],[.28,b],[.44,c],[.48,b],[.5,a],[.72,b],[.94,a],[1,c]]
 if(mode==='mirror')return [[0,a],[.5,b],[1,a]]
 return [[0,a],[1,b]]
}
const bleed=16
const halo=document.createElement('canvas')
const haloCtx=halo.getContext('2d')
function outerGlow(c,l,x,y,w,h,density){
 // Keep the source inside the buffer so renderers cannot cull its shadow.
 const W=w*density,H=h*density
 if(halo.width<W||halo.height<H){
 halo.width=Math.max(W,halo.width);halo.height=Math.max(H,halo.height)
 }
 haloCtx.clearRect(0,0,W,H)
 haloCtx.save()
 haloCtx.shadowBlur=8*density
 haloCtx.shadowColor=color(l.paper>=0?l.paper:l.ink).replace(')',' / 32%)')
 haloCtx.drawImage(tile,0,0,W,H,0,0,W,H)
 haloCtx.restore()
 haloCtx.save()
 haloCtx.globalCompositeOperation='destination-out'
 haloCtx.drawImage(tile,0,0,W,H,0,0,W,H)
 haloCtx.restore()
 c.drawImage(halo,0,0,W,H,x,y,w,h)
}
const outputScale=2
function outputSize(offset){
 return [1080*outputScale,(1920-2*offset)*outputScale]
}
function outputCanvas(offset){
 const canvas=document.createElement('canvas')
 ;[canvas.width,canvas.height]=outputSize(offset)
 return canvas
}
const message=t=>$('status').textContent=t
let framing=null,paused=false
const glyphCache=new Map()
function supported(c,font,text){
 return Array.from(text.normalize('NFC'),ch=>{
 const base=ch.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 if(ch===base)return ch
 const key=font+ch
 if(!glyphCache.has(key)){
 c.save()
 const widths=['monospace','serif','sans-serif'].map(f=>{
 c.font='200px '+font+','+f
 return c.measureText(ch).width
 })
 c.restore()
 glyphCache.set(key,new Set(widths).size===1?ch:base)
 }
 return glyphCache.get(key)
 }).join('')
}
function drawText(c,text,font,x,y,w,h,ink,paper=-1,level=null,style=null){
 if(!text.trim())return
 c.save()
 text=supported(c,font,text)
 c.font='1000px '+font+', Arial'
 c.textBaseline='alphabetic'
 c.fontKerning='normal'
 const cap=c.measureText('H').actualBoundingBoxAscent||700
 const k=h/cap
 const amount=level==='mark'?50:trackingSteps[font][level??defaultLevel(font,h)]
 const nativeSpacing='letterSpacing' in c
 if(nativeSpacing)c.letterSpacing=amount+'px'
 const m=c.measureText(text)
 const start=m.actualBoundingBoxLeft
 const base=y+h
 const right=x+k*(start+m.actualBoundingBoxRight+(nativeSpacing?0:amount*(Array.from(text).length-1)))
 if(bounds){
 bounds.right=Math.max(bounds.right,right)
 bounds.minimum=Math.max(bounds.minimum,(right-x)*bounds.width/w)
 if(bounds.date)bounds[x?'num':'day']=right-x
 bounds.top=Math.min(bounds.top,base-k*m.actualBoundingBoxAscent+bounds.shift)
 bounds.bottom=Math.max(bounds.bottom,base+k*m.actualBoundingBoxDescent+bounds.shift)
 }else{
 if(paper>=0){c.fillStyle=color(paper);c.fillRect(x,y,w,h)}
 c.translate(x+Math.max(0,w-(right-x))*alignment/100,base);c.scale(k,k)
 c.fillStyle=color(ink)
 if(style?.gradient&&style.gradient!=='solid'){
 const vertical=style.vertical
 const gradient=c.createLinearGradient(0,-cap,vertical?0:(right-x)/k,vertical?0:-cap)
 stops(style).forEach(([pos,i])=>gradient.addColorStop(pos,color(i)))
 c.fillStyle=gradient
 }
 if(nativeSpacing||!amount)c.fillText(text,start,0)
 else{
 let prefix='',i=0
 for(const ch of text){
 prefix+=ch
 c.fillText(ch,start+c.measureText(prefix).width-c.measureText(ch).width+i++*amount,0)
 }
 }
 }
 c.restore()
}
let bounds=null,alignment=0
const metrics=new WeakMap()
function visualKey(l,p){
 const {x,y,...style}=l
 return JSON.stringify([style,state.date,l.key==='echo'?annotation(l,p):'',fontRevision])
}
let fontRevision=0
function textBounds(l,p){
 const key=visualKey(l,p),saved=metrics.get(l)
 if(saved?.key===key)return {...saved.box}
 bounds={shift:(boxHeight(l,p)-textHeight(l,p))*(l.alignY||0)/100,right:l.w,top:0,bottom:boxHeight(l,p),minimum:0,width:l.w}
 bounds.date=l.key==='date'&&(!l.part||l.part==='both')
 renderType(tileCtx,l,p)
 if(bounds.date)bounds.minimum=gridWidth(bounds.day)+gridWidth(bounds.num)
 const box=bounds;bounds=null
 metrics.set(l,{key,box:{...box}})
 return box
}
function renderType(c,l,p){
 const height=boxHeight(l,p),cap=capHeight(l)
 if(!bounds&&l.paper>=0){c.fillStyle=color(l.paper);c.fillRect(0,0,l.w,height)}
 c.save();c.translate(0,(height-textHeight(l,p))*(l.alignY||0)/100)
 alignment=l.alignX||0
 if(l.key==='date'){
 const [day,num]=dateParts(l.date||state.date)
 if(l.part==='day')drawText(c,day,l.font,0,0,l.w,cap,l.ink,-1,l.tracking,l)
 else if(l.part==='number')drawText(c,num,'Extra',0,0,l.w,cap,l.ink,-1,l.numberTracking,l)
 else{
 const numberPaper=alternate(2,0)
 const numberW=bounds?0:l.numW
 drawText(c,day,l.font,0,0,bounds?l.w*.66:l.w-numberW,cap,l.ink,-1,l.tracking,l)
 drawText(c,num,'Extra',bounds?l.w*.66:l.w-numberW,0,bounds?l.w*.34:numberW,cap,0,numberPaper,l.numberTracking)
 }
 }else typeset(c,l,p)
 c.restore();alignment=0
}
function annotation(l,p){
 const key=l.source
 if(key==='date'){
 const [day,,label]=dateParts(p.layers.find(a=>a.key==='date'&&a.visible)?.date||state.date)
 return l.lines===2?label.replace(day+' ',day+'\n'):label
 }
 let values=p.layers.filter(a=>a.key===key&&a.text.trim())
 if(!values.length)values=state.pages.flatMap(s=>s.layers.filter(a=>a.key===key&&a.text.trim()))
 const parts=[]
 for(const a of values){
 const name=a.text.trim().replace(/\n/g,' ')
 if(a.joinPrevious&&parts.length)parts[parts.length-1]+=' '+name
 else parts.push(name)
 }
 const names=[...new Set(parts)]
 if(l.lines===2&&names.length>1){
 const mid=Math.ceil(names.length/2)
 return names.slice(0,mid).join(' · ')+'\n'+names.slice(mid).join(' · ')
 }
 const text=names.join(' · ')
 if(l.lines!==2)return text
 const words=text.split(' '),mid=Math.ceil(words.length/2)
 return words.slice(0,mid).join(' ')+'\n'+words.slice(mid).join(' ')
}
function typeset(c,l,p){
 const {key,font,w,ink,tracking}=l,cap=capHeight(l)
 if(key==='place'&&l.format===2){
 l.text.split('|').forEach((col,i)=>col.split('\n').forEach((line,j)=>drawText(c,line,font,i*w/2,j*cap,w/2,cap,ink,-1,tracking,l)))
 return
 }
 rowsFor(l,p).forEach((row,i)=>drawText(c,row,font,0,i*(cap+(l.leading||0)),w,cap,ink,-1,key==='mark'?'mark':tracking,l))
}
function mediaSize(l){
 const a=assets.get(l.id),iw=a?.videoWidth||a?.naturalWidth,ih=a?.videoHeight||a?.naturalHeight
 if(!iw||!ih)return
 const k=Math.max(l.w/iw,l.h/ih)*l.scale/100
 return {a,dw:iw*k,dh:ih*k}
}
const buffer=document.createElement('canvas')
const tile=document.createElement('canvas')
const tileCtx=tile.getContext('2d')
function drawMedia(c,l){
 const size=mediaSize(l)
 if(!size)return
 const {a,dw,dh}=size,{w,h,dots}=l,dx=(w-dw)*l.px/100,dy=(h-dh)*l.py/100
 const cols=Math.ceil(w/dots),rows=Math.ceil(h/dots)
 if(buffer.width!==cols||buffer.height!==rows){buffer.width=cols;buffer.height=rows}
 const b=buffer.getContext('2d',{willReadFrequently:true})
 b.clearRect(0,0,cols,rows)
 b.drawImage(a,dx/dots,dy/dots,dw/dots,dh/dots)
 const data=b.getImageData(0,0,cols,rows).data
 c.fillStyle=color(l.paper);c.fillRect(0,0,w,h)
 c.fillStyle=color(l.ink)
 for(let j=0;j<rows;j++){
 if(j%16===0)c.beginPath()
 for(let i=0;i<cols;i++){
 const pos=4*(j*cols+i),v=(data[pos]*.299+data[pos+1]*.587+data[pos+2]*.114)/255
 const r=dots*.68*(1-v)*data[pos+3]/255,x=(i+.5)*dots,y=(j+.5)*dots
 c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2)
 }
 if(j%16===15||j===rows-1)c.fill()
 }
}
// Compose each block once so its ink and highlight interact with the same backdrop.
// Cache the two Difference passes separately. Positions do not affect the artwork.
const rasters=new Map()
let cachedPixels=0
function snapshot(source,w,h){
 const copy=document.createElement('canvas')
 copy.width=w;copy.height=h
 copy.getContext('2d').drawImage(source,0,0,w,h,0,0,w,h)
 return copy
}
function composite(c,l,p,dx){
 const source=l
 if(l.paper>=0&&slot(l.paper)===slot(l.ink))l={...l,paper:alternate(l.paper,l.ink)}
 const box=l.font?textBounds(l,p):{top:0,bottom:l.h,right:l.w}
 if(l.font){
 const width=typeWidth(l,box.minimum)
 if(box.date)l={...l,numW:gridWidth(box.num)}
 if(width!==l.w){l={...l,w:width};box.right=width}
 }
 const x=l.x+dx
 // Keep neighboring pixels available for blur at a carousel seam.
 const left=Math.max(-bleed,-x-bleed)
 const top=Math.max(Math.floor(box.top)-bleed,-l.y-bleed)
 const w=Math.min(1080-x,Math.ceil(box.right))+bleed-left
 const h=Math.min(1920-l.y,Math.ceil(box.bottom))+bleed-top
 if(w<=0||h<=0)return
 const density=Math.max(1,c.getTransform().a)
 const W=w*density,H=h*density
 const reusable=density===1&&l.key!=='media'&&W*H<=1200000
 const key=reusable&&JSON.stringify([visualKey(source,p),state.hue,state.tones,state.count,left,top,W,H])
 const saved=reusable&&rasters.get(source)
 if(saved&&saved.key===key){
 c.drawImage(saved.halo,x+left,l.y+top)
 c.drawImage(saved.tile,x+left,l.y+top)
 return
 }
 if(tile.width<W||tile.height<H){
 tile.width=Math.max(W,tile.width);tile.height=Math.max(H,tile.height)
 }
 tileCtx.clearRect(0,0,W,H)
 tileCtx.save()
 tileCtx.scale(density,density)
 tileCtx.translate(-l.x-left,-l.y-top)
 paint(tileCtx,l,p)
 tileCtx.restore()
 if(l!==state.background&&!(l.key==='media'&&x<=0&&x+l.w>=1080&&l.y<=0&&l.y+l.h>=1920)){
 outerGlow(c,l,x+left,l.y+top,w,h,density)
 }
 c.drawImage(tile,0,0,W,H,x+left,l.y+top,w,h)
 if(reusable){
 if(saved){rasters.delete(source);cachedPixels-=saved.size}
 while(cachedPixels+W*H>6000000){
 const first=rasters.keys().next().value
 cachedPixels-=rasters.get(first).size;rasters.delete(first)
 }
 rasters.set(source,{key,size:W*H,tile:snapshot(tile,W,H),halo:snapshot(halo,W,H)})
 cachedPixels+=W*H
 }
}
function paint(c,l,p){
 const {w,h,key,font,ink,paper}=l
 c.save();c.translate(l.x,l.y)
 c.beginPath()
 if(font){renderType(c,l,p);c.restore();return}
 if(l.shape==='ellipse'&&paper<0)c.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2)
 else c.rect(0,0,w,h)
 c.clip()
 if(key==='media')drawMedia(c,l)
 else if(key==='rect'){
 c.fillStyle=color(ink);c.fillRect(0,0,w,h)
 }else if(key==='star'){
 if(paper>=0){c.fillStyle=color(paper);c.fillRect(0,0,w,h)}
 // The frame clips the centered artwork without stretching it.
 const rx=l.diameter/2,ry=rx*.75
 c.translate(w/2,h/2)
 c.strokeStyle=color(ink);c.lineWidth=1 // One design pixel at every diameter and crop.
 c.beginPath()
 for(let i=0;i<48;i++){
 const a=i*Math.PI/24
 c.moveTo(0,0);c.lineTo(rx*Math.cos(a),ry*Math.sin(a))
 }
 c.stroke()
 }
 c.restore()
}
function scene(index,pad=0){
 const result=[]
 state.pages.forEach((p,i)=>p.layers.forEach((l,n)=>{
 const dx=(i-index)*1080
 if((!state.pages[index].textOnly||l.font)&&l.visible&&l.x+dx<1080+pad&&(l.x+dx+l.w>-pad||l.font&&l.x+dx+boxWidth(l,p)>-pad)&&(l.key!=='echo'||annotation(l,p).trim()))result.push({p,i,l,n,dx})
 }))
 return result.sort((a,b)=>(a.l.z||0)-(b.l.z||0))
}
function draw(canvas,p,offset=0){
 const c=canvas.getContext('2d'),index=state.pages.indexOf(p)
 c.save();c.scale(canvas.width/1080,canvas.width/1080);c.translate(0,-offset)
 c.fillStyle=color(state.bg);c.fillRect(0,0,1080,1920)
 c.globalCompositeOperation='difference'
 if(!p.textOnly&&state.background)composite(c,{...state.background,w:1080*state.pages.length},p,-index*1080)
 for(const {l,p:owner,dx} of scene(index,bleed)){
 composite(c,l,owner,dx)
 }
 c.globalCompositeOperation='difference';c.fillStyle='#fff'
 for(let x=0;x<=1080;x+=40)for(let y=0;y<=1920;y+=40){
 c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,2);c.fillRect(x,y+1,1,2)
 }
 c.restore()
}
let pendingFrame=0
function scheduleRender(){if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;redraw()})}
function rowsFor(l,p){
 const text=l.key==='echo'?annotation(l,p):l.text
 if(l.key==='place'&&l.format===2)return text.split('|')[0].split('\n')
 return text.split('\n')
}
function capHeight(l){return l.cap??(['note','echo','caption','place'].includes(l.key)?20:l.h)}
function textHeight(l,p){
 const rows=rowsFor(l,p)
 return capHeight(l)*rows.length+(l.leading||0)*(rows.length-1)
}
function boxHeight(l,p){
 if(!l.font)return l.h
 return Math.max(textHeight(l,p),l.paper>=0?l.highlightH||0:0)
}
// Keep the requested width intact so shortening a line can restore it.
function minWidth(l,p){
 if(!l.font)return 40
 const measured=textBounds(l,p).minimum
 return typeWidth({...l,highlightW:0},measured)
}
const boxWidth=(l,p)=>l.font?typeWidth(l,textBounds(l,p).minimum):l.w
function widthControl(parent,l){
 const label=node(parent,'label')
 const readout=node(label,'span'),input=node(label,'input')
 Object.assign(input,{type:'range',step:40,ariaLabel:'Ancho del highlight'})
 let editing=false
 input.oninput=()=>{
 if(!editing)checkpoint()
 editing=true;l.highlightW=+input.value===+input.min?0:+input.value
 updateWidth();scheduleRender()
 }
 input.onchange=()=>{editing=false}
 function updateWidth(){
 const min=minWidth(l,current()),width=typeWidth(l,min)
 input.min=min;input.max=Math.max(min,width,state.pages.length*1080)
 input.value=width
 readout.textContent='Ancho del highlight · '+width+' px'
 input.title='Mínimo '+min+' px'
 }
 updateWidth()
 return updateWidth
}
function typeControls(parent,l){
 const cap=capHeight(l)
 const sizing=node(parent,'div')
 const control={cap}
 slider(sizing,control,'cap','Altura de mayúsculas',20,Math.max(400,cap),20)
 const range=sizing.querySelector('input')
 const presets=node(sizing,'div','','presets')
 function apply(){
 l.cap=control.cap
 if(l.font==='Sofa')parent.updateLevel?.()
 for(const b of presets.children)b.setAttribute('aria-pressed',+b.value===l.cap)
 scheduleRender()
 }
 range.addEventListener('input',apply)
 for(const value of [20,40,80]){
 const b=action(presets,value+' px',()=>{
 checkpoint();control.cap=value;range.value=value
 sizing.querySelector('label').firstChild.nodeValue='Altura de mayúsculas · '+value
 apply()
 })
 b.value=value;b.setAttribute('aria-pressed',value===cap)
 }
 if(l.paper>=0){
 parent.syncWidth=widthControl(parent,l)
 action(parent,'Ajustar al texto',()=>{checkpoint();l.highlightW=0;l.highlightH=0;redraw()})
 const height=node(parent,'label')
 const value=node(height,'span'),input=node(height,'input')
 Object.assign(input,{type:'range',step:20,ariaLabel:'Alto del highlight'})
 let editing=false
 input.oninput=()=>{
 if(!editing)checkpoint()
 editing=true;l.highlightH=+input.value===+input.min?0:+input.value;scheduleRender()
 }
 input.onchange=()=>{editing=false}
 const align=node(parent,'details')
 node(align,'summary','Acomodar texto')
 dropdown(align,'Horizontal',{0:'Izquierda',50:'Centro',100:'Derecha'},l.alignX??0,v=>l.alignX=+v)
 dropdown(align,'Vertical',{0:'Arriba',50:'Centro',100:'Abajo'},l.alignY??0,v=>l.alignY=+v)
 const sync=parent.syncWidth
 parent.syncWidth=()=>{
 sync()
 const min=textHeight(l,current()),h=boxHeight(l,current())
 input.min=min;input.max=Math.max(h,1920);input.value=h
 value.textContent='Alto del highlight · '+h+' px'
 }
 parent.syncWidth()
 }
}
const sheetKeys=new WeakMap()
function redraw(){
 if(!gesture?.moved){$('options').syncWidth?.();updateNames()}
 document.querySelectorAll('.sheet').forEach((el,i)=>{
 const p=state.pages[i],layers=scene(i,bleed)
 const dynamic=(!p.textOnly&&state.background)||layers.some(({l})=>l.key==='media')
 const key=dynamic?null:JSON.stringify([state.hue,state.bg,state.tones,state.count,state.date,fontRevision,p.textOnly,layers.map(({l,p,dx})=>[dx,l,l.key==='echo'?annotation(l,p):''])])
 if(dynamic||sheetKeys.get(el)!==key){
 draw(el.querySelector('canvas'),p,crop())
 sheetKeys.set(el,key)
 }
 const box=el.querySelector('.box'),l=item()
 el.classList.toggle('framing',!!framing);box.hidden=!l?.visible||l.locked||selected===-2
 if(!box.hidden)Object.assign(box.style,{left:(l.x+(page-i)*1080)*scale+'px',top:(l.y-crop())*scale+'px',width:boxWidth(l,current())*scale+'px',height:boxHeight(l,current())*scale+'px'})
 })
}
function fit(){
 const stage=$('stage'),height=1920-2*crop()
 $('dimensions').textContent=outputSize(crop()).join(' × ')
 scale=mag*Math.max(.07,Math.min((stage.clientWidth-42)/(1080*state.pages.length),(stage.clientHeight-42)/height))
 document.querySelectorAll('.sheet').forEach(el=>{el.style.width=1080*scale+'px';el.style.height=height*scale+'px'})
 $('zoom').textContent=Math.round(scale*100)+'%'
 redraw()
}
function checkpoint(){
 historyBack.push(structuredClone({state,page,selected}));if(historyBack.length>50)historyBack.shift()
 future=[];buttons()
}
function buttons(){$('undo').disabled=!historyBack.length;$('redo').disabled=!future.length}
function travel(from,to){
 if(!from.length)return
 to.push(structuredClone({state,page,selected}))
 ;({state,page,selected}=from.pop());refresh();message(from===historyBack?'Cambio deshecho.':'Cambio restaurado.')
}
function node(parent,tag,text='',cls=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=text;parent.append(n);return n
}
function action(parent,title,fn){const b=node(parent,'button',title);b.onclick=fn;return b}
const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
function swatch(i){
 probe.globalCompositeOperation='source-over';probe.fillStyle=color(state.bg);probe.fillRect(0,0,1,1)
 probe.globalCompositeOperation='difference';probe.fillStyle=color(i);probe.fillRect(0,0,1,1)
 return 'rgb('+probe.getImageData(0,0,1,1).data.slice(0,3).join(',')+')'
}
function colors(parent,value,change){
 const row=node(parent,'div','','row')
 for(const i of inks()){
 const b=action(row,i<0?'×':'',()=>{checkpoint();change(i);controls();redraw()})
 b.title=i<0?'Transparente':'Color '+(i+1)
 b.style.cssText='padding:0;height:26px;background:'+(parent===$('bg')?color(i):swatch(i))
 b.setAttribute('aria-pressed',i===slot(value))
 }
}
function trackingSlider(parent,l,font,key,title){
 const label=node(parent,'label')
 const readout=node(label,'span')
 const input=node(label,'input')
 Object.assign(input,{type:'range',min:0,max:4,step:1,ariaLabel:title})
 function display(){
 const level=l[key]??defaultLevel(font,capHeight(l))
 input.value=level
 readout.textContent=title+' · '+level+' ('+trackingSteps[font][level]+')'
 }
 let editing=false
 input.oninput=()=>{
 if(!editing)checkpoint()
 editing=true;l[key]=+input.value;display();scheduleRender()
 }
 input.onchange=()=>{editing=false}
 display()
 return display
}
function slider(parent,l,key,title,min,max,step){
 const label=node(parent,'label',title+' · '+l[key])
 const input=node(label,'input');Object.assign(input,{type:'range',min,max,step,value:l[key]})
 input.ariaLabel=title;input.onpointerdown=()=>{input.changed=false};input.onchange=()=>{input.changed=false}
 input.oninput=()=>{if(!input.changed){checkpoint();input.changed=true}l[key]=+input.value;if(l.key==='star'){if(l.shape==='ellipse'){l.w=l.diameter;l.h=l.w*.75}else{l.frameW=l.w;l.frameH=l.h}}label.firstChild.nodeValue=title+' · '+l[key];if(key==='h')parent.updateLevel?.();scheduleRender()}
}
function dropdown(parent,label,values,value,callback){
 const sel=node(node(parent,'label',label),'select')
 for(const [id,title] of Object.entries(values))sel.add(new Option(title,id))
 sel.ariaLabel=label;sel.value=value;sel.onchange=()=>{checkpoint();callback(sel.value);redraw()}
}
function toggle(parent,title,value,change){
 const label=node(parent,'label'),check=node(label,'input')
 check.type='checkbox';check.checked=value;label.append(title)
 check.onchange=()=>{checkpoint();change(check.checked);refresh()};return check
}
function highlight(l){
 const options=inks().filter(i=>i!==slot(l.ink))
 const choices=options.filter(i=>i!==slot(l.paper)&&i!==slot(l.last))
 const pool=choices.length?choices:options
 l.paper=pool[Math.floor(Math.random()*pool.length)];l.last=undefined
}
function blockActions(el,l){
 if(l.font)toggle(el,'Fijar en Shuffle',!!l.pinned,v=>l.pinned=v)
 const row=node(el,'div','','row')
 action(row,'Duplicar',()=>{
 const copy=structuredClone(l)
 if(copy.key==='date'){copy.date=l.date||state.date;delete copy.pair}
 copy.joinPrevious=false;copy.pinned=false;copy.copy=true;copy.visible=true
 copy.x=clamp(l.x+40,0,1000)
 copy.y=clamp(l.y+40,crop(),1840-crop())
 insert(copy)
 panel('block')
 })
 action(row,'Eliminar',()=>{
 checkpoint()
 const layers=current().layers
 layers.splice(selected,1)
 if(groups[l.key]&&!layers.some(a=>a.key===l.key)){
 for(const a of layers)if(a.group===l.key)a.visible=false
 }
 selected=-1;refresh();panel('content')
 })
}
function ornamentControls(el,l){
 toggle(el,'Visible',l.visible,v=>l.visible=v)
 if(l.key==='star'){
 dropdown(el,'Forma',{square:'Recuadro',ellipse:'Elipse · 4:3'},l.shape,v=>{
 l.shape=v
 if(v==='ellipse'){l.w=l.diameter;l.h=l.w*.75}
 else{l.w=l.frameW;l.h=l.frameH}
 fields();controls()
 })
 slider(el,l,'diameter','Ancho del radial',40,3840,40)
 if(l.shape==='ellipse')return
 }
 slider(el,l,'w','Ancho del recuadro',40,Math.max(1080*state.pages.length,l.w),40)
 slider(el,l,'h','Alto del recuadro',40,1920,40)
}
function paletteTools(){
 const panel=$('inkSetup')
 panel.replaceChildren()
 dropdown(panel,'Tintas',{3:'3 tintas',4:'4 tintas',5:'5 tintas',6:'6 tintas'},state.count||6,v=>{state.count=+v;controls()})
 const row=node(panel,'div','','row')
 for(const i of inks()){
 const btn=action(row,'',()=>{editingInk=i;controls()})
 btn.style.cssText='padding:0;height:28px;background:'+swatch(i)
 btn.title='Editar tinta '+(i+1)
 btn.setAttribute('aria-pressed',i===slot(editingInk))
 }
 const i=slot(editingInk)
 const label=node(panel,'label','Tono de tinta '+(i+1))
 const input=node(label,'input')
 Object.assign(input,{type:'range',min:-180,max:180,step:5,value:state.tones?.[i]||0,ariaLabel:'Tono de tinta '+(i+1)})
 input.oninput=()=>{
 if(!input.changed){checkpoint();input.changed=true}
 state.tones??=[]
 state.tones[i]=+input.value
 row.children[i].style.background=swatch(i)
 controls(false);scheduleRender()
 }
 input.onchange=()=>input.changed=false
 action(panel,'Restablecer tintas',()=>{checkpoint();state.tones=[];state.count=6;controls();redraw()})
}
let editingInk=0
let editPage='Forma',editTarget=null
function controls(rebuild=true){
 if(rebuild)paletteTools()
 rebuildRack()
 $('palette').replaceChildren()
 inks().forEach(i=>node($('palette'),'i').style.background=swatch(i))
 const bg=$('bg');bg.replaceChildren()
 colors(bg,state.bg,v=>state.bg=v)
 action(bg,'Subir fondo',()=>pick('bg'))
 if(state.background){
 action(bg,'Editar fondo',()=>{revealArt();selected=-2;framing=state.background;panel('block');refresh()})
 action(bg,'Quitar fondo',()=>{checkpoint();delete state.background;selected=-1;refresh()})
 }
 const el=$('options'),l=item()
 if(framing!==l)framing=null
 el.syncWidth=null;el.replaceChildren();$('chosen').textContent=selected===-2?'Fondo común':l?.locked?'Marca fija · solo visibilidad':l?labels[l.key]:'Selecciona un bloque'
 $('empty').hidden=!!l
 if(!l||l.locked)return
 if(editTarget!==l){editTarget=l;editPage='Forma'}
 const modes=node(el,'div','','editModes')
 for(const mode of selected===-2?['Forma','Tinta']:['Forma','Tinta','Acciones']){
 const key=action(modes,mode,()=>{editPage=mode;controls();$('inspector').scrollTop=0})
 key.setAttribute('aria-pressed',editPage===mode)
 }
 if(editPage==='Tinta'){
 node(el,'small',l.key==='media'?'Tinta del punto':l.gradient&&l.gradient!=='solid'?'Tinta inicial':'Tinta');colors(el,l.ink,v=>{if(slot(l.paper)===v)l.paper=l.ink;l.ink=v})
 if(l.key==='media'){
 node(el,'small','Tinta del fondo');colors(el,alternate(l.paper,l.ink),v=>{if(slot(l.ink)===v)l.ink=l.paper;l.paper=v})
 action(el,'Intercambiar tintas',()=>{checkpoint();[l.ink,l.paper]=[l.paper,l.ink];controls();redraw()})
 }else if(l.key!=='rect'){
 toggle(el,'Highlight',l.paper>=0,on=>{if(on){highlight(l);if(l.font){l.highlightW=0;l.highlightH=0}}else{l.last=l.paper;l.paper=-1}})
 if(l.paper>=0){
 colors(el,alternate(l.paper,l.ink),v=>{if(slot(l.ink)===v)l.ink=alternate(l.paper,l.ink);l.paper=v})
 action(el,'Otro color',()=>{checkpoint();highlight(l);controls();redraw()})
 }
 }
 if(l.font){
 node(el,'small','Acabado')
 const effects=node(el,'div','','finishes')
 for(const [id,label] of Object.entries({solid:'Sólido',linear:'Lineal',mirror:'Reflejo',metal:'Metálico'})){
 const b=action(effects,label,()=>{checkpoint();l.gradient=id;controls();redraw()})
 b.setAttribute('aria-pressed',(l.gradient||'solid')===id)
 const sample=node(b,'i')
 sample.style.background=id==='solid'?swatch(l.ink):'linear-gradient('+(l.vertical?'180':'90')+'deg,'+stops(l,id).map(([p,i])=>swatch(i)+' '+p*100+'%').join(',')+')'
 }
 if(l.gradient&&l.gradient!=='solid'){
 node(el,'small',l.gradient==='mirror'?'Tinta central':l.gradient==='metal'?'Tinta de reflejo':'Tinta final')
 colors(el,stops(l)[1][1],v=>{if(slot(l.ink)===v)l.ink=stops(l)[1][1];l.endInk=v})
 dropdown(el,'Dirección',{h:'Horizontal',v:'Vertical'},l.vertical?'v':'h',v=>{l.vertical=v==='v';controls()})
 }
 }
 return
 }
 if(editPage==='Acciones'){
 blockActions(el,l)
 const row=node(el,'div','','row')
 for(const [label,dir] of [['Atrás',-1],['Adelante',1]]){
 action(row,label,()=>{checkpoint();l.z=dir+Math[dir>0?'max':'min'](...state.pages.flatMap(p=>p.layers.filter(a=>!a.locked).map(a=>a.z||0)));refresh()})
 }
 return
 }
 if(l.key==='date'){
 const mate=l.pair&&current().layers.find(a=>a!==l&&a.pair===l.pair)
 if(mate){
 action(el,'Reunir día y número',()=>{
 checkpoint()
 const day=l.part==='day'?l:mate
 const num=day===l?mate:l
 day.numberTracking=num.numberTracking
 delete day.part;delete day.pair;day.visible=true
 current().layers.splice(current().layers.indexOf(num),1)
 selected=current().layers.indexOf(day);refresh()
 })
 }else{
 dropdown(el,'Mostrar',{both:'Día y número',day:'Solo día',number:'Solo número'},l.part||'both',v=>{l.part=v;fields();controls()})
 if(!l.part||l.part==='both')action(el,'Separar día y número',()=>{
 checkpoint()
 l.part='day';l.pair=crypto.randomUUID?.()??String(Date.now())
 const num={...l,part:'number',ink:0,paper:2,gradient:'solid',highlightW:0,highlightH:0,pinned:false}
 num.x=l.x+gridWidth(boxWidth(l,current()))
 if(num.x+boxWidth(num,current())>1080){
 num.x=Math.max(0,1080-gridWidth(boxWidth(num,current())))
 num.y=l.y+gridWidth(boxHeight(l,current())+1)
 if(num.y+boxHeight(num,current())>1920-crop())num.y=Math.max(crop(),l.y-gridWidth(boxHeight(num,current())+1))
 }
 current().layers.splice(selected+1,0,num);selected++;refresh()
 })
 }
 }

 if(l.key==='media'){
 action(el,'Reemplazar archivo',()=>pick(l))
 action(el,framing?'Terminar encuadre':'Editar encuadre',()=>{framing=framing?null:l;refresh()})
 if(framing)node(el,'small','Arrastra el contenido. Usa Zoom para ampliar. Esc para salir.')
 slider(el,l,'scale','Zoom',100,400,1)
 slider(el,l,'px','Encuadre X',0,100,1);slider(el,l,'py','Encuadre Y',0,100,1)
 slider(el,l,'dots','Tamaño del punto',4,40,1)
 if(assets.get(l.id)?.videoWidth)action(el,paused?'Reproducir videos':'Pausar videos',()=>{paused=!paused;updatePlayback();controls()})
 }
 if(l.key==='star'||l.key==='rect')ornamentControls(el,l)

 if(l.font)typeControls(el,l)
 if(l.key==='caption')toggle(el,'Mover con el grupo',!!l.moveGroup,v=>l.moveGroup=v)
 if(l.key==='place')dropdown(el,'Dirección',{0:'1 · Calle primero',1:'2 · Club primero',2:'3 · Dos columnas'},l.format,v=>{l.format=+v;l.text=addresses[v]})
 if(l.key==='echo')dropdown(el,'Renglones',{1:'Uno',2:'Dos'},l.lines,v=>l.lines=+v)
 if(groups[l.key]||l.key==='title'){
 const options=l.key==='title'?{Skrappa:'WT Skrappa',Cardinal:'Cardinal Photo'}:{Cardinal:'Cardinal Photo',Suisse:'Suisse Bold'}
 if(l.key==='dj')options.Skrappa='WT Skrappa'
 dropdown(el,'Tipografía',options,l.font,v=>{l.font=v;l.tracking=null;controls()})
 }
 el.updateLevel=l.font&&l.key!=='mark'&&l.part!=='number'?trackingSlider(el,l,l.font,'tracking','Tracking'):null
 if(l.key==='date'&&l.part!=='day')trackingSlider(el,l,'Extra','numberTracking','Tracking del número')
 if(selected===-2)return
 if(l.key==='media'){
 slider(el,l,'w','Ancho',40,1080*state.pages.length,40)
 slider(el,l,'h','Alto',40,1920,40)
 }
}
let openTalent=null,lastSelected=null,logosOpen=false
function revealArt(){
 if(!current().textOnly)return
 checkpoint();delete current().textOnly
 $('fields').querySelector('.restoreArt')?.remove()
 updatePlayback()
}
let unit='event',lastInspected=null
const modules=[...$('modules').children]
function navigate(key){
 unit=key
 for(const [i,button] of modules.entries()){
 const active=button.dataset.unit===key
 button.setAttribute('aria-pressed',active)
 if(active)$('unitName').textContent=String(i+1).padStart(2,'0')+' / '+button.textContent
 }
 for(const bank of $('content').querySelectorAll('[data-bank]')){
 bank.hidden=!bank.dataset.bank.split(' ').includes(key)
 if(!bank.hidden&&bank.tagName==='DETAILS')bank.open=true
 }
}
for(const button of modules)button.onclick=()=>{
 navigate(button.dataset.unit);$('content').scrollTop=0
 button.scrollIntoView({inline:'nearest',block:'nearest'})
}
if($('fontPanel'))$('fontPanel').dataset.bank='font'
else modules.at(-1).hidden=true
function unitFor(l){
 if(l.group||groups[l.key])return 'talent'
 return ({brand:'logo',note:'tag',mark:'tag',echo:'tag',rect:'art',star:'art',media:'media'})[l.key]||'event'
}
function rackView(mode){
 const layers=mode==='layers'
 $('rack').hidden=!layers
 $('block').hidden=layers
 $('showLayers').setAttribute('aria-pressed',layers)
 $('showEdit').setAttribute('aria-pressed',!layers)
 $('showEdit').disabled=!item()
 $('inspector').scrollTop=0
}
$('showLayers').onclick=()=>rackView('layers')
$('showEdit').onclick=()=>rackView('edit')
function rebuildRack(){
 const rack=$('rack'),p=current()
 rack.replaceChildren()
 const ordered=p.layers.map((l,i)=>({l,i})).filter(({l})=>l.visible&&(!p.textOnly||l.font)&&(l.key!=='echo'||annotation(l,p).trim())).reverse().sort((a,b)=>(b.l.z||0)-(a.l.z||0))
 node(rack,'h2','Slide '+(page+1)+' / '+ordered.length+' capas')
 for(const {l,i} of ordered){
 const button=action(rack,'',()=>{
 selected=i;fields();controls();redraw();rackView('edit')
 })
 button.className='track'
 button.setAttribute('aria-pressed',item()===l)
 const chip=node(button,'i')
 chip.style.background=swatch(l.ink)
 const text=l.key==='star'?'Radial '+(p.layers.filter(a=>a.key==='star').indexOf(l)+1):l.key==='date'?dateParts(l.date||state.date)[2]:l.key==='echo'?annotation(l,p):l.filename||l.text
 node(button,'span',text||labels[l.key])
 node(button,'small',l.part==='number'?'Número':l.part==='day'?'Día':labels[l.key])
 }
 $('counter').textContent=String(page+1).padStart(2,'0')+' / '+String(state.pages.length).padStart(2,'0')
 if(item()!==lastInspected||!item()){
 lastInspected=item()
 rackView(item()?'edit':'layers')
 }
}
function fields(){
 let parent=$('fields');const root=parent,info=$('basicFields');parent.replaceChildren();info.replaceChildren()
 const layers=current().layers
 function field(l,title=labels[l.key],container=parent){
 const i=layers.indexOf(l)
 const row=node(container,'div','','field'+(i===selected?' selected':''))
 function choose(){if(!l.font)revealArt();selected=i;lastSelected=l;for(const n of $('content').querySelectorAll('.field'))n.classList.toggle('selected',n===row);controls();redraw()}
 const check=node(row,'input');check.type='checkbox';check.checked=l.visible;check.ariaLabel=(l.key==='echo'?'Mostrar tag ':'Mostrar ')+title
 check.onchange=()=>{checkpoint();l.visible=check.checked;updatePlayback();updateOutput();choose()}
 node(row,'span',title+(l.copy?' · copia':'')).onclick=()=>{choose();rackView('edit');panel('block')}
 if(l.locked||l.key==='mark'||l.key==='brand'||!l.font||['echo','caption','place'].includes(l.key))return
 const input=node(row,l.key==='date'?'input':'textarea')
 if(l.key==='date'){input.type='date';input.readDate=()=>l.date||state.date;input.onblur=()=>input.value=input.readDate()}
 input.value=l.key==='date'?(l.date||state.date):l.text
 input.rows=input.value.includes('\n')?2:1;input.ariaLabel=groups[l.key]?labels[l.key]+' '+title:title+(l.copy?' · copia':'');input.placeholder=l.key==='note'?'Escribir tag':'Escribir nombre'
 let started=false;input.onfocus=()=>{choose();started=false}
 input.oninput=()=>{
 if(l.key==='date'&&!input.value)return
 if(!started){checkpoint();started=true}
 if(l.key==='date'){
 if(l.copy){
 l.date=input.value
 if(l.pair)for(const a of layers)if(a.pair===l.pair)a.date=input.value
 }
 else state.date=input.value
 for(const other of info.querySelectorAll("input[type=date]"))other.value=other.readDate()
 updateOutput()
 }
 else{
 l.text=input.value.split('\n').slice(0,2).join('\n')
 if(l.text!==input.value)input.value=l.text
 input.rows=l.text.includes('\n')?2:1
 if(state.linked)syncText(l)
 }
 l.visible=check.checked=!!input.value.trim();rebuildRack();redraw()
 }
 }
 if(item()!==lastSelected&&['title','date','hours','place'].includes(item()?.key))$('basic').open=true
 for(const key of ['title','date','hours','place']){
 const matches=layers.filter(l=>l.key===key)
 matches.forEach(l=>field(l,l.part==='number'?'Número':l.part==='day'?'Día':labels[key],info))
 if(!matches.length)action(info,'+ '+labels[key],()=>{
 const fresh=blank().layers.find(l=>l.key===key)
 if(key==='title')fresh.text='Título'
 fresh.visible=true;insert(fresh)
 })
 }
 fileSettings(info)
 if(current().textOnly)action(parent,'Mostrar medios y ornamentos',()=>{checkpoint();delete current().textOnly;refresh()}).className='restoreArt'

 function bank(key){
 parent=node(root,'div','','bank')
 parent.dataset.bank=key
 }
 if(item()&&item()!==lastSelected){const next=unitFor(item());if(unit!==next)$('content').scrollTop=0;unit=next}
 bank('logo')
 if(item()?.key==='brand'&&lastSelected!==item())logosOpen=true
 const logos=node(parent,'details','','talent logos')
 logos.open=true
 const brands=layers.filter(l=>l.key==='brand')
 const heading=node(logos,'summary','Logos')
 node(heading,'small',String(brands.length))
 heading.onclick=e=>{e.preventDefault();logosOpen=logos.open=!logos.open}
 const body=node(logos,'div','','talentBody')
 brands.forEach((l,i)=>field(l,'CLNDSTN · '+(i+1),body))
 action(body,'+ Logo',()=>{logosOpen=true;insert(layer('brand','CLNDSTN',80,320+(brands.length%14)*80,480,40,'Sofa',3))})
 bank('talent');node(parent,'h2','Talento')
 const talentKey=item()?.group||item()?.key
 if(groups[talentKey]&&item()!==lastSelected)openTalent=talentKey
 lastSelected=item()
 for(const key of ['host','dj','dolls','gogxs']){
 const people=layers.filter(l=>l.key===key),caps=layers.filter(l=>l.group===key),cap=caps[0]||categories().find(l=>l.group===key)
 const section=node(parent,'details','','talent')
 section.open=openTalent===key
 const summary=node(section,'summary',labels[key])
 node(summary,'small',String(people.length))
 summary.onclick=e=>{
 e.preventDefault()
 openTalent=section.open?null:key
 for(const sibling of section.parentElement.querySelectorAll('.talent:not(.logos)'))sibling.open=sibling===section&&openTalent===key
 }
 const body=node(section,'div','','talentBody')
 if(people.length)toggle(body,'Mostrar nombres',people.some(l=>l.visible),v=>people.forEach(l=>l.visible=v))
 caps.forEach(l=>field(l,'Mostrar título',body))
 if(!caps.length)action(body,'+ Título',()=>insert({...cap,visible:true}))
 people.forEach((l,i)=>{
 field(l,'Nombre '+(i+1),body)
 if(i){
 const link=toggle(body,'Unir con el nombre anterior',!!l.joinPrevious,v=>l.joinPrevious=v)
 link.parentElement.className='joinName'
 }
 })
 if(people.length>1){
 const preview=node(body,'output','','tagPreview')
 const show=()=>preview.textContent='TAG  /  '+annotation({source:key},current())
 body.oninput=show;show()
 }
 action(body,'+ Persona',()=>{
 const y=people.length?(people.at(-1).y+boxHeight(people.at(-1),current()))%1600:cap.y+Math.ceil(capHeight(cap)/40)*40
 checkpoint();if(!caps.length){layers.push(cap);cap.visible=true}
 const l=person(key,'',80,y,800,160,key==='dj'?'Skrappa':'Cardinal')
 raise(l);selected=layers.push(l)-1;refresh()
 $('fields').querySelector('.selected textarea').focus()
 })
 }
 bank('tag');node(parent,'h2','Tags')
 layers.filter(l=>l.key==='mark').forEach(l=>field(l))
 layers.filter(l=>l.key==='echo').forEach(l=>field(l,labels[l.source]))
 layers.filter(l=>l.key==='note').forEach(l=>field(l))
 action(parent,'+ Nuevo tag',()=>{
 insert(layer('note','',120,800,320,40,'Suisse',3,0))
 $('fields').querySelector('.selected textarea').focus()
 }).className='addLayer'
 const ornaments=layers.filter(l=>['star','rect'].includes(l.key))
 bank('art');node(parent,'h2','Ornamentos')
 const tray=node(parent,'div','','compact')
 ornaments.forEach((l,i)=>{
 const b=action(tray,l.key==='rect'?'▬':l.shape==='ellipse'?'✺':'✳',()=>{revealArt();selected=layers.indexOf(l);fields();controls();redraw();panel('block')})
 b.title=labels[l.key]+' '+(i+1)
 b.ariaLabel=b.title
 b.classList.toggle('active',item()===l);b.classList.toggle('muted',!l.visible)
 })
 const addOrnament=node(parent,'div','','row')
 for(const key of ['star','rect'])action(addOrnament,'+ '+labels[key],()=>{
 const n=ornaments.length,x=80+(n%5)*160,y=400+(Math.floor(n/5)%7)*160
 insert(key==='star'?star(x,y,240,-1):layer('rect','Rectángulo',x,y,320,160,'',3))
 panel('block')
 })
 bank('media');node(parent,'h2','Imágenes y videos')
 layers.filter(l=>l.key==='media').forEach(l=>field(l,l.filename||'Medio'))
 action(parent,'+ Subir imagen o video',()=>pick('new')).className='addLayer'
 if(root.querySelector('.restoreArt'))root.querySelector('.restoreArt').dataset.bank='art media'
 navigate(unit)
}
function syncText(l,pages=state.pages){
 if(l.copy||!['title','hours'].includes(l.key))return
 for(const p of pages)for(const other of p.layers)if(other!==l&&!other.copy&&other.key===l.key){
 if(!other.text)other.visible=!!l.text
 other.text=l.text
 }
}
$('linked').onchange=()=>{
 checkpoint();state.linked=$('linked').checked
 if(state.linked)current().layers.forEach(l=>syncText(l))
 refresh()
}
let lastTap
function moveStep(l){return boxHeight(l,current())===20?20:40}
function position(l,x,y){
 const step=moveStep(l),grid=v=>Math.round(v/step)*step
 const beforeX=l.x,beforeY=l.y
 l.x=clamp(grid(x),step-boxWidth(l,current())-page*1080,(state.pages.length-page)*1080-step)
 l.y=clamp(grid(y),step-boxHeight(l,current()),1920-step)
 if(l.moveGroup)for(const other of current().layers)if(other.key===l.group){
 other.x+=l.x-beforeX;other.y+=l.y-beforeY
 }
}
function transfer(){
 const l=item()
 if(!l||selected<0)return
 const to=clamp(page+Math.floor(l.x/1080),0,state.pages.length-1)
 if(to===page||l.x<0&&l.x+boxWidth(l,current())>0||['caption','echo','date','place','title','hours','brand'].includes(l.key))return
 current().layers.splice(selected,1)
 l.x+=(page-to)*1080;page=to
 selected=current().layers.push(l)-1
}
function orderButtons(){
 $('earlier').disabled=page===0
 $('later').disabled=page===state.pages.length-1
}
function movePage(direction){
 const next=page+direction
 if(!state.pages[next])return
 checkpoint()
 const [moving]=state.pages.splice(page,1)
 state.pages.splice(next,0,moving)
 page=next;refresh()
 $('strip').children[page].scrollIntoView({block:'nearest',inline:'nearest'})
 message('Slide movido a la posición '+(page+1)+' de '+state.pages.length)
}
$('earlier').onclick=()=>movePage(-1)
$('later').onclick=()=>movePage(1)
function refresh(){
 mobileTools();updateOutput()
 orderButtons()
 if(framing!==item())framing=null
 updatePlayback()
 $('linked').checked=state.linked
 const stage=$('stage'),left=stage.scrollLeft,top=stage.scrollTop
 $('count').textContent='Slide '+(page+1)
 buttons();$('hue').value=state.hue
 $('number').textContent=(page+1)+' / '+state.pages.length
 $('strip').replaceChildren();$('pages').replaceChildren()
 $('remove').disabled=state.pages.length===1
 state.pages.forEach((p,i)=>{
 const el=node($('strip'),'div','','sheet'+(i===page?' current':''))
 const canvas=node(el,'canvas');canvas.width=1080;canvas.height=1920-2*crop()
 node(el,'div','','guide').hidden=!!crop()||!$('safe').checked
 if(i>0)node(el,'div','','guideLine').hidden=!$('safe').checked
 node(el,'div','','box').hidden=true
 action($('pages'),i+1,()=>{page=i;selected=-1;refresh();$('strip').children[i].scrollIntoView({block:'nearest',inline:'nearest'})}).classList.toggle('active',page===i)
 el.onpointerdown=e=>{
 const rect=el.getBoundingClientRect(),x=(e.clientX-rect.left)/scale,y=(e.clientY-rect.top)/scale+crop()
 const hit=scene(i).reverse().find(({l,dx,p})=>{
 const u=x-l.x-dx,v=y-l.y
 if(l.locked||u<0||v<0||u>boxWidth(l,p)||v>boxHeight(l,p))return false
 return l.paper>=0||l.shape!=='ellipse'||(2*u/l.w-1)**2+(2*v/l.h-1)**2<=1
 })
 const now=performance.now()
 if(framing!==state.background||!framing){page=hit?.i??i;selected=hit?.n??-1}
 const l=item()
 if(l?.key==='media'&&lastTap?.l===l&&now-lastTap.time<380)framing=l
 lastTap={l,time:now}
 if(l){
 if(framing!==l)framing=null
 gesture={x:e.clientX,y:e.clientY,ox:l.x,oy:l.y,px:l.px,py:l.py,size:framing&&mediaSize(selected===-2?{...l,w:1080*state.pages.length}:l)}
 el.setPointerCapture(e.pointerId)
 }
 fields();controls();redraw()
 }
 el.onpointermove=e=>{
 if(!gesture||!el.hasPointerCapture(e.pointerId))return
 const l=item(),g=gesture,dx=(e.clientX-g.x)/scale,dy=(e.clientY-g.y)/scale
 if(!g.moved&&Math.hypot(dx,dy)*scale<3)return
 if(!g.moved){checkpoint();g.moved=true;lastTap=null}
 if(framing&&g.size){
 const wx=(selected===-2?1080*state.pages.length:l.w)-g.size.dw,hy=l.h-g.size.dh
 if(Math.abs(wx)>0.1)l.px=clamp(Math.round(g.px+100*dx/wx),0,100)
 if(Math.abs(hy)>0.1)l.py=clamp(Math.round(g.py+100*dy/hy),0,100)
 }else if(selected>=0){
 const x=l.x,y=l.y
 position(l,g.ox+dx,g.oy+dy)
 if(l.x===x&&l.y===y)return
 }
 scheduleRender()
 }
 el.onlostpointercapture=()=>gesture=null
 el.onpointerup=()=>{if(gesture?.moved&&!framing)transfer();gesture=null;syncSelection()}
 })
 fields();controls();fit();stage.scrollLeft=left;stage.scrollTop=top
}
function syncSelection(){
 mobileTools();updateOutput()
 if(item()){panel('block');rackView('edit')}
 orderButtons()
 $('number').textContent=(page+1)+' / '+state.pages.length
 $('count').textContent='Slide '+(page+1)
 Array.from($('strip').children).forEach((el,i)=>{el.classList.toggle('current',page===i);$('pages').children[i].classList.toggle('active',page===i)})
 fields();controls();redraw()
}
function raise(l){l.z=1+Math.max(0,...state.pages.flatMap(p=>p.layers.filter(a=>!a.locked).map(a=>a.z||0)))}
function insert(l){checkpoint();if(!l.font)delete current().textOnly;raise(l);selected=current().layers.push(l)-1;refresh()}
function pick(t){target=t;$('file').value='';$('file').click()}
$('file').onchange=()=>{
 const f=$('file').files[0];if(!f)return
 const id=URL.createObjectURL(f),dest=target,p=current()
 files.set(id,f)
 loadMedia(id,id,f.type.startsWith('video'),()=>{
 if(p!==current())return
 installMedia(dest,id,f.name)
 })
}
function installMedia(dest,id,name){
 if(dest==='bg'){
 checkpoint();state.background=picture(id,0,0,1080,1920);selected=-2
 }else if(dest==='new'){
 checkpoint();const l=picture(id,80,560,680,720);raise(l)
 selected=current().layers.push(l)-1
 }else{checkpoint();dest.id=id}
 delete current().textOnly;panel('block')
 const media=typeof dest==='object'?dest:item()
 media.filename=name;refresh()
}
const activeVideos=new Set()
function updatePlayback(){
 updateOutput()
 const ids=new Set(state.pages.flatMap(p=>p.layers.filter(l=>l.visible).map(l=>l.id)))
 if(state.background)ids.add(state.background.id)
 for(const [id,a] of assets)if(a.videoWidth){
 if(paused||!ids.has(id)){a.pause();activeVideos.delete(a);continue}
 if(activeVideos.has(a))continue
 activeVideos.add(a)
 a.play().catch(()=>{activeVideos.delete(a);message('No se pudo reproducir el video.')})
 }
}
let lastFrame=0
function animate(t){
 if(!exporting&&!paused&&!document.hidden&&t-lastFrame>=40&&activeVideos.size){
 lastFrame=t;scheduleRender()
 }
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
function loadMedia(id,src,video,done){
 const a=video?document.createElement('video'):new Image()
 function ready(){
 assets.set(id,a);done();updatePlayback()
 if(video)message('Video en bucle. Doble clic para encuadrar. El PNG guarda el fotograma actual.')
 }
 a.onerror=()=>message('No se pudo abrir ese archivo.')
 if(video){a.muted=true;a.loop=true;a.playsInline=true;a.preload='auto';a.addEventListener('loadeddata',ready,{once:true})}else a.onload=ready
 a.src=src
}
$('undo').onclick=()=>travel(historyBack,future)
$('redo').onclick=()=>travel(future,historyBack)
$('safe').onchange=refresh
$('format').onchange=refresh
$('random').onclick=()=>{checkpoint();state.hue=(state.hue+50+Math.floor(Math.random()*260))%360;$('hue').value=state.hue;controls();redraw()}
$('hue').onpointerdown=checkpoint;$('hue').onkeydown=checkpoint
$('hue').oninput=()=>{state.hue=+$('hue').value;controls();redraw()}
function add(p){checkpoint();state.pages.splice(++page,0,p);selected=-1;refresh()}
$('add').onclick=()=>{const p=blank();if(state.linked)current().layers.forEach(l=>syncText(l,[p]));add(p)}
$('duplicate').onclick=()=>add(structuredClone(current()))
$('remove').onclick=()=>{checkpoint();state.pages.splice(page,1);page=Math.max(page-1,0);selected=-1;refresh()}
$('plus').onclick=()=>{mag=Math.min(6,mag*1.25);fit()}
$('minus').onclick=()=>{mag=Math.max(.4,mag/1.25);fit()}
$('zoom').onclick=()=>{mag=1;fit()}
$('export').onclick=async()=>{
 await document.fonts.ready
 const offset=crop(),canvas=outputCanvas(offset)
 try{
 draw(canvas,current(),offset)
 const a=document.createElement('a')
 const number=page+1
 a.download=filename()+'.png'
 const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!png)throw Error()
 a.href=URL.createObjectURL(png)
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);message('Slide '+number+' · PNG de '+canvas.width+' × '+canvas.height+' px')
 }catch{message('No se pudo exportar. Abre el editor desde el servidor local.')}
}
function dataURL(file){
 return new Promise((resolve,reject)=>{
 const reader=new FileReader()
 reader.onload=()=>resolve(reader.result)
 reader.onerror=reject
 reader.readAsDataURL(file)
 })
}
$('save').onclick=async()=>{
 $('save').disabled=true
 try{
 const snapshot={state:structuredClone(state),page,media:{},format:crop()}
 const ids=new Set(snapshot.state.pages.flatMap(p=>p.layers.map(l=>l.id)))
 ids.add(snapshot.state.background?.id)
 for(const id of ids)if(id){
 const f=files.get(id)
 snapshot.media[id]=typeof f==='string'?f:await dataURL(f)
 }
 const copy=document.documentElement.cloneNode(true)
 copy.querySelectorAll('#fontPanel label,#fontPanel button').forEach(n=>n.remove())
 for(const id of ['basicFields','choices','mobileOutput','strip','pages','options','fields','rack','palette','inkSetup','bg','status'])copy.querySelector('#'+id).replaceChildren()
 copy.querySelector('#save').disabled=false
 copy.querySelector('#draft').textContent=JSON.stringify(snapshot).replaceAll('<','\\u003c')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['<!doctype html>',copy.outerHTML],{type:'text/html;charset=utf-8'}))
 a.download=filename(snapshot.state,snapshot.page)+'.html'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 message('Abre el HTML descargado para seguir editando. Conserva los medios.')
 }catch{message('No se pudo guardar el proyecto. Prueba con archivos más pequeños.')}
 finally{$('save').disabled=false}
}
const dayNames=['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado']
function weekInfo(iso){
 const d=new Date(iso+'T00:00:00Z'),day=d.getUTCDay()
 d.setUTCDate(d.getUTCDate()+4-(day||7))
 const week=Math.ceil(((d-Date.UTC(d.getUTCFullYear(),0,1))/86400000+1)/7)
 return {week:String(week).padStart(3,'0'),day}
}
function filename(data=state,index=page){
 const dates=data.pages.flatMap(p=>p.layers.filter(l=>l.visible&&l.key==='date').map(l=>l.date||data.date)).sort()
 const {week}=weekInfo(dates[0]||data.date)
 const days=[...new Set((dates.length?dates:[data.date]).map(d=>weekInfo(d).day))]
 const part=days.length===1?dayNames[days[0]]:days.map(i=>dayNames[i].slice(0,3).toUpperCase()).join('-')
 return 'CLNDSTN_'+week+'_'+part+'_'+String(index+1).padStart(2,'0')
}
function fileSettings(parent){node(parent,'output',filename(),'fileLabel')}
function updateNames(){
 const name=filename()
 for(const n of document.querySelectorAll('.fileLabel'))if(n.textContent!==name)n.textContent=name
}
function panel(name){
 document.body.dataset.panel=name
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.tab===name)
 if(name==='block'&&!item())rackView('layers')
 if(name!=='content')$('inspector').scrollTop=0
}
for(const b of $('tabs').children)b.onclick=()=>panel(b.dataset.tab)
panel('content')
function mobileTools(){
 const out=$('mobileOutput');out.replaceChildren()
 node(out,'h2','Slide '+(page+1)+' · '+outputSize(crop()).join(' × ')+' px')
 fileSettings(out)
 const select=$('format').cloneNode(true);select.id='mobileFormat';select.value=$('format').value
 select.onchange=()=>{$('format').value=select.value;refresh()}
 out.append(select)
 for(const [id,title] of [['export','Exportar PNG'],['movie','Exportar video'],['save','Guardar editable']]){
 const btn=action(out,title,()=>$(id).click());btn.id='mobile'+id;btn.className=id==='export'?'accent':''
 if(id!=='save')out.insertBefore(btn,out.querySelector('.fileLabel'))
 }
}
function videos(){
 const all=scene(page).filter(({l})=>l.y+l.h>crop()&&l.y<1920-crop()).map(({l})=>l)
 if(!current().textOnly&&state.background)all.push(state.background)
 return [...new Set(all.map(l=>assets.get(l.id)).filter(a=>a?.videoWidth))]
}
function updateOutput(){
 updateNames()
 const hidden=!videos().length
 $('movie').hidden=hidden
 if($('mobilemovie'))$('mobilemovie').hidden=hidden
}
function downloadBlob(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
let exporting=false
$('movie').onclick=async()=>{
 const clips=videos()
 if(!clips.length||exporting)return
 const offset=crop(),canvas=outputCanvas(offset)
 if(!window.MediaRecorder||!canvas.captureStream)return message('Este navegador no admite grabación de video.')
 const type=['video/mp4;codecs=avc1.42E033','video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 if(!type)return message('No hay un formato de video compatible.')
 const duration=Math.max(...clips.map(a=>a.duration))
 if(!Number.isFinite(duration)||duration<=0)return message('Espera a que cargue la duración del video.')
 const dialog=$('recording'),times=clips.map(a=>a.currentTime),previous=paused
 let stream,recorder,cancelled=false,timer
 const chunks=[]
 exporting=true;paused=true;updatePlayback()
 $('meter').max=duration;$('meter').value=0
 $('progress').textContent='Preparando video sin audio…'
 dialog.showModal()
 const cancel=()=>{cancelled=true;if(recorder?.state==='recording')recorder.stop()}
 $('cancelMovie').onclick=cancel
 dialog.oncancel=e=>{e.preventDefault();cancel()}
 try{
 await document.fonts.ready
 await Promise.all(clips.map(a=>new Promise((resolve,reject)=>{
 if(a.currentTime===0&&!a.seeking)return resolve()
 const timeout=setTimeout(()=>reject(Error('seek')),8000)
 a.addEventListener('seeked',()=>{clearTimeout(timeout);resolve()},{once:true})
 a.currentTime=0
 })))
 if(cancelled)return
 const selectedPage=current(),name=filename()
 stream=canvas.captureStream(30)
 recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:36000000})
 const done=new Promise((resolve,reject)=>{
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 recorder.onstop=resolve
 recorder.onerror=reject
 })
 draw(canvas,selectedPage,offset)
 await Promise.all(clips.map(a=>a.play()))
 if(cancelled)return
 recorder.start()
 const start=performance.now()
 function frame(){
 if(recorder.state!=='recording')return
 const elapsed=(performance.now()-start)/1000
 if(elapsed>=duration){recorder.stop();return}
 draw(canvas,selectedPage,offset)
 $('meter').value=elapsed
 $('progress').textContent='Exportando · '+elapsed.toFixed(1)+' / '+duration.toFixed(1)+' s'
 }
 timer=setInterval(frame,1000/30)
 await done
 if(cancelled)return
 if(!chunks.length)throw Error('empty')
 const ext=type.includes('mp4')?'mp4':'webm'
 downloadBlob(new Blob(chunks,{type:'video/'+ext}),name+'.'+ext)
 message(name+'.'+ext+' · '+canvas.width+' × '+canvas.height+' px · sin audio')
 }catch{message('No se pudo grabar este video en el navegador.')}
 finally{
 clearInterval(timer);stream?.getTracks().forEach(t=>t.stop())
 clips.forEach((a,i)=>{a.pause();a.currentTime=times[i]})
 dialog.close();exporting=false;paused=previous;updatePlayback();redraw()
 if(cancelled)message('Exportación cancelada.')
 }
}

if(draft){
 $('format').value=draft.format
 for(const [id,src] of Object.entries(draft.media)){
 files.set(id,src);loadMedia(id,src,src.startsWith('data:video/'),redraw)
 }
}
document.addEventListener('keydown',e=>{
 if(exporting||$('wizard').open||$('variations').open)return
 if(e.key==='Escape'){framing=null;if(selected===-2)selected=-1;refresh();return}
 if(e.target.matches('input,select,textarea'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
 e.preventDefault();$(e.shiftKey?'redo':'undo').click();return
 }
 const move={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[e.key]
 const l=item()
 if(!move||!l||l.locked||selected<0)return
 e.preventDefault();checkpoint()
 position(l,l.x+move[0]*moveStep(l)/40,l.y+move[1]*moveStep(l)/40);transfer();refresh()
})

// A quick draft uses the same editable layers and undo stack as the studio.
const questions=[
 ['¿Cómo se llama la fiesta?','Ej. Popsada','El título aparecerá en todos los slides.'],
 ['¿Qué día es?','','La fecha define la semana y el nombre del archivo.'],
 ['¿A qué hora empieza?','9PM - Cierre','Puedes incluir la hora de cierre.'],
 ['¿Quién toca?','Nombre del DJ','Separa los nombres con comas o salta este paso.'],
 ['¿Quiénes son las Dolls?','Hunter, Halley…','Separa los nombres con comas. Puedes saltar este paso.']
]
let answers,step
const answer=$('answer')
function showQuestion(){
 const [question,example,hint]=questions[step]
 $('step').textContent='CREAR RÁPIDO   /   '+(step+1)+' DE '+questions.length
 $('question').textContent=question
 answer.type=step===1?'date':'text'
 answer.required=step<3
 answer.placeholder=example
 answer.value=answers[step]
 $('hint').textContent=hint
 $('back').disabled=!step
 $('next').textContent=step===4?'Crear flyer':'Siguiente'
 answer.focus()
 if(step!==1)answer.select()
}
$('guide').onclick=()=>{
 answers=['',draft||historyBack.length||state.date!==initial.date?state.date:new Date().toLocaleDateString('sv-SE'),'9PM - Cierre','',''];step=0
 $('wizard').showModal();showQuestion()
}
$('closeWizard').onclick=()=>$('wizard').close()
$('back').onclick=()=>{answers[step--]=answer.value;showQuestion()}
$('setup').onsubmit=e=>{
 e.preventDefault()
 if(step<3&&!answer.value.trim())return answer.focus()
 answers[step]=answer.value.trim()
 if(step<4){step++;showQuestion();return}
 const [title,date,hours,djs,dolls]=answers
 const pages=[blank()]
 const cover=pages[0]
 Object.assign(cover.layers.find(l=>l.key==='title'),{text:title,visible:true,y:560})
 cover.layers.push(star(560,880,480,4),star(40,1280,480,2),star(560,-160,480,0))
 for(const [key,list] of [['dj',djs],['dolls',dolls]]){
 const names=list.split(',').map(v=>v.trim()).filter(Boolean)
 const size=key==='dj'?3:5
 for(let i=0;i<names.length;i+=size){
 const p=key==='dj'&&!i?cover:blank()
 if(p!==cover){
 pages.push(p)
 Object.assign(p.layers.find(l=>l.key==='title'),{text:title,visible:true,y:240,x:40,h:160,w:480})
 Object.assign(p.layers.find(l=>l.key==='echo'&&l.source==='date'),{x:560})
 Object.assign(p.layers.find(l=>l.key==='hours'),{x:680})
 p.layers.push(star(560,1360,480,-1),layer('brand','CLNDSTN',80,1560,960,80,'Sofa',3,0))
 }
 const y=p===cover?1000:560
 Object.assign(caption(p,key),{x:80,y:y-40,visible:true})
 names.slice(i,i+size).forEach((name,j)=>p.layers.push(person(key,name,80,y+j*200,920,160,j%2?'Suisse':'Cardinal',j%2?4:2,j%2?-1:0)))
 }
 }
 for(const p of pages)p.layers.find(l=>l.key==='hours').text=hours
 for(const p of pages)for(const l of p.layers){
 if(!['title','dj','dolls','hours'].includes(l.key))continue
 while(capHeight(l)>20&&minWidth(l,p)>l.w)l.cap=capHeight(l)-20
 }
 checkpoint()
 state={linked:true,date,pages,hue:state.hue,bg:state.bg,count:state.count,tones:state.tones}
 const seed=1+Array.from(date+title).reduce((n,ch)=>(n*31+ch.codePointAt(0))%999999,0)
 const pending=[]
 for(const [i,p] of pages.entries()){
 const arranged=compose(p,seed,i?1:0,i)??compose(p,seed,2,i)
 if(arranged)pages[i]=arranged
 else pending.push(i+1)
 }
 unit='event';page=0;selected=-1;mag=1
 $('wizard').close();refresh()
 panel(matchMedia('(max-width:880px)').matches?'output':'content')
 $('content').scrollTop=0
 message(pending.length?'Revisa el espacio en slides '+pending.join(', '):'Flyer listo. Deshacer recupera el proyecto anterior.')
}


// Font bytes stay on this origin. Never serialize them into the web editor.
const localFonts={Skrappa:'Skrappa Tight',Suisse:'Suisse Bold',Mark:'Suisse Regular · CLNDSTN®',Cardinal:'Cardinal Light',Sofa:'Sofachrome Light',Extra:'Sofachrome Italic'}
const loadedFonts=new Map()
function fontStore(){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('clndstn-fonts',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('faces')
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>resolve(req.result)
 })
}
function fontOp(db,mode,fn){
 return new Promise((resolve,reject)=>{
 const tx=db.transaction('faces',mode),req=fn(tx.objectStore('faces'))
 tx.oncomplete=()=>resolve(req.result)
 tx.onabort=()=>reject(tx.error)
 })
}
async function loadFonts(){
 const panel=$('fontPanel')
 if(!panel)return
 const db=await fontStore().catch(()=>null)
 const statuses=[]
 async function install(family,bytes){
 const face=await new FontFace(family,bytes).load()
 if(loadedFonts.has(family))document.fonts.delete(loadedFonts.get(family))
 document.fonts.add(face);loadedFonts.set(family,face)
 }
 for(const [family,title] of Object.entries(localFonts)){
 const label=node(panel,'label',title)
 const status=node(label,'small','Sistema')
 statuses.push(status)
 const input=node(label,'input')
 input.type='file';input.accept='.otf,.ttf,.woff,.woff2'
 input.disabled=true
 try{
 const bytes=db&&await fontOp(db,'readonly',s=>s.get(family))
 if(bytes){await install(family,bytes);status.textContent='Guardada'}
 }catch{status.textContent='Recargar'}
 input.disabled=false
 input.onchange=async()=>{
 const f=input.files[0];if(!f)return
 try{
 const bytes=await f.arrayBuffer()
 await install(family,bytes)
 fontRevision++;glyphCache.clear();refresh()
 status.textContent='Solo sesión'
 if(db)try{
 await fontOp(db,'readwrite',s=>s.put(bytes,family))
 status.textContent='Guardada'
 }catch{}
 message(title+' · '+status.textContent)
 }catch{message('No se pudo leer la fuente.')}
 input.value=''
 }
 }
 action(panel,'Olvidar fuentes',async()=>{
 try{if(db)await fontOp(db,'readwrite',s=>s.clear())}
 catch{return message('No se pudo borrar el almacenamiento local.')}
 for(const face of loadedFonts.values())document.fonts.delete(face)
 loadedFonts.clear();fontRevision++;glyphCache.clear()
 for(const status of statuses)status.textContent='Sistema'
 refresh();message('Fuentes eliminadas de este navegador.')
 })
 fontRevision++;glyphCache.clear();refresh()
}

bindVariations()
new ResizeObserver(fit).observe($('stage'))
if($('fontPanel')&&!draft){
 for(const p of state.pages)for(const l of p.layers)if(l.font)while(capHeight(l)>20&&minWidth(l,p)>1080-l.x)l.cap=capHeight(l)-20
}
loadFonts()
refresh()
Promise.all([...fonts,'Extra','Mark'].map(f=>document.fonts.load('200px '+f))).then(()=>{
 fontRevision++;glyphCache.clear();redraw();message('Retícula de 40 px · Paso de 20 px para bloques de esa altura.')
}).catch(()=>message('Faltan fuentes locales. Revisa public/fonts.'))
