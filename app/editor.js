const $=id=>document.getElementById(id)
const assets=new Map()
const draft=JSON.parse($('draft').textContent),files=new Map()
const crop=()=>+$('format').value
let state=draft?.state??structuredClone(initial),page=draft?.page??0,selected=-1,scale=1,mag=1,historyBack=[],future=[],target,gesture
const current=()=>state.pages[page],item=()=>selected===-2?state.background:current().layers[selected]
const slot=i=>paletteSlot(i,state.count||6)
function color(i){
 const index=slot(i)
 if(state.hex&&index===slot(state.bg))return state.hex
 // In Difference the near-black ink is almost transparent. Use a light ink in compact sets.
 const base=state.count===3&&index===1?3:state.count===4&&index===1?4:state.count===5&&index===1?5:index
 return palette(state.hue+(state.tones?.[index]||0))[base]
}
const ground=()=>state.hex||color(state.bg)
const adjustable=()=>inks().filter(i=>i!==slot(state.bg))
function inks(){return Array.from({length:state.count||6},(_,i)=>i)}
function alternate(i,avoid){
 return slot(i)!==slot(avoid)?slot(i):inks().find(n=>n!==slot(avoid))
}
function stops(l,mode=l.gradient){
 const a=slot(l.ink),b=alternate(l.endInk??(a+2)%6,a)
 const c=inks().find(i=>i!==a&&i!==b)
 if(mode==='metal')return [[0,a],[.28,b],[.44,c],[.48,b],[.5,a],[.72,b],[.94,a],[1,c]].reverse().map(([t,i])=>[1-t,i])
 if(mode==='mirror')return [[0,a],[.5,b],[1,a]]
 return [[0,a],[1,b]]
}
const bleed=2 // rounding allowance for glyph edges
const pngScale=5,pngFallback=2,videoScale=1
function outputSize(offset,outputScale=pngScale){
 return [1080*outputScale,(1920-2*offset)*outputScale]
}
function outputCanvas(offset,density=pngScale){
 const canvas=document.createElement('canvas')
 ;[canvas.width,canvas.height]=outputSize(offset,density)
 return canvas
}
function message(t){$('status').textContent=t}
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
 const registered=level==='mark'&&text.endsWith('®')
 if(registered)text=text.slice(0,-1)
 text=supported(c,font,text)
 c.font='1000px '+font+', Arial'
 c.textBaseline='alphabetic'
 c.fontKerning='normal'
 const cap=c.measureText('H').actualBoundingBoxAscent||700
 const k=h/cap
 const amount=level==='mark'?50:trackingSteps[font][level??defaultLevel(font,h)]
 const nativeSpacing='letterSpacing' in c
 if(nativeSpacing)c.letterSpacing=amount+'px'
 const digits=font==='Extra'&&/^\d{2}$/.test(text)
 if(digits&&nativeSpacing)c.letterSpacing='0px'
 const m=c.measureText(text)
 const start=m.actualBoundingBoxLeft
 const base=y+h
 let right=x+k*(start+m.actualBoundingBoxRight+(nativeSpacing?0:amount*(Array.from(text).length-1)))
 let superscript
 if(registered){
 c.save();if(nativeSpacing)c.letterSpacing='0px'
 const r=c.measureText('®')
 const factor=cap*.48/Math.max(1,r.actualBoundingBoxAscent+r.actualBoundingBoxDescent)
 const offset=(right-x)/k+cap*.09
 superscript={factor,offset,base:r.actualBoundingBoxAscent-cap/factor,left:r.actualBoundingBoxLeft}
 right=x+k*(offset+factor*(r.actualBoundingBoxLeft+r.actualBoundingBoxRight))
 c.restore()
 }
 let pair
 if(digits){
 const [a,b]=Array.from(text,ch=>c.measureText(ch))
 const first=a.actualBoundingBoxLeft+a.actualBoundingBoxRight
 const last=b.actualBoundingBoxLeft+b.actualBoundingBoxRight
 const natural=m.actualBoundingBoxLeft+m.actualBoundingBoxRight+amount
 const min=Math.min(natural,Math.max(first+last-.18*cap,natural-.065*cap))
 const width=clamp(w/k,min,natural+Math.min(.48*cap,Math.max(.22*cap,40/k)))
 right=x+k*(bounds?min:width)
 pair=[a.actualBoundingBoxLeft,width-last+b.actualBoundingBoxLeft]
 }
 if(bounds){
 bounds.right=Math.max(bounds.right,right)
 bounds.minimum=Math.max(bounds.minimum,(right-x)*bounds.width/w)
 if(bounds.date)bounds[x?'num':'day']=right-x
 bounds.top=Math.min(bounds.top,base-k*m.actualBoundingBoxAscent+bounds.shift)
 bounds.bottom=Math.max(bounds.bottom,base+k*m.actualBoundingBoxDescent+bounds.shift)
 }else{
 if(paper>=0){c.fillStyle=color(paper);c.fillRect(x,y,w,h)}
 c.translate(x+Math.max(0,w-(right-x))*(digits ? .5 : alignment/100),base);c.scale(k,k)
 c.fillStyle=color(ink)
 if(style?.gradient&&style.gradient!=='solid'){
 const vertical=style.vertical
 const gradient=c.createLinearGradient(0,-cap,vertical?0:(right-x)/k,vertical?0:-cap)
 stops(style).forEach(([pos,i])=>gradient.addColorStop(pos,color(i)))
 c.fillStyle=gradient
 }
 if(pair){c.fillText(text[0],pair[0],0);c.fillText(text[1],pair[1],0)}
 else if(nativeSpacing||!amount)c.fillText(text,start,0)
 else{
 let prefix='',i=0
 for(const ch of text){
 prefix+=ch
 c.fillText(ch,start+c.measureText(prefix).width-c.measureText(ch).width+i++*amount,0)
 }
 }
 }
 if(!bounds&&superscript){
 const {factor,offset,base,left}=superscript
 c.translate(offset,0);c.scale(factor,factor)
 if(nativeSpacing)c.letterSpacing='0px'
 c.fillText('®',left,base)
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
 if(l.override!=null)return l.override
 const key=l.source
 if(key==='motto')return l.lines===2?'A Dancing\nEstablishment':'A Dancing Establishment'
 if(key==='date'||key==='numeric'){
 const [day,,label]=dateParts(p.layers.find(a=>a.key==='date'&&a.visible)?.date||state.date)
 if(key==='numeric')return label.slice(day.length+1)
 return l.lines===2?label.replace(day+' ',day+'\n'):label
 }
 let values=p.layers.filter(a=>a.key===key&&a.text.trim()&&(!a.copy||groups[key]))
 if(!values.length)values=p.layers.filter(a=>a.key===key&&a.text.trim())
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
const logoCache=new WeakMap()
function drawLogo(c,l){
 const image=assets.get(l.id)
 if(!image)return
 if(!l.clean&&l.mode==='original'){c.drawImage(image,0,0,l.w,l.h);return}
 const key=[l.clean,l.mode,l.tolerance,color(l.ink)].join()
 let cached=logoCache.get(image)
 if(cached?.key!==key){
 const mask=document.createElement('canvas')
 const k=Math.min(1,3072/Math.max(image.naturalWidth,image.naturalHeight))
 const w=mask.width=Math.max(1,Math.round(image.naturalWidth*k)),h=mask.height=Math.max(1,Math.round(image.naturalHeight*k))
 const ctx=mask.getContext('2d')
 ctx.drawImage(image,0,0,w,h)
 const frame=ctx.getImageData(0,0,w,h),d=frame.data
 const corners=[0,w-1,w*(h-1),w*h-1].map(i=>d.slice(i*4,i*4+4))
 const distance=(a,b)=>Math.max(...[0,1,2,3].map(i=>Math.abs(a[i]-b[i])))
 const score=a=>corners.filter(b=>distance(a,b)<25).length
 const ref=corners.sort((a,b)=>score(b)-score(a))[0]
 for(let i=0;i<d.length;i+=4){
 if(l.clean&&ref[3]>128){
 const delta=Math.max(Math.abs(d[i]-ref[0]),Math.abs(d[i+1]-ref[1]),Math.abs(d[i+2]-ref[2]))
 d[i+3]*=clamp((delta-l.tolerance)/22,0,1)
 }
 if(l.mode==='bw')d[i]=d[i+1]=d[i+2]=d[i]*.299+d[i+1]*.587+d[i+2]*.114>127?255:0
 }
 ctx.putImageData(frame,0,0)
 if(['ink','black','white'].includes(l.mode)){
 ctx.globalCompositeOperation='source-in'
 ctx.fillStyle=l.mode==='ink'?color(l.ink):l.mode
 ctx.fillRect(0,0,w,h)
 }
 cached={key,mask};logoCache.set(image,cached)
 }
 c.drawImage(cached.mask,0,0,l.w,l.h)
}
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
// Cache only preview pixels. Render exports from the original layer data.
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
 if(l.key==='external'&&!assets.has(l.id))return
 if(l.paper>=0&&slot(l.paper)===slot(l.ink))l={...l,paper:alternate(l.paper,l.ink)}
 const box=l.font?textBounds(l,p):{top:0,bottom:l.h,right:l.w}
 if(l.font){
 const width=typeWidth(l,box.minimum)
 if(box.date)l={...l,numW:gridWidth(box.num)}
 if(width!==l.w){l={...l,w:width};box.right=width}
 }
 const x=l.x+dx
 const margin=l.font?Math.ceil(capHeight(l)*.12)+bleed:bleed
 const left=Math.max(-margin,-x-bleed)
 const top=Math.max(Math.floor(box.top)-margin,-l.y-bleed)
 const w=Math.ceil(Math.min(1080-x+bleed,Math.ceil(box.right)+margin)-left)
 const h=Math.ceil(Math.min(1920-l.y+bleed,Math.ceil(box.bottom)+margin)-top)
 if(w<=0||h<=0)return
 const density=Math.max(1,c.getTransform().a)
 const W=w*density,H=h*density
 const reusable=density===1&&l.key!=='media'&&W*H<=1200000
 const key=reusable&&JSON.stringify([visualKey(source,p),state.hue,state.hex,state.tones,state.count,left,top,W,H])
 const saved=reusable&&rasters.get(source)
 if(saved&&saved.key===key){
 c.drawImage(saved.tile,x+left,l.y+top)
 return
 }
 // Bound the working surface when a layer spans the whole master.
 const rows=density>pngFallback?Math.min(h,192):h
 if(tile.width<W||tile.height<rows*density){
 tile.width=Math.max(W,tile.width);tile.height=Math.max(rows*density,tile.height)
 }
 for(let row=0;row<h;row+=rows){
 const height=Math.min(rows,h-row)
 tileCtx.clearRect(0,0,W,height*density)
 tileCtx.save()
 tileCtx.scale(density,density)
 tileCtx.translate(-l.x-left,-l.y-top-row)
 paint(tileCtx,l,p)
 tileCtx.restore()
 c.drawImage(tile,0,0,W,height*density,x+left,l.y+top+row,w,height)
 }
 if(reusable){
 if(saved){rasters.delete(source);cachedPixels-=saved.size}
 while(cachedPixels+W*H>6000000){
 const first=rasters.keys().next().value
 cachedPixels-=rasters.get(first).size;rasters.delete(first)
 }
 rasters.set(source,{key,size:W*H,tile:snapshot(tile,W,H)})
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
 if(key==='external')drawLogo(c,l)
 else if(key==='media')drawMedia(c,l)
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
 const a=i*Math.PI/24,ux=Math.cos(a),uy=Math.sin(a)
 const radius=1/Math.hypot(ux/rx,uy/ry)
 c.moveTo(0,0);c.lineTo(radius*ux,radius*uy)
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
 c.fillStyle=ground();c.fillRect(0,0,1080,1920)
 c.globalCompositeOperation='difference'
 if(!p.textOnly&&state.background)composite(c,{...state.background,w:1080*state.pages.length},p,-index*1080)
 for(const {l,p:owner,dx} of scene(index,bleed)){
 if(l.key==='external'&&l.mode!=='ink')c.globalCompositeOperation='source-over'
 composite(c,l,owner,dx)
 c.globalCompositeOperation='difference'
 }
 c.globalCompositeOperation='difference';c.fillStyle='#fff';c.beginPath()
 for(let x=0;x<=1080;x+=40)for(let y=0;y<=1920;y+=40){
 c.moveTo(x-5,y-.25);c.lineTo(x-.25,y-.25);c.lineTo(x-.25,y-5)
 c.lineTo(x+.25,y-5);c.lineTo(x+.25,y-.25);c.lineTo(x+5,y-.25)
 c.lineTo(x+5,y+.25);c.lineTo(x+.25,y+.25);c.lineTo(x+.25,y+5)
 c.lineTo(x-.25,y+5);c.lineTo(x-.25,y+.25);c.lineTo(x-5,y+.25);c.closePath()
 }
 c.fill();c.restore()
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
 function apply(){
 l.cap=control.cap
 if(l.font==='Sofa')parent.updateLevel?.()
 scheduleRender()
 }
 range.addEventListener('input',apply)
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
 const dynamic=(!p.textOnly&&state.background)||layers.some(({l})=>l.key==='media'||(l.key==='external'&&!assets.has(l.id)))
 const key=dynamic?null:JSON.stringify([state.hue,state.bg,state.hex,state.tones,state.count,state.date,fontRevision,p.textOnly,layers.map(({l,p,dx})=>[dx,l,l.key==='echo'?annotation(l,p):''])])
 if(dynamic||sheetKeys.get(el)!==key){
 draw(el.querySelector('canvas'),p,crop())
 sheetKeys.set(el,key)
 }
 groupOutline(el,i)
 const box=el.querySelector('.box'),l=item()
 el.classList.toggle('framing',!!framing);box.hidden=!l?.visible||l.locked||selected===-2
 if(!box.hidden)Object.assign(box.style,{left:(l.x+(page-i)*1080)*scale+'px',top:(l.y-crop())*scale+'px',width:boxWidth(l,current())*scale+'px',height:boxHeight(l,current())*scale+'px'})
 })
}
function fit(){
 const stage=$('stage'),height=1920-2*crop()
 $('dimensions').textContent='PNG '+outputSize(crop()).join(' × ')
 const compact=matchMedia('(max-width:880px)').matches
 const inset=compact?16:42
 scale=mag*Math.max(.07,Math.min((stage.clientWidth-inset)/(1080*(compact?1:state.pages.length)),(stage.clientHeight-inset)/height))
 document.querySelectorAll('.sheet').forEach(el=>{el.style.width=1080*scale+'px';el.style.height=height*scale+'px'})
 if(compact&&mag===1)stage.scrollLeft=8+(page+.5)*1080*scale-stage.clientWidth/2
 $('zoom').textContent=Math.round(scale*100)+'%'
 redraw()
}
function checkpoint(){
 historyBack.push(structuredClone({state,page,selected,format:crop()}));if(historyBack.length>50)historyBack.shift()
 future=[];buttons()
}
function buttons(){$('undo').disabled=!historyBack.length;$('redo').disabled=!future.length}
function travel(from,to){
 if(!from.length)return
 to.push(structuredClone({state,page,selected,format:crop()}))
 const previous=from.pop()
 $('format').value=previous.format
 ;({state,page,selected}=previous);refresh();message(from===historyBack?'Cambio deshecho.':'Cambio restaurado.')
}
function node(parent,tag,text='',cls=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=text;parent.append(n);return n
}
function action(parent,title,fn){const b=node(parent,'button',title);b.onclick=fn;return b}
const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
function swatch(i){
 probe.globalCompositeOperation='source-over';probe.fillStyle=ground();probe.fillRect(0,0,1,1)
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
 action(row,'Eliminar',deleteSelection)
}
function deleteSelection(){
 const l=item()
 if(!l||l.locked||gesture)return
 const remove=activeGroup()?multi:new Set([l])
 checkpoint()
 if(selected===-2)delete state.background
 else{
 const p=current()
 p.layers=p.layers.filter(a=>!remove.has(a))
 for(const a of remove)if(groups[a.key]&&!p.layers.some(b=>b.key===a.key)){
 for(const b of p.layers)if(b.group===a.key)b.visible=false
 }
 }
 selected=-1;multi.clear();framing=null;refresh();panel('content')
 message('Selección eliminada · Puedes deshacer el cambio.')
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
 dropdown(panel,'Tintas',{3:'2 tintas',4:'3 tintas',5:'4 tintas',6:'5 tintas'},state.count||6,v=>{state.count=+v;controls()})
 const available=adjustable()
 if(!available.includes(editingInk))editingInk=available[0]
 const row=node(panel,'div','','row')
 for(const i of available){
 const btn=action(row,'',()=>{editingInk=i;controls()})
 btn.style.cssText='padding:0;height:28px;background:'+swatch(i)
 btn.title='Editar tinta '+(available.indexOf(i)+1)
 btn.setAttribute('aria-pressed',i===slot(editingInk))
 }
 const i=slot(editingInk)
 const label=node(panel,'label','Tono de tinta '+(available.indexOf(i)+1))
 const input=node(label,'input')
 Object.assign(input,{type:'range',min:-180,max:180,step:5,value:state.tones?.[i]||0,ariaLabel:'Tono de tinta '+(available.indexOf(i)+1)})
 input.oninput=()=>{
 if(!input.changed){checkpoint();input.changed=true}
 state.tones??=[]
 state.tones[i]=+input.value
 row.children[available.indexOf(i)].style.background=swatch(i)
 controls(false);scheduleRender()
 }
 input.onchange=()=>input.changed=false
 action(panel,'Restablecer tintas',()=>{checkpoint();state.tones=[];state.count=6;controls();redraw()})
}
function syncGround(){
 probe.globalCompositeOperation="source-over";probe.fillStyle=ground()
 probe.fillRect(0,0,1,1)
 const hex='#'+Array.from(probe.getImageData(0,0,1,1).data.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('')
 $('groundColor').value=hex
 if(document.activeElement!==$('groundHex'))$('groundHex').value=hex.toUpperCase()
 $('autoBg').setAttribute('aria-pressed',!state.hex)
}
for(const input of [$('groundColor'),$('groundHex')]){
 input.oninput=()=>{
 const hex=input.value.trim().replace(/^#/,'')
 if(!/^[0-9a-f]{6}$/i.test(hex))return
 if(!input.changed)checkpoint()
 input.changed=true;state.hex='#'+hex
 controls();scheduleRender()
 }
 input.onblur=input.onchange=()=>{input.changed=false;syncGround()}
}
$('autoBg').onclick=()=>{checkpoint();delete state.hex;controls();redraw()}
let editingInk=1
let editPage='Forma',editTarget=null
function controls(rebuild=true){
 if(rebuild)paletteTools()
 rebuildRack()
 $('palette').replaceChildren()
 adjustable().forEach(i=>node($('palette'),'i').style.background=swatch(i))
 const bg=$('bg');bg.replaceChildren()
 syncGround()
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
 if(activeGroup()){
 $('chosen').textContent=multi.size+' bloques'
 node(el,'p','Arrastra la selección o usa las flechas. Shift + clic añade o quita capas.')
 action(el,'Desagrupar selección',()=>{multi.clear();controls();redraw()})
 return
 }
 if(editTarget!==l){editTarget=l;editPage='Forma'}
 const modes=node(el,'div','','editModes')
 for(const mode of selected===-2?['Forma','Tinta']:['Forma','Tinta','Acciones']){
 const key=action(modes,mode,()=>{editPage=mode;controls();$('inspector').scrollTop=0})
 key.setAttribute('aria-pressed',editPage===mode)
 }
 if(l.key==='external'){
 if(editPage==='Forma'){
 const size={w:l.w}
 slider(el,size,'w','Ancho',Math.min(20,l.w),1080,1)
 el.querySelector('input').addEventListener('input',()=>{l.w=size.w;l.h=l.w*l.ratio})
 toggle(el,'Quitar fondo uniforme',l.clean,v=>l.clean=v)
 if(l.clean)slider(el,l,'tolerance','Tolerancia',0,160,1)
 return
 }
 if(editPage==='Tinta'){
 dropdown(el,'Color del logo',{original:'Original',bw:'Blanco y negro',black:'Negro',white:'Blanco',ink:'Tinta de la paleta'},l.mode,v=>{l.mode=v;controls()})
 if(l.mode==='ink')colors(el,l.ink,v=>l.ink=v)
 return
 }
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
 colors(el,stops(l,'linear')[1][1],v=>{if(slot(l.ink)===v)l.ink=stops(l,'linear')[1][1];l.endInk=v})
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
 dropdown(el,'Mostrar',{both:'Día y número',day:'Solo día',number:'Solo número'},l.part||'both',v=>{l.part=v;fields();controls()})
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
 if(l.key==='echo'){
 const label=node(el,'label',l.override==null?'Texto vinculado · '+labels[l.source]:'Texto personalizado')
 const input=node(label,'textarea')
 input.readOnly=l.override==null
 input.value=annotation(l,current())
 if(input.readOnly)action(el,'Personalizar texto y desvincular',()=>{
 checkpoint();l.override=annotation(l,current());controls();el.querySelector('textarea')?.focus()
 })
 input.rows=2
 let started=false
 const restore=action(el,'Volver a vincular',()=>{checkpoint();delete l.override;controls();redraw()})
 restore.hidden=l.override==null
 input.oninput=()=>{
 if(input.readOnly)return
 if(!started){checkpoint();started=true}
 l.override=input.value;restore.hidden=false
 label.firstChild.nodeValue='Texto personalizado'
 rebuildRack();scheduleRender()
 }
 input.onblur=()=>started=false
 }
 if(l.key==='echo'&&l.override==null&&l.source!=='numeric')dropdown(el,'Renglones',{1:'Uno',2:'Dos'},l.lines,v=>{l.lines=+v;controls()})
 if(groups[l.key]||['title','note'].includes(l.key)){
 const options={Skrappa:'WT Skrappa',Cardinal:'Cardinal Photo',Suisse:'Suisse Bold'}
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
let tagsExpanded=false,openTalent=null,lastSelected=null,logosOpen=false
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
 return ({brand:'logo',external:'logo',note:'tag',place:'tag',mark:'tag',echo:'tag',rect:'art',star:'art',media:'media'})[l.key]||'event'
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
 multi.clear();selected=i;fields();controls();redraw();rackView('edit')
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
 function choose(){multi.clear();if(!l.font)revealArt();selected=i;lastSelected=l;for(const n of $('content').querySelectorAll('.field'))n.classList.toggle('selected',n===row);controls();redraw()}
 const check=node(row,'input');check.type='checkbox';check.checked=l.visible;check.ariaLabel=(l.key==='echo'?'Mostrar tag ':'Mostrar ')+title
 check.onchange=()=>{checkpoint();l.visible=check.checked;updatePlayback();updateOutput();choose()}
 node(row,'span',title+(l.copy?' · copia':'')).onclick=()=>{choose();rackView('edit');panel('block')}
 if(l.locked||l.key==='mark'||l.key==='brand'||!l.font||['echo','caption','place'].includes(l.key))return
 const input=node(row,l.key==='date'?'input':'textarea')
 if(l.key==='date'){input.type='date';input.readDate=()=>l.date||state.date;input.onblur=()=>input.value=input.readDate()}
 input.value=l.key==='date'?(l.date||state.date):l.text
 input.rows=input.value.includes('\n')?2:1;input.ariaLabel=groups[l.key]?labels[l.key]+' '+title:title+(l.copy?' · copia':'');input.placeholder=l.key==='note'?'Escribir texto':'Escribir nombre'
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
 l.text=l.key==='note'?input.value:input.value.split('\n').slice(0,2).join('\n')
 if(l.text!==input.value)input.value=l.text
 input.rows=Math.min(6,l.text.split('\n').length)
 if(state.linked)syncText(l)
 }
 l.visible=check.checked=!!input.value.trim();rebuildRack();redraw()
 }
 }
 if(item()!==lastSelected&&['title','date','hours'].includes(item()?.key))$('basic').open=true
 for(const key of ['title','date','hours']){
 const matches=layers.filter(l=>l.key===key)
 matches.forEach(l=>field(l,l.part==='number'?'Número':l.part==='day'?'Día':labels[key],info))
 if(!matches.length)action(info,'+ '+labels[key],()=>{
 const fresh=blank().layers.find(l=>l.key===key)
 if(key==='title')fresh.text='Título'
 fresh.visible=true;insert(fresh)
 })
 }
 fileSettings(info)
 if(current().textOnly)action(parent,'Mostrar medios y formas',()=>{checkpoint();delete current().textOnly;refresh()}).className='restoreArt'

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
 layers.filter(a=>a.key==='external').forEach(a=>field(a,a.filename,body))
 action(body,'+ Logo CLNDSTN',()=>{logosOpen=true;insert(layer('brand','CLNDSTN',80,320+(brands.length%14)*80,480,40,'Sofa',3))})
 action(body,'+ Subir logo',()=>pick('external'))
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
 bank('tag');node(parent,'h2','Texto')
 const extras=parent
 const linked=node(parent,'details','','linkedTags')
 node(linked,'summary','Tags vinculados')
 linked.open=tagsExpanded||['mark','echo','place'].includes(item()?.key)
 linked.ontoggle=()=>{if(linked.isConnected)tagsExpanded=linked.open}
 parent=linked
 for(const key of ['place','mark']){
 const matches=layers.filter(l=>l.key===key)
 matches.forEach(l=>field(l))
 if(!matches.length)action(linked,'+ '+labels[key],()=>insert({...shared().find(l=>l.key===key),visible:true}))
 }
 for(const tag of annotations())if(!layers.some(l=>l.key==='echo'&&l.source===tag.source))action(linked,'+ '+labels[tag.source],()=>insert({...tag,visible:true}))
 layers.filter(l=>l.key==='echo').forEach(l=>field(l,labels[l.source]))
 parent=extras
 layers.filter(l=>l.key==='note').forEach(l=>field(l))
 action(parent,'+ Texto',()=>{
 insert(layer('note','',120,800,320,40,'Suisse',3,0))
 $('fields').querySelector('.selected textarea').focus()
 }).className='addLayer'
 const ornaments=layers.filter(l=>['star','rect'].includes(l.key))
 bank('art');node(parent,'h2','Formas')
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
let multi=new Set()
function activeGroup(){
 if(!multi.has(item())||[...multi].some(l=>!l.visible||!current().layers.includes(l)))multi.clear()
 return multi.size>1
}
function moveMany(l,x,y){
 const group=[...multi]
 const step=group.every(a=>moveStep(a)===20)?20:40
 const delta=(v,min,max)=>clamp(Math.round(v/step),Math.ceil(min/step),Math.floor(max/step))*step
 const dx=delta(x-l.x,Math.max(...group.map(a=>step-boxWidth(a,current())-page*1080-a.x)),Math.min(...group.map(a=>(state.pages.length-page)*1080-step-a.x)))
 const dy=delta(y-l.y,Math.max(...group.map(a=>step-boxHeight(a,current())-a.y)),Math.min(...group.map(a=>1920-step-a.y)))
 for(const a of group){a.x+=dx;a.y+=dy}
}
function groupOutline(el,i){
 const selectedLayers=activeGroup()?[...multi].filter(l=>l!==item()):[]
 const list=el.querySelectorAll('.extraBox')
 selectedLayers.forEach((l,n)=>{
 const box=list[n]||node(el,'div','','box extraBox')
 Object.assign(box.style,{left:(l.x+(page-i)*1080)*scale+'px',top:(l.y-crop())*scale+'px',width:boxWidth(l,current())*scale+'px',height:boxHeight(l,current())*scale+'px'})
 })
 for(let n=selectedLayers.length;n<list.length;n++)list[n].remove()
}
let lastTap
function moveStep(l){return boxHeight(l,current())===20?20:40}
function position(l,x,y){
 if(activeGroup())return moveMany(l,x,y)
 const step=moveStep(l),grid=v=>Math.round(v/step)*step
 const beforeX=l.x,beforeY=l.y
 l.x=clamp(grid(x),step-boxWidth(l,current())-page*1080,(state.pages.length-page)*1080-step)
 l.y=clamp(grid(y),step-boxHeight(l,current()),1920-step)
 if(l.moveGroup)for(const other of current().layers)if(other.key===l.group){
 other.x+=l.x-beforeX;other.y+=l.y-beforeY
 }
}
function transfer(){
 if(activeGroup())return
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
 if(!framing&&hit&&e.shiftKey){
 lastTap=null
 if(page!==hit.i)multi.clear()
 else if(item())multi.add(item())
 page=hit.i
 if(multi.has(hit.l))multi.delete(hit.l);else multi.add(hit.l)
 selected=current().layers.indexOf([...multi].at(-1))
 syncSelection();return
 }
 if(!framing&&!hit){
 lastTap=null
 const keep=e.shiftKey&&page===i&&item()?new Set([...multi,item()]):new Set()
 multi=keep;page=i;selected=current().layers.indexOf([...keep].at(-1))
 gesture={marquee:node(el,'div','','marquee'),x:e.clientX,y:e.clientY,sx:x,sy:y,keep}
 el.setPointerCapture(e.pointerId)
 redraw();return
 }
 if(framing||!multi.has(hit?.l))multi.clear()
 if(framing!==state.background||!framing){page=hit?.i??i;selected=hit?.n??-1}
 const l=item()
 if(!activeGroup()&&l?.key==='media'&&lastTap?.l===l&&now-lastTap.time<380)framing=l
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
 if(!g.moved&&!g.selecting&&Math.hypot(dx,dy)*scale<3)return
 if(g.marquee){
 g.selecting=true
 const x=g.sx+Math.min(dx,0),y=g.sy+Math.min(dy,0),w=Math.abs(dx),h=Math.abs(dy)
 Object.assign(g.marquee.style,{left:x*scale+'px',top:(y-crop())*scale+'px',width:w*scale+'px',height:h*scale+'px'})
 multi=new Set(g.keep)
 for(const {l,p,dx:shift} of scene(i)){
 if(shift||l.locked)continue
 if(l.x<x+w&&l.y<y+h&&l.x+boxWidth(l,p)>x&&l.y+boxHeight(l,p)>y)multi.add(l)
 }
 selected=current().layers.indexOf([...multi].at(-1))
 scheduleRender();return
 }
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
 el.onlostpointercapture=()=>{if(gesture){gesture.marquee?.remove();gesture=null;syncSelection()}}
 el.onpointerup=()=>{if(!gesture)return;gesture.marquee?.remove();if(gesture.moved&&!framing)transfer();gesture=null;syncSelection()}
 })
 fields();controls();fit();if(mag!==1||!matchMedia('(max-width:880px)').matches)stage.scrollLeft=left;stage.scrollTop=top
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
function pick(t){target=t;$('file').accept=t==='external'?'image/png,image/jpeg,image/webp,image/svg+xml':'image/*,video/*';$('file').value='';$('file').click()}
$('file').onchange=()=>{
 const f=$('file').files[0];if(!f)return
 if(target==='external'&&!/^image\//.test(f.type))return message('Elige una imagen para el logo.')
 const id=URL.createObjectURL(f),dest=target,p=current()
 files.set(id,f)
 loadMedia(id,id,f.type.startsWith('video'),()=>{
 if(p!==current())return
 installMedia(dest,id,f.name)
 })
}
function installMedia(dest,id,name){
 if(dest==='external'){
 const a=assets.get(id),ratio=a.naturalHeight/a.naturalWidth
 const width=Math.round(Math.min(400,600/ratio))||1
 insert(layer('external',name,80,480,width,width*ratio,'',2,-1,{filename:name,id,ratio,mode:'original',clean:false,tolerance:24}))
 panel('block');return
 }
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
 return new Promise(resolve=>{
 const a=video?document.createElement('video'):new Image()
 function ready(){
 assets.set(id,a);resolve();done();updatePlayback()
 if(video)message('Video en bucle. Doble clic para encuadrar. El PNG guarda el fotograma actual.')
 }
 a.onerror=()=>{resolve();message('No se pudo abrir ese archivo.')}
 if(video){a.muted=true;a.loop=true;a.playsInline=true;a.preload='auto';a.addEventListener('loadeddata',ready,{once:true})}else a.onload=ready
 a.src=src
 })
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
// Bundle multiple slides as one uncompressed ZIP. PNGs and videos are already compressed.
async function archive(entries){
 const chunks=[],directory=[]
 let offset=0,bytes=0
 const table=Uint32Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)
 return v
 })
 for(const {blob,name} of entries){
 const filename=new TextEncoder().encode(name)
 if(offset+blob.size>0xffff0000)throw Error('El lote supera 4 GB. Exporta menos slides.')
 let crc=-1
 const reader=blob.stream().getReader()
 for(;;){
 const {done,value}=await reader.read()
 if(done)break
 for(const b of value)crc=table[(crc^b)&255]^(crc>>>8)
 }
 const local=new DataView(new ArrayBuffer(30)),central=new DataView(new ArrayBuffer(46))
 local.setUint32(0,0x04034b50,true)
 local.setUint16(4,20,true);local.setUint16(6,2048,true);local.setUint16(12,33,true)
 local.setUint32(14,~crc,true)
 for(const pos of [18,22])local.setUint32(pos,blob.size,true)
 local.setUint16(26,filename.length,true)
 central.setUint32(0,0x02014b50,true);central.setUint16(4,20,true)
 new Uint8Array(central.buffer,6,26).set(new Uint8Array(local.buffer,4))
 central.setUint32(42,offset,true)
 chunks.push(local,filename,blob);directory.push(central,filename)
 offset+=30+filename.length+blob.size;bytes+=46+filename.length
 }
 const end=new DataView(new ArrayBuffer(22))
 end.setUint32(0,0x06054b50,true)
 for(const pos of [8,10])end.setUint16(pos,entries.length,true)
 end.setUint32(12,bytes,true);end.setUint32(16,offset,true)
 return new Blob([...chunks,...directory,end],{type:'application/zip'})
}
// Public browser configuration is injected only into the production web build.
const driveConfig=null
const remoteEnabled=driveConfig&&location.origin==='https://clndstn-flyer-generator.vercel.app'
let remoteAuth,remoteUntil=0,remoteFolder=null,googleReady=null
const driveSession='clndstn-drive-return'
const driveScope='https://www.googleapis.com/auth/drive.file'
function readDriveReturn(){
 if(!remoteEnabled)return
 const args=new URLSearchParams(location.hash.slice(1))
 const callback=args.has('access_token')||args.has('error')
 if(callback)window.history.replaceState(null,'',location.pathname)
 let nonce
 try{nonce=sessionStorage.getItem(driveSession)}catch{return}
 if(!nonce)return
 const valid=callback&&args.get('state')===nonce&&!args.has('error')
 return {nonce,token:valid?args.get('access_token'):null,expires:Number(args.get('expires_in'))}
}
const driveReturn=readDriveReturn()
async function connectHere(pick){
 if(busy||!remoteEnabled)return
 busy=true
 $('folderName').textContent='Guardando el flyer antes de abrir Google…'
 delivery.inert=true
 try{
 const nonce=crypto.randomUUID()
 const snapshot={project:projectSnapshot(),video:videoMode,pick,at:Date.now(),
 slides:Array.from(thumbs.children,b=>b.getAttribute('aria-pressed')==='true')}
 const key='return-'+nonce
 sessionStorage.setItem(driveSession,nonce)
 await templateDB(['projects'],'readwrite',tx=>tx.objectStore('projects').put(snapshot,key))
 const params=new URLSearchParams({client_id:driveConfig.client,redirect_uri:location.origin+'/',
 response_type:'token',scope:driveScope,state:nonce,prompt:'select_account',include_granted_scopes:'false'})
 location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+params)
 }catch{
 try{sessionStorage.removeItem(driveSession)}catch{}
 delivery.inert=false;busy=false
 $('folderName').textContent='No se pudo guardar la sesión local. Prueba Abrir en ventana.'
 }
}
window.addEventListener('pageshow',e=>{
 if(e.persisted&&delivery.inert){
 busy=false;delivery.inert=false;showDestination()
 const nonce=sessionStorage.getItem(driveSession)
 sessionStorage.removeItem(driveSession)
 if(nonce)clearDriveDraft(nonce)
 }
})
function clearDriveDraft(nonce){
 return templateDB(['projects'],'readwrite',tx=>tx.objectStore('projects').delete('return-'+nonce)).catch(()=>{})
}
async function resumeDrive({nonce,token,expires}){
 driveReturn.token=null
 const saved=await readTemplates('projects','return-'+nonce)
 if(!saved){sessionStorage.removeItem(driveSession);return false}
 await openProject(saved.project,true)
 sessionStorage.removeItem(driveSession)
 await clearDriveDraft(nonce)
 chooseFormat(saved.video)
 Array.from(thumbs.children).forEach((b,i)=>b.setAttribute('aria-pressed',!b.disabled&&saved.slides[i]))
 if(token&&expires>60&&Date.now()-saved.at<900000){
 remoteAuth=token;remoteUntil=Date.now()+(expires-60)*1000
 }else{
 showDestination();deliveryCount();delivery.showModal()
 $('folderName').textContent='Flyer recuperado. Google no se conectó. Vuelve a intentarlo.'
 return true
 }
 if(saved.pick||!remoteFolder)await $('cloud').onclick()
 else{showDestination();deliveryCount();delivery.showModal()}
 return true
}
$('driveTab').onclick=()=>remoteAuth&&remoteUntil>Date.now()?$('cloud').onclick():connectHere(true)
function ensureGoogle(){
 if(!googleReady){
 const script=src=>new Promise((resolve,reject)=>{
 const tag=document.createElement('script')
 tag.src=src;tag.onload=resolve;tag.onerror=reject;document.head.append(tag)
 })
 googleReady=script('https://apis.google.com/js/api.js')
 .then(()=>new Promise((resolve,reject)=>gapi.load('picker',{callback:resolve,onerror:reject,timeout:15000,ontimeout:reject})))
 .catch(()=>{googleReady=null;throw Error('No se pudo cargar Google Drive.')})
 }
 return googleReady
}
let popupReady
function preloadPopup(){
 if(!window.google?.accounts?.oauth2){
 popupReady??=new Promise((resolve,reject)=>{
 const tag=document.createElement('script')
 tag.src='https://accounts.google.com/gsi/client';tag.onload=resolve
 tag.onerror=()=>{popupReady=null;reject(Error('Usa Conectar Google Drive en esta pestaña.'))}
 document.head.append(tag)
 })
 return popupReady
 }
 return Promise.resolve()
}
async function authorize(){
 if(remoteAuth&&remoteUntil>Date.now())return
 await preloadPopup()
 return new Promise((resolve,reject)=>{
 const fail=e=>{
 const code=e?.type||e?.error
 const reason={popup_failed_to_open:'Usa el botón de Drive en esta pestaña.',popup_closed:'Se cerró la ventana de Google. Vuelve a conectar.',access_denied:'No se autorizó el acceso a Drive.',invalid_client:'Google no reconoció el cliente web.',origin_mismatch:'Este dominio no está autorizado en Google.'}
 reject(Error(reason[code]||'Drive no se conectó. Puedes descargar el archivo.'))
 }
 google.accounts.oauth2.initTokenClient({
 client_id:driveConfig.client,scope:driveScope,
 include_granted_scopes:false,error_callback:fail,
 callback:r=>{
 if(!r.access_token||r.error)return fail(r)
 remoteAuth=r.access_token;remoteUntil=Date.now()+(Number(r.expires_in)-60)*1000;resolve()
 }
 }).requestAccessToken({prompt:'select_account'})
 })
}
async function driveRequest(path,options={}){
 const r=await fetch('https://www.googleapis.com/'+path,{...options,headers:{...options.headers,Authorization:'Bearer '+remoteAuth}})
 if(r.status===401){remoteAuth=null;remoteUntil=0}
 if(!r.ok)throw Error('No se pudo completar la operación en Drive ('+r.status+').')
 return r.json()
}
async function selectRemoteFolder(){
 await authorize()
 await ensureGoogle()
 if(delivery.open)delivery.close()
 const picker=google.picker
 const view=new picker.DocsView(picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes('application/vnd.google-apps.folder')
 const folder=await new Promise((resolve,reject)=>{
 const ui=new picker.PickerBuilder().setAppId(driveConfig.client.split('-')[0])
 .setDeveloperKey(driveConfig.key).setOAuthToken(remoteAuth).setOrigin(location.origin)
 .addView(view).setTitle('Selecciona Flyers o una carpeta de destino')
 .setCallback(r=>{
 if(r.action==='picked'){ui.dispose();resolve(r.docs[0])}
 if(r.action==='cancel'||r.action==='error'){ui.dispose();reject(Error('No se seleccionó una carpeta.'))}
 }).build()
 ui.setVisible(true)
 })
 if(!/^[\w-]+$/.test(folder.id))throw Error('Carpeta no válida.')
 const info=await driveRequest('drive/v3/files/'+folder.id+'?fields=id,name,capabilities(canAddChildren)&supportsAllDrives=true')
 if(!info.capabilities?.canAddChildren)throw Error('Elige una carpeta con permiso de escritura.')
 remoteFolder={id:info.id,name:info.name}
 await rememberFolder(null)
 await storeRemote()
}
async function storeRemote(){
 showDestination();deliveryCount()
 try{await templateDB(['projects'],'readwrite',tx=>{
 const db=tx.objectStore('projects')
 return remoteFolder?db.put(remoteFolder,'drive-folder'):db.delete('drive-folder')
 })}catch{$('folderName').textContent='Preferencia guardada solo durante esta sesión.'}
}
async function driveFiles(parent,folderName){
 if(!/^[\w-]+$/.test(parent))throw Error('Destino no válido.')
 let q="'"+parent+"' in parents and trashed=false"
 if(folderName)q+=" and mimeType='application/vnd.google-apps.folder' and name='"+folderName+"'"
 const list=[]
 let pageToken=''
 do{
 const params=new URLSearchParams({q,fields:'nextPageToken,files(id,name)',supportsAllDrives:'true',includeItemsFromAllDrives:'true',pageSize:'1000'})
 if(pageToken)params.set('pageToken',pageToken)
 const r=await driveRequest('drive/v3/files?'+params)
 list.push(...r.files);pageToken=r.nextPageToken
 }while(pageToken)
 return list
}
async function uploadBatch(root,entries){
 const name=folderFor(state)
 const [existing]=await driveFiles(root.id,name)
 const dir=existing||await driveRequest('drive/v3/files?supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,parents:[root.id],mimeType:'application/vnd.google-apps.folder'})})
 const used=new Set((await driveFiles(dir.id)).map(a=>a.name))
 for(const entry of entries){
 let filename=entry.name
 for(let i=2;used.has(filename);i++)filename=entry.name.replace(/(\.[^.]+)$/,'_v'+i+'$1')
 const boundary='clndstn_'+crypto.randomUUID()
 const mime=entry.blob.type||'application/octet-stream'
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify({name:filename,parents:[dir.id]}),'\r\n--'+boundary+'\r\nContent-Type: '+mime+'\r\n\r\n',entry.blob,'\r\n--'+boundary+'--\r\n'])
 await driveRequest('upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})
 used.add(filename)
 }
}
$('cloud').onclick=async()=>{
 if(busy)return
 const selectedSlides=Array.from(thumbs.children,b=>b.getAttribute('aria-pressed'))
 busy=true
 $('cloud').disabled=true
 let error
 try{await selectRemoteFolder()}catch(e){error=e.message||'Error al conectar Drive.'}
 finally{busy=false;$('cloud').disabled=false}
 if(!delivery.open)delivery.showModal()
 chooseFormat(videoMode)
 Array.from(thumbs.children).forEach((b,i)=>b.setAttribute('aria-pressed',selectedSlides[i]))
 showDestination();deliveryCount()
 if(error)$('folderName').textContent=error
}

let destination=null
function folderFor(data){
 const dates=data.pages.flatMap(p=>p.layers.filter(l=>l.key==='date'&&l.visible).map(l=>l.date||data.date)).sort()
 return [...new Set((dates.length?dates:[data.date]).map(d=>dayNames[weekInfo(d).day]))].join('-')
}
function showDestination(){
 $('driveTools').hidden=!remoteEnabled&&!window.showDirectoryPicker
 $('driveTab').hidden=!remoteEnabled
 $('driveTab').textContent=remoteFolder?'Cambiar en Drive':'Conectar Google Drive'
 $('cloud').hidden=!remoteEnabled||!!(remoteAuth&&remoteUntil>Date.now())
 $('chooseFolder').hidden=!window.showDirectoryPicker||!!remoteFolder
 $('chooseFolder').textContent=destination?'Cambiar carpeta local':'Carpeta local'
 $('disconnect').hidden=!destination&&!remoteFolder
 const folder=remoteFolder||destination
 $('folderName').textContent=folder?(remoteFolder?'Drive / ':'')+folder.name+' / '+folderFor(state):'Sin carpeta · Descargar al dispositivo'
}
async function rememberFolder(handle){
 destination=handle;showDestination()
 try{await templateDB(['projects'],'readwrite',tx=>{
 const s=tx.objectStore('projects')
 return handle?s.put(handle,'export-folder'):s.delete('export-folder')
 })}catch{$('folderName').textContent='No se pudo guardar esta preferencia para la próxima sesión.'}
}
$('chooseFolder').onclick=async()=>{
 try{await rememberFolder(await window.showDirectoryPicker({id:'flyers',mode:'readwrite'}))}
 catch(e){if(e.name!=='AbortError')$('folderName').textContent='No se pudo abrir la carpeta. Prueba con Chrome en tu Mac.'}
}
$('disconnect').onclick=async()=>{
 remoteFolder=null;remoteAuth=null;remoteUntil=0
 await rememberFolder(null);await storeRemote()
}
async function writeBatch(root,entries){
 const folder=await root.getDirectoryHandle(folderFor(state),{create:true})
 for(const {name,blob} of entries){
 let candidate=name
 for(let n=2;;n++){
 try{await folder.getFileHandle(candidate)}
 catch(e){if(e.name==='NotFoundError')break;throw e}
 candidate=name.replace(/(\.[^.]+)$/,'_v'+n+'$1')
 }
 const file=await folder.getFileHandle(candidate,{create:true})
 const writer=await file.createWritable()
 try{await writer.write(blob);await writer.close()}
 catch(e){await writer.abort().catch(()=>{});throw e}
 }
}
const delivery=$('delivery'),thumbs=$('thumbs')
let videoMode=false,busy=false
function deliveryCount(){
 const chosen=thumbs.querySelectorAll('[aria-pressed=true]').length
 $('deliver').disabled=!chosen
 $('deliver').textContent='Exportar '+chosen+(remoteFolder?' · Drive':chosen>1&&!destination?' · ZIP':'')
}
function chooseFormat(video){
 videoMode=video
 $('pickSlides').hidden=false
 $('imageMode').setAttribute('aria-pressed',!video)
 $('videoMode').setAttribute('aria-pressed',video)
 $('deliveryInfo').textContent=(video?'MP4 · 12 s · 30 fps · Sin audio':'PNG · Selecciona uno o varios slides')+' · '+outputSize(crop(),video?videoScale:pngScale).join(' × ')
 thumbs.replaceChildren()
 const available=state.pages.map((p,i)=>!video||videos(i).length>0)
 state.pages.forEach((p,i)=>{
 const btn=action(thumbs,'',()=>{
 btn.setAttribute('aria-pressed',btn.getAttribute('aria-pressed')!=='true')
 deliveryCount()
 })
 btn.disabled=!available[i]
 btn.setAttribute('aria-pressed',i===(available[page]?page:available.indexOf(true)))
 const preview=node(btn,'canvas')
 preview.width=270;preview.height=(1920-2*crop())/4
 draw(preview,p,crop())
 node(btn,'span','Slide '+(i+1)+(btn.disabled?' · sin video':''))
 })
 deliveryCount()
}
$('export').onclick=async()=>{
 await document.fonts.ready
 $('pickSlides').hidden=true
 thumbs.replaceChildren()
 for(const id of ['imageMode','videoMode'])$(id).removeAttribute('aria-pressed')
 showDestination()
 if(remoteEnabled){
 $('cloud').disabled=true
 preloadPopup().then(()=>$('cloud').disabled=false).catch(()=>$('cloud').hidden=true)
 }
 delivery.showModal()
}
$('dismiss').onclick=()=>delivery.close()
delivery.oncancel=e=>{if(busy)e.preventDefault()}
delivery.onclose=()=>{if(!delivery.open)thumbs.replaceChildren()}
$('imageMode').onclick=()=>chooseFormat(false)
$('videoMode').onclick=()=>chooseFormat(true)
$('allSlides').onclick=()=>{
 const buttons=Array.from(thumbs.querySelectorAll('button:enabled'))
 const select=buttons.some(b=>b.getAttribute('aria-pressed')!=='true')
 for(const b of buttons)b.setAttribute('aria-pressed',select)
 deliveryCount()
}
$('deliver').onclick=async()=>{
 if(busy)return
 const indices=Array.from(thumbs.children).flatMap((b,i)=>b.getAttribute('aria-pressed')==='true'?[i]:[])
 if(!indices.length)return
 if(remoteFolder&&(!remoteAuth||remoteUntil<=Date.now()))return connectHere(false)
 busy=true
 const buttons=Array.from(delivery.querySelectorAll('button:enabled'))
 buttons.forEach(b=>b.disabled=true)
 const entries=[]
 let target=remoteFolder||destination,folderFailed=false
 try{
 if(target&&!remoteFolder)try{
 if(await target.requestPermission({mode:'readwrite'})!=='granted')throw Error()
 }catch{target=null;folderFailed=true}
 for(const index of indices){
 $('deliveryInfo').textContent='Procesando slide '+(index+1)+'…'
 const entry=await (videoMode?renderMovie(index):renderPNG(index))
 if(!entry)return
 entries.push(entry)
 }
 const first=entries[0]
 if(target)try{
 if(remoteFolder){$('deliveryInfo').textContent='Guardando en Google Drive…';await uploadBatch(target,entries)}
 else await writeBatch(target,entries)
 }catch{folderFailed=true;target=null}
 if(!target){
 if(entries.length===1)downloadBlob(first.blob,first.name)
 else downloadBlob(await archive(entries),first.name.replace(/_\d+\.\w+$/,'')+'.zip')
 }
 message((target?'Guardado en '+target.name+'/'+folderFor(state)+' · ':folderFailed?'Falló la carpeta. Descarga de respaldo · ':'')+entries.length+' archivo(s) · '+[...new Set(entries.map(e=>e.size))].join(' / ')+' px'+(entries.some(e=>e.fallback)?' · 2× por memoria disponible':''))
 try{
 const snapshot=projectSnapshot()
 await templateDB(['projects'],'readwrite',tx=>tx.objectStore('projects').put(snapshot,'last-export'))
 }catch{message($('status').textContent+' · No se pudo recordar el flyer. Guarda el HTML.')}
 delivery.close()
 }catch(error){message(error.message||'Error de exportación')}
 finally{
 busy=false;buttons.forEach(b=>b.disabled=false)
 if(delivery.open)$('deliveryInfo').textContent=$('status').textContent
 }
}
async function renderPNG(index){
 try{
 await document.fonts.ready
 const offset=crop(),p=state.pages[index],name=filename(state,index)
 for(const density of [pngScale,pngFallback]){
 let canvas
 try{
 canvas=outputCanvas(offset,density)
 const ctx=canvas.getContext('2d')
 if(!ctx)continue
 draw(canvas,p,offset)
 if(ctx.isContextLost?.()||tileCtx.isContextLost?.()||ctx.getImageData(0,0,1,1).data[3]!==255)continue
 const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!png)continue
 return {blob:png,name:name+'.png',size:canvas.width+' × '+canvas.height,fallback:density<pngScale}
 }catch(error){if(density===pngFallback)throw error}
 finally{
 if(canvas)canvas.width=canvas.height=1
 tile.width=tile.height=1
 }
 }
 throw Error('PNG')
 }catch{throw Error('No se pudo exportar el PNG. Revisa la memoria disponible y los medios.')}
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
 copy.querySelectorAll('#fontPanel label,#fontPanel button,#fontPanel output,#fontPanel input').forEach(n=>n.remove())
 for(const id of ['catalog','basicFields','thumbs','mobileOutput','strip','pages','options','fields','rack','palette','inkSetup','bg','status'])copy.querySelector('#'+id).replaceChildren()
 copy.querySelector('#save').disabled=false
 copy.querySelector('#folderName').textContent=''
 copy.querySelectorAll('script[src*="google"],iframe[src*="google"]').forEach(n=>n.remove())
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
 node(out,'h2','Slide '+(page+1)+' · PNG '+outputSize(crop()).join(' × ')+' px')
 fileSettings(out)
 const select=$('format').cloneNode(true);select.id='mobileFormat';select.value=$('format').value
 select.onchange=()=>{$('format').value=select.value;refresh()}
 out.append(select)
 for(const [id,title] of [['export','Exportar'],['save','Guardar editable']]){
 const btn=action(out,title,()=>$(id).click());btn.id='mobile'+id;btn.className=id==='export'?'accent':''
 if(id!=='save')out.insertBefore(btn,out.querySelector('.fileLabel'))
 }
}
function videos(index=page){
 const all=scene(index).filter(({l})=>l.y+l.h>crop()&&l.y<1920-crop()).map(({l})=>l)
 if(!state.pages[index].textOnly&&state.background)all.push(state.background)
 return [...new Set(all.map(l=>assets.get(l.id)).filter(a=>a?.videoWidth))]
}
function updateOutput(){
 updateNames()
}
function downloadBlob(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
let exporting=false
function seekClip(clip,time){
 if(!clip.seeking&&clip.readyState>=2&&Math.abs(clip.currentTime-time)<0.00001)return Promise.resolve()
 return new Promise((resolve,reject)=>{
 const timeout=setTimeout(fail,15000)
 function done(){
 clearTimeout(timeout)
 clip.removeEventListener('seeked',done);clip.removeEventListener('error',fail)
 resolve()
 }
 function fail(){reject(Error('No se pudo leer un cuadro del video.'));done()}
 clip.addEventListener('seeked',done);clip.addEventListener('error',fail)
 clip.currentTime=time
 })
}
async function renderMovie(index){
 const clips=videos(index)
 if(!clips.length||exporting)return
 const duration=Math.max(...clips.map(a=>a.duration))
 if(!Number.isFinite(duration)||clips.some(a=>!(a.duration>0)))return message('Espera a que cargue el video.')
 if(!window.VideoEncoder||!window.VideoFrame)return message('Para exportar MP4 usa Chrome actualizado en el sitio web.')
 const offset=crop(),canvas=outputCanvas(offset,videoScale)
 const dialog=$('recording'),times=clips.map(a=>a.currentTime),previous=paused
 const fps=30,total=12*fps,stamp=i=>Math.round(i*1000000/fps)
 const {width,height}=canvas
 let encoder,cancelled=false,failure,count=0
 exporting=true;paused=true;updatePlayback()
 $('meter').max=total;$('meter').value=0
 $('progress').textContent='Preparando MP4…'
 dialog.showModal()
 const cancel=()=>{cancelled=true}
 $('cancelMovie').onclick=cancel
 dialog.oncancel=e=>{e.preventDefault();cancel()}
 try{
 await document.fonts.ready
 let config
 for(const codec of ['avc1.640028','avc1.4D0028','avc1.420028']){
 const candidate={codec,width,height,framerate:fps,bitrate:14000000,avc:{format:'avc'}}
 if((await VideoEncoder.isConfigSupported(candidate)).supported){config=candidate;break}
 }
 if(!config)throw Error('Este navegador no admite H.264. Prueba Chrome actualizado.')
 const target=new Mp4Muxer.ArrayBufferTarget()
 const muxer=new Mp4Muxer.Muxer({target,video:{codec:'avc',width,height,frameRate:fps},fastStart:'in-memory'})
 encoder=new VideoEncoder({
 output:(chunk,meta)=>{try{muxer.addVideoChunk(chunk,meta);count++}catch(e){failure=e}},
 error:e=>{failure=e}
 })
 encoder.configure(config)
 for(let i=0;i<total;i++){
 if(cancelled)return
 if(failure)throw failure
 await Promise.all(clips.map(a=>seekClip(a,((i+0.5)/fps)%a.duration)))
 if(cancelled)return
 draw(canvas,state.pages[index],offset)
 const frame=new VideoFrame(canvas,{timestamp:stamp(i),duration:stamp(i+1)-stamp(i)})
 try{encoder.encode(frame,{keyFrame:i%(2*fps)===0})}finally{frame.close()}
 if(encoder.encodeQueueSize>5)await encoder.flush()
 $('meter').value=i+1
 $('progress').textContent='MP4 · Cuadro '+(i+1)+' / '+total
 }
 await encoder.flush()
 if(cancelled)return
 if(failure||count!==total)throw Error('Video incompleto. Intenta exportar de nuevo.')
 muxer.finalize()
 return {blob:new Blob([target.buffer],{type:'video/mp4'}),name:filename(state,index)+'.mp4',size:width+' × '+height}
 }catch(e){message('Error al exportar MP4 · '+e.message)}
 finally{
 if(encoder&&encoder.state!=='closed')encoder.close()
 canvas.width=canvas.height=1
 clips.forEach((a,i)=>{a.currentTime=times[i]})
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
 if(exporting||document.querySelector('dialog[open]')||e.isComposing)return
 if(e.key==='Escape'){multi.clear();framing=null;if(selected===-2)selected=-1;refresh();return}
 if(e.target.isContentEditable||e.target.matches('input:not([type=checkbox],[type=range]),select,textarea'))return
 if(['Delete','Backspace'].includes(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
 if(item()){e.preventDefault();if(!e.repeat)deleteSelection()}
 return
 }
 if(e.target.matches('input'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
 e.preventDefault();$(e.shiftKey?'redo':'undo').click();return
 }
 const move={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[e.key]
 const l=item()
 if(!move||!l||l.locked||selected<0)return
 e.preventDefault();checkpoint()
 position(l,l.x+move[0]*(activeGroup()?40:moveStep(l))/40,l.y+move[1]*(activeGroup()?40:moveStep(l))/40);transfer();refresh()
})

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
const fontFiles={Extra:'Sofachrome_Italic',Mark:'Suisse_Regular',Suisse:'Suisse_Bold',Cardinal:'Cardinal_Light',Skrappa:'Skrappa_Narrow',Sofa:'Sofachrome_Light'}
async function unpackFonts(file){
 if(file.size>8*1024*1024)throw Error('ZIP demasiado grande.')
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer)
 const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true)
 let end=bytes.length-22
 while(end>=0&&u32(end)!==0x06054b50)end--
 if(end<0||u16(end+10)>128)throw Error('ZIP no válido.')
 const result=new Map()
 for(let i=0,p=u32(end+16);i<u16(end+10);i++){
 if(u32(p)!==0x02014b50)throw Error('Directorio ZIP incorrecto.')
 const name=new TextDecoder().decode(bytes.slice(p+46,p+46+u16(p+28))).split('/').pop()
 const family=Object.keys(fontFiles).find(k=>fontFiles[k]+'.woff2'===name)
 if(family){
 const start=u32(p+42),method=u16(p+10),size=u32(p+24)
 if(u32(start)!==0x04034b50||size>1048576||u16(p+8)&1||![0,8].includes(method))throw Error('Formato de ZIP no compatible.')
 const offset=start+30+u16(start+26)+u16(start+28)
 let data=bytes.slice(offset,offset+u32(p+20))
 if(method===8){
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
 data=new Uint8Array(size)
 let pos=0
 for(;;){
 const {done,value}=await reader.read()
 if(done)break
 if(pos+value.length>size){await reader.cancel();throw Error('Fuente demasiado grande.')}
 data.set(value,pos);pos+=value.length
 }
 if(pos!==size)throw Error('Fuente incompleta.')
 }
 if(data.length!==size||new DataView(data.buffer).getUint32(0)!==0x774f4632)throw Error('Fuente incorrecta.')
 result.set(family,data.buffer)
 }
 p+=46+u16(p+28)+u16(p+30)+u16(p+32)
 }
 if(result.size!==6)throw Error('Usa el ZIP con las seis fuentes WOFF2 de CLNDSTN.')
 return result
}
async function loadFonts(){
 const panel=$('fontPanel')
 if(!panel)return
 const db=await fontStore().catch(()=>null)
 const statuses=[]
 const picker=node(panel,'input')
 picker.type='file';picker.accept='.zip,application/zip';picker.hidden=true
 const importButton=action(panel,'Importar ZIP de fuentes',()=>picker.click())
 const result=node(panel,'output')
 picker.onchange=async()=>{
 const file=picker.files[0]
 if(!file)return
 importButton.disabled=true
 try{
 const pack=await unpackFonts(file)
 const faces=await Promise.all([...pack].map(async([family,bytes])=>[family,await new FontFace(family,bytes).load()]))
 let saved=false
 if(db)try{
 await fontOp(db,'readwrite',s=>{let request;for(const [name,bytes] of pack)request=s.put(bytes,name);return request})
 saved=true
 }catch{}
 for(const [family,face] of faces){
 if(loadedFonts.has(family))document.fonts.delete(loadedFonts.get(family))
 document.fonts.add(face);loadedFonts.set(family,face)
 }
 for(const status of statuses)status.textContent=saved?'Guardada':'Solo sesión'
 fontRevision++;glyphCache.clear();refresh()
 result.textContent=saved?'6 fuentes guardadas en este navegador.':'6 fuentes activas solo durante esta sesión.'
 }catch(error){result.textContent=error.name==='Error'?error.message:'No se pudo abrir el ZIP de fuentes.'}
 finally{picker.value='';importButton.disabled=false}
 }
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
 result.textContent='';loadedFonts.clear();fontRevision++;glyphCache.clear()
 for(const status of statuses)status.textContent='Sistema'
 refresh();message('Fuentes eliminadas de este navegador.')
 })
 fontRevision++;glyphCache.clear();refresh()
}


// Keep library previews separate so browsing never reads every saved video.
const library=$('library'),catalog=$('catalog'),notice=$('libraryStatus')
let savingTemplate=false
async function templateDB(stores,mode,operation){
 const db=await new Promise((resolve,reject)=>{
 const req=indexedDB.open('clndstn-templates',1)
 req.onupgradeneeded=()=>{for(const name of ['cards','projects'])req.result.createObjectStore(name)}
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>resolve(req.result)
 })
 try{
 return await new Promise((resolve,reject)=>{
 const tx=db.transaction(stores,mode)
 tx.onabort=()=>reject(tx.error)
 try{
 const request=operation(tx)
 tx.oncomplete=()=>resolve(request?.result)
 }catch(error){tx.abort();reject(error)}
 })
 }finally{db.close()}
}
const readTemplates=(store,key)=>templateDB([store],'readonly',tx=>key?tx.objectStore(store).get(key):tx.objectStore(store).getAll())
function writeTemplate(id,card,project){
 return templateDB(['cards','projects'],'readwrite',tx=>{
 const meta=tx.objectStore('cards'),body=tx.objectStore('projects')
 if(!card){meta.delete(id);body.delete(id);return}
 meta.put(card,id)
 if(project)body.put(project,id)
 })
}
function projectSnapshot(){
 const ids=new Set(state.pages.flatMap(p=>p.layers.map(l=>l.id)))
 ids.add(state.background?.id)
 const media=[]
 for(const key of ids)if(key){
 const file=files.get(key)
 if(!file)throw Error('Falta un medio. Vuelve a cargarlo antes de guardar.')
 media.push([key,file])
 }
 return {version:1,state:structuredClone(state),page,format:crop(),media}
}
async function saveTemplate(name,id=crypto.randomUUID()){
 const snapshot=projectSnapshot()
 const preview=document.createElement('canvas')
 preview.width=180;preview.height=(1920-2*crop())/6
 draw(preview,state.pages[0],crop())
 const card={id,name,updated:Date.now(),count:state.pages.length,format:crop(),src:preview.toDataURL('image/png')}
 await writeTemplate(id,card,snapshot)
 $('templateName').value=''
}
async function useTemplate(id){
 return openProject(await readTemplates('projects',id))
}
function openProject(project,resume=false){
 const pending=[]
 if(project?.version!==1)throw Error('No se pudo abrir esta plantilla.')
 const map=new Map()
 for(const [key,file] of project.media){
 const src=typeof file==='string'?file:URL.createObjectURL(file)
 const fresh=typeof file==='string'?crypto.randomUUID():src
 map.set(key,fresh);files.set(fresh,file)
 pending.push(loadMedia(fresh,src,typeof file==='string'?file.startsWith('data:video/'):file.type.startsWith('video/'),redraw))
 }
 if(!resume)checkpoint()
 state=project.state;page=project.page;selected=-1;multi.clear();framing=null
 for(const layer of [...state.pages.flatMap(p=>p.layers),state.background])if(layer?.id)layer.id=map.get(layer.id)
 $('format').value=project.format
 if(!resume)library.close()
 refresh();panel('content');navigate('event')
 if(resume)return Promise.all(pending)
 message('Copia abierta · Deshacer recupera el flyer anterior.')
}
async function libraryTask(fn,success=''){
 if(savingTemplate)return
 savingTemplate=true;notice.textContent='Procesando…'
 $('libraryBody').inert=true
 try{
 await fn()
 if(!library.open)return
 const cards=await readTemplates('cards')
 catalog.replaceChildren()
 notice.textContent=success||(!cards.length?'Guarda tu primer diseño para reutilizarlo.':'')
 for(const card of cards.sort((a,b)=>b.updated-a.updated)){
 const {id,name}=card
 const row=node(catalog,'article')
 const image=node(row,'img');image.src=card.src;image.alt=''
 const info=node(row,'div')
 node(info,'h3',name)
 node(info,'small',(card.format?'Post':'Story')+' · '+card.count+' slide'+(card.count===1?'':'s')+' · '+new Date(card.updated).toLocaleDateString('es-MX'))
 action(info,'Usar copia',()=>libraryTask(()=>useTemplate(id))).className='accent'
 const more=node(info,'details')
 node(more,'summary','Administrar')
 action(more,'Actualizar con el flyer actual',()=>{
 if(confirm('¿Reemplazar «'+name+'» con el flyer actual?'))libraryTask(()=>saveTemplate(name,id),'Plantilla actualizada.')
 })
 action(more,'Renombrar',()=>{
 const next=prompt('Nombre de la plantilla',name)?.trim()
 if(next)libraryTask(()=>writeTemplate(id,{...card,name:next.slice(0,64)}),'Nombre actualizado.')
 })
 action(more,'Eliminar',()=>{
 if(confirm('¿Eliminar «'+name+'» de este dispositivo?'))libraryTask(()=>writeTemplate(id,null),'Plantilla eliminada.')
 })
 }
 }catch(error){
 notice.textContent=error.name==='QuotaExceededError'?'Espacio insuficiente. Libera espacio o guarda un HTML.':error.name==='Error'?error.message:'No se pudo acceder a las plantillas. Revisa el almacenamiento del navegador.'
 }finally{savingTemplate=false;$('libraryBody').inert=false}
}
$('templates').onclick=()=>{
 library.showModal()
 libraryTask(()=>document.fonts.ready)
}
$('newTemplate').onsubmit=e=>{
 e.preventDefault()
 const name=$('templateName').value.trim()
 if(name)libraryTask(()=>saveTemplate(name),'Plantilla guardada.')
}
$('closeLibrary').onclick=()=>library.close()
library.oncancel=e=>{if(savingTemplate)e.preventDefault()}
library.onclose=()=>catalog.replaceChildren()

new ResizeObserver(fit).observe($('stage'))
async function startStudio(){
 document.querySelector('main').inert=true
 try{
 if(remoteEnabled)remoteFolder=await readTemplates('projects','drive-folder').catch(()=>null)
 if(!remoteFolder&&window.showDirectoryPicker)destination=await readTemplates('projects','export-folder').catch(()=>null)
 await loadFonts()
 await Promise.all([...fonts,'Extra','Mark'].map(f=>document.fonts.load('200px '+f)))
 fontRevision++;glyphCache.clear()
 if(driveReturn&&await resumeDrive(driveReturn))return
 const recent=!draft&&await readTemplates('projects','last-export').catch(()=>null)
 if(recent){openProject(recent,true);message('Último flyer exportado · Recuperado de este navegador.');return}
 message('Shift + clic para sumar bloques · Arrastra desde un espacio vacío para seleccionar.')
 }catch{message('No se pudieron recuperar todas las fuentes o el último flyer.')}
 finally{document.querySelector('main').inert=false;refresh()}
}
startStudio()
