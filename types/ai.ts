
export type AIProvider = 'gemini' | 'openai' | 'deepseek' | 'custom';

export type StoryWorkloadMode = 'combined' | 'narrativeOnly';

export interface AIEndpointConfig {
  provider: AIProvider;
  baseUrl: string;
  apiKey: string;
  modelId: string;
  forceJsonOutput?: boolean;
}

export interface GlobalAISettings {
  mode?: 'unified' | 'separate';
  storyWorkloadMode?: StoryWorkloadMode;
  unified: AIEndpointConfig;
  services: {
    story: AIEndpointConfig;
    memory: AIEndpointConfig;
    social: AIEndpointConfig;
    world: AIEndpointConfig;
    npcSync: AIEndpointConfig;
    npcBrain: AIEndpointConfig;
    phone: AIEndpointConfig;
    state: AIEndpointConfig;
  };
  useServiceOverrides?: boolean;
  serviceOverridesEnabled?: {
    story?: boolean;
    memory?: boolean;
    social?: boolean;
    world?: boolean;
    npcSync?: boolean;
    npcBrain?: boolean;
    phone?: boolean;
    state?: boolean;
  };
  multiStageThinking?: boolean;
  nativeThinkingChain?: boolean;
}

export interface LogEntry {
  id: string;
  text: string;
  sender: string;
  timestamp: number;
  turnIndex?: number; // 楼层号/回合数
  rawResponse?: string; // 原始 JSON 响应，用于编辑
  thinking?: string; // AI思考内容（<thinking>解析结果）
  snapshot?: string; // 状态快照 (JSON string of GameState BEFORE this log), 用于回滚
  isRaw?: boolean; // 标记是否为原始流式数据
  responseId?: string; // AI响应分组ID
  repairNote?: string; // 本地修复提示
  gameTime?: string; // NEW: 游戏内完整时间 "YYYY-MM-DD HH:MM"
  tags?: string[]; // 自定义标签
  type?: string; // Log type: 'system', 'player', 'npc', etc.
}

export interface MemoryEntry {
    content: string;
    timestamp: string;
    turnIndex?: number; // Optional turn index for Short Term memory
}

export interface MemorySystem {
    // 游标：指向最后一条已被总结归档到短期记忆的日志索引。
    // 即时消息上下文将从 logs[lastLogIndex] 开始构建。
    lastLogIndex: number;

    // 即时消息：不再直接存储，而是通过 lastLogIndex 动态计算
    instant?: LogEntry[]; // Deprecated but kept for type safety in old code if needed
        
    // 短期记忆：每轮的总结概括
    shortTerm: MemoryEntry[]; 
    
    // 中期记忆：当短期记忆达到数量限制时，对短期记忆的总结
    mediumTerm: string[];  
    
    // 长期记忆：当中期记忆达到数量限制时，对中期记忆的总结
    longTerm: string[];    
}

export type PromptUsage = 'CORE' | 'START' | 'MEMORY_S2M' | 'MEMORY_M2L';

export interface PromptModule {
  id: string;
  name: string;
  group: string; // Group Name for UI grouping
  usage: PromptUsage; // Functional Role
  isActive: boolean;
  content: string;
  order: number; // Sorting order
}

export interface MemoryConfig {
    instantLimit: number; // Instant messages count before summary
    shortTermLimit: number;
    mediumTermLimit: number;
    longTermLimit: number;
}

export interface WritingConfig {
    /** 是否启用字数要求 */
    enableWordCountRequirement: boolean;
    /** 要求的正文字数，默认800 */
    requiredWordCount: number;
    /** 是否启用写作人称管理 */
    enableNarrativePerspective: boolean;
    /** 人称模式：'third' 第三人称，'first' 第一人称，'second' 第二人称 */
    narrativePerspective: 'third' | 'first' | 'second';
}

// --- New Context Management Types (V2) ---

export type ContextModuleType = 
    'SYSTEM_PROMPTS' | 
    'PLAYER_DATA' | // Renamed from PLAYER_STATUS
    'MAP_CONTEXT' |
    'SOCIAL_CONTEXT' | // Nearby NPCs
    'MEMORY_CONTEXT' | 
    'COMMAND_HISTORY' | 
    'USER_INPUT' |
    'PHONE_CONTEXT' |
    'INVENTORY_CONTEXT' | // Merged Loot/Inventory
    'WORLD_CONTEXT' |
    'FAMILIA_CONTEXT' |
    'TASK_CONTEXT' | 
    'STORY_CONTEXT' | 
    'CONTRACT_CONTEXT' |
    'COMBAT_CONTEXT'; 

export interface ContextModuleConfig {
    id: string;
    type: ContextModuleType;
    name: string;
    enabled: boolean;
    order: number;
    // Dynamic params for customization
    params: {
        detailLevel?: 'low' | 'medium' | 'high' | 'raw';
        limit?: number; // e.g., last 10 messages
        includeAttributes?: string[]; // e.g. ['stats', 'appearance']
        [key: string]: any;
    };
}

export interface ContextConfig {
    modules: ContextModuleConfig[];
}

export interface AppSettings {
  backgroundImage: string;
  fontSize: 'small' | 'medium' | 'large';
  enableActionOptions: boolean; // NEW: Toggle for Action Suggestions
  enableStreaming: boolean; // NEW: Toggle for AI Streaming
  enableCombatUI: boolean; // Toggle for combat panel UI
  chatLogLimit?: number | null; // UI render limit, null for unlimited
  apiProtectionEnabled?: boolean;
  promptModules: PromptModule[];
  aiConfig: GlobalAISettings;
  memoryConfig: MemoryConfig;
  contextConfig: ContextConfig;
  writingConfig: WritingConfig;
  系统设置?: {
    世界更新间隔回合: number;
    通知设置: {
      新闻推送: boolean;
      传闻更新: boolean;
      私信通知: boolean;
      论坛动态: boolean;
    };
    订阅源: string[];
    更新频率?: 'realtime' | 'fast' | 'normal' | 'manual';
  };
}

// --- Tavern Command Protocol ---
export interface TavernCommand {
    action:
      | 'set'
      | 'add'
      | 'push'
      | 'delete'
      | 'set_encounter_rows'
      | 'upsert_battle_map_rows'
      | 'set_map_visuals'
      | 'set_initiative'
      | 'consume_dice_rows'
      | 'refill_dice_pool'
      | 'roll_dice_check'
      | 'set_action_economy'
      | 'spend_action_resource'
      | 'resolve_attack_check'
      | 'resolve_saving_throw'
      | 'resolve_damage_roll'
      | 'append_combat_resolution'
      | 'append_log_summary'
      | 'append_log_outline'
      | 'set_action_options'
      | 'upsert_npc'
      | 'upsert_inventory'
      | 'upsert_exploration_map';
    key?: string;
    value?: any;
}

// ActionOption can be a simple string (legacy) or a structured Tavern action option
export type ActionOption =
  | string
  | {
      id?: string;
      名称: string;
      描述?: string;
      类型?: string;
      消耗?: {
        体力?: number;
        精神?: number;
        法利?: number;
        物品?: string;
      };
      效果?: string;
      条件?: string;
      优先级?: number;
    };

export interface AIResponse {
  logs: { sender: string; text: string }[]; // Logs carries ALL narrative and dialogue
  tavern_commands: TavernCommand[];
  action_options?: ActionOption[];
  shortTerm?: string; // NEW: Replaces 'summary'. Represents the memory entry for this turn.
  rawResponse?: string;
  thinking?: string; // AI思考内容（<thinking>解析结果）
  thinking_pre?: string; // 第一段思考
  thinking_post?: string; // 第二段思考
  thinking_plan?: string; // 剧情预先思考（多重思考）
  thinking_style?: string; // 文风思考
  thinking_draft?: string; // 剧情草稿（多重思考）
  thinking_check?: string; // 剧情合理性校验
  thinking_canon?: string; // 原著思考
  thinking_vars_pre?: string; // 变量预思考
  thinking_vars_other?: string; // 其他功能变量更新思考
  thinking_vars_merge?: string; // 变量融入剧情矫正
  thinking_gap?: string; // 查缺补漏思考
  thinking_vars_post?: string; // 变量矫正思考
  thinking_story?: string; // 完整剧情（多重思考）
  narrative?: string; // Optional for legacy support
  repairNote?: string; // 本地修复提示
  phone_sync_plan?: any; // 手机剧情同步指令（JSON 字段）
}

export interface PhoneAIResponse {
  allowed: boolean;
  blocked_reason?: string;
  messages?: any[];
  phone_updates?: any;
  tavern_commands?: TavernCommand[];
  short_memory?: string[];
  time_advance_minutes?: number;
  thread_summaries?: { threadId: string; summary: string }[];
  rawResponse?: string;
  thinking?: string;
  repairNote?: string;
}
