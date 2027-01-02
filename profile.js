// あそぶ人・いまのレベル・記録。すべて このブラウザの中（localStorage）だけに保存する。
// 年齢は「はじめのレベル」を決めるだけ。あとは成績で レベルが 上がり下がりする。
const Kids = (() => {
  const PRE = "kids:";
  // need = あそべるように なる 条件（その教材の ステージを いくつ クリアするか）
  // start = { 年齢: その年齢からの はじめのレベル（0が いちばん やさしい） }
  const GAMES = {
    "pairs": { name: "おなじの どれかな", start: { 5: 0, 6: 1, 7: 2 } },
    "make-ten": { name: "10を つくろう", start: { 5: 0, 6: 1, 7: 3, 8: 4 } },
    "clock": { name: "とけいを よもう", start: { 5: 0, 7: 1, 8: 2 } },
    "money-count": { name: "おかね：いくらかな？", start: { 5: 0, 7: 1, 8: 3 } },
    "money-shop": { name: "おかね：おかいもの", start: { 5: 0, 7: 1, 8: 3 } },
    "story": { name: "ぶんしょうもんだい", start: { 5: 0, 8: 1 } },
    "words": { name: "ことばづくり", start: { 5: 0, 6: 1, 7: 3, 8: 4 } },
    "robot": { name: "やじるしロボット", start: { 5: 0, 6: 3, 7: 6, 8: 10 } },
    "robot-if": { name: "ロボットに めいれい", start: { 5: 0 }, need: { game: "robot", stages: 20 } },
  };
  const LOG_MAX = 200;

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(PRE + key)) ?? fallback; } catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(PRE + key, JSON.stringify(value)); return true; } catch { return false; }
  }

  const list = () => load("list", []);
  const current = () => list().find(p => p.id === load("current", null)) || null;
  const select = id => save("current", id);
  function add(name, age) {
    const id = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    return save("list", [...list(), { id, name, age }]) && select(id);
  }
  const update = (id, name, age) => save("list", list().map(p => p.id === id ? { id, name, age } : p));
  function remove(id) {
    save("list", list().filter(p => p.id !== id));
    if (load("current", null) === id) save("current", null);
    try { localStorage.removeItem(PRE + "data:" + id); } catch {}
  }

  // 名前を えらんでいないときは guest として 記録する
  const dataKey = () => "data:" + (current()?.id || "guest");
  const data = () => ({ levels: {}, best: {}, log: [], ...load(dataKey(), {}) });
  function change(edit) {
    const d = data();
    edit(d);
    save(dataKey(), d);
  }

  function level(game, count = Infinity) {
    let lv = data().levels[game];
    if (lv === undefined) {
      const age = current()?.age ?? 0;
      lv = 0;
      for (const [from, n] of Object.entries(GAMES[game].start)) if (age >= from) lv = n;
    }
    return Math.min(lv, count - 1);
  }
  // あそべるまでに あと いくつ クリアするか（0なら あそべる）。もう あそんだことが あれば しめない
  function locked(game) {
    const { need } = GAMES[game], keys = Object.keys(data().best);
    if (!need || keys.some(k => k.startsWith(game + ":"))) return 0;
    return Math.max(0, need.stages - keys.filter(k => k.startsWith(need.game + ":")).length);
  }
  const setLevel = (game, lv) => change(d => { d.levels[game] = lv; });
  const best = (game, lv) => data().best[`${game}:${lv}`];
  function record(game, lv, score, text, fewer) {
    change(d => {
      const key = `${game}:${lv}`, old = d.best[key];
      d.best[key] = old === undefined ? score : fewer ? Math.min(old, score) : Math.max(old, score);
      d.log = [{ t: Date.now(), g: game, lv, text }, ...d.log].slice(0, LOG_MAX);
    });
  }

  function button(text, className, onclick) {
    const b = document.createElement("button");
    b.className = className;
    b.textContent = text;
    b.onclick = onclick;
    return b;
  }

  // レベルえらび。いまのレベルに しるしを つける
  function drawLevels(box, game, levels, bestText, start) {
    const now = level(game, levels.length);
    box.innerHTML = "";
    levels.forEach((lv, i) => {
      const b = button(`${i + 1}. ${lv.name}`, "big" + (i === now ? "" : " plain"), () => start(i));
      const score = best(game, i);
      const notes = [i === now && "★ いまの レベル", lv.note, score !== undefined && bestText(score)].filter(Boolean);
      const small = document.createElement("small");
      small.textContent = notes.join("　");
      b.append(small);
      box.append(b);
    });
  }

  // けっか。up なら つぎのレベル、down なら ひとつ まえのレベルを すすめる
  function finish(box, o) {
    const last = o.levels.length - 1, now = level(o.game, o.levels.length);
    record(o.game, o.lv, o.score, o.log, o.fewer);
    let next = o.lv, text = "もういちど やってみよう";
    if (o.up) {
      next = Math.min(o.lv + 1, last);
      if (next > now) setLevel(o.game, next);
      text = next > now ? "⭐ レベルアップ！ ⭐" : o.lv === last ? "いちばん むずかしい レベルも できたね！" : "よく できました！";
    } else if (o.down && o.lv > 0) {
      next = o.lv - 1;
      if (o.lv === now) setLevel(o.game, next);
      text = "ひとつ まえの レベルで れんしゅうしてみよう";
    }
    box.innerHTML = "";
    const h = document.createElement("h1"), p = document.createElement("p"), m = document.createElement("p");
    h.textContent = o.title;
    p.textContent = o.text(best(o.game, o.lv));
    m.textContent = text;
    p.style.fontSize = "22px";
    m.style.cssText = "font-size:24px;font-weight:bold";
    box.append(h, p, m,
      button(next === o.lv ? "もういちど" : `つぎへ：${next + 1}. ${o.levels[next].name}`, "big", () => o.start(next)),
      button("えらびなおす", "big plain", o.back));
  }

  // 教材の 右上に、だれの 記録に なるかを 出す
  const home = new URL(".", document.currentScript.src);
  document.addEventListener("DOMContentLoaded", () => {
    const who = current();
    if (!who || document.body.dataset.noBadge !== undefined) return;
    const a = document.createElement("a");
    a.className = "who";
    a.href = home + "index.html";
    a.textContent = who.name;
    a.setAttribute("aria-label", `${who.name}さんが あそんでいます`);
    document.body.append(a);
  });

  return { GAMES, list, current, select, add, update, remove, data, change, level, locked, setLevel, best, record, drawLevels, finish };
})();
