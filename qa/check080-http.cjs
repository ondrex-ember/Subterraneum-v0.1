const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const bin=(await import('@sparticuz/chromium')).default;
 const browser=await chromium.launch({executablePath:await bin.executablePath(),headless:true,args:[...bin.args,'--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[],failed=[];
 page.on('pageerror',e=>{errors.push(String(e));console.log('PAGE ERROR',e)});
 page.on('console',m=>{if(/warning|error/.test(m.type())){console.log(m.type(),m.text().slice(0,200));if(/THREE.*(?:shader|error)|WebGLProgram|GL_INVALID|art unavailable|authored props unavailable/i.test(m.text()))errors.push(m.text());}});
 await page.route(/^https?:\/\/(?!127\.0\.0\.1:8780\/).*/,r=>r.abort());
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('127.0.0.1:8780'))failed.push(r.url())});
 await page.goto('http://127.0.0.1:8780/?audioDebug=1',{waitUntil:'networkidle'});
 for(const [width,height] of [[1440,900],[390,844],[360,640],[844,390]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(200);
  for(const name of [/Navštívit Foculus/,/Vstoupit do podzemí/]){
   const b=await page.getByRole('button',{name}).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,'title fits '+width+'x'+height);
  }
 }
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:/Navštívit Foculus/}).click();
 await page.waitForSelector('[data-testid=dungeon-viewport][data-art-status=ready]',{timeout:40000});
 const loc=()=>page.locator('.ap03-location').innerText();
 const key=async(k,ms=380)=>{await page.keyboard.press(k);await page.waitForTimeout(ms)};
 const seq=async(keys)=>{for(const k of keys.split(' '))await key(k)};
 const shot=async(name)=>{await page.waitForTimeout(600);console.log(name,await loc());await page.screenshot({path:'qa/ap080-'+name+'.png'});};
 const panel=page.getByTestId('facility-panel');
 const close=()=>page.getByRole('button',{name:'Zavřít',exact:true}).click();
 await shot('foculus');
 await page.waitForFunction(()=>window.__subterraneumAudioDiagnostics()?.samples?.loaded===36,undefined,{timeout:20000});
 console.log('audio',JSON.stringify(await page.evaluate(()=>window.__subterraneumAudioDiagnostics())));
 await seq('w w w');await shot('hearth');await key('f');await panel.waitFor();await shot('hearth-panel');
 await panel.getByRole('button',{name:/Kulatina/}).click();await panel.getByRole('button',{name:'Vymést popelník'}).click();assert.match(await panel.innerText(),/Popel: 4/);
 await close();
 await seq('s e w w w w w w q');await seq('s s');await shot('coquina');await seq('w w');
 await key('w');await key('f');await panel.waitFor();assert.match(await panel.innerText(),/Ovesná kaše/);
 await panel.getByRole('button',{name:'Připravit'}).click();
 await panel.getByRole('button',{name:'Počkat 1 h'}).click();
 await panel.getByRole('button',{name:'Odebrat'}).click();assert.match(await panel.innerText(),/hotovo 1/);
 await shot('kitchen-panel');await close();
 await page.setViewportSize({width:390,height:844});await shot('mobile');
 await key('f');await panel.waitFor();await shot('mobile-panel');await close();await page.setViewportSize({width:1440,height:900});
 await seq('s q w w w w w w q w w');await shot('exit');await key('f');await shot('garden');assert.match(await loc(),/Křoviny/);await key('f');await shot('reentry');assert.match(await loc(),/Foculus/);
 console.log('errors',errors,'failed',failed);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
