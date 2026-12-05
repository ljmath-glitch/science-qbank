const {test}=require('node:test');
const assert=require('node:assert/strict');
const gate=require('../qa-gate.js');
const keys=(q,hasImage=false)=>gate.checkFields(q,{hasImage}).map(x=>x[1]);
const q=(type,body,answer='A')=>({'題型':type,'題目':body,'答案':answer});
test('題組圖片只使用同考卷，沒有文章列才使用空考卷',()=>{
  const rows=[{type:'passage',group_id:'g',exam:'甲',imgs:[]},{type:'passage',group_id:'g',exam:'甲',imgs:[1]},{type:'passage',group_id:'g',exam:'乙',imgs:[]},{type:'passage',group_id:'g',exam:'',imgs:[1]},{type:'passage',group_id:'h',exam:'他卷',imgs:[1]}];
  const index=gate.passageIndex(rows);
  assert.equal(gate.hasImage({group_id:'g',exam:'甲'},index),true);
  assert.equal(gate.hasImage({group_id:'g',exam:'乙'},index),false);
  assert.equal(gate.hasImage({group_id:'g',exam:'丙'},index),true);
  assert.equal(gate.hasImage({group_id:'h',exam:'丙'},index),false);
  assert.equal(gate.hasImage({groupId:'h',exam:'丙',imgs:[1]},index),true);
  assert.equal(gate.hasImage({exam:'丙'},index),false);
  assert.ok(!keys(q('A1','如圖 (A)甲 (B)乙 (C)丙 (D)丁'),gate.hasImage({group_id:'g',exam:'甲'},index)).includes('missing_image'));
  assert.ok(keys(q('A1','如圖 (A)甲 (B)乙 (C)丙 (D)丁'),gate.hasImage({group_id:'g',exam:'乙'},index)).includes('missing_image'));
});
test('代碼是非、情境判斷選項數及非選題',()=>{
  for(const type of ['A1','A2','']) assert.ok(!keys(q(type,'(A)正確 (B)錯誤')).includes('incomplete_options'));
  assert.ok(keys(q('A1','(A)甲 (B)乙')).includes('incomplete_options'));
  assert.ok(!keys(q('E1 情境判斷','(A)甲 (B)乙 (C)丙 (D)丁','C')).includes('answer_out_of_range'));
  assert.ok(keys(q('E1 情境判斷','(A)甲 (B)乙 (C)丙','C')).includes('incomplete_options'));
  for(const type of ['填充','計算','問答']) assert.ok(!keys(q(type,'(A)正確 (B)錯誤','文字答案')).some(k=>['incomplete_options','answer_out_of_range'].includes(k)));
});
test('僅四個空標號且有圖才豁免選項不完整',()=>{
  assert.ok(!keys(q('A1','(A)(B)(C)(D)'),true).includes('incomplete_options'));
  assert.ok(keys(q('A1','(A)(B)(C)(D)'),false).includes('incomplete_options'));
  assert.ok(keys(q('A1','(A)甲 (B)(C)(D)'),true).includes('incomplete_options'));
  assert.ok(keys(q('A1','(A)(B)(C)'),true).includes('incomplete_options'));
  assert.ok(keys(q('A1','(A)(B)(C)(D)(E)'),true).includes('incomplete_options'));
});
