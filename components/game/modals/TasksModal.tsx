import React, { useState } from 'react';
import { ListTodo, CheckCircle2, Circle, AlertCircle, Clock, ScrollText, History, Trash2, Crosshair, MapPin } from 'lucide-react';
import { Task } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface TasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  onDeleteTask?: (id: string) => void;
}

type TaskFilter = 'ACTIVE' | 'COMPLETED' | 'FAILED';

export const TasksModal: React.FC<TasksModalProps> = ({ isOpen, onClose, tasks = [], onDeleteTask }) => {
  const [filter, setFilter] = useState<TaskFilter>('ACTIVE');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const filteredTasks = tasks.filter(t => {
      if (filter === 'ACTIVE') return t.状态 === 'active';
      if (filter === 'COMPLETED') return t.状态 === 'completed';
      if (filter === 'FAILED') return t.状态 === 'failed';
      return true;
  });

  // Auto-select first task when filter changes or modal opens
  React.useEffect(() => {
      if (filteredTasks.length > 0 && !selectedTask) {
          setSelectedTask(filteredTasks[0]);
      } else if (filteredTasks.length > 0 && selectedTask && !filteredTasks.find(t => t.id === selectedTask.id)) {
          // If current selected task is not in filtered list, select first one
          setSelectedTask(filteredTasks[0]);
      }
  }, [filter, filteredTasks.length, isOpen]);

  const getGradeColor = (grade: string) => {
      switch(grade) {
          case 'SSS':
          case 'SS':
          case 'S': return 'text-yellow-400 border-yellow-500/50 bg-yellow-900/20 shadow-[0_0_5px_rgba(234,179,8,0.4)]';
          case 'A': return 'text-red-400 border-red-500/50 bg-red-900/20';
          case 'B': return 'text-blue-400 border-blue-500/50 bg-blue-900/20';
          default: return 'text-zinc-400 border-zinc-700 bg-zinc-900/20';
      }
  };

  const handleDelete = () => {
      if (selectedTask && onDeleteTask && (selectedTask.状态 === 'completed' || selectedTask.状态 === 'failed')) {
          if (confirm("Delete this quest record?")) {
              onDeleteTask(selectedTask.id);
              setSelectedTask(null);
          }
      }
  };

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Guild Requests"
        icon={<ListTodo size={20} />}
        size="l"
        theme="guild"
        noBodyPadding
    >
        <div className="flex flex-col md:flex-row h-full">
            {/* Left Panel: Task List */}
            <div className="w-full md:w-1/3 border-b md:border-b-0 md:border-r border-amber-500/20 bg-black/20 shrink-0 flex flex-col h-[40vh] md:h-full">
                {/* Filter Tabs */}
                <div className="flex border-b border-amber-500/20 shrink-0">
                    {['ACTIVE', 'COMPLETED', 'FAILED'].map(f => (
                        <button
                            key={f}
                            onClick={() => { setFilter(f as TaskFilter); setSelectedTask(null); }}
                            className={clsx(
                                "flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-all",
                                filter === f 
                                    ? "bg-amber-500/10 text-amber-400 border-b-2 border-amber-500 shadow-[inset_0_-4px_8px_rgba(245,158,11,0.15)]" 
                                    : "text-zinc-500 hover:text-zinc-300 hover:bg-white/5 border-b-2 border-transparent"
                            )}
                        >
                            {f}
                        </button>
                    ))}
                </div>
                
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                    {filteredTasks.length > 0 ? filteredTasks.map(task => (
                        <div 
                            key={task.id}
                            onClick={() => setSelectedTask(task)}
                            className={clsx(
                                "p-3 border cursor-pointer transition-all group relative overflow-hidden",
                                selectedTask?.id === task.id 
                                    ? "bg-amber-900/20 border-amber-500/50 text-amber-100 shadow-[0_0_8px_rgba(245,158,11,0.15)]" 
                                    : "bg-black/20 border-white/5 text-zinc-400 hover:border-amber-500/30 hover:bg-white/5"
                            )}
                        >
                            {selectedTask?.id === task.id && (
                                <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" />
                            )}
                            <div className="flex justify-between items-start mb-1 pl-2">
                                <h4 className="font-display uppercase truncate text-sm tracking-wide">
                                    {task.标题}
                                </h4>
                                <span className={clsx("text-[10px] font-mono px-1.5 py-0.5 border rounded-sm", getGradeColor(task.评级))}>
                                    {task.评级}
                                </span>
                            </div>
                            <div className="flex items-center gap-3 text-[10px] pl-2 opacity-70">
                                {task.状态 === 'completed' && <span className="flex items-center gap-1 text-green-400"><CheckCircle2 size={10} /> Completed</span>}
                                {task.状态 === 'failed' && <span className="flex items-center gap-1 text-red-400"><AlertCircle size={10} /> Failed</span>}
                                {task.状态 === 'active' && <span className="flex items-center gap-1 text-amber-400 animate-pulse"><Circle size={10} /> In Progress</span>}
                                
                                <span className="truncate border-l border-white/10 pl-2 ml-auto font-mono text-amber-200/70">{task.奖励}</span>
                            </div>
                        </div>
                    )) : (
                        <div className="flex flex-col items-center justify-center py-20 opacity-30">
                            <ListTodo size={40} className="mb-2 text-zinc-500" />
                            <div className="text-[10px] font-mono uppercase text-zinc-500">No Records</div>
                        </div>
                    )}
                </div>
            </div>

            {/* Right Panel: Task Details */}
            <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar relative bg-gradient-to-br from-transparent to-amber-900/5 h-full">
                {/* Holographic Grid Background */}
                <div className="absolute inset-0 pointer-events-none opacity-[0.03]" 
                     style={{ backgroundImage: `linear-gradient(rgba(245, 158, 11, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(245, 158, 11, 0.3) 1px, transparent 1px)`, backgroundSize: '40px 40px' }}
                />

                {selectedTask ? (
                    <div className="relative z-10 max-w-3xl mx-auto animate-in fade-in slide-in-from-right-4 duration-300">
                        {/* Header */}
                        <div className="border-b border-amber-500/20 pb-4 mb-6 flex justify-between items-start">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className={clsx("text-xs font-bold px-2 py-0.5 rounded-sm border", getGradeColor(selectedTask.评级))}>
                                        GRADE {selectedTask.评级}
                                    </span>
                                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                                        ID: {selectedTask.id.substring(0,8)}
                                    </span>
                                </div>
                                <h2 className="text-3xl md:text-4xl font-display uppercase tracking-wider text-amber-50 text-shadow-sm">
                                    {selectedTask.标题}
                                </h2>
                            </div>
                            <div className="text-right">
                                 <div className={clsx("text-sm font-bold uppercase tracking-widest px-3 py-1 border", 
                                    selectedTask.状态 === 'active' ? 'border-amber-500 text-amber-400 bg-amber-900/20' : 
                                    selectedTask.状态 === 'completed' ? 'border-green-500 text-green-400 bg-green-900/20' : 
                                    'border-red-500 text-red-400 bg-red-900/20'
                                 )}>
                                    {selectedTask.状态}
                                 </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                             {/* Description */}
                            <div className="md:col-span-2 space-y-4">
                                <div>
                                    <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-500 mb-2">
                                        <Crosshair size={14} /> Mission Objective
                                    </h4>
                                    <div className="bg-black/30 border border-amber-500/10 p-4 text-sm text-zinc-300 leading-relaxed font-serif">
                                        {selectedTask.描述}
                                    </div>
                                </div>
                                
                                {/* Deadline */}
                                <div className="flex items-center gap-4 text-xs text-zinc-400 bg-white/5 p-2 rounded-sm border border-white/5">
                                    <span className="flex items-center gap-1.5"><Clock size={14} className="text-amber-500"/> Deadline: <span className="text-white font-mono">{selectedTask.截止时间 || "None"}</span></span>
                                    <span className="flex items-center gap-1.5"><MapPin size={14} className="text-amber-500"/> Location: <span className="text-white font-mono">Unknown</span></span>
                                </div>
                            </div>

                            {/* Rewards */}
                            <div className="bg-amber-900/10 border border-amber-500/20 p-4 h-fit">
                                 <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400 mb-3">
                                    <Circle size={12} fill="currentColor" /> Bounty
                                </h4>
                                <div className="text-xl font-display text-white mb-1">
                                    {selectedTask.奖励}
                                </div>
                                <div className="text-[10px] text-amber-200/50 uppercase tracking-widest">
                                    Upon Completion
                                </div>
                            </div>
                        </div>

                        {/* History Logs */}
                        {selectedTask.日志 && selectedTask.日志.length > 0 && (
                            <div className="border-t border-amber-500/10 pt-6">
                                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-500 mb-4">
                                    <History size={14}/> Operation Log
                                </h4>
                                <div className="space-y-3 relative before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-zinc-800">
                                    {selectedTask.日志.map((log, idx) => (
                                        <div key={idx} className="flex gap-4 relative pl-4">
                                            <div className="absolute left-0 top-1.5 w-[11px] h-[11px] rounded-full bg-black border-2 border-zinc-700" />
                                            <div className="flex flex-col">
                                                <span className="text-[10px] font-mono text-amber-500/80 mb-0.5">{log.时间戳}</span>
                                                <span className="text-xs text-zinc-300">{log.内容}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Footer Actions */}
                        <div className="mt-8 flex justify-end">
                            {onDeleteTask && selectedTask.状态 !== 'active' && (
                                <button 
                                    onClick={handleDelete}
                                    className="flex items-center gap-2 text-red-400 hover:text-red-300 border border-red-900/50 hover:bg-red-900/20 px-4 py-2 text-xs font-bold uppercase transition-colors rounded-sm"
                                >
                                    <Trash2 size={14} /> Delete Record
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full opacity-30">
                        <div className="w-24 h-24 border-2 border-amber-900/50 rounded-full flex items-center justify-center mb-4">
                            <ListTodo size={48} className="text-amber-700" />
                        </div>
                        <span className="font-display text-xl uppercase tracking-widest text-amber-900">Awaiting Selection</span>
                    </div>
                )}
            </div>
        </div>
    </ModalWrapper>
  );
};