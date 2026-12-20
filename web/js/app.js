(function (global) {
  "use strict";

  const { defaultGameConfig, presetConfigs, store, createGame } =
    global.Yulegeyu;

  // 页面容器
  const pages = {
    index: document.getElementById("indexPage"),
    game: document.getElementById("gamePage"),
    config: document.getElementById("customConfigPage"),
  };

  // 游戏页 DOM
  const blockCounterEl = document.getElementById("blockCounter");
  const winBannerEl = document.getElementById("winBanner");
  const levelBoardWrapEl = document.getElementById("levelBoardWrap");
  const levelBoardEl = document.getElementById("levelBoard");
  const randomBoardEl = document.getElementById("randomBoard");
  const slotBoardWrapEl = document.getElementById("slotBoardWrap");
  const slotBoardEl = document.getElementById("slotBoard");
  const btnHolyLightEl = document.getElementById("btnHolyLight");
  const btnSeeRandomEl = document.getElementById("btnSeeRandom");

  // 配置页 DOM
  const configFormEl = document.getElementById("configForm");

  // 创建游戏实例
  const game = createGame(renderGame);

  /**
   * 渲染游戏界面
   */
  function renderGame(state) {
    // 更新计数
    blockCounterEl.textContent = `块数：${state.clearBlockNum} / ${state.totalBlockNum}`;

    // 胜利提示
    winBannerEl.classList.toggle("hidden", state.gameStatus !== 3);

    // 技能按钮高亮状态
    btnHolyLightEl.classList.toggle("btn-active", state.isHolyLight);
    btnSeeRandomEl.classList.toggle("btn-active", state.canSeeRandom);

    // 分层选块区
    levelBoardEl.style.width = state.widthUnit * state.boxWidthNum + "px";
    levelBoardEl.style.height = state.heightUnit * state.boxHeightNum + "px";
    levelBoardWrapEl.classList.toggle(
      "hidden",
      state.gameStatus <= 0 || state.gameStatus === 3
    );
    levelBoardEl.innerHTML = "";

    const levelFrag = document.createDocumentFragment();
    state.levelBlocksVal.forEach((block) => {
      if (block.status !== 0) {
        return;
      }
      const div = document.createElement("div");
      div.className = "block level-block";
      if (!state.isHolyLight && block.lowerThanBlocks.length > 0) {
        div.classList.add("disabled");
      }
      div.dataset.id = String(block.id);
      div.style.zIndex = String(100 + block.level);
      div.style.left = block.x * state.widthUnit + "px";
      div.style.top = block.y * state.heightUnit + "px";
      div.textContent = block.type;
      div.addEventListener("click", () => game.doClickBlock(block));
      levelFrag.appendChild(div);
    });
    levelBoardEl.appendChild(levelFrag);

    // 随机选块区
    randomBoardEl.innerHTML = "";
    const randomFrag = document.createDocumentFragment();
    state.randomBlocksVal.forEach((randomBlockList, index) => {
      const areaDiv = document.createElement("div");
      areaDiv.className = state.canSeeRandom
        ? "random-area can-see"
        : "random-area";

      if (randomBlockList.length > 0) {
        const topBlock = randomBlockList[0];
        const topEl = document.createElement("div");
        topEl.className = "block";
        topEl.dataset.id = String(topBlock.id);
        topEl.style.zIndex = String(randomBlockList.length);
        topEl.textContent = topBlock.type;
        topEl.addEventListener("click", () => game.doClickBlock(topBlock, index));
        areaDiv.appendChild(topEl);

        for (let i = 1; i < randomBlockList.length; i++) {
          const hiddenEl = document.createElement("div");
          hiddenEl.className = "block disabled";
          hiddenEl.style.zIndex = String(randomBlockList.length - i);
          if (state.canSeeRandom) {
            hiddenEl.textContent = randomBlockList[i].type;
          }
          areaDiv.appendChild(hiddenEl);
        }
      }

      randomFrag.appendChild(areaDiv);
    });
    randomBoardEl.appendChild(randomFrag);

    // 槽位区
    slotBoardEl.innerHTML = "";
    slotBoardWrapEl.classList.toggle("hidden", state.slotAreaVal.length === 0);
    const slotFrag = document.createDocumentFragment();
    state.slotAreaVal.forEach((slotBlock) => {
      const slotEl = document.createElement("div");
      slotEl.className = "block";
      slotEl.textContent = slotBlock ? slotBlock.type : "";
      slotFrag.appendChild(slotEl);
    });
    slotBoardEl.appendChild(slotFrag);

    // 根据移动端浏览器实际可视高度自适应缩放棋盘与槽位
    fitGameLayout();
    requestAnimationFrame(fitGameLayout);
  }

  /**
   * 同步浏览器真实可视高度（兼容移动端 Chrome 动态地址栏）
   */
  function updateViewportHeight() {
    const vh = window.visualViewport
      ? window.visualViewport.height
      : window.innerHeight;
    document.documentElement.style.setProperty("--app-height", `${vh}px`);
    fitGameLayout();
  }

  /**
   * 自适应缩放分层棋盘和槽位，保证整页内容完整落入当前可视高度内
   */
  function fitGameLayout() {
    if (pages.game.classList.contains("hidden")) {
      return;
    }

    // 1. 槽位宽度超限时等比缩放
    slotBoardEl.style.transform = "";
    slotBoardWrapEl.style.height = "";
    const slotNaturalW = slotBoardEl.offsetWidth;
    const slotNaturalH = slotBoardEl.offsetHeight;
    const slotAvailW = slotBoardWrapEl.clientWidth;
    if (slotNaturalW > 0 && slotAvailW > 0 && slotNaturalW > slotAvailW) {
      const slotScale = slotAvailW / slotNaturalW;
      slotBoardEl.style.transform = `scale(${slotScale})`;
      slotBoardWrapEl.style.height = `${Math.ceil(slotNaturalH * slotScale)}px`;
    }

    // 2. 分层棋盘根据剩余宽高自适应缩放
    const boardNaturalW = levelBoardEl.offsetWidth;
    const boardNaturalH = levelBoardEl.offsetHeight;
    const availW = levelBoardWrapEl.clientWidth;
    const availH = levelBoardWrapEl.clientHeight;
    if (boardNaturalW > 0 && boardNaturalH > 0 && availW > 0 && availH > 0) {
      const scale = Math.min(1, availW / boardNaturalW, availH / boardNaturalH);
      levelBoardEl.style.transform = scale < 1 ? `scale(${scale})` : "";
    }
  }

  /**
   * 填充自定义配置表单
   */
  function fillConfigForm(config) {
    const randomBlocks = Array.isArray(config.randomBlocks)
      ? config.randomBlocks
      : defaultGameConfig.randomBlocks;
    const animals = Array.isArray(config.animals)
      ? config.animals
      : defaultGameConfig.animals;

    configFormEl.elements.slotNum.value = config.slotNum;
    configFormEl.elements.composeNum.value = config.composeNum;
    configFormEl.elements.typeNum.value = config.typeNum;
    configFormEl.elements.animalStr.value = animals.join("");
    configFormEl.elements.levelNum.value = config.levelNum;
    configFormEl.elements.levelBlockNum.value = config.levelBlockNum;
    configFormEl.elements.borderStep.value = config.borderStep;
    configFormEl.elements.randomAreaNum.value = randomBlocks.length;
    configFormEl.elements.randomBlockNum.value =
      randomBlocks.length > 0 ? randomBlocks[0] : 0;
  }

  /**
   * 路由切换（Hash 路由，兼容本地直接打开）
   */
  function navigate(path) {
    window.location.hash = "#" + path;
  }

  function renderRoute() {
    const hash = window.location.hash.replace(/^#/, "") || "/";
    game.clearLoseTimer();

    Object.values(pages).forEach((el) => el.classList.add("hidden"));

    if (hash === "/game") {
      pages.game.classList.remove("hidden");
      game.doStart(store.getGameConfig());
    } else if (hash === "/config") {
      pages.config.classList.remove("hidden");
      fillConfigForm(store.getCustomConfig());
    } else {
      pages.index.classList.remove("hidden");
    }
  }

  // 绑定首页事件
  document.querySelectorAll("#indexPage button[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      const config = presetConfigs[mode];
      if (config) {
        store.setGameConfig(config);
        navigate("/game");
      }
    });
  });

  document.getElementById("btnToConfig").addEventListener("click", () => {
    navigate("/config");
  });

  // 绑定游戏页事件
  document.getElementById("btnGameBack").addEventListener("click", () => {
    navigate("/");
  });
  document
    .getElementById("btnRevert")
    .addEventListener("click", () => game.doRevert());
  document
    .getElementById("btnRemove")
    .addEventListener("click", () => game.doRemove());
  document
    .getElementById("btnShuffle")
    .addEventListener("click", () => game.doShuffle());
  document
    .getElementById("btnBroke")
    .addEventListener("click", () => game.doBroke());
  btnHolyLightEl.addEventListener("click", () => game.doHolyLight());
  btnSeeRandomEl.addEventListener("click", () => game.doSeeRandom());

  // 绑定配置页事件
  document.getElementById("btnConfigBack").addEventListener("click", () => {
    navigate("/");
  });

  configFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = configFormEl.elements;
    const randomAreaNum = Math.max(0, Number(form.randomAreaNum.value) || 0);
    const randomBlockNum = Math.max(0, Number(form.randomBlockNum.value) || 0);
    const animalStr = (form.animalStr.value || "").trim();
    const parsedAnimals = animalStr
      ? Array.from(animalStr)
      : defaultGameConfig.animals.slice();

    const newConfig = {
      slotNum: Math.max(1, Number(form.slotNum.value) || 7),
      composeNum: Math.max(2, Number(form.composeNum.value) || 3),
      typeNum: Math.max(1, Number(form.typeNum.value) || 12),
      levelNum: Math.max(2, Number(form.levelNum.value) || 6),
      levelBlockNum: Math.max(1, Number(form.levelBlockNum.value) || 24),
      borderStep: Math.max(0, Number(form.borderStep.value) || 0),
      randomBlocks: new Array(randomAreaNum).fill(randomBlockNum),
      animals: parsedAnimals,
    };

    store.setGameConfig(newConfig);
    store.setCustomConfig(newConfig);
    navigate("/game");
  });

  document.getElementById("btnResetForm").addEventListener("click", () => {
    fillConfigForm(store.getCustomConfig());
  });

  document.getElementById("btnResetConfig").addEventListener("click", () => {
    store.reset();
    fillConfigForm(store.getCustomConfig());
  });

  window.addEventListener("hashchange", renderRoute);
  window.addEventListener("resize", updateViewportHeight);
  window.addEventListener("orientationchange", updateViewportHeight);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateViewportHeight);
  }
  updateViewportHeight();
  renderRoute();
})(window);
