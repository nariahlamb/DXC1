import React, { useMemo, useState } from 'react';
import { ChevronRight, Users } from 'lucide-react';
import type { Confidant } from '../../../../types';
import { getAvatarColor } from '../../../../utils/uiUtils';

type ContactTab = 'FOLLOWING' | 'NEARBY';

interface ContactsViewProps {
  contacts: Confidant[];
  friendNames?: string[];
  initialTab?: ContactTab;
  onSelect: (contact: Confidant) => void;
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  contacts,
  friendNames = [],
  initialTab = 'FOLLOWING',
  onSelect
}) => {
  const [activeTab, setActiveTab] = useState<ContactTab>(initialTab);
  // "关注的人": 用户手动标记为特别关注的NPC
  const following = useMemo(() => contacts.filter(c => c.特别关注), [contacts]);
  const isContactNearby = (c: Confidant) => c.是否在场 || (c as any).当前状态 === '在场';
  // "周围的人": 当前在场的NPC
  const nearby = useMemo(() => contacts.filter(isContactNearby), [contacts]);
  const friendSet = useMemo(() => new Set(friendNames), [friendNames]);
  const list = activeTab === 'FOLLOWING' ? following : nearby;
  const countLabel = `共${list.length}人`;

  return (
    <div className="flex-1 overflow-hidden p-0 bg-transparent">
      <div className="sticky top-0 z-10 bg-zinc-950/70 backdrop-blur-md border-b border-zinc-800/70">
        <div className="px-3 pt-2 pb-2">
          <div className="flex items-end justify-between">
            <div className="text-sm font-display text-zinc-200">联系人</div>
            <div className="text-[10px] text-zinc-500 tracking-widest">{countLabel}</div>
          </div>
          <div className="mt-2 p-1 rounded-full border border-zinc-800/70 bg-zinc-900/60">
            <div className="flex gap-1 text-[11px] font-semibold bg-zinc-900/40 p-1 rounded-lg border border-zinc-800/50">
              <button
                onClick={() => setActiveTab('FOLLOWING')}
                className={`flex-1 px-3 py-1.5 rounded-md transition-all duration-200 ${
                  activeTab === 'FOLLOWING' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm ring-1 ring-white/10' 
                    : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/30'
                }`}
              >
                关注的人
              </button>
              <button
                onClick={() => setActiveTab('NEARBY')}
                className={`flex-1 px-3 py-1.5 rounded-md transition-all duration-200 ${
                  activeTab === 'NEARBY' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm ring-1 ring-white/10' 
                    : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/30'
                }`}
              >
                周围的人
              </button>
            </div>
          </div>
        </div>
      </div>

      {list.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 px-3 pb-3">
          {list.map((npc) => (
            <button
              key={npc.id}
              onClick={() => onSelect(npc)}
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-zinc-800/70 bg-zinc-900/40 hover:bg-zinc-900/70 transition-colors text-left"
            >
              <div className={`w-8 h-8 flex items-center justify-center font-bold text-white text-[11px] shrink-0 rounded-full ring-1 ring-white/5 ${getAvatarColor(npc.姓名)}`}>
                {npc.姓名[0]}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-zinc-200 text-[12px] truncate">{npc.姓名}</h4>
                <p className="text-[9px] text-zinc-500 truncate tracking-wide">{npc.身份} · {npc.眷族} · 好感度 {npc.好感度 ?? 0}</p>
              </div>
              {friendSet.has(npc.姓名) && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-900/20 text-emerald-400 border border-emerald-900/30">
                  好友
                </span>
              )}
              <ChevronRight size={12} className="text-zinc-600 shrink-0" />
            </button>
          ))}
        </div>
      ) : (
        <EmptyState text={activeTab === 'FOLLOWING' ? '暂无关注对象' : '暂无周围联系人'} />
      )}
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="h-full flex flex-col items-center justify-center text-zinc-600 opacity-60 py-10">
    <Users size={32} className="mb-2" />
    <p className="font-display uppercase tracking-widest text-xs">{text}</p>
  </div>
);
