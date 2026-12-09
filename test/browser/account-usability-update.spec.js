import { test, expect } from '@playwright/test';
import { installLobbyService, signedTestAccount } from './local-lobby-service.js';
import { mkdir } from 'node:fs/promises';
const route = installLobbyService(test);
const shots='test-results/account-usability-update';
test.beforeAll(()=>mkdir(shots,{recursive:true}));
async function open(page,preference='portrait',width=390,height=844) {
  await page.setViewportSize({width,height});
  await route(page);
  await page.addInitScript(preference=>{
    HTMLElement.prototype.requestFullscreen=undefined;
    localStorage.setItem('elemental-settings',JSON.stringify({orientation:preference,music:0,sfx:0}));
  },preference);
  await page.goto('/');await page.waitForFunction(()=>window.__app?.screen==='home');
  await signedTestAccount(page,'MenuPlayer');
  await page.evaluate(()=>{
    window.signoutCalls=[];
    __app.account.client.auth.signOut=async options=>{
      signoutCalls.push(options||null);
      if(window.failSignOut)return {error:{message:'Connection lost. Please try again.'}};
      __app.account.user=null;
      for(const listener of __app.account.listeners)listener();
      return {error:null};
    };
    for(const listener of __app.account.listeners)listener();
    __app.show('account');
  });
}
test('username dropdown offers account actions, supports keyboard and leaves Favorite Elemental separate',async({page})=>{
  await open(page);
  const name=page.locator('.account-name-menu summary');
  await name.click();
  await expect(page.getByRole('button',{name:'Sign out',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Switch accounts',exact:true})).toBeVisible();
  await expect(page.locator('.default-picker')).toHaveCount(0);
  for (const action of ['[data-signout]','[data-switch-account]']) {
    expect(await page.locator(action).evaluate(e=>{
      const r=e.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e;
    })).toBe(true);
  }
  await page.screenshot({path:`${shots}/account-menu-portrait.png`});
  await name.focus();await page.keyboard.press('Escape');
  await expect(page.locator('.account-name-menu')).not.toHaveAttribute('open','');
  await page.keyboard.press('Enter');
  await expect(page.locator('.account-name-menu')).toHaveAttribute('open','');
  await page.keyboard.press('Escape');
  await page.locator('[data-favorite]').click();
  await expect(page.locator('.default-picker')).toBeVisible();
  await page.locator('.default-picker [data-close]').click();
  await page.locator('.profile-name').click();
  await page.evaluate(()=>window.failSignOut=true);
  await page.locator('[data-switch-account]').click();
  await expect(page.locator('.account-name-actions [role=status]')).toContainText('Connection lost');
  await expect(page.locator('[data-switch-account]')).toBeEnabled();
  expect(await page.evaluate(()=>__app.account.user.id)).toBe('MenuPlayer');
  await page.evaluate(()=>window.failSignOut=false);
  await page.locator('[data-switch-account]').click();
  await expect(page.locator('#account-form')).toBeVisible();
  await expect(page.locator('#account-message')).toContainText('Sign in to another account');
  expect(await page.evaluate(()=>signoutCalls)).toEqual([{scope:'local'},{scope:'local'}]);
  expect(await page.evaluate(()=>__app.account.user)).toBe(null);
});
test('Sign out returns to home without changing the stored favorite or progress',async({page})=>{
  await open(page,'auto',844,390);
  const before=await page.evaluate(()=>JSON.stringify(__app.progressionStore().state));
  await page.locator('.profile-name').click();
  await page.screenshot({path:`${shots}/account-menu-landscape.png`});
  await page.locator('[data-signout]').click();
  await page.waitForFunction(()=>__app.screen==='home');
  expect(await page.evaluate(()=>signoutCalls)).toEqual([null]);
  await signedTestAccount(page,'MenuPlayer');
  expect(await page.evaluate(()=>JSON.stringify(__app.progressionStore().state))).toBe(before);
});
for(const preference of ['portrait','auto','landscape']) test(`Friends keyboard keeps ${preference} axes and refresh preserves caret`,async({page})=>{
  await open(page,preference);
  await page.locator('[data-tab=friends]').click();
  const input=page.locator('.friends-search input');
  await input.fill('another_player');
  const before=await page.locator('#orientation-root').getAttribute('data-rotation');
  await page.evaluate(async()=>{
    const input=document.querySelector('.friends-search input');
    input.setSelectionRange(3,8);window.typedField=input;
    const {mountFriends}=await import('/src/friends.js');
    const fake={state:{relationships:[]},status:'Online',listeners:new Set(),refresh(){},act:async()=>({relationships:[]})};
    // Use the same mounted component with a controllable presence update.
    const root=input.closest('.friends-panel');mountFriends(root,fake);
    input.focus();input.setSelectionRange(3,8);fake.listeners.forEach(f=>f());
    window.fieldAfterRefresh=document.querySelector('.friends-search input');
    const v=new EventTarget();Object.assign(v,{width:390,height:280,scale:1,offsetTop:30,offsetLeft:0});
    Object.defineProperty(window,'visualViewport',{configurable:true,value:v});
    Object.defineProperty(window,'innerHeight',{configurable:true,value:280});
    window.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('#orientation-root')).toHaveAttribute('data-rotation',before);
  await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--app-height').trim())).toBe(preference==='landscape'?'390px':'280px');
  expect(await page.evaluate(()=>({same:typedField===fieldAfterRefresh,focus:document.activeElement===typedField,start:typedField.selectionStart,end:typedField.selectionEnd}))).toEqual({same:true,focus:true,start:3,end:8});
  await input.press('ArrowRight');await input.type('x');
  await expect(input).toHaveValue('another_xplayer');
  await input.blur();
  await expect(page.locator('#orientation-root')).toHaveAttribute('data-rotation',before);
  await page.evaluate(()=>{
    Object.defineProperty(window,'innerHeight',{configurable:true,value:844});
    window.visualViewport.height=844;window.visualViewport.offsetTop=0;
    window.dispatchEvent(new Event('resize'));
  });
  await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--app-height').trim())).toBe(preference==='landscape'?'390px':'844px');
});
test('lobby Friends entry and request button are prominent with separated input label',async({page})=>{
  await open(page,'auto',844,390);
  await page.evaluate(()=>__app.openLobby('tdm',false,{action:'create'}));
  await page.waitForFunction(()=>__app.lobby?.state);
  await page.locator('[data-lobby-tab=players]').click();
  const entry=page.locator('[data-friends]');
  await expect(entry).toBeVisible();
  expect(await entry.evaluate(e=>getComputedStyle(e).backgroundImage)).toContain('linear-gradient');
  await page.screenshot({path:`${shots}/lobby-players-landscape.png`});
  await entry.click();
  const dialog=page.locator('.friends-dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.locator('.friends-search label').evaluate(e=>parseFloat(getComputedStyle(e).rowGap))).toBeGreaterThanOrEqual(10);
  expect(await dialog.locator('.friend-primary').evaluate(e=>getComputedStyle(e).backgroundImage)).toContain('linear-gradient');
  expect(await dialog.locator('input').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
  await page.screenshot({path:`${shots}/friends-dialog-landscape.png`});
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('#orientation-root')).toHaveAttribute('data-orientation','portrait');
  await page.screenshot({path:`${shots}/friends-dialog-portrait.png`});
});
