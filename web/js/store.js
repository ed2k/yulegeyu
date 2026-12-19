(function (global) {
  "use strict";

  const STORAGE_KEY = "global";
  const { defaultGameConfig } = global.Yulegeyu;

  function cloneConfig(config) {
    return {
      ...config,
      randomBlocks: Array.isArray(config.randomBlocks)
        ? config.randomBlocks.slice()
        : defaultGameConfig.randomBlocks.slice(),
      animals: Array.isArray(config.animals)
        ? config.animals.slice()
        : defaultGameConfig.animals.slice(),
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          customConfig: cloneConfig(parsed.customConfig || defaultGameConfig),
          gameConfig: cloneConfig(parsed.gameConfig || defaultGameConfig),
        };
      }
    } catch (e) {
      console.warn("Failed to load state from localStorage", e);
    }
    return {
      customConfig: cloneConfig(defaultGameConfig),
      gameConfig: cloneConfig(defaultGameConfig),
    };
  }

  let state = loadState();

  function persistState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Failed to save state to localStorage", e);
    }
  }

  const store = {
    getGameConfig() {
      return cloneConfig(state.gameConfig);
    },
    setGameConfig(gameConfig) {
      state.gameConfig = cloneConfig(gameConfig);
      persistState();
    },
    getCustomConfig() {
      return cloneConfig(state.customConfig);
    },
    setCustomConfig(customConfig) {
      state.customConfig = cloneConfig(customConfig);
      persistState();
    },
    reset() {
      state = {
        customConfig: cloneConfig(defaultGameConfig),
        gameConfig: cloneConfig(defaultGameConfig),
      };
      persistState();
    },
  };

  global.Yulegeyu = global.Yulegeyu || {};
  global.Yulegeyu.store = store;
})(window);
