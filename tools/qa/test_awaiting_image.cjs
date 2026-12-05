global.window=global;require('../../qa-gate.js');const assert=require('assert');
const q={no:'25',q:'以下電路的符號何者錯誤？\n(A)燈泡\n(B)安培計\n(C)電池\n(D)開關',ans:'B',flag:true,basis:'[回報] 題目含圖，請編輯此題並上傳圖片'};
const has=(x,c)=>QAGate.checkQuestion(x,c).some(f=>f[1]==='missing_image');
assert(has(q,{hasImage:false}),'待補圖要算缺圖');
assert(!has(q,{hasImage:true}),'上傳圖片後放行');
assert(!has({...q,flag:false},{hasImage:false}),'解除待確認後放行');
assert(!has({...q,basis:''},{hasImage:false}),'一般題不受影響');
console.log('awaiting-image rule: ok');
