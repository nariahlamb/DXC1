export const CORE_TAVERNDB_SHEET_IDS = [
  'SYS_GlobalState',
  'NPC_Registry',
  'ITEM_Inventory',
  'QUEST_Active',
  'COMBAT_Encounter',
  'COMBAT_BattleMap',
  'UI_ActionOptions',
  'DICE_Pool',
  'LOG_Summary',
  'LOG_Outline'
] as const;

export type CoreTavernDBSheetId = typeof CORE_TAVERNDB_SHEET_IDS[number];

export interface TavernDBSheetDefinition {
  id: CoreTavernDBSheetId;
  label: string;
  description: string;
}
