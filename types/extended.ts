// Extended types for TavernDB-style contracts

// Encounter (遭遇)
export interface EncounterRow {
  id: string;
  名称: string;
  类型: '战斗' | '事件' | '对话' | '陷阱' | '宝箱' | '其他';
  状态?: '未触发' | '进行中' | '已完成';
  描述?: string;
  参与者?: string[];
  位置?: {
    x: number;
    y: number;
  };
  触发条件?: string;
}

// Dice Pool (骰池)
export interface DiceRow {
  id: string;
  类型: 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100' | '其他';
  数值: number;
  用途?: string;
  时间戳?: string;
  已使用?: boolean;
}

export type DicePool = DiceRow[];

// Action Options (可选行动列表)
export interface TavernActionOption {
  id: string;
  名称: string;
  描述: string;
  类型: '攻击' | '移动' | '技能' | '魔法' | '物品' | '互动' | '其他';
  消耗?: {
    体力?: number;
    精神?: number;
    法利?: number;
    物品?: string;
  };
  效果?: string;
  条件?: string;
  优先级?: number;
}

export type ActionOptions = TavernActionOption[];

// Log Summary (日志摘要)
export interface LogSummary {
  回合: number;
  时间: string;
  摘要: string;
  关键事件?: string[];
}

// Log Outline (日志大纲)
export interface LogOutline {
  章节: string;
  标题: string;
  开始回合: number;
  结束回合?: number;
  事件列表: string[];
}

// Enhanced Quest (with more fields than existing Task)
export interface QuestEnhanced {
  id: string;
  名称: string;
  描述: string;
  状态: '未接取' | '进行中' | '已完成' | '已失败';
  委托人?: string;
  奖励?: {
    法利?: number;
    物品?: any[];
    经验?: number;
  };
  目标?: Array<{
    描述: string;
    完成: boolean;
  }>;
  时间限制?: string;
}

// Faction (势力)
export interface Faction {
  id: string;
  名称: string;
  类型: '眷族' | '组织' | '势力' | '其他';
  声望?: number;
  关系?: '友好' | '中立' | '敌对' | '未知';
  描述?: string;
  领袖?: string;
  成员数?: number;
}
