const fonts=['Skrappa','Cardinal','Sofa','Suisse']
const labels={title:'Título',date:'Fecha',hours:'Horario',dj:'On decks',host:'Host',dolls:'The Dolls',gogxs:'Gogxs',place:'Dirección',brand:'Logo',star:'Destello',note:'Anotación',media:'Imagen / video'}
const layer=(key,text,x,y,w,h,font,ink,paper=-1,extra={})=>({key,text,x,y,w,h,font,ink,paper,visible:!!text,blend:'source-over',alpha:100,...extra})
const picture=(id,x,y,w,h)=>layer('media','Imagen / video',x,y,w,h,'',1,0,{id,scale:100,px:50,py:50,dots:0})
const shared=()=>[
 layer('brand','CLNDSTN',560,280,480,40,'Sofa',3),
 layer('date','',360,320,680,120,'Cardinal',4,1,{visible:true}),
 layer('hours','9PM - Cierre',360,440,220,40,'Suisse',3,1),
 layer('place','',40,1640,500,40,'Suisse',3,1),
 layer('host','',40,1000,500,120,'Cardinal',1,3),
 layer('gogxs','',40,1160,500,120,'Cardinal',1,3)]
const star=(x,y,w,h,paper)=>layer('star','Destello',x,y,w,h,'',3,paper,{blend:'difference'})
const blank=()=>({bg:0,layers:[...shared(),layer('title','',80,520,920,320,'Skrappa',2),layer('dj','',80,900,740,240,'Skrappa',1),layer('dolls','',80,1240,920,400,'Cardinal',1,3)]})
const initial={linked:true,hue:0,grid:true,date:'2026-12-19',pages:[
 {bg:0,layers:[
 picture('sample',0,800,560,1120),
 star(560,-80,480,400,1),star(560,800,480,480,4),star(560,1600,480,320,5),
 ...shared(),layer('note','CLNDSTN®',0,440,200,40,'Suisse',1,2),
 layer('title','Popsada',120,480,920,320,'Skrappa',2),
 layer('dj','Venena',560,1280,500,320,'Skrappa',1),
 layer('dolls','',60,940,940,360,'Cardinal',3,1)]},
 {bg:0,layers:[star(560,-80,480,400,0),...shared().map(l=>l.key==='date'?{...l,x:560,w:480}:l),
 layer('title','Popsada',80,240,460,180,'Skrappa',2),
 layer('dolls','Hunter, Halley, Narcisa, Amanda, La Necia',80,480,920,1040,'Cardinal',3,1,{poster:true,alternate:true}),
 layer('dj','',60,1200,840,240,'Skrappa',1),
 layer('brand','CLNDSTN',80,1560,920,80,'Sofa',3,1,{extendPaper:true}),layer('note','The Dolls',420,1520,240,40,'Suisse',1)]}]}
const snap=n=>Math.round(n/20)*20
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
function palette(h){
 return [[347,100,50],[255,30,2],[166,100,49],[71,100,78],[139,100,50],[345,95,38]].map(([a,s,l])=>'hsl('+((a+h)%360)+' '+s+'% '+l+'%)')
}
function dateParts(value){
 const [y,m,d]=value.split('-')
 const day=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date(+y,+m-1,+d).getDay()]
 return [day,d,day+' '+d+'.'+m+'.'+y.slice(2)]
}
