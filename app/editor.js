const $=id=>document.getElementById(id)
const assets=new Map(),sample=new Image()
assets.set('sample',sample)
const draft=JSON.parse($('draft').textContent),files=new Map()
const crop=()=>+$('format').value
let state=draft?.state??structuredClone(initial),page=draft?.page??0,selected=-1,scale=1,mag=1,historyBack=[],future=[],target,gesture
const current=()=>state.pages[page],item=()=>current().layers[selected]
const color=i=>palette(state.hue)[i]
const message=t=>$('status').textContent=t
function drawText(c,text,font,x,y,w,h,ink,paper=-1,skew=0){
 if(!text)return
 if(paper>=0){c.fillStyle=color(paper);c.fillRect(x,y,w,h)}
 c.save()
 c.font='200px '+font+', Arial'
 const m=c.measureText(text),height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||200
 const width=m.actualBoundingBoxLeft+m.actualBoundingBoxRight||m.width||1
 c.translate(x,y+h)
 c.transform(1,0,-skew,1,0,0)
 c.scale((w-skew*h)/width,h/height)
 c.fillStyle=color(ink)
 c.fillText(text,m.actualBoundingBoxLeft,-m.actualBoundingBoxDescent)
 c.restore()
}
const buffer=document.createElement('canvas')
function drawMedia(c,l){
 const a=assets.get(l.id)
 if(!a)return
 const iw=a.videoWidth||a.naturalWidth,ih=a.videoHeight||a.naturalHeight
 if(!iw||!ih)return
 const {w,h,dots}=l,k=Math.max(w/iw,h/ih)*l.scale/100
 const dw=iw*k,dh=ih*k,dx=(w-dw)*l.px/100,dy=(h-dh)*l.py/100
 if(!dots){
 c.filter='hue-rotate('+state.hue+'deg)'
 c.drawImage(a,dx,dy,dw,dh)
 return
 }
 const cols=Math.ceil(w/dots),rows=Math.ceil(h/dots)
 buffer.width=cols;buffer.height=rows
 const b=buffer.getContext('2d',{willReadFrequently:true})
 b.drawImage(a,dx/dots,dy/dots,dw/dots,dh/dots)
 const data=b.getImageData(0,0,cols,rows).data
 c.fillStyle=color(l.paper<0?0:l.paper);c.fillRect(0,0,w,h)
 c.fillStyle=color(l.ink);c.beginPath()
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
 const p=4*(j*cols+i),v=(data[p]*.299+data[p+1]*.587+data[p+2]*.114)/255
 const r=dots*.68*(1-v),x=(i+.5)*dots,y=(j+.5)*dots
 c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2)
 }
 c.fill()
}
function paint(c,l){
 const {w,h,key,font,ink,paper,text}=l
 c.save();c.translate(l.x,l.y)
 if(l.extendPaper&&paper>=0){c.globalAlpha=l.alpha/100;c.fillStyle=color(paper);c.fillRect(0,0,w,1920-l.y)}
 c.beginPath();c.rect(0,0,w,h);c.clip()
 c.globalAlpha=l.alpha/100;c.globalCompositeOperation=l.blend
 if(key==='media')drawMedia(c,l)
 else if(key==='star'){
 if(paper>=0){c.save();c.globalCompositeOperation='source-over';c.fillStyle=color(paper);c.fillRect(0,0,w,h);c.restore()}
 c.translate(w/2,h/2);c.strokeStyle=color(ink);c.lineWidth=1.3
 c.beginPath()
 for(let i=0;i<48;i++){c.moveTo(0,0);c.lineTo(w,h);c.rotate(Math.PI/24)}c.stroke()
 const g=c.createRadialGradient(0,0,0,0,0,52)
 g.addColorStop(0,color(ink));g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-52,-52,104,104)
 }else if(key==='date'){
 const [day,num,label]=dateParts(state.date)
 drawText(c,label,'Suisse',0,0,w*.55,h/3,3,paper)
 drawText(c,day,font,w*.29,h/3,w*.46,h*2/3,ink)
 drawText(c,num,'Extra',w*.76,h/3,w*.24,h*2/3,0,2,0)
 }else if(['dolls','gogxs','host','dj'].includes(key)){
 const names=text.split(',').map(s=>s.trim()).filter(Boolean)
 const cap=Math.min(40,h*.21),unit=(h-cap)/names.length
 drawText(c,labels[key],'Suisse',0,0,Math.min(160,w),cap,3,1)
 names.forEach((s,i)=>{
 const styles=key==='dolls'&&l.poster&&l.alternate
 const [left,right,fg,bg]=styles?[
 [120,120,ink,paper],[140,120,4,-1],[120,120,1,3],[0,0,1,-1],[80,80,0,2]
 ][i%5]:[0,0,ink,paper]
 drawText(c,s,styles&&i%2?'Suisse':font,left*w/920,cap+i*unit,(920-left-right)*w/920,unit,fg,bg)
 })
 }else drawText(c,text,font,0,0,w,h,ink,paper)
 c.restore()
}
function draw(canvas,p,offset=0){
 const c=canvas.getContext('2d')
 c.save();c.translate(0,-offset)
 c.fillStyle=color(p.bg);c.fillRect(0,0,1080,1920)
 for(const l of p.layers)if(l.visible&&(l.text.trim()||l.key==='date'))paint(c,l)
 if(state.grid){
 c.globalCompositeOperation='difference';c.fillStyle='#ffffff70'
 for(let x=0;x<=1080;x+=20)for(let y=0;y<=1920;y+=20){
 c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5)
 }}
 c.restore()
}
function redraw(){
 document.querySelectorAll('.sheet').forEach((el,i)=>{
 draw(el.querySelector('canvas'),state.pages[i],crop())
 const box=el.querySelector('.box'),l=item()
 box.hidden=!(i===page&&l?.visible)
 if(!box.hidden)Object.assign(box.style,{left:l.x*scale+'px',top:(l.y-crop())*scale+'px',width:l.w*scale+'px',height:l.h*scale+'px'})
 })
}
function fit(){
 const stage=$('stage'),height=1920-2*crop()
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
 ;({state,page,selected}=from.pop());refresh()
}
function node(parent,tag,text='',cls=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=text;parent.append(n);return n
}
function action(parent,title,fn){const b=node(parent,'button',title);b.onclick=fn;return b}
function colors(parent,value,change,none=false){
 const row=node(parent,'div','','row')
 for(let i=none?-1:0;i<6;i++){
 const b=action(row,i<0?'×':'',()=>{checkpoint();change(i);controls();redraw()})
 b.title=i<0?'Transparente':'Color '+(i+1)
 b.style.cssText='padding:0;height:26px;background:'+(color(i)||'transparent')+(i===value?';outline:2px solid white':'')
 }
}
function slider(parent,l,key,title,min,max,step){
 const label=node(parent,'label',title+' · '+l[key])
 const input=node(label,'input');Object.assign(input,{type:'range',min,max,step,value:l[key]})
 input.onpointerdown=()=>input.changed=false;input.onchange=()=>input.changed=false
 input.oninput=()=>{if(!input.changed){checkpoint();input.changed=true}l[key]=+input.value;label.firstChild.nodeValue=title+' · '+l[key];redraw()}
}
function dropdown(parent,label,values,value,callback){
 const sel=node(node(parent,'label',label),'select')
 for(const [id,title] of Object.entries(values))sel.add(new Option(title,id))
 sel.value=value;sel.onchange=()=>{checkpoint();callback(sel.value);redraw()}
}
function controls(){
 $('palette').replaceChildren()
 palette(state.hue).forEach(v=>node($('palette'),'i').style.background=v)
 $('bg').replaceChildren();colors($('bg'),current().bg,v=>current().bg=v)
 action($('bg'),'Subir fondo',()=>pick('bg'))
 const el=$('options'),l=item()
 el.replaceChildren();$('chosen').textContent=l?labels[l.key]:'Selecciona un bloque'
 if(!l)return
 if(l.key==='media'){
 action(el,'Reemplazar archivo',()=>pick(l))
 slider(el,l,'scale','Zoom',100,400,1)
 slider(el,l,'px','Encuadre X',0,100,1);slider(el,l,'py','Encuadre Y',0,100,1)
 slider(el,l,'dots','Semitono · 0 desactiva',0,44,4)
 }
 if(l.poster)dropdown(el,'Composición',{poster:'Popsada',uniform:'Uniforme'},l.alternate?'poster':'uniform',v=>l.alternate=v==='poster')
 if(l.font)dropdown(el,'Tipografía',{Cardinal:'Cardinal Photo',Skrappa:'WT Skrappa',Suisse:'Suisse Antique',Sofa:'Sofachrome',Extra:'Sofa ExtraLight It'},l.font,v=>l.font=v)
 node(el,'small','Tinta');colors(el,l.ink,v=>l.ink=v)
 node(el,'small','Fondo del bloque');colors(el,l.paper,v=>l.paper=v,true)
 dropdown(el,'Fusión',{'source-over':'Normal',difference:'Diferencia',exclusion:'Exclusión',overlay:'Superponer',multiply:'Multiplicar',screen:'Trama'},l.blend,v=>l.blend=v)
 slider(el,l,'alpha','Opacidad',0,100,1)
 for(const [key,title,max] of [['w','Ancho',1080],['h','Alto',1920]])slider(el,l,key,title,20,max,20)
 const row=node(el,'div','','row')
 for(const [label,dir] of [['Atrás',-1],['Adelante',1]]){
 action(row,label,()=>{checkpoint();const a=current().layers;a.splice(selected,1);selected=clamp(selected+dir,0,a.length);a.splice(selected,0,l);refresh()})
 }
 action(el,'Quitar bloque',()=>{checkpoint();current().layers.splice(selected,1);selected=-1;refresh()})
}
function fields(){
 const parent=$('fields');parent.replaceChildren()
 const list=current().layers.map((l,i)=>({l,i})).sort((a,b)=>Object.keys(labels).indexOf(a.l.key)-Object.keys(labels).indexOf(b.l.key))
 for(const {l,i} of list){
 const row=node(parent,'div','','field'+(i===selected?' selected':''))
 function choose(){selected=i;for(const n of parent.children)n.classList.toggle('selected',n===row);controls();redraw()}
 const check=node(row,'input');check.type='checkbox';check.checked=l.visible;check.ariaLabel='Mostrar '+labels[l.key]
 check.onchange=()=>{checkpoint();l.visible=check.checked;choose()}
 node(row,'span',labels[l.key]).onclick=choose
 if(!l.font)continue
 const input=node(row,'input')
 if(l.key==='date')input.type='date'
 input.value=l.key==='date'?state.date:l.text
 if(l.key==='date')input.onblur=()=>input.value=state.date
 input.placeholder=['dolls','host','dj','gogxs'].includes(l.key)?'Nombres separados por comas':'Agregar '+labels[l.key].toLowerCase()
 input.ariaLabel=labels[l.key];let started=false;input.onfocus=()=>{choose();started=false}
 input.oninput=()=>{
 if(l.key==='date'&&!input.value)return
 if(!started){checkpoint();started=true}
 if(l.key==='date')state.date=input.value
 else{l.text=input.value;if(state.linked)syncText(l)}
 l.visible=check.checked=!!input.value.trim();redraw()
 }
 }
}
function syncText(l,pages=state.pages){
 if(!['title','hours'].includes(l.key))return
 for(const p of pages)for(const other of p.layers)if(other!==l&&other.key===l.key){
 if(!other.text)other.visible=!!l.text
 other.text=l.text
 }
}
$('linked').onchange=()=>{
 checkpoint();state.linked=$('linked').checked
 if(state.linked)current().layers.forEach(l=>syncText(l))
 refresh()
}
function refresh(){
 $('linked').checked=state.linked
 $('safe').disabled=!!crop()
 $('count').textContent='Slide '+(page+1)
 buttons();$('grid').checked=state.grid;$('hue').value=state.hue
 $('number').textContent=(page+1)+' / '+state.pages.length
 $('strip').replaceChildren();$('pages').replaceChildren()
 $('remove').disabled=state.pages.length===1
 state.pages.forEach((p,i)=>{
 const el=node($('strip'),'div','','sheet'+(i===page?' current':''))
 const canvas=node(el,'canvas');canvas.width=1080;canvas.height=1920-2*crop()
 node(el,'div','','guide').hidden=!!crop()||!$('safe').checked
 node(el,'div','','box').hidden=true
 action($('pages'),i+1,()=>{page=i;selected=-1;refresh();$('strip').children[i].scrollIntoView({block:'nearest',inline:'nearest'})}).classList.toggle('active',page===i)
 el.onpointerdown=e=>{
 const rect=el.getBoundingClientRect(),x=(e.clientX-rect.left)/scale,y=(e.clientY-rect.top)/scale+crop()
 page=i;selected=p.layers.findLastIndex(l=>l.visible&&x>=l.x&&x<=l.x+l.w&&y>=l.y&&y<=l.y+l.h)
 if(item()){gesture={x:e.clientX,y:e.clientY,ox:item().x,oy:item().y};el.setPointerCapture(e.pointerId)}
 fields();controls();redraw()
 }
 el.onpointermove=e=>{
 if(!gesture||!el.hasPointerCapture(e.pointerId))return
 const l=item(),g=gesture
 const x=clamp(snap(g.ox+(e.clientX-g.x)/scale),20-l.w,1060)
 const y=clamp(snap(g.oy+(e.clientY-g.y)/scale),20-l.h,1900)
 if(x===l.x&&y===l.y)return
 if(!g.moved){checkpoint();g.moved=true}
 l.x=x;l.y=y;redraw()
 }
 el.onlostpointercapture=()=>gesture=null
 el.onpointerup=()=>{gesture=null;refresh()}
 })
 fields();controls();fit()
}
function insert(l){checkpoint();selected=current().layers.push(l)-1;refresh()}
function pick(t){target=t;$('file').value='';$('file').click()}
$('file').onchange=()=>{
 const f=$('file').files[0];if(!f)return
 const id=URL.createObjectURL(f),dest=target,p=current()
 files.set(id,f)
 loadMedia(id,id,f.type.startsWith('video'),()=>{
 if(p!==current())return
 if(dest==='bg'){
 checkpoint();p.layers=p.layers.filter(l=>!l.background)
 p.layers.unshift({...picture(id,0,0,1080,1920),background:true});selected=0;refresh()
 }else if(dest==='new')insert(picture(id,80,580,680,720))
 else{checkpoint();dest.id=id;refresh()}
 })
}
function loadMedia(id,src,video,done){
 const a=video?document.createElement('video'):new Image()
 function ready(){
 assets.set(id,a);done()
 if(video){
 message('Video en bucle. El PNG guarda el fotograma actual.')
 a.play().catch(()=>message('El navegador no pudo reproducir el video.'))
 function frame(){if(state.pages.some(s=>s.layers.some(l=>l.id===id&&l.visible)))redraw();if(!a.paused)a.requestVideoFrameCallback?.(frame)}
 a.requestVideoFrameCallback?.(frame)
 }
 }
 a.onerror=()=>message('No se pudo abrir ese archivo.')
 if(video){a.muted=true;a.loop=true;a.playsInline=true;a.addEventListener('loadeddata',ready,{once:true})}else a.onload=ready
 a.src=src
}
$('media').onclick=()=>pick('new')
$('star').onclick=()=>insert(star(300,600,480,480,-1))
$('note').onclick=()=>insert(layer('note','Anotación',120,800,320,60,'Suisse',3,1))
$('undo').onclick=()=>travel(historyBack,future)
$('redo').onclick=()=>travel(future,historyBack)
$('grid').onchange=()=>{checkpoint();state.grid=$('grid').checked;redraw()}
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
 const canvas=document.createElement('canvas'),offset=+$('format').value
 canvas.width=1080;canvas.height=1920-offset*2
 try{
 draw(canvas,current(),offset)
 const a=document.createElement('a')
 const number=page+1
 a.download='CLNDSTN_'+state.date+'_'+number+'_'+canvas.height+'.png'
 const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!png)throw Error()
 a.href=URL.createObjectURL(png)
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);message('Slide '+number+' · PNG de 1080 × '+canvas.height+' px')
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
 for(const id of ids)if(id&&id!=='sample'){
 const f=files.get(id)
 snapshot.media[id]=typeof f==='string'?f:await dataURL(f)
 }
 const copy=document.documentElement.cloneNode(true)
 for(const id of ['strip','pages','options','fields','palette','bg','status'])copy.querySelector('#'+id).replaceChildren()
 copy.querySelector('#save').disabled=false
 copy.querySelector('#draft').textContent=JSON.stringify(snapshot).replaceAll('<','\\u003c')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['<!doctype html>',copy.outerHTML],{type:'text/html;charset=utf-8'}))
 a.download='CLNDSTN_'+snapshot.state.date+'_editable.html'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 message('Abre el HTML descargado para seguir editando. Incluye las fuentes y los medios.')
 }catch{message('No se pudo guardar el proyecto. Prueba con archivos más pequeños.')}
 finally{$('save').disabled=false}
}
if(draft){
 $('format').value=draft.format
 for(const [id,src] of Object.entries(draft.media)){
 files.set(id,src);loadMedia(id,src,src.startsWith('data:video/'),redraw)
 }
}
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,select,textarea'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
 e.preventDefault();$(e.shiftKey?'redo':'undo').click();return
 }
 const move={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key]
 const l=item()
 if(!move||!l)return
 e.preventDefault();checkpoint()
 l.x=clamp(l.x+move[0],20-l.w,1060);l.y=clamp(l.y+move[1],20-l.h,1900);redraw()
})
new ResizeObserver(fit).observe($('stage'))
sample.onload=redraw
sample.onerror=()=>message('Falta el recorte de referencia local.')
sample.src='../public/assets/popsada-local.jpg'
refresh()
Promise.all([...fonts,'Extra'].map(f=>document.fonts.load('200px '+f))).then(()=>{
 redraw();message('Arrastra sobre la retícula de 20 px. Se exporta el slide seleccionado.')
}).catch(()=>message('Faltan fuentes locales. Revisa public/fonts.'))
