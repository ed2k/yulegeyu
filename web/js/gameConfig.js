(function (global) {
  "use strict";

  // 动物数组
  const animals = [
    "🐔",
    "🐟",
    "🦆",
    "🐶",
    "🐱",
    "🐴",
    "🐑",
    "🐦",
    "🐧",
    "🐊",
    "🐺",
    "🐒",
    "🐳",
    "🐬",
    "🐢",
    "🦖",
    "🦒",
    "🦁",
    "🐍",
    "🐭",
    "🐂",
  ];

  const defaultGameConfig = {
    // 槽容量
    slotNum: 7,
    // 需要多少个一样块的才能合成
    composeNum: 3,
    // 动物类别数
    typeNum: 12,
    // 每层块数（大致）
    levelBlockNum: 24,
    // 边界收缩步长
    borderStep: 1,
    // 总层数（最小为 2）
    levelNum: 6,
    // 随机区块数（数组长度代表随机区数量，值表示每个随机区生产多少块）
    randomBlocks: [8, 8],
    // 动物数组
    animals: animals.slice(),
  };

  /** 简单难度 */
  const easyGameConfig = {
    slotNum: 7,
    composeNum: 3,
    typeNum: 8,
    levelBlockNum: 10,
    borderStep: 1,
    levelNum: 6,
    randomBlocks: [4, 4],
    animals: animals.slice(),
  };

  /** 中等难度 */
  const middleGameConfig = {
    slotNum: 7,
    composeNum: 3,
    typeNum: 10,
    levelBlockNum: 12,
    borderStep: 1,
    levelNum: 7,
    randomBlocks: [5, 5],
    animals: animals.slice(),
  };

  /** 困难难度 */
  const hardGameConfig = {
    slotNum: 7,
    composeNum: 3,
    typeNum: 12,
    levelBlockNum: 16,
    borderStep: 1,
    levelNum: 8,
    randomBlocks: [6, 6],
    animals: animals.slice(),
  };

  /** 地狱难度 */
  const lunaticGameConfig = {
    slotNum: 7,
    composeNum: 3,
    typeNum: 14,
    levelBlockNum: 20,
    borderStep: 2,
    levelNum: 10,
    randomBlocks: [8, 8],
    animals: animals.slice(),
  };

  /** 天狱难度 */
  const skyGameConfig = {
    slotNum: 7,
    composeNum: 3,
    typeNum: 16,
    levelBlockNum: 24,
    borderStep: 2,
    levelNum: 12,
    randomBlocks: [8, 8],
    animals: animals.slice(),
  };

  /** 羊了个羊难度 */
  const yangGameConfig = {
    slotNum: 7,
    composeNum: 3,
    typeNum: 18,
    levelBlockNum: 28,
    borderStep: 3,
    levelNum: 15,
    randomBlocks: [8, 8],
    animals: animals.slice(),
  };

  global.Yulegeyu = global.Yulegeyu || {};
  global.Yulegeyu.animals = animals;
  global.Yulegeyu.defaultGameConfig = defaultGameConfig;
  global.Yulegeyu.presetConfigs = {
    easy: easyGameConfig,
    middle: middleGameConfig,
    hard: hardGameConfig,
    lunatic: lunaticGameConfig,
    sky: skyGameConfig,
    yang: yangGameConfig,
  };
})(window);
