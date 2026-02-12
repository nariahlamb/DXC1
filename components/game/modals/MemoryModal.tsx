import React, { useEffect, useMemo, useState } from 'react';
import { Brain, Database, Filter, Rows3, Table2 } from 'lucide-react';
import type { GameState } from '../../../types';
import type { TavernDBSheetId, TavernDBTableRow } from '../../../types/taverndb';
import { ModalWrapper } from '../../ui/ModalWrapper';
import { projectGameStateToTavernTables } from '../../../utils/taverndb/tableProjection';

type PairStatus = 'paired' | 'summary-only' | 'outline-only' | 'none';

type LockStatus = {
  rowLocked: boolean;
  cellLockedFields: string[];
};

const normalizeAmIndex = (value: unknown): string | null => {
  const text = String(value || '').trim().toUpperCase();
  if (!text) return null;
  const matched = text.match(/^AM(\d+)$/);
  if (!matched) return null;
  return `AM${Number(matched[1]).toString().padStart(4, '0')}`;
};

const PairStatusBadge: React.FC<{ status: PairStatus }> = ({ status }) => {
  if (status === 'paired') {
    return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-emerald-900/40 border border-emerald-700/40 text-emerald-300">paired</span>;
  }
  if (status === 'summary-only') {
    return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-amber-900/40 border border-amber-700/40 text-amber-300">summary-only</span>;
  }
  if (status === 'outline-only') {
    return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-blue-900/40 border border-blue-700/40 text-blue-300">outline-only</span>;
  }
  return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-800 text-zinc-500">none</span>;
};

const LockStatusBadge: React.FC<{ lock: LockStatus }> = ({ lock }) => {
  if (!lock.rowLocked && lock.cellLockedFields.length === 0) {
    return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-800 text-zinc-500">free</span>;
  }
  if (lock.rowLocked) {
    return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-red-900/40 border border-red-700/40 text-red-300">row-lock</span>;
  }
  return <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-amber-900/40 border border-amber-700/40 text-amber-300">cell-lock</span>;
};

interface MemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  onUpdateGameState?: React.Dispatch<React.SetStateAction<GameState>>;
  embedded?: boolean;
}

interface RowView {
  rawIndex: number;
  row: TavernDBTableRow;
}

const getRowText = (row: TavernDBTableRow): string => {
  return Object.values(row).map((value) => String(value ?? '')).join(' ').toLowerCase();
};

export const MemoryModal: React.FC<MemoryModalProps> = ({
  isOpen,
  onClose,
  gameState,
  onUpdateGameState,
  embedded = false
}) => {
  const tables = useMemo(() => projectGameStateToTavernTables(gameState, { includeEmptySheets: true }), [gameState]);
  const [sheetQuery, setSheetQuery] = useState('');
  const [rowQuery, setRowQuery] = useState('');
  const [selectedSheetId, setSelectedSheetId] = useState<TavernDBSheetId>('LOG_Summary');
  const [selectedRowCursor, setSelectedRowCursor] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setSheetQuery('');
    setRowQuery('');
    setSelectedSheetId((prev) => {
      const exists = tables.some((table) => table.id === prev);
      if (exists) return prev;
      const fallback = tables.find((table) => table.id === 'LOG_Summary') || tables[0];
      return (fallback?.id || 'LOG_Summary') as TavernDBSheetId;
    });
    setSelectedRowCursor(0);
  }, [isOpen, tables]);

  const summaryTable = useMemo(() => tables.find((table) => table.id === 'LOG_Summary'), [tables]);
  const outlineTable = useMemo(() => tables.find((table) => table.id === 'LOG_Outline'), [tables]);

  const amPairing = useMemo(() => {
    const summarySet = new Set<string>();
    const outlineSet = new Set<string>();
    const summaryStatus = new Map<number, PairStatus>();
    const outlineStatus = new Map<number, PairStatus>();

    (summaryTable?.rows || []).forEach((row) => {
      const am = normalizeAmIndex(row['编码索引']);
      if (am) summarySet.add(am);
    });
    (outlineTable?.rows || []).forEach((row) => {
      const am = normalizeAmIndex(row['编码索引']);
      if (am) outlineSet.add(am);
    });

    (summaryTable?.rows || []).forEach((row, index) => {
      const am = normalizeAmIndex(row['编码索引']);
      if (!am) {
        summaryStatus.set(index, 'summary-only');
        return;
      }
      summaryStatus.set(index, outlineSet.has(am) ? 'paired' : 'summary-only');
    });

    (outlineTable?.rows || []).forEach((row, index) => {
      const am = normalizeAmIndex(row['编码索引']);
      if (!am) {
        outlineStatus.set(index, 'outline-only');
        return;
      }
      outlineStatus.set(index, summarySet.has(am) ? 'paired' : 'outline-only');
    });

    let paired = 0;
    summarySet.forEach((am) => {
      if (outlineSet.has(am)) paired += 1;
    });

    const total = new Set<string>([...summarySet, ...outlineSet]).size;

    return { summaryStatus, outlineStatus, paired, total };
  }, [summaryTable, outlineTable]);

  const rowLockIndexMap = useMemo(() => {
    const map = new Map<string, LockStatus>();
    const rowLocks = Array.isArray((gameState as any)?.__tableMeta?.rowLocks) ? (gameState as any).__tableMeta.rowLocks : [];
    const cellLocks = Array.isArray((gameState as any)?.__tableMeta?.cellLocks) ? (gameState as any).__tableMeta.cellLocks : [];

    rowLocks.forEach((lock: any) => {
      const sheetId = String(lock?.sheetId || '');
      const rowId = normalizeAmIndex(lock?.rowId) || String(lock?.rowId || '');
      if (!sheetId || !rowId) return;
      const key = `${sheetId}::${rowId}`;
      const current = map.get(key) || { rowLocked: false, cellLockedFields: [] };
      current.rowLocked = true;
      map.set(key, current);
    });

    cellLocks.forEach((lock: any) => {
      const sheetId = String(lock?.sheetId || '');
      const rowId = normalizeAmIndex(lock?.rowId) || String(lock?.rowId || '');
      const field = String(lock?.field || '').trim();
      if (!sheetId || !rowId || !field) return;
      const key = `${sheetId}::${rowId}`;
      const current = map.get(key) || { rowLocked: false, cellLockedFields: [] };
      if (!current.cellLockedFields.includes(field)) {
        current.cellLockedFields.push(field);
      }
      map.set(key, current);
    });

    return map;
  }, [gameState]);

  const visibleTables = useMemo(() => {
    const query = sheetQuery.trim().toLowerCase();
    if (!query) return tables;
    return tables.filter((table) => (
      table.label.toLowerCase().includes(query) ||
      table.id.toLowerCase().includes(query)
    ));
  }, [tables, sheetQuery]);

  const selectedTable = useMemo(() => {
    const explicit = visibleTables.find((table) => table.id === selectedSheetId);
    return explicit || visibleTables[0] || null;
  }, [visibleTables, selectedSheetId]);

  useEffect(() => {
    if (!selectedTable) return;
    if (selectedTable.id !== selectedSheetId) {
      setSelectedSheetId(selectedTable.id as TavernDBSheetId);
    }
  }, [selectedTable, selectedSheetId]);

  const rowViews = useMemo(() => {
    if (!selectedTable) return [] as RowView[];
    const query = rowQuery.trim().toLowerCase();
    const source = selectedTable.rows.map((row, rawIndex) => ({ rawIndex, row }));
    if (!query) return source;
    return source.filter(({ row }) => getRowText(row).includes(query));
  }, [selectedTable, rowQuery]);

  useEffect(() => {
    setSelectedRowCursor(0);
  }, [selectedSheetId, rowQuery]);

  const selectedRowView = rowViews[selectedRowCursor] || null;
  const selectedRow = selectedRowView?.row || null;
  const selectedRawIndex = selectedRowView?.rawIndex ?? -1;

  const showPairColumn = selectedTable?.id === 'LOG_Summary' || selectedTable?.id === 'LOG_Outline';

  const resolvePairStatus = (rawIndex: number): PairStatus => {
    if (!selectedTable) return 'none';
    if (selectedTable.id === 'LOG_Summary') return amPairing.summaryStatus.get(rawIndex) || 'summary-only';
    if (selectedTable.id === 'LOG_Outline') return amPairing.outlineStatus.get(rawIndex) || 'outline-only';
    return 'none';
  };

  const resolveLockStatus = (row: TavernDBTableRow): LockStatus => {
    if (!selectedTable) return { rowLocked: false, cellLockedFields: [] };
    if (selectedTable.id !== 'LOG_Summary' && selectedTable.id !== 'LOG_Outline') {
      return { rowLocked: false, cellLockedFields: [] };
    }
    const am = normalizeAmIndex(row['编码索引']);
    if (!am) return { rowLocked: false, cellLockedFields: [] };
    return rowLockIndexMap.get(`${selectedTable.id}::${am}`) || { rowLocked: false, cellLockedFields: [] };
  };

  const totalRows = useMemo(() => tables.reduce((sum, table) => sum + table.rows.length, 0), [tables]);
  const lockCount = useMemo(() => {
    const rowLocks = Array.isArray((gameState as any)?.__tableMeta?.rowLocks) ? (gameState as any).__tableMeta.rowLocks.length : 0;
    const cellLocks = Array.isArray((gameState as any)?.__tableMeta?.cellLocks) ? (gameState as any).__tableMeta.cellLocks.length : 0;
    return { rowLocks, cellLocks };
  }, [gameState]);
  const selectedAmRowId = useMemo(() => {
    if (!showPairColumn || !selectedRow) return null;
    return normalizeAmIndex(selectedRow['编码索引']);
  }, [showPairColumn, selectedRow]);
  const selectedRowLocks = useMemo(() => {
    if (!showPairColumn || !selectedTable || !selectedAmRowId) return [] as any[];
    const locks = Array.isArray((gameState as any)?.__tableMeta?.rowLocks) ? (gameState as any).__tableMeta.rowLocks : [];
    return locks.filter((lock: any) => String(lock?.sheetId || '') === selectedTable.id && String(lock?.rowId || '') === selectedAmRowId);
  }, [gameState, showPairColumn, selectedTable, selectedAmRowId]);
  const selectedCellLocks = useMemo(() => {
    if (!showPairColumn || !selectedTable || !selectedAmRowId) return [] as any[];
    const locks = Array.isArray((gameState as any)?.__tableMeta?.cellLocks) ? (gameState as any).__tableMeta.cellLocks : [];
    return locks.filter((lock: any) => String(lock?.sheetId || '') === selectedTable.id && String(lock?.rowId || '') === selectedAmRowId);
  }, [gameState, showPairColumn, selectedTable, selectedAmRowId]);
  const hasSpecialRowLock = selectedRowLocks.some((lock: any) => String(lock?.owner || '').trim() === 'am-special');
  const hasManualRowLock = selectedRowLocks.some((lock: any) => String(lock?.owner || '').trim() === 'manual-ui');
  const manualCellFieldSet = useMemo(
    () => new Set(selectedCellLocks
      .filter((lock: any) => String(lock?.owner || '').trim() === 'manual-ui')
      .map((lock: any) => String(lock?.field || '').trim())
      .filter(Boolean)),
    [selectedCellLocks]
  );
  const specialCellFieldSet = useMemo(
    () => new Set(selectedCellLocks
      .filter((lock: any) => String(lock?.owner || '').trim() === 'am-special')
      .map((lock: any) => String(lock?.field || '').trim())
      .filter(Boolean)),
    [selectedCellLocks]
  );
  const lockableColumns = useMemo(() => (
    selectedTable?.columns.filter((column) => column !== '编码索引') || []
  ), [selectedTable]);

  const updateLockMeta = (updater: (meta: any) => any) => {
    if (!onUpdateGameState) return;
    onUpdateGameState((prev) => {
      const currentMeta = (prev as any)?.__tableMeta || {};
      const baseMeta = {
        ...currentMeta,
        rowLocks: Array.isArray(currentMeta.rowLocks) ? [...currentMeta.rowLocks] : [],
        cellLocks: Array.isArray(currentMeta.cellLocks) ? [...currentMeta.cellLocks] : []
      };
      const nextMeta = updater(baseMeta);
      return { ...prev, __tableMeta: nextMeta };
    });
  };

  const handleToggleRowLock = () => {
    if (!selectedTable || !selectedAmRowId || !onUpdateGameState) return;
    if (hasSpecialRowLock && !hasManualRowLock) return;
    const sheetId = selectedTable.id;
    const rowId = selectedAmRowId;
    updateLockMeta((meta) => {
      const rowLocks = Array.isArray(meta.rowLocks) ? [...meta.rowLocks] : [];
      const hasManual = rowLocks.some((lock: any) =>
        String(lock?.sheetId || '') === sheetId
        && String(lock?.rowId || '') === rowId
        && String(lock?.owner || '') === 'manual-ui'
      );
      const nextRowLocks = hasManual
        ? rowLocks.filter((lock: any) => !(
            String(lock?.sheetId || '') === sheetId
            && String(lock?.rowId || '') === rowId
            && String(lock?.owner || '') === 'manual-ui'
          ))
        : [
            ...rowLocks,
            {
              sheetId,
              rowId,
              owner: 'manual-ui',
              reason: 'memory-modal',
              createdAt: Date.now()
            }
          ];
      return { ...meta, rowLocks: nextRowLocks };
    });
  };

  const handleToggleCellLock = (field: string) => {
    if (!selectedTable || !selectedAmRowId || !onUpdateGameState) return;
    const normalizedField = String(field || '').trim();
    if (!normalizedField) return;
    if (specialCellFieldSet.has(normalizedField) && !manualCellFieldSet.has(normalizedField)) return;
    const sheetId = selectedTable.id;
    const rowId = selectedAmRowId;
    updateLockMeta((meta) => {
      const cellLocks = Array.isArray(meta.cellLocks) ? [...meta.cellLocks] : [];
      const hasManual = cellLocks.some((lock: any) =>
        String(lock?.sheetId || '') === sheetId
        && String(lock?.rowId || '') === rowId
        && String(lock?.field || '') === normalizedField
        && String(lock?.owner || '') === 'manual-ui'
      );
      const nextCellLocks = hasManual
        ? cellLocks.filter((lock: any) => !(
            String(lock?.sheetId || '') === sheetId
            && String(lock?.rowId || '') === rowId
            && String(lock?.field || '') === normalizedField
            && String(lock?.owner || '') === 'manual-ui'
          ))
        : [
            ...cellLocks,
            {
              sheetId,
              rowId,
              field: normalizedField,
              owner: 'manual-ui',
              reason: 'memory-modal',
              createdAt: Date.now()
            }
          ];
      return { ...meta, cellLocks: nextCellLocks };
    });
  };

  const tableArea = (
    <div className="flex-1 min-h-0 bg-[#0f0f12] p-4 md:p-5 overflow-hidden">
      <div className="grid grid-cols-1 xl:grid-cols-[220px_1fr_300px] gap-3 h-full min-h-0">
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-sm overflow-hidden flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-zinc-800/70">
            <div className="text-[10px] text-zinc-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <Database size={12} /> Sheets
            </div>
            <div className="relative">
              <input
                className="w-full bg-black/40 border border-zinc-800 text-zinc-300 text-[11px] px-2 py-1.5 rounded-sm outline-none focus:border-zinc-600"
                placeholder="筛选表名"
                value={sheetQuery}
                onChange={(event) => setSheetQuery(event.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar p-2 space-y-1">
            {visibleTables.map((table) => {
              const active = selectedTable?.id === table.id;
              return (
                <button
                  key={table.id}
                  onClick={() => setSelectedSheetId(table.id)}
                  className={`w-full text-left px-2 py-2 rounded-sm border transition-colors ${active ? 'bg-purple-900/30 border-purple-700/50 text-purple-200' : 'bg-black/30 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'}`}
                >
                  <div className="text-[11px] font-semibold">{table.label}</div>
                  <div className="text-[9px] font-mono mt-0.5">{table.id} · {table.rows.length}</div>
                </button>
              );
            })}
            {visibleTables.length === 0 && (
              <div className="text-[10px] text-zinc-600 italic p-2">无匹配数据表</div>
            )}
          </div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-sm overflow-hidden flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-zinc-800/70">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="text-[10px] text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                <Table2 size={12} /> {selectedTable?.label || 'Table'}
              </div>
              <div className="text-[10px] text-zinc-600 font-mono">Rows {rowViews.length}/{selectedTable?.rows.length || 0}</div>
            </div>
            <div className="mt-2 relative">
              <Filter size={12} className="absolute left-2 top-1.5 text-zinc-600" />
              <input
                className="w-full bg-black/40 border border-zinc-800 text-zinc-300 text-[11px] pl-7 pr-2 py-1.5 rounded-sm outline-none focus:border-zinc-600"
                placeholder="按当前表内容搜索"
                value={rowQuery}
                onChange={(event) => setRowQuery(event.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            {!selectedTable ? (
              <div className="p-3 text-[10px] text-zinc-600 italic">请先选择一个数据表</div>
            ) : (
              <table className="min-w-full text-[10px]">
                <thead className="sticky top-0 bg-zinc-900/95 border-b border-zinc-800">
                  <tr className="text-zinc-500">
                    <th className="text-left px-2 py-1.5 font-medium w-14">#</th>
                    {selectedTable.columns.map((column) => (
                      <th key={column} className="text-left px-2 py-1.5 font-medium whitespace-nowrap">{column}</th>
                    ))}
                    {showPairColumn && <th className="text-left px-2 py-1.5 font-medium">配对</th>}
                    {showPairColumn && <th className="text-left px-2 py-1.5 font-medium">锁</th>}
                  </tr>
                </thead>
                <tbody>
                  {rowViews.map((rowView, cursor) => {
                    const active = selectedRowCursor === cursor;
                    const pairStatus = resolvePairStatus(rowView.rawIndex);
                    const lockStatus = resolveLockStatus(rowView.row);
                    return (
                      <tr
                        key={`${selectedTable.id}-${rowView.rawIndex}`}
                        className={`border-b border-zinc-900 cursor-pointer ${active ? 'bg-purple-900/20' : 'hover:bg-zinc-900/30'}`}
                        onClick={() => setSelectedRowCursor(cursor)}
                      >
                        <td className="px-2 py-1.5 text-zinc-500 font-mono">{rowView.rawIndex + 1}</td>
                        {selectedTable.columns.map((column) => (
                          <td key={column} className="px-2 py-1.5 text-zinc-300 whitespace-nowrap max-w-[260px] overflow-hidden text-ellipsis">
                            {String(rowView.row[column] ?? '-')}
                          </td>
                        ))}
                        {showPairColumn && (
                          <td className="px-2 py-1.5"><PairStatusBadge status={pairStatus} /></td>
                        )}
                        {showPairColumn && (
                          <td className="px-2 py-1.5"><LockStatusBadge lock={lockStatus} /></td>
                        )}
                      </tr>
                    );
                  })}
                  {rowViews.length === 0 && (
                    <tr>
                      <td className="px-2 py-3 text-zinc-600 italic" colSpan={selectedTable.columns.length + (showPairColumn ? 3 : 1)}>无匹配行</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-sm overflow-hidden flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-zinc-800/70">
            <div className="text-[10px] text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
              <Rows3 size={12} /> Row Detail
            </div>
            <div className="text-[9px] text-zinc-600 font-mono mt-1">
              {selectedTable?.id || '-'}#{selectedRawIndex >= 0 ? selectedRawIndex + 1 : '-'}
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar p-3 space-y-2">
            {!selectedRow ? (
              <div className="text-[10px] text-zinc-600 italic">选择一行查看字段详情</div>
            ) : (
              <>
                {showPairColumn && (
                  <div className="border border-zinc-800/70 bg-black/30 rounded-sm p-2 space-y-2">
                    <div className="text-[9px] uppercase tracking-wide text-zinc-500">Lock Controls</div>
                    {!selectedAmRowId ? (
                      <div className="text-[10px] text-zinc-600">当前行无可识别 AM 编码索引，无法管理锁。</div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[10px] text-zinc-400">AM: <span className="font-mono text-zinc-300">{selectedAmRowId}</span></div>
                          <button
                            type="button"
                            onClick={handleToggleRowLock}
                            disabled={!onUpdateGameState || (hasSpecialRowLock && !hasManualRowLock)}
                            className="px-2 py-1 text-[10px] rounded-sm border border-zinc-700 text-zinc-200 disabled:text-zinc-600 disabled:border-zinc-800 hover:border-zinc-500"
                          >
                            {hasManualRowLock ? '解除行锁' : (hasSpecialRowLock ? 'AM 行锁(只读)' : '锁定行')}
                          </button>
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          行锁拥有者: {selectedRowLocks.length > 0 ? selectedRowLocks.map((lock: any) => String(lock?.owner || 'unknown')).join(', ') : 'none'}
                        </div>
                        <div className="space-y-1">
                          <div className="text-[10px] text-zinc-500">字段锁</div>
                          <div className="max-h-24 overflow-auto custom-scrollbar space-y-1 pr-1">
                            {lockableColumns.map((field) => {
                              const manualLocked = manualCellFieldSet.has(field);
                              const specialLocked = specialCellFieldSet.has(field);
                              const readOnlySpecial = specialLocked && !manualLocked;
                              return (
                                <label key={field} className="flex items-center justify-between gap-2 text-[10px] text-zinc-300">
                                  <span className="truncate">{field}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCellLock(field)}
                                    disabled={!onUpdateGameState || readOnlySpecial}
                                    className="px-1.5 py-0.5 rounded-sm border border-zinc-700 text-zinc-300 disabled:text-zinc-600 disabled:border-zinc-800 hover:border-zinc-500"
                                  >
                                    {manualLocked ? '解锁' : (specialLocked ? 'AM锁' : '加锁')}
                                  </button>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
                {selectedTable?.columns.map((column) => (
                  <div key={column} className="border border-zinc-800/70 bg-black/30 rounded-sm p-2">
                    <div className="text-[9px] uppercase tracking-wide text-zinc-500 mb-1">{column}</div>
                    <div className="text-[11px] text-zinc-200 whitespace-pre-wrap break-all">{String(selectedRow[column] ?? '-')}</div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const footer = (
    <div className="w-full flex items-center justify-between text-[10px] font-mono text-zinc-500">
      <span>Template-driven sheets: {tables.length} / rows: {totalRows}</span>
      <span>AM pairing: {amPairing.paired}/{amPairing.total} · locks: R{lockCount.rowLocks}/C{lockCount.cellLocks}</span>
    </div>
  );

  if (embedded) {
    return (
      <div className="flex flex-col h-full min-h-0">
        {tableArea}
        <div className="shrink-0 px-4 py-2 border-t border-white/5 bg-black/20">{footer}</div>
      </div>
    );
  }

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title="Memory Tables"
      icon={<Brain size={20} />}
      size="xl"
      theme="default"
      footer={footer}
      className="flex flex-col"
    >
      {tableArea}
    </ModalWrapper>
  );
};
