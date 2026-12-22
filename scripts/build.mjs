import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=p=>readFileSync('app/'+p,'utf8')
const online=process.argv.includes('--web')||process.env.VERCEL==='1'
const embed=p=>'data:'+(p.endsWith('.jpg')?'image/jpeg':'font/'+p.split('.').pop())+';base64,'+readFileSync('app/'+p).toString('base64')
const styles=read('style.css')
const css=online?styles.replace(/^@font-face.*$/gm,''):styles.replace(/url\('([^']+)'\)/g,(_,path)=>"url('"+embed(path)+"')")
let js=['mp4-muxer.js','model.js','editor.js'].map(read).join('\n')
const {GOOGLE_WEB_CLIENT_ID:client,GOOGLE_PICKER_BROWSER_KEY:key}=process.env
if(online&&client&&key){
 if(!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(client)||!/^AIza[\w-]{35}$/.test(key))throw Error('Invalid public Picker configuration')
 js=js.replace('const driveConfig=null','const driveConfig='+JSON.stringify({client,key}))
}
let html=read('editor.html').replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>').replace(/<script src=.*<\/script>/,()=>'<script>'+js+'</script>')
if(online){
 html=html.replace('<!-- fonts -->','<details id="fontPanel" class="talent setup"><summary>Fuentes locales</summary><p>Se usan fuentes de sistema hasta que cargues las tuyas. Se guardan en este navegador y dispositivo. Puedes eliminarlas aquí.</p></details>')
 if(/data:font|popsada-local|data:image\/jpeg;base64/.test(html))throw Error('Unexpected embedded assets')
}
const out=online?'web-dist':'dist'
mkdirSync(out,{recursive:true})
writeFileSync(out+'/index.html',html)
console.log(out+'/index.html · '+html.length+' caracteres')
