import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SettingsModal } from './SettingsModal';
import { DEFAULT_SETTINGS } from '../../../hooks/useGameLogic';
import { createNewGameState } from '../../../utils/dataMapper';

const createProps = (overrides: Partial<React.ComponentProps<typeof SettingsModal>> = {}): React.ComponentProps<typeof SettingsModal> => {
  const gameState = createNewGameState('Tester', '男', 'Human');
  return {
    isOpen: true,
    onClose: vi.fn(),
    settings: structuredClone(DEFAULT_SETTINGS),
    avatarUrl: '',
    onSaveSettings: vi.fn(),
    onSaveGame: vi.fn(),
    onLoadGame: vi.fn(),
    onUpdateAvatar: vi.fn(),
    onExitGame: vi.fn(),
    gameState,
    onUpdateGameState: vi.fn(),
    initialView: 'VISUALS',
    ...overrides,
  };
};

describe('SettingsModal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('renders storage view without crashing on malformed storage payloads', () => {
    localStorage.setItem('danmachi_settings', '{invalid-json');
    localStorage.setItem(
      'danmachi_save_auto_1',
      JSON.stringify({ timestamp: Date.now(), summary: 'Auto', data: { 角色: { 姓名: 'Tester', 等级: 1 } } })
    );

    render(<SettingsModal {...createProps({ initialView: 'STORAGE' })} />);

    expect(screen.getAllByText('存储维护').length).toBeGreaterThan(0);
    expect(screen.getByText('存档数据')).toBeInTheDocument();
  });

  it('auto-saves settings after visual change with debounce', () => {
    vi.useFakeTimers();
    const onSaveSettings = vi.fn();

    render(<SettingsModal {...createProps({ initialView: 'VISUALS', onSaveSettings })} />);

    expect(onSaveSettings).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /small/i }));

    act(() => {
      vi.advanceTimersByTime(1100);
    });

    expect(onSaveSettings).toHaveBeenCalledTimes(1);
  });

  it('shows alert when importing invalid save json', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    class MockFileReader {
      onload: ((ev: ProgressEvent<FileReader>) => void) | null = null;
      readAsText() {
        if (this.onload) {
          const event = { target: { result: '{bad-json' } } as unknown as ProgressEvent<FileReader>;
          this.onload(event);
        }
      }
    }

    vi.stubGlobal('FileReader', MockFileReader as unknown as typeof FileReader);

    render(<SettingsModal {...createProps({ initialView: 'DATA' })} />);
    const fileInput = document.body.querySelector('input[type="file"][accept=".json"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const file = new File(['x'], 'save.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(alertSpy).toHaveBeenCalled();
    expect(String(alertSpy.mock.calls[0][0])).toContain('导入失败');
  });
});
