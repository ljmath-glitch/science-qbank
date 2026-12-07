const assert = require('node:assert/strict');
const test = require('node:test');
const QA = require('../qa-gate.js');

const opts = n => 'ABCDEF'.slice(0, n).split('').map(l => `(${l})選項${l}`).join('\n');
const blocks = q => QA.checkQuestion(q).filter(x => x[0] === 'block').map(x => x[1]);
const q = (o) => ({no: '1', type: 'A2', chart: '', exam: '111學測', ...o});

test('學測多選（題型欄是分類碼）不擋答案', () => {
  assert.deepEqual(blocks(q({q: '下列哪些正確？\n' + opts(5), ans: 'BD'})), []);
});
test('應選N項且字母數相符視為多選', () => {
  assert.deepEqual(blocks(q({exam: '111會考', q: '何者正確？（應選二項）\n' + opts(5), ans: 'AC'})), []);
});
test('六個選項可作答 F', () => {
  assert.deepEqual(blocks(q({q: '下列哪些正確？\n' + opts(6), ans: 'ADF'})), []);
});
test('國中單選誤填兩個字母仍要擋', () => {
  assert.ok(blocks(q({exam: '士林國中-八年級-112', q: '何者正確？\n' + opts(4), ans: 'AB'})).includes('answer_out_of_range'));
});
test('應選項數與答案字母數不符仍要擋', () => {
  assert.ok(blocks(q({q: '何者正確？（應選3項）\n' + opts(5), ans: 'AC'})).includes('answer_out_of_range'));
});
test('重複字母或超出選項仍要擋', () => {
  assert.ok(blocks(q({q: '哪些正確？\n' + opts(5), ans: 'AA'})).includes('answer_out_of_range'));
  assert.ok(blocks(q({q: '哪些正確？\n' + opts(4), ans: 'AE'})).includes('answer_out_of_range'));
});
