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
  const unknown = message => {
    label.textContent = message;
    list.replaceChildren();
    const p = document.createElement('p'); p.className='status-note'; p.textContent = view === 'dayz' ? 'Проект в подготовке. Публичный сервер пока не подтверждён.' : 'Нет свежих данных. Это не означает, что сервер выключен.';
    list.append(p);
  };
  if(view === 'dayz'){unknown('Статус запуска уточняется'); return;}
  async function refresh(){
    try{
      const ctrl = new AbortController();
      const timer = setTimeout(()=>ctrl.abort(),6500);
      let response;
      try {
        response=await fetch('https://badger-games.shatilovm97.chatgpt.site/api/status',{cache:'no-store',mode:'cors',credentials:'omit',signal:ctrl.signal});
        if(!response.ok || !(response.headers.get('content-type')||'').includes('json')) throw Error('status');
      } catch {
        response=await fetch(new URL('./status.json',document.baseURI),{cache:'no-store',credentials:'omit'});
      } finally {clearTimeout(timer);}
      if(!response.ok) throw Error('status');
      const data=await response.json();
      const elapsed=Date.now()-Date.parse(data.observedAt);
      if(!Number.isFinite(elapsed)||elapsed< -300000||elapsed>45*60*1000){unknown('Нет свежих данных'); return;}
      const rows=Array.isArray(data[view]) ? data[view] : [];
      let total=0, measured=0;
      list.replaceChildren();
      for(const name of names[view]){
        const row=rows.find(x=>x.name===name), div=document.createElement('div'), strong=document.createElement('strong'), count=document.createElement('span');
        div.className='status-row';strong.textContent=name;
        if(row && row.state==='ready' && Number.isInteger(row.players) && Number.isInteger(row.capacity) && row.players>=0 && row.capacity>=1 && row.capacity<=1000 && row.players<=row.capacity){
          count.textContent=row.players+' / '+row.capacity;total+=row.players;measured++;div.dataset.state='ready';
        }else{count.textContent='Нет ответа';div.dataset.state='unknown';}
        div.append(strong,count);list.append(div);
      }
      const when=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'}).format(new Date(data.observedAt));
      label.textContent=(measured===names[view].length?'Онлайн: '+total+' · ':measured?'Подтверждённый онлайн: '+total+' · ':'')+'Проверено '+when+' МСК';
    }catch{unknown('Нет свежих данных');}
  }
  refresh();setInterval(refresh,60000);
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
