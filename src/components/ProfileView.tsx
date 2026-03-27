import React, { useState, useEffect } from 'react';
import { ArrowLeft, Camera, ShieldAlert, Check, Store, Star, MessageSquare, Plus, ArrowRight, UserX, Settings, LogOut, Radio, Eye, HandMetal, MoreVertical, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserData, View, Post, Comment } from '../types';
import { API_URL } from '../constants';

interface ProfileViewProps {
  user: UserData;
  posts: Post[];
  setUser: (user: UserData | null) => void;
  viewingUserId: number | null;
  setViewingUserId: (id: number | null) => void;
  setView: (view: View) => void;
  setSelectedPost: (post: Post | null) => void;
  setSelectedChat: (user: UserData | null) => void;
  setMenuPost: (post: Post | null) => void;
  fetchPosts: () => void;
  handleLogout: () => void;
  autoOpenMod?: boolean;
  setAutoOpenMod?: (val: boolean) => void;
}

const ProfileView = ({ user, posts, setUser, viewingUserId, setViewingUserId, setView, setSelectedPost, setSelectedChat, setMenuPost, fetchPosts, handleLogout, autoOpenMod, setAutoOpenMod }: ProfileViewProps) => {
  if (!user) return null;
  const isOwnProfile = !viewingUserId || viewingUserId === user?.id;
  const targetId = viewingUserId || user?.id;

  const [profileData, setProfileData] = useState<any>(isOwnProfile ? user : null);
  const [profilePosts, setProfilePosts] = useState<Post[]>([]);
  const [likedPosts, setLikedPosts] = useState<Post[]>([]);
  const [stats, setStats] = useState<any>(isOwnProfile ? { followers: 0, following: 0, posts: 0, reactions: 0 } : null);
  const [error, setError] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [tab, setTab] = useState<'matu-post' | 'shorts' | 'liked' | 'states'>('matu-post');
  const [isEditing, setIsEditing] = useState(false);
  const [editTab, setEditTab] = useState<'profile' | 'password' | 'delete'>('profile');
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [deleteStep, setDeleteStep] = useState(0);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isModModalOpen, setIsModModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'ban' | 'verify' | 'verify-food' | 'verify-matustar' | 'block' | 'unblock' | null>(null);
  const [showFollows, setShowFollows] = useState<'followers' | 'following' | null>(null);
  const [followList, setFollowList] = useState<UserData[]>([]);
  const [isFollowListLoading, setIsFollowListLoading] = useState(false);

  const fetchFollowList = async (type: 'followers' | 'following') => {
    setIsFollowListLoading(true);
    try {
      const res = await fetch(`${API_URL}/users/${targetId}/${type}`);
      if (res.ok) {
        const data = await res.json();
        const usersData = Array.isArray(data) ? data : (data.users || data.followers || data.following || []);
        setFollowList(usersData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsFollowListLoading(false);
    }
  };

  useEffect(() => {
    if (showFollows) {
      fetchFollowList(showFollows);
    }
  }, [showFollows]);

  useEffect(() => {
    if (autoOpenMod) {
      setIsModModalOpen(true);
      setAutoOpenMod?.(false);
    }
  }, [autoOpenMod]);

  const [editData, setEditData] = useState({
    username: '',
    bio: '',
    profilePic: '',
    coverPic: ''
  });

  const fetchProfile = async () => {
    if (!targetId) return;
    try {
      setError(null);
      const res = await fetch(`${API_URL}/users/${targetId}?viewer_id=${user.id}`);
      const data = await res.json();
      if (!res.ok) {
        if (data.is_blocked) {
          setError(data.error);
          return;
        }
        throw new Error(data.error || 'No se pudo cargar el perfil');
      }
      
      const userData = data.user || data;
      if (userData && userData.id) {
        setProfileData(userData);
        setProfilePosts(Array.isArray(data.posts) ? data.posts : (data.posts || []));
        setStats(data.stats || null);
        setEditData({
          username: userData.username || '',
          bio: userData.bio || '',
          profilePic: userData.profilePic || '',
          coverPic: userData.coverPic || ''
        });

        if (!isOwnProfile && user) {
          try {
            const followRes = await fetch(`${API_URL}/users/${targetId}/follow-status?follower_id=${user.id}`);
            const followData = await followRes.json();
            setIsFollowing(followData.isFollowing);
          } catch (e) {
            console.error("Follow status check failed", e);
          }
        }
      } else {
        throw new Error('Usuario no encontrado');
      }
    } catch (err: any) {
      console.error(err);
      if (err.message === 'Usuario no encontrado' && isOwnProfile) {
        handleLogout();
        return;
      }
      setError(err.message);
      if (isOwnProfile && user) {
        setProfileData(user);
        setStats({ followers: 0, following: 0, posts: 0, reactions: 0 });
        setError(null);
      }
    }
  };

  useEffect(() => {
    setProfileData(null);
    setStats(null);
    fetchProfile();
  }, [targetId]);

  useEffect(() => {
    if (tab === 'liked' && targetId) {
      fetch(`${API_URL}/users/${targetId}/liked-posts`)
        .then(res => res.json())
        .then(data => {
          const postsData = Array.isArray(data) ? data : (data.posts || []);
          setLikedPosts(postsData);
        })
        .catch(err => {
          console.error("Fetch liked posts failed", err);
          setLikedPosts([]);
        });
    }
  }, [tab, targetId]);

  const toggleFollow = async () => {
    const method = isFollowing ? 'unfollow' : 'follow';
    await fetch(`${API_URL}/users/${targetId}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ follower_id: user.id })
    });
    setIsFollowing(!isFollowing);
    fetchProfile();
  };

  const banUser = async () => {
    try {
      const res = await fetch(`${API_URL}/users/${targetId}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: user.id })
      });
      if (res.ok) {
        setViewingUserId(null);
        setView('feed');
      } else {
        const data = await res.json();
        alert('Error: ' + (data.error || 'No se pudo banear al usuario'));
      }
    } catch (err: any) {
      alert('Error de conexión: ' + err.message);
    } finally {
      setConfirmAction(null);
    }
  };

  const toggleVerify = async () => {
    try {
      const res = await fetch(`${API_URL}/users/${targetId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: user.id })
      });
      if (res.ok) {
        const data = await res.json();
        if (profileData) {
          setProfileData({ ...profileData, is_verified: data.is_verified });
        }
        fetchProfile();
      } else {
        const data = await res.json();
        alert('Error: ' + (data.error || 'No se pudo actualizar la verificación'));
      }
    } catch (err: any) {
      alert('Error de conexión: ' + err.message);
    } finally {
      setConfirmAction(null);
    }
  };

  const toggleVerifyFood = async () => {
    try {
      const res = await fetch(`${API_URL}/users/${targetId}/verify-food`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: user.id })
      });
      if (res.ok) {
        const data = await res.json();
        if (profileData) {
          setProfileData({ ...profileData, is_food_local: data.is_food_local });
        }
        fetchProfile();
      } else {
        const data = await res.json();
        alert('Error: ' + (data.error || 'No se pudo actualizar la verificación de local'));
      }
    } catch (err: any) {
      alert('Error de conexión: ' + err.message);
    } finally {
      setConfirmAction(null);
    }
  };

  const toggleVerifyMatuStar = async () => {
    try {
      const res = await fetch(`${API_URL}/users/${targetId}/verify-matustar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: user.id })
      });
      if (res.ok) {
        const data = await res.json();
        if (profileData) {
          setProfileData({ ...profileData, is_matustar: data.is_matustar });
        }
        fetchProfile();
      } else {
        const data = await res.json();
        alert('Error: ' + (data.error || 'No se pudo actualizar la verificación de MatuStar'));
      }
    } catch (err: any) {
      alert('Error de conexión: ' + err.message);
    } finally {
      setConfirmAction(null);
    }
  };

  const toggleBlock = async () => {
    if (isOwnProfile) return;
    const res = await fetch(`${API_URL}/users/${targetId}/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blocker_id: user.id })
    });
    if (res.ok) {
      fetchProfile();
      fetchPosts();
      setConfirmAction(null);
    }
  };

  const handlePasswordChange = async () => {
    setPasswordError(null);
    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      setPasswordError('Las contraseñas no coinciden');
      return;
    }
    const res = await fetch(`${API_URL}/users/${user.id}/password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(passwordData)
    });
    if (res.ok) {
      alert('Contraseña actualizada correctamente');
      setUser({ ...user, password: passwordData.newPassword });
      setEditTab('profile');
      setPasswordData({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } else {
      const data = await res.json();
      setPasswordError(data.error);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user?.id) {
      alert('Error: No se encontró el ID del usuario');
      return;
    }
    
    setDeleteError(null);
    try {
      const res = await fetch(`${API_URL}/users/${user.id}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: '' })
      });
      
      const data = await res.json();
      
      if (res.ok) {
        alert('Cuenta eliminada correctamente');
        localStorage.removeItem('matu_user');
        const saved = localStorage.getItem('matu_saved_accounts');
        if (saved) {
          const accounts = JSON.parse(saved);
          const updated = accounts.filter((a: any) => a.id !== user.id);
          localStorage.setItem('matu_saved_accounts', JSON.stringify(updated));
        }
        window.location.reload();
      } else {
        setDeleteError(data.error || 'No se pudo eliminar la cuenta');
      }
    } catch (err: any) {
      console.error('Error en fetch de eliminación:', err);
      setDeleteError('Error de conexión al intentar eliminar la cuenta');
    }
  };

  const handleUpdate = async () => {
    const res = await fetch(`${API_URL}/users/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editData)
    });
    if (res.ok) {
      setIsEditing(false);
      setUser({ ...user, ...editData });
      fetchProfile();
    }
  };

  const handleEditFile = (e: React.ChangeEvent<HTMLInputElement>, field: 'profilePic' | 'coverPic') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditData(prev => ({ ...prev, [field]: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  if (error) return (
    <div className="p-10 text-center space-y-4">
      <AlertTriangle size={64} className="mx-auto text-red-600" />
      <p className="font-black uppercase italic text-red-600">{error}</p>
      <button onClick={() => { setViewingUserId(null); setView('feed'); }} className="chrome-button">VOLVER AL FEED</button>
    </div>
  );

  if (!profileData) return <div className="p-10 text-center font-black uppercase italic">Cargando perfil...</div>;

  const displayStats = stats || { followers: 0, following: 0, posts: 0, reactions: 0 };

  return (
    <div className="pb-24">
      <div className="relative h-48 bg-chrome-900 overflow-hidden">
        <img src={profileData.coverPic || `https://picsum.photos/seed/p${targetId}/800/400`} alt="Cover" className="w-full h-full object-cover opacity-50" referrerPolicy="no-referrer" />
        <button onClick={() => { setViewingUserId(null); setView('feed'); }} className="absolute top-6 left-6 p-2 bg-white/20 rounded-full backdrop-blur-md text-white">
          <ArrowLeft size={24} />
        </button>
        {isOwnProfile && (
          <button 
            onClick={() => setIsEditing(true)}
            className="absolute top-6 right-6 p-2 bg-white/20 rounded-full backdrop-blur-md text-white"
          >
            <Camera size={20} />
          </button>
        )}
        {Boolean(user?.is_owner) && !isOwnProfile && (
          <div className="absolute top-6 right-6 flex space-x-2">
            <button 
              onClick={() => setIsModModalOpen(true)} 
              className="p-2 bg-chrome-900 text-white rounded-full shadow-lg border-2 border-white flex items-center space-x-2 px-4"
            >
              <ShieldAlert size={20} />
              <span className="text-[10px] font-black uppercase">Moderación</span>
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {confirmAction && (
          <div className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-md flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="chrome-card p-8 w-full max-w-sm bg-white text-center space-y-6"
            >
              <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center border-4 border-chrome-900 ${confirmAction === 'ban' ? 'bg-red-600 text-white' : confirmAction === 'verify-food' ? 'bg-orange-500 text-white' : 'bg-yellow-400 text-chrome-900'}`}>
                {confirmAction === 'ban' ? <ShieldAlert size={40} /> : confirmAction === 'verify-food' ? <Store size={40} /> : <Check size={40} />}
              </div>
              
              <div className="space-y-2">
                <h2 className="matu-title text-2xl">¿ESTÁS SEGURO?</h2>
                <div className="flex flex-col items-center space-y-1">
                  <p className="text-sm font-black uppercase opacity-70">
                    {confirmAction === 'ban' 
                      ? `¿QUIERES BANEAR A @${profileData.username}?` 
                      : confirmAction === 'block'
                      ? `¿ESTAS SEGURO DE BLOQUEAR A @${profileData.username}?`
                      : confirmAction === 'unblock'
                      ? `¿ESTAS SEGURO DE DESBLOQUEAR A @${profileData.username}?`
                      : confirmAction === 'verify-food'
                      ? `¿QUIERES ${profileData.is_food_local ? 'QUITAR LA VERIFICACIÓN DE LOCAL A' : 'VERIFICAR COMO LOCAL DE COMIDA A'} @${profileData.username}?`
                      : `¿QUIERES ${profileData.is_verified ? 'QUITAR LA VERIFICACIÓN A' : 'VERIFICAR A'} @${profileData.username}?`}
                  </p>
                  {confirmAction === 'ban' && (
                    <p className="text-[10px] text-red-600 font-black uppercase italic">
                      ⚠️ ESTA ACCIÓN ELIMINARÁ LA CUENTA PERMANENTEMENTE.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setConfirmAction(null)}
                  className="chrome-button p-4 bg-chrome-100 text-chrome-900"
                >
                  CANCELAR
                </button>
                <button 
                  onClick={confirmAction === 'ban' ? banUser : confirmAction === 'block' || confirmAction === 'unblock' ? toggleBlock : confirmAction === 'verify-food' ? toggleVerifyFood : confirmAction === 'verify-matustar' ? toggleVerifyMatuStar : toggleVerify}
                  className={`chrome-button p-4 text-white ${confirmAction === 'ban' || confirmAction === 'block' ? 'bg-red-600' : confirmAction === 'verify-food' ? 'bg-orange-500' : confirmAction === 'verify-matustar' ? 'bg-yellow-500' : 'bg-chrome-900'}`}
                >
                  CONFIRMAR
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showFollows && (
          <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="chrome-card p-6 w-full max-w-md bg-white space-y-6 max-h-[80vh] flex flex-col"
            >
              <div className="flex items-center justify-between border-b-4 border-chrome-900 pb-4">
                <h2 className="matu-title text-xl">{showFollows === 'followers' ? 'Seguidores' : 'Siguiendo'}</h2>
                <button onClick={() => setShowFollows(null)} className="p-2 hover:bg-chrome-100 rounded-full">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                {isFollowListLoading ? (
                  <div className="p-10 text-center font-black uppercase italic">Cargando lista...</div>
                ) : followList.length > 0 ? (
                  followList.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-3 bg-chrome-100 rounded-xl border-2 border-chrome-900 hover:bg-white transition-colors">
                      <div 
                        className="flex items-center space-x-3 cursor-pointer flex-1"
                        onClick={() => {
                          setViewingUserId(u.id);
                          setShowFollows(null);
                        }}
                      >
                        <div className="w-12 h-12 rounded-full bg-chrome-400 border-2 border-chrome-900 overflow-hidden">
                          {u.profilePic ? <img src={u.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <div className="w-full h-full flex items-center justify-center font-black text-xl">{u.username[0].toUpperCase()}</div>}
                        </div>
                        <div>
                          <div className="flex items-center space-x-1">
                            <p className="font-black uppercase italic text-sm">{u.username}</p>
                            {u.is_owner && <span className="text-[10px]">👑</span>}
                            {u.is_verified && <Check size={10} className="bg-blue-500 text-white rounded-full p-0.5" />}
                            {u.is_food_local && <Store size={10} className="bg-orange-500 text-white rounded-full p-0.5" />}
                          </div>
                          <p className="text-[10px] opacity-50 truncate max-w-[150px]">{u.bio || 'Sin biografía'}</p>
                        </div>
                      </div>
                      {u.id !== user.id && (
                        <button 
                          onClick={() => {
                            setSelectedChat(u);
                            setView('chat');
                            setShowFollows(null);
                          }}
                          className="p-2 bg-chrome-900 text-white rounded-full"
                        >
                          <MessageSquare size={16} />
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center font-black uppercase italic opacity-50">No hay usuarios para mostrar</div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isModModalOpen && profileData && (
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="chrome-card p-6 w-full max-w-md bg-white space-y-6"
            >
              <div className="flex items-center justify-between border-b-4 border-chrome-900 pb-4">
                <h2 className="matu-title text-xl">Moderación</h2>
                <button onClick={() => setIsModModalOpen(false)} className="p-2 hover:bg-chrome-100 rounded-full">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>

              <div className="flex items-center space-x-4 p-4 bg-chrome-100 rounded-xl border-2 border-chrome-900">
                <div className="w-16 h-16 rounded-full bg-chrome-400 border-2 border-chrome-900 overflow-hidden">
                  <img src={profileData.profilePic || `https://picsum.photos/seed/${targetId || 'default'}/200/200`} alt={profileData.username || 'Profile'} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <p className="font-black uppercase italic">@{profileData.username}</p>
                    {profileData.is_verified && (
                      <Check size={14} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />
                    )}
                    {profileData.is_food_local && (
                      <Store size={14} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />
                    )}
                    {profileData.is_matustar && (
                      <Star size={14} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-white rounded-full p-0.5" />
                    )}
                  </div>
                  <p className="text-[10px] opacity-50">ID: {profileData.userID}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <button 
                  onClick={() => { setConfirmAction('verify'); setIsModModalOpen(false); }}
                  className={`w-full p-4 rounded-xl border-4 border-chrome-900 font-black uppercase flex items-center justify-between transition-all active:scale-95 ${profileData.is_verified ? 'bg-chrome-100 text-chrome-900' : 'bg-yellow-400 text-chrome-900'}`}
                >
                  <div className="flex items-center space-x-3">
                    <Check size={24} />
                    <span>{profileData.is_verified ? 'Quitar Verificación' : 'Verificar Usuario'}</span>
                  </div>
                  <ArrowRight size={20} />
                </button>

                <button 
                  onClick={() => { setConfirmAction('verify-food'); setIsModModalOpen(false); }}
                  className={`w-full p-4 rounded-xl border-4 border-chrome-900 font-black uppercase flex items-center justify-between transition-all active:scale-95 ${profileData.is_food_local ? 'bg-chrome-100 text-chrome-900' : 'bg-orange-500 text-white'}`}
                >
                  <div className="flex items-center space-x-3">
                    <Store size={24} />
                    <span>{profileData.is_food_local ? 'Quitar Verif. Local' : 'Verificar Local'}</span>
                  </div>
                  <ArrowRight size={20} />
                </button>

                <button 
                  onClick={() => { setConfirmAction('verify-matustar'); setIsModModalOpen(false); }}
                  className={`w-full p-4 rounded-xl border-4 border-chrome-900 font-black uppercase flex items-center justify-between transition-all active:scale-95 ${profileData.is_matustar ? 'bg-chrome-100 text-chrome-900' : 'bg-yellow-500 text-white'}`}
                >
                  <div className="flex items-center space-x-3">
                    <Star size={24} />
                    <span>{profileData.is_matustar ? 'Quitar MatuStar' : 'Dar MatuStar'}</span>
                  </div>
                  <ArrowRight size={20} />
                </button>

                <button 
                  onClick={() => { setConfirmAction('ban'); setIsModModalOpen(false); }}
                  className="w-full p-4 rounded-xl border-4 border-chrome-900 bg-red-600 text-white font-black uppercase flex items-center justify-between transition-all active:scale-95"
                >
                  <div className="flex items-center space-x-3">
                    <ShieldAlert size={24} />
                    <span>Banear Usuario</span>
                  </div>
                  <ArrowRight size={20} />
                </button>
              </div>

              <p className="text-[10px] text-center opacity-50 font-bold uppercase italic">
                ✨ Las acciones de moderación son permanentes y quedan registradas.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="px-4 sm:px-6 -mt-16 relative z-10 space-y-6">
        <div className="flex items-end justify-between">
          <div className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 p-1 bg-white shadow-2xl overflow-hidden ${stats?.hasStatus ? 'border-purple-600' : 'border-chrome-900'}`}>
            <img 
              src={profileData.profilePic || `https://picsum.photos/seed/${targetId}/200/200`} 
              className="w-full h-full rounded-full object-cover cursor-pointer" 
              referrerPolicy="no-referrer"
              onClick={() => {
                if (stats?.hasStatus) setView('feed');
              }} 
            />
          </div>
          <div className="flex space-x-2 mb-2">
            {!isOwnProfile ? (
              <>
                <button onClick={toggleFollow} className={`chrome-button px-4 sm:px-6 py-2 sm:py-3 ${isFollowing ? 'bg-chrome-100' : 'bg-chrome-900 text-white'}`}>
                  {isFollowing ? 'SIGUIENDO' : 'SEGUIR'}
                </button>
                <button onClick={() => { setSelectedChat(profileData); setView('chat'); }} className="chrome-button p-3 sm:p-4 bg-white">
                  <MessageSquare size={24} className="sm:w-7 sm:h-7" />
                </button>
                <button 
                  onClick={() => setConfirmAction(displayStats.is_blocking ? 'unblock' : 'block')} 
                  className={`chrome-button p-3 sm:p-4 ${displayStats.is_blocking ? 'bg-red-600 text-white' : 'bg-white text-red-600'}`}
                  title={displayStats.is_blocking ? 'Desbloquear' : 'Bloquear'}
                >
                  <UserX size={24} className="sm:w-7 sm:h-7" />
                </button>
              </>
            ) : (
              <div className="flex space-x-2">
                <button onClick={() => setIsEditing(true)} className="chrome-button p-3 sm:p-4 bg-white">
                  <Settings size={24} className="sm:w-7 sm:h-7" />
                </button>
                <button onClick={handleLogout} className="chrome-button p-3 sm:p-4 bg-red-600 text-white border-red-900">
                  <LogOut size={24} className="sm:w-7 sm:h-7" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <h2 className="text-3xl font-black uppercase italic tracking-tighter">{profileData.username}</h2>
              {profileData.is_owner && (
                <div className="flex items-center justify-center bg-yellow-400 rounded-full p-1 shadow-[0_0_10px_rgba(250,204,21,0.5)] border border-yellow-600" title="Owner">
                  <span className="text-sm">👑</span>
                </div>
              )}
              {profileData.is_verified && (
                <Check size={18} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />
              )}
              {profileData.is_food_local && (
                <Store size={18} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />
              )}
            </div>
            
            {profilePosts.some(p => p.is_live) && (
              <button 
                onClick={() => {
                  const livePost = profilePosts.find(p => p.is_live);
                  if (livePost) {
                    setSelectedPost(livePost);
                    setView('shorts');
                  }
                }}
                className="bg-red-600 text-white text-[10px] font-black px-4 py-2 rounded-full flex items-center space-x-2 animate-pulse shadow-lg"
              >
                <Radio size={14} />
                <span>UNIRSE AL LIVE</span>
              </button>
            )}
          </div>
          <p className="text-xs font-bold opacity-50 uppercase tracking-widest">ID: {profileData.userID}</p>
          <p className="font-bold text-sm leading-tight">{profileData.bio || 'Sin biografía aún.'}</p>
        </div>

        <div className="flex chrome-card bg-white p-5 divide-x-2 divide-chrome-900">
          <div className="text-center flex-1">
            <p className="font-black text-2xl">{displayStats.posts}</p>
            <p className="text-xs font-bold uppercase opacity-50">Posts</p>
          </div>
          <div className="text-center flex-1 cursor-pointer hover:bg-chrome-100 transition-colors" onClick={() => setShowFollows('followers')}>
            <p className="font-black text-2xl">{displayStats.followers}</p>
            <p className="text-xs font-bold uppercase opacity-50">Seguidores</p>
          </div>
          <div className="text-center flex-1 cursor-pointer hover:bg-chrome-100 transition-colors" onClick={() => setShowFollows('following')}>
            <p className="font-black text-2xl">{displayStats.following}</p>
            <p className="text-xs font-bold uppercase opacity-50">Siguiendo</p>
          </div>
          <div className="text-center flex-1">
            <p className="font-black text-2xl">🤟 {displayStats.reactions}</p>
            <p className="text-xs font-bold uppercase opacity-50">Reacciones</p>
          </div>
        </div>

        <div className="flex border-b-2 border-chrome-900 overflow-x-auto scrollbar-hide">
          <button onClick={() => setTab('states')} className={`flex-1 min-w-[100px] py-4 font-black text-xs uppercase ${tab === 'states' ? 'bg-chrome-900 text-white' : ''}`}>Estados</button>
          <button onClick={() => setTab('matu-post')} className={`flex-1 min-w-[100px] py-4 font-black text-xs uppercase ${tab === 'matu-post' ? 'bg-chrome-900 text-white' : ''}`}>Matu-Posts</button>
          <button onClick={() => setTab('shorts')} className={`flex-1 min-w-[100px] py-4 font-black text-xs uppercase ${tab === 'shorts' ? 'bg-chrome-900 text-white' : ''}`}>Matu-Shorts</button>
          <button onClick={() => setTab('liked')} className={`flex-1 min-w-[100px] py-4 font-black text-xs uppercase ${tab === 'liked' ? 'bg-chrome-900 text-white' : ''}`}>Likes</button>
        </div>

        {isOwnProfile && (
          <button 
            onClick={() => setView('create')}
            className="chrome-button w-full py-4 text-lg flex items-center justify-center space-x-2 bg-chrome-900 text-white"
          >
            <Plus size={24} /> <span>HACER CONTENIDO</span>
          </button>
        )}

        <div className="grid grid-cols-3 gap-1">
          {(tab === 'liked' ? likedPosts : posts.filter((p: Post) => {
            const isMatch = Number(p.user_id) === Number(targetId);
            if (tab === 'matu-post') return isMatch && p.type === 'x';
            if (tab === 'states') return isMatch && p.type === 'state';
            if (tab === 'shorts') return isMatch && p.type === 'short';
            return isMatch && p.type === tab;
          })).map((post: Post) => (
            <div 
              key={post.id} 
              className="aspect-square bg-chrome-400 overflow-hidden relative group cursor-pointer"
              onClick={() => {
                setSelectedPost(post);
                if (post.type === 'short') {
                  setView('shorts');
                } else {
                  setView('threads');
                }
              }}
            >
              <div className="w-full h-full">
                {post.media_url ? (
                  post.media_url.startsWith('data:video') || post.media_url.endsWith('.mp4') ? (
                    <video src={post.media_url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={post.media_url} alt="Post" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )
                ) : (
                  <div className="p-1 text-[8px] font-bold overflow-hidden">{post.content}</div>
                )}
              </div>
              
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white space-y-2">
                <div className="flex items-center space-x-1"><HandMetal size={10} fill="white" /> <span className="text-[10px] font-black">{post.likes}</span></div>
                <button 
                  onClick={(e) => { e.stopPropagation(); setMenuPost(post); }} 
                  className="p-1 bg-white/20 rounded-full hover:bg-white/40"
                >
                  <MoreVertical size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {isEditing && (
          <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-6">
            <div className="chrome-card p-6 w-full max-w-md bg-white space-y-4 overflow-y-auto max-h-[90vh]">
              <div className="flex items-center justify-between border-b-4 border-chrome-900 pb-2">
                <h2 className="text-xl font-black uppercase italic">Configuración</h2>
                <button onClick={() => { setIsEditing(false); setEditTab('profile'); }} className="p-1 hover:bg-chrome-100 rounded-full">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>

              <div className="flex border-b-2 border-chrome-900">
                <button onClick={() => setEditTab('profile')} className={`flex-1 py-2 text-[10px] font-black uppercase ${editTab === 'profile' ? 'bg-chrome-900 text-white' : ''}`}>Perfil</button>
                <button onClick={() => setEditTab('password')} className={`flex-1 py-2 text-[10px] font-black uppercase ${editTab === 'password' ? 'bg-chrome-900 text-white' : ''}`}>Contraseña</button>
                <button onClick={() => setEditTab('delete')} className={`flex-1 py-2 text-[10px] font-black uppercase ${editTab === 'delete' ? 'bg-red-600 text-white' : 'text-red-600'}`}>Eliminar</button>
              </div>
              
              {editTab === 'profile' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Foto de Portada (Rectangular)</p>
                    <div 
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = 'image/*';
                        input.onchange = (e: any) => handleEditFile(e, 'coverPic');
                        input.click();
                      }}
                      className="h-32 bg-chrome-100 border-2 border-dashed border-chrome-900 rounded-xl overflow-hidden cursor-pointer flex items-center justify-center"
                    >
                      {editData.coverPic ? (
                        <img src={editData.coverPic} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <Camera size={32} className="opacity-30" />
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Foto de Perfil</p>
                    <div className="flex justify-center">
                      <div 
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = (e: any) => handleEditFile(e, 'profilePic');
                          input.click();
                        }}
                        className="w-24 h-24 rounded-full bg-chrome-100 border-2 border-dashed border-chrome-900 overflow-hidden cursor-pointer flex items-center justify-center"
                      >
                        {editData.profilePic ? (
                          <img src={editData.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <Camera size={24} className="opacity-30" />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Nombre de Usuario</p>
                    <input 
                      className="chrome-input w-full" 
                      value={editData.username} 
                      onChange={e => setEditData({ ...editData, username: e.target.value })} 
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Biografía</p>
                    <textarea 
                      className="chrome-input w-full h-24 resize-none" 
                      value={editData.bio} 
                      onChange={e => setEditData({ ...editData, bio: e.target.value })} 
                    />
                  </div>

                  <button onClick={handleUpdate} className="chrome-button w-full bg-chrome-900 text-white py-4">GUARDAR CAMBIOS</button>
                </div>
              )}

              {editTab === 'password' && (
                <div className="space-y-4">
                  {passwordError && (
                    <div className="p-3 bg-red-50 border-2 border-red-600 rounded-xl">
                      <p className="text-[10px] text-red-600 font-black uppercase italic">⚠️ {passwordError}</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Contraseña Actual</p>
                    <input 
                      type="password"
                      className="chrome-input w-full" 
                      value={passwordData.currentPassword} 
                      onChange={e => { setPasswordData({ ...passwordData, currentPassword: e.target.value }); setPasswordError(null); }} 
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Nueva Contraseña</p>
                    <input 
                      type="password"
                      className="chrome-input w-full" 
                      value={passwordData.newPassword} 
                      onChange={e => { setPasswordData({ ...passwordData, newPassword: e.target.value }); setPasswordError(null); }} 
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase opacity-50">Confirmar Nueva Contraseña</p>
                    <input 
                      type="password"
                      className="chrome-input w-full" 
                      value={passwordData.confirmNewPassword} 
                      onChange={e => { setPasswordData({ ...passwordData, confirmNewPassword: e.target.value }); setPasswordError(null); }} 
                    />
                  </div>
                  <button onClick={handlePasswordChange} className="chrome-button w-full bg-chrome-900 text-white py-4">CAMBIAR CONTRASEÑA</button>
                </div>
              )}

              {editTab === 'delete' && (
                <div className="space-y-6">
                  <div className="p-4 bg-red-50 border-4 border-red-600 rounded-2xl text-center">
                    <AlertTriangle className="text-red-600 mx-auto mb-2" size={48} />
                    <h3 className="text-xl font-black uppercase italic text-red-600">Zona de Peligro</h3>
                    <p className="text-[10px] font-bold uppercase opacity-70">Al borrar tu cuenta perderás todos tus posts, mensajes, seguidores y racha para siempre.</p>
                  </div>

                  {deleteStep === 0 && (
                    <button 
                      onClick={() => setDeleteStep(1)} 
                      className="chrome-button w-full bg-red-600 text-white py-6 text-xl"
                    >
                      ELIMINAR MI CUENTA PARA SIEMPRE
                    </button>
                  )}

                  {deleteStep === 1 && (
                    <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                      <p className="text-center font-black uppercase text-red-600 text-lg italic">¿estas seguro de ELIMINAR LA CUENTA PARA SIEMPRE?</p>
                      <div className="flex space-x-4">
                        <button 
                          onClick={() => setDeleteStep(2)} 
                          className="chrome-button flex-1 bg-red-600 text-white py-4"
                        >
                          SI
                        </button>
                        <button 
                          onClick={() => setDeleteStep(0)} 
                          className="chrome-button flex-1 bg-chrome-200 py-4"
                        >
                          NO
                        </button>
                      </div>
                    </div>
                  )}

                  {deleteStep === 2 && (
                    <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                      <p className="text-center font-black uppercase text-red-600 text-xl italic animate-pulse">¿SI quieres ELIMINAR LA CUENTA?</p>
                      <div className="flex space-x-4">
                        <button 
                          onClick={handleDeleteAccount} 
                          className="chrome-button flex-1 bg-red-600 text-white py-4"
                        >
                          SI, ELIMINAR
                        </button>
                        <button 
                          onClick={() => setDeleteStep(0)} 
                          className="chrome-button flex-1 bg-chrome-200 py-4"
                        >
                          NO, CANCELAR
                        </button>
                      </div>
                    </div>
                  )}

                  {deleteError && (
                    <p className="text-[10px] text-red-600 font-black uppercase italic text-center">
                      ⚠️ {deleteError}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProfileView;
