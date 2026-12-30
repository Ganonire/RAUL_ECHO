import { randomInt } from "./utils.js";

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
function cover() {
  const screen = document.createElement("div");
  Object.assign(screen.style, {
    position: "fixed", inset: "0", zIndex: "2147483647", background: "#000",
    display: "grid", placeItems: "center", cursor: "none", touchAction: "none",
  });
  document.body.append(screen);
  const block = event => {
    event.stopImmediatePropagation();
    if (["Tab", "Enter", " "].includes(event.key)) event.preventDefault();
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
