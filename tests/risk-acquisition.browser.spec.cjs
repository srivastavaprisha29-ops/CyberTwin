const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
const base='http://127.0.0.1:8765/';
const upload=(locator,data)=>locator.setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
async function download(page,button){const [d]=await Promise.all([page.waitForEvent('download'),button.click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
test('collection consent, graph editing and independent review reconciliation',async({page,browser})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'risk-collection.html');
 await page.getByRole('button',{name:'Add account',exact:true}).click();
 await page.getByRole('button',{name:'Add account',exact:true}).click();
 await page.getByRole('button',{name:'Export local JSON'}).click();
 await expect(page.locator('#status')).toContainText('consent');
 await page.locator('#adult').check();await page.locator('#authorized').check();await page.locator('#consent').check();
 await page.locator('#to').selectOption('1');await page.locator('#link').click();
 await page.locator('#to').selectOption('1');await page.locator('#link').click();
 await expect(page.locator('#status')).toContainText('distinct');
 const collection=await download(page,page.locator('#export'));
 expect(collection.accounts).toHaveLength(2);expect(collection.edges).toEqual([{from:'account-1',to:'account-2'}]);
 await page.locator('#clear').click();await expect(page.locator('#accounts fieldset')).toHaveCount(0);
 const reviews=[];
 for(const [reviewer,labels] of [['r1',['urgent','routine']],['r2',['routine','routine']]]){
 const ctx=await browser.newContext();try{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'risk-review.html');await upload(p.locator('#collection'),collection);await p.locator('#case').fill('case1');await p.locator('#reviewer').fill(reviewer);await p.locator('#load').click();await expect(p.locator('#items select')).toHaveCount(2);await p.locator('#export').click();await expect(p.locator('#status')).toContainText('Invalid decisions');for(let i=0;i<2;i++)await p.getByLabel('Label account-'+(i+1)).selectOption(labels[i]);reviews.push(await download(p,p.locator('#export')));}finally{await ctx.close();}
 }
 await page.goto(base+'risk-review.html');await upload(page.locator('#collection'),collection);await page.locator('#case').fill('case1');await page.locator('#load').click();await expect(page.locator('#items select')).toHaveCount(2);
 await upload(page.locator('#first'),reviews[0]);await upload(page.locator('#second'),reviews[1]);await page.locator('#reconcile').click();await expect(page.locator('#report')).toContainText('"excluded": 1');expect(JSON.parse(await page.locator('#report').textContent()).kappa).toBe(0);
 await upload(page.locator('#third'),[{id:'account-1',reviewer:'r3',label:'urgent',reason:'synthetic rubric'}]);await page.locator('#reconcile').click();await expect(page.locator('#report')).toContainText('"excluded": 0');expect(errors).toEqual([]);
});
