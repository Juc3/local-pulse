import fs from 'node:fs'
const files={}
for(const name of fs.readdirSync('ui',{recursive:true})){
 if(!fs.statSync('ui/'+name).isFile())continue
 if(/^(?:reader-layout-lab|preview-area|feed-fonts(?:-angular)?)\.(?:js|css)$/.test(name))continue
 files['/'+name]=fs.readFileSync('ui/'+name,/\.(ttf|png|jpg|woff2)$/.test(name)?'base64':'utf8')
}
fs.writeFileSync('dist/server/index.js','const regionData='+fs.readFileSync('region.json','utf8')+';const files='+JSON.stringify(files)+';\n'+fs.readFileSync('worker/world-news.js','utf8')+'\n'+fs.readFileSync('worker/my-sports.js','utf8')+'\n'+fs.readFileSync('worker/local-events.js','utf8')+'\n'+fs.readFileSync('worker/restaurant-places.js','utf8')+'\n'+'const countyNewsOutlines='+fs.readFileSync('worker/county-outlines.json','utf8')+';\n'+'const countyNewsDirectory='+fs.readFileSync('worker/local-news-directory.json','utf8')+';\n'+fs.readFileSync('worker/county-news.js','utf8')+'\n'+fs.readFileSync('worker/weather-failover.js','utf8')+'\n'+'const broadcastNewsDirectory='+fs.readFileSync('worker/broadcast-news-directory.json','utf8')+';\n'+fs.readFileSync('worker/broadcast-news.js','utf8')+'\n'+fs.readFileSync('worker/news-sitemap.js','utf8')+'\n'+fs.readFileSync('worker/source-scout.js','utf8')+'\n'+'const civicDomains='+fs.readFileSync('worker/civic-domains.json','utf8')+';\n'+fs.readFileSync('worker/civic-updates.js','utf8')+'\n'+fs.readFileSync('worker/index.js','utf8'))
