import {
  CORE_TAVERNDB_SHEET_IDS,
  CoreTavernDBSheetId,
  TavernDBSheetDefinition
} from '../../types/taverndb';

const CORE_SHEET_REGISTRY: TavernDBSheetDefinition[] = [
  {
    id: 'SYS_GlobalState',
    label: '全局状态',
    description: '世界时间、场景、回合与系统状态'
  },
  {
    id: 'NPC_Registry',
    label: 'NPC注册表',
    description: 'NPC 档案、关系与状态'
  },
  {
    id: 'ITEM_Inventory',
    label: '物品清单',
    description: '背包与库存物品信息'
  },
  {
    id: 'QUEST_Active',
    label: '任务列表',
    description: '当前任务状态与进度'
  },
  {
    id: 'COMBAT_Encounter',
    label: '战斗遭遇',
    description: '战斗单位、状态与回合信息'
  },
  {
    id: 'COMBAT_BattleMap',
    label: '战术地图',
    description: '战斗地图上的单位与坐标'
  },
  {
    id: 'UI_ActionOptions',
    label: '行动选项',
    description: 'AI 生成的可执行行动选项'
  },
  {
    id: 'DICE_Pool',
    label: '骰池',
    description: '当前可用骰子资源'
  },
  {
    id: 'LOG_Summary',
    label: '日志摘要',
    description: '阶段总结与关键事件'
  },
  {
    id: 'LOG_Outline',
    label: '日志大纲',
    description: '剧情章节与大纲索引'
  }
];

const CORE_SHEET_SET = new Set<string>(CORE_TAVERNDB_SHEET_IDS);

export { CORE_TAVERNDB_SHEET_IDS };

export const getSheetRegistry = (): TavernDBSheetDefinition[] => {
  return CORE_SHEET_REGISTRY.map((sheet) => ({ ...sheet }));
};

export const isCoreSheetId = (sheetId: string): sheetId is CoreTavernDBSheetId => {
  return CORE_SHEET_SET.has(sheetId);
};
