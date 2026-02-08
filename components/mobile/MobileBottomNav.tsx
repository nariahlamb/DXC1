
import React from 'react';
import { MessageSquare, ClipboardList } from 'lucide-react';
import { Icons } from '../../utils/iconMapper';

interface MobileBottomNavProps {
    onTabSelect: (tab: 'CHAT' | 'CHAR' | 'PHONE' | 'TASK' | 'MENU' | 'MAP' | 'INVENTORY') => void;
    activeTab: 'CHAT' | 'CHAR' | 'PHONE' | 'TASK' | 'MENU' | 'MAP' | 'INVENTORY';
    isHellMode?: boolean;
    hasPhone?: boolean;
    unreadMessages?: number;
    activeTasks?: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
    onTabSelect,
    activeTab,
    isHellMode,
    hasPhone = true,
    unreadMessages = 0,
    activeTasks = 0,
}) => {

    const activeColor = isHellMode ? 'text-red-300' : 'text-guild-gold';
    const activeGlow = isHellMode ? 'glow-red' : 'glow-gold-subtle';

    const NavItem = ({
        id,
        icon,
        label,
        badge,
        disabled,
    }: {
        id: 'CHAT' | 'CHAR' | 'PHONE' | 'TASK' | 'MENU' | 'MAP' | 'INVENTORY';
        icon: React.ReactNode;
        label: string;
        badge?: number;
        disabled?: boolean;
    }) => {
        const isActive = activeTab === id;
        return (
            <button
                onClick={() => {
                    if (!disabled) onTabSelect(id);
                }}
                disabled={disabled}
                className={`flex-1 flex flex-col items-center justify-center py-1 transition-all duration-200 relative overflow-hidden btn-press cursor-pointer select-none
                    ${isActive ? activeColor : 'text-dungeon-400 hover:text-hestia-blue-100'}
                    ${disabled ? 'opacity-35 cursor-not-allowed grayscale' : ''}
                    active:scale-95 active:bg-black/20
                    touch-manipulation
                    [-webkit-tap-highlight-color:transparent]
                `}
                title={label}
            >
                {isActive && (
                    <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-guild-gold to-transparent opacity-80" />
                )}
                <div className="h-8 w-8 flex items-center justify-center rounded-lg transition-all duration-200 group-active:bg-white/10 active:bg-white/10">
                    <div className={`transition-transform duration-200 ${isActive ? 'scale-105 -translate-y-0.5' : ''} group-active:scale-90 active:scale-90`}>
                        {React.isValidElement(icon) ? React.cloneElement(icon as any, { size: 20 }) : icon}
                    </div>
                    {!!badge && badge > 0 && !disabled && (
                        <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center leading-none ring-2 ring-black/80">
                            {badge > 9 ? '9+' : badge}
                        </span>
                    )}
                </div>
            </button>
        );
    };

    return (
        <div className="h-[calc(3rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] panel-metal bg-hexagon shadow-[0_-2px_8px_rgba(0,0,0,0.3)] flex items-stretch shrink-0 z-50 px-safe-0">
            <NavItem id="CHAR" icon={<Icons.User />} label="状态" />
            <NavItem id="PHONE" icon={<Icons.SysPhone />} label="手机" badge={unreadMessages} disabled={!hasPhone} />
            <NavItem id="CHAT" icon={<MessageSquare />} label="对话" />
            <NavItem id="TASK" icon={<ClipboardList />} label="任务" badge={activeTasks} />
            <NavItem id="MENU" icon={<Icons.Menu />} label="菜单" />
        </div>
    );
};
