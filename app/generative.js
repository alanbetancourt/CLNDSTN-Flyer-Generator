// Text-only arrangements drawn from the 2026 archive. All measurements are in output pixels.
const modes=['Portada','Reparto','Díptico','Escalera']
function compose(original,seed,mode,index=state.pages.indexOf(original)){
 const p=structuredClone(original)
 p.textOnly=true
 const visible=p.layers.filter(l=>l.visible&&l.font&&(l.key!=='echo'||annotation(l,p).trim()))
 if(!visible.length)return null
 const fixed=[],cache=new Map()
 const ceil=(v,n=40)=>Math.ceil(v/n)*n
 const intersects=(a,b)=>a.x<b.right+4&&a.right+4>b.x&&a.top<b.bottom+4&&a.bottom+4>b.top
 const frame=(l,owner,dx=0)=>{
  const b=textBounds(l,owner)
  return {x:l.x+dx,right:l.x+dx+boxWidth(l,owner),top:l.y+Math.floor(b.top),bottom:l.y+Math.ceil(b.bottom)}
 }
 for(const {l,p:owner,dx} of scene(index)){
  if(!dx||!l.font)continue
  const f=frame(l,owner,dx)
  if(f.right>0&&f.x<1080)fixed.push(f)
 }
 for(const l of visible.filter(l=>l.pinned)){
  const f=frame(l,p)
  if(f.x<0||f.right>1080||f.top<240||f.bottom>1680||fixed.some(o=>intersects(o,f)))return null
  fixed.push(f)
 }
 const flow=visible.filter(l=>!l.pinned)
 const by=key=>flow.filter(l=>l.key===key)
 const brands=by('brand'),titles=by('title'),dates=by('date')
 const tags=flow.filter(l=>['note','mark','echo'].includes(l.key))
 const cast=['host','dj','dolls','gogxs'].map(key=>[...by('caption').filter(l=>l.group===key),...by(key)]).filter(g=>g.length)
 const people=cast.flat().filter(l=>groups[l.key]).length
 // Mix the seed independently of font metrics so a saved choice can be reproduced.
 let bits=(seed^Math.imul(mode+1,0x9e3779b9))>>>0
 const random=n=>{bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;return Math.floor((bits>>>0)/4294967296*n)}
 const flip=random(2),margin=random(3)?40:80,offset=random(4),lift=random(3)
 const maxTitle=[400,160,240,320][mode]-random(3)*20
 const maxName=[160,300,200,240][mode]-random(3)*20
 const stepX=[0,40,80,120][random(4)]
 const right=flip?0:1,left=1-right
 const groupsOfRows=[]
 function band(items,anchor,width=1000,style='stack'){
  if(items.length)groupsOfRows.push({items,anchor,width,style})
 }
 const head=()=>band([...brands.slice(0,1),...dates],left,1000,'pair')
 const title=()=>band(titles,mode===1?right:left,mode===1?800:1000)
 const billing=()=>{
  for(const [i,group] of cast.entries()){
   const anchor=mode===1 ? .5:mode===2?right:i%2?right:left
   band(group,anchor,mode===2?760:1000,mode===3?'stairs':'stack')
  }
 }
 const info=()=>band([...by('hours'),...by('place')],right,1000,'pair')
 if(mode===0){head();title();info();billing()}
 if(mode===1){head();title();billing();info()}
 if(mode===2){band([...titles,...dates],left,1000,'pair');band([...brands.slice(0,1),...by('hours')],right,1000,'pair');billing();band(by('place'),left)}
 if(mode===3){head();billing();title();info()}
 band(brands.slice(1),right)
 const measure=(l,cap)=>{
  if(!cache.has(l))cache.set(l,new Map())
  const sizes=cache.get(l)
  if(!sizes.has(cap)){
   const test={...l,alignY:0,cap,leading:Math.ceil(.4*cap/20)*20,highlightH:0,highlightW:0}
   const b=textBounds(test,p)
   sizes.set(cap,{cap,leading:test.leading,w:typeWidth(test,b.minimum),top:Math.floor(b.top),bottom:Math.ceil(b.bottom),grid:boxHeight(test,p)===20?20:40})
  }
  return sizes.get(cap)
 }
 function fit(l,width,scale){
  const target=l.key==='title'?maxTitle:groups[l.key]?maxName:
  l.key==='brand'?(l===brands[0]?40:80):l.key==='date'?100:
  l.key==='hours'||l.key==='caption'&&people<4?40:20
  for(let cap=Math.max(20,Math.round(target*scale/20)*20);cap>=20;cap-=20){
   const b=measure(l,cap)
   if(b.w>0&&b.w<=width)return b
  }
  return null
 }
 const place=(l,b,x,y,anchor)=>{
  Object.assign(l,{x,y,cap:b.cap,leading:b.leading,highlightW:0,highlightH:0,alignX:anchor*100,alignY:0})
 }
 // Reserve space for actual glyph extents. Compact progressively before giving up.
 function attempt(pass){
  const scale=1-pass*.055
  const m=pass<6?margin:40
  const width=1080-2*m,occupied=fixed.slice()
  let y=240+(pass<4?lift*40:0),num=0
  for(const [k,band] of groupsOfRows.entries()){
   const {items,anchor,style}=band
   const limit=Math.min(width,pass<8?band.width:1000)
   if(k)y+=pass<3?40:0
   for(let j=0;j<items.length;j++){
    const l=items[j],next=items[j+1]
    let pair=style==='pair'&&j===0&&next
    const column=Math.floor((width-40)/80)*40
    let b=fit(l,pair?column:limit,scale),b2=pair&&fit(next,column,scale)
    if(pair&&(!b||!b2||b.cap<40||b2.cap<40)){
     pair=false;b=fit(l,limit,scale)
    }
    if(!b)return false
    const pad=style==='stairs'?(num+offset)%4*40:mode===2&&groups[l.key]?stepX:0
    const edge=Math.floor((1080-m-b.w)/b.grid)*b.grid
    let x=Math.round((m+(edge-m)*anchor)/b.grid)*b.grid
    if(pad)x=clamp(x+(anchor?-pad:pad),m,edge)
    if(pair)x=anchor?edge:m
    const row=[{l,b,x,anchor}]
    if(pair){
     row.push({l:next,b:b2,x:anchor?m:Math.floor((1080-m-b2.w)/40)*40,anchor:1-anchor})
     j++
    }
    const grid=pair?40:b.grid
    let top=ceil(y-Math.min(...row.map(r=>r.b.top)),grid)
    // For paired elements, align the two baselines whenever the grid permits.
    for(const r of row)r.shift=pair?Math.floor((Math.max(b.cap,b2.cap)-r.b.cap)/grid)*grid:0
    for(;;){
     if(top>=1680)return false
     const boxes=row.map(r=>({x:r.x,right:r.x+r.b.w,top:top+r.shift+r.b.top,bottom:top+r.shift+r.b.bottom}))
     if(boxes.some(f=>f.bottom>1680))return false
     if(boxes.some(f=>occupied.some(o=>intersects(f,o)))){top+=grid;continue}
     row.forEach(r=>place(r.l,r.b,r.x,top+r.shift,r.anchor))
     occupied.push(...boxes)
     y=Math.max(...boxes.map(f=>f.bottom))+5
     break
    }
    num++
   }

  }
  for(const l of tags){
   const b=fit(l,width,1)
   if(!b)return false
   const source=visible.find(a=>a.key===(l.source||'brand'))
   const aim=source?.y??Math.min(1600,y)
   const preferred=source?source.x+(boxWidth(source,p)-b.w)/2:m
   let best=null,cost=Infinity
   for(let top=ceil(240-b.top,b.grid);top+b.bottom<=1680;top+=b.grid){
    const vertical=Math.abs(top-aim)*3
    if(vertical>=cost)continue
    for(let x=m;x+b.w<=1080-m;x+=b.grid){
     const score=vertical+Math.abs(x-preferred)
     if(score>=cost)continue
     const f={x,right:x+b.w,top:top+b.top,bottom:top+b.bottom}
     if(occupied.some(o=>intersects(f,o)))continue
     cost=score;best={x,top,f}
    }
   }
   if(!best)return false
   place(l,b,best.x,best.top,0);occupied.push(best.f)
  }
  if(occupied.length!==fixed.length+flow.length)return false
  // Shift the whole arrangement as one unit, never individual lines.
  if(!fixed.length&&flow.length){
   const slack=1680-Math.max(...occupied.map(f=>f.bottom))
   const delta=Math.floor(slack*[.15,.5,.3,.75][mode]/40)*40
   for(const l of flow)l.y+=delta
  }
  return true
 }
 for(let pass=0;pass<=17;pass++){
  if(!attempt(pass))continue
  p.variant={mode,seed}
  return p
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
$('spin').onclick=()=>{$('seed').value=1+(+$('seed').value+Math.floor(Math.random()*999998))%999999;variants()}
$('seed').onchange=variants
$('dismiss').onclick=()=>$('variations').close()
$('variations').onclose=()=>$('choices').replaceChildren()

}
