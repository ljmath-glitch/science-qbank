const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const L = require('../paper-layouts.js');

const sandbox = { window: { PaperLayouts: L }, console };
sandbox.window.window = sandbox.window;
vm.runInNewContext(fs.readFileSync(require.resolve('../zz-exam-docx.js'), 'utf8'), sandbox);
const Z = sandbox.window.ZZExam;
const base = kind => ({
  kind, style: 'formal', field: '自然', title: '驗證考卷', teacher: false,
  meta: { subject: '自然', book: '第一冊', label: '第一章', variant: 'A', chapter: '輔導題目', code: 'ABK-A', year: '115', semester: '1', version: '綜合版', scope: '第一章', bookTitle: '模考題本', exam: '第一次', count: 1 },
  running: { left: '自然', right: '驗證' }, footer: '自然',
  sections: [{ title: '單選題', score: '每題 2 分，共 2 分', items: [{ no: 1, kind: 'choice', stem: '題幹', options: ['(A)甲', '(B)乙', '(C)丙', '(D)丁'], layout: { optionMode: 'four', breakBefore: true, keepTogether: true }, imgs: [] }] }]
});

for (const kind of ['formal', 'pre', 'abk', 'golden', 'mock']) {
  const p = Z.buildParts(base(kind));
  assert.ok(p.body.includes('<w:pgSz'), kind + ' emits page geometry');
  assert.ok(p.body.includes('w:pageBreakBefore'), kind + ' reads per-question break');
  assert.ok(p.body.includes('w:keepNext'), kind + ' reads per-question keep');
  assert.ok(p.stylesXml.includes('w:tab w:val="left" w:pos="3000"'), kind + ' uses Word option tabs');
  if (kind === 'abk') {
    assert.equal(p.cols, 2);
    assert.match(p.body, /w:cols w:num="2"[^>]*w:sep="1"/);
    // 使用者要求：ABK 卷頭與頁首浮水印比照 Ch4-4～4-5 成品（A 字斜塊、姓名／得分、右下淡灰閃電）
    assert.match(p.body, /ABK 卷頭/);
    assert.doesNotMatch(p.body, /茲茲正式版卷頭/);
    assert.match(p.headers.header1, /浮水印/);
    assert.match(p.headers.header2, /浮水印/);
    const formalAbk = Z.buildParts({ ...base('abk'), legacyAbk: false });
    assert.match(formalAbk.body, /茲茲正式版卷頭/);
    assert.doesNotMatch(formalAbk.headers.header1, /浮水印/);
    // 大題標題與題號：金萱那提 2.0、12 級（sz 24）
    assert.match(p.numberingXml, /w:abstractNumId="2"[\s\S]*jf金萱那提2\.0 四分糖[\s\S]*w:sz w:val="24"/);
    assert.doesNotMatch(p.stylesXml, /w:styleId="ZXSec"[\s\S]{0,900}w:sz w:val="26"/);
  }
  if (kind === 'golden') {
    assert.match(p.stylesXml, /w:sz w:val="16"/);
    assert.match(p.body, /w:pgSz w:w="11907" w:h="16840"/);
    assert.match(p.body, /w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567"/);
    assert.match(p.body, /w:cols w:num="1"/);
  }
}
const solution = Z.buildParts({ kind: 'solution', style: 'formal', field: '自然', title: '驗證詳解', meta: { title: '驗證詳解', scope: '第一章', answers: ['A'] }, running: { left: '詳解', right: '' }, footer: '自然', solutions: [{ no: 1, answer: 'A', detail: '說明', options: [] }] });
assert.ok(solution.body.includes('詳解'));
const imageSpec = base('formal');
imageSpec.sections[0].items[0].imgs = [{ bytes: new Uint8Array([137,80,78,71]), ext: 'png', cx: 720000, cy: 360000 }];
const imageParts = Z.buildParts(imageSpec);
assert.match(imageParts.body, /<wp:inline/);
assert.doesNotMatch(imageParts.body, /<wp:anchor/);
assert.match(imageParts.body, /cx="720000" cy="360000"/);
const alignSpec = base('formal');
alignSpec.sections[0].items[0].id = 'abc';
alignSpec.sections[0].items[0].imgs = [{ bytes: new Uint8Array([137,80,78,71]), ext: 'png', cx: 720000, cy: 360000, align: 'right', tag: 'abc_0' }];
const alignParts = Z.buildParts(alignSpec);
assert.match(alignParts.body, /name="zzimg:abc_0"/, 'image carries its question tag for the preview editor');
assert.match(alignParts.body, /<w:jc w:val="right"\/>[\s\S]{0,400}<wp:inline/, 'image paragraph follows the chosen alignment');
console.log('zz-exam-docx: ok');

// A4 內文 12 級、B4 內文 10 級（使用者規定），內文字型為華康中圓體；金萱只留在標頭。
for (const kind of ['formal', 'pre', 'mock']) {
  for (const [paper, sz] of [['A4', 24], ['B4', 20]]) {
    const p = Z.buildParts({ ...base(kind), paper });
    const m = p.stylesXml.match(/w:styleId="ZXQ"[\s\S]*?<\/w:style>/);
    assert.ok(m, kind + ' has ZXQ style');
    assert.ok(m[0].includes('<w:sz w:val="' + sz + '"'), kind + ' ' + paper + ' body ' + sz / 2 + 'pt');
    assert.ok(m[0].includes('華康中圓體'), kind + ' body font 華康中圓體');
    assert.ok(!/金萱/.test(m[0]), kind + ' body has no 金萱');
  }
}
assert.equal(L.get('golden').bodyFont.eastAsia, '華康中圓體(P)');

// ABK 選項排法：B4、10 級字、雙欄時，依字數一行四個／兩個／一個，定位點平均分配欄寬
{
  const abk = (options, mode) => Z.buildParts({ ...base('abk'), sections: [{ title: '單選題', score: '', items: [{ no: 1, kind: 'choice', stem: '題幹', options, layout: mode ? { optionMode: mode } : {} }] }] });
  const stem = (p) => { const i = p.body.indexOf('題幹'); return p.body.slice(p.body.lastIndexOf('<w:p>', i), p.body.indexOf('</w:p>', i)); };
  const count = (seg, re) => (seg.match(re) || []).length;
  const four = stem(abk(['(A)80°', '(B)120°', '(C)140°', '(D)150°']));
  assert.equal(count(four, /<w:tab\/>/g), 3, 'short options: four per row (3 tabs)');
  assert.equal(count(four, /<w:br\/>/g), 1);
  const slot = Math.floor((abk(['(A)1']).colW * 567 - 960) / 4);
  for (const k of [1, 2, 3]) assert.ok(four.includes(`w:val="left" w:pos="${960 + slot * k}"`), 'four-column tab ' + k + ' splits the column evenly');
  const two = stem(abk(['(A)凸透鏡成像在視網膜前', '(B)凹透鏡成像在視網膜後', '(C)凸透鏡成像在視網膜上', '(D)凹透鏡成像正立實像']));
  assert.equal(count(two, /<w:tab\/>/g), 2, 'medium options: two per row');
  assert.equal(count(two, /<w:br\/>/g), 2);
  const long = stem(abk(['(A)光線通過凸透鏡後會聚在焦點上形成倒立實像', '(B)光線通過凹透鏡後發散而成正立縮小虛像', '(C)光線由空氣進入水中時折射角大於入射角', '(D)以上皆非']));
  assert.equal(count(long, /<w:tab\/>/g), 0, 'long options: one per row');
  assert.equal(count(stem(abk(['(A)80°', '(B)120°', '(C)140°', '(D)150°'], 'one')), /<w:tab\/>/g), 0, 'manual override one');
}
// 題組段落：靠左、縮排 0、段落前後 0、單行間距
{
  const p = Z.buildParts({ ...base('abk'), sections: [{ title: '題組題', score: '', items: [{ no: 1, kind: 'choice', stem: '題幹', options: ['(A)甲', '(B)乙', '(C)丙', '(D)丁'], passage: { gid: 'g1', range: '1～2', text: '第一段文字\n第二段文字', imgs: [] } }] }] });
  assert.match(p.body, /<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"\/><w:ind w:left="0" w:firstLine="0"\/>[^]*?第一段文字/);
  assert.doesNotMatch(p.body, /w:line="312"/);
}
// 英數字一律 Times New Roman、中文金萱；多章卷頭分兩行
{
  const p = Z.buildParts(base('abk'));
  assert.match(p.numberingXml, /w:ascii="Times New Roman"[^>]*w:eastAsia="jf金萱那提2\.0 四分糖"/);
  assert.match(p.stylesXml, /w:styleId="ZXSec"[\s\S]{0,1200}w:ascii="Times New Roman"[^>]*w:eastAsia="jf金萱那提2\.0 七分糖"/);
  // 卷頭：大字母 A＋小閃電＋單行標題（多章同一行），得分框縮短不碰線
  const two = Z.buildParts({ ...base('abk'), meta: { ...base('abk').meta, chapter: 'Ch.4-4 透鏡與光學儀器\nCh.4-5 光與顏色' } });
  assert.match(two.body, /name="卷種字母"/);
  assert.match(two.body, /Ch\.4-4 透鏡與光學儀器　Ch\.4-5 光與顏色/);
  assert.match(two.body, /name="姓名欄"[\s\S]*?w:leader="underscore"/);   // 姓名＋底線同一個方塊
  assert.doesNotMatch(two.body, /name="填寫線"/);
}
console.log('zz-exam-docx ABK template checks: ok');
