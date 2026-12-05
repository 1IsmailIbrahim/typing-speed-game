// words for classic mode, split by length into levels
const words = [
  "Hello", "Programming", "Code", "Javascript", "Town", "Country", "Testing", "Youtube", "Linkedin", "Twitter",
  "Github", "Leetcode", "Internet", "Python", "Scala", "Destructuring", "Paradigm", "Styling", "Cascade", "Documentation",
  "Coding", "Funny", "Working", "Dependencies", "Task", "Runner", "Roles", "Test", "Rust", "Playing",
];

// everyday words for timed mode
const common = (
  "the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us " +
  "small fast light code bug fix test ship build plan read write learn page line file data home city road water paper music story table window green little again place right great still every never before around might while same thought those found house world school night point river under show where world help hand open close keep start begin turn answer move live short long early often until while"
).split(" ").filter(Boolean);

const quotes = {
  short: [
    "Small steps every day add up to big changes.",
    "Write code for the next person who reads it.",
    "Coffee first, then the hard bug.",
    "Good names save more time than clever tricks.",
    "Ship it, learn from it, then make it better.",
    "Every expert was once a beginner who kept going.",
  ],
  long: [
    "The best way to learn a new language is to build something small with it, break it on purpose, and then fix it again.",
    "A clean commit history tells the story of a project better than any document written after the fact.",
    "When a test fails, read the message slowly; most of the time the answer is already sitting right there.",
    "Typing fast is nice, but typing accurately is what really saves time, because every mistake has to be fixed later.",
    "Design is not only how something looks; it is also how it behaves when someone is tired, distracted, or in a hurry.",
  ],
};

// seconds per word in classic mode
const lvls = { Easy: 5, Normal: 3, Hard: 2 };

const $ = (s) => document.querySelector(s);
const el = {
  time: $(".time"), wpm: $(".wpm"), acc: $(".acc"), got: $(".got"), total: $(".total"), streak: $(".streak"),
  fill: $(".timer-fill"), intro: $(".intro"), introText: $(".intro-text"), start: $(".start"), again: $(".again"),
  classic: $(".play-classic"), stream: $(".play-stream"), hint: $(".play-hint"), finish: $(".finish"),
  word: $(".the-word"), input: $(".input"), streamBox: $(".stream"), inner: $(".stream-inner"), streamInput: $(".stream-input"),
  focusNote: $(".focus-note"), upcoming: $(".upcoming"), upcomingWords: $(".upcoming-words"), history: $(".history-list"), best: $(".best-value"),
};

const saved = JSON.parse(localStorage.getItem("typing-settings") || "{}");
const settings = {
  mode: ["classic", "timed", "quote"].includes(saved.mode) ? saved.mode : "classic",
  level: lvls[saved.level] ? saved.level : lvls[localStorage.getItem("level")] ? localStorage.getItem("level") : "Normal",
  duration: [15, 30, 60].includes(saved.duration) ? saved.duration : 30,
  length: saved.length === "long" ? "long" : "short",
};

// one object holds the whole round, so a restart is just a new object
let run = null;
let frame = 0;
// short pause after a run ends so a key still being typed doesn't restart it
let calmUntil = 0;

const variant = () => (settings.mode === "classic" ? settings.level.toLowerCase() : settings.mode === "timed" ? `${settings.duration}s` : settings.length);
const modeKey = () => `${settings.mode}-${variant()}`;
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((p) => p[1]);
const wordsFor = (lvl) => words.filter((w) => (lvl === "Easy" ? w.length < 5 : lvl === "Normal" ? w.length >= 5 && w.length <= 7 : w.length > 7));

/* settings */

const markSettings = () => {
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", b.dataset.mode === settings.mode));
  document.querySelectorAll("[data-level]").forEach((b) => b.setAttribute("aria-checked", b.dataset.level === settings.level));
  document.querySelectorAll("[data-duration]").forEach((b) => b.setAttribute("aria-checked", +b.dataset.duration === settings.duration));
  document.querySelectorAll("[data-length]").forEach((b) => b.setAttribute("aria-checked", b.dataset.length === settings.length));
  document.querySelectorAll(".sub").forEach((s) => (s.hidden = s.dataset.for !== settings.mode));
  document.body.dataset.gameMode = settings.mode;
};

const change = (key, value) => {
  if (run?.active) return;
  settings[key] = value;
  localStorage.setItem("typing-settings", JSON.stringify(settings));
  idle();
};

document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => change("mode", b.dataset.mode)));
document.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => change("level", b.dataset.level)));
document.querySelectorAll("[data-duration]").forEach((b) => b.addEventListener("click", () => change("duration", +b.dataset.duration)));
document.querySelectorAll("[data-length]").forEach((b) => b.addEventListener("click", () => change("length", b.dataset.length)));

/* views */

const show = (view) => {
  el.intro.hidden = view !== "intro";
  el.classic.hidden = !(view === "play" && settings.mode === "classic");
  el.stream.hidden = !(view === "play" && settings.mode !== "classic");
  el.hint.hidden = view !== "play";
  el.finish.hidden = view !== "finish";
  el.upcoming.hidden = settings.mode !== "classic";
};

const introCopy = {
  classic: () => `You get <strong>${lvls[settings.level]} seconds</strong> per word on <strong>${settings.level.toLowerCase()}</strong>. The first word gets 3 extra. Miss the clock once and it's over.`,
  timed: () => `Type as many words as you can in <strong>${settings.duration} seconds</strong>. The clock starts on your first key.`,
  quote: () => `Type one <strong>${settings.length}</strong> quote from start to finish. Speed and accuracy both count.`,
};

// back to the start screen for the current settings
function idle() {
  cancelAnimationFrame(frame);
  run = null;
  document.body.classList.remove("is-playing");
  markSettings();
  el.introText.innerHTML = introCopy[settings.mode]();
  el.time.textContent = settings.mode === "classic" ? lvls[settings.level] : settings.mode === "timed" ? settings.duration : 0;
  el.wpm.textContent = 0;
  el.acc.textContent = 100;
  el.streak.textContent = 0;
  el.got.textContent = 0;
  el.total.textContent = wordsFor(settings.level).length;
  el.fill.style.transform = "scaleX(1)";
  el.fill.classList.remove("is-low");
  renderUpcoming(wordsFor(settings.level));
  showBest();
  show("intro");
}

const newRun = () => ({
  active: true,
  keys: 0,
  correctKeys: 0,
  errors: 0,
  streak: 0,
  bestStreak: 0,
  startedAt: 0,
  // classic
  queue: [],
  current: "",
  score: 0,
  total: 0,
  deadline: 0,
  allowed: 0,
  doneChars: 0,
  // timed and quote
  target: "",
  typed: "",
  spans: [],
  wordOk: true,
});

function start() {
  cancelAnimationFrame(frame);
  run = newRun();
  document.body.classList.add("is-playing");
  show("play");
  if (settings.mode === "classic") startClassic();
  else startStream();
}

/* live numbers */

const elapsed = () => (run.startedAt ? (performance.now() - run.startedAt) / 1000 : 0);

const wpmNow = () => {
  const mins = Math.max(elapsed(), 1) / 60;
  const chars = settings.mode === "classic" ? run.doneChars : correctChars();
  return Math.round(chars / 5 / mins);
};

const accNow = () => (run.keys ? Math.round((run.correctKeys / run.keys) * 100) : 100);

const liveStats = () => {
  el.wpm.textContent = run.startedAt ? wpmNow() : 0;
  el.acc.textContent = accNow();
  el.streak.textContent = run.streak;
};

/* classic mode */

function startClassic() {
  run.queue = shuffle(wordsFor(settings.level));
  run.total = run.queue.length;
  el.total.textContent = run.total;
  el.got.textContent = 0;
  run.startedAt = performance.now();
  nextWord(true);
}

const renderUpcoming = (list) => {
  el.upcomingWords.innerHTML = "";
  for (const w of list) {
    const span = document.createElement("span");
    span.textContent = w;
    el.upcomingWords.append(span);
  }
  if (!list.length) el.upcomingWords.innerHTML = `<span class="muted">that was the last one</span>`;
};

// colour each letter as it gets typed
const renderWord = () => {
  const typed = el.input.value;
  el.word.innerHTML = "";
  [...run.current].forEach((ch, i) => {
    const span = document.createElement("span");
    span.textContent = ch;
    if (i < typed.length) span.className = typed[i].toLowerCase() === ch.toLowerCase() ? "ok" : "bad";
    else if (i === typed.length) span.className = "next";
    el.word.append(span);
  });
};

function nextWord(first = false) {
  run.current = run.queue.shift();
  el.input.value = "";
  renderWord();
  renderUpcoming(run.queue);
  el.input.focus();
  run.allowed = (lvls[settings.level] + (first ? 3 : 0)) * 1000;
  run.deadline = performance.now() + run.allowed;
  cancelAnimationFrame(frame);
  classicTick();
}

function classicTick() {
  if (!run?.active) return;
  const left = Math.max(0, run.deadline - performance.now());
  el.time.textContent = Math.ceil(left / 1000);
  el.fill.style.transform = `scaleX(${left / run.allowed})`;
  el.fill.classList.toggle("is-low", left < 1000);
  liveStats();
  if (left <= 0) return finish(false);
  frame = requestAnimationFrame(classicTick);
}

el.input.addEventListener("input", (e) => {
  if (!run?.active || settings.mode !== "classic") return;
  const typed = el.input.value;
  // count the key that was just added
  if (e.inputType?.startsWith("insert") && typed.length) {
    run.keys++;
    const i = typed.length - 1;
    if ((typed[i] || "").toLowerCase() === (run.current[i] || "").toLowerCase()) run.correctKeys++;
    else run.errors++;
  }
  renderWord();
  if (typed.trim().toLowerCase() === run.current.toLowerCase()) {
    run.score++;
    run.streak++;
    run.bestStreak = Math.max(run.bestStreak, run.streak);
    run.doneChars += run.current.length + 1;
    el.got.textContent = run.score;
    el.word.classList.remove("is-hit");
    void el.word.offsetWidth;
    el.word.classList.add("is-hit");
    run.queue.length ? nextWord() : finish(true);
  }
});

/* timed and quote modes */

const correctChars = () => {
  let n = 0;
  for (let i = 0; i < run.typed.length; i++) if (run.typed[i] === run.target[i]) n++;
  return n;
};

const appendText = (text) => {
  const frag = document.createDocumentFragment();
  let word = document.createElement("span");
  word.className = "w";
  for (const ch of text) {
    const span = document.createElement("span");
    span.className = "c";
    span.textContent = ch;
    word.append(span);
    run.spans.push(span);
    // keep each word together when the line wraps
    if (ch === " ") {
      frag.append(word);
      word = document.createElement("span");
      word.className = "w";
    }
  }
  if (word.childNodes.length) frag.append(word);
  el.inner.append(frag);
  run.target += text;
};

const randomWords = (n) => Array.from({ length: n }, () => common[Math.floor(Math.random() * common.length)]).join(" ") + " ";

function startStream() {
  el.inner.innerHTML = "";
  el.inner.style.transform = "";
  if (settings.mode === "timed") appendText(randomWords(80));
  else {
    const list = quotes[settings.length];
    appendText(list[Math.floor(Math.random() * list.length)]);
  }
  markCaret();
  el.time.textContent = settings.mode === "timed" ? settings.duration : 0;
  el.fill.style.transform = settings.mode === "timed" ? "scaleX(1)" : "scaleX(0)";
  el.streamInput.value = "";
  el.streamInput.focus();
}

const markCaret = () => {
  run.spans.forEach((s) => s.classList.remove("caret"));
  const span = run.spans[run.typed.length];
  if (span) span.classList.add("caret");
  // keep the current line as the second visible line
  if (span) {
    const lineH = parseFloat(getComputedStyle(el.inner).lineHeight);
    const top = span.offsetTop;
    el.inner.style.transform = `translateY(${-Math.max(0, top - lineH)}px)`;
  }
};

function typeChar(ch) {
  if (!run?.active) return;
  if (!run.startedAt) {
    run.startedAt = performance.now();
    streamTick();
  }
  const i = run.typed.length;
  if (i >= run.target.length) return;
  const expected = run.target[i];
  const good = ch === expected;
  run.keys++;
  if (good) run.correctKeys++;
  else {
    run.errors++;
    run.wordOk = false;
  }
  run.typed += ch;
  run.spans[i].classList.add(good ? "ok" : "bad");
  if (!good && expected === " ") run.spans[i].classList.add("bad-space");

  // a word counts for the streak once its trailing space is typed
  if (expected === " " || i === run.target.length - 1) {
    if (run.wordOk && good) {
      run.streak++;
      run.bestStreak = Math.max(run.bestStreak, run.streak);
    } else run.streak = 0;
    run.wordOk = true;
  }

  if (settings.mode === "timed" && run.target.length - run.typed.length < 120) appendText(randomWords(30));
  markCaret();
  liveStats();
  if (settings.mode === "quote" && run.typed.length === run.target.length) finish(true);
}

function backspace(word = false) {
  if (!run?.active || !run.typed.length) return;
  do {
    const i = run.typed.length - 1;
    run.spans[i].classList.remove("ok", "bad", "bad-space");
    run.typed = run.typed.slice(0, -1);
  } while (word && run.typed.length && run.target[run.typed.length - 1] !== " ");
  run.wordOk = true;
  markCaret();
}

function streamTick() {
  if (!run?.active) return;
  const t = elapsed();
  if (settings.mode === "timed") {
    const left = Math.max(0, settings.duration - t);
    el.time.textContent = Math.ceil(left);
    el.fill.style.transform = `scaleX(${left / settings.duration})`;
    el.fill.classList.toggle("is-low", left < 3);
    if (left <= 0) return finish(true);
  } else {
    el.time.textContent = Math.floor(t);
    el.fill.style.transform = `scaleX(${run.typed.length / run.target.length})`;
  }
  liveStats();
  frame = requestAnimationFrame(streamTick);
}

el.streamInput.addEventListener("input", () => {
  // the hidden input is only a channel for keystrokes
  const value = el.streamInput.value;
  el.streamInput.value = "";
  for (const ch of value) typeChar(ch);
});

el.streamInput.addEventListener("keydown", (e) => {
  if (e.key === "Backspace") {
    e.preventDefault();
    backspace(e.ctrlKey || e.altKey);
  }
});

el.streamInput.addEventListener("blur", () => (el.focusNote.hidden = !run?.active));
el.streamInput.addEventListener("focus", () => (el.focusNote.hidden = true));
el.stream.addEventListener("click", () => el.streamInput.focus());

for (const input of [el.input, el.streamInput]) {
  input.addEventListener("paste", (e) => e.preventDefault());
  input.addEventListener("drop", (e) => e.preventDefault());
}

/* finish and scores */

function finish(completed) {
  if (!run?.active) return;
  run.active = false;
  cancelAnimationFrame(frame);
  document.body.classList.remove("is-playing");
  if (settings.mode === "classic") el.fill.style.transform = "scaleX(0)";

  const wpm = run.startedAt ? wpmNow() : 0;
  const acc = accNow();
  const wordsDone = settings.mode === "classic" ? run.score : run.typed.split(" ").filter((w, i, all) => w && (i < all.length - 1 || completed)).length;
  const won = settings.mode === "classic" ? completed : true;

  $(".finish-wpm").textContent = wpm;
  $(".f-acc").textContent = `${acc}%`;
  $(".f-label").textContent = settings.mode === "classic" ? "score" : "words";
  $(".f-words").textContent = settings.mode === "classic" ? `${run.score}/${run.total}` : wordsDone;
  $(".f-streak").textContent = run.bestStreak;
  $(".f-errors").textContent = run.errors;

  const pb = saveBest(wpm, acc, won);
  const tag = $(".finish-tag");
  el.finish.classList.toggle("is-won", won);
  tag.textContent = pb ? "new personal best" : settings.mode === "classic" ? (won ? "all words done" : "time's up") : settings.mode === "timed" ? "time's up" : "quote done";
  $(".finish-text").textContent =
    settings.mode === "classic" && !won
      ? `The word was “${run.current}”. ${run.score ? `You got ${run.score} before the clock ran out.` : "Shake it off and go again."}`
      : acc < 90
        ? "Fast hands. Slow down a touch and the accuracy will follow."
        : `Steady work on ${settings.mode} ${variant()}.`;

  saveScore(wpm, acc);
  renderHistory();
  showBest();
  show("finish");
  calmUntil = performance.now() + 700;
  el.streamInput.blur();
  el.input.blur();
  el.again.disabled = true;
  setTimeout(() => {
    el.again.disabled = false;
    if (!run?.active) el.again.focus();
  }, 700);
}

const bests = () => JSON.parse(localStorage.getItem("typing-bests") || "{}");

function saveBest(wpm, acc, won) {
  if (!won || !wpm) return false;
  const all = bests();
  const prev = all[modeKey()];
  if (prev && prev.wpm >= wpm) return false;
  all[modeKey()] = { wpm, acc, date: new Date() };
  localStorage.setItem("typing-bests", JSON.stringify(all));
  return true;
}

const showBest = () => {
  const b = bests()[modeKey()];
  el.best.textContent = b ? `${b.wpm} wpm` : "–";
};

function saveScore(wpm, acc) {
  const list = JSON.parse(localStorage.getItem("scores") || "[]");
  list.push({ Date: new Date(), mode: settings.mode, variant: variant(), wpm, acc, got: run.score, total: run.total, Level: settings.level });
  localStorage.setItem("scores", JSON.stringify(list.slice(-50)));
}

function renderHistory() {
  const list = JSON.parse(localStorage.getItem("scores") || "[]");
  const games = list.slice(-5).reverse();
  el.history.innerHTML = games.length
    ? games
        .map((g) => {
          // older saves only kept a "[x] From [y]" score
          const label = g.mode ? `${g.mode} ${g.variant}` : `classic ${String(g.Level).toLowerCase()}`;
          const wpm = typeof g.wpm === "number" ? g.wpm : null;
          const d = new Date(g.Date);
          const when = isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
          const pct = wpm === null ? 0 : Math.min(100, Math.round((wpm / 100) * 100));
          return `<li><span class="h-level">${label}</span><span class="h-bar"><span style="width:${pct}%"></span></span><span class="h-score">${wpm === null ? g.Score : `${wpm} wpm`}</span><span class="h-date">${g.acc != null ? `${g.acc}%` : when}</span></li>`;
        })
        .join("")
    : `<li class="muted">no games yet</li>`;
}

/* keys */

el.start.addEventListener("click", start);
el.again.addEventListener("click", start);

document.addEventListener("keydown", (e) => {
  if (e.key === "Tab" && (run || !el.finish.hidden)) {
    e.preventDefault();
    if (run?.active) run.active = false;
    start();
  } else if (e.key === "Escape" && run?.active) {
    idle();
  } else if (e.key === "Enter" && !run?.active && !e.target.closest(".start, .again") && performance.now() > calmUntil) {
    e.preventDefault();
    start();
  } else if (run?.active && settings.mode !== "classic" && document.activeElement !== el.streamInput && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
    // typing after clicking elsewhere still goes to the text
    e.preventDefault();
    el.streamInput.focus();
    typeChar(e.key);
  }
});

markSettings();
idle();
renderHistory();
