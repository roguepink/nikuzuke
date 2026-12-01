"""肉付け英語の確認: 判定(合っている/間違い)と説明、画面の流れを、偽物の耳で試す。
   python3 tools/test.py   (Mac の Chrome を音なしで使う)"""
import threading, http.server, socketserver, functools, os, json, sys
from playwright.sync_api import sync_playwright
d = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(d, '_check'); os.makedirs(out, exist_ok=True)
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=d); h.log_message = lambda *a, **k: None
srv = socketserver.TCPServer(('127.0.0.1', 0), h); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
FAKE = """
window.__heard = ['hi how are you'];
window.SpeechRecognition = window.webkitSpeechRecognition = function(){ var self=this; this.start=function(){ setTimeout(function(){
  var alts = window.__heard.map(function(t){ return {transcript:t}; }); var res = alts; res.isFinal = true;
  self.onresult && self.onresult({results:[res]}); self.onend && self.onend(); }, 50); }; this.stop=function(){}; };
"""
fails = 0
def check(name, cond, extra=''):
    global fails
    print(('○ ' if cond else '× ') + name, extra)
    if not cond: fails += 1
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args=['--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.add_init_script(FAKE)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(400)
    # 1) すべてのカードで: 正解そのもの・ok の言い方が通るか
    r = pg.evaluate("""()=>{ var bad=[]; allCards().forEach(function(c){ [c.en].concat(c.ok||[]).forEach(function(t){ var j=judge(c,[t]); if(!j.ok) bad.push(c.id+': '+t); }); }); return {n: allCards().length, bad: bad}; }""")
    check('正解の言い方は全部とおる(%d枚)' % r['n'], not r['bad'], r['bad'][:5])
    # 2) よくある間違いは とおらず、説明が出るか
    cases = [('a1','how you are'),('a1','hi how you'),('a3','nice meet you'),('a3','nice to see you'),('a4','thank'),('a5','welcome'),('a8','have good day'),('a9','me too'),('a6','excuse'),('a1','hi are how you')]
    for cid, said in cases:
        r = pg.evaluate("""([cid,said])=>{ var c=allCards().filter(function(x){return x.id===cid})[0]; var j=judge(c,[said]); return {ok:j.ok, why: j.ok?[]:explain(c,j)}; }""", [cid, said])
        check(f'間違い「{said}」→ とおらない・説明あり', (not r['ok']) and len(r['why']) > 0, (r['why'] or [''])[0][:60])
    # 3) 聞き取りの小さなゆれは とおるか(4語以上で1語ちがい・大事な言葉以外)
    r = pg.evaluate("""()=>{ var c=allCards().filter(function(x){return x.id==='a1'})[0]; return judge(c,['hi how are you today']).ok; }""")
    check('「hi how are you today」(1語多い)はとおる', r)
    # 4) 画面の流れ: きょうの練習 → 新しい芯(a1) → マイク → ○ → つぎへ
    pg.click('#bToday'); pg.wait_for_timeout(300)
    check('きょうの練習の最初は「新しい芯」', 'Hi, how are you?' in pg.inner_text('.card'))
    pg.screenshot(path=f'{out}/learn.png')
    pg.click('#bMic'); pg.wait_for_timeout(300)
    check('声で言うと「通じます」', '通じます' in pg.inner_text('#result'))
    pg.screenshot(path=f'{out}/ok.png')
    pg.click('#bNext'); pg.wait_for_timeout(300)
    # 2つめ(新しい芯 a2: 返事)で、わざと間違える
    pg.evaluate("window.__heard=['thanks good and you']"); pg.click('#bMic'); pg.wait_for_timeout(300)
    check('返事をわざと間違えると「おしい」と説明', 'おしい' in pg.inner_text('#result') and '💡' in pg.inner_text('#result'), pg.inner_text('.why')[:60] if pg.query_selector('.why') else '')
    pg.screenshot(path=f'{out}/ng.png')
    pg.click('#bSkip'); pg.wait_for_timeout(300); print('  エラー途中:', errs[:2])
    check('練習のおわりの画面', 'おつかれさま' in pg.inner_text('#app'), pg.inner_text('#app')[:120].replace('\n',' '))
    # 5) 次の日: 復習(思い出して言う)が出て、a1 を2日言えたら肉付けが開く
    pg.evaluate("""()=>{ for (var k in S.cards){ S.cards[k].due -= 1; } S.days=S.days.map(function(d){return d-1}); var t=today(); S.newOn={}; save(); }""")
    pg.click('#bHome'); pg.wait_for_timeout(200); pg.click('#bToday'); pg.wait_for_timeout(300)
    check('次の日は「思い出して言う」から', '思い出して言う' in pg.inner_text('.card'))
    pg.screenshot(path=f'{out}/recall.png')
    pg.evaluate("window.__heard=['hi how are you','good thanks and you']")
    for i in range(6):
        if not pg.query_selector('#bMic'): break
        pg.click('#bMic'); pg.wait_for_timeout(250)
        if pg.query_selector('#bNext'): pg.click('#bNext')
        elif pg.query_selector('#bSkip'): pg.click('#bSkip')
        pg.wait_for_timeout(250)
    r = pg.evaluate("[st('a1').box, isOpen(allCards().filter(function(x){return x.id==='a1m1'})[0])]")
    check('a1 を2日言えたら、a1 の肉付けが開く', r[0] >= 2 and r[1], r)
    pg.reload(); pg.wait_for_timeout(400)
    pg.click('.scene[data-id="aisatsu"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/scene.png', full_page=True)
    pg.click('#bBack'); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/home.png')
    pg.click('#bSet'); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/settings.png')
    check('エラーなし', not errs, errs[:3])
    b.close()
print('ぜんぶ ○' if not fails else f'× が {fails} こ')
sys.exit(1 if fails else 0)
