import fs from 'node:fs'
const files={}
for(const name of fs.readdirSync('ui',{recursive:true})){
 if(!fs.statSync('ui/'+name).isFile())continue
 files['/'+name]=fs.readFileSync('ui/'+name,/\.(ttf|png|jpg|woff2)$/.test(name)?'base64':'utf8')
}
fs.writeFileSync('dist/server/index.js','const regionData='+fs.readFileSync('region.json','utf8')+';const files='+JSON.stringify(files)+';\n'+fs.readFileSync('worker/world-news.js','utf8')+'\n'+fs.readFileSync('worker/local-events.js','utf8')+'\n'+fs.readFileSync('worker/restaurant-places.js','utf8')+'\n'+fs.readFileSync('worker/index.js','utf8'))
