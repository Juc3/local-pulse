const radarTypeSource='https://maps.visualcrossing.com/VisualCrossingWebServices/rest/api/v1/map/tile/preciptype/'
const radarTypeColors=[[47,162,47,'rain'],[30,144,255,'snow'],[255,105,180,'freezing-rain'],[186,85,211,'hail']]
function radarTypePixel(r,g,b,a){
 if(a<32)return ''
 let best=Infinity,kind=''
 for(const [x,y,z,k] of radarTypeColors){
  const distance=(r-x)**2+(g-y)**2+(b-z)**2
  if(distance<best){best=distance;kind=k}
 }
 return best<82**2?kind:''
}
function radarTypeLayer(mode,onStatus){
 let loaded=0,failed=0,matching=0
 const klass=L.TileLayer.extend({
  createTile:function(coords,done){
   const c=document.createElement('canvas');c.width=c.height=256
   const im=new Image();im.crossOrigin='anonymous';im.referrerPolicy='no-referrer'
   im.onerror=()=>{failed++;done(new Error('Precipitation tile unavailable'),c)}
   im.onload=()=>{
    try{
     const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,256,256)
     const d=g.getImageData(0,0,256,256),p=d.data;let count=0
     for(let i=0;i<p.length;i+=4){
      const k=radarTypePixel(p[i],p[i+1],p[i+2],p[i+3])
      if(k!==mode){p[i+3]=0;continue}
      if(mode==='rain'){p[i]=47;p[i+1]=221;p[i+2]=86}
      else{p[i]=102;p[i+1]=193;p[i+2]=255}
      count++
     }
     g.putImageData(d,0,0);loaded++;matching+=count;done(null,c)
    }catch(e){failed++;done(e,c)}
   }
   im.src=radarTypeSource+[coords.z,coords.x,coords.y].join('/')+'.webp?time=latest&unitGroup=us'
   return c
  }
 })
 const layer=new klass('',{zIndex:5,opacity:.83,maxNativeZoom:9,maxZoom:10,noWrap:true,keepBuffer:1,attribution:'Precipitation type · Visual Crossing'})
 layer.on('loading',()=>{loaded=failed=matching=0})
 layer.on('load',()=>onStatus({loaded,failed,matching}))
 return layer
}
function surfaceWeatherLayer(mode,grid){
 const layer=L.layerGroup();let matching=0
 for(const p of grid.points||[]){
  if(mode==='clouds'&&!Number.isFinite(p.cloud))continue
  if(mode==='mix'&&!p.mix)continue
  const fillOpacity=mode==='clouds'?Math.min(.6,Math.max(0,p.cloud/170)):.68
  if(fillOpacity<=0)continue
  const bounds=[[p.lat-grid.latStep/2,p.lon-grid.lonStep/2],[p.lat+grid.latStep/2,p.lon+grid.lonStep/2]]
  const shape=L.rectangle(bounds,{interactive:false,weight:0,stroke:false,fillColor:mode==='clouds'?'#d3e5eb':'#c57dff',fillOpacity})
  layer.addLayer(shape);matching++
 }
 return {layer,matching}
}
