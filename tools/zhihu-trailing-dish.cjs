const assert = require('node:assert/strict');
const {mkdir} = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const answer = 'https://www.zhihu.com/question/2256762428/answer/2107177875602399740';
const steps = [
  '鸡胸肉切条，少许盐、生抽抓匀腌制十分钟。',
  '少油下锅，中小火把鸡肉煎至两面金黄微焦。',
  '撒上孜然、辣椒粉、蒜末，大火快速翻拌均匀，香味瞬间出来，简单又好吃，干饭必备。'
];
const recipe = ['食材：鸡胸肉、孜然粒、辣椒粉、蒜', '👩🏻‍🍳做法↓', ...steps].join('\n\n');
const pasted = recipe + '\n\n手撕包菜' + answer;
const escaped = pasted.replaceAll('\n', '\\\n').replace(answer, answer.replace(/[:.]/g, '\\$&'));
const folded = pasted.replace(/\s+/g, ' ');
const single = recipe + '\n\n' + answer;
const cases = [
  {width:1280, text:pasted, want:['chicken','cabbage'], label:'两道全选'},
  {width:375, text:pasted, want:['cabbage'], label:'只选包菜'},
  {width:375, text:escaped, want:['chicken'], label:'转义链接，只选鸡肉'},
  {width:375, text:folded, want:['chicken','cabbage'], label:'换行折叠，两道全选'},
  {width:375, text:single, want:['chicken'], label:'只粘鸡肉原文，显示单菜'}
];

async function run(browser, target, spec, images) {
  const page = await browser.newPage({viewport:{width:spec.width,height:spec.width===375?812:850},
    hasTouch:spec.width===375, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    const url = new URL(target);
    url.hash='zhcook';
    await page.goto(url.href, {waitUntil:'domcontentloaded', timeout:60000});
    const input = page.locator('#zh-link');
    await input.waitFor();
    await page.evaluate(() => KitchenGuide.skipTours());
    await input.evaluate((field,text)=>{
      field.focus();
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain',text);
      field.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData}));
    },spec.text);

    const dialog = page.locator('.zh-import[open]');
    await dialog.locator('.pet-cite').waitFor({timeout:12000});
    assert.equal(await dialog.locator('.pet-cite').getAttribute('href'),answer);
    const confirm = dialog.locator('[data-import-confirm]');
    const boxes = dialog.getByRole('checkbox');
    if(spec.text===single) {
      assert.equal(await boxes.count(),0);
    } else {
      assert.equal(await boxes.count(),2,'原文应拆为鸡肉和手撕包菜');
      assert.equal(await confirm.isEnabled(),false);
      const chicken = dialog.getByRole('checkbox',{name:/鸡/});
      const cabbage = dialog.getByRole('checkbox',{name:/手撕包菜/});
      assert.equal(await chicken.count(),1);
      assert.equal(await cabbage.count(),1);
      if(spec.want.includes('chicken'))await chicken.check();
      if(spec.want.includes('cabbage'))await cabbage.check();
      assert.equal(await chicken.isChecked(),spec.want.includes('chicken'));
      assert.equal(await cabbage.isChecked(),spec.want.includes('cabbage'));
      if(images && spec.text===pasted){
        await page.screenshot({path:path.join(images,`${spec.width}-${spec.label}.png`)});
      }
    }
    assert.equal(await confirm.isEnabled(),true);
    await confirm.click();
    await dialog.waitFor({state:'detached'});
    const rows = await page.evaluate(()=>KitchenRoom.mealRows());
    assert.deepEqual(rows.map(r=>r.items.map(i=>i.id)),spec.want.map(id=>[id]));
    for(const row of rows) {
      assert.equal(row.source.url,answer);
      if(row.items[0].id==='chicken'){
        assert.notEqual(row.technique,'cold','原文中的煎鸡肉不能识别为凉拌');
        assert.deepEqual(row.origin?.steps.map(s=>s.quote),steps);
        assert.doesNotMatch(row.reading?.quote || '',/包菜/);
      } else {
        assert.equal(row.name,'手撕包菜');
        assert.equal(row.origin?.steps.length || 0,0);
        assert.doesNotMatch(row.reading?.quote || '',/鸡|腌制|孜然|辣椒粉/);
      }
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${spec.width}px ${spec.label}`);
  } finally { await page.close(); }
}

(async()=>{
  const input = process.argv[2] || path.join(__dirname,'../一起厨房-Step-3-离线版.html');
  const target = /^https?:\/\//.test(input) ? input : pathToFileURL(path.resolve(input)).href;
  const images = process.argv[3];
  if(images)await mkdir(images,{recursive:true});
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for(const spec of cases)await run(browser,target,spec,images);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
