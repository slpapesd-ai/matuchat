import React, { useState, useEffect } from 'react';
import { Layout, Video, Plus, MessageCircle, ShoppingBag, User, LogOut, Calendar, Users, Check, Store, Star, MoreVertical, HandMetal, MessageSquare, Share2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserData, View, Post, Group } from '../types';
import { API_URL } from '../constants';

interface FeedViewProps {
  posts: Post[];
  user: UserData;
  handleLogout: () => void;
  fetchPosts: () => void;
  likePost: (id: number) => void;
  setSelectedPost: (post: Post | null) => void;
  setView: (view: View) => void;
  addReaction: (x: number, y: number) => void;
  setViewingUserId: (id: number | null) => void;
  setSharingPost: (post: Post | null) => void;
  setMenuPost: (post: Post | null) => void;
  setCreateType: (type: 'post' | 'short' | 'state') => void;
  setSelectedGroup: (group: Group | null) => void;
}

const SuggestedGroupsSection = ({ user, setView, setSelectedGroup }: { user: UserData, setView: (v: View) => void, setSelectedGroup: (g: Group) => void }) => {
  const [suggested, setSuggested] = useState<Group[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/groups/suggested?user_id=${user.id}`)
      .then(res => res.json())
      .then(setSuggested);
  }, [user.id]);

  if (suggested.length === 0) return null;

  return (
    <div className="chrome-card p-6 space-y-4 bg-chrome-100">
      <div className="flex items-center justify-between">
        <h3 className="font-black uppercase italic text-sm">Grupos Sugeridos</h3>
        <button onClick={() => setView('groups_list')} className="text-[10px] font-black uppercase underline">Ver todos</button>
      </div>
      <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-hide">
        {suggested.map(g => (
          <div 
            key={g.id} 
            onClick={() => { setSelectedGroup(g); setView('group_profile'); }}
            className="flex-shrink-0 w-32 flex flex-col items-center space-y-2 cursor-pointer"
          >
            <div className="w-20 h-20 rounded-2xl border-2 border-chrome-900 overflow-hidden shadow-lg">
              <img src={g.image_url || `https://picsum.photos/seed/g${g.id}/100/100`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <p className="text-[10px] font-black uppercase text-center truncate w-full">{g.name}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

const FeedView = ({ posts, user, handleLogout, fetchPosts, likePost, setSelectedPost, setView, addReaction, setViewingUserId, setSharingPost, setMenuPost, setCreateType, setSelectedGroup }: FeedViewProps) => {
  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  if (!user) return null;
  const [viewingStatus, setViewingStatus] = useState<Post | null>(null);
  const [fullScreenMedia, setFullScreenMedia] = useState<string | null>(null);

  const states = posts.filter((p: Post) => p.type === 'state');
  const feedPosts = posts.filter((p: Post) => (p.type !== 'short' && p.type !== 'state'));

  return (
    <div className="pb-24 pt-6 px-4 max-w-2xl mx-auto space-y-8">
      {/* Full Screen Media Viewer */}
      <AnimatePresence>
        {fullScreenMedia && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-[150] bg-black flex items-center justify-center p-4"
            onClick={() => setFullScreenMedia(null)}
          >
            <button className="absolute top-6 right-6 text-white z-[160] p-2 bg-white/20 rounded-full">
              <Plus className="rotate-45" size={32} />
            </button>
            {fullScreenMedia.startsWith('data:video') || fullScreenMedia.endsWith('.mp4') ? (
              <video src={fullScreenMedia} controls autoPlay className="max-w-full max-h-full" onClick={e => e.stopPropagation()} />
            ) : (
              <img src={fullScreenMedia} alt="Full Screen" className="max-w-full max-h-full object-contain" onClick={e => e.stopPropagation()} referrerPolicy="no-referrer" />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Viewer Modal */}
      <AnimatePresence>
        {viewingStatus && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-4"
          >
            <div className="absolute top-6 left-6 right-6 flex justify-between items-center text-white">
              <div className="flex items-center space-x-2">
                <div className="w-10 h-10 rounded-full border-2 border-white overflow-hidden">
                  <img src={viewingStatus.profilePic || `https://picsum.photos/seed/${viewingStatus.user_id}/100/100`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                <p className="font-black uppercase italic">{viewingStatus.username}</p>
              </div>
              <button onClick={() => setViewingStatus(null)} className="p-2 bg-white/20 rounded-full"><Plus className="rotate-45" size={24} /></button>
            </div>
            <div className="w-full max-w-md aspect-[9/16] bg-chrome-900 rounded-2xl flex items-center justify-center p-8 text-center relative overflow-hidden">
              {viewingStatus.media_url && (
                <div className="absolute inset-0 z-0">
                  {viewingStatus.media_type === 'video' || viewingStatus.media_url.endsWith('.mp4') ? (
                    <video src={viewingStatus.media_url} autoPlay loop muted className="w-full h-full object-cover" />
                  ) : (
                    <img src={viewingStatus.media_url} alt="Status" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                </div>
              )}
              <p className="text-white text-2xl font-bold italic z-10 drop-shadow-lg">{viewingStatus.content}</p>
            </div>
            <p className="text-white/50 text-xs mt-4 uppercase font-bold">{new Date(viewingStatus.created_at).toLocaleTimeString()}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex justify-between items-center gap-3">
        <h1 className="matu-title text-3xl sm:text-4xl italic truncate">MatuChat</h1>
        <div className="flex space-x-2 sm:space-x-3 flex-shrink-0">
          <button onClick={() => setView('groups_list')} className="chrome-button p-2 sm:p-3"><Users size={22} className="sm:w-6 sm:h-6" /></button>
          <button onClick={() => setView('events')} className="chrome-button p-2 sm:p-3"><Calendar size={22} className="sm:w-6 sm:h-6" /></button>
          <button onClick={handleLogout} className="chrome-button p-2 sm:p-3 bg-red-600 border-red-900"><LogOut size={22} className="sm:w-6 sm:h-6" /></button>
        </div>
      </div>

      {/* WhatsApp style Status Bar */}
      <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-hide">
        <div className="flex flex-col items-center space-y-1 flex-shrink-0">
          <div className="w-16 h-16 rounded-full border-2 border-dashed border-chrome-900 flex items-center justify-center bg-chrome-100 cursor-pointer" onClick={() => { setCreateType('state'); setView('create'); }}>
            <Plus size={24} />
          </div>
          <span className="text-[10px] font-black uppercase">Tú</span>
        </div>
        {states.map((state: Post) => (
          <div key={state.id} onClick={() => {
            setViewingStatus(state);
          }} className="flex flex-col items-center space-y-1 flex-shrink-0 cursor-pointer">
            <div className={`w-16 h-16 rounded-full border-2 border-purple-600 p-0.5 overflow-hidden bg-white`}>
              <img src={state.profilePic || `https://picsum.photos/seed/${state.user_id}/100/100`} alt={state.username || 'User'} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <div className="flex items-center space-x-1 max-w-[64px]">
              <span className="text-[10px] font-black uppercase truncate flex-1 text-center">{state.username || 'User'}</span>
              {state.is_verified && <Check size={8} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5 flex-shrink-0" />}
              {state.is_food_local && <Store size={8} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5 flex-shrink-0" />}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-6">
        {feedPosts.map((post: Post, index: number) => (
          <React.Fragment key={post.id}>
            {index === 2 && <SuggestedGroupsSection user={user} setView={setView} setSelectedGroup={setSelectedGroup} />}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="chrome-card overflow-hidden"
            >
            <div className="p-5 sm:p-6 border-b-2 border-chrome-900 flex items-center justify-between">
              <div 
                className="flex items-center space-x-4 cursor-pointer"
                onClick={() => { 
                  setViewingUserId(post.user_id); 
                  setView('profile'); 
                }}
              >
                <div className={`w-12 h-12 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black overflow-hidden`}>
                  {post.profilePic ? <img src={post.profilePic} alt={post.username || 'User'} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : (post.username ? post.username[0].toUpperCase() : '?')}
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center space-x-1">
                    <p 
                      onClick={() => { setViewingUserId(post.user_id); setView('profile'); }}
                      className="font-black uppercase text-base hover:underline cursor-pointer"
                    >
                      {post.username || 'Usuario'}
                    </p>
                    {post.is_owner && (
                      <div className="flex items-center justify-center bg-yellow-400 rounded-full p-1 shadow-[0_0_10px_rgba(250,204,21,0.5)] border border-yellow-600" title="Owner">
                        <span className="text-[10px]">👑</span>
                      </div>
                    )}
                    {post.is_verified && (
                      <Check size={14} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />
                    )}
                    {post.is_food_local && (
                      <Store size={14} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />
                    )}
                    {post.is_matustar && (
                      <Star size={14} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-white rounded-full p-0.5" />
                    )}
                  </div>
                  <p className="text-xs font-bold opacity-50">{new Date(post.created_at).toLocaleString()}</p>
                </div>
              </div>
              <button onClick={() => setMenuPost(post)} className="p-2"><MoreVertical size={24} /></button>
            </div>
            
            <div className="p-5 sm:p-6 space-y-4">
              <p className="font-bold text-xl leading-tight">{post.content}</p>
              {post.media_url && (
                <div 
                  className="border-2 border-chrome-900 bg-black aspect-video flex items-center justify-center overflow-hidden cursor-pointer"
                  onClick={() => setFullScreenMedia(post.media_url!)}
                >
                  {post.media_url.startsWith('data:video') || post.media_url.endsWith('.mp4') ? (
                    <video src={post.media_url} controls className="w-full h-full object-contain" />
                  ) : (
                    <img src={post.media_url} className="max-h-full" referrerPolicy="no-referrer" />
                  )}
                </div>
              )}
              {post.hashtags && <p className="text-chrome-600 font-bold text-sm italic">{post.hashtags}</p>}
            </div>

            <div className="p-5 sm:p-6 border-t-2 border-chrome-900 flex justify-around bg-chrome-100">
              <button 
                onClick={(e) => {
                  likePost(post.id);
                  addReaction(e.clientX, e.clientY);
                }} 
                className="flex items-center space-x-2 font-black"
              >
                <HandMetal size={20} fill={post.likes > 0 ? "currentColor" : "none"} />
                <span>{post.likes}</span>
              </button>
              <button onClick={() => { setSelectedPost(post); setView('threads'); }} className="flex items-center space-x-2 font-black">
                <MessageSquare size={20} />
                <span>COMMENTS</span>
              </button>
              <button onClick={() => setSharingPost(post)} className="flex items-center space-x-2 font-black">
                <Share2 size={20} />
              </button>
            </div>
          </motion.div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default FeedView;
