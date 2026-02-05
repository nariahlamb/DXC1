
import React from 'react';
import { Package, Shield, Sword, Box, Gem, Beaker, Leaf, Sparkles } from 'lucide-react';
import { InventoryItem } from '../../types';
import { getItemCategory, normalizeQuality, getQualityLabel, getTypeLabel, isWeaponItem, isArmorItem } from '../../utils/itemUtils';
import clsx from 'clsx';

export interface InventoryItemCardProps {
  item: InventoryItem;
  variant?: 'grid' | 'list';
  isSelected?: boolean;
  onClick?: () => void;
  className?: string;
  showQuantity?: boolean;
}

export const getRarityConfig = (quality?: string) => {
  switch (normalizeQuality(quality)) {
    case 'Legendary': return { 
      strip: 'bg-yellow-500', 
      text: 'text-yellow-400', 
      bg: 'bg-yellow-900/10', 
      bgHover: 'group-hover:bg-yellow-900/20',
      icon: 'text-yellow-200',
      glow: 'shadow-[0_0_15px_rgba(234,179,8,0.2)]'
    };
    case 'Epic': return { 
      strip: 'bg-purple-500', 
      text: 'text-purple-300', 
      bg: 'bg-purple-900/10', 
      bgHover: 'group-hover:bg-purple-900/20',
      icon: 'text-purple-200',
      glow: 'shadow-[0_0_15px_rgba(168,85,247,0.2)]'
    };
    case 'Rare': return { 
      strip: 'bg-cyan-500', 
      text: 'text-cyan-300', 
      bg: 'bg-cyan-900/10', 
      bgHover: 'group-hover:bg-cyan-900/20',
      icon: 'text-cyan-200',
      glow: 'shadow-[0_0_15px_rgba(6,182,212,0.2)]'
    };
    case 'Broken': return { 
      strip: 'bg-red-500', 
      text: 'text-red-400', 
      bg: 'bg-red-900/10', 
      bgHover: 'group-hover:bg-red-900/20',
      icon: 'text-red-200',
      glow: 'shadow-[0_0_15px_rgba(239,68,68,0.2)]'
    };
    case 'Pristine': return { 
      strip: 'bg-white', 
      text: 'text-white', 
      bg: 'bg-zinc-800/40', 
      bgHover: 'group-hover:bg-zinc-700/40',
      icon: 'text-white',
      glow: 'shadow-[0_0_15px_rgba(255,255,255,0.1)]' 
    };
    default: return { 
      strip: 'bg-blue-800', 
      text: 'text-blue-200', 
      bg: 'bg-blue-900/5', 
      bgHover: 'group-hover:bg-blue-900/10',
      icon: 'text-blue-300',
      glow: 'shadow-[0_0_10px_rgba(30,58,138,0.1)]'
    };
  }
};

export const getItemIcon = (item: InventoryItem, size = 24) => {
  const cat = getItemCategory(item);
  const props = { size };
  if (isWeaponItem(item)) return <Sword {...props} />;
  if (isArmorItem(item)) return <Shield {...props} />;
  
  switch(cat) {
      case 'LOOT': return <Gem {...props} />;
      case 'CONSUMABLE': return <Beaker {...props} />;
      case 'MATERIAL': return <Leaf {...props} />;
      case 'KEY_ITEM': return <Box {...props} />;
      default: return <Package {...props} />;
  }
};

export const InventoryItemCard: React.FC<InventoryItemCardProps> = ({ 
  item, 
  variant = 'grid', 
  isSelected, 
  onClick, 
  className,
  showQuantity = true
}) => {
  const rarity = getRarityConfig(item.品质);
  const isEquipped = item.已装备;

  return (
    <div 
      onClick={onClick}
      className={clsx(
        "relative group flex overflow-hidden transition-all duration-200 cursor-pointer select-none",
        // Grid variant is now a Wide Data Card
        variant === 'grid' ? "flex-row w-full h-[64px] rounded-r-md" : "flex-row h-20 w-full rounded-lg",
        
        // Selection State
        isSelected 
            ? "bg-gradient-to-r from-blue-900/60 to-black translate-x-1" 
            : clsx("bg-black/30 backdrop-blur-sm", rarity.bgHover),
        
        isSelected ? rarity.glow : "hover:shadow-lg",

        className
      )}
      style={{
           // Subtle skew for that dynamic sci-fi/fantasy UI feel
           transform: variant === 'grid' ? 'skewX(-5deg)' : 'none'
      }}
    >
      {/* Un-skew content container */}
      <div className="flex w-full h-full" style={{ transform: variant === 'grid' ? 'skewX(5deg)' : 'none' }}>
      
          {/* Left Rarity Strip */}
          <div className={clsx(
              "shrink-0 h-full transition-all duration-300",
              variant === 'grid' ? "w-1" : "w-1",
              rarity.strip,
              isSelected ? "shadow-[0_0_10px_currentColor] brightness-150" : "opacity-70 group-hover:opacity-100"
          )} />

          {/* Icon Section */}
          <div className={clsx(
            "flex items-center justify-center shrink-0 relative z-10",
            variant === 'grid' ? "w-14 h-full pl-2" : "w-16 h-full"
          )}>
            <div className={clsx("drop-shadow-lg transition-transform duration-300", 
                isSelected ? "scale-110" : "group-hover:scale-110"
            )}>
                {getItemIcon(item, variant === 'grid' ? 28 : 32)}
            </div>
          </div>

          {/* Content Section */}
          <div className="flex-1 min-w-0 flex flex-col justify-center pr-2 py-1 relative z-0">
            {/* Name */}
            <div className={clsx(
                "font-bold leading-tight truncate", 
                variant === 'grid' ? "text-sm text-zinc-200 mb-0.5" : "text-sm mb-1",
                isSelected ? "text-white" : ""
            )} title={item.名称}>
                 {item.名称}
            </div>

            {/* Sub-info */}
            <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                <span className={clsx("text-zinc-400", rarity.text)}>{getTypeLabel(item.类型)}</span>
                {(item.数量 || 1) > 1 && (
                    <>
                        <span className="w-0.5 h-0.5 rounded-full bg-zinc-600" />
                        <span className="text-zinc-400">x{item.数量}</span>
                    </>
                )}
            </div>
          </div>

          {/* Right Status Icons (Equipped, etc) */}
          <div className="shrink-0 flex items-center pr-3">
              {isEquipped && (
                 <div className="w-6 h-6 flex items-center justify-center bg-cyan-950/50 rounded-full border border-cyan-500/30 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.3)]">
                     <Sword size={12} className="fill-current" />
                 </div>
              )}
          </div>
          
      </div>
    </div>
  );
};
