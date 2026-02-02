
import React from 'react';
import { MessageSquare, User, Briefcase, Map, Menu } from 'lucide-react';

interface MobileBottomNavProps {
    onTabSelect: (tab: 'CHAT' | 'CHAR' | 'INV' | 'MAP' | 'MENU') => void;
    activeTab: 'CHAT' | 'CHAR' | 'INV' | 'MAP' | 'MENU';
    isHellMode?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onTabSelect, activeTab, isHellMode }) => {

    const activeColor = isHellMode ? 'text-red-300' : 'text-guild-gold';
    const activeGlow = isHellMode ? 'glow-red' : 'glow-gold-subtle';

    const NavItem = ({ id, icon, label }: { id: 'CHAT' | 'CHAR' | 'INV' | 'MAP' | 'MENU', icon: React.ReactNode, label: string }) => {
        const isActive = activeTab === id;
        return (
            <button
                onClick={() => onTabSelect(id)}
                className={`flex-1 flex flex-col items-center justify-center py-2 transition-all duration-300 relative overflow-hidden btn-press
                    ${isActive ? `${activeColor} ${activeGlow}` : 'text-dungeon-400 hover:text-hestia-blue-100'}
                `}
            >
                {isActive && (
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-guild-gold to-transparent animate-glow-gold" />
                )}
                <div className={`mb-0.5 transition-transform duration-300 ${isActive ? 'scale-110 -translate-y-0.5 rotate-12' : ''}`}>
                    {icon}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
            </button>
        );
    };

    return (
        <div className="h-16 panel-metal bg-hexagon shadow-[0_-4px_12px_rgba(0,0,0,0.4)] flex items-stretch shrink-0 z-50 pb-safe">
            <NavItem id="CHAT" icon={<MessageSquare size={20} />} label="对话" />
            <NavItem id="CHAR" icon={<User size={20} />} label="状态" />
            <NavItem id="INV" icon={<Briefcase size={20} />} label="背包" />
            <NavItem id="MAP" icon={<Map size={20} />} label="地图" />
            <NavItem id="MENU" icon={<Menu size={20} />} label="菜单" />
        </div>
    );
};
