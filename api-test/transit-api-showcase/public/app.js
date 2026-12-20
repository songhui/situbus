import { parseCatalog } from './catalog.js';
const base = 'https://api.entur.io';
let catalog;
let citySlug;
const credentialInputs = new Map();

function renderCredentials() {
  const section = document.getElementById('credentials');
  const container = document.getElementById('credential-fields');
  container.replaceChildren();
  credentialInputs.clear();
  const credentials = catalog.credentials || [];
  section.hidden = credentials.length === 0;

  for (const credential of credentials) {
    const field = add(container, 'div', '', 'credential-field');
    const inputId = `api-key-${credential.provider}`;
    const label = add(field, 'label', `${credential.label} (${credential.required ? 'required' : 'optional'})`);
    label.htmlFor = inputId;
    const input = document.createElement('input');
    input.type = 'password';
    input.id = inputId;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = 512;
    input.placeholder = `Enter your ${credential.label}`;
    field.append(input);
    add(field, 'p', credential.description);
    const link = add(field, 'a', credential.registrationLabel);
    link.href = credential.registrationUrl;
    link.target = '_blank';
    link.rel = 'noreferrer';
    const status = add(field, 'p', 'No key entered', 'key-status');
    status.setAttribute('aria-live', 'polite');
    input.addEventListener('input', () => {
      status.textContent = input.value.trim() ? 'Key entered for this page' : 'No key entered';
    });
    credentialInputs.set(credential.provider, { input, required: credential.required, label: credential.label });
  }
}

window.addEventListener('pagehide', () => {
  for (const { input } of credentialInputs.values()) input.value = '';
});
function option(select, value, label) { const el=document.createElement('option'); el.value=value; el.textContent=label; select.append(el); }
function control(card, field) {
  const label=document.createElement('label'); label.textContent=field.label+' ';
  let input;
  if(field.options||field.name==='source'||field.name==='stop'||field.name==='mode'||field.name==='age') {
    input=document.createElement('select');
    if(field.options) field.options.forEach(item=>option(input,item.value,item.label));
    if(field.name==='source') option(input,catalog.source,`${catalog.source} · ${catalog.sourceName}`);
    if(field.name==='stop') catalog.stops.forEach(stop=>option(input,stop.id,stop.name));
    if(field.name==='mode') ['BUS','COACH','TRAM','FERRY','RAIL','METRO'].forEach(mode=>option(input,mode,mode));
    if(field.name==='age') [['PT1M','1 min'],['PT5M','5 min'],['PT15M','15 min']].forEach(([value,name])=>option(input,value,name));
    if(field.name==='age') input.value='PT5M';
  } else { input=document.createElement('input'); input.autocomplete='off'; input.placeholder=field.name==='line'?'e.g. 20':field.name==='stopFilter'?'optional NSR:Quay:…':'optional'; }
  if(field.default!=null) input.value=field.default;
  if(field.placeholder) input.placeholder=field.placeholder;
  input.disabled=!card.api.request.available;
  input.dataset.field=field.name; label.append(input); card.querySelector('.filters').append(label);
  input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{sync(card);empty(card,'Request updated','Run the request to see current data for these settings.');});
}
function createCard(api,index,container){
  const card=document.createElement('article');card.className='api-section api-card';card.dataset.api=api.request.id;card.api=api;
  card.innerHTML='<div class="section-heading"><div class="number"></div><div><div class="tag"></div><h3></h3><p></p><div class="api-facts"></div></div></div><div class="workbench"><div class="request-bar vehicle-request"><div class="request-main"><span class="method"></span><span class="endpoint"></span><button class="run">Run request <span>↗</span></button></div><div class="filters"></div></div><div class="response-grid"><div class="human"><div class="pane-head"><span>READABLE RESULT</span><span class="status"></span></div><div class="human-body"></div></div><div class="raw"><div class="pane-head"><span class="raw-label"></span><button class="copy">Copy</button></div><div class="raw-body"></div></div></div></div>';
  card.querySelector('.number').textContent=/^(GTFS|SIRI)/i.test(api.metadata.standard)?'STANDARD':'SERVICE API';
  card.querySelector('.tag').textContent=api.metadata.standard||'';
  card.querySelector('h3').textContent=api.title;
  card.querySelector('.section-heading p').textContent=api.description;
  const facts=card.querySelector('.api-facts');
  for(const key of ['content','resolution','coverage','limit']) {const span=add(facts,'span',`${key.toUpperCase()}: ${api.metadata[key]||'—'}`);}
  const method=card.querySelector('.method');method.textContent=api.request.method;method.classList.add(api.request.method==='POST'?'post':'get');
  card.querySelector('.raw-label').textContent=(api.request.id.startsWith('siri-')||api.request.id==='bods-siri-vm')?'RAW XML':(api.request.id.startsWith('gtfs-')||api.request.id==='bods-vehicles')?'DECODED PROTOBUF':'RAW JSON';
  api.request.controls.forEach(field=>control(card,field));
  if(!api.request.available){card.classList.add('unavailable');card.querySelector('.run').disabled=true;const note=add(card.querySelector('.section-heading>div:last-child'),'div',api.metadata.access||'This feed is not public for this city.','access-note');if(api.request.documentation||catalog.noticeUrl){const a=add(note,'a',' Access documentation ↗');a.href=api.request.documentation||catalog.noticeUrl;a.target='_blank';a.rel='noreferrer';}}
  if(api.request.available && api.request.documentation){const note=add(card.querySelector('.section-heading>div:last-child'),'p',api.metadata.access||'','filter-hint');const a=add(note,'a',' Documentation ↗');a.href=api.request.documentation;a.target='_blank';a.rel='noreferrer';}
  container.append(card);sync(card);
  if(api.request.available&&api.sample!=null)show(card,null,true);else empty(card,'Unavailable for live requests',api.metadata.access||'This feed is not published for this city.');
  card.querySelector('.run').addEventListener('click',()=>run(card));
  card.querySelector('.copy').addEventListener('click',async event=>{if(!card.dataset.raw)return;await navigator.clipboard.writeText(card.dataset.raw);const button=event.currentTarget;button.textContent='Copied';setTimeout(()=>button.textContent='Copy',1500);});
}
function inputs(card){const values={source:catalog.source,stop:catalog.stops?.[0]?.id||'',stopFilter:'',line:'',vehicleId:'',mode:'BUS',age:'PT5M'};for(const field of card.querySelectorAll('[data-field]'))values[field.dataset.field]=field.value.trim();return values;}
function substitute(value,params){if(typeof value==='string'){const match=value.match(/^{{([A-Za-z]+)}}$/);return match?params[match[1]]??null:value;}if(Array.isArray(value))return value.map(x=>substitute(x,params));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,substitute(item,params)]));return value;}
function queryFor(card){const config=card.api.request,values=inputs(card);let url;let body;
  if(!config.path)return {method:config.method,url:null};
  const origin={tfl:'https://api.tfl.gov.uk',bods:'https://data.bus-data.dft.gov.uk',sofia:'https://gtfs.sofiatraffic.bg'}[config.provider]||base;
  const template=values.line&&config.pathWithLine?config.pathWithLine:config.path;
  url=origin+template.replace(/{{([A-Za-z]+)}}/g,(_,key)=>encodeURIComponent(values[key]||''));
  if(config.method==='GET'){const query=new URLSearchParams(Object.entries(substitute(config.query||{},values)).filter(([,value])=>value));if(query.size)url+='?'+query;}
  else{const vars={...values,lineRef:values.line.includes(':')?values.line:values.line?`(resolve public code ${values.line})`:null,vehicleId:values.vehicleId||null};body={query:config.graphql,variables:substitute(config.variables,vars)};}
  const localFilters=Object.fromEntries([['stopFilter',config.localStopFilter],['routeId',config.localRouteFilter],['vehicleId',config.localVehicleFilter]].filter(([key,enabled])=>enabled&&values[key]).map(([key])=>[key,values[key]]));
  return{method:config.method,url,body,localFilters,localLineFilter:config.localLineFilter?values.line:null};}
function sync(card){const request=queryFor(card);if(!request.url){card.querySelector('.endpoint').textContent='No public endpoint confirmed';return;}const url=new URL(request.url),vars=request.body?.variables;card.querySelector('.endpoint').textContent=url.host+url.pathname+url.search+(vars?' · '+Object.entries(vars).map(([k,v])=>`$${k}=${Array.isArray(v)?v.join(','):v??'—'}`).join(' '):'')+Object.entries(request.localFilters||{}).map(([key,value])=>` · local ${key}=${value}`).join('')+(request.localLineFilter?` · local line=${request.localLineFilter}`:'');}
function add(parent,tag,text,className){const node=document.createElement(tag);if(className)node.className=className;node.textContent=text;parent.append(node);return node;}
function time(value){if(value==null)return '—';const d=new Date(typeof value==='number'?value*1000:value);return Number.isNaN(d.getTime())?String(value):new Intl.DateTimeFormat('en-GB',{timeZone:catalog.timezone||'Europe/Oslo',hour:'2-digit',minute:'2-digit'}).format(d);}
function tree(value,name='response'){const wrap=document.createElement('div');if(value&&typeof value==='object'){const details=add(wrap,'details','');details.open=name==='response';add(details,'summary',`${name}: ${Array.isArray(value)?`[${value.length}]`:`{${Object.keys(value).length}}`}`);for(const [key,child] of Object.entries(value))details.append(tree(child,key));}else{const leaf=add(wrap,'div','', 'tree-leaf');add(leaf,'span',`${name}: `,'tree-key');add(leaf,'span',JSON.stringify(value),typeof value==='string'?'tree-string':'tree-value');}return wrap;}
function row(parent,title,detail,side){const el=add(parent,'div','', 'result-row');const top=add(el,'div','', 'result-top');add(top,'strong',title);add(top,'span',side||'');if(detail)add(el,'div',detail,'result-detail');return el;}
function xmlText(node,name){return node?.getElementsByTagNameNS('*',name)[0]?.textContent?.trim()||null;}
function localized(list){return list?.find(x=>x.language==='en')?.value||list?.[0]?.value||null;}
const alertEffects={1:'No service',2:'Reduced service',3:'Significant delays',4:'Detour',5:'Additional service',6:'Modified service',7:'Other effect',8:'Unknown effect',9:'Stop moved',10:'No effect',11:'Accessibility issue'};
function renderReadable(card,value,request,sampleMode,lookup){
  const body=card.querySelector('.human-body');body.replaceChildren();const type=card.dataset.api;
  if(type==='gtfs-trips'){
    add(body,'div',`${value.matchingTripCount||0} matching trip updates`,'result-title');for(const trip of (value.trips||[]).slice(0,10)){const stop=trip.stops?.[0];const detail=trip.trip?.scheduleRelationship===3?'Trip cancelled':stop?`Stop ${stop.stopId||stop.stopSequence||'—'} · departure ${time(stop.departureTime)} · delay ${stop.departureDelay??trip.delay??'—'} sec`:'No stop event in decoded sample';row(body,trip.trip?.routeId||trip.trip?.tripId||'Trip',detail,trip.trip?.tripId);}
  }else if(type==='departures'){
    const place=value.data?.stopPlace;add(body,'div',place?.name||'No stop returned','result-title');for(const call of place?.estimatedCalls||[])row(body,`${call.serviceJourney?.line?.publicCode||'—'} → ${call.destinationDisplay?.frontText||'Unknown destination'}`,call.cancellation?'Cancelled':call.realtime?'Live estimate':'Scheduled',time(call.expectedDepartureTime));
  }else if(type==='tfl-arrivals'){
    const arrivals=[...value].sort((a,b)=>(a.timeToStation??Infinity)-(b.timeToStation??Infinity));
    add(body,'div',`${arrivals.length} arrival predictions`,'result-title');
    for(const item of arrivals.slice(0,12))row(body,`${item.lineName||item.lineId} → ${item.destinationName||'Unknown destination'}`,`${item.stationName||''} · ${item.vehicleId||'No vehicle ID'}`,item.timeToStation==null?time(item.expectedArrival):`${Math.max(0,Math.ceil(item.timeToStation/60))} min`);
  }else if(type==='tfl-line-status'){
    add(body,'div',`${value.length} lines returned`,'result-title');
    for(const line of value)for(const status of line.lineStatuses||[])row(body,`${line.name} · ${status.statusSeverityDescription||'Status'}`,status.reason||status.disruption?.description||'', '');
  }else if(type==='tfl-stop-disruptions'){
    add(body,'div',`${value.length} stop disruptions`,'result-title');
    for(const item of value.slice(0,12))row(body,item.commonName||item.atcoCode||'Stop',item.description||'No description',item.type||'');
  }else if(type==='gtfs-vehicles'||type==='bods-vehicles'){
    add(body,'div',`${value.entityCount||0} vehicle positions`,'result-title');for(const entity of (value.entities||[]).slice(0,10))row(body,entity.trip?.routeId||entity.vehicle?.id||'Vehicle',`${entity.position?.latitude?.toFixed(5)??'—'}, ${entity.position?.longitude?.toFixed(5)??'—'} · ${entity.vehicle?.id||'No vehicle ID'}`,time(entity.timestamp));
  }else if(type==='vehicles'){
    add(body,'div',`${value.data?.vehicles?.length||0} matching vehicles`,'result-title');for(const vehicle of (value.data?.vehicles||[]).slice(0,10)){const detail=[vehicle.vehicleId||'No vehicle ID',`${vehicle.location?.latitude?.toFixed(5)??'—'}, ${vehicle.location?.longitude?.toFixed(5)??'—'}`,vehicle.speed!=null?`${(vehicle.speed*3.6).toFixed(1)} km/h`:null,vehicle.delay!=null?`${vehicle.delay} sec delay`:null,vehicle.occupancyStatus].filter(Boolean).join(' · ');row(body,`${vehicle.line?.publicCode||vehicle.line?.lineName||'Line'} → ${vehicle.destinationName||'Destination unknown'}`,detail,time(vehicle.lastUpdated));}
  }else if(type==='gtfs-alerts'){
    add(body,'div',`${value.alertCount||0} service alerts`,'result-title');for(const alert of (value.alerts||[]).slice(0,10))row(body,alert.header||'Untitled alert',`${alertEffects[alert.effect]||'Service notice'} · ${alert.description||'No description'}`,alert.affected?.[0]?.routeId||'Network');
  }else if(type==='situations'){
    add(body,'div',`${value.data?.situations?.length||0} active situations`,'result-title');for(const item of (value.data?.situations||[]).slice(0,10))row(body,localized(item.summary)||'Untitled situation',localized(item.description)||'No description',item.severity||'');
  }else{
    const xml=new DOMParser().parseFromString(value,'application/xml');const nodeName={'siri-et':'EstimatedVehicleJourney','siri-vm':'VehicleActivity','bods-siri-vm':'VehicleActivity','siri-sx':'PtSituationElement'}[type];let nodes=[...xml.getElementsByTagNameNS('*',nodeName)];if(request.localLineFilter)nodes=nodes.filter(node=>(xmlText(node,'PublishedLineName')||xmlText(node,'LineRef'))?.toLowerCase()===request.localLineFilter.toLowerCase());add(body,'div',`${nodes.length} ${type==='siri-sx'?'situations':(type==='siri-vm'||type==='bods-siri-vm')?'vehicle activities':'estimated journeys'} in response`,'result-title');for(const node of nodes.slice(0,10)){if(type==='siri-et')row(body,xmlText(node,'LineRef')||'Journey',xmlText(node,'StopPointRef')||'Open XML for stop details',time(xmlText(node,'ExpectedDepartureTime')));if(type==='siri-vm'||type==='bods-siri-vm')row(body,xmlText(node,'PublishedLineName')||xmlText(node,'LineRef')||'Vehicle',`${xmlText(node,'Latitude')||'—'}, ${xmlText(node,'Longitude')||'—'}`,xmlText(node,'VehicleRef'));if(type==='siri-sx')row(body,xmlText(node,'Summary')||'Situation',xmlText(node,'Description')||'',xmlText(node,'SituationNumber'));}
  }
  const details=add(body,'div','', 'request-details');add(details,'strong',sampleMode?'ILLUSTRATIVE SAMPLE · NO LIVE REQUEST':'LIVE RESPONSE');
  if(lookup)add(details,'div','A line-number lookup ran before the vehicle query.');
  add(details,'div',`${request.method} ${request.url}`);
  if(request.body)add(details,'div',`Variables: ${JSON.stringify(request.body.variables)}`);
  if(request.localFilter)add(details,'div',`Local filter after full feed download: ${request.localFilter}`);
  if(Object.keys(request.localFilters||{}).length)add(details,'div',`Local filters after feed download: ${JSON.stringify(request.localFilters)}`);
  if(request.localLineFilter)add(details,'div',`Readable result filtered by public line ${request.localLineFilter}; raw XML contains the full response.`);
  const credential = credentialInputs.get(card.api.request.provider);
  add(details,'div',credential ? `Authentication: ${credential.label} (${credential.required ? 'required' : 'optional'}, entered above)` : card.api.request.provider==='sofia'?'Authentication: no API key required':'ET-Client-Name: situbus-api-showcase');
}
function show(card,payload,sampleMode=false){const value=sampleMode?card.api.sample:payload.data,request=sampleMode?queryFor(card):payload.request;const status=card.querySelector('.status');status.textContent=sampleMode?'SAMPLE · OFFLINE':`LIVE · ${(card.api.request.provider||'entur').toUpperCase()}`;status.className='status';card.dataset.raw=typeof value==='string'?value:JSON.stringify(value,null,2);const raw=card.querySelector('.raw-body');raw.replaceChildren();if(typeof value==='string')add(raw,'pre',value,'json');else raw.append(tree(value));renderReadable(card,value,request,sampleMode,!!payload?.lookup);}
function empty(card,title,detail,error=false){const status=card.querySelector('.status');status.textContent=error?'REQUEST FAILED':card.api.request.available?'READY':'UNAVAILABLE';status.className=error?'status error':'status';const body=card.querySelector('.human-body');body.replaceChildren();const box=add(body,'div','', 'empty');add(box,'span',error?'!':'↗','icon');add(box,'strong',title);add(box,'small',detail);if(error&&card.api.sample!=null){const button=add(box,'button','Show illustrative sample','sample-button');button.addEventListener('click',()=>show(card,null,true));}card.querySelector('.raw-body').replaceChildren();card.dataset.raw='';}
async function run(card) {
  if (!card.api.request.available) return;
  const credential = credentialInputs.get(card.api.request.provider);
  const apiKey = credential?.input.value.trim();
  if (credential?.required && !apiKey) {
    credential.input.focus();
    empty(card, `${credential.label} required`, 'Enter your personal key in the API access section above, then run again.', true);
    return;
  }
  const params = new URLSearchParams({ city: citySlug });
  for (const [key, value] of Object.entries(inputs(card))) if (value) params.set(key, value);
  const headers = apiKey ? { 'X-Showcase-Api-Key': apiKey } : {};
  const button = card.querySelector('.run');
  button.disabled = true;
  button.textContent = 'Loading…';
  try {
    const response = await fetch(`/api/${card.api.request.id}?${params}`, { cache: 'no-store', headers });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
    if (payload.data?.errors?.length) throw new Error(payload.data.errors[0].message || 'GraphQL error');
    show(card, payload);
  } catch (error) {
    empty(card, error.message, 'Check the selected source, API key or connection, or inspect an illustrative sample.', true);
  } finally {
    button.disabled = false;
    button.innerHTML = 'Run request <span>↗</span>';
  }
}
async function load(){const cityResponse=await fetch('/api/cities',{cache:'no-store'});if(!cityResponse.ok)throw new Error('Could not load city list');const cities=await cityResponse.json();if(!cities.length)throw new Error('No city catalogs found');const picker=document.getElementById('city-select');picker.replaceChildren();cities.forEach(city=>option(picker,city.slug,city.title));citySlug=new URLSearchParams(location.search).get('city')||cities[0].slug;if(!cities.some(city=>city.slug===citySlug))citySlug=cities[0].slug;
  const response=await fetch(`/${citySlug}.md`,{cache:'no-store'});if(!response.ok)throw new Error('Could not load city catalog');catalog=parseCatalog(await response.text());
  renderCredentials();
  picker.value=citySlug;
  picker.addEventListener('change',event=>{location.href=`?city=${encodeURIComponent(event.target.value)}`;});
  document.title=`${catalog.title} · Situbus API atlas`;
  document.getElementById('hero-title').innerHTML='Real-time bus<br><em>data atlas.</em>';
  document.getElementById('hero-lede').textContent=`${catalog.title}: ${catalog.intro}`;
  document.getElementById('hero-region').textContent=catalog.region+'\n'+(catalog.country||'Norway');
  document.getElementById('hero-provider').textContent=`DATA PROVIDER · ${catalog.sourceName.toUpperCase()}${catalog.country?'':' / ENTUR'}`;
  document.getElementById('catalog-intro').textContent=`${catalog.title} · Each category starts with GTFS Realtime, then SIRI, then service-specific APIs.`;
  document.getElementById('availability-title').textContent=`Availability in ${catalog.title}`;
  document.getElementById('availability-text').textContent=catalog.notice;
  document.getElementById('availability-link').href=catalog.noticeUrl;
  document.getElementById('coverage-link').href=catalog.coverageUrl;
  document.getElementById('coverage-link').textContent='Data provider documentation ↗';
  document.getElementById('attribution').textContent=catalog.attribution||'Data © Entur · NLOD licence';
  document.getElementById('attribution').href=catalog.licenseUrl||'https://data.norge.no/nlod/en/2.0';
  document.getElementById('markdown-link').href=`/${citySlug}.md`;
  document.getElementById('category-count').textContent=`${String(catalog.categories.length).padStart(2,'0')} DATA CATEGORIES`;
  document.getElementById('api-count').textContent=`${String(catalog.categories.flatMap(category=>category.apis).length).padStart(2,'0')} API EXAMPLES`;
  const nav=document.getElementById('category-nav'),root=document.getElementById('categories');nav.replaceChildren();root.replaceChildren();
  catalog.categories.forEach((category,index)=>{const anchor=`category-${index+1}`;const link=add(nav,'a',`${String(index+1).padStart(2,'0')}  ${category.name}  ↗`);link.href='#'+anchor;const section=add(root,'section','', 'category');section.id=anchor;const header=add(section,'div','', 'category-header');add(header,'span',`${String(index+1).padStart(2,'0')} / ${['WHEN','WHERE','WHAT CHANGED'][index]||'DATA'}`);const text=add(header,'div','');add(text,'h2',category.name);add(text,'p',category.description);const list=add(section,'div','', 'api-list');category.apis.forEach((api,rank)=>createCard(api,rank,list));});
}
load().catch(error=>{document.getElementById('hero-lede').textContent=error.message;});
