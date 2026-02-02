import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
    Smartphone, Users, Flag, Swords, 
    MessageCircle, BookUser, Camera, Globe, 
    Send, Plus, Check, Edit2, Trash2, Heart, 
    Battery, Signal, Lock, Loader2, ArrowLeft,
    Image as ImageIcon,
    LogOut,
    Eye,
    EyeOff,
    Upload,
    ChevronDown,
    ChevronUp,
    MessageSquareDashed,
    Shield,
    Backpack,
    Dna,
    Clock,
    BookOpen,
    Star,
    MessageSquare,
    Crown,
    Activity,
    Coins,
    Home,
    Package
} from 'lucide-react';
import { PhoneState, PhoneThread, PhoneMessage, PhonePost, Confidant, NpcBackgroundTracking, FamiliaState, ForumBoard, ForumPost } from '../../../types';
import { getAvatarColor } from '../../../utils/uiUtils';
import { getTypeLabel, getQualityLabel } from '../../../utils/itemUtils';
import { normalizeForumBoards, normalizeForumPosts } from '../../../utils/normalizers';

interface SocialViewProps {
  phoneState?: PhoneState;
  contacts: Confidant[];
  npcTracking?: NpcBackgroundTracking[];
  familia?: FamiliaState;
  playerName: string;
  hasPhone?: boolean;
  onSendMessage: (text: string, thread: PhoneThread) => void;
  onEditMessage?: (id: string, content: string) => void;
  onDeleteMessage?: (id: string) => void;
  onCreateThread?: (payload: { type: 'private' | 'group' | 'public'; title: string; members: string[] }) => void;
  onCreateMoment?: (content: string, imageDesc?: string) => void;
  onCreatePublicPost?: (payload: { title: string; content: string; imageDesc?: string; boardName?: string }) => void;
  onReplyForumPost?: (payload: { postId: string; content: string }) => void;
  onLikeForumPost?: (postId: string) => void;
  onReadThread?: (threadId: string) => void;
  onWaitReply?: (thread: PhoneThread) => void;
  onUpdateConfidant: (id: string, updates: Partial<Confidant>) => void;
  onAddToQueue: (cmd: string, undoAction?: () => void, dedupeKey?: string) => void;
  isPhoneProcessing?: boolean;
  phoneProcessingThreadId?: string | null;
  phoneProcessingScope?: 'chat' | 'moment' | 'forum' | 'sync' | null;
  onClose?: () => void;
}

type SocialTab = 'PHONE' | 'NETWORK' | 'PARTY' | 'FAMILIA';
type PhoneTab = 'CHAT' | 'CONTACTS' | 'MOMENTS' | 'FORUM';
type ChatType = 'private' | 'group' | 'public';

// --- Helper Components ---
const EmptyState = ({ icon, text }: any) => (
  <div className="h-full flex flex-col items-center justify-center text-zinc-500 opacity-60">
    <div className="mb-2">{icon}</div>
    <p className="font-display uppercase tracking-widest text-xs">{text}</p>
  </div>
);

const InfoBlock = ({ label, content }: any) => (
  <div>
    <h4 className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-1">{label}</h4>
    <p className="text-xs text-black font-medium border-l-2 border-blue-500 pl-2">{content}</p>
  </div>
);

// --- Main Component ---
export const SocialView: React.FC<SocialViewProps> = ({
    phoneState,
    contacts = [],
    npcTracking = [],
    familia,
    playerName,
    hasPhone = true,
    onSendMessage,
    onEditMessage,
    onDeleteMessage,
    onCreateThread,
    onCreateMoment,
    onCreatePublicPost,
    onReplyForumPost,
    onLikeForumPost,
    onReadThread,
    onWaitReply,
    onUpdateConfidant,
    onAddToQueue,
    isPhoneProcessing,
    phoneProcessingThreadId,
    phoneProcessingScope,
    onClose
}) => {
  const [activeTab, setActiveTab] = useState<SocialTab>('PHONE');
  
  // --- Phone State ---
  const phone = phoneState || {
      设备: { 电量: 0, 当前信号: 0, 状态: 'offline' },
      联系人: { 好友: [], 黑名单: [], 最近: [] },
      对话: { 私聊: [], 群聊: [], 公共频道: [] },
      朋友圈: { 仅好友可见: true, 帖子: [] },
      公共帖子: { 板块: [], 帖子: [] },
      待发送: []
  };
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('CHAT');
  const [chatType, setChatType] = useState<ChatType>('private');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [viewingContact, setViewingContact] = useState<Confidant | null>(null);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [isStartingPrivate, setIsStartingPrivate] = useState(false);
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [inputText, setInputText] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [momentText, setMomentText] = useState('');
  const [momentImage, setMomentImage] = useState('');
  const [forumTitle, setForumTitle] = useState('');
  const [forumText, setForumText] = useState('');
  const [forumImage, setForumImage] = useState('');
  const [forumBoardId, setForumBoardId] = useState('');
  const [activeForumPostId, setActiveForumPostId] = useState<string | null>(null);
  const [forumReplyText, setForumReplyText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // --- Network State ---
  const [networkFilter, setNetworkFilter] = useState<'ALL' | 'SPECIAL'>('SPECIAL');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null);

  // --- Party State ---
  const partyMembers = contacts.filter(c => c.是否队友);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(partyMembers[0]?.id || "");
  const selectedPartyMember = partyMembers.find(c => c.id === selectedMemberId);

  // --- Phone Logic ---
  const totalUnread = useMemo(() => {
    const allThreads = [
      ...(phone.对话?.私聊 || []),
      ...(phone.对话?.群聊 || []),
      ...(phone.对话?.公共频道 || [])
    ];
    return allThreads.reduce((sum, t) => sum + (t.未读 || 0), 0);
  }, [phoneState]);

  const getThreadList = (type: ChatType) => {
    if (type === 'private') return phone.对话?.私聊 || [];
    if (type === 'group') return phone.对话?.群聊 || [];
    return phone.对话?.公共频道 || [];
  };

  const sortedThreads = useMemo(() => {
    const list = getThreadList(chatType);
    return [...list].sort((a, b) => {
        const lastA = a.消息?.[a.消息.length - 1]?.timestampValue || 0;
        const lastB = b.消息?.[b.消息.length - 1]?.timestampValue || 0;
        return lastB - lastA;
    });
  }, [phoneState, chatType]);

  const activeThread = useMemo(() => {
    if (!activeThreadId) return null;
    return getThreadList(chatType).find(t => t.id === activeThreadId) || null;
  }, [activeThreadId, chatType, phoneState]);

  const messages = useMemo(() => {
    if (!activeThread) return [];
    return [...(activeThread.消息 || [])].sort((a, b) => (a.timestampValue || 0) - (b.timestampValue || 0));
  }, [activeThread]);

  useEffect(() => {
    if (activeThreadId && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThreadId, messages.length, activeTab]);

  const handleSend = () => {
    if (!activeThread || !inputText.trim()) return;
    if (editingMessageId && onEditMessage) {
        onEditMessage(editingMessageId, inputText.trim());
        setEditingMessageId(null);
    } else {
        onSendMessage(inputText.trim(), activeThread);
    }
    setInputText('');
  };

  const openThreadByTitle = (type: ChatType, title: string, members: string[]) => {
      let existing = getThreadList(type).find(t => t.标题 === title);
      if (!existing && onCreateThread) {
          onCreateThread({ type, title, members });
          // Note: In a real app we'd wait for ID, here we might assume it works or handle async
          // For now, let's just switch tab and type, hoping the update comes through
      }
      setChatType(type);
      if (existing) {
          setActiveThreadId(existing.id);
          onReadThread?.(existing.id);
      }
  };

  const validContacts = contacts.filter(c => c.已交换联系方式);
  const friendSet = new Set(phone.联系人?.好友 || []);

  const visibleMoments = useMemo(() => {
    const posts = phone.朋友圈?.帖子 || [];
    if (!phone.朋友圈?.仅好友可见) return posts;
    return posts.filter(p => p.发布者 === playerName || friendSet.has(p.发布者));
  }, [phoneState, playerName]);

  const forumBoards = useMemo(() => normalizeForumBoards(phone.公共帖子?.板块), [phoneState]);
  const forumPosts = useMemo(() => normalizeForumPosts(phone.公共帖子?.帖子, forumBoards), [phoneState, forumBoards]);
  const activeForumPost = useMemo(() => {
    if (!activeForumPostId) return null;
    return forumPosts.find(post => post.id === activeForumPostId) || null;
  }, [forumPosts, activeForumPostId]);
  const activeForumBoard = useMemo(() => forumBoards.find(b => b.id === forumBoardId) || null, [forumBoards, forumBoardId]);
  const visibleForumPosts = useMemo(() => {
    if (!activeForumBoard) return forumPosts;
    return forumPosts.filter(post => post.板块 === activeForumBoard.名称);
  }, [forumPosts, activeForumBoard]);

  useEffect(() => {
    if (forumBoardId || forumBoards.length === 0) return;
    setForumBoardId(forumBoards[0].id);
  }, [forumBoards, forumBoardId]);

  // --- Network Logic ---
  const handleToggleAttention = (c: Confidant) => {
      const isNowSpecial = !c.特别关注;
      onUpdateConfidant(c.id, { 特别关注: isNowSpecial });
      const cmd = isNowSpecial 
        ? `设置 [${c.姓名}] 为特别关注对象。`
        : `取消 [${c.姓名}] 的特别关注`;
      onAddToQueue(cmd, undefined, `toggle_special_${c.id}`);
  };

  const handleToggleParty = (c: Confidant) => {
      const isNowParty = !c.是否队友;
      onUpdateConfidant(c.id, { 是否队友: isNowParty });
      const cmd = isNowParty ? `邀请 [${c.姓名}] 加入队伍。` : `将 [${c.姓名}] 移出队伍。`;
      onAddToQueue(cmd, undefined, `toggle_party_${c.id}`);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0] && uploadTargetId) {
          const reader = new FileReader();
          reader.onload = (ev) => {
              if (ev.target?.result) {
                  onUpdateConfidant(uploadTargetId, { 头像: ev.target.result as string });
              }
          };
          reader.readAsDataURL(e.target.files[0]);
      }
  };

  const getFilteredConfidants = () => {
      const filtered = networkFilter === 'SPECIAL'
          ? contacts.filter(c => c.特别关注)
          : contacts.filter(c => !c.特别关注);
      return [...filtered].sort((a, b) => Number(!!b.是否在场) - Number(!!a.是否在场));
  };


  // --- Render Sections ---

  const renderPhoneTab = () => (
      <div className="flex flex-col md:flex-row h-full bg-zinc-100">
          {/* Phone Sidebar */}
          <div className="w-full md:w-64 bg-zinc-900 flex flex-col border-r border-zinc-800">
              <div className="p-4 bg-blue-600 text-white flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2">
                      <Smartphone size={18} />
                      <span className="font-display font-bold">手机</span>
                  </div>
                  <div className="flex gap-2 text-[10px]">
                      <div className="flex items-center gap-0.5"><Battery size={10} /> {phone.设备?.电量 || 0}%</div>
                      <div className="flex items-center gap-0.5"><Signal size={10} /> {phone.设备?.当前信号 || 0}/4</div>
                  </div>
              </div>
              
              <div className="flex border-b border-zinc-800">
                  <button onClick={() => setPhoneTab('CHAT')} className={`flex-1 py-3 flex justify-center ${phoneTab === 'CHAT' ? 'text-blue-400 bg-zinc-800' : 'text-zinc-500 hover:text-white'}`}><MessageCircle size={20}/></button>
                  <button onClick={() => setPhoneTab('CONTACTS')} className={`flex-1 py-3 flex justify-center ${phoneTab === 'CONTACTS' ? 'text-blue-400 bg-zinc-800' : 'text-zinc-500 hover:text-white'}`}><BookUser size={20}/></button>
                  <button onClick={() => setPhoneTab('MOMENTS')} className={`flex-1 py-3 flex justify-center ${phoneTab === 'MOMENTS' ? 'text-blue-400 bg-zinc-800' : 'text-zinc-500 hover:text-white'}`}><Camera size={20}/></button>
                  <button onClick={() => setPhoneTab('FORUM')} className={`flex-1 py-3 flex justify-center ${phoneTab === 'FORUM' ? 'text-blue-400 bg-zinc-800' : 'text-zinc-500 hover:text-white'}`}><Globe size={20}/></button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar bg-zinc-900">
                  {/* Thread List / Contact List based on phoneTab */}
                  {phoneTab === 'CHAT' && (
                      <div className="flex flex-col">
                          <div className="flex border-b border-zinc-800 text-[10px] uppercase font-bold text-zinc-500">
                              <button onClick={() => setChatType('private')} className={`flex-1 py-2 ${chatType === 'private' ? 'bg-zinc-800 text-blue-400' : 'hover:text-zinc-300'}`}>私聊</button>
                              <button onClick={() => setChatType('group')} className={`flex-1 py-2 ${chatType === 'group' ? 'bg-zinc-800 text-blue-400' : 'hover:text-zinc-300'}`}>群聊</button>
                              <button onClick={() => setChatType('public')} className={`flex-1 py-2 ${chatType === 'public' ? 'bg-zinc-800 text-blue-400' : 'hover:text-zinc-300'}`}>公共</button>
                          </div>
                          <div className="space-y-0.5">
                              {chatType === 'private' && (
                                  <button onClick={() => setIsStartingPrivate(true)} className="w-full py-2 text-xs text-blue-400 font-bold hover:bg-zinc-800 flex items-center justify-center gap-1 border-b border-zinc-800/50">
                                      <Plus size={12}/> 新对话
                                  </button>
                              )}
                              {chatType === 'group' && (
                                  <button onClick={() => setIsCreatingGroup(true)} className="w-full py-2 text-xs text-blue-400 font-bold hover:bg-zinc-800 flex items-center justify-center gap-1 border-b border-zinc-800/50">
                                      <Plus size={12}/> 新群聊
                                  </button>
                              )}
                              
                              {sortedThreads.map(t => (
                                  <div 
                                      key={t.id} 
                                      onClick={() => { setActiveThreadId(t.id); setViewingContact(null); setIsCreatingGroup(false); setIsStartingPrivate(false); onReadThread?.(t.id); }}
                                      className={`p-3 flex items-center gap-3 cursor-pointer hover:bg-zinc-800 transition-colors ${activeThreadId === t.id ? 'bg-zinc-800 border-l-2 border-blue-500' : 'border-l-2 border-transparent'}`}
                                  >
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${getAvatarColor(t.标题)}`}>
                                          {t.标题[0]}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                          <div className={`text-xs font-bold truncate ${t.未读 ? 'text-white' : 'text-zinc-400'}`}>{t.标题}</div>
                                          <div className="text-[10px] text-zinc-600 truncate">{t.消息?.[t.消息.length-1]?.内容 || '无消息'}</div>
                                      </div>
                                      {t.未读 ? <div className="w-2 h-2 rounded-full bg-blue-500" /> : null}
                                  </div>
                              ))}
                          </div>
                      </div>
                  )}
                  {phoneTab === 'CONTACTS' && (
                      <div className="space-y-0.5">
                          {validContacts.map(c => (
                              <div 
                                  key={c.id} 
                                  onClick={() => { setViewingContact(c); setActiveThreadId(null); setIsCreatingGroup(false); setIsStartingPrivate(false); }}
                                  className="p-3 flex items-center gap-3 cursor-pointer hover:bg-zinc-800 transition-colors border-b border-zinc-800/50"
                              >
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${getAvatarColor(c.姓名)}`}>
                                      {c.姓名[0]}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                      <div className="text-xs font-bold text-zinc-300 truncate">{c.姓名}</div>
                                      <div className="text-[10px] text-zinc-600 truncate">{c.身份}</div>
                                  </div>
                              </div>
                          ))}
                      </div>
                  )}
              </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 relative bg-white flex flex-col overflow-hidden">
                {!hasPhone ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 gap-4">
                        <Lock size={48} className="text-zinc-300"/>
                        <p className="uppercase tracking-widest font-bold">未检测到设备</p>
                    </div>
                ) : (
                    <>
                    {/* Dynamic Content based on selection */}
                    {activeThread ? (
                        <>
                            <div className="p-3 border-b border-zinc-200 bg-zinc-50 flex justify-between items-center shadow-sm z-10">
                                <h3 className="font-bold text-zinc-800">{activeThread.标题}</h3>
                                {onWaitReply && (
                                    <button onClick={() => onWaitReply(activeThread)} className="text-zinc-400 hover:text-blue-500" title="等待回复">
                                        <Clock size={18} />
                                    </button>
                                )}
                            </div>
                            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-100 custom-scrollbar">
                                {messages.map((msg, i) => {
                                    const isMe = msg.发送者 === playerName || msg.发送者 === 'Player';
                                    return (
                                        <div key={i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                            <div className={`max-w-[80%] p-3 text-sm rounded-xl shadow-sm ${isMe ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-zinc-800 border border-zinc-200 rounded-bl-none'}`}>
                                                {!isMe && chatType !== 'private' && <div className="text-[10px] font-bold text-blue-500 mb-1">{msg.发送者}</div>}
                                                <div className="whitespace-pre-wrap">{msg.内容}</div>
                                                {msg.图片描述 && (
                                                    <div className="mt-2 bg-black/10 p-2 rounded flex items-center justify-center text-xs gap-1">
                                                        <ImageIcon size={12}/> {msg.图片描述}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                                <div ref={chatEndRef} />
                            </div>
                            <div className="p-3 bg-white border-t border-zinc-200">
                                <div className="flex gap-2">
                                    <input 
                                        className="flex-1 bg-zinc-100 border border-zinc-300 rounded px-3 py-2 text-sm outline-none focus:border-blue-500 text-black"
                                        placeholder="输入消息..."
                                        value={inputText}
                                        onChange={e => setInputText(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleSend()}
                                    />
                                    <button onClick={handleSend} className="bg-blue-600 text-white px-3 rounded hover:bg-blue-700">
                                        <Send size={18} />
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : viewingContact ? (
                        <div className="flex-1 overflow-y-auto p-8 bg-white">
                             <div className="flex flex-col items-center">
                                 <div className={`w-32 h-32 rounded-full flex items-center justify-center text-4xl text-white font-bold mb-4 shadow-lg ${getAvatarColor(viewingContact.姓名)}`}>
                                     {viewingContact.姓名[0]}
                                 </div>
                                 <h2 className="text-3xl font-display font-bold text-black">{viewingContact.姓名}</h2>
                                 <span className="text-zinc-500 font-mono uppercase tracking-widest text-sm mb-8">{viewingContact.眷族}</span>
                                 
                                 <div className="w-full max-w-md space-y-4">
                                     <InfoBlock label="简介" content={viewingContact.简介 || viewingContact.外貌} />
                                     <div className="grid grid-cols-2 gap-4">
                                         <InfoBlock label="种族" content={viewingContact.种族} />
                                         <InfoBlock label="身份" content={viewingContact.身份} />
                                     </div>
                                     <InfoBlock label="追踪" content={npcTracking.find(t => t.NPC === viewingContact.姓名)?.当前行动 || '无数据'} />
                                 </div>

                                 <button 
                                    onClick={() => {
                                        setViewingContact(null);
                                        setPhoneTab('CHAT');
                                        setChatType('private');
                                        openThreadByTitle('private', viewingContact.姓名, [playerName, viewingContact.姓名]);
                                    }}
                                    className="mt-8 bg-black text-white px-8 py-3 font-bold uppercase tracking-widest hover:bg-blue-600 transition-colors"
                                 >
                                     发消息
                                 </button>
                             </div>
                        </div>
                    ) : phoneTab === 'MOMENTS' ? (
                        <div className="flex-1 flex flex-col bg-zinc-50">
                            <div className="p-4 bg-white border-b border-zinc-200">
                                <textarea 
                                    className="w-full h-20 bg-zinc-50 border border-zinc-200 rounded p-2 text-sm resize-none outline-none focus:border-blue-500 text-black"
                                    placeholder="分享动态..."
                                    value={momentText}
                                    onChange={e => setMomentText(e.target.value)}
                                />
                                <div className="flex justify-between items-center mt-2">
                                    <input 
                                        className="text-xs bg-transparent outline-none text-zinc-600 w-1/2"
                                        placeholder="图片描述 (可选)"
                                        value={momentImage}
                                        onChange={e => setMomentImage(e.target.value)}
                                    />
                                    <button onClick={() => { onCreateMoment?.(momentText, momentImage); setMomentText(''); setMomentImage(''); }} className="text-xs font-bold uppercase bg-black text-white px-4 py-2 rounded hover:bg-blue-600">发布</button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                {visibleMoments.map((post, i) => (
                                    <div key={i} className="bg-white p-4 border border-zinc-200 shadow-sm rounded-lg">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white ${getAvatarColor(post.发布者)}`}>{post.发布者[0]}</div>
                                            <div>
                                                <div className="font-bold text-sm text-black">{post.发布者}</div>
                                                <div className="text-[10px] text-zinc-500">{post.时间戳}</div>
                                            </div>
                                        </div>
                                        <p className="text-sm text-zinc-800">{post.内容}</p>
                                        {post.图片描述 && (
                                            <div className="mt-2 bg-zinc-100 p-2 rounded text-xs text-zinc-500 flex items-center gap-2">
                                                <ImageIcon size={14} className="text-blue-400"/> {post.图片描述}
                                            </div>
                                        )}
                                        <div className="mt-3 pt-2 border-t border-zinc-100 flex gap-4 text-zinc-400 text-xs font-bold">
                                            <button className="hover:text-red-500 flex items-center gap-1"><Heart size={14} /> 赞</button>
                                            <button className="hover:text-blue-500 flex items-center gap-1"><MessageSquare size={14} /> 评论</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : phoneTab === 'FORUM' ? (
                        <div className="flex-1 flex flex-col bg-zinc-50">
                            {!activeForumPost ? (
                                <>
                                    <div className="p-4 bg-white border-b border-zinc-200 space-y-2">
                                        <div className="flex items-center gap-2 overflow-x-auto">
                                            {forumBoards.map(board => (
                                                <button
                                                    key={board.id}
                                                    onClick={() => setForumBoardId(board.id)}
                                                    className={`text-[10px] uppercase tracking-widest px-3 py-1 border ${board.id === forumBoardId ? 'border-blue-500 text-blue-500' : 'border-zinc-200 text-zinc-500 hover:text-zinc-700'}`}
                                                >
                                                    {board.名称}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            className="w-full bg-zinc-50 border border-zinc-200 rounded p-2 text-sm outline-none focus:border-blue-500 text-black"
                                            placeholder="标题 (必填)"
                                            value={forumTitle}
                                            onChange={e => setForumTitle(e.target.value)}
                                        />
                                        <textarea 
                                            className="w-full h-20 bg-zinc-50 border border-zinc-200 rounded p-2 text-sm resize-none outline-none focus:border-blue-500 text-black"
                                            placeholder="发布公共帖子..."
                                            value={forumText}
                                            onChange={e => setForumText(e.target.value)}
                                        />
                                        <input
                                            className="w-full bg-zinc-50 border border-zinc-200 rounded p-2 text-sm outline-none focus:border-blue-500 text-black"
                                            placeholder="图片描述 (可选)"
                                            value={forumImage}
                                            onChange={e => setForumImage(e.target.value)}
                                        />
                                        <div className="flex justify-between items-center">
                                            <select 
                                                className="text-xs bg-zinc-100 border border-zinc-200 rounded p-1 outline-none text-black"
                                                value={forumBoardId}
                                                onChange={e => setForumBoardId(e.target.value)}
                                            >
                                                {forumBoards.map(b => <option key={b.id} value={b.id}>{b.名称}</option>)}
                                            </select>
                                            <button
                                                onClick={() => {
                                                    const title = forumTitle.trim() || forumText.trim().slice(0, 20);
                                                    const content = forumText.trim();
                                                    const boardName = activeForumBoard?.名称 || forumBoards[0]?.名称;
                                                    if (!content) return;
                                                    onCreatePublicPost?.({ title, content, imageDesc: forumImage.trim() || undefined, boardName });
                                                    setForumTitle('');
                                                    setForumText('');
                                                    setForumImage('');
                                                }}
                                                className="text-xs font-bold uppercase bg-black text-white px-4 py-2 rounded hover:bg-blue-600"
                                            >
                                                发布
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                        {visibleForumPosts.map((post) => (
                                            <div key={post.id} className="bg-white p-4 border border-zinc-200 shadow-sm rounded-lg">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white ${getAvatarColor(post.发布者)}`}>{post.发布者[0]}</div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-sm text-black truncate">{post.标题}</div>
                                                        <div className="text-[10px] text-zinc-500">{post.板块} · {post.时间戳}</div>
                                                    </div>
                                                    <button onClick={() => setActiveForumPostId(post.id)} className="ml-auto text-xs text-blue-600">查看</button>
                                                </div>
                                                <p className="text-sm text-zinc-800 line-clamp-2">{post.内容}</p>
                                                <div className="mt-3 flex gap-4 text-zinc-400 text-xs font-bold">
                                                    <button onClick={() => onLikeForumPost?.(post.id)} className="hover:text-red-500 flex items-center gap-1"><Heart size={14} /> {post.点赞数 || 0}</button>
                                                    <span className="flex items-center gap-1"><MessageSquare size={14} /> {post.回复?.length || 0}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className="flex-1 flex flex-col">
                                    <div className="p-3 bg-white border-b border-zinc-200 flex items-center gap-2">
                                        <button onClick={() => setActiveForumPostId(null)} className="text-zinc-500 hover:text-black"><ArrowLeft size={16} /></button>
                                        <div className="min-w-0">
                                            <div className="text-xs text-zinc-500">{activeForumPost.板块}</div>
                                            <div className="font-bold text-sm text-black truncate">{activeForumPost.标题}</div>
                                        </div>
                                    </div>
                                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                        <div className="bg-white p-4 border border-zinc-200 rounded">
                                            <div className="text-[10px] text-zinc-500">{activeForumPost.发布者} · {activeForumPost.时间戳}</div>
                                            <p className="text-sm text-zinc-800 mt-2">{activeForumPost.内容}</p>
                                        </div>
                                        {activeForumPost.回复?.length ? activeForumPost.回复.map(reply => (
                                            <div key={reply.id} className="bg-white p-3 border border-zinc-200 rounded">
                                                <div className="text-[10px] text-zinc-500">{reply.楼层}楼 · {reply.发布者}</div>
                                                <p className="text-xs text-zinc-700 mt-1">{reply.内容}</p>
                                            </div>
                                        )) : (
                                            <div className="text-center text-xs text-zinc-400 border border-dashed border-zinc-200 py-6">暂无回复</div>
                                        )}
                                    </div>
                                    <div className="p-3 bg-white border-t border-zinc-200 flex gap-2">
                                        <input
                                            value={forumReplyText}
                                            onChange={e => setForumReplyText(e.target.value)}
                                            placeholder="回复内容..."
                                            className="flex-1 bg-zinc-50 border border-zinc-200 rounded p-2 text-sm outline-none focus:border-blue-500 text-black"
                                        />
                                        <button
                                            onClick={() => {
                                                if (!forumReplyText.trim()) return;
                                                onReplyForumPost?.({ postId: activeForumPost.id, content: forumReplyText.trim() });
                                                setForumReplyText('');
                                            }}
                                            className="text-xs font-bold uppercase bg-black text-white px-4 py-2 rounded hover:bg-blue-600"
                                        >
                                            回复
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <EmptyState icon={<Smartphone size={48} />} text="选择项目" />
                    )}
                    </>
                )}
          </div>
      </div>
  );

  const renderNetworkTab = () => (
      <div className="flex flex-col md:flex-row h-full bg-zinc-900">
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleAvatarUpload} />
          {/* Network Sidebar */}
          <div className="w-full md:w-64 bg-zinc-950 border-r border-zinc-800 flex flex-col">
              <div className="p-4 bg-pink-600 text-white flex justify-between items-center">
                  <div className="flex items-center gap-2">
                      <Heart size={20} className="fill-current" />
                      <h2 className="font-display font-bold uppercase tracking-wider">人脉关系</h2>
                  </div>
              </div>
              <div className="flex border-b border-zinc-800">
                  <button onClick={() => setNetworkFilter('SPECIAL')} className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest ${networkFilter === 'SPECIAL' ? 'bg-zinc-800 text-pink-500' : 'text-zinc-600 hover:text-white'}`}>特别关心</button>
                  <button onClick={() => setNetworkFilter('ALL')} className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest ${networkFilter === 'ALL' ? 'bg-zinc-800 text-pink-500' : 'text-zinc-600 hover:text-white'}`}>全部</button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-2">
                  {getFilteredConfidants().map(c => (
                      <div 
                        key={c.id} 
                        onClick={() => setViewingContact(c)}
                        className={`p-3 border transition-all cursor-pointer flex items-center gap-3 ${viewingContact?.id === c.id ? 'border-pink-500 bg-pink-900/20' : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-600'}`}
                      >
                          <div className={`w-10 h-10 border border-zinc-600 bg-black flex items-center justify-center overflow-hidden shrink-0`}>
                              {c.头像 ? <img src={c.头像} className="w-full h-full object-cover"/> : <span className="font-bold text-zinc-500">{c.姓名[0]}</span>}
                          </div>
                          <div className="flex-1 min-w-0">
                              <div className={`font-bold text-sm truncate ${viewingContact?.id === c.id ? 'text-white' : 'text-zinc-400'}`}>{c.姓名}</div>
                              <div className="text-[10px] text-pink-400">{c.关系状态}</div>
                          </div>
                          {c.是否在场 && <div className="w-2 h-2 bg-emerald-500 rounded-full" />}
                      </div>
                  ))}
              </div>
          </div>

          {/* Network Detail */}
          <div className="flex-1 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] bg-zinc-900 p-8 overflow-y-auto custom-scrollbar">
              {viewingContact ? (
                  <div className="max-w-4xl mx-auto bg-black/40 border border-zinc-800 p-8 shadow-xl">
                      <div className="flex flex-col md:flex-row gap-8">
                          <div className="w-64 shrink-0 flex flex-col items-center">
                              <div 
                                onClick={() => { setUploadTargetId(viewingContact.id); fileInputRef.current?.click(); }}
                                className="w-56 h-56 bg-zinc-900 border-4 border-pink-500/30 shadow-[0_0_20px_rgba(236,72,153,0.2)] mb-4 overflow-hidden relative group cursor-pointer"
                              >
                                  {viewingContact.头像 ? <img src={viewingContact.头像} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-6xl text-zinc-700">{viewingContact.姓名[0]}</div>}
                                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><Upload className="text-white"/></div>
                              </div>
                              <h1 className="text-4xl font-display uppercase italic text-white text-center">{viewingContact.姓名}</h1>
                              <div className="mt-2 flex flex-col gap-2 w-full">
                                  <button onClick={() => handleToggleAttention(viewingContact)} className={`w-full py-2 text-xs font-bold uppercase tracking-widest border ${viewingContact.特别关注 ? 'bg-yellow-500 border-yellow-500 text-black' : 'border-zinc-600 text-zinc-500 hover:text-white'}`}>
                                      {viewingContact.特别关注 ? '特别关心中' : '设为特别关心'}
                                  </button>
                                  <button onClick={() => handleToggleParty(viewingContact)} className={`w-full py-2 text-xs font-bold uppercase tracking-widest border ${viewingContact.是否队友 ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-zinc-600 text-zinc-500 hover:text-white'}`}>
                                      {viewingContact.是否队友 ? '已入队' : '邀请入队'}
                                  </button>
                              </div>
                          </div>
                          <div className="flex-1 space-y-6">
                               <div className="grid grid-cols-2 gap-4">
                                   <div className="bg-zinc-900/50 p-3 border border-zinc-800">
                                       <span className="text-[10px] text-pink-500 uppercase font-bold block mb-1">好感度</span>
                                       <div className="text-2xl font-display text-white flex items-center gap-2"><Heart className="fill-current text-pink-600"/> {viewingContact.好感度}</div>
                                   </div>
                                   <div className="bg-zinc-900/50 p-3 border border-zinc-800">
                                       <span className="text-[10px] text-pink-500 uppercase font-bold block mb-1">关系</span>
                                       <div className="text-xl text-zinc-300">{viewingContact.关系状态}</div>
                                   </div>
                               </div>

                               <div className="space-y-4">
                                   <InfoBlock label="背景" content={viewingContact.背景 || "未知"} />
                                   <div className="grid grid-cols-2 gap-4">
                                       <InfoBlock label="种族" content={viewingContact.种族} />
                                       <InfoBlock label="眷族" content={viewingContact.眷族} />
                                   </div>
                                   <InfoBlock label="性格" content={viewingContact.性格 || "未知"} />
                                   <div className="bg-black/30 p-4 border border-zinc-800">
                                       <h4 className="text-[10px] text-zinc-500 uppercase font-bold mb-2 flex items-center gap-2"><MessageSquareDashed size={12}/> 关键记忆</h4>
                                       <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                                           {viewingContact.记忆?.map((m, i) => (
                                               <div key={i} className="text-xs text-zinc-400 border-b border-zinc-800/50 pb-1">
                                                   <span className="text-zinc-600 font-mono mr-2">[{m.时间戳.split(' ')[1]}]</span>
                                                   {m.内容}
                                               </div>
                                           ))}
                                       </div>
                                   </div>
                               </div>
                          </div>
                      </div>
                  </div>
              ) : (
                  <div className="flex flex-col items-center justify-center h-full text-zinc-600 gap-4">
                      <Heart size={64} className="opacity-20"/>
                      <div className="font-display uppercase tracking-widest text-xl">选择联系人</div>
                  </div>
              )}
          </div>
      </div>
  );

  const renderPartyTab = () => (
      <div className="flex flex-col md:flex-row h-full bg-red-950/20">
          {/* Party List */}
          <div className="w-full md:w-72 bg-zinc-950 border-r border-red-900/30 flex flex-col">
              <div className="p-4 bg-red-700 text-white flex items-center gap-2">
                  <Swords size={20} />
                  <h2 className="font-display font-bold uppercase tracking-wider">队伍成员</h2>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
                  {partyMembers.length > 0 ? partyMembers.map(c => (
                      <div 
                        key={c.id}
                        onClick={() => setSelectedMemberId(c.id)}
                        className={`group relative p-3 border-l-4 transition-all cursor-pointer overflow-hidden ${selectedMemberId === c.id ? 'bg-red-900/40 border-red-500' : 'bg-zinc-900/60 border-zinc-700 hover:bg-zinc-800'}`}
                      >
                          <div className="flex items-center gap-3 relative z-10">
                              <div className={`w-10 h-10 border-2 flex items-center justify-center font-bold text-lg shrink-0 ${selectedMemberId === c.id ? 'border-red-400 text-white' : 'border-zinc-600 text-zinc-500'}`}>
                                  {c.姓名[0]}
                              </div>
                              <div className="flex-1 min-w-0">
                                  <div className={`font-display uppercase italic text-lg leading-none ${selectedMemberId === c.id ? 'text-white' : 'text-zinc-400'}`}>{c.姓名}</div>
                                  <div className="text-[9px] font-bold uppercase text-zinc-500 mt-1">LV.{c.等级} | {c.身份}</div>
                              </div>
                              {selectedMemberId === c.id && <Crown size={16} className="text-yellow-500"/>}
                          </div>
                      </div>
                  )) : (
                      <div className="text-center py-10 text-zinc-500 italic">暂无队员。请从人脉中邀请。</div>
                  )}
              </div>
          </div>

          {/* Party Member Detail */}
          <div className="flex-1 bg-gradient-to-br from-black to-red-950/40 p-8 overflow-y-auto custom-scrollbar">
              {selectedPartyMember ? (
                  <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4">
                      {/* Header */}
                      <div className="flex justify-between items-end border-b-2 border-red-600/50 pb-4">
                          <div>
                              <h1 className="text-6xl font-display font-black text-white italic tracking-tighter uppercase">{selectedPartyMember.姓名}</h1>
                              <div className="flex gap-4 text-xs font-mono text-red-200/60 mt-2">
                                  <span>{selectedPartyMember.种族}</span>
                                  <span>{selectedPartyMember.性别}</span>
                                  <span>{selectedPartyMember.年龄}岁</span>
                              </div>
                          </div>
                          <div className="text-right">
                              <div className="text-[10px] text-red-400 uppercase font-bold tracking-widest">等级</div>
                              <div className="text-5xl font-display text-white">{selectedPartyMember.等级}</div>
                          </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                          {/* Stats */}
                          <div className="bg-black/50 border border-red-900/30 p-6 space-y-6">
                              <div>
                                  <h4 className="text-red-500 font-bold uppercase text-xs mb-4 flex items-center gap-2"><Activity size={14}/> 状态</h4>
                                  <div className="space-y-3">
                                      <div className="flex items-center gap-3 text-xs font-bold text-white">
                                          <span className="w-8">HP</span>
                                          <div className="flex-1 h-3 bg-zinc-900 overflow-hidden skew-x-[-15deg]"><div className="h-full bg-green-600" style={{ width: `${(selectedPartyMember.生存数值?.当前生命||100)/(selectedPartyMember.生存数值?.最大生命||100)*100}%` }}/></div>
                                          <span className="w-16 text-right text-zinc-500">{selectedPartyMember.生存数值?.当前生命}/{selectedPartyMember.生存数值?.最大生命}</span>
                                      </div>
                                      <div className="flex items-center gap-3 text-xs font-bold text-white">
                                          <span className="w-8">MP</span>
                                          <div className="flex-1 h-3 bg-zinc-900 overflow-hidden skew-x-[-15deg]"><div className="h-full bg-purple-600" style={{ width: `${(selectedPartyMember.生存数值?.当前精神||50)/(selectedPartyMember.生存数值?.最大精神||50)*100}%` }}/></div>
                                          <span className="w-16 text-right text-zinc-500">{selectedPartyMember.生存数值?.当前精神}/{selectedPartyMember.生存数值?.最大精神}</span>
                                      </div>
                                  </div>
                              </div>
                              
                              <div>
                                  <h4 className="text-red-500 font-bold uppercase text-xs mb-4 flex items-center gap-2"><Dna size={14}/> 属性</h4>
                                  <div className="grid grid-cols-2 gap-3">
                                      {['力量','耐久','灵巧','敏捷','魔力'].map(attr => (
                                          <div key={attr} className="bg-zinc-900/50 p-2 flex justify-between items-center border border-zinc-800">
                                              <span className="text-[10px] uppercase text-zinc-500">{attr}</span>
                                              <span className="font-display text-lg text-white">{(selectedPartyMember.能力值 as any)?.[attr] || '-'}</span>
                                          </div>
                                      ))}
                                  </div>
                              </div>
                          </div>

                          {/* Gear & Bag */}
                          <div className="space-y-6">
                               <div className="bg-zinc-900/40 border border-zinc-800 p-6">
                                   <h4 className="text-zinc-400 font-bold uppercase text-xs mb-4 flex items-center gap-2"><Shield size={14}/> 装备</h4>
                                   <div className="space-y-3">
                                       <div className="flex flex-col">
                                           <span className="text-[9px] uppercase text-zinc-600 font-bold">主手武器</span>
                                           <div className="text-lg font-display text-white border-b border-zinc-700 pb-1">{selectedPartyMember.装备?.主手 || "未装备"}</div>
                                       </div>
                                       <div className="flex flex-col">
                                           <span className="text-[9px] uppercase text-zinc-600 font-bold">防具</span>
                                           <div className="text-lg font-display text-white border-b border-zinc-700 pb-1">{selectedPartyMember.装备?.身体 || "未装备"}</div>
                                       </div>
                                   </div>
                               </div>

                               <div className="bg-zinc-900/40 border border-zinc-800 p-6 flex-1">
                                   <h4 className="text-zinc-400 font-bold uppercase text-xs mb-4 flex items-center gap-2"><Backpack size={14}/> 背包</h4>
                                   <div className="flex flex-wrap gap-2">
                                       {selectedPartyMember.背包 && selectedPartyMember.背包.length > 0 ? selectedPartyMember.背包.map((item, i) => (
                                           <span key={i} className="text-[10px] bg-black border border-zinc-800 text-zinc-300 px-2 py-1">
                                               {item.名称} x{item.数量}
                                           </span>
                                       )) : <span className="text-zinc-600 italic text-xs">空</span>}
                                   </div>
                               </div>
                          </div>
                      </div>
                  </div>
              ) : (
                  <div className="flex flex-col items-center justify-center h-full text-zinc-600 gap-4 opacity-50">
                      <Swords size={64}/>
                      <div className="font-display uppercase tracking-widest text-xl">选择队员</div>
                  </div>
              )}
          </div>
      </div>
  );

  const renderFamiliaTab = () => {
      const safeFamilia = familia || { 名称: "None", 主神: "None", 等级: "I", 资金: 0, 声望: 0, 仓库: [], 设施状态: {} };
      return (
          <div className="flex-1 bg-blue-950/20 h-full p-8 overflow-y-auto custom-scrollbar">
               <div className="max-w-5xl mx-auto space-y-8">
                   <div className="text-center mb-12">
                       <div className="inline-block border-4 border-double border-blue-400/30 p-8 bg-black/60 transform -rotate-1 shadow-2xl">
                           <h1 className="text-6xl md:text-7xl font-display font-black text-blue-100 uppercase tracking-tighter text-shadow-blue mb-2">{safeFamilia.名称}</h1>
                           <div className="text-blue-300/60 font-mono tracking-[0.5em] text-sm uppercase">Familia Myth</div>
                       </div>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                       <div className="bg-black/40 border border-blue-500/30 p-6 flex items-center gap-4 hover:bg-blue-900/10 transition-colors">
                           <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white"><Coins /></div>
                           <div>
                               <div className="text-xs text-blue-400 uppercase font-bold tracking-widest">资金</div>
                               <div className="text-2xl font-mono text-white">{safeFamilia.资金?.toLocaleString() || 0}</div>
                           </div>
                       </div>
                       <div className="bg-black/40 border border-blue-500/30 p-6 flex items-center gap-4 hover:bg-blue-900/10 transition-colors">
                           <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white"><Home /></div>
                           <div>
                               <div className="text-xs text-blue-400 uppercase font-bold tracking-widest">等级</div>
                               <div className="text-2xl font-mono text-white">{safeFamilia.等级}</div>
                           </div>
                       </div>
                       <div className="bg-black/40 border border-blue-500/30 p-6 flex items-center gap-4 hover:bg-blue-900/10 transition-colors">
                           <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white"><Crown /></div>
                           <div className="flex-1">
                               <div className="text-xs text-blue-400 uppercase font-bold tracking-widest">声望</div>
                               <div className="text-2xl font-mono text-white mb-1">{safeFamilia.声望 || 0}</div>
                               <div className="h-1 bg-blue-950 rounded-full overflow-hidden"><div className="h-full bg-blue-400" style={{ width: `${Math.min(100, (safeFamilia.声望||0)/100)}%` }}/></div>
                           </div>
                       </div>
                   </div>

                   <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                       <div className="bg-black/40 border-t-4 border-blue-600 p-6">
                           <h3 className="text-xl font-display uppercase text-white mb-6 flex items-center gap-3">
                               <Package className="text-blue-500"/> 仓库
                           </h3>
                           <div className="min-h-[200px] bg-blue-900/10 p-4 border border-blue-900/30">
                               {safeFamilia.仓库 && safeFamilia.仓库.length > 0 ? (
                                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                       {safeFamilia.仓库.map((item, i) => (
                                           <div key={i} className="flex justify-between items-center bg-black/40 p-2 border border-blue-900/30 text-sm">
                                               <span className="text-zinc-300">{item.名称}</span>
                                               <span className="text-blue-400 font-mono">x{item.数量}</span>
                                           </div>
                                       ))}
                                   </div>
                               ) : <div className="text-center py-10 text-zinc-600 italic">仓库空空如也</div>}
                           </div>
                       </div>

                       <div className="bg-black/40 border-t-4 border-purple-600 p-6">
                           <h3 className="text-xl font-display uppercase text-white mb-6 flex items-center gap-3">
                               <Home className="text-purple-500"/> 设施状态
                           </h3>
                           <div className="min-h-[200px] bg-purple-900/10 p-4 border border-purple-900/30">
                               {Object.keys(safeFamilia.设施状态 || {}).length > 0 ? (
                                   <pre className="text-xs text-zinc-300 font-mono">{JSON.stringify(safeFamilia.设施状态, null, 2)}</pre>
                               ) : <div className="text-center py-10 text-zinc-600 italic">暂无特殊设施。</div>}
                           </div>
                       </div>
                   </div>
               </div>
          </div>
      );
  }

  return (
    <div className="w-full h-full flex flex-col md:flex-row overflow-hidden bg-dungeon-black animate-in fade-in duration-300">
        
        {/* Main Sidebar */}
        <div className="md:w-16 bg-zinc-950 border-r border-zinc-800 flex flex-col items-center py-4 gap-4 z-20">
             <NavButton icon={<Smartphone size={24}/>} active={activeTab === 'PHONE'} onClick={() => setActiveTab('PHONE')} tooltip="手机"/>
             <NavButton icon={<Users size={24}/>} active={activeTab === 'NETWORK'} onClick={() => setActiveTab('NETWORK')} tooltip="人脉"/>
             <NavButton icon={<Swords size={24}/>} active={activeTab === 'PARTY'} onClick={() => setActiveTab('PARTY')} tooltip="队伍"/>
             <NavButton icon={<Flag size={24}/>} active={activeTab === 'FAMILIA'} onClick={() => setActiveTab('FAMILIA')} tooltip="眷族"/>
             
             {onClose && (
                 <div className="mt-auto">
                     <NavButton icon={<LogOut size={24}/>} active={false} onClick={onClose} tooltip="返回"/>
                 </div>
             )}
        </div>

        {/* Content */}
        <div className="flex-1 relative overflow-hidden">
             {activeTab === 'PHONE' && renderPhoneTab()}
             {activeTab === 'NETWORK' && renderNetworkTab()}
             {activeTab === 'PARTY' && renderPartyTab()}
             {activeTab === 'FAMILIA' && renderFamiliaTab()}
        </div>
    </div>
  );
};

const NavButton = ({ icon, active, onClick, tooltip }: any) => (
    <button 
        onClick={onClick}
        title={tooltip}
        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${active ? 'bg-blue-600 text-white shadow-lg scale-110' : 'text-zinc-500 hover:text-white hover:bg-zinc-800'}`}
    >
        {icon}
    </button>
);
