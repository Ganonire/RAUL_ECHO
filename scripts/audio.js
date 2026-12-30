// ============================================================================
// SIDE ECHO — аудиосистема
// Отдельные каналы громкости для музыки и звуковых эффектов.
// ============================================================================

import { noop, randomInt, rnd } from "./utils.js";

export function createAudioManager(runtime) {
  const soundNames = [
    "menu_theme", "main_ambient1",
    "writeList1", "writeList2", "writeList3",
    "fax", "fax2", "fax3",
    "openList", "closeList", "device",
    "cantBuy", "itemBuy", "cordsSent",
    "newCall", "cordsNotSent", "energyReFill",
    "button4", "button1", "button2", "button3",
    "turn", "catAngry1", "catAngry2", "catHappy",
  ];

  const audioBuffers = new Map();

  let audioScene = 0;
  let ambientSource = null;
  let logoSound = null;
  let ambientGain = null;
  let ambientWanted = false;
  let ambientPending = false;

  // Общие аудиоканалы. Ползунки меняют именно их громкость.
  let musicBus = null;
  let effectsBus = null;
  let musicVolume = 1;
  let effectsVolume = 1;

  function clampVolume(value) {
    return Math.max(0, Math.min(1, Number(value) || 0));
  }

  function ensureAudioBuses() {
    const audio = runtime.objects.Audio;
    const ctx = audio.audioContext;

    if (!musicBus) {
      musicBus = ctx.createGain();
      musicBus.gain.value = musicVolume;
      musicBus.connect(audio.destinationNode);
    }

    if (!effectsBus) {
      effectsBus = ctx.createGain();
      effectsBus.gain.value = effectsVolume;
      effectsBus.connect(audio.destinationNode);
    }

    return audio;
  }

  function setMusicVolume(value) {
    musicVolume = clampVolume(value);
    if (musicBus) musicBus.gain.value = musicVolume;
  }

  function setEffectsVolume(value) {
    effectsVolume = clampVolume(value);
    if (effectsBus) effectsBus.gain.value = effectsVolume;
  }

  // В Map хранятся Promise'ы загрузки: одновременные вызовы используют одну задачу.
  function getSound(name) {
    if (!audioBuffers.has(name)) {
      const task = Promise.resolve()
        .then(async () => {
          const audio = runtime.objects.Audio;
          const url = runtime.assets.getMediaFileUrl(name + ".webm");
          const bytes = await runtime.assets.fetchArrayBuffer(url);
          return audio.audioContext.decodeAudioData(bytes);
        })
        .catch((error) => {
          audioBuffers.delete(name);
          throw error;
        });

      audioBuffers.set(name, task);
    }

    return audioBuffers.get(name);
  }

  // audioScene отсекает устаревшие async-колбэки после смены layout'а.
  function playSound(name, volume = 0.8, onEnd = null) {
    const scene = audioScene;

    void getSound(name)
      .then((buffer) => {
        if (scene !== audioScene && !name.startsWith("button")) return;

        const audio = ensureAudioBuses();
        if (audio.isSilent) {
          onEnd?.();
          return;
        }

        const ctx = audio.audioContext;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();

        source.buffer = buffer;
        gain.gain.value = volume;

        source.connect(gain);
        gain.connect(effectsBus);

        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          if (scene === audioScene) onEnd?.();
        };

        source.start();
      })
      .catch((error) => {
        console.warn("SIDE ECHO: звук " + name, error);
        if (scene === audioScene) onEnd?.();
      });
  }

  const playClick = () => playSound("button" + (1 + randomInt(4)), 0.65);
  const playWriteList = () => playSound("writeList" + (1 + randomInt(3)));
  const playFax = () => playSound(rnd(["fax", "fax2", "fax3"]));

  // Общий монофонический шум. Для логотипа смягчаем верхние частоты,
  // для радиоприёмника оставляем более узкую полосу.
  let noiseBuffer = null;
  function createStatic(ctx, type, frequency) {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = type === "lowpass" ? -3 : 0.8;
    const level = ctx.createGain();
    source.connect(filter).connect(level);
    return { source, level };
  }

  function playLogoSweep(duration) {
    const audio = ensureAudioBuses();
    const ctx = audio.audioContext;
    if (audio.isSilent || ctx.state !== "running" || duration < 0.1) return;
    const { source, level } = createStatic(ctx, "lowpass", 7600);
    const pan = ctx.createStereoPanner();
    level.connect(pan).connect(effectsBus);
    const sweepGain = 0.057; // Близко к громкости menu_theme при равных положениях ползунков.
    const start = ctx.currentTime;
    const end = start + duration;
    pan.pan.setValueAtTime(-0.95, start);
    pan.pan.linearRampToValueAtTime(0.95, end);
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(sweepGain, start + duration * 0.09);
    level.gain.setValueAtTime(sweepGain, start + duration * 0.84);
    level.gain.linearRampToValueAtTime(0, end);
    logoSound = source;
    source.onended = () => {
      if (logoSound === source) logoSound = null;
      pan.disconnect();
    };
    source.start(start);
    source.stop(end);
  }

  // Заставка переживает смену layout, поэтому останавливает свой шум сама.
  function startRadioHiss(fadeSeconds) {
    const audio = ensureAudioBuses();
    if (audio.isSilent) return noop;
    const ctx = audio.audioContext;
    const { source, level } = createStatic(ctx, "bandpass", 2300);
    source.loop = true;
    level.connect(effectsBus);
    const start = ctx.currentTime;
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(0.052, start + fadeSeconds);
    source.onended = () => level.disconnect();
    source.start(start);
    return () => {
      const now = ctx.currentTime;
      level.gain.setValueAtTime(0.052, now);
      level.gain.linearRampToValueAtTime(0, now + fadeSeconds);
      source.stop(now + fadeSeconds);
    };
  }

  // Прибой из старого меню без отдельных всплесков глича. Четыре волны за цикл.
  let shoreBuffer = null;
  let surf = null;
  function startShore(ctx) {
    if (surf) return;
    if (!shoreBuffer) {
      const rate = 22050;
      const duration = 29;
      shoreBuffer = ctx.createBuffer(1, rate * duration, rate);
      const samples = shoreBuffer.getChannelData(0);
      let wash = 0, bass = 0;
      for (let i = 0; i < samples.length; i++) {
        const t = i / rate;
        const white = 2 * Math.random() - 1;
        wash += 0.17 * (white - wash);
        bass += 0.035 * (white - bass);
        const phase = 2 * Math.PI * t / duration;
        const swell = 0.5 + 0.5 * Math.sin(4 * phase + 0.57 * Math.sin(2 * phase));
        const wave = (0.026 + 0.089 * swell * swell) * (wash + 0.72 * bass + 0.09 * white);
        samples[i] = 0.85 * wave * Math.min(1, t * 3, (duration - t) * 3);
      }
    }
    surf = ctx.createBufferSource();
    surf.buffer = shoreBuffer;
    surf.loop = true;
    surf.connect(effectsBus);
    surf.start();
  }

  // 23 минуты шума читаются как поток. Буфер всего файла не создаём.
  let stopNoise = noopNoise;
  function noopNoise() {}
  function startNoise() {
    stopNoise();
    const ctx = ensureAudioBuses().audioContext;
    const player = document.createElement("audio");
    player.loop = true;
    player.preload = "auto";
    const node = ctx.createMediaElementSource(player);
    const level = ctx.createGain();
    level.gain.value = 0.095;
    node.connect(level);
    level.connect(effectsBus);
    let disposed = false;
    const events = ["pointerdown","keydown"];
    const detach = () => events.forEach(name => window.removeEventListener(name, resume, true));
    function resume() {
      if (disposed || !player.src) return;
      player.play().then(detach).catch(err => {
        if (!disposed && err.name !== "NotAllowedError")
          console.warn("SIDE ECHO: шум меню", err);
      });
    }
    events.forEach(name => window.addEventListener(name, resume, true));
    stopNoise = () => {
      disposed = true;
      detach();
      player.pause();
      player.removeAttribute("src");
      player.load();
      node.disconnect();
      level.disconnect();
      stopNoise = noopNoise;
    };
    Promise.resolve(runtime.assets.getMediaFileUrl("noise.webm")).then(url => {
      if (disposed) return;
      player.src = url;
      resume();
    }).catch(err => console.warn("SIDE ECHO: шум меню", err));
  }

  function startAmbient(track = "main_ambient1", withMenuEffects = false) {
    ambientWanted = true;
    if (ambientSource || ambientPending) return;

    ambientPending = true;
    const scene = audioScene;
    if (withMenuEffects) {
      try { startNoise(); } catch (error) { console.warn("SIDE ECHO: шум меню", error); }
    }

    void getSound(track)
      .then((buffer) => {
        if (!ambientWanted || scene !== audioScene) return;

        const audio = ensureAudioBuses();
        const ctx = audio.audioContext;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();

        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0.32;

        source.connect(gain);
        gain.connect(musicBus);

        source.start();
        ambientSource = source;
        ambientGain = gain;
        if (withMenuEffects) startShore(ctx);
      })
      .catch((error) => console.warn("SIDE ECHO: ambient", error))
      .finally(() => {
        if (scene === audioScene) ambientPending = false;
      });
  }

  function stopAmbient() {
    stopNoise();
    if (surf) {
      surf.stop();
      surf.disconnect();
      surf = null;
    }
    if (logoSound) { logoSound.stop(); logoSound = null; }
    ambientWanted = false;
    ambientPending = false;
    audioScene++;

    if (ambientSource) {
      try {
        ambientSource.stop();
      } catch (_) {}
      ambientSource.disconnect();
    }

    ambientGain?.disconnect();
    ambientSource = null;
    ambientGain = null;
  }

  // Предзагрузка не блокирует старт игры; ошибки звука не ломают механику.
  function preloadSounds() {
    for (const name of soundNames) {
      void getSound(name).catch((error) =>
        console.warn("SIDE ECHO: preload", name, error),
      );
    }
  }

  return {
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
    getMusicVolume: () => musicVolume,
    getEffectsVolume: () => effectsVolume,
  };
}
