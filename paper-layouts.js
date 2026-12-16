/*
 * 考卷版面唯一資料來源。
 *
 * 本檔刻意不依賴 DOM，讓瀏覽器預覽、OOXML 產生器與 node 測試都能讀同一份
 * 資料。尺寸一律以 cm / pt / twips 表示；不要在個別預覽再寫一組 px 常數。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PaperLayouts = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const CM_TO_TWIPS = 567;
  const CM_TO_EMU = 360000;
  const cmToTwips = cm => Math.round(cm * CM_TO_TWIPS);
  const cmToEmu = cm => Math.round(cm * CM_TO_EMU);
  const cmToPx = cm => cm * 96 / 2.54;

  const common = {
    bodyFont: { eastAsia: '華康中圓體(P)', latin: 'Times New Roman' },
    source: { pt: 8, color: '#808080', align: 'right' },
    question: { line: 1, beforePt: 3.6, afterPt: 3.6, keepLines: true },
    // ZZExam deliberately writes every question image as wp:inline.  Keeping
    // this here prevents a preview-only float/wrap policy from leaking back in.
    image: { defaultPlacement: 'inline', gapCm: 0.37, maxWidthCm: 8.5 },
    options: { tabsTwips: [3000, 5280, 7560], labelLeftTwips: 960 }
  };

  // ABK 的 A/B 成品邊界、第一段／第二段欄數確有不同，因此保留 variant 覆寫。
  const layouts = {
    formal: {
      ...common, id: 'formal', paper: { widthCm: 21, heightCm: 29.7 },
      marginCm: { top: 1, right: 1, bottom: 1, left: 1 }, bodyPt: 12, headerPt: 12,
      columns: { first: 1, body: 1, gapCm: 0, separator: false }, line: 1,
      watermark: { enabled: false }, header: 'zz'
    },
    abk: {
      ...common, id: 'abk', paper: { widthCm: 25.7, heightCm: 36.4 },
      marginCm: { top: 1.27, right: 1.27, bottom: 1.27, left: 1.27 },
      bodyPt: 10, headerPt: 12, columns: { first: 1, body: 2, gapCm: 1.25, separator: true },
      line: 1, question: { ...common.question, beforePt: 0, afterPt: 3 }, watermark: { enabled: true, position: 'right-bottom' }, header: 'abk',
      variants: {
        A: { marginCm: { top: 1.27, right: 1.27, bottom: 1.27, left: 1.27 }, bodyFont: { eastAsia: '華康中圓體(P)', latin: 'Times New Roman' } },
        B: { marginCm: { top: 1, right: 1, bottom: 1, left: 1 }, bodyFont: { eastAsia: '華康中圓體(P)', latin: 'Times New Roman' }, headerPt: 12 },
        K: { marginCm: { top: 1, right: 1, bottom: 1, left: 1 } }
      }
    },
    golden: {
      ...common, id: 'golden', paper: { widthCm: 21, heightCm: 29.7 },
      marginCm: { top: 1, right: 1, bottom: 1, left: 1 }, bodyPt: 8, headerPt: 12,
      columns: { first: 1, body: 1, gapCm: 0, separator: false }, line: 1,
      watermark: { enabled: false }, header: 'golden',
      bodyFont: { eastAsia: '華康中圓體(P)', latin: 'Times New Roman' }
    },
    pre: {
      ...common, id: 'pre', paper: { widthCm: 21, heightCm: 29.7 },
      marginCm: { top: 1, right: 1, bottom: 1, left: 1 }, bodyPt: 10, headerPt: 12,
      columns: { first: 1, body: 1, gapCm: 0, separator: false }, line: 1,
      watermark: { enabled: false }, header: 'pre'
    },
    mock: {
      ...common, id: 'mock', paper: { widthCm: 21, heightCm: 29.7 },
      marginCm: { top: 1, right: 1, bottom: 1, left: 1 }, bodyPt: 12, headerPt: 12,
      columns: { first: 1, body: 1, gapCm: 0, separator: false }, line: 1,
      watermark: { enabled: false }, header: 'mock'
    },
    solution: {
      ...common, id: 'solution', paper: { widthCm: 21, heightCm: 29.7 },
      marginCm: { top: 1, right: 1, bottom: 1, left: 1 }, bodyPt: 12, headerPt: 12,
      columns: { first: 1, body: 1, gapCm: 0, separator: false }, line: 1,
      watermark: { enabled: false }, header: 'solution'
    }
  };

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function get(kind, variant) {
    const result = clone(layouts[kind] || layouts.pre);
    const override = result.variants && result.variants[variant];
    if (override) Object.keys(override).forEach(key => {
      result[key] = typeof override[key] === 'object' && !Array.isArray(override[key]) ? { ...result[key], ...override[key] } : override[key];
    });
    delete result.variants;
    result.contentWidthCm = result.paper.widthCm - result.marginCm.left - result.marginCm.right;
    return result;
  }

  // 預覽與 Word 共用。override 是老師在單題「選項排法」選擇後保留的值。
  // metric＝{ bodyPt, leftTwips }（只有 ABK 傳入）：依實際字級與欄寬算「一行幾個」——
  // 每個選項需要「最長選項的字數（中文 1 em、英數約 0.55 em）＋(A) 標籤 1.5 em＋留白 1 em」，
  // 放得下四個就一行四個，放得下兩個就一行兩個，否則一行一個。其他卷維持原本的字數門檻。
  function optionLayout(options, contentWidthCm, override, metric) {
    const rows = Array.isArray(options) ? options : String(options || '').split('\n').filter(Boolean);
    const slotOf = (cols) => metric ? Math.floor((contentWidthCm * CM_TO_TWIPS - (metric.leftTwips || 960)) / cols) : 0;
    const out = (cols, mode) => ({ cols, mode, slotTwips: slotOf(cols) });
    if (override === 'four') return out(4, 'four');
    if (override === 'two') return out(2, 'two');
    if (override === 'one') return out(1, 'one');
    if (metric) {
      const em = (metric.bodyPt || 10) * 20, usable = contentWidthCm * CM_TO_TWIPS - (metric.leftTwips || 960);
      const need = Math.max(0, ...rows.map(x => {
        const text = String(x).replace(/^\([A-Ea-e]\)\s*/, '');
        const w = [...text].reduce((n, c) => n + (c.codePointAt(0) > 0x2e80 ? 1 : 0.55), 0);
        return w + 1.5 + 1;
      })) * em;
      if (rows.length >= 3 && rows.length !== 5 && need * 4 <= usable) return out(4, 'four');
      if (need * 2 <= usable) return out(2, 'two');
      return out(1, 'one');
    }
    const visual = rows.map(x => [...x].reduce((n, c) => n + (c.codePointAt(0) > 0x2e80 ? 2 : 1), 0));
    const longest = Math.max(0, ...visual);
    if (rows.length >= 3 && contentWidthCm >= 15.5 && longest <= 12) return out(4, 'four');
    if (longest <= Math.max(12, Math.floor(contentWidthCm * 3.1))) return out(2, 'two');
    return out(1, 'one');
  }
  return { CM_TO_TWIPS, CM_TO_EMU, cmToTwips, cmToEmu, cmToPx, layouts, get, optionLayout };
});
