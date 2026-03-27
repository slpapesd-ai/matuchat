import React, { useState, useEffect, useRef } from 'react';
import { Plus, Upload, ArrowLeft, Calendar, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserData, View, Post } from '../types';
import { API_URL } from '../constants';

interface EventsViewProps {
  user: UserData;
  fetchPosts: () => void;
  setSelectedChat: (chat: any) => void;
  setView: (view: View) => void;
  setViewingUserId: (id: number | null) => void;
}

const EventsView = ({ user, fetchPosts, setSelectedChat, setView, setViewingUserId }: EventsViewProps) => {
  if (!user) return null;
  const [isCreating, setIsCreating] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [newEvent, setNewEvent] = useState({ name: '', description: '', location: '', date: '', media_url: '', media_type: 'image' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchEvents = () => {
    fetch(`${API_URL}/events`)
      .then(res => res.json())
      .then(data => {
        const eventsData = Array.isArray(data) ? data : (data.events || []);
        setEvents(eventsData);
      })
      .catch(err => console.error("Fetch events failed", err));
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleCreate = async () => {
    if (!newEvent.name) return;
    await fetch(`${API_URL}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newEvent, user_id: user.id, title: newEvent.name })
    });
    setIsCreating(false);
    setNewEvent({ name: '', description: '', location: '', date: '', media_url: '', media_type: 'image' });
    fetchEvents();
  };

  const handleAttend = async (event: any) => {
    await fetch(`${API_URL}/events/${event.id}/attend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.id })
    });
    fetchEvents();
    if (event.group_id) {
      const res = await fetch(`${API_URL}/groups/${event.group_id}`);
      const group = await res.json();
      setSelectedChat({...group, is_group: true});
      setView('chat');
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewEvent({ 
          ...newEvent, 
          media_url: reader.result as string,
          media_type: file.type.startsWith('video') ? 'video' : 'image'
        });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="p-6 space-y-6 pb-24">
      <div className="flex justify-between items-center">
        <h1 className="matu-title text-3xl italic">Eventos</h1>
        <button onClick={() => setIsCreating(true)} className="chrome-button p-2"><Plus size={24} /></button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {events.length === 0 ? (
          <div className="py-20 text-center opacity-50 font-black uppercase">No hay eventos próximos</div>
        ) : (
          events.map(event => (
            <div key={event.id} className="chrome-card overflow-hidden cursor-pointer" onClick={() => setSelectedEvent(event)}>
              {event.media_url && (
                <div className="aspect-video bg-black">
                  {event.media_type === 'video' ? (
                    <video src={event.media_url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={event.media_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                </div>
              )}
              <div className="p-4 flex justify-between items-center">
                <div>
                  <h3 className="font-black uppercase italic text-xl">{event.title}</h3>
                  <p className="text-[10px] font-bold opacity-50 uppercase">{event.location}</p>
                </div>
                <button onClick={(e) => { e.stopPropagation(); handleAttend(event); }} className="chrome-button px-4 py-2 text-xs bg-chrome-900 text-white">ASISTIR</button>
              </div>
            </div>
          ))
        )}
      </div>

      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-6">
            <div className="chrome-card p-6 w-full max-w-md bg-white space-y-4">
              <h2 className="text-2xl font-black italic uppercase border-b-4 border-chrome-900 pb-2">Nuevo Evento</h2>
              <input className="chrome-input w-full" placeholder="NOMBRE DEL EVENTO" value={newEvent.name} onChange={e => setNewEvent({...newEvent, name: e.target.value})} />
              <input className="chrome-input w-full" placeholder="UBICACIÓN" value={newEvent.location} onChange={e => setNewEvent({...newEvent, location: e.target.value})} />
              <textarea className="chrome-input w-full h-24" placeholder="DESCRIPCIÓN" value={newEvent.description} onChange={e => setNewEvent({...newEvent, description: e.target.value})} />
              <div 
                className="aspect-video bg-chrome-100 border-2 border-dashed border-chrome-900 flex flex-col items-center justify-center cursor-pointer overflow-hidden"
                onClick={() => fileInputRef.current?.click()}
              >
                {newEvent.media_url ? (
                  newEvent.media_type === 'video' ? (
                    <video src={newEvent.media_url} className="w-full h-full object-cover" />
                  ) : (
                      <img src={newEvent.media_url} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )
                ) : (
                  <>
                    <Upload size={32} className="opacity-50" />
                    <span className="text-[10px] font-black uppercase opacity-50">Subir Imagen/Video</span>
                  </>
                )}
              </div>
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/*" onChange={handleFile} />
              <div className="flex space-x-2">
                <button onClick={handleCreate} className="chrome-button flex-1 bg-chrome-900 text-white">CREAR</button>
                <button onClick={() => setIsCreating(false)} className="chrome-button flex-1">CANCELAR</button>
              </div>
            </div>
          </div>
        )}

        {selectedEvent && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-white flex flex-col"
          >
            <div className="p-4 flex items-center space-x-4 border-b-4 border-chrome-900">
              <button onClick={() => setSelectedEvent(null)}><ArrowLeft size={24} /></button>
              <h2 className="text-xl font-black uppercase italic truncate">{selectedEvent.title}</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="aspect-video bg-black border-4 border-chrome-900 rounded-2xl overflow-hidden">
                {selectedEvent.media_url ? (
                  selectedEvent.media_type === 'video' ? (
                    <video src={selectedEvent.media_url} controls className="w-full h-full object-cover" />
                  ) : (
                    <img src={selectedEvent.media_url} alt="Event" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )
                ) : (
                  <div className="w-full h-full flex items-center justify-center opacity-20"><Calendar size={128} /></div>
                )}
              </div>
              <div className="space-y-4">
                <div className="flex items-center space-x-2 text-chrome-900">
                  <MapPin size={24} />
                  <p className="text-xl font-black uppercase italic">{selectedEvent.location}</p>
                </div>
                <p className="text-sm font-medium leading-relaxed">{selectedEvent.description}</p>
                
                <a 
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedEvent.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chrome-button w-full flex items-center justify-center space-x-2 bg-emerald-600 text-white border-emerald-900"
                >
                  <MapPin size={20} /> <span>VER EN MAPS</span>
                </a>

                <button onClick={() => handleAttend(selectedEvent)} className="chrome-button w-full py-4 bg-chrome-900 text-white">ASISTIR Y UNIRSE AL GRUPO</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default EventsView;
