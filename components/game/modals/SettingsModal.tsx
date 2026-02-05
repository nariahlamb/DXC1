import React, { useState, useEffect, useRef } from 'react';
import { X, Settings as SettingsIcon, Save, ArrowLeft, HardDrive, Eye, Cpu, User, Brain, LayoutList, FileJson, List, Server, AlertTriangle, Check, FileUp, FileDown, Shield, Activity, History, Folder, RefreshCw, Trash2, ToggleLeft, ToggleRight, Crown, Type, Sword, MousePointer2, Edit2, Plus, Clock } from 'lucide-react';
import { AppSettings, GameState, SaveSlot, PromptModule, PromptUsage } from '../../../types';
import { DEFAULT_PROMPT_MODULES } from '../../../utils/ai';
import { DEFAULT_SETTINGS } from '../../../hooks/useAppSettings';
import { GAME_SCHEMA_DOCS } from './schemaDocs';

// Sub-components
import { SettingsAIServices } from './settings/SettingsAIServices';
import { SettingsContext } from './settings/SettingsContext';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  avatarUrl: string;
  onSaveSettings: (newSettings: AppSettings) => void;
  onSaveGame: (slotId?: number | string) => void;
  onLoadGame: (slotId: number | string) => void;
  onUpdateAvatar: (url: string) => void;
  onExitGame: () => void;
  gameState: GameState;
  onUpdateGameState: (newState: GameState) => void;
  initialView?: SettingsView;
}

type SettingsView = 'MAIN' | 'PROMPTS' | 'VISUALS' | 'DATA' | 'AI_SERVICES' | 'VARIABLES' | 'MEMORY' | 'SCHEMA' | 'AI_CONTEXT' | 'STORAGE' | 'FULL_LOGS' | 'LIBRARY';

/**
 * Auto-save hook with debounce
 */
const useAutoSave = (data: AppSettings, onSave: (data: AppSettings) => void, delay = 1000) => {
    const [dirty, setDirty] = useState(false);
    const timeoutRef = useRef<number>();

    useEffect(() => {
        if (dirty) {
            timeoutRef.current = window.setTimeout(() => {
                onSave(data);
                setDirty(false);
            }, delay);
        }
        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [data, dirty, delay, onSave]);

    return () => setDirty(true);
};

/**
 * Sidebar navigation item component
 */
const SidebarItem: React.FC<{
    icon: React.ReactNode;
    label: string;
    active: boolean;
    onClick: () => void;
    color: string;
}> = ({ icon, label, active, onClick, color }) => (
    <button
        onClick={onClick}
        className={`w-full p-4 flex items-center gap-3 transition-all rounded-lg
            ${active ? `${color} text-white shadow-lg translate-x-1` : 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-700/50 hover:text-zinc-200'}
        `}
    >
        <span className="text-lg">{icon}</span>
        <span className="uppercase tracking-wider font-medium text-xs">{label}</span>
    </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  avatarUrl,
  onSaveSettings,
  onSaveGame,
  onLoadGame,
  onUpdateAvatar,
  onExitGame,
  gameState,
  onUpdateGameState,
  initialView
}) => {
  const [currentView, setCurrentView] = useState<SettingsView>(initialView || 'MAIN');
  const [formData, setFormData] = useState<AppSettings>(settings);
  const [avatarPreview, setAvatarPreview] = useState(avatarUrl);

  // Prompt Manager States
  const [selectedGroup, setSelectedGroup] = useState<string | null>('系统设定');
  const [activePromptModuleId, setActivePromptModuleId] = useState<string | null>(null);

  // Variable Editor State
  const [variableCategory, setVariableCategory] = useState<string>('角色');
  const [jsonEditText, setJsonEditText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Save & Storage
  const [saveSlots, setSaveSlots] = useState<SaveSlot[]>([]);
  const [autoSlots, setAutoSlots] = useState<SaveSlot[]>([]);
  const [storageItems, setStorageItems] = useState<{key: string, size: number, label: string, type: string, details?: string[]}[]>([]);
  const [storageSummary, setStorageSummary] = useState<{ total: number; cache: number; saves: number; settings: number; api: number }>({
      total: 0, cache: 0, saves: 0, settings: 0, api: 0
  });
  const [contextStats, setContextStats] = useState<{ tokens: number; chars: number; bytes: number }>({
      tokens: 0, chars: 0, bytes: 0
  });
  const [logSearch, setLogSearch] = useState('');
  const [libraryMode, setLibraryMode] = useState<'UI' | 'JSON'>('UI');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-save
  const markDirty = useAutoSave(formData, onSaveSettings);

  // Init Data
  useEffect(() => {
      if(isOpen) {
          setFormData(settings);
          setAvatarPreview(avatarUrl);
          loadSaveSlots();
      }
  }, [isOpen, settings, avatarUrl]);

  const loadSaveSlots = () => {
      const manual: SaveSlot[] = [];
      for(let i=1; i<=3; i++) {
          const raw = localStorage.getItem(`danmachi_save_manual_${i}`);
          if(raw) {
              try {
                  const data = JSON.parse(raw);
                  manual.push({ id: i, type: 'MANUAL', timestamp: data.timestamp, summary: data.summary, data: data.data });
              } catch(e) {}
          }
      }
      setSaveSlots(manual);

      const auto: SaveSlot[] = [];
      for(let i=1; i<=3; i++) {
          const raw = localStorage.getItem(`danmachi_save_auto_${i}`);
          if(raw) {
              try {
                  const data = JSON.parse(raw);
                  auto.push({ id: `auto_${i}`, type: 'AUTO', timestamp: data.timestamp, summary: data.summary, data: data.data });
              } catch(e) {}
          }
      }
      auto.sort((a,b) => b.timestamp - a.timestamp);
      setAutoSlots(auto);
  };

  const scanStorage = () => {
      const items: {key: string, size: number, label: string, type: string, details?: string[]}[] = [];
      const summary = { total: 0, cache: 0, saves: 0, settings: 0, api: 0 };
      for(let i=0; i<localStorage.length; i++) {
          const key = localStorage.key(i);
          if(key && (key.startsWith('danmachi_') || key.startsWith('phantom_'))) {
              const value = localStorage.getItem(key) || '';
              const size = new Blob([value]).size;
              let label = key;
              let type = 'CACHE';
              let details: string[] = [];

              if (key === 'danmachi_settings') {
                  label = '系统设置 (Settings)';
                  type = 'SETTINGS';
                  try {
                      const parsed = JSON.parse(value);
                      const prompts = Array.isArray(parsed.promptModules) ? parsed.promptModules : [];
                      const active = prompts.filter((m: any) => m && m.isActive).length;
                      const contextMods = Array.isArray(parsed.contextConfig?.modules) ? parsed.contextConfig.modules.length : 0;
                      const apiSize = new Blob([JSON.stringify(parsed.aiConfig || {})]).size;
                      details.push('提示词模块: ' + prompts.length + ' (启用 ' + active + ')');
                      details.push('上下文模块: ' + contextMods);
                      details.push('背景: ' + (parsed.backgroundImage ? '已保存' : '未保存'));
                      details.push('API设置: ' + formatBytes(apiSize));
                      summary.api += apiSize;
                  } catch (e) {}
              } else if (key.includes('save_auto')) {
                  label = `自动存档 (Auto Save ${key.split('_').pop()})`;
                  type = 'SAVE_AUTO';
              } else if (key.includes('save_manual')) {
                  label = `手动存档 (Manual Save ${key.split('_').pop()})`;
                  type = 'SAVE_MANUAL';
              }

              if (type === 'SAVE_AUTO' || type === 'SAVE_MANUAL') {
                  try {
                      const parsed = JSON.parse(value);
                      const state = parsed?.data || parsed;
                      const avatar = state?.角色?.头像;
                      const name = state?.角色?.姓名;
                      const level = state?.角色?.等级;
                      if (name) details.push('角色: ' + name);
                      if (level !== undefined) details.push('等级: ' + level);
                      details.push('头像: ' + (avatar ? '已保存' : '无'));
                  } catch (e) {}
              }

              items.push({ key, size, label, type, details: details.length > 0 ? details : undefined });
              summary.total += size;
              if (type === 'CACHE') summary.cache += size;
              if (type === 'SETTINGS') summary.settings += size;
              if (type === 'SAVE_AUTO' || type === 'SAVE_MANUAL') summary.saves += size;
          }
      }
      items.sort((a, b) => a.type.localeCompare(b.type) || a.key.localeCompare(b.key));
      setStorageItems(items);
      setStorageSummary(summary);
  };

  useEffect(() => {
      if (currentView === 'STORAGE') {
          scanStorage();
          refreshContextStats();
      }
  }, [currentView]);

  useEffect(() => {
      if (currentView === 'VARIABLES' && gameState) {
          const data = (gameState as any)[variableCategory];
          setJsonEditText(JSON.stringify(data, null, 4));
          setJsonError(null);
      }
  }, [variableCategory, currentView, gameState]);

  if (!isOpen) return null;

  const handleBack = () => {
      if (currentView === 'MAIN') onClose();
      else setCurrentView('MAIN');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'avatar' | 'bg') => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              const result = reader.result as string;
              if (type === 'avatar') {
                  setAvatarPreview(result);
                  onUpdateAvatar(result);
              } else {
                  setFormData(prev => ({...prev, backgroundImage: result}));
              }
          };
          reader.readAsDataURL(file);
      }
  };

  const handleExportSave = () => {
      const exportData = {
          id: 'export',
          type: 'EXPORT',
          timestamp: Date.now(),
          summary: `Export: ${gameState.角色?.姓名 || 'Player'} - Lv.${gameState.角色?.等级 || '1'}`,
          data: gameState,
          version: '3.0'
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `danmachi_save_${gameState.角色?.姓名 || 'player'}_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  };

  const handleImportSave = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
          try {
              const content = ev.target?.result as string;
              let parsed;
              try {
                  parsed = JSON.parse(content);
              } catch (jsonErr) {
                  throw new Error("文件格式错误 (Invalid JSON)");
              }

              let stateToLoad = parsed.data ? parsed.data : parsed;

              if (stateToLoad.character && !stateToLoad.角色) stateToLoad.角色 = stateToLoad.character;
              if (stateToLoad.inventory && !stateToLoad.背包) stateToLoad.背包 = stateToLoad.inventory;
              if (stateToLoad.worldMap && !stateToLoad.地图) stateToLoad.地图 = stateToLoad.worldMap;
              if (stateToLoad.logs && !stateToLoad.日志) stateToLoad.日志 = stateToLoad.logs;

              const missingFields = [];
              if (!stateToLoad.角色) missingFields.push("角色 (Character)");
              if (!stateToLoad.地图) missingFields.push("地图 (Map)");

              if (missingFields.length > 0) {
                  throw new Error(`存档数据不完整，缺失核心字段:\n${missingFields.join(', ')}`);
              }

              const summary = parsed.summary || stateToLoad.角色?.姓名 || 'Unknown Save';
              const timeStr = parsed.timestamp ? new Date(parsed.timestamp).toLocaleString() : 'Unknown Time';

              if (window.confirm(`确认导入存档？\n\n信息: ${summary}\n时间: ${timeStr}\n\n警告：这将覆盖当前的未保存进度！`)) {
                  onUpdateGameState(stateToLoad);
                  alert("存档导入成功！");
                  onClose();
              }
          } catch(err: any) {
              console.error("Import Error:", err);
              alert("导入失败: " + err.message);
          }
      };
      reader.readAsText(file);
      e.target.value = '';
  };

  const normalizePromptModules = (modules: PromptModule[]) => {
      return modules.map((m, idx) => ({
          id: m.id || `import_${idx}`,
          name: m.name || `未命名模块_${idx + 1}`,
          group: m.group || '未分组',
          usage: (['CORE', 'START', 'MEMORY_S2M', 'MEMORY_M2L'] as PromptUsage[]).includes(m.usage as PromptUsage) ? m.usage : 'CORE',
          isActive: typeof m.isActive === 'boolean' ? m.isActive : true,
          content: typeof m.content === 'string' ? m.content : '',
          order: typeof m.order === 'number' ? m.order : 100
      }));
  };

  const handleExportPrompts = () => {
      const exportData = {
          version: '3.1',
          exportedAt: Date.now(),
          promptModules: formData.promptModules
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `danmachi_prompts_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  };

  const handleImportPrompts = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
          try {
              const content = ev.target?.result as string;
              const parsed = JSON.parse(content);
              const rawModules = Array.isArray(parsed) ? parsed : parsed.promptModules;
              if (!Array.isArray(rawModules)) throw new Error("提示词文件格式错误：未找到 promptModules");
              const normalized = normalizePromptModules(rawModules);
              if (!window.confirm(`确认导入提示词？\n将覆盖当前提示词模块 (${normalized.length} 条)。`)) return;
              setFormData({ ...formData, promptModules: normalized });
              setActivePromptModuleId(null);
              markDirty();
              alert("提示词导入成功！");
          } catch (err: any) {
              alert("提示词导入失败: " + err.message);
          }
      };
      reader.readAsText(file);
      e.target.value = '';
  };

  const formatBytes = (bytes: number, decimals = 2) => {
      if (!+bytes) return '0 B';
      const k = 1024;
      const dm = decimals < 0 ? 0 : decimals;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  };

  const estimateTokens = (text: string) => {
      if (!text) return 0;
      const compact = text.replace(/\s+/g, ' ').trim();
      if (!compact) return 0;
      const cjkCount = (compact.match(/[\u4E00-\u9FFF]/g) || []).length;
      const nonCjk = compact.length - cjkCount;
      return Math.ceil(cjkCount + nonCjk / 4);
  };

  const buildSettingsWithApi = (apiConfig: any | null) => {
      const base = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as AppSettings;
      if (!apiConfig) return { ...base, apiProtectionEnabled: formData.apiProtectionEnabled };
      return { ...base, aiConfig: apiConfig, apiProtectionEnabled: formData.apiProtectionEnabled };
  };

  const cloneDefaultPrompts = () => DEFAULT_PROMPT_MODULES.map(m => ({ ...m }));

  const refreshContextStats = () => {
      try {
          const { assembleFullPrompt } = require('../../../utils/ai');
          const prompt = assembleFullPrompt("（用户输入预览）", gameState, formData);
          setContextStats({
              chars: prompt.length,
              bytes: new Blob([prompt]).size,
              tokens: estimateTokens(prompt)
          });
      } catch (e) {
          setContextStats({ chars: 0, bytes: 0, tokens: 0 });
      }
  };

  const deleteStorageItem = (key: string) => {
      if (confirm(`确定要删除 ${key} 吗？此操作无法撤销。`)) {
          localStorage.removeItem(key);
          setTimeout(scanStorage, 50);
      }
  };

  const clearCache = () => {
      if (!confirm("确定要清除缓存吗？这将删除除存档与设置以外的临时数据。")) return;
      const keysToRemove: string[] = [];
      for(let i=0; i<localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key) continue;
          const isSave = key.includes('save_auto') || key.includes('save_manual');
          const isSettings = key === 'danmachi_settings';
          if ((key.startsWith('danmachi_') || key.startsWith('phantom_')) && !isSave && !isSettings) {
              keysToRemove.push(key);
          }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      setTimeout(scanStorage, 50);
  };

  const clearSaves = () => {
      if (!confirm("确定要清除所有存档吗？此操作不可撤销。")) return;
      const keysToRemove: string[] = [];
      for(let i=0; i<localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.includes('save_auto') || key.includes('save_manual'))) {
              keysToRemove.push(key);
          }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      setTimeout(() => {
          loadSaveSlots();
          scanStorage();
      }, 50);
  };

  const restoreDefaultPrompts = () => {
      if (!confirm("确认恢复默认提示词？这将覆盖当前提示词模块配置。")) return;
      const next = { ...formData, promptModules: cloneDefaultPrompts() };
      setFormData(next);
      onSaveSettings(next);
      alert("提示词已恢复为默认配置。");
  };

  const restoreDefaultSettings = () => {
      if (!confirm("确认恢复默认设置？这将重置界面与上下文配置。")) return;
      const preservedApi = formData.apiProtectionEnabled ? formData.aiConfig : null;
      const next = preservedApi ? buildSettingsWithApi(preservedApi) : buildSettingsWithApi(null);
      setFormData(next);
      onSaveSettings(next);
      alert("设置已恢复为默认配置。");
  };

  const factoryReset = () => {
      if (confirm("⚠️ 危险操作：恢复出厂设置\n\n这将清除所有存档、设置和缓存数据，游戏将重置为初始状态。\n\n确定要继续吗？")) {
          const keepApi = !!formData.apiProtectionEnabled;
          const preservedApi = keepApi ? formData.aiConfig : null;
          const keysToRemove = [];
          for(let i=0; i<localStorage.length; i++) {
              const key = localStorage.key(i);
              if(key && (key.startsWith('danmachi_') || key.startsWith('phantom_'))) {
                  keysToRemove.push(key);
              }
          }
          keysToRemove.forEach(k => localStorage.removeItem(k));
          if (keepApi && preservedApi) {
              const next = buildSettingsWithApi(preservedApi);
              localStorage.setItem('danmachi_settings', JSON.stringify(next));
          }
          alert("数据已清除。页面将刷新。");
          window.location.reload();
      }
  };

  // --- View Renderers ---

  const renderMainMenu = () => (
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <SidebarItem
            icon={<Cpu className="w-5 h-5" />}
            label="API 设置"
            active={currentView === 'AI_SERVICES'}
            onClick={() => setCurrentView('AI_SERVICES')}
            color="bg-purple-600/80"
        />
        <SidebarItem
            icon={<User className="w-5 h-5" />}
            label="提示词设置"
            active={currentView === 'PROMPTS'}
            onClick={() => setCurrentView('PROMPTS')}
            color="bg-blue-600/80"
        />
        <SidebarItem
            icon={<LayoutList className="w-5 h-5" />}
            label="上下文组装"
            active={currentView === 'AI_CONTEXT'}
            onClick={() => setCurrentView('AI_CONTEXT')}
            color="bg-indigo-600/80"
        />
        <SidebarItem
            icon={<FileJson className="w-5 h-5" />}
            label="实时数据结构"
            active={currentView === 'SCHEMA'}
            onClick={() => setCurrentView('SCHEMA')}
            color="bg-cyan-600/80"
        />
        <SidebarItem
            icon={<FileJson className="w-5 h-5" />}
            label="资料库"
            active={currentView === 'LIBRARY'}
            onClick={() => setCurrentView('LIBRARY')}
            color="bg-emerald-600/80"
        />
        <SidebarItem
            icon={<FileJson className="w-5 h-5" />}
            label="变量管理"
            active={currentView === 'VARIABLES'}
            onClick={() => setCurrentView('VARIABLES')}
            color="bg-green-600/80"
        />
        <SidebarItem
            icon={<History className="w-5 h-5" />}
            label="记忆配置"
            active={currentView === 'MEMORY'}
            onClick={() => setCurrentView('MEMORY')}
            color="bg-amber-600/80"
        />
        <SidebarItem
            icon={<Eye className="w-5 h-5" />}
            label="视觉表现 & 交互"
            active={currentView === 'VISUALS'}
            onClick={() => setCurrentView('VISUALS')}
            color="bg-yellow-600/80"
        />
        <SidebarItem
            icon={<List className="w-5 h-5" />}
            label="完整对话流"
            active={currentView === 'FULL_LOGS'}
            onClick={() => setCurrentView('FULL_LOGS')}
            color="bg-slate-500/80"
        />
        <SidebarItem
            icon={<HardDrive className="w-5 h-5" />}
            label="存档管理"
            active={currentView === 'DATA'}
            onClick={() => setCurrentView('DATA')}
            color="bg-zinc-500/80"
        />
        <SidebarItem
            icon={<Server className="w-5 h-5" />}
            label="存储维护"
            active={currentView === 'STORAGE'}
            onClick={() => setCurrentView('STORAGE')}
            color="bg-red-600/80"
        />
        <SidebarItem
            icon={<X className="w-5 h-5" />}
            label="退出游戏"
            active={false}
            onClick={() => {
                if (confirm("返回标题将结束当前游戏进度，未保存的内容将丢失。确定继续？")) {
                    onExitGame();
                }
            }}
            color="bg-red-800/80"
        />
      </div>

      <div className="mt-6 p-4 bg-zinc-800/50 rounded-lg border border-zinc-700/50">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
            <Check className="w-4 h-4 text-green-500" />
            <span>设置已自动保存</span>
        </div>
      </div>
    </div>
  );

  const renderStorageView = () => (
      <div className="flex flex-col h-full animate-in slide-in-from-right-4 duration-300">
          <SectionHeader title="存储维护" icon={<Server />} />
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-zinc-900/30 space-y-4">
              <div className="bg-zinc-800/60 border border-zinc-700/50 p-4 rounded-lg">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-700/50">
                      <div className="flex items-center gap-2">
                          <Activity className="text-zinc-400" size={18} />
                          <h4 className="font-bold text-sm uppercase text-zinc-300">存储与上下文概览</h4>
                      </div>
                      <button
                          onClick={() => { scanStorage(); refreshContextStats(); }}
                          className="text-xs font-mono text-blue-400 hover:text-blue-300"
                      >
                          刷新
                      </button>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      <div className="bg-zinc-900/60 rounded p-3 border border-zinc-700/50">
                          <div className="text-[10px] uppercase text-zinc-500">总计</div>
                          <div className="text-sm font-bold text-zinc-300">{formatBytes(storageSummary.total)}</div>
                      </div>
                      <div className="bg-zinc-900/60 rounded p-3 border border-zinc-700/50">
                          <div className="text-[10px] uppercase text-zinc-500">存档</div>
                          <div className="text-sm font-bold text-zinc-300">{formatBytes(storageSummary.saves)}</div>
                      </div>
                      <div className="bg-zinc-900/60 rounded p-3 border border-zinc-700/50">
                          <div className="text-[10px] uppercase text-zinc-500">设置</div>
                          <div className="text-sm font-bold text-zinc-300">{formatBytes(storageSummary.settings)}</div>
                      </div>
                      <div className="bg-zinc-900/60 rounded p-3 border border-zinc-700/50">
                          <div className="text-[10px] uppercase text-zinc-500">缓存</div>
                          <div className="text-sm font-bold text-zinc-300">{formatBytes(storageSummary.cache)}</div>
                      </div>
                      <div className="bg-zinc-900/60 rounded p-3 border border-zinc-700/50">
                          <div className="text-[10px] uppercase text-zinc-500">API 设置</div>
                          <div className="text-sm font-bold text-zinc-300">{formatBytes(storageSummary.api)}</div>
                      </div>
                      <div className="bg-zinc-900/60 rounded p-3 border border-zinc-700/50">
                          <div className="text-[10px] uppercase text-zinc-500">上下文估算</div>
                          <div className="text-sm font-bold text-zinc-300">{contextStats.tokens} tokens</div>
                          <div className="text-[10px] text-zinc-500">{formatBytes(contextStats.bytes)} · {contextStats.chars} 字符</div>
                      </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between pt-3 border-t border-zinc-700/50">
                      <div className="flex items-center gap-2 text-zinc-400 text-xs">
                          <Shield size={14} className="text-emerald-500" />
                          <span className="font-medium">API 保护</span>
                          <span className="text-[10px] text-zinc-500">启用后，清除全部数据时保留 API 设置</span>
                      </div>
                      <button
                          onClick={() => {
                              setFormData(prev => ({ ...prev, apiProtectionEnabled: !prev.apiProtectionEnabled }));
                              markDirty();
                          }}
                          className={`text-2xl transition-colors ${formData.apiProtectionEnabled ? 'text-emerald-500' : 'text-zinc-500'}`}
                      >
                          {formData.apiProtectionEnabled ? <ToggleRight size={28}/> : <ToggleLeft size={28}/>}
                      </button>
                  </div>
              </div>

              <div className="bg-zinc-800/60 border border-zinc-700/50 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b border-zinc-700/50">
                      <Folder className="text-zinc-400" size={18} />
                      <h4 className="font-bold text-sm uppercase text-zinc-300">快速维护</h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      <button onClick={clearCache} className="py-2 px-3 rounded border border-zinc-600/50 bg-zinc-900/60 hover:bg-zinc-700/50 text-zinc-300 hover:text-white font-medium uppercase tracking-wider transition-colors">清除缓存</button>
                      <button onClick={clearSaves} className="py-2 px-3 rounded border border-zinc-600/50 bg-zinc-900/60 hover:bg-zinc-700/50 text-zinc-300 hover:text-white font-medium uppercase tracking-wider transition-colors">清除存档</button>
                      <button onClick={restoreDefaultPrompts} className="py-2 px-3 rounded border border-zinc-600/50 bg-zinc-900/60 hover:bg-zinc-700/50 text-zinc-300 hover:text-white font-medium uppercase tracking-wider transition-colors">恢复默认提示词</button>
                      <button onClick={restoreDefaultSettings} className="py-2 px-3 rounded border border-zinc-600/50 bg-zinc-900/60 hover:bg-zinc-700/50 text-zinc-300 hover:text-white font-medium uppercase tracking-wider transition-colors">恢复默认设置</button>
                  </div>
              </div>

              <div className="bg-zinc-800/60 border border-zinc-700/50 p-4 rounded-lg">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-700/50">
                      <div className="flex items-center gap-2">
                          <FileJson className="text-zinc-400" size={18} />
                          <h4 className="font-bold text-sm uppercase text-zinc-300">Local Data Explorer</h4>
                      </div>
                      <span className="text-xs font-mono text-zinc-500">Total Items: {storageItems.length}</span>
                  </div>
                  {storageItems.length > 0 ? (
                      <div className="space-y-1">
                          {storageItems.map((item) => (
                              <div key={item.key} className="flex items-center justify-between p-2 bg-zinc-900/60 border border-zinc-700/50 hover:border-blue-500/50 rounded transition-colors group">
                                  <div className="flex flex-col min-w-0 flex-1 mr-2">
                                      <span className="font-bold text-xs truncate text-zinc-300" title={item.key}>{item.label}</span>
                                      <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                                          <span className="font-mono bg-zinc-700/50 px-1 rounded">{item.type}</span>
                                          <span>{formatBytes(item.size)}</span>
                                      </div>
                                      {item.details && item.details.length > 0 && (
                                          <div className="text-[10px] text-zinc-500 mt-1">{item.details.join(' | ')}</div>
                                      )}
                                  </div>
                                  <button onClick={() => deleteStorageItem(item.key)} className="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-900/20 rounded transition-colors" title="删除"><Trash2 size={14} /></button>
                              </div>
                          ))}
                      </div>
                  ) : <div className="text-center py-6 text-zinc-500 italic text-sm">本地存储为空</div>}
              </div>

              <div className="bg-red-900/20 border border-red-800/50 p-4 rounded-lg">
                  <h4 className="font-bold text-red-400 uppercase flex items-center gap-2 mb-3"><AlertTriangle size={18} /> 危险区域</h4>
                  <p className="text-xs text-red-300/80 mb-3 leading-relaxed">执行出厂设置将彻底清除浏览器中保存的所有游戏数据，包括所有进度、设置和自定义内容。操作不可逆。若开启"API 保护"，将保留 API 设置。</p>
                  <button onClick={factoryReset} className="w-full py-2 bg-red-600/80 text-white font-medium uppercase tracking-wider hover:bg-red-500 rounded transition-colors flex items-center justify-center gap-2 text-sm"><RefreshCw size={16} /> 清除全部数据（出厂重置）</button>
              </div>
          </div>
      </div>
  );

  const renderSchemaView = () => (
      <div className="flex flex-col h-full animate-in slide-in-from-right-4 duration-300">
          <SectionHeader title="数据结构参考" icon={<FileJson />} />
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3 bg-zinc-900/30">
              {GAME_SCHEMA_DOCS.map((doc, index) => (
                  <div key={index} className="bg-zinc-800/60 border border-zinc-700/50 rounded-lg overflow-hidden">
                      <div className="bg-zinc-900/60 px-4 py-2 border-b border-zinc-700/50 flex justify-between items-center">
                          <h3 className="font-bold text-sm text-zinc-300 uppercase">{doc.title}</h3>
                          <code className="hidden md:block text-xs bg-zinc-700/50 text-zinc-400 px-2 py-0.5 rounded font-mono">{doc.path}</code>
                      </div>
                      <div className="p-3">
                          <p className="text-xs text-zinc-500 mb-2 italic border-l-2 border-cyan-500 pl-2">{doc.desc}</p>
                          <div className="bg-zinc-950 p-2 rounded overflow-x-auto"><pre className="text-[10px] font-mono text-emerald-400 leading-relaxed">{JSON.stringify(doc.structure, null, 2)}{doc.itemStructure && `\n\n[Array Item Structure]:\n${JSON.stringify(doc.itemStructure, null, 2)}`}</pre></div>
                      </div>
                  </div>
              ))}
          </div>
      </div>
  );

  const renderPromptsView = () => {
      const groups: Record<string, PromptModule[]> = {};
      formData.promptModules.forEach(m => {
          if (!groups[m.group]) groups[m.group] = [];
          groups[m.group].push(m);
      });

      const handleAddModule = () => {
          const newId = `custom_${Date.now()}`;
          const newModule: PromptModule = {
              id: newId, name: '新模块', group: '自定义', usage: 'CORE', isActive: true, content: '请输入提示词内容...', order: 100
          };
          setFormData({ ...formData, promptModules: [...formData.promptModules, newModule] });
          setActivePromptModuleId(newId);
          markDirty();
      };

      const handleDeleteModule = (id: string) => {
          if (confirm("确定要删除此模块吗？")) {
              const newModules = formData.promptModules.filter(m => m.id !== id);
              setFormData({ ...formData, promptModules: newModules });
              if (activePromptModuleId === id) setActivePromptModuleId(null);
              markDirty();
          }
      };

      return (
          <div className="flex flex-col md:flex-row h-full animate-in slide-in-from-right-4 duration-300 overflow-hidden">
              <div className="w-full md:w-1/3 border-r border-zinc-700/50 bg-zinc-800/60 overflow-y-auto custom-scrollbar flex flex-col">
                  <div className="p-3 border-b border-zinc-700/50 bg-zinc-900/60 flex justify-between items-center">
                      <h4 className="font-bold uppercase text-zinc-300 text-xs flex items-center gap-2">
                          <User size={14} /> 提示词模块
                      </h4>
                      <div className="flex items-center gap-1">
                          <button onClick={handleExportPrompts} className="p-1 hover:bg-zinc-700 rounded text-zinc-400"><FileDown size={14}/></button>
                          <button onClick={() => promptFileInputRef.current?.click()} className="p-1 hover:bg-zinc-700 rounded text-zinc-400"><FileUp size={14}/></button>
                          <button onClick={handleAddModule} className="p-1 hover:bg-zinc-700 rounded text-blue-400"><Plus size={16}/></button>
                      </div>
                  </div>
                  <input type="file" ref={promptFileInputRef} className="hidden" accept=".json" onChange={handleImportPrompts} />
                  <div className="flex-1 p-2 space-y-3">
                      {Object.entries(groups).map(([groupName, mods]) => (
                          <div key={groupName} className="space-y-1">
                              <div className="px-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">{groupName}</div>
                              {mods.sort((a,b) => a.order - b.order).map(mod => (
                                  <div
                                      key={mod.id}
                                      onClick={() => setActivePromptModuleId(mod.id)}
                                      className={`p-2.5 border rounded cursor-pointer transition-all text-xs flex justify-between items-center group
                                          ${activePromptModuleId === mod.id
                                              ? 'bg-blue-600/20 border-blue-500/50'
                                              : 'bg-zinc-800/50 border-zinc-700/50 hover:border-blue-400/50'
                                          }
                                      `}
                                  >
                                      <div>
                                          <div className={`font-bold ${activePromptModuleId === mod.id ? 'text-blue-300' : 'text-zinc-300'}`}>{mod.name}</div>
                                          <div className="text-[10px] text-zinc-500 font-mono">{mod.usage}</div>
                                      </div>
                                      <button
                                          onClick={(e) => {
                                              e.stopPropagation();
                                              const newModules = formData.promptModules.map(m =>
                                                  m.id === mod.id ? { ...m, isActive: !m.isActive } : m
                                              );
                                              setFormData({ ...formData, promptModules: newModules });
                                              markDirty();
                                          }}
                                          className={`${mod.isActive ? 'text-emerald-400' : 'text-zinc-600'}`}
                                      >
                                          {mod.isActive ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                                      </button>
                                  </div>
                              ))}
                          </div>
                      ))}
                  </div>
              </div>

              <div className="flex-1 bg-zinc-900/80 flex flex-col h-full overflow-hidden">
                  {activePromptModuleId ? (() => {
                      const activeMod = formData.promptModules.find(m => m.id === activePromptModuleId);
                      if (!activeMod) return null;

                      const updateField = (key: keyof PromptModule, val: any) => {
                          const newModules = formData.promptModules.map(m =>
                              m.id === activeMod.id ? { ...m, [key]: val } : m
                          );
                          setFormData({ ...formData, promptModules: newModules });
                          markDirty();
                      };

                      return (
                          <>
                              <div className="p-4 border-b border-zinc-700/50 bg-zinc-800/60 shadow-sm z-10 space-y-2">
                                  <div className="flex justify-between items-center">
                                      <span className="text-xs text-zinc-500 font-mono">ID: {activeMod.id}</span>
                                      <button onClick={() => handleDeleteModule(activeMod.id)} className="text-red-400 hover:bg-red-900/20 p-1 rounded"><Trash2 size={14}/></button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-3">
                                      <div>
                                          <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">名称 Name</label>
                                          <input
                                              type="text"
                                              value={activeMod.name}
                                              onChange={(e) => updateField('name', e.target.value)}
                                              className="w-full border-b border-zinc-600/50 text-sm font-medium bg-zinc-900/50 outline-none focus:border-blue-500/50 px-1 py-1"
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">分组 Group</label>
                                          <input
                                              type="text"
                                              value={activeMod.group}
                                              onChange={(e) => updateField('group', e.target.value)}
                                              className="w-full border-b border-zinc-600/50 text-sm font-medium bg-zinc-900/50 outline-none focus:border-blue-500/50 px-1 py-1"
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">排序 Order</label>
                                          <input
                                              type="number"
                                              value={activeMod.order}
                                              onChange={(e) => updateField('order', parseInt(e.target.value))}
                                              className="w-full border-b border-zinc-600/50 text-sm font-medium bg-zinc-900/50 outline-none focus:border-blue-500/50 px-1 py-1"
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">用途 Usage</label>
                                          <select
                                              value={activeMod.usage}
                                              onChange={(e) => updateField('usage', e.target.value as PromptUsage)}
                                              className="w-full border-b border-zinc-600/50 text-sm bg-zinc-900/50 outline-none px-1 py-1"
                                          >
                                              <option value="CORE">CORE</option>
                                              <option value="START">START</option>
                                              <option value="MEMORY_S2M">MEMORY_S2M</option>
                                              <option value="MEMORY_M2L">MEMORY_M2L</option>
                                          </select>
                                      </div>
                                  </div>
                              </div>
                              <div className="flex-1 relative">
                                  <textarea
                                      className="w-full h-full p-4 bg-zinc-950/50 text-emerald-400 font-mono text-xs outline-none resize-none custom-scrollbar leading-relaxed"
                                      value={activeMod.content}
                                      onChange={(e) => updateField('content', e.target.value)}
                                      spellCheck={false}
                                  />
                              </div>
                          </>
                      );
                  })() : (
                      <div className="flex flex-col items-center justify-center h-full text-zinc-500">
                          <Edit2 size={40} className="mb-3 opacity-30" />
                          <p className="text-xs font-medium uppercase">Select a module to edit</p>
                      </div>
                  )}
              </div>
          </div>
      );
  };

  const renderMemoryView = () => (
      <div className="space-y-4 animate-in slide-in-from-right-4 duration-300 overflow-y-auto custom-scrollbar p-4">
          <SectionHeader title="记忆配置" icon={<History />} />
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg space-y-4">
              <div className="p-3 bg-blue-900/20 border-l-4 border-blue-500/50 text-sm text-blue-300/80">
                  注意：记忆功能的提示词已统一迁移至「提示词设置」中管理。
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="col-span-1 md:col-span-2">
                      <label className="block text-xs font-bold uppercase mb-2 text-zinc-400">即时记忆容量 (Instant Limit)</label>
                      <div className="flex items-center gap-3">
                          <input type="range" min="4" max="50" value={formData.memoryConfig?.instantLimit || 10} onChange={(e) => {
                              setFormData({...formData, memoryConfig: { ...formData.memoryConfig, instantLimit: parseInt(e.target.value) }});
                              markDirty();
                          }} className="flex-1" />
                          <span className="font-mono font-bold text-lg text-zinc-300">{formData.memoryConfig?.instantLimit || 10}</span>
                      </div>
                  </div>
                  <div>
                      <label className="block text-xs font-bold uppercase mb-2 text-zinc-400">短期记忆条数限制</label>
                      <input type="number" min="0" max="50" value={formData.memoryConfig?.shortTermLimit || 10} onChange={(e) => {
                          setFormData({...formData, memoryConfig: { ...formData.memoryConfig, shortTermLimit: parseInt(e.target.value) || 10 }});
                          markDirty();
                      }} className="w-full bg-zinc-900/60 border border-zinc-600/50 rounded p-2 font-mono text-sm text-zinc-300" />
                  </div>
                  <div>
                      <label className="block text-xs font-bold uppercase mb-2 text-zinc-400">中期记忆条目限制</label>
                      <input type="number" min="0" max="20" value={formData.memoryConfig?.mediumTermLimit || 5} onChange={(e) => {
                          setFormData({...formData, memoryConfig: { ...formData.memoryConfig, mediumTermLimit: parseInt(e.target.value) || 5 }});
                          markDirty();
                      }} className="w-full bg-zinc-900/60 border border-zinc-600/50 rounded p-2 font-mono text-sm text-zinc-300" />
                  </div>
              </div>
          </div>
      </div>
  );

  const renderDataView = () => (
    <div className="space-y-4 animate-in slide-in-from-right-4 duration-300 overflow-y-auto custom-scrollbar pb-6">
        <SectionHeader title="存档管理" icon={<HardDrive />} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
                 <h4 className="font-bold text-xs uppercase text-zinc-400 border-b border-zinc-700/50 pb-1 mb-2">自动存档</h4>
                 {autoSlots.length > 0 ? autoSlots.map(slot => (
                     <div key={slot.id} className="flex items-center gap-2 bg-zinc-900/60 border border-zinc-700/50 p-2 text-xs rounded opacity-90 hover:opacity-100 hover:border-blue-500/50 transition-all">
                         <Clock size={14} className="text-zinc-500" />
                         <div className="flex-1 min-w-0"><div className="font-medium truncate text-zinc-300">{slot.summary}</div><div className="text-zinc-500 text-[10px]">{new Date(slot.timestamp).toLocaleString()}</div></div>
                         <button onClick={() => { onLoadGame(slot.id); onClose(); }} className="text-blue-400 hover:text-blue-300 font-medium text-[10px]">读取</button>
                     </div>
                 )) : <div className="text-zinc-500 text-xs italic py-2">暂无自动存档</div>}
            </div>
            <div className="space-y-2">
                 <h4 className="font-bold text-xs uppercase text-zinc-400 border-b border-zinc-700/50 pb-1 mb-2">手动存档</h4>
                 {[1, 2, 3].map(id => {
                     const slot = saveSlots.find(s => s.id === id);
                     return (
                         <div key={id} className="flex items-center gap-2 bg-zinc-800/60 border border-zinc-700/50 p-3 rounded hover:border-zinc-500/50 transition-colors">
                             <div className="font-display text-lg w-6 text-zinc-500 text-center">{id}</div>
                             <div className="flex-1 min-w-0">{slot ? ( <><div className="font-medium text-sm truncate text-zinc-300">{slot.summary}</div><div className="text-xs text-zinc-500">{new Date(slot.timestamp).toLocaleString()}</div></> ) : ( <div className="text-zinc-500 italic text-xs">空槽位</div> )}</div>
                             <button onClick={() => { onSaveGame(id); loadSaveSlots(); }} className="bg-zinc-700/60 text-zinc-200 px-2 py-1 text-xs font-medium uppercase hover:bg-emerald-600/50 rounded transition-colors">保存</button>
                             {slot && ( <button onClick={() => { onLoadGame(id); onClose(); }} className="bg-zinc-800/60 border border-zinc-600/50 text-zinc-200 px-2 py-1 text-xs font-medium uppercase hover:bg-blue-600/50 rounded transition-colors">读取</button> )}
                         </div>
                     );
                 })}
            </div>
        </div>
        <div className="mt-4 pt-4 border-t border-zinc-700/50">
            <h4 className="font-bold text-xs uppercase text-zinc-400 border-b border-zinc-700/50 pb-2 mb-3 flex items-center gap-2"><FileJson size={14} /> 备份与迁移</h4>
            <div className="flex gap-3">
                <button onClick={handleExportSave} className="flex-1 flex flex-col items-center justify-center p-4 border border-dashed border-zinc-600/50 hover:border-zinc-400 hover:bg-zinc-800/60 rounded-lg transition-all group"><FileDown size={24} className="mb-2 text-zinc-500 group-hover:text-zinc-300" /><span className="font-medium uppercase text-xs text-zinc-400">导出当前存档</span><span className="text-[10px] text-zinc-600">下载 .json</span></button>
                <div onClick={() => fileInputRef.current?.click()} className="flex-1 flex flex-col items-center justify-center p-4 border border-dashed border-zinc-600/50 hover:border-blue-500/50 hover:bg-blue-900/20 rounded-lg transition-all group cursor-pointer"><FileUp size={24} className="mb-2 text-zinc-500 group-hover:text-blue-400" /><span className="font-medium uppercase text-xs text-zinc-400 group-hover:text-blue-300">导入存档</span><span className="text-[10px] text-zinc-600">读取 .json</span><input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleImportSave}/></div>
            </div>
        </div>
    </div>
  );

  const renderVariablesView = () => (
        <div className="space-y-4 animate-in slide-in-from-right-4 duration-300 h-full flex flex-col p-4">
            <SectionHeader title="变量调试" icon={<FileJson />} />
            <div className="flex flex-col md:flex-row gap-3">
                <select
                    value={variableCategory}
                    onChange={(val) => setVariableCategory((val.target as HTMLSelectElement).value)}
                    className="w-full md:w-56 bg-zinc-800/60 border border-zinc-700/50 rounded p-2 text-sm text-zinc-300 font-mono"
                >
                    <option value="角色">角色 (Character)</option>
                    <option value="背包">背包 (Inventory)</option>
                    <option value="世界">世界 (World)</option>
                    <option value="社交">社交 (Social)</option>
                    <option value="任务">任务 (Tasks)</option>
                    <option value="剧情">剧情 (Story)</option>
                    <option value="眷族">眷族 (Familia)</option>
                    <option value="战斗">战斗 (Combat)</option>
                    <option value="战利品">战利品仓库</option>
                    <option value="公共战利品">公共战利品</option>
                    <option value="手机">手机 (Phone)</option>
                    <option value="记忆">记忆 (Memory)</option>
                    <option value="地图">地图 (Map)</option>
                </select>
                <button
                    onClick={() => {
                        try {
                            const parsed = JSON.parse(jsonEditText);
                            onUpdateGameState({ ...gameState, [variableCategory]: parsed });
                            setJsonError(null);
                            alert("变量已更新");
                        } catch (e: any) {
                            setJsonError(e.message);
                        }
                    }}
                    className="bg-blue-600/80 text-white px-4 py-2 text-sm font-medium uppercase hover:bg-blue-500 rounded transition-colors flex items-center justify-center gap-2"
                >
                    <Save className="w-4 h-4 inline" /> 应用修改
                </button>
            </div>
            <div className="flex-1 border border-zinc-700/50 bg-zinc-950/80 rounded relative overflow-hidden">
                <textarea value={jsonEditText} onChange={(e) => setJsonEditText(e.target.value)} className="w-full h-full bg-zinc-950/50 text-emerald-400 font-mono text-xs p-3 outline-none resize-none custom-scrollbar" spellCheck="false" />
                {jsonError && <div className="absolute bottom-0 left-0 w-full bg-red-900/90 text-white p-2 text-xs font-mono">ERROR: {jsonError}</div>}
            </div>
        </div>
  );

  const renderVisualsView = () => (
      <div className="space-y-4 animate-in slide-in-from-right-4 duration-300 overflow-y-auto custom-scrollbar p-4 pb-10">
          <SectionHeader title="视觉表现 & 交互" icon={<Eye />} />

          {(() => {
              const isUnlimited = formData.chatLogLimit === null;
              return (
                  <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
                      <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                          <LayoutList size={14} /> 聊天楼层显示
                      </h4>
                      <div className="flex items-center justify-between p-3 bg-zinc-900/60 border border-zinc-700/50 mb-3 rounded">
                          <div>
                              <h5 className="font-medium text-sm text-zinc-200">限制渲染条数</h5>
                              <p className="text-[10px] text-zinc-500">默认只渲染最后 30 条聊天楼层，可切换为无限制。</p>
                          </div>
                          <button
                              onClick={() => {
                                  setFormData(prev => ({...prev, chatLogLimit: isUnlimited ? 30 : null}));
                                  markDirty();
                              }}
                              className={`text-2xl transition-colors ${isUnlimited ? 'text-zinc-600' : 'text-emerald-500'}`}
                          >
                              {isUnlimited ? <ToggleLeft size={32}/> : <ToggleRight size={32}/>}
                          </button>
                      </div>
                      <div className="flex items-center gap-3">
                          <input
                              type="number"
                              min="1"
                              max="500"
                              disabled={isUnlimited}
                              value={isUnlimited ? '' : (formData.chatLogLimit ?? 30)}
                              onChange={(e) => {
                                  setFormData({...formData, chatLogLimit: parseInt(e.target.value) || 30});
                                  markDirty();
                              }}
                              className="w-28 bg-zinc-900/60 border border-zinc-600/50 rounded p-2 font-mono text-sm text-zinc-300 disabled:opacity-50"
                          />
                          <span className="text-xs text-zinc-500">条 / 设为无限制可显示全部历史楼层</span>
                      </div>
                  </div>
              );
          })()}

          {/* AI Streaming Toggle */}
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
              <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                  <Activity size={14} /> 消息流式传输 (Streaming)
              </h4>
              <div className="flex items-center justify-between p-3 bg-zinc-900/60 border border-zinc-700/50 rounded">
                  <div>
                      <h5 className="font-medium text-sm text-zinc-200">启用打字机效果</h5>
                      <p className="text-[10px] text-zinc-500">开启后，AI 回复将实时显示生成过程。</p>
                  </div>
                  <button
                      onClick={() => {
                          setFormData(prev => ({...prev, enableStreaming: !prev.enableStreaming}));
                          markDirty();
                      }}
                      className={`text-2xl transition-colors ${formData.enableStreaming ? 'text-purple-500' : 'text-zinc-600'}`}
                  >
                      {formData.enableStreaming ? <ToggleRight size={32}/> : <ToggleLeft size={32}/>}
                  </button>
              </div>
          </div>

          {/* Combat UI Toggle */}
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
              <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                  <Sword size={14} /> 战斗 UI 设置
              </h4>
              <div className="flex items-center justify-between p-3 bg-zinc-900/60 border border-zinc-700/50 rounded">
                  <div>
                      <h5 className="font-medium text-sm text-zinc-200">启用图形化战斗界面</h5>
                      <p className="text-[10px] text-zinc-500">开启后，遭遇战斗时会显示可视化的状态面板。</p>
                  </div>
                  <button
                      onClick={() => {
                          setFormData(prev => ({...prev, enableCombatUI: !prev.enableCombatUI}));
                          markDirty();
                      }}
                      className={`text-2xl transition-colors ${formData.enableCombatUI ? 'text-emerald-500' : 'text-zinc-600'}`}
                  >
                      {formData.enableCombatUI ? <ToggleRight size={32}/> : <ToggleLeft size={32}/>}
                  </button>
              </div>
          </div>

          {/* Action Options Toggle */}
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
              <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                  <MousePointer2 size={14} /> 智能行动推荐
              </h4>
              <div className="flex items-center justify-between p-3 bg-zinc-900/60 border border-zinc-700/50 rounded">
                  <div>
                      <h5 className="font-medium text-sm text-zinc-200">启用行动选项建议</h5>
                      <p className="text-[10px] text-zinc-500">AI 将在每次回复末尾提供 3-5 个具体的行动建议。</p>
                  </div>
                  <button
                      onClick={() => {
                          setFormData(prev => ({...prev, enableActionOptions: !prev.enableActionOptions}));
                          markDirty();
                      }}
                      className={`text-2xl transition-colors ${formData.enableActionOptions ? 'text-blue-500' : 'text-zinc-600'}`}
                  >
                      {formData.enableActionOptions ? <ToggleRight size={32}/> : <ToggleLeft size={32}/>}
                  </button>
              </div>
          </div>

          {/* Font Size */}
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
              <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                  <Type size={14} /> 字体设置 (Font Size)
              </h4>
              <div className="flex gap-3">
                  {['small', 'medium', 'large'].map((size) => (
                      <button
                          key={size}
                          onClick={() => {
                              setFormData(prev => ({...prev, fontSize: size as any}));
                              markDirty();
                          }}
                          className={`flex-1 py-2.5 border text-xs font-display uppercase tracking-wider rounded transition-colors
                              ${formData.fontSize === size
                                  ? 'bg-zinc-700 text-white border-zinc-500'
                                  : 'bg-zinc-900/60 text-zinc-500 border-zinc-700/50 hover:border-zinc-500 hover:text-zinc-200'
                              }
                          `}
                      >
                          {size}
                      </button>
                  ))}
              </div>
          </div>

          {/* Write Word Count Config */}
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
              <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                  <Type size={14} /> 字数要求 (Word Count)
              </h4>
              <div className="flex items-center justify-between p-3 bg-zinc-900/60 border border-zinc-700/50 mb-3 rounded">
                  <div>
                      <h5 className="font-medium text-sm text-zinc-200">启用字数要求</h5>
                      <p className="text-[10px] text-zinc-500">AI 会检查日志字数，不足则提示补充。</p>
                  </div>
                  <button
                      onClick={() => {
                          setFormData(prev => ({
                              ...prev,
                              writingConfig: {
                                  ...prev.writingConfig,
                                  enableWordCountRequirement: !prev.writingConfig.enableWordCountRequirement
                              }
                          }));
                          markDirty();
                      }}
                      className={`text-2xl transition-colors ${formData.writingConfig?.enableWordCountRequirement ? 'text-emerald-500' : 'text-zinc-600'}`}
                  >
                      {formData.writingConfig?.enableWordCountRequirement ? <ToggleRight size={32}/> : <ToggleLeft size={32}/>}
                  </button>
              </div>
              <div className="flex items-center gap-3">
                  <input
                      type="number"
                      min="1"
                      max="5000"
                      disabled={!formData.writingConfig?.enableWordCountRequirement}
                      value={formData.writingConfig?.requiredWordCount ?? 800}
                      onChange={(e) => {
                          setFormData(prev => ({
                              ...prev,
                              writingConfig: {
                                  ...prev.writingConfig,
                                  requiredWordCount: parseInt(e.target.value) || 800
                              }
                          }));
                          markDirty();
                      }}
                      className="w-28 bg-zinc-900/60 border border-zinc-600/50 rounded p-2 font-mono text-sm text-zinc-300 disabled:opacity-50"
                  />
                  <span className="text-xs text-zinc-500">字 (默认 800)</span>
              </div>
          </div>

          {/* Write Narrative Perspective Config */}
          <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg">
              <h4 className="font-bold uppercase text-zinc-400 mb-3 flex items-center gap-2 text-xs">
                  <User size={14} /> 写作人称管理 (Narrative Perspective)
              </h4>
              <div className="flex items-center justify-between p-3 bg-zinc-900/60 border border-zinc-700/50 mb-3 rounded">
                  <div>
                      <h5 className="font-medium text-sm text-zinc-200">启用写作人称管理</h5>
                      <p className="text-[10px] text-zinc-500">AI 根据选定的人称模式调整叙述风格。</p>
                  </div>
                  <button
                      onClick={() => {
                          setFormData(prev => ({
                              ...prev,
                              writingConfig: {
                                  ...prev.writingConfig,
                                  enableNarrativePerspective: !prev.writingConfig?.enableNarrativePerspective
                              }
                          }));
                          markDirty();
                      }}
                      className={`text-2xl transition-colors ${formData.writingConfig?.enableNarrativePerspective ? 'text-emerald-500' : 'text-zinc-600'}`}
                  >
                      {formData.writingConfig?.enableNarrativePerspective ? <ToggleRight size={32}/> : <ToggleLeft size={32}/>}
                  </button>
              </div>
              <div className="flex items-center gap-2">
                  {['first', 'second', 'third'].map((perspective) => (
                      <button
                          key={perspective}
                          onClick={() => {
                              setFormData(prev => ({
                                  ...prev,
                                  writingConfig: {
                                      ...prev.writingConfig,
                                      narrativePerspective: perspective as any
                                  }
                              }));
                              markDirty();
                              }}
                          className={`px-3 py-2 border text-xs font-display uppercase tracking-wider rounded transition-colors
                              ${formData.writingConfig?.narrativePerspective === perspective
                                  ? 'bg-zinc-700 text-white border-zinc-500'
                                  : 'bg-zinc-900/60 text-zinc-500 border-zinc-700/50 hover:border-zinc-500 hover:text-zinc-200'
                              }
                          `}
                      >
                          {perspective === 'first' ? '第一人称' : perspective === 'second' ? '第二人称' : '第三人称'}
                      </button>
                  ))}
                  <span className="text-xs text-zinc-500 ml-1">默认第三人称</span>
              </div>
          </div>

          {/* Avatar & Background */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg flex flex-col items-center">
                  <h4 className="font-bold uppercase text-zinc-400 mb-3 text-xs">Player Avatar</h4>
                  <div className="w-40 h-40 bg-zinc-900/60 border-2 border-zinc-600/50 mb-3 overflow-hidden relative group rounded-lg">
                      <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-zinc-900/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <span className="text-zinc-200 font-medium text-xs uppercase">Change Image</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, 'avatar')}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                  </div>
              </div>

              <div className="bg-zinc-800/60 p-4 border border-zinc-700/50 rounded-lg flex flex-col items-center">
                  <h4 className="font-bold uppercase text-zinc-400 mb-3 text-xs">Game Background</h4>
                  <div className="w-full h-32 bg-zinc-900/60 border-2 border-zinc-600/50 mb-3 overflow-hidden relative group rounded-lg">
                      {formData.backgroundImage ? (
                          <img src={formData.backgroundImage} alt="BG" className="w-full h-full object-cover" />
                      ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs uppercase">No Custom Background</div>
                      )}
                      <div className="absolute inset-0 bg-zinc-900/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <span className="text-zinc-200 font-medium text-xs uppercase">Change Background</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, 'bg')}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                  </div>
                  <button
                    onClick={() => {
                        setFormData(prev => ({...prev, backgroundImage: ''}));
                        markDirty();
                    }}
                    className="text-red-400 text-xs underline hover:text-red-300"
                  >
                      Reset to Default
                  </button>
              </div>
          </div>
      </div>
  );

  const renderFullLogsView = () => {
      const keyword = logSearch.trim().toLowerCase();
      const visibleLogs = gameState.日志.filter(log => {
          if (!keyword) return true;
          return `${log.sender} ${log.text}`.toLowerCase().includes(keyword);
      });
      return (
          <div className="space-y-4 animate-in slide-in-from-right-4 duration-300 h-full flex flex-col p-4">
              <SectionHeader title="完整对话流" icon={<List />} />
              <div className="p-0">
                  <input
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="搜索：角色名 / 关键词..."
                      className="w-full md:w-80 bg-zinc-800/60 border border-zinc-700/50 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-500/50 rounded text-zinc-300 placeholder-zinc-600"
                  />
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                  <div className="space-y-2">
                      {visibleLogs.length > 0 ? visibleLogs.map((log, idx) => (
                          <div key={log.id || idx} className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg">
                              <div className="flex justify-between items-center text-[10px] text-zinc-500 uppercase font-mono mb-2">
                                  <span>{log.sender || 'Unknown'}</span>
                                  <span>{log.gameTime || (log.turnIndex !== undefined ? `Turn ${log.turnIndex}` : 'No Time')}</span>
                              </div>
                              <div className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                                  {log.text}
                              </div>
                          </div>
                      )) : (
                          <div className="text-zinc-500 text-xs italic text-center py-8">暂无记录</div>
                      )}
                  </div>
              </div>
          </div>
      );
  };

  const renderLibraryView = () => {
      const mapData = gameState.地图;
      const macro = mapData?.macroLocations || [];
      const mid = mapData?.midLocations || [];
      const small = mapData?.smallLocations || [];
      const dungeonStructure = mapData?.dungeonStructure || [];
      const dungeonNodes = (mapData?.surfaceLocations || []).filter((l: any) => (l.floor || 0) > 0);
      return (
          <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
              <SectionHeader title="资料库" icon={<FileJson />} />
              <div className="flex items-center gap-2 px-4">
                  <button
                      onClick={() => setLibraryMode('UI')}
                      className={`px-3 py-1.5 text-xs font-medium uppercase border rounded transition-colors ${libraryMode === 'UI' ? 'bg-zinc-700 text-zinc-200 border-zinc-500' : 'bg-zinc-800/60 text-zinc-500 border-zinc-700/50 hover:border-zinc-500'}`}
                  >
                      UI 模式
                  </button>
                  <button
                      onClick={() => setLibraryMode('JSON')}
                      className={`px-3 py-1.5 text-xs font-medium uppercase border rounded transition-colors ${libraryMode === 'JSON' ? 'bg-zinc-700 text-zinc-200 border-zinc-500' : 'bg-zinc-800/60 text-zinc-500 border-zinc-700/50 hover:border-zinc-500'}`}
                  >
                      变量结构
                  </button>
              </div>
              {libraryMode === 'JSON' ? (
                  <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg mx-4">
                      <div className="text-xs font-bold uppercase text-zinc-400 mb-2">完整变量结构 (Map)</div>
                      <pre className="text-[10px] text-zinc-300 font-mono bg-zinc-950/50 border border-zinc-700/50 p-3 max-h-[70vh] overflow-auto whitespace-pre-wrap rounded">
                          {JSON.stringify({ 地图: mapData }, null, 2)}
                      </pre>
                  </div>
              ) : (
              <div className="space-y-4 px-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-zinc-500 uppercase font-bold text-[10px]">大地图</div>
                          <div className="text-xl font-display text-zinc-200">{macro.length}</div>
                      </div>
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-zinc-500 uppercase font-bold text-[10px]">中地点</div>
                          <div className="text-xl font-display text-zinc-200">{mid.length}</div>
                      </div>
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-zinc-500 uppercase font-bold text-[10px]">小地点</div>
                          <div className="text-xl font-display text-zinc-200">{small.length}</div>
                      </div>
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-zinc-500 uppercase font-bold text-[10px]">地下城层段</div>
                          <div className="text-xl font-display text-zinc-200">{dungeonStructure.length}</div>
                      </div>
                  </div>
                  <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg space-y-2 text-xs text-zinc-400">
                      <div className="font-medium text-zinc-300">上下文插入条件</div>
                      <div>• 大地图/中地点：常驻上下文，输出名称/坐标/描述/大小/建筑清单。</div>
                      <div>• 小地点：仅当角色进入对应小地点时，才插入完整布局、房间与家具。</div>
                      <div>• 地下城：仅当玩家输入包含地图关键词且明确写出"第N层/ N层"，并且 N = 当前楼层时插入该层完整地图。</div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-2">大地图</div>
                          <div className="max-h-64 overflow-auto space-y-2 custom-scrollbar">
                              {macro.length === 0 && <div className="text-zinc-500 italic">暂无数据</div>}
                              {macro.map(item => (
                                  <div key={item.id} className="border border-zinc-700/50 p-2 rounded">
                                      <div className="font-medium text-zinc-300">{item.name}</div>
                                      <div className="text-[10px] text-zinc-500">坐标: {item.coordinates?.x}, {item.coordinates?.y}</div>
                                      <div className="text-[10px] text-zinc-500">规模: {item.size?.width ?? '-'} × {item.size?.height ?? '-'} {item.size?.unit || 'm'}</div>
                                      <div className="text-[10px] text-zinc-500">建筑: {item.buildings?.length || 0}</div>
                                      {item.description && <div className="text-[10px] text-zinc-400 mt-1">{item.description}</div>}
                                  </div>
                              ))}
                          </div>
                      </div>
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-2">中地点</div>
                          <div className="max-h-64 overflow-auto space-y-2 custom-scrollbar">
                              {mid.length === 0 && <div className="text-zinc-500 italic">暂无数据</div>}
                              {mid.map(item => (
                                  <div key={item.id} className="border border-zinc-700/50 p-2 rounded">
                                      <div className="font-medium text-zinc-300">{item.name}</div>
                                      <div className="text-[10px] text-zinc-500">归属: {macro.find(m => m.id === item.parentId)?.name || item.parentId}</div>
                                      <div className="text-[10px] text-zinc-500">坐标: {item.coordinates?.x}, {item.coordinates?.y}</div>
                                      <div className="text-[10px] text-zinc-500">建筑: {item.buildings?.length || 0}</div>
                                      {item.description && <div className="text-[10px] text-zinc-400 mt-1">{item.description}</div>}
                                  </div>
                              ))}
                          </div>
                      </div>
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-2">小地点</div>
                          <div className="max-h-64 overflow-auto space-y-2 custom-scrollbar">
                              {small.length === 0 && <div className="text-zinc-500 italic">暂无数据</div>}
                              {small.map(item => (
                                  <div key={item.id} className="border border-zinc-700/50 p-2 rounded">
                                      <div className="font-medium text-zinc-300">{item.name}</div>
                                      <div className="text-[10px] text-zinc-500">归属: {mid.find(m => m.id === item.parentId)?.name || item.parentId}</div>
                                      {item.description && <div className="text-[10px] text-zinc-400 mt-1">{item.description}</div>}
                                  </div>
                              ))}
                          </div>
                      </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-2">地下城结构</div>
                          <div className="max-h-64 overflow-auto space-y-2 custom-scrollbar">
                              {dungeonStructure.length === 0 && <div className="text-zinc-500 italic">暂无数据</div>}
                              {dungeonStructure.map((layer, idx) => (
                                  <div key={idx} className="border border-zinc-700/50 p-2 rounded">
                                      <div className="font-medium text-zinc-300">{layer.name}</div>
                                      <div className="text-[10px] text-zinc-500">楼层: {layer.floorStart} - {layer.floorEnd}</div>
                                      <div className="text-[10px] text-zinc-500">危险度: {layer.dangerLevel}</div>
                                      {layer.description && <div className="text-[10px] text-zinc-400 mt-1">{layer.description}</div>}
                                  </div>
                              ))}
                          </div>
                      </div>
                      <div className="bg-zinc-800/60 border border-zinc-700/50 p-3 rounded-lg text-xs">
                          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-2">地下城节点统计</div>
                          <div className="text-[10px] text-zinc-400 mb-2">已记录节点: {dungeonNodes.length}</div>
                          <div className="max-h-64 overflow-auto space-y-2 custom-scrollbar">
                              {dungeonNodes.slice(0, 40).map((node: any) => (
                                  <div key={node.id} className="border border-zinc-700/50 p-2 rounded">
                                      <div className="font-medium text-zinc-300">{node.name}</div>
                                      <div className="text-[10px] text-zinc-500">楼层: {node.floor}</div>
                                      <div className="text-[10px] text-zinc-500">坐标: {node.coordinates?.x}, {node.coordinates?.y}</div>
                                  </div>
                              ))}
                              {dungeonNodes.length > 40 && <div className="text-[10px] text-zinc-500">… 还有 {dungeonNodes.length - 40} 条</div>}
                          </div>
                      </div>
                  </div>
              </div>
              )}
          </div>
      );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-0 md:p-4 animate-in fade-in duration-300">
      <div className="w-full h-full md:h-[85vh] bg-zinc-900/95 relative shadow-2xl overflow-hidden flex flex-col md:flex-row md:border md:border-zinc-700/50 rounded-lg">

         {/* Sidebar Navigation */}
         <div className="w-full md:w-20 lg:w-24 bg-zinc-950/80 flex md:flex-col items-center justify-between md:justify-start px-2 md:px-0 md:py-4 gap-2 md:gap-4 md:border-r md:border-zinc-700/50 z-10 shrink-0 h-14 md:h-auto border-b border-zinc-700/50">
            <SettingsIcon className="text-zinc-300 animate-spin-slow w-5 h-5 md:w-7 md:h-7" />
            <div className="md:hidden text-zinc-400 font-display text-sm uppercase tracking-wider">设置</div>
            {currentView !== 'MAIN' && (
                <button onClick={handleBack} className="text-zinc-400 hover:text-white transition-colors p-1.5 md:bg-zinc-800/50 rounded-full md:mb-2">
                    <ArrowLeft size={20} />
                </button>
            )}
            <button onClick={onClose} className="md:hidden text-zinc-400"><X size={20}/></button>
            <div className="hidden md:block flex-1 w-px bg-zinc-800/50" />
            <div className="hidden md:block text-zinc-500 font-display text-sm uppercase tracking-wider vertical-rl pb-2" style={{ writingMode: 'vertical-rl' }}>系统配置</div>
         </div>

         {/* Content Area */}
         <div className="flex-1 flex flex-col relative bg-zinc-900/80 text-zinc-200 overflow-hidden h-full">
             <div className="hidden md:flex bg-zinc-950/80 text-zinc-300 p-3 justify-between items-center border-b border-zinc-700/50 z-20 shrink-0">
                 <h2 className="text-lg font-display uppercase tracking-wider truncate">{currentView === 'SCHEMA' ? 'SCHEMA / CONTEXT' : currentView}</h2>
                 <button onClick={onClose} className="hover:text-red-400 transition-colors"><X size={22} /></button>
             </div>
             <div className="flex-1 p-0 md:p-6 overflow-y-auto custom-scrollbar w-full">
                {currentView === 'MAIN' && renderMainMenu()}
                {currentView === 'PROMPTS' && renderPromptsView()}
                {currentView === 'VISUALS' && renderVisualsView()}
                {currentView === 'DATA' && renderDataView()}
                {currentView === 'STORAGE' && renderStorageView()}
                {currentView === 'VARIABLES' && renderVariablesView()}
                {currentView === 'MEMORY' && renderMemoryView()}
                {currentView === 'SCHEMA' && renderSchemaView()}
                {currentView === 'FULL_LOGS' && renderFullLogsView()}
                {currentView === 'LIBRARY' && renderLibraryView()}
                {currentView === 'AI_SERVICES' && (
                    <SettingsAIServices
                        formData={formData}
                        setFormData={(next) => {
                            setFormData(prev => {
                                const resolved = typeof next === 'function' ? next(prev) : next;
                                return resolved;
                            });
                            markDirty();
                        }}
                        onSave={(newAiConfig) => {
                            const next = { ...formData, aiConfig: newAiConfig };
                            setFormData(next);
                            onSaveSettings(next);
                        }}
                    />
                )}
                {currentView === 'AI_CONTEXT' && (
                    <SettingsContext
                        settings={formData}
                        onUpdate={(newSettings) => {
                            setFormData(newSettings);
                            markDirty();
                        }}
                        gameState={gameState}
                        onUpdateGameState={onUpdateGameState}
                    />
                )}
             </div>
         </div>
      </div>
    </div>
  );
};

const SectionHeader = ({ title, icon }: any) => (
    <div className="flex items-center gap-3 border-b border-zinc-700/50 pb-3 mb-1 pt-2 px-4 md:px-0">
        <div className="text-zinc-500">{icon}</div>
        <h3 className="text-xl md:text-2xl font-display uppercase text-zinc-300">{title}</h3>
    </div>
);
