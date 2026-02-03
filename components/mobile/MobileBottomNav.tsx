
import React from 'react';
import { MessageSquare, User, Briefcase, Map, Menu, Smartphone, ClipboardList } from 'lucide-react';

interface MobileBottomNavProps {
    onTabSelect: (tab: 'CHAT' | 'CHAR' | 'PHONE' | 'TASK' | 'MENU') => void;
    activeTab: 'CHAT' | 'CHAR' | 'PHONE' | 'TASK' | 'MENU';
    isHellMode?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onTabSelect, activeTab, isHellMode }) => {

    const activeColor = isHellMode ? 'text-red-300' : 'text-guild-gold';
    const activeGlow = isHellMode ? 'glow-red' : 'glow-gold-subtle';

    const NavItem = ({ id, icon, label }: { id: 'CHAT' | 'CHAR' | 'PHONE' | 'TASK' | 'MENU', icon: React.ReactNode, label: string }) => {
        const isActive = activeTab === id;
        return (
            <button
                onClick={() => onTabSelect(id)}
                className={`flex-1 flex flex-col items-center justify-center py-2 transition-all duration-300 relative overflow-hidden btn-press
                    ${isActive ? `${activeColor} ${activeGlow}` : 'text-dungeon-400 hover:text-hestia-blue-100'}
                `}
                title={label}
            >
                {isActive && (
                    <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-guild-gold to-transparent animate-glow-gold" />
                )}
                <div className={`transition-transform duration-300 ${isActive ? 'scale-110 -translate-y-1' : ''}`}>
                    {icon}
                </div>
                {/* Label hidden as requested, but kept accessible/title */}
            </button>
        );
    };

    return (
        <div className="h-14 panel-metal bg-hexagon shadow-[0_-4px_12px_rgba(0,0,0,0.4)] flex items-stretch shrink-0 z-50 pb-safe">
            <NavItem id="CHAR" icon={<User size={24} />} label="状态" />
            <NavItem id="PHONE" icon={<Smartphone size={24} />} label="手机" />
            <NavItem id="CHAT" icon={<MessageSquare size={24} />} label="对话" />
            <NavItem id="TASK" icon={<ClipboardList size={24} />} label="任务" />
            <NavItem id="MENU" icon={<Menu size={24} />} label="菜单" />
        </div>
    );
};
