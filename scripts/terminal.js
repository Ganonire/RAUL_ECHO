// Растр 5 × 7. Каждое число кодирует одну строку буквы, старший бит слева.
const glyphs = {
  А: [14,17,17,31,17,17,17], Б: [31,16,16,30,17,17,30],
  В: [30,17,17,30,17,17,30], Г: [31,16,16,16,16,16,16],
  Д: [7,9,9,9,9,31,17], Е: [31,16,16,30,16,16,31],
  Ж: [21,21,21,14,21,21,21], З: [14,17,1,6,1,17,14],
  И: [17,17,19,21,25,17,17], Й: [10,4,17,19,21,25,17],
  К: [17,18,20,24,20,18,17], Л: [7,9,9,9,9,9,17],
  М: [17,27,21,21,17,17,17], Н: [17,17,17,31,17,17,17],
  О: [14,17,17,17,17,17,14], П: [31,17,17,17,17,17,17],
  Р: [30,17,17,30,16,16,16], С: [15,16,16,16,16,16,15],
  Т: [31,4,4,4,4,4,4], У: [17,17,17,15,1,17,14],
  Х: [17,17,10,4,10,17,17], Ы: [17,17,17,29,21,21,29],
  Ь: [16,16,16,30,17,17,30], Я: [15,17,17,15,5,9,17],
  Ф: [4,14,21,21,21,14,4], Э: [30,1,1,15,1,1,30],
  Ю: [18,21,21,29,21,21,18], Ч: [17,17,17,15,1,1,1],
  "0": [14,17,19,21,25,17,14], "2": [14,17,1,2,4,8,31],
  "3": [30,1,1,14,1,1,30], "4": [2,6,10,18,31,2,2],
  "5": [31,16,16,30,1,1,30], "6": [14,16,16,30,17,17,14],
  "7": [31,1,2,4,8,8,8], "8": [14,17,17,14,17,17,14],
  "9": [14,17,17,15,1,1,14], "%": [25,25,2,4,8,19,19],
  "←": [0,4,8,31,8,4,0], "→": [0,4,2,31,2,4,0],
  S: [15,16,16,14,1,1,30], C: [15,16,16,16,16,16,15],
  "1": [4,12,4,4,4,4,14], "-": [0,0,0,31,0,0,0],
  ">": [16,8,4,2,4,8,16], "↑": [4,14,21,4,4,4,4],
  "↓": [4,4,4,4,21,14,4], " ": [],
  E: [31,16,16,30,16,16,31], N: [17,25,25,21,19,19,17],
  T: [31,4,4,4,4,4,4], R: [30,17,17,30,20,18,17],
};

function pixels(text, x, y, size, color) {
  let d = "";
  let offset = 0;
  for (const char of text) {
    glyphs[char].forEach((bits, row) => {
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) d += `M${offset + col} ${row}h1v1h-1z`;
      }
    });
    offset += 6;
  }
  return `<path fill="${color}" transform="translate(${x} ${y}) scale(${size})" d="${d}"/>`;
}

function svgImage(width, height, contents) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${contents}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Та же пиксельная надпись, что на мониторе главного меню.
export function terminalWord(text, color) {
  return svgImage(text.length * 6 - 1, 7, pixels(text, 0, 0, 1, color));
}

function labelImage(text, selected) {
  const ink = selected ? "#edffd3" : "#afff94";
  const indicator = selected
    ? pixels(">", 12, 7, 4, ink) +
      `<rect x="52" y="39" width="${text.length * 24 - 4}" height="3" fill="${ink}"/>`
    : "";
  return svgImage(400, 46, pixels(text, 52, 7, 4, ink) + indicator);
}

// Подпись остаётся текстом в родной кнопке Construct для клавиатуры и скринридеров.
function buttonStyle(id, label) {
  const text = label.toUpperCase();
  if (![...text].every(c => Object.hasOwn(glyphs, c))) return "";
  return `
    #${id} {
      appearance: none; padding: 0; margin: 0; border: 0; border-radius: 0;
      color: transparent; background: transparent ${labelImage(text, false)} center / 100% 100% no-repeat;
      cursor: pointer; filter: drop-shadow(0 0 3px #7fff7666);
    }
    #${id}:disabled {
      cursor: default; opacity: .39; filter: none;
    }
    body:not(.echo-menu-keyboard) #${id}:enabled:hover,
    body.echo-menu-keyboard #${id}:enabled:is(:focus, .echo-selected) {
      outline: none; background-color: #9aff871a;
      background-image: ${labelImage(text, true)};
      filter: drop-shadow(0 0 4px #acff7c99);
    }
    #${id}:enabled:active { background-color: #acff7c42; }
    @media (forced-colors: active) {
      #${id} { color: ButtonText; background-image: none !important; }
      #${id}:focus-visible { outline: 2px solid Highlight; }
    }`;
}

function bezelImage(settings = false, textScale = 1) {
  const ink = "#8fda7c";
  const bars = [5, 9, 13, 17, 21].map((h,i) =>
    `<rect x="${382 + i*9}" y="${28-h}" width="6" height="${h}" fill="${ink}"/>`
  ).join("");
  return svgImage(448, 312,
    pixels(settings ? "НАСТРОЙКИ" : "МАЯК-11", 24, 7, 3 * textScale, ink) + bars +
    '<path d="M24 35H424M24 273H424" stroke="#74bd66" stroke-width="2" opacity=".65"/>' +
    pixels(settings ? "←→ ЗВУК" : "↑↓ ВЫБОР", 24, 284, 2.5 * textScale, ink) +
    pixels(settings ? "ESC НАЗАД" : "ENTER ВВОД", 426 - (settings ? 135 : 150) * textScale, 284, 2.5 * textScale, ink));
}

// Панель масштабируется вместе с экраном. Ползунки остаются нативными
// для перетаскивания, касаний и точной регулировки с клавиатуры.
function createSettingsPanel(options, close, textScale) {
  const panel = document.createElement("section");
  panel.className = "echo-options";
  panel.setAttribute("aria-label", "Настройки");
  const ink = "#afff94";
  const css = document.createElement("style");
  css.textContent = `
    .echo-options {
      position:absolute; inset:0; width:448px; height:312px;
      transform-origin:top left; pointer-events:auto;
    }
    .echo-options .row {
      display:block; position:absolute; left:24px; width:400px;
      background:transparent var(--label) no-repeat center / 100% 100%;
      padding:0; border:0; margin:0; border-radius:0; outline:0;
      filter:drop-shadow(0 0 3px #7fff7666); cursor:pointer;
    }
    .echo-options .row:disabled { cursor:default; filter:none; opacity:.72; }
    body:not(.echo-menu-keyboard) .echo-options .row:not(:disabled):hover,
    body.echo-menu-keyboard .echo-options .row:is(:focus-within,.echo-selected) {
      background-color:#9aff871a; background-image:var(--active);
      filter:drop-shadow(0 0 4px #acff7c99);
    }
    .echo-options input {
      position:absolute; left:48px; top:34px; width:344px; height:34px;
      opacity:0; margin:0; cursor:ew-resize; touch-action:pan-y;
    }
    .echo-options input::-webkit-slider-thumb { appearance:none; width:4px; height:26px; }
    .echo-options input::-moz-range-thumb { width:4px; border:0; }
  `;
  panel.appendChild(css);

  function row(label, top, height, slider = false) {
    const el = document.createElement(slider ? "label" : "button");
    el.className = "row";
    el.style.top = top + "px";
    el.style.height = height + "px";
    if (!slider) {
      el.type = "button";
      el.setAttribute("aria-label", label);
    }
    panel.appendChild(el);
    const size = slider ? 3 * textScale : height < 46 ? 3 : 4;
    const y = slider ? 32 - 8 * size : 7;
    const text = pixels(label, 52, y, size, ink);
    const mark = pixels(">", 12, y, size, "#edffd3") +
      `<rect x="52" y="${y + 8*size}" width="${(label.length*6-1)*size}" height="2" fill="#edffd3"/>`;
    function draw(extra = "") {
      el.style.setProperty("--label", svgImage(400, height, text + extra));
      el.style.setProperty("--active", svgImage(400, height, text + mark + extra));
    }
    draw();
    return { el, draw };
  }

  function volume(channel, label, top) {
    const { el, draw } = row(label, top, 70, true);
    const input = document.createElement("input");
    input.type = "range";
    input.min = 0;
    input.max = 100;
    input.step = 1;
    input.value = Math.round(options[channel] * 100);
    input.setAttribute("aria-label", label);
    el.appendChild(input);
    function paint() {
      const percent = input.value + "%";
      input.setAttribute("aria-valuetext", percent);
      const width = Number(input.value) * 3.36;
      const track = '<path d="M52 50H388" stroke="#26472b" stroke-width="16" stroke-dasharray="11 3"/>';
      const level = `<path d="M52 50h${width}" stroke="#98ed80" stroke-width="16" stroke-dasharray="11 3"/>
        <rect x="${50+width}" y="39" width="4" height="22" fill="#e1ffc4"/>`;
      draw(pixels(percent, 391 - percent.length * 18 * textScale, 32 - 24 * textScale, 3 * textScale, ink) + track + level);
    }
    input.addEventListener("input", () => {
      options.changeVolume(channel, Number(input.value) / 100);
      paint();
    });
    if (channel === "effects") input.addEventListener("change", () => options.playClick());
    paint();
  }
  volume("music", "МУЗЫКА", 41);
  volume("effects", "ЭФФЕКТЫ", 112);

  const folder = row("ПАПКА", 184, 40);
  folder.el.disabled = !options.canPickFolder;
  folder.el.title = "Папка сохранений — savegame.json";
  let request = 0;
  async function updateFolder(pick) {
    const version = ++request;
    let status;
    try {
      if (pick) {
        options.playClick();
        await options.pickFolder();
      }
      status = await options.folderStatus();
    } catch (error) {
      status = error?.name === "AbortError" ? await options.folderStatus() : "ОТКАЗ";
    }
    if (version !== request) return;
    folder.el.setAttribute("aria-label", "Папка сохранений — " + status);
    folder.draw(pixels(status, 391 - status.length * 18 * textScale, 7, 3 * textScale, "#8fda7c"));
  }
  folder.el.addEventListener("click", () => updateFolder(true));
  void updateFolder(false);
  row("НАЗАД", 225, 46).el.addEventListener("click", close);
  return panel;
}

export function mountTerminal(buttons, screen = null) {
  if (typeof document === "undefined") return null;
  const canvas = document.querySelector("canvas");
  if (!canvas) return null;
  const ids = Object.keys(buttons).filter(id => buttons[id]);
  const style = document.createElement("style");
  style.textContent = ids.map(id => buttonStyle(id, buttons[id].text)).join("\n");
  document.head.appendChild(style);

  // Экран в кадре Coast-Menu-v2. Координаты отсчитываются от canvas без чёрных полей.
  const glass = document.createElement("div");
  glass.className = "echo-terminal";
  // Относительный размер подписей настроек на игровом мониторе.
  const textScale = screen ? 1.2 : 1;
  let panel = null;
  let closePanel = null;
  let closed = false;
  Object.assign(glass.style, {
    position: "fixed", zIndex: "999990", pointerEvents: "none", borderRadius: "8% / 6%",
  });
  function drawScreen() {
    glass.style.background = `linear-gradient(#0000 0 75%, #0002 75% 100%) 0 0 / 100% calc(100% / 78),
      ${bezelImage(!!panel, textScale)} center / 100% 100% no-repeat,
      radial-gradient(ellipse, #76f96021, #40cb4710 60%, transparent 76%)`;
  }
  drawScreen();
  (screen || document.body).appendChild(glass);
  function fit() {
    if (screen) {
      // Берём локальный размер стекла до масштабирования стола. Подписи, шкалы
      // и области нажатия растягиваются вместе, оставляя отступ у скруглений.
      const scale = Math.min(screen.clientWidth / 448, screen.clientHeight / 312) * .94;
      Object.assign(glass.style, {
        position: "absolute", width: "448px", height: "312px",
        left: "50%", top: "50%", transform: `translate(-50%, -50%) scale(${scale})`,
      });
      return;
    }
    const r = canvas.getBoundingClientRect();
    const sx = r.width / 1920, sy = r.height / 1080;
    if (panel) panel.style.transform = `scale(${sx}, ${sy})`;
    Object.assign(glass.style, {
      left: r.left + 736 * sx + "px", top: r.top + 400 * sy + "px",
      width: 448 * sx + "px", height: 312 * sy + "px",
    });
  }
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(screen || canvas);
  window.addEventListener("resize", fit);

  // Если мышь осталась на строке, при навигации стрелками курсор всё равно один.
  let selected = null;
  function clearSelection() {
    selected?.classList.remove("echo-selected");
    selected = null;
  }
  function select(item) {
    clearSelection();
    if (!item) return;
    selected = item.closest(".row") || item;
    item.focus({ preventScroll: true });
    selected.classList.add("echo-selected");
  }
  function openSettings(options, onClose) {
    if (closed || panel) return;
    clearSelection();
    panel = createSettingsPanel(options, closeSettings, textScale);
    closePanel = closeSettings;
    for (const id of ids) buttons[id].isVisible = false;
    glass.appendChild(panel);
    drawScreen();
    fit();
    if (document.body.classList.contains("echo-menu-keyboard")) select(panel.querySelector("input"));

    function closeSettings() {
      if (!panel || closed) return;
      options.playClick();
      clearSelection();
      panel.remove();
      panel = null;
      closePanel = null;
      if (screen) {
        onClose?.();
        return;
      }
      drawScreen();
      for (const id of ids) buttons[id].isVisible = true;
      if (document.body.classList.contains("echo-menu-keyboard")) {
        requestAnimationFrame(() => {
          if (!closed && !panel) select(document.getElementById("menuSettingsButton"));
        });
      }
    }
  }
  function usePointer() {
    if (!document.body.classList.contains("echo-menu-keyboard")) return;
    clearSelection();
    if (ids.includes(document.activeElement?.id)) document.activeElement.blur();
    document.body.classList.remove("echo-menu-keyboard");
  }
  function navigate(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (panel && event.key === "Escape") {
      event.preventDefault();
      if (screen) event.stopPropagation();
      closePanel();
      return;
    }
    if (!["Tab", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    clearSelection();
    document.body.classList.add("echo-menu-keyboard");
    if (event.key === "Tab") return;
    const items = panel
      ? [...panel.querySelectorAll("input, button:enabled")]
      : ids.filter(id => buttons[id].isEnabled).map(id => document.getElementById(id)).filter(Boolean);
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    const step = event.key === "ArrowUp" ? -1 : 1;
    const next = current < 0 ? (step > 0 ? 0 : items.length - 1) : (current + step + items.length) % items.length;
    select(items[next]);
  }
  window.addEventListener("keydown", navigate, !!screen);
  window.addEventListener("pointermove", usePointer);
  window.addEventListener("pointerdown", usePointer);
  function destroy() {
    closed = true;
    usePointer();
    window.removeEventListener("pointerdown", usePointer);
    window.removeEventListener("pointermove", usePointer);
    window.removeEventListener("keydown", navigate, !!screen);
    window.removeEventListener("resize", fit);
    observer.disconnect();
    glass.remove();
    style.remove();
  }
  return { openSettings, closeSettings: () => closePanel?.(), destroy };
}
