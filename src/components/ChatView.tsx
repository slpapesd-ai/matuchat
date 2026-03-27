import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Check, Store, Star, Settings, Plus, Send, Image as ImageIcon, Search, Users, ShieldAlert, User, Video, Camera } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserData, View, Message } from '../types';
import { API_URL } from '../constants';

interface ChatViewProps {
  user: UserData;
  setView: (view: View) => void;
  setViewingUserId: (id: number | null) => void;
  selectedChat: any;
  setSelectedChat: (chat: any) => void;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  setAutoOpenMod: (open: boolean) => void;
  setNotifications: (n: any[]) => void;
  setContacts: (c: any[]) => void;
  contacts: any[];
  socketRef: React.MutableRefObject<any>;
}

const ChatView = ({ user, setView, setViewingUserId, selectedChat, setSelectedChat, messages, setMessages, setAutoOpenMod, setNotifications, setContacts, contacts, socketRef }: ChatViewProps) => {
  if (!user) return null;
  const [groups, setGroups] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [isEditingGroup, setIsEditingGroup] = useState(false);
  const [isAddingMembers, setIsAddingMembers] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupImage, setGroupImage] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ users: any[], posts: any[] }>({ users: [], posts: [] });
  const [streak, setStreak] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const groupImageInputRef = useRef<HTMLInputElement>(null);

  const fetchGroups = () => {
    fetch(`${API_URL}/users/${user.id}/groups`)
      .then(r => r.json())
      .then(data => {
        const groupsData = Array.isArray(data) ? data : (data.groups || []);
        setGroups(groupsData);
      })
      .catch(err => console.error("Fetch groups failed", err));
  };

  const fetchContacts = () => {
    fetch(`${API_URL}/users/${user.id}/contacts`)
      .then(r => r.json())
      .then(data => {
        const contactsData = Array.isArray(data) ? data : (data.contacts || []);
        setContacts(contactsData);
      })
      .catch(err => console.error("Fetch contacts failed", err));
  };

  const fetchStreak = () => {
    if (!selectedChat) return;
    const params = selectedChat.is_group 
      ? `group_id=${selectedChat.id}` 
      : `user1_id=${user.id}&user2_id=${selectedChat.id}`;
    fetch(`${API_URL}/streaks?${params}`).then(r => r.json()).then(setStreak);
  };

  useEffect(() => {
    fetchGroups();
    fetchContacts();
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (q.length > 2) {
      try {
        const res = await fetch(`${API_URL}/search?q=${q}&user_id=${user.id}`);
        const data = await res.json();
        setSearchResults({
          users: Array.isArray(data.users) ? data.users : [],
          posts: Array.isArray(data.posts) ? data.posts : []
        });
      } catch (err) {
        console.error("Chat search failed", err);
      }
    } else {
      setSearchResults({ users: [], posts: [] });
    }
  };

  useEffect(() => {
    if (selectedChat) {
      const params = selectedChat.is_group 
        ? `group_id=${selectedChat.id}` 
        : `sender_id=${user.id}&receiver_id=${selectedChat.id}&current_user_id=${user.id}`;
      fetch(`${API_URL}/messages?${params}`)
        .then(r => r.json())
        .then(data => {
          const messagesData = Array.isArray(data) ? data : (data.messages || []);
          setMessages(messagesData);
        })
        .catch(err => console.error("Fetch messages failed", err));
      fetchStreak();
      // Refresh notifications since we might have marked messages as read
      fetch(`${API_URL}/users/${user.id}/notifications`)
        .then(r => r.json())
        .then(data => {
          if (typeof data === 'object' && data !== null) {
            setNotifications(data.unread_messages !== undefined ? data : { unread_messages: 0 });
          }
        })
        .catch(err => console.error("Fetch notifications failed", err));
    }
  }, [selectedChat, user.id, setMessages]);

  const sendMessage = async (mediaUrl?: string) => {
    if (!newMessage && !mediaUrl) return;
    const body = {
      sender_id: user.id,
      receiver_id: selectedChat.is_group ? null : selectedChat.id,
      group_id: selectedChat.is_group ? selectedChat.id : null,
      content: newMessage,
      media_url: mediaUrl,
      is_group: selectedChat.is_group
    };
    await fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    setNewMessage('');
    fetchContacts();
  };

  const deleteMessage = async (id: number) => {
    if (!confirm('¿Eliminar mensaje?')) return;
    await fetch(`${API_URL}/messages/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.id })
    });
    setMessages((prev: any[]) => prev.filter(m => m.id !== id));
  };

  const handleMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => sendMessage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  if (selectedChat) {
    return (
      <div className="h-screen bg-chrome-100 flex flex-col">
        <div className="bg-chrome-900 text-white p-4 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button onClick={() => setSelectedChat(null)}><ArrowLeft /></button>
              <div 
                className="w-10 h-10 rounded-full bg-chrome-200 overflow-hidden border-2 border-white cursor-pointer"
                onClick={() => { setViewingUserId(selectedChat.id); setView('profile'); }}
              >
                <img src={selectedChat.profilePic || selectedChat.image_url || `https://picsum.photos/seed/${selectedChat.id}/100/100`} alt={selectedChat.username || selectedChat.name || 'Chat'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center space-x-2">
                <p 
                  className="font-black uppercase italic cursor-pointer hover:underline"
                  onClick={() => { setViewingUserId(selectedChat.id); setView('profile'); }}
                >
                  {selectedChat.username || selectedChat.name || 'Chat'}
                </p>
                {selectedChat.is_owner && (
                  <div className="flex items-center justify-center bg-yellow-400 rounded-full p-0.5 shadow-[0_0_10px_rgba(250,204,21,0.5)] border border-yellow-600">
                    <span className="text-[8px]">👑</span>
                  </div>
                )}
                {selectedChat.is_verified && (
                  <Check size={10} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />
                )}
                {selectedChat.is_food_local && (
                  <Store size={10} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />
                )}
                {selectedChat.is_matustar && (
                  <Star size={10} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-white rounded-full p-0.5" />
                )}
              </div>
              {streak && (
                <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-full ${streak.count > 0 ? 'bg-orange-500 animate-bounce' : 'bg-chrome-200 opacity-50'}`}>
                  <span className="text-[10px] font-black italic">🔥 {streak.count} RACHINA</span>
                </div>
              )}
            </div>
          {selectedChat.is_group && (
            <div className="flex space-x-2">
              <button onClick={() => {
                setGroupName(selectedChat.name);
                setGroupImage(selectedChat.image_url || '');
                setIsEditingGroup(true);
              }} className="p-2 hover:bg-white/20 rounded-full">
                <Settings size={20} />
              </button>
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.sender_id === user.id ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[80%] p-3 rounded-2xl border-2 border-chrome-900 font-bold relative group ${m.sender_id === user.id ? 'bg-chrome-900 text-white' : 'bg-white'}`}
                onDoubleClick={() => (m.sender_id === user.id || user?.is_owner) && deleteMessage(m.id)}
              >
                {(m.sender_id === user.id || user?.is_owner) && (
                  <button 
                    onClick={() => deleteMessage(m.id)}
                    className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Plus className="rotate-45" size={12} />
                  </button>
                )}
                {m.shared_post_id && (
                  <div className="mb-2 p-2 bg-chrome-100 text-black rounded border-2 border-chrome-900 text-[10px] italic">
                    Post Compartido
                  </div>
                )}
                {m.media_url && (
                  <div className="mb-2 rounded-lg overflow-hidden border border-white/20">
                    {m.media_url.startsWith('data:video') || m.media_url.endsWith('.mp4') ? <video src={m.media_url} controls className="w-full" /> : <img src={m.media_url} className="w-full" referrerPolicy="no-referrer" />}
                  </div>
                )}
                <p className="text-sm">{m.content}</p>
                <p className="text-[8px] opacity-50 mt-1">{new Date(m.created_at).toLocaleTimeString()}</p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <div className="p-4 bg-white border-t-2 border-chrome-900 flex items-center space-x-2 pb-24">
          <button onClick={() => fileInputRef.current?.click()} className="p-2 bg-chrome-100 rounded-full border-2 border-chrome-900"><ImageIcon size={20} /></button>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/*" onChange={handleMediaSelect} />
          <input 
            className="flex-1 chrome-input" 
            placeholder="ESCRIBE AQUÍ..." 
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            onKeyPress={e => e.key === 'Enter' && sendMessage()}
          />
          <button onClick={() => sendMessage()} className="p-3 bg-chrome-900 text-white rounded-full"><Send size={20} /></button>
        </div>

        {/* Group Settings Modal */}
        <AnimatePresence>
          {isEditingGroup && (
            <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="chrome-card p-6 w-full max-w-md bg-white space-y-4">
                <h2 className="text-xl font-black italic uppercase border-b-4 border-chrome-900 pb-2">Ajustes del Grupo</h2>
                <div className="flex flex-col items-center space-y-4">
                  <div onClick={() => groupImageInputRef.current?.click()} className="w-24 h-24 rounded-full bg-chrome-200 border-4 border-chrome-900 overflow-hidden cursor-pointer relative group">
                    <img src={groupImage || `https://picsum.photos/seed/g${selectedChat.id || 'default'}/200/200`} alt="Group" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="text-white" size={24} />
                    </div>
                  </div>
                  <input type="file" ref={groupImageInputRef} className="hidden" accept="image/*" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => setGroupImage(reader.result as string);
                      reader.readAsDataURL(file);
                    }
                  }} />
                  <input className="chrome-input w-full" placeholder="NOMBRE DEL GRUPO" value={groupName} onChange={e => setGroupName(e.target.value)} />
                </div>
                <div className="flex flex-col space-y-2">
                  <button onClick={async () => {
                    await fetch(`${API_URL}/groups/${selectedChat.id}`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name: groupName, image_url: groupImage })
                    });
                    setSelectedChat({...selectedChat, name: groupName, image_url: groupImage});
                    setIsEditingGroup(false);
                    fetchGroups();
                  }} className="chrome-button">GUARDAR CAMBIOS</button>
                  <button onClick={() => setIsAddingMembers(true)} className="chrome-button bg-emerald-100 text-emerald-900 border-emerald-900">AGREGAR MIEMBROS</button>
                  <button onClick={() => setIsEditingGroup(false)} className="chrome-button bg-red-100 text-red-900 border-red-900">CERRAR</button>
                </div>
              </div>
            </div>
          )}
        </AnimatePresence>

        {/* Add Members Modal */}
        <AnimatePresence>
          {isAddingMembers && (
            <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="chrome-card p-6 w-full max-w-md bg-white space-y-4">
                <h2 className="text-xl font-black italic uppercase border-b-4 border-chrome-900 pb-2">Agregar Miembros</h2>
                <p className="text-[10px] font-bold opacity-50 uppercase">Contactos recientes</p>
                <div className="max-h-60 overflow-y-auto space-y-2 scrollbar-hide">
                  {contacts.map(c => (
                    <div key={c.id} onClick={() => {
                      if (selectedMembers.includes(c.id)) {
                        setSelectedMembers(selectedMembers.filter(id => id !== c.id));
                      } else {
                        setSelectedMembers([...selectedMembers, c.id]);
                      }
                    }} className={`flex items-center space-x-3 p-2 border-2 cursor-pointer transition-colors ${selectedMembers.includes(c.id) ? 'bg-chrome-900 text-white border-chrome-900' : 'hover:bg-chrome-100 border-transparent'}`}>
                      <div className="w-10 h-10 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black overflow-hidden">
                        {c.profilePic ? <img src={c.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : c.username[0].toUpperCase()}
                      </div>
                      <span className="font-black uppercase text-sm flex-1">{c.username}</span>
                      {selectedMembers.includes(c.id) && <Plus className="rotate-45" size={20} />}
                    </div>
                  ))}
                  {contacts.length === 0 && <p className="text-center opacity-50 font-bold py-4">No tienes contactos recientes</p>}
                </div>
                <div className="flex space-x-2">
                  <button onClick={async () => {
                    await fetch(`${API_URL}/groups/${selectedChat.id}/members`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ members: selectedMembers })
                    });
                    setIsAddingMembers(false);
                    setSelectedMembers([]);
                  }} className="chrome-button flex-1" disabled={selectedMembers.length === 0}>AGREGAR</button>
                  <button onClick={() => { setIsAddingMembers(false); setSelectedMembers([]); }} className="chrome-button flex-1 bg-red-100 text-red-900 border-red-900">CANCELAR</button>
                </div>
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 pb-24">
      <div className="flex justify-between items-center">
        <h1 className="matu-title text-3xl italic">Mis Chats!</h1>
        <button onClick={() => setIsCreatingGroup(true)} className="chrome-button flex items-center space-x-2">
          <Users size={18} /> <span>GRUPO</span>
        </button>
      </div>

      <div className="relative">
        <input 
          className="chrome-input w-full pl-10" 
          placeholder="BUSCAR PERSONAS O VIDEOS..." 
          value={searchQuery}
          onChange={e => handleSearch(e.target.value)}
        />
        <Search className="absolute left-3 top-3 opacity-50" size={20} />
      </div>

      {searchQuery.length > 2 && (
        <div className="space-y-4 bg-chrome-100 p-4 rounded-2xl border-2 border-chrome-900">
          <p className="text-[10px] font-black uppercase opacity-50">Resultados de búsqueda</p>
          <div className="space-y-2">
            {searchResults.users.map(u => (
              <div key={u.id} className="flex items-center justify-between p-2 hover:bg-white cursor-pointer rounded-xl transition-colors">
                <div className="flex items-center space-x-3 flex-1" onClick={() => { setSelectedChat(u); setSearchQuery(''); }}>
                <div className="w-10 h-10 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black overflow-hidden">
                  {u.profilePic ? <img src={u.profilePic} alt={u.username || 'User'} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : (u.username ? u.username[0].toUpperCase() : '?')}
                </div>
                  <span className="font-black uppercase text-sm">{u.username}</span>
                  {u.is_verified && <Check size={10} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5 flex-shrink-0" />}
                  {u.is_food_local && <Store size={10} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5 flex-shrink-0" />}
                  {u.is_matustar && <Star size={10} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-white rounded-full p-0.5 flex-shrink-0" />}
                </div>
                <div className="flex items-center space-x-2">
                  {Boolean(user?.is_owner) && u.id !== user?.id && (
                    <button 
                      onClick={() => { setViewingUserId(u.id); setView('profile'); setSearchQuery(''); setAutoOpenMod(true); }}
                      className="p-2 bg-yellow-400 text-chrome-900 rounded-full border-2 border-chrome-900"
                    >
                      <ShieldAlert size={16} />
                    </button>
                  )}
                  <button 
                    onClick={() => { setViewingUserId(u.id); setView('profile'); setSearchQuery(''); }}
                    className="p-2 bg-chrome-900 text-white rounded-full"
                  >
                    <User size={16} />
                  </button>
                </div>
              </div>
            ))}
            {searchResults.posts.filter(p => p.type === 'short' || p.media_type === 'video').map(p => (
              <div key={p.id} onClick={() => { setView('shorts'); setSearchQuery(''); }} className="flex items-center space-x-3 p-2 hover:bg-white cursor-pointer rounded-xl transition-colors">
                <div className="w-10 h-10 bg-black border-2 border-chrome-900 flex items-center justify-center overflow-hidden">
                  <Video size={16} className="text-white" />
                </div>
                <div className="flex-1">
                  <p className="font-black uppercase text-[10px]">{p.content || 'Video'}</p>
                  <p className="text-[8px] opacity-50">@{p.username}</p>
                </div>
              </div>
            ))}
            {searchResults.users.length === 0 && searchResults.posts.length === 0 && (
              <p className="text-center text-[10px] font-bold opacity-50">No se encontraron resultados aproximados</p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-[10px] font-black opacity-50 uppercase">Grupos</p>
        {groups.map(g => (
          <button key={g.id} onClick={() => setSelectedChat({...g, is_group: true})} className="w-full chrome-card p-3 flex items-center space-x-4 bg-white hover:bg-chrome-100 transition-colors">
            <div className="w-12 h-12 rounded-full bg-chrome-900 border-2 border-chrome-900 overflow-hidden">
              <img src={g.image_url || `https://picsum.photos/seed/g${g.id}/100/100`} alt={g.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <div className="text-left flex-1">
              <div className="flex items-center justify-between">
                <p className="font-black uppercase italic">{g.name}</p>
                {g.streak_count > 0 && (
                  <span className="text-[10px] font-black text-orange-500 animate-pulse">🔥 {g.streak_count}</span>
                )}
              </div>
              <p className="text-[10px] opacity-50">Chat de grupo</p>
            </div>
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-[10px] font-black opacity-50 uppercase">Mensajes Directos</p>
        {contacts.map((c) => (
          <div key={c.id} onClick={() => setSelectedChat(c)} className="w-full chrome-card p-3 flex items-center space-x-4 bg-white hover:bg-chrome-100 transition-colors cursor-pointer">
            <div 
              className="w-12 h-12 rounded-full bg-chrome-200 border-2 border-chrome-900 overflow-hidden flex-shrink-0"
              onClick={(e) => { e.stopPropagation(); setViewingUserId(c.id); setView('profile'); }}
            >
              <img src={c.profilePic || `https://picsum.photos/seed/${c.id}/100/100`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <div className="text-left flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1 min-w-0">
                  <p className="font-black uppercase italic truncate">{c.username}</p>
                  {c.is_verified && <Check size={10} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5 flex-shrink-0" />}
                  {c.is_food_local && <Store size={10} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5 flex-shrink-0" />}
                  {c.is_matustar && <Star size={10} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-white rounded-full p-0.5 flex-shrink-0" />}
                  {c.streak_count > 0 && (
                    <span className="text-[10px] font-black text-orange-500 animate-pulse flex-shrink-0">🔥 {c.streak_count}</span>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  {c.unread_count > 0 && (
                    <span className="bg-red-600 text-white text-[8px] font-black rounded-full w-4 h-4 flex items-center justify-center">
                      {c.unread_count}
                    </span>
                  )}
                  {Boolean(user?.is_owner) && c.id !== user?.id && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); setViewingUserId(c.id); setView('profile'); setAutoOpenMod(true); }}
                      className="p-1.5 bg-yellow-400 text-chrome-900 rounded-full border-2 border-chrome-900 shadow-sm"
                    >
                      <ShieldAlert size={12} />
                    </button>
                  )}
                  <p className="text-[8px] opacity-50">{c.last_message_time ? new Date(c.last_message_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}</p>
                </div>
              </div>
              <p className="text-[10px] opacity-50 truncate">{c.last_message || 'Sin mensajes aún'}</p>
            </div>
          </div>
        ))}
        {contacts.length === 0 && (
          <div className="py-10 text-center opacity-50 font-black uppercase text-xs">Busca a alguien para chatear</div>
        )}
      </div>

      <AnimatePresence>
        {isCreatingGroup && (
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
            <div className="chrome-card p-6 w-full max-w-md bg-white space-y-4">
              <h2 className="text-xl font-black italic uppercase border-b-4 border-chrome-900 pb-2">Crear Grupo</h2>
              <div className="space-y-4">
                <input className="chrome-input w-full" placeholder="NOMBRE DEL GRUPO" value={groupName} onChange={e => setGroupName(e.target.value)} />
                
                <p className="text-[10px] font-bold opacity-50 uppercase">Seleccionar Miembros</p>
                <div className="max-h-40 overflow-y-auto space-y-2 scrollbar-hide">
                  {contacts.map(c => (
                    <div key={c.id} onClick={() => {
                      if (selectedMembers.includes(c.id)) {
                        setSelectedMembers(selectedMembers.filter(id => id !== c.id));
                      } else {
                        setSelectedMembers([...selectedMembers, c.id]);
                      }
                    }} className={`flex items-center space-x-3 p-2 border-2 cursor-pointer transition-colors ${selectedMembers.includes(c.id) ? 'bg-chrome-900 text-white border-chrome-900' : 'hover:bg-chrome-100 border-transparent'}`}>
                      <div className="w-8 h-8 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black overflow-hidden text-xs">
                        {c.profilePic ? <img src={c.profilePic} alt={c.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : c.username[0].toUpperCase()}
                      </div>
                      <span className="font-black uppercase text-xs flex-1">{c.username}</span>
                      {selectedMembers.includes(c.id) && <Plus className="rotate-45" size={16} />}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex space-x-2">
                <button onClick={async () => {
                  await fetch(`${API_URL}/groups`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: groupName, created_by: user.id, members: selectedMembers })
                  });
                  setIsCreatingGroup(false);
                  setGroupName('');
                  setSelectedMembers([]);
                  fetchGroups();
                }} className="chrome-button flex-1" disabled={!groupName}>CREAR</button>
                <button onClick={() => { setIsCreatingGroup(false); setSelectedMembers([]); }} className="chrome-button flex-1 bg-red-100 text-red-900 border-red-900">CANCELAR</button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatView;
