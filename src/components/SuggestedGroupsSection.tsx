import React, { useState, useEffect } from 'react';
import { UserData, View, Group } from '../types';
import { API_URL } from '../constants';

interface SuggestedGroupsSectionProps {
  user: UserData;
  setView: (view: View) => void;
  setSelectedGroup: (group: Group | null) => void;
}

const SuggestedGroupsSection = ({ user, setView, setSelectedGroup }: SuggestedGroupsSectionProps) => {
  const [suggested, setSuggested] = useState<Group[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/groups?user_id=${user.id}&limit=5`)
      .then(res => res.json())
      .then(data => setSuggested(data.filter((g: Group) => !g.is_member).slice(0, 5)));
  }, [user.id]);

  if (suggested.length === 0) return null;

  return (
    <div className="space-y-4 py-4">
      <div className="flex justify-between items-center px-2">
        <h3 className="font-black uppercase italic text-sm opacity-50">Comunidades para ti</h3>
        <button onClick={() => setView('groups_list')} className="text-[10px] font-black uppercase text-chrome-600 hover:underline">Ver todas</button>
      </div>
      <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-hide px-2">
        {suggested.map(g => (
          <div 
            key={g.id} 
            onClick={() => { setSelectedGroup(g); setView('group_profile'); }}
            className="flex-shrink-0 w-32 chrome-card p-3 flex flex-col items-center space-y-2 cursor-pointer hover:bg-chrome-50 transition-all"
          >
            <div className="w-16 h-16 rounded-2xl border-2 border-chrome-900 overflow-hidden shadow-md">
              <img src={g.image_url || `https://picsum.photos/seed/g${g.id}/100/100`} className="w-full h-full object-cover" />
            </div>
            <p className="text-[10px] font-black uppercase italic text-center truncate w-full">{g.name}</p>
            <p className="text-[8px] font-bold opacity-50 uppercase">{g.member_count} Miembros</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SuggestedGroupsSection;
