import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createProgramme} from '../src/domain/longitudinal-programme.js';
const port=process.env.NEURO_SMOKE_PORT||'4173';
const origin='http://127.0.0.1:'+port;
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'inherit'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}if(i===59)throw Error('Preview did not start');await delay(250)}
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 const page=await context.newPage();page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));let dismissNextDialog=false;page.on('dialog',d=>{if(dismissNextDialog){dismissNextDialog=false;return d.dismiss()}return d.accept()});
 const visible=async l=>{await l.waitFor({state:'visible',timeout:10000});assert.ok(await l.isVisible())};
 const primary=name=>page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name,exact:true});
 const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('neuroprofile-profiles-v01')));
 const current=async()=>{const d=await data();return d.profiles.find(p=>p.id===d.activeProfileId)};
 const check=async(name,fn)=>{await fn();console.log('PASS browser: '+name)};
 await page.goto(origin);await visible(page.locator('.personal-dashboard'));
 const first=await current();
 await check('Welcome dismissal is durable; daily activities are optional and read-only',async()=>{
  await visible(page.getByRole('heading',{name:'Welcome to Neuroprofiler',exact:true}));
  await page.evaluate(()=>{window.__originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Test quota exceeded','QuotaExceededError')}});
  try {
   await page.getByRole('button',{name:'Explore first',exact:true}).click();
   await visible(page.getByRole('alert').filter({hasText:'Test quota exceeded'}));
   await visible(page.getByRole('heading',{name:'Welcome to Neuroprofiler',exact:true}));
   assert.deepEqual(await current(),first);
  } finally {await page.evaluate(()=>{Storage.prototype.setItem=window.__originalSetItem;delete window.__originalSetItem})}
  await page.getByRole('button',{name:'Explore first',exact:true}).click();
  await visible(page.getByRole('heading',{name:'Today',exact:true}));
  await page.waitForFunction(()=>document.activeElement?.textContent==='Today');
  await visible(page.getByRole('region',{name:'Daily activities'}));
  assert.equal((await current()).dashboardPreferences.welcomeDismissed,true);
  await page.reload();await visible(page.getByRole('heading',{name:'Today',exact:true}));
  const before=await current();
  await page.getByRole('button',{name:/Get a tip/}).click();await visible(page.getByRole('heading',{name:'A small idea'}));
  await page.getByRole('button',{name:/Play a game/}).click();const activity=page.getByRole('region',{name:'Daily activity'});await visible(activity.getByRole('heading',{name:'A quick puzzle'}));await activity.locator('.daily-answer-list button').first().click();await visible(activity.getByRole('status'));
  await page.getByRole('button',{name:/Ask a practical question/}).click();await activity.locator('.daily-answer-list button').first().click();await visible(activity.getByRole('status'));
  await activity.getByRole('button',{name:'Close',exact:true}).press('Enter');
  await page.waitForFunction(()=>document.activeElement?.id==='daily-action-question');
  assert.deepEqual(await current(),before);
  assert.equal(await page.locator('.personal-dashboard-grid').count(),0);
  await page.getByRole('button',{name:'Open evidence dashboard'}).click();
  await visible(page.locator('.personal-dashboard-grid'));
  await page.getByRole('button',{name:'Back to Today'}).click();
  assert.equal(await page.locator('.personal-dashboard-grid').count(),0);
  await primary('Discover').click();await visible(page.getByRole('region',{name:'Discover activities'}));
  await page.getByRole('button',{name:/Remember sequences/}).click();
  await visible(page.getByRole('region',{name:'Interactive recall pilot'}));
  await page.getByRole('button',{name:'← Discover activities',exact:true}).click();
  await visible(page.getByRole('region',{name:'Discover activities'}));
  await primary('Today').click();await visible(page.getByRole('heading',{name:'Today',exact:true}));
 });
 await check('Memory Garden round is playable, adaptive and non-persistent',async()=>{
  const before=await current();
  await page.getByRole('button',{name:/Play a game/}).click();
  await page.getByRole('button',{name:/Memory Garden/}).click();
  const garden=page.getByRole('region',{name:'Memory Garden'});
  await visible(garden.getByRole('heading',{name:'Memory Garden'}));
  await garden.getByLabel('Grid size').selectOption('3');
  await garden.getByLabel('Shapes to remember').selectOption('2');
  await garden.getByLabel('Viewing time').selectOption('2000');
  await garden.getByRole('button',{name:'Start round'}).click();
  await garden.locator('.memory-grid .marked').first().waitFor({state:'visible'});
  const targets=await garden.locator('.memory-grid .memory-cell').evaluateAll(nodes=>nodes.map((n,i)=>n.classList.contains('marked')?i:-1).filter(i=>i>=0));
  assert.equal(targets.length,2);
  await primary('Today').click();await visible(garden);
  await garden.getByRole('button',{name:'Check my answer'}).waitFor({state:'visible'});
  for(const i of targets)await garden.getByRole('button',{name:'Row '+(Math.floor(i/3)+1)+', column '+(i%3+1),exact:true}).click();
  await garden.getByRole('button',{name:'Check my answer'}).click();
  await visible(garden.getByRole('heading',{name:'2 of 2 remembered'}));
  await page.setViewportSize({width:390,height:844});
  const copy=garden.getByRole('button',{name:'Copy round summary',exact:true});
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
  await copy.press('Enter');
  await visible(garden.getByText('Round summary copied.',{exact:true}));
  const copied=await page.evaluate(()=>navigator.clipboard.readText());
  assert.equal(copied,[
   'Memory Garden | round summary v1',
   'Task: unaided visual location recall; no feedback before submission',
   'Grid: 3 × 3; shapes: 2',
   'Viewing time setting: 2 s; recall: untimed',
   'Pattern generator: mg.shuffle.2',
   'Remembered: 2/2; extra: 0; missed: 0',
   'Single exploratory round, not a validated memory score.'
  ].join('\n'));
  await page.evaluate(()=>Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:()=>Promise.reject(new Error('Clipboard denied'))}));
  try{
   await copy.click();
   const fallback=garden.getByRole('textbox',{name:'Round summary',exact:true});
   await visible(fallback);
   assert.equal(await fallback.inputValue(),copied);
   await page.waitForFunction(()=>document.activeElement?.readOnly&&document.activeElement.selectionEnd>0);
  }finally{await page.evaluate(()=>{delete navigator.clipboard.writeText});await context.clearPermissions()}
  await page.setViewportSize({width:1440,height:1000});
  await garden.getByRole('button',{name:'Next round',exact:true}).click();
  assert.equal(await copy.count(),0);
  assert.equal(await garden.getByLabel('Shapes to remember').inputValue(),'2');
  await garden.getByRole('button',{name:'Start round'}).click();
  await garden.locator('.memory-grid .marked').first().waitFor({state:'visible'});
  const nextTargets=await garden.locator('.memory-grid .memory-cell').evaluateAll(nodes=>nodes.map((n,i)=>n.classList.contains('marked')?i:-1).filter(i=>i>=0));
  assert.equal(nextTargets.length,2);
  await garden.getByRole('button',{name:'Check my answer'}).waitFor({state:'visible'});
  for(const i of nextTargets)await garden.getByRole('button',{name:'Row '+(Math.floor(i/3)+1)+', column '+(i%3+1),exact:true}).click();
  await garden.getByRole('button',{name:'Check my answer'}).click();
  await garden.getByRole('button',{name:'Try 3 shapes',exact:true}).click();
  assert.equal(await garden.getByLabel('Shapes to remember').inputValue(),'3');
  await garden.getByLabel('Grid size').selectOption('5');
  await garden.getByLabel('Shapes to remember').selectOption('12');
  await garden.getByLabel('Grid size').selectOption('4');
  assert.equal(await garden.getByLabel('Shapes to remember').inputValue(),'10');
  await visible(garden.getByText('This grid fits up to 10 shapes.',{exact:false}));
  await garden.getByLabel('Grid size').selectOption('5');
  await garden.getByLabel('Shapes to remember').selectOption('12');
  await garden.getByRole('button',{name:'Start round'}).click();
  await garden.locator('.memory-grid .marked').first().waitFor({state:'visible'});
  assert.equal(await garden.locator('.memory-grid .marked').count(),12);
  await garden.getByRole('button',{name:'Cancel round',exact:true}).click();
  await garden.getByRole('button',{name:'Back to Today'}).click();await visible(page.locator('.personal-dashboard'));
  assert.deepEqual(await current(),before);
 });
 await check('Fireflies supports independent settings, keyboard/touch controls, cancellation and no retained results',async()=>{
  const before=await current();
  await primary('Discover').click();await page.getByRole('button',{name:/^Fireflies/}).click();
  const flies=page.getByRole('region',{name:'Fireflies'});
  await flies.getByLabel('Time to respond').selectOption('800');
  await flies.getByLabel('Circles per round').selectOption('4');
  await flies.getByLabel('Shape size').selectOption('large');
  await flies.getByRole('button',{name:'Start round'}).click();
  await visible(flies.getByRole('button',{name:'Catch',exact:true}));
  await primary('Today').click();await visible(flies);
  await flies.getByRole('button',{name:'Cancel round'}).click();
  await visible(flies.getByRole('button',{name:'Start round'}));
  await page.setViewportSize({width:390,height:844});
  await flies.getByRole('button',{name:'Start round'}).click();
  for(let n=1;n<=12;n++){
   const stage=flies.locator('.fly-stage[data-trial="'+n+'"][data-phase="signal"]');
   await stage.waitFor({state:'visible',timeout:5000});
   if(await stage.getAttribute('data-shape')==='circle')await flies.getByRole('button',{name:'Catch',exact:true}).press('Space');
  }
  await visible(flies.getByRole('heading',{name:'4 of 4 circles caught'}));
  await visible(flies.getByText('8 of 8 diamonds left alone.',{exact:true}));
  await flies.getByRole('button',{name:'Done',exact:true}).click();
  await visible(page.locator('.personal-dashboard'));assert.deepEqual(await current(),before);
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('Memory Garden optional saved observation, reload and deletion',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Memory Garden',exact:true}).click();
  const garden=page.getByRole('region',{name:'Memory Garden'});
  await garden.getByLabel('Grid size').selectOption('3');await garden.getByLabel('Shapes to remember').selectOption('2');await garden.getByLabel('Viewing time').selectOption('2000');
  await garden.getByRole('checkbox',{name:'Let me save this round as an observation'}).check();
  const before=await current();
  await garden.getByLabel('Grid size').selectOption('5');
  await garden.getByLabel('Shapes to remember').selectOption('12');
  await page.setViewportSize({width:844,height:320});
  await garden.getByRole('button',{name:'Start round'}).press('Enter');
  await visible(garden.getByRole('alert').filter({hasText:'whole pattern must stay visible'}));
  assert.equal(await garden.getByRole('button',{name:'Check my answer'}).count(),0);
  assert.equal(await garden.getByRole('button',{name:'Save observation'}).count(),0);
  assert.deepEqual(await current(),before);
  await page.setViewportSize({width:1440,height:1000});
  assert.equal(await garden.getByRole('checkbox',{name:'Let me save this round as an observation'}).isChecked(),false);
  await garden.getByRole('checkbox',{name:'Let me save this round as an observation'}).check();
  await garden.getByRole('button',{name:'Start round'}).click();
  await garden.locator('.memory-grid .marked').first().waitFor({state:'visible'});
  assert.equal(await garden.locator('.memory-grid .marked').count(),12);
  await page.setViewportSize({width:844,height:320});
  await visible(garden.getByRole('alert').filter({hasText:'whole pattern must stay visible'}));
  assert.deepEqual(await current(),before);
  await page.setViewportSize({width:1440,height:1000});
  await garden.getByLabel('Grid size').selectOption('3');
  await garden.getByLabel('Shapes to remember').selectOption('2');
  assert.equal(await garden.getByRole('checkbox',{name:'Let me save this round as an observation'}).isChecked(),false);
  await garden.getByRole('checkbox',{name:'Let me save this round as an observation'}).check();
  await garden.getByRole('button',{name:'Start round'}).click();await garden.getByRole('button',{name:'Check my answer'}).waitFor({state:'visible'});
  await garden.getByRole('button',{name:'Check my answer'}).click();
  await visible(garden.getByRole('heading',{name:'0 of 2 remembered'}));
  const save=garden.getByRole('button',{name:'Save observation'});assert.equal(await save.isEnabled(),false);
  await garden.getByRole('checkbox',{name:/Save my result/}).check();await save.click();
  await visible(garden.getByText('Observation saved on this device.'));
  assert.equal((await current()).memoryGardenRecords.length,1);
  await garden.getByRole('button',{name:'Done',exact:true}).click();await page.reload();
  await primary('Discover').click();await page.getByRole('button',{name:'Memory Garden',exact:true}).click();
  await garden.getByText('Saved rounds (1)',{exact:true}).click();await visible(garden.getByRole('button',{name:'Delete round'}));
  await garden.getByRole('button',{name:'Delete round'}).click();
  assert.equal((await current()).memoryGardenRecords.length,0);
  await garden.getByRole('button',{name:'Back to Today'}).click();
 });
 await check('shape and pixel recall keeps feedback after keyboard submission and leaves no data',async()=>{
  const before=await current();
  await page.setViewportSize({width:390,height:844});
  try {
   await page.getByRole('button',{name:'Toggle menu',exact:true}).click();
   await primary('Discover').click();
   await page.getByRole('button',{name:/Shapes & locations/}).click();
   const activity=page.getByRole('region',{name:'Shapes & locations'});
   await activity.getByLabel('Challenge').selectOption('pixels');
   await activity.getByLabel('Viewing time').selectOption('2500');
   await activity.getByRole('button',{name:'Start round'}).click();
   const original=activity.getByRole('group',{name:'Pattern to remember'});
   const placements=await original.locator('.shape-cell.occupied').evaluateAll(nodes=>nodes.map(el=>({cell:Number(el.dataset.cell),shape:el.textContent.trim()==='●'?'circle':'square'})));
   assert.equal(placements.length,8);
   assert.equal(await activity.getByRole('button',{name:'Show answer'}).count(),0);
   const recall=activity.getByRole('group',{name:'Recall grid'});
   await visible(recall);
   assert.equal(await recall.locator('.shape-cell.occupied').count(),0);
   assert.equal(await original.count(),0);
   await page.waitForFunction(()=>document.activeElement?.textContent?.trim().endsWith('circle'));
   const target=placements.find(item=>item.shape==='circle');
   await activity.getByRole('button',{name:'circle',exact:true}).press('Enter');
   const targetCell=recall.locator('[data-cell="'+target.cell+'"]');
   await targetCell.focus();
   await targetCell.press('Enter');
   assert.ok((await targetCell.getAttribute('aria-label')).endsWith(': circle'));
   await targetCell.press('ArrowRight');
   assert.equal(await recall.locator(':focus').count(),1);
   assert.equal(await activity.getByText('Right shape and place',{exact:true}).count(),0);
   await activity.getByRole('button',{name:'Submit layout'}).press('Enter');
   await visible(activity.getByText('Right shape and place',{exact:true}));
   await visible(activity.getByRole('group',{name:'Your layout'}));
   await activity.getByRole('button',{name:'Show answer'}).press('Enter');
   assert.equal(await activity.getByRole('group',{name:'Correct layout'}).locator('.occupied').count(),8);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
   await activity.getByRole('button',{name:'Next round'}).click();
   await activity.getByRole('button',{name:'Start round'}).click();
   await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
   await visible(activity.getByRole('alert').filter({hasText:'round was interrupted'}));
   assert.equal(await activity.getByRole('button',{name:'Submit layout'}).count(),0);
   await activity.getByRole('button',{name:'Back to Discover'}).click();
   await page.getByRole('button',{name:'Toggle menu',exact:true}).click();
   await primary('Today').click();
   await visible(page.locator('.personal-dashboard'));
   assert.deepEqual(await current(),before);
  }finally{await page.setViewportSize({width:1440,height:1000})}
 });
 await check('dashboard quick capture and reload',async()=>{
  await page.getByRole('button',{name:'Check in: record a moment',exact:true}).click();
  await page.locator('.quick-capture fieldset select').first().selectOption('level_3');
  await page.locator('.quick-capture input[type=checkbox]').check();
  await page.getByRole('button',{name:'Save moment',exact:true}).click();
  await visible(page.getByText('Moment saved locally.',{exact:true}));
  assert.equal((await current()).dynamicMoments.length,1);
  await page.reload();await visible(page.locator('.personal-dashboard'));assert.equal((await current()).dynamicMoments.length,1);
 });
 await check('dashboard customization preserves an unfinished quick check-in',async()=>{
  for(const [width,height] of [[1440,1000],[390,844]]){
   await page.setViewportSize({width,height});
   const form=page.locator('.quick-capture');
   const editor=page.getByRole('dialog',{name:'Make it yours'});
   const before=(await current()).dynamicMoments.length;
   await page.getByRole('button',{name:'Check in: record a moment',exact:true}).click();
   await form.locator('fieldset select').first().selectOption('level_3');
   await form.getByRole('checkbox').check();
   await page.getByRole('button',{name:'Customize view',exact:true}).click();
   await visible(editor);
   await form.waitFor({state:'hidden'});
   assert.equal((await current()).dynamicMoments.length,before);
   await editor.getByRole('button',{name:'Cancel',exact:true}).click();
   await visible(form);
   assert.equal(await form.locator('fieldset select').first().inputValue(),'level_3');
   assert.ok(await form.getByRole('checkbox').isChecked());
   await form.getByRole('button',{name:'Cancel',exact:true}).click();
  }
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('dashboard customization previews without saving, cancels and applies atomically',async()=>{
  const customize=page.getByRole('button',{name:'Customize view',exact:true});
  const editor=page.getByRole('dialog',{name:'Make it yours'});
  const dashboard=page.locator('.personal-dashboard');
  const before=await current();
  await customize.click();await visible(editor);
  const position=await page.evaluate(()=>{const a=document.querySelector('.dashboard-preview').getBoundingClientRect(),b=document.querySelector('.dashboard-editor').getBoundingClientRect();return {left:a.right,right:b.left,modal:document.querySelector('.dashboard-editor').matches(':modal')}});
  assert.ok(position.left<=position.right+1);assert.equal(position.modal,false);
  await editor.getByRole('button',{name:/^Reflective/}).click();
  assert.equal(await dashboard.getAttribute('data-presentation'),'journal');
  assert.deepEqual((await current()).dashboardPreferences,before.dashboardPreferences);
  await editor.getByRole('button',{name:'Cancel',exact:true}).click();
  await editor.waitFor({state:'detached'});
  assert.equal(await dashboard.getAttribute('data-presentation'),'cards');
  assert.ok(await customize.evaluate(e=>document.activeElement===e));
  await customize.click();
  await editor.getByRole('button',{name:/^Analytical/}).click();
  await editor.getByRole('checkbox',{name:'Latest recorded moment'}).uncheck();
  assert.equal(await dashboard.locator('[data-widget=latest]').count(),0);
  await page.evaluate(()=>{window.__dashboardOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Dashboard test quota','QuotaExceededError')}});
  try{
   await editor.getByRole('button',{name:'Apply changes'}).click();
   await visible(editor.getByRole('alert').filter({hasText:'Dashboard test quota'}));
   assert.deepEqual((await current()).dashboardPreferences,before.dashboardPreferences);
  }finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__dashboardOriginalSetItem;delete window.__dashboardOriginalSetItem})}
  await editor.getByRole('button',{name:'Apply changes'}).click();await editor.waitFor({state:'detached'});
  assert.equal((await current()).dashboardPreferences.layout,'analytical');
  assert.ok((await current()).dashboardPreferences.hidden.includes('latest'));
  await page.reload();await visible(dashboard);
  assert.equal(await dashboard.getAttribute('data-presentation'),'analysis');
  await customize.click();await editor.getByRole('button',{name:'Reset to defaults'}).click();
  assert.equal((await current()).dashboardPreferences.layout,'analytical');
  await editor.getByRole('button',{name:'Apply changes'}).click();await editor.waitFor({state:'detached'});
  assert.deepEqual((await current()).dashboardPreferences,before.dashboardPreferences);
 });
 await check('mobile customization sheet, full preview and escape retain correct draft semantics',async()=>{
  await page.setViewportSize({width:390,height:844});
  const customize=page.getByRole('button',{name:'Customize view',exact:true});
  const editor=page.getByRole('dialog',{name:'Make it yours'});
  const dashboard=page.locator('.personal-dashboard');
  const before=(await current()).dashboardPreferences;
  await customize.click();await visible(editor);
  assert.ok(await editor.evaluate(e=>e.matches(':modal')));
  await editor.getByRole('button',{name:/^Calm/}).click();
  assert.equal(await dashboard.getAttribute('data-presentation'),'stack');
  await editor.getByRole('button',{name:'Preview full dashboard'}).click();await editor.waitFor({state:'detached'});
  await visible(page.getByRole('button',{name:'Back to settings'}));
  assert.equal(await dashboard.getAttribute('data-presentation'),'stack');
  assert.deepEqual((await current()).dashboardPreferences,before);
  await page.getByRole('button',{name:'Back to settings'}).click();await visible(editor);
  await page.setViewportSize({width:1440,height:1000});
  await page.waitForFunction(()=>!document.querySelector('.dashboard-editor').matches(':modal'));
  assert.equal(await dashboard.getAttribute('data-presentation'),'stack');
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('.dashboard-editor').matches(':modal'));
  await page.keyboard.press('Escape');await editor.waitFor({state:'detached'});
  assert.equal(await dashboard.getAttribute('data-presentation'),'cards');
  assert.deepEqual((await current()).dashboardPreferences,before);
  assert.ok(await customize.evaluate(e=>document.activeElement===e));
  const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(dimensions.scroll<=dimensions.width+5,JSON.stringify(dimensions));
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('focused assessment keeps progress and every first-question answer visible at standard text size',async()=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await primary('My profile').click();await page.getByRole('navigation',{name:'Profile views'}).getByRole('button',{name:'Questionnaire map',exact:true}).click();await page.getByRole('button',{name:'Retake map'}).click();
  const answers=page.locator('.answer-scale button'),progress=page.getByRole('progressbar',{name:'Question position'});
  const fit=async(width,height)=>{
   await page.setViewportSize({width,height});
   await page.waitForFunction(()=>document.querySelectorAll('.answer-scale button').length===4);
   const rects=await page.evaluate(()=>[document.querySelector('.assessment-toolbar'),...document.querySelectorAll('.answer-scale button')].map(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}}));
   assert.ok(rects.every(r=>r.top>=0&&r.bottom<=height+1&&r.left>=0&&r.right<=width+1),JSON.stringify({width,height,rects}));
  };
  await fit(1280,720);await fit(390,844);
  await answers.last().click();
  await visible(page.getByText('General self · 2 of 22',{exact:true}));
  // A second activation on the newly rendered D button must not answer question 2.
  await answers.last().dispatchEvent('click',{detail:2});
  assert.equal(await progress.getAttribute('aria-valuenow'),'2');
  await answers.last().dispatchEvent('click',{detail:1});
  assert.equal(await progress.getAttribute('aria-valuenow'),'2');
  const step=page.locator('.assessment-step');
  assert.equal(await step.getAttribute('data-direction'),'forward');
  assert.equal(await step.evaluate(e=>getComputedStyle(e).animationName),'assessment-forward');
  assert.equal(await page.locator('.assessment-toolbar').evaluate(e=>getComputedStyle(e).animationName),'none');
  await visible(page.getByText('1 answered',{exact:true}));
  assert.ok(await page.locator('.question-panel h2').evaluate(e=>e===document.activeElement));
  await fit(390,844);
  await page.getByRole('button',{name:'Previous question'}).click();
  assert.equal(await step.getAttribute('data-direction'),'backward');
  assert.equal(await step.evaluate(e=>getComputedStyle(e).animationName),'assessment-backward');
  assert.equal(await answers.last().getAttribute('aria-pressed'),'true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await answers.last().click();
  assert.equal(await step.getAttribute('data-direction'),'forward');
  assert.equal(await step.evaluate(e=>getComputedStyle(e).animationName),'none');
  assert.equal(await progress.locator('i').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
  await answers.last().dispatchEvent('click',{detail:2});
  assert.equal(await progress.getAttribute('aria-valuenow'),'2');
  await answers.last().dispatchEvent('click',{detail:1});
  assert.equal(await progress.getAttribute('aria-valuenow'),'2');
  // Reduced motion still guards activation, but must never remove choices from the Tab order.
  await page.keyboard.press('Tab');
  assert.ok(await answers.first().evaluate(e=>e===document.activeElement));
  assert.equal(await answers.first().getAttribute('aria-disabled'),'true');
  await page.keyboard.press('Enter');
  assert.equal(await progress.getAttribute('aria-valuenow'),'2');
  await page.waitForFunction(()=>!document.querySelector('.answer-scale button').hasAttribute('aria-disabled'));
  assert.ok(await answers.first().evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Enter');
  await visible(page.getByText('General self · 3 of 22',{exact:true}));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.getByRole('button',{name:'Leave without saving'}).click();await visible(page.locator('.personal-dashboard'));
  assert.equal((await current()).observations.length,0);
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('native modal focus, escape and explicit accessibility settings',async()=>{
  const trigger=page.getByRole('button',{name:'Interaction and accessibility settings'});await trigger.click();
  const dialog=page.getByRole('dialog',{name:'Interaction and accessibility settings'});await visible(dialog);
  assert.ok(await page.evaluate(()=>document.querySelector('dialog[open]').contains(document.activeElement)));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  assert.ok(await trigger.evaluate(e=>document.activeElement===e));
  await trigger.click();await dialog.getByLabel('Text size').selectOption('larger');await dialog.getByLabel('Reading font').selectOption('plain');await dialog.getByLabel('Motion').selectOption('reduced');await dialog.getByLabel('Charts').selectOption('text');
  await dialog.getByRole('button',{name:'Save preferences'}).click();await dialog.waitFor({state:'detached'});
  assert.equal((await current()).interactionPreferences.textSize,'larger');
  await page.reload();await visible(page.locator('.app-shell[data-text-size=larger][data-charts=text]'));
 });
 await check('profile views and questionnaire draft cancellation',async()=>{
  await primary('My profile').click();await page.getByRole('navigation',{name:'Profile views'}).getByRole('button',{name:'Questionnaire map',exact:true}).click();await visible(page.locator('.dashboard-view'));
  await visible(page.getByRole('table',{name:'Profile web values'}));
  await page.locator('.stat-card').first().click();await visible(page.getByRole('dialog'));await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Retake map'}).click();await visible(page.locator('.answer-scale button').first());
  await page.locator('.answer-scale button').first().click();await visible(page.getByText('General self · 2 of 22'));
  await page.getByRole('button',{name:'Previous question'}).click();
  assert.equal(await page.locator('.answer-scale button').first().getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Leave without saving'}).click();await visible(page.locator('.personal-dashboard'));
  assert.equal((await current()).observations.length,0);
 });
 await check('complete general questionnaire through shared session',async()=>{
  await primary('My profile').click();await page.getByRole('navigation',{name:'Profile views'}).getByRole('button',{name:'Questionnaire map',exact:true}).click();await page.getByRole('button',{name:'Retake map'}).click();
  for(let i=0;i<22;i++){await page.locator('.answer-scale button').first().click();if(i<21)await page.waitForFunction(n=>document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')===String(n),i+2)}
  await visible(page.locator('.dashboard-view'));
  const p=await current();assert.equal(p.observations.length,22);assert.equal(p.completed,true);
  assert.equal(p.assessmentAdministrations.length,1);
  assert.ok(p.observations.every(item=>item.administrationId===p.assessmentAdministrations[0].id));
 });
 await check('create profile, unsaved context preview and profile isolation',async()=>{
  await page.locator('.profile-trigger').click();await page.getByRole('button',{name:'Add profile'}).click();
  const dialog=page.getByRole('dialog',{name:'Add profile'});await dialog.getByLabel('Profile name').fill('Browser second profile');await dialog.getByRole('button',{name:'Create profile'}).click();
  await visible(page.getByRole('heading',{name:'Welcome to Neuroprofiler'}));await page.getByRole('button',{name:'Get started',exact:true}).click();await visible(page.locator('.context-setup-view'));
  const p=await current();assert.notEqual(p.id,first.id);assert.equal(p.dynamicMoments.length,0);assert.equal(p.observations.length,0);assert.equal(p.interactionPreferences.textSize,'standard');
  const summary=page.locator('.setup-summary h2');const before=await summary.innerText();await page.getByLabel('Work',{exact:true}).selectOption('none');await page.waitForFunction(old=>document.querySelector('.setup-summary h2').textContent!==old,before);
  assert.deepEqual((await current()).contextIntake,{});
  await page.getByRole('button',{name:/Save & continue to initial questions/}).click();await visible(page.getByRole('region',{name:'Functional inquiry'}));await page.getByRole('button',{name:'← Today',exact:true}).click();await visible(page.getByRole('button',{name:'Continue setup'}));await primary('My profile').click();await page.getByRole('navigation',{name:'Profile views'}).getByRole('button',{name:'Everyday settings',exact:true}).click();await visible(page.locator('.worlds-view'));assert.equal((await current()).contextIntake.workType,'none');
  const example=page.getByText('Example values are included because answers are missing. This is not a personal result.',{exact:true});
  assert.equal(await example.isVisible(),false);
  await page.getByText('Preview an example comparison',{exact:true}).click();
  await visible(example);
  await primary('Today').click();await page.getByRole('button',{name:'Continue setup'}).click();await visible(page.getByRole('region',{name:'Functional inquiry'}));
  await page.locator('.profile-trigger').click();await page.locator('.profile-menu button').filter({hasText:first.name}).click();
  await visible(page.getByRole('heading',{name:'Today',exact:true}));assert.equal((await current()).id,first.id);assert.equal((await current()).observations.length,22);assert.equal((await current()).dynamicMoments.length,1);
 });
 await check('all major views open, summary export excludes notes',async()=>{
  await primary('My profile').click();await page.getByRole('button',{name:'Compare profiles',exact:true}).click();await visible(page.locator('.compare-profiles-view'));
  await primary('My profile').click();await visible(page.getByRole('region',{name:'Functional overview'}));await page.getByRole('button',{name:'Questions to explore',exact:true}).click();await page.getByRole('button',{name:'Inspect evidence and alternatives'}).first().click();await visible(page.locator('.functional-model-page'));
  await primary('Observe').click();await visible(page.getByRole('region',{name:'Individual dynamics pilot'}));
  await page.getByRole('button',{name:'Recent experience',exact:true}).click();await visible(page.getByRole('region',{name:'Multidimensional measurement pilot'}));
  await page.getByRole('button',{name:'Focused check-in',exact:true}).click();await visible(page.getByRole('region',{name:'Personal research log'}));
  await primary('Over time').click();await visible(page.getByRole('region',{name:'Personal observation plans'}));
  await page.getByRole('button',{name:'Research details'}).click();await visible(page.getByRole('region',{name:'Scientific validation status'}));
  await primary('My profile').click();await page.getByRole('navigation',{name:'Profile views'}).getByRole('button',{name:'Questionnaire map',exact:true}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON'}).click();const file=await download;assert.match(file.suggestedFilename(),/^neuroprofile-/);
 });
 await check('failed storage write preserves the saved profile and form is retryable',async()=>{
  await primary('Today').click();
  const before=await current();
  await page.evaluate(()=>{window.__originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Test quota exceeded','QuotaExceededError')}});
  try{
   await page.getByRole('button',{name:'Check in: record a moment',exact:true}).click();
   await page.locator('.quick-capture fieldset select').first().selectOption('level_3');
   await page.locator('.quick-capture input[type=checkbox]').check();
   await page.getByRole('button',{name:'Save moment',exact:true}).click();
   await visible(page.getByRole('alert').filter({hasText:'Test quota exceeded'}));
   assert.deepEqual(await current(),before);
  }finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__originalSetItem;delete window.__originalSetItem})}
  await page.getByRole('button',{name:'Save moment',exact:true}).click();
  await visible(page.getByText('Moment saved locally.',{exact:true}));
  assert.equal((await current()).dynamicMoments.length,before.dynamicMoments.length+1);
 });
 await check('interactive visual recall: practice, all trials, saved result and reload',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Remember sequences',exact:true}).click();
  await page.getByRole('button',{name:'Start practice'}).click();
  for(const length of [2,3,3,4,4,5,5]){
   const digits=[];
   for(let i=0;i<length;i++){await visible(page.locator('[data-recall-digit]'));digits.push((await page.locator('[data-recall-digit]').innerText()).trim());await page.getByRole('button',{name:'Next digit',exact:true}).click()}
   for(const digit of digits)await page.getByRole('button',{name:'Enter '+digit,exact:true}).click();
   await page.getByRole('button',{name:'Submit sequence'}).click();
   if(await page.getByRole('button',{name:'Continue',exact:true}).isVisible())await page.getByRole('button',{name:'Continue',exact:true}).click()
  }
  await visible(page.getByText('6 of 6 sequences reproduced exactly; 24 of 24 positions matched.',{exact:true}));
  await page.getByRole('button',{name:'Save local result'}).click();await visible(page.getByText('Recall pilot saved locally.',{exact:true}));
  assert.equal((await current()).recallRecords.length,1);assert.equal((await current()).observations.length,22);
  await page.reload();await primary('Discover').click();await page.getByRole('button',{name:'Remember sequences',exact:true}).click();
  await visible(page.getByText('6 / 6 exact sequences · 24 / 24 matching positions',{exact:false}));
  await page.getByRole('button',{name:'Start practice'}).click();await page.getByRole('button',{name:'Discard attempt'}).click();
  assert.equal((await current()).recallRecords.length,1);
 });
 await check('reverse recall uses reversed responses and separate saved protocol',async()=>{
  await page.getByRole('button',{name:'Recall in reverse order',exact:true}).click();
  await page.getByRole('button',{name:'Start practice'}).click();
  for(const length of [2,3,3,4,4,5,5]){
   const digits=[];
   for(let i=0;i<length;i++){await visible(page.locator('[data-recall-digit]'));digits.push((await page.locator('[data-recall-digit]').innerText()).trim());await page.getByRole('button',{name:'Next digit',exact:true}).click()}
   await visible(page.getByRole('heading',{name:'Enter the sequence in reverse order'}));
   for(const digit of digits.reverse())await page.getByRole('button',{name:'Enter '+digit,exact:true}).click();
   await page.getByRole('button',{name:'Submit sequence'}).click();
   if(await page.getByRole('button',{name:'Continue',exact:true}).isVisible())await page.getByRole('button',{name:'Continue',exact:true}).click();
  }
  await visible(page.getByText('6 of 6 sequences reproduced exactly; 24 of 24 positions matched.',{exact:true}));
  await page.getByRole('button',{name:'Save local result'}).click();
  const records=(await current()).recallRecords;assert.equal(records.length,2);assert.equal(records[0].instrumentId,'forward-serial-digit-recall');assert.equal(records[1].instrumentId,'backward-serial-digit-recall');
  await page.getByLabel('Filter by protocol').selectOption('digit-recall.visual.reverse.self-paced.v1');assert.equal(await page.locator('.recall-pilot .widget-entry').count(),1);
 });
 await check('recall supports keyboard-only navigation, digit correction and save at phone width',async()=>{
  const keys=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  try{
   await keys.addInitScript(()=>{
    const speech=new EventTarget();
    const voice={name:'Local English fixture',voiceURI:'local-en-fixture',lang:'en-GB',localService:true};
    Object.assign(speech,{
     getVoices:()=>[voice],
     speak(utterance){setTimeout(()=>{
      if(window.__recallFailSpeech)utterance.onerror?.();
      else{utterance.onstart?.();utterance.onend?.();}
     },30)},
     cancel(){},
    });
    Object.defineProperty(window,'speechSynthesis',{value:speech});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}});
   });
   const keyboardPage=await keys.newPage();keyboardPage.on('pageerror',e=>errors.push(e.message));
   const button=(name)=>keyboardPage.getByRole('button',{name,exact:true});
   const heading=(name)=>keyboardPage.getByRole('heading',{name,exact:true});
   const isFocused=(item)=>item.evaluate(node=>document.activeElement===node);
   const focusWithTab=async(item)=>{
    await item.waitFor({state:'visible'});
    for(let i=0;i<80;i++){if(await isFocused(item))return;await keyboardPage.keyboard.press('Tab')}
    assert.fail('Control was not reachable through sequential keyboard navigation');
   };
   const enter=async(item)=>{await focusWithTab(item);await keyboardPage.keyboard.press('Enter')};
   const assertFocus=async(item)=>{await item.and(keyboardPage.locator(':focus')).waitFor({state:'visible',timeout:3000});assert.equal(await isFocused(item),true)};
   await keyboardPage.goto(origin);
   await enter(button('Toggle menu'));
   await enter(keyboardPage.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Discover',exact:true}));
   await enter(button('Remember sequences'));
   await enter(button('Start practice'));
   for(const [trial,length] of [2,3,3,4,4,5,5].entries()){
    const digits=[];
    await assertFocus(heading('Digit 1 of '+length));
    await focusWithTab(button('Next digit'));
    for(let i=0;i<length;i++){
     digits.push((await keyboardPage.locator('[data-recall-digit]').innerText()).trim());
     await keyboardPage.keyboard.press('Enter');
    }
    await assertFocus(heading('Enter the sequence in the same order'));
    const entered=keyboardPage.getByRole('group',{name:'Your entered digits'});
    await keyboardPage.keyboard.press(digits[0]==='1'?'2':'1');
    await keyboardPage.keyboard.press('Backspace');
    assert.equal(await entered.innerText(),'No digits entered');
    for(const digit of digits)await keyboardPage.keyboard.press(digit);
    assert.equal(await entered.innerText(),digits.join(' · '));
    await enter(button('Submit sequence'));
    if(trial<6){
     await assertFocus(heading(trial===0?'Practice complete':'Trial complete'));
     await enter(button('Continue'));
    }
   }
   await assertFocus(heading('Observed performance'));
   await visible(keyboardPage.getByText('6 of 6 sequences reproduced exactly; 24 of 24 positions matched.',{exact:true}));
   await enter(button('Save local result'));
   await assertFocus(button('Start practice'));
   const record=await keyboardPage.evaluate(()=>JSON.parse(localStorage.getItem('neuroprofile-profiles-v01')).profiles[0].recallRecords[0]);
   assert.equal(record.trials.length,7);
   assert.equal(record.trials.every(t=>t.exact),true);
   await focusWithTab(keyboardPage.getByRole('radio',{name:/^Visual digits/}));
   await keyboardPage.keyboard.press('ArrowDown');
   assert.equal(await keyboardPage.getByRole('radio',{name:/^Spoken digits/}).isChecked(),true);
   await enter(button('Start practice'));
   await assertFocus(heading('Digit 1 of 2'));
   assert.equal(await keyboardPage.locator('[data-recall-digit]').count(),0);
   await enter(button('Play digit'));
   await assertFocus(button('I heard the digit'));
   await keyboardPage.keyboard.press('Enter');
   await assertFocus(button('Play digit'));
   await keyboardPage.evaluate(()=>{window.__recallFailSpeech=true});
   await keyboardPage.keyboard.press('Enter');
   await visible(keyboardPage.getByRole('alert').filter({hasText:'Speech delivery failed'}));
   await assertFocus(button('Discard attempt'));
   assert.equal(await button('I heard the digit').isEnabled(),false);
   await keyboardPage.keyboard.press('Enter');
   await assertFocus(button('Start practice'));
  }finally{await keys.close()}
 });
 await check('functional inquiry keeps independent answers and optional topic path',async()=>{
  await page.setViewportSize({width:1440,height:1000});
  await primary('Discover').click();await page.getByRole('button',{name:'Everyday questions',exact:true}).click();
  const region=page.getByRole('region',{name:'Functional inquiry'});
  await region.getByRole('button',{name:'Start functional inquiry'}).click();
  const before=await current();
  await region.getByRole('button',{name:'Too variable for one answer'}).click();
  await visible(region.getByText('Common questions · 2 of 22',{exact:true}));
  await region.getByRole('button',{name:'Not sure / cannot recall'}).click();
  for(let i=2;i<22;i++)await region.locator('.answer-scale button').nth(2).click();
  await visible(region.getByRole('heading',{name:'What would you like to explore?'}));
  await region.getByRole('checkbox',{name:/Enjoyment of company/}).check();
  await region.getByRole('button',{name:'Explore selected topics'}).click();
  for(let i=0;i<2;i++)await region.locator('.answer-scale button').nth(2).click();
  await visible(region.getByRole('heading',{name:'Your reported experiences'}));
  assert.deepEqual((await current()).scores,before.scores);
  assert.deepEqual((await current()).inquiryRecords,before.inquiryRecords);
  await region.getByRole('button',{name:'Save local inquiry'}).click();
  await visible(region.getByText('Functional inquiry saved locally.',{exact:true}));
  const saved=await current();assert.equal(saved.inquiryRecords.length,(before.inquiryRecords?.length||0)+1);assert.equal(saved.inquiryRecords.at(-1).responses.length,24);assert.deepEqual(saved.scores,before.scores);
  await region.getByRole('button',{name:'Explore functional model'}).click();await visible(page.getByRole('region',{name:'Functional overview'}));
 });
 await check('personal exploration preserves appraisal, intentions and condition reports independently',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'What matters to me',exact:true}).click();
  const region=page.getByRole('region',{name:'Personal exploration'});
  const before=await current();
  await region.getByLabel('Topic',{exact:true}).selectOption('starting');
  await region.getByRole('radio',{name:'Both valuable and unwanted'}).check();
  await region.getByRole('radio',{name:'Understand it better'}).check();
  await region.getByLabel('Condition comparison',{exact:true}).selectOption('starting-interest.v1');
  const firstCondition=region.getByLabel('When the activity was personally interesting',{exact:true});
  assert.equal(await firstCondition.getAttribute('aria-describedby'),'exploration-outcome exploration-opportunity');
  await visible(region.locator('#exploration-outcome').getByText('I began at the time I intended.',{exact:true}));
  await firstCondition.selectOption('often');
  await region.getByLabel('When the activity was of little personal interest',{exact:true}).selectOption('sometimes');
  await region.getByRole('button',{name:'Save personal exploration'}).click();
  await visible(region.getByText('Personal exploration saved locally.',{exact:true}));
  assert.ok(await region.getByLabel('Topic',{exact:true}).evaluate(e=>e===document.activeElement));
  const saved=await current();assert.deepEqual(saved.scores,before.scores);assert.deepEqual(saved.inquiryRecords,before.inquiryRecords);
  assert.equal(saved.explorationRecords.at(-1).appraisal,'mixed');assert.equal(saved.explorationRecords.at(-1).goal,'understand');
  await region.getByRole('button',{name:'Motivation and subsequent mental effort',exact:true}).click();
  await visible(page.getByRole('heading',{name:'Personal evaluation and reported condition contrasts'}));
  await visible(page.getByText('Both valuable and unwanted',{exact:true}));
  assert.equal(await page.locator('#functional-relation').inputValue(),'motivation-effort');
  await primary('Discover').click();await page.getByRole('button',{name:'What matters to me',exact:true}).click();
  await region.getByRole('button',{name:'Delete exploration'}).click();
  await visible(region.getByText('Personal exploration deleted.',{exact:true}));
  assert.ok(await region.getByRole('heading',{name:'Saved explorations'}).evaluate(e=>e===document.activeElement));
  assert.equal((await current()).explorationRecords.length,before.explorationRecords?.length||0);
 });
 await check('functional overview preserves source distinctions, topic and setting navigation',async()=>{
  await primary('My profile').click();
  const region=page.getByRole('region',{name:'Functional overview'});
  await visible(region.getByRole('heading',{name:'How you function'}));
  await region.getByRole('button',{name:/^Remembering instructions/}).click();
  await visible(region.getByRole('heading',{name:'Interactive recall task performance'}));
  await visible(region.getByText('Exact sequences',{exact:true}).first());
  await region.getByLabel('Setting',{exact:true}).selectOption('work');
  await visible(region.getByText('Switch to All settings to inspect unassigned task attempts.',{exact:false}));
  assert.equal(await region.getByText('Exact sequences',{exact:true}).count(),0);
  await region.getByRole('button',{name:'Questions to explore',exact:true}).click();await region.getByRole('button',{name:'Inspect evidence and alternatives'}).first().click();
  await visible(page.locator('.functional-model-page'));
  assert.equal(await page.locator('#functional-context').inputValue(),'work');
  assert.ok(await page.locator('.functional-model-page h1').evaluate(e=>e===document.activeElement));
  await page.getByRole('button',{name:'Understand',exact:false}).filter({hasText:'← Understand'}).click();
  await visible(region);
  assert.ok(await region.getByRole('heading',{name:'How you function'}).evaluate(e=>e===document.activeElement));
  assert.equal(await region.getByLabel('Setting',{exact:true}).inputValue(),'work');
  assert.equal(await region.getByRole('button',{name:/^Remembering instructions/}).getAttribute('aria-pressed'),'true');
  await region.getByLabel('Setting',{exact:true}).selectOption('all');
  await region.getByRole('button',{name:/^Attention/}).click();
  await visible(region.getByText('Too variable for one answer',{exact:true}));
  await page.setViewportSize({width:390,height:844});
  await region.getByRole('combobox',{name:'Select functional topic',exact:true}).selectOption('memory');
  await visible(region.getByRole('heading',{name:'Interactive recall task performance'}));
  const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  assert.ok(size.s<=size.w+5,JSON.stringify(size));
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('competing explanations show conceptual alternatives and preserve selected context',async()=>{
  await primary('My profile').click();const overview=page.getByRole('region',{name:'Functional overview'});
  await overview.getByRole('combobox',{name:'Setting',exact:true}).selectOption('self');
  await overview.getByRole('button',{name:'Questions to explore',exact:true}).click();await overview.getByRole('button',{name:'Inspect evidence and alternatives'}).first().click();
  const region=page.getByRole('region',{name:'Competing explanations'});
  await visible(region.getByRole('heading',{name:'Competing explanations'}));
  await visible(region.getByRole('heading',{name:'Forward temporal association'}));
  await region.getByRole('button',{name:/^Reverse temporal association/}).click();
  await visible(region.getByRole('heading',{name:'Reverse temporal association'}));
  await visible(region.getByText('Higher starting usable energy may precede a decrease in reported mental effort more frequently than lower starting energy.',{exact:true}));
  await region.getByRole('button',{name:/^Shared conditions or context dependence/}).click();
  await visible(region.getByRole('heading',{name:'Shared conditions or context dependence'}));
  await visible(region.locator('.hypothesis-shared').getByText('Fatigue',{exact:true}));
  await region.getByRole('button',{name:/^No reproducible association/}).click();
  await visible(region.getByText('No separate null test has been fitted.',{exact:false}));
  assert.equal(await page.locator('#functional-context').inputValue(),'self');
  await page.locator('#functional-relation').selectOption('sensory-fatigue');
  await visible(region.getByRole('heading',{name:'Forward temporal association'}));
  await region.getByRole('button',{name:/^Reverse temporal association/}).click();
  await visible(region.getByText('Higher starting fatigue may precede an increase in reported sensory load.',{exact:true}));
  await page.setViewportSize({width:390,height:844});
  const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  assert.ok(size.s<=size.w+5,JSON.stringify(size));
  await page.setViewportSize({width:1440,height:1000});
  const before=await current();
  async function openForwardPlan(setting){
   await primary('My profile').click();
   await overview.getByRole('button',{name:'Questions to explore',exact:true}).click();await overview.getByRole('button',{name:'Inspect evidence and alternatives'}).first().click();
   await page.locator('#functional-relation').selectOption('pressure-stress');
   await page.locator('#functional-context').selectOption(setting);
   await region.getByRole('button',{name:/^Reverse temporal association/}).click();
   await region.getByText('How to investigate further, if you want to',{exact:true}).click();
   await region.getByRole('button',{name:'Set up a plan for the forward relationship'}).click();
   const plan=page.getByRole('region',{name:'Personal observation plans'});
   await visible(plan);
   assert.equal(await plan.locator('#design-relation').inputValue(),'pressure-stress');
   assert.equal(await plan.getByLabel('Setting',{exact:true}).inputValue(),setting==='all'?'':setting);
   for(const name of ['Starting activity','Starting outcome category','Interval between check-ins'])assert.equal(await plan.getByLabel(name,{exact:true}).inputValue(),'');
   assert.equal(await plan.getByRole('checkbox').isChecked(),false);
   assert.equal(await plan.getByRole('button',{name:'Save observation plan'}).isEnabled(),false);
   assert.ok(await plan.getByRole('heading',{name:'What would you like to understand?'}).evaluate(e=>e===document.activeElement));
  }
  await openForwardPlan('work');
  await openForwardPlan('all');
  await primary('My profile').click();await primary('Over time').click();
  assert.equal(await page.locator('#design-relation').inputValue(),'effort-energy');
  assert.deepEqual((await current()).observationPlans,before.observationPlans);
 });
 await check('physiology records hunger and irritability independently and offers illustrative sleep dynamics',async()=>{
  await primary('Observe').click();await page.getByRole('button',{name:'Physical state',exact:true}).click();
  const region=page.getByRole('region',{name:'Physiological regulation'});
  await visible(region.getByRole('heading',{name:'Body, brain and experience'}));
  await region.getByLabel('Hunger',{exact:true}).selectOption('level_4');
  await region.getByLabel('Irritability',{exact:true}).selectOption('level_3');
  await region.getByLabel('Estimated time asleep during previous 24 hours (minutes)',{exact:true}).fill('420');
  await region.getByRole('button',{name:'Save physiological observation'}).click();
  await visible(region.getByText('Physiological observation saved locally.',{exact:true}));
  const saved=(await current()).physiologyRecords.at(-1);assert.equal(saved.reports.hunger,'level_4');assert.equal(saved.reports.irritability,'level_3');assert.equal(saved.timing.sleepMinutes24h,420);assert.equal(saved.glucose,null);
  await region.getByRole('button',{name:'My history',exact:true}).click();
  await visible(region.getByText('1 of 1 observations contain both ordinal reports.',{exact:true}));
  await region.getByRole('button',{name:'Learn more',exact:true}).click();
  const path=region.locator('.sleep-pressure-plot path').last(),before=await path.getAttribute('d');
  await region.getByRole('slider',{name:/Illustrative wake duration/}).fill('12');
  assert.notEqual(await path.getAttribute('d'),before);
  await primary('My profile').click();await page.getByRole('button',{name:'My observations',exact:true}).click();await visible(page.getByRole('heading',{name:'Physiological observations'}));
 });
 await check('voluntary endocrine observations preserve reported stage, date and independent symptoms',async()=>{
  await primary('Observe').click();await page.getByRole('button',{name:'Hormonal changes',exact:true}).click();
  const region=page.getByRole('region',{name:'Hormonal and lifespan context'});
  await visible(region.getByRole('heading',{name:'Hormones and changing baselines'}));
  await region.getByLabel('Observed local calendar date',{exact:true}).fill('2026-10-10');
  await region.getByLabel('Bleeding observation',{exact:true}).selectOption('onset');
  await region.getByRole('button',{name:'Save hormonal context'}).click();await visible(region.getByText('Hormonal context saved locally.',{exact:true}));
  await region.getByLabel('Observed local calendar date',{exact:true}).fill('2026-11-12');
  await region.getByLabel('Reported reproductive context',{exact:true}).selectOption('perimenopause');
  await region.getByLabel('Source of description',{exact:true}).selectOption('self_report');
  await region.getByLabel('Bleeding observation',{exact:true}).selectOption('onset');
  await region.getByLabel('Disrupted sleep on the preceding night',{exact:true}).selectOption('moderate');
  await region.getByRole('button',{name:'Save hormonal context'}).click();await visible(region.getByText('Hormonal context saved locally.',{exact:true}));
  const saved=(await current()).endocrineRecords;
  assert.equal(saved.length,2);assert.equal(saved[0].stage,null);assert.deepEqual(saved[1].stage,{id:'perimenopause',source:'self_report'});assert.equal(saved[1].symptoms.sleepDisruption,'moderate');
  await region.getByRole('button',{name:'My history',exact:true}).click();
  await region.getByText('Calendar gaps between reported onset dates',{exact:true}).click();await visible(region.getByText('2026-10-10 → 2026-11-12 · 33 days',{exact:true}));
  await primary('My profile').click();await page.getByRole('button',{name:'My observations',exact:true}).click();await visible(page.getByRole('heading',{name:'Hormonal and lifespan context'}));
 });
 await check('cognitive process view preserves explicitly linked pre-task observations and historical attempts',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Remember sequences',exact:true}).click();
  const recall=page.getByRole('region',{name:'Interactive recall pilot'});
  await recall.getByText('Optional pre-task physiological context',{exact:true}).click();
  await recall.getByRole('checkbox',{name:'Link existing observations'}).check();
  const source=(await current()).physiologyRecords.at(-1);
  await recall.getByLabel('Earlier physiological observation',{exact:true}).selectOption(source.id);
  await recall.getByRole('button',{name:'Start practice'}).click();
  for(const length of [2,3,3,4,4,5,5]){
   const digits=[];for(let i=0;i<length;i++){await visible(page.locator('[data-recall-digit]'));digits.push((await page.locator('[data-recall-digit]').innerText()).trim());await recall.getByRole('button',{name:'Next digit',exact:true}).click()}
   for(const digit of digits)await recall.getByRole('button',{name:'Enter '+digit,exact:true}).click();
   await recall.getByRole('button',{name:'Submit sequence'}).click();
   if(await recall.getByRole('button',{name:'Continue',exact:true}).isVisible())await recall.getByRole('button',{name:'Continue',exact:true}).click();
  }
  await recall.getByRole('button',{name:'Save local result'}).click();await visible(recall.getByText('Recall pilot saved locally.',{exact:true}));
  assert.equal((await current()).recallRecords.at(-1).preTaskLink.physiologyId,source.id);
  await recall.getByRole('button',{name:'Learn about thinking activities'}).click();
  const region=page.getByRole('region',{name:'Your thinking activities'});await visible(region.getByRole('heading',{name:'Repeated performance'}));
  await visible(region.getByText('No explicit pre-task link. No physiological condition inferred.',{exact:true}).first());
  await visible(region.getByText(/Linked physiological report/).first());
  await region.getByRole('button',{name:/^Long-term memory/}).click();await visible(region.getByRole('button',{name:'Open learning and memory tasks'}));await visible(region.getByText('No saved attempts for this phase.',{exact:true}));
 });
 await check('task retention is independently opted in, discarded context is not reused and marker deletion is separate',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Remember sequences',exact:true}).click();
  const recall=page.getByRole('region',{name:'Interactive recall pilot'});
  await page.setViewportSize({width:390,height:844});
  const marker=recall.getByRole('checkbox',{name:'Keep a local start marker',exact:true});
  assert.equal(await marker.isChecked(),false);
  assert.equal(await marker.getAttribute('aria-describedby'),'recall-start-retention-info');
  const before=await current();
  await recall.getByText('Optional pre-task physiological context',{exact:true}).click();
  await recall.getByRole('checkbox',{name:'Link existing observations'}).check();
  await recall.getByLabel('Earlier physiological observation',{exact:true}).selectOption(before.physiologyRecords.at(-1).id);
  await recall.getByRole('button',{name:'Start practice'}).press('Enter');
  await recall.getByRole('button',{name:'Discard attempt'}).press('Enter');
  assert.deepEqual(await current(),before);
  await recall.getByText('Optional pre-task physiological context',{exact:true}).click();
  assert.equal(await recall.getByRole('checkbox',{name:'Link existing observations'}).isChecked(),false);
  assert.equal(await marker.isChecked(),false);
  await marker.focus();await page.keyboard.press('Space');assert.equal(await marker.isChecked(),true);
  await recall.getByRole('button',{name:'Start practice'}).press('Enter');
  await recall.getByRole('button',{name:'Discard attempt'}).press('Enter');
  const retained=await current();
  assert.equal(retained.anchorExposureStarts.length,(before.anchorExposureStarts??[]).length+1);
  assert.deepEqual(retained.recallRecords,before.recallRecords);
  assert.equal(await marker.isChecked(),false);
  await page.getByRole('button',{name:'Privacy & portable profile',exact:true}).click();
  await page.getByRole('button',{name:'Measurement programmes',exact:true}).click();
  const navigation=page.getByRole('combobox',{name:'Measurement programme views'});
  await navigation.selectOption('details');
  const clear=page.getByRole('button',{name:'Clear retained start markers',exact:true});
  await visible(clear);
  dismissNextDialog=true;await clear.press('Enter');assert.deepEqual(await current(),retained);
  await clear.press('Enter');
  assert.equal((await current()).anchorExposureStarts.length,0);
  assert.deepEqual((await current()).recallRecords,before.recallRecords);
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('response speed task records explicit timing and accuracy separately from recall',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Response speed',exact:true}).click();
  const region=page.getByRole('region',{name:'Response speed tasks'});
  await region.getByRole('button',{name:'Start response practice'}).click();
  for(let i=0;i<14;i++){
   await visible(region.locator('[data-response-phase="stimulus"]'));
   await page.waitForTimeout(140);await page.keyboard.press('Space');
   if(i<13)await region.getByRole('button',{name:'Continue',exact:true}).click();
  }
  await visible(region.getByRole('heading',{name:'Observed response performance'}));
  await region.getByRole('button',{name:'Save response result'}).click();await visible(region.getByText('Response task saved locally.',{exact:true}));
  const r=(await current()).responseRecords.at(-1);assert.equal(r.trials.length,14);assert.equal(r.trials.filter(t=>!t.practice&&t.outcome==='correct').length,12);
  await region.getByRole('button',{name:'Learn about thinking activities'}).click();
  const c=page.getByRole('region',{name:'Your thinking activities'});await c.getByRole('button',{name:/^Processing speed/}).click();await visible(c.getByRole('heading',{name:'Repeated response performance'}));await visible(c.getByText('12/12 correct',{exact:false}));
 });
 await check('pattern task separates identification, instructed application and uncertainty',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Recognize patterns',exact:true}).click();
  const region=page.getByRole('region',{name:'Pattern recognition task'});
  await region.getByRole('button',{name:'Start pattern task'}).click();
  for(let block=0;block<2;block++){
   await visible(region.getByRole('heading',{name:'Which rule fits the examples?'}));
   await region.getByRole('radio',{name:'Not sure',exact:true}).check();
   await region.getByRole('button',{name:'Submit answer'}).click();
   await visible(region.getByRole('heading',{name:/^The rule is:/}));
   await region.getByRole('button',{name:'Start application'}).click();
   for(let i=0;i<6;i++){
    await visible(region.getByRole('heading',{name:'Does this pair match?'}));
    await region.getByRole('radio',{name:'Matches the rule',exact:true}).check();
    await region.getByRole('button',{name:'Submit answer'}).click();
   }
   if(block===0)await region.getByRole('button',{name:'Start next block'}).click();
  }
  await visible(region.getByText('Rule identification: 0/2 correct · 2 unsure',{exact:true}));
  await visible(region.getByText('Instructed application: 6/12 correct · 0 unsure',{exact:true}));
  await region.getByRole('button',{name:'Save pattern result'}).click();await visible(region.getByText('Pattern task saved locally.',{exact:true}));
  const r=(await current()).patternRecords.at(-1);assert.equal(r.blocks.length,2);assert.ok(r.blocks.every(b=>b.application.length===6&&b.identification.response==='uncertain'));
  await region.getByRole('button',{name:'Learn about thinking activities'}).click();
  const c=page.getByRole('region',{name:'Your thinking activities'});await c.getByRole('button',{name:/^Pattern recognition/}).click();await visible(c.getByRole('heading',{name:'Repeated pattern performance'}));
  await visible(c.getByText('Rule identification: 0/2 correct · 2 unsure',{exact:true}));
 });
 await check('Pattern Rule Lab separates three untimed stages without saving',async()=>{
  const before=await current();
  await primary('Discover').click();await page.getByRole('button',{name:'Recognize patterns',exact:true}).click();
  const open=page.getByRole('button',{name:'Open Pattern Rule Lab',exact:true});
  await open.press('Enter');
  const lab=page.getByRole('region',{name:'Pattern Rule Lab',exact:true});
  await visible(lab.getByRole('heading',{name:'One rule, three ways to try it'}));
  await lab.getByRole('button',{name:'Start a round'}).press('Enter');
  await visible(lab.getByRole('heading',{name:'Find the rule'}));
  await primary('Today').click();await visible(lab);
  const old=page.viewportSize();
  try{
   await page.setViewportSize({width:390,height:844});
   const submit=lab.getByRole('button',{name:'Submit answer'});
   assert.ok(await submit.isDisabled());
   await lab.getByRole('radio',{name:'Not sure',exact:true}).check();
   await submit.press('Enter');
   assert.equal(await lab.getByRole('heading',{name:'Round results'}).count(),0);
   await lab.getByRole('button',{name:'Continue to new cards'}).click();
   for(let i=0;i<4;i++){
    await visible(lab.getByRole('heading',{name:'Use the rule',exact:true}));
    await lab.getByRole('radio',{name:'Not sure',exact:true}).check();
    await submit.click();
   }
   await lab.getByRole('button',{name:'Continue to routes'}).click();
   for(let i=0;i<4;i++){
    await visible(lab.getByRole('heading',{name:'Recognize the relation again',exact:true}));
    await visible(lab.getByRole('group',{name:/^Route A:.*route B:/i}));
    await lab.getByRole('radio',{name:'Not sure',exact:true}).check();
    await submit.click();
   }
   await visible(lab.getByRole('heading',{name:'Round results',exact:true}));
   await visible(lab.getByText('0 of 1 correct · 1 not sure',{exact:true}));
   assert.equal(await lab.getByText('0 of 4 correct · 4 not sure',{exact:true}).count(),2);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
   await lab.getByRole('button',{name:'Try a fresh round'}).click();
   await visible(lab.getByRole('heading',{name:'Find the rule',exact:true}));
   await lab.getByRole('button',{name:'Discard round'}).click();
   await lab.getByRole('button',{name:'Back to pattern activities'}).click();
   await page.waitForFunction(()=>document.activeElement?.textContent?.trim()==='Open Pattern Rule Lab');
  } finally {await page.setViewportSize(old)}
  assert.deepEqual(await current(),before);
 });
 await check('learning acquisition and portable export are independently available',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Learning and memory',exact:true}).click();
  const region=page.getByRole('region',{name:'Associative learning and delayed retrieval'});
  await region.getByRole('button',{name:'Start acquisition'}).click();
  for(let round=0;round<3;round++){
   await region.getByRole('button',{name:'Begin recall'}).click();
   for(let i=0;i<6;i++){
    await region.getByRole('button',{name:'Not sure',exact:true}).click();
    await region.getByRole('button',{name:'Continue',exact:true}).click();
   }
  }
  await visible(region.getByRole('heading',{name:'Acquisition complete'}));
  await region.getByRole('button',{name:'Save acquisition'}).click();
  await visible(region.getByText('Waiting for delay',{exact:true}));
  const saved=await current();assert.equal(saved.learningRecords.at(-1).rounds.length,3);assert.equal(saved.learningRecords.at(-1).delayed,null);
  await page.getByRole('button',{name:'Privacy & portable profile',exact:true}).click();
  const portable=page.getByRole('region',{name:'Take your model with you'});
  await visible(portable);
  await portable.getByRole('radio',{name:'Both',exact:true}).check();
  await portable.getByText('Inspect the complete export before sharing',{exact:true}).click();
  const preview=JSON.parse(await portable.locator('pre').innerText());
  assert.equal(preview.format,'neuroprofiler.portable-person-model');assert.equal(preview.privacy.anonymityGuaranteed,false);
  assert.ok(preview.cognitiveProcesses.find(x=>x.id==='learning').groups.length>0);
  assert.ok(!JSON.stringify(preview).includes(saved.id));assert.ok(!JSON.stringify(preview).includes(saved.learningRecords.at(-1).id));
  const portableButton=portable.getByRole('button',{name:'Download selected configuration'});
  const portableConsent=portable.getByRole('checkbox',{name:'I choose to download this selected configuration.'});
  assert.equal(await portableButton.isEnabled(),false);
  assert.equal(await portableConsent.isChecked(),false);
  await portableConsent.focus();await page.keyboard.press('Space');assert.equal(await portableButton.isEnabled(),true);
  await portable.getByRole('radio',{name:'Cognitive task summaries'}).check();
  assert.equal(await portableConsent.isChecked(),false);
  await portable.getByRole('radio',{name:'Both',exact:true}).check();
  await portableConsent.check();
  const downloading=page.waitForEvent('download');await portableButton.click();const download=await downloading;
  assert.equal(download.suggestedFilename(),'neuroprofiler-portable-person-model.json');assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),preview);
  assert.equal(await portableConsent.isChecked(),false);
  const raw=page.getByRole('button',{name:'Export private observation records',exact:true});
  let rawDownloads=0;const observed=()=>rawDownloads++;page.on('download',observed);
  dismissNextDialog=true;await raw.press('Enter');await page.waitForTimeout(100);assert.equal(rawDownloads,0);
  const rawPending=page.waitForEvent('download');await raw.press('Enter');const rawFile=await rawPending;
  assert.equal(rawFile.suggestedFilename(),'neuroprofiler-private-research-records.json');
  const rawContents=JSON.parse(await readFile(await rawFile.path(),'utf8'));
  assert.equal(rawContents.profileId,saved.id);assert.equal(rawContents.learningRecords.at(-1).id,saved.learningRecords.at(-1).id);
  page.off('download',observed);
  assert.deepEqual(await current(),saved);
  dismissNextDialog=true;await page.getByRole('button',{name:'Erase all local profiles',exact:true}).press('Enter');assert.deepEqual(await current(),saved);
  await page.setViewportSize({width:390,height:844});const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(size.s<=size.w+5,JSON.stringify(size));
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('longitudinal programme preview and local persistence',async()=>{
  await primary('Over time').click();await page.getByRole('button',{name:'Measurement programmes',exact:true}).click();
  const region=page.getByRole('region',{name:'Longitudinal measurement programmes'});
  await visible(region.getByRole('heading',{name:'Repeated activities'}));
  await region.getByRole('button',{name:'Preview schedule'}).click();await visible(region.getByRole('heading',{name:'96 planned occurrences'}));
  await region.getByRole('checkbox',{name:/Save this schedule/}).check();
  await region.getByRole('button',{name:'Create programme'}).click();await visible(region.getByText('Programme saved locally.',{exact:true}));
  const p=(await current()).longitudinalProgrammes.at(-1);assert.equal(p.occurrences.length,96);assert.equal(p.status,'active');
  await region.getByText('Manage this programme',{exact:true}).click();
  await region.getByRole('button',{name:'Pause',exact:true}).click();assert.equal((await current()).longitudinalProgrammes.at(-1).status,'paused');
  await region.getByRole('button',{name:'Resume',exact:true}).click();assert.equal((await current()).longitudinalProgrammes.at(-1).status,'active');
  await region.getByRole('button',{name:'My results',exact:true}).click();await visible(region.getByRole('heading',{name:'Observed performance over time'}));
  await region.getByRole('button',{name:'Measurement details',exact:true}).click();await visible(region.getByRole('heading',{name:'Known practice exposure'}));
  assert.equal(await region.getByRole('button',{name:'Preview schedule'}).isVisible(),false);
  await region.getByRole('button',{name:'My schedule',exact:true}).click();await visible(region.getByLabel('Programme',{exact:true}));
  await page.setViewportSize({width:390,height:844});const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(size.s<=size.w+5,JSON.stringify(size));
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('unfinished activities block global navigation and retain original task',async()=>{
  await primary('Discover').click();await page.getByRole('button',{name:'Remember sequences',exact:true}).click();
  const recall=page.getByRole('region',{name:'Interactive recall pilot'});
  const before=await current();
  await recall.getByRole('button',{name:'Start practice',exact:true}).click();
  await visible(recall.locator('[data-recall-digit]'));
  const digit=await recall.locator('[data-recall-digit]').innerText();
  await primary('Today').click();
  await visible(page.getByText('Finish or discard your current activity before leaving.',{exact:false}));
  assert.equal(await recall.locator('[data-recall-digit]').innerText(),digit);
  assert.equal((await current()).recallRecords.length,before.recallRecords.length);
  await page.locator('.profile-trigger').click();
  await page.getByRole('button',{name:/Add profile/}).click();
  assert.equal(await page.getByRole('dialog',{name:'Add profile'}).count(),0);
  await page.locator('.profile-trigger').click();
  await recall.getByRole('button',{name:'Discard attempt'}).click();
  await primary('Today').click();await visible(page.locator('.personal-dashboard'));
  assert.equal((await current()).recallRecords.length,before.recallRecords.length);
  await page.getByRole('button',{name:'Check in: record a moment',exact:true}).click();
  const form=page.locator('.quick-capture');
  await form.locator('fieldset select').first().selectOption('level_3');
  await primary('Discover').click();
  await visible(form);await visible(page.getByText('Save or cancel your unfinished check-in before leaving.',{exact:true}));
  await form.getByRole('button',{name:'Cancel',exact:true}).click();
  await primary('Discover').click();await visible(page.getByRole('region',{name:'Discover activities'}));
 });
 await check('guided exact anchor returns to selected occurrence without automatic attachment',async()=>{
  const now=new Date(),date=now.toISOString().slice(0,10),time=now.toISOString().slice(11,16),weekday=now.getUTCDay()||7;
  const p=createProgramme({id:'synthetic-guided-browser',createdAt:new Date(now.getTime()-86400000).toISOString(),request:{startDate:date,weeks:4,zone:'UTC',weekdays:[weekday],localTimes:[time],windowMinutes:30,protocolIds:['digit-recall.visual.reverse.self-paced.v1']}});
  await page.evaluate(programme=>{const key='neuroprofile-profiles-v01',d=JSON.parse(localStorage.getItem(key));d.profiles.find(p=>p.id===d.activeProfileId).longitudinalProgrammes.push(programme);localStorage.setItem(key,JSON.stringify(d))},p);
  await page.reload();await visible(page.locator('.personal-dashboard'));
  await primary('Over time').click();await page.getByRole('button',{name:'Measurement programmes',exact:true}).click();
  const region=page.getByRole('region',{name:'Longitudinal measurement programmes'});
  assert.ok((await current()).longitudinalProgrammes.some(programme=>programme.id===p.id),'Synthetic guided programme persisted across reload');
  await region.getByLabel('Programme',{exact:true}).selectOption(p.id);
  await region.getByLabel('Planned occurrence',{exact:true}).selectOption(p.occurrences[0].id);
  await region.getByLabel('Show occurrences',{exact:true}).selectOption('future');
  assert.equal(await region.getByLabel('Planned occurrence',{exact:true}).inputValue(),p.occurrences[0].id);
  await region.getByRole('button',{name:'Start Visual reverse recall',exact:true}).click();
  const recall=page.getByRole('region',{name:'Interactive recall pilot'});
  await visible(recall.getByRole('button',{name:'Return to selected occurrence'}));
  assert.equal(await recall.locator('input[name=recall-variant]:checked').inputValue(),'digit-recall.visual.reverse.self-paced.v1');
  const before=(await current()).recallRecords.length;
  await recall.getByRole('button',{name:'Start practice',exact:true}).click();
  // Discard and return without saving.
  const discard=recall.getByRole('button',{name:/discard/i}).first();
  await discard.click();
  await recall.getByRole('button',{name:'Return to selected occurrence'}).click();
  await visible(region);assert.equal(await region.getByLabel('Programme',{exact:true}).inputValue(),p.id);
  assert.equal(await region.getByLabel('Planned occurrence',{exact:true}).inputValue(),p.occurrences[0].id);
  assert.equal((await current()).recallRecords.length,before);
  assert.equal((await current()).longitudinalProgrammes.find(x=>x.id===p.id).occurrences[0].links.length,0);
  await region.getByRole('button',{name:'Start Visual reverse recall',exact:true}).click();
  await recall.getByRole('button',{name:'Start practice',exact:true}).click();
  for(const length of [2,3,3,4,4,5,5]){
   const digits=[];
   for(let i=0;i<length;i++){await visible(page.locator('[data-recall-digit]'));digits.push((await page.locator('[data-recall-digit]').innerText()).trim());await recall.getByRole('button',{name:'Next digit',exact:true}).click()}
   for(const digit of digits.reverse())await recall.getByRole('button',{name:'Enter '+digit,exact:true}).click();
   await recall.getByRole('button',{name:'Submit sequence'}).click();
   if(await recall.getByRole('button',{name:'Continue',exact:true}).isVisible())await recall.getByRole('button',{name:'Continue',exact:true}).click();
  }
  await recall.getByRole('button',{name:'Save local result'}).click();
  await visible(region.getByText('Result saved. Confirm attachment to the selected occurrence.',{exact:true}));
  const saved=(await current()).recallRecords.at(-1);
  assert.equal((await current()).recallRecords.length,before+1);
  assert.equal(saved.variantId,'digit-recall.visual.reverse.self-paced.v1');
  assert.equal(await region.getByLabel('Saved result',{exact:true}).inputValue(),'recall:'+saved.id);
  assert.equal((await current()).longitudinalProgrammes.find(x=>x.id===p.id).occurrences[0].links.length,0);
  await region.getByRole('button',{name:'Attach selected result',exact:true}).click();
  assert.equal((await current()).longitudinalProgrammes.find(x=>x.id===p.id).occurrences[0].links[0].record.recordId,saved.id);
  await page.setViewportSize({width:390,height:844});const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(size.s<=size.w+5,JSON.stringify(size));
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('compact mobile profile navigation and settings put actions above the fold',async()=>{
  await primary('My profile').click();
  await page.setViewportSize({width:390,height:844});
  const nav=page.getByRole('navigation',{name:'Profile views'});
  await visible(nav.getByRole('combobox',{name:'Profile views'}));
  await nav.getByRole('combobox',{name:'Profile views'}).selectOption('worlds');
  await visible(page.getByRole('heading',{name:'Everyday settings',exact:true}));
  const route=await nav.boundingBox(),heading=await page.getByRole('heading',{name:'Everyday settings',exact:true}).boundingBox();
  const next=await page.getByRole('region',{name:'Suggested next step'}).getByRole('button').first().boundingBox();
  assert.ok(route.height<=72,JSON.stringify(route));assert.ok(heading.height<=80,JSON.stringify(heading));assert.ok(next.y+next.height<=844,JSON.stringify(next));
  const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(size.s<=size.w+5,JSON.stringify(size));
  await nav.getByRole('combobox',{name:'Profile views'}).selectOption('functional-overview');await visible(page.getByRole('region',{name:'Functional overview'}));
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('mobile navigation and accessible settings at narrow viewport',async()=>{
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Toggle menu'}).click();await primary('Today').click();await visible(page.locator('.personal-dashboard'));
  await page.getByRole('button',{name:'Interaction and accessibility settings'}).click();await visible(page.getByRole('dialog'));await page.keyboard.press('Escape');
  const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(dimensions.scroll<=dimensions.width+5,JSON.stringify(dimensions));
 });
 await check('visual-system tokens and reduced motion are respected',async()=>{
  await page.setViewportSize({width:1280,height:900});
  const shell=page.locator('.app-shell');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.getByRole('button',{name:'Open evidence dashboard',exact:true}).click();
  const motion=await page.locator('.personal-dashboard-grid .dashboard-widget').first().evaluate(e=>({animation:getComputedStyle(e).animationName,transition:getComputedStyle(e).transitionDuration}));
  assert.equal(motion.animation,'none');assert.equal(motion.transition,'0s');
  assert.equal(await shell.evaluate(e=>getComputedStyle(e).getPropertyValue('--radius-card').trim()),'18px');
 });
 await check('Magnet Workshop works with keyboard and tap, and never saves game results',async()=>{
  await page.setViewportSize({width:1440,height:1000});
  // The earlier accessibility exercise intentionally left app-level reduced motion on.
  await page.getByRole('button',{name:'Interaction and accessibility settings'}).click();
  const preferences=page.getByRole('dialog',{name:'Interaction and accessibility settings'});
  await preferences.getByLabel('Motion').selectOption('system');
  await preferences.getByRole('button',{name:'Save preferences'}).click();
  await preferences.waitFor({state:'detached'});
  await visible(page.locator('.app-shell[data-motion=system]'));
  await primary('Discover').click();
  await page.getByRole('button',{name:'Magnet Workshop',exact:true}).click();
  const game=page.getByRole('region',{name:'Magnet Workshop'}),board=game.getByRole('group',{name:'Puzzle board'});
  await visible(game.getByRole('heading',{name:'The loading bay',exact:true}));
  assert.equal(await game.evaluate(el=>el.parentElement.matches(':modal')),true);
  const before=await data();
  await board.getByRole('button',{name:/Row 3, column 2, Rover/}).press('ArrowRight');
  await visible(game.getByText('Level complete. 1 push.',{exact:true}));
  await visible(game.getByText('This board: no restarts · no undos',{exact:true}));
  await visible(game.getByText('Final attempt: 1 move · 1 push',{exact:true}));
  await game.getByRole('button',{name:'Undo',exact:true}).click();
  await visible(board.getByRole('button',{name:/Row 3, column 2, Rover/}));
  await board.getByRole('button',{name:/Row 3, column 2, Rover/}).press('ArrowLeft');
  await visible(game.getByText('That way is blocked.',{exact:true}));
  await board.getByRole('button',{name:/Row 3, column 2, Rover/}).press('ArrowRight');
  await visible(game.getByText('This board: no restarts · 1 undo',{exact:true}));
  await game.getByRole('button',{name:'Next level',exact:true}).click();
  await visible(game.getByRole('heading',{name:'Around the corner',exact:true}));
  const direction=label=>game.getByRole('button',{name:'Move '+label,exact:true});
  await direction('up').click();
  await game.getByRole('button',{name:'Undo',exact:true}).click();
  // Explicit restart counts even when undo has already returned the board to its start.
  await game.getByRole('button',{name:'Restart',exact:true}).click();
  await direction('up').click();
  await game.getByRole('button',{name:'Restart',exact:true}).click();
  await visible(game.getByText('0 moves · 0 pushes',{exact:true}));
  for(const label of ['up','right','down','left','down','right','right'])await direction(label).click();
  await visible(game.getByText('Final attempt: 7 moves · 3 pushes',{exact:true}));
  const sessionTotal=game.getByText('This board: 2 restarts · 1 undo',{exact:true});
  await visible(sessionTotal);
  await game.getByRole('button',{name:'How to play',exact:true}).click();
  await page.keyboard.press('Escape');
  await visible(sessionTotal);
  assert.equal(await game.evaluate(el=>el.parentElement.matches(':modal')),true);
  // A solved result still fits on the smallest tested portrait display.
  for(const [width,height] of [[320,568],[844,390]]){
   await page.setViewportSize({width,height});
   for(const action of [sessionTotal,game.getByRole('button',{name:'Next level',exact:true})]){
    const rect=await action.boundingBox();
    assert.ok(rect&&rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1,JSON.stringify({width,height,rect}));
   }
  }
  await page.setViewportSize({width:1440,height:1000});
  await game.getByRole('combobox',{name:'Level'}).selectOption('one-cell-field');
  await visible(game.getByRole('heading',{name:'First pulse',exact:true}));
  await visible(game.locator('.field-layer'));
  assert.ok(await game.locator('.field-layer line').count()>0);
  await game.getByRole('button',{name:'Fields',exact:true}).click();
  assert.equal(await game.locator('.field-layer').count(),0);
  await game.getByRole('button',{name:'Fields',exact:true}).click();
  await game.getByRole('button',{name:'How to play',exact:true}).click();
  await visible(game.getByRole('dialog',{name:'How to play'}));
  await game.getByRole('button',{name:'Return to board',exact:true}).click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{
   const animate=Element.prototype.animate;
   window.__magnetAnimations=0;
   Element.prototype.animate=function(...args){
    if(this.matches('[data-token]'))window.__magnetAnimations++;
    return animate.apply(this,args);
   };
   window.__restoreMagnetAnimate=()=>{Element.prototype.animate=animate};
  });
  await page.setViewportSize({width:390,height:844});
  await board.getByRole('button',{name:/Row 2, column 3, Plastic block/}).click();
  await visible(game.getByText('Level complete. 1 push.',{exact:true}));
  assert.ok(await page.evaluate(()=>window.__magnetAnimations>0),'A pushed or attracted piece should move visually');
  await visible(game.getByText('This board: no restarts · no undos',{exact:true}));
  await game.getByRole('combobox',{name:'Level'}).selectOption('the-switchyard');
  await visible(game.getByRole('heading',{name:'The switchyard',exact:true}));
  for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768],[1440,1000]]){
   await page.setViewportSize({width,height});
   for(const loc of [board,game.getByRole('button',{name:'Move down',exact:true}),game.getByRole('button',{name:'Restart',exact:true})]){
    const rect=await loc.boundingBox(); assert.ok(rect&&rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1,JSON.stringify({width,height,rect}));
   }
   const dims=await game.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,height:el.clientHeight,scrollY:el.scrollHeight}));
   assert.ok(dims.scroll<=dims.width+1&&dims.scrollY<=dims.height+1,JSON.stringify(dims));
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const animations=await page.evaluate(()=>window.__magnetAnimations);
  await game.getByRole('button',{name:'Move down',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.__magnetAnimations),animations);
  await page.evaluate(()=>window.__restoreMagnetAnimate());
  await visible(game.getByText('1 move · 0 pushes',{exact:true}));
  await game.getByRole('button',{name:'Back to Discover',exact:true}).click();
  await visible(page.getByRole('region',{name:'Discover activities'}));
  assert.deepEqual(await data(),before);
 });
 await check('private exports refuse stale two-tab scope after switch, reset or removed storage; no write fence is rebound',async()=>{
  for(const change of ['switch','reset','remove']){
   const isolated=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
   try{
    const stale=await isolated.newPage(),other=await isolated.newPage();
    const localErrors=[];for(const tab of [stale,other]){tab.setDefaultTimeout(10000);tab.on('pageerror',e=>localErrors.push(e.message));tab.on('dialog',d=>d.accept())}
    // Reset case deliberately loses delivery of the UI storage notification; the export itself must still fail closed.
    if(change==='reset')await stale.addInitScript(()=>window.addEventListener('storage',e=>e.stopImmediatePropagation(),{capture:true}));
    const bytes=tab=>tab.evaluate(()=>localStorage.getItem('neuroprofile-profiles-v01'));
    const method=tab=>tab.getByRole('button',{name:'Privacy & portable profile',exact:true}).click();
    const openProfile=async(tab,name)=>{await tab.locator('.profile-trigger').click();await tab.locator('.profile-menu button').filter({hasText:name}).click()};
    await stale.goto(origin);await visible(stale.locator('.personal-dashboard'));
    await stale.getByRole('button',{name:'Explore first',exact:true}).click();
    const first=JSON.parse(await bytes(stale));const firstProfile=first.profiles.find(p=>p.id===first.activeProfileId);
    await stale.getByRole('button',{name:'Check in: record a moment',exact:true}).click();
    await stale.locator('.quick-capture fieldset select').first().selectOption('level_3');
    await stale.locator('.quick-capture input[type=checkbox]').check();
    await stale.getByRole('button',{name:'Save moment',exact:true}).click();
    await visible(stale.getByText('Moment saved locally.',{exact:true}));
    if(change==='switch'){
     await stale.locator('.profile-trigger').click();await stale.getByRole('button',{name:'Add profile'}).click();
     const dialog=stale.getByRole('dialog',{name:'Add profile'});await dialog.getByLabel('Profile name').fill('Synthetic alternate');await dialog.getByRole('button',{name:'Create profile'}).click();
     await openProfile(stale,firstProfile.name);
    }
    await other.goto(origin);await visible(other.locator('.personal-dashboard'));
    await method(stale);
    const portable=stale.getByRole('region',{name:'Take your model with you'}),raw=stale.getByRole('button',{name:'Export private observation records',exact:true}),summary=stale.getByRole('button',{name:'Download private summary',exact:true});
    const consent=portable.getByRole('checkbox',{name:'I choose to download this selected configuration.'}),download=portable.getByRole('button',{name:'Download selected configuration'});
    const original=await bytes(stale);
    if(change==='switch'){
     const rawEvent=stale.waitForEvent('download');await raw.click();const rawFile=await rawEvent;
     const rawJson=JSON.parse(await readFile(await rawFile.path(),'utf8'));assert.equal(rawJson.profileId,firstProfile.id);assert.equal(rawJson.dynamicMoments.length,1);
     const summaryEvent=stale.waitForEvent('download');await summary.click();await summaryEvent;
     await consent.check();const portableEvent=stale.waitForEvent('download');await download.click();await portableEvent;
     assert.equal(await bytes(stale),original,'normal exports do not write');
    }
    await portable.getByText('Inspect the complete export before sharing',{exact:true}).click();await visible(portable.locator('pre'));await consent.check();assert.equal(await download.isEnabled(),true);
    let staleDownloads=0;stale.on('download',()=>staleDownloads++);
    if(change==='switch')await openProfile(other,'Synthetic alternate');
    else if(change==='reset'){await method(other);await other.getByRole('button',{name:'Erase all local profiles',exact:true}).click();}
    else await other.evaluate(()=>localStorage.removeItem('neuroprofile-profiles-v01'));
    const currentBytes=await bytes(other);assert.notEqual(currentBytes,original);
    if(change==='reset'){assert.equal(await consent.isChecked(),true);await download.click();}
    await visible(portable.getByRole('alert').filter({hasText:'Reload this page before exporting'}));
    assert.equal(await portable.locator('pre').count(),0);
    assert.equal(await consent.count(),0);
    await visible(portable.getByRole('button',{name:'Download unavailable'}));
    assert.equal(await portable.getByRole('button',{name:'Download unavailable'}).isEnabled(),false);
    await raw.click();await visible(stale.locator('main > [role=alert]').filter({hasText:'Reload this page before exporting'}));
    await summary.click();await visible(stale.locator('main > [role=alert]').filter({hasText:'Reload this page before exporting'}));
    await stale.waitForTimeout(100);assert.equal(staleDownloads,0);
    assert.equal(await bytes(stale),currentBytes);
    await stale.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Today',exact:true}).click();
    await stale.getByRole('button',{name:'Check in: record a moment',exact:true}).click();
    await stale.locator('.quick-capture fieldset select').first().selectOption('level_3');
    await stale.locator('.quick-capture input[type=checkbox]').check();
    await stale.getByRole('button',{name:'Save moment',exact:true}).click();
    await visible(stale.locator('.quick-capture [role=alert]').filter({hasText:'another tab'}));
    assert.equal(await bytes(stale),currentBytes,'refused export did not enable a stale write');
    if(change!=='remove'){
     await stale.reload();await visible(stale.locator('.personal-dashboard'));await method(stale);
     const freshEvent=stale.waitForEvent('download');await stale.getByRole('button',{name:'Export private observation records',exact:true}).click();const freshFile=await freshEvent;
     const fresh=JSON.parse(await readFile(await freshFile.path(),'utf8'));
     assert.equal(fresh.profileId,JSON.parse(currentBytes).activeProfileId);assert.equal(fresh.dynamicMoments.length,0);
    }
    assert.deepEqual(localErrors,[]);
   }finally{await isolated.close()}
  }
 });
 assert.deepEqual(errors,[],'Uncaught browser errors');console.log('All browser scenarios passed');
}finally{await browser?.close();server.kill()}
