import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=p=>readFileSync('app/'+p,'utf8')
const embed=p=>'data:'+(p.endsWith('.mp4')?'video/mp4':p.endsWith('.jpg')?'image/jpeg':'font/'+p.split('.').pop())+';base64,'+readFileSync('app/'+p).toString('base64')
const css=read('style.css').replace(/url\('([^']+)'\)/g,(_,path)=>"url('"+embed(path)+"')")
const jpg='../public/assets/popsada-local.jpg'
const video='../public/assets/demo-local.mp4'
const js=read('model.js')+'\n'+read('editor.js').replace(video,()=>existsSync('app/'+video)?embed(video):'').replace(jpg,()=>existsSync('app/'+jpg)?embed(jpg):jpg)
const html=read('editor.html').replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>').replace(/<script src=.*<\/script>/,()=>'<script>'+js+'</script>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
console.log('dist/index.html · '+html.length+' caracteres')
