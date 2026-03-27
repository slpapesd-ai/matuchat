import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, MessageSquare, UserX } from 'lucide-react';
import { UserData, View, Group, Post } from '../types';
import { API_URL } from '../constants';
import PostItem from './PostItem';

interface GroupProfileViewProps {
  user: UserData;
  group: Group;
  setView: (view: View) => void;
  setSelectedGroup: (group: Group | null) => void;
  fetchPosts: () => void;
  posts: Post[];
  setCreateType: (type: 'post' | 'short' | 'state') => void;
  setSelectedChat: (chat: any) => void;
}

const GroupProfileView = ({ user, group, setView, setSelectedGroup, fetchPosts, posts, setCreateType, setSelectedChat }: GroupProfileViewProps) => {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const groupPosts = posts.filter(p => p.group_id === group.id);

  const fetchMembers = async () => {
    try {
      const res = await fetch(`${API_URL}/groups/${group.id}/members`);
      const data = await res.json();
      const membersData = Array.isArray(data) ? data : (data.members || data.users || []);
      setMembers(membersData);
    } catch (e) {
      console.error("Fetch members failed", e);
      setMembers([]);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, [group.id]);

  const handleJoinLeave = async () => {
    setLoading(true);
    try {
      const endpoint = group.is_member ? 'leave' : 'join';
      await fetch(`${API_URL}/groups/${group.id}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id })
      });
      // Refresh group data
      const res = await fetch(`${API_URL}/groups/${group.id}?user_id=${user.id}`);
      const updatedGroup = await res.json();
      setSelectedGroup(updatedGroup);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleKick = async (memberId: number) => {
    if (!confirm("¿Estás seguro de expulsar a este miembro?")) return;
    try {
      await fetch(`${API_URL}/groups/${group.id}/members/${memberId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: user.id })
      });
      fetchMembers();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (!confirm("¿Eliminar esta publicación del grupo?")) return;
    try {
      await fetch(`${API_URL}/posts/${postId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id })
      });
      fetchPosts();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="pb-24 pt-6 px-4 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center space-x-4">
        <button onClick={() => setView('feed')} className="chrome-button p-2"><ArrowLeft size={20} /></button>
        <h1 className="matu-title text-2xl italic">Grupo Comunitario</h1>
      </div>

      <div className="chrome-card overflow-hidden">
        <div className="h-32 bg-chrome-200 relative">
          <div className="absolute -bottom-10 left-6 w-24 h-24 rounded-2xl border-4 border-white bg-chrome-100 overflow-hidden shadow-xl">
            <img src={group.image_url || `https://picsum.photos/seed/g${group.id}/200/200`} className="w-full h-full object-cover" />
          </div>
        </div>
        <div className="pt-12 p-6 space-y-4">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-black uppercase italic">{group.name}</h2>
              <p className="text-xs font-bold opacity-50 uppercase">{group.member_count} Miembros</p>
            </div>
            <button 
              onClick={handleJoinLeave}
              disabled={loading}
              className={`px-6 py-2 rounded-xl font-black uppercase italic transition-all ${group.is_member ? 'bg-chrome-100 text-chrome-900 border-2 border-chrome-900' : 'bg-chrome-900 text-white shadow-lg active:scale-95'}`}
            >
              {loading ? '...' : (group.is_member ? 'Salir' : 'Unirse')}
            </button>
          </div>
          <p className="font-medium text-sm">{group.description}</p>
          
          {group.is_member && (
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => { setCreateType('post'); setView('create'); }}
                className="chrome-button py-3 flex items-center justify-center space-x-2"
              >
                <Plus size={18} />
                <span>Publicar</span>
              </button>
              <button 
                onClick={() => { 
                  setSelectedChat({ ...group, is_group: true }); 
                  setView('chat'); 
                }}
                className="chrome-button py-3 flex items-center justify-center space-x-2 bg-chrome-900 text-white"
              >
                <MessageSquare size={18} />
                <span>Chat</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-black uppercase italic text-sm opacity-50 border-b-2 border-chrome-900 pb-1">Miembros</h3>
        <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide">
          {members.map(m => (
            <div key={m.id} className="flex-shrink-0 flex flex-col items-center space-y-1 relative group">
              <div className="w-12 h-12 rounded-full border-2 border-chrome-900 overflow-hidden">
                <img src={m.profilePic || `https://picsum.photos/seed/u${m.id}/100/100`} className="w-full h-full object-cover" />
              </div>
              <span className="text-[8px] font-black uppercase truncate max-w-[48px]">{m.username}</span>
              {group.created_by === user.id && m.id !== user.id && (
                <button 
                  onClick={() => handleKick(m.id)}
                  className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <UserX size={10} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        <h3 className="font-black uppercase italic text-sm opacity-50 border-b-2 border-chrome-900 pb-1">Publicaciones</h3>
        {groupPosts.length === 0 ? (
          <div className="text-center py-12 opacity-30 font-black uppercase italic">No hay publicaciones aún</div>
        ) : (
          groupPosts.map(post => (
            <div key={post.id} className="relative">
              <PostItem 
                post={post} 
                user={user} 
                likePost={() => {}} 
                setSelectedPost={() => {}} 
                setView={setView} 
                addReaction={() => {}} 
                setViewingUserId={() => {}} 
                setSharingPost={() => {}} 
                setMenuPost={() => {}} 
              />
              {(group.created_by === user.id || post.user_id === user.id) && (
                <button 
                  onClick={() => handleDeletePost(post.id)}
                  className="absolute top-4 right-4 p-2 bg-red-600 text-white rounded-full shadow-lg z-10"
                >
                  <Plus className="rotate-45" size={16} />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default GroupProfileView;
