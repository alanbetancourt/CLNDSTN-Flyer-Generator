const $=id=>document.getElementById(id)
const assets=new Map(),sample=new Image()
assets.set('sample',sample)
const draft=JSON.parse($('draft').textContent),files=new Map()
const crop=()=>+$('format').value
let state=draft?.state??structuredClone(initial),page=draft?.page??0,selected=-1,scale=1,mag=1,historyBack=[],future=[],target,gesture
const current=()=>state.pages[page],item=()=>selected===-2?state.background:current().layers[selected]
const color=i=>palette(state.hue)[i]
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
function drawText(c,text,font,x,y,w,h,ink,paper=-1,tracking=0){
 if(!text.trim())return
 c.save()
 text=supported(c,font,text)
 c.font='200px '+font+', Arial';c.fontKerning='normal'
 const measure=()=>{
 const m=c.measureText(text)
 return {m,width:m.actualBoundingBoxLeft+m.actualBoundingBoxRight||m.width||1,height:m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||200}
 }
 const natural=measure()
 const auto=(w*natural.height/h-natural.width)/Math.max(1,Array.from(text).length-1)
 c.letterSpacing=(clamp(auto,-5,8)+tracking*2)+'px'
 const {m,width,height}=measure(),k=Math.min(w/width,h/height)
 if(paper>=0){c.fillStyle=color(paper);c.fillRect(x,y,w,h)}
 c.translate(x,y+(h-height*k)/2)
 c.scale(k,k)
 c.fillStyle=color(ink);c.fillText(text,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
 c.restore()
}
function annotation(l,p){
 const key=l.source
 if(key==='date'){
 const [day,,label]=dateParts(state.date)
 return l.lines===2?label.replace(day+' ',day+'\n'):label
 }
 let values=p.layers.filter(a=>a.key===key&&a.text.trim())
 if(!values.length)values=state.pages.flatMap(s=>s.layers.filter(a=>a.key===key&&a.text.trim()))
 const names=[...new Set(values.map(a=>a.text.trim().replace(/\n/g,' ')))]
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
 const {key,font,w,h,ink,paper,tracking}=l
 let text=key==='echo'?annotation(l,p):l.text
 if(key==='place'&&l.format===2){
 text.split('|').forEach((col,i)=>col.split('\n').forEach((line,j)=>drawText(c,line,font,i*w/2,j*20,w/2,20,ink,paper)))
 return
 }
 let rows=text.split('\n')
 if(groups[key]&&l.secondary!=='normal'){
 const [first,...last]=rows.length===1?text.split(' '):rows
 rows=last.length&&l.secondary==='small'?[first,last.join(' ')]:[first]
 }
 const small=groups[key]&&l.secondary==='small'&&rows.length>1
 const unit=['note','echo','caption','place'].includes(key)?20:h/rows.length
 rows.forEach((row,i)=>drawText(c,row,font,0,small?(i?h*.75:0):i*unit,w,small?h*(i?.25:.75):unit,ink,paper,tracking))
}
function mediaSize(l){
 const a=assets.get(l.id),iw=a?.videoWidth||a?.naturalWidth,ih=a?.videoHeight||a?.naturalHeight
 if(!iw||!ih)return
 const k=Math.max(l.w/iw,l.h/ih)*l.scale/100
 return {a,dw:iw*k,dh:ih*k}
}
const buffer=document.createElement('canvas')
function drawMedia(c,l){
 const size=mediaSize(l)
 if(!size)return
 const {a,dw,dh}=size,{w,h,dots}=l,dx=(w-dw)*l.px/100,dy=(h-dh)*l.py/100
 c.globalAlpha=l.alpha/100;c.globalCompositeOperation=l.blend
 const fx='contrast('+l.contrast+'%) invert('+(l.invert?1:0)+')'
 if(l.filter!=='dots'){
 c.filter=fx+(l.filter==='mono'?' grayscale(1)':l.filter==='tone'?' grayscale(1) contrast(1.4)':' hue-rotate('+state.hue+'deg)')
 c.drawImage(a,dx,dy,dw,dh)
 if(l.filter==='tone'){
 c.filter='none';c.globalCompositeOperation='multiply';c.fillStyle=color(l.ink);c.fillRect(0,0,w,h)
 }
 return
 }
 const cols=Math.ceil(w/dots),rows=Math.ceil(h/dots)
 buffer.width=cols;buffer.height=rows
 const b=buffer.getContext('2d',{willReadFrequently:true})
 b.filter=fx;b.drawImage(a,dx/dots,dy/dots,dw/dots,dh/dots)
 const data=b.getImageData(0,0,cols,rows).data
 if(l.paper>=0){c.fillStyle=color(l.paper);c.fillRect(0,0,w,h)}
 c.fillStyle=color(l.ink);c.beginPath()
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
 const p=4*(j*cols+i),v=(data[p]*.299+data[p+1]*.587+data[p+2]*.114)/255
 const r=dots*.68*(1-v)*data[p+3]/255,x=(i+.5)*dots,y=(j+.5)*dots
 c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2)
 }
 c.fill()
}
function paint(c,l,p){
 const {w,h,key,font,ink,paper}=l
 c.save();c.translate(l.x,l.y)
 if(l.extendPaper&&paper>=0){c.fillStyle=color(paper);c.fillRect(0,0,w,1920-l.y)}
 c.beginPath()
 if(l.shape==='ellipse')c.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2)
 else c.rect(0,0,w,h)
 c.clip()
 if(key==='media')drawMedia(c,l)
 else if(key==='star'){
 if(paper>=0){c.fillStyle=color(paper);c.fillRect(0,0,w,h)}
 c.translate(w/2,h/2);c.scale(w/480,w/480)
 c.strokeStyle=color(ink);c.lineWidth=1.3
 c.beginPath()
 for(let i=0;i<48;i++){c.moveTo(0,0);c.lineTo(0,360);c.rotate(Math.PI/24)}c.stroke()
 const g=c.createRadialGradient(0,0,0,0,0,52)
 g.addColorStop(0,color(ink));g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-52,-52,104,104)
 }else if(key==='date'){
 const [day,num]=dateParts(state.date)
 drawText(c,day,font,0,0,w*.66,h,ink,paper,l.tracking)
 drawText(c,num,'Extra',w*.66,0,w*.34,h,0,2)
 }else typeset(c,l,p)
 c.restore()
}
function scene(index){
 const result=[]
 state.pages.forEach((p,i)=>p.layers.forEach((l,n)=>{
 const dx=(i-index)*1080
 if(l.visible&&l.x+dx<1080&&l.x+dx+l.w>0&&(l.key!=='echo'||annotation(l,p).trim()))result.push({p,i,l,n,dx})
 }))
 return result.sort((a,b)=>(a.l.z||0)-(b.l.z||0))
}
function draw(canvas,p,offset=0){
 const c=canvas.getContext('2d'),index=state.pages.indexOf(p)
 c.save();c.translate(0,-offset)
 c.fillStyle=color(state.bg);c.fillRect(0,0,1080,1920)
 if(state.background){
 c.save();c.translate(-index*1080,0)
 paint(c,{...state.background,w:1080*state.pages.length},p);c.restore()
 }
 for(const {l,p:owner,dx} of scene(index)){
 c.save();c.translate(dx,0);paint(c,l,owner);c.restore()
 }
 c.globalCompositeOperation='difference';c.fillStyle='#ffffff90'
 for(let x=0;x<=1080;x+=40)for(let y=0;y<=1920;y+=40){
 c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5)
 }
 c.restore()
}
function redraw(){
 document.querySelectorAll('.sheet').forEach((el,i)=>{
 draw(el.querySelector('canvas'),state.pages[i],crop())
 const box=el.querySelector('.box'),l=item()
 el.classList.toggle('framing',!!framing);box.hidden=!l?.visible||selected===-2
 if(!box.hidden)Object.assign(box.style,{left:(l.x+(page-i)*1080)*scale+'px',top:(l.y-crop())*scale+'px',width:l.w*scale+'px',height:l.h*scale+'px'})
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
 input.oninput=()=>{if(!input.changed){checkpoint();input.changed=true}l[key]=+input.value;if(l.key==='star')l.h=l.w;label.firstChild.nodeValue=title+' · '+l[key];redraw()}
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
 const choices=([1,5].includes(l.ink)?[2,3,4]:[0,1,5]).filter(i=>i!==l.ink&&i!==l.paper&&i!==l.last)
 l.paper=choices[Math.floor(Math.random()*choices.length)]??1;l.last=undefined
}
function controls(){
 $('palette').replaceChildren()
 palette(state.hue).forEach(v=>node($('palette'),'i').style.background=v)
 const bg=$('bg');bg.replaceChildren()
 colors(bg,state.bg,v=>state.bg=v)
 action(bg,'Subir fondo',()=>pick('bg'))
 action(bg,'Video de prueba',()=>demo('bg'))
 if(state.background){
 action(bg,'Editar fondo',()=>{selected=-2;framing=state.background;refresh()})
 action(bg,'Quitar fondo',()=>{checkpoint();delete state.background;selected=-1;refresh()})
 }
 const el=$('options'),l=item()
 if(framing!==l)framing=null
 el.replaceChildren();$('chosen').textContent=selected===-2?'Fondo común':l?labels[l.key]:'Selecciona un bloque'
 if(!l)return
 if(l.key==='media'){
 action(el,'Reemplazar archivo',()=>pick(l))
 action(el,framing?'Terminar encuadre':'Editar encuadre',()=>{framing=framing?null:l;refresh()})
 if(framing)node(el,'small','Arrastra el contenido. Usa Zoom para ampliar. Esc para salir.')
 slider(el,l,'scale','Zoom',100,400,1)
 slider(el,l,'px','Encuadre X',0,100,1);slider(el,l,'py','Encuadre Y',0,100,1)
 dropdown(el,'Filtro',{original:'Original',mono:'Blanco y negro',tone:'Tinta',dots:'Semitono'},l.filter,v=>{l.filter=v;if(v==='tone'&&l.ink===1)l.ink=2;controls()})
 if(l.filter==='dots')slider(el,l,'dots','Tamaño del punto',4,40,2)
 slider(el,l,'contrast','Contraste',50,300,5)
 toggle(el,'Invertir',l.invert,v=>l.invert=v)
 if(assets.get(l.id)?.videoWidth)action(el,paused?'Reproducir videos':'Pausar videos',()=>{paused=!paused;updatePlayback();controls()})
 const more=node(el,'details');node(more,'summary','Ajustes avanzados')
 dropdown(more,'Fusión',{'source-over':'Normal',difference:'Diferencia',exclusion:'Exclusión',overlay:'Superponer',multiply:'Multiplicar',screen:'Trama'},l.blend,v=>l.blend=v)
 slider(more,l,'alpha','Opacidad',0,100,1)
 }
 if(l.key==='star'){
 dropdown(el,'Forma',{square:'Recuadro',ellipse:'Elipse'},l.shape,v=>l.shape=v)
 slider(el,l,'w','Tamaño',40,1920,40)
 }
 if(l.key==='caption')toggle(el,'Mover con el grupo',!!l.moveGroup,v=>l.moveGroup=v)
 if(l.key==='place')dropdown(el,'Dirección',{0:'1 · Calle primero',1:'2 · Club primero',2:'3 · Dos columnas'},l.format,v=>{l.format=+v;l.text=addresses[v]})
 if(l.key==='echo')dropdown(el,'Renglones',{1:'Uno',2:'Dos'},l.lines,v=>l.lines=+v)
 if(groups[l.key]||l.key==='title'){
 const options=l.key==='title'?{Skrappa:'WT Skrappa',Cardinal:'Cardinal Photo'}:{Cardinal:'Cardinal Photo',Suisse:'Suisse Bold'}
 if(l.key==='dj')options.Skrappa='WT Skrappa'
 dropdown(el,'Tipografía',options,l.font,v=>l.font=v)
 if(groups[l.key])dropdown(el,'Segundo nombre',{normal:'Normal',small:'Más pequeño',hide:'Oculto'},l.secondary,v=>l.secondary=v)
 }
 if(l.font)slider(el,l,'tracking','Tracking',-4,10,1)
 if(l.key!=='media'||['dots','tone'].includes(l.filter)){
 node(el,'small','Tinta');colors(el,l.ink,v=>l.ink=v)
 if(l.filter!=='tone'){
 toggle(el,'Highlight',l.paper>=0,on=>{if(on)highlight(l);else{l.last=l.paper;l.paper=-1}})
 if(l.paper>=0){
 colors(el,l.paper,v=>l.paper=v)
 action(el,'Otro color',()=>{checkpoint();highlight(l);controls();redraw()})
 }
 }}
 if(selected===-2)return
 if(l.key!=='star'){
 slider(el,l,'w','Ancho',40,1080*state.pages.length,40)
 if(!['note','echo','caption','place'].includes(l.key))slider(el,l,'h','Alto',40,1920,40)
 }
 const row=node(el,'div','','row')
 for(const [label,dir] of [['Atrás',-1],['Adelante',1]]){
 action(row,label,()=>{checkpoint();l.z=dir+Math[dir>0?'max':'min'](...state.pages.flatMap(p=>p.layers.map(a=>a.z||0)));refresh()})
 }
 if(groups[l.key]||['media','star','note'].includes(l.key))
 action(el,'Quitar bloque',()=>{checkpoint();current().layers.splice(selected,1)
 if(groups[l.key]&&!current().layers.some(a=>a.key===l.key))caption(current(),l.key).visible=false
 selected=-1;refresh()})
}
function fields(){
 const parent=$('fields');parent.replaceChildren()
 const layers=current().layers
 function field(l,title=labels[l.key]){
 const i=layers.indexOf(l)
 const row=node(parent,'div','','field'+(i===selected?' selected':''))
 function choose(){selected=i;for(const n of parent.querySelectorAll('.field'))n.classList.toggle('selected',n===row);controls();redraw()}
 const check=node(row,'input');check.type='checkbox';check.checked=l.visible;check.ariaLabel='Mostrar '+title
 check.onchange=()=>{checkpoint();l.visible=check.checked;updatePlayback();choose()}
 node(row,'span',title).onclick=choose
 if(!l.font||['echo','caption','place'].includes(l.key))return
 const input=node(row,l.key==='date'?'input':'textarea')
 if(l.key==='date'){input.type='date';input.onblur=()=>input.value=state.date}
 input.value=l.key==='date'?state.date:l.text
 input.rows=input.value.includes('\n')?2:1;input.ariaLabel=title;input.placeholder='Escribir nombre'
 let started=false;input.onfocus=()=>{choose();started=false}
 input.oninput=()=>{
 if(l.key==='date'&&!input.value)return
 if(!started){checkpoint();started=true}
 if(l.key==='date')state.date=input.value
 else{
 l.text=input.value.split('\n').slice(0,2).join('\n')
 if(l.text!==input.value)input.value=l.text
 input.rows=l.text.includes('\n')?2:1
 if(state.linked)syncText(l)
 }
 l.visible=check.checked=!!input.value.trim();redraw()
 }
 }
 for(const key of ['title','date','hours','place','brand'])layers.filter(l=>l.key===key).forEach(l=>field(l))
 for(const key of Object.keys(groups)){
 const people=layers.filter(l=>l.key===key),cap=caption(current(),key)
 const row=node(parent,'div','','group')
 toggle(row,labels[key],cap.visible||people.some(l=>l.visible),v=>{cap.visible=v;people.forEach(l=>l.visible=v)})
 action(row,'+ Persona',()=>{
 const y=people.length?(people.at(-1).y+people.at(-1).h)%1600:cap.y+40
 checkpoint();cap.visible=true
 const l=person(key,'',80,y,800,160,key==='dj'?'Skrappa':'Cardinal')
 raise(l);selected=layers.push(l)-1;refresh()
 $('fields').querySelector('.selected textarea').focus()
 })
 if(people.length||cap.visible)field(cap,'Etiqueta · '+groups[key])
 people.forEach((l,i)=>field(l,labels[key]+' '+(i+1)))
 }
 node(parent,'h2','Anotaciones · 20 px')
 layers.filter(l=>l.key==='echo').forEach(l=>field(l,'Repetir '+labels[l.source]))
 layers.filter(l=>l.key==='note').forEach(l=>field(l))
 node(parent,'h2','Destellos y medios')
 for(const key of ['star','media'])layers.filter(l=>l.key===key).forEach((l,i)=>field(l,labels[key]+' '+(i+1)))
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
let lastTap
function position(l,x,y){
 const beforeX=l.x,beforeY=l.y
 l.x=clamp(snap(x),40-l.w-page*1080,(state.pages.length-page)*1080-40)
 l.y=clamp(snap(y),40-l.h,1880)
 if(l.moveGroup)for(const other of current().layers)if(other.key===l.group){
 other.x+=l.x-beforeX;other.y+=l.y-beforeY
 }
}
function transfer(){
 const l=item()
 if(!l||selected<0)return
 const to=clamp(page+Math.floor(l.x/1080),0,state.pages.length-1)
 if(to===page||l.x<0&&l.x+l.w>0||['caption','echo','date','place','title','hours','brand'].includes(l.key))return
 current().layers.splice(selected,1)
 l.x+=(page-to)*1080;page=to
 selected=current().layers.push(l)-1
}
function refresh(){
 if(framing!==item())framing=null
 updatePlayback()
 $('linked').checked=state.linked
 $('safe').disabled=!!crop()
 $('count').textContent='Slide '+(page+1)
 buttons();$('hue').value=state.hue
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
 const hit=scene(i).reverse().find(({l,dx})=>x>=l.x+dx&&x<=l.x+dx+l.w&&y>=l.y&&y<=l.y+l.h)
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
 position(l,g.ox+dx,g.oy+dy)
 }
 redraw()
 }
 el.onlostpointercapture=()=>gesture=null
 el.onpointerup=()=>{if(gesture?.moved&&!framing)transfer();gesture=null;refresh()}
 })
 fields();controls();fit()
}
function raise(l){l.z=1+Math.max(0,...state.pages.flatMap(p=>p.layers.map(a=>a.z||0)))}
function insert(l){checkpoint();raise(l);selected=current().layers.push(l)-1;refresh()}
function pick(t){target=t;$('file').value='';$('file').click()}
$('file').onchange=()=>{
 const f=$('file').files[0];if(!f)return
 const id=URL.createObjectURL(f),dest=target,p=current()
 files.set(id,f)
 loadMedia(id,id,f.type.startsWith('video'),()=>{
 if(p!==current())return
 installMedia(dest,id)
 })
}
function installMedia(dest,id){
 if(dest==='bg'){
 checkpoint();state.background=picture(id,0,0,1080,1920);selected=-2
 }else if(dest==='new'){
 checkpoint();const l=picture(id,80,560,680,720);raise(l)
 selected=current().layers.push(l)-1
 }else{checkpoint();dest.id=id}
 if(id==='demo')Object.assign(item(),{filter:'dots',ink:1,paper:2,dots:12,scale:120,alpha:dest==='bg'?35:100})
 refresh()
}
const demoSrc='../public/assets/demo-local.mp4'
function demo(dest){
 if(assets.has('demo'))return installMedia(dest,'demo')
 const src=demoSrc
 if(!src)return message('Agrega el clip local y vuelve a compilar.')
 loadMedia('demo',src,true,()=>installMedia(dest,'demo'))
}
const activeVideos=new Set()
function updatePlayback(){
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
 if(activeVideos.size&&t-lastFrame>=40){lastFrame=t;redraw()}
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
$('demo').onclick=()=>demo('new')
$('media').onclick=()=>pick('new')
$('star').onclick=()=>insert(star(320,600,480,-1))
$('note').onclick=()=>insert(layer('note','Anotación',120,800,320,40,'Suisse',3,1))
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
 ids.add(snapshot.state.background?.id)
 for(const id of ids)if(id&&id!=='sample'&&id!=='demo'){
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
 if(state.background?.id==='demo'||state.pages.some(p=>p.layers.some(l=>l.id==='demo')))loadMedia('demo',demoSrc,true,redraw)
 for(const [id,src] of Object.entries(draft.media)){
 files.set(id,src);loadMedia(id,src,src.startsWith('data:video/'),redraw)
 }
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){framing=null;if(selected===-2)selected=-1;refresh();return}
 if(e.target.matches('input,select,textarea'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
 e.preventDefault();$(e.shiftKey?'redo':'undo').click();return
 }
 const move={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[e.key]
 const l=item()
 if(!move||!l||selected<0)return
 e.preventDefault();checkpoint()
 position(l,l.x+move[0],l.y+move[1]);transfer();refresh()
})
new ResizeObserver(fit).observe($('stage'))
sample.onload=redraw
sample.onerror=()=>message('Falta el recorte de referencia local.')
sample.src='../public/assets/popsada-local.jpg'
refresh()
Promise.all([...fonts,'Extra'].map(f=>document.fonts.load('200px '+f))).then(()=>{
 glyphCache.clear();redraw();message('Arrastra sobre la retícula de 40 px. Se exporta el slide seleccionado.')
}).catch(()=>message('Faltan fuentes locales. Revisa public/fonts.'))
