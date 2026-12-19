import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const now=Date.now()
const stamp=h=>new Date(now+h*3600000).toISOString()
const point='https://api.weather.gov/points/35.8423,-90.7043'
const week='https://api.weather.gov/gridpoints/MEG/17,97/forecast'
const hour=week+'/hourly'
const fakePoint={properties:{timeZone:'America/Chicago',forecast:week,forecastHourly:hour}}
const fakePeriod={startTime:stamp(0),endTime:stamp(1),temperature:43,temperatureUnit:'F',shortForecast:'Light Rain',windSpeed:'8 mph',windDirection:'NE',relativeHumidity:{value:72},probabilityOfPrecipitation:{value:45},isDaytime:true}
let rejectNws=false,rejectOm=true, badGrid=false, requests=[]
const read=async url=>{
 requests.push(url)
 if(url.startsWith('https://api.open-meteo.com/')&&!rejectOm)return {current:{temperature_2m:44},daily:{time:['2030-01-01']}}
 if(url===point&&!rejectNws)return badGrid?{properties:{...fakePoint.properties,forecast:'https://bad.example/gridpoints/MEG/17,97/forecast'}}:fakePoint
 if(url===hour||url===week)return {properties:{periods:[fakePeriod]}}
 throw Error('Provider unavailable')
}
const moduleText=readFileSync(new URL('./worker/weather-failover.js',import.meta.url),'utf8').replaceAll('export ','')
const forecast=vm.runInNewContext(moduleText+'\nweatherStationForecast',{read,cached:(_key,_ttl,load)=>load(),URLSearchParams})
let data=await forecast(35.8423,-90.7043)
assert.equal(data.provider,'National Weather Service')
assert.equal(data.forecastOnly,true)
assert.equal(data.current.temperature_2m,43)
assert.equal(data.current.apparent_temperature,null)
assert.equal(data.current.relative_humidity_2m,72)
assert.equal(data.current.wind_direction_10m,45)
assert.equal(data.daily.precipitation_probability_max[0],45)
assert.equal(data.daily.rain_sum,undefined)
assert.equal(requests[1],point)
assert(requests.includes(hour)&&requests.includes(week))

rejectNws=true;rejectOm=false;requests=[]
data=await forecast(35.8423,-90.7043,true)
assert.equal(data.provider,'Open-Meteo')
assert.equal(requests[0],point)
assert.match(requests[1],/^https:\/\/api\.open-meteo\.com\//)
rejectNws=false;rejectOm=true;badGrid=true;requests=[]
await assert.rejects(forecast(35.8423,-90.7043,true))
assert(!requests.some(url=>url.includes('bad.example')))
console.log('Weather fallback on either provider failure, NOAA URL boundary and no invented metrics passed.')
