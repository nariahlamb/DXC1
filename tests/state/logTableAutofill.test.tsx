import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameLogic } from '../../hooks/useGameLogic';
import { createNewGameState } from '../../utils/dataMapper';

vi.mock('../../utils/ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/ai')>();
  return {
    ...actual,
    generateDungeonMasterResponse: vi.fn(),
    generateServiceCommands: vi.fn()
  };
});

const { generateDungeonMasterResponse, generateServiceCommands } = await import('../../utils/ai');

describe('memory service log table fill', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fills summary/outline via memory microservice after narrative turn', async () => {
    (generateDungeonMasterResponse as any).mockResolvedValueOnce({
      logs: [{ sender: '旁白', text: '你在公会大厅确认了下一步目标。' }],
      tavern_commands: [],
      shortTerm: '测试短记忆',
      rawResponse: '{"ok":true}'
    });
    (generateServiceCommands as any).mockImplementation(async (serviceKey: string) => {
      if (serviceKey === 'memory') {
        return {
          tavern_commands: [
            {
              action: 'append_log_summary',
              value: {
                回合: 1,
                时间: '第1日 07:00',
                摘要: '你在公会大厅确认了下一步目标。'
              }
            },
            {
              action: 'append_log_outline',
              value: {
                章节: '第一章',
                标题: '公会确认',
                开始回合: 1,
                事件列表: ['确认目标']
              }
            }
          ],
          rawResponse: '{"tavern_commands":[]}'
        };
      }
      return { tavern_commands: [], rawResponse: '{"tavern_commands":[]}' };
    });

    const state = createNewGameState('Tester', '男', 'Human') as any;
    const { result } = renderHook(() => useGameLogic(state));
    act(() => {
      result.current.setSettings((prev: any) => ({
        ...prev,
        aiConfig: {
          ...prev.aiConfig,
          mode: 'separate',
          storyWorkloadMode: 'narrativeOnly',
          useServiceOverrides: true,
          services: {
            ...prev.aiConfig.services,
            memory: {
              ...prev.aiConfig.services.memory,
              apiKey: 'test-memory-key',
              modelId: 'gemini-3-flash-preview'
            }
          }
        }
      }));
    });

    await act(async () => {
      await result.current.handleAIInteraction('继续行动', 'ACTION', [], undefined, true);
    });
    await waitFor(() => {
      expect(generateServiceCommands).toHaveBeenCalled();
      expect((generateServiceCommands as any).mock.calls.some((args: any[]) => args[0] === 'memory')).toBe(true);
    });
    const memoryCall = (generateServiceCommands as any).mock.calls.find((args: any[]) => args[0] === 'memory');
    expect(String(memoryCall?.[1] || '')).toContain('"待填回合"');
    expect(String(memoryCall?.[1] || '')).toContain('"mode": "async-batch"');
    await waitFor(() => {
      expect((result.current.gameState.日志摘要 || []).length).toBeGreaterThan(0);
      expect((result.current.gameState.日志大纲 || []).length).toBeGreaterThan(0);
    });

    const summaryIndex = result.current.gameState.日志摘要?.at(-1)?.编码索引;
    const outlineIndex = result.current.gameState.日志大纲?.at(-1)?.编码索引;
    expect(String(summaryIndex || '')).toMatch(/^AM\d{4}$/);
    expect(outlineIndex).toBe(summaryIndex);
  });

  it('accepts array-shaped upsert_sheet_rows from memory service and still writes paired logs', async () => {
    (generateDungeonMasterResponse as any).mockResolvedValueOnce({
      logs: [{ sender: '旁白', text: '你在街口短暂停留。' }],
      tavern_commands: [],
      shortTerm: '测试短记忆',
      rawResponse: '{\"ok\":true}'
    });
    (generateServiceCommands as any).mockImplementation(async (serviceKey: string) => {
      if (serviceKey === 'memory') {
        return {
          tavern_commands: [
            {
              action: 'upsert_sheet_rows',
              value: [
                {
                  sheetId: 'LOG_Summary',
                  rows: [
                    {
                      回合: 1,
                      时间: '1000-01-01 07:00',
                      时间跨度: '1000-01-01 06:55—1000-01-01 07:00',
                      地点: '欧拉丽南大街',
                      摘要: '你在街口短暂停留并观察周围。'
                    }
                  ]
                }
              ]
            },
            {
              action: 'upsert_sheet_rows',
              value: [
                {
                  sheetId: 'LOG_Outline',
                  rows: [
                    {
                      章节: '第一章',
                      标题: '街口观察',
                      开始回合: 1,
                      时间跨度: '1000-01-01 06:55—1000-01-01 07:00',
                      大纲: '主角在街口短暂停留并观察周围环境。',
                      事件列表: ['短暂停留', '观察周围']
                    }
                  ]
                }
              ]
            }
          ],
          rawResponse: '{\"tavern_commands\":[]}'
        };
      }
      return { tavern_commands: [], rawResponse: '{\"tavern_commands\":[]}' };
    });

    const state = createNewGameState('Tester', '男', 'Human') as any;
    const { result } = renderHook(() => useGameLogic(state));
    act(() => {
      result.current.setSettings((prev: any) => ({
        ...prev,
        aiConfig: {
          ...prev.aiConfig,
          mode: 'separate',
          storyWorkloadMode: 'narrativeOnly',
          useServiceOverrides: true,
          services: {
            ...prev.aiConfig.services,
            memory: {
              ...prev.aiConfig.services.memory,
              apiKey: 'test-memory-key',
              modelId: 'gemini-3-flash-preview'
            }
          }
        }
      }));
    });

    await act(async () => {
      await result.current.handleAIInteraction('继续行动', 'ACTION', [], undefined, true);
    });

    await waitFor(() => {
      const summaryRows = result.current.gameState.日志摘要 || [];
      const outlineRows = result.current.gameState.日志大纲 || [];
      expect(summaryRows.length).toBeGreaterThan(0);
      expect(outlineRows.length).toBeGreaterThan(0);
      expect(String(summaryRows.at(-1)?.摘要 || '')).toContain('街口短暂停留');
      expect(String(outlineRows.at(-1)?.标题 || '')).toBe('街口观察');
      const summaryIndex = String(summaryRows.at(-1)?.编码索引 || '').trim();
      const outlineIndex = String(outlineRows.at(-1)?.编码索引 || '').trim();
      if (summaryIndex || outlineIndex) {
        expect(summaryIndex).toMatch(/^AM\d{4}$/);
        expect(outlineIndex).toBe(summaryIndex);
      }
    });
  });

  it('strips main-ai log table commands when memory service is enabled', async () => {
    (generateDungeonMasterResponse as any).mockResolvedValueOnce({
      logs: [{ sender: '旁白', text: '主叙事完成。' }],
      tavern_commands: [
        {
          action: 'append_log_summary',
          value: { 回合: 1, 时间: '第1日 07:00', 摘要: '主AI摘要' }
        },
        {
          action: 'append_log_outline',
          value: { 章节: '第一章', 标题: '主AI标题', 开始回合: 1, 事件列表: ['主AI事件'] }
        }
      ],
      shortTerm: '测试短记忆',
      rawResponse: '{"ok":true}'
    });
    (generateServiceCommands as any).mockImplementation(async (serviceKey: string) => {
      if (serviceKey === 'memory') {
        return {
          tavern_commands: [
            {
              action: 'append_log_summary',
              value: {
                回合: 1,
                时间: '第1日 07:00',
                摘要: '记忆AI摘要'
              }
            },
            {
              action: 'append_log_outline',
              value: {
                章节: '第一章',
                标题: '记忆AI标题',
                开始回合: 1,
                事件列表: ['记忆AI事件']
              }
            }
          ],
          rawResponse: '{"tavern_commands":[]}'
        };
      }
      return { tavern_commands: [], rawResponse: '{"tavern_commands":[]}' };
    });

    const state = createNewGameState('Tester', '男', 'Human') as any;
    const { result } = renderHook(() => useGameLogic(state));
    act(() => {
      result.current.setSettings((prev: any) => ({
        ...prev,
        aiConfig: {
          ...prev.aiConfig,
          mode: 'separate',
          storyWorkloadMode: 'combined',
          useServiceOverrides: true,
          services: {
            ...prev.aiConfig.services,
            memory: {
              ...prev.aiConfig.services.memory,
              apiKey: 'test-memory-key',
              modelId: 'gemini-3-flash-preview'
            }
          }
        }
      }));
    });

    await act(async () => {
      await result.current.handleAIInteraction('继续行动', 'ACTION', [], undefined, true);
    });
    await waitFor(() => {
      expect((generateServiceCommands as any).mock.calls.some((args: any[]) => args[0] === 'memory')).toBe(true);
    });
    await waitFor(() => {
      expect((result.current.gameState.日志摘要 || []).length).toBeGreaterThan(0);
    });

    const summaryTexts = (result.current.gameState.日志摘要 || []).map((row: any) => String(row?.摘要 || ''));
    expect(summaryTexts.some((text: string) => text.includes('主AI摘要'))).toBe(false);
    expect(summaryTexts.some((text: string) => text.includes('记忆AI摘要'))).toBe(true);
  });

  it('keeps SYS_GlobalState/NPC story table commands when corresponding services are not configured', async () => {
    (generateDungeonMasterResponse as any).mockResolvedValueOnce({
      logs: [{ sender: '旁白', text: '你抵达了公会本部，埃伊娜上前接待。' }],
      tavern_commands: [
        {
          action: 'upsert_sheet_rows',
          value: {
            sheetId: 'SYS_GlobalState',
            rows: [{ 当前场景: '公会本部', 游戏时间: '第1日 08:20' }]
          }
        },
        {
          action: 'upsert_npc',
          value: [
            {
              id: 'Char_Eina',
              姓名: '埃伊娜·祖尔',
              当前状态: '在场',
              所在位置: '公会本部'
            }
          ]
        }
      ],
      shortTerm: '测试短记忆',
      rawResponse: '{"ok":true}'
    });
    (generateServiceCommands as any).mockImplementation(async (serviceKey: string) => {
      if (serviceKey === 'memory') {
        return {
          tavern_commands: [
            {
              action: 'append_log_summary',
              value: {
                回合: 1,
                时间: '1000-01-01 08:20',
                时间跨度: '1000-01-01 08:00—1000-01-01 08:20',
                地点: '公会本部',
                摘要: '抵达公会并由埃伊娜接待。'
              }
            },
            {
              action: 'append_log_outline',
              value: {
                章节: '1',
                标题: '公会接待',
                开始回合: 1,
                时间跨度: '1000-01-01 08:00—1000-01-01 08:20',
                大纲: '主角抵达公会并与埃伊娜建立初识。',
                事件列表: ['抵达公会', '埃伊娜接待']
              }
            }
          ],
          rawResponse: '{"tavern_commands":[]}'
        };
      }
      return { tavern_commands: [], rawResponse: '{"tavern_commands":[]}' };
    });

    const state = createNewGameState('Tester', '男', 'Human') as any;
    const { result } = renderHook(() => useGameLogic(state));
    act(() => {
      result.current.setSettings((prev: any) => ({
        ...prev,
        aiConfig: {
          ...prev.aiConfig,
          mode: 'separate',
          storyWorkloadMode: 'combined',
          useServiceOverrides: true,
          services: {
            ...prev.aiConfig.services,
            memory: {
              ...prev.aiConfig.services.memory,
              apiKey: 'test-memory-key',
              modelId: 'gemini-3-flash-preview'
            },
            state: {
              ...prev.aiConfig.services.state,
              apiKey: ''
            },
            social: {
              ...prev.aiConfig.services.social,
              apiKey: ''
            },
            npcSync: {
              ...prev.aiConfig.services.npcSync,
              apiKey: ''
            },
            npcBrain: {
              ...prev.aiConfig.services.npcBrain,
              apiKey: ''
            }
          }
        }
      }));
    });

    await act(async () => {
      await result.current.handleAIInteraction('继续行动', 'ACTION', [], undefined, true);
    });

    await waitFor(() => {
      expect(result.current.gameState.当前地点).toBe('公会本部');
      expect((result.current.gameState.社交 || []).some((npc: any) => npc.id === 'Char_Eina')).toBe(true);
    });
  });

  it('rewrites malformed upsert_sheet_rows legacy key payload into SYS_GlobalState update', async () => {
    (generateDungeonMasterResponse as any).mockResolvedValueOnce({
      logs: [{ sender: '旁白', text: '你停下脚步聆听街头对话。' }],
      tavern_commands: [
        {
          action: 'upsert_sheet_rows',
          key: 'gameState.游戏时间',
          value: '第1日 07:05'
        }
      ],
      shortTerm: '测试短记忆',
      rawResponse: '{\"ok\":true}'
    });
    (generateServiceCommands as any).mockResolvedValue({ tavern_commands: [], rawResponse: '{\"tavern_commands\":[]}' });

    const state = createNewGameState('Tester', '男', 'Human') as any;
    const { result } = renderHook(() => useGameLogic(state));

    await act(async () => {
      await result.current.handleAIInteraction('继续行动', 'ACTION', [], undefined, true);
    });

    await waitFor(() => {
      expect(result.current.gameState.游戏时间).toBe('第1日 07:05');
    });
  });

  it('keeps valid legacy updates when a rumor field legacy command cannot be bridged', async () => {
    (generateDungeonMasterResponse as any).mockResolvedValueOnce({
      logs: [{ sender: '旁白', text: '你向路边商贩打听了情报。' }],
      tavern_commands: [
        {
          action: 'upsert_sheet_rows',
          key: 'gameState.游戏时间',
          value: '第1日 07:10'
        },
        {
          action: 'upsert_sheet_rows',
          key: 'gameState.社交',
          value: {
            id: 'Char_Vendor_Dole',
            姓名: '多尔',
            是否在场: true,
            当前位置: '欧拉丽南大街',
            所在位置: '欧拉丽南大街',
            位置详情: '欧拉丽南大街'
          }
        },
        {
          action: 'upsert_sheet_rows',
          key: 'gameState.世界.街头传闻[0].传播度',
          value: 60
        }
      ],
      shortTerm: '测试短记忆',
      rawResponse: '{\"ok\":true}'
    });
    (generateServiceCommands as any).mockResolvedValue({ tavern_commands: [], rawResponse: '{\"tavern_commands\":[]}' });

    const state = createNewGameState('Tester', '男', 'Human') as any;
    const { result } = renderHook(() => useGameLogic(state));

    await act(async () => {
      await result.current.handleAIInteraction('继续行动', 'ACTION', [], undefined, true);
    });

    await waitFor(() => {
      expect(result.current.gameState.游戏时间).toBe('第1日 07:10');
      expect((result.current.gameState.社交 || []).some((npc: any) => npc.id === 'Char_Vendor_Dole')).toBe(true);
    });
  });
});
