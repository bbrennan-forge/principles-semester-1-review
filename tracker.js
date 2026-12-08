/* Student progress tracker for the Semester 1 Review Lab.
   Sends one snapshot per student to the teacher's Google Apps Script web app.
   Paste the web app's /exec URL into PROGRESS_URL below. While it is empty, nothing is collected. */
(function(){
  var PROGRESS_URL = 'https://script.google.com/macros/s/AKfycbw2Ymxlzu56_cw-ONkf_RBmjw5DkkQ6weUGkLfjP2JCj39K0IYPwqJ-Cy2GWgyYbH7-tA/exec';
  if (!PROGRESS_URL) return;

  var LS = {
    get: function(k, d){ try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(e){ return d; } },
    set: function(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  };
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var sid = LS.get('revSid', null);
  if (!sid) { sid = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); LS.set('revSid', sid); }
  var st = LS.get('revTrack', { slides: {}, acts: {}, quiz: { best: null, last: null, attempts: 0 }, first: Date.now() });

  /* ---------- name prompt ---------- */
  function askName(){
    var css = document.createElement('style');
    css.textContent =
      '#revName{position:fixed;inset:0;z-index:9999;background:rgba(10,16,21,.88);display:flex;align-items:center;justify-content:center;font-family:var(--body)}' +
      '#revName form{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:32px 36px;width:min(440px,92vw);display:flex;flex-direction:column;gap:14px}' +
      '#revName h2{font-family:var(--display);color:var(--brass);font-size:26px;font-weight:700}' +
      '#revName p{color:var(--muted);font-size:16px;line-height:1.4}' +
      '#revName input{font:inherit;font-size:19px;padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:var(--ink);color:var(--stone)}' +
      '#revName button{font:inherit;font-weight:700;font-size:17px;padding:10px;border-radius:8px;border:0;background:var(--brass);color:var(--ink);cursor:pointer}' +
      '#revName button:disabled{opacity:.45;cursor:default}';
    document.head.appendChild(css);
    var box = document.createElement('div');
    box.id = 'revName';
    box.innerHTML = '<form><h2>Welcome</h2><p>Type your first and last name so your teacher can see your review progress.</p>' +
      '<input id="revNameIn" autocomplete="name" placeholder="First and last name" maxlength="60" aria-label="First and last name">' +
      '<button type="submit" disabled>Start reviewing</button></form>';
    document.body.appendChild(box);
    var inp = $('#revNameIn'), btn = $('#revName button');
    inp.addEventListener('input', function(){ btn.disabled = inp.value.trim().split(/\s+/).length < 2; });
    inp.addEventListener('keydown', function(e){ e.stopPropagation(); });
    $('#revName form').addEventListener('submit', function(e){
      e.preventDefault();
      var n = inp.value.trim().replace(/\s+/g, ' ');
      if (n.split(' ').length < 2) return;
      LS.set('revName', n); box.remove(); queue(0);
    });
    setTimeout(function(){ inp.focus(); }, 50);
  }
  if (!LS.get('revName', '')) askName();

  /* ---------- helpers ---------- */
  function slideOf(node){ var s = node && node.closest && node.closest('.slide'); return s ? s.dataset.id : '?'; }
  function slideTitle(id){ var s = $('.slide[data-id="' + id + '"]'); var h = s && $('h1,h2', s); return h ? h.textContent.trim().slice(0, 70) : id; }
  function idxIn(node, sel){ var s = node.closest('.slide'); return s ? $$(sel, s).indexOf(node) : 0; }
  function record(key, slide, kind, score, total){
    var a = st.acts[key] || { slide: slide, kind: kind, title: slideTitle(slide), tries: 0, first: null, best: 0, last: 0, total: total };
    a.tries++; a.total = total; a.last = score; a.best = Math.max(a.best, score);
    if (a.first == null) a.first = score;
    a.t = Date.now();
    st.acts[key] = a; queue();
  }

  /* ---------- slides visited ---------- */
  function markSlide(){
    var s = $('.slide.active'); if (!s) return;
    var id = s.dataset.id;
    if (!st.slides[id]) st.slides[id] = Date.now();
    st.lastSlide = id; queue();
  }
  $$('.slide').forEach(function(s){ new MutationObserver(function(){ if (s.classList.contains('active')) markSlide(); }).observe(s, { attributes: true, attributeFilter: ['class'] }); });
  setTimeout(markSlide, 300);

  /* ---------- activity results (read after the page's own handlers run) ---------- */
  document.addEventListener('click', function(e){
    var t = e.target; if (!t.closest) return;
    var b;
    // single-choice checks
    if ((b = t.closest('.pick button.mbtn'))) {
      var p = b.closest('.pick');
      setTimeout(function(){ var sl = slideOf(p); record(sl + ':pick' + idxIn(p, '.pick'), sl, 'Multiple choice', b.classList.contains('ok') ? 1 : 0, 1); }, 0);
      return;
    }
    // ordering
    if ((b = t.closest('.order .o-check'))) {
      var o = b.closest('.order');
      setTimeout(function(){ var sl = slideOf(o); record(sl + ':order' + idxIn(o, '.order'), sl, 'Put in order', $$('.oslot .card-s.right', o).length, $$('.oslot', o).length); }, 0);
      return;
    }
    // sorting
    if ((b = t.closest('.sorter .s-check'))) {
      var so = b.closest('.sorter');
      setTimeout(function(){ var sl = slideOf(so); record(sl + ':sort' + idxIn(so, '.sorter'), sl, 'Sort', $$('.card-s.right', so).length, $$('.card-s', so).length); }, 0);
      return;
    }
    // matching: count when all pairs are matched
    if ((b = t.closest('.match .mbtn'))) {
      var m = b.closest('.match');
      setTimeout(function(){
        var cols = $$('.mcol', m), total = cols.length ? $$('.mbtn', cols[0]).length : 0, done = cols.length ? $$('.mbtn.ok', cols[0]).length : 0;
        if (m._col !== cols[0]) { m._col = cols[0]; m._miss = 0; m._rec = false; }
        if (b.classList.contains('no')) m._miss = (m._miss || 0) + 1;
        if (total && done === total && !m._rec) {
          m._rec = true; var sl = slideOf(m);
          record(sl + ':match' + idxIn(m, '.match'), sl, 'Matching (misses: ' + (m._miss || 0) + ')', Math.max(0, total - (m._miss || 0)), total);
        }
      }, 0);
      return;
    }
    // quiz: record the final score when the Finished screen appears
    if (t.closest('#quiz #qNext')) {
      setTimeout(function(){
        var q = $('#quiz'); if (!/Finished/.test($('.eyebrow', q) ? $('.eyebrow', q).textContent : '')) return;
        var m2 = /(\d+)\s*\/\s*(\d+)/.exec(q.textContent); if (!m2) return;
        var sc = +m2[1], tot = +m2[2];
        st.quiz.attempts++; st.quiz.last = sc; st.quiz.total = tot;
        st.quiz.best = st.quiz.best == null ? sc : Math.max(st.quiz.best, sc);
        st.quiz.t = Date.now(); queue();
      }, 0);
      return;
    }
    // other buttons: confidence ratings, flashcards, connections
    if (t.closest('.conf button') || t.closest('#fcBtns') || t.closest('#fcReset') || t.closest('#conn')) setTimeout(function(){ queue(); }, 0);
  }, true); // capture: see the click before the page's own handlers replace the button

  /* ---------- snapshot + send ---------- */
  function snapshot(){
    var conn = /(\d+)\s+of\s+(\d+)/.exec(($('#connStat') || {}).textContent || '');
    return {
      sid: sid,
      name: LS.get('revName', ''),
      first: st.first,
      ts: Date.now(),
      slidesTotal: $$('.slide').length,
      slides: Object.keys(st.slides),
      lastSlide: st.lastSlide || '',
      lastSlideTitle: st.lastSlide ? slideTitle(st.lastSlide) : '',
      conf: LS.get('revConf', {}),
      known: LS.get('revKnown', []).length,
      fcTotal: window.REV_FC_TOTAL || null,
      quiz: st.quiz,
      conn: conn ? [+conn[1], +conn[2]] : null,
      acts: st.acts
    };
  }
  var timer = null;
  function queue(delay){
    LS.set('revTrack', st);
    clearTimeout(timer);
    timer = setTimeout(send, delay == null ? 3000 : delay);
  }
  function send(beacon){
    clearTimeout(timer); timer = null;
    if (!LS.get('revName', '')) return;
    var body = JSON.stringify(snapshot());
    if (beacon && navigator.sendBeacon) { try { if (navigator.sendBeacon(PROGRESS_URL, new Blob([body], { type: 'text/plain' }))) return; } catch(e){} }
    try { fetch(PROGRESS_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }); } catch(e){}
  }
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden' && timer) send(true); });
  addEventListener('pagehide', function(){ if (timer) send(true); });
  if (LS.get('revName', '')) queue(1500);
})();
