import React from 'react';

interface P5ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'blue' | 'gold' | 'black' | 'white' | 'red';
  icon?: React.ReactNode;
  label: string;
  animate?: boolean;
}

export const P5Button: React.FC<P5ButtonProps> = ({
  variant = 'blue',
  icon,
  label,
  className = '',
  animate = false,
  ...props
}) => {
  // 基础样式 - 增强毛玻璃效果
  const baseStyles = "group relative px-10 py-4 font-display uppercase tracking-[0.15em] text-2xl transform transition-all duration-300 ease-out clip-trapezoid hover:-translate-y-2 hover:scale-105 active:scale-95 overflow-hidden backdrop-blur-md";

  const variants = {
    // 金色变体 - 主要行动按钮
    gold: "glass-button-gold text-white font-bold",
    // 蓝色变体 - 保留但改为毛玻璃
    blue: "glass-button text-white",
    // 黑色变体 - 次要按钮
    black: "glass-panel text-white border-2 border-zinc-700 hover:border-zinc-500",
    // 白色变体 - 特殊按钮
    white: "bg-slate-100/90 text-black hover:bg-white border-2 border-zinc-800 backdrop-blur-sm",
    // 红色变体 - 保留兼容性
    red: "bg-red-600/80 text-white hover:bg-red-500 backdrop-blur-sm border-2 border-red-400"
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${className}`}
      {...props}
    >
      {/* 背景装饰纹理 */}
      <div className="absolute inset-0 bg-halftone-blue opacity-5 group-hover:opacity-10 transition-opacity" />

      {/* 斜切高光扫描效果 */}
      <div className="absolute top-0 -left-full w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 group-hover:left-full transition-all duration-700 ease-in-out" />

      {/* 按钮内容 */}
      <div className="relative z-10 flex items-center justify-center gap-3 transform -skew-x-6 group-hover:skew-x-0 transition-transform">
        {icon && <span className="text-2xl group-hover:rotate-12 transition-transform duration-300">{icon}</span>}
        <span className="drop-shadow-md">{label}</span>
      </div>
    </button>
  );
};
