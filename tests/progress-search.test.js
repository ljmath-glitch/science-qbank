const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const src = fs.readFileSync(require.resolve('../progress.html'), 'utf8');
function fn(name, source = src) {
  const i = source.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' exists');
  let d = 0, j = source.indexOf('{', i);
  for (let k = j; k < source.length; k++) {
    if (source[k] === '{') d++;
    else if (source[k] === '}' && --d === 0) return source.slice(i, k + 1);
  }
  throw new Error('unbalanced ' + name);
}

test('搜尋會忽略注音組字並在一般輸入時 debounce', async () => {
  const ctx = {clearTimeout, setTimeout, renderCount: 0};
  vm.createContext(ctx);
  vm.runInContext([
    'let activeKeyword="";let keywordTimer;',
    'function render(){renderCount++;}',
    fn('normalizeKeyword'), fn('applyKeyword'), fn('setKeyword')
  ].join('\n'), ctx);
  assert.equal(ctx.normalizeKeyword('台ㄊㄞˊ 北ˇ'), '台 北');
  assert.equal(ctx.normalizeKeyword('ㄊㄞˊ'), '');
  ctx.setKeyword('段考');
  assert.equal(ctx.renderCount, 0);
  await new Promise(resolve => setTimeout(resolve, 180));
  assert.equal(vm.runInContext('activeKeyword', ctx), '段考');
  assert.equal(ctx.renderCount, 1);
  ctx.setKeyword('會考', true);
  assert.equal(vm.runInContext('activeKeyword', ctx), '會考');
  assert.equal(ctx.renderCount, 2);
});

test('相同的正規化搜尋關鍵字不會重新 render，仍會清除 pending timer', () => {
  const cleared = [];
  const ctx = {clearTimeout: timer => cleared.push(timer), renderCount: 0};
  vm.createContext(ctx);
  vm.runInContext([
    'let activeKeyword="段考";let keywordTimer=42;',
    'function render(){renderCount++;}',
    fn('normalizeKeyword'), fn('applyKeyword')
  ].join('\n'), ctx);
  ctx.applyKeyword(' 段考ㄊㄞˊ ');
  assert.equal(vm.runInContext('activeKeyword', ctx), '段考');
  assert.equal(ctx.renderCount, 0);
  assert.deepEqual(cleared, [42]);
});

test('三頁考次函式一致辨識段考與模擬考第四、第五次，且保留既有考次', () => {
  const indexSrc = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const dailySrc = fs.readFileSync(require.resolve('../daily.html'), 'utf8');
  const functions = [
    fn('examRound'),
    fn('_pgExamRound', indexSrc),
    (() => { const start = indexSrc.indexOf('function examRound('); return fn('examRound', indexSrc.slice(start)); })(),
    fn('examRound', dailySrc)
  ];
  const ctx = {};
  vm.createContext(ctx);
  functions.forEach((source, i) => vm.runInContext(source.replace('function examRound', 'function examRound' + i).replace('function _pgExamRound', 'function examRound' + i), ctx));
  const cases = [
    ['康軒-九年級-113-第一次模擬考-自然', '第一次模擬考'],
    ['康軒-九年級-113-第二次模擬考-自然', '第二次模擬考'],
    ['康軒-九年級-113-第三次模擬考-自然', '第三次模擬考'],
    ['康軒-九年級-113-第四次模擬考-自然', '第四次模擬考'],
    ['康軒-九年級-113-第五次模擬考-自然', '第五次模擬考'],
    ['士林國中-九年級-113上-第四次段考-自然', '第四次段考'],
    ['士林國中-九年級-113上-第五次段考-自然', '第五次段考']
  ];
  cases.forEach(([name, expected]) => functions.forEach((_, i) => assert.equal(ctx['examRound' + i](name), expected)));
  assert.match(indexSrc, /id="eExamRound"[\s\S]*?<option>第四次模擬考<\/option>/);
  assert.match(dailySrc, /id="selExam"[\s\S]*?<option value="第四次模擬考">第四次模擬考<\/option>/);
});

test('進度頁第四次模擬考的顯示名稱與種類正確', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext([fn('examRound'), fn('examKind'), fn('composeDisplayName')].join('\n'), ctx);
  const exam = '康軒-九年級-113-第四次模擬考-自然';
  const round = ctx.examRound(exam);
  const displayName = ctx.composeDisplayName('康軒', '九年級', '113', round, '自然', '');
  assert.equal(displayName, exam);
  assert.equal(ctx.examKind({round, displayName, examRaws: [exam]}), '模擬考');
});

test('所有搜尋入口、載入還原與空分類提示都已接線', () => {
  assert.match(src, /oninput="setKeyword\(this\.value\)"/);
  assert.match(src, /onkeydown="if\(event\.key==='Enter'\)setKeyword\(this\.value,true\)"/);
  assert.match(src, /onsearch="setKeyword\(this\.value,true\)"/);
  assert.match(src, /onchange="setKeyword\(this\.value,true\)"/);
  assert.match(src, /oncompositionend="setKeyword\(this\.value,true\)"/);
  assert.match(src, /syncKeywordFromInput\(\);\s*sortAndRender\(\);/);
  assert.match(src, /pageshow.*setKeyword/);
  assert.match(src, /其他分類有 '\+keywordExams\.length\+' 份/);
  assert.match(src, /顯示全部分類/);
  const ctx = {renderCount: 0};
  vm.createContext(ctx);
  vm.runInContext("let activeExamKind='段考';let activeGrade='九年級';function render(){renderCount++;}\n" + fn('showAllCategories'), ctx);
  ctx.showAllCategories();
  assert.equal(vm.runInContext('activeExamKind', ctx), '全部');
  assert.equal(vm.runInContext('activeGrade', ctx), '全部');
  assert.equal(ctx.renderCount, 1);
});

test('考卷名稱欄維持 table cell，彈性排列移到內層', () => {
  assert.match(src, /\.pg-name-inner\{display:flex/);
  assert.match(src, /<td class="pg-name"><div class="pg-name-inner">/);
  assert.ok(!src.includes('<td class="pg-name" style="display:flex'));
  assert.match(src, /\.name-inp-cell\{[^}]*min-width:290px/);
  assert.match(src, /@media\(max-width:600px\)[\s\S]*\.name-inp-cell\{min-width:0/);
});
