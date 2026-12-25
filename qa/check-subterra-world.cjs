const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const bin=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
 const browser=await chromium.launch({executablePath:await bin.executablePath(),headless:true,args:[...bin.args,'--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(/WebGLProgram|GL_INVALID|THREE.*shader/i.test(m.text()))errors.push(m.text());});
  const base=process.env.QA_URL||'http://127.0.0.1:8786';
  await page.goto(base+'/?worldPreview=1',{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:/náhled generátoru/}).waitFor({state:'attached'});
  await page.goto(base+'/?caveDev=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__subterraDev&&window.__subterraRender,{},{timeout:45000});
  const act=async k=>{await page.keyboard.press(k);await page.waitForTimeout(300)};
  const state=()=>page.evaluate(()=>{const s=window.__subterraDev.getState();return {floor:s.floor,x:s.x,y:s.y,opened:s.world.breached}});
  assert.equal((await state()).floor,2);
  await act('f');assert.equal((await state()).opened,true);
  await act('w');assert.equal((await state()).floor,3);
  await page.waitForFunction(()=>window.__subterraRender().chunks===9,{},{timeout:45000});
  const first=await page.evaluate(()=>window.__subterraRender());
  if(process.env.QA_SHOT)await page.screenshot({path:process.env.QA_SHOT});
  await act('s');assert.equal((await state()).floor,2);
  await act('w');assert.equal((await state()).floor,3);
  await page.waitForFunction(()=>window.__subterraRender().chunks===9,{},{timeout:45000});
  const counts=[];
  for(const [x,y] of [[-96,-96],[160,160],[-32,128],[320,-64],[7,26]]){
   await page.evaluate(([x,y])=>window.__subterraDev.stage(x,y,0),[x,y]);
   await page.waitForFunction(([x,y])=>{const d=window.__subterraRender(),cx=Math.floor(x/16),cy=Math.floor(y/16);return d.chunks===9&&d.keys.every(k=>{const [kx,ky]=k.split(',').map(Number);return Math.abs(kx-cx)<=1&&Math.abs(ky-cy)<=1})},[x,y],{timeout:45000});
   counts.push(await page.evaluate(()=>window.__subterraRender()));
  }
  assert.ok(counts.every(c=>c.chunks===9));
  assert.deepEqual(errors,[]);
  console.log('390×844 mobile viewport: dev preview, wall F, step into cave, return, reentry and five streamed windows OK.',{first,counts});
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
