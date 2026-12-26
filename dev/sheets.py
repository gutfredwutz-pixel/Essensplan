"""Screenshots aller Fenster (Sheets) einzeln. Aufruf: python3 dev/sheets.py [name ...]
Ursprünglich: Screenshots der App mit nachgebautem Supabase (dev/sbmock.js), ohne echte Daten.
Aufruf:  python3 dev/screens.py   -> Bilder in dev/out/
Braucht: pip install playwright && playwright install chromium (oder CHROME=/pfad/zu/chrome)"""
import asyncio, os, subprocess, time, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = os.environ.get('PORT', '8777')
OUT = ROOT / 'dev' / 'out' / 'sheets'; OUT.mkdir(parents=True, exist_ok=True)
async def swipe(cdp, x0, y0, x1, y1, steps=10):
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, steps + 1):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / steps, 'y': y0 + (y1 - y0) * k / steps}]}); await asyncio.sleep(0.016)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

SHEETS = [
  ('tab_start', "closeSheet();goTab('start')"),
  ('tab_stat', "closeSheet();goTab('stat')"),
  ('stat_monat', "statRange='month';goTab('stat');render()"),
  ('stat_jahr', "statRange='year';render()"),
  ('stat_offen', "statRange='week';render();"+ "goTab('stat');setTimeout(()=>document.querySelectorAll('.fci')[1].click(),200)"),
  ('stat_tag', "statNutDay=true;goTab('stat')"),
  ('schlaf_info', "statNutDay=false;goTab('stat');openSleepInfo(statDays())"),
  ('training_info', "openTrainInfo(statDays())"),
  ('kcal_info', "openKcalInfo(statDays())"),
  ('tag_nw', "openDayNut(0)"),
  ('nut_detail_fett', "openDayNut(0);setTimeout(()=>{const r=[...document.querySelectorAll('#sheet .lr.tap')].find(x=>/Fett/.test(x.textContent));r&&r.click()},300)"),
  ('schlaf_eintragen', "openSleep()"),
  ('training_eintragen', "openTraining()"),
  ('gewicht', "openWeight()"),
  ('persoenlich', "openPersonal()"),
  ('befinden', "openBefinden(today())"),
  ('supplemente', "openSuppCheck()"),
  ('eintragen', "openDiary(me(), today(), render)"),
  ('eintragen_laden', "openDiary(me(), today(), render);setTimeout(()=>{const s=document.querySelector('.dystat');s.classList.remove('hidden');s.classList.add('busy');s.querySelector('.dyst').textContent='Denke nach …';s.querySelector('.dyst').classList.add('shim');},200)"),
  ('essen_detail', "openDiary(me(), today(), render);setTimeout(()=>document.querySelector('.dyt').click(),400)"),
  ('essen_detail_stift', "openDiary(me(), today(), render);setTimeout(()=>{document.querySelector('.dyt').click();setTimeout(()=>document.querySelector('.fdpen').click(),300)},400)"),
  ('assistent', "openAssistant()"),
  ('assistent_diktat', "openAssistant();setTimeout(()=>{const b=document.querySelector('.chbox');b.classList.add('dict');b.style.setProperty('--lv','.6');document.querySelectorAll('.chwave i').forEach((x,i)=>x.style.height=Math.max(4,Math.round(Math.abs(Math.sin(i*.7))*34))+'px');document.querySelector('.chin').value='Heute Mittag hatte ich'},200)"),
  ('eintragen_diktat', "openDiary(me(), today(), render);setTimeout(()=>{const m=document.querySelector('.dybig');m.classList.add('rec');m.style.setProperty('--lv','.7')},200)"),
  ('assistent_verlauf', "chatSave([{role:'user',text:'Ich hatte heute Mittag 200 g Lachs mit Reis',t:Date.now()},{role:'assistant',text:'Hab ich eingetragen: 200 g Lachs und 150 g Reis gekocht. Damit hast du heute schon 70 g Eiweiß.',notes:[{text:'Essen eingetragen',kind:'essen',ds:today()}],t:Date.now()}]);openAssistant()"),
  ('todo_neu', "openNew('todo')"),
  ('todo', "openTodo(todos.find(x=>x.id==='t2'))"),
  ('ziel', "openGoal(goals[0])"),
  ('review', "openReview()"),
  ('einstellungen', "openTop('set')"),
  ('profil', "openProfileEdit(me(), render)"),
  ('einkauf', "openShopList()"),
  ('rezept', "openRecipeView(recipes.find(r=>r.id==='r1'))"),
  ('rezeptfilter', "openRecFilter()"),
  ('vorrat_item', "openPantryItem(pantry[0])"),
  ('ideen', "openMealIdeas()"),
  ('planen', "openPlan(today())"),
  ('tag_plan', "openDay(today())"),
  ('produkt', "openProductSheet({name:'Skyr',v:Object.values(NUTRI)[0]})"),
  ('papierkorb', "openTrash()"),
  ('plan_tag', "openPlanDay(today())"),
  ('schnell', "goTab('start');quickAdd()"),
  ('tab_woche', "closeSheet();goTab('cal')"),
  ('tab_kalender', "closeSheet();planSub='cal';calMode='week';goTab('todo');renderHead();render()"),
  ('tag_plan_wahl', "openDay(today());setTimeout(()=>{const i=document.querySelector('.dpin');i.value='häh';i.dispatchEvent(new Event('input'));document.querySelectorAll('.dprec .lr')[1].click();document.querySelectorAll('.mealseg button')[1].click()},300)"),
  ('set_woche', "closeSheet();setSub='Woche beginnt';openTop('set')"),
  ('set_gewuerze', "closeSheet();setSub='Gewürze aus Rezepten';openTop('set')"),
  ('set_mitteilungen', "closeSheet();setSub='Mitteilungen';openTop('set')"),
  ('set_ki', "closeSheet();setSub='KI';openTop('set')"),
  ('tab_rezepte', "closeSheet();recView='list';goTab('rec')"),
  ('tab_vorrat', "closeSheet();goTab('pan')"),
  ('suche', "closeSheet();searchFlow(null,'Gebrannte Mandeln')"),
]

async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', PORT, '-d', str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            kw = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else ({'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {})
            b = await p.chromium.launch(args=['--no-sandbox'], **kw)
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
            await ctx.route('**/lib/supabase.js', lambda r: r.fulfill(path=str(ROOT / 'dev' / 'sbmock.js'), content_type='application/javascript'))
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:' + PORT + '/'); await pg.wait_for_timeout(500)
            await pg.fill('input[placeholder="Supabase Project URL"]', 'https://abc.supabase.co'); await pg.fill('input[placeholder^="Supabase anon"]', 'sb_publishable_xxxxxxxxxxxxxxxxxxxxxxxx'); await pg.click('text=Weiter'); await pg.wait_for_timeout(700)
            await pg.click('text=Neuen Haushalt anlegen'); await pg.wait_for_timeout(300); await pg.click('.whob >> nth=0'); await pg.wait_for_timeout(500)
            await pg.evaluate("""(async()=>{
              await db.collection('recipes').doc('r1').set({title:'Lasagne',servings:'4',ingredients:[{name:'Hackfleisch',amount:'400 g'},{name:'Karotten',amount:'2'}],steps:['Anbraten','Schichten','Backen']});
              await db.collection('plan').doc('p1').set({date:ymd(new Date()),title:'Lasagne',recipeId:'r1',meal:'Abend'});
              await db.collection('profiles').doc('Jakob').set({sex:'m',age:24,height:182,weight:78,pal:1.55,sportH:3,sportI:2,train:'kraft',goal:'halten',supps:[{label:'Zink',i:21,amt:10,freq:1},{label:'Magnesium',i:19,amt:300,freq:1}],diet:'alles',protG:180});
              for (const n of ['500 g Nudeln','Tomaten','Milch']) addItem(n);
              const t=ymd(new Date()), tm=ymd(addDays(new Date(),2));
              await db.collection('sleep').doc('jakob_'+t).set({who:'Jakob',date:t,bed:'23:40',wake:'07:00'});
              const bb=['23:10','00:30','22:50','23:55','23:20','01:10'], ww=['06:50','08:10','06:40','07:30','07:05','09:00']; for(let i=1;i<7;i++){const d=ymd(addDays(new Date(),-i)); await db.collection('sleep').doc('jakob_'+d).set({who:'Jakob',date:d,bed:bb[i-1],wake:ww[i-1]});}
              await db.collection('todos').doc('t1').set({who:'Jakob',text:'Statistik-Skript abholen',date:t,time:'',done:false,created:1});
              await db.collection('todos').doc('t2').set({who:'Jakob',text:'Frieda wegen Samstag schreiben',date:t,time:'18:00',done:false,created:2});
              await db.collection('todos').doc('t3').set({who:'Jakob',text:'Miete überweisen',date:t,time:'',done:true,doneOn:t,created:3});
              await db.collection('todos').doc('t5').set({who:'Jakob',text:'Zähne Zahnseide',date:t,time:'',repeat:'daily',doneDays:{},created:5});
              await db.collection('todos').doc('t4').set({who:'Jakob',text:'Fahrrad zur Werkstatt',date:tm,time:'',done:false,created:4});
              const d={}; d[t]=true; await db.collection('goals').doc('g1').set({who:'Jakob',title:'10 Seiten lesen',days:{},created:1});
              const nv=window.NUTRI['haferflocken']||Object.values(window.NUTRI)[0]; await db.collection('diary').doc('Jakob_'+t).set({foods:[{name:'Haferflocken',gr:80,v:nv},{name:'Ei',gr:110,v:nv}]}); await db.collection('diary').doc('Jakob_'+ymd(addDays(new Date(),-1))).set({foods:[{name:'Eier',gr:110,v:nv}]}); await db.collection('diary').doc('Frieda_'+ymd(addDays(new Date(),-3))).set({foods:[{name:'Linsen',gr:400,v:nv}]});
              const dd2={}; for(let i=0;i<7;i+=2) dd2[ymd(addDays(new Date(),-i))]=true; await db.collection('goals').doc('g3').set({who:'Jakob',title:'30 min Statistik',days:dd2,created:1});
              for (const [i,m,k] of [[0,45,'kraft'],[2,30,'ausdauer'],[3,60,'kraft'],[5,40,'kraft']]) { const d=ymd(addDays(new Date(),-i)); await db.collection('training').doc('tr'+i).set({who:'Jakob',date:d,kind:k,min:m}); }
              const DAY=864e5; for (const [n,q,a] of [['Spinat','',5],['Linsen','500 g',20],['Kartoffeln','1 kg',3],['Zwiebeln','',10],['Eier','6',2],['Haferflocken','',12],['Joghurt','',1],['Hackfleisch','400 g',1],['Karotten','',6]]) await db.collection('pantry').doc(slug(n)).set({name:n,qty:q,category:catOf(n),added:Date.now()-a*DAY,by:'Jakob'});
              await db.collection('goals').doc('g2').set({who:'Jakob',title:'2 Liter trinken',days:d,created:2});
            })()"""); await pg.wait_for_timeout(500)
            await pg.evaluate("document.querySelector('.toast')&&(document.querySelector('.toast').style.display='none')")
            import sys, json
            if sys.argv[1:2]==['--flow']:
                r = await pg.evaluate("""(async()=>{const out={};const w=ms=>new Promise(r=>setTimeout(r,ms));
                  openDiary(me(), today(), render); await w(500);
                  const t=document.querySelector('.dyin'); t.value='eine Tüte gebrannte Mandeln'; t.dispatchEvent(new Event('blur')); for(let i=0;i<40&&!(diary[me()+'_'+today()]||{foods:[]}).foods.some(f=>/Mandeln/.test(f.name));i++) await w(500); await w(500);
                  const d=diary[me()+'_'+today()]; const m=d.foods.find(f=>/Mandeln/.test(f.name)); out.ai=(window.__ai||[]).map(x=>x.task);out.mandeln={kcal:m&&m.v[0],fat:m&&m.v[2],src:m&&m.src,vitE:m&&m.v[10]};
                  document.querySelector('.dyt').click(); await w(500);
                  document.querySelector('.fd .crown').click(); await w(500); out.std=stdFoods().map(p=>p.name); out.crownOn=!!document.querySelector('.fd .crown.on');
                  document.querySelector('.fd .fdpen').click(); await w(200); const inp=document.querySelector('.fd .fdin'); inp.value='580'; inp.dispatchEvent(new Event('change')); await w(800);
                  out.after=diary[me()+'_'+today()].foods.find(f=>/Mandeln/.test(f.name)).v[0]; out.stdV=stdFoods().find(p=>/Mandeln/.test(p.name)).v[0];
                  document.querySelector('.fd .fdpen').click(); await w(200);
                  const alt=document.querySelector('.fd .ln.sep .lr.tap:not(.wsrch)'); out.alt=alt&&alt.textContent; alt&&alt.click(); await w(800);
                  out.afterAlt=diary[me()+'_'+today()].foods.find(f=>/Mandeln/.test(f.name)).src;
                  document.querySelector('.fd .fddel').click(); await w(900);
                  out.left=diary[me()+'_'+today()].foods.map(f=>f.name); out.tiles=document.querySelectorAll('.dyt').length;
                  out.mine=findMine(['gebrannte','mandeln']) && findMine(['gebrannte','mandeln']).f.name;
                  return out;})()""")
                print(json.dumps(r, ensure_ascii=False, indent=1)); print('Fehler:', errs or 'keine'); await b.close(); return
            if sys.argv[1:2]==['--form']:
                # Form: eintippen, nebenbei Stimmung antippen, Diktat (nachgebaut) über Tageswechsel und Schließen, Verlauf
                r = await pg.evaluate("""(async()=>{const out={};const w=ms=>new Promise(r=>setTimeout(r,ms)); const N=me(), D=n=>ymd(addDays(new Date(),-n));
                  const nt=document.querySelector('#intro'); out.introWeg=!nt;
                  for (const [n,f,k] of [[3,'Flach und trocken, nicht so prall',78.2],[9,'Verwässert, aber prall nach viel Pasta',79.4],[16,'Gut definiert, Adern an den Schultern',77.8]]) { await db.collection('journal').doc(jKey(N,D(n))).set({who:N,date:D(n),form:f}); await db.collection('weight').doc(slug(N)+'_'+D(n)).set({who:N,date:D(n),kg:k}); }
                  const nv=Object.values(NUTRI)[0]; await db.collection('diary').doc(N+'_'+D(10)).set({foods:[{name:'Pasta',gr:400,v:nv}]}); await w(300);
                  openBefinden(); await w(400); let t=document.querySelector('.dbar.inl textarea'); t.value='Verwässert, aber prall'; t.dispatchEvent(new Event('input'));
                  document.querySelector('.bfsc button:nth-child(4)').click(); out.sofortSichtbar=!!document.querySelector('.bfsc button.on'); out.textBleibt=document.querySelector('.dbar.inl textarea').value; await w(1200);
                  out.heute=journalOf(today());
                  let lv, n=0; dictStart=async o=>{const i=setInterval(()=>o.onLevel(.5),50); return {stop:async()=>{clearInterval(i);await w(100);return 'Gesagt '+(++n)},cancel(){clearInterval(i);out.verworfen=true}}};
                  document.querySelector('.dbar.inl .dbmic').click(); await w(200); document.querySelectorAll('.bfsc')[1].querySelector('button').click(); await w(200); out.laeuftWeiter=document.querySelector('.dbar.inl .dbmic').classList.contains('rec');
                  closeSheet(); await w(600); out.nachSchliessen=journalOf(today()); render();
                  openBefinden(D(1)); await w(300); document.querySelector('.dbar.inl .dbmic').click(); await w(200); const b=[...document.querySelectorAll('.dstrip button')]; b[b.length-1].click(); await w(600); out.gestern=journalOf(D(1)); out.feldHeute=document.querySelector('.dbar.inl textarea').value;
                  await runAction({typ:'befinden',datum:D(1),notiz:'weich und verwässert'},out.notes=[],''); out.ki=journalOf(D(1)).form; out.notes=out.notes.map(x=>x.text);
                  await runAction({typ:'befinden',datum:D(2),notiz:'trockene Haut'},[],''); out.haut=journalOf(D(2)); out.tags=['nicht so prall','Voll und hart','kein bisschen flach','vollkommen ok'].map(formTags); out.ctx=dayFacts(N,D(1)); return out;})()""")
                print(json.dumps(r, ensure_ascii=False, indent=1))
                sh = lambda n: pg.screenshot(path=str(OUT / ('form_' + n + '.png')))
                await sh('eintragen'); await pg.click('.fmall'); await pg.wait_for_timeout(500); await sh('verlauf')
                await pg.click('.fmtags button >> nth=0'); await pg.wait_for_timeout(300); await sh('gefiltert')
                await pg.evaluate("closeSheet();goTab('stat')"); await pg.wait_for_timeout(500); await pg.evaluate("document.querySelector('.cut').scrollIntoView({block:'center'})"); await sh('statistik')
                await pg.evaluate("goTab('start')"); await pg.wait_for_timeout(500); await sh('start')
                print('Fehler:', errs or 'keine'); await b.close(); return
            if sys.argv[1:2]==['--bewegung']:
                # Öffnungs-Animation und Denk-Anzeige als Einzelbilder (Zeit wird gesetzt, nicht abgewartet)
                await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{window.__in=document.querySelector('#intro')&&document.querySelector('#intro').getAnimations({subtree:true});(window.__in||[]).forEach(a=>a.pause())})")
                await pg.reload(); await pg.wait_for_timeout(900)
                for t in (120, 300, 450, 700, 940, 1100): await pg.evaluate("t=>window.__in.forEach(a=>a.currentTime=t)", t); await pg.screenshot(path=str(OUT / f'intro_{t:04d}.png'))
                await pg.evaluate("window.__in.forEach(a=>a.play())"); await pg.wait_for_timeout(1600); print('Intro weg:', await pg.evaluate("!document.querySelector('#intro')"))
                await pg.evaluate("sessionStorage.setItem('ep_nointro','1')"); await pg.reload(); await pg.wait_for_timeout(500); print('Beim stillen Neuladen kein Intro:', await pg.evaluate("!document.querySelector('#intro')"))
                await pg.evaluate("openDiary(me(), today(), render)"); await pg.wait_for_timeout(400)
                await pg.evaluate("(()=>{const s=document.querySelector('.dystat');s.classList.remove('hidden');s.classList.add('busy');const x=s.querySelector('.dyst');x.classList.add('shim');x.textContent='Denke nach …';window.__th=s.getAnimations({subtree:true});__th.forEach(a=>a.pause())})()")
                for t in (0, 375, 750, 1125): await pg.evaluate("t=>window.__th.forEach(a=>a.currentTime=t)", t); await pg.locator('.dybox').screenshot(path=str(OUT / f'denken_{t:04d}.png'))
                await pg.evaluate("closeSheet();chatBusy=true;openAssistant()"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / 'denken_chat.png'))
                print('Fehler:', errs or 'keine'); await b.close(); return
            if sys.argv[1:2]==['--flow2']:
                r = await pg.evaluate("""(async()=>{const out={};const w=ms=>new Promise(r=>setTimeout(r,ms));
                  openDiary(me(), today(), render); await w(500);
                  const t=document.querySelector('.dyin'); t.value='ein Baumstriezel und 2 Scheiben Schinken'; t.dispatchEvent(new Event('blur'));
                  for(let i=0;i<40&&!(diary[me()+'_'+today()]||{foods:[]}).foods.some(f=>/Baumstriezel/.test(f.name));i++) await w(300); await w(800);
                  const d=diary[me()+'_'+today()]; out.tasks=(window.__ai||[]).map(x=>x.task); out.look=(window.__ai||[]).filter(x=>x.task==='nachschlagen').map(x=>x.text);
                  out.foods=d.foods.map(f=>({n:f.name,kcal:f.v&&Math.round(f.v[0]),src:f.src,q:f.q&&f.q.text,opts:f.q&&f.q.opts.map(o=>o.label+' '+Math.round(o.v[0]))}));
                  closeSheet(); await w(400);
                  // Löschen per Assistent: Frühstück von heute Morgen
                  const id=me()+'_'+today(), e=JSON.parse(JSON.stringify(diary[id])); const m=new Date(); m.setHours(8,10,0,0); const ev=new Date(); ev.setHours(19,0,0,0);
                  e.foods.push({name:'Müsli',gr:60,v:e.foods[0].v,t:m.getTime()},{name:'Abendbrot',gr:100,v:e.foods[0].v,t:ev.getTime()}); await db.collection('diary').doc(id).set(e); diary[id]=e;
                  const notes=[]; await runAction({typ:'loeschen',bereich:'essen',datum:today(),von:'00:00',bis:'11:00'},notes); out.del=notes.map(n=>n.text); out.left=diary[id].foods.map(f=>f.name);
                  await runAction({typ:'loeschen',bereich:'einkauf',namen:['Tomaten']},notes); out.items=items.map(i=>i.name);
                  out.ctxTimes=(aiContext().match(/Müsli|Abendbrot[^,;]*/g)||[]);
                  const tb=analysisTable(90).split('\\n'); out.tblHead=tb[0]; out.tblLast=tb[tb.length-1]; out.tblRows=tb.length; out.deep=DEEP_Q.test('Warum ist meine Haut so schlecht?'); out.notDeep=DEEP_Q.test('Trag 2 Äpfel ein');
                  return out;})()""")
                print(json.dumps(r, ensure_ascii=False, indent=1)); print('Fehler:', errs or 'keine'); await b.close(); return
            if sys.argv[1:2]==['--flow3']: # Hinweise, Wellbeing, Tagesleiste, Spare Ribs
                r = await pg.evaluate("""(async()=>{const out={};const w=ms=>new Promise(r=>setTimeout(r,ms)); const N=me(), D=n=>ymd(addDays(new Date(),-n));
                  const sl=(n,b,k)=>db.collection('sleep').doc(slug(N)+'_'+D(n)).set({who:N,date:D(n),bed:b,wake:k}), j=(n,o)=>db.collection('journal').doc(jKey(N,D(n))).set({who:N,date:D(n),...o});
                  sleeps.length=0; journal.length=0; for(let i=0;i<36;i++){ await sl(i,'23:00','06:45'); await j(i,{stress:2,stimmung:4,energie:4}); } await w(300);
                  out.ruhig=hintNow(); 
                  for(const i of [0,1,2]) await sl(i,'00:30','05:50'); await w(300); out.schlaf=hintNow()&&[hintNow().title,hintNow().text];
                  for(const i of [0,1,2]) await sl(i,'23:00','06:45');
                  const es=(n,p,z,b)=>{const v=Array(49).fill(0);v[0]=2400;v[1]=p;v[2]=80;v[3]=250;v[4]=b;v[5]=z;v[6]=25;return db.collection('diary').doc(N+'_'+D(n)).set({who:N,date:D(n),foods:[{name:'Tag',gr:100,v}]});};
                  for(let i=1;i<20;i++) await es(i,i<3?70:140,i<3?130:60,i<3?12:30); await w(300); out.essen=hintNow()&&[hintNow().title,hintNow().text]; for(let i=1;i<20;i++) await es(i,140,60,30);
                  for(const i of [4,5,6]) await sl(i,'00:30','05:50'); for(const i of [0,1,2]){ await sl(i,'23:00','06:45'); await j(i,{stress:5,energie:2,notiz:i==1?'Stress wegen Arbeit':''}); } await w(300); out.stress=hintNow()&&[hintNow().title,hintNow().text,hintNow().df.map(x=>x.t+' '+x.now+' '+x.n)];
                  await j(0,{krank:true,stress:4}); await w(300); out.krank=hintNow()&&[hintNow().title,hintNow().text,hintNow().df.map(x=>[x.t,x.now,x.base,x.n])]; goTab('start'); render(); await w(300); return out;})()""")
                print(json.dumps(r, ensure_ascii=False, indent=1)); await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT/'f3_start.png'))
                await pg.evaluate("document.querySelector('.hint').click()"); await pg.wait_for_timeout(600); await pg.screenshot(path=str(OUT/'f3_hinweis.png'))
                await pg.evaluate("closeSheet()"); await pg.wait_for_timeout(400); await pg.evaluate("openBefinden()"); await pg.wait_for_timeout(600); await pg.screenshot(path=str(OUT/'f3_well.png'))
                r = await pg.evaluate("""(async()=>{const out={};const w=ms=>new Promise(r=>setTimeout(r,ms)); const N=me(), D=n=>ymd(addDays(new Date(),-n));
                  const b=[...document.querySelectorAll('.dstrip button')]; b[b.length-2].click(); await w(400); out.tag=document.querySelector('.dslab').textContent; out.mitte=document.querySelector('.dstrip').scrollLeft;
                  document.querySelector('#sheet').scrollTop=9999; await w(200); return out;})()""")
                await pg.screenshot(path=str(OUT/'f3_well_unten.png'))
                r2 = await pg.evaluate("""(async()=>{const out={};const w=ms=>new Promise(r=>setTimeout(r,ms)); const N=me(), D=n=>ymd(addDays(new Date(),-n));
                  await db.collection('journal').doc(jKey(N,D(3))).set({who:N,date:D(3)}); await w(200); closeSheet(); await w(400); openBefinden(D(3)); await w(300);
                  const t=document.querySelector('.bfnote'); t.value='Viel Stress wegen Arbeit'; t.dispatchEvent(new Event('change')); await w(600); out.notiz=journalOf(D(3));
                  document.querySelectorAll('.bfchips')[1].querySelector('button').click(); await w(400); out.skip=suppSkips.find(x=>x.date===D(3)); closeSheet(); await w(400);
                  await logFoodText(N,D(0),'300 g Spare Ribs, höchstens 20 g Fett und 18 g Eiweiß auf 100 g'); await logFoodText(N,D(1),'250 g Spare Ribs'); await w(500);
                  const f=d=>(diary[N+'_'+d].foods||[]).filter(x=>/Spare/.test(x.name)).map(x=>({n:x.name,g:x.gr,v:x.v.slice(0,4).map(y=>Math.round(y*10)/10),q:!!x.q,unk:x.unknown,opts:(x.opts||[]).map(o=>o.label+' F'+o.v[2])})); out.genannt=f(D(0)); out.ohne=f(D(1));
                  openSleep(); await w(300); const s=[...document.querySelectorAll('#sheet .dstrip button')]; s[s.length-3].click(); await w(300); const ti=document.querySelector('#sheet input[type=time]'); ti.value='22:15'; ti.dispatchEvent(new Event('input')); ti.dispatchEvent(new Event('change')); document.querySelector('#sheet .xclose').click(); await w(700); out.schlaf=sleepOf(D(2)); closeSheet(); await w(400);
                  let hits=null; searchFlow(()=>{},'Spare Ribs'); await w(2500); out.suche=[...document.querySelectorAll('#sheet .lr')].map(x=>x.innerText.replace(/\\n/g,' | ')).slice(0,12); return out;})()""")
                await pg.screenshot(path=str(OUT/'f3_suche.png'))
                print(json.dumps([r,r2], ensure_ascii=False, indent=1)); print('Fehler:', errs or 'keine'); await b.close(); return
            if sys.argv[1:2]==['--wisch']: # Wischen zwischen den Reitern mit echten Berührungen, feste Leiste
                cdp = await ctx.new_cdp_session(pg)
                async def touch(t, x=0, y=0): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
                async def drag(x0, y0, x1, y1, n=10, ms=12, end=True, hold=0):
                    await touch('touchStart', x0, y0)
                    if hold: await pg.wait_for_timeout(hold)
                    for i in range(1, n + 1): await touch('touchMove', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await pg.wait_for_timeout(ms)
                    if end: await touch('touchEnd')
                st = lambda: pg.evaluate("({tab, on:[...document.querySelectorAll('#tabs button.on')].map(b=>b.innerText).join(), title:document.querySelector('#title').textContent, clips:document.querySelectorAll('#clipw').length, tr:document.querySelector('#clipw').style.transform, y:pageY(), win:scrollY, bar:Math.round(document.querySelector('#tabs').getBoundingClientRect().top)})")
                await pg.evaluate("closeSheet();goTab('start')"); await pg.wait_for_timeout(500); print('start', await st())
                for i in range(5): await drag(330, 400, 60, 410); await pg.wait_for_timeout(450); print('links', i + 1, await st())
                for i in range(5): await drag(60, 400, 330, 410); await pg.wait_for_timeout(450); print('rechts', i + 1, await st())
                await drag(330, 400, 270, 400, 12, 20); await pg.wait_for_timeout(120); await pg.wait_for_timeout(400); print('kurz gezogen', await st())
                await drag(330, 400, 150, 400, 8, 12); await touch('touchCancel') if False else None; await pg.wait_for_timeout(40); await drag(330, 400, 60, 400, 5, 8); await pg.wait_for_timeout(450); print('zweimal schnell', await st())
                await pg.evaluate("goTab('stat')"); await pg.wait_for_timeout(300); await drag(200, 650, 205, 250, 12, 12); await pg.wait_for_timeout(500); print('gescrollt', await st())
                await drag(330, 400, 230, 400, 14, 25, end=False); await pg.wait_for_timeout(150); await pg.screenshot(path=str(OUT / 'w_mitte.png')); await touch('touchEnd'); await pg.wait_for_timeout(500); print('abgebrochen, Stelle bleibt', await st())
                await pg.evaluate("statNutDay=true;statNutOff=1;render();pageTo(0)"); await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / 'w_stattag.png')); await pg.evaluate("statNutDay=false;statNutOff=0;render()")
                await pg.evaluate("goTab('start')"); await pg.wait_for_timeout(300); bx = await pg.evaluate("(()=>{const r=document.querySelector('.tdcard').getBoundingClientRect();return [r.left+120,r.top+r.height/2]})()")
                await drag(bx[0], bx[1], bx[0] + 60, bx[1] + 60, 10, 15, hold=550); await pg.wait_for_timeout(500); print('To-do gezogen', await st())
                await pg.evaluate("closeSheet();openBefinden()"); await pg.wait_for_timeout(500); await drag(330, 500, 60, 500); await pg.wait_for_timeout(400); print('Fenster offen', await st()); await pg.evaluate("closeSheet()"); await pg.wait_for_timeout(400)
                await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
                for t in ['start', 'stat', 'cal', 'rec', 'rec', 'rec', 'pan', 'todo', 'news']:
                    print('Aufbau bei 4x gebremst', t, await pg.evaluate("(t=>{goTab(t==='start'?'todo':'start');const a=performance.now();goTab(t);document.body.offsetHeight;return Math.round(performance.now()-a)+' ms'})('%s')" % t))
                print('Fehler:', errs or 'keine'); await b.close(); return
            want = sys.argv[1:]
            # Aufteilen: SHARD=0/4 PORT=8801 nimmt nur jedes vierte Fenster (dev/alle.sh startet alle Teile gleichzeitig)
            sh = os.environ.get('SHARD'); part = SHEETS[int(sh.split('/')[0])::int(sh.split('/')[1])] if sh and not want else SHEETS
            for name, js in part:
                if want and name not in want: continue
                try:
                    await pg.evaluate("closeSheet()"); await pg.wait_for_timeout(350)
                    await pg.evaluate(js); await pg.wait_for_timeout(800)
                    full = await pg.evaluate("(()=>{const s=document.querySelector('#sheet');return s&&document.querySelector('#ov').classList.contains('on')?s.scrollHeight:0})()")
                    await pg.screenshot(path=str(OUT / f'{name}.png'), full_page=name.startswith(('tab_','stat')))
                    if full > 900:
                        await pg.evaluate("document.querySelector('#sheet').scrollTop=9999"); await pg.wait_for_timeout(250); await pg.screenshot(path=str(OUT / f'{name}_unten.png'))
                except Exception as e: print(name, 'FEHLER', e)
            print('Fehler auf der Seite:', errs or 'keine'); print('Bilder in', OUT)
            await b.close()
    finally:
        srv.terminate()
asyncio.run(main())
