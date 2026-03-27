/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Send, 
  Share2, 
  Plus, 
  RotateCcw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { io, Socket } from "socket.io-client";

// --- Types ---
import { UserData, View, Post, Group, Chat, Live } from './types';
import { API_URL, API_BASE_URL } from './constants';

// --- Components ---
import LoginView from './components/LoginView';
import RegisterView from './components/RegisterView';
import FeedView from './components/FeedView';
import ProfileView from './components/ProfileView';
import ChatView from './components/ChatView';
import ShortsView from './components/ShortsView';
import EventsView from './components/EventsView';
import ThreadsView from './components/ThreadsView';
import SearchView from './components/SearchView';
import ShopView from './components/ShopView';
import CreateContentView from './components/CreateContentView';
import GroupProfileView from './components/GroupProfileView';
import GroupsListView from './components/GroupsListView';
import Navbar from './components/Navbar';
import VideoRecorder from './components/VideoRecorder';
import LiveView from './components/LiveView';

const App = () => {
  const [view, setView] = useState<View>(() => {
    const saved = localStorage.getItem('matu_user');
    const parsed = saved ? JSON.parse(saved) : null;
    return (parsed && parsed.id) ? 'feed' : 'login';
  });
  const [user, setUser] = useState<UserData | null>(() => {
    const saved = localStorage.getItem('matu_user');
    const parsed = saved ? JSON.parse(saved) : null;
    return (parsed && parsed.id) ? parsed : null;
  });
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [viewingUserId, setViewingUserId] = useState<number | null>(null);
  const [selectedChat, setSelectedChat] = useState<UserData | Chat | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [activeLive, setActiveLive] = useState<Live | null>(null);
  const [activeLives, setActiveLives] = useState<Live[]>([]);
  const [notifications, setNotifications] = useState({ unread_messages: 0 });
  const [isCapturing, setIsCapturing] = useState<'photo' | 'video' | null>(null);
  const [createType, setCreateType] = useState<'post' | 'short' | 'state'>('post');
  const [targetPostId, setTargetPostId] = useState<number | null>(null);
  const [isAffiliateMode, setIsAffiliateMode] = useState(false);
  const [autoOpenMod, setAutoOpenMod] = useState(false);
  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [menuPost, setMenuPost] = useState<Post | null>(null);
  const [friends, setFriends] = useState<UserData[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  
  const socketRef = useRef<Socket | null>(null);

  const fetchPosts = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/posts?user_id=${user?.id}`);
      const data = await res.json();
      // Handle both array and { posts: [] } formats
      const postsData = Array.isArray(data) ? data : (data.posts || []);
      setPosts(postsData);
    } catch (err) {
      console.error("Fetch posts failed", err);
      setPosts([]);
    }
  }, [user?.id]);

  const fetchFriends = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch(`${API_URL}/users/${user.id}/friends`);
      const data = await res.json();
      // Handle both array and { users: [] } or { friends: [] } formats
      const friendsData = Array.isArray(data) ? data : (data.users || data.friends || []);
      setFriends(friendsData);
    } catch (err) {
      console.error("Fetch friends failed", err);
      setFriends([]);
    }
  }, [user?.id]);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch(`${API_URL}/users/${user.id}/notifications`);
      const data = await res.json();
      // Ensure we have an object with unread_messages
      if (typeof data === 'object' && data !== null) {
        setNotifications(data.unread_messages !== undefined ? data : { unread_messages: 0 });
      }
    } catch (err) {
      console.error("Fetch notifications failed", err);
    }
  }, [user?.id]);

  const fetchActiveLives = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/lives`);
      const data = await res.json();
      const livesData = Array.isArray(data) ? data : (data.lives || []);
      const active = livesData.filter((l: any) => l.status === 'active');
      setActiveLives(active);
    } catch (err) {
      console.error("Fetch active lives failed", err);
      setActiveLives([]);
    }
  }, []);

  useEffect(() => {
    if (user) {
      localStorage.setItem('matu_user', JSON.stringify(user));
      fetchPosts();
      fetchFriends();
      fetchNotifications();
      fetchActiveLives();
      
      if (!socketRef.current) {
        socketRef.current = io(API_BASE_URL);
        socketRef.current.emit('join', user.id);
        
        socketRef.current.on('new_message', () => {
          fetchNotifications();
        });

        socketRef.current.on('live_started', () => {
          fetchActiveLives();
        });

        socketRef.current.on('live_ended', () => {
          fetchActiveLives();
        });
      }
    } else {
      localStorage.removeItem('matu_user');
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    }
  }, [user, fetchPosts, fetchFriends, fetchNotifications, fetchActiveLives]);

  const handleLogout = () => {
    setUser(null);
    setView('login');
  };

  const likePost = async (postId: number) => {
    if (!user) return;
    try {
      const res = await fetch(`${API_URL}/posts/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id })
      });
      if (res.ok) {
        setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes: p.is_liked ? p.likes - 1 : p.likes + 1, is_liked: !p.is_liked } : p));
      }
    } catch (err) {
      console.error("Like failed", err);
    }
  };

  const addReaction = (x: number, y: number) => {
    const reaction = document.createElement('div');
    reaction.className = 'fixed pointer-events-none z-[200] text-2xl animate-bounce-up';
    reaction.style.left = `${x}px`;
    reaction.style.top = `${y}px`;
    reaction.innerText = ['🔥', '⚡', '✨', '🤘', '🎸'][Math.floor(Math.random() * 5)];
    document.body.appendChild(reaction);
    setTimeout(() => reaction.remove(), 1000);
  };

  const [shareSearch, setShareSearch] = useState('');
  const [shareSearchResults, setShareSearchResults] = useState<UserData[]>([]);

  const handleShareSearch = async (q: string) => {
    setShareSearch(q);
    if (q.length > 2) {
      try {
        const res = await fetch(`${API_URL}/search/users?q=${q}&user_id=${user?.id}`);
        const data = await res.json();
        const usersData = Array.isArray(data) ? data : (data.users || []);
        setShareSearchResults(usersData);
      } catch (err) {
        setShareSearchResults([]);
      }
    } else {
      setShareSearchResults([]);
    }
  };

  const shareToUser = async (targetUserId: number) => {
    if (!user || !sharingPost) return;
    try {
      await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_id: user.id,
          receiver_id: targetUserId,
          content: `Mira este post de @${sharingPost.username}: ${sharingPost.content.substring(0, 30)}...`,
          media_url: sharingPost.media_url,
          media_type: sharingPost.media_type === 'video' ? 'video' : 'image'
        })
      });
      setSharingPost(null);
      alert("¡Compartido con éxito!");
    } catch (err) {
      console.error(err);
    }
  };

  const deletePost = async (postId: number) => {
    if (!user || !confirm("¿Estás seguro de eliminar esta publicación?")) return;
    try {
      await fetch(`${API_URL}/posts/${postId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id })
      });
      setPosts(prev => prev.filter(p => p.id !== postId));
      setMenuPost(null);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto min-h-screen bg-chrome-300 relative shadow-2xl overflow-x-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={view}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {view === 'login' && (
            <LoginView 
              setUser={setUser}
              setView={setView} 
              socketRef={socketRef as any}
            />
          )}
          {view === 'register' && (
            <RegisterView 
              setView={setView} 
              setUser={setUser}
            />
          )}
          {view === 'feed' && user && (
            <FeedView 
              posts={posts} 
              user={user} 
              handleLogout={handleLogout} 
              fetchPosts={fetchPosts} 
              likePost={likePost} 
              setSelectedPost={setSelectedPost} 
              setView={setView} 
              addReaction={addReaction}
              setSharingPost={setSharingPost}
              setViewingUserId={setViewingUserId}
              setMenuPost={setMenuPost}
              setCreateType={setCreateType}
              setSelectedGroup={setSelectedGroup}
            />
          )}
          {view === 'create' && user && (
            <CreateContentView 
              user={user} 
              fetchPosts={fetchPosts} 
              setView={setView} 
              setIsCapturing={setIsCapturing}
              isCapturing={isCapturing}
              initialType={createType}
              setInitialType={setCreateType}
              setTargetPostId={setTargetPostId}
            />
          )}
          {view === 'shorts' && user && (
            <ShortsView 
              posts={posts} 
              likePost={likePost} 
              user={user}
              fetchPosts={fetchPosts}
              setSelectedPost={setSelectedPost}
              setView={setView}
              addReaction={addReaction}
              setSharingPost={setSharingPost}
              setViewingUserId={setViewingUserId}
              setMenuPost={setMenuPost}
              targetPostId={targetPostId}
              setTargetPostId={setTargetPostId}
              selectedPost={selectedPost}
              isAffiliateMode={isAffiliateMode}
            />
          )}
          {view === 'profile' && user && viewingUserId && (
            <ProfileView 
              user={user} 
              posts={posts}
              viewingUserId={viewingUserId} 
              setView={setView} 
              setViewingUserId={setViewingUserId}
              setSelectedPost={setSelectedPost}
              setSelectedChat={setSelectedChat}
              setMenuPost={setMenuPost}
              fetchPosts={fetchPosts}
              handleLogout={handleLogout}
              setUser={setUser}
              autoOpenMod={autoOpenMod}
              setAutoOpenMod={setAutoOpenMod}
            />
          )}
          {view === 'chat' && user && (
            <ChatView 
              user={user} 
              selectedChat={selectedChat} 
              setSelectedChat={setSelectedChat} 
              setView={setView} 
              socketRef={socketRef as any}
              setViewingUserId={setViewingUserId}
              messages={messages}
              setMessages={setMessages}
              setAutoOpenMod={setAutoOpenMod}
              setNotifications={setNotifications as any}
              setContacts={setContacts}
              contacts={contacts}
            />
          )}
          {view === 'events' && user && (
            <EventsView 
              user={user} 
              setView={setView} 
              setViewingUserId={setViewingUserId}
              fetchPosts={fetchPosts}
              setSelectedChat={setSelectedChat}
            />
          )}
          {view === 'threads' && user && selectedPost && (
            <ThreadsView 
              user={user} 
              selectedPost={selectedPost} 
              setView={setView} 
              setViewingUserId={setViewingUserId}
              addReaction={addReaction}
              likePost={likePost}
              setMenuPost={setMenuPost}
            />
          )}
          {view === 'search' && user && (
            <SearchView 
              setView={setView} 
              setSelectedPost={setSelectedPost} 
              user={user} 
              setViewingUserId={setViewingUserId}
              setSelectedChat={setSelectedChat}
              setAutoOpenMod={setAutoOpenMod}
              setSelectedGroup={setSelectedGroup}
            />
          )}
          {view === 'shop' && user && (
            <ShopView 
              user={user} 
              setView={setView} 
              setSelectedChat={setSelectedChat}
              setViewingUserId={setViewingUserId}
              setContacts={setContacts}
            />
          )}
          {view === 'group_profile' && user && selectedGroup && (
            <GroupProfileView 
              user={user} 
              group={selectedGroup} 
              setView={setView} 
              setSelectedGroup={setSelectedGroup} 
              fetchPosts={fetchPosts} 
              posts={posts} 
              setCreateType={setCreateType}
              setSelectedChat={setSelectedChat}
            />
          )}
          {view === 'groups_list' && user && (
            <GroupsListView 
              user={user} 
              setView={setView} 
              setSelectedGroup={setSelectedGroup} 
            />
          )}
          {view === 'live' && user && (
            <LiveView 
              user={user} 
              activeLive={activeLive} 
              setActiveLive={setActiveLive} 
              setView={setView} 
              addReaction={addReaction} 
              socketRef={socketRef as any}
              activeLives={activeLives}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {sharingPost && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <div className="chrome-card w-full max-w-md p-8 space-y-6 animate-in slide-in-from-bottom-10">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-black uppercase italic">Compartir</h2>
                <button onClick={() => setSharingPost(null)} className="p-2 bg-chrome-100 rounded-full"><Plus className="rotate-45" size={24} /></button>
              </div>
              <div className="relative">
                <input 
                  className="chrome-input pl-12" 
                  placeholder="BUSCAR AMIGOS..." 
                  value={shareSearch}
                  onChange={e => handleShareSearch(e.target.value)}
                />
                <Send className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30" size={20} />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
                {(shareSearch ? shareSearchResults : friends).map(f => (
                  <div key={f.id} className="flex items-center justify-between p-3 bg-chrome-50 rounded-xl border-2 border-chrome-900">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-full border-2 border-chrome-900 overflow-hidden">
                        <img src={f.profilePic || `https://picsum.photos/seed/${f.id}/100/100`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </div>
                      <p className="font-black uppercase text-xs">{f.username}</p>
                    </div>
                    <button onClick={() => shareToUser(f.id)} className="chrome-button px-4 py-2 text-[10px]">ENVIAR</button>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/post/${sharingPost.id}`);
                  alert("¡Enlace copiado!");
                  setSharingPost(null);
                }}
                className="w-full chrome-button py-4 flex items-center justify-center space-x-3"
              >
                <Share2 size={20} />
                <span>COPIAR ENLACE</span>
              </button>
            </div>
          </motion.div>
        )}

        {menuPost && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-end justify-center p-4"
            onClick={() => setMenuPost(null)}
          >
            <div className="chrome-card w-full max-w-md p-6 space-y-2 animate-in slide-in-from-bottom-10" onClick={e => e.stopPropagation()}>
              <button className="w-full text-left p-4 font-black uppercase italic hover:bg-chrome-100 rounded-xl flex items-center space-x-3">
                <Share2 size={20} />
                <span>Compartir</span>
              </button>
              <button className="w-full text-left p-4 font-black uppercase italic hover:bg-chrome-100 rounded-xl flex items-center space-x-3 text-red-600">
                <RotateCcw size={20} />
                <span>Reportar</span>
              </button>
              {(menuPost.user_id === user?.id || user?.is_owner) && (
                <button 
                  onClick={() => deletePost(menuPost.id)}
                  className="w-full text-left p-4 font-black uppercase italic hover:bg-red-50 rounded-xl flex items-center space-x-3 text-red-600"
                >
                  <Plus className="rotate-45" size={20} />
                  <span>Eliminar Publicación</span>
                </button>
              )}
              <button onClick={() => setMenuPost(null)} className="w-full py-4 font-black uppercase text-xs opacity-50">Cancelar</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Video Recorder */}
      <AnimatePresence>
        {isCapturing && (
          <VideoRecorder 
            onCancel={() => setIsCapturing(null)} 
            onComplete={(url, type) => {
              (window as any).capturedMedia = { url, type };
              setIsCapturing(null);
            }} 
          />
        )}
      </AnimatePresence>

      {/* Navbar */}
      <Navbar 
        currentView={view} 
        setView={setView} 
        user={user} 
        onLogout={handleLogout} 
        setViewingUserId={setViewingUserId}
        setSelectedChat={setSelectedChat}
        notifications={notifications}
      />
    </div>
  );
};

export default App;
