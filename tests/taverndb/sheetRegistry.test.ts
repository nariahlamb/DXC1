import { describe, expect, it } from 'vitest';
import { CORE_TAVERNDB_SHEET_IDS, getSheetRegistry, isCoreSheetId } from '../../utils/taverndb/sheetRegistry';

describe('sheet registry', () => {
  it('loads 10 core TavernDB sheets', () => {
    const registry = getSheetRegistry();

    expect(CORE_TAVERNDB_SHEET_IDS).toHaveLength(10);
    expect(registry).toHaveLength(10);

    const required = [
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

    for (const sheetId of required) {
      expect(isCoreSheetId(sheetId)).toBe(true);
      expect(registry.some((item) => item.id === sheetId)).toBe(true);
    }
  });
});
