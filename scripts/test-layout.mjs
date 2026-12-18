import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

const read=file=>readFileSync(new URL('../app/'+file+'.js',import.meta.url),'utf8')
// Synthetic glyphs keep CI independent of the six private fonts.
const context={structuredClone}
runInNewContext(read('model')+'\n'+read('generative')+`
const state=initial
let neighbors=[]
const scene=()=>neighbors
const annotation=(l,p)=>l.source==='date'?'Sábado 19':p.layers.find(a=>a.key===l.source)?.text||''
const boxHeight=l=>Math.max(l.highlightH||0,l.cap??l.h)
function textBounds(l,p){
 const t=l.key==='echo'?annotation(l,p):l.text
 const cap=l.cap??l.h
 return {minimum:cap*(l.key==='date'?7:t.length*.87),top:-1,bottom:boxHeight(l)+Math.ceil(.2*cap)}
}
const boxWidth=(l,p)=>typeWidth(l,textBounds(l,p).minimum)
Object.assign(this,{typeWidth,initial,compose,boxWidth,textBounds,addNeighbor:l=>neighbors.push({l,p:initial.pages[1],dx:1080})})
`,context)
const {initial,compose,boxWidth,textBounds,addNeighbor}=context
for(const [raw,w] of [[106,120],[120,120],[122,160],[480,480],[481,520]]){
 assert.equal(context.typeWidth({paper:1},raw),w)
 assert.equal(context.typeWidth({paper:-1},raw),raw)
}
const original=JSON.stringify(initial)
function check(p){
 assert.ok(p?.textOnly)
 const boxes=[]
 for(const l of p.layers.filter(l=>l.visible&&l.font)){
  const b=textBounds(l,p)
  const x=l.x,y=l.y+b.top,r=x+boxWidth(l,p),d=l.y+b.bottom
  assert.ok(x>=0&&r<=1080&&y>=240&&d<=1680)
  assert.ok(boxes.every(a=>a.r<=x||a.x>=r||a.d<=y||a.y>=d))
  boxes.push({x,y,r,d})
 }
}
for(const p of initial.pages){
 for(let mode=0;mode<4;mode++)for(let seed=1;seed<=24;seed++){
  const result=compose(p,seed*3791,mode)
  check(result)
  assert.equal(JSON.stringify(result),JSON.stringify(compose(p,seed*3791,mode)))
  result.layers.forEach((l,i)=>{
   assert.equal(l.text,p.layers[i].text)
   if(!l.font||!l.visible)assert.deepEqual(l,structuredClone(p.layers[i]))
  })
 }
}
assert.equal(JSON.stringify(initial),original)
const pinned=structuredClone(initial.pages[0])
const mark=pinned.layers.find(l=>l.key==='mark')
Object.assign(mark,{x:80,y:680,pinned:true})
const result=compose(pinned,83,0,0)
check(result)
assert.deepEqual(result.layers.find(l=>l.key==='mark'),mark)
addNeighbor({...mark,x:-1040})
assert.equal(compose(pinned,83,0,0),null)
mark.pinned=false
mark.text='W'.repeat(200)
assert.equal(compose(pinned,83,0,0),null)
console.log('192 layouts, repeatability, pinned text, neighboring slides and overflow OK')
