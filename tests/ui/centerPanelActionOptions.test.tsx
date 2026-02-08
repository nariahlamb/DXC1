import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CenterPanel } from '../../components/game/CenterPanel';
import { createNewGameState } from '../../utils/dataMapper';

describe('center panel non-combat action options', () => {
  it('shows quick action options in non-combat state and reuses select callback', () => {
    const state = createNewGameState('Tester', '男', 'Human');
    const onActionOptionSelect = vi.fn();

    render(
      <CenterPanel
        logs={state.日志}
        combatState={{ ...state.战斗, 是否战斗中: false }}
        playerStats={state.角色}
        skills={state.角色.技能}
        magic={state.角色.魔法}
        inventory={state.背包}
        confidants={state.社交}
        onSendMessage={vi.fn()}
        onPlayerAction={vi.fn()}
        actionOptions={['侦察周边', '查看公告']}
        onActionOptionSelect={onActionOptionSelect}
      />
    );

    const option = screen.getByRole('button', { name: /侦察周边/i });
    expect(option).toBeInTheDocument();

    fireEvent.click(option);
    expect(onActionOptionSelect).toHaveBeenCalledWith('侦察周边');
  });
});
