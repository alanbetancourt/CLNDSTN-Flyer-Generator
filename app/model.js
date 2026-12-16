const fonts=['Skrappa','Cardinal','Sofa','Suisse']
const groups={dolls:'TheDolls',dj:'OnDecks',gogxs:'OnTheDanceFloor',host:'HostedBy'}
const labels={title:'Título',date:'Fecha',hours:'Horario',dj:'OnDecks',host:'Hosts',dolls:'TheDolls',gogxs:'Gogos',place:'Dirección',brand:'Logo',star:'Destello',note:'Anotación',media:'Imagen / video',caption:'Categoría',echo:'Anotación vinculada'}
const addresses=[
 'Av. Lerdo 210   Centro\nClub Olímpico 2º Piso',
 'Club Olímpico 2º Piso\nAv. Lerdo 210   Centro',
 'Av. Lerdo 210\nCentro|Club Olímpico\n2º Piso']
const layer=(key,text,x,y,w,h,font,ink,paper=-1,extra={})=>({key,text,x,y,w,h,font,ink,paper,visible:!!text,tracking:0,...extra})
const picture=(id,x,y,w,h)=>layer('media','Imagen / video',x,y,w,h,'',1,0,{id,scale:100,px:50,py:50,dots:12,filter:'original',blend:'source-over',alpha:100,contrast:100,invert:false})
const star=(x,y,size,paper)=>layer('star','Destello',x,y,size,size,'',3,paper,{shape:'square'})
const person=(key,text,x,y,w,h,font='Cardinal',ink=3,paper=1)=>layer(key,text,x,y,w,h,font,ink,paper,{secondary:'normal'})
const categories=()=>Object.entries(groups).map(([group,text],i)=>layer('caption',text,80,440+i*320,group==='gogxs'?240:120,20,'Suisse',3,1,{group,visible:false}))
const annotations=()=>['title','date','hours','brand',...Object.keys(groups)].map((source,i)=>
 layer('echo','',40+(i%2)*520,320+Math.floor(i/2)*80,440,40,'Suisse',3,1,{source,lines:source==='date'?2:1}))
function shared(second=false){
 const notes=annotations()
 Object.assign(notes[1],{visible:true,w:160,x:second?560:360,y:320})
 return [
 layer('brand','CLNDSTN',560,280,480,40,'Sofa',3),
 layer('date','',560,360,480,80,'Cardinal',4,-1,{visible:true}),
 layer('hours','9PM - Cierre',second?760:360,440,200,40,'Suisse',3,1),
 layer('place',addresses[0],40,1640,480,40,'Suisse',3,1,{format:0,visible:false}),
 ...notes,...categories()]
}
const blank=()=>({layers:[...shared(),layer('title','',80,520,920,320,'Skrappa',2)]})
const initial={linked:true,hue:0,bg:0,date:'2026-12-19',pages:[
 {layers:[
 picture('sample',0,800,560,1120),
 star(560,-160,480,1),star(560,800,480,4),star(560,1600,480,5),
 ...shared(),layer('note','CLNDSTN®',0,440,200,20,'Suisse',1,2),
 layer('title','Popsada',120,480,920,320,'Skrappa',2),
 person('dj','Venena',560,1320,520,280,'Skrappa',1,-1)]},
 {layers:[star(560,-160,480,0),...shared(true),
 layer('title','Popsada',80,240,440,160,'Skrappa',2),
 person('dolls','Hunter',200,520,680,160),
 person('dolls','Halley',200,680,680,200,'Suisse',4,-1),
 person('dolls','Narcisa',200,880,680,200,'Cardinal',1,3),
 person('dolls','Amanda',80,1080,920,200,'Suisse',1,-1),
 person('dolls','La Necia',160,1280,760,200,'Cardinal',0,2),
 layer('brand','CLNDSTN',80,1560,920,80,'Sofa',3,1,{extendPaper:true}),
 layer('note','TheDolls',440,1520,200,20,'Suisse',1)]}]}
function caption(p,key){return p.layers.find(l=>l.group===key)}
Object.assign(caption(initial.pages[0],'dj'),{visible:true,x:560,y:1280})
Object.assign(caption(initial.pages[1],'dolls'),{visible:true,x:440,y:480,ink:1,paper:-1})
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
