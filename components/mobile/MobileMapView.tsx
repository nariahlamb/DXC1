
import React, { useState, useRef, useEffect } from 'react';
import { Target, Plus, Minus, Layers, Eye, EyeOff, Map as MapIcon, Info, X, ChevronDown, ListTodo, BookOpen, Clock, GitBranch, ScrollText } from 'lucide-react';
import { WorldMapData, GeoPoint, Confidant, MapMidLocation, MapSmallLocation, Task, StoryState } from '../../types';
import { LocalMapSVG } from '../game/map/LocalMapSVG';
import { useMapRender } from '../game/map/hooks/useMapRender';
import { computeZoomAnchor } from '../../utils/mapMath';

interface MobileMapViewProps {
  worldMap: WorldMapData;
  currentPos: GeoPoint;
  playerName: string;
  confidants: Confidant[];
  floor: number;
  location?: string;
  tasks?: Task[];
  story?: StoryState;
  onDeleteTask?: (id: string) => void;
}

const TasksComponent: React.FC<{ tasks: Task[], onDeleteTask?: (id: string) => void }> = ({ tasks, onDeleteTask }) => {
    const [filter, setFilter] = useState<'ACTIVE' | 'COMPLETED' | 'FAILED'>('ACTIVE');
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    const filtered = tasks.filter(t => {
        if (filter === 'ACTIVE') return t.状态 === 'active';
        if (filter === 'COMPLETED') return t.状态 === 'completed';
        if (filter === 'FAILED') return t.状态 === 'failed';
        return true;
    });

    const getFilterLabel = (f: string) => {
        if (f === 'ACTIVE') return '进行中';
        if (f === 'COMPLETED') return '已完成';
        if (f === 'FAILED') return '失败';
        return f;
    };

    if (selectedTask) {
        return (
            <div className="h-full bg-[#050a14] p-4 overflow-y-auto">
                <button onClick={() => setSelectedTask(null)} className="mb-4 text-xs flex items-center gap-2 text-zinc-400">
                    <X size={16} /> 返回列表
                </button>
                <div className="bg-[#f0e6d2] text-[#4a3b32] p-6 shadow-xl relative min-h-[400px]">
                    <h2 className="text-2xl font-display uppercase tracking-tighter border-b-2 border-[#8b7e66] pb-2 mb-4">{selectedTask.标题}</h2>
                    <div className="flex gap-4 text-xs font-bold mb-6 text-[#786c5e]">
                        <span>等级: {selectedTask.评级}</span>
                        <span>截止: {selectedTask.截止时间 || "无"}</span>
                    </div>
                    <div className="mb-6">
                        <h4 className="font-bold uppercase tracking-widest text-[#8b7e66] mb-2 text-xs">描述</h4>
                        <p className="leading-relaxed text-sm whitespace-pre-wrap">{selectedTask.描述}</p>
                    </div>
                    <div className="bg-[#e6dbc4] p-3 border border-[#cfc4ad] mb-6">
                        <h4 className="font-bold uppercase tracking-widest text-[#8b7e66] mb-1 text-xs">奖励</h4>
                        <p className="font-bold">{selectedTask.奖励}</p>
                    </div>
                    {selectedTask.日志 && selectedTask.日志.length > 0 && (
                        <div className="border-t-2 border-[#8b7e66] pt-4">
                            <h4 className="font-bold uppercase tracking-widest text-[#8b7e66] mb-3 text-xs">历史记录</h4>
                            <div className="space-y-2">
                                {selectedTask.日志.map((log, idx) => (
                                    <div key={idx} className="flex gap-2 text-xs">
                                        <span className="font-mono text-[#8b7e66] bg-[#ded3be] px-1">{log.时间戳}</span>
                                        <span>{log.内容}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col bg-[#0a0c10]">
            <div className="flex border-b border-white/5 bg-[#0e1217]">
                {['ACTIVE', 'COMPLETED', 'FAILED'].map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f as any)}
                        className={`flex-1 py-3 text-[10px] font-bold uppercase transition-colors ${filter === f ? 'bg-accent-gold text-surface-base' : 'text-content-muted hover:text-content-primary'}`}
                    >
                        {getFilterLabel(f)}
                    </button>
                ))}
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {filtered.map(t => (
                    <div
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className={`p-3 border-l-4 cursor-pointer bg-[#151921] border-zinc-700 active:bg-zinc-800 transition-all rounded-r`}
                    >
                        <div className="font-bold text-xs text-slate-200 truncate mb-1">{t.标题}</div>
                        <div className="flex justify-between text-[10px] text-zinc-500">
                            <span className={`px-1 border rounded-sm ${t.评级 === 'S' ? 'border-yellow-500 text-yellow-500' : 'border-zinc-600'}`}>{t.评级}</span>
                            <span>{t.奖励}</span>
                        </div>
                    </div>
                ))}
                {filtered.length === 0 && (
                    <div className="text-center py-10 text-zinc-600 text-xs">无任务</div>
                )}
            </div>
        </div>
    );
};

const StoryComponent: React.FC<{ story: StoryState }> = ({ story }) => {
    const safeStory = story || {
        主线: { 当前卷数: 1, 当前篇章: "Unknown", 当前阶段: "Unknown", 关键节点: "Unknown", 节点状态: "Unknown" },
        引导: { 当前目标: "暂无目标" },
        时间轴: {},
        路线: { 是否正史: true, 偏移度: 0 },
        待触发: [],
        里程碑: []
    };

    return (
        <div className="h-full bg-[#0a0c10] overflow-y-auto custom-scrollbar p-6">
            <div className="space-y-8">
                <div className="text-center">
                    <BookOpen size={32} className="text-green-600 mx-auto mb-2" />
                    <h2 className="text-[10px] text-zinc-500 uppercase tracking-[0.5em] mb-1">Vol.{safeStory.主线?.当前卷数}</h2>
                    <h1 className="text-2xl font-display uppercase text-white">{safeStory.主线?.当前篇章}</h1>
                </div>

                <div className="bg-[#151921] border-l-2 border-green-600 p-4 rounded-r">
                    <div className="flex items-center gap-2 text-green-500 font-bold uppercase tracking-wider text-[10px] mb-2">
                        <Target size={12} /> 当前目标
                    </div>
                    <div className="text-sm text-white font-bold leading-relaxed">{safeStory.引导?.当前目标}</div>
                    {(safeStory.引导 as any)?.行动提示 && <div className="text-xs text-zinc-500 mt-2">{(safeStory.引导 as any).行动提示}</div>}
                </div>

                <div className="bg-[#151921] border border-white/5 p-4 rounded">
                    <div className="text-zinc-400 uppercase tracking-widest text-[10px] mb-3 font-bold flex items-center gap-2">
                        <Clock size={12} /> 里程碑
                    </div>
                    <div className="space-y-3">
                        {(safeStory.里程碑 || []).map((m: any, i: number) => (
                            <div key={i} className="flex gap-3 border-b border-white/5 pb-2 last:border-0 text-xs">
                                <span className="text-green-500 font-mono shrink-0">{m.时间}</span>
                                <span className="text-zinc-300">{m.事件}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const MobileMapView: React.FC<MobileMapViewProps> = (props) => {
  const [activeTab, setActiveTab] = useState<'MAP' | 'QUESTS' | 'STORY'>('MAP');

  // Zoom & Pan State (Keep existing Map Logic)
  const [scale, setScale] = useState(0.35);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [viewMode, setViewMode] = useState<'macro' | 'mid' | 'small'>('macro');
  const [activeMid, setActiveMid] = useState<MapMidLocation | null>(null);
  const [activeSmall, setActiveSmall] = useState<MapSmallLocation | null>(null);
  const [selectedMacroId, setSelectedMacroId] = useState<string | null>(null);
  const [selectedMidId, setSelectedMidId] = useState<string | null>(null);
  const [selectedSmallId, setSelectedSmallId] = useState<string | null>(null);
  const [layoutScale, setLayoutScale] = useState(1);
  const [layoutOffset, setLayoutOffset] = useState({ x: 0, y: 0 });
  const [layoutDragging, setLayoutDragging] = useState(false);
  const [layoutDragStart, setLayoutDragStart] = useState({ x: 0, y: 0 });
  const [showLayers, setShowLayers] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [showFloorSelect, setShowFloorSelect] = useState(false);
  const [viewingFloor, setViewingFloor] = useState(props.floor);
  const [selectedLocation, setSelectedLocation] = useState<any>(null);
  const [touchMoved, setTouchMoved] = useState(false);
  const [showTerritories, setShowTerritories] = useState(true);
  const [showNPCs, setShowNPCs] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layoutContainerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef({ x: 0, y: 0 });

  // Map Logic Helpers (Minimally copied for brevity, assume similar implementation to before but wrapped)
  const mapData = props.worldMap || { config: { width: 10000, height: 10000 }, factions: [], territories: [], terrain: [], routes: [], surfaceLocations: [], dungeonStructure: [], macroLocations: [], midLocations: [], smallLocations: [] };
  const isLayoutView = viewingFloor === 0 && ((viewMode === 'small' && !!activeSmall?.layout) || (viewMode === 'mid' && !!activeMid?.layout));

  // Re-implement core map effects only
  useEffect(() => {
      setViewingFloor(props.floor);
      // Auto-view resolve logic...
      if (props.floor !== 0) { setViewMode('macro'); setActiveMid(null); setActiveSmall(null); }
      // Center player
      setTimeout(() => {
          if (containerRef.current) {
              const { clientWidth, clientHeight } = containerRef.current;
              setOffset({ x: -props.currentPos.x * 0.35 + clientWidth / 2, y: -props.currentPos.y * 0.35 + clientHeight / 2 });
          }
      }, 100);
  }, [props.floor, props.location]);

  useMapRender({
      enabled: activeTab === 'MAP' && !isLayoutView,
      canvasRef,
      containerRef,
      mapData,
      floor: viewingFloor,
      scale,
      offset,
      showTerritories,
      showNPCs,
      showPlayer: viewingFloor === props.floor || viewingFloor === 0,
      showLabels: true,
      currentPos: props.currentPos,
      confidants: props.confidants
  });

  // Touch Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (isLayoutView) {
          setLayoutDragging(true);
          setLayoutDragStart({ x: e.touches[0].clientX - layoutOffset.x, y: e.touches[0].clientY - layoutOffset.y });
      } else {
          setIsDragging(true);
          setDragStart({ x: e.touches[0].clientX - offset.x, y: e.touches[0].clientY - offset.y });
      }
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      setTouchMoved(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartRef.current.x;
      const dy = e.touches[0].clientY - touchStartRef.current.y;
      if (Math.hypot(dx, dy) > 6) setTouchMoved(true);

      if (isLayoutView && layoutDragging) {
          setLayoutOffset({ x: e.touches[0].clientX - layoutDragStart.x, y: e.touches[0].clientY - layoutDragStart.y });
      } else if (!isLayoutView && isDragging) {
          setOffset({ x: e.touches[0].clientX - dragStart.x, y: e.touches[0].clientY - dragStart.y });
      }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
      setIsDragging(false);
      setLayoutDragging(false);
      if (!touchMoved && activeTab === 'MAP' && !isLayoutView) {
          // Click detection logic
      }
  };

  return (
    <div className="w-full h-full flex bg-[#050a14]">
        {/* Sidebar Tabs (PC Style) */}
        <div className="w-14 bg-[#0a0c10] border-r border-white/5 flex flex-col items-center py-4 gap-4 z-20 shrink-0">
             <button onClick={() => setActiveTab('MAP')} className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${activeTab === 'MAP' ? 'bg-blue-600 text-white shadow-lg' : 'text-zinc-500 hover:text-white bg-white/5'}`}>
                 <MapIcon size={20} />
             </button>
             <button onClick={() => setActiveTab('QUESTS')} className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${activeTab === 'QUESTS' ? 'bg-amber-600 text-white shadow-lg' : 'text-zinc-500 hover:text-white bg-white/5'}`}>
                 <ListTodo size={20} />
             </button>
             <button onClick={() => setActiveTab('STORY')} className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${activeTab === 'STORY' ? 'bg-emerald-600 text-white shadow-lg' : 'text-zinc-500 hover:text-white bg-white/5'}`}>
                 <BookOpen size={20} />
             </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 relative overflow-hidden">
            {activeTab === 'MAP' && (
                <div className="w-full h-full relative">
                    {/* Simplified Map View for Mobile - Reusing existing render logic structure */}
                    {isLayoutView ? (
                        <div className="w-full h-full bg-black flex items-center justify-center text-zinc-500 text-xs">
                            {/* Layout View Placeholder/Implementation */}
                            <div
                                ref={layoutContainerRef}
                                className="w-full h-full"
                                onTouchStart={handleTouchStart}
                                onTouchMove={handleTouchMove}
                                onTouchEnd={handleTouchEnd}
                            >
                                <LocalMapSVG
                                    layout={(activeSmall || activeMid)?.layout!}
                                    layoutWidth={800}
                                    layoutHeight={600}
                                    unit={10}
                                />
                            </div>
                        </div>
                    ) : (
                        <div
                            ref={containerRef}
                            className="w-full h-full bg-[#050a14] touch-none"
                            onTouchStart={handleTouchStart}
                            onTouchMove={handleTouchMove}
                            onTouchEnd={handleTouchEnd}
                        >
                            <canvas ref={canvasRef} className="w-full h-full block" />
                        </div>
                    )}

                    {/* Simple Layer/Floor Controls */}
                    <div className="absolute top-4 left-4 flex gap-2">
                        <button onClick={() => setShowFloorSelect(!showFloorSelect)} className="bg-black/60 backdrop-blur text-white px-3 py-1 rounded-full text-xs border border-white/10 flex items-center gap-2">
                            {viewingFloor === 0 ? "欧拉丽" : `地下${viewingFloor}层`} <ChevronDown size={12}/>
                        </button>
                    </div>
                    {showFloorSelect && (
                        <div className="absolute top-12 left-4 bg-zinc-900 border border-zinc-700 rounded w-32 max-h-48 overflow-y-auto z-50">
                            <button onClick={() => {setViewingFloor(0); setShowFloorSelect(false);}} className="w-full text-left px-3 py-2 text-xs text-white border-b border-white/5">欧拉丽</button>
                            {[1,2,3,4,5].map(f => (
                                <button key={f} onClick={() => {setViewingFloor(f); setShowFloorSelect(false);}} className="w-full text-left px-3 py-2 text-xs text-zinc-400 border-b border-white/5">地下{f}层</button>
                            ))}
                        </div>
                    )}
                </div>
            )}
            {activeTab === 'QUESTS' && <TasksComponent tasks={props.tasks || []} onDeleteTask={props.onDeleteTask} />}
            {activeTab === 'STORY' && <StoryComponent story={props.story} />}
        </div>
    </div>
  );
};
