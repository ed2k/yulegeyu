(function (global) {
  "use strict";

  /**
   * Fisher-Yates 洗牌算法（替代 lodash _.shuffle）
   * @param {Array} array
   * @returns {Array}
   */
  function shuffle(array) {
    const result = array.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = result[i];
      result[i] = result[j];
      result[j] = temp;
    }
    return result;
  }

  /**
   * 游戏逻辑（移植自 src/core/game.ts）
   * @param {Function} onUpdate 状态变更回调，用于重新渲染 UI
   */
  function createGame(onUpdate) {
    // 总共划分 24 x 24 的格子，每个块占 3 x 3 的格子，生成的起始 x 和 y 坐标范围均为 0 ~ 21
    const boxWidthNum = 24;
    const boxHeightNum = 24;

    // 每个格子的宽高
    const widthUnit = 14;
    const heightUnit = 14;

    // 游戏状态：0 - 初始化, 1 - 进行中, 2 - 失败结束, 3 - 胜利
    let gameStatus = 0;
    let gameConfig = null;

    // 各层块
    let levelBlocksVal = [];
    // 随机区块
    let randomBlocksVal = [];
    // 插槽区
    let slotAreaVal = [];
    // 当前槽占用数
    let currSlotNum = 0;

    // 保存所有块（包括随机块）
    let allBlocks = [];
    let blockData = {};

    // 总块数
    let totalBlockNum = 0;
    // 已消除块数
    let clearBlockNum = 0;

    // 棋盘格子状态
    let chessBoard = [];

    // 操作历史（存储点击的块）
    let opHistory = [];

    // 技能状态
    let isHolyLight = false;
    let canSeeRandom = false;

    // 失败提示定时器
    let loseTimer = null;

    function notify() {
      if (typeof onUpdate === "function") {
        onUpdate(getState());
      }
    }

    function clearLoseTimer() {
      if (loseTimer !== null) {
        clearTimeout(loseTimer);
        loseTimer = null;
      }
    }

    /**
     * 初始化指定大小的棋盘
     */
    function initChessBoard(width, height) {
      chessBoard = new Array(width);
      for (let i = 0; i < width; i++) {
        chessBoard[i] = new Array(height);
        for (let j = 0; j < height; j++) {
          chessBoard[i][j] = {
            blocks: [],
          };
        }
      }
    }

    /**
     * 给块绑定层级关系（用于确认哪些元素是当前可点击的）
     * 核心逻辑：每个块压住和其坐标有交集棋盘格内所有 level 低于它的点，双向建立联系
     */
    function genLevelRelation(block) {
      const minX = Math.max(block.x - 2, 0);
      const minY = Math.max(block.y - 2, 0);
      const maxX = Math.min(block.x + 3, boxWidthNum - 2);
      const maxY = Math.min(block.y + 3, boxHeightNum - 2);

      let maxLevel = 0;
      for (let i = minX; i < maxX; i++) {
        for (let j = minY; j < maxY; j++) {
          const relationBlocks = chessBoard[i][j].blocks;
          if (relationBlocks.length > 0) {
            const maxLevelRelationBlock =
              relationBlocks[relationBlocks.length - 1];
            if (maxLevelRelationBlock.id === block.id) {
              continue;
            }
            if (maxLevelRelationBlock.status !== 0) {
              continue;
            }
            maxLevel = Math.max(maxLevel, maxLevelRelationBlock.level);
            if (!block.higherThanBlocks.includes(maxLevelRelationBlock)) {
              block.higherThanBlocks.push(maxLevelRelationBlock);
            }
            if (!maxLevelRelationBlock.lowerThanBlocks.includes(block)) {
              maxLevelRelationBlock.lowerThanBlocks.push(block);
            }
          }
        }
      }
      block.level = maxLevel + 1;
    }

    /**
     * 生成一批层级块（坐标、层级关系）
     */
    function genLevelBlockPos(blocks, minX, minY, maxX, maxY) {
      const currentPosSet = new Set();
      const safeMaxX = Math.max(1, maxX);
      const safeMaxY = Math.max(1, maxY);

      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        let newPosX;
        let newPosY;
        let key;
        let attempts = 0;
        while (true) {
          newPosX = Math.min(
            boxWidthNum - 3,
            Math.max(0, Math.floor(Math.random() * safeMaxX + minX))
          );
          newPosY = Math.min(
            boxHeightNum - 3,
            Math.max(0, Math.floor(Math.random() * safeMaxY + minY))
          );
          key = newPosX + "," + newPosY;
          attempts++;
          // 同批次元素尽量不完全重叠；防止配置过密时死循环
          if (!currentPosSet.has(key) || attempts > 500) {
            break;
          }
        }
        chessBoard[newPosX][newPosY].blocks.push(block);
        currentPosSet.add(key);
        block.x = newPosX;
        block.y = newPosY;
        genLevelRelation(block);
      }
    }

    /**
     * 游戏初始化
     */
    function initGame(config) {
      gameConfig = config;
      allBlocks = [];
      blockData = {};
      opHistory = [];
      currSlotNum = 0;
      clearBlockNum = 0;
      totalBlockNum = 0;
      isHolyLight = false;
      canSeeRandom = false;
      initChessBoard(boxWidthNum, boxHeightNum);

      // 1. 规划块数
      const effectiveTypeNum = Math.min(
        gameConfig.typeNum,
        gameConfig.animals.length
      );
      const blockNumUnit = gameConfig.composeNum * effectiveTypeNum;

      const totalRandomBlockNum = gameConfig.randomBlocks.reduce(
        (pre, curr) => pre + curr,
        0
      );

      const minBlockNum =
        gameConfig.levelNum * gameConfig.levelBlockNum + totalRandomBlockNum;

      totalBlockNum = minBlockNum;
      if (blockNumUnit > 0 && totalBlockNum % blockNumUnit !== 0) {
        totalBlockNum =
          (Math.floor(minBlockNum / blockNumUnit) + 1) * blockNumUnit;
      }

      // 2. 初始化块，随机生成块的内容
      const animalBlocks = [];
      const needAnimals = gameConfig.animals.slice(0, effectiveTypeNum);
      for (let i = 0; i < totalBlockNum; i++) {
        animalBlocks.push(needAnimals[i % effectiveTypeNum]);
      }
      const randomAnimalBlocks = shuffle(animalBlocks);

      for (let i = 0; i < totalBlockNum; i++) {
        allBlocks.push({
          id: i,
          x: 0,
          y: 0,
          status: 0,
          level: 0,
          type: randomAnimalBlocks[i],
          higherThanBlocks: [],
          lowerThanBlocks: [],
        });
      }

      let pos = 0;

      // 3. 计算随机生成的块
      const randomBlocks = [];
      gameConfig.randomBlocks.forEach((randomBlockCount, idx) => {
        randomBlocks[idx] = [];
        for (let i = 0; i < randomBlockCount; i++) {
          randomBlocks[idx].push(allBlocks[pos]);
          blockData[pos] = allBlocks[pos];
          pos++;
        }
      });

      let leftBlockNum = totalBlockNum - totalRandomBlockNum;

      // 4. 计算有层级关系的块
      const levelBlocks = [];
      let minX = 0;
      let maxX = 22;
      let minY = 0;
      let maxY = 22;

      for (let i = 0; i < gameConfig.levelNum; i++) {
        let nextBlockNum = Math.min(gameConfig.levelBlockNum, leftBlockNum);
        if (i === gameConfig.levelNum - 1) {
          nextBlockNum = leftBlockNum;
        }
        // 边界收缩
        if (gameConfig.borderStep > 0 && i > 0) {
          const dir = i % 4;
          if (dir === 0) {
            minX += gameConfig.borderStep;
          } else if (dir === 1) {
            maxY -= gameConfig.borderStep;
          } else if (dir === 2) {
            minY += gameConfig.borderStep;
          } else {
            maxX -= gameConfig.borderStep;
          }
        }
        const nextGenBlocks = allBlocks.slice(pos, pos + nextBlockNum);
        levelBlocks.push(...nextGenBlocks);
        pos += nextBlockNum;
        genLevelBlockPos(nextGenBlocks, minX, minY, maxX, maxY);
        leftBlockNum -= nextBlockNum;
        if (leftBlockNum <= 0) {
          break;
        }
      }

      // 5. 初始化空插槽
      const slotArea = new Array(gameConfig.slotNum).fill(null);

      return {
        levelBlocks,
        randomBlocks,
        slotArea,
      };
    }

    /**
     * 开始游戏
     */
    function doStart(config) {
      clearLoseTimer();
      gameStatus = 0;
      const { levelBlocks, randomBlocks, slotArea } = initGame(config);
      levelBlocksVal = levelBlocks;
      randomBlocksVal = randomBlocks;
      slotAreaVal = slotArea;
      gameStatus = 1;
      notify();
    }

    /**
     * 点击块事件
     * @param {Object} block
     * @param {number} randomIdx 随机区域下标，>= 0 表示点击的是随机块
     * @param {boolean} force 强制移除
     */
    function doClickBlock(block, randomIdx = -1, force = false) {
      if (
        !block ||
        currSlotNum >= gameConfig.slotNum ||
        block.status !== 0 ||
        (block.lowerThanBlocks.length > 0 && !force && !isHolyLight)
      ) {
        return;
      }

      isHolyLight = false;
      block.status = 1;

      if (randomIdx >= 0) {
        randomBlocksVal[randomIdx] = randomBlocksVal[randomIdx].slice(1);
      } else {
        opHistory.push(block);
        block.higherThanBlocks.forEach((higherThanBlock) => {
          higherThanBlock.lowerThanBlocks =
            higherThanBlock.lowerThanBlocks.filter(
              (lowerThanBlock) => lowerThanBlock.id !== block.id
            );
        });
      }

      // 新元素加入插槽
      let tempSlotNum = currSlotNum;
      slotAreaVal[tempSlotNum] = block;

      // 检查是否有可消除的
      const map = {};
      const tempSlotAreaVal = slotAreaVal.filter((slotBlock) => !!slotBlock);
      tempSlotAreaVal.forEach((slotBlock) => {
        const type = slotBlock.type;
        map[type] = (map[type] || 0) + 1;
      });

      const newSlotAreaVal = new Array(gameConfig.slotNum).fill(null);
      tempSlotNum = 0;
      tempSlotAreaVal.forEach((slotBlock) => {
        if (map[slotBlock.type] >= gameConfig.composeNum) {
          slotBlock.status = 2;
          clearBlockNum++;
          opHistory = [];
          return;
        }
        newSlotAreaVal[tempSlotNum++] = slotBlock;
      });

      slotAreaVal = newSlotAreaVal;
      currSlotNum = tempSlotNum;

      if (tempSlotNum >= gameConfig.slotNum) {
        gameStatus = 2;
        clearLoseTimer();
        loseTimer = setTimeout(() => {
          loseTimer = null;
          alert("你输了");
        }, 2000);
      }

      if (clearBlockNum >= totalBlockNum) {
        gameStatus = 3;
      }

      notify();
    }

    // region 技能

    /**
     * 洗牌：随机重洗所有未被点击的块
     */
    function doShuffle() {
      const originBlocks = allBlocks.filter((block) => block.status === 0);
      const newBlockTypes = shuffle(originBlocks.map((block) => block.type));
      originBlocks.forEach((block, idx) => {
        block.type = newBlockTypes[idx];
      });
      levelBlocksVal = levelBlocksVal.slice();
      notify();
    }

    /**
     * 破坏：消除一组层级块
     */
    function doBroke() {
      const typeBlockMap = {};
      const blocks = levelBlocksVal.filter((block) => block.status === 0);
      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        if (!typeBlockMap[block.type]) {
          typeBlockMap[block.type] = [];
        }
        typeBlockMap[block.type].push(block);
        if (typeBlockMap[block.type].length >= gameConfig.composeNum) {
          typeBlockMap[block.type].forEach((clickBlock) => {
            doClickBlock(clickBlock, -1, true);
          });
          break;
        }
      }
    }

    /**
     * 撤回：后退一步
     */
    function doRevert() {
      if (opHistory.length < 1 || currSlotNum < 1) {
        return;
      }
      const lastBlock = opHistory.pop();
      const slotIdx = slotAreaVal.findIndex(
        (b) => b && b.id === lastBlock.id
      );
      if (slotIdx === -1) {
        return;
      }
      lastBlock.status = 0;
      lastBlock.higherThanBlocks = [];
      genLevelRelation(lastBlock);

      // 从槽位移除并前移后续槽位
      for (let i = slotIdx; i < slotAreaVal.length - 1; i++) {
        slotAreaVal[i] = slotAreaVal[i + 1];
      }
      slotAreaVal[slotAreaVal.length - 1] = null;
      currSlotNum = Math.max(0, currSlotNum - 1);
      notify();
    }

    /**
     * 移出：将槽位中第一个块移回棋盘底部
     */
    function doRemove() {
      const block = slotAreaVal[0];
      if (!block) {
        return;
      }
      for (let i = 0; i < slotAreaVal.length - 1; i++) {
        slotAreaVal[i] = slotAreaVal[i + 1];
      }
      slotAreaVal[slotAreaVal.length - 1] = null;
      currSlotNum = Math.max(0, currSlotNum - 1);
      opHistory = opHistory.filter((b) => b.id !== block.id);

      block.x = Math.floor(Math.random() * (boxWidthNum - 2));
      block.y = boxHeightNum - 2;
      block.status = 0;
      block.lowerThanBlocks = [];
      block.higherThanBlocks = [];

      if (block.level < 1) {
        block.level = 10000;
        levelBlocksVal.push(block);
      } else {
        block.level = 10000;
      }
      notify();
    }

    /**
     * 圣光：下一个块可以任意点击
     */
    function doHolyLight() {
      isHolyLight = true;
      notify();
    }

    /**
     * 透视：切换是否可以看到随机块
     */
    function doSeeRandom() {
      canSeeRandom = !canSeeRandom;
      notify();
    }

    // endregion

    function getState() {
      return {
        gameStatus,
        levelBlocksVal,
        randomBlocksVal,
        slotAreaVal,
        widthUnit,
        heightUnit,
        boxWidthNum,
        boxHeightNum,
        currSlotNum,
        totalBlockNum,
        clearBlockNum,
        isHolyLight,
        canSeeRandom,
      };
    }

    return {
      doStart,
      doClickBlock,
      doShuffle,
      doBroke,
      doRevert,
      doRemove,
      doHolyLight,
      doSeeRandom,
      clearLoseTimer,
      getState,
    };
  }

  global.Yulegeyu = global.Yulegeyu || {};
  global.Yulegeyu.createGame = createGame;
})(window);
