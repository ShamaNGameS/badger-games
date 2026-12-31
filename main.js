(() => {
  const link = document.getElementById('launcher');
  const info = document.getElementById('launcher-version');
  if (!link || !info) return;
  const manifest = 'https://raw.githubusercontent.com/ShamaNGameS/BG-Ultima-Valheim/main/launcher-update.json';
  const allowed = /^https:\/\/github\.com\/ShamaNGameS\/BG-Ultima-Valheim\/releases\/download\/v[\d.]+\/BG-Ultima-Valheim-Launcher-v[\d.]+\.exe$/;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6500);
  fetch(manifest, {cache:'no-store', signal:ctrl.signal})
    .then(r => {if (!r.ok) throw new Error('manifest'); return r.json();})
    .then(m => {if (!allowed.test(m.url) || !/^[\d.]+$/.test(m.version) || !/^v[\d.]+$/.test(m.release_tag)) throw new Error('metadata');link.href=m.url; info.textContent=`Лаунчер ${m.version} · Сборка ${m.release_tag.slice(1)}`;})
    .catch(() => {info.textContent='Актуальный релиз и файл на GitHub';})
    .finally(() => clearTimeout(timer));
})();

(() => {
  const view = document.body.dataset.page;
  if (view === 'home' && ['#ark', '#valheim', '#dayz'].includes(location.hash)) {
    location.replace(new URL('./'+location.hash.slice(1)+'.html',document.baseURI).href);
  }
  const list = document.getElementById('status-list');
  const label = document.getElementById('status-freshness');
  if (!list || !label) return;
  const names = {ark: ['The Island','Ragnarok','Aberration','Extinction','Crystal Isles','Lost Island','Genesis 2','Genesis','Fjordur','Scorched Earth','Valguero','The Center'], valheim:['BG Ultima Valheim'], dayz:[]};
  const POLL_MS=60000, MAX_AGE_MS=45*60*1000, TIMEOUT_MS=6500;
  let timer=null, inFlight=false, lastAttempt=0, lastSignature='';
  const unknown = message => {
    const signature='unknown:'+message;
    if(lastSignature===signature)return;
    lastSignature=signature;
    label.textContent=message;
    const p=document.createElement('p');p.className='status-note';p.textContent=view==='dayz'?'Проект в подготовке. Публичный сервер пока не подтверждён.':'Нет свежих данных. Это не означает, что сервер выключен.';
    list.replaceChildren(p);
  };
  if(view==='dayz'){unknown('Статус запуска уточняется');return;}
  if(!Object.hasOwn(names,view))return;
  const formatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'});
  async function fetchJson(url){
    const ctrl=new AbortController(), deadline=setTimeout(()=>ctrl.abort(),TIMEOUT_MS);
    try{
      const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:ctrl.signal});
      if(!response.ok||!(response.headers.get('content-type')||'').includes('json'))throw Error('status');
      return await response.json();
    }finally{clearTimeout(deadline);}
  }
  function render(data){
    const stamp=Date.parse(data?.observedAt),elapsed=Date.now()-stamp;
    if(!Number.isFinite(elapsed)||elapsed< -300000||elapsed>MAX_AGE_MS){unknown('Нет свежих данных');return;}
    const rows=Array.isArray(data[view])?data[view]:[];
    const byName=new Map(rows.filter(r=>r&&typeof r.name==='string').map(r=>[r.name,r]));
    let total=0,measured=0;
    const normalized=names[view].map(name=>{
      const row=byName.get(name);
      const ready=row&&row.state==='ready'&&Number.isInteger(row.players)&&Number.isInteger(row.capacity)&&row.players>=0&&row.capacity>=1&&row.capacity<=1000&&row.players<=row.capacity;
      if(ready){total+=row.players;measured++;return{name,ready:true,players:row.players,capacity:row.capacity};}
      return{name,ready:false};
    });
    const signature=JSON.stringify([stamp,normalized]);
    if(signature===lastSignature)return;
    lastSignature=signature;
    const fragment=document.createDocumentFragment();
    for(const row of normalized){
      const div=document.createElement('div'),strong=document.createElement('strong'),count=document.createElement('span');
      div.className='status-row';strong.textContent=row.name;
      count.textContent=row.ready?row.players+' / '+row.capacity:'Нет ответа';
      div.dataset.state=row.ready?'ready':'unknown';
      div.append(strong,count);fragment.append(div);
    }
    list.replaceChildren(fragment);
    label.textContent=(measured===names[view].length?'Онлайн: '+total+' · ':measured?'Подтверждённый онлайн: '+total+' · ':'')+'Проверено '+formatter.format(new Date(stamp))+' МСК';
  }
  function schedule(delay=POLL_MS){
    clearTimeout(timer);
    timer=null;
    if(!document.hidden)timer=setTimeout(refresh,delay);
  }
  async function refresh(){
    if(document.hidden||inFlight)return;
    inFlight=true;lastAttempt=Date.now();
    try{
      let data;
      try{data=await fetchJson('https://badger-games.shatilovm97.chatgpt.site/api/status');}
      catch{data=await fetchJson(new URL('./status.json',document.baseURI));}
      render(data);
    }catch{unknown('Нет свежих данных');}
    finally{inFlight=false;schedule();}
  }
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(timer);timer=null;
    if(document.hidden||inFlight)return;
    const elapsed=Date.now()-lastAttempt;
    if(!lastAttempt||elapsed>=POLL_MS)refresh();
    else schedule(POLL_MS-elapsed);
  });
  refresh();
})();

(() => {
  const status=document.getElementById('copy-status');
  document.querySelectorAll('button[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
    const value=button.dataset.copy;
    if(!/^212\.220\.99\.132:\d{4,5}$/.test(value))return;
    let copied=false;try{const input=document.createElement('textarea');input.value=value;input.setAttribute('readonly','');input.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(input);input.select();try{copied=document.execCommand('copy');}finally{input.remove();button.focus();}}catch{}
    if(!copied){try{await navigator.clipboard.writeText(value);copied=true;}catch{}}
    if(copied){button.textContent='Готово';if(status)status.textContent='Скопирован адрес '+value;setTimeout(()=>button.textContent='Копировать',1800);}else{const sel=getSelection(),range=document.createRange();range.selectNodeContents(button.previousElementSibling);sel.removeAllRanges();sel.addRange(range);if(status)status.textContent='Адрес выделен — скопируй вручную.';}
  }));
})();

/* ARK minimum-price calculator (illustrative, no external pricing requests). */
(() => {
  const form=document.getElementById('price-calc');
  if(!form)return;
  const base=document.getElementById('price-base'), unit=document.getElementById('price-unit'), points=document.getElementById('price-points'), result=document.getElementById('price-result');
  const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const validNumber=(el,integer=false)=>{
    if(!el.value.trim())return null;
    const value=Number(el.value);
    return Number.isFinite(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER&&(!integer||Number.isSafeInteger(value))?value:null;
  };
  const display=(message,invalid=false)=>{result.textContent=message;result.dataset.invalid=invalid?'true':'false';};
  const calculate=()=>{
    const b=validNumber(base),u=validNumber(unit),p=validNumber(points,true);
    if(b===null||u===null||p===null){display('Заполни все поля неотрицательными числами. Поинты — целое число.',true);return;}
    const amount=b+u*p;
    if(!Number.isFinite(amount)||amount>Number.MAX_SAFE_INTEGER){display('Слишком большое значение для корректного расчёта.',true);return;}
    // Round upward to hundredths so the displayed minimum is not below the computed price.
    const cents=amount*100;
    if(!Number.isFinite(cents)||cents>Number.MAX_SAFE_INTEGER){display('Слишком большое значение для корректного расчёта.',true);return;}
    const near=Math.round(cents);
    const rounded=(Math.abs(cents-near)<=Math.abs(cents)*Number.EPSILON*2?near:Math.ceil(cents))/100;
    display('Минимальная цена: '+fmt.format(rounded)+' Elem');
  };
  form.addEventListener('submit',event=>{event.preventDefault();calculate();});
  form.addEventListener('input',()=>display('Нажми «Рассчитать цену».'));
  form.parentElement.querySelectorAll('button[data-price-example]').forEach(button=>button.addEventListener('click',()=>{
    const values=button.dataset.priceExample.split(',');
    if(values.length!==3)return;
    [base.value,unit.value,points.value]=values;
    calculate();
  }));
})();
