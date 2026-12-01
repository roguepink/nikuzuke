'use strict';
/* 肉付け英語: 動き
   - 芯 → 口から出るようになったら(2日に分けて言えたら)肉付けが1つずつ出てくる
   - 練習は「声で言う → 合っていれば次へ / 間違えたら、なぜ違うかを文法でひとこと」
   - 間をあけた復習(1日→2日→4日→7日→14日→30日…)
   - 記録・設定はこの端末の中だけ(localStorage) */

var KEY = 'nikuzuke-v1';
var INTERVALS = [0, 1, 2, 4, 7, 14, 30, 60];   // 箱の番号ごとの、次に出すまでの日数
var LEARNED = 2;                               // この箱まで来たら「口に入った」(肉付けが開く)
var NEW_PER_DAY = 2;                           // 1日に出す新しい言い方の数

/* ===== 保存 ===== */
var S = load();
function load() {
  var d = null;
  try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  d = d || {};
  d.cards = d.cards || {};      // id → {box, due, seen, ok, ng, firstDay}
  d.days = d.days || [];        // 練習した日(日の番号)
  d.own = d.own || [];          // 自分の文(AI で作ったもの)
  d.newOn = d.newOn || {};      // 日の番号 → その日に出した新しい数
  d.set = d.set || { name: 'Nobu', rate: 0.95, voice: '', key: '', model: 'gemini-flash-lite-latest' };
  d.said = d.said || 0;
  return d;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function today() { var t = new Date(); return Math.floor((t.getTime() - t.getTimezoneOffset() * 60000) / 86400000); }

/* ===== カードを集める ===== */
function allCards() {
  var list = [];
  SCENES.forEach(function (sc) {
    (sc.cores || []).forEach(function (c, i) {
      list.push(card(c, { kind: 'core', sc: sc, order: i }));
      (c.meat || []).forEach(function (m, j) {
        list.push(card(m, { kind: 'meat', sc: sc, core: c, order: i * 10 + j + 1, type: 'say', sceneText: m.when }));
      });
    });
  });
  S.own.forEach(function (o, i) { list.push(card(o, { kind: 'own', order: 1000 + i, type: 'say', sceneText: o.ja })); });
  return list;
}
function card(c, extra) {
  var o = {}; for (var k in c) o[k] = c[k]; for (var k2 in extra) o[k2] = extra[k2];
  if (!o.type) o.type = 'say';
  if (o.sceneText) o.scene = o.sceneText;
  if (o.name) {                       // 名前の入る文は、設定の名前に置きかえる
    var nm = S.set.name || 'Nobu';
    o.en = o.en.replace(/Nobu/g, nm);
    o.ok = (o.ok || []).map(function (s) { return s.replace(/nobu/g, nm.toLowerCase()); });
  }
  return o;
}
function st(id) { return S.cards[id] || (S.cards[id] = { box: 0, due: 0, seen: false, ok: 0, ng: 0 }); }
function isOpen(c) {                   // 出してよいか(肉付けは、その芯が口に入ってから)
  if (c.kind === 'meat') return st(c.core.id).box >= LEARNED;
  return true;
}

/* 今日の練習の順番を作る(復習 → 新しいもの) */
function buildToday(mini) {
  var t = today(), cards = allCards();
  var due = cards.filter(function (c) { var s = st(c.id); return s.seen && s.due <= t; })
    .sort(function (a, b) { return st(a.id).due - st(b.id).due || st(a.id).box - st(b.id).box; });
  var steps = due.slice(0, mini ? 1 : 8).map(function (c) { return { c: c, mode: 'recall' }; });
  var newLeft = NEW_PER_DAY - (S.newOn[t] || 0);
  if (mini) newLeft = steps.length ? 0 : Math.min(1, newLeft);
  if (newLeft > 0) {
    var fresh = cards.filter(function (c) { return !st(c.id).seen && isOpen(c); })
      .sort(function (a, b) { return kindRank(a) - kindRank(b) || a.order - b.order; });
    fresh.slice(0, newLeft).forEach(function (c) { steps.push({ c: c, mode: 'learn' }); });
  }
  return steps;
}
function kindRank(c) { return c.kind === 'core' ? 0 : c.kind === 'own' ? 1 : 2; }

/* ===== ことばを比べる ===== */
var CONTR = { "i'm": 'i am', "you're": 'you are', "it's": 'it is', "that's": 'that is', "how's": 'how is', "what's": 'what is',
  "don't": 'do not', "doesn't": 'does not', "can't": 'cannot', "i'll": 'i will', "i've": 'i have', "we're": 'we are',
  "they're": 'they are', "let's": 'let us', "isn't": 'is not', "aren't": 'are not', "i'd": 'i would', "there's": 'there is' };
function norm(s) {
  s = String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ');
  s = s.split(/\s+/).filter(Boolean).map(function (w) { return CONTR[w] || w.replace(/'/g, ''); }).join(' ');
  return s.replace(/\s+/g, ' ').trim();
}
function wordDist(a, b) {             // 単語の数で数える 入れかえ・抜け・足しの数
  var x = a ? a.split(' ') : [], y = b ? b.split(' ') : [], m = x.length, n = y.length, d = [];
  for (var i = 0; i <= m; i++) { d[i] = [i]; }
  for (var j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return d[m][n];
}
/* 言った文(聞き取りの候補いくつか)が、正解に入るか */
function judge(c, heardList) {
  var targets = [norm(c.en)].concat((c.ok || []).map(norm));
  var best = null;
  heardList.forEach(function (h) {
    var hn = norm(h);
    targets.forEach(function (t) {
      var d = wordDist(hn, t), len = t.split(' ').length;
      var r = { heard: h, hn: hn, target: t, dist: d, len: len };
      if (!best || d < best.dist || (d === best.dist && t === targets[0])) best = r;
    });
  });
  if (!best) return { ok: false, heard: '' };
  var mistHit = best.dist > 0 && (c.mist || []).some(function (m) { return m[1] && new RegExp(m[0]).test(best.hn); });
  var pass = best.dist === 0 || (best.len >= 4 && best.dist === 1 && !missingKey(best) && !mistHit);
  return { ok: pass, close: !pass && best.dist <= 1, heard: best.heard, hn: best.hn, target: best.target, dist: best.dist };
}
function missingKey(b) {               // 1語ちがいでも、大事な言葉(to・are など)が抜けたら通さない
  var hw = b.hn.split(' '), miss = b.target.split(' ').filter(function (w) { return hw.indexOf(w) < 0; });
  return miss.some(function (w) { return /^(to|are|is|am|you|i|me|a|not|do|does)$/.test(w); });
}
/* 間違えたときの「なぜ」 */
function explain(c, r) {
  var hn = r.hn || '', why = [];
  (c.mist || []).forEach(function (m) { if (m[1] && new RegExp(m[0]).test(hn)) why.push(m[1]); });
  if (why.length) return why;
  var tw = norm(c.en).split(' '), hw = hn.split(' ');
  var miss = tw.filter(function (w) { return hw.indexOf(w) < 0; });
  var extra = hw.filter(function (w) { return w && tw.indexOf(w) < 0; });
  if (!miss.length && !extra.length && hn !== norm(c.en)) {
    why.push('言葉はそろっています。並べる順番(語順)がちがいます。英語は「だれが → どうする → 何を」の順に並べます。質問のときは are・do などを前に出します。');
  }
  miss.forEach(function (w) { if (WORD_ROLE[w]) why.push('「' + w + '」が抜けています。' + WORD_ROLE[w] + '。'); });
  if (!why.length && miss.length) why.push('「' + miss.join(' ') + '」が聞き取れませんでした。抜けたか、聞き取りの間違いかもしれません。');
  if (extra.length && why.length < 2) why.push('「' + extra.join(' ') + '」はなくても大丈夫です(聞き取りのまちがいのこともあります)。');
  return why;
}

/* ===== 声(読み上げ・聞き取り) ===== */
var VOICES = [];
function loadVoices() {
  if (!window.speechSynthesis) return;
  VOICES = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); });
}
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function pickVoice() {
  if (S.set.voice) { var v = VOICES.filter(function (x) { return x.name === S.set.voice; })[0]; if (v) return v; }
  return VOICES.filter(function (v) { return /en[-_]US/i.test(v.lang); })[0] || VOICES[0] || null;
}
function speak(text, slow, done) {
  if (!window.speechSynthesis) { if (done) done(); return; }
  try {                                 // 読み上げが失敗しても、練習は止めない
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    var v = pickVoice(); if (v) u.voice = v;
    u.lang = v ? v.lang : 'en-US'; u.rate = slow ? 0.65 : (S.set.rate || 0.95);
    u.onend = function () { if (done) done(); }; u.onerror = function () { if (done) done(); };
    speechSynthesis.speak(u);
  } catch (e) { if (done) done(); }
}
var REC = null;
function canListen() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
function listen(lang, onPart, onDone) {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { onDone(null, 'nosr'); return; }
  if (window.speechSynthesis) speechSynthesis.cancel();
  var r = new SR(), got = [], ended = false;
  r.lang = lang; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
  r.onresult = function (e) {
    var res = e.results[e.results.length - 1];
    if (onPart) onPart(res[0].transcript);
    if (res.isFinal) { got = []; for (var i = 0; i < res.length; i++) got.push(res[i].transcript); }
  };
  r.onerror = function (e) { if (!ended) { ended = true; onDone(got.length ? got : null, e.error); } };
  r.onend = function () { if (!ended) { ended = true; onDone(got.length ? got : null, got.length ? null : 'nospeech'); } };
  REC = r;
  try { r.start(); } catch (e) { ended = true; onDone(null, 'start'); }
}
function stopListen() { try { if (REC) REC.stop(); } catch (e) {} }

/* ===== AI(設定に鍵があるときだけ・この端末から直接 Google へ) ===== */
function aiAsk(prompt, json) {
  var model = S.set.model || 'gemini-flash-lite-latest';
  var body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3 } };
  if (json) body.generationConfig.responseMimeType = 'application/json';
  return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': S.set.key }, body: JSON.stringify(body)
  }).then(function (r) { return r.json(); }).then(function (d) {
    if (d.error) throw new Error(d.error.message || 'AI のエラー');
    var t = ((((d.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
    return json ? JSON.parse(t) : t.trim();
  });
}
function aiWhy(c, heard) {
  return aiAsk('あなたは、50歳の日本人男性に英会話を教える先生です。\n' +
    '言いたかった英文: ' + c.en + '(意味: ' + c.ja + ')\n本人が声で言った英文(音声の聞き取り結果なので、聞きまちがいの場合もある): ' + heard + '\n' +
    '合っていて通じるなら「通じます」とだけ答えてください。\n' +
    'ちがうなら、なぜちがうのかを文法の理由で1〜2文、やさしい日本語で説明してください。専門用語を使うときは(かっこ)で短く説明。' +
    '聞きまちがいだと思われるときは、そう書いてください。最後に「→ 正しくは: 英文」を付けます。全体で120字以内。');
}
function aiMake(ja) {
  return aiAsk('あなたは、50歳の日本人男性の英会話を手伝う先生です。本人が英語で言いたいこと(日本語): 「' + ja + '」\n' +
    '1) まず、5歳の子にも分かる やさしい日本語に言いかえる(easy)。\n' +
    '2) それを、中学英語の短い文(できれば1文、長くても2文)にする(en)。50歳の大人の男性がふつうに使う言葉づかいで、教科書すぎず、くだけすぎない。\n' +
    '3) 言い方のコツを日本語でひとこと(tip、40字以内)。\n' +
    'JSON で {"easy": "...", "en": "...", "tip": "..."} だけを返してください。', true);
}

/* ===== 画面 ===== */
var $ = function (s) { return document.querySelector(s); };
var APP = $('#app');
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function h(html) { APP.innerHTML = html; APP.scrollTop = 0; window.scrollTo(0, 0); }
function bind(sel, fn) { var els = APP.querySelectorAll(sel); for (var i = 0; i < els.length; i++) els[i].addEventListener('click', fn); }

function stats() {
  var cards = allCards(), cores = cards.filter(function (c) { return c.kind === 'core'; });
  return {
    cores: cores.length,
    learned: cores.filter(function (c) { return st(c.id).box >= LEARNED; }).length,
    meat: cards.filter(function (c) { return c.kind === 'meat' && st(c.id).box >= LEARNED; }).length,
    meatOpen: cards.filter(function (c) { return c.kind === 'meat' && isOpen(c); }).length,
    own: S.own.length, days: S.days.length
  };
}

function home() {
  var s = stats(), t = today(), last = S.days.length ? S.days[S.days.length - 1] : null;
  var hello = !last ? 'はじめまして。まずは あいさつの「芯」から。' :
    last === t ? 'きょうも来ましたね。' : (t - last > 2 ? 'おかえりなさい。また来たのが いちばんえらい。' : 'こんにちは。きょうも少しだけ。');
  var steps = buildToday(false);
  h('<header class="top"><h1>🍖 肉付け英語</h1><button class="icon" id="bSet" aria-label="設定">⚙️</button></header>' +
    '<p class="hello">' + esc(hello) + '</p>' +
    '<button class="big primary" id="bToday">きょうの練習' + (steps.length ? '<small>' + steps.length + 'こ・約' + Math.max(1, Math.round(steps.length * 0.7)) + '分</small>' : '<small>きょうの分はおわり。おさらいもできます</small>') + '</button>' +
    '<button class="big sub" id="bMini">1分だけ<small>1つだけ言って おわり</small></button>' +
    '<div class="stats"><div><b>' + s.learned + '/' + s.cores + '</b>芯が口に入った</div><div><b>' + s.meat + '</b>肉付け</div><div><b>' + s.days + '</b>練習した日</div></div>' +
    (S.set.key ? '<button class="big own" id="bOwn">💬 言いたいことを英語に<small>日本語で言うと、言える英語にほどきます</small></button>' : '') +
    '<h2>場面</h2><div class="scenes">' + SCENES.map(function (sc) {
      return '<button class="scene' + (sc.soon ? ' soon' : '') + '" data-id="' + sc.id + '">' + sc.e + ' ' + esc(sc.n) + (sc.soon ? '<small>これから</small>' : '') + '</button>';
    }).join('') + (S.own.length ? '<button class="scene" data-id="own">💬 自分の文<small>' + S.own.length + '</small></button>' : '') + '</div>' +
    (!canListen() ? '<p class="warn">この画面では声の聞き取りが使えません。Android の Chrome で開いてください(「言えた/まだ」のボタンで練習はできます)。</p>' : ''));
  bind('#bToday', function () { var st2 = buildToday(false); if (!st2.length) st2 = review(); run(st2); });
  bind('#bMini', function () { var st2 = buildToday(true); if (!st2.length) st2 = review().slice(0, 1); run(st2); });
  bind('#bSet', settings);
  bind('#bOwn', ownMake);
  bind('.scene', function () { var id = this.dataset.id; if (id === 'own') ownList(); else { var sc = SCENES.filter(function (x) { return x.id === id; })[0]; if (!sc.soon) sceneView(sc); } });
}
function review() {                    // 今日の分がないときの おさらい(覚えたものから少し)
  return allCards().filter(function (c) { return st(c.id).seen; }).sort(function () { return Math.random() - 0.5; }).slice(0, 5)
    .map(function (c) { return { c: c, mode: 'recall', extra: true }; });
}

/* 場面の一覧: 芯と、その下の肉付け(まだのものは鍵) */
function sceneView(sc) {
  h('<header class="top"><button class="icon" id="bBack">←</button><h1>' + sc.e + ' ' + esc(sc.n) + '</h1><span></span></header>' +
    '<p class="hello">' + esc(sc.lead || '') + '</p>' +
    sc.cores.map(function (c0) {
      var c = card(c0, { kind: 'core', sc: sc }), s = st(c.id);
      return '<div class="tree"><button class="core" data-id="' + c.id + '"><span class="lv">' + dots(s.box) + '</span>' +
        '<span class="sc">' + esc(c.scene) + '</span>' + (c.type === 'reply' ? '<span class="they">相手「' + esc(c.they) + '」</span>' : '') +
        '<b>' + esc(c.en) + '</b><span class="ja">' + esc(c.ja) + '</span></button>' +
        '<div class="meats">' + (s.box >= LEARNED ? (c0.meat || []).map(function (m0) {
          var m = card(m0, { kind: 'meat', core: c0, sc: sc, sceneText: m0.when }), ms = st(m.id);
          return '<button class="meat" data-id="' + m.id + '">' + dots(ms.box) + ' ' + esc(m.en) + '<small>' + esc(m.when) + '</small></button>';
        }).join('') : '<span class="meat lock">🔒 肉付け ' + (c0.meat || []).length + 'こ — 芯が口に入ったら出てきます</span>') + '</div></div>';
    }).join(''));
  bind('#bBack', home);
  bind('.core, .meat', function () { var id = this.dataset.id; if (!id) return; var c = allCards().filter(function (x) { return x.id === id; })[0]; run([{ c: c, mode: 'learn', look: true }], function () { sceneView(sc); }); });
}
function dots(box) { var s = ''; for (var i = 1; i <= 4; i++) s += i <= box ? '●' : '○'; return '<span class="dots">' + s + '</span>'; }

/* ===== 練習 ===== */
var RUN = null;
function run(steps, after) {
  if (!steps.length) { home(); return; }
  RUN = { steps: steps, i: 0, okN: 0, after: after || null, retried: {} };
  var t = today(); if (S.days.indexOf(t) < 0) { S.days.push(t); save(); }
  step();
}
function step() {
  var R = RUN;
  if (R.i >= R.steps.length) { finish(); return; }
  var it = R.steps[R.i], c = it.c, learn = it.mode === 'learn';
  var head = learn ? (c.kind === 'core' ? '新しい芯' : c.kind === 'own' ? '自分の文' : '肉付け') : '思い出して言う';
  var reply = c.type === 'reply';
  h('<header class="top"><button class="icon" id="bQuit">×</button><div class="prog">' + (R.i + 1) + ' / ' + R.steps.length + '</div><span></span></header>' +
    '<div class="card">' +
    '<div class="tag ' + (learn ? 'new' : '') + '">' + head + '</div>' +
    '<p class="scene-t">' + esc(c.scene) + '</p>' +
    (reply ? '<button class="they-b" id="bThey">🔊 相手「' + esc(c.they) + '」</button>' : '') +
    (learn ? '<p class="en">' + esc(c.en) + '</p><p class="ja">' + esc(c.ja) + '</p>' :
      '<p class="ja big-ja">' + (reply ? 'なんと返す?' : '「' + esc(c.ja) + '」') + '</p><p class="en hidden" id="ans">' + esc(c.en) + '</p>') +
    (learn && c.range ? '<p class="range">👍 ' + esc(c.range) + '</p>' : '') +
    (learn && c.note ? '<p class="note">' + esc(c.note) + '</p>' : '') +
    (learn && c.tip ? '<p class="tip">🗣 ' + esc(c.tip) + '</p>' : '') +
    (learn && c.easy ? '<p class="note">やさしい日本語: ' + esc(c.easy) + '</p>' : '') +
    '<div class="row">' + (learn ? '<button class="btn" id="bHear">🔊 聞く</button><button class="btn" id="bSlow">🐢 ゆっくり</button>' :
      '<button class="btn" id="bHint">ヒント</button><button class="btn" id="bShow">答えを見る</button>') + '</div>' +
    '</div>' +
    '<div class="say">' +
    '<p class="heard" id="heard">' + (learn ? 'まねして言ってみましょう' : '英語で言ってみましょう') + '</p>' +
    '<button class="mic" id="bMic">🎤<small>押して話す</small></button>' +
    '<div class="row self"><button class="btn ghost" id="bSelfOk">言えた</button><button class="btn ghost" id="bSelfNg">まだ</button></div>' +
    '<div id="result"></div></div>');
  bind('#bQuit', function () { stopListen(); if (R.after) R.after(); else home(); });
  bind('#bHear', function () { speak(c.en); });
  bind('#bSlow', function () { speak(c.en, true); });
  bind('#bThey', function () { speak(c.they); });
  bind('#bHint', function () { $('#heard').textContent = 'ヒント: ' + c.en.replace(/([A-Za-z])([A-Za-z']*)/g, function (m, a, b) { return a + b.replace(/./g, '_'); }); });
  bind('#bShow', function () { reveal(); speak(c.en); });
  bind('#bMic', function () { mic(c, learn); });
  bind('#bSelfOk', function () { done(true, learn); });
  bind('#bSelfNg', function () { reveal(); speak(c.en); done(false, learn, true); });
  if (learn) setTimeout(function () { speak(c.en); }, 300);
  else if (reply) setTimeout(function () { speak(c.they); }, 300);
}
function reveal() { var a = $('#ans'); if (a) a.classList.remove('hidden'); }
function mic(c, learn) {
  var b = $('#bMic'), heard = $('#heard');
  if (b.classList.contains('on')) { stopListen(); return; }
  b.classList.add('on'); heard.textContent = '聞いています…';
  listen('en-US', function (part) { heard.textContent = part; }, function (list, err) {
    b.classList.remove('on');
    if (!list) {
      heard.textContent = err === 'not-allowed' || err === 'service-not-allowed' ? 'マイクが使えません。Chrome の設定でマイクを許可してください。' :
        err === 'nosr' ? 'ここでは声の聞き取りが使えません。「言えた/まだ」で進めてください。' : '聞き取れませんでした。もう一度どうぞ。';
      return;
    }
    S.said++; save();
    var r = judge(c, list);
    heard.textContent = '「' + r.heard + '」';
    showResult(c, r, learn);
  });
}
function showResult(c, r, learn) {
  var box = $('#result');
  if (r.ok) {
    var exact = r.target === norm(c.en);
    box.innerHTML = '<div class="ok">○ 通じます!' + (exact ? '' : '<small>この言い方でも大丈夫です。</small>') + '</div><button class="big primary" id="bNext">つぎへ</button>';
    reveal(); bind('#bNext', function () { done(true, learn); });
    return;
  }
  var why = explain(c, r);
  box.innerHTML = '<div class="ng">△ おしい' + (r.close ? '(あと少し)' : '') + '</div>' +
    '<div class="diff">' + diffHtml(norm(c.en), r.hn) + '</div>' +
    '<div class="why">' + why.map(function (w) { return '<p>💡 ' + esc(w) + '</p>'; }).join('') + '</div>' +
    (S.set.key ? '<button class="btn" id="bAi">🤖 AI先生に なぜ?をきく</button><div id="aiAns"></div>' : '') +
    '<div class="row"><button class="btn" id="bAgain">🎤 もう一度</button><button class="btn ghost" id="bSkip">あとでもう一度</button></div>';
  reveal(); speak(c.en);
  bind('#bAgain', function () { box.innerHTML = ''; mic(c, learn); });
  bind('#bSkip', function () { done(false, learn); });
  bind('#bAi', function () {
    var a = $('#aiAns'); a.innerHTML = '<p class="note">考えています…</p>';
    aiWhy(c, r.heard).then(function (t) { a.innerHTML = '<p class="ai">🤖 ' + esc(t) + '</p>'; })
      .catch(function (e) { a.innerHTML = '<p class="warn">AI に聞けませんでした(' + esc(e.message) + ')</p>'; });
  });
}
function diffHtml(target, heard) {      // 正しい文の言葉を並べ、言えていない言葉に色をつける
  var hw = heard.split(' ');
  return '<span class="lbl">正しくは</span> ' + target.split(' ').map(function (w) {
    return hw.indexOf(w) >= 0 ? '<span class="w ok">' + esc(w) + '</span>' : '<span class="w miss">' + esc(w) + '</span>';
  }).join(' ');
}
function done(ok, learn, quiet) {
  var R = RUN, it = R.steps[R.i], c = it.c, s = st(c.id), t = today();
  if (!it.look) {
    if (learn) {
      if (!s.seen) { s.seen = true; s.firstDay = t; S.newOn[t] = (S.newOn[t] || 0) + 1; }
      s.box = Math.max(s.box, 1); s.due = t + 1;
    } else if (!it.extra) {
      if (ok) { s.box = Math.min(INTERVALS.length - 1, s.box + 1); s.ok++; s.due = t + INTERVALS[s.box]; }
      else {
        s.ng++; s.box = Math.max(1, s.box - 1); s.due = t;
        if (!R.retried[c.id]) { R.retried[c.id] = true; R.steps.push({ c: c, mode: 'recall', again: true }); }
      }
    }
    if (it.mode === 'recall' && it.again && ok) s.due = t + 1;
  } else if (!s.seen) { s.seen = true; s.box = 1; s.due = t + 1; s.firstDay = t; }
  if (ok) R.okN++;
  save(); R.i++;
  if (quiet) setTimeout(step, 1400); else step();
}
function finish() {
  var R = RUN, s = stats();
  if (R.after) { R.after(); return; }
  var opened = allCards().filter(function (c) { return c.kind === 'meat' && isOpen(c) && !st(c.id).seen; }).length;
  h('<div class="done"><p class="big-e">🍖</p><h2>おつかれさまでした</h2>' +
    '<p>きょう言えた文: <b>' + R.okN + '</b></p>' +
    '<p>芯が口に入った: <b>' + s.learned + ' / ' + s.cores + '</b></p>' +
    (opened ? '<p class="range">新しい肉付けが ' + opened + 'こ 待っています(明日から1つずつ)</p>' : '') +
    '<button class="big primary" id="bHome">おわる</button></div>');
  bind('#bHome', home);
}

/* ===== 自分の文(AI) ===== */
function ownMake() {
  h('<header class="top"><button class="icon" id="bBack">←</button><h1>💬 言いたいこと</h1><span></span></header>' +
    '<p class="hello">英語で言いたいことを、日本語でふつうに言ってください。言える英語にほどきます。</p>' +
    '<textarea id="ja" rows="3" placeholder="例: 今日は仕事が忙しかった"></textarea>' +
    '<div class="row"><button class="btn" id="bJaMic">🎤 日本語で話す</button><button class="btn primary" id="bGo">英語にする</button></div><div id="out"></div>');
  bind('#bBack', home);
  bind('#bJaMic', function () {
    var b = this; b.textContent = '聞いています…';
    listen('ja-JP', function (p) { $('#ja').value = p; }, function (list) { b.textContent = '🎤 日本語で話す'; if (list) $('#ja').value = list[0]; });
  });
  bind('#bGo', function () {
    var ja = $('#ja').value.trim(); if (!ja) return;
    $('#out').innerHTML = '<p class="note">ほどいています…</p>';
    aiMake(ja).then(function (r) {
      $('#out').innerHTML = '<div class="card"><p class="note">やさしい日本語: ' + esc(r.easy) + '</p><p class="en">' + esc(r.en) + '</p>' +
        '<p class="tip">🗣 ' + esc(r.tip) + '</p><div class="row"><button class="btn" id="bH">🔊 聞く</button><button class="btn primary" id="bAdd">自分の文に入れる</button></div></div>';
      bind('#bH', function () { speak(r.en); });
      bind('#bAdd', function () {
        S.own.push({ id: 'o' + Date.now(), en: r.en, ja: ja, easy: r.easy, tip: r.tip, ok: [] }); save();
        $('#out').innerHTML = '<p class="range">入れました。きょうの練習に出てきます。</p>';
      });
    }).catch(function (e) { $('#out').innerHTML = '<p class="warn">うまくいきませんでした(' + esc(e.message) + ')</p>'; });
  });
}
function ownList() {
  h('<header class="top"><button class="icon" id="bBack">←</button><h1>💬 自分の文</h1><span></span></header>' +
    S.own.map(function (o, i) { return '<div class="tree"><button class="core" data-id="' + o.id + '"><span class="lv">' + dots(st(o.id).box) + '</span><span class="sc">' + esc(o.ja) + '</span><b>' + esc(o.en) + '</b></button><button class="del" data-i="' + i + '">消す</button></div>'; }).join(''));
  bind('#bBack', home);
  bind('.core', function () { var id = this.dataset.id; var c = allCards().filter(function (x) { return x.id === id; })[0]; run([{ c: c, mode: 'learn', look: true }], ownList); });
  bind('.del', function () { if (confirm('この文を消しますか?')) { S.own.splice(+this.dataset.i, 1); save(); ownList(); } });
}

/* ===== 設定(少しだけ) ===== */
function settings() {
  loadVoices();
  h('<header class="top"><button class="icon" id="bBack">←</button><h1>⚙️ 設定</h1><span></span></header>' +
    '<label>英語での名前<input id="sName" value="' + esc(S.set.name) + '"></label>' +
    '<label>声<select id="sVoice"><option value="">おまかせ(アメリカ英語)</option>' + VOICES.map(function (v) {
      return '<option' + (v.name === S.set.voice ? ' selected' : '') + ' value="' + esc(v.name) + '">' + esc(v.name + ' (' + v.lang + ')') + '</option>'; }).join('') + '</select></label>' +
    '<label>話す速さ <span id="rv">' + S.set.rate + '</span><input id="sRate" type="range" min="0.6" max="1.2" step="0.05" value="' + S.set.rate + '"></label>' +
    '<button class="btn" id="bTest">🔊 声のためし</button>' +
    '<h2>AI(なくても使えます)</h2>' +
    '<p class="note">Google の Gemini の鍵を入れると、「AI先生に なぜ?をきく」と「言いたいことを英語に」が使えます。鍵はこのスマホの中だけに保存し、Google 以外には送りません。使った分だけ、ご自分の Google の料金がかかります(1回 1円もしないくらい)。</p>' +
    '<label>Gemini の鍵<input id="sKey" type="password" autocomplete="off" value="' + esc(S.set.key) + '" placeholder="AIza…"></label>' +
    '<button class="btn" id="bAiTest">AI のためし</button><div id="aiT"></div>' +
    '<h2>記録</h2><button class="btn ghost" id="bReset">記録をぜんぶ消す</button>');
  bind('#bBack', function () { saveSet(); home(); });
  APP.querySelector('#sRate').addEventListener('input', function () { $('#rv').textContent = this.value; });
  bind('#bTest', function () { saveSet(); speak('Hi, how are you? Nice to meet you.'); });
  bind('#bAiTest', function () {
    saveSet(); var o = $('#aiT'); o.innerHTML = '<p class="note">ためしています…</p>';
    aiAsk('「こんにちは」を英語でひとことだけ。').then(function (t) { o.innerHTML = '<p class="range">使えます: ' + esc(t) + '</p>'; })
      .catch(function (e) { o.innerHTML = '<p class="warn">使えませんでした(' + esc(e.message) + ')</p>'; });
  });
  bind('#bReset', function () { if (confirm('練習の記録をぜんぶ消します。よろしいですか?')) { var set = S.set; localStorage.removeItem(KEY); S = load(); S.set = set; save(); home(); } });
}
function saveSet() {
  S.set.name = ($('#sName').value || 'Nobu').trim();
  S.set.voice = $('#sVoice').value; S.set.rate = +$('#sRate').value;
  S.set.key = $('#sKey').value.trim(); save();
}

home();
window.__S = S;
