import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Search, ArrowRight, Image as ImageIcon, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserData, View, Group } from '../types';
import { API_URL } from '../constants';

interface GroupsListViewProps {
  user: UserData;
  setView: (view: View) => void;
  setSelectedGroup: (group: Group | null) => void;
}

const CreateGroupModal = ({ user, onClose, onCreated }: { user: UserData, onClose: () => void, onCreated: (g: Group) => void }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          image_url: imageUrl,
          created_by: user.id,
          members: [user.id]
        })
      });
      const data = await res.json();
      const groupRes = await fetch(`${API_URL}/groups/${data.id}?user_id=${user.id}`);
      const newGroup = await groupRes.json();
      onCreated(newGroup);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
    >
      <div className="chrome-card p-8 w-full max-w-md space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-black uppercase italic">Crear Comunidad</h2>
          <button onClick={onClose} className="p-2 bg-chrome-100 rounded-full"><Plus className="rotate-45" size={20} /></button>
        </div>
        
        <div className="space-y-4">
          <div className="flex flex-col items-center space-y-2">
            <div className="w-24 h-24 rounded-2xl border-4 border-chrome-900 bg-chrome-50 overflow-hidden relative group cursor-pointer" onClick={() => setImageUrl(`https://picsum.photos/seed/${Date.now()}/200/200`)}>
              {imageUrl ? <img src={imageUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><ImageIcon size={32} className="opacity-20" /></div>}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <RotateCcw className="text-white" size={20} />
              </div>
            </div>
            <p className="text-[8px] font-black uppercase opacity-40">Foto del Grupo</p>
          </div>

          <input 
            type="text" 
            placeholder="NOMBRE DEL GRUPO" 
            className="chrome-input"
            value={name}
            onChange={e => setName(e.target.value)}
          />
          <textarea 
            placeholder="DESCRIPCIÓN" 
            className="chrome-input h-24 resize-none"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
          
          <button 
            onClick={handleCreate}
            disabled={loading || !name}
            className="w-full chrome-button py-4 text-xl"
          >
            {loading ? 'CREANDO...' : 'CREAR GRUPO'}
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const GroupsListView = ({ user, setView, setSelectedGroup }: GroupsListViewProps) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const fetchGroups = async () => {
    try {
      const res = await fetch(`${API_URL}/groups?user_id=${user.id}&search=${search}`);
      const data = await res.json();
      const groupsData = Array.isArray(data) ? data : (data.groups || []);
      setGroups(groupsData);
    } catch (e) {
      console.error("Fetch groups failed", e);
      setGroups([]);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [search]);

  return (
    <div className="pb-24 pt-6 px-4 max-w-2xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <button onClick={() => setView('feed')} className="chrome-button p-2"><ArrowLeft size={20} /></button>
          <h1 className="matu-title text-2xl italic">Comunidades</h1>
        </div>
        <button onClick={() => setShowCreate(true)} className="chrome-button p-2"><Plus size={20} /></button>
      </div>

      <div className="relative">
        <input 
          type="text" 
          placeholder="BUSCAR GRUPOS..." 
          className="chrome-input pl-12"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30" size={20} />
      </div>

      <div className="grid grid-cols-1 gap-4">
        {groups.map(g => (
          <div 
            key={g.id} 
            onClick={() => { setSelectedGroup(g); setView('group_profile'); }}
            className="chrome-card p-4 flex items-center space-x-4 cursor-pointer hover:bg-chrome-50 transition-colors"
          >
            <div className="w-16 h-16 rounded-2xl border-2 border-chrome-900 overflow-hidden flex-shrink-0">
              <img src={g.image_url || `https://picsum.photos/seed/g${g.id}/100/100`} className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-black uppercase italic truncate">{g.name}</h3>
              <p className="text-xs opacity-60 line-clamp-1">{g.description}</p>
              <p className="text-[10px] font-bold opacity-40 uppercase mt-1">{g.member_count} Miembros</p>
            </div>
            <div className="chrome-button p-2"><ArrowRight size={16} /></div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {showCreate && (
          <CreateGroupModal 
            user={user} 
            onClose={() => setShowCreate(false)} 
            onCreated={(g) => { setSelectedGroup(g); setView('group_profile'); setShowCreate(false); }} 
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default GroupsListView;
