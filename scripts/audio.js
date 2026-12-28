// ============================================================================
// SIDE ECHO — аудиосистема
// Отдельные каналы громкости для музыки и звуковых эффектов.
// ============================================================================

import { randomInt, rnd } from "./utils.js";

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

  // Фон запускается в одном экземпляре; pending блокирует повтор во время загрузки.
  // Прибой и короткие всплески белого шума. Один буфер на всё меню.
  let surf = null;
  let shoreBuffer = null;
  function startShore(ctx) {
    if (!ctx.createBuffer || surf) return;
    if (!shoreBuffer) {
      const rate = 22050;
      const buffer = ctx.createBuffer(1, rate*29, rate);
      const samples = buffer.getChannelData(0);
      let wash = 0, bass = 0;
      for (let i=0; i<samples.length; ++i) {
        const t = i/rate;
        const white = 2*Math.random()-1;
        wash += .17*(white-wash);
        bass += .035*(white-bass);
        const swell = .5+.5*Math.sin(2*Math.PI*4*t/29 + .57*Math.sin(2*Math.PI*2*t/29));
        const wave = (.026+.089*swell*swell)*(wash+.72*bass+.09*white);
        const burst = Math.max(0,1-Math.abs(t-6.4)*14,1-Math.abs(t-6.54)*29,
          1-Math.abs(t-19.7)*10,1-Math.abs(t-24.8)*22);
        samples[i] = (wave + .064*burst*white)*Math.min(1,t*3,(29-t)*3);
      }
      shoreBuffer=buffer;
    }
    surf=ctx.createBufferSource();
    surf.buffer=shoreBuffer;
    surf.loop=true;
    surf.connect(effectsBus);
    surf.start();
  }

  function startAmbient(track = "main_ambient1", shore = false) {
    ambientWanted = true;
    if (ambientSource || ambientPending) return;

    ambientPending = true;
    const scene = audioScene;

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
        if (shore) startShore(ctx);
      })
      .catch((error) => console.warn("SIDE ECHO: ambient", error))
      .finally(() => {
        if (scene === audioScene) ambientPending = false;
      });
  }

  function stopAmbient() {
    if (surf) { surf.stop(); surf.disconnect(); surf=null; }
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