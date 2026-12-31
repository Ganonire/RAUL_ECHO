// ============================================================================
// SIDE ECHO — генерация смены из JSON в корне Project files
// Факты, заявления абонента и показания приборов создаются один раз за смену.
// ============================================================================

import { randomInt, rnd } from "./utils.js";

const DATA_PATHS = Object.freeze({
  generation: "generation.json",
  echoSettings: "echo_settings.json",
  dialogueSettings: "dialogue_settings.json",
  names: "names.json",
  cargo: "cargo.json",
  locations: "locations.json",
  weather: "weather_conditions.json",
  soundEvents: "sound_events.json",
  locationProfiles: "location_profiles.json",
  routeProfiles: "route_profiles.json",
  weatherSoundProfiles: "weather_sound_profiles.json",
  greetings: "greetings.json",
  cargoDialogues: "cargo_dialogues.json",
  weatherDialogues: "weather_dialogues.json",
  routeDialogues: "route_dialogues.json",
  soundDialogues: "sound_dialogues.json",
  echoDialogues: "echo_dialogues.json",
  reactions: "reactions.json",
  voiceAnalysis: "voice_analysis.json",
  courierPersonalities: "courier_personalities.json",
  echoProgression: "echo_progression.json",
});

let generatorDataPromise = null;

async function readProjectJson(runtime, path) {
  let url;
  try {
    url = await runtime.assets.getProjectFileUrl(path);
    const response = await fetch(url);
    if (response.ok === false) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    throw new Error(`SIDE ECHO: не удалось загрузить ${path}: ${error?.message || error}`);
  }
}

function requireArray(value, label) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`SIDE ECHO: ${label} должен быть непустым массивом`);
  }
  return value;
}

function indexById(items, label) {
  const result = new Map();
  for (const item of requireArray(items, label)) {
    if (!item?.id || result.has(item.id)) {
      throw new Error(`SIDE ECHO: пустой или повторяющийся ID в ${label}: ${item?.id}`);
    }
    result.set(item.id, item);
  }
  return result;
}

function prepareData(files) {
  const names = requireArray(files.names.callsigns, "names.callsigns");
  const cargo = requireArray(files.cargo.cargo, "cargo.cargo");
  const locations = requireArray(files.locations.locations, "locations.locations");
  const weather = requireArray(files.weather.weather_conditions, "weather.weather_conditions");
  const sounds = requireArray(files.soundEvents.sound_events, "soundEvents.sound_events");
  const routes = requireArray(files.routeProfiles.routes, "routeProfiles.routes");
  const locationProfiles = requireArray(files.locationProfiles.profiles, "locationProfiles.profiles");

  const index = {
    names: indexById(names, "names.callsigns"),
    cargo: indexById(cargo, "cargo.cargo"),
    locations: indexById(locations, "locations.locations"),
    weather: indexById(weather, "weather.weather_conditions"),
    sounds: indexById(sounds, "soundEvents.sound_events"),
    voices: indexById(files.voiceAnalysis.templates, "voiceAnalysis.templates"),
    locationProfiles: new Map(locationProfiles.map((profile) => [profile.location_id, profile])),
  };

  const routePairs = new Set();
  for (const route of routes) {
    if (!index.locations.has(route.start) || !index.locations.has(route.end)) {
      throw new Error(`SIDE ECHO: маршрут ${route.id} ссылается на неизвестную локацию`);
    }
    if (route.start === route.end) {
      throw new Error(`SIDE ECHO: маршрут ${route.id} имеет одинаковые начальную и конечную точки`);
    }
    const pair = `${route.start}->${route.end}`;
    if (routePairs.has(pair)) {
      throw new Error(`SIDE ECHO: повторяется маршрут ${pair}`);
    }
    routePairs.add(pair);
  }
  const expectedRouteCount = locations.length * (locations.length - 1);
  if (routes.length !== expectedRouteCount) {
    throw new Error(`SIDE ECHO: ожидалось ${expectedRouteCount} направленных маршрутов, найдено ${routes.length}`);
  }
  for (const start of locations) {
    for (const end of locations) {
      if (start.id !== end.id && !routePairs.has(`${start.id}->${end.id}`)) {
        throw new Error(`SIDE ECHO: отсутствует маршрут ${start.id}->${end.id}`);
      }
    }
  }
  for (const profile of locationProfiles) {
    if (!index.locations.has(profile.location_id)) {
      throw new Error(`SIDE ECHO: профиль ссылается на неизвестную локацию ${profile.location_id}`);
    }
    for (const role of ["main_sounds", "ambient_sounds", "rare_sounds", "forbidden_sounds"]) {
      for (const id of profile[role] || []) {
        if (!index.sounds.has(id)) {
          throw new Error(`SIDE ECHO: профиль ${profile.location_id} ссылается на неизвестный звук ${id}`);
        }
      }
    }
  }

  for (const location of locations) {
    if (!index.locationProfiles.has(location.id)) {
      throw new Error(`SIDE ECHO: для локации ${location.id} отсутствует звуковой профиль`);
    }
  }

  const personalities = requireArray(files.courierPersonalities.profiles, "courierPersonalities.profiles");
  const echoStages = requireArray(files.echoProgression.stages, "echoProgression.stages");
  const personalityIndex = indexById(personalities, "courierPersonalities.profiles");
  for (const stage of echoStages) {
    if (!Array.isArray(stage.signals) || stage.signals.length === 0) {
      throw new Error("SIDE ECHO: у стадии Эха отсутствует список signals");
    }
  }
  for (const profile of personalities) {
    for (const category of ["greetings", "weather", "cargo", "route", "sound"]) {
      if (profile[category] !== undefined && !Array.isArray(profile[category])) {
        throw new Error(`SIDE ECHO: ${profile.id}.${category} должен быть массивом`);
      }
    }
  }

  return { ...files, index, personalityIndex };
}

export function loadGeneratorData(runtime) {
  if (!generatorDataPromise) {
    generatorDataPromise = Promise.all(
      Object.entries(DATA_PATHS).map(async ([key, path]) => [key, await readProjectJson(runtime, path)]),
    ).then((entries) => prepareData(Object.fromEntries(entries)));
  }
  return generatorDataPromise;
}

function randomRange(minimum, maximum) {
  return minimum + randomInt(maximum - minimum + 1);
}

function sampleUnique(items, count) {
  const pool = items.slice();
  const result = [];
  while (result.length < count && pool.length > 0) {
    result.push(pool.splice(randomInt(pool.length), 1)[0]);
  }
  return result;
}

function weightedSampleUnique(items, count, getWeight) {
  const pool = items.slice();
  const result = [];
  while (result.length < count && pool.length > 0) {
    const weights = pool.map((item) => Math.max(0, getWeight(item)));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let index;
    if (total <= 0) {
      index = randomInt(pool.length);
    } else {
      let roll = Math.random() * total;
      index = pool.length - 1;
      for (let i = 0; i < pool.length; i++) {
        roll -= weights[i];
        if (roll < 0) {
          index = i;
          break;
        }
      }
    }
    result.push(pool.splice(index, 1)[0]);
  }
  return result;
}

function fromId(map, id, label) {
  const value = map.get(id);
  if (!value) throw new Error(`SIDE ECHO: неизвестный ${label}: ${id}`);
  return value;
}

function soundCandidates(locationId, data) {
  const profile = fromId(data.index.locationProfiles, locationId, "профиль локации");
  const forbidden = new Set(profile.forbidden_sounds || []);
  const candidates = new Map();
  for (const role of ["main_sounds", "ambient_sounds", "rare_sounds"]) {
    for (const id of profile[role] || []) {
      if (forbidden.has(id) || candidates.has(id)) continue;
      candidates.set(id, {
        sound: fromId(data.index.sounds, id, "звук"),
        role,
      });
    }
  }
  return [...candidates.values()];
}

function weatherCategoryModifier(sound, weather) {
  let key = null;
  if (sound.category === "wind" || sound.analyzer_group === "wind") key = "wind";
  else if (sound.category === "weather" || sound.analyzer_group === "precipitation") key = "rain";
  else if (sound.analyzer_group === "background") key = "ambient";
  return key ? weather.sound_modifiers?.[key] ?? 1 : 1;
}

function generateSoundSet(locationId, weatherId, minimum, maximum, data) {
  const weather = fromId(data.index.weather, weatherId, "погода");
  const selection = data.weatherSoundProfiles.selection || {};
  const roleWeights = selection.role_weights || {
    main_sounds: 1,
    ambient_sounds: 0.65,
    rare_sounds: 0.2,
  };
  const candidates = soundCandidates(locationId, data);
  const count = Math.min(randomRange(minimum, maximum), candidates.length);
  return weightedSampleUnique(candidates, count, ({ sound, role }) => {
    const roleWeight = roleWeights[role] ?? 1;
    const audibility = sound.audibility ?? 1;
    const weatherEffect = data.weatherSoundProfiles.weather_effects?.[weatherId]?.[sound.id] ?? 1;
    return roleWeight * audibility * weatherEffect * weatherCategoryModifier(sound, weather);
  }).map(({ sound }) => sound.id);
}

function pickTemplate(templates, previousIds, key) {
  requireArray(templates, `шаблоны ${key}`);
  const previous = previousIds.get(key);
  const pool = templates.length > 1 ? templates.filter((template) => template.id !== previous) : templates;
  const selected = rnd(pool);
  previousIds.set(key, selected.id);
  return selected;
}

function renderTemplate(template, values) {
  return template.text.replace(/\{([a-z_]+)\}/g, (_, key) => values[key] ?? `{${key}}`);
}

function soundNames(ids, data) {
  return ids.map((id) => fromId(data.index.sounds, id, "звук").name);
}

function makeBaseRecord(callsign, frequencyMhz, data) {
  const cargo = rnd(data.cargo.cargo);
  // Берём готовую направленную пару из route_profiles.json, чтобы
  // генерация использовала маршруты, описанные для реальной карты региона.
  const routeProfile = rnd(data.routeProfiles.routes);
  const route = {
    id: routeProfile.id,
    start: routeProfile.start,
    end: routeProfile.end,
  };
  if (route.start === route.end) {
    throw new Error(`SIDE ECHO: недопустимый маршрут ${route.id}: точки совпадают`);
  }
  const routePoints = {};

  for (const role of ["start", "end"]) {
    const locationId = route[role];
    const weatherId = rnd(data.weather.weather_conditions).id;
    routePoints[role] = {
      locationId,
      weatherId,
      expectedSoundIds: generateSoundSet(
        locationId,
        weatherId,
        data.weatherSoundProfiles.selection.minimum_expected_sounds_per_point,
        data.weatherSoundProfiles.selection.maximum_expected_sounds_per_point,
        data,
      ),
    };
  }

  const startLocation = fromId(data.index.locations, route.start, "локация");
  const endLocation = fromId(data.index.locations, route.end, "локация");
  const arrivalWeather = fromId(data.index.weather, routePoints.end.weatherId, "погода");
  const facts = {
    callsignId: callsign.id,
    callsign: callsign.text,
    frequencyMhz,
    cargoId: cargo.id,
    routeId: route.id,
    startLocationId: route.start,
    endLocationId: route.end,
    routePoints,
  };

  return {
    facts,
    fax: {
      callsign: callsign.text,
      frequencyMhz,
      cargo: cargo.forms.nominative,
      route: { start: startLocation.name, end: endLocation.name },
      arrivalWeather: arrivalWeather.name,
      expectedSounds: soundNames(routePoints.end.expectedSoundIds, data),
    },
  };
}

function applyEchoError(field, claims, data) {
  const before = JSON.stringify(claims);
  if (field === "frequency_mhz") {
    const range = data.generation.radio.frequency_range_mhz;
    const minimum = Math.round(range.minimum * 10);
    const maximum = Math.round(range.maximum * 10);
    const current = Math.round(claims.frequencyMhz * 10);
    let value = current;
    while (value === current) value = randomRange(minimum, maximum);
    claims.frequencyMhz = value / 10;
  } else if (field === "callsign_id") {
    const alternatives = data.names.callsigns.filter((item) => item.id !== claims.callsignId);
    claims.callsignId = rnd(alternatives).id;
  } else if (field === "voice_analysis") {
    const alternatives = data.voiceAnalysis.templates.filter((item) => item.id !== claims.voiceAnalysisId);
    if (alternatives.length) claims.voiceAnalysisId = rnd(alternatives).id;
  } else if (field === "cargo_id") {
    claims.cargoId = rnd(data.cargo.cargo.filter((item) => item.id !== claims.cargoId)).id;
  } else if (field === "start_location_id" || field === "end_location_id") {
    const isStart = field === "start_location_id";
    const key = isStart ? "startLocationId" : "endLocationId";
    const otherKey = isStart ? "endLocationId" : "startLocationId";
    claims[key] = rnd(data.locations.locations.filter((item) =>
      item.id !== claims[key] && item.id !== claims[otherKey]
    )).id;
  } else if (field === "arrival_weather_claim_id") {
    claims.arrivalWeatherId = rnd(
      data.weather.weather_conditions.filter((item) => item.id !== claims.arrivalWeatherId),
    ).id;
  } else if (field === "sound_claims") {
    const ids = data.soundEvents.sound_events.map((sound) => sound.id);
    const altered = sampleUnique(ids, Math.min(Math.max(2, claims.soundIds.length), ids.length));
    if (altered.length === claims.soundIds.length && altered.every(id => claims.soundIds.includes(id))) return false;
    claims.soundIds = altered;
  }
  return JSON.stringify(claims) !== before;
}

// Уникальность проверяется по готовому тексту после подстановки фактов,
// а не только по ID шаблона: разные шаблоны могут дать одинаковую реплику.
function pickUniquePhrase(templates, values, usedPhrases, uniquenessKey, previousIds, previousKey, personalityId) {
  requireArray(templates, `шаблоны ${uniquenessKey}`);
  const used = usedPhrases.get(uniquenessKey) || new Set();
  const available = templates.filter((template) =>
    !used.has(renderTemplate(template, values))
  );

  let selected;
  if (available.length > 0) {
    const previous = previousIds.get(previousKey);
    const withoutPrevious = available.length > 1
      ? available.filter((template) => template.id !== previous)
      : available;
    selected = rnd(withoutPrevious.length ? withoutPrevious : available);
  } else {
    // Резервный вариант для исчерпанного набора шаблонов.
    // Добавка сохраняет речевой типаж и не позволяет повторить готовую фразу.
    selected = rnd(templates);
  }

  let rendered = renderTemplate(selected, values);
  if (used.has(rendered)) {
    const variations = {
      hurried: [" Не задерживаюсь.", " Дальше нужно двигаться."],
      protocol: [" Доклад окончен.", " Информация зафиксирована."],
      irritable: [" Надеюсь, этого достаточно.", " Больше добавить нечего."],
      joker: [" На этом моя радиопьеса окончена.", " Хоть что-то сегодня прошло без сюрпризов."],
      exhausted: [" Дайте секунду перевести дух.", " Простите, мысли сегодня путаются."],
    };
    const options = variations[personalityId] || [" Это всё, что могу добавить."];
    let suffixIndex = 0;
    while (used.has(rendered) && suffixIndex < options.length) {
      rendered = `${renderTemplate(selected, values)}${options[suffixIndex++]}`;
    }
    // Последняя страховка: уникальный нейтральный номер внутри текущей смены.
    let number = used.size + 1;
    while (used.has(rendered)) {
      rendered = `${renderTemplate(selected, values)} Ещё раз уточняю: ${number++}.`;
    }
  }

  used.add(rendered);
  usedPhrases.set(uniquenessKey, used);
  previousIds.set(previousKey, selected.id);
  return rendered;
}

function assignPersonality(callsign, data, personalityByCallsign) {
  const key = callsign.id;
  if (personalityByCallsign.has(key)) return personalityByCallsign.get(key);
  const profiles = data.courierPersonalities.profiles;
  const matching = profiles.filter((profile) =>
    (profile.callsigns || []).some((name) =>
      name.toLocaleLowerCase("ru") === callsign.text.toLocaleLowerCase("ru") ||
      name === callsign.id
    )
  );
  const candidates = (matching.length > 0 ? matching : profiles).slice().sort((a, b) => a.id.localeCompare(b.id));
  // Deterministic assignment: the same callsign keeps its speech style between shifts.
  let hash = 0;
  for (const character of key) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  const selected = candidates[hash % candidates.length];
  personalityByCallsign.set(key, selected.id);
  return selected.id;
}

function getEchoStage(signalNumber, data) {
  return data.echoProgression.stages.find((stage) => stage.signals.includes(signalNumber)) ||
    data.echoProgression.stages[data.echoProgression.stages.length - 1];
}

function pickEchoStoryLine(person, data, previousIds, signalNumber, usedGreetings, values) {
  const stage = getEchoStage(signalNumber, data);
  const flags = new Set(person.echoKnowledgeFlags || []);
  const templates = data.echoDialogues.templates.filter((template) => {
    const minimum = template.stage_min ?? 1;
    const maximum = template.stage_max ?? 10;
    const required = template.requires || [];
    return signalNumber >= minimum && signalNumber <= maximum && required.every((flag) => flags.has(flag));
  });
  if (templates.length === 0) {
    // Safe fallback: neutral lines that do not require unavailable knowledge.
    const fallback = data.echoDialogues.templates.filter((template) =>
      (template.requires || []).length === 0 && (template.stage_min ?? 1) <= signalNumber &&
      (template.stage_max ?? 10) >= signalNumber
    );
    return pickTemplate(fallback.length ? fallback : data.echoDialogues.templates, previousIds, "echoStory");
  }
  // The progression stage is authoritative; template ranges only refine which lines are eligible.
  const stageNumbers = stage.signals || [signalNumber];
  const stageFiltered = templates.filter((template) =>
    stageNumbers.some((number) => number >= (template.stage_min ?? 1) && number <= (template.stage_max ?? 10))
  );
  const eligible = stageFiltered.length ? stageFiltered : templates;
  const fresh = usedGreetings?.size
    ? eligible.filter(line => !usedGreetings.has(renderTemplate(line, values)))
    : eligible;
  return pickTemplate(fresh.length ? fresh : eligible, previousIds, "echoStory");
}


// Обновляет реплику Эха с учётом информации, которую оно могло услышать по радио.
// Память передаётся из main.js и сохраняется вместе с текущей сменой.
export function applyEchoMemory(person, echoMemory, data, previousPersons = []) {
  if (!person?.isEcho || !person.dialogue || !echoMemory) return person;

  const heardPhrases = Array.isArray(echoMemory.heardPhrases) ? echoMemory.heardPhrases : [];
  const knownVoices = Array.isArray(echoMemory.knownVoices) ? echoMemory.knownVoices : [];
  const knownRoutes = Array.isArray(echoMemory.knownRoutes) ? echoMemory.knownRoutes : [];
  const receivedCoordinates = Array.isArray(echoMemory.receivedCoordinates) ? echoMemory.receivedCoordinates : [];
  const flags = [];
  if (heardPhrases.length) flags.push("echo_heard_phrase");
  if (knownVoices.length) flags.push("echo_accessed_courier_voice");
  if (knownRoutes.length) flags.push("echo_accessed_route");
  if (receivedCoordinates.length) flags.push("echo_received_coordinates");

  person.echoKnowledgeFlags = flags;
  const lastPhrase = heardPhrases.length ? heardPhrases[heardPhrases.length - 1].text : "";
  person.echoMemorySnapshot = {
    heardPhraseCount: heardPhrases.length,
    knownVoiceCount: knownVoices.length,
    knownRouteCount: knownRoutes.length,
    receivedCoordinateCount: receivedCoordinates.length,
    lastHeardPhrase: lastPhrase,
  };

  const values = {
    callsign: person.echo_value?.name || person.facts?.callsign || person.name || "абонент",
    remembered_phrase: lastPhrase || "твои слова",
  };
  const usedGreetings = new Set(previousPersons.map(p => p.dialogue?.greetings));
  const storyLine = pickEchoStoryLine(person, data, new Map(), person.signalNumber || 1, usedGreetings, values);
  person.dialogue.greetings = renderTemplate(storyLine, values);
  return person;
}

function buildDialogue(person, data, previousIds, signalNumber, usedPhrases) {
  const { claims } = person;
  const cargo = fromId(data.index.cargo, claims.cargoId, "груз");
  const start = fromId(data.index.locations, claims.startLocationId, "локация");
  const end = fromId(data.index.locations, claims.endLocationId, "локация");
  const weather = fromId(data.index.weather, claims.arrivalWeatherId, "погода");
  const values = {
    callsign: fromId(data.index.names, claims.callsignId, "позывной").text,
    cargo_nominative: cargo.forms.nominative,
    cargo_accusative: cargo.forms.accusative,
    arrival_weather: weather.name,
    start_location: start.name,
    end_location: end.name,
    start_location_genitive: start.forms.genitive,
    start_location_prepositional: start.forms.prepositional,
    start_location_accusative: start.forms.accusative || start.forms.nominative,
    end_location_dative: end.forms.dative,
    end_location_genitive: end.forms.genitive,
    sound_list: soundNames(claims.soundIds, data).join(", "),
  };
  const personality = data.personalityIndex.get(person.personalityId);

  function phrase(category, baseTemplates) {
    const profileLines = personality?.[category];
    const templates = Array.isArray(profileLines) && profileLines.length > 0
      ? profileLines.map((text, index) => ({
          id: `${personality.id}_${category}_${index}`,
          text,
        }))
      : baseTemplates;
    const uniquenessKey = `${personality?.id || "default"}:${category}`;
    return pickUniquePhrase(
      templates, values, usedPhrases, uniquenessKey,
      previousIds, `personality_${personality?.id || "default"}_${category}`,
      personality?.id,
    );
  }

  const dialogue = {
    greetings: person.isEcho ? "" : phrase("greetings", data.greetings.templates),
    cargo: phrase("cargo", data.cargoDialogues.templates),
    weather: phrase("weather", data.weatherDialogues.templates),
    route: phrase("route", data.routeDialogues.templates),
    sound: phrase("sound", data.soundDialogues.templates),
  };

  if (person.isEcho) {
    const storyLine = pickEchoStoryLine(person, data, previousIds, signalNumber);
    dialogue.greetings = pickUniquePhrase(
      [storyLine], values, usedPhrases, `${personality?.id || "default"}:greetings`,
      previousIds, `personality_${personality?.id || "default"}_greetings`,
      personality?.id,
    );
  }
  return dialogue;
}

function buildReactions(isEcho, data, previousIds, personalityId, usedPhrases) {
  function uniqueReaction(templates, key) {
    return pickUniquePhrase(
      templates, {}, usedPhrases, `${personalityId || "default"}:reaction:${key}`,
      previousIds, `${personalityId || "default"}:${key}`, personalityId,
    );
  }

  function reaction(trigger, key) {
    const group = data.reactions.reactions.find((item) => item.trigger === trigger);
    if (!group) throw new Error(`SIDE ECHO: не найдена реакция ${trigger}`);
    return uniqueReaction(group.templates.map((text, index) => ({
      id: `${group.id || key}_${index}`,
      text,
    })), key);
  }

  if (isEcho) {
    const groups = data.echoDialogues.reactions || [];
    function echoReaction(trigger, key, fallback) {
      const group = groups.find((item) => item.trigger === trigger);
      if (!group || !Array.isArray(group.templates) || group.templates.length === 0) {
        return uniqueReaction([{ id: `${key}_fallback`, text: fallback }], key);
      }
      return uniqueReaction(group.templates.map((text, index) => ({
        id: `${group.id || key}_${index}`,
        text,
      })), key);
    }
    return {
      transfer: echoReaction("player_gives_coordinates", "echoTransfer", "Координаты приняты."),
      decline: echoReaction("player_refuses_coordinates", "echoDecline", "Отказ принят."),
      end: echoReaction("player_ends_call", "echoEnd", "Связь окончена."),
    };
  }

  return {
    transfer: reaction("player_gives_coordinates", "reactionTransfer"),
    decline: reaction("player_refuses_coordinates", "reactionDecline"),
    end: reaction("player_ends_call", "reactionEnd"),
  };
}

function finalizePerson(base, isEcho, data, previousIds, signalNumber, personalityByCallsign, usedPhrases) {
  const { facts, fax } = base;
  const claims = {
    frequencyMhz: facts.frequencyMhz,
    cargoId: facts.cargoId,
    startLocationId: facts.startLocationId,
    endLocationId: facts.endLocationId,
    arrivalWeatherId: facts.routePoints.end.weatherId,
    soundIds: facts.routePoints.end.expectedSoundIds.slice(),
    callsignId: facts.callsignId,
  };
  facts.voiceAnalysisId = rnd(data.voiceAnalysis.templates).id;
  claims.voiceAnalysisId = facts.voiceAnalysisId;
  const person = { facts, fax, claims, isEcho, mistakes: [], generationVersion: 4, signalNumber };
  person.personalityId = assignPersonality(data.index.names.get(facts.callsignId), data, personalityByCallsign);
  person.echoKnowledgeFlags = [];

  if (isEcho) {
    const rules = data.echoSettings;
    const fields = rules.checkable_parameters;
    const minimum = rules.error_rules.minimum_incorrect_parameters_per_echo_call;
    const target = Math.min(fields.length, minimum + randomInt(2));
    for (const field of sampleUnique(fields, fields.length)) {
      if (person.mistakes.length >= target) break;
      if (applyEchoError(field, claims, data)) person.mistakes.push(field);
    }
    if (person.mistakes.length < minimum) {
      throw new Error("SIDE ECHO: не удалось применить минимальное количество ошибок Эхо");
    }
  }

  person.dialogue = buildDialogue(person, data, previousIds, signalNumber, usedPhrases);
  person.reactions = buildReactions(
    isEcho, data, previousIds, person.personalityId, usedPhrases,
  );
  person.voiceAnalysis = fromId(data.index.voices, claims.voiceAnalysisId, "анализ голоса").text;
  if (claims.voiceAnalysisId !== facts.voiceAnalysisId) {
    person.voiceAnalysis += " Интонация не совпадает с голосовым профилем.";
  }

  const analyzerPoint = data.generation.sound_analyzer.route_point || "end";
  const point = facts.routePoints[analyzerPoint];
  person.analyzerSoundIds = generateSoundSet(
    point.locationId,
    point.weatherId,
    data.generation.sound_analyzer.minimum_total_sounds,
    data.generation.sound_analyzer.maximum_total_sounds,
    data,
  );
  person.analyzerResult = {
    precipitation: [], wind: [], engine: [], background: [],
  };
  for (const id of person.analyzerSoundIds) {
    const sound = fromId(data.index.sounds, id, "звук");
    person.analyzerResult[sound.analyzer_group]?.push(sound.name);
  }

  const cargo = fromId(data.index.cargo, facts.cargoId, "груз");
  const start = fromId(data.index.locations, facts.startLocationId, "локация");
  const end = fromId(data.index.locations, facts.endLocationId, "локация");
  const weather = fromId(data.index.weather, facts.routePoints.end.weatherId, "погода");
  const claimCargo = fromId(data.index.cargo, claims.cargoId, "груз");
  const claimStart = fromId(data.index.locations, claims.startLocationId, "локация");
  const claimEnd = fromId(data.index.locations, claims.endLocationId, "локация");
  const claimWeather = fromId(data.index.weather, claims.arrivalWeatherId, "погода");

  // Compatibility fields for the current radio and old saves.
  person.name = facts.callsign;
  person.frequency = facts.frequencyMhz;
  person.cargo = cargo.forms.nominative;
  person.route = { start: start.name, end: end.name };
  person.weather = weather.name;
  person.wind = ["windy", "storm"].includes(weather.id);
  person.biome = end.terrain.join(", ");
  person.analyzer = {
    precipitation: person.analyzerResult.precipitation.join(", ") || "Не обнаружено",
    wind: person.analyzerResult.wind.join(", ") || "Не обнаружено",
    engine: person.analyzerResult.engine.join(", ") || "Не обнаружено",
    other_sounds: person.analyzerResult.background.join(", ") || "Не обнаружено",
  };
  person.echo_value = isEcho ? {
    name: fromId(data.index.names, claims.callsignId, "позывной").text,
    frequency: claims.frequencyMhz,
    cargo: claimCargo.forms.nominative,
    route: { start: claimStart.name, end: claimEnd.name },
    weather: claimWeather.name,
    wind: ["windy", "storm"].includes(claimWeather.id),
    biome: claimEnd.terrain.join(", "),
  } : {};

  return person;
}

export function generateShiftPersons(data) {
  const count = data.generation.shift.signals_per_shift;
  const frequencyRange = data.generation.radio.frequency_range_mhz;
  const frequencyUnits = [];
  for (
    let value = Math.round(frequencyRange.minimum * 10);
    value <= Math.round(frequencyRange.maximum * 10);
    value++
  ) frequencyUnits.push(value);

  const callsigns = sampleUnique(data.names.callsigns, count);
  const frequencies = sampleUnique(frequencyUnits, count);
  if (callsigns.length < count || frequencies.length < count) {
    throw new Error("SIDE ECHO: недостаточно уникальных позывных или частот для смены");
  }

  const records = Array.from({ length: count }, (_, index) =>
    makeBaseRecord(callsigns[index], frequencies[index] / 10, data),
  );

  const echoRules = data.echoSettings.calls_per_shift;
  const echoCount = randomRange(echoRules.minimum, echoRules.maximum);
  const echoPositions = new Set(sampleUnique(Array.from({ length: count }, (_, i) => i), echoCount));
  const previousIds = new Map();
  const personalityByCallsign = new Map();
  // Отдельный реестр готовых реплик для каждого характера и типа реплики.
  const usedPhrases = new Map();

  return records.map((record, index) =>
    finalizePerson(
      record, echoPositions.has(index), data, previousIds,
      index + 1, personalityByCallsign, usedPhrases,
    ),
  );
}
