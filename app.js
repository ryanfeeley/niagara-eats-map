
const themeButtons=document.querySelectorAll('[data-theme-mode]');
function setTheme(mode){if(mode==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=mode;themeButtons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeMode===mode));try{localStorage.setItem('niagara-theme',mode)}catch{}}
setTheme(document.documentElement.dataset.theme||'system');
themeButtons.forEach(b=>b.addEventListener('click',()=>setTheme(b.dataset.themeMode)));
try {
const response=await fetch('./data.json',{cache:'no-cache'});
if(!response.ok) throw new Error('Unable to load listings');
const catalog=await response.json();
const creators=catalog.creators;
const data=catalog.venues.map(v=>({...v,mentions:catalog.mentions.filter(m=>m.venueId===v.id).map(m=>({...m,creator:creators.find(c=>c.id===m.creatorId).name}))}));
function editorialOutlets(venue){return new Set(venue.mentions.filter(m=>m.editorialFamily).map(m=>m.editorialFamily));}
const genres=[...new Set(data.flatMap(v=>v.genres||[v.cuisine]))].sort();
function specialtiesFor(venue){return [...new Set([venue.cuisine,...(venue.genres||[])].filter(Boolean))];}
const specialties=[...new Set(data.flatMap(specialtiesFor))].sort();
const towns=['Fort Erie','Grimsby','Lincoln','Niagara Falls','Niagara-on-the-Lake','Pelham','Port Colborne','St. Catharines','Thorold','Wainfleet','Welland','West Lincoln'];
const el=id=>document.getElementById(id);function options(id,values,label){el(id).replaceChildren(new Option(label,''),...values.map(v=>new Option(v,v)))}options('specialty',specialties,'All specialties');options('town',towns,'All municipalities');options('creator',creators.map(c=>c.name),'All sources');
let map,layer,userLayer,view='list',userLocation=null,userLocationLabel='',selectedId=null,locationRequest=0;
function node(tag,txt){const n=document.createElement(tag);n.textContent=txt;return n}function link(txt,url){const a=node('a',txt);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}creators.forEach(c=>{const li=node('li','');li.append(c.url?link(c.name,c.url):node('span',c.name),node('small',' · '+c.kind));el('sources').append(li)});

function distanceKm(a,b){const rad=x=>x*Math.PI/180;const lat=rad(b[0]-a[0]),lon=rad(b[1]-a[1]);const h=Math.sin(lat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(lon/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));}
function renderMap(rows){
 if(!window.L){el('map').textContent='Map unavailable. Use the list view.';el('mapNote').textContent='The map library could not load. Restaurant listings are still available.';return;}
 if(!map){map=L.map('map').setView([43.08,-79.25],10);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);layer=L.layerGroup().addTo(map);userLayer=L.layerGroup().addTo(map);}
 layer.clearLayers();userLayer.clearLayers();const mapped=rows.filter(d=>d.coords);let selectedMarker;
 mapped.forEach(d=>{const popup=node('div','');popup.append(link(d.name,'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.name+' '+d.address+' '+d.town)),node('p',[d.address,d.locality,d.town].filter(Boolean).join(' · ')));const button=node('button','View listing');button.type='button';button.onclick=()=>{selectedId=d.id;setView('list');document.getElementById('venue-'+d.id)?.scrollIntoView({block:'center',behavior:'instant'});};popup.append(button);const marker=L.circleMarker(d.coords,{radius:8,color:'#a34219',fillColor:'#dc713d',fillOpacity:.9,weight:2}).bindPopup(popup).addTo(layer);marker.on('click',()=>{selectedId=d.id;});if(selectedId===d.id)selectedMarker=marker;});
 if(userLocation)L.circleMarker(userLocation,{radius:9,color:'#fff',fillColor:'#2563eb',fillOpacity:1,weight:3}).bindPopup(node('span',userLocationLabel)).addTo(userLayer);
 map.invalidateSize();const points=mapped.map(d=>d.coords);if(userLocation)points.push(userLocation);
 if(selectedMarker){map.setView(selectedMarker.getLatLng(),15);selectedMarker.openPopup();}else if(points.length)map.fitBounds(L.latLngBounds(points),{padding:[28,28],maxZoom:15});else map.setView([43.08,-79.25],10);
 el('mapNote').textContent=mapped.length+' of '+rows.length+' matching places mapped. '+(rows.length-mapped.length)+' await verified coordinates and remain in the list. Orange markers: venues; blue marker: your selected location. Map data: OpenStreetMap.';
}
// Device and address lookups share a request token, so late callbacks cannot
// replace a newer origin. Origin coordinates and address cache stay in memory.
let locationSource='',addressController=null,lastLookupAt=0;
const addressCache=new Map();
const ADDRESS_LOOKUP_URL='https://photon.komoot.io/api/';
function locationStatus(message){el('locationStatus').textContent=message;}
function resetLocationButtons(){
 el('locateBtn').disabled=false;
 el('locateBtn').textContent=locationSource==='device'?'Refresh location':'Use my location';
 el('addressGo').disabled=false;el('addressGo').textContent='Find nearby';
}
function cancelLocationRequest(){
 ++locationRequest;addressController?.abort();addressController=null;resetLocationButtons();
 if(el('deviceLocationStatus').textContent==='Finding your location…')el('deviceLocationStatus').textContent='Location request cancelled';
 if(el('addressFeedback').textContent==='Finding matching locations…')el('addressFeedback').textContent='Search cancelled. Submit again to retry.';
}
function setLocationMode(mode,focus=false){
 cancelLocationRequest();const current=mode==='current';
 el('currentLocationPanel').hidden=!current;el('addressLocationPanel').hidden=current;
 el('addressResults').replaceChildren();el('addressResults').hidden=true;
 el('locationModeCurrent').setAttribute('aria-pressed',String(current));
 el('locationModeAddress').setAttribute('aria-pressed',String(!current));
 if(focus&&!current)el('addressInput').focus();
}
function applyLocation(coords,label,source){
 userLocation=coords;userLocationLabel=label;locationSource=source;selectedId=null;
 el('clearLocationBtn').hidden=false;resetLocationButtons();
 locationStatus('Using '+label+'. Mapped places are sorted nearest first. Distances are straight-line estimates; unmapped places follow.');render();
}
el('locationModeCurrent').onclick=()=>setLocationMode('current');
el('locationModeAddress').onclick=()=>setLocationMode('address',true);
el('locateBtn').onclick=()=>{
 cancelLocationRequest();const request=locationRequest;
 if(!navigator.geolocation){el('deviceLocationStatus').textContent='Location is unavailable in this browser. Try Look up address.';return;}
 el('locateBtn').disabled=true;el('locateBtn').textContent='Finding location…';
 el('deviceLocationStatus').textContent='Finding your location…';
 navigator.geolocation.getCurrentPosition(position=>{
  if(request!==locationRequest)return;
  const {latitude,longitude,accuracy}=position.coords;
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180){
   el('deviceLocationStatus').textContent='Your device returned an invalid location. Try again or look up an address.';resetLocationButtons();return;
  }
  el('deviceLocationStatus').textContent=Number.isFinite(accuracy)?'Located · about '+Math.round(accuracy)+' m accuracy':'Location found';
  applyLocation([latitude,longitude],'your current location','device');
 },error=>{
  if(request!==locationRequest)return;resetLocationButtons();
  if(error.code===1){el('locateBtn').textContent='Location blocked';el('deviceLocationStatus').textContent='Allow location in browser or system settings, or use Look up address.';}
  else el('deviceLocationStatus').textContent=error.code===3?'Location timed out. Try again or look up an address.':'Your location could not be determined. Try Look up address.';
  if(!userLocation)locationStatus('Places are listed alphabetically. Use your location or look up an address for nearest-first results.');
 },{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
};
function inNiagaraArea(coords){return coords?.length===2&&coords.every(Number.isFinite)&&coords[0]>=42.8&&coords[0]<=43.4&&coords[1]>=-79.9&&coords[1]<=-78.9;}
function addressKey(value){
 return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(street|st)\b/g,'st').replace(/\b(avenue|ave)\b/g,'ave').replace(/\b(road|rd)\b/g,'rd').replace(/[^a-z0-9]+/g,' ').trim();
}
function knownAddressMatches(query){
 const key=addressKey(query);
 return data.filter(v=>v.coords&&v.operatingStatus!=='reported-closed'&&[v.name,v.address||'',(v.address||'')+' '+v.town,v.name+' '+v.town].some(s=>addressKey(s)===key))
  .map(v=>({coords:v.coords,label:v.name+' · '+v.address+', '+v.town,detail:'Mapped establishment'})).slice(0,5);
}
function photonMatches(payload){
 if(!Array.isArray(payload?.features))throw new Error('Invalid search response');
 const matches=[],keys=new Set();
 for(const feature of payload.features){
  const point=feature.geometry?.coordinates,p=feature.properties||{};
  if(feature.geometry?.type!=='Point'||!Array.isArray(point))continue;
  const coords=[point[1],point[0]];
  if(!inNiagaraArea(coords)||p.countrycode!=='CA'||!/(niagara)/i.test(p.county||p.district||''))continue;
  const street=[p.housenumber,p.street].filter(Boolean).join(' ');
  const label=[p.name,street,p.city||p.town||p.locality,p.state].filter(Boolean).filter((s,i,a)=>a.indexOf(s)===i).join(', ');
  if(!label)continue;
  const key=label+'|'+coords.join(',');if(keys.has(key))continue;keys.add(key);
  matches.push({coords,label,detail:p.type==='street'?'Street location · approximate':p.type==='city'||p.osm_key==='place'&&!p.housenumber?'Area location · approximate':'Address or place match'});
 }
 return matches.slice(0,5);
}
function showAddressMatches(matches,request){
 const list=el('addressResults');list.replaceChildren();list.hidden=!matches.length;
 el('addressFeedback').textContent=matches.length?'Choose the location to use for nearby places.':'No matching Niagara locations found. Try a street number and municipality, or coordinates.';
 for(const match of matches){
  const li=node('li',''),button=node('button','');button.type='button';
  button.append(node('strong',match.label),node('small',match.detail));
  button.onclick=()=>{
   if(request!==locationRequest)return;
   cancelLocationRequest();applyLocation(match.coords,match.label,'address');
   list.replaceChildren();list.hidden=true;el('addressFeedback').textContent='Selected '+match.label;
   el('addressGo').focus();
  };
  li.append(button);list.append(li);
 }
}
el('addressInput').addEventListener('input',()=>{
 cancelLocationRequest();el('addressResults').replaceChildren();el('addressResults').hidden=true;el('addressFeedback').textContent='';
});
el('addressForm').onsubmit=async event=>{
 event.preventDefault();const query=el('addressInput').value.trim();
 if(query.length<3){el('addressFeedback').textContent='Enter an address or place name with at least three characters.';el('addressInput').focus();return;}
 cancelLocationRequest();const request=locationRequest;
 el('addressResults').replaceChildren();el('addressResults').hidden=true;
 const coordinateMatch=query.match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/);
 if(coordinateMatch){
  const coords=coordinateMatch.slice(1).map(Number);
  if(!inNiagaraArea(coords)){el('addressFeedback').textContent='Enter latitude, longitude in the Niagara area, for example 43.125, -79.201.';return;}
  applyLocation(coords,coords.map(n=>n.toFixed(5)).join(', '),'address');el('addressFeedback').textContent='Using the coordinates you entered.';return;
 }
 const local=knownAddressMatches(query);
 if(local.length){showAddressMatches(local,request);return;}
 const cacheKey=addressKey(query);
 if(addressCache.has(cacheKey)){showAddressMatches(addressCache.get(cacheKey),request);return;}
 el('addressGo').disabled=true;el('addressGo').textContent='Finding…';el('addressFeedback').textContent='Finding matching locations…';
 const controller=new AbortController();addressController=controller;let timeout;
 try{
  // One explicit search per submission; no requests while typing. Keep traffic
  // moderate and reuse responses in this tab, as required by Photon's demo API.
  const delay=Math.max(0,1100-(Date.now()-lastLookupAt));
  if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
  if(request!==locationRequest)return;
  const url=new URL(ADDRESS_LOOKUP_URL);
  for(const [k,v] of Object.entries({q:query,limit:'5',lang:'en',bbox:'-79.9,42.8,-78.9,43.4'}))url.searchParams.set(k,v);
  lastLookupAt=Date.now();timeout=setTimeout(()=>controller.abort(),12000);
  const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});
  if(!response.ok)throw new Error('Search unavailable');
  const matches=photonMatches(await response.json());
  if(request!==locationRequest)return;
  if(addressCache.size>=20)addressCache.delete(addressCache.keys().next().value);
  addressCache.set(cacheKey,matches);showAddressMatches(matches,request);
 }catch(error){
  if(request!==locationRequest)return;
  el('addressFeedback').textContent=error.name==='AbortError'?'Address lookup timed out. Try again, use a mapped establishment name, or enter coordinates.':'Address lookup is temporarily unavailable. Try again, use a mapped establishment name, or enter coordinates.';
 }finally{
  clearTimeout(timeout);
  if(request===locationRequest){addressController=null;resetLocationButtons();}
 }
};
el('clearLocationBtn').onclick=()=>{
 cancelLocationRequest();userLocation=null;userLocationLabel='';locationSource='';selectedId=null;
 el('clearLocationBtn').hidden=true;el('addressInput').value='';el('addressResults').replaceChildren();el('addressResults').hidden=true;el('addressFeedback').textContent='';addressCache.clear();
 el('deviceLocationStatus').textContent='Location cleared. Use your location to try again.';resetLocationButtons();
 locationStatus('Location cleared. Places are listed alphabetically. Use your location or look up an address for nearest-first results.');render();
};

for(const genre of genres){
 const candidates=data.filter(v=>(v.genres||[]).includes(genre)&&editorialOutlets(v).size>0).sort((a,b)=>editorialOutlets(b).size-editorialOutlets(a).size||a.name.localeCompare(b.name));
 if(!candidates.length)continue;
 const group=node('section','');const label=node('h3',genre);group.append(label);
 const list=node('ul','');const cutoff=candidates[2]?editorialOutlets(candidates[2]).size:0;candidates.filter(v=>editorialOutlets(v).size>=cutoff).forEach(v=>{const li=node('li','');const button=node('button',v.name+' · '+editorialOutlets(v).size+' outlet'+(editorialOutlets(v).size===1?'':'s'));button.type='button';button.onclick=()=>{el('specialty').value=genre;el('search').value='';el('town').value='';el('creator').value='';selectedId=null;setView('list');el('count').scrollIntoView({block:'center'});};li.append(button);list.append(li);});group.append(list);
 if(editorialOutlets(candidates[0]).size===1){const note=node('p','Limited evidence: one editorial outlet per place.');group.append(note);}el('genreGuide').append(group);
}
function compareByDistance(a,b){if(userLocation){const aDistance=a.coords?distanceKm(userLocation,a.coords):Infinity;const bDistance=b.coords?distanceKm(userLocation,b.coords):Infinity;if(aDistance!==bDistance)return aDistance-bDistance;}return a.name.localeCompare(b.name);}
function render(){const q=el('search').value.toLowerCase().trim();const rows=data.filter(d=>(d.name+' '+(d.aliases||[]).join(' ')+' '+d.town+' '+(d.locality||'')+' '+d.cuisine+' '+(d.genres||[]).join(' ')+' '+((d.genres||[]).includes('Doughnuts')?'donuts doughnuts':'')).toLowerCase().includes(q)&&(!el('specialty').value||specialtiesFor(d).includes(el('specialty').value))&&(!el('town').value||d.town===el('town').value)&&(!el('creator').value||d.mentions.some(m=>m.creator===el('creator').value))).sort(compareByDistance);el('count').textContent=rows.length+' of '+data.length+' places · '+new Set(rows.map(d=>d.town)).size+' municipalities · '+(userLocation?'Nearest first':'Enable location for nearest first');el('list').replaceChildren();rows.forEach(d=>{
 const card=node('article','');card.className='item';
 const top=node('div','');top.className='item-top';
 const heading=node('div','');heading.className='maincopy';
 const title=node('h3','');const nameLink=link(d.name,'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.name+' '+(d.address||'')+' '+d.town+' Ontario'));nameLink.className='establishment-link';nameLink.setAttribute('aria-label',d.name+' — open in Google Maps');
 const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');arrow.setAttribute('viewBox','0 0 16 16');arrow.setAttribute('class','external-mark');arrow.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M4 12 12 4M5 4h7v7');arrow.append(path);nameLink.append(arrow);title.append(nameLink);heading.append(title);
 const address=node('p',[d.address,d.locality,d.town].filter(Boolean).join(' · '));address.className='address';heading.append(address);
 if(userLocation&&d.coords){const distance=node('p',distanceKm(userLocation,d.coords).toFixed(1)+' km away · straight line');distance.className='distance';heading.append(distance);}
 if(d.coords){const show=node('button','Show on map');show.className='show-map';show.type='button';show.onclick=()=>{selectedId=d.id;setView('map')};heading.append(show);}
 card.id='venue-'+d.id;if(selectedId===d.id)card.classList.add('selected');
 const badge=node('span',d.cuisine);badge.className='cuisine';top.append(heading,badge);card.append(top);
 const coverage=node('div','');coverage.className='coverage';
 d.mentions.forEach(m=>{
  const row=node('div','');row.className='mention';
  const date=node('div','');date.className='datebox';
  const when=m.date?new Date(m.date+'T12:00:00Z'):null;
  const dateText=node('strong',when?when.toLocaleDateString('en-CA',{month:'short',day:'numeric',timeZone:'UTC'}):'Undated');
  date.append(dateText,node('span',when?String(when.getUTCFullYear()):'Coverage'));
  const copy=node('div','');copy.className='mention-copy';copy.append(link(m.creator,m.url));
  const type=node('p',m.type);type.className='mention-type';copy.append(type);
  const sponsor=node('p','Sponsorship: '+m.sponsorship.toLowerCase());sponsor.className='sponsorship';copy.append(sponsor);row.append(date,copy);coverage.append(row);
 });card.append(coverage);const outletCount=editorialOutlets(d).size;if(outletCount){const tally=node('p',outletCount+' editorial outlet'+(outletCount===1?'':'s')+' in reviewed sources');tally.className='outlet-count';card.append(tally);}const status=node('p',d.status);status.className='venue-status';card.append(status);el('list').append(card);
});if(!rows.length){const empty=node('p','No matching places. Try clearing a filter.');empty.className='empty';el('list').append(empty)};if(view==='map')renderMap(rows);}

function setView(v){view=v;el('list').hidden=v!=='list';el('map').hidden=v!=='map';el('mapNote').hidden=v!=='map';el('listBtn').setAttribute('aria-pressed',v==='list');el('mapBtn').setAttribute('aria-pressed',v==='map');render()}el('listBtn').onclick=()=>setView('list');el('mapBtn').onclick=()=>setView('map');['search','town','creator','specialty'].forEach(id=>el(id).addEventListener('input',render));render();
// Distance is the default: ask the browser for location once on page load.
el('locateBtn').click();
} catch(error) { document.getElementById('count').textContent='Listings could not load. Please refresh to try again.'; console.error(error); }
