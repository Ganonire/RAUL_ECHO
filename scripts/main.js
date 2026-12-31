// ============================================================================
// SIDE ECHO — основной игровой сценарий
// ============================================================================
import { noop, randomInt, rnd, setVisible } from "./utils.js";
import { END_TEXT, END_FIELD_DEFS, HINT_MEMO_TEXT } from "./content.js";
import { generateShiftPersons, loadGeneratorData, applyEchoMemory } from "./generator.js";
import { createAudioManager } from "./audio.js";
import { mountTerminal } from "./terminal.js";
import { installIntro, preparePicture, showPicture, showPrologue, showBadEnding, showShiftEnding, showCoinEnding } from "./screens.js";
runOnStartup((runtime) => {  // Константы проекта и общее состояние
  const LEGACY_SAVE_KEY = "side-echo-checkpoint-v1";
  const SAVE_KEY = "side-echo-checkpoint-json-v2";
  const FINISHED_SAVE_KEY = "side-echo-finished-checkpoint";
  const SAVE_FILENAME = "savegame.json";

  const DOCUMENTS_TAG = "<documents>";
  const PREVIEW_PICKER_TAG = "side-echo-documents";
  const HANDLE_DB = "side-echo-documents-permission-v2";
  const HANDLE_STORE = "directories";
  const HANDLE_ID = "documents-root";

  const GAME_LAYOUT = "Layout 1";
  const MENU_LAYOUT = "StartMenu";
  const SETTINGS_LAYOUT = "SettingsMenu";
  const END_LAYOUT = "EndScreen";
  const LORE_LAYOUT = "LoreAuthors";

  const LORE_AUTHORS_TEXT = `ЛОР И АВТОРЫ

«Если ты слышишь этот сигнал — значит, связь ещё не потеряна».

О МИРЕ

Мир за пределами привычной жизни больше не существует в прежнем виде. Старые дороги опустели, города замолчали, а привычные ориентиры превратились в руины. Между редкими безопасными зонами тянутся опасные маршруты, по которым всё ещё движутся курьеры. Они доставляют припасы, передают сообщения и поддерживают хрупкую связь между теми, кто сумел выжить.
В этом мире радио — не просто способ общения. Это единственная нить, связывающая разрозненные поселения. Иногда один правильный сигнал может спасти жизнь. А одна ошибка — оборвать её навсегда.
Но не каждый голос в эфире принадлежит тому, за кого себя выдаёт.

ЭХО

О нём почти ничего не известно.
Оно появляется среди обычных передач, повторяет знакомые голоса, задаёт вопросы и пытается завязать разговор. Иногда его слова звучат убедительно. Иногда в них проскальзывает что-то неправильное — едва заметная деталь, странная интонация или противоречие, которое легко пропустить.
Нельзя знать наверняка, откуда оно приходит и чего хочет. Можно лишь слушать, сопоставлять факты и решать, кому доверять.
В эфире слишком много шума. И далеко не весь этот шум — помехи.

О ПРОЕКТЕ

RAULE ECHO — атмосферная игра о внимательности, доверии и цене решений.
Игрок становится оператором радиосвязи по имени Рауль. Его задача — принимать сигналы курьеров, проверять поступающую информацию, следить за состоянием оборудования и решать, кому можно доверить координаты.
Здесь не нужно побеждать врагов в открытом бою. Главная опасность скрывается в словах, паузах, звуках и деталях, которые на первый взгляд кажутся незначительными.
Каждый вызов — это маленькое расследование. Каждый ответ — ответственность. А каждый сигнал может оказаться последним.
Слушай внимательно. Проверяй факты. Не доверяй тишине.

АВТОРЫ

RAULE ECHO — студенческий игровой проект, созданный командой разработчиков.

Команда проекта:
Слугин Владислав — руководитель команды.
Шатрова Арина — ведущий геймдизайнер.
Лутфуллаев Тимур — программист, разработчик звукового сопровождения.
Константин Кожнев — ведущий программист.
Токмагашева Елизавета — разработчик, аналитик.
Николин Михаил — геймдизайнер, художник.

Мы создаём RAULE ECHO как историю, в которой важны не только события, но и то, как игрок воспринимает информацию. Нам хотелось исследовать атмосферу радиосвязи, неопределённости и постоянного выбора между доверием и осторожностью.

Спасибо, что стали частью этой истории.

Связь окончена. До следующего сигнала.`;

  const SETTINGS_TYPES = [
    "settingsTitleText",
    "settingsInfoText",
    "settingsBackButton",
    "settingsPickSaveFolderButton",
  ];
  const VAR_NAMES = [
    "Energy",
    "roomSelect",
    "Credits",
    "CatFood",
    "CouriersArrived",
    "CouriersLost",
    "ZonesLost",
    "EchoTalks",
    "EnergySpent",
  ];
  const INITIAL_VARIABLES = Object.freeze({
    Energy: 25,
    Credits: 15,
    CatFood: 0,
    CouriersArrived: 0,
    CouriersLost: 0,
    ZonesLost: 0,
    EchoTalks: 0,
    EnergySpent: 0,
  });
  const QUESTION_CATEGORIES = Object.freeze([
    "cargo",
    "weather",
    "route",
    "sound",
  ]);
  const SAVE_REASONS = new Set([
    "purchase",
    "new-call",
    "settings",
    "shop-closed",
    "action",
  ]);


  // --------------------------------------------------------------------------
  // Единый визуальный пресет стандартных HTML Button.
  // Меняет только оформление: размеры, доступность и обработчики не затрагиваются.
  // --------------------------------------------------------------------------
  const HTML_BUTTON_NAMES = Object.freeze([
    "loreBackButton",
    "settingsBackButton", "settingsPickSaveFolderButton", "settingsButton",
    "hintCloseButton", "endTempButton", "endMenuButton",
    "askButton", "transferButton", "declineButton",
    "energyButton", "energyButton2", "energyButton3",
    "coffeeButton", "useCanButton", "useCandleButton", "useCatFoodButton",
    "shopButton", "shopCloseButton", "shopCoffeeBuyButton",
    "shopCatFoodBuyButton", "shopCanBuyButton", "shopCandleBuyButton",
    "listButton", "listCloseButton",
  ]);
  const styledHtmlButtons = new WeakSet();

  // ==========================================================================
  // НАСТРОЙКА РАЗМЕРА ШРИФТА КНОПОК
  // ==========================================================================
  // 1. Чтобы изменить размер сразу у группы кнопок, поменяй значение пресета:
  //    tiny — очень мелкий, small — мелкий, medium — обычный,
  //    large — крупный, xlarge — очень крупный.
  // 2. Чтобы изменить одну кнопку, найди её имя в BUTTON_FONT_ASSIGNMENTS
  //    и замени пресет, например: menuNewGameButton: "xlarge".
  // 3. Можно указать точное CSS-значение вместо пресета: "17px".
  // 4. Кнопки без индивидуальной записи получают BUTTON_DEFAULT_FONT = "medium".
  // Визуальный стиль, размеры кнопок и обработчики нажатий здесь не меняются.
  const BUTTON_FONT_PRESETS = Object.freeze({
    tiny: "12px",
    small: "14px",
    medium: "18px",
    large: "22px",
    xlarge: "26px",
  });
  const BUTTON_DEFAULT_FONT = "medium";

  const BUTTON_FONT_ASSIGNMENTS = Object.freeze({
    // Главное меню.
    menuNewGameButton: "large",
    menuContinueButton: "large",
    menuSettingsButton: "large",
    menuLoreButton: "large",
    menuExitButton: "large",

    // Настройки, лор и экран итогов.
    settingsBackButton: "medium",
    settingsPickSaveFolderButton: "medium",
    loreBackButton: "medium",
    endMenuButton: "medium",

    // Радио: длинные подписи лучше держать мелкими, чтобы не обрезались.
    askButton: "small",
    transferButton: "small",
    declineButton: "small",

    // Приборы и кнопки игрового HUD.
    energyButton: "large",
    energyButton2: "large",
    energyButton3: "large",
    settingsButton: "large",
    hintCloseButton: "large",
    endTempButton: "large",
    listButton: "large",
    listCloseButton: "large",

    // Расходники и магазин.
    coffeeButton: "large",
    useCanButton: "large",
    useCandleButton: "large",
    useCatFoodButton: "large",
    shopButton: "large",
    shopCloseButton: "large",
    shopCoffeeBuyButton: "large",
    shopCatFoodBuyButton: "large",
    shopCanBuyButton: "large",
    shopCandleBuyButton: "large",
  });

  function getButtonFontSize(name) {
    const setting = BUTTON_FONT_ASSIGNMENTS[name] ?? BUTTON_DEFAULT_FONT;
    return BUTTON_FONT_PRESETS[setting] ?? setting;
  }

  const buttonFontCache = new WeakMap();
  const ICON_FILL_BUTTONS = new Set(["settingsButton"]);
  // Фиксированные размеры оставшихся HUD-кнопок: внешний вид не зависит
  // от предыдущих CSS-значений, масштаба Preview или кэша Construct.
  const FIXED_REMAINING_BUTTON_FONTS = Object.freeze({
    coffeeButton: "18px",
    useCanButton: "18px",
    useCandleButton: "18px",
    useCatFoodButton: "18px",
    settingsButton: "30px",
  });

  function applyButtonFontPresets() {
    for (const name of HTML_BUTTON_NAMES) {
      for (const button of runtime.objects[name]?.getAllInstances() ?? []) {
        if (typeof button.setCssStyle !== "function" || !(button.height > 0)) continue;

        // Пресет задан для исходного размера Construct. Переводим высоту кнопки
        // в реальные CSS-пиксели, чтобы шрифт масштабировался вместе с кнопкой.
        let cssScale = 1;
        try {
          const [, y1] = button.layer.layerToCssPx(button.x, button.y);
          const [, y2] = button.layer.layerToCssPx(button.x, button.y + button.height);
          cssScale = Math.abs(y2 - y1) / button.height;
        } catch (_) {}

        const fixedFont = FIXED_REMAINING_BUTTON_FONTS[name];
        const baseSize = Number.parseFloat(fixedFont ?? getButtonFontSize(name));
        const targetSize = fixedFont
          ? baseSize
          : ICON_FILL_BUTTONS.has(name)
            ? button.height * cssScale * 0.5
            : baseSize * cssScale;
        const fontSize = `${Math.max(8, Math.round(targetSize * 10) / 10)}px`;
        if (buttonFontCache.get(button) === fontSize) continue;
        buttonFontCache.set(button, fontSize);
        button.setCssStyle("font-size", fontSize);
        if (ICON_FILL_BUTTONS.has(name)) {
          button.setCssStyle("line-height", "1");
          button.setCssStyle("padding", "0");
        }
      }
    }
  }
  function applyHtmlButtonPreset(button) {
    if (!button || typeof button.setCssStyle !== "function" || styledHtmlButtons.has(button)) return;
    styledHtmlButtons.add(button);

    const styles = {
      background: "#101719",
      color: "#d7e8dc",
      border: "2px solid #82988a",
      "border-radius": "3px",
      "box-shadow": "inset 0 0 16px rgba(20, 60, 40, .75), 0 0 6px rgba(132, 230, 166, .18)",
      "font-family": "monospace",
      "font-weight": "600",
      "letter-spacing": "1px",
      "text-transform": "uppercase",
      "text-shadow": "0 0 5px rgba(132, 230, 166, .35)",
      cursor: "pointer",
    };

    for (const [property, value] of Object.entries(styles)) {
      button.setCssStyle(property, value);
    }
  }
  function applyHtmlButtonPresets() {
    for (const name of HTML_BUTTON_NAMES) {
      for (const button of runtime.objects[name]?.getAllInstances() ?? []) {
        applyHtmlButtonPreset(button);
      }
    }
  }
  // --------------------------------------------------------------------------
  // Аудиосистема: кэширование, одноразовые звуки и фоновое сопровождение
  // --------------------------------------------------------------------------
  const {
    playSound,
    playLogoSweep,
    startRadioHiss,
    playClick,
    playWriteList,
    playFax,
    preloadSounds,
    startAmbient,
    stopAmbient,
    setMusicVolume,
    setEffectsVolume,
    getMusicVolume,
    getEffectsVolume,
  } = createAudioManager(runtime);
  const MUSIC_VOLUME_KEY = "side-echo-music-volume";
  const EFFECTS_VOLUME_KEY = "side-echo-effects-volume";
  // Восстанавливаем громкость из прошлого запуска.
  const volumeReady = Promise.all([
    runtime.storage.getItem(MUSIC_VOLUME_KEY),
    runtime.storage.getItem(EFFECTS_VOLUME_KEY),
  ])
    .then(([music, effects]) => {
      if (music !== null) setMusicVolume(Number(music));
      if (effects !== null) setEffectsVolume(Number(effects));
    })
    .catch((error) => {
      console.warn("SIDE ECHO: не удалось загрузить громкость", error);
    });

  // Slider Bar опрашивается каждый кадр: событие "change" у HTML-элемента
  // срабатывает не во всех режимах Construct 3.
  let lastMusicSliderValue = null;
  let lastEffectsSliderValue = null;
  function pollVolumeSlider(sliderName, lastValue, applyVolume, storageKey) {
    const slider = runtime.objects[sliderName]?.getFirstInstance();
    if (!slider) return null;
    const rawValue = Number(slider.value);
    if (!Number.isFinite(rawValue)) return lastValue;
    const sliderValue = Math.max(0, Math.min(100, rawValue));
    if (lastValue !== null && sliderValue === lastValue) return lastValue;
    const volume = sliderValue / 100;
    applyVolume(volume);
    void runtime.storage.setItem(storageKey, String(volume));
    return sliderValue;
  }

  runtime.addEventListener("tick", () => {
    lastMusicSliderValue = pollVolumeSlider(
      "MasterVolumeSlider",
      lastMusicSliderValue,
      setMusicVolume,
      MUSIC_VOLUME_KEY,
    );
    lastEffectsSliderValue = pollVolumeSlider(
      "AmbientSlider",
      lastEffectsSliderValue,
      setEffectsVolume,
      EFFECTS_VOLUME_KEY,
    );
    applyButtonFontPresets();
  });

  let queuedStorage = Promise.resolve();
  let loadForNextGame = null;
  let continueLocked = false;
  let activeCheckpointId = null;
  let revealGame = null;
  let introPending = true;
  installIntro(runtime, MENU_LAYOUT, (isMenu) => {
    introPending = false;
    if (isMenu) startAmbient("menu_theme", true);
  });
  let cleanup = noop;
  let configPromise = null;
  let projectRootHandle = null;
  let saveFolderProblem = "";
  let newGameSaveWarning = "";
  // Фон StartMenu: 0 — обычный старт игры, 1 — вход в меню из игры.
  let menuBackgroundMode = 0;
  // Статистика, которую игра передаёт на отдельный layout конца смены.
  let endScreenStats = null;
  // --------------------------------------------------------------------------
  // Общие элементы настроек и загрузка конфигурации
  // --------------------------------------------------------------------------
  function createSettingsController({
    beforeOpen = () => true,
    afterClose = noop,
  } = {}) {
    const layer = runtime.layout.getLayer("Options");
    const parts = SETTINGS_TYPES.flatMap((name) =>
      (runtime.objects[name]?.getAllInstances() ?? []).filter(
        (object) => object.layer === layer,
      ),
    );
    const back = runtime.objects.settingsBackButton?.getFirstInstance();
    let opened = false;

    setVisible(parts, false);

    function open() {
      if (opened || beforeOpen() === false) return;
      opened = true;
      setVisible(parts, true);
    }

    function close() {
      if (!opened) return;
      opened = false;
      setVisible(parts, false);
      afterClose();
    }
    back?.addEventListener("click", () => { playClick(); close(); });
    return { open, close };
  }
  // Promise кэшируется, поэтому tik.json запрашивается только один раз за запуск.
  function loadGameConfig() {
    if (!configPromise) {
      configPromise = runtime.assets
        .getProjectFileUrl("tik.json")
        .then((url) => fetch(url))
        .then((response) => response.json())
        .catch(() => ({ settings: {} }));
    }
    return configPromise;
  }

  // --------------------------------------------------------------------------
  // Файловое хранилище: очередь операций и выбор доступного backend'а
  // --------------------------------------------------------------------------
  // Операции выполняются последовательно, чтобы чтение, запись и удаление не пересекались.
  function storageOperation(action) {
    queuedStorage = queuedStorage.catch(() => {}).then(action);
    return queuedStorage;
  }

  const fsPlugin = runtime.objects.FileSystem;
  function hasDesktopDocuments() {
    return (
      !!fsPlugin?.desktopFeaturesSupported &&
      typeof fsPlugin.hasPickerTag === "function" &&
      fsPlugin.hasPickerTag(DOCUMENTS_TAG)
    );
  }
  function hasPluginPreviewDocuments() {
    return (
      !!fsPlugin?.isSupported &&
      typeof fsPlugin.showFolderPicker === "function" &&
      typeof fsPlugin.hasPickerTag === "function"
    );
  }
  function getNativeSaveTag() {
    if (hasDesktopDocuments()) return DOCUMENTS_TAG;
    if (fsPlugin?.hasPickerTag?.(PREVIEW_PICKER_TAG)) return PREVIEW_PICKER_TAG;
    return null;
  }
  function supportsPreviewDocuments() {
    return (
      hasPluginPreviewDocuments() ||
      (!runtime.isInWorker &&
        typeof window !== "undefined" &&
        typeof window.showDirectoryPicker === "function" &&
        typeof indexedDB !== "undefined")
    );
  }

  // IndexedDB хранит только handle выбранной папки между запусками Preview.
  function openHandleDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(HANDLE_DB, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore(HANDLE_STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function getRememberedDocuments() {
    if (!supportsPreviewDocuments()) return null;
    const db = await openHandleDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const request = db
          .transaction(HANDLE_STORE, "readonly")
          .objectStore(HANDLE_STORE)
          .get(HANDLE_ID);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  }
  async function rememberDocuments(handle) {
    const db = await openHandleDatabase();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE, "readwrite");
        tx.objectStore(HANDLE_STORE).put(handle, HANDLE_ID);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
  async function hasDocumentsPermission(mode = "read") {
    if (hasDesktopDocuments()) return true;
    if (!projectRootHandle) return false;
    try {
      if (typeof projectRootHandle.queryPermission !== "function") return true;
      return (await projectRootHandle.queryPermission({ mode })) === "granted";
    } catch (e) {
      return false;
    }
  }

  // Вызывается из обработчика клика: выбор папки требует пользовательского действия.
  function requestDocumentsFromClick({ forcePicker = false } = {}) {
    if (hasDesktopDocuments()) return Promise.resolve(true);
    if (hasPluginPreviewDocuments()) {
      if (!forcePicker && fsPlugin.hasPickerTag(PREVIEW_PICKER_TAG))
        return Promise.resolve(true);
      try {
        return fsPlugin
          .showFolderPicker({
            pickerTag: PREVIEW_PICKER_TAG,
            mode: "readwrite",
            id: "side-echo-documents",
            startIn: "documents",
          })
          .then(() => {
            saveFolderProblem = "";
            return true;
          });
      } catch (e) {
        return Promise.reject(e);
      }
    }
    if (!supportsPreviewDocuments())
      return Promise.reject(new Error("Нет доступа к папке"));
    let requested;
    try {
      if (
        !forcePicker &&
        projectRootHandle &&
        typeof projectRootHandle.requestPermission === "function"
      ) {
        requested = projectRootHandle
          .requestPermission({ mode: "readwrite" })
          .then((state) => {
            if (state !== "granted") throw new Error("Доступ не разрешён");
            return projectRootHandle;
          });
      } else if (!forcePicker && projectRootHandle) {
        requested = Promise.resolve(projectRootHandle);
      } else {
        requested = window.showDirectoryPicker({
          id: "side-echo-documents",
          startIn: "documents",
          mode: "readwrite",
        });
      }
    } catch (e) {
      return Promise.reject(e);
    }
    return requested.then(async (handle) => {
      projectRootHandle = handle;
      try {
        await rememberDocuments(handle);
      } catch (e) {}
      saveFolderProblem = "";
      return handle;
    });
  }

  async function getPreviewSaveHandle(create = false) {
    if (!projectRootHandle) return null;
    if (!(await hasDocumentsPermission(create ? "readwrite" : "read")))
      throw new Error("Разреши доступ к папке");
    try {
      return await projectRootHandle.getFileHandle(SAVE_FILENAME, { create });
    } catch (e) {
      if (!create && e?.name === "NotFoundError") return null;
      throw e;
    }
  }

  // --------------------------------------------------------------------------
  // Чтение, проверка, запись и удаление checkpoint'а
  // --------------------------------------------------------------------------
  function parseSave(raw) {
    if (!raw) return null;
    try {
      const data = typeof raw === "string" ? JSON.parse(raw) : raw;
      return (data?.version === 1 || data?.version === 2) &&
        data?.variables &&
        typeof data.variables.Energy === "number"
        ? data
        : null;
    } catch (e) {
      return null;
    }
  }
  function isMissingFileError(e) {
    return (
      e?.name === "NotFoundError" ||
      e?.code === "ENOENT" ||
      /not found|no such file|не найден|cannot find the (?:path|file)/i.test(
        e?.message || "",
      )
    );
  }

  async function getNativeSaveFolderState(pickerTag) {
    const root = await fsPlugin.listContent(pickerTag, "", false);
    return {
      folderExists: true,
      fileExists: root.files.includes(SAVE_FILENAME),
    };
  }

  async function readCheckpoint() {
    try {
      let content;
      const nativeTag = getNativeSaveTag();
      if (nativeTag) {
        const state = await getNativeSaveFolderState(nativeTag);
        if (!state.fileExists) return null;
        content = await fsPlugin.readFile({
          pickerTag: nativeTag,
          folderPath: SAVE_FILENAME,
          mode: "text",
        });
      } else {
        const handle = await getPreviewSaveHandle(false);
        if (!handle) return null;
        content = await (await handle.getFile()).text();
      }
      const parsed = parseSave(content);
      if (!parsed) throw new Error("Файл повреждён");
      saveFolderProblem = "";
      return parsed;
    } catch (e) {
      if (!isMissingFileError(e)) saveFolderProblem = e.message || String(e);
      return null;
    }
  }

  function checkpointId(save) {
    return save?.savedAt ? `${save.savedAt}/${save.revision}` : null;
  }

  async function readResumableCheckpoint() {
    if (continueLocked) return null;
    const saved = await readCheckpoint();
    const id = checkpointId(saved);
    if (!id) return saved;
    // Если файл завершённой смены остался на диске, не загружаем его и после перезапуска.
    const finishedId = await runtime.storage.getItem(FINISHED_SAVE_KEY).catch(() => null);
    return finishedId === id ? null : saved;
  }

  // После записи файл перечитывается: это подтверждает доступность сохранения.
  async function writeCheckpoint(data) {
    const contents = JSON.stringify(data, null, 2) + "\n";
    const nativeTag = getNativeSaveTag();
    if (nativeTag) {
      await fsPlugin.writeFile({
        pickerTag: nativeTag,
        folderPath: SAVE_FILENAME,
        mode: "overwrite",
        data: contents,
      });
    } else {
      const handle = await getPreviewSaveHandle(true);
      if (!handle) throw new Error("Разреши доступ к папке");
      const writer = await handle.createWritable({ keepExistingData: false });
      try {
        await writer.write(contents);
        await writer.close();
      } catch (e) {
        try {
          await writer.abort();
        } catch (_) {}
        throw e;
      }
    }
    const savedOnDisk = await readCheckpoint();
    if (checkpointId(savedOnDisk) !== checkpointId(data))
      throw new Error("Файл не сохранился");
    activeCheckpointId = checkpointId(data);
    continueLocked = false;
    try {
      await runtime.storage.setItem(SAVE_KEY, contents);
    } catch (e) {}
  }

  async function deleteCheckpoint() {
    const nativeTag = getNativeSaveTag();
    if (nativeTag) {
      const state = await getNativeSaveFolderState(nativeTag);
      if (state.fileExists)
        await fsPlugin.delete(nativeTag, SAVE_FILENAME, false);
    } else {
      const handle = await getPreviewSaveHandle(false);
      if (handle) {
        if (!(await hasDocumentsPermission("readwrite")))
          throw new Error("Нет прав");
        try {
          await projectRootHandle.removeEntry(SAVE_FILENAME);
        } catch (e) {
          if (!isMissingFileError(e)) throw e;
        }
      }
    }
    await runtime.storage.removeItem(SAVE_KEY);
    await runtime.storage.removeItem(LEGACY_SAVE_KEY);
  }
  // --------------------------------------------------------------------------
  // Общие элементы настроек
  // --------------------------------------------------------------------------
  function wireSaveFolderControls({ folderButton, infoText }) {
    async function updateFolderInfo() {
      if (!infoText) return;
      if (hasDesktopDocuments()) {
        infoText.text = `СОХРАНЕНИЯ:\n${SAVE_FILENAME}`;
        if (folderButton) {
          folderButton.isEnabled = false;
          folderButton.isVisible = false;
        }
      } else if (!supportsPreviewDocuments()) {
        infoText.text = "Запись в папку недоступна в этом режиме.";
        if (folderButton) folderButton.isEnabled = false;
      } else if (
        getNativeSaveTag() === PREVIEW_PICKER_TAG ||
        (await hasDocumentsPermission())
      ) {
        infoText.text = `ПАПКА ПОДКЛЮЧЕНА\n${SAVE_FILENAME}`;
        if (folderButton) folderButton.isEnabled = true;
      } else {
        infoText.text = "В Preview один раз выбери папку для сохранений.";
        if (folderButton) folderButton.isEnabled = true;
      }
      if (saveFolderProblem) infoText.text += `\n${saveFolderProblem}`;
    }

    folderButton?.addEventListener("click", () => {
        playClick();
      if (hasDesktopDocuments()) return;
      void requestDocumentsFromClick({ forcePicker: !projectRootHandle })
        .then(async () => {
          saveFolderProblem = "";
          await updateFolderInfo();
        })
        .catch(async (e) => {
          saveFolderProblem = e?.message || String(e);
          await updateFolderInfo();
        });
    });

    return { updateFolderInfo };
  }

  async function initSettingsMenu() {
    const get = (name) => runtime.objects[name]?.getFirstInstance() ?? null;
    const folderButton = get("settingsPickSaveFolderButton");
    const infoText = get("settingsInfoText");
    const saveFolder = wireSaveFolderControls({ folderButton, infoText });

    const musicSlider = get("MasterVolumeSlider");
    const effectsSlider = get("AmbientSlider");

    function configureVolumeSlider(slider, initialVolume) {
      if (!slider) return;
      slider.min = 0;
      slider.max = 100;
      slider.step = 1;
      slider.value = Math.round(initialVolume * 100);
    }

    configureVolumeSlider(musicSlider, getMusicVolume());
    configureVolumeSlider(effectsSlider, getEffectsVolume());

    let settingsUI;
    try {
      settingsUI = createSettingsController({
        beforeOpen: () => true,
        afterClose: () => runtime.goToLayout(MENU_LAYOUT),
      });
      settingsUI.open();
    } catch (e) {
      console.error("SIDE ECHO: не удалось создать экран настроек", e);
      runtime.goToLayout(MENU_LAYOUT);
      return;
    }

    const settingsEscape = (e) => {
      if (e.key === "Escape") settingsUI.close();
    };
    runtime.addEventListener("keydown", settingsEscape);
    cleanup = () => runtime.removeEventListener("keydown", settingsEscape);

    await saveFolder.updateFolderInfo();
  }

  // --------------------------------------------------------------------------
  // Главное меню
  // --------------------------------------------------------------------------
  // В raul-echo.webm искажение логотипа занимает кадры 195–211 при 30 кадрах/с.
  // Считаем по времени показанного кадра, включая повтор ролика и пропуски кадров.
  function followLogo(video) {
    const byFrame = typeof video.requestVideoFrameCallback === "function";
    let handle, last = 0, closed = false;
    function frame(_, info) {
      if (closed) return;
      const t = info?.mediaTime ?? video.currentTime;
      if (t < last - 1) last = 0;
      if (!introPending && last < 6.5 && t >= 6.5 && t < 212/30 && !document.hidden && !video.paused)
        playLogoSweep(212/30 - t);
      last = t;
      handle = byFrame ? video.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
    }
    frame();
    return () => {
      closed = true;
      if (byFrame) video.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
    };
  }

  function startMenuVideo(file, posters, isLogo = false) {
    if (typeof document === "undefined") return noop;
    const canvas = document.querySelector("canvas");
    if (!canvas) return noop;
    if (isLogo) setVisible(posters, false);

    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    Object.assign(video.style, {
      position: "absolute", pointerEvents: "none", objectFit: isLogo ? "contain" : "cover",
      background: isLogo ? "transparent" : "#080a0a", visibility: "hidden",
      opacity: isLogo ? "1" : "0.7", zIndex: isLogo ? "1" : "-1",
      mixBlendMode: isLogo ? "screen" : "normal",
    });
    const parent = canvas.parentElement;
    const isolation = parent.style.isolation;
    if (!isLogo) parent.style.isolation = "isolate";
    parent.insertBefore(video, canvas);
    function fitVideo() {
      // Корпус монитора начинается на Y=312. Центр логотипа — (960, 156).
      const width = isLogo ? canvas.offsetWidth * 800 / 1920 : canvas.offsetWidth;
      const height = isLogo ? width * 320 / 1080 : canvas.offsetHeight;
      Object.assign(video.style, {
        left: canvas.offsetLeft + (canvas.offsetWidth - width) / 2 + "px",
        top: canvas.offsetTop + (isLogo ? canvas.offsetHeight * 156 / 1080 - height / 2 : 0) + "px",
        width: width + "px", height: height + "px",
      });
    }
    fitVideo();
    const observer = new ResizeObserver(fitVideo);
    observer.observe(canvas);
    window.addEventListener("resize", fitVideo);
    let stopCue = noop;
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      window.removeEventListener("resize", fitVideo);
      stopCue();
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
      if (!isLogo) parent.style.isolation = isolation;
    }
    function fallback(error) {
      if (disposed) return;
      console.warn("SIDE ECHO: видео меню недоступно", file, error);
      setVisible(posters, true);
      dispose();
    }
    video.addEventListener("error", fallback);
    video.addEventListener("playing", () => {
      if (disposed) return;
      fitVideo();
      video.style.visibility = "visible";
      if (isLogo) stopCue = followLogo(video);
      setVisible(posters, false);
    }, { once: true });
    void (async () => {
      const src = await runtime.assets.getProjectFileUrl(file);
      if (disposed) return;
      video.src = src;
      await video.play();
    })().catch(fallback);
    return dispose;
  }

  function terminalSettings(refreshCheckpoint) {
    return {
      playClick,
      music: getMusicVolume(),
      effects: getEffectsVolume(),
      changeVolume(channel, value) {
        const music = channel === "music";
        (music ? setMusicVolume : setEffectsVolume)(value);
        const key = music ? MUSIC_VOLUME_KEY : EFFECTS_VOLUME_KEY;
        void runtime.storage.setItem(key, String(value)).catch(error => {
          console.warn("SIDE ECHO: не удалось сохранить громкость", error);
        });
      },
      canPickFolder: !hasDesktopDocuments() && supportsPreviewDocuments(),
      async folderStatus() {
        if (hasDesktopDocuments()) return "ДОКУМЕНТЫ";
        if (!supportsPreviewDocuments()) return "НЕДОСТУПНА";
        return getNativeSaveTag() || await hasDocumentsPermission("readwrite")
          ? "ПОДКЛЮЧЕНА" : "ВЫБРАТЬ";
      },
      async pickFolder() {
        await requestDocumentsFromClick({ forcePicker: true });
        if (runtime.layout.name === MENU_LAYOUT) await refreshCheckpoint?.();
      },
    };
  }

  async function initStartMenu() {
    const get = (name) => runtime.objects[name]?.getFirstInstance() ?? null;
    const newButton = get("menuNewGameButton");
    const continueButton = get("menuContinueButton");
    const settingsButton = get("menuSettingsButton");
    const loreButton = get("menuLoreButton");
    const exitButton = get("menuExitButton");
    const folderButton = get("settingsPickSaveFolderButton");
    const infoText = get("settingsInfoText");
    const titleText = get("menuTitleText");
    const menuBackground = get("menuBackground");
    const stopVideo = startMenuVideo("coast-menu-v2.mp4", [get("ФонМеню")].filter(Boolean));
    const stopLogo = startMenuVideo("raul-echo.webm",
      runtime.objects["ЛоготипМеню"]?.getAllInstances() ?? [], true);

    // Кадры menuBackground: 0 — старт игры, 1 — возврат/вход из игры.
    if (menuBackground && "animationFrame" in menuBackground) {
      menuBackground.animationSpeed = 0;
      menuBackground.animationFrame = menuBackgroundMode;
    }

    let checkpoint = null;
    let opening = false;
    const pictureReady = preparePicture(runtime);
    let picture;

    if (continueButton) continueButton.isEnabled = false;
    if (settingsButton) settingsButton.isEnabled = true;
    if (newButton) newButton.isEnabled = true;
    if (loreButton) loreButton.isEnabled = true;
    if (exitButton) exitButton.isEnabled = true;

    const terminal = mountTerminal({
      menuNewGameButton: newButton,
      menuContinueButton: continueButton,
      menuSettingsButton: settingsButton,
      menuLoreButton: loreButton,
      menuExitButton: exitButton,
    });
    cleanup = () => {
      opening = true;
      terminal?.destroy();
      stopLogo();
      stopVideo();
    };

    async function refreshCheckpoint() {
      try {
        checkpoint = await storageOperation(readResumableCheckpoint);
      } catch (e) {
        checkpoint = null;
        console.warn("SIDE ECHO: не удалось прочитать сохранение", e);
      }
      picture = await pictureReady;
      if (continueButton && !opening) continueButton.isEnabled = !!checkpoint;
    }

    settingsButton?.addEventListener("click", async () => {
      if (opening) return;
      playClick();
      if (!terminal) {
        runtime.goToLayout(SETTINGS_LAYOUT);
        return;
      }
      await volumeReady;
      if (opening || runtime.layout.name !== MENU_LAYOUT) return;
      terminal.openSettings(terminalSettings(refreshCheckpoint));
    });

    newButton?.addEventListener("click", () => {
      if (opening) return;
      opening = true;
      playClick();
      if (newButton) newButton.isEnabled = false;
      if (continueButton) continueButton.isEnabled = false;
      newGameSaveWarning = "";

      void (async () => {
        try {
          await requestDocumentsFromClick();
        } catch (e) {
          saveFolderProblem = e?.message || String(e);
        }
        try {
          await storageOperation(deleteCheckpoint);
        } catch (e) {
          newGameSaveWarning = "НЕ УДАЛОСЬ ОЧИСТИТЬ СОХРАНЕНИЕ";
        }
        loadForNextGame = null;
        menuBackgroundMode = 0;
        endScreenStats = null;
        // У логотипа свой зацикленный звуковой эффект, независимый от музыки.
        stopLogo();
        stopVideo();
        stopAmbient();
        revealGame = await showPrologue(runtime, startRadioHiss);
        runtime.goToLayout(GAME_LAYOUT);
      })().catch(async (e) => {
        console.error("SIDE ECHO: ошибка запуска новой игры", e);
        const reveal = revealGame;
        revealGame = null;
        if (reveal) await reveal();
        startAmbient("menu_theme", true);
        opening = false;
        if (newButton) newButton.isEnabled = true;
        await refreshCheckpoint();
        if (titleText) titleText.text = "НЕ УДАЛОСЬ ЗАПУСТИТЬ ИГРУ";
      });
    });

    continueButton?.addEventListener("click", async () => {
      if (opening || continueLocked || !checkpoint || !continueButton.isEnabled) return;
      opening = true;
      playClick();
      const saved = storageOperation(readResumableCheckpoint);
      revealGame = await showPicture(picture, startRadioHiss);
      try {
        loadForNextGame = await saved;
        if (!loadForNextGame) throw new Error("Файл сохранения не найден");
        menuBackgroundMode = 0;
        endScreenStats = null;
        runtime.goToLayout(GAME_LAYOUT);
      } catch (e) {
        saveFolderProblem = e?.message || String(e);
        loadForNextGame = null;
        await revealGame();
        revealGame = null;
        opening = false;
        await refreshCheckpoint();
      }
    });

    loreButton?.addEventListener("click", () => {
      playClick();
      if (opening) return;
      runtime.goToLayout(LORE_LAYOUT);
    });

    exitButton?.addEventListener("click", () => {
        playClick();
      if (titleText) titleText.text = "ЧТОБЫ ВЫЙТИ, ЗАКРОЙТЕ ВКЛАДКУ ИГРЫ";
    });

    void (async () => {
      await queuedStorage.catch(() => {});
      if (
        !hasDesktopDocuments() &&
        !hasPluginPreviewDocuments() &&
        typeof indexedDB !== "undefined"
      ) {
        try {
          projectRootHandle = await getRememberedDocuments();
        } catch (e) {
          console.warn(
            "SIDE ECHO: не удалось восстановить папку сохранений",
            e,
          );
        }
      }
      await refreshCheckpoint();
    })().catch((e) => {
      console.error("SIDE ECHO: фоновая инициализация меню", e);
      if (continueButton) continueButton.isEnabled = false;
      if (infoText)
        infoText.text = "Не удалось проверить сохранение. Новая игра доступна.";
    });
  }

  // --------------------------------------------------------------------------
  // Лор и авторы: отдельная прокручиваемая область поверх LoreAuthors.
  // --------------------------------------------------------------------------
  // Общий экран Маяка. Координаты привязаны к видимой области canvas.
  const atlas = "url(data:image/webp;base64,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)";
  function icon(el,index) {
    Object.assign(el.style,{backgroundImage:atlas,backgroundSize:"400% 200%",
      backgroundPosition:(index%4*100/3)+"% "+Math.floor(index/4)*100+"%",
      backgroundRepeat:"no-repeat",imageRendering:"pixelated"});
  }
  function part(tag,parent,cls,label) {
    const el=document.createElement(tag);
    el.className=cls;
    if(label!=null)el.textContent=label;
    parent.appendChild(el);
    return el;
  }
  function screen(title,code,close,action) {
    const root=part("section",document.body,"mayakScreen");
    root.setAttribute("role","dialog");
    root.setAttribute("aria-label",title);
    part("style",root,"",`
      @font-face{font-family:Mayak;src:url(data:font/ttf;base64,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MxUzNTMVBTUzFTM1MxUFNTMVMTUzFTE1MxUxNTMVMTUzFQU1MxUhNTMVyGRkZP5wZMhk/nBkyGT+cGTIZP5wZMhk/gxkZGRkZP4MZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAASAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcAABE1MxUxNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUHNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUHNTMVMTUzFTE1MxUxNTMVMTUzFWRkZGRk/gxkZGRkZGRkZP5wZGRkZGRkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAFQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwBHAEsATwBTAAARNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMTUzFTE1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxVkZGRkZP4MZGRkZGT+DGRkZGRk/nBkZGT+cGRkZGRk/gxkZGRkZP4MZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAADgAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwAAEzUzFTE1MxUxNTMVBTUzFSE1MxUHNTMVBTUzFTE1MxUVNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxVkZGRk/nBkASxkZGT+1GRkZP4MZAEsZP5wZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkABEAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMAABE1MxUhNTMVBTUzFSE1MxUFNTMVMzUzFTE1MxUFNTMVMzUzFTM1MxUFNTMVMTUzFTM1MxUFNTMVITUzFQU1MxUhNTMVZAEsZP4MZAEsZP4MZMhkZP4MZGRkZGT+DGRkyGT+DGQBLGT+DGQBLGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRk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ADMANwA7AD8AABE1MxUhNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUxNTMVMTUzFTE1MxUHNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxVkASxk/gxkASxk/gxkASxk/nBkZGRkZGT+DGQBLGT+cGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAA0AAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzAAARNTMVITUzFQU1MxUhNTMVBTUzFTM1MxUHNTMVBzUzFTM1MxUFNTMVITUzFQU1MxUhNTMVZAEsZP4MZAEsZP5wZGRkyGTIZGRk/nBkASxk/gxkASxkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAAFAAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwBHAEsATwAAETUzFSE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUxNTMVMTUzFTM1MxVkASxk/gxkASxk/gxkASxk/gxkZGRkZP4MZGRkZGT+DGRkZGRk/gxkZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAPAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAABE1MxUHNTMVBzUzFQc1MxUxNTMVMTUzFTE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMTUzFWRkZGRkZGRkZGT+cGQBLGT+DGQBLGT+DGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAASAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcAABM1MxUxNTMVMTUzFTE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMTUzFQU1MxUzNTMVBTUzFTM1MxUFNTMVITUzFWRkZGRk/gxkASxk/gxkASxk/nBkZGRk/tRkZGT+cGTIZP4MZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAARAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAAATNTMVBzUzFTE1MxUxNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTE1MxUxNTMVBzUzFchkyGRkZP5wZGRkZGT+DGRkZGRk/gxkZGRkZP5wZGRkyGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAEAAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AABE1MxUxNTMVMTUzFTE1MxUVNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxUHNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxVkZGRkZGRk/nBkZGRkZGRkZP4MZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAABQAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMARwBLAE8AABE1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTE1MxUxNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVZMhk/nBkZGRkZP4MZGRkZGT+DGRkZGRk/gxkZGRkZP4MZGRkZGT+DGTIZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAADQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMAABE1MxUhNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUxNTMVMTUzFTE1MxUHNTMVBzUzFQc1MxVkASxk/gxkASxk/gxkASxk/nBkZGRkZGRkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAPAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAABE1MxUxNTMVMzUzFQU1MxUxNTMVMzUzFQc1MxUHNTMVBzUzFQc1MxUzNTMVMTUzFQU1MxUzNTMVMTUzFWRkyGT+DGRkyGTIZMhkyGTIZMhkZP4MZMhkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAAJAAAAZAH0AlgAAwAHAAsADwATABcAGwAfACMAABM1MxUHNTMVBzUzFTE1MxUxNTMVMTUzFTE1MxUFNTMVFTUzFchkyGTIZGRkZGT+cGRkAfRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAkAAABkAfQCWAADAAcACwAPABMAFwAbAB8AIwAAEzUzFRU1MxUFNTMVMTUzFTE1MxUxNTMVMTUzFQc1MxUHNTMVyGRk/nBkZGRkZMhkyGQB9GRkZGRkZGRkZGRkZGRkZGRkZGRkZGQADwAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AAATNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUVNTMVMTUzFTE1MxUVNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxVkZGRkZP4MZGRkZGRkZGRk/gxkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQADQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMAABM1MxUxNTMVMTUzFTE1MxUFNTMVBzUzFQc1MxUHNTMVBzUzFRU1MxUxNTMVMTUzFTE1MxVkZGRkZP4MZGRkZGRkZGRkZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQABQAAASwB9AGQAAMABwALAA8AEwAAETUzFTE1MxUxNTMVMTUzFTE1MxVkZGRkZAEsZGRkZGRkZGRkZAAABwAAAAABkAK8AAMABwALAA8AEwAXABsAABE1MxUVNTMVFTUzFRU1MxUHNTMVBzUzFQc1MxVkZGRkyGTIZMhkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZAALAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAAATNTMVBzUzFTE1MxUxNTMVBTUzFTM1MxUzNTMVBTUzFQc1MxUHNTMVBzUzFchkyGRkZP5wZGRkZGT+1GRkZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQACwAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAAEzUzFQc1MxUHNTMVBzUzFQU1MxUzNTMVMzUzFQU1MxUxNTMVMTUzFQc1MxXIZGRkZGRkZP7UZGRkZGT+cGRkZMhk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AAIABwAFAAMAAQQJAAEACgAMAAMAAQQJAAIADgAWTWF5YWtSZWd1bGFyAE0AYQB5AGEAawBSAGUAZwB1AGwAYQByAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABXAAABAgEDAQQBBQEGAQcBCAEJAQoBCwEMAQ0BDgEPARABEQESARMBFAEVARYBFwEYARkBGgEbARwBHQEeAR8BIAEhASIBIwEkASUBJgEnASgBKQEqASsBLAEtAS4BLwEwATEBMgEzATQBNQE2ATcBOAE5AToBOwE8AT0BPgE/AUABQQFCAUMBRAFFAUYBRwFIAUkBSgFLAUwBTQFOAU8BUAFRAVIBUwFUAVUBVgFXBXUwMDMwBXUwMDMxBXUwMDMyBXUwMDMzBXUwMDM0BXUwMDM1BXUwMDM2BXUwMDM3BXUwMDM4BXUwMDM5BXUwNDEwBXUwNDExBXUwNDEyBXUwNDEzBXUwNDE0BXUwNDE1BXUwNDE2BXUwNDE3BXUwNDE4BXUwNDE5BXUwNDFBBXUwNDFCBXUwNDFDBXUwNDFEBXUwNDFFBXUwNDFGBXUwNDIwBXUwNDIxBXUwNDIyBXUwNDIzBXUwNDI1BXUwNDJCBXUwNDJDBXUwNDJGBXUwNDI0BXUwNDJEBXUwNDJFBXUwNDI3BXUwMDI1BXUyMTkwBXUyMTkyBXUwMDUzBXUwMDQzBXUwMDJEBXUwMDNFBXUyMTkxBXUyMTkzBXUwMDIwBXUwMDQ1BXUwMDRFBXUwMDU0BXUwMDUyBXUwNDAxBXUwNDJBBXUwMDJFBXUwMDJDBXUwMDNBBXUwMDNCBXUwMDIxBXUwMDNGBXUwMDI4BXUwMDI5BXUwMDJGBXUwMDJCBXUwMDIyBXUwMEFCBXUwMEJCBXUyMDI2BXUwMDdDBXUyMTE2BXUwMDVBBXUwMEIwBXUyMDE0BXUyMDEzBXUyMDExBXUyMDFDBXUyMDFEBXUyMDFFBXUwMDREBXUwMDQ4BXUwMDU4BXUwMDQxBXUwMDQyBXUwMDRGBXUwMDUwBXUwMDRC)}
      .mayakScreen{position:fixed;z-index:1000010;width:1600px;height:900px;transform-origin:0 0;
        padding:35px 48px 45px;background:#100e09;box-shadow:inset 0 0 60px #000;
        color:#b3ffa0;font:26px/1.35 Mayak,monospace;text-transform:uppercase;text-shadow:0 0 8px #80f8764a}
      .mayakScreen,.mayakScreen *{box-sizing:border-box}
      .mayakScreen .tube{height:100%;position:relative;padding:38px 55px 28px;border:10px solid #211e14;border-radius:52px;
        outline:4px solid #56452c;box-shadow:0 0 0 12px #362c1d,inset 0 0 70px #000,0 8px 0 14px #1f190f;
        background:radial-gradient(ellipse at 50% 40%,#102b19,#05130c 76%,#020604);overflow:hidden;
        display:grid;grid-template-rows:74px minmax(0,1fr) 64px;gap:18px}
      .mayakScreen .tube:after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(transparent 0 3px,#0002 3px 4px)}
      .mayakScreen header,.mayakScreen footer{display:flex;align-items:center;gap:28px;border-bottom:2px solid #659859}
      .mayakScreen footer{border:0;border-top:2px solid #659859;font-size:21px;color:#95cf86}
      .mayakScreen .heading{font-size:38px;color:#deffd1}
      .mayakScreen .id{color:#8acb77;font-size:22px}
      .mayakScreen .right{margin-left:auto;color:#ffda87;white-space:nowrap}
      .mayakScreen button{cursor:pointer;border:none;background:transparent;color:inherit;font:inherit;text-transform:inherit;text-align:left;padding:9px 14px}
      .mayakScreen button:hover,.mayakScreen button:focus-visible,.mayakScreen button[aria-current=true]{outline:0;background:#94f37c26;color:#ecffdb;box-shadow:inset 4px 0 #acff8d}
      .mayakScreen .exit{white-space:nowrap;margin-left:auto;color:#d4ffbe;font-size:24px}
      .mayakScreen .exit + .exit{margin-left:0}
      .mayakScreen .body{display:grid;min-height:0;grid-template-columns:422px 1fr;gap:36px}
      .mayakScreen nav{display:flex;flex-direction:column;gap:7px;border-right:1px solid #4d7846;padding:6px 25px 0 0;font-size:23px}
      .mayakScreen nav button{min-height:57px}
      .mayakScreen article,.mayakScreen .goods{overflow:auto;overscroll-behavior:contain;scrollbar-color:#86cf76 #09190f;scrollbar-width:thin}
      .mayakScreen article{padding:10px 30px 15px 0;color:#c2edb7;white-space:pre-line;font-size:26px;line-height:1.48}
      .mayakScreen .sub{font-size:31px;color:#ffda87;margin-bottom:20px}
      .mayakScreen .goods{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,minmax(168px,1fr));gap:10px 26px}
      .mayakScreen .item{display:grid;grid-template-columns:144px 1fr;gap:12px;align-items:center;border-bottom:1px solid #426541;background:#122d1a66;padding-right:15px}
      .mayakScreen .item:hover{background:#193820}
      .mayakScreen .art{width:142px;height:142px;filter:drop-shadow(3px 5px 2px #0009)}
      .mayakScreen .name{display:flex;justify-content:space-between;font-size:24px;color:#d7ffc8;gap:8px}
      .mayakScreen .cost{color:#ffda87;white-space:nowrap;font-size:23px}
      .mayakScreen .desc{font-size:21px;line-height:1.24;color:#a6cf9e;margin:7px 0;min-height:53px}
      .mayakScreen .buy{font-size:22px;padding:4px 10px;color:#baff98;border:1px solid #669a58}
      .mayakScreen .buy:disabled{opacity:.55;cursor:default;background:transparent;box-shadow:none}
      .mayakScreen .status{font-size:20px;line-height:1.2}
      .mayakScreen .status.warn{color:#ffc177}
      .mayakScreen .status.ok{color:#cdffb9}
    `);
    const tube=part("div",root,"tube"),head=part("header",tube,"");
    part("span",head,"id","Маяк-11 / "+code);
    part("span",head,"heading",title);
    const badge=part("span",head,"right");
    const body=part("div",tube,"body"),foot=part("footer",tube,"");
    const msg=part("div",foot,"status");
    const exit=part("button",foot,"exit","> "+close+"  ESC");
    exit.onclick=action;
    function addFooterButton(label,handler,cls="exit"){
      const button=part("button",foot,cls,"> "+label);
      foot.insertBefore(button,exit);
      button.onclick=handler;
    }
    const canvas=document.querySelector("canvas");
    function fit(){
      const r=canvas.getBoundingClientRect();
      const scale=Math.min(r.width/1600,r.height/900);
      Object.assign(root.style,{left:(r.left+(r.width-1600*scale)/2)+"px",top:(r.top+(r.height-900*scale)/2)+"px",transform:"scale("+scale+")"});
    }
    fit();window.addEventListener("resize",fit);
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(fit):null;
    observer?.observe(canvas);
    return {root,body,msg,badge,addFooterButton,remove(){observer?.disconnect();window.removeEventListener("resize",fit);root.remove();}};
  }

  function reader(lore,exit,{closeLabel=lore?"В меню":"Закрыть",onLore=null}={}){
    const panel=screen(lore?"Лор и авторы":"Памятка оператора",lore?"Архив":"Справка",closeLabel,exit);
    if(onLore)panel.addFooterButton("Лор и авторы",onLore,"archive");
    const nav=part("nav",panel.body,""),page=part("article",panel.body,"");
    page.tabIndex=0;
    const sections=[];
    const names=lore?["О мире","Эхо","О проекте","Авторы"]:["Подготовка","Приём сигнала","Вопросы","Улики","Кошка","Решение","Энергия"];
    const chunks=(lore?LORE_AUTHORS_TEXT:HINT_MEMO_TEXT).trim().split(lore?/\n(?=О МИРЕ\n|ЭХО\n|О ПРОЕКТЕ\n|АВТОРЫ\n)/:/\n(?=\d+\. )/);
    const intro=chunks.shift().split("\n").slice(1).join("\n").trim();
    chunks.forEach((s,i)=>{
      const [heading,...lines]=s.trim().split("\n");
      sections.push({heading,body:(i===0?intro+"\n\n":"")+lines.join("\n").trim()});
    });
    let selected=0;
    const buttons=sections.map((s,i)=>{
      const b=part("button",nav,"");
      b.onclick=()=>{playClick();show(i);};return b;
    });
    const title=part("div",page,"sub"),text=part("div",page,"");
    function show(i){
      selected=i;
      buttons.forEach((b,j)=>{
        b.textContent=(j===i?"> ":"  ")+String(j+1).padStart(2,"0")+"  "+names[j];
        b.setAttribute("aria-current",String(j===i));
      });
      title.textContent=sections[i].heading;text.textContent=sections[i].body;
      panel.badge.textContent="0"+(i+1)+" / 0"+sections.length;
      page.scrollTop=0;
    }
    const keys=e=>{
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();show((selected+(e.key==="ArrowLeft"?-1:1)+sections.length)%sections.length);
      }
    };
    panel.msg.textContent="← →  Разделы       ↑ ↓  Прокрутка";
    document.addEventListener("keydown",keys);
    show(0);page.focus({preventScroll:true});
    return ()=>{document.removeEventListener("keydown",keys);panel.remove();};
  }

  async function initLoreScreen(){
    for(const n of ["LoreTitleText","LoreBackButton","EscHint","loreBackButton","loreText"]){
      const o=runtime.objects[n]?.getFirstInstance();if(o)o.isVisible=false;
    }
    let leaving=false;
    function leave(){if(!leaving){leaving=true;playClick();runtime.goToLayout(MENU_LAYOUT);}}
    const close=reader(true,leave);
    const key=e=>{if(e.key==="Escape")leave();};
    runtime.addEventListener("keydown",key);
    cleanup=()=>{runtime.removeEventListener("keydown",key);close();};
  }

  async function initEndScreen() {
    const get = (name) => runtime.objects[name]?.getFirstInstance() ?? null;
    const titleText = get("endTitleText");
    const stats = endScreenStats || INITIAL_VARIABLES;
    const endMenuButton = get("endMenuButton");

    async function returnToMenu() {
      playClick();
      try {
        await storageOperation(async () => {
          // Дожидаемся последнего автосохранения. Предпросмотр блокирует
          // кнопку до новой смены, но не удаляет реальное сохранение.
          continueLocked = true;
          loadForNextGame = null;
          if (stats.preview) return;
          if (activeCheckpointId) {
            try { await runtime.storage.setItem(FINISHED_SAVE_KEY, activeCheckpointId); }
            catch (error) { console.warn("SIDE ECHO: не удалось отметить конец смены", error); }
          }
          await deleteCheckpoint();
        });
      } catch (error) {
        console.warn("SIDE ECHO: не удалось очистить сохранение после смены", error);
      }
      endScreenStats = null;
      runtime.goToLayout(MENU_LAYOUT);
    }

    if (stats.coinSide || stats.Status === "Смерть" || stats.completedShift) {
      // Прячем стандартные итоги до первого кадра. Экран остаётся закрытым
      // при выходе из отчёта, пока главное меню не успеет отрисоваться.
      if (endMenuButton) endMenuButton.isVisible = false;
      let reveal;
      if (stats.coinSide) reveal = await showCoinEnding(runtime, stats.coinSide, startRadioHiss);
      else if (stats.completedShift) reveal = await showShiftEnding(runtime, startRadioHiss, stats);
      else reveal = await showBadEnding(runtime, startRadioHiss);
      if (reveal) {
        revealGame = reveal;
        await returnToMenu();
        return;
      }
    }

    if (titleText) { titleText.isVisible = true; titleText.text = END_TEXT.title + "\n" + (stats.Status || "Провал"); }
    const panel = get("endPanel"); if (panel) panel.isVisible = true;
    for (const [objectName, label, varName] of END_FIELD_DEFS) {
      const obj = get(objectName);
      if (obj) { obj.isVisible = true; obj.text = `${label}: ${stats[varName] ?? 0}`; }
      if (obj && stats.Status === "Смерть") obj.isVisible = false;
    }

    if (stats.Status === "Смерть") {
      const msg = get("endEnergyText");
      if (msg) {
        Object.assign(msg, { isVisible: true, x: 200, y: 350, width: 1200, height: 420,
          text: "Рауль заснул за пультом. Эхо подчинило его разум. Прежняя личность не обнаружена." });
      }
    }
    if (stats.coinSide) {
      for (const [name] of END_FIELD_DEFS) { const obj = get(name); if (obj) obj.isVisible = false; }
      if (titleText) titleText.text = stats.coinSide === "eye" ? "Монета помогает вам пробудиться" : "Удача не на вашей стороне";
    }
    if (endMenuButton) endMenuButton.isVisible = true;
    endMenuButton?.addEventListener("click", returnToMenu);
  }

  // --------------------------------------------------------------------------
  // Жизненный цикл layout'ов и инициализация игровой сцены
  // --------------------------------------------------------------------------
  runtime.addEventListener("beforeanylayoutend", () => {
    stopAmbient();
    cleanup();
    cleanup = noop;
  });

  runtime.addEventListener("beforeanylayoutstart", async ({ layout }) => {
    if (
      layout.name !== MENU_LAYOUT &&
      layout.name !== SETTINGS_LAYOUT &&
      layout.name !== LORE_LAYOUT &&
      layout.name !== END_LAYOUT &&
      layout.name !== GAME_LAYOUT
    ) {
      return;
    }
    applyHtmlButtonPresets();
    applyButtonFontPresets();
    preloadSounds();
    if (layout.name === GAME_LAYOUT && !revealGame) startAmbient();
    if (layout.name === MENU_LAYOUT) {
      if (!introPending) startAmbient("menu_theme", true);
      await initStartMenu();
      // Возврат из эпилога или после ошибки загрузки смены.
      if (revealGame) {
        void revealGame(runtime);
        revealGame = null;
      }
      return;
    }
    if (layout.name === LORE_LAYOUT) {
      startAmbient("menu_theme");
      await initLoreScreen();
      return;
    }
    if (layout.name === SETTINGS_LAYOUT) {
      await initSettingsMenu();
      return;
    }
    if (layout.name === END_LAYOUT) {
      // Не задерживаем запуск layout на всё время чтения эпилога.
      void initEndScreen();
      return;
    }
    const restoredSave = loadForNextGame;
    activeCheckpointId = checkpointId(restoredSave);
    loadForNextGame = null;
    const runtimeListeners = [];
    const onRuntime = (name, cb) => {
      runtime.addEventListener(name, cb);
      runtimeListeners.push([name, cb]);
    };

    const getOne = (name) => runtime.objects[name]?.getFirstInstance() ?? null;
    const getAll = (name) => runtime.objects[name]?.getAllInstances() ?? [];

    let config, generatorData;
    try {
      [config, generatorData] = await Promise.all([
        loadGameConfig(),
        loadGeneratorData(runtime),
      ]);
    } catch (error) {
      if (!revealGame) throw error;
      console.error("SIDE ECHO: ошибка загрузки смены", error);
      runtime.goToLayout(MENU_LAYOUT);
      return;
    }
    const varManager = runtime.objects.varManager.getFirstInstance();

    // Новая игра получает стартовые значения; продолжение восстанавливает только
    // поля из белого списка, чтобы посторонние данные файла не попали в runtime.
    if (!restoredSave) {
      Object.assign(varManager.instVars, INITIAL_VARIABLES);
    } else {
      for (const name of VAR_NAMES) {
        if (Object.hasOwn(restoredSave.variables, name)) {
          varManager.instVars[name] = restoredSave.variables[name];
        }
      }
    }

    runtime.globalVars.isTransitioning = 0;
    runtime.globalVars.shopOpen = 0;
    runtime.globalVars.roomSelect = restoredSave?.roomSelect === 1 ? 1 : 0;

    // ------------------------------------------------------------------------
    // Ссылки на объекты HUD, диалогов и устройств
    // ------------------------------------------------------------------------
    const energyText = getOne("energyText");
    const deskCandle = getOne("deskCandle");
    const energyBar = getOne("energyBar");
    const energyBarBG = getOne("energyBarBg");
    const energyButtons = [
      getOne("energyButton"),
      getOne("energyButton2"),
      getOne("energyButton3"),
    ].filter(Boolean);
    const oldCoffee = getOne("coffeeButton");
    if (oldCoffee) oldCoffee.isVisible=false;
    applyHtmlButtonPresets();
    applyButtonFontPresets();

    const dialogText = getOne("dialogText");
    const dialogTabRadio = getOne("dialogTabRadio");
    const dialogTabDevices = getOne("dialogTabDevices");
    const dialogTabListOfExOnes = getOne("dialogTabListOfExOnes");
    const askButton = getOne("askButton");
    const transferButton = getOne("transferButton");
    const declineButton = getOne("declineButton");
    const radioButtons = [askButton, transferButton, declineButton].filter(
      Boolean,
    );
    const questionItems = getAll("questionItemText").sort((a, b) => a.y - b.y);
    const cameraObj = getOne("cameraObj");
    if (cameraObj)
      cameraObj.x = runtime.globalVars.roomSelect === 1 ? 2905 : 935;

    const settingsButton = getOne("settingsButton");
    const saveNoticeText = getOne("saveNoticeText");
    if (saveNoticeText) saveNoticeText.isVisible = false;
    let saveNoticeExpires = 0;
    const hintCloseButton = getOne("hintCloseButton");
    const endMenuButton = getOne("endMenuButton");
    const endTempButton = getOne("endTempButton");
    const energySegments = getAll("energySegment").sort((a, b) => a.x - b.x);
    const changeFrameButton = getOne("changeFrameButton");
    // У обеих комнат одна кнопка Construct. Меняем только рисунок и сторону.
    function turnArrow(mirror) {
      const chevron = "M8 2h3v2H9v2H7v2H5v2h2v2h2v2h2v2H8v-1H6v-2H4v-2H2V7h2V5h2V3h2Z";
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 19" shape-rendering="crispEdges">
        <g transform="${mirror ? "translate(22 0) scale(-1 1)" : ""}" stroke="#271b10" stroke-width="2" paint-order="stroke">
          <path d="${chevron}" transform="translate(9 0)" fill="#deb77a"/>
          <path d="${chevron}" fill="#fff2cb"/>
        </g></svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
    const turnArrows = [turnArrow(false), turnArrow(true)];
    let turnSide = -1;
    
    const shopButton = getOne("shopButton");
    const catFace = getOne("catFace");

    // Радиоприёмник: жёлтый экран, частота, standby-надпись, декоративная ручка
    const radioFreqText = getAll("radioFreqText").sort((a,b)=>a.x-b.x)[0];
    const radioStandbyText = getOne("radioStandbyText");
    if(radioStandbyText){radioStandbyText.text="";radioStandbyText.isVisible=false;}
    const radioTuneKnob = getOne("radioTuneKnob");
    const radioControls = getAll("radioFreqText").sort((a,b)=>a.x-b.x);
    const [ ,radioMinus,radioPlus] = radioControls;
    if (radioMinus) radioMinus.text = "-"; if (radioPlus) radioPlus.text = "+";

    let desk = null;
    let overlay = null;

    // ------------------------------------------------------------------------
    // Баланс и состояние текущей смены
    // ------------------------------------------------------------------------
    const MAX_ENERGY = 25;
    const CURRENCY_LABEL = "ТАЛОНЫ";

    const COFFEE_PRICE = 7;
    const COFFEE_RESTORE = 15;
    const COFFEE_MAX = 1;
    const CAN_PRICE = 4;
    const CAN_MAX = 2;
    const CATFOOD_PRICE = 3;
    const CATFOOD_MAX = 3;
    const CANDLE_PRICE = 2;
    const CANDLE_MAX = 2;
    const COIN_PRICE = 8;
    const MODULE_PRICE = 2, MODULE_MAX = 2;
    let modulesBought = Math.max(0, Math.min(2, restoredSave?.inventory?.modulesBought ?? 0));
    // Старые сохранения уже содержат заряды купленных модулей.
    let modulesInStock = Math.min(modulesBought, Math.max(0, Math.trunc(restoredSave?.inventory?.modulesInStock ?? 0)));
    let lastModuleSignal = restoredSave?.inventory?.lastModuleSignal ?? 0;
    let noiseRemaining = Math.max(0, Math.min(7, restoredSave?.inventory?.noiseRemaining ?? 3));
    varManager.instVars.Energy = Math.max(0, Math.min(MAX_ENERGY, varManager.instVars.Energy));
    const energyCosts = [1, 1, 1];

    let isGameOver = false;
    let decisionPending = false;
    let nextCallTimer = null;
    let isShopDisabled = restoredSave?.isShopDisabled === true;
    let isTutorialPhase = !restoredSave && !isShopDisabled;
    let firstCallSoundPending = !restoredSave || restoredSave?.firstCallPending === true;

    // Кадры: 0 — пунктир (нет кошки), 1 — спокойная, 2 — шипящая.
    // После кормления кошка появляется сразу и остаётся до первого шипения.
    const savedCat = restoredSave?.cat;
    let catTargetCall = savedCat?.targetCall ?? 0;
    let catCooldownThrough = savedCat?.cooldownThrough ?? 0;
    let catState = savedCat?.state === 2 || (savedCat?.state === 1 && savedCat?.hissed)
      ? 2 : savedCat?.state === 1 ? 1 : 0;
    if (catState === 0 && catTargetCall > catCooldownThrough && catTargetCall > 0) catState = 1;
    if (catState > 0) catTargetCall = 0; // корм уже был использован
    const catExposed = new Set(savedCat?.version === 2 || savedCat?.version === 3 ? savedCat.exposed ?? [] : []);
    decisionPending = restoredSave?.betweenCalls === true;

    const devicesUsed = restoredSave?.devicesUsed || [false, false, false];
    const chatHistory = restoredSave?.chatHistory || [];
    // В старом сохранении убираем только пару «вопрос о кодовой фразе / ответ»,
    // сохраняя остальные реплики и потраченную энергию.
    if (restoredSave && restoredSave.questionVersion !== 2) {
      for (let i = chatHistory.length - 1; i >= 0; i--) {
        if (/^\[color=#aaaaaa\]>.*(?:кодовую фразу|кодовая фраза)/i.test(chatHistory[i])) {
          chatHistory.splice(i, 2);
        }
      }
    }
    const deviceChatHistory = restoredSave?.deviceChatHistory || [];
    let callNumber =
      Number.isInteger(restoredSave?.callNumber) && restoredSave.callNumber >= 1
        ? restoredSave.callNumber
        : 1;

    let shiftPersons = restoredSave?.shiftPersons;
    if (!shiftPersons) {
      shiftPersons = generateShiftPersons(generatorData);
    }

    // Загружаем инвентарь и активные эффекты
    let coffeeInStock = restoredSave?.inventory?.coffeeInStock ?? false;
    let coinOwned = restoredSave?.inventory?.coinOwned === true;
    let coinPurchased = coinOwned || restoredSave?.inventory?.coinPurchased === true;
    const savedSide = restoredSave?.inventory?.coinSide;
    let coinSide = savedSide === "eye" || savedSide === "skull" ? savedSide : null;
    function rollCoin() {
      // Один бросок на смену. При продолжении после последнего ответа сохраняем исход.
      coinSide ??= Math.random() < 0.5 ? "skull" : "eye";
      return coinSide;
    }
    let cansInStock = restoredSave?.inventory?.cansInStock ?? restoredSave?.inventory?.cannedStock ?? 0;
    let candlesInStock = restoredSave?.inventory?.candlesInStock ?? restoredSave?.inventory?.candleStock ?? 0;

    let cannedActive = restoredSave?.consumables?.cannedActive?.filter(n => Number.isInteger(n) && n > 0) ?? (restoredSave?.activeEffects?.canTicks > 0 ? [restoredSave.activeEffects.canTicks] : []);
    let candleProtected = restoredSave?.consumables?.candleProtected === true;
    let candleTicks = Math.min(2, restoredSave?.consumables?.candleLeft ?? restoredSave?.activeEffects?.candleTicks ?? 0);
    const usedThisCall = { canned: !!restoredSave?.consumables?.usedThisCall?.canned, candle: !!restoredSave?.consumables?.usedThisCall?.candle };


    // ------------------------------------------------------------------------
    // Список ожидания и текущий абонент
    // ------------------------------------------------------------------------
    function shuffledIndices(n) {
      const a = Array.from({ length: n }, (_, i) => i);
      for (let i = a.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
    // Проверяем, что сохранённый порядок — полноценная перестановка индексов смены.
    const isPermutation = (a, n) =>
      Array.isArray(a) &&
      a.length === n &&
      new Set(a).size === n &&
      a.every((v) => Number.isInteger(v) && v >= 0 && v < n);
    const waitOrder = isPermutation(
      restoredSave?.waitOrder,
      shiftPersons.length,
    )
      ? restoredSave.waitOrder.slice()
      : shuffledIndices(shiftPersons.length);
    const crossedCouriers = shiftPersons.map(
      (_, i) => restoredSave?.crossedCouriers?.[i] === true,
    );

    function getSpeaker(person) {
      return person?.isEcho && person.echo_value ? person.echo_value : person;
    }

    // Служебные реплики и вопросы всегда серые и начинаются со стрелки.
    function formatRadioNotice(text) {
      return `[color=#aaaaaa]> ${text}[/color]`;
    }

    // Имя абонента выделено жирным, а его ответ всегда начинается с новой строки.
    function formatCallerReply(text) {
      return `[color=#84e6a6][b]${currentSpeaker.name}:[/b][/color]\n${text}`;
    }

    let currentPerson = restoredSave?.currentPerson || shiftPersons[0] || null;
    // Кодовая фраза больше не является уликой, включая продолжение старой смены.
    // Остальные данные и ошибки уже сгенерированных курьеров не меняем.
    for (const person of [...shiftPersons, currentPerson]) {
      if (!person) continue;
      delete person.code_phrase;
      if (person.echo_value) delete person.echo_value.code_phrase;
      if (Array.isArray(person.mistakes))
        person.mistakes = person.mistakes.filter(field => field !== "code_phrase");
    }
    let currentSpeaker = getSpeaker(currentPerson);

    // Память Эха живёт в пределах текущей смены и входит в автосохранение.
    const echoMemory = {
      heardPhrases: Array.isArray(restoredSave?.echoMemory?.heardPhrases) ? restoredSave.echoMemory.heardPhrases.slice(-30) : [],
      knownVoices: Array.isArray(restoredSave?.echoMemory?.knownVoices) ? restoredSave.echoMemory.knownVoices.slice(-20) : [],
      knownRoutes: Array.isArray(restoredSave?.echoMemory?.knownRoutes) ? restoredSave.echoMemory.knownRoutes.slice(-20) : [],
      receivedCoordinates: Array.isArray(restoredSave?.echoMemory?.receivedCoordinates) ? restoredSave.echoMemory.receivedCoordinates.slice(-20) : [],
      knownDecisions: Array.isArray(restoredSave?.echoMemory?.knownDecisions) ? restoredSave.echoMemory.knownDecisions.slice(-30) : [],
    };

    // ------------------------------------------------------------------------
    // Радиоприёмник: поиск частоты, handshake и установленное соединение
    // ------------------------------------------------------------------------
    let tuned = restoredSave?.radio?.tuned ?? 1000;
    let radioPhase = restoredSave?.radio?.phase === "connected" || (restoredSave && !restoredSave.radio && !firstCallSoundPending && !decisionPending) ? "connected" : "search";
    let handshakeTimer = null;
    // Между звонками сохраняем частоту и переписку. История очистится только
    // при точной настройке на новый сигнал в tuneRadio().
    function prepareRadio(resetFrequency = true, clearHistory = true) {
      radioPhase = "search"; catExposed.clear(); updateCatUI();
      if (resetFrequency) {
        tuned = Math.max(1, Math.min(2000, Math.round(currentSpeaker.frequency * 10) - 5));
      }
      if (clearHistory) chatHistory.length = 0;

      setRadioFrequency(); renderDialog();
    }
    // Частота хранится в десятых долях МГц; диапазон 0.1–200.0 не зацикливается.
    function tuneRadio(delta, checkpoint = true) {
      if (isGameOver || firstCallSoundPending || decisionPending || radioPhase !== "search") return;
      const nextTuned = Math.max(1, Math.min(2000, tuned + delta));
      if (nextTuned === tuned) return;
      tuned = nextTuned;
      // Старый разговор очищается сразу при первом изменении частоты.
      if (chatHistory.length > 0) {
        chatHistory.length = 0;
        renderDialog();
      }
      setRadioFrequency();
      if (tuned === Math.round(currentSpeaker.frequency * 10)) {
        radioPhase = "handshake";
        if (!applySignalEnergy()) return;
        dialogTab = "radio";
        chatHistory.length = 0;
        chatHistory.push(formatCallerReply("Приём. Курьер вызывает Маяк-11. Маяк, ответьте..."));
        playSound("newCall"); beginCatCall(); updateInventoryUI(); renderDialog();
        handshakeTimer = setTimeout(() => {
          chatHistory.push(formatRadioNotice("Приём. Говорит Маяк-11. Как слышно?")); renderDialog();
          handshakeTimer = setTimeout(() => {
            const greeting = generatePhrase("greetings");
            chatHistory.push(formatCallerReply(greeting));
            rememberEchoTransmission(currentPerson, "greetings", greeting);
            radioPhase = "connected"; renderDialog(); void saveCheckpoint("action");
          }, 1200);
        }, 1200);
      }
      if (checkpoint || radioPhase !== "search") void saveCheckpoint("action");
    }
    function setRadioFrequency() { desk?.updateFrequency(); }
    function setRadioEmpty() { desk?.updateFrequency(); }
    const DEVICE_NAMES = [
      "Анализатор шума",
      "Анализатор голоса",
      "Радар погоды",
    ];
    const callText = () =>
      currentSpeaker && currentSpeaker.frequency
        ? `Частота: ${currentSpeaker.frequency} МГц`
        : `Звонок Nº ${callNumber}`;

    if (isShopDisabled && shopButton) shopButton.isVisible = false;

    // ------------------------------------------------------------------------
    // Отрисовка HUD: энергия, валюта, инвентарь и кошка
    // ------------------------------------------------------------------------
    let lastDisplayedEnergy = NaN;
    let lastDisplayedCredits = NaN;
    let creditsFlashTimer = null;
    const creditsTexts = getAll("creditsText").concat(
      getAll("shopCreditsText"),
    );
    const creditsBaseColor = new Map();
    creditsTexts.forEach((t) => creditsBaseColor.set(t, [...t.colorRgb]));

    function updateEnergyUI() {
      const energy = varManager.instVars.Energy = Math.max(0, Math.min(MAX_ENERGY, varManager.instVars.Energy));
      if (energyText) energyText.isVisible = false;
      if (energy === lastDisplayedEnergy) return;
      if (Number.isFinite(lastDisplayedEnergy) && energy > lastDisplayedEnergy) playSound("energyReFill");
      lastDisplayedEnergy = energy;
      if (energyText) { energyText.text = ""; energyText.isVisible = false; }
      setVisible([...energySegments,energyBar,energyBarBG].filter(Boolean),false);
      const isOutOfEnergy = energy <= 0;
      energyButtons.forEach((btn, idx) => {
        btn.opacity = isOutOfEnergy || devicesUsed[idx] ? 0.2 : 1.0;
      });
    }

    function updateCreditsUI() {
      const credits = varManager.instVars.Credits;
      if (credits === lastDisplayedCredits) return;
      const previous = lastDisplayedCredits;
      lastDisplayedCredits = credits;
      const label = `${CURRENCY_LABEL}: ${credits}`;
      creditsTexts.forEach((t) => {
        if (t.text !== label) t.text = label;
      });
      if (!Number.isNaN(previous)) {
        const flash = credits > previous ? [0.4, 1, 0.5] : [1, 0.4, 0.4];
        creditsTexts.forEach((t) => {
          t.colorRgb = flash;
        });
        clearTimeout(creditsFlashTimer);
        creditsFlashTimer = setTimeout(() => {
          creditsTexts.forEach((t) => {
            t.colorRgb = creditsBaseColor.get(t);
          });
        }, 400);
      }
    }

    function updateDeskCandle() {
      // Заряд списывается при подключении, а свеча укорачивается после решения.
      // В перерыве после второго сигнала остаётся пустая банка (кадр 2).
      deskCandle.isVisible = (candleTicks > 0 || candleProtected) && runtime.globalVars.shopOpen !== 1;
      if (!deskCandle.isVisible) return;
      const burning = candleProtected && !decisionPending && radioPhase !== "search";
      const frame = 2 - candleTicks - (burning ? 1 : 0);
      if (deskCandle.animationFrame !== frame) deskCandle.animationFrame = frame;
    }

    function updateInventoryUI() {
      updateDeskCandle();
      desk?.syncSupplies();
    }

    function updateCatUI() {
      if (!catFace) return;

      if (catFace.animationSpeed !== 0) {
        catFace.stopAnimation();
        catFace.animationSpeed = 0;
      }
      if (catFace.animationFrame !== catState) catFace.animationFrame = catState;
      const visible = runtime.globalVars.roomSelect !== 1 && !isGameOver;
      if (catFace.isVisible !== visible) catFace.isVisible = visible;
    }

    // ------------------------------------------------------------------------
    // Диалоги и подстановка данных абонента в реплики
    // ------------------------------------------------------------------------
    let dialogTab = restoredSave?.dialog?.tab || "radio";
    let currentDevice = Number.isInteger(restoredSave?.dialog?.device)
      ? restoredSave.dialog.device
      : null;

    function generatePhrase(categoryKey) {
      // Новый генератор заранее закрепляет реплики за записью смены.
      const prepared = currentPerson?.dialogue?.[categoryKey];
      if (typeof prepared === "string" && prepared) return prepared;
      if (categoryKey === "route") {
        return `Следую из ${currentSpeaker.route?.start || "неизвестной точки"} в ${currentSpeaker.route?.end || "неизвестную точку"}.`;
      }
      if (categoryKey === "sound") return "Посторонних звуков не различаю.";
      if (!config.answers || !config.answers[categoryKey]) return "...";
      let pool = config.answers[categoryKey];
      if (!Array.isArray(pool) || pool.length === 0) return "...";
      const template = pool[randomInt(pool.length)];
      if (!currentSpeaker) return template;
      return template
        .replace(/{name}/g, currentSpeaker.name || "")
        .replace(/{cargo}/g, currentSpeaker.cargo || "")
        .replace(/{weather}/g, currentSpeaker.weather || "")
        .replace(/{biome}/g, currentSpeaker.biome || "")
        .replace(/{route_start}/g, currentSpeaker.route?.start || "")
        .replace(/{route_end}/g, currentSpeaker.route?.end || "");
    }

    // Запоминаем только реально прозвучавшие реплики обычных курьеров.
    // Собственные слова Эха не становятся для него новым источником знаний.
    function rememberEchoTransmission(person, category, spokenText) {
      if (!person || person.isEcho || typeof spokenText !== "string" || !spokenText.trim()) return;
      const cleanText = spokenText.replace(/\[\/?(?:color|b|i|u)(?:=[^\]]+)?\]/gi, "").trim();
      if (cleanText) {
        echoMemory.heardPhrases.push({ text: cleanText.slice(0, 500), category, signalNumber: person.signalNumber || callNumber, callsign: person.facts?.callsign || person.name || "" });
        if (echoMemory.heardPhrases.length > 30) echoMemory.heardPhrases.shift();
      }
      const voiceId = person.personalityId || person.facts?.callsignId || person.name;
      if (voiceId && !echoMemory.knownVoices.some((entry) => entry.id === voiceId)) {
        echoMemory.knownVoices.push({ id: voiceId, callsign: person.facts?.callsign || person.name || "" });
        if (echoMemory.knownVoices.length > 20) echoMemory.knownVoices.shift();
      }
      if (category === "route" && person.facts) {
        const routeId = person.facts.routeId || `${person.facts.startLocationId || "?"}_${person.facts.endLocationId || "?"}`;
        if (!echoMemory.knownRoutes.some((entry) => entry.id === routeId)) {
          echoMemory.knownRoutes.push({ id: routeId, startLocationId: person.facts.startLocationId, endLocationId: person.facts.endLocationId, callsign: person.facts.callsign || person.name || "" });
          if (echoMemory.knownRoutes.length > 20) echoMemory.knownRoutes.shift();
        }
      }
    }

    if (currentPerson?.isEcho && !currentPerson.echoMemorySnapshot) {
      applyEchoMemory(currentPerson, echoMemory, generatorData, shiftPersons.slice(0, callNumber - 1));
    }

    function mountMailList(list, count) {
      const rows = waitOrder.map(personIdx => {
        const p = shiftPersons[personIdx];
        const row = part("div", list, "courier");
        const info = part("div", row, "info");
        part("div", info, "name", `${p.name} (${p.frequency || "??"} МГц) - ${p.cargo}`);
        part("div", info, "", `Маршрут: ${p.route?.start || "??"} → ${p.route?.end || "??"}`);
        part("div", info, "", `Погода в пункте прибытия: ${p.fax?.arrivalWeather || p.weather || "??"}`);
        part("div", info, "", `Ожидаемые звуки: ${p.fax?.expectedSounds?.join(", ") || "Не указаны"}`);

        const button = part("button", row, "");
        button.type = "button";
        button.onclick = () => {
          playFax();
          crossedCouriers[personIdx] = !crossedCouriers[personIdx];
          refresh();
          void saveCheckpoint("action");
        };
        return { personIdx, row, button };
      });

      // В обеих группах сохраняем порядок смены, включая возврат курьера в список.
      function refresh() {
        const pending = [], checked = [];
        for (const { personIdx, row, button } of rows) {
          const done = crossedCouriers[personIdx];
          row.classList.toggle("checked", done);
          button.textContent = done ? "Вернуть" : "Проверен";
          (done ? checked : pending).push(row);
        }
        count.textContent = `Сегодня ожидается ${pending.length}/${rows.length}`;
        list.replaceChildren(...pending, ...checked);
      }
      refresh();
    }

    function radioBbcodeToHtml(text) {
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\[color=(#[0-9a-f]{6})\]/gi, '<span style="color:$1">')
        .replace(/\[\/color\]/gi, "</span>")
        .replace(/\[b\]/gi, "<strong>")
        .replace(/\[\/b\]/gi, "</strong>")
        .replace(/\n/g, "<br>");
    }

    // Экран и органы управления привязаны к спрайтам слоя Game.

    function renderDialog() { desk?.sync(); }

    // Пламя рисуется в низком разрешении, чтобы сохранить пиксельный край.
    function drawCandleFlame(ctx, t) {
      const { sin } = Math;
      const pulse = .55 * sin(7 * t) + .3 * sin(16.7 * t) + .15 * sin(27 * t);
      const lean = 2.5 * sin(3.4 * t) + 1.2 * sin(8.7 * t) + .6 * sin(17 * t);
      const height = Math.round(18 + 2.5 * pulse + sin(4.3 * t));
      ctx.clearRect(-56, -56, 112, 112);

      const glow = ctx.createRadialGradient(0, -4, 0, 0, -4, 48 + 3 * pulse);
      glow.addColorStop(0, "#ffcb68da");
      glow.addColorStop(.21, "#ff9b2b86");
      glow.addColorStop(.52, "#ff72132b");
      glow.addColorStop(1, "#ff600000");
      ctx.globalAlpha = .88 + .12 * pulse;
      ctx.fillStyle = glow;
      ctx.fillRect(-56, -56, 112, 112);
      ctx.globalAlpha = 1;

      // Основание держится на фитиле, изгиб усиливается к кончику.
      for (let y = 0; y < height; y++) {
        const u = y / height;
        const x = Math.round(lean * u * u + 1.3 * u * sin(6 * u - 8 * t));
        const width = Math.round((4.8 - .45 * pulse) * (1 - u) * Math.min(1, .4 + u * 4));
        ctx.fillStyle = y < 2 ? "#839efa" : "#ff8821";
        ctx.fillRect(x - width, -y, 2 * width + 1, 1);
        if (width > 0) {
          ctx.fillStyle = y < 2 ? "#d9c8ff" : "#ffdb54";
          ctx.fillRect(x - width + 1, -y, 2 * width - 1, 1);
        }
        if (width > 1 && y > 1) {
          ctx.fillStyle = "#fffce0";
          ctx.fillRect(x - width + 2, -y, 2 * width - 3, 1);
        }
      }
    }

    function mountDesk() {
      const table = getOne("table"), secondRoom = getOne("secondRoom");
      const monitor = getOne("dialogPanel"), station = getOne("radioPanel");
      const root = document.createElement("div");
      root.id = "echoDesk";
      root.innerHTML = `
        <style>
          @font-face{font-family:Mayak;src:url(data:font/ttf;base64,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MxUzNTMVBTUzFTM1MxUFNTMVMTUzFTE1MxUxNTMVMTUzFQU1MxUhNTMVyGRkZP5wZMhk/nBkyGT+cGTIZP5wZMhk/gxkZGRkZP4MZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAASAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcAABE1MxUxNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUHNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUHNTMVMTUzFTE1MxUxNTMVMTUzFWRkZGRk/gxkZGRkZGRkZP5wZGRkZGRkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAFQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwBHAEsATwBTAAARNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMTUzFTE1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTM1MxVkZGRkZP4MZGRkZGT+DGRkZGRk/nBkZGT+cGRkZGRk/gxkZGRkZP4MZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAADgAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwAAEzUzFTE1MxUxNTMVBTUzFSE1MxUHNTMVBTUzFTE1MxUVNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxVkZGRk/nBkASxkZGT+1GRkZP4MZAEsZP5wZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkABEAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMAABE1MxUhNTMVBTUzFSE1MxUFNTMVMzUzFTE1MxUFNTMVMzUzFTM1MxUFNTMVMTUzFTM1MxUFNTMVITUzFQU1MxUhNTMVZAEsZP4MZAEsZP4MZMhkZP4MZGRkZGT+DGRkyGT+DGQBLGT+DGQBLGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRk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ADMANwA7AD8AABE1MxUhNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUxNTMVMTUzFTE1MxUHNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxVkASxk/gxkASxk/gxkASxk/nBkZGRkZGT+DGQBLGT+cGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAA0AAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzAAARNTMVITUzFQU1MxUhNTMVBTUzFTM1MxUHNTMVBzUzFTM1MxUFNTMVITUzFQU1MxUhNTMVZAEsZP4MZAEsZP5wZGRkyGTIZGRk/nBkASxk/gxkASxkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAAFAAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwBHAEsATwAAETUzFSE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUxNTMVMTUzFTM1MxVkASxk/gxkASxk/gxkASxk/gxkZGRkZP4MZGRkZGT+DGRkZGRk/gxkZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAPAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAABE1MxUHNTMVBzUzFQc1MxUxNTMVMTUzFTE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMTUzFWRkZGRkZGRkZGT+cGQBLGT+DGQBLGT+DGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAASAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcAABM1MxUxNTMVMTUzFTE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMTUzFQU1MxUzNTMVBTUzFTM1MxUFNTMVITUzFWRkZGRk/gxkASxk/gxkASxk/nBkZGRk/tRkZGT+cGTIZP4MZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAARAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAAATNTMVBzUzFTE1MxUxNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTE1MxUxNTMVBzUzFchkyGRkZP5wZGRkZGT+DGRkZGRk/gxkZGRkZP5wZGRkyGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAEAAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AABE1MxUxNTMVMTUzFTE1MxUVNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxUHNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxVkZGRkZGRk/nBkZGRkZGRkZP4MZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAABQAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMARwBLAE8AABE1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTE1MxUxNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVZMhk/nBkZGRkZP4MZGRkZGT+DGRkZGRk/gxkZGRkZP4MZGRkZGT+DGTIZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAADQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMAABE1MxUhNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUxNTMVMTUzFTE1MxUHNTMVBzUzFQc1MxVkASxk/gxkASxk/gxkASxk/nBkZGRkZGRkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAPAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAABE1MxUxNTMVMzUzFQU1MxUxNTMVMzUzFQc1MxUHNTMVBzUzFQc1MxUzNTMVMTUzFQU1MxUzNTMVMTUzFWRkyGT+DGRkyGTIZMhkyGTIZMhkZP4MZMhkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAAJAAAAZAH0AlgAAwAHAAsADwATABcAGwAfACMAABM1MxUHNTMVBzUzFTE1MxUxNTMVMTUzFTE1MxUFNTMVFTUzFchkyGTIZGRkZGT+cGRkAfRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAkAAABkAfQCWAADAAcACwAPABMAFwAbAB8AIwAAEzUzFRU1MxUFNTMVMTUzFTE1MxUxNTMVMTUzFQc1MxUHNTMVyGRk/nBkZGRkZMhkyGQB9GRkZGRkZGRkZGRkZGRkZGRkZGRkZGQADwAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AAATNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUVNTMVMTUzFTE1MxUVNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxVkZGRkZP4MZGRkZGRkZGRk/gxkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQADQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMAABM1MxUxNTMVMTUzFTE1MxUFNTMVBzUzFQc1MxUHNTMVBzUzFRU1MxUxNTMVMTUzFTE1MxVkZGRkZP4MZGRkZGRkZGRkZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQABQAAASwB9AGQAAMABwALAA8AEwAAETUzFTE1MxUxNTMVMTUzFTE1MxVkZGRkZAEsZGRkZGRkZGRkZAAABwAAAAABkAK8AAMABwALAA8AEwAXABsAABE1MxUVNTMVFTUzFRU1MxUHNTMVBzUzFQc1MxVkZGRkyGTIZMhkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZAALAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAAATNTMVBzUzFTE1MxUxNTMVBTUzFTM1MxUzNTMVBTUzFQc1MxUHNTMVBzUzFchkyGRkZP5wZGRkZGT+1GRkZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQACwAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAAEzUzFQc1MxUHNTMVBzUzFQU1MxUzNTMVMzUzFQU1MxUxNTMVMTUzFQc1MxXIZGRkZGRkZP7UZGRkZGT+cGRkZMhkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkABIAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMARwAAETUzFTE1MxUxNTMVMTUzFTE1MxUFNTMVBzUzFQc1MxUxNTMVMTUzFTE1MxUFNTMVBzUzFQc1MxUxNTMVMTUzFTE1MxUxNTMVZGRkZGT+DGRkZGRkZGRk/nBkZGRkZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAATAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcASwAAETUzFSE1MxUFNTMVMTUzFTM1MxUFNTMVMTUzFTM1MxUFNTMVMzUzFTM1MxUFNTMVMzUzFTE1MxUFNTMVMzUzFTE1MxUFNTMVITUzFWQBLGT+DGRkyGT+DGRkyGT+DGRkZGRk/gxkyGRk/gxkyGRk/gxkASxkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAACwAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAAETUzFTE1MxUxNTMVMTUzFTE1MxUFNTMVBzUzFQc1MxUHNTMVBzUzFQc1MxVkZGRkZP7UZGRkZGRkZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAEgAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwBHAAARNTMVMTUzFTE1MxUxNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUxNTMVMTUzFTE1MxUFNTMVMzUzFQU1MxUzNTMVBTUzFSE1MxVkZGRk/nBkASxk/gxkASxk/gxkZGRk/nBkZGT+1GTIZP5wZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkABIAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMARwAAEzUzFTM1MxUFNTMVMTUzFTE1MxUxNTMVMTUzFQU1MxUHNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUxNTMVMTUzFTE1MxUxNTMVZGRkZP5wZGRkZGT+DGRkZGRkZP5wZGRkZGRkZAJYZGRkZMhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAA4AAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAABE1MxUxNTMVBzUzFQc1MxUHNTMVMTUzFTE1MxUFNTMVMzUzFQU1MxUzNTMVBTUzFTE1MxUxNTMVZGRkZGRkZGRkZP7UZMhk/nBkyGT+cGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAAAQDIAAABLABkAAMAADM1MxXIZGRkAAIAZAAAASwAyAADAAcAADc1MxUHNTMVyGTIZGRkZGRkZAACAMgAZAEsAfQAAwAHAAATNTMVAzUzFchkZGQBkGRk/tRkZAADAGQAAAEsAfQAAwAHAAsAABM1MxUDNTMVBzUzFchkZGTIZAGQZGT+1GRkZGRkAAAGAMgAAAEsArwAAwAHAAsADwATABcAABM1MxUHNTMVBzUzFQc1MxUHNTMVBzUzFchkZGRkZGRkZGRkZAJYZGRkZGRkZGRkZGRkZGTIZGQAAAkAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAAEzUzFTE1MxUxNTMVBTUzFSE1MxUHNTMVBzUzFQc1MxUHNTMVZGRkZP5wZAEsZGRkyGTIZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZMhkZAAABwBkAAABkAK8AAMABwALAA8AEwAXABsAAAE1MxUHNTMVBzUzFQc1MxUHNTMVFTUzFRU1MxUBLGTIZMhkZGRkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZAAABwBkAAABkAK8AAMABwALAA8AEwAXABsAABM1MxUVNTMVFTUzFQc1MxUHNTMVBzUzFQc1MxVkZGRkZGRkZMhkyGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkAAcAAAAAAfQCvAADAAcACwAPABMAFwAbAAABNTMVBzUzFQc1MxUHNTMVBzUzFQc1MxUHNTMVAZBkZGTIZMhkyGTIZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZAAACQAAAGQB9AJYAAMABwALAA8AEwAXABsAHwAjAAATNTMVBzUzFQU1MxUxNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxXIZGRk/tRkZGRkZP7UZGRkAfRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAQAZAH0AZACvAADAAcACwAPAAATNTMVMzUzFQU1MxUzNTMVZGRkZP7UZGRkAlhkZGRkZGRkZGQABgAAAMgB9AH0AAMABwALAA8AEwAXAAATNTMVMzUzFQU1MxUzNTMVBTUzFTM1MxVkZMhk/gxkyGT+1GTIZAGQZGRkZGRkZGRkZGRkZGQABgAAAMgB9AH0AAMABwALAA8AEwAXAAARNTMVMzUzFQU1MxUzNTMVBTUzFTM1MxVkyGT+1GTIZP4MZMhkAZBkZGRkZGRkZGRkZGRkZAAAAwAAAAAB9ABkAAMABwALAAAxNTMVMzUzFTM1MxVkZGRkZGRkZGRkZAAABwDIAAABLAK8AAMABwALAA8AEwAXABsAABM1MxUHNTMVBzUzFQc1MxUHNTMVBzUzFQc1MxXIZGRkZGRkZGRkZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGQAEwAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwBHAEsAABE1MxUhNTMVBTUzFTE1MxUzNTMVBTUzFTE1MxUzNTMVBTUzFTM1MxUzNTMVBTUzFTM1MxUxNTMVBTUzFTM1MxUxNTMVBTUzFSE1MxVkASxk/gxkZMhk/gxkZMhk/gxkZGRkZP4MZMhkZP4MZMhkZP4MZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAA8AAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwAAETUzFTE1MxUxNTMVMTUzFTE1MxUHNTMVBzUzFQc1MxUHNTMVBzUzFQc1MxUxNTMVMTUzFTE1MxUxNTMVZGRkZGRkZMhkyGTIZMhkZGRkZGRkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAAYAZAGQAfQCvAADAAcACwAPABMAFwAAEzUzFTE1MxUFNTMVMzUzFQU1MxUxNTMVyGRk/tRkyGT+1GRkAlhkZGRkZGRkZGRkZGRkZAAFAAABLAH0AZAAAwAHAAsADwATAAARNTMVMTUzFTE1MxUxNTMVMTUzFWRkZGRkASxkZGRkZGRkZGRkAAAFAAABLAH0AZAAAwAHAAsADwATAAARNTMVMTUzFTE1MxUxNTMVMTUzFWRkZGRkASxkZGRkZGRkZGRkAAAFAAABLAH0AZAAAwAHAAsADwATAAARNTMVMTUzFTE1MxUxNTMVMTUzFWRkZGRkASxkZGRkZGRkZGRkAAAEAGQB9AGQArwAAwAHAAsADwAAEzUzFTM1MxUFNTMVMzUzFWRkZGT+1GRkZAJYZGRkZGRkZGRkAAQAZAH0AZACvAADAAcACwAPAAATNTMVMzUzFQU1MxUzNTMVZGRkZP7UZGRkAlhkZGRkZGRkZGQABABkAfQBkAK8AAMABwALAA8AABM1MxUzNTMVBTUzFTM1MxVkZGRk/tRkZGQCWGRkZGRkZGRkZAASAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcAABE1MxUhNTMVBTUzFTE1MxUzNTMVMTUzFQU1MxUzNTMVMzUzFQU1MxUzNTMVMzUzFQU1MxUhNTMVBTUzFSE1MxUFNTMVITUzFWQBLGT+DGRkZGRk/gxkZGRkZP4MZGRkZGT+DGQBLGT+DGQBLGT+DGQBLGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAAEQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwA7AD8AQwAAETUzFSE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMTUzFTE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFSE1MxVkASxk/gxkASxk/gxkASxk/gxkZGRkZP4MZAEsZP4MZAEsZP4MZAEsZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAADQAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMAABE1MxUhNTMVBTUzFSE1MxUFNTMVMzUzFQc1MxUHNTMVMzUzFQU1MxUhNTMVBTUzFSE1MxVkASxk/gxkASxk/nBkZGTIZMhkZGT+cGQBLGT+DGQBLGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkAAASAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwBDAEcAABM1MxUxNTMVMTUzFQU1MxUhNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxUxNTMVMTUzFQU1MxUhNTMVBTUzFSE1MxUFNTMVITUzFWRkZGT+cGQBLGT+DGQBLGT+DGRkZGRk/gxkASxk/gxkASxk/gxkASxkAlhkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAABQAAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwA/AEMARwBLAE8AABE1MxUxNTMVMTUzFTE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFTE1MxUxNTMVMTUzFQU1MxUhNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxUxNTMVZGRkZP5wZAEsZP4MZAEsZP4MZGRkZP5wZAEsZP4MZAEsZP4MZGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAQAAAAAAH0ArwAAwAHAAsADwATABcAGwAfACMAJwArAC8AMwA3ADsAPwAAEzUzFTE1MxUxNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUhNTMVBTUzFSE1MxUFNTMVITUzFQU1MxUxNTMVMTUzFWRkZGT+cGQBLGT+DGQBLGT+DGQBLGT+DGQBLGT+DGQBLGT+cGRkZAJYZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAA8AAAAAAfQCvAADAAcACwAPABMAFwAbAB8AIwAnACsALwAzADcAOwAAETUzFTE1MxUxNTMVMTUzFQU1MxUhNTMVBTUzFSE1MxUFNTMVMTUzFTE1MxUxNTMVBTUzFQc1MxUHNTMVZGRkZP5wZAEsZP4MZAEsZP4MZGRkZP5wZGRkZGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZAAADgAAAAAB9AK8AAMABwALAA8AEwAXABsAHwAjACcAKwAvADMANwAAETUzFSE1MxUFNTMVMzUzFQU1MxUzNTMVBTUzFTE1MxUHNTMVMzUzFQU1MxUzNTMVBTUzFSE1MxVkASxk/gxkyGT+cGRkZP7UZGTIZGRk/tRkyGT+cGQBLGQCWGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGQAAAAABAA2AAEAAAAAAAEABQAAAAEAAAAAAAIABwAFAAMAAQQJAAEACgAMAAMAAQQJAAIADgAWTWF5YWtSZWd1bGFyAE0AYQB5AGEAawBSAGUAZwB1AGwAYQByAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABXAAABAgEDAQQBBQEGAQcBCAEJAQoBCwEMAQ0BDgEPARABEQESARMBFAEVARYBFwEYARkBGgEbARwBHQEeAR8BIAEhASIBIwEkASUBJgEnASgBKQEqASsBLAEtAS4BLwEwATEBMgEzATQBNQE2ATcBOAE5AToBOwE8AT0BPgE/AUABQQFCAUMBRAFFAUYBRwFIAUkBSgFLAUwBTQFOAU8BUAFRAVIBUwFUAVUBVgFXBXUwMDMwBXUwMDMxBXUwMDMyBXUwMDMzBXUwMDM0BXUwMDM1BXUwMDM2BXUwMDM3BXUwMDM4BXUwMDM5BXUwNDEwBXUwNDExBXUwNDEyBXUwNDEzBXUwNDE0BXUwNDE1BXUwNDE2BXUwNDE3BXUwNDE4BXUwNDE5BXUwNDFBBXUwNDFCBXUwNDFDBXUwNDFEBXUwNDFFBXUwNDFGBXUwNDIwBXUwNDIxBXUwNDIyBXUwNDIzBXUwNDI1BXUwNDJCBXUwNDJDBXUwNDJGBXUwNDI0BXUwNDJEBXUwNDJFBXUwNDI3BXUwMDI1BXUyMTkwBXUyMTkyBXUwMDUzBXUwMDQzBXUwMDJEBXUwMDNFBXUyMTkxBXUyMTkzBXUwMDIwBXUwMDQ1BXUwMDRFBXUwMDU0BXUwMDUyBXUwNDAxBXUwNDJBBXUwMDJFBXUwMDJDBXUwMDNBBXUwMDNCBXUwMDIxBXUwMDNGBXUwMDI4BXUwMDI5BXUwMDJGBXUwMDJCBXUwMDIyBXUwMEFCBXUwMEJCBXUyMDI2BXUwMDdDBXUyMTE2BXUwMDVBBXUwMEIwBXUyMDE0BXUyMDEzBXUyMDExBXUyMDFDBXUyMDFEBXUyMDFFBXUwMDREBXUwMDQ4BXUwMDU4BXUwMDQxBXUwMDQyBXUwMDRGBXUwMDUwBXUwMDRC)}
          #echoRoomTurn{appearance:none;padding:0;border:0;border-radius:0;color:transparent;font-size:0;z-index:999983;
            background:transparent center/68% auto no-repeat;cursor:pointer;touch-action:manipulation;
            transition:background-color .15s,box-shadow .15s,filter .15s}
          #echoRoomTurn:enabled:is(:hover,:focus-visible){background-color:rgba(255,255,255,.32);
            box-shadow:inset 0 0 0 1px #ffffff80;filter:brightness(1.2)}
          #echoRoomTurn:enabled:active{background-color:rgba(255,255,255,.55)}
          #echoDesk{color:#afff94;font:22px/1.26 Mayak,monospace;text-transform:uppercase}
          #echoDesk[hidden],#echoDesk [hidden],#echoDesk.rear>:not(.power,.supply,.notice),#echoDesk.turning>:not(.candle-flame){display:none!important}
          #echoDesk .candle-flame{position:fixed;z-index:999980;transform:translate(-50%,-50%);margin:0;
            pointer-events:none;mix-blend-mode:screen;image-rendering:pixelated}
          #echoDesk .cat-contrast{position:fixed;z-index:999970;transform-origin:0 0;margin:0;
            pointer-events:none;mix-blend-mode:screen;border-radius:50%;filter:blur(3px);
            background:radial-gradient(ellipse,rgba(190,205,177,.19) 0%,rgba(135,163,142,.11) 42%,rgba(105,135,119,.04) 60%,transparent 74%)}
          #echoDesk *{box-sizing:border-box}
          #echoDesk>section,#echoDesk>.desk-icon{position:fixed;transform-origin:0 0;z-index:999980}
          #echoDesk>.notice{--signal:#adff90;--screen:#102817;--ink:#deffd0;
            z-index:999985;pointer-events:none;width:900px;height:120px;padding:12px 24px;
            display:flex;align-items:center;gap:24px;color:var(--signal);
            background:repeating-linear-gradient(#0000 0 3px,#0002 3px 4px),linear-gradient(90deg,var(--screen),#090e0b);
            border:3px solid currentColor;box-shadow:0 0 0 5px #140f09,0 8px 18px #000b,inset 0 0 22px #0009}
          #echoDesk .notice.warn{--signal:#ffbb5c;--screen:#341e0d;--ink:#fff1c8}
          #echoDesk .notice svg{flex:none;width:60px;height:60px;fill:currentColor;filter:drop-shadow(0 0 6px var(--screen))}
          #echoDesk .notice.warn .check,#echoDesk .notice:not(.warn) .alert{display:none}
          #echoDesk .notice-copy{flex:1}
          #echoDesk .notice-label{display:flex;align-items:center;gap:16px;font-size:21px;letter-spacing:2px}
          #echoDesk .notice-label:after{content:"";flex:1;height:2px;background:currentColor;opacity:.5}
          #echoDesk .notice-text{margin-top:5px;font:30px/1.1 Mayak,monospace;color:var(--ink);text-shadow:0 0 9px var(--screen)}
          #echoDesk .notice-time{position:absolute;inset:auto 0 0;height:4px;background:currentColor;transform-origin:left}
          #echoDesk button:not(.row){font:inherit;text-transform:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0;touch-action:manipulation}
          #echoDesk button:not(.row):disabled{opacity:.48;cursor:default}
          #echoDesk button:not(.row,.desk-icon):enabled:is(:hover,:focus-visible){color:#edffd3;background-color:#afff9425;text-decoration:underline}
          #echoDesk .key-hint{position:absolute;bottom:calc(100% + 13px);left:50%;transform:translateX(-50%);
            background:#130f08ed;color:#ffe09a;border:2px solid #b99254;font:22px/1.3 Mayak,monospace;
            white-space:nowrap;pointer-events:none;padding:6px 12px;visibility:hidden}
          #echoDesk .supply:is(:hover,:focus-visible){z-index:999982}
          #echoDesk button:enabled:is(:hover,:focus-visible) .key-hint{visibility:visible}
          #echoDesk .desk-icon:focus-visible{outline:none}
          #echoDesk .desk-icon svg{display:block;width:100%;height:100%;overflow:visible;pointer-events:none;fill:none;stroke:#ffe09a;stroke-linejoin:round;opacity:0;filter:drop-shadow(0 0 2px #402100)}
          #echoDesk .desk-icon:is(:hover,:focus-visible) svg{opacity:1}
          #echoDesk .crt.settings-open > :not(.echo-terminal,.exit-confirm),
          #echoDesk .crt.exit-open > :not(.exit-confirm){visibility:hidden;pointer-events:none}
          #echoDesk .exit-confirm{position:absolute;inset:54px 60px;display:flex;flex-direction:column;
            align-items:center;justify-content:center;text-align:center;border-block:2px solid #609c58}
          #echoDesk .exit-confirm .exit-title{font-size:35px;color:#d4ffba}
          #echoDesk .exit-confirm .exit-note{font-size:24px;margin:18px 0 42px;color:#ffce85}
          #echoDesk .exit-confirm .exit-actions{display:flex;gap:32px}
          #echoDesk .exit-confirm button{width:176px;padding:12px 0;border:2px solid #609c58;font-size:26px}
          #echoDesk .exit-confirm button:focus{outline:2px solid #afff94;outline-offset:4px;background-color:#afff9424}
          #echoDesk .computer-controls{width:1426px;height:1103px;pointer-events:none}
          #echoDesk .computer-controls .settings-key{position:absolute;left:686px;top:610px;width:362px;height:56px;pointer-events:auto}
          #echoDesk .computer-controls .settings-key::after{content:"";position:absolute;left:300px;top:8px;width:50px;height:41px;background:var(--key-image,none) center/100% 100% no-repeat;image-rendering:pixelated}
          #echoDesk .computer-controls .settings-key:enabled:is(:hover,:focus-visible){background-color:#ffb24020;outline:1px solid #ffc45d99}
          #echoDesk .settings-key:hover::after{filter:brightness(1.3)}
          #echoDesk .settings-key:is(:active,[aria-expanded=true])::after{visibility:hidden}
          #echoDesk .computer-controls .power-key{position:absolute;left:1054px;top:607px;width:62px;height:60px;border-radius:50%;pointer-events:auto}
          #echoDesk .power-key .key-hint{left:auto;right:0;transform:none}
          #echoDesk .computer-controls .power-key:enabled:is(:hover,:focus-visible){background-color:#ffb24020;outline:2px solid #ffda92;box-shadow:0 0 12px #ffae46aa}
          #echoDesk .computer-controls .power-key:active{background-color:#24130066}
          #echoDesk .crt{width:804px;height:538px;padding:30px 44px;display:flex;flex-direction:column;overflow:hidden;border-radius:84px;background:radial-gradient(ellipse,#0c2412,#010703 86%);text-shadow:0 0 6px #9aff8155}
          #echoDesk .log,#echoDesk .mail-count,#echoDesk .courier .info,#echoDesk #decision-title{font-size:120%}
          #echoDesk .crt:after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(#0000 0 3px,#0002 3px 4px)}
          #echoDesk nav,#echoDesk footer{display:flex;justify-content:space-between;font-size:21px;line-height:38px;border-bottom:1px solid #609c58}
          #echoDesk footer{border:0;border-top:1px solid #609c58}
          #echoDesk nav button,#echoDesk footer button{padding:0 7px}
          #echoDesk [aria-pressed=true]{background:#afff9424;color:#edffd3}
          #echoDesk [aria-pressed=true]:before{content:"> "}
          #echoDesk article{flex:1;min-height:0;overflow:auto;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:#659e58 transparent;overscroll-behavior:contain;padding:7px 5px 7px 0}
          #echoDesk .questions button{display:block;width:509px;max-width:100%;text-align:left;padding:9px 0}
          #echoDesk .questions button:disabled{text-decoration:line-through}
          #echoDesk .mail{display:flex;flex-direction:column;flex:1;min-height:0}
          #echoDesk .mail-count{padding:9px 0;color:#d4ffba}
          #echoDesk .mail article{padding-top:0;overflow-anchor:none}
          #echoDesk .courier{display:flex;align-items:flex-start;gap:12px;padding:10px 0;border-top:1px solid #426541;font-size:19px}
          #echoDesk .courier .info{flex:1;min-width:0;overflow-wrap:anywhere;color:#aaa}
          #echoDesk .courier .name{color:#84e6a6}
          #echoDesk .courier.checked .info{text-decoration:line-through;opacity:.45}
          #echoDesk .courier button{padding:5px 8px;border:1px solid #84e6a6;border-radius:4px;background-color:#284632}
          #echoDesk .decision{display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:6px;padding:6px 0 0;text-align:center}
          #echoDesk .decision .warning{font-size:24px;color:#ffce85;text-wrap:balance}
          #echoDesk .decision button{width:514px;max-width:100%;font-size:21px;padding:7px 4px;border:1px solid #609c58}
          #echoDesk .decision .decline{color:#ffb29c;border-color:#a96d59}
          #echoDesk .decision .back{width:auto;padding:3px 16px;font-size:19px}
          #echoDesk .rack{width:454px;height:772px;pointer-events:none;color:#271a08;text-align:center}
          #echoDesk .rack>*{position:absolute}
          #echoDesk .rack button{pointer-events:auto;background-size:100% 100%;image-rendering:pixelated;touch-action:none}
          #echoDesk .rack button:enabled:hover{filter:brightness(1.3);background-color:transparent}
          #echoDesk .rack button:active{filter:brightness(.7)}
          #echoDesk .rack button:disabled{opacity:1;filter:saturate(.6)}
          #echoDesk .crt strong{font-weight:normal;color:#d4ffba}
          #echoDesk .rack output{line-height:44px;font-size:31px}
          #echoDesk .frequency{left:116px;top:565px;width:232px}
          #echoDesk .noise-uses{left:312px;top:298px;width:28px}

        </style>
        <section class="crt">
          <nav></nav>
          <article class="log"></article>
          <article class="questions"></article>
          <div class="mail">
            <div class="mail-count" role="status"></div>
            <article aria-label="Список ожидаемых курьеров"></article>
          </div>
          <article class="decision" aria-labelledby="decision-title">
            <div id="decision-title">Примите решение об абоненте:</div>
            <div class="warning">Внимание! От вашего решения зависят жизни людей</div>
          </article>
          <footer></footer>
          <div class="exit-confirm" role="dialog" aria-modal="true" aria-labelledby="exit-title" aria-describedby="exit-note" hidden>
            <div class="exit-title" id="exit-title">Выйти в главное меню?</div>
            <div class="exit-note" id="exit-note">Прогресс смены будет сохранён.</div>
            <div class="exit-actions">
              <button type="button" class="exit-yes">Да</button>
              <button type="button" class="exit-no">Нет</button>
            </div>
          </div>
        </section>
        <section class="computer-controls">
          <button type="button" class="settings-key" aria-label="Настройки" aria-expanded="false"></button>
          <button type="button" class="power-key" aria-label="Выйти в главное меню" aria-haspopup="dialog">
            <span class="key-hint">Выйти в главное меню</span>
          </button>
        </section>
        <section class="rack">
          <output class="frequency"></output>
          <output class="noise-uses" aria-label="Осталось использований анализатора шума"></output>
        </section>`;
      const find = s => root.querySelector(s);
      const crt=find(".crt"), rack=find(".rack"), log=find(".log");
      const computerControls=find(".computer-controls"), settingsKey=find(".settings-key");
      const powerKey=find(".power-key");
      let terminal = null;
      const ready = runtime.assets.getProjectFileUrl("settings-released.png").then(async url => {
        const key = new Image();
        key.src = url;
        await key.decode();
        settingsKey.style.setProperty("--key-image", 'url("' + url + '")');
      }).catch(error => console.warn("SIDE ECHO: текстура кнопки настроек", error));

      function closeDeskSettings() {
        terminal?.destroy();
        terminal = null;
        crt.classList.remove("settings-open");
        rack.inert = false;
        settingsKey.setAttribute("aria-expanded", "false");
        closeOverlay("settings", []);
        desk?.syncSupplies();
        sync();
        settingsKey.focus({preventScroll:true});
      }

      const exitConfirm=find(".exit-confirm"), exitYes=find(".exit-yes"), exitNo=find(".exit-no");
      powerKey.addEventListener("click", () => {
        const v=runtime.globalVars;
        if (root.hidden || v.roomSelect===1 || v.isTransitioning===1 || leavingToMenu || !exitConfirm.hidden) return;
        // Настройки уже скрыли кнопки Construct. Сохраняем их состояние до отмены.
        if (terminal) overlay="exit";
        else if (!openOverlay("exit", [])) return;
        stopRadioHold();
        playClick();
        rack.inert=computerControls.inert=true;
        crt.classList.add("exit-open");
        exitConfirm.hidden=false;
        sync();
        exitNo.focus({preventScroll:true});
      });

      function cancelExit() {
        if (exitConfirm.hidden || leavingToMenu) return;
        playClick();
        exitConfirm.hidden=true;
        crt.classList.remove("exit-open");
        computerControls.inert=false;
        rack.inert=!!terminal;
        if (terminal) overlay="settings";
        else closeOverlay("exit", []);
        sync();
        powerKey.focus({preventScroll:true});
      }
      exitNo.addEventListener("click", cancelExit);
      exitYes.addEventListener("click", async () => {
        if (exitConfirm.hidden || leavingToMenu) return;
        exitYes.disabled=exitNo.disabled=true;
        await saveAndReturnToMenu();
        if (!leavingToMenu) {
          exitYes.disabled=exitNo.disabled=false;
          exitNo.focus({preventScroll:true});
        }
      });
      function exitKeys(e) {
        if (exitConfirm.hidden) return;
        e.stopImmediatePropagation();
        if (e.key==="Escape") {
          e.preventDefault();
          cancelExit();
        } else if (e.key==="Tab" || e.key.startsWith("Arrow")) {
          e.preventDefault();
          (document.activeElement===exitNo ? exitYes : exitNo).focus({preventScroll:true});
        }
      }
      window.addEventListener("keydown",exitKeys,true);

      settingsKey.addEventListener("click", async () => {
        if (terminal) {
          terminal.closeSettings();
          return;
        }
        await volumeReady;
        if (!root.isConnected || root.hidden || isGameOver || leavingToMenu ||
            runtime.globalVars.roomSelect === 1 || runtime.globalVars.shopOpen === 1 ||
            !openOverlay("settings", [])) return;
        stopRadioHold();
        playClick();
        crt.classList.add("settings-open");
        rack.inert = true;
        settingsKey.setAttribute("aria-expanded", "true");
        desk?.syncSupplies();
        terminal = mountTerminal({}, crt);
        if (!terminal) return closeDeskSettings();
        terminal.openSettings(terminalSettings(), closeDeskSettings);
      });
      const footer=find("footer"), choices=find(".questions"), freq=find(".frequency"), noiseUses=find(".noise-uses");
      const mail=find(".mail"), decision=find(".decision");
      const make = (parent,label,action) => {
        const b=document.createElement("button");
        b.type="button"; b.textContent=label;
        if(action) b.onclick=action;
        parent.append(b); return b;
      };
      // Текстуры остаются на слое Game и затемняются вместе со столом.
      // Поверх них размещаем только области нажатия и контуры при наведении.
      function deskIcon(sprite, label, outline, action) {
        const key = make(root, "", action);
        key.className = "desk-icon";
        key.title = label;
        key.setAttribute("aria-label", label);
        // place() масштабирует от целочисленных offsetWidth и offsetHeight.
        key.style.width = Math.round(sprite.width) + "px";
        key.style.height = Math.round(sprite.height) + "px";
        key.innerHTML = outline;
        if (sprite === mapButton && changeFrameButton) {
          // Стрелка Construct и карта могут находиться в разных контейнерах DOM.
          // Пропускаем нажатия в левом нижнем углу карты к стрелке под ней.
          const x = table.x - table.width * table.originX + changeFrameButton.width - (sprite.x - sprite.width * sprite.originX);
          const y = table.y - changeFrameButton.height / 2 - (sprite.y - sprite.height * sprite.originY);
          if (x > 0 && y < sprite.height)
            key.style.clipPath = `polygon(0 0,100% 0,100% 100%,${x}px 100%,${x}px ${y}px,0 ${y}px)`;
        }
        return () => {
          key.hidden = !!overlay || listPanel.isVisible || !sprite.isVisible;
          if (!key.hidden) place(key, sprite, 0, 0, sprite.width, sprite.height);
        };
      }
      // Вторая комната. Кнопки повторяют границы спрайтов на слое Game.
      // Очертания получены из альфа-канала соответствующих кадров.
      const silhouettes = {"supplyCoffee":"<svg viewBox=\"0 0 67 80\" aria-hidden=\"true\"><path stroke-width=\"1.7\" d=\"M21,6 22,6 22,7 23,7 23,8 24,8 24,9 25,9 25,10 26,10 26,14 25,14 25,15 24,15 24,16 22,16 22,17 21,17 21,19 20,19 20,20 21,20 21,21 32,21 32,22 33,22 33,21 34,21 34,17 35,17 35,16 36,16 36,15 37,15 37,14 38,14 38,13 39,13 39,12 40,12 40,9 41,9 41,10 42,10 42,11 43,11 43,14 42,14 42,15 41,15 41,16 40,16 40,17 38,17 38,18 37,18 37,22 42,22 42,23 45,23 45,24 47,24 47,25 49,25 49,26 50,26 50,27 51,27 51,28 52,28 52,30 53,30 53,34 61,34 61,35 62,35 62,36 64,36 64,37 65,37 65,39 66,39 66,42 67,42 67,56 66,56 66,60 65,60 65,62 64,62 64,64 63,64 63,65 62,65 62,66 60,66 60,67 57,67 57,68 52,68 52,69 51,69 51,71 50,71 50,73 49,73 49,74 48,74 48,75 47,75 47,76 46,76 46,77 44,77 44,78 42,78 42,79 38,79 38,80 16,80 16,79 12,79 12,78 10,78 10,77 8,77 8,76 6,76 6,75 5,75 5,73 4,73 4,72 3,72 3,70 2,70 2,37 1,37 1,36 0,36 0,31 1,31 1,29 2,29 2,28 3,28 3,27 4,27 4,26 5,26 5,25 7,25 7,24 9,24 9,23 12,23 12,22 17,22 17,21 18,21 18,20 17,20 17,16 18,16 18,14 20,14 20,13 22,13 22,12 23,12 23,11 22,11 22,10 21,10 21,9 20,9 20,8 21,8 21,6Z\"/></svg>","supplyFood":"<svg viewBox=\"0 0 65 64\" aria-hidden=\"true\"><path stroke-width=\"1.7\" d=\"M25,0 42,0 42,1 49,1 49,2 53,2 53,3 56,3 56,4 58,4 58,5 60,5 60,6 61,6 61,7 63,7 63,9 64,9 64,10 65,10 65,18 64,18 64,48 65,48 65,54 64,54 64,55 63,55 63,56 62,56 62,57 61,57 61,58 59,58 59,59 57,59 57,60 55,60 55,61 52,61 52,62 46,62 46,63 38,63 38,64 34,64 34,63 18,63 18,62 13,62 13,61 10,61 10,60 7,60 7,59 5,59 5,58 3,58 3,57 2,57 2,56 1,56 1,55 0,55 0,48 1,48 1,18 0,18 0,10 1,10 1,9 2,9 2,8 3,8 3,7 5,7 5,6 7,6 7,5 9,5 9,4 11,4 11,3 15,3 15,2 18,2 18,1 25,1 25,0Z\"/></svg>","supplyCan":"<svg viewBox=\"0 0 71 62\" aria-hidden=\"true\"><path stroke-width=\"1.7\" d=\"M29,0 46,0 46,1 54,1 54,2 58,2 58,3 61,3 61,4 63,4 63,5 65,5 65,6 67,6 67,7 68,7 68,9 69,9 69,10 70,10 70,11 71,11 71,19 70,19 70,45 71,45 71,52 70,52 70,54 68,54 68,55 67,55 67,56 66,56 66,57 64,57 64,58 61,58 61,59 59,59 59,60 54,60 54,61 46,61 46,62 23,62 23,61 14,61 14,60 11,60 11,59 8,59 8,58 6,58 6,57 4,57 4,56 3,56 3,55 2,55 2,54 1,54 1,52 0,52 0,47 1,47 1,18 0,18 0,12 1,12 1,11 2,11 2,9 3,9 3,8 5,8 5,7 6,7 6,6 8,6 8,5 10,5 10,4 13,4 13,3 16,3 16,2 22,2 22,1 29,1 29,0Z\"/></svg>","supplyCandle":"<svg viewBox=\"0 0 147 269\" aria-hidden=\"true\"><path stroke-width=\"4\" d=\"M54,8 57,8 59,12 64,10 77,11 78,43 82,74 88,70 100,69 111,72 121,71 135,75 143,83 142,89 125,90 121,98 116,102 122,181 125,194 125,221 128,230 127,238 122,244 109,251 92,257 73,260 35,258 25,253 22,249 23,227 19,194 16,133 15,121 11,114 20,104 34,99 45,98 43,49 39,47 39,18 48,12 55,12Z\"/></svg>","supplyModule":"<svg viewBox=\"0 0 80 64\" aria-hidden=\"true\"><path stroke-width=\"1.7\" d=\"M7,0 25,0 25,1 26,1 26,2 33,2 33,1 34,1 34,0 53,0 53,1 63,1 63,0 74,0 74,1 76,1 76,2 77,2 77,3 78,3 78,4 79,4 79,7 80,7 80,25 79,25 79,38 80,38 80,61 79,61 79,62 78,62 78,63 77,63 77,64 66,64 66,63 60,63 60,64 43,64 43,63 23,63 23,64 4,64 4,63 3,63 3,62 2,62 2,61 1,61 1,57 0,57 0,38 1,38 1,30 0,30 0,9 1,9 1,6 2,6 2,4 3,4 3,3 5,3 5,2 6,2 6,1 7,1 7,0Z\"/></svg>"};
      const stock = [
        ["supplyCoffee", "Выпить кофе", () => +coffeeInStock, drinkCoffee],
        ["supplyFood", "Покормить кошку", () => varManager.instVars.CatFood, feedCat],
        ["supplyCan", "Съесть консервы", () => cansInStock, eatCanned],
        ["supplyCandle", "Зажечь свечу", () => candlesInStock, lightCandle],
        ["supplyModule", "Установить модуль", () => modulesInStock, installModule],
      ].map(([type,label,count,use]) => {
        const sprite=getOne(type);
        const key=make(root,"",()=>{
          const v=runtime.globalVars;
          if(v.roomSelect!==1 || v.isTransitioning===1 || v.shopOpen===1 ||
            overlay || isGameOver || count()<=0 || !sprite.isVisible) return;
          use();
          syncSupplies();
        });
        key.className="desk-icon supply";
        key.style.width=Math.round(sprite.width)+"px";
        key.style.height=Math.round(sprite.height)+"px";
        key.innerHTML=silhouettes[type];
        const caption=part("span",key,"key-hint");
        key.hidden=true;
        return {key,sprite,label,count,caption,lastCount:-1};
      });
      // Кадр тени №5 принадлежит талисману на столе, а не расходникам.
      const talisman=getOne("supplyCoin");
      const casters=[...stock.map(item=>item.sprite),talisman,station,monitor,mapButton,listButton];
      const shadows=getAll("propShade");
      function syncSupplies(){
        const v=runtime.globalVars;
        const onDesk=coinOwned && v.roomSelect!==1 && v.shopOpen!==1 && !isGameOver;
        if(talisman && talisman.isVisible!==onDesk)talisman.isVisible=onDesk;
        const active=v.roomSelect===1 && !overlay && !isGameOver &&
          v.shopOpen!==1 && v.isTransitioning!==1;
        for(const item of stock){
          const {sprite,key,caption,label}=item;
          const n=item.count();
          const visible=n>0 && v.shopOpen!==1 && !isGameOver;
          if(sprite.isVisible!==visible)sprite.isVisible=visible;
          key.hidden=!active || !visible;
          if(key.hidden || root.hidden)continue;
          if(n!==item.lastCount){
            item.lastCount=n;
            const text=label+" ("+n+")";
            key.setAttribute("aria-label",text);
            caption.textContent=text;
          }
          place(key,sprite,0,0,sprite.width,sprite.height);
        }
        for(const shade of shadows){
          const visible=!!casters[shade.animationFrame]?.isVisible;
          if(shade.isVisible!==visible)shade.isVisible=visible;
        }
      }
      const placeMap = deskIcon(mapButton, "Карта местности",
        '<svg aria-hidden="true"><rect width="100%" height="100%" rx="3" stroke-width="3"/></svg>', openMap);
      const placeList = deskIcon(listButton, "Чек-лист",
        '<svg viewBox="0 0 84 40" aria-hidden="true"><path d="M10 3H13L15 0H19L20 3H70L84 39L82 40H1L0 38Z" stroke-width="1"/></svg>', openChecklist);
      const tabs=["radio","devices","mail"];
      const nav=["Эфир","Приборы","Ожидаемые"].map((label,i)=>make(find("nav"),label,()=>{
        playClick(); dialogTab=tabs[i]; renderDialog();
      }));
      make(find("nav"),"Памятка",()=>{
        playClick();
        openHint();
      });
      const ask=make(footer,"Задать вопрос",()=>showRadioPage(dialogTab==="questions"?"radio":"questions"));
      const decide=make(footer,"Принять решение",()=>showRadioPage("decision"));
      const transfer=make(decision,"Передать координаты",sendCoords);
      const decline=make(decision,"Отклонить и заблокировать частоту",declineCall);
      decline.className="decline";
      const back=make(decision,"ESC",()=>showRadioPage("radio"));
      back.className="back";
      back.title="Вернуться в эфир";
      const rows=questions.map((label,i)=>make(choices,"> "+label,()=>{playClick();askQuestion(i);}));
      mountMailList(find(".mail article"),find(".mail-count"));
      const raisedUntil=[0,0,0];
      function picture(data,label,x,y,w,h,action){
        const b=make(rack,"",action);
        b.title=label; b.setAttribute("aria-label",label);
        Object.assign(b.style,{left:x*2+"px",top:y*2+"px",width:w*2+"px",height:h*2+"px",backgroundImage:"url(data:image/webp;base64,"+data+")"});
        return b;
      }
      // Сверху вниз на панели идут погода, шум и голос. Индексы приборов в сохранениях прежние.
      const devices=[2,0,1].map((i,row)=>{
        const name=DEVICE_NAMES[i];
        const b=picture("UklGRgQDAABXRUJQVlA4WAoAAAAwAAAAFgAAGAAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIPAAAAAEPMP8REYJNbTuRwl4iIU6ItFhDChIoZ3/tSIjof4jLJCzSph30B33QD/sw8D8f/mEP9qAHfdMWaRJkCFZQOCDSAAAAsAUAnQEqFwAZAD5tLJNGpCIhoTAYCACADYlsAJ0y43UHru9GgKjIpudFujvIwd6s+efkIJ4AAP72i0DQdc4S/S6UEm7ZDUWDuJJxsN4PhcZV+dKoJDyHjdFv/gVPeh6C/SsaS/497Rh7zRy/pqDsCOZRcZ50MZuuEq95s92VwS5OurpYfweQJhG6qjXDdr6NadO33gPs9APGCe9BhXUDFodEGF46nFIVusgF+RPFOv/uxah4+u2fixv/H6xO6VXt3hokfMstixAZt7RGucJWIAAA",name,184,78+70*row,23,25,()=>{
          if(!radioClickAllowed() || devicesUsed[i] || (!i && noiseRemaining<=0))return;
          raisedUntil[i]=performance.now()+2000;
          b.style.visibility="hidden"; useInstrument(i);
        });
        return {b,i};
      });
      const arrows=[-1,1].map((delta,i)=>{
        const b=picture(i?"UklGRtQCAABXRUJQVlA4WAoAAAAwAAAAFwAAFwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIFAAAAAEPMP8REUIgQKQ7Z0BARP/TaGAAVlA4IMoAAABQBQCdASoYABgAPm0ukkYkIqGhKA1QgA2JYwCdMsdlwAv9J2aQZA/782ZNr3cC47WkoSAA/vby8ah1IaoakoxPKid6d8lZCSEXrT1f313r6/pb+Gv/yg9Rul95a5tPllFQze8B4NF+r+ny+unrDZHzE5ywFaewL5KIk+dwdtIp1Ih8Ro5jaiHnZLNsMo+s+jSJEoX6rzIsZVTbFsRpvSlHn04bpLTyKPl71+Pw+VNVWmxBH2gh8sjLHe9XNloyR6ZmqZNtCjAFxQAA":"UklGRsQCAABXRUJQVlA4WAoAAAAwAAAAFwAAFwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIFAAAAAEPMP8REUIgQKQ7Z0BARP/TaGAAVlA4ILoAAAAwBQCdASoYABgAPm0ykkckIyGhKAqogA2JQBYj0I//Apxp2OB9J5JdJTFzKMzyrcMwAAD+9fAtDV7diLcfV7rsBaZ70d87pPP4Dc8B52iw2dVY7044bkdoL1u9pAUA+Sqb7XejZrReP/dydq80l/VOQfD7Gi77Nj3eMgmyVOSfQHIQpxmMKzD+jd0+eAGWmOq09bIBLenAeIvSrmSkXvDumk5IOqK56NPgCFsvr9GgxjDYJHC7EcYpEAA=",i?"Частота выше":"Частота ниже",81+41*i,327,24,24);
        b.onpointerdown=e=>{
          if(e.button!==0)return;
          e.preventDefault();startRadioHold(e,delta,b);
        };
        b.onpointerleave=stopRadioHold;
        b.onclick=e=>{if(!e.detail && canTuneHeldRadio())tuneRadio(delta);};
        return b;
      });
      let last="";
      const meter=part("section",root,"power");
      Object.assign(meter.style,{pointerEvents:"none",width:"454px",height:"86px",display:"flex",alignItems:"center",gap:"8px"});
      const battery=part("div",meter,"battery");
      Object.assign(battery.style,{width:"84px",height:"84px"});
      icon(battery,6);
      const rail=part("div",meter,"rail");
      Object.assign(rail.style,{display:"flex",gap:"3px",width:"358px",padding:"7px",background:"#100f09",border:"3px solid #87683e",boxShadow:"0 3px #241a0a,inset 0 0 7px black",borderRadius:"6px"});
      const bars=Array.from({length:25},()=>{
        const bar=part("div",rail,"cell");
        Object.assign(bar.style,{height:"29px",flex:"1"});
        return bar;
      });
      const notice = part("section", root, "notice");
      notice.hidden = true;
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-atomic", "true");
      notice.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">
          <path class="alert" fill-rule="evenodd" d="M11 1h2v3h2v3h2v4h2v3h2v4h2v4H1v-4h2v-4h2v-3h2V7h2V4h2Z M11 8h2v7h-2Z M11 17h2v2h-2Z"/>
          <path class="check" d="M2 12h3v3h3v2h2v-3h3v-3h3V8h3V5h3v5h-2v3h-3v3h-3v3h-3v2H7v-2H5v-2H2Z"/>
        </svg>`;
      const copy = part("div", notice, "notice-copy");
      const label = part("div", copy, "notice-label");
      const message = part("div", copy, "notice-text");
      const timeBar = part("div", notice, "notice-time");
      let noticeUntil = 0, noticeDuration = 0;
      function notify(text, warning) {
        notice.classList.toggle("warn", warning);
        label.textContent = warning ? "Маяк-11 / Внимание" : "Маяк-11 / Статус";
        message.textContent = text;
        noticeDuration = warning ? 4000 : 2800;
        noticeUntil = performance.now() + noticeDuration;
        notice.hidden = false;
        syncNotice();
      }
      function syncNotice() {
        if (notice.hidden) return;
        const remaining = noticeUntil - performance.now();
        if (remaining <= 0) { notice.hidden = true; return; }
        // На столе верх экрана занят вкладками, поэтому сообщение выводим под монитором.
        const rear = runtime.globalVars.roomSelect === 1;
        place(notice, rear ? secondRoom : table, rear ? 510 : 480, rear ? 20 : 742, 900, 120);
        notice.style.opacity = Math.min(1, remaining / 350);
        timeBar.style.transform = "scaleX(" + remaining / noticeDuration + ")";
      }
      // Мягкий локальный свет отделяет тёмную кошку от фона, не меняя её спрайты.
      const catContrast=part("div",root,"cat-contrast");
      catContrast.setAttribute("aria-hidden","true");
      catContrast.style.width="369px";
      catContrast.style.height="276px";
      const flame = part("canvas", root, "candle-flame");
      flame.width = flame.height = 112;
      const flameCtx = flame.getContext("2d");
      flameCtx.translate(56, 56);
      const fade = getOne("blackBlock");
      const wicks = [[55.5, 9], [62.5, 46]]; // Пиксели Candle01 и Candle02 (147 × 269).
      let lastFlameFrame = -1;
      function syncFlame(turning) {
        const wick = wicks[deskCandle.animationFrame];
        flame.hidden = !deskCandle.isVisible || !wick || listPanel.isVisible;
        if (flame.hidden) return;
        flame.style.opacity = turning ? 1 - fade.opacity : 1;
        const { x, y, width, height, originX, originY, angle, layer } = deskCandle;
        const dx = (wick[0] / 147 - originX) * width;
        const dy = (wick[1] / 269 - originY) * height;
        const wickX = x + dx * Math.cos(angle) - dy * Math.sin(angle);
        const wickY = y + dx * Math.sin(angle) + dy * Math.cos(angle);
        // Центр холста совпадает с фитилём при любом масштабе окна.
        const [cx, cy] = layer.layerToCssPx(wickX, wickY);
        const [right, bottom] = layer.layerToCssPx(wickX + 224, wickY + 224);
        const key = [cx, cy, right, bottom].join(",");
        if (flame.dataset.position !== key) {
          flame.dataset.position = key;
          flame.style.left = cx + "px";
          flame.style.top = cy + "px";
          flame.style.width = (right - cx) + "px";
          flame.style.height = (bottom - cy) + "px";
        }
        const frame = Math.floor((runtime.gameTime ?? performance.now() / 1000) * 24);
        if (frame !== lastFlameFrame) {
          drawCandleFlame(flameCtx, frame / 24);
          lastFlameFrame = frame;
        }
      }
      let previousEnergy=-1;
      document.body.append(root);
      function place(el,obj,x,y,w,h){
        const l=obj.layer, left=obj.x-obj.width*obj.originX+x, top=obj.y-obj.height*obj.originY+y;
        const [a,b]=l.layerToCssPx(left,top),[c,d]=l.layerToCssPx(left+w,top+h);
        const key=[a,b,c,d].join(",");
        if(el.dataset.position===key || !el.offsetWidth || !el.offsetHeight)return;
        el.dataset.position=key;
        el.style.left=a+"px";el.style.top=b+"px";
        el.style.transform="scale("+((c-a)/el.offsetWidth)+","+((d-b)/el.offsetHeight)+")";
      }

      const legacy=[...radioButtons,...energyButtons,...radioControls,dialogTabRadio,dialogTabDevices,dialogTabListOfExOnes,dialogText,...questionItems].filter(Boolean);
      function updateFrequency(){
        const text=firstCallSoundPending?"--- МГц":(tuned/10).toFixed(1)+" МГц";
        if(freq.textContent!==text)freq.textContent=text;
      }
      function sync(){
        for(const obj of legacy) if(obj.isVisible)obj.isVisible=false;
        const v=runtime.globalVars;
        const turning=v.isTransitioning===1;
        if(turning)notice.hidden=true;
        root.hidden=(!!overlay && overlay!=="settings" && overlay!=="exit")||isGameOver||v.shopOpen===1;
        if(root.hidden)return;
        const rear=v.roomSelect===1;
        root.classList.toggle("rear",rear);
        root.classList.toggle("turning",turning);
        if(!rear)syncFlame(turning);
        catContrast.hidden=!catFace?.isVisible||listPanel.isVisible;
        if(!catContrast.hidden)place(catContrast,catFace,-32,-24,catFace.width+64,catFace.height+48);
        if(turning)return;
        place(meter,rear?secondRoom:table,13,16,454,86);
        syncNotice();
        const level=varManager.instVars.Energy;
        if(level!==previousEnergy){
          previousEnergy=level;
          const light=level<=5?"#ff6742":level<=10?"#ffc45c":"#aff571";
          bars.forEach((b,i)=>{
            b.style.background=i<level?light:"#262b1a";
            b.style.boxShadow=i<level?"0 0 6px "+light+"66":"none";
          });
        }
        syncSupplies();
        if(rear)return;
        if(powerKey.disabled!==leavingToMenu)powerKey.disabled=leavingToMenu;
        // Стекло нового CRT начинается в (355, 69). Масштаб кнопок прежний — 0,96.
        place(crt,monitor,355,69,804*.96,538*.96);
        place(computerControls,monitor,0,0,monitor.width,monitor.height);
        place(rack,station,0,0,station.width,station.height);
        placeMap();
        placeList();
        const ready=radioClickAllowed(), asking=dialogTab==="questions", radio=dialogTab==="radio";
        const deciding=dialogTab==="decision";
        const selected=asking||deciding?"radio":dialogTab;
        nav.forEach((b,i)=>b.setAttribute("aria-pressed",String(tabs[i]===selected)));
        footer.hidden=!(asking||radio);
        const askLabel=asking?"Назад":"Задать вопрос";
        if(ask.textContent!==askLabel)ask.textContent=askLabel;
        ask.disabled=decide.disabled=!ready;
        transfer.disabled=decline.disabled=!deciding||!ready;
        choices.hidden=!asking;
        decision.hidden=!deciding;
        mail.hidden=dialogTab!=="mail";
        log.hidden=!radio && dialogTab!=="devices";
        rows.forEach((b,i)=>b.disabled=!ready||questionsAsked[i]);
        if(!log.hidden){
          const history=radio?chatHistory:deviceChatHistory;
          const signature=dialogTab+history.join("\0");
          if(last!==signature){
            last=signature;
            log.innerHTML=history.map(t=>'<div style="margin-bottom:10px">'+radioBbcodeToHtml(t)+'</div>').join("")||
              (radio?"> Настройте частоту":"> Выберите прибор");
            log.scrollTop=log.scrollHeight;
          }
        }
        updateFrequency();
        const uses=String(noiseRemaining);
        if(noiseUses.textContent!==uses)noiseUses.textContent=uses;
        arrows.forEach(b=>b.disabled=!canTuneHeldRadio()||listPanel.isVisible);
        devices.forEach(({b,i})=>{
          b.disabled=listPanel.isVisible||!ready||devicesUsed[i]||(!i&&noiseRemaining<=0);
          b.style.visibility=performance.now()<raisedUntil[i]?"hidden":"visible";
        });
      }
      return {ready,sync,syncSupplies,updateFrequency,notify,remove(){
        window.removeEventListener("keydown",exitKeys,true);
        terminal?.destroy();
        root.remove();
      }};
    }

    const questions = [
      "Какой груз вы доставляете?",
      "Какая погода в пункте прибытия?",
      "Какой у вас маршрут?",
      "Какие звуки вы слышите?",
    ].slice(0, questionItems.length);
    const questionsAsked = questions.map((_, i) => {
      if (!restoredSave) return false;
      if (restoredSave.questionVersion === 3) return restoredSave.questionsAsked?.[i] === true;
      // Груз и погода сохраняются; старый вопрос о местности не становится маршрутом.
      if (i > 1) return false;
      const oldIndex = restoredSave.questionVersion === 2 ? i : i + 1;
      return restoredSave.questionsAsked?.[oldIndex] === true;
    });

    // Старые сохранения хранили номера строк чек-листа, в том числе кодовую фразу.
    // Восстанавливаем лишь ошибки реально прозвучавших, оставшихся в игре реплик.
    if (![2, 3].includes(savedCat?.version) && catState === 1 && radioPhase === "connected" && !decisionPending) {
      exposeCatMistakes(["name", "frequency", "route"]);
      exposeCatMistakes(QUESTION_CATEGORIES.filter((_, i) => questionsAsked[i]));
    }
    function handleEnergyDepleted() {
      if (isGameOver) return;
      isGameOver = true;
      clearTimeout(handshakeTimer); clearTimeout(nextCallTimer);
      openEndScreen();
    }

    function askQuestion(i) {
      if (i < 0 || i >= questions.length || questionsAsked[i] || varManager.instVars.Energy <= 0) return;

      if (!radioClickAllowed()) return;
      if (catState === 1 && catExposed.size > 0) {
        catState = 2;
        updateCatUI();
        // Звук воспроизводится один раз; кадр шипения остаётся до конца диалога.
        playSound(rnd(["catAngry1", "catAngry2"]), 0.8);
        showNotice("Кошка зашипела!", true);
      }
      varManager.instVars.Energy -= 1;
      varManager.instVars.EnergySpent += 1;
      updateEnergyUI();

      questionsAsked[i] = true;

      const category = QUESTION_CATEGORIES[i];
      const answer = generatePhrase(category);
      rememberEchoTransmission(currentPerson, category, answer);
      exposeCatMistakes([category]);

      chatHistory.push(formatRadioNotice(questions[i]));
      chatHistory.push(formatCallerReply(answer));

      dialogTab = "radio";
      renderDialog();

      if (varManager.instVars.Energy <= 0) {
        handleEnergyDepleted();
      }
      void saveCheckpoint("action");
    }

    function resetQuestions() {
      questionsAsked.fill(false);
    }

    // Энергия применяется при подключении: консервы дают +1 за активный заряд,
    // свеча даёт +2 и защищает от штрафа темноты; без неё снимается 1 энергия.
    function applySignalEnergy() {
      let delta = cannedActive.length;
      cannedActive = cannedActive.map(n => n - 1).filter(n => n > 0);
      candleProtected = candleTicks > 0;
      if (candleProtected) { candleTicks--; delta += 2; }
      else { delta--; varManager.instVars.EnergySpent += 1; }
      varManager.instVars.Energy = Math.max(0, Math.min(MAX_ENERGY, varManager.instVars.Energy + delta));
      updateInventoryUI();
      updateEnergyUI();

      if (varManager.instVars.Energy <= 0) {
        handleEnergyDepleted();
        return false;
      }

      return true;
    }

    function startNextCall() {
      if (!decisionPending || isGameOver) return;
      if (callNumber >= 10) {
        isGameOver = true;
        openEndScreen();
        return;
      }

      checklistHistory[String(callNumber)] = listMarks.slice();
      callNumber += 1;
      resetQuestions();

      // Сохраняем защиту последнего сигнала до следующего подключения в applySignalEnergy().
      usedThisCall.canned = false; usedThisCall.candle = false;

      listMarks.fill(0);
      devicesUsed.fill(false);
      deviceChatHistory.length = 0;

      renderListChecks();
      currentDevice = null;
      dialogTab = "radio";

      if (shiftPersons.length > 0) {
        const personIndex = (callNumber - 1) % shiftPersons.length;
        currentPerson = shiftPersons[personIndex];
        currentSpeaker = getSpeaker(currentPerson);
        if (currentPerson.isEcho) applyEchoMemory(currentPerson, echoMemory, generatorData, shiftPersons.slice(0, personIndex));

        // Частота не меняется: следующий сигнал игрок ищет с текущего значения.
        if (currentPerson.isEcho) varManager.instVars.EchoTalks += 1;
      }

      decisionPending = false;
      // Не подстраиваем следующий звонок автоматически: игрок продолжает с той же частоты.
      prepareRadio(false, false);
      updateInventoryUI();

      void saveCheckpoint("new-call");
    }

    function showDevice(index) {
      currentDevice = index;
      dialogTab = "devices";
      let deviceText = "";
      const realPerson = currentPerson;
      const analyzer = realPerson.analyzer || {};

      if (index === 0) {
        if (realPerson.analyzerResult) {
          const groups = [
            ["Осадки", "precipitation"],
            ["Ветер", "wind"],
            ["Двигатель", "engine"],
            ["Фон", "background"],
          ];
          deviceText = groups.map(([label, key]) => {
            const sounds = realPerson.analyzerResult[key] || [];
            return `${label}: ${sounds.join(", ") || "Не обнаружено"}`;
          }).join("\n");
        } else {
          // Совместимость с уже сохранёнными записями прежнего генератора.
          const sounds = [];
          if (analyzer.precipitation) sounds.push(`Осадки: ${analyzer.precipitation}`);
          if (analyzer.wind) sounds.push(`Ветер: ${analyzer.wind}`);
          if (analyzer.engine) sounds.push(`Двигатель: ${analyzer.engine}`);
          if (analyzer.other_sounds) sounds.push(`Фон: ${analyzer.other_sounds}`);
          deviceText = sounds.length > 0 ? sounds.join(".\n") : "Фоновый шум не распознан.";
        }
      } else if (index === 1) {
        deviceText = realPerson.voiceAnalysis || "Речь содержит отдельные изменения темпа и громкости.";
        exposeCatMistakes(["voice"]);
      } else if (index === 2) {
        const realWeather = (realPerson.fax?.arrivalWeather || realPerson.weather || "").toLowerCase();
        deviceText = `Радар показывает: ${realWeather} в районе конечного пункта.`;
      }

      deviceChatHistory.push(
        `[color=#84e6a6][b]${DEVICE_NAMES[index]}:[/b][/color]\n${deviceText}`,
      );
      renderDialog();
      void saveCheckpoint("action");
    }

    // ------------------------------------------------------------------------
    // Магазин: объекты, подписи и покупки
    // ------------------------------------------------------------------------
    const shopPanel = getOne("shopPanel");
    const shopCloseButton = getOne("shopCloseButton");
    const shopCoffeeBuyButton = getOne("shopCoffeeBuyButton");
    const shopCatFoodBuyButton = getOne("shopCatFoodBuyButton");

    // Кнопки покупки в магазине (создай в Construct 3)
    const shopCanBuyButton = getOne("shopCanBuyButton");
    const shopCandleBuyButton = getOne("shopCandleBuyButton");

    const shopCoffeeText = getOne("shopCoffeeText");
    const shopCatFoodText = getOne("shopCatFoodText");
    const shopCanText = getOne("shopCanText");
    const shopCandleText = getOne("shopCandleText");
    const shopMessageText = getOne("shopMessageText");

    const SHOP_PART_NAMES = ["shopPanel", "shopTitleText", "shopCreditsText", "shopCloseButton"];
    const shopParts = SHOP_PART_NAMES.flatMap(getAll);

    // DOM-каталог товаров создаётся только в браузере и размещается поверх панели.
    let shopList = null;
    const shopItems = [
      { title: "Кофе", desc: "Восстанавливает энергию.", art: 0,
        price: COFFEE_PRICE, max: COFFEE_MAX, bought: () => +coffeeInStock, buy: buyCoffee },
      { title: "Кошачий корм", desc: "Помогает обнаруживать ошибки Эха.", art: 1,
        price: CATFOOD_PRICE, max: CATFOOD_MAX, bought: () => varManager.instVars.CatFood, buy: buyCatFood },
      { title: "Консервы", desc: "Постепенно восстанавливают энергию.", art: 2,
        price: CAN_PRICE, max: CAN_MAX, bought: () => cansInStock, buy: buyCanned },
      { title: "Свеча", desc: "Восстанавливает энергию и защищает от темноты.", art: 3,
        price: CANDLE_PRICE, max: CANDLE_MAX, bought: () => candlesInStock, buy: buyCandle },
      { title: "Монета смерти", desc: "Ваш талисман. В конце смены спасёт… Или убьёт…", art: 5,
        price: COIN_PRICE, max: 1, bought: () => +coinPurchased, buy: buyCoin },
      { title: "Модуль анализатора шума", desc: "Установите в задней комнате. Даёт 2 запуска анализатора.", art: 4,
        price: MODULE_PRICE, max: MODULE_MAX, bought: () => modulesBought, buy: buyModule },
    ];
    function refreshShopList(){
      if(!shopList)return;
      shopList.badge.textContent="Талоны  "+varManager.instVars.Credits;
      shopList.rows.forEach((b,i)=>{
        const item = shopItems[i];
        const count = item.bought();
        b.textContent = `Куплено ${count}/${item.max}`;
        b.disabled = count >= item.max;
        b.setAttribute("aria-label", `${item.title}. ${b.textContent}`);
      });
    }
    function mountShopList(){
      shopList=screen("Магазин","Снабжение","Закрыть",()=>{playClick();requestCloseShop();});
      if (isTutorialPhase) shopList.addFooterButton("Назад", backToMemo);
      shopList.body.className="goods";
      shopList.msg.setAttribute("role","status");
      shopList.msg.textContent="Поставка один раз за смену";
      shopList.rows=shopItems.map(it=>{
        const card=part("div",shopList.body,"item");
        icon(part("div",card,"art"),it.art);
        const details=part("div",card,"details");
        const title=part("div",details,"name");
        part("span",title,"",it.title);
        part("span",title,"cost",it.price+" ТАЛ.");
        part("div",details,"desc",it.desc);
        const b=part("button",details,"buy");
        b.onclick=()=>{shopExitConfirmed=false;it.buy();};
        return b;
      });
      refreshShopList();
    }
    function unmountShopList(){shopList?.remove();shopList=null;}
    function syncShopList(){
      if(runtime.globalVars.shopOpen===1){if(!shopList)mountShopList();}
      else if(shopList)unmountShopList();
    }

    let messageTimer = null;

    function showShopMessage(text, success = false, durationMs = 1800) {
      playSound(success ? "itemBuy" : "cantBuy");
      if (shopList) { shopList.msg.textContent=text; shopList.msg.className=success?"status ok":"status warn"; }
      if (shopMessageText) shopMessageText.text = text;
      clearTimeout(messageTimer);
      messageTimer = setTimeout(() => {
        if (shopMessageText) shopMessageText.text = "";
        if (shopList) shopList.msg.textContent = "";
      }, durationMs);
    }

    function refreshShopTexts() {
      refreshShopList();
      if (shopCoffeeText)
        shopCoffeeText.text = `Кофе (цена: ${COFFEE_PRICE}) ${coffeeInStock ? "— куплен" : ""}\n+${COFFEE_RESTORE} энергии`;
      if (shopCatFoodText)
        shopCatFoodText.text = `Корм (цена: ${CATFOOD_PRICE})\nПредупреждает об ошибках Эха. Запас: ${varManager.instVars.CatFood}/${CATFOOD_MAX}`;
      if (shopCanText)
        shopCanText.text = `Консервы (цена: ${CAN_PRICE})\nЗапас: ${cansInStock}/${CAN_MAX}`;
      if (shopCandleText)
        shopCandleText.text = `Свечи (цена: ${CANDLE_PRICE})\nЗапас: ${candlesInStock}/${CANDLE_MAX}`;
    }

    // ------------------------------------------------------------------------
    // Экран итогов и памятка оператора
    // ------------------------------------------------------------------------
    const endText = END_TEXT;

    const endFields = END_FIELD_DEFS.map(([name, label, varName]) => ({
      obj: getOne(name),
      label,
      varName,
    }));
    const endTitleText = getOne("endTitleText");

    const hintParts = ["hintPanel", "hintText", "hintCloseButton"].flatMap(
      getAll,
    );
    const hintTextObject = getOne("hintText");


    if (hintTextObject) hintTextObject.text = HINT_MEMO_TEXT;

    let dismissMemo=null;
    let memoView="hint";
    function mountHintScroller(){
      unmountHintScroller();
      memoView="hint";
      setVisible(hintParts,false);
      dismissMemo=reader(false,()=>{playClick();closeHint();},{
        onLore:()=>{playClick();mountLoreFromHint();},
      });
    }
    function mountLoreFromHint(){
      if(overlay!=="hint")return;
      unmountHintScroller();
      memoView="lore";
      dismissMemo=reader(true,()=>{playClick();mountHintScroller();},{
        closeLabel:"Назад в памятку",
      });
    }
    function unmountHintScroller(){dismissMemo?.();dismissMemo=null;}

    const endParts = [
      "endPanel",
      "endTitleText",
      "endArrivedText",
      "endLostText",
      "endZonesText",
      "endEchoText",
      "endEnergyText",
      "endMenuButton",
    ].flatMap(getAll);

    // ------------------------------------------------------------------------
    // Адаптивное позиционирование элементов относительно viewport'а
    // ------------------------------------------------------------------------
    const DESIGN_CX = 935;
    const DESIGN_CY = 540;
    const DESIGN_W = 1920;
    const DESIGN_H = 1080;

    const hudButtons = [settingsButton, saveNoticeText].filter(
      Boolean,
    );
    const followParts = [
      ...hudButtons,
      ...hintParts,
      ...endParts,
      ...shopParts,
    ];
    const followOffsets = new Map(
      followParts.map((o) => [o, { dx: o.x - DESIGN_CX, dy: o.y - DESIGN_CY }]),
    );
    const fullscreenPanels = new Set([
      ...getAll("hintPanel"),
      ...getAll("endPanel"),
    ]);

    const baseSizes = new Map();
    shopParts.forEach((p) => {
      baseSizes.set(p, {
        x: p.x,
        y: p.y,
        w: p.width,
        h: p.height,
        fontSize: typeof p.fontSize === "number" ? p.fontSize : null,
      });
    });

    function viewRect(layer) {
      try {
        const vp = layer.getViewport();
        return {
          cx: vp.left + vp.width / 2,
          cy: vp.top + vp.height / 2,
          w: vp.width,
          h: vp.height,
        };
      } catch (e) {
        const hw = 960,
          hh = 540;
        const cx = cameraObj ? cameraObj.x : DESIGN_CX;
        const cy = cameraObj ? cameraObj.y : DESIGN_CY;
        return {
          cx: Math.min(Math.max(cx, hw), runtime.layout.width - hw),
          cy: Math.min(Math.max(cy, hh), runtime.layout.height - hh),
          w: 1920,
          h: 1080,
        };
      }
    }

    function centerPartsOnScreen(parts) {
      const cachedViews = new Map();
      const isShopOpen = runtime.globalVars.shopOpen === 1;

      let shopScaleX = 1,
        shopScaleY = 1;
      let basePanelX = 0,
        basePanelY = 0;

      if (isShopOpen && shopPanel && baseSizes.has(shopPanel)) {
        const view = viewRect(shopPanel.layer);
        const basePanel = baseSizes.get(shopPanel);
        shopScaleX = view.w / basePanel.w;
        shopScaleY = view.h / basePanel.h;
        basePanelX = basePanel.x;
        basePanelY = basePanel.y;
      }

      parts.forEach((p) => {
        let view = cachedViews.get(p.layer);
        if (!view) {
          view = viewRect(p.layer);
          cachedViews.set(p.layer, view);
        }
        const off = followOffsets.get(p);

        if (fullscreenPanels.has(p)) {
          p.x = view.cx;
          p.y = view.cy;
          p.width = view.w + 4;
          p.height = view.h + 4;
        } else if (isShopOpen && baseSizes.has(p)) {
          const base = baseSizes.get(p);
          if (p === shopPanel) {
            p.x = view.cx;
            p.y = view.cy;
            p.width = view.w;
            p.height = view.h;
          } else {
            const relX = base.x - basePanelX;
            const relY = base.y - basePanelY;
            p.x = view.cx + relX * shopScaleX;
            p.y = view.cy + relY * shopScaleY;
            p.width = base.w * shopScaleX;
            p.height = base.h * shopScaleY;
            if (base.fontSize)
              p.fontSize = Math.max(
                1,
                base.fontSize * Math.min(shopScaleX, shopScaleY),
              );
          }
        } else if (off) {
          p.x = view.cx + off.dx;
          p.y = view.cy + off.dy;
        }
      });
    }

    const mapButton = getOne("mapButton");
    const listButtonEarly = getOne("listButton");
    const listPanelEarly = getOne("listPanel");
    const listCloseButtonEarly = getOne("listCloseButton");
    const listRowTextsEarly = getAll("listRowText");
    const listCheckCellsEarly = getAll("listCheckCell");
    const listCrossCellsEarly = getAll("listCrossCell");

    const uiToHideInShop = [
      ...energyButtons,
      deskCandle,
      radioStandbyText, radioFreqText, radioMinus, radioPlus, radioTuneKnob, getOne("radioPanel"), getOne("dialogPanel"),
      changeFrameButton,
      shopButton,
      settingsButton,
      endTempButton,
      dialogTabRadio,
      dialogTabDevices,
      dialogTabListOfExOnes,
      ...radioButtons,
      dialogText,
      energyText,
      energyBar,
      energyBarBG,
      ...energySegments,
      ...creditsTexts,
      ...questionItems,
      mapButton,
      listButtonEarly,
      listPanelEarly,
      listCloseButtonEarly,
      ...listRowTextsEarly,
      ...listCheckCellsEarly,
      ...listCrossCellsEarly,
    ].filter(Boolean);

    const savedDomVisibility = new Map();

    // ------------------------------------------------------------------------
    // Открытие и закрытие магазина, подсказки и экрана итогов
    // Видимость скрытых элементов сохраняется, чтобы восстановить её без потерь.
    // ------------------------------------------------------------------------
    function openShop() {
      if (runtime.globalVars.shopOpen === 1 || isShopDisabled) return;
      runtime.globalVars.shopOpen = 1;
      uiToHideInShop.forEach((b) => {
        savedDomVisibility.set(b, b.isVisible);
        b.isVisible = false;
      });
      updateCatUI();
      centerPartsOnScreen(shopParts);
      setVisible(shopParts,false);
      if (typeof shopMessageText?.moveToTop === "function")
        shopMessageText.moveToTop();
      if (shopMessageText) shopMessageText.text = "";
      refreshShopTexts();
      syncShopList();
    }

    function hideShop() {
      clearTimeout(messageTimer);
      shopExitConfirmed = false;
      runtime.globalVars.shopOpen = 0;
      setVisible(shopParts, false);
      syncShopList();
      uiToHideInShop.forEach((b) => {
        b.isVisible = savedDomVisibility.has(b)
          ? savedDomVisibility.get(b)
          : true;
      });
      updateInventoryUI();

      updateCatUI();
    }

    // Возврат в памятку не завершает закупку и не запускает первый вызов.
    function backToMemo() {
      if (!isTutorialPhase || runtime.globalVars.shopOpen !== 1 ||
          runtime.globalVars.isTransitioning === 1 || overlay) return;
      playClick();
      hideShop();
      openHint();
    }

    function closeShop() {
      if (runtime.globalVars.shopOpen === 0) return;
      hideShop();
      isTutorialPhase = false;

      if (firstCallSoundPending && !overlay) {
        setRadioEmpty();
        updateInventoryUI();
        firstCallSoundPending = false;
        prepareRadio();
        updateInventoryUI();
        void saveCheckpoint("action");
      }

      if (!isShopDisabled) {
        isShopDisabled = true;
        if (shopButton) shopButton.isVisible = false;
        void saveCheckpoint("shop-closed");
      }
    }

    const gameDomButtons = [
      ...energyButtons,
      changeFrameButton,
      shopButton,
      shopCloseButton,
      shopCoffeeBuyButton,
      shopCatFoodBuyButton,
      shopCanBuyButton,
      shopCandleBuyButton,
      settingsButton,
      endTempButton,
      dialogTabRadio,
      dialogTabDevices,
      dialogTabListOfExOnes,
      ...radioButtons,
    ].filter(Boolean);

    function openOverlay(kind, parts) {
      if (overlay || runtime.globalVars.isTransitioning === 1) return false;
      overlay = kind;
      gameDomButtons.forEach((b) => {
        savedDomVisibility.set(b, b.isVisible);
        b.isVisible = false;
      });
      updateCatUI();
      centerPartsOnScreen(parts);
      parts.forEach((p) => {
        p.isVisible = true;
        if (typeof p.moveToTop === "function") p.moveToTop();
      });
      return true;
    }

    function closeOverlay(kind, parts) {
      if (overlay !== kind) return;
      setVisible(parts, false);
      gameDomButtons.forEach((b) => {
        b.isVisible = savedDomVisibility.has(b)
          ? savedDomVisibility.get(b)
          : true;
      });
      overlay = null;

      updateCatUI();
    }

    function goToStartMenu() {
      runtime.goToLayout(MENU_LAYOUT);
    }

    const openHint = () => {
      const opened = openOverlay("hint", hintParts);
      if (opened) mountHintScroller();
      return opened;
    };
    const closeHint = () => {
      unmountHintScroller();
      closeOverlay("hint", hintParts);
      if (isTutorialPhase && !isShopDisabled) {
        openShop();
      }
    };

    // Учитываем и первый сигнал. EchoTalks в старых сохранениях мог его пропустить.
    function shiftResults(values, completedShift) {
      const courierCount = shiftPersons.filter(p => !p.isEcho).length;
      const success = values.CouriersArrived === courierCount &&
        values.CouriersLost === 0 && values.ZonesLost === 0;
      return {
        completedShift,
        Status: completedShift ? (success ? "Успех" : "Провал") :
          (values.Energy <= 0 ? "Смерть" : "Провал"),
        CourierCount: courierCount,
        CouriersArrived: values.CouriersArrived,
        CouriersLost: values.CouriersLost,
        ZonesLost: values.ZonesLost,
        EchoTalks: completedShift ? shiftPersons.length - courierCount : values.EchoTalks,
        EnergySpent: values.EnergySpent,
      };
    }

    function openEndScreen() {
      if (runtime.layout.name !== GAME_LAYOUT) return;
      // Если штраф за последний ответ израсходовал остаток энергии,
      // все десять решений уже приняты и смена завершена.
      const completed = callNumber === 10 && decisionPending;
      endScreenStats = completed && coinOwned
        ? { coinSide: rollCoin() }
        : shiftResults(varManager.instVars, completed);
      runtime.goToLayout(END_LAYOUT);
    }
    const closeEndScreen = noop;

    // ------------------------------------------------------------------------
    // Карта местности и кнопки поверх игрового canvas
    // ------------------------------------------------------------------------
    let mapModal = null;
    function closeMap() {
      if (overlay !== "map") return;
      mapModal?.remove(); mapModal = null; overlay = null; updateCatUI(); renderDialog();
    }
    function openMap() {
      if (listPanel.isVisible || overlay || isGameOver || runtime.globalVars.shopOpen === 1 || runtime.globalVars.isTransitioning === 1) return;
      playClick(); overlay = "map";
      const modal = document.createElement("div"); mapModal = modal;
      Object.assign(modal.style,{position:"fixed",inset:"0",zIndex:"1000000",background:"rgba(0,0,0,.94)"});
      modal.setAttribute("role","dialog"); modal.setAttribute("aria-modal","true"); modal.setAttribute("aria-label","Карта местности");
      const close = document.createElement("button"); close.textContent = "×";
      close.setAttribute("aria-label","Закрыть карту");
      close.title = "Закрыть карту (Esc)";
      Object.assign(close.style,{position:"absolute",top:"12px",right:"12px",width:"44px",height:"44px",background:"#261808",color:"#ffe1a3",border:"2px solid #b99254",cursor:"pointer",font:"bold 30px/1 monospace"});
      close.onclick = () => { playClick(); closeMap(); };
      const img = document.createElement("img"); img.alt = "Карта местности Р-42-7";
      Object.assign(img.style,{display:"block",width:"100%",height:"100%",objectFit:"contain"});
      modal.append(close,img); document.body.appendChild(modal); close.focus();
      Promise.resolve(runtime.assets.getProjectFileUrl("terrain-map.jpg")).then(url=>{if(mapModal===modal) img.src=url;}).catch(()=>{img.alt="Не удалось загрузить карту";});
    }
    function mapEscape(e) { if(e.key === "Escape" && overlay === "map") { e.preventDefault(); closeMap(); } }
    if (typeof document !== "undefined" && !runtime.isInWorker) {
      document.addEventListener("keydown",mapEscape);
    }

    setVisible(hintParts, false);
    setVisible(endParts, false);
    setVisible(shopParts, false);
    updateCatUI();

    if (hintCloseButton)
      hintCloseButton.addEventListener("click", () => {
        playClick();

        closeHint();
      });

    // ------------------------------------------------------------------------
    // Радиодействия и решения по абоненту
    // ------------------------------------------------------------------------
    const radioClickAllowed = () =>
      !isGameOver &&
      !decisionPending &&
      !firstCallSoundPending && radioPhase === "connected" &&
      runtime.globalVars.isTransitioning !== 1 &&
      runtime.globalVars.shopOpen !== 1 &&
      !overlay;

    function showRadioPage(page) {
      if (page !== "radio" && !radioClickAllowed()) return;
      playClick();
      dialogTab = page;
      renderDialog();
    }

    // После решения сначала показываем заранее выбранную реакцию абонента.
    function handleDecision(decision) {
      if (decisionPending) return;
      decisionPending = true;
      finishCatCall();
      updateCatUI();
      updateInventoryUI();
      // После принятия или отклонения звонка частота остаётся видимой.
      setRadioFrequency();

      try {
        runtime.callFunction("PlayStaticNoise");
      } catch (e) {}

      const reaction = currentPerson?.reactions?.[decision] || "";
      // Финальная реплика добавляется к разговору и остаётся между звонками.
      if (reaction) chatHistory.push(formatCallerReply(reaction));
      deviceChatHistory.length = 0;
      dialogTab = "radio";
      renderDialog();
      if (coinOwned && callNumber === 10) rollCoin();
      void saveCheckpoint("action");
      if (varManager.instVars.Energy <= 0) { handleEnergyDepleted(); return; }

      if (reaction) {
        clearTimeout(nextCallTimer);
        nextCallTimer = setTimeout(() => {
          nextCallTimer = null;
          startNextCall();
        }, 2200);
      } else {
        startNextCall();
      }
    }

    // Разговор с Эхом расходует энергию при любом решении.
    function applyDecisionPenalty() {
      const askedCount = questionsAsked.filter(Boolean).length;
      const penalty = 1 + Math.floor(askedCount / 2);
      varManager.instVars.Energy = Math.max(
        0,
        varManager.instVars.Energy - penalty,
      );
      varManager.instVars.EnergySpent += penalty;
      updateEnergyUI();
    }

    // ПРИМЕНЕНИЕ ШТРАФА ЭХО ПРИ ПРИНЯТИИ РЕШЕНИЯ
    function sendCoords() {
        playClick();
        if (!radioClickAllowed()) return;
        playSound("cordsSent");

        // Переданные по радио координаты могут быть перехвачены Эхом,
        // даже если текущий абонент сам является обычным курьером.
        if (currentPerson?.facts) {
          const facts = currentPerson.facts;
          echoMemory.receivedCoordinates.push({
            signalNumber: callNumber, callsign: facts.callsign || currentPerson.name || "",
            startLocationId: facts.startLocationId, endLocationId: facts.endLocationId,
            frequencyMhz: facts.frequencyMhz, routeId: facts.routeId || null,
          });
          if (echoMemory.receivedCoordinates.length > 20) echoMemory.receivedCoordinates.shift();
        }
        echoMemory.knownDecisions.push({ signalNumber: callNumber, decision: "transfer", callsign: currentPerson?.name || "" });
        if (echoMemory.knownDecisions.length > 30) echoMemory.knownDecisions.shift();

        if (currentPerson.isEcho) {
          varManager.instVars.ZonesLost += 1;
          applyDecisionPenalty();
        } else {
          varManager.instVars.CouriersArrived += 1;
        }
        try {
          globalThis.sideEcho?.onDecision?.("transfer", callNumber);
        } catch (e) {}
        handleDecision("transfer");
    }

    function declineCall() {
        playClick();
        if (!radioClickAllowed()) return;
        playSound("cordsNotSent");
        echoMemory.knownDecisions.push({ signalNumber: callNumber, decision: "decline", callsign: currentPerson?.name || "" });
        if (echoMemory.knownDecisions.length > 30) echoMemory.knownDecisions.shift();

        if (!currentPerson.isEcho) {
          varManager.instVars.CouriersLost += 1;
        } else {
          applyDecisionPenalty();
        }
        try {
          globalThis.sideEcho?.onDecision?.("decline", callNumber);
        } catch (e) {}
        handleDecision("decline");
    }

    let leavingToMenu = false;
    async function saveAndReturnToMenu() {
      const v = runtime.globalVars;
      if (leavingToMenu || (overlay && overlay !== "exit") || isGameOver || v.shopOpen === 1 || v.isTransitioning === 1) return;
      leavingToMenu = true;
      if (settingsButton) settingsButton.isEnabled = false;
      stopRadioHold();
      playClick();
      let saved = await saveCheckpoint("settings");
      if (!saved) {
        try {
          await requestDocumentsFromClick({ forcePicker: true });
          saved = await saveCheckpoint("settings");
        } catch (e) {}
      }
      if (saved) {
        menuBackgroundMode = 1;
        goToStartMenu();
      } else {
        leavingToMenu = false;
        if (settingsButton) settingsButton.isEnabled = true;
      }
    }
    settingsButton?.addEventListener("click", () => {
      if (runtime.globalVars.roomSelect === 1) void saveAndReturnToMenu();
    });

    if (endTempButton)
      endTempButton.addEventListener("click", () => {
        playClick();
        if (overlay || runtime.globalVars.isTransitioning === 1) return;

        openEndScreen();
      });

    if (endMenuButton)
      endMenuButton.addEventListener("click", async () => {
        playClick();

        await storageOperation(deleteCheckpoint);
        goToStartMenu();
      });

    let lastHudX = NaN;
    let lastHudY = NaN;
    const SHOW_HINT_ON_NEW_GAME = true;
    const SHOW_HINT_ON_CONTINUE = false;
    let startHintTicks = (
      restoredSave ? SHOW_HINT_ON_CONTINUE : SHOW_HINT_ON_NEW_GAME
    )
      ? 2
      : 0;

    // ------------------------------------------------------------------------
    // Кадровые обновления: позиционирование, таймеры и контроль энергии
    // ------------------------------------------------------------------------
    // При начале поворота запоминаем целевую комнату. После FadeOut она
    // устанавливается принудительно, поэтому повторный переключатель roomSelect
    // или другое действие не может вернуть камеру в исходную комнату.
    let wasTurning = false;
    let turnTargetRoom = null;
    let turnStartedAt = 0;
    onRuntime("tick2", () => {
      const turning = runtime.globalVars.isTransitioning === 1;
      if (turning && !wasTurning) {
        turnTargetRoom = runtime.globalVars.roomSelect === 1 ? 0 : 1;
        turnStartedAt = performance.now();
        playSound("turn");
      }

      if (turnTargetRoom !== null) {
        const turnFinished = !turning && wasTurning;
        const fadeOutFinished = turning && performance.now() - turnStartedAt >= 350;
        if (fadeOutFinished || turnFinished) {
          runtime.globalVars.roomSelect = turnTargetRoom;
          if (cameraObj) cameraObj.x = turnTargetRoom === 1 ? 2905 : 935;
        }
        if (turnFinished) turnTargetRoom = null;
      }
      wasTurning = turning;

      if (settingsButton) {
        const v = runtime.globalVars;
        const visible = v.roomSelect === 1 && !turning && !overlay && v.shopOpen !== 1 && !isGameOver;
        if (settingsButton.isVisible !== visible) settingsButton.isVisible = visible;
      }

      if (runtime.globalVars.shopOpen === 1) centerPartsOnScreen(shopParts);

      if (startHintTicks > 0 && --startHintTicks === 0) {
        if (
          !overlay &&
          (runtime.globalVars.isTransitioning === 1 || !openHint())
        )
          startHintTicks = 1;
      }

      if (saveNoticeText?.isVisible) {
        const remaining = saveNoticeExpires - Date.now();
        if (remaining <= 0) saveNoticeText.isVisible = false;
        else saveNoticeText.opacity = Math.min(1, remaining / 550);
      }

      if (hudButtons.length) {
        const view = viewRect(hudButtons[0].layer);
        if (view.cx !== lastHudX || view.cy !== lastHudY) {
          lastHudX = view.cx;
          lastHudY = view.cy;
          for (const button of hudButtons) {
            const offset = followOffsets.get(button);
            button.x = view.cx + offset.dx;
            button.y = view.cy + offset.dy;
          }
        }
      }

      if (changeFrameButton) {
        const view = viewRect(changeFrameButton.layer);
        const side = runtime.globalVars.roomSelect === 1 ? 1 : 0;
        if (turnSide !== side) {
          turnSide = side;
          changeFrameButton.setCssStyle("background-image", turnArrows[side]);
        }
        const targetX = side ? view.cx + view.w / 2 - changeFrameButton.width : view.cx - view.w / 2;
        const targetY = view.cy - changeFrameButton.height / 2;
        if (changeFrameButton.x !== targetX) changeFrameButton.x = targetX;
        if (changeFrameButton.y !== targetY) changeFrameButton.y = targetY;
      }

      if (catFace) updateCatUI();
      if (listPanel?.isVisible) renderListChecks();
      if (energyText) energyText.isVisible = false;
      if (varManager.instVars.Energy !== lastDisplayedEnergy) updateEnergyUI();
      if (varManager.instVars.Credits !== lastDisplayedCredits)
        updateCreditsUI();

      if (varManager.instVars.Energy <= 0 && !isGameOver) handleEnergyDepleted();
    });

    if (shopButton)
      shopButton.addEventListener("click", () => {
        playClick();
        if (runtime.globalVars.isTransitioning === 1) return;
        openShop();
      });

    let shopExitConfirmed = false;
    function requestCloseShop() {
      if (runtime.globalVars.shopOpen === 0) return;
      if (runtime.globalVars.isTransitioning === 1) return;
      if (varManager.instVars.Credits > 0 && !shopExitConfirmed) {
        shopExitConfirmed = true;
        showShopMessage("Остались талоны! Вернуться в магазин нельзя. Нажмите закрыть ещё раз для выхода.", false, 10_000);
        return;
      }
      closeShop();
    }

    if (shopCloseButton) {
      shopCloseButton.addEventListener("click", () => { playClick(); requestCloseShop(); });
    }

    // ------------------------------------------------------------------------
    // Покупки: проверка магазина, остатка товара и баланса перед списанием
    // ------------------------------------------------------------------------
    function buyModule() {
      shopExitConfirmed = false;
      if (runtime.globalVars.shopOpen !== 1) return;
      if (modulesBought >= MODULE_MAX) { showShopMessage("Модулей больше нет в наличии"); return; }
      if (varManager.instVars.Credits < MODULE_PRICE) { showShopMessage("Не хватает талонов"); return; }
      varManager.instVars.Credits -= MODULE_PRICE; modulesBought++; modulesInStock++;
      updateCreditsUI(); showShopMessage("Модуль куплен", true); refreshShopTexts();
      void saveCheckpoint("purchase");
    }

    function buyCoin() {
      shopExitConfirmed = false;
      if (runtime.globalVars.shopOpen !== 1) return;
      if (coinPurchased) { showShopMessage("Монета уже приобретена"); return; }
      if (varManager.instVars.Credits < COIN_PRICE) { showShopMessage("Не хватает талонов"); return; }
      varManager.instVars.Credits -= COIN_PRICE; coinPurchased = true; coinOwned = true;
      updateCreditsUI(); showShopMessage("Монета смерти куплена", true); refreshShopTexts();
      void saveCheckpoint("purchase");
    }

    function buyCoffee() {
      shopExitConfirmed = false;
      if (runtime.globalVars.shopOpen === 0) return;
      if (coffeeInStock) { showShopMessage("Кофе уже куплен"); return; }
      if (varManager.instVars.Credits < COFFEE_PRICE) { showShopMessage("Не хватает талонов"); return; }
      varManager.instVars.Credits -= COFFEE_PRICE; coffeeInStock = true;
      updateCreditsUI(); showShopMessage("Кофе куплен", true); refreshShopTexts();
      void saveCheckpoint("purchase");
    }

    function buyCatFood() {
      shopExitConfirmed = false;
      if (runtime.globalVars.shopOpen === 0) return;
      if (varManager.instVars.CatFood >= CATFOOD_MAX) { showShopMessage("Корма больше нет в наличии"); return; }
      if (varManager.instVars.Credits < CATFOOD_PRICE) { showShopMessage("Не хватает талонов"); return; }
      varManager.instVars.Credits -= CATFOOD_PRICE;
      varManager.instVars.CatFood += 1;

      showShopMessage("Корм куплен", true);
      void saveCheckpoint("action");
      updateCreditsUI(); refreshShopTexts();
    }

    function buyCanned() {
      if (runtime.globalVars.shopOpen === 0) return;
      if (cansInStock >= CAN_MAX) { showShopMessage("Консервов больше нет в наличии"); return; }
      if (varManager.instVars.Credits < CAN_PRICE) { showShopMessage("Не хватает талонов"); return; }
      varManager.instVars.Credits -= CAN_PRICE; cansInStock += 1;
      updateCreditsUI(); showShopMessage("Консервы куплены", true); refreshShopTexts();
      void saveCheckpoint("purchase");
    }

    function buyCandle() {
      shopExitConfirmed = false;
      if (runtime.globalVars.shopOpen === 0) return;
      if (candlesInStock >= CANDLE_MAX) { showShopMessage("Свечей больше нет в наличии"); return; }
      if (varManager.instVars.Credits < CANDLE_PRICE) { showShopMessage("Не хватает талонов"); return; }
      varManager.instVars.Credits -= CANDLE_PRICE; candlesInStock += 1;
      updateCreditsUI(); showShopMessage("Свеча куплена", true); refreshShopTexts();
      void saveCheckpoint("purchase");
    }

    onRuntime("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (overlay === "hint") {
        if(memoView==="lore")mountHintScroller();
        else closeHint();
        return;
      }
      if (overlay) return;
      if (runtime.globalVars.shopOpen === 1) {
        requestCloseShop();
      } else if (dialogTab === "decision" && runtime.globalVars.roomSelect !== 1 &&
                 runtime.globalVars.isTransitioning !== 1 && !isGameOver) {
        showRadioPage("radio");
      }
    });

    // ------------------------------------------------------------------------
    // Использование расходников на HUD и работа анализаторов
    // ------------------------------------------------------------------------
    function installModule() {
      const signal=decisionPending ? callNumber+1 : callNumber;
      if (modulesInStock<=0 || signal>10) return;
      if (lastModuleSignal===signal) {
        showNotice("Модуль уже установлен для этого сигнала",true);
        return;
      }
      lastModuleSignal=signal;
      modulesInStock--;
      noiseRemaining+=2;
      playSound("device");
      showNotice("Модуль установлен. Анализатор шума +2");
      updateInventoryUI();
      void saveCheckpoint("action");
    }

    function drinkCoffee() {
        playClick();
        if (
          runtime.globalVars.isTransitioning === 1 ||
          runtime.globalVars.shopOpen === 1 ||
          !coffeeInStock || isGameOver || overlay
        )
          return;
        if (varManager.instVars.Energy >= MAX_ENERGY) {
          showNotice("Энергия уже на максимуме", true);
          return;
        }
        coffeeInStock = false;
        const previousEnergy = varManager.instVars.Energy;
        varManager.instVars.Energy = Math.min(
          MAX_ENERGY,
          previousEnergy + COFFEE_RESTORE,
        );
        updateEnergyUI();
        updateInventoryUI();
        showNotice(`Кофе выпит. Энергия +${varManager.instVars.Energy - previousEnergy}`);
        void saveCheckpoint("action");
    }

    // Перерыв начинается сразу после решения и длится до подключения следующего сигнала.
    function canUseBetweenSignals() {
      if (isGameOver || overlay || runtime.globalVars.isTransitioning === 1 || runtime.globalVars.shopOpen === 1) return false;
      if (radioPhase !== "search" && !decisionPending) {
        showNotice("Доступно только между сигналами", true);
        return false;
      }
      return true;
    }

    function eatCanned() {
        playClick();
        if (cansInStock <= 0 || !canUseBetweenSignals()) return;
        if (usedThisCall.canned) { showNotice("Консервы: не больше 1 раза за сигнал", true); return; }
        cansInStock -= 1; usedThisCall.canned = true;
        cannedActive.push(2);
        varManager.instVars.Energy = Math.min(MAX_ENERGY, varManager.instVars.Energy + 6);
        updateEnergyUI(); updateInventoryUI();
        showNotice("Консервы съедены.");
        void saveCheckpoint("action");
    }



    function lightCandle() {
        playClick();
        if (candlesInStock <= 0 || !canUseBetweenSignals()) return;
        if (candleTicks > 0) { showNotice("Свеча уже горит", true); return; }
        if (usedThisCall.candle) { showNotice("Свеча: не больше 1 раза за сигнал", true); return; }
        candlesInStock -= 1; usedThisCall.candle = true;
        candleProtected = false;
        candleTicks = 2;   // действует со следующего сигнала
        updateInventoryUI();
        showNotice("Свеча зажжена.");
        void saveCheckpoint("action");
    }



    function feedCat() {
        if (runtime.globalVars.roomSelect !== 1 || runtime.globalVars.isTransitioning === 1) return;
        playClick();
        if (!canUseBetweenSignals()) return;
        if (!canFeedCat()) { showNotice(catState ? "Кошка уже накормлена" : "Кошка отдыхает",true); return; }
        varManager.instVars.CatFood -= 1;
        catState = 1;
        catTargetCall = 0;
        catExposed.clear();
        updateCatUI();
        playSound("catHappy");
        updateInventoryUI();
        showNotice("Кошка накормлена.");
        void saveCheckpoint("action");
    }

    function useInstrument(index) {
        if (!radioClickAllowed()) return;
        playClick();
        if (
          isGameOver ||
          runtime.globalVars.isTransitioning === 1 ||
          runtime.globalVars.shopOpen === 1
        )
          return;
        if (devicesUsed[index]) {
          dialogTab = "devices";
          renderDialog();
          return;
        }

        const cost = energyCosts[index] || 1;
        if (varManager.instVars.Energy < cost) {
          if (dialogText) {
            dialogTab = "devices";
            renderDialog();
            deviceChatHistory.push(
              `[color=#ff6666]Недостаточно энергии.[/color]`,
            );
          }
          return;
        }

        if (index === 0 && noiseRemaining <= 0) return;
        if (index === 0) noiseRemaining--;
        playSound("device");
        devicesUsed[index] = true;
        showDevice(index);
        varManager.instVars.Energy -= cost;
        varManager.instVars.EnergySpent += cost;
        updateEnergyUI();
        void saveCheckpoint("action");

        if (varManager.instVars.Energy <= 0) {
          varManager.instVars.Energy = 0;
          updateEnergyUI();
          handleEnergyDepleted();
        }
    }

    // ------------------------------------------------------------------------
    // Чек-лист вызова: отображение, история и отметки игрока
    // ------------------------------------------------------------------------
    const listButton = listButtonEarly;
    const listPanel = listPanelEarly;
    const listCloseButton = listCloseButtonEarly;
    const listRowTexts = listRowTextsEarly.sort((a, b) => a.y - b.y);
    const listCheckCells = listCheckCellsEarly.sort((a, b) => a.y - b.y);
    const listCrossCells = listCrossCellsEarly.sort((a, b) => a.y - b.y);
    // Центры клеток на листе и центры рисунков внутри спрайтов 61 × 35.
    const cellScaleX = listPanel.width / 465, cellScaleY = listPanel.height / 620;
    const cellRows = [127, 211, 295, 379, 473, 557];
    const cellCenters = new Map();
    for (const [cells, x, markX, markY] of [[listCheckCells, 356, 28, 19], [listCrossCells, 420, 30.5, 20]]) {
      cells.forEach((cell, i) => {
        const cx = listPanel.x + (x - 232.5) * cellScaleX;
        const cy = listPanel.y + (cellRows[i] - 310) * cellScaleY;
        cellCenters.set(cell, [cx, cy]);
        cell.width = 61 * 1.8 * cellScaleX;
        cell.height = 35 * 1.8 * cellScaleY;
        cell.x = cx + (0.5 - markX / 61) * cell.width;
        cell.y = cy + (0.5 - markY / 35) * cell.height;
        if (cells === listCheckCells) cell.colorRgb = [0.12, 1, 0.06];
      });
    }
    if(listCloseButton)listCloseButton.opacity=0;
    function setListParts(visible) {
      setVisible(listRowTexts, false);
      setVisible([...listCheckCells, ...listCrossCells], visible);
      listButton.isVisible = !visible;
    }

    function openChecklist() {
      if (overlay || isGameOver || listPanel.isVisible ||
          runtime.globalVars.roomSelect === 1 || runtime.globalVars.shopOpen === 1 ||
          runtime.globalVars.isTransitioning === 1) return;
      playSound("openList");
      listPanel.isVisible = true;
      if (listCloseButton) listCloseButton.isVisible = true;
      renderListChecks();
      setListParts(true);
      renderDialog();
    }

    const checklistTexts =
      Array.isArray(config.checklist) && config.checklist.length
        ? config.checklist
        : [
            "Есть в списке?",
            "Совпадают данные?",
            "Совпадает погода?",
            "Совпадают заявленные звуки?",
            "Однотипен голос?",
          ];
    listRowTexts.forEach((t, i) => {
      t.text = [checklistTexts[0], "Маршрут совпадает", "Груз совпадает", ...checklistTexts.slice(2)][i] ?? "";
    });

    if (listPanel) listPanel.isVisible = false;
    if (listCloseButton) listCloseButton.isVisible = false;
    // checklistVersion 2 добавляет строки маршрута и груза; старые saves сдвигаются.
    const checklistHistory = Object.create(null);
    const savedHistory = restoredSave?.checklistHistory;

    if (
      savedHistory &&
      typeof savedHistory === "object" &&
      !Array.isArray(savedHistory)
    ) {
      for (const [key, marks] of Object.entries(savedHistory)) {
        if (!/^[1-9]\d*$/.test(key) || !Array.isArray(marks)) continue;
        checklistHistory[key] = listRowTexts.map((_, i) =>
          (restoredSave?.checklistVersion === 2 ? marks[i] : (i === 1 || i === 2 ? 0 : marks[i > 2 ? i - 1 : i])) || 0,
        );
      }
    }

    const restoredMarks = Array.isArray(restoredSave?.listMarks)
      ? restoredSave.listMarks
      : (checklistHistory[String(callNumber)] ?? []);
    const listMarks = listRowTexts.map((_, i) => {
      const saved = restoredSave?.checklistVersion === 2 ? restoredMarks[i] : (i === 1 || i === 2 ? 0 : restoredMarks[i > 2 ? i - 1 : i]);
      return saved === 1 || saved === 2 ? saved : 0;
    });

    function renderListChecks() {
      const setFrame = (cell, target) => {
        // Панель обновляется в tick2: уже установленный кадр не трогаем повторно.
        if (cell.animationFrame === target && cell.animationSpeed === 0) return;
        cell.animationSpeed = 0;
        cell.stopAnimation();
        cell.animationFrame = target;
      };
      listMarks.forEach((mark, i) => {
        if (listCheckCells[i]) setFrame(listCheckCells[i], mark === 1 ? 1 : 0);
        if (listCrossCells[i]) setFrame(listCrossCells[i], mark === 2 ? 1 : 0);
      });
    }
    renderListChecks();
    setListParts(false);

    // ------------------------------------------------------------------------
    // Механика кошки: найденные несоответствия, появление и реакция на ошибки
    // ------------------------------------------------------------------------
    function canFeedCat() {
      const target = decisionPending ? callNumber + 1 : callNumber;
      return varManager.instVars.CatFood > 0 && !isGameOver && !overlay &&
        runtime.globalVars.shopOpen !== 1 && runtime.globalVars.isTransitioning !== 1 &&
        (decisionPending || firstCallSoundPending || radioPhase === "search") &&
        target <= 10 && target > catCooldownThrough && catState === 0 && catTargetCall !== target;
    }
    function exposeCatMistakes(fields) {
      if (catState !== 1 || !currentPerson?.isEcho) return;
      const aliases = {
        frequency: ["frequency", "frequency_mhz"],
        route: ["route", "start_location_id", "end_location_id"],
        cargo: ["cargo", "cargo_id"],
        weather: ["weather", "arrival_weather_claim_id"],
        sound: ["sound", "sound_claims"],
        biome: ["biome"],
        name: ["name", "callsign_id"],
        voice: ["voice", "voice_analysis"],
      };
      for (const field of fields) {
        const candidates = aliases[field] || [field];
        if (candidates.some((candidate) => currentPerson.mistakes?.includes(candidate))) {
          catExposed.add(field);
        }
      }
    }
    function beginCatCall() {
      if (catState === 0 && catTargetCall === callNumber && callNumber > catCooldownThrough) {
        catState = 1;
        catTargetCall = 0;
      }
      catExposed.clear();
      if (catState === 1) exposeCatMistakes(["name", "frequency", "route"]);
      updateCatUI();
    }
    function finishCatCall() {
      if (catState === 2) {
        // Перезарядка включает весь следующий звонок, даже если его сразу отклонить.
        catState = 0;
        catTargetCall = 0;
        catCooldownThrough = callNumber + 1;
      } else if (callNumber >= catCooldownThrough) {
        catCooldownThrough = 0;
      }
      // Спокойная кошка не уходит: следующий звонок не требует нового корма.
      catExposed.clear();
    }
    function setListMark(index, mark) {
      playWriteList();
      listMarks[index] = listMarks[index] === mark ? 0 : mark;
      renderListChecks();
      void saveCheckpoint("action");
    }

    let saveRevision =
      Number.isSafeInteger(restoredSave?.revision) && restoredSave.revision >= 0
        ? restoredSave.revision
        : 0;

    // ------------------------------------------------------------------------
    // Снимок состояния и автосохранение
    // Структура version: 2 сохранена для совместимости с существующими файлами.
    // ------------------------------------------------------------------------
    function makeCheckpoint() {
      const variables = {};
      for (const name of VAR_NAMES) variables[name] = varManager.instVars[name];
      const currentMarks = listMarks.slice();
      const allCallMarks = Object.fromEntries(
        Object.entries(checklistHistory).map(([call, marks]) => [
          call,
          marks.slice(),
        ]),
      );
      allCallMarks[String(callNumber)] = currentMarks.slice();
      return {
        version: 2,
        revision: ++saveRevision,
        savedAt: new Date().toISOString(),
        variables,
        roomSelect: runtime.globalVars.roomSelect === 1 ? 1 : 0,
        inventory: {
          coffeeInStock, coinOwned, coinPurchased, coinSide, modulesBought, modulesInStock, lastModuleSignal, noiseRemaining,
          cansInStock,
          candlesInStock,
          catFood: varManager.instVars.CatFood,
        },
        activeEffects: { canTicks: Math.max(0, ...cannedActive), candleTicks },
        consumables: { cannedActive: cannedActive.slice(), candleLeft: candleTicks, candleProtected, usedThisCall: { ...usedThisCall } },
        dialog: {
          tab: dialogTab === "questions" || dialogTab === "decision" ? "radio" : dialogTab,
          device: currentDevice,
        },
        questionVersion: 3,
        questionsAsked: questionsAsked.map(Boolean),
        devicesUsed: devicesUsed.slice(),
        chatHistory: radioPhase === "handshake"
          ? [
              ...chatHistory.slice(0, 1),
              formatRadioNotice("Приём. Говорит Маяк-11. Как слышно?"),
              formatCallerReply(generatePhrase("greetings")),
            ]
          : chatHistory.slice(),
        deviceChatHistory: deviceChatHistory.slice(),
        callNumber,
        currentPerson: currentPerson,
        shiftPersons: shiftPersons,
        echoMemory: {
          heardPhrases: echoMemory.heardPhrases.slice(-30),
          knownVoices: echoMemory.knownVoices.slice(-20),
          knownRoutes: echoMemory.knownRoutes.slice(-20),
          receivedCoordinates: echoMemory.receivedCoordinates.slice(-20),
          knownDecisions: echoMemory.knownDecisions.slice(-30),
        },
        waitOrder: waitOrder.slice(),
        crossedCouriers: crossedCouriers.slice(),
        checklistVersion: 2,
        generatorVersion: 4,
        listMarks: currentMarks,
        checklistHistory: allCallMarks,
        isShopDisabled: isShopDisabled,
        betweenCalls: decisionPending,
        firstCallPending: firstCallSoundPending,
        radio: { tuned, phase: radioPhase === "handshake" ? "connected" : radioPhase },
        cat: { version: 3, targetCall: catTargetCall, cooldownThrough: catCooldownThrough, state: catState, exposed: [...catExposed] },
      };
    }

    function showNotice(text, warning = false) {
      if (runtime.layout.name === GAME_LAYOUT) desk?.notify(text, warning);
    }

    // Точка автосохранения не должна заменять сообщение об использовании предмета.
    function flashSaveIndicator() {
      if (runtime.layout.name !== GAME_LAYOUT || !saveNoticeText) return;
      saveNoticeText.text = ".";
      saveNoticeText.opacity = 1;
      saveNoticeText.isVisible = true;
      saveNoticeExpires = Date.now() + 500;
      const view = viewRect(saveNoticeText.layer);
      const off = followOffsets.get(saveNoticeText);
      if (off) {
        saveNoticeText.x = view.cx + off.dx;
        saveNoticeText.y = view.cy + off.dy;
      }
    }
    // После завершения игры новые снимки не создаются, чтобы не перезаписать итог.
    function saveCheckpoint(reason) {
      if (!SAVE_REASONS.has(reason) || isGameOver) return Promise.resolve(false);
      const snapshot = makeCheckpoint();
      return storageOperation(() => writeCheckpoint(snapshot))
        .then(() => {
          flashSaveIndicator();
          return true;
        })
        .catch((e) => {
          saveFolderProblem = e?.message || String(e);
          showNotice("ОШИБКА СОХРАНЕНИЯ", true);
          return false;
        });
    }

    // ------------------------------------------------------------------------
    // Указатель: hit-testing, вкладки, вопросы и ячейки чек-листа
    // ------------------------------------------------------------------------
    function isPointerOver(instance, clientX, clientY) {
      if (!instance || !instance.isVisible) return false;
      const [lx, ly] = instance.layer.cssPxToLayer(clientX, clientY);
      const center = cellCenters.get(instance);
      if (center) {
        return Math.abs(lx-center[0]) <= 25.5*cellScaleX && Math.abs(ly-center[1]) <= 25.5*cellScaleY;
      }
      const left = instance.x - instance.width * instance.originX;
      const right = instance.x + instance.width * (1 - instance.originX);
      const top = instance.y - instance.height * instance.originY;
      const bottom = instance.y + instance.height * (1 - instance.originY);
      return lx >= left && lx <= right && ly >= top && ly <= bottom;
    }

    // Один шаг меняет частоту на 0.1 МГц. Интервал 10 мс даёт прохождение
    // всего диапазона 0.1–200.0 примерно за 20 секунд с учётом задержки 250 мс.
    const RADIO_HOLD_INITIAL_DELAY_MS = 250;
    const RADIO_HOLD_STEP_MS = 10;
    const RADIO_HOLD_MAX_STEPS_PER_TICK = 6;
    let radioHold = null;
    function canTuneHeldRadio() {
      return !isGameOver && !firstCallSoundPending && !decisionPending &&
        radioPhase === "search" && !overlay &&
        runtime.globalVars.shopOpen !== 1 && runtime.globalVars.isTransitioning !== 1 &&
        runtime.globalVars.roomSelect !== 1;
    }
    function stopRadioHold(e) {
      if (!radioHold || (e?.pointerId != null && e.pointerId !== radioHold.id)) return;
      const dirty = radioHold.dirty;
      radioHold = null;
      if (dirty && radioPhase === "search" && !isGameOver) void saveCheckpoint("action");
    }
    function startRadioHold(e, delta, button) {
      if (radioHold || !canTuneHeldRadio()) return;
      const previousTuned = tuned;
      tuneRadio(delta);
      if (tuned === previousTuned || !canTuneHeldRadio()) return;
      const now = performance.now();
      radioHold = { id: e.pointerId, delta, button, next: now + RADIO_HOLD_INITIAL_DELAY_MS, dirty: false };
    }
    function updateRadioHold() {
      if (!radioHold) return;
      if (!canTuneHeldRadio() || radioHold.button.disabled || listPanel.isVisible) { stopRadioHold(); return; }
      const now = performance.now();
      if (now < radioHold.next) return;

      // Накапливаем шаги по времени, а не полагаемся на частоту кадров.
      // Каждый отдельный шаг проверяет сигнал и границы диапазона.
      let steps = 0;
      while (radioHold && now >= radioHold.next && steps < RADIO_HOLD_MAX_STEPS_PER_TICK) {
        const previousTuned = tuned;
        tuneRadio(radioHold.delta, false);
        if (tuned === previousTuned) { stopRadioHold(); return; }
        radioHold.dirty = true;
        radioHold.next += RADIO_HOLD_STEP_MS;
        steps++;
        if (!canTuneHeldRadio()) { stopRadioHold(); return; }
      }
      // После редкого долгого кадра не прокручиваем большой накопленный долг.
      if (radioHold && now >= radioHold.next) radioHold.next = now + RADIO_HOLD_STEP_MS;
    }
    function radioHoldMove(e) {
      if (!radioHold || e.pointerId !== radioHold.id) return;
      if ((e.pointerType === "mouse" && (e.buttons & 1) === 0) ||
          !radioHold.button.matches(":hover") && e.pointerType === "mouse") stopRadioHold(e);
    }
    function radioHoldVisibility() { if (document.hidden) stopRadioHold(); }
    onRuntime("pointerup", stopRadioHold);
    onRuntime("pointercancel", stopRadioHold);
    onRuntime("pointermove", radioHoldMove);
    onRuntime("tick", updateRadioHold);
    if (typeof window !== "undefined") {
      window.addEventListener("pointerup", stopRadioHold, true);
      window.addEventListener("pointercancel", stopRadioHold, true);
      window.addEventListener("blur", stopRadioHold);
      window.addEventListener("pointermove", radioHoldMove, true);
      document.addEventListener("visibilitychange", radioHoldVisibility);
    }

    onRuntime("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (
        runtime.globalVars.isTransitioning === 1 ||
        runtime.globalVars.shopOpen === 1 ||
        overlay ||
        isGameOver
      )
        return;

      if (runtime.globalVars.roomSelect===1) return;
      if (!listPanel.isVisible) return;

      if (isPointerOver(listCloseButton, e.clientX, e.clientY)) {
        playSound("closeList");
        listPanel.isVisible = false;
        if (listCloseButton) listCloseButton.isVisible = false;
        setListParts(false);
        return;
      }

      for (let i = 0; i < listMarks.length; i++) {
        if (isPointerOver(listCheckCells[i], e.clientX, e.clientY)) {
          setListMark(i, 1);
          break;
        }

        if (isPointerOver(listCrossCells[i], e.clientX, e.clientY)) {
          setListMark(i, 2);
          break;
        }
      }
    });

    desk = mountDesk();
    if (newGameSaveWarning) {
      showNotice(newGameSaveWarning, true);
      newGameSaveWarning = "";
    }
    onRuntime("tick2", desk.sync);
    onRuntime("tick", syncShopList);

    // Восстанавливаем радио из сохранения либо запускаем поиск для нового вызова.
    if (!restoredSave && !firstCallSoundPending && chatHistory.length === 0) {
      if (currentSpeaker) {
        const greeting = generatePhrase("greetings");
        chatHistory.push(formatCallerReply(greeting));
        rememberEchoTransmission(currentPerson, "greetings", greeting);
      }
    }

    if (decisionPending) {
      startNextCall();
    } else if (restoredSave && firstCallSoundPending) {
      firstCallSoundPending = false;
      prepareRadio(); updateInventoryUI();
      void saveCheckpoint("action");
    } else if (radioPhase === "connected") setRadioFrequency();
    else if (!firstCallSoundPending) { if (restoredSave?.radio?.phase === "search") setRadioFrequency(); else prepareRadio(); }
    else setRadioEmpty();
    updateEnergyUI();
    updateCreditsUI();
    refreshShopTexts();
    renderDialog();
    updateCatUI();
    updateInventoryUI();

    // ------------------------------------------------------------------------
    // Режим разработчика: скрытая панель, включается комбинацией C + D + "-".
    // Не сохраняется между запусками и не влияет на игру, пока панель скрыта.
    // ------------------------------------------------------------------------
    let debugPanel = null;
    let debugInfo = null;
    const debugPressedKeys = new Set();

    function debugRefreshUI() {
      updateEnergyUI();
      updateCreditsUI();
      updateInventoryUI();
      updateCatUI();
      desk?.syncSupplies();
    }

    function debugSkipCall() {
      if (isGameOver || runtime.globalVars.isTransitioning === 1) return;
      clearTimeout(handshakeTimer);
      clearTimeout(nextCallTimer);
      handshakeTimer = null;
      nextCallTimer = null;

      if (callNumber >= 10) {
        openEndScreen();
        return;
      }

      // Закрываем блокирующие окна и завершаем обучение. Иначе пропуск
      // первого звонка мог оставить radioClickAllowed() навсегда выключенным.
      if (overlay === "map") closeMap();
      else if (overlay === "hint") closeHint();
      if (runtime.globalVars.shopOpen === 1) closeShop();
      isTutorialPhase = false;
      firstCallSoundPending = false;

      // Принудительно завершаем текущий этап решения: следующий абонент
      // появляется сразу, без настройки частоты и ожидания реплик.
      decisionPending = true;
      startNextCall();
    }

    function debugPlayEnding(kind) {
      clearTimeout(handshakeTimer);
      clearTimeout(nextCallTimer);

      if (kind === "death") {
        varManager.instVars.Energy = 0;
        updateEnergyUI();
        handleEnergyDepleted();
      } else if (kind === "eye" || kind === "skull") {
        isGameOver = true;
        endScreenStats = { coinSide: kind, preview: true };
        runtime.goToLayout(END_LAYOUT);
      } else if (kind === "win" || kind === "loss") {
        isGameOver = true;
        const lost = kind === "loss" ? 1 : 0;
        const arrived = shiftPersons.filter(person => !person.isEcho).length - lost;
        endScreenStats = shiftResults({
          ...varManager.instVars, CouriersArrived: arrived, CouriersLost: lost, ZonesLost: 0,
        }, true);
        endScreenStats.preview = true;
        runtime.goToLayout(END_LAYOUT);
      } else {
        openEndScreen();
      }
    }

    function toggleDebugPanel() {
      if (!debugPanel) return;
      debugPanel.style.display =
        debugPanel.style.display === "none" ? "flex" : "none";
    }

    function mountDebugPanel() {
      if (debugPanel || typeof document === "undefined" || runtime.isInWorker) return;

      const panel = document.createElement("div");
      Object.assign(panel.style, {
        position: "fixed",
        top: "12px",
        right: "12px",
        zIndex: "2000000",
        display: "none",
        flexDirection: "column",
        gap: "7px",
        width: "min(390px, calc(100vw - 24px))",
        maxHeight: "calc(100vh - 24px)",
        overflowY: "auto",
        boxSizing: "border-box",
        padding: "12px",
        color: "#d8ffe2",
        background: "rgba(5, 12, 9, .97)",
        border: "2px solid #84e6a6",
        borderRadius: "6px",
        font: "13px/1.3 monospace",
      });

      const title = document.createElement("div");
      title.textContent = "DEBUG · C + D + '-' — скрыть";
      title.style.fontWeight = "bold";
      panel.appendChild(title);

      function addButton(label, action) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        Object.assign(button.style, {
          padding: "6px 8px",
          color: "#e6f2e6",
          background: "#273a32",
          border: "1px solid #82988a",
          borderRadius: "3px",
          cursor: "pointer",
          font: "inherit",
          textAlign: "left",
        });
        button.addEventListener("click", action);
        panel.appendChild(button);
        return button;
      }

      addButton("Вся информация о текущем собеседнике", () => {
        debugInfo.textContent = JSON.stringify({
          callNumber,
          radioPhase,
          decisionPending,
          isEcho: currentPerson?.isEcho === true,
          speaker: currentSpeaker,
          person: currentPerson,
        }, null, 2);
        debugInfo.style.display = "block";
      });

      const energyRow = document.createElement("div");
      Object.assign(energyRow.style, { display: "flex", gap: "6px" });
      const energyInput = document.createElement("input");
      energyInput.type = "number";
      energyInput.min = "0";
      energyInput.max = String(MAX_ENERGY);
      energyInput.step = "1";
      energyInput.value = String(varManager.instVars.Energy);
      Object.assign(energyInput.style, { width: "70px", font: "inherit" });
      const energyApply = document.createElement("button");
      energyApply.type = "button";
      energyApply.textContent = "Установить энергию";
      energyApply.addEventListener("click", () => {
        const value = Number(energyInput.value);
        if (!Number.isFinite(value)) return;
        varManager.instVars.Energy = Math.max(0, Math.min(MAX_ENERGY, value));
        isGameOver = false;
        debugRefreshUI();
      });
      energyRow.append(energyInput, energyApply);
      panel.appendChild(energyRow);

      addButton("Выдать кофе", () => {
        coffeeInStock = true;
        debugRefreshUI();
      });
      addButton("+1 консервы", () => {
        cansInStock += 1;
        debugRefreshUI();
      });
      addButton("+1 свеча", () => {
        candlesInStock += 1;
        debugRefreshUI();
      });
      addButton("+1 кошачий корм", () => {
        varManager.instVars.CatFood += 1;
        debugRefreshUI();
      });
      addButton("+1 модуль анализатора (+2 использования)", () => {
        modulesBought += 1;
        modulesInStock += 1;
        debugRefreshUI();
      });
      addButton("Выдать монету смерти", () => {
        coinOwned = true;
        coinPurchased = true;
        debugRefreshUI();
      });
      addButton("Следующий звонок (без настройки частоты)", debugSkipCall);
      addButton("Итоги смены: успех", () => debugPlayEnding("win"));
      addButton("Итоги смены: провал", () => debugPlayEnding("loss"));
      addButton("Кат-сцена: плохая концовка", () => debugPlayEnding("death"));
      addButton("Монета смерти: череп", () => debugPlayEnding("skull"));
      addButton("Монета смерти: глаз", () => debugPlayEnding("eye"));
      addButton("Скрыть информацию / очистить панель", () => {
        debugInfo.textContent = "";
        debugInfo.style.display = "none";
      });

      debugInfo = document.createElement("pre");
      Object.assign(debugInfo.style, {
        display: "none",
        margin: "4px 0 0",
        padding: "8px",
        maxHeight: "45vh",
        overflow: "auto",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        color: "#b9c9bb",
        background: "#101719",
      });
      panel.appendChild(debugInfo);

      document.body.appendChild(panel);
      debugPanel = panel;
    }

    function onDebugKeyDown(event) {
      const code = event.key === "-" ? "Minus" : event.code;
      debugPressedKeys.add(code);
      const comboPressed = debugPressedKeys.has("KeyC") &&
        debugPressedKeys.has("KeyD") &&
        (debugPressedKeys.has("Minus") || debugPressedKeys.has("NumpadSubtract"));
      if (comboPressed && !event.repeat) {
        event.preventDefault();
        toggleDebugPanel();
      }
    }

    function onDebugKeyUp(event) {
      debugPressedKeys.delete(event.key === "-" ? "Minus" : event.code);
    }

    function resetDebugKeys() {
      debugPressedKeys.clear();
    }

    if (typeof document !== "undefined" && !runtime.isInWorker) {
      mountDebugPanel();
      document.addEventListener("keydown", onDebugKeyDown);
      document.addEventListener("keyup", onDebugKeyUp);
      window.addEventListener("blur", resetDebugKeys);
    }

    // ------------------------------------------------------------------------
    // Внешний API для событий Construct 3 и освобождение ресурсов layout'а
    // ------------------------------------------------------------------------
    globalThis.sideEcho = {
      config: config,
      addCredits: (amt) => {
        varManager.instVars.Credits += amt;
        updateCreditsUI();
      },
      spendCredits: (amt) => {
        varManager.instVars.Credits -= amt;
        updateCreditsUI();
      },
      openShop,
      closeShop,
      openHint,
      closeHint,
      openEndScreen,
      addStat: (name, amt = 1) => {
        if (name in varManager.instVars) varManager.instVars[name] += amt;
      },
      onNewCall: startNextCall,
      getCallNumber: () => callNumber,
      questions: {
        list: questions,
        asked: questionsAsked,
        reset: resetQuestions,
      },
      onQuestionAsked: null,
      onDecision: null,
    };

    // Удаляем DOM и отписываемся от событий, чтобы не оставлять следов при смене layout'а.
    cleanup = () => {
      radioHold = null;
      if (typeof window !== "undefined") {
        window.removeEventListener("pointerup", stopRadioHold, true);
        window.removeEventListener("pointercancel", stopRadioHold, true);
        window.removeEventListener("blur", stopRadioHold);
        window.removeEventListener("pointermove", radioHoldMove, true);
        document.removeEventListener("visibilitychange", radioHoldVisibility);
      }
      mapModal?.remove();
      if (typeof document !== "undefined") document.removeEventListener("keydown",mapEscape);
      unmountHintScroller();
      desk?.remove(); desk=null;
      unmountShopList();
      debugPanel?.remove();
      debugPanel = null;
      debugInfo = null;
      if (typeof document !== "undefined") {
        document.removeEventListener("keydown", onDebugKeyDown);
        document.removeEventListener("keyup", onDebugKeyUp);
        window.removeEventListener("blur", resetDebugKeys);
      }
      for (const [name, cb] of runtimeListeners)
        runtime.removeEventListener(name, cb);
      clearTimeout(creditsFlashTimer);
      clearTimeout(messageTimer);
      clearTimeout(nextCallTimer);
      clearTimeout(handshakeTimer);
      if (globalThis.sideEcho?.onNewCall) delete globalThis.sideEcho;
    };

    if (revealGame) {
      const reveal = revealGame;
      revealGame = null;
      await desk.ready;
      void reveal(runtime).then(() => {
        if (runtime.layout.name === GAME_LAYOUT) startAmbient();
      });
    }
  });
});
