import React, { useState } from 'react';
import { Search, Check, Store, ShieldAlert, MessageCircle } from 'lucide-react';
import { UserData, View, Post, Group } from '../types';
import { API_URL } from '../constants';

interface SearchViewProps {
  setView: (view: View) => void;
  setSelectedPost: (post: Post | null) => void;
  user: UserData;
  setViewingUserId: (id: number | null) => void;
  setSelectedChat: (chat: any) => void;
  setAutoOpenMod: (val: boolean) => void;
  setSelectedGroup: (group: Group | null) => void;
}

const SearchView = ({ setView, setSelectedPost, user, setViewingUserId, setSelectedChat, setAutoOpenMod, setSelectedGroup }: SearchViewProps) => {
  if (!user) return null;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ users: any[], posts: any[], groups: any[] }>({ users: [], posts: [], groups: [] });
  const [activeTab, setActiveTab] = useState<'users' | 'posts' | 'groups'>('users');

  const handleSearch = async () => {
    if (!query) return;
    try {
      const [uRes, pRes, gRes] = await Promise.all([
        fetch(`${API_URL}/search/users?q=${query}&user_id=${user.id}`),
        fetch(`${API_URL}/search/posts?q=${query}&user_id=${user.id}`),
        fetch(`${API_URL}/groups?search=${query}&user_id=${user.id}`)
      ]);
      const [uData, pData, gData] = await Promise.all([uRes.json(), pRes.json(), gRes.json()]);
      setResults({ 
        users: Array.isArray(uData) ? uData : (uData.users || []), 
        posts: Array.isArray(pData) ? pData : (pData.posts || []), 
        groups: Array.isArray(gData) ? gData : (gData.groups || []) 
      });
    } catch (err) {
      console.error("Search failed", err);
    }
  };

  const toggleFollow = async (targetId: number) => {
    await fetch(`${API_URL}/users/${targetId}/follow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ follower_id: user.id })
    });
    handleSearch();
  };

  return (
    <div className="p-6 sm:p-8 space-y-8 pb-32">
      <h1 className="matu-title text-3xl sm:text-4xl italic">Buscador</h1>
      <div className="flex space-x-3">
        <input 
          className="chrome-input flex-1 text-base py-4" 
          placeholder="BUSCAR USUARIOS O POSTS..." 
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSearch()}
        />
        <button onClick={handleSearch} className="chrome-button p-4"><Search size={28} /></button>
      </div>

      <div className="flex border-b-4 border-chrome-900">
        <button onClick={() => setActiveTab('users')} className={`flex-1 py-4 font-black text-sm uppercase ${activeTab === 'users' ? 'bg-chrome-900 text-white' : ''}`}>Usuarios</button>
        <button onClick={() => setActiveTab('posts')} className={`flex-1 py-4 font-black text-sm uppercase ${activeTab === 'posts' ? 'bg-chrome-900 text-white' : ''}`}>Posts / Shorts</button>
        <button onClick={() => setActiveTab('groups')} className={`flex-1 py-4 font-black text-sm uppercase ${activeTab === 'groups' ? 'bg-chrome-900 text-white' : ''}`}>Grupos</button>
      </div>

      <div className="space-y-5">
        {activeTab === 'users' ? (
          results.users.map(u => (
            <div key={u.id} className="chrome-card p-5 flex items-center space-x-5">
              <div 
                onClick={() => { setViewingUserId(u.id); setView('profile'); }}
                className="w-14 h-14 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black text-2xl overflow-hidden cursor-pointer"
              >
                {u.profilePic ? <img src={u.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : u.username[0].toUpperCase()}
              </div>
              <div className="flex-1 cursor-pointer" onClick={() => { setViewingUserId(u.id); setView('profile'); }}>
                <div className="flex items-center space-x-3">
                  <p className="font-black uppercase text-base">{u.username}</p>
                  {u.is_owner && (
                    <div className="flex items-center justify-center bg-yellow-400 rounded-full p-1 shadow-[0_0_10px_rgba(250,204,21,0.5)] border border-yellow-600">
                      <span className="text-[10px]">👑</span>
                    </div>
                  )}
                  {u.is_verified && (
                    <Check size={12} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />
                  )}
                  {u.is_food_local && (
                    <Store size={12} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />
                  )}
                  {u.streak_count > 0 && <span className="text-xs font-black text-orange-500 animate-pulse">🔥 {u.streak_count}</span>}
                </div>
                <p className="text-xs font-bold opacity-50">ID: {u.userID}</p>
              </div>
              <div className="flex items-center space-x-3">
                {Boolean(user?.is_owner) && u.id !== user?.id && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewingUserId(u.id);
                      setView('profile');
                      setAutoOpenMod(true);
                    }}
                    className="p-3 bg-yellow-400 text-chrome-900 rounded-full border-2 border-chrome-900 shadow-lg"
                  >
                    <ShieldAlert size={20} />
                  </button>
                )}
                {u.id !== user?.id && (
                  <>
                    <button 
                      onClick={(e) => { 
                        e.stopPropagation();
                        setSelectedChat(u); 
                        setView('chat'); 
                      }} 
                      className="chrome-button p-3"
                    >
                      <MessageCircle size={22} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); toggleFollow(u.id); }} className="chrome-button px-4 py-2 text-xs font-black uppercase">SEGUIR</button>
                  </>
                )}
              </div>
            </div>
          ))
        ) : activeTab === 'posts' ? (
          results.posts.map(p => (
            <div key={p.id} onClick={() => { 
              setSelectedPost(p); 
              setView('threads'); 
            }} className="chrome-card p-5 space-y-3 cursor-pointer">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <p className="font-black uppercase text-xs">@{p.username}</p>
                  <span className={`px-2 py-0.5 text-[10px] font-bold uppercase bg-chrome-900 text-white`}>
                    {p.type}
                  </span>
                </div>
              </div>
              <p className="font-bold text-base truncate">{p.content}</p>
              {p.hashtags && <p className="text-xs italic opacity-70">{p.hashtags}</p>}
            </div>
          ))
        ) : (
          results.groups.map(g => (
            <div 
              key={g.id} 
              onClick={() => { setSelectedGroup(g); setView('group_profile'); }}
              className="chrome-card p-5 flex items-center space-x-5 cursor-pointer"
            >
              <div className="w-14 h-14 rounded-xl border-2 border-chrome-900 overflow-hidden">
                <img src={g.image_url || `https://picsum.photos/seed/g${g.id}/100/100`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div>
                <p className="font-black uppercase italic text-lg">{g.name}</p>
                <p className="text-xs font-bold opacity-50 uppercase">{g.member_count} Miembros</p>
              </div>
            </div>
          ))
        )}
        {query && results[activeTab].length === 0 && (
          <p className="text-center font-bold opacity-50 uppercase py-20 text-lg">No se encontraron resultados</p>
        )}
      </div>
    </div>
  );
};

export default SearchView;
