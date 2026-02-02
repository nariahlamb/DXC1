
import React from 'react';
import { Activity } from 'lucide-react';

export const GameTitle: React.FC = () => {
  return (
    <div className="mb-16 md:mb-0 md:mr-auto flex flex-col items-start z-20 max-w-4xl relative">

        {/* 顶部标签 - 中文化 + 金色边框 */}
        <div className="glass-panel px-6 py-2 transform -skew-x-12 border-l-4 border-guild-gold mb-6 glow-gold-subtle animate-in slide-in-from-left duration-700 delay-200">
            <p className="font-ui tracking-[0.3em] text-sm md:text-lg transform skew-x-12 flex items-center gap-2 text-guild-gold font-semibold">
                <Activity size={16} className="text-guild-gold"/>
                公会数据库 // 欧拉丽
            </p>
        </div>

        {/* 主标题 - 增强金色光晕效果 + 呼吸动画 */}
        <h1 className="relative font-display font-black tracking-tighter text-white italic leading-none">
            <div className="flex flex-col gap-2 animate-title-breathe">
                <span className="block text-5xl md:text-8xl transform -skew-x-6
                  drop-shadow-[0_0_25px_rgba(251,191,36,0.9)]
                  drop-shadow-[0_0_50px_rgba(251,191,36,0.5)]
                  drop-shadow-[3px_3px_0_#000]
                  text-glow-white
                  mb-2 animate-in slide-in-from-bottom duration-700 delay-300
                  hover:scale-105 transition-transform duration-500">
                    在地下城寻求邂逅
                </span>
                <span className="block text-4xl md:text-7xl transform -skew-x-6
                  text-transparent bg-clip-text bg-gradient-to-r from-guild-gold via-white to-zinc-300
                  drop-shadow-[5px_5px_0_#000]
                  drop-shadow-[0_0_20px_rgba(251,191,36,0.6)]
                  animate-in slide-in-from-bottom duration-700 delay-400
                  hover:scale-105 transition-transform duration-500">
                    是否搞错了什么
                </span>
            </div>
        </h1>

        {/* 副标题 - 优化为中文 + 金色装饰 */}
        <div className="mt-8 flex flex-col items-start animate-in fade-in duration-1000 delay-500">
            <div className="flex items-center gap-4 mb-2">
                 <div className="h-1 w-20 bg-gradient-to-r from-guild-gold to-transparent animate-glow-gold" />
                 <p className="text-zinc-300 font-ui font-semibold tracking-wider text-sm md:text-base">
                    DanMachi: Familia Myth · 互动式冒险叙事
                 </p>
            </div>
        </div>
    </div>
  );
};
