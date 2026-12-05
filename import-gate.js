/* Import source matching. Pure functions; safe in browser and Node. */
(function(root){
  const text=v=>v==null?'':String(v);
  function normalize(value){
    let s=text(value).normalize?text(value).normalize('NFKC'):text(value);
    s=s.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g,'').toLowerCase();
    // Preserve the readable payload of common LaTeX and mhchem wrappers.
    s=s.replace(/\\(?:text|textrm|mathrm|mathbf|textbf|operatorname|ce|pu)\s*\{([^{}]*)\}/g,'$1');
    s=s.replace(/\^\s*\\circ(?=\\|\{|[A-Za-z]|\s|$)/g,'°').replace(/\^\s*\{?([0-9]+)\}?/g,'$1').replace(/_\s*\{?([0-9]+)\}?/g,'$1');
    s=s.replace(/\\circ(?![A-Za-z])/g,'°');
    s=s.replace(/\\(?:left|right|displaystyle|limits|quad|qquad|,|;|!|:)/g,'');
    s=s.replace(/\\(?:times|cdot|rightarrow|to|approx|pm|leq|geq|neq|circ)(?![A-Za-z])/g,m=>({
      '\\times':'×','\\cdot':'·','\\rightarrow':'→','\\to':'→','\\approx':'≈','\\pm':'±','\\leq':'≤','\\geq':'≥','\\neq':'≠','\\circ':'°'
    }[m]||m));
    // Superscripts/subscripts should compare as their ordinary glyphs.
    s=s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾'.includes(c)?({'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁺':'+','⁻':'-','⁽':'(','⁾':')'}[c]):c);
    s=s.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₍₎]/g,c=>({'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','₊':'+','₋':'-','₍':'(','₎':')'}[c]||c));
    // Whitespace, line breaks, and layout punctuation (including columns) are irrelevant.
    return s.replace(/[\s\p{P}\p{Z}_$\\]/gu,'');
  }
  function grams(s,n){const a=[];for(let i=0;i+n<=s.length;i++)a.push(s.slice(i,i+n));return a;}
  function scoreQuestion(q,source,opts={}){
    const n=opts.ngramSize||6, body=normalize([q.q,q.passage].filter(Boolean).join(' '));
    if(body.length<n)return {score:body&&normalize(source).includes(body)?1:0,grams:0};
    const gs=grams(body,n),src=normalize(source);let hit=0;
    // Presence score is robust to two-column reading order and option line wrapping.
    for(const g of gs)if(src.includes(g))hit++;
    return {score:hit/gs.length,grams:gs.length};
  }
  function analyze(questions,source,opts={}){
    const low=opts.lowThreshold==null?.25:opts.lowThreshold;
    const paperLow=opts.paperLowThreshold==null?.45:opts.paperLowThreshold;
    const blockRatio=opts.blockRatio==null?.30:opts.blockRatio;
    const results=(questions||[]).map(q=>({no:text(q.no)||'?',...scoreQuestion(q,source,opts)}));
    const lowItems=results.filter(x=>x.score<low), paperRatio=results.length?results.filter(x=>x.score<paperLow).length/results.length:0;
    return {results,lowItems,paperRatio,blocked:results.length>0&&paperRatio>=blockRatio,thresholds:{ngramSize:opts.ngramSize||6,lowThreshold:low,paperLowThreshold:paperLow,blockRatio}};
  }
  function parseFlag(value,basis){
    const raw=text(value).trim(), normalized=raw.normalize?raw.normalize('NFKC').trim().toLowerCase():raw.toLowerCase();
    const isFalse=!normalized||/^(?:n|no|否|false|0)$/.test(normalized);
    const flag=!isFalse;
    if(!flag)return {flag:false,basis:text(basis)};
    if(/^(?:y|yes|是|true|1)$/i.test(normalized))return {flag:true,basis:text(basis)};
    const note='[回報] '+raw;
    const old=text(basis).trim();
    return {flag:true,basis:old?(old.startsWith('[回報]')?old+'；'+raw:'[回報] '+old+'；'+raw):note};
  }
  const api=Object.freeze({normalize,scoreQuestion,analyze,parseFlag});
  root.ImportGate=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
