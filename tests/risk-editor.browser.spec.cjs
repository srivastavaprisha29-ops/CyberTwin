const {test,expect}=require('@playwright/test');
test('account and recovery connection lifecycle',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/risk-editor.html');
 async function account(alias,criticality,mfa){
 await page.getByLabel('Alias').fill(alias);
 await page.getByLabel('Criticality').selectOption(criticality);
 await page.getByLabel('MFA',{exact:true}).selectOption(mfa);
 await page.getByLabel('Password reuse status').selectOption('unique');
 await page.getByRole('button',{name:'Add / update account'}).click();
 }
 await account('Email','ordinary','none');await account('Bank','essential','passkey');
 await page.getByLabel('Recovery account',{exact:true}).selectOption('Email');
 await page.getByLabel('Dependent',{exact:true}).selectOption('Bank');
 await page.getByRole('button',{name:'Add connection'}).click();
 await expect(page.getByRole('heading',{name:'Email — urgent'})).toBeVisible();
 await expect(page.locator('#graph svg rect')).toHaveCount(2);
 await page.getByRole('button',{name:'Add connection'}).click();
 await expect(page.getByRole('status')).toContainText('new connection');
 await page.locator('#results article').filter({has:page.getByRole('heading',{name:'Email — urgent'})}).getByRole('button',{name:'Edit'}).click();
 await expect(page.getByLabel('Alias')).toHaveValue('Email');
 await account('Email','ordinary','passkey');
 await expect(page.getByRole('heading',{name:'Email — routine'})).toBeVisible();
 await page.locator('#results article').filter({has:page.getByRole('heading',{name:'Bank — routine'})}).getByRole('button',{name:'Delete'}).click();
 await expect(page.getByRole('status')).toHaveText('1 accounts; 0 connections.');
 expect(errors).toEqual([]);
});
