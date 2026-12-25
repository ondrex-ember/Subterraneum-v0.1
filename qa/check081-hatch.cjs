const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const bin=(await import('@sparticuz/chromium')).default;
 const browser=await chromium.launch({executablePath:await bin.executablePath(),headless:true,args:[...bin.args,'--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[],failed=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(/THREE.*(?:shader|error)|WebGLProgram|GL_INVALID|art unavailable|authored props unavailable/i.test(m.text()))errors.push(m.text());});
 await page.route(/^https?:\/\/(?!127\.0\.0\.1:8782\/).*/,r=>r.abort());
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('127.0.0.1:8782'))failed.push(r.url())});
 await page.goto('http://127.0.0.1:8782/?audioDebug=1',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:/Navštívit Foculus/}).click();
 await page.waitForSelector('[data-testid=dungeon-viewport][data-art-status=ready]',{timeout:40000});
 const loc=()=>page.locator('.ap03-location').innerText();
 const key=async(k,ms=650)=>{await page.keyboard.press(k);await page.waitForTimeout(ms)};
 const seq=async(keys)=>{for(const k of keys.split(' '))await key(k)};
 await seq('w w q w'); // from original preview: (2,3) facing west, looking at (1,3)
 await page.waitForTimeout(1000);
 assert.match(await loc(),/Foculus/);
 assert.equal(await page.getByRole('button',{name:/Sestoupit moravským poklopem/}).count(),1);
 await page.screenshot({path:'qa/ap081-hatch.png'});
 const v=await page.getByTestId('dungeon-viewport').boundingBox();
 console.log('viewport',v);
 // Ordinary wall click must not trigger the hatch.
 await page.mouse.click(v.x+v.width*.5,v.y+v.height*.42);
 await page.waitForTimeout(400);assert.match(await loc(),/Foculus/);
 // Actual floor hatch click, projected from eye y=1.46 at 3 m.
 await page.mouse.click(v.x+v.width*.5,v.y+v.height*.84);
 await page.waitForTimeout(1000);assert.match(await loc(),/Staré sklepy/);
 assert.equal(await page.getByRole('button',{name:/Vystoupat žebříkem do Foculu/}).count(),1);
 await page.screenshot({path:'qa/ap081-cellar.png'});
 console.log('CLICK: entered original cellar');
 await key('f');assert.match(await loc(),/Foculus/);
 // Now standing directly on requested hatch square, F descends again.
 await key('f');assert.match(await loc(),/Staré sklepy/);
 console.log('F on hatch: entered original cellar');
 await key('w');assert.match(await loc(),/Staré sklepy/);
 await key('s');await key('f');assert.match(await loc(),/Foculus/);
 console.log('Walking, returning, no local fetch or GL errors',errors,failed);
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
