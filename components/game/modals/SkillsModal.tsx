import React, { useState } from 'react';
import { Star, Zap, Sparkles, BookOpen, Scroll } from 'lucide-react';
import { Skill, MagicSpell } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

const COLOR_ICONS: Record<string, string> = {
  WEAPON: 'https://api.iconify.design/fluent-emoji-flat:crossed-swords.svg',
  ARMOR: 'https://api.iconify.design/fluent-emoji-flat:shield.svg',
  CONSUMABLE: 'https://api.iconify.design/fluent-emoji-flat:alembic.svg',
  MATERIAL: 'https://api.iconify.design/fluent-emoji-flat:herb.svg',
  KEY_ITEM: 'https://api.iconify.design/fluent-emoji-flat:package.svg',
  LOOT: 'https://api.iconify.design/fluent-emoji-flat:coin.svg',
  DEFAULT: 'https://api.iconify.design/fluent-emoji-flat:package.svg',
  MAGIC: 'https://api.iconify.design/fluent-emoji-flat:sparkles.svg',
  SKILL: 'https://api.iconify.design/fluent-emoji-flat:high-voltage.svg',
  '主动': 'https://api.iconify.design/fluent-emoji-flat:zap.svg',
  '被动': 'https://api.iconify.design/fluent-emoji-flat:blue-book.svg',
  '支援': 'https://api.iconify.design/fluent-emoji-flat:handshake.svg',
  '治愈': 'https://api.iconify.design/fluent-emoji-flat:heart-with-ribbon.svg',
  '攻击': 'https://api.iconify.design/fluent-emoji-flat:crossed-swords.svg',
  '强化': 'https://api.iconify.design/fluent-emoji-flat:upwards-button.svg'
};

const getAbilityIcon = (ability: any, defaultType: string, size = 32) => {
  if (ability.图标) {
    const iconUrl = ability.图标.includes(':') && !ability.图标.startsWith('http') 
        ? `https://api.iconify.design/${ability.图标}.svg`
        : ability.图标;
    return <img src={iconUrl} alt={ability.名称} style={{ width: size, height: size }} className="drop-shadow-md object-contain" />;
  }
  
  const iconUrl = COLOR_ICONS[ability.类别] || COLOR_ICONS[defaultType];
  return <img src={iconUrl} alt={ability.名称} style={{ width: size, height: size }} className="drop-shadow-md object-contain" />;
};

interface SkillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  skills: Skill[];
  magic: MagicSpell[];
}

type AbilityTab = 'SKILL' | 'MAGIC';

const formatValue = (value: any) => {
  if (Array.isArray(value)) return value.map(String).join(' / ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const normalizeTags = (tags?: string[] | string) => {
  if (!tags) return [];
  return Array.isArray(tags) ? tags.map(String) : [String(tags)];
};

const formatCost = (cost: any) => {
  if (cost === undefined || cost === null || cost === '') return undefined;
  if (typeof cost === 'object') {
    const parts: string[] = [];
    if (cost.精神 !== undefined && cost.精神 !== null && cost.精神 !== '') parts.push(`MP ${cost.精神}`);
    if (cost.体力 !== undefined && cost.体力 !== null && cost.体力 !== '') parts.push(`ST ${cost.体力}`);
    if (cost.代价) parts.push(`COST ${cost.代价}`);
    return parts.join(' / ');
  }
  return String(cost);
};

export const SkillsModal: React.FC<SkillsModalProps> = ({ isOpen, onClose, skills, magic }) => {
  const [activeTab, setActiveTab] = useState<AbilityTab>('SKILL');

  const renderSkillCard = (skill: Skill, index: number) => {
    const cost = formatCost(skill.消耗);
    const tags = [...normalizeTags(skill.标签), skill.稀有 ? '稀有' : null].filter(Boolean) as string[];
    const metaItems = [
      { label: 'TYPE', value: skill.类别 },
      { label: 'LV', value: skill.等级 },
      { label: 'TRIGGER', value: skill.触发 },
      { label: 'DUR', value: skill.持续 },
      { label: 'CD', value: skill.冷却 },
      { label: 'RNG', value: skill.范围 },
      { label: 'HIT', value: skill.命中 },
      { label: 'FOR', value: skill.适用 },
      { label: 'LINK', value: skill.关联发展能力 }
    ].filter(item => item.value !== undefined && item.value !== null && item.value !== '');

    return (
      <div key={skill.id || `${skill.名称}_${index}`} className="group relative bg-[#0f0f14] p-5 border border-white/5 hover:border-violet-500/50 transition-all overflow-hidden hover:shadow-[0_0_20px_rgba(139,92,246,0.15)] rounded-sm">
        <div className="absolute -right-6 -bottom-6 text-white/5 group-hover:text-violet-500/10 transition-colors transform rotate-12 pointer-events-none">
          <Zap size={120} />
        </div>

        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 flex items-center justify-center bg-white/5 border border-white/10 rounded-lg group-hover:border-violet-500/30 transition-colors shrink-0">
                {getAbilityIcon(skill, 'SKILL', 32)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg text-white font-bold group-hover:text-violet-400 transition-colors">{skill.名称 || 'Unnamed Skill'}</h3>
                  {skill.稀有 && <Star className="text-yellow-400" size={14} fill="currentColor" />}
                </div>
                {skill.类别 && (
                  <div className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                    {skill.类别}
                  </div>
                )}
              </div>
            </div>
            {cost && (
              <span className="text-[10px] font-mono text-violet-300 border border-violet-900/50 bg-violet-900/10 px-2 py-1 rounded-sm">
                {cost}
              </span>
            )}
          </div>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 text-[9px] uppercase tracking-wider text-violet-200/80">
              {tags.map((tag, idx) => (
                <span key={`${tag}_${idx}`} className="border border-white/10 px-1.5 py-0.5 bg-white/5">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {(skill.描述 || skill.效果) && (
            <div className="text-zinc-400 text-xs leading-relaxed font-serif min-h-[3em]">
              {skill.描述 && <p className="mb-2 italic">"{skill.描述}"</p>}
              {skill.效果 && (
                <div className="mt-2 border-l-2 border-violet-500/50 pl-2 text-violet-100/90">
                  <div className="text-[9px] uppercase tracking-[0.2em] text-violet-400 mb-0.5">Effect</div>
                  <div>{skill.效果}</div>
                </div>
              )}
            </div>
          )}

          {metaItems.length > 0 && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-zinc-500 border-t border-white/5 pt-3 mt-auto">
              {metaItems.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <span>{item.label}</span>
                  <span className="text-zinc-300 font-mono">{formatValue(item.value)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderMagicCard = (spell: MagicSpell, index: number) => {
    const cost = formatCost(spell.消耗);
    const tags = [...normalizeTags(spell.标签), spell.稀有 ? '稀有' : null].filter(Boolean) as string[];
    const metaItems = [
      { label: 'TYPE', value: spell.类别 },
      { label: 'ATTR', value: spell.属性 },
      { label: 'AREA', value: spell.范围 },
      { label: 'RNG', value: spell.射程 },
      { label: 'CD', value: spell.冷却 },
      { label: 'COND', value: spell.施放条件 }
    ].filter(item => item.value !== undefined && item.value !== null && item.value !== '');

    return (
      <div key={spell.id || `${spell.名称}_${index}`} className="group relative bg-[#0f0f14] p-5 border border-white/5 hover:border-cyan-500/50 transition-all overflow-hidden hover:shadow-[0_0_20px_rgba(6,182,212,0.15)] rounded-sm">
        <div className="absolute -right-6 -bottom-6 text-white/5 group-hover:text-cyan-500/10 transition-colors transform rotate-12 pointer-events-none">
          <Sparkles size={120} />
        </div>

        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 flex items-center justify-center bg-white/5 border border-white/10 rounded-lg group-hover:border-cyan-500/30 transition-colors shrink-0">
                {getAbilityIcon(spell, 'MAGIC', 32)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg text-white font-bold group-hover:text-cyan-400 transition-colors">{spell.名称 || 'Unnamed Spell'}</h3>
                  {spell.稀有 && <Star className="text-yellow-400" size={14} fill="currentColor" />}
                </div>
                <div className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                  {[spell.类别, spell.属性].filter(Boolean).join(' / ')}
                </div>
              </div>
            </div>
            {cost && (
              <span className="text-[10px] font-mono text-cyan-300 border border-cyan-900/50 bg-cyan-900/10 px-2 py-1 rounded-sm">
                {cost}
              </span>
            )}
          </div>

          {spell.咏唱 && (
            <div className="bg-white/5 p-2 text-[10px] text-cyan-100/90 leading-relaxed font-serif italic border border-white/5">
              <div className="text-[9px] uppercase tracking-[0.2em] text-cyan-500 mb-1 not-italic font-sans">Chant</div>
              "{spell.咏唱}"
            </div>
          )}

          {(spell.描述 || spell.效果) && (
            <div className="text-zinc-400 text-xs leading-relaxed font-serif">
              {spell.描述 && <p className="mb-2 italic">"{spell.描述}"</p>}
              {spell.效果 && (
                <div className="mt-2 border-l-2 border-cyan-500/50 pl-2 text-cyan-100/90">
                  <div className="text-[9px] uppercase tracking-[0.2em] text-cyan-400 mb-0.5">Effect</div>
                  <div>{spell.效果}</div>
                </div>
              )}
            </div>
          )}

          {metaItems.length > 0 && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-zinc-500 border-t border-white/5 pt-3 mt-auto">
              {metaItems.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <span>{item.label}</span>
                  <span className="text-zinc-300 font-mono">{formatValue(item.value)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const list = activeTab === 'SKILL' ? skills : magic;
  const emptyText = activeTab === 'SKILL' ? 'No Skills Learned' : 'No Magic Learned';

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Abilities"
        icon={<BookOpen size={20} />}
        size="l"
        theme="monitor"
        className="flex flex-col"
    >
        {/* Tabs */}
        <div className="flex items-center gap-1 p-4 pb-0 mb-4 border-b border-white/5 shrink-0">
             <button
                onClick={() => setActiveTab('SKILL')}
                className={clsx(
                    "px-6 py-2 text-xs font-bold uppercase tracking-widest transition-all border-b-2",
                    activeTab === 'SKILL' 
                        ? "border-violet-500 text-violet-400 bg-violet-500/5" 
                        : "border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-white/5"
                )}
            >
                Skills
            </button>
            <button
                onClick={() => setActiveTab('MAGIC')}
                className={clsx(
                    "px-6 py-2 text-xs font-bold uppercase tracking-widest transition-all border-b-2",
                    activeTab === 'MAGIC' 
                        ? "border-cyan-500 text-cyan-400 bg-cyan-500/5" 
                        : "border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-white/5"
                )}
            >
                Magic
            </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 bg-gradient-to-br from-transparent to-black/40">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-12">
            {list.length > 0 ? (
                activeTab === 'SKILL'
                ? list.map((skill, index) => renderSkillCard(skill as Skill, index))
                : list.map((spell, index) => renderMagicCard(spell as MagicSpell, index))
            ) : (
                <div className="col-span-full flex flex-col items-center justify-center py-20 opacity-30">
                    <Scroll size={48} className="mb-2 text-zinc-500" />
                    <span className="text-sm font-display text-zinc-500 uppercase">{emptyText}</span>
                </div>
            )}
            </div>
        </div>
    </ModalWrapper>
  );
};