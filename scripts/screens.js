import { randomInt } from "./utils.js";
import { terminalWord } from "./terminal.js";

const FADE_MS = 200;
const HOLD_MS = 3000;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fade(element, from, to) {
  element.style.opacity = String(to);
  await element.animate([{ opacity: from }, { opacity: to }], {
    duration: FADE_MS, easing: "ease-in-out",
  }).finished;
}

// Слой живёт вне layout: закрывает и canvas, и HTML-кнопки, и видео меню.
function cover(onInput) {
  const screen = document.createElement("div");
  Object.assign(screen.style, {
    position: "fixed", inset: "0", zIndex: "2147483647", background: "#000",
    display: "grid", placeItems: "center", cursor: "none", touchAction: "none",
  });
  document.body.append(screen);
  const block = event => {
    event.stopImmediatePropagation();
    if (["Tab", "Enter", " "].includes(event.key)) event.preventDefault();
    onInput?.(event);
  };
  const inputs = ["keydown", "keyup", "pointerdown", "pointerup", "click"];
  for (const name of inputs) window.addEventListener(name, block, true);
  return {
    screen,
    remove() {
      for (const name of inputs) window.removeEventListener(name, block, true);
      screen.remove();
    },
  };
}

// Подписи меняются независимо от GIF, чтобы не перезапускать анимацию.
const PROLOGUE = [
  ["prologue-01-after.gif", [
    "После Катастрофы мы разошлись по убежищам. Между нами остались километры пустых дорог и замолчавший мир.",
    "С того дня прошло уже несколько лет. За это время мы научились выживать. Обустроили убежища, наладили радиосвязь и снова вышли на дороги.",
  ]],
  ["prologue-02-courier.gif", [
    "Еду и лекарства нам доставляют курьеры. На каждой контрольной точке они запрашивают по радио координаты следующей.",
    "У каждого курьера своя частота. Перенастроить рацию нельзя. Если она попадёт не в те руки, чужак не сможет ни прослушивать другие частоты, ни выходить на них в эфир.",
  ]],
  ["prologue-03-echo.gif", [
    "Катастрофа случилась из-за Эха. Оно запоминает наши голоса.\nБывает, курьер уже спит в тепле, а его голос снова просит у меня координаты.",
  ]],
  ["prologue-04-mayak.gif", [
    "Я Рауль, последний радист «Маяка». Мне решать, кому дать координаты.\nОткажу курьеру — он может не дойти.\nПропущу Эхо — под угрозой окажется всё убежище.",
    "— «Маяк», «Маяк»… Как слышите? Приём.",
  ]],
];

const BAD_ENDING = [
  ["bad-end-01-sleep.gif", [
    "Веки тяжелеют. Я кладу голову на руки.\nТолько на минуту…",
  ]],
  ["bad-end-02-echo.gif", [
    "Сквозь сон я слышу, как называю координаты.\nЯ пытаюсь замолчать. Эхо продолжает говорить моим голосом.",
  ]],
  ["bad-end-03-r01.gif", [
    "Отчет\nОБЪЕКТ R-01. СТАТУС: ИЗМЕНЁН\nИндивидуальные воспоминания объекта больше не разделяются с информационным паттерном Эха.\nЗафиксирована новая особенность: объект способен передавать полученные сигналы без использования оборудования.\nПрежняя личность не обнаружена.",
  ]],
];

export function showPrologue(runtime, startRadioHiss) {
  return showStory(runtime, startRadioHiss, PROLOGUE);
}

export function showBadEnding(runtime, startRadioHiss) {
  return showStory(runtime, startRadioHiss, BAD_ENDING);
}

// 64 ракурса объёмной монеты. Кадр 0 — череп, 32 — глаз.
async function spinCoin(canvas, sheet, eye) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const start = performance.now();
  const turns = eye ? 5.5 : 5;
  let t = 0;
  do {
    const now = await new Promise(requestAnimationFrame);
    t = Math.min(1, Math.max(0, (now - start) / 3000));
    const angle = turns * (1 - (1 - t) ** 2) + .038 * Math.sin(t * Math.PI * 8) * t * (1 - t);
    const frame = Math.round(angle * 64) % 64;
    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(sheet, frame % 8 * 240, Math.floor(frame / 8) * 240, 240, 240, 0, 0, 240, 240);
    const lift = Math.sin(Math.PI * t);
    canvas.style.transform = "translateY(" + (-12 * lift) + "%) rotate(" +
      (8 * Math.sin(t * Math.PI * 4) * lift) + "deg) scale(" + (1 + lift * .13) + ")";
  } while (t < 1);
}

export async function showCoinEnding(runtime, side, startRadioHiss) {
  const eye = side === "eye";
  let advance, stopHiss, closeUrl;
  const layer = cover(event => {
    if (event.type === "click" || (event.type === "keydown" && !event.repeat &&
        ["Enter", " ", "ArrowRight"].includes(event.key))) advance?.();
  });
  const { screen } = layer;
  // После обязательной части кадр можно ускорить кликом. Без ввода ролик идёт сам.
  async function hold(minimum, extra) {
    await delay(minimum);
    await new Promise(resolve => {
      const timer = setTimeout(finish, extra);
      function finish() { clearTimeout(timer); advance = null; resolve(); }
      advance = finish;
    });
  }
  async function picture(file) {
    const img = new Image();
    img.alt = "";
    img.src = await runtime.assets.getProjectFileUrl(file);
    await img.decode();
    return img;
  }
  try {
    screen.innerHTML = `
      <style>
        #coin-ending { position:relative; isolation:isolate; overflow:hidden;
          width:min(100vw,177.77778vh); height:min(100vh,56.25vw);
          background:radial-gradient(ellipse at 50% 43%,#35200d 0%,#110c07 33%,#030302 66%,black 89%);
          user-select:none; }
        #coin-ending .toss { position:absolute; inset:0; }
        #coin-ending .toss::after { content:""; position:absolute; inset:0; pointer-events:none;
          background:repeating-linear-gradient(#0000 0 3px,#0002 3px 4px); }
        #coin-ending canvas { position:absolute; width:27%; height:auto; left:36.5%; top:18%;
          image-rendering:pixelated; filter:drop-shadow(0 1.1vh 1.5vh #000b); }
        #coin-ending p { position:absolute; top:75%; width:96%; left:2%; margin:0; opacity:0;
          color:#ffe4ad; font:clamp(14px,min(2.4vw,4.27vh),52px)/1.4 Consolas,monospace;
          text-align:center; text-shadow:0 0 .6em #c3772870; }
        #coin-ending .death-caption { top:auto; bottom:7%; color:#ffbc90;
          text-shadow:0 2px 4px #000,0 0 .6em #000; }
        #coin-ending img { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
      </style>
      <div id="coin-ending"><div class="toss">
        <canvas width="240" height="240"></canvas><p aria-live="polite"></p>
      </div></div>`;
    const stage = screen.querySelector("#coin-ending");
    const toss = stage.querySelector(".toss");
    const caption = stage.querySelector("p");
    const [sheet, scene] = await Promise.all([
      picture("coin-spin.png"), picture(eye ? "coin-tank.gif" : "coin-death.gif"),
    ]);
    try { stopHiss = startRadioHiss(.45); }
    catch (error) { console.warn("SIDE ECHO: шум эфира недоступен", error); }
    const canvas = stage.querySelector("canvas");
    await Promise.all([fade(toss, 0, 1), spinCoin(canvas, sheet, eye)]);
    caption.textContent = eye ? "Монета помогает вам пробудиться" : "Удача не на вашей стороне";
    caption.style.color = eye ? "#e1f397" : "#ffbc90";
    await fade(caption, 0, 1);
    await hold(1350, 1750);
    await fade(toss, 1, 0);
    toss.remove();
    stage.style.background = "#000";
    stage.append(scene);
    await fade(scene, 0, 1);
    if (eye) {
      // Свежий URL нужен для однократного открытия глаз даже при повторном просмотре.
      const url = await runtime.assets.getProjectFileUrl("coin-awake.gif");
      const bytes = await runtime.assets.fetchArrayBuffer(url);
      closeUrl = URL.createObjectURL(new Blob([bytes], {type:"image/gif"}));
      await hold(2500, 2500);
      scene.style.transformOrigin = "50% 34%";
      await scene.animate([{transform:"scale(1)"}, {transform:"scale(3.35)"}],
        {duration:1050, easing:"cubic-bezier(.45,0,.75,.48)", fill:"forwards"}).finished;
      const close = new Image();
      close.alt = "";
      close.src = closeUrl;
      await close.decode();
      stage.append(close);
      await fade(close, 0, 1);
      scene.remove();
      await hold(2100, 3300);
    } else {
      const deathCaption = document.createElement("p");
      deathCaption.className = "death-caption";
      deathCaption.textContent = "Вас постигла смерть...";
      stage.append(deathCaption);
      await fade(deathCaption, 0, 1);
      await hold(2400, 4400);
    }
    await stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, fill: "forwards" }).finished;
    stage.remove();
    return async function reveal(runtime) {
      try {
        if (runtime) await sceneReady(runtime);
        await fade(screen, 1, 0);
      } finally { layer.remove(); }
    };
  } catch (error) {
    console.warn("SIDE ECHO: не удалось показать бросок монеты", error);
    layer.remove();
    return null;
  } finally {
    stopHiss?.();
    if (closeUrl) URL.revokeObjectURL(closeUrl);
  }
}

export function showShiftEnding(runtime, startRadioHiss, stats) {
  const win = stats.Status === "Успех";
  const scene = win
    ? ["shift-win.gif", ["Вы успешно завершили смену, благодаря вам люди остались живы, а припасы вовремя доставлены.\nМожете спать спокойно."]]
    : ["shift-loss.gif", ["Из-за вашей ошибки погибли люди.\nТеперь вам нести это бремя до конца жизни."]];
  return showStory(runtime, startRadioHiss, [["shift-terminal.png", [""]], scene], stats);
}

function renderShiftSummary(caption, stats) {
  const success = stats.Status === "Успех";
  caption.innerHTML = `
    <span class="station"><span>Маяк-11</span><span>Итоги смены</span><span>Вызовы &nbsp;10 / 10</span></span>
    <strong class="verdict"></strong>
    <span class="readings"></span>`;
  const verdict = caption.querySelector(".verdict");
  verdict.textContent = stats.Status.toUpperCase();
  verdict.style.backgroundImage = terminalWord(verdict.textContent, success ? "#aaff90" : "#ff8764");
  verdict.style.aspectRatio = (verdict.textContent.length * 6 - 1) + " / 7";
  const rows = [
    ["Курьеров дошло", stats.CouriersArrived + " / " + stats.CourierCount],
    ["Курьеров потеряно", stats.CouriersLost, stats.CouriersLost > 0],
    ["Вызовов от Эха", stats.EchoTalks],
    ["Передач координат Эху", stats.ZonesLost, stats.ZonesLost > 0],
    ["Энергии потрачено", stats.EnergySpent],
  ];
  const readings = caption.querySelector(".readings");
  for (const [label, value, warning] of rows) {
    const row = document.createElement("span");
    const number = document.createElement("b");
    if (warning) row.className = "warning";
    number.textContent = value;
    row.append(label, document.createElement("span"), number);
    readings.append(row);
  }
}

async function showStory(runtime, startRadioHiss, story, stats = null) {
  const ending = story !== PROLOGUE;
  let handleInput;
  const layer = cover(event => handleInput?.(event));
  const { screen } = layer;
  let stopHiss;
  try {
    screen.style.cursor = "pointer";
    screen.style.userSelect = "none";
    screen.innerHTML = `
      <style>
        #echo-prologue {
          position:relative; width:min(100vw,177.77778vh); height:min(100vh,56.25vw);
          overflow:hidden; background:#08070b; color:#fff1d7;
          font:clamp(14px,min(2vw,3.55vh),40px)/1.32 Consolas,"Courier New",monospace;
          text-shadow:0 2px 4px #000; isolation:isolate;
        }
        #echo-prologue img { position:absolute; inset:0; width:100%; height:100%; z-index:-1; }
        #echo-prologue .story {
          position:absolute; inset:auto 0 0; padding:11% 5% 1.8%;
          background:linear-gradient(transparent,rgba(5,4,8,.88) 45%,#050408 100%);
        }
        #echo-prologue p { margin:0 auto 1.4%; max-width:68ch; text-align:center;
          white-space:pre-line; text-wrap:balance; }
        #echo-prologue.report .story {
          background:linear-gradient(transparent,rgba(6,5,11,.93) 25%,#06050a 95%);
        }
        #echo-prologue.report p {
          text-align:left; text-wrap:pretty; font-size:clamp(13px,min(1.63vw,2.9vh),34px);
          line-height:1.28; max-width:79ch; color:#e7e2d7;
        }
        #echo-prologue.report p > * { display:block; margin-top:.48em; }
        #echo-prologue.report small {
          color:#d5b489; text-transform:uppercase; letter-spacing:.25em;
        }
        #echo-prologue.report strong {
          color:#ff967d; font-size:1.22em; padding-bottom:.4em; border-bottom:1px solid #ac776e77;
        }
        #echo-prologue.report p > :last-child { color:#fff9ed; font-weight:bold; }
        #echo-prologue.shift p { font-size:.9em; max-width:76ch; }
        #echo-prologue.shift .steps { display:none; }
        #echo-prologue.summary { background:#030b04; }
        #echo-prologue.summary img { object-fit:fill; }
        #echo-prologue.summary .story { inset:18% 18% 16%; padding:0; background:none;
          display:flex; flex-direction:column; color:#afff94; text-shadow:0 0 .45em #6bef5780; }
        #echo-prologue.summary p {
          display:grid; grid-template-rows:13% 27% 60%; width:100%; max-width:none;
          margin:0; flex:1; min-height:0; white-space:normal;
          font-size:min(2.05vw,3.64vh); line-height:1.15;
        }
        #echo-prologue .station { display:flex; align-items:center; justify-content:space-between;
          letter-spacing:.075em; font-size:.79em; text-transform:uppercase; border-bottom:2px solid #599748; }
        #echo-prologue .station span:nth-child(2) { color:#e4ffca; font-weight:bold; font-size:1.18em; }
        #echo-prologue .verdict { height:54%; place-self:center; color:transparent; text-shadow:none;
          background-size:100% 100%; filter:drop-shadow(0 0 .22em #95ff8844); }
        #echo-prologue .readings { display:grid; grid-template-rows:repeat(5,1fr); }
        #echo-prologue .readings > span { display:flex; align-items:center; gap:.65em; }
        #echo-prologue .readings > span > span { flex:1; border-bottom:2px dotted #477b38; }
        #echo-prologue .readings b { color:#e4ffca; }
        #echo-prologue .readings .warning, #echo-prologue .warning b { color:#ff9676; text-shadow:0 0 .28em #ff652450; }
        #echo-prologue.summary nav { justify-content:center; padding-top:2.5%; }
        #echo-prologue.summary .prev { display:none; }
        #echo-prologue.summary .next { border:1px solid #9aeb74; padding:.45em 1.65em;
          background:#83f86d1c; color:#cbffad; font-size:min(1.7vw,3.02vh); box-shadow:inset 0 0 .7em #83f86d1f; }
        #echo-prologue.summary .next:hover { background:#254824; color:white; }
        #echo-prologue.summary .next:focus-visible { outline:1px solid #b6ffab; outline-offset:3px; }
        #echo-prologue nav { display:flex; align-items:center; justify-content:space-between; }
        #echo-prologue button { font:inherit; font-size:max(13px,.78em); padding:.48em .72em;
          background:#090810bb; border:1px solid #95795766; color:#ffd390; cursor:pointer;
          letter-spacing:.04em; text-transform:uppercase; }
        #echo-prologue button:disabled { visibility:hidden; }
        #echo-prologue button:is(:hover,:focus-visible) { color:white; border-color:#ffd390; }
        #echo-prologue .skip { position:absolute; right:3%; top:4%; color:#ddd1c6; }
        #echo-prologue .steps { display:flex; gap:.3em; position:absolute; left:50%; transform:translateX(-50%); }
        #echo-prologue i { background:#55494b; width:1em; height:3px; }
        #echo-prologue i.active { background:#ffc176; box-shadow:0 0 7px #fe8f3a90; }
        #echo-prologue aside { position:absolute; top:37%; right:12%; font-size:.84em;
          color:#eee0ff; padding:.2em .5em; background:#130b22ab; text-shadow:2px 0 #85288e;
          animation:echo-voice 4s steps(4) infinite; }
        @keyframes echo-voice { 0%,12%,92%,100% {opacity:0} 24%,80% {opacity:1} 42% {opacity:.5} }
        @media (max-aspect-ratio: 4/3) {
          #echo-prologue { height:100dvh; }
          #echo-prologue.summary { height:min(100dvh,75vw); }
          #echo-prologue img { object-fit:contain; object-position:50% 30%; }
          #echo-prologue .steps { display:none; }
          #echo-prologue .story { padding-bottom:5%; }
        }
      </style>
      <section id="echo-prologue" role="dialog" aria-modal="true" aria-label="${ending ? "Эпилог" : "Пролог"}">
        <button type="button" class="skip">${ending ? "К отчёту" : "Пропустить"} · Esc</button>
        <aside hidden>…дайте координаты. Приём.</aside>
        <div class="story">
          <p aria-live="polite"></p>
          <nav>
            <button type="button" class="prev">← Назад</button>
            <div class="steps" aria-hidden="true"></div>
            <button type="button" class="next"></button>
          </nav>
        </div>
      </section>`;
    const root = screen.querySelector("#echo-prologue");
    root.classList.toggle("shift", !!stats);
    const caption = root.querySelector("p");
    const prev = root.querySelector(".prev");
    const next = root.querySelector(".next");
    const skip = root.querySelector(".skip");
    const voice = root.querySelector("aside");
    const pages = story.flatMap(([, texts], scene) => texts.map(text => ({ scene, text })));
    const steps = pages.map(() => root.querySelector(".steps").appendChild(document.createElement("i")));
    const pictures = story.map(([file]) => {
      const img = new Image();
      img.alt = "";
      img.hidden = true;
      root.prepend(img);
      // Текст и навигация доступны даже при ошибке загрузки GIF.
      void (async () => {
        try {
          img.src = await runtime.assets.getProjectFileUrl(file);
          await img.decode();
        } catch (error) {
          img.remove();
          console.warn("SIDE ECHO: кадр недоступен", file, error);
        }
      })();
      return img;
    });
    let index = 0;
    function render() {
      const { scene, text } = pages[index];
      pictures.forEach((img, i) => { img.hidden = i !== scene; });
      steps.forEach((step, i) => step.classList.toggle("active", i <= index));
      const last = index === pages.length - 1;
      const report = story === BAD_ENDING && last;
      const summary = stats && index === 0;
      root.classList.toggle("summary", !!summary);
      root.classList.toggle("report", report);
      skip.hidden = report || !!stats;
      if (summary) {
        renderShiftSummary(caption, stats);
      } else if (report) {
        caption.replaceChildren(...text.split("\n").map((line, i) => {
          const part = document.createElement(i === 0 ? "small" : i === 1 ? "strong" : "span");
          part.textContent = line;
          return part;
        }));
      } else {
        caption.textContent = text;
      }
      caption.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
      voice.hidden = ending || scene !== 2;
      prev.disabled = index === 0;
      next.textContent = last ? (ending ? "В главное меню →" : "Начать смену →") : "Далее →";
      if (summary) next.textContent = "Эпилог →";
      if (stats) {
        root.setAttribute("aria-label", summary ? "Итоги смены" : "Эпилог");
        prev.textContent = "← Итоги смены";
        if (last && stopHiss) { stopHiss(); stopHiss = null; }
      }
    }
    render();
    next.focus({ preventScroll: true });
    try { stopHiss = startRadioHiss(FADE_MS / 1000); }
    catch (error) { console.warn("SIDE ECHO: нет шума эфира", error); }
    await fade(root, 0, 1);
    await new Promise(resolve => {
      handleInput = event => {
        const { type, key, target } = event;
        if (type !== "click" && type !== "keydown") return;
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        if (event.repeat) return;
        if (key === "Tab") {
          const buttons = [skip, prev, next].filter(button => !button.disabled && !button.hidden);
          const i = buttons.indexOf(document.activeElement);
          buttons[(i + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
          return;
        }
        const activate = type === "click" || key === " " || key === "Enter";
        if (key === "Escape" || (activate && target === skip)) {
          if (!ending) return resolve();
          if (index === pages.length - 1) return;
          index = pages.length - 1;
        } else if (key === "ArrowLeft" || (activate && target === prev)) {
          if (!index) return;
          index--;
        } else if (activate || key === "ArrowRight") {
          if (index === pages.length - 1) {
            if (ending && type === "click" && target !== next) return;
            return resolve();
          }
          index++;
        } else return;
        render();
        next.focus({ preventScroll: true });
      };
    });
    handleInput = null;
    screen.style.cursor = "none";
    await fade(root, 1, 0);
    root.remove();
    // Как при продолжении, снимаем чёрную заставку только после отрисовки стола.
    return async function reveal(runtime) {
      try {
        if (runtime) await sceneReady(runtime);
        await fade(screen, 1, 0);
      } finally {
        layer.remove();
      }
    };
  } catch (error) {
    console.warn("SIDE ECHO: пропускаем сцену", error);
    layer.remove();
    return null;
  } finally {
    stopHiss?.();
  }
}

function fit(media) {
  Object.assign(media.style, {
    width: "min(100vw, 177.777778vh)", height: "min(100vh, 56.25vw)",
    objectFit: "contain", pointerEvents: "none",
  });
}

// Не ожидать внутри обработчика beforeanylayoutstart: Construct должен начать
// обновлять камеру и HUD и нарисовать сцену, пока экран ещё закрыт.
async function sceneReady(runtime) {
  await new Promise(resolve => {
    let remaining = 2;
    function tick() {
      if (--remaining) return;
      runtime.removeEventListener("tick2", tick);
      resolve();
    }
    runtime.addEventListener("tick2", tick);
  });
  await document.fonts.ready;
  await new Promise(requestAnimationFrame);
}

async function playIntro(runtime, screen) {
  const video = document.createElement("video");
  video.playsInline = true;
  fit(video);
  screen.append(video);
  let watchdog;
  try {
    video.src = await runtime.assets.getProjectFileUrl("RAUL-ECHO-Intro.webm");
    await new Promise((resolve, reject) => {
      video.onended = resolve;
      video.onerror = () => reject(video.error);
      // Не оставлять чёрный экран, если декодер перестал выдавать кадры.
      const resetTimeout = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => reject(new Error("Таймаут интро")), 10000);
      };
      video.ontimeupdate = resetTimeout;
      resetTimeout();
      video.play().catch(error => {
        if (error.name !== "NotAllowedError") throw error;
        video.muted = true;
        return video.play();
      }).catch(reject);
    });
  } finally {
    video.ontimeupdate = null;
    clearTimeout(watchdog);
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
  }
}

export function installIntro(runtime, menuLayout, onMenu) {
  // Закрываем экран синхронно при запуске, до создания объектов StartMenu.
  const layer = cover();
  runtime.addEventListener("beforeprojectstart", () => {
    const isMenu = runtime.layout.name === menuLayout;
    if (!isMenu) {
      layer.remove(); // Прямой предпросмотр другой сцены в редакторе.
      onMenu(false);
      return;
    }
    const playback = playIntro(runtime, layer.screen).catch(error => {
      console.warn("SIDE ECHO: интро недоступно", error);
    });
    void Promise.all([playback, sceneReady(runtime)]).then(async () => {
      onMenu(true);
      await fade(layer.screen, 1, 0);
    }).finally(layer.remove);
  });
}

export async function preparePicture(runtime) {
  const files = Array.from({ length: 7 }, (_, i) => `start0${i + 1}.png`);
  while (files.length) {
    const [file] = files.splice(randomInt(files.length), 1);
    try {
      const picture = new Image();
      picture.src = await runtime.assets.getProjectFileUrl(file);
      await picture.decode();
      fit(picture);
      return picture;
    } catch (error) {
      console.warn("SIDE ECHO: заставка недоступна", file, error);
    }
  }
  return null;
}

export async function showPicture(picture, startRadioHiss) {
  const layer = cover();
  await fade(layer.screen, 0, 1);
  let stopHiss;
  if (picture) {
    layer.screen.append(picture);
    try {
      stopHiss = startRadioHiss(FADE_MS / 1000);
    } catch (error) {
      console.warn("SIDE ECHO: шум радиоприёмника недоступен", error);
    }
    await fade(picture, 0, 1);
  }
  const held = delay(picture ? HOLD_MS : 0);
  return async function reveal(runtime) {
    try {
      if (runtime) await Promise.all([held, sceneReady(runtime)]);
      stopHiss?.();
      if (picture) await fade(picture, 1, 0);
      await fade(layer.screen, 1, 0);
    } finally {
      layer.remove();
    }
  };
}
