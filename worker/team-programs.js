// Verified league/team or university athletics directories. These are team
// identities, not game listings or geographic radius presets.
const verifiedTeamClubs=[
 ['St. Louis','MO','St. Louis Battlehawks','football','UFL','https://www.theufl.com/teams/st-louis'],
 ['St. Louis','MO','St. Louis CITY SC','soccer','MLS','https://www.stlcitysc.com/'],
 ['St. Louis','MO','St. Louis Cardinals','baseball','MLB','https://www.mlb.com/cardinals'],
 ['St. Louis','MO','St. Louis Blues','hockey','NHL','https://www.nhl.com/blues/']
]
const verifiedPrograms=[
 {city:'St. Louis',state:'MO',brand:'Saint Louis Billikens',school:'Saint Louis University',source:'https://slubillikens.com',sports:[
  ['basketball','Men’s basketball','mens-basketball'],['basketball','Women’s basketball','womens-basketball'],['soccer','Men’s soccer','mens-soccer'],['soccer','Women’s soccer','womens-soccer']
 ]},
 {city:'Knoxville',state:'TN',brand:'Tennessee Volunteers',school:'The University of Tennessee Knoxville',source:'https://utsports.com',statewide:true,sports:[
  ['football','Football','football'],['basketball','Men’s basketball','mens-basketball'],['basketball','Women’s basketball','womens-basketball','Tennessee Lady Vols'],['soccer','Women’s soccer','womens-soccer','Tennessee Lady Vols'],
  ['baseball','Baseball','baseball'],['softball','Softball','softball'],['volleyball','Volleyball','womens-volleyball']
 ]},
 {city:'Conway',state:'SC',brand:'Coastal Carolina Chanticleers',school:'Coastal Carolina University',source:'https://goccusports.com',sports:[
  ['football','Football','football'],['basketball','Men’s basketball','mens-basketball'],['basketball','Women’s basketball','womens-basketball'],['soccer','Men’s soccer','mens-soccer'],['soccer','Women’s soccer','womens-soccer'],['baseball','Baseball','baseball']
 ]},
 {city:'Jonesboro',state:'AR',brand:'Arkansas State Red Wolves',school:'Arkansas State University',source:'https://astateredwolves.com',sports:[
  ['football','Football','football'],['basketball','Men’s basketball','mens-basketball'],['basketball','Women’s basketball','wbball'],['soccer','Women’s soccer','wsoc'],['baseball','Baseball','baseball']
 ]}
]
const teamCityKey=s=>placeWords(s).replace(/^st /,'saint ').replace(/^ft /,'fort ').replace(/^mt /,'mount ')
function verifiedTeamsForPlace(place){
 const isHome=(city,state)=>place.code===state&&teamCityKey(city)===teamCityKey(place.city)
 const team=(id,name,sport,league,url,homeCity,homeState,association,brand=name)=>({id,name,sport,league,url,homeCity,homeState,association,brand})
 const teams=verifiedTeamClubs.filter(([city,state])=>isHome(city,state)).map(([city,state,name,sport,league,url])=>
  team('official:'+league+':'+placeWords(name),name,sport,league,url,city,state,'official league'))
 const stateTeams=[]
 for(const program of verifiedPrograms){
  if(program.state!==place.code)continue
  const home=isHome(program.city,program.state)
  if(!home&&!program.statewide)continue
  for(const [sport,label,slug,display] of program.sports){
   const name=(display||program.brand)+' · '+label
   const row=team('official:'+program.source+':'+slug,name,sport,label,program.source+'/sports/'+slug,program.city,program.state,'official athletics',program.brand)
   ;(home?teams:stateTeams).push(row)
  }
 }
 return {teams,stateTeams}
}
function dedupeDirectoryTeams(official,dynamic){
 const norm=s=>teamCityKey(s).replace(/\b(?:mens|womens|men s|women s|college|basketball|soccer|football|baseball|hockey)\b/g,'').replace(/\s+/g,' ').trim()
 return [...official,...dynamic.filter(row=>!official.some(x=>{
  if(x.sport!==row.sport)return false
  if(x.association==='official athletics'&&/women/i.test(x.league)!==/women/i.test(row.league))return false
  return norm(x.brand)===norm(row.name)||norm(x.name)===norm(row.name)
 }))]
}

function collegeDirectoryTeams(place){
 const homeKey=teamCityKey(place.city), stateKey=placeWords(place.name)
 const schools=collegeSportDirectory.schools.filter(row=>row[3]===place.code)
 const divisionRank=d=>d==='Division I'?0:d==='Division II'?1:2
 const rowsFor=(row,someSports)=>{
  const [unit,school,homeCity,homeState,division,url,indices]=row
  const choices=someSports?indices.filter(i=>i<=8).slice(0,5):indices
  return choices.flatMap(index=>{
   const [sport,label]=collegeSportDirectory.sports[index]||[]
   if(!sport||!label)return []
   return [{id:'ncaa-campus:'+unit+':'+index,name:school+' · '+label,sport,league:division,homeCity,homeState,
    association:'NCAA school directory',sourceSeason:collegeSportDirectory.sourceAcademicYear,
    url:url||'https://www.ncaa.org/about-us/membership-directory/'}]
  })
 }
 const teams=schools.filter(row=>teamCityKey(row[2])===homeKey)
  .sort((a,b)=>divisionRank(a[4])-divisionRank(b[4])||a[1].localeCompare(b[1])).flatMap(row=>rowsFor(row,false))
 const flagship=row=>{const n=placeWords(row[1]);return n==='university of '+stateKey||n==='the university of '+stateKey||n===stateKey+' state university'?1:0}
 const stateTeams=schools.filter(row=>teamCityKey(row[2])!==homeKey).sort((a,b)=>
  flagship(b)-flagship(a)||divisionRank(a[4])-divisionRank(b[4])||b[7]-a[7]||b[6].length-a[6].length||a[1].localeCompare(b[1])
 ).slice(0,3).flatMap(row=>rowsFor(row,true))
 return {teams,stateTeams}
}
function excludeKnownSchoolSports(rows,known){
 const programByBrand=new Map(verifiedPrograms.map(p=>[p.brand,p.school]))
 return rows.filter(row=>!known.some(card=>{
  const school=programByBrand.get(card.brand)
  return school&&placeWords(row.name).startsWith(placeWords(school)+' ')&&
   row.sport===card.sport&&/women/i.test(row.name)===/women/i.test(card.name)
 }))
}
