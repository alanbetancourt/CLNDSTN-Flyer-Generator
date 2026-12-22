const fonts=['Skrappa','Cardinal','Sofa','Suisse']
const groups={dolls:'TheDolls',dj:'OnDecks',gogxs:'OnTheDanceFloor',host:'HostedBy'}
const labels={title:'Título',date:'Fecha',hours:'Horario',dj:'OnDecks',host:'HostedBy',dolls:'TheDolls',gogxs:'Gogos',place:'Dirección',brand:'Logo',star:'Radial',rect:'Rectángulo',note:'Texto',external:'Logo externo',mark:'CLNDSTN®',media:'Imagen / video',caption:'Categoría',echo:'Tag vinculado',numeric:'Fecha numérica',motto:'A Dancing Establishment'}
const addresses=[
 'Av. Lerdo 210   Centro\nClub Olímpico 2º Piso',
 'Club Olímpico 2º Piso\nAv. Lerdo 210   Centro',
 'Av. Lerdo 210\nCentro|Club Olímpico\n2º Piso']
// Illustrator tracking values are thousandths of an em.
const trackingSteps={
 Cardinal:[-60,-45,-30,-15,0],
 Suisse:[-95,-80,-70,-60,-45],
 Sofa:[80,100,120,140,142],
 Skrappa:[-10,-5,0,5,10],
 Extra:[-10,-5,0,5,10],
 Mark:[50,50,50,50,50]
}
// Old templates store a preset index. New edits store the actual Illustrator value.
const trackingRange={Cardinal:[-120,120],Suisse:[-150,120],Sofa:[-60,300],Extra:[-150,250],Skrappa:[-60,120],Mark:[-100,200]}
const trackingValue=(font,level,height)=>level?.value??trackingSteps[font][level??defaultLevel(font,height)]
// Highlight widths always cover whole columns, even for old editable files.
const gridWidth=n=>Math.ceil(Math.max(1,n-1e-7)/40)*40
function typeWidth(l,minimum){
 return l.paper>=0?gridWidth(l.highlightW||minimum):Math.max(1,Math.ceil(minimum))
}
// Keep the original slot indices so expanding the palette restores each assignment.
function paletteSlot(i,n){
 if(i==null||i<0||i<n)return i
 return [0,1,2,1,2,0][i]
}
function defaultLevel(font,height){
 if(font==='Suisse')return 1
 if(font==='Sofa')return height<=40?4:height<=80?3:2
 return 2
}
const layer=(key,text,x,y,w,h,font,ink,paper=-1,extra={})=>({key,text,x,y,w,h,font,ink,paper,visible:!!text,tracking:null,...extra})
const picture=(id,x,y,w,h)=>layer('media','Imagen / video',x,y,w,h,'',0,3,{id,scale:100,px:50,py:50,dots:8})
const star=(x,y,size,paper)=>layer('star','Radial',x,y,size,size,'',3,paper,{shape:'square',diameter:size*2,frameW:size,frameH:size})
const person=(key,text,x,y,w,h,font='Cardinal',ink=3,paper=1)=>layer(key,text,x,y,w,h,font,ink,paper)
const categories=()=>Object.entries(groups).map(([group,text],i)=>layer('caption',text,80,440+i*320,group==='gogxs'?240:120,20,'Suisse',2,0,{group,visible:false}))
const annotations=()=>['title','date','hours','brand',...Object.keys(groups),'numeric','motto'].map((source,i)=>
 layer('echo','',40+(i%2)*520,320+Math.floor(i/2)*80,440,40,'Suisse',2,0,{source,lines:source==='date'?2:1}))
function shared(second=false){
 const notes=annotations()
 Object.assign(notes.find(l=>l.source==='numeric'),{visible:true,x:second?560:360,y:320})
 Object.assign(notes[1],{visible:false,w:160,x:second?760:560,y:320})
 return [
 layer('brand','CLNDSTN',560,280,480,40,'Sofa',3),
 layer('date','',560,360,480,80,'Cardinal',4,-1,{visible:true}),
 layer('hours','9PM - Cierre',second?680:360,440,320,20,'Suisse',2,0),
 layer('place',addresses[0],40,1640,480,40,'Suisse',2,0,{format:0,visible:true}),
 ...notes,...categories(),layer('mark','CLNDSTN®',0,440,160,20,'Mark',0,2,{z:1000000})]
}
const blank=()=>({layers:[...shared(),layer('title','',80,520,920,320,'Skrappa',3)]})
const initial={linked:true,hue:0,bg:0,date:'2026-12-19',pages:[
 {layers:[
 star(560,-160,480,0),star(560,800,480,4),star(560,1600,480,2),
 ...shared(),
 layer('title','Popsada',80,480,1000,320,'Skrappa',2),
 person('dj','Venena',520,1320,560,200,'Skrappa',0,-1)]},
 {layers:[star(560,-160,480,-1),...shared(true),
 layer('title','Popsada',40,240,480,160,'Skrappa',3),
 person('dolls','Hunter',200,480,680,200,'Cardinal',2,0),
 person('dolls','Halley',200,680,680,200,'Suisse',4,-1),
 person('dolls','Narcisa',200,880,680,200,'Cardinal',0,3),
 person('dolls','Amanda',40,1080,1000,200,'Suisse',0,-1),
 person('dolls','La Necia',120,1280,840,200,'Cardinal',0,2),
 layer('brand','CLNDSTN',80,1560,960,80,'Sofa',3,0),
 layer('note','TheDolls',440,1520,200,20,'Suisse',0)]}]}
function caption(p,key){return p.layers.find(l=>l.group===key)}
Object.assign(caption(initial.pages[0],'dj'),{visible:true,x:520,y:1280})
Object.assign(caption(initial.pages[1],'dolls'),{visible:true,x:440,y:460,ink:0,paper:-1})
const snap=n=>Math.round(n/40)*40
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
function palette(h){
 return [[347,100,50],[255,30,2],[166,100,49],[71,100,78],[139,100,50],[345,95,38]].map(([a,s,l])=>'hsl('+((a+h)%360)+' '+s+'% '+l+'%)')
}
function dateParts(value){
 const [y,m,d]=value.split('-')
 const day=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date(+y,+m-1,+d).getDay()]
 return [day,d,day+' '+d+'.'+m+'.'+y.slice(2)]
}
