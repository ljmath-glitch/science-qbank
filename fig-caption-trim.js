/* 裁圖後自動切掉「圖一／圖(二)／圖1」這類外部圖號標示（老師要求圖片裡不能留圖號）。
 * 做法：把裁好的圖依「有墨跡的橫帶」切段，若最下面（或最上面）那一段
 *   ① 很矮（像一行字）、② 很窄（短短幾個字）、③ 跟上面的圖之間隔著明顯空白，
 * 就當成圖號標示切掉。判斷偏保守——寧可漏切，也不要切掉座標軸標題或圖的內容。
 * 用法：FigTrim.apply(canvas) → 回傳新的 canvas（沒切就回傳原本那張）。
 * 關閉：localStorage.setItem('figTrimCaption','0')
 */
(function (root) {
  'use strict';
  const PAD = 6;
  function enabled() {
    try { return localStorage.getItem('figTrimCaption') !== '0'; } catch (e) { return true; }
  }
  // 回傳 {top, bottom}：要保留的列範圍（含）。找不到要切的就回傳 null。
  function analyze(canvas) {
    const w = canvas.width, h = canvas.height;
    if (w < 60 || h < 60) return null;
    let data;
    try { data = canvas.getContext('2d').getImageData(0, 0, w, h).data; } catch (e) { return null; }   // 跨網域圖會 taint
    const rowCnt = new Int32Array(h), rowMin = new Int32Array(h).fill(w), rowMax = new Int32Array(h).fill(-1);
    for (let y = 0; y < h; y++) {
      let c = 0, mn = w, mx = -1, o = y * w * 4;
      for (let x = 0; x < w; x++, o += 4) {
        if (data[o + 3] < 40) continue;
        const lum = data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114;
        if (lum < 185) { c++; if (x < mn) mn = x; if (x > mx) mx = x; }
      }
      rowCnt[y] = c; rowMin[y] = mn; rowMax[y] = mx;
    }
    // 有墨跡的列 → 橫帶（小縫隙併成同一帶）
    const mergeGap = Math.max(2, Math.round(h * 0.008));
    const bands = [];
    for (let y = 0; y < h; y++) {
      if (rowCnt[y] < 2) continue;
      const last = bands[bands.length - 1];
      if (last && y - last.end - 1 <= mergeGap) { last.end = y; last.min = Math.min(last.min, rowMin[y]); last.max = Math.max(last.max, rowMax[y]); }
      else bands.push({ start: y, end: y, min: rowMin[y], max: rowMax[y] });
    }
    if (bands.length < 2) return null;
    const isCaption = (cap, nb) => {
      const capH = cap.end - cap.start + 1, capW = cap.max - cap.min + 1;
      const gap = Math.abs(nb.start > cap.start ? nb.start - cap.end - 1 : cap.start - nb.end - 1);
      const nbH = nb.end - nb.start + 1, nbW = nb.max - nb.min + 1;
      if (capH < 8 || capH > Math.max(44, h * 0.2)) return false;            // 一行字的高度
      if (capW > Math.min(w * 0.6, capH * 9)) return false;                   // 只有短短幾個字
      if (capW < capH * 1.6) return false;                                    // 至少兩個字寬（單獨一個「上」「下」「甲」是圖的標示，不是圖號）
      if (gap < Math.max(8, capH * 0.9, h * 0.035)) return false;             // 跟圖隔著明顯空白
      if (nbH < capH * 1.5 || nbW < capW * 1.2) return false;                 // 上面（下面）要有比它大的圖
      return true;
    };
    let top = 0, bottom = h - 1, cut = false;
    const first = bands[0], second = bands[1], last = bands[bands.length - 1], prev = bands[bands.length - 2];
    if (isCaption(last, prev)) { bottom = Math.min(h - 1, prev.end + PAD); cut = true; }
    if (bands.length > (cut ? 2 : 1) && isCaption(first, second)) { top = Math.max(0, second.start - PAD); cut = true; }
    return cut ? { top, bottom } : null;
  }
  function apply(canvas) {
    if (!canvas || !enabled()) return canvas;
    const r = analyze(canvas);
    if (!r) return canvas;
    const out = document.createElement('canvas');
    out.width = canvas.width; out.height = r.bottom - r.top + 1;
    out.getContext('2d').drawImage(canvas, 0, r.top, canvas.width, out.height, 0, 0, out.width, out.height);
    return out;
  }
  root.FigTrim = { apply, analyze };
})(typeof window !== 'undefined' ? window : this);
