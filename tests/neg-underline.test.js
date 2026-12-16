// 「錯誤／不正確／不合理…」雙底線：只加在題幹句尾；選項、題幹中間出現不加。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const body = src.slice(src.indexOf('const _NEG_KW'), src.indexOf('// ── 人名／國家名偵測'));
const { _negEndSpan, hlKw } = new Function(body + ';return {_negEndSpan,hlKw}')();
const word = (t) => { const r = _negEndSpan(t); return r ? t.slice(r.a, r.b) : null; };
assert.equal(word('下列敘述何者錯誤？'), '錯誤');
assert.equal(word('下列敘述何者不正確？（多選）'), '不正確');
assert.equal(word('下列何者「不合理」？\n(A)甲\n(B)乙'), '不合理');
assert.equal(word('下列何者不符合'), '不符合');
assert.equal(word('錯誤的是甲，下列何者正確？'), null, '題幹中間不加');
assert.equal(word('下列何者正確？\n(A)此敘述錯誤。\n(B)不合理\n(C)乙\n(D)丙'), null, '選項不加');
assert.equal(word('圖(A)的結果不正確，何者為真？'), null);
assert.match(hlKw('下列何者錯誤？'), /<span[^>]*double[^>]*>錯誤<\/span>/);
assert.doesNotMatch(hlKw('下列何者正確？\n(A)錯誤\n(B)乙'), /span/);
console.log('neg-underline: ok');
