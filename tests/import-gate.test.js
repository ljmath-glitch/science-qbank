const test=require('node:test');
const assert=require('node:assert/strict');
const Gate=require('../import-gate.js');

test('normalizes width, whitespace, LaTeX/mhchem and subscripts',()=>{
  assert.equal(Gate.normalize('Ａ  H₂O + $\\ce{CO_2}$'),Gate.normalize('A H2O + CO2'));
  assert.equal(Gate.normalize('$98^\\circ\\mathrm{C}$'),Gate.normalize('98°C'));
});

test('n-gram matching tolerates option wrapping and two-column order',()=>{
  const source='題目甲。選項(A)氧氣 (B)氫氣。另一欄題目乙。選項(C)氮氣 (D)二氧化碳。';
  const result=Gate.analyze([{no:'1',q:'題目甲。選項\n(A)氧氣\n(B)氫氣。'},{no:'2',q:'題目乙。選項(C)氮氣(D)二氧化碳。'}],source);
  assert.equal(result.lowItems.length,0);
  assert.ok(result.results.every(x=>x.score>.75));
});

test('separates a heavily rewritten paper from isolated low matches',()=>{
  const source='甲題原文包含粒子種類質量排列與化學反應敘述。乙題原文包含水溫熱量計算與保溫瓶。丙題原文包含電路電流電壓電阻。';
  const rewritten=Gate.analyze([{no:'1',q:'判斷下列敘述何者正確？'},{no:'2',q:'請選出正確答案。'},{no:'3',q:'下列何者符合題意？'}],source);
  assert.equal(rewritten.blocked,true);
  const isolated=Gate.analyze([{no:'1',q:'甲題原文包含粒子種類質量排列與化學反應敘述。'},{no:'2',q:'乙題原文包含水溫熱量計算與保溫瓶。'},{no:'3',q:'丙題原文包含電路電流電壓電阻。'},{no:'4',q:'請選出正確答案。'}],source);
  assert.equal(isolated.blocked,false);
  assert.deepEqual(isolated.lowItems.map(x=>x.no),['4']);
});

test('flag notes preserve basis and false tokens remain false',()=>{
  assert.deepEqual(Gate.parseFlag('No','原依據'),{flag:false,basis:'原依據'});
  assert.deepEqual(Gate.parseFlag('Y','原依據'),{flag:true,basis:'原依據'});
  assert.deepEqual(Gate.parseFlag('請核對數值','原依據'),{flag:true,basis:'[回報] 原依據；請核對數值'});
  assert.deepEqual(Gate.parseFlag('否',''),{flag:false,basis:''});
});
