import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=p=>readFileSync('app/'+p,'utf8')
const online=process.argv.includes('--web')||process.env.VERCEL==='1'
const embed=p=>'data:'+(p.endsWith('.jpg')?'image/jpeg':'font/'+p.split('.').pop())+';base64,'+readFileSync('app/'+p).toString('base64')
const styles=read('style.css')
const css=online?styles.replace(/^@font-face.*$/gm,''):styles.replace(/url\('([^']+)'\)/g,(_,path)=>"url('"+embed(path)+"')")
const jpg='../public/assets/popsada-local.jpg'
const js=['model.js','generative.js','editor.js'].map(read).join('\n').replace(jpg,()=>online?'':existsSync('app/'+jpg)?embed(jpg):jpg)
let html=read('editor.html').replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>').replace(/<script src=.*<\/script>/,()=>'<script>'+js+'</script>')
if(online){
 html=html.replace('<!-- fonts -->','<details id="fontPanel"><summary>Fuentes locales</summary><p>Se usan fuentes de sistema hasta que cargues las tuyas. Solo duran esta sesión y debes volver a cargarlas al abrir un editable.</p></details>')
 if(/data:font|popsada-local|data:image\/jpeg;base64/.test(html))throw Error('Unexpected embedded assets')
}
const out=online?'web-dist':'dist'
mkdirSync(out,{recursive:true})
writeFileSync(out+'/index.html',html)
console.log(out+'/index.html · '+html.length+' caracteres')
