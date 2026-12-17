// Reproducible Canvas graphics. A full cycle is six seconds.
function sequence(seed){
 let x=seed>>>0
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
const cycle=2*Math.PI
let motionTime=0
function graphic(kind,x=80,y=640,w=920,h=640,seed=1){
 return layer('fx','Gráfico',x,y,w,h,'',3,-1,{kind,seed,intensity:65,density:40,motion:false,z:-10})
}
function paintGraphic(c,l){
 const {w,h,kind,seed,density:n}=l,r=sequence(seed),power=l.intensity/100
 const t=(l.motion?motionTime*cycle/6:0)+r()*cycle
 const ink=color(l.ink),accent=color((l.ink+2)%6)
 c.lineWidth=Math.max(1.6,w/430)
 c.strokeStyle=ink;c.fillStyle=ink
 if(kind==='orbit'){
 c.translate(w/2,h/2)
 const radius=.46*Math.min(w,h)
 for(let i=0;i<n;i++){
 const a=cycle*i/n
 c.save()
 c.rotate(a+t*.5)
 c.translate(radius*power*.24*Math.sin(3*a+2*t),0)
 c.beginPath()
 c.ellipse(0,0,radius*(.82+.16*Math.sin(2*a+t)),radius*(.42+.34*power*Math.cos(a*4+t)),0,0,cycle)
 c.strokeStyle=i%7?ink:accent;c.stroke()
 if(!(i%5)){c.fillStyle=accent;c.fillRect(radius*.81,-4,8,8)}
 c.restore()
 }
 }else if(kind==='moire'){
 for(let k=0;k<2;k++){
 c.beginPath()
 for(let i=-12;i<=n+12;i++){
 for(let j=0;j<=100;j++){
 const x=j/100,y=i/n
 const v=y+power*(.17*Math.sin(x*7+t+y*4+k*.8)+.1*Math.cos(10*x-2*t+5*y+k))
 if(j)c.lineTo(w*x,v*h);else c.moveTo(0,v*h)
 }
 }
 c.strokeStyle=k?accent:ink;c.stroke()
 }
 }else{
 // Horizontal slices of a displaced signal, with chromatic offsets.
 const rows=n*4
 for(let i=0;i<rows;i++){
 const v=i/rows,height=h/rows
 const gate=Math.sin(Math.floor(v*19)*14+t*3+seed)
 const shift=power*(gate>.55 ? .36*(r()-.5):.04*Math.sin(t+v*40))
 const width=w*(.11+.36*Math.abs(Math.sin(v*6+t))+.15*r())
 const left=w*(.5+shift+.15*Math.sin(v*12-t))-width/2
 c.fillStyle=accent;c.fillRect(left+power*w*.06,v*h,width,height*.68)
 c.fillStyle=ink;c.fillRect(left,v*h,width,height*.72)
 if(r()<.28)c.fillRect(r()*w,v*h,r()*w*.25,2)
 }
 }
}
function motionOn(index){
 return scene(index).some(({l})=>l.key==='fx'&&l.motion&&l.y+l.h>crop()&&l.y<1920-crop())
}
const effects={orbit:'Órbita',moire:'Moiré',glitch:'Glitch'}
function effectControls(el,l){
 toggle(el,'Visible',l.visible,v=>l.visible=v)
 dropdown(el,'Gráfico',effects,l.kind,v=>{l.kind=v;fields()})
 slider(el,l,'density','Densidad',8,96,1)
 slider(el,l,'intensity','Intensidad',0,100,1)
 toggle(el,'Animar · ciclo de 6 s',l.motion,v=>l.motion=v)
 if(l.motion)action(el,paused?'Reanudar':'Pausar',()=>{paused=!paused;updatePlayback();controls()})
 action(el,'Variar gráfico',()=>{checkpoint();l.seed++;redraw()})
 action(el,'Cubrir slide',()=>{checkpoint();Object.assign(l,{x:0,y:0,w:1080,h:1920,z:Math.min(...current().layers.map(a=>a.z||0))-1});refresh()})
 slider(el,l,'w','Ancho',40,1080*state.pages.length,40)
 slider(el,l,'h','Alto',40,1920,40)
}

// Coordinates belong to the selected slide. Reject any layout that cannot fit its text.
const modes=['Titular','Cartel','Contraste','Ritmo']
function compose(original,seed,mode){
 const p=structuredClone(original),rng=sequence(seed+mode*7919)
 const occupied=[],inside=l=>l.visible&&!l.pinned
 const frame=(l,x=l.x,y=l.y)=>({x,y,w:boxWidth(l,p),h:boxHeight(l,p)})
 const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
 for(const l of p.layers)if(l.visible&&l.pinned&&l.font)occupied.push(frame(l))
 for(const {l,p:other,dx} of scene(page))if(dx&&l.font)occupied.push({x:l.x+dx,y:l.y,w:boxWidth(l,other),h:boxHeight(l,other)})
 const text=p.layers.filter(l=>inside(l)&&l.font&&(l.key!=='echo'||annotation(l,p).trim()))
 const rank=l=>({title:0,date:1,brand:2,hours:3,place:4,caption:5}[l.key]??(groups[l.key]?6:7))
 text.sort((a,b)=>rank(a)-rank(b))
 const side=rng()<.5
 const heads=[280,1240,640,960],names=[720,440,1000,280]
 let cursor=names[mode]+40*Math.floor(rng()*3)
 for(const l of text){
 const talent=!!groups[l.key]||l.key==='caption'
 const sizes={title:[360,240,320,200],brand:[40,80,40,40],date:[80,80,120,80],hours:[40,40,40,40],place:[20,20,20,20],caption:[20,40,20,20]}
 const cap=sizes[l.key]?.[mode]??(talent?[140,180,120,160][mode]:20)
 const target={title:heads[mode],date:mode===0?1440:280,brand:mode===1?1600:240,hours:1560,mark:1640,place:1600}
 const aim=(target[l.key]??(talent?cursor:240+Math.floor(rng()*35)*40))
 const right=mode===3?rng()<.5:l.key==='date'?!side:side
 let best
 for(l.cap=cap;l.cap>=20&&!best;l.cap-=20){
 const b=frame(l)
 if(b.w>1040||b.h>1440)continue
 const maxX=Math.floor((1080-b.w)/40)*40
 const preferred=right?maxX:0
 const indent=40*Math.floor(rng()*Math.min(5,1+maxX/40))
 let score=Infinity
 for(let y=240;y+b.h<=1680;y+=40)for(let x=0;x<=maxX;x+=40){
 const d=Math.abs(y-aim)*2+Math.abs(x-(right?preferred-indent:indent))
 if(d>=score||occupied.some(o=>intersects({x,y,w:b.w,h:b.h},o)))continue
 score=d;best={x,y,cap:l.cap}
 }
 }
 if(!best)return null
 Object.assign(l,best)
 occupied.push(frame(l))
 if(talent)cursor=l.y+Math.ceil(boxHeight(l,p)/40)*40
 }
 const critical=p.layers.filter(l=>l.visible&&['date','hours','place'].includes(l.key)).map(l=>frame(l))
 const art=[]
 let i=0
 for(const l of p.layers.filter(l=>inside(l)&&!l.font)){
 if(l.key==='media'||l.key==='fx'){
 const w=[600,1040,800,520][mode],h=[960,640,1280,1120][mode]
 Object.assign(l,{w,h,x:side?0:1080-w,y:[840,560,320,400][mode]})
 if(l.key==='fx'){l.seed=seed+mode*11+i;l.z=Math.min(-1,l.z||0)}
 }else{
 l.x=40*Math.floor(rng()*Math.max(1,(1080-l.w)/40+1))
 l.y=40*Math.floor(rng()*Math.max(1,(1920-l.h)/40+1))
 }
 // Favor the intended anchor but keep the date and hours legible.
 const initial=frame(l)
 let penalty=Infinity,choice=initial
 for(let y=0;y<=1920-l.h;y+=40)for(let x=0;x<=1080-l.w;x+=40){
 const b={x,y,w:l.w,h:l.h}
 const score=Math.abs(x-initial.x)+Math.abs(y-initial.y)
  +critical.filter(o=>intersects(b,o)).length*4000
  +art.reduce((n,o)=>n+Math.max(0,Math.min(x+l.w,o.x+o.w)-Math.max(x,o.x))*Math.max(0,Math.min(y+l.h,o.y+o.h)-Math.max(y,o.y))/500,0)
 if(score<penalty){penalty=score;choice=b}
 }
 l.x=choice.x;l.y=choice.y;art.push(choice)
 i++
 }
 p.variant={mode,seed}
 return p
}
function variants(){
 const seed=clamp(Math.floor(+$('seed').value||1),1,999999)
 $('seed').value=seed
 const choices=$('choices'),before=current()
 choices.replaceChildren()
 modes.forEach((name,i)=>{
 const candidate=compose(before,seed,i)
 const btn=action(choices,'',()=>{
 checkpoint();state.pages[page]=candidate;selected=-1;framing=null
 $('variations').close();refresh();panel('content')
 message(name+' · Semilla '+seed+' · Deshacer recupera la versión anterior.')
 })
 if(!candidate){btn.disabled=true;node(btn,'span','Sin espacio');node(btn,'small',name);return}
 const preview=node(btn,'canvas')
 preview.width=540;preview.height=960-crop()
 preview.getContext('2d').scale(.5,.5)
 state.pages[page]=candidate
 try{draw(preview,candidate,crop())}finally{state.pages[page]=before}
 node(btn,'span',name)
 })
}
function bindVariations(){
$('mix').onclick=()=>{
 $('seed').value=current().variant?.seed||Math.floor(Math.random()*999999)+1
 $('variations').showModal();variants()
}
$('spin').onclick=()=>{$('seed').value=1+Math.floor(Math.random()*999999);variants()}
$('seed').onchange=variants
$('dismiss').onclick=()=>$('variations').close()
$('variations').onclose=()=>$('choices').replaceChildren()

}
