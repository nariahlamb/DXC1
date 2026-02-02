import React from 'react';
import { MessageCircle, Users, ScrollText, Heart, ChevronRight, Zap } from 'lucide-react';
import type { Confidant, ForumPost } from '../../../../types';
import { getAvatarColor } from '../../../../utils/uiUtils';

type ChatType = 'private' | 'group' | 'public';

export interface CommsThreadItem {
  id: string;
  title: string;
  preview: string;
  unread?: number;
  type: ChatType;
}

interface CommsHubViewProps {
  focusContacts?: Confidant[];
  threadItems?: CommsThreadItem[];
  forumPreview?: ForumPost[];
  onOpenThread?: (id: string, type: ChatType) => void;
  onSelectContact?: (contact: Confidant) => void;
  onOpenForum?: () => void;
  onOpenForumPost?: (postId: string) => void;
}

const SectionTitle = ({ icon: Icon, label, action, actionLabel }: any) => (
  <div className="flex items-center justify-between mb-3 px-1">
    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-zinc-500">
      <Icon size={14} className="text-zinc-400" />
      <span>{label}</span>
    </div>
    {action && (
      <button onClick={action} className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-0.5 transition-colors">
        {actionLabel} <ChevronRight size={12} />
      </button>
    )}
  </div>
);

export const CommsHubView: React.FC<CommsHubViewProps> = ({
  focusContacts = [],
  threadItems = [],
  forumPreview = [],
  onOpenThread,
  onSelectContact,
  onOpenForum,
  onOpenForumPost
}) => {
  return (
    <div className="w-full h-full flex flex-col bg-transparent text-zinc-200">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/5 flex items-center gap-2 bg-gradient-to-r from-zinc-900/90 to-zinc-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="p-1.5 rounded bg-blue-500/10 text-blue-400">
             <Zap size={16} fill="currentColor" />
        </div>
        <span className="font-display tracking-[0.2em] text-sm uppercase text-zinc-100 font-bold">通讯控制台</span>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-8">
        {/* Following Squad Section */}
        <section>
          <SectionTitle icon={Users} label="特别关注 / 队友" />
          
          {focusContacts.length === 0 ? (
            <div className="text-xs text-zinc-600 italic py-4 text-center border border-dashed border-zinc-800 rounded-lg">
                暂无特别关注对象
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {focusContacts.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onSelectContact?.(c)}
                  className="group relative flex items-center gap-3 p-3 text-left transition-all duration-300
                             bg-gradient-to-br from-zinc-800/40 to-zinc-900/40 
                             border border-zinc-800/60 hover:border-pink-500/30 hover:bg-zinc-800/60
                             rounded-xl overflow-visible shadow-sm hover:shadow-md"
                >
                  <div className="relative shrink-0">
                    <div className={`w-10 h-10 rounded-full overflow-hidden shadow-inner ring-1 ring-white/10 ${getAvatarColor(c.姓名)}`}>
                      {c.头像 ? <img src={c.头像} alt={c.姓名} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" /> : <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white/90">{c.姓名[0]}</div>}
                    </div>
                    
                    {/* Exquisite Pink Badge */}
                    {typeof c.好感度 === 'number' && (
                        <div className="absolute -bottom-1 -right-1 z-10 flex items-center gap-1 pl-1.5 pr-2 py-0.5 
                                      bg-zinc-950/90 backdrop-blur-md border border-pink-500/30 rounded-full shadow-lg
                                      text-[10px] font-bold text-pink-300 group-hover:text-pink-200 group-hover:border-pink-400/50 transition-colors">
                            <Heart size={8} className="text-pink-500 fill-pink-500 drop-shadow-[0_0_8px_rgba(236,72,153,0.5)]" />
                            <span className="leading-none mt-[0.5px]">{c.好感度}</span>
                        </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-zinc-200 truncate group-hover:text-pink-100 transition-colors">{c.姓名}</div>
                    <div className="text-[10px] text-zinc-500 truncate mt-0.5 flex items-center gap-1">
                        {c.是否队友 && <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"/>}
                        {c.眷族 || '无眷族'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Messages Section */}
        <section>
          <SectionTitle icon={MessageCircle} label="最新简讯" />
          
          {threadItems.length === 0 ? (
            <div className="text-xs text-zinc-600 italic py-4 text-center border border-dashed border-zinc-800 rounded-lg">暂无消息记录</div>
          ) : (
            <div className="flex flex-col gap-2">
              {threadItems.map((thread) => (
                <button
                  key={thread.id}
                  onClick={() => onOpenThread?.(thread.id, thread.type)}
                  className="w-full group flex items-start gap-4 p-3
                             bg-zinc-900/30 border border-zinc-800/50 hover:border-blue-500/30 hover:bg-zinc-800/60
                             transition-all duration-200 rounded-lg text-left"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-zinc-800 to-zinc-900 border border-zinc-700/50 
                                  flex items-center justify-center text-sm font-bold text-zinc-400 group-hover:text-zinc-200 shadow-inner shrink-0">
                    {thread.title[0]}
                  </div>
                  
                  <div className="flex-1 min-w-0 py-0.5">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-zinc-300 group-hover:text-blue-200 transition-colors truncate pr-2">{thread.title}</span>
                        {/* Type Badge */}
                        <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider font-bold ${
                            thread.type === 'private' ? 'bg-blue-500/10 text-blue-400' :
                            thread.type === 'group' ? 'bg-purple-500/10 text-purple-400' :
                            'bg-amber-500/10 text-amber-400'
                        }`}>
                            {thread.type === 'private' ? '私信' : thread.type === 'group' ? '群组' : '频道'}
                        </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate group-hover:text-zinc-400 transition-colors">
                        {thread.preview || <span className="italic opacity-50">无预览内容</span>}
                    </div>
                  </div>

                  {thread.unread && thread.unread > 0 && (
                    <div className="h-full flex items-center pl-2">
                        <span className="min-w-[18px] h-[18px] flex items-center justify-center text-[9px] font-bold bg-blue-500 text-white rounded-full px-1.5 shadow-lg shadow-blue-500/20">
                        {thread.unread > 99 ? '99+' : thread.unread}
                        </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Forum Section */}
        <section>
          <SectionTitle icon={ScrollText} label="论坛热点" action={onOpenForum} actionLabel="查看全部" />
          
          {forumPreview.length === 0 ? (
             <div className="text-xs text-zinc-600 italic py-4 text-center border border-dashed border-zinc-800 rounded-lg">暂无公共帖子</div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {forumPreview.map((post) => (
                <button
                  key={post.id}
                  onClick={() => onOpenForumPost?.(post.id)}
                  className="w-full p-3 bg-zinc-900/30 border border-zinc-800/50 hover:border-amber-500/30 hover:bg-zinc-800/50 
                             transition-all duration-200 rounded-lg text-left group"
                >
                  <div className="flex items-start gap-3">
                      <div className="pt-1">
                        <div className="w-1 h-8 rounded-full bg-zinc-800 group-hover:bg-amber-500/50 transition-colors" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-zinc-300 group-hover:text-amber-100 truncate mb-1">{post.标题}</div>
                        <div className="text-[10px] text-zinc-500 truncate opacity-80">{post.内容}</div>
                      </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
