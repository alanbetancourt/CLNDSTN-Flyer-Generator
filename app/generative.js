// Fit whole lines in reading order, including accents and descenders.
const modes=['Izquierda','Centro','Derecha','Alternado']
function compose(original,seed,mode){
 const p=structuredClone(original)
 p.textOnly=true
 const rows=p.layers.filter(l=>l.visible&&l.font&&(l.key!=='echo'||annotation(l,p).trim()))
 const order=['brand','title','date','hours','place','host','dj','dolls','gogxs','note','echo','mark']
 const rank=l=>order.indexOf(l.group||l.key)*2+(l.key==='caption'?0:1)
 rows.sort((a,b)=>rank(a)-rank(b))
 const measure=(l,owner=p)=>{
 const b=textBounds(l,owner)
 return {w:Math.max(Math.ceil(b.minimum),l.highlightW||0),top:Math.floor(b.top),bottom:Math.ceil(b.bottom)}
 }
 const reserved=[]
 function reserve(l,owner,dx){
 const b=measure(l,owner)
 if(l.x+dx+b.w<=0||l.x+dx>=1080)return true
 const a=l.y+b.top,z=l.y+b.bottom
 if(!dx&&(a<240||z>1680||l.x<0||l.x+b.w>1080))return false
 if(reserved.some(o=>o.x<l.x+dx+b.w&&o.r>l.x+dx&&a<o.z&&z>o.a))return false
 reserved.push({a,z,x:l.x+dx,r:l.x+dx+b.w})
 return true
 }
 for(const l of rows)if(l.pinned&&!reserve(l,p,0))return null
 for(const {l,p:other,dx} of scene(page))if(dx&&l.font&&!reserve(l,other,dx))return null
 const flow=rows.filter(l=>!l.pinned)
 const inset=40*(1+(seed%3)),width=1080-inset*2
 const sizes={title:[300,240,280,200],brand:[40,60,40,40],date:[80,60,80,60],hours:[40,40,40,40],place:[20,20,20,20]}
 const round=(v,n)=>Math.ceil(v/n)*n
 const cache=new Map()
 for(const l of flow){
 l.highlightW=l.highlightH=0
 l.alignX=[0,50,100,0][mode]
 const map=new Map()
 cache.set(l,map)
 const target=sizes[l.key]?.[mode]??(groups[l.key]?[120,140,100,140][mode]:20)
 for(let cap=target;cap>=20;cap-=20){
 l.cap=cap;l.leading=Math.ceil(cap*.4)
 const b=measure(l)
 if(b.w<=width)map.set(cap,b)
 }
 if(!map.size)return null
 }
 for(let pass=0;pass<=15;pass++){
 let y=240+(pass<3?40*(seed%2):0),ok=true
 for(const [i,l] of flow.entries()){
 const map=cache.get(l),caps=[...map.keys()]
 l.cap=caps[Math.min(caps.length-1,Math.floor(pass*caps.length/15))]
 l.leading=Math.ceil(l.cap*.4)
 const b=map.get(l.cap),step=boxHeight(l,p)===20?20:40
 const edge=Math.floor((1080-inset-b.w)/step)*step
 l.x=[inset,Math.round((1080-b.w)/(2*step))*step,edge,(i+seed)%2?edge:inset][mode]
 l.y=round(y-b.top,step)
 for(const o of reserved.slice().sort((a,b)=>a.a-b.a)){
 if(l.x<o.r&&l.x+b.w>o.x&&l.y+b.top<o.z+8&&l.y+b.bottom>o.a-8)l.y=round(o.z+8-b.top,step)
 }
 if(l.y+b.bottom>1680){ok=false;break}
 y=l.y+b.bottom+(pass<3?12:5)
 }
 if(ok){p.variant={mode,seed};return p}
 }
 return null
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
$('spin').onclick=()=>{$('seed').value=1+(+$('seed').value+Math.floor(Math.random()*166665)*6)%999999;variants()}
$('seed').onchange=variants
$('dismiss').onclick=()=>$('variations').close()
$('variations').onclose=()=>$('choices').replaceChildren()

}
