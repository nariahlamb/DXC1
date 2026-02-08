import React from 'react';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TopNav } from '../../components/game/TopNav';
import { DailyDashboardModal } from '../../components/game/modals/DailyDashboardModal';
import { createNewGameState } from '../../utils/dataMapper';

const Harness = () => {
  const [open, setOpen] = React.useState(false);
  const gameState = createNewGameState('Tester', '男', 'Human');

  return (
    <>
      <TopNav
        time={gameState.游戏时间}
        location={gameState.当前地点}
        floor={gameState.当前楼层}
        weather={gameState.天气}
        coords={gameState.世界坐标}
        onOpenDashboard={() => setOpen(true)}
      />
      <DailyDashboardModal isOpen={open} onClose={() => setOpen(false)} gameState={gameState} />
    </>
  );
};

describe('daily dashboard modal', () => {
  it('opens modal when clicking top-nav dashboard button', () => {
    render(<Harness />);

    expect(screen.queryByText('日常仪表盘 Daily Dashboard')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /仪表盘/i }));

    expect(screen.getByText('日常仪表盘 Daily Dashboard')).toBeInTheDocument();
  });
});
