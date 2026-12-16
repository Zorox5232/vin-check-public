'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TR={A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,J:1,K:2,L:3,M:4,N:5,P:7,R:9,S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9};
const WT=[8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
const val=c=>/\d/.test(c)?+c:TR[c];
function check(v){let s=0;for(let i=0;i<17;i++)s+=val(v[i])*WT[i];const r=s%11;return r===10?'X':String(r)}
const YC='ABCDEFGHJKLMNPRSTVWXY123456789';
function years(c){const i=YC.indexOf(c);if(i<0)return [];const now=new Date().getFullYear()+1;return [1980+i,2010+i,2040+i].filter(y=>y<=now)}
const WMI={WBA:'BMW (car)',WBS:'BMW M',WBX:'BMW (SUV)',WBY:'BMW i',WMW:'MINI','5UX':'BMW SUV (USA)','5YM':'BMW M SUV (USA)','4US':'BMW (USA)',WDB:'Mercedes-Benz',WDD:'Mercedes-Benz',WDC:'Mercedes-Benz SUV',W1K:'Mercedes-Benz',W1N:'Mercedes-Benz SUV','4JG':'Mercedes-Benz SUV (USA)',WAU:'Audi',WUA:'Audi Sport',TRU:'Audi (Hungary)',WVW:'Volkswagen',WVG:'Volkswagen SUV',WV1:'VW Commercial',WV2:'VW Bus',WP0:'Porsche',WP1:'Porsche SUV',YV1:'Volvo',YV4:'Volvo SUV',LYV:'Volvo (China)','7JR':'Volvo (USA)',VF1:'Renault',VF3:'Peugeot',VF7:'Citroën',ZFA:'Fiat',ZFF:'Ferrari',ZAR:'Alfa Romeo',SAL:'Land Rover',SAJ:'Jaguar',TMB:'Škoda',VSS:'SEAT',JN1:'Nissan',JN8:'Nissan SUV',JM1:'Mazda',JMZ:'Mazda (Europe)',JT2:'Toyota',JTD:'Toyota',JTE:'Toyota',JTH:'Lexus',JHM:'Honda',JF1:'Subaru',JF2:'Subaru',JA3:'Mitsubishi',JMB:'Mitsubishi (Europe)',KMH:'Hyundai',KNA:'Kia',KND:'Kia',U5Y:'Kia (Slovakia)',TMA:'Hyundai (Czechia)',WF0:'Ford (Germany)','1FA':'Ford (USA)','1FT':'Ford truck (USA)','1G1':'Chevrolet (USA)','1C4':'Chrysler/Jeep (USA)','2T1':'Toyota (Canada)','5YJ':'Tesla (USA)',LRW:'Tesla (China)',XP7:'Tesla (Germany)',W0L:'Opel',W0V:'Opel'};
function country(c){
 if('12345'.includes(c[0]))return c[0]==='2'?'Canada':c[0]==='3'?'Mexico':'USA';
 const m={J:'Japan',K:'South Korea',L:'China',S:c[1]<='M'?'United Kingdom':'Other',T:c[1]<='H'?'Switzerland':'Czechia / Hungary / other',V:c[1]<='R'?'France':'Spain',W:'Germany',X:'Russia / Netherlands',Y:c[1]<='E'?'Belgium / Finland':'Sweden / Finland',Z:'Italy',U:'Romania / Slovakia / other'};
 return m[c[0]]||'Unknown';
}
const usCar=v=>'12345'.includes(v[0]);

// The checks. k: key, g: stage, t: title, w: what it finds, h: how, paid, links: [label,url,copyVin]
function CHECKS(v){
 const q=encodeURIComponent(v);
 return [
 {k:'decode',g:'Online, before you see the car',t:'Car matches the listing',w:'The VIN decode must match what the seller advertises: make, year, engine size, power, fuel, body and drive. A mismatch means a wrong VIN or a dishonest listing.',h:'Import the listing, or paste its details: on autoplius, select from "Pirma registracija" down to the VIN, copy and paste below. Engine, power, body and drive are compared only when there is a US factory decode (US-market cars).',cmp:1,links:[['Full US factory decode','https://vpic.nhtsa.dot.gov/decoder/Decoder?VIN='+q]]},
 {k:'auction',g:'Online, before you see the car',t:'US crash and flood auctions',w:'Whether the car was sold at Copart or IAAI as an insurance write-off, with photos of the damage and the mileage at sale.',h:'Open all three. The app reads stat.vin and bid.cars and marks this check; bidfax you read yourself. If any shows a lot, look at the photos and the damage type. The archives aren\'t complete, so no result is a good sign, not proof.',links:[['stat.vin','https://stat.vin/cars/'+q],['bid.cars archive','https://bid.cars/en/search/archived/results?search-type=typing&query='+q],['bidfax (paste VIN)','https://bidfax.info/',1]]},
 {k:'recall',g:'Online, before you see the car',t:'Unrepaired recalls on this exact car',w:'Safety recalls BMW and other makers have never done on this VIN, such as faulty airbags.',h:'Opens the result for this VIN only. It only knows about repairs reported in the US, so a car that\'s been in Europe may have been fixed here: confirm at a dealer (see Dealer check below).',links:[['NHTSA exact-VIN result','https://www.nhtsa.gov/recalls?vymm='+q]]},
 {k:'cab',g:'Online, before you see the car',t:'Accidents in Lithuania',w:'Insured accidents this car caused in Lithuania in the last 5 years, from the motor insurers\' bureau CAB.',h:'Check everything searches CAB and reads the answer by itself. CAB allows 6 searches a day. It only lists accidents this car caused, not ones where it was hit.',links:[['CAB.lt check (paste VIN)','https://www.cab.lt/planuojantiems-isigyti-automobili/',1]]},
 {k:'regitra',g:'Online, before you see the car',t:'Registry: inspection, insurance, stolen',w:'Whether the car is on the wanted (stolen) register, its inspection and insurance status, from Regitra.',h:'Regitra needs the VIN plus the number plate. The plate is usually visible in the listing photos or on the car. The app reads it from the listing photos as soon as you import the listing. Check everything then fills in Regitra and searches by itself. If the plate isn\'t readable, type it below.',plate:1,links:[['Regitra search (paste VIN)','https://www.eregitra.lt/services/vehicle-registration/data-search',1]]},
 {k:'paid',g:'Online, before you see the car',t:'Mileage history and damage photos',paid:1,w:'Mileage readings over the years (a drop means the odometer was rolled back), damage records and photos from earlier sales.',h:'Only paid reports have this. The free previews show how many records each one has for this car, so compare them before you pay.',pdf:1,links:[['Autoistorija (free preview)','https://autoistorija.lt/en/car-history-check-by-vin/'+q],['carVertical (free precheck)','https://www.carvertical.com/en/precheck/searching?identifier='+q],['autoDNA (paste VIN)','https://www.autodna.com/',1]]},
 {k:'miles',g:'Online, before you see the car',t:'Mileage log',w:'Every mileage reading you can find, sorted by date. A reading lower than an earlier one means the odometer was rolled back.',h:'Add each reading with its date and source: US auction (usually in miles), old adverts, this listing, inspection documents and the dashboard when you see the car. Miles are converted to km.',log:1},
 {k:'eu',g:'Online, before you see the car',t:'Foreign registry mileage',w:'Free official inspection and mileage history, but only for cars that were once registered in that country.',h:'Skip this if the car was never registered there. Poland\'s register also asks for the Polish plate and the first registration date.',links:[['Poland: historiapojazdu.gov.pl','https://historiapojazdu.gov.pl/',1],['Estonia: eteenindus.mnt.ee','https://eteenindus.mnt.ee/',1]]},
 {k:'google',g:'Online, before you see the car',t:'Old adverts and photos',w:'Earlier sale listings with photos and mileage, forum posts or auction mirrors that mention this VIN.',h:'Search the exact VIN in quotes. Compare old photos and mileage with the current listing.',links:[['Google, exact VIN','https://www.google.com/search?q=%22'+q+'%22'],['Google Images, exact VIN','https://www.google.com/search?tbm=isch&q=%22'+q+'%22']]},
 {k:'plates',g:'At the car',t:'VIN plates match',w:'Swapped or altered VIN plates mean a stolen or rebuilt car.',h:'Type the VIN from each place. The app compares each one with this VIN.',vm:1},
 {k:'dealer',g:'At the car',t:'Dealer check by VIN',w:'Service records in the maker\'s system and whether recalls were done in Europe.',h:'Call or visit a service for that brand and ask them to check the VIN. It\'s usually free.'},
 {k:'insp',g:'At the car',t:'Independent inspection',w:'The car\'s condition today: hidden accident repairs, leaks, engine and gearbox faults.',h:'Pay an independent garage or a brand specialist (about €50–100). Check yourself too:',list:['Paint thickness on every panel (repainted panels mean an accident)','Cold start: no smoke, rattles or warning lights','Scan for fault codes with an OBD reader','Oil and coolant leaks under the engine','Even tyre wear, no pulling to one side','Gearbox shifts smoothly on a test drive, brakes don\'t judder']}
 ];
}

let cur='',saved=[],data={};
try{saved=JSON.parse(localStorage.getItem('vins')||'[]')}catch(e){}
const load=v=>{try{return JSON.parse(localStorage.getItem('vc:'+v)||'{}')}catch(e){return {}}};
const store=()=>{try{localStorage.setItem('vc:'+cur,JSON.stringify(data))}catch(e){}};
function drawRecent(){$('recent').innerHTML=saved.map(v=>'<button type="button" data-v="'+esc(v)+'">'+esc(v)+'</button>').join('')}
function remember(v){saved=[v,...saved.filter(x=>x!==v)].slice(0,6);try{localStorage.setItem('vins',JSON.stringify(saved))}catch(e){}drawRecent()}

function verdict(){
 const cs=CHECKS(cur),n=cs.length;
 const ok=cs.filter(c=>data[c.k]?.s==='ok').length,bad=cs.filter(c=>data[c.k]?.s==='bad');
 const t=$('vtitle');
 if(bad.length){t.textContent=bad.length+' problem'+(bad.length>1?'s':'')+' found';t.className='bad'}
 else if(ok===n){t.textContent='All '+n+' checks passed';t.className='ok'}
 else{t.textContent=(n-ok)+' of '+n+' checks left';t.className=''}
 $('vbar').innerHTML='<i style="width:'+(ok/n*100)+'%;background:var(--ok)"></i><i style="width:'+(bad.length/n*100)+'%;background:var(--bad)"></i>';
 $('vcount').textContent=ok+' OK · '+bad.length+' problem'+(bad.length===1?'':'s');
 const dr=drops(),mm=mismatches();
 const mmLi=mm.length&&data.decode?.s!=='bad'?'<li><b>Listing vs VIN</b>: '+mm.map(r=>esc(r.f)).join(', ')+' '+(mm.length>1?'don\'t':'doesn\'t')+' match. Check, then mark "Car matches the listing" as a problem.</li>':'';
 $('vprob').innerHTML=bad.map(c=>'<li><b>'+esc(c.t)+'</b>'+(data[c.k].n?': '+esc(data[c.k].n):'')+'</li>').join('')+
  (dr&&data.miles?.s!=='bad'?'<li><b>Mileage log</b>: '+dr+' reading'+(dr>1?'s are':' is')+' lower than an earlier one. Check it, then mark the mileage log as a problem.</li>':'');
 $('vprob').innerHTML+=mmLi;
 if(dr&&!bad.length){t.textContent='Possible mileage rollback';t.className='bad'}
 else if(mm.length&&!bad.length){t.textContent='Listing doesn\'t match the VIN';t.className='bad'}
}

function drawChecks(v){
 let g='',h='';
 for(const c of CHECKS(v)){
  if(c.g!==g){g=c.g;h+='<div class="stage">'+esc(g)+'</div>'}
  const d=data[c.k]||{};
  h+='<div class="ck'+(d.s?' s-'+d.s:'')+'" id="ck-'+c.k+'" data-k="'+c.k+'">'+
   '<h3>'+esc(c.t)+(c.paid?' <em class="paid">Paid</em>':' <em>Free</em>')+'</h3>'+
   '<p>'+esc(c.w)+'</p><p class="how">'+esc(c.h)+'</p>'+
   (c.list?'<ul class="list">'+c.list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+
   (c.vm?'<div class="vm">'+[['ws','Windscreen'],['door','Driver\'s door pillar'],['doc','Registration document']].map(([id,l])=>'<div><label for="vm-'+id+'">'+l+'</label><input id="vm-'+id+'" data-vm="'+id+'" maxlength="17" spellcheck="false" value="'+esc((d.vm||{})[id]||'')+'"><div class="r" id="vmr-'+id+'"></div></div>').join('')+'</div>':'')+
   (c.cmp?'<div class="lf" id="cmp-urlrow"><label class="src">Listing link<input id="cmp-url" type="url" placeholder="https://autoplius.lt/skelbimai/…"></label><button class="btn" type="button" id="cmp-imp">Import</button></div>'+
    '<label class="pl">Listing details<textarea id="cmp-txt" placeholder="Pirma registracija&#10;2012-12&#10;Rida&#10;154 120 km&#10;Variklis&#10;2996 cm³, 234 AG (172kW)&#10;…"></textarea></label><button class="btn alt" type="button" id="cmp-go" style="margin-top:8px">Compare</button><div id="cmp-msg" class="r"></div><div id="cmp-out"></div>':'')+
   (c.log?'<div class="lf"><label>Date<input type="date" id="lg-d"></label><label>Reading<input type="number" id="lg-v" min="0" inputmode="numeric"></label><label>Unit<select id="lg-u"><option value="km">km</option><option value="mi">miles</option></select></label><label class="src">Source<input id="lg-s" placeholder="e.g. US auction, old advert"></label><button class="btn" type="button" id="lg-add">Add</button></div><div id="lg-msg" class="r"></div><div id="lg-list"></div>':'')+
   (c.plate?'<div class="plate"><div><label for="plate">Number plate</label><input id="plate" maxlength="10" value="'+esc(d.plate||'')+'"></div><div><label for="doc">Registration document no. (from the seller)</label><input id="doc" maxlength="12" value="'+esc(d.doc||'')+'"></div><button class="btn alt" type="button" id="cpplate">Copy plate</button></div>':'')+
   (c.links?'<div class="acts">'+c.links.map(([l,u,cp])=>'<a href="'+esc(u)+'" target="_blank" rel="noopener"'+(cp?' data-copy="1"':'')+'>'+esc(l)+'</a>').join('')+'</div>':'')+
   (c.pdf?'<div class="acts"><button class="lk" type="button" id="pdf">Read a report PDF</button></div><p class="how">Bought a report? Open it here as a PDF, or open it on the right and press Read report. The app fills in the mileage and damage.</p>':'')+
   '<div class="live" id="live-'+c.k+'" hidden></div>'+
   '<div class="st" role="group" aria-label="Result">'+[['','Not checked',''],['ok','OK','o'],['bad','Problem','b']].map(([s,l,cl])=>'<button type="button" class="'+cl+'" data-s="'+s+'" aria-pressed="'+((d.s||'')===s)+'">'+l+'</button>').join('')+'</div>'+
   '<textarea placeholder="Notes" data-note="1">'+esc(d.n||'')+'</textarea>'+
  '</div>';
 }
 $('cks').innerHTML=h;
 vmCheck();drawLog();drawCmp();drawAuction();drawRecall();drawCab();drawPaid();
}

// Mileage log: sort by date, convert miles, flag drops
function logRows(){
 const L=((data.miles||{}).log||[]).map((r,i)=>({...r,i,km:Math.round(r.u==='mi'?r.v*1.609344:r.v)}));
 L.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.i-b.i);
 let max=-1,prev=null;
 for(const r of L){r.drop=max>=0&&r.km<max;r.prevMax=max;
  if(prev&&!r.drop){const days=(new Date(r.d)-new Date(prev.d))/864e5;r.rate=days>30?Math.round((r.km-prev.km)/days*365):null}
  if(r.km>max)max=r.km;if(!r.drop)prev=r}
 return L;
}
function drawLog(){
 const el=$('lg-list');if(!el)return;
 const L=logRows(),f=n=>n.toLocaleString('lt-LT');
 el.innerHTML=L.length?L.map(r=>'<div class="lg'+(r.drop?' drop':'')+'"><span>'+esc(r.d)+'</span><b>'+f(r.km)+' km</b><span>'+esc(r.s||'')+(r.u==='mi'?' ('+f(r.v)+' mi)':'')+'</span><button class="x" type="button" data-del="'+r.i+'" aria-label="Delete reading">×</button>'+
  (r.drop?'<small>Lower than an earlier reading of '+f(r.prevMax)+' km: possible rollback</small>':r.rate!=null?'<small>About '+f(r.rate)+' km a year since the previous reading</small>':'')+'</div>').join(''):'<p class="mute" style="margin:10px 0 0">No readings yet.</p>';
}
const drops=()=>logRows().filter(r=>r.drop).length;
function addReading(){
 const d=$('lg-d').value,v=+$('lg-v').value,u=$('lg-u').value,s=$('lg-s').value.trim(),m=$('lg-msg');
 if(!d||!(v>=0)||$('lg-v').value===''){m.textContent='Enter a date and a reading.';return}
 m.textContent='';
 data.miles=data.miles||{};(data.miles.log=data.miles.log||[]).push({d,v,u,s});store();
 $('lg-v').value='';$('lg-s').value='';drawLog();verdict();
}

// Listing vs decode
const NH={};let decoding=null;
const LAB={'pirma registracija':'reg','rida':'km','variklis':'eng','kuro tipas':'fuel','kėbulo tipas':'body','durų skaičius':'doors','varantieji ratai':'drive','pavarų dėžė':'gear','pirmosios registracijos šalis':'country','kėbulo numeris (vin)':'vinp'};
const MAKES=['BMW','MINI','Mercedes-Benz','Mercedes','Audi','Volkswagen','VW','Porsche','Volvo','Renault','Peugeot','Citroen','Citroën','Fiat','Ferrari','Alfa Romeo','Land Rover','Jaguar','Skoda','Škoda','SEAT','Nissan','Mazda','Toyota','Lexus','Honda','Subaru','Mitsubishi','Hyundai','Kia','Ford','Chevrolet','Chrysler','Jeep','Dodge','Tesla','Opel'];
function parseListing(text,title){
 const L={},lines=String(text).split(/\r?\n/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
 for(let i=0;i<lines.length;i++){
  const low=lines[i].toLowerCase();
  for(const [lab,k] of Object.entries(LAB)){
   if(L[k])continue;
   if(low===lab){L[k]=lines[i+1]||'';break}
   if(low.startsWith(lab+' ')||low.startsWith(lab+':')){L[k]=lines[i].slice(lab.length).replace(/^[:\s]+/,'');break}
  }
 }
 const src=(title||'')+'\n'+text;
 for(const m of MAKES){if(new RegExp('(^|[\\s,])'+m.replace(/[-]/g,'\\-')+'([\\s,]|$)','i').test(src)){L.make=m;break}}
 const out={make:L.make||'',title:(title||'').split('|')[0].trim()};
 if(L.reg){const y=L.reg.match(/(19|20)\d\d/);if(y)out.year=+y[0];out.reg=L.reg}
 if(L.km){const n=L.km.replace(/[^\d]/g,'');if(n)out.km=+n}
 if(L.eng){out.eng=L.eng;const cc=L.eng.match(/(\d{3,5})\s*cm/i),hp=L.eng.match(/(\d{2,4})\s*(AG|hp|AJ)\b/i),kw=L.eng.match(/(\d{2,4})\s*kW/i),l=L.eng.match(/(\d[.,]\d)\s*l\b/i);
  if(cc)out.cc=+cc[1];else if(l)out.cc=Math.round(parseFloat(l[1].replace(',','.'))*1000);
  if(hp)out.hp=+hp[1];else if(kw)out.hp=Math.round(kw[1]*1.341)}
 for(const k of ['fuel','body','doors','drive','gear','country'])if(L[k])out[k]=L[k];
 if(L.vinp)out.vinp=L.vinp.replace(/rodyti/i,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 return out;
}
const norm=s=>String(s||'').toLowerCase();
const FUEL=[[/benzin|petrol|gasoline/,'petrol'],[/dyzel|diesel/,'diesel'],[/elektr|electric/,'electric'],[/hibrid|hybrid/,'hybrid'],[/dujos|lpg|cng/,'gas']];
const BODY=[[/kup|coupe/,'coupe'],[/kabriolet|convertible|cabrio|roadster/,'convertible'],[/sedan|saloon/,'sedan'],[/universal|wagon|estate|touring/,'wagon'],[/heč|hatch|liftback/,'hatchback'],[/visureig|suv|sport utility|krosover|crossover/,'suv'],[/vienatūr|minivan|mpv|van/,'van'],[/pikap|pickup/,'pickup']];
const DRIVE=[[/galin|rear|rwd/,'rear'],[/priekin|front|fwd/,'front'],[/visi|keturi|all|awd|4wd|4x4/,'all']];
const GEAR=[[/automat|automatic|cvt|dct/,'automatic'],[/mechanin|manual/,'manual']];
const cls=(map,s)=>{s=norm(s);for(const [r,v] of map)if(r.test(s))return v;return ''};
function compareRows(L,v){
 const nh=NH[v],R=[];
 const row=(f,lv,dv,st,note)=>R.push({f,lv,dv,st,note});
 if(L.vinp){const ok=L.vinp.length>=17?L.vinp===v:v.startsWith(L.vinp);row('VIN in listing',L.vinp+(L.vinp.length<17?'…':''),v,ok?'ok':'bad',ok?'':'The listing shows a different VIN')}
 const dm=nh&&nh.Make?nh.Make:(WMI[v.slice(0,3)]||'').split(' ')[0];
 if(L.make){if(dm){const ok=norm(dm).includes(norm(L.make).split('-')[0])||norm(L.make).includes(norm(dm));row('Make',L.make,dm,ok?'ok':'bad')}else row('Make',L.make,'—','na')}
 const ys=years(v[9]),my=nh&&+nh.ModelYear||ys[ys.length-1];
 if(L.year&&my){const d=L.year-my;row('Year',L.reg||String(L.year),'Model year '+my,d>=-1&&d<=1?'ok':d===2?'warn':'bad',d===2?'First registered 2 years after the model year: ask why':d>2||d<-1?'Year doesn\'t fit the VIN':'')}
 if(L.cc){const dc=nh?(+nh.DisplacementCC||Math.round(+nh.DisplacementL*1000)):0;dc?row('Engine size',L.cc+' cm³',dc+' cm³',Math.abs(L.cc-dc)<=60?'ok':'bad'):row('Engine size',L.cc+' cm³','—','na')}
 if(L.hp){const dh=nh?+nh.EngineHP:0;if(dh){const r=Math.abs(L.hp-dh)/dh;row('Power',L.hp+' hp',dh+' hp',r<=.1?'ok':r<=.2?'warn':'bad',r>.1&&r<=.2?'Power differs more than usual: possible tuning or a different engine':'')}else row('Power',L.hp+' hp','—','na')}
 const pair=(f,map,lv,dv)=>{if(!lv)return;const a=cls(map,lv),b=dv?cls(map,dv):'';if(!dv||!b){row(f,lv,dv||'—','na');return}row(f,lv,dv,a===b?'ok':'bad')};
 pair('Fuel',FUEL,L.fuel,nh&&nh.FuelTypePrimary);
 pair('Body',BODY,L.body,nh&&nh.BodyClass);
 if(L.doors){const dd=nh&&+nh.Doors;dd?row('Doors',L.doors,String(dd),(L.doors.match(/\d/g)||[]).map(Number).includes(dd)?'ok':'bad'):row('Doors',L.doors,'—','na')}
 pair('Drive',DRIVE,L.drive,nh&&nh.DriveType);
 pair('Gearbox',GEAR,L.gear,nh&&nh.TransmissionStyle);
 if(L.country&&/jav|usa|jungtin/i.test(L.country)){const us=!!(nh&&nh.Make);row('First registered',L.country,nh?(us?'US-market VIN':'No US data'):'—',nh?(us?'ok':'warn'):'na',nh&&!us?'Listing says USA but the US database doesn\'t know this VIN':'')}
 return R;
}
const mismatches=()=>{const L=(data.decode||{}).L;return L?compareRows(L,cur).filter(r=>r.st==='bad'):[]};
function drawCmp(){
 const o=$('cmp-out');if(!o)return;
 const L=(data.decode||{}).L;
 if(!L){o.innerHTML='';return}
 const R=compareRows(L,cur),bad=R.filter(r=>r.st==='bad').length,warn=R.filter(r=>r.st==='warn').length,na=R.filter(r=>r.st==='na').length;
 const lab={ok:'Match',bad:'Mismatch',warn:'Check',na:'Not in decode'};
 o.innerHTML=(L.title?'<p style="margin:12px 0 0"><b>'+esc(L.title)+'</b></p>':'')+
  '<div class="scroll"><table class="cmp"><thead><tr><th>Field</th><th>Listing</th><th>VIN decode</th><th>Result</th></tr></thead><tbody>'+
  R.map(r=>'<tr><td>'+esc(r.f)+'</td><td>'+esc(r.lv)+'</td><td>'+esc(r.dv)+'</td><td class="r-'+r.st+'">'+lab[r.st]+(r.note?'<small>'+esc(r.note)+'</small>':'')+'</td></tr>').join('')+'</tbody></table></div>'+
  '<p class="cmpsum '+(bad?'bad':'ok')+'">'+(bad?bad+' mismatch'+(bad>1?'es':'')+' between the listing and the VIN.':R.length?'No mismatches'+(warn?', '+warn+' to check':'')+'.':'Nothing recognised in the pasted text.')+'</p>'+
  (na&&!NH[cur]?'<p class="mute" style="font-size:14px;margin:4px 0 0">'+'Engine, power, body and drive need the US factory decode, which has no data yet.'+'</p>':'');
}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function useListing(L){
 if(!L||!Object.keys(L).some(k=>L[k]&&k!=='title')){$('cmp-msg').textContent='Couldn\'t find listing details. Copy from "Pirma registracija" down to the VIN.';return}
 $('cmp-msg').textContent='';
 data.decode=Object.assign(data.decode||{},{L});
 if(L.km){data.miles=data.miles||{};const lg=data.miles.log=data.miles.log||[];if(!lg.some(r=>r.s==='Listing'&&r.v===L.km))lg.push({d:today(),v:L.km,u:'km',s:'Listing'});drawLog()}
 store();autoMiles();autoCompare();
 if(L.photos?.length)autoPlate().catch(()=>{});
}
function autoMiles(){const n=((data.miles||{}).log||[]).length;if(drops())autoMark('miles','bad','Automatic: a reading is lower than an earlier one');else if(n>=2)autoMark('miles','ok','Automatic: '+n+' readings, mileage only goes up');drawLog();refreshCk('miles');verdict()}
const LISTING=/^https:\/\/((m|www)\.)?autoplius\.lt\/skelbimai\/[A-Za-z0-9._\/-]+$/;
const cleanUrl=u=>u.trim().replace(/[?#].*$/,'').replace(/\/\/(m|www)\./,'//');
function readListing(html){
 const doc=new DOMParser().parseFromString(html,'text/html');
 const rows=[...doc.querySelectorAll('.parameter-row')].map(r=>(r.querySelector('.parameter-label')?.textContent||'').trim()+'\n'+(r.querySelector('.parameter-value')?.textContent||'').replace(/\s+/g,' ').trim()).join('\n');
 if(!rows)return null;
 const L=parseListing(rows,doc.title||''),txt=s=>(doc.querySelector(s)?.textContent||'').replace(/\s+/g,' ').trim();
 const price=txt('.announcement-price .price').match(/(\d[\d\s\u00a0]*)\s*€/);
 const gal=html.slice(Math.max(0,html.indexOf('announcement-gallery-container')));
 const cat=[...doc.querySelectorAll('.crumb a[href*="/skelbimai/naudoti-automobiliai/"]')].map(a=>a.getAttribute('href')).filter(h=>/naudoti-automobiliai\/[^/?]+\/[^/?]+$/.test(h)).pop()||'';
 Object.assign(L,{params:rows.split('\n').reduce((o,x,i,A)=>{if(i%2===0&&x&&!/mėn/.test(x))o[x]=A[i+1]||'';return o},{}),
  desc:txt('.announcement-description').slice(0,4000),price:price?+price[1].replace(/\D/g,''):0,cat,
  photos:[...new Set([...gal.matchAll(/https:\/\/autoplius-img\.dgn\.lt\/ann_3_(\d+\/[A-Za-z0-9._-]+-\d+\.jpe?g)/g)].map(m=>m[1]))].slice(0,20)});
 return L;
}
const fullVin=L=>L&&/^[A-HJ-NPR-Z0-9]{17}$/.test(L.vinp||'')?L.vinp:'';
async function importUrl(){
 const u=cleanUrl($('cmp-url').value||''),m=$('cmp-msg'),v=cur;
 if(!LISTING.test(u)){m.textContent='Paste an autoplius listing link (https://autoplius.lt/skelbimai/…).';return}
 m.style.color='var(--mute)';m.textContent='Importing…';
 try{
  const L=readListing(await getUrl(u));
  if(v!==cur)return;
  m.style.color='';
  if(!L){m.textContent='Couldn\'t read that listing. It may have been removed. Paste the details instead.';return}
  data.decode=Object.assign(data.decode||{},{url:u});useListing(L);
 }catch(e){if(v!==cur)return;m.style.color='';m.textContent='Import failed: '+e.message+'. Paste the details instead.'}
}
// A listing link typed in the main box, or the listing open on the right
function takeListing(L,url){
 const v=fullVin(L);
 if(v){const d=load(v);d.decode=Object.assign(d.decode||{},{url,L});localStorage.setItem('vc:'+v,JSON.stringify(d));run(v);if(cur===v)useListing(L);return true}
 if(cur&&L.vinp&&L.vinp.length>=5&&cur.startsWith(L.vinp)){data.decode=Object.assign(data.decode||{},{url});$('cmp-url').value=url;useListing(L);return true}
 return false;
}
async function startFromLink(raw){
 const u=cleanUrl(raw),msg=$('msg');
 if(!LISTING.test(u)){msg.className='bad';msg.textContent='That link isn\'t an autoplius car listing.';return}
 msg.className='';msg.textContent='Reading the listing…';
 try{
  const L=readListing(await getUrl(u));
  if(!L){msg.className='bad';msg.textContent='Couldn\'t read that listing. It may have been removed.';return}
  if(takeListing(L,u)){if(msg.textContent==='Reading the listing…'){msg.className='ok';msg.textContent='Listing imported.'}return}
  const f=await vinFromListing(L,t=>{msg.className='';msg.textContent=t}).catch(()=>null);
  if(f){L.vinp=f.vin;takeListing(L,u);msg.textContent+=' VIN taken from '+f.from+': check it on the car.';return}
  msg.className='';msg.textContent=(L.title||'Listing')+': the full VIN isn\'t in the advert or its photos. Autoplius shows it to logged-in users: log in on the right if it asks, and the app imports the listing.';
  revealVin(u,1);
 }catch(e){msg.className='bad';msg.textContent='Couldn\'t read the listing: '+e.message+'.'}
}

function vmCheck(){
 for(const id of ['ws','door','doc']){
  const i=$('vm-'+id);if(!i)continue;
  const x=i.value.toUpperCase().replace(/[^A-Z0-9]/g,''),r=$('vmr-'+id);
  i.className='';r.textContent='';
  if(x.length===17){const m=x===cur;i.className=m?'match':'nomatch';r.textContent=m?'Matches':'Does NOT match this VIN';r.style.color=m?'var(--ok)':'var(--bad)'}
  else if(x)r.textContent=x.length+'/17';
 }
}

const begin=raw=>/^\s*https?:|autoplius\.lt/i.test(raw)?startFromLink(/^\s*http/i.test(raw)?raw:'https://'+raw.trim()):run(raw);
function run(raw){
 const v=raw.toUpperCase().replace(/[^A-Z0-9]/g,'');
 $('vin').value=v;
 const msg=$('msg');
 if(v.length!==17){msg.className='bad';msg.textContent='A VIN has 17 characters. This one has '+v.length+'.';return}
 if(/[IOQ]/.test(v)){msg.className='bad';msg.textContent='VINs never contain I, O or Q. Check for a 1 or 0 typed as a letter.';return}
 const cd=check(v),ok=cd===v[8];
 msg.className=ok?'ok':'bad';
 msg.textContent=ok?'Valid VIN: the check digit matches.':'Check digit does not match (expected '+cd+', found '+v[8]+'). '+(usCar(v)?'A US car must match: this VIN is likely mistyped or fake.':'It may be a typo, or a European car without a check digit.');
 const w=v.slice(0,3),ys=years(v[9]);
 const cls=i=>i<3?'w':i===8?'d':i>=11?'s':'';
 const lab=['W','M','I','','','','','','chk','year','plant','','','','','',''];
 $('dec').innerHTML='<div class="vinbig">'+[...v].map((c,i)=>'<div class="'+cls(i)+'">'+esc(c)+'<small>'+(lab[i]||i+1)+'</small></div>').join('')+'</div>'+
  '<div class="facts">'+[['Made in',country(v)],['Maker',WMI[w]||'Code '+w],['Model year',ys.length?ys[ys.length-1]+(ys.length>1?' (or '+ys.slice(0,-1).join(', ')+')':''):'Not encoded'],['Plant code',v[10]],['Model and engine code',v.slice(3,8)],['Serial number',v.slice(11)]].map(([b,s])=>'<div><b>'+b+'</b><span>'+esc(s)+'</span></div>').join('')+'</div>'+
  '<p class="mute" style="font-size:14px;margin:12px 0 0">The model year is reliable for cars sold in North America. European cars sometimes leave it out, so check it against the registration document.</p>';
 cur=v;data=load(v);
 remember(v);drawChecks(v);verdict();
 $('car').hidden=false;$('empty').hidden=true;
 if((data.decode||{}).url)$('cmp-url').value=data.decode.url;
 $('s-copy').disabled=false;stopAll();decoding=fetchDecode(v);drawAuto();
}

async function copyText(t,label){if(!t)return;await vin.copy(t);if(st.open)note(label+' copied. Paste it into the site.');else{$('msg').className='ok';$('msg').textContent=label+' copied.'}}

// Live data
async function getUrl(url){const r=await vin.fetchText(url);if(r.error)throw new Error(r.error);return r.ok}
function live(k,html){const b=$('live-'+k);if(b){b.hidden=false;b.innerHTML=html}}
// Automatic marking: only overrides a status the app set itself
function autoMark(k,st,note){const d=data[k]=data[k]||{};if(d.s&&!d.auto)return;d.s=st;d.n=note;d.auto=1;store()}
function addAutoReading(dt,v,u,s){if(!dt||!(v>0))return;data.miles=data.miles||{};const lg=data.miles.log=data.miles.log||[];if(lg.some(r=>r.s===s))return;lg.push({d:dt,v,u,s});store()}
async function fetchDecode(v){
 live('decode','<b>Fetching the US factory decode…</b>');
 try{
  const d=JSON.parse(await getUrl('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+v+'?format=json')).Results[0];
  NH[v]=d;
  if(v!==cur)return;
  const F=[['Make','Make'],['Model','Model'],['ModelYear','Model year'],['Trim','Trim'],['BodyClass','Body'],['Doors','Doors'],['DisplacementL','Engine (L)'],['EngineCylinders','Cylinders'],['EngineHP','Power (hp)'],['EngineModel','Engine code'],['FuelTypePrimary','Fuel'],['TransmissionStyle','Gearbox'],['DriveType','Drive'],['OtherEngineInfo','Engine notes'],['PlantCity','Plant'],['PlantCountry','Plant country']];
  const rows=F.filter(([k])=>d[k]&&d[k]!=='Not Applicable').map(([k,l])=>'<div><small>'+l+'</small>'+esc(d[k])+'</div>').join('');
  const okd=String(d.ErrorCode||'').split(',').includes('0');
  live('decode','<b>US factory decode'+(okd?'':' (partial: '+esc(d.ErrorText||'')+')')+'</b>'+(rows?'<div class="kv">'+rows+'</div>':'<p>No US data for this VIN. Normal for cars built for Europe.</p>'));
 }catch(e){if(v!==cur)return;live('decode','<b>Decode failed</b>'+esc(e.message)+' <button class="btn alt" type="button" id="retry">Try again</button>')}
 autoCompare();
}
function refreshCk(k){const ck=$('ck-'+k);if(!ck)return;const d=data[k]||{};ck.className='ck'+(d.s?' s-'+d.s:'');ck.querySelectorAll('.st button').forEach(x=>x.setAttribute('aria-pressed',(d.s||'')===x.dataset.s));const ta=ck.querySelector('textarea[data-note]');if(ta&&document.activeElement!==ta)ta.value=d.n||''}
function autoCompare(){
 const L=(data.decode||{}).L;if(!L){drawCmp();verdict();return}
 const R=compareRows(L,cur),bad=R.filter(r=>r.st==='bad'),warn=R.filter(r=>r.st==='warn'),done=R.filter(r=>r.st!=='na').length;
 if(bad.length)autoMark('decode','bad','Automatic: '+bad.map(r=>r.f+' (listing '+r.lv+', VIN '+r.dv+')').join('; '));
 else if(done>=3&&!warn.length)autoMark('decode','ok','Automatic: '+done+' listing details match the VIN');
 drawCmp();refreshCk('decode');verdict();
}
// The site viewer
let st={open:false};
function drawSite(s){
 st=s;$('side').hidden=!s.open;document.body.classList.toggle('split',s.open);
 for(const a of document.querySelectorAll('.acts a'))a.classList.toggle('on',s.open&&a.href===opened);
 if(!s.open){opened='';sendBounds();return}
 let host='';try{host=new URL(s.url).hostname.replace(/^www\./,'')}catch(e){}
 $('s-title').textContent=s.title||host||'Opening…';$('s-host').textContent=host;
 $('s-back').disabled=!s.canBack;$('s-load').hidden=!s.loading;
 $('s-read').hidden=!REPORT_SITES.test(host);$('s-import').hidden=!LISTING.test(cleanUrl(s.url||''));$('s-copy').disabled=!cur;
 if(s.error)note('The site didn\'t open: '+s.error,1);else if(s.loading)note('');
 sendBounds();
}
let opened='',page=null;
function note(t,bad){const n=$('s-note');n.hidden=!t;n.textContent=t;n.className=bad?'bad':'';sendBounds()}
function sendBounds(){const r=$('view').getBoundingClientRect();vin.site.bounds({x:r.left,y:r.top,width:r.width,height:r.height})}
new ResizeObserver(sendBounds).observe($('view'));
addEventListener('resize',sendBounds);
vin.site.onState(drawSite);
vin.site.onPage(readPage);
// Reads the page that is open on the right and marks the matching check
const MON='January February March April May June July August September October November December'.split(' ');
function readPage(p){
 page=p;onSitePage(p);
 if(cur&&/^https:\/\/(www\.)?cab\.lt\//.test(p.url))return readCab(p.text.replace(/\s+/g,' '));
 if(!cur||!p.text.toUpperCase().includes(cur))return;
 let u;try{u=new URL(p.url)}catch(e){return}
 const host=u.hostname.replace(/^www\./,''),lines=p.text.split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
 if(host==='bid.cars'&&/\/archived\/results/.test(u.pathname)&&(u.searchParams.get('query')||'').toUpperCase()===cur)readBidcars(lines);
 else if(host==='stat.vin'&&u.pathname.toUpperCase().includes(cur))readStatvin(p.title,lines);
 else if(host==='nhtsa.gov'&&/^\/recalls/.test(u.pathname))readRecalls(lines);
}
// CAB shows its answer in a box on the same page, with the VIN in it
function readCab(t){
 if(/Tas pats vartotojas gali pateikti ne daugiau kaip/.test(t)){seen('cab','limit');return}
 const m=t.match(new RegExp('\\(VIN\\) '+cur+'\\) ?(?:sukeltų draudžiamųjų eismo įvykių skaičius: ?(\\d+)|(sukeltus draudžiamuosius įvykius Bazėje nėra)|(Bazėje nėra))','i'));if(!m)return;
 const n=m[1]?+m[1]:m[2]?0:-1,d=data.cab=data.cab||{};seen('cab');
 if(d.res&&d.res.n===n&&d.res.at===today())return;
 d.res={n,at:today()};store();
 if(n>=0)autoMark('cab',n?'bad':'ok',n?'Automatic: this car caused '+n+' insured accident'+(n>1?'s':'')+' in Lithuania in the last 5 years':'Automatic: no insured accidents caused in Lithuania in the last 5 years');
 drawCab();refreshCk('cab');verdict();
}
function drawCab(){
 const r=(data.cab||{}).res;if(!r)return;
 live('cab','<b>'+(r.n<0?'CAB has no record of this car':r.n?r.n+' accident'+(r.n>1?'s':'')+' caused in Lithuania':'No accidents caused in Lithuania')+'</b><p>'+(r.n<0?'It was probably never insured in Lithuania, so this says nothing about accidents. ':'')+'Checked '+r.at+'.</p>');
}
// Answers that appear without a new page loading
setInterval(async()=>{if(!st.open||!cur||!/^https:\/\/(www\.)?cab\.lt\//.test(st.url||''))return;const p=(await vin.site.read()).ok;if(p)readPage(p)},2500);
function readBidcars(lines){
 const lots=[];
 lines.forEach((l,i)=>{
  if(l.toUpperCase()!==cur||!/^\d+-\d+$/.test(lines[i+1]||''))return;
  const end=lines.findIndex((x,n)=>n>i&&(x==='Archived Auction'||x.startsWith('Delivery & pickup'))),b=lines.slice(i+1,end<0?i+30:end);
  const g=k=>{const n=b.indexOf(k);return n<0?'':b[n+1]||''};
  const ds=b.map(x=>x.match(/(\d{1,2}) ([A-Z][a-z]+),? (\d{4})$/)).find(m=>m&&MON.includes(m[2]));
  const mi=(g('Milage:')||g('Mileage:')).match(/([\d.,]+)(k?) miles/);
  lots.push({lot:b[0],house:b[1],name:lines[i-1],damage:g('Damage:'),doc:g('Sale doc.:'),seller:g('Seller:'),status:g('Status:'),bid:g('Final bid:'),
   date:ds?ds[3]+'-'+String(MON.indexOf(ds[2])+1).padStart(2,'0')+'-'+ds[1].padStart(2,'0'):'',mi:mi?Math.round(parseFloat(mi[1].replace(',',mi[2]?'.':''))*(mi[2]?1000:1)):0});
 });
 if(lots.length)setAuction('bid',{lots});
 else if(lines.includes('Unfortunately, nothing was found.'))setAuction('bid',{lots:[]});
}
function readStatvin(title,lines){
 const end=lines.indexOf('Similar Cars'),own=end<0?lines:lines.slice(0,end),h=own.map(l=>l.match(/^Sale History \((\d+)\)/)).find(Boolean);
 if(h&&+h[1])setAuction('stat',{n:+h[1]});
 else if(/VIN Decoder/i.test(title)&&!h)setAuction('stat',{n:0});
}
function setAuction(k,r){
 seen(k);
 const a=data.auction=data.auction||{},src=a.src=a.src||{};
 if(JSON.stringify(src[k])===JSON.stringify(r))return;
 src[k]=r;store();
 for(const l of r.lots||[])if(l.mi)addAutoReading(l.date,l.mi,'mi','US auction (bid.cars lot '+l.lot+')');
 const lots=src.bid?.lots,n=src.stat?.n;
 if(lots?.length)autoMark('auction','bad','Automatic: '+lots.map(l=>[l.house,l.date,l.damage,l.doc].filter(Boolean).join(', ')).join(' / '));
 else if(n)autoMark('auction','bad','Automatic: stat.vin shows '+n+' auction sale'+(n>1?'s':''));
 else if(lots&&n===0)autoMark('auction','ok','Automatic: no lots on bid.cars or stat.vin');
 drawAuction();refreshCk('auction');if(r.lots?.length)autoMiles();verdict();
}
function drawAuction(){
 const s=(data.auction||{}).src;if(!s||!s.bid&&!s.stat)return;
 const L=s.bid?.lots;
 live('auction','<p><b>bid.cars: '+(!L?'not opened yet':L.length?L.length+' auction record'+(L.length>1?'s':''):'no lots')+'</b></p>'+
  (L||[]).map(l=>'<div class="lot"><div class="kv">'+[['Sale date',l.date],['Damage',l.damage],['Mileage at sale',l.mi?'about '+Math.round(l.mi*1.609344/1000)+' 000 km ('+l.mi/1000+'k mi)':''],['Title',l.doc],['Condition',l.status],['Final bid',l.bid],['Seller',l.seller],['Lot',[l.house,l.lot].filter(Boolean).join(' ')]].filter(x=>x[1]).map(([a,x])=>'<div><small>'+a+'</small>'+esc(x)+'</div>').join('')+'</div></div>').join('')+
  '<p><b>stat.vin: '+(!s.stat?'not opened yet':s.stat.n?s.stat.n+' auction sale'+(s.stat.n>1?'s':''):'no auction sales')+'</b></p>');
}
function readRecalls(lines){
 if(!lines.some(l=>l.toUpperCase()==='VIN: '+cur))return;
 const m=lines.join('\n').match(/(\d+)\s*Unrepaired Recalls?\s*associated with this VIN/i);if(!m)return;
 const n=+m[1],list=[];seen('recalls');
 lines.forEach((l,i)=>{const c=l.match(/^NHTSA Recall Number\s*(\S+)/i);if(!c||list.some(x=>x.id===c[1]))return;
  const k=lines.findIndex((x,q)=>q>i&&q<i+8&&x==='Summary');list.push({id:c[1],t:k>0?(lines[k+1]||'').split(/[:.]/)[0]:''})});
 const sum=list.map(x=>x.id+(x.t?' ('+x.t.toLowerCase()+')':'')).join(', ');
 const d=data.recall=data.recall||{};d.res={n,sum};
 autoMark('recall',n?'bad':'ok',n?'Automatic: '+n+' unrepaired recall'+(n>1?'s':'')+(sum?': '+sum:'')+'. Ask a dealer if it was done in Europe.':'Automatic: no unrepaired recalls');
 drawRecall();refreshCk('recall');verdict();
}
function drawRecall(){const r=(data.recall||{}).res;if(r)live('recall','<b>'+(r.n?r.n+' unrepaired recall'+(r.n>1?'s':''):'No unrepaired recalls')+' for this VIN</b>'+esc(r.sum||''))}
$('s-back').addEventListener('click',()=>vin.site.back());
$('s-reload').addEventListener('click',()=>vin.site.reload());
$('s-close').addEventListener('click',()=>vin.site.close());
$('s-ext').addEventListener('click',()=>vin.external(st.url));
$('s-copy').addEventListener('click',()=>copyText(cur,'VIN'));
$('s-import').addEventListener('click',async()=>{
 const p=await vin.site.html(),L=p&&readListing(p.html);
 if(!L)return note('Couldn\'t find the listing details on this page.',1);
 if(takeListing(L,cleanUrl(p.url)))note('Listing imported.');
 else if(fullVin(L))note('This listing is for a different car ('+L.vinp+').',1);
 else{note('Autoplius shows the full VIN to logged-in users. Log in if it asks: the app imports the listing when the VIN appears.');revealVin(cleanUrl(p.url))}
});
// Presses autoplius's own Show VIN button in the user's session, then imports once the VIN is on the page
let revealing='';
async function revealVin(u,open){
 if(revealing===u)return;revealing=u;
 try{
  if(open){opened=u;await vin.site.open(u)}
  for(let i=0;i<100;i++){
   await wait(3000);
   if(!st.open||cleanUrl(st.url||'')!==u)return;
   await vin.site.showVin();
   const p=await vin.site.html(),L=p&&readListing(p.html);
   if(fullVin(L)){if(takeListing(L,u))note('VIN shown by autoplius. Listing imported.');return}
  }
 }finally{if(revealing===u)revealing=''}
}

// Events
$('f').addEventListener('submit',e=>{e.preventDefault();begin($('vin').value)});
$('copy').addEventListener('click',()=>copyText(cur,'VIN'));
$('vin').addEventListener('paste',()=>setTimeout(()=>begin($('vin').value),0));
$('recent').addEventListener('click',e=>{const b=e.target.closest('button');if(b)run(b.dataset.v)});
$('cks').addEventListener('click',e=>{
 const a=e.target.closest('a[href]');if(a){e.preventDefault();opened=a.href;note(a.dataset.copy?'The app fills in the VIN if it finds the search box. It\'s also copied, so you can paste it.':'');if(a.dataset.copy)vin.copy(cur);stopAll();fillOn(a.dataset.copy?{submit:false}:null);vin.site.open(a.href);return}
 if(e.target.id==='retry')fetchDecode(cur);
 if(e.target.id==='lg-add')addReading();
 if(e.target.id==='cmp-go')useListing(parseListing($('cmp-txt').value,''));
 if(e.target.id==='cmp-imp')importUrl();
 const del=e.target.closest('[data-del]');if(del){data.miles.log.splice(+del.dataset.del,1);store();drawLog();verdict()}
 if(e.target.id==='cpplate')copyText(($('plate').value||'').toUpperCase().replace(/\s/g,''),'Plate');
 const b=e.target.closest('.st button');if(!b)return;
 const ck=b.closest('.ck'),k=ck.dataset.k;
 data[k]=Object.assign(data[k]||{},{s:b.dataset.s,auto:0});store();
 ck.className='ck'+(b.dataset.s?' s-'+b.dataset.s:'');
 ck.querySelectorAll('.st button').forEach(x=>x.setAttribute('aria-pressed',x===b));
 verdict();
});
$('cks').addEventListener('input',e=>{
 const ck=e.target.closest('.ck');if(!ck)return;const k=ck.dataset.k;data[k]=data[k]||{};
 if(e.target.dataset.note){data[k].n=e.target.value;data[k].auto=0}
 if(e.target.dataset.vm){data[k].vm=Object.assign(data[k].vm||{},{[e.target.dataset.vm]:e.target.value});vmCheck()}
 if(e.target.id==='plate'){data[k].plate=e.target.value;data[k].plateAuto=0}
 if(e.target.id==='doc'){data[k].doc=e.target.value;if(data.rep)drawReport()}
 store();if(e.target.dataset.note)verdict();
});
