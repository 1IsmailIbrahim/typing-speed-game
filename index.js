const words = [
  "Hello", "Programming", "Code", "Javascript", "Town", "Country", "Testing", "Youtube", "Linkedin", "Twitter",
  "Github", "Leetcode", "Internet", "Python", "Scala", "Destructuring", "Paradigm", "Styling", "Cascade", "Documentation",
  "Coding", "Funny", "Working", "Dependencies", "Task", "Runner", "Roles", "Test", "Rust", "Playing",
];

// seconds per word for each level
const lvls = { Easy: 5, Normal: 3, Hard: 2 };

const $ = (s) => document.querySelector(s);
const el = {
  levels: document.querySelectorAll("[data-level]"),
  lvl: $(".lvl"),
  seconds: $(".seconds"),
  time: $(".time"),
  got: $(".got"),
  total: $(".total"),
  fill: $(".timer-fill"),
  intro: $(".intro"),
  play: $(".play"),
  finish: $(".finish"),
  start: $(".start"),
  again: $(".again"),
  word: $(".the-word"),
  input: $(".input"),
  upcoming: $(".upcoming-words"),
  history: $(".history-list"),
  best: $(".best-value"),
};

let level = lvls[localStorage.getItem("level")] ? localStorage.getItem("level") : "Normal";
let queue = [];
let current = "";
let score = 0;
let total = 0;
let deadline = 0;
let allowed = 0;
let frame = 0;
let playing = false;

// split words by length: short ones are easy, long ones are hard
const wordsFor = (lvl) =>
  words.filter((w) => (lvl === "Easy" ? w.length < 5 : lvl === "Normal" ? w.length >= 5 && w.length <= 7 : w.length > 7));

const setLevel = (lvl) => {
  if (playing) return;
  level = lvl;
  localStorage.setItem("level", lvl);
  el.levels.forEach((b) => b.setAttribute("aria-checked", b.dataset.level === lvl));
  el.lvl.textContent = lvl.toLowerCase();
  el.seconds.textContent = lvls[lvl];
  el.time.textContent = lvls[lvl];
  total = wordsFor(lvl).length;
  el.total.textContent = total;
  el.got.textContent = 0;
  el.fill.style.transform = "scaleX(1)";
  renderUpcoming(wordsFor(lvl));
};

const renderUpcoming = (list) => {
  el.upcoming.innerHTML = "";
  for (const w of list) {
    const span = document.createElement("span");
    span.textContent = w;
    el.upcoming.append(span);
  }
  if (!list.length) el.upcoming.innerHTML = `<span class="muted">that was the last one</span>`;
};

// colour each letter as it gets typed
const renderWord = () => {
  const typed = el.input.value;
  el.word.innerHTML = "";
  [...current].forEach((ch, i) => {
    const span = document.createElement("span");
    span.textContent = ch;
    if (i < typed.length) span.className = typed[i].toLowerCase() === ch.toLowerCase() ? "ok" : "bad";
    else if (i === typed.length) span.className = "next";
    el.word.append(span);
  });
};

const show = (view) => {
  el.intro.hidden = view !== "intro";
  el.play.hidden = view !== "play";
  el.finish.hidden = view !== "finish";
};

const start = () => {
  playing = true;
  document.body.classList.add("is-playing");
  queue = [...wordsFor(level)].sort(() => Math.random() - 0.5);
  total = queue.length;
  score = 0;
  el.got.textContent = 0;
  el.total.textContent = total;
  show("play");
  nextWord(true);
};

const nextWord = (first = false) => {
  current = queue.shift();
  el.input.value = "";
  renderWord();
  renderUpcoming(queue);
  el.input.focus();
  allowed = (lvls[level] + (first ? 3 : 0)) * 1000;
  deadline = performance.now() + allowed;
  cancelAnimationFrame(frame);
  tick();
};

const tick = () => {
  const left = Math.max(0, deadline - performance.now());
  el.time.textContent = Math.ceil(left / 1000);
  el.fill.style.transform = `scaleX(${left / allowed})`;
  el.fill.classList.toggle("is-low", left < 1000);
  if (left <= 0) return end(false);
  frame = requestAnimationFrame(tick);
};

const end = (won) => {
  playing = false;
  cancelAnimationFrame(frame);
  document.body.classList.remove("is-playing");
  el.fill.style.transform = "scaleX(0)";
  el.finish.classList.toggle("is-won", won);
  $(".finish-tag").textContent = won ? "all words done" : "time's up";
  $(".finish-got").textContent = score;
  $(".finish-total").textContent = total;
  $(".finish-text").textContent = won
    ? `Clean run on ${level.toLowerCase()}. Try a harder level next.`
    : `The word was “${current}”. ${score ? `You got ${score} before the clock ran out.` : "Shake it off and go again."}`;
  saveScore(score);
  renderHistory();
  show("finish");
  el.again.focus();
};

el.input.addEventListener("input", () => {
  if (!playing) return;
  renderWord();
  // move on as soon as the word is right
  if (el.input.value.trim().toLowerCase() === current.toLowerCase()) {
    score++;
    el.got.textContent = score;
    el.word.classList.remove("is-hit");
    void el.word.offsetWidth;
    el.word.classList.add("is-hit");
    queue.length ? nextWord() : end(true);
  }
});

el.input.addEventListener("paste", (e) => e.preventDefault());
el.input.addEventListener("drop", (e) => e.preventDefault());
el.start.addEventListener("click", start);
el.again.addEventListener("click", () => {
  setLevel(level);
  start();
});
el.levels.forEach((b) => b.addEventListener("click", () => setLevel(b.dataset.level)));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && playing) {
    playing = false;
    cancelAnimationFrame(frame);
    document.body.classList.remove("is-playing");
    setLevel(level);
    show("intro");
  } else if (e.key === "Enter" && !playing && !e.target.closest("button")) {
    el.finish.hidden ? start() : el.again.click();
  }
});

/* scores */

function saveScore(got) {
  const list = JSON.parse(localStorage.getItem("scores") || "[]");
  list.push({ Date: new Date(), Score: `[${got}] From [${total}]`, Level: level, got, total });
  localStorage.setItem("scores", JSON.stringify(list));
}

function renderHistory() {
  const list = JSON.parse(localStorage.getItem("scores") || "[]");
  // older saves only have the text score, so read the numbers out of it
  const parse = (s) => {
    if (typeof s.got === "number") return s;
    const m = String(s.Score).match(/\[(\d+)\] From \[(\d+)\]/);
    return { ...s, got: m ? +m[1] : 0, total: m ? +m[2] : 0 };
  };
  const games = list.map(parse);
  const best = games.reduce((b, g) => (g.total && g.got / g.total > (b ? b.got / b.total : -1) ? g : b), null);
  el.best.textContent = best ? `${best.got}/${best.total}` : "–";
  el.history.innerHTML = games.length
    ? games
        .slice(-5)
        .reverse()
        .map((g) => {
          const d = new Date(g.Date);
          const when = isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
          const pct = g.total ? Math.round((g.got / g.total) * 100) : 0;
          return `<li><span class="h-level">${String(g.Level).toLowerCase()}</span><span class="h-bar"><span style="width:${pct}%"></span></span><span class="h-score">${g.got}/${g.total}</span><span class="h-date">${when}</span></li>`;
        })
        .join("")
    : `<li class="muted">no games yet</li>`;
}

setLevel(level);
renderHistory();
