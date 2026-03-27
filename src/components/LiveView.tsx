import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Eye, HandMetal, Radio, Users, Heart, AlertTriangle } from 'lucide-react';
import { UserData, View, Live, Participant, Comment } from '../types';
import { API_URL } from '../constants';

interface LiveViewProps {
  user: UserData;
  activeLive: Live | null;
  setActiveLive: (live: Live | null) => void;
  setView: (view: View) => void;
  addReaction: (x: number, y: number) => void;
  socketRef: React.MutableRefObject<any>;
  activeLives: Live[];
}

const LiveView = ({ user, activeLive, setActiveLive, setView, addReaction, socketRef, activeLives }: LiveViewProps) => {
  if (!user) return null;
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [stats, setStats] = useState({ viewers: 0, reactions: 0 });
  const [remoteFrames, setRemoteFrames] = useState<Record<number, string>>({});
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveEnded, setLiveEnded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const fetchParticipants = useCallback(async () => {
    if (activeLive) {
      try {
        const res = await fetch(`${API_URL}/lives/${activeLive.id}/participants`);
        const data = await res.json();
        setParticipants(data);
      } catch (e) {
        console.error("Error fetching participants:", e);
      }
    }
  }, [activeLive?.id]);

  const fetchComments = useCallback(async () => {
    if (activeLive) {
      try {
        const res = await fetch(`${API_URL}/lives/${activeLive.id}/comments`);
        const data = await res.json();
        setComments(data);
      } catch (e) {
        console.error("Error fetching comments:", e);
      }
    }
  }, [activeLive?.id]);

  useEffect(() => {
    if (activeLive) {
      fetchParticipants();
      fetchComments();
      const interval = setInterval(() => {
        fetchParticipants();
        fetchComments();
      }, 5000);
      
      socketRef.current?.emit("join_live", activeLive.id);
      
      const handleFrame = ({ userId, frame }: { userId: number, frame: string }) => {
        if (userId !== user.id) {
          setRemoteFrames(prev => ({ ...prev, [userId]: frame }));
        }
      };

      const handleLiveEnded = (data: { liveId: number }) => {
        if (data.liveId === activeLive.id) {
          setLiveEnded(true);
        }
      };

      const handleStats = (data: { viewers?: number, reactions?: number }) => {
        setStats(prev => ({ ...prev, ...data }));
      };

      const handleReaction = () => {
        setStats(prev => ({ ...prev, reactions: prev.reactions + 1 }));
      };
      
      socketRef.current?.on("live_frame", handleFrame);
      socketRef.current?.on("live_ended", handleLiveEnded);
      socketRef.current?.on("live_stats", handleStats);
      socketRef.current?.on("live_reaction_received", handleReaction);

      return () => {
        clearInterval(interval);
        socketRef.current?.emit("leave_live", activeLive.id);
        socketRef.current?.off("live_frame", handleFrame);
        socketRef.current?.off("live_ended", handleLiveEnded);
        socketRef.current?.off("live_stats", handleStats);
        socketRef.current?.off("live_reaction_received", handleReaction);
      };
    }
  }, [activeLive?.id, fetchParticipants, fetchComments, user.id]);

  useEffect(() => {
    let activeStream: MediaStream | null = null;
    let frameInterval: any = null;

    if (activeLive) {
      const isParticipant = activeLive.user_id === user.id || participants.some(p => p.id === user.id);
      if (isParticipant) {
        const startLiveCamera = async () => {
          try {
            let stream;
            try {
              stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            } catch (audioErr) {
              console.warn("Could not access microphone for live, trying video only", audioErr);
              stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            }
            
            activeStream = stream;
            if (videoRef.current) videoRef.current.srcObject = stream;
            
            frameInterval = setInterval(() => {
              if (videoRef.current && canvasRef.current && socketRef.current) {
                const video = videoRef.current;
                const canvas = canvasRef.current;
                canvas.width = 160;
                canvas.height = 120;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
                const frame = canvas.toDataURL('image/jpeg', 0.5);
                socketRef.current.emit("live_frame", { liveId: activeLive.id, userId: user.id, frame });
              }
            }, 200);
            setCameraError(null);
          } catch (err: any) {
            console.error("Error accessing camera for live:", err);
            setCameraError(err.message || "Error de cámara");
          }
        };
        startLiveCamera();
      }
    }

    return () => {
      if (frameInterval) clearInterval(frameInterval);
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [activeLive?.id, participants.length, user.id]);

  const postComment = async () => {
    if (!newComment || !activeLive) return;
    try {
      await fetch(`${API_URL}/live-comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          live_id: activeLive.id,
          user_id: user.id,
          content: newComment
        })
      });
      setNewComment('');
      fetchComments();
    } catch (err) {
      console.error("Error posting live comment:", err);
    }
  };

  const handleReaction = (e: React.MouseEvent) => {
    socketRef.current?.emit("live_reaction", { liveId: activeLive.id });
    setStats(prev => ({ ...prev, reactions: prev.reactions + 1 }));
    addReaction(e.clientX, e.clientY);
  };

  const endLive = async () => {
    if (!activeLive) return;
    try {
      await fetch(`${API_URL}/lives/${activeLive.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ended', user_id: user.id })
      });
      setActiveLive(null);
      setView('feed');
    } catch (err) {
      console.error("Error ending live:", err);
    }
  };

  const startLive = async (groupId?: number) => {
    try {
      const res = await fetch(`${API_URL}/lives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id, group_id: groupId })
      });
      const data = await res.json();
      setActiveLive(data);
    } catch (e) {
      console.error("Error starting live:", e);
    }
  };

  const joinLive = async () => {
    if (!activeLive) return;
    try {
      const res = await fetch(`${API_URL}/lives/${activeLive.id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id })
      });
      if (res.ok) fetchParticipants();
    } catch (e) {
      console.error("Error joining live:", e);
    }
  };

  const leaveLive = async () => {
    if (!activeLive) return;
    try {
      socketRef.current?.emit("leave_live", activeLive.id);
      await fetch(`${API_URL}/lives/${activeLive.id}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id })
      });
      setActiveLive(null);
      setView('feed');
    } catch (err) {
      console.error("Error leaving live:", err);
    }
  };

  if (liveEnded) {
    return (
      <div className="fixed inset-0 z-[300] bg-chrome-900 flex items-center justify-center p-6">
        <div className="chrome-card p-10 bg-white text-center space-y-6">
          <Radio size={64} className="mx-auto text-red-600" />
          <h2 className="text-3xl font-black uppercase italic">Se acabo El Live.</h2>
          <button 
            onClick={() => { setLiveEnded(false); setActiveLive(null); setView('feed'); }}
            className="chrome-button w-full py-4 bg-chrome-900 text-white"
          >
            VOLVER AL FEED
          </button>
        </div>
      </div>
    );
  }

  if (!activeLive) {
    return (
      <div className="h-screen bg-chrome-900 flex flex-col p-6 space-y-6 overflow-y-auto">
        <div className="flex justify-between items-center">
          <h2 className="text-3xl font-black text-white uppercase italic">MatuLive</h2>
          <button onClick={() => setView('feed')} className="text-white/50 font-black uppercase">Cerrar</button>
        </div>

        <div className="chrome-card bg-white p-6 text-center space-y-4">
          <Radio size={48} className="mx-auto text-red-600 animate-pulse" />
          <h3 className="text-xl font-black uppercase italic">¿Transmitir ahora?</h3>
          <button onClick={() => startLive()} className="chrome-button w-full bg-chrome-900 text-white py-4">INICIAR LIVE PROPIO</button>
        </div>

        <div className="space-y-4">
          <h3 className="text-white font-black uppercase italic text-sm">Lives Activos</h3>
          {activeLives.length === 0 ? (
            <p className="text-white/30 text-center py-10 font-bold uppercase italic">No hay lives en este momento</p>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {activeLives.map(live => (
                <div 
                  key={live.id} 
                  onClick={() => setActiveLive(live)}
                  className="chrome-card bg-white p-4 flex items-center justify-between cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-full border-2 border-red-600 p-0.5">
                      <img src={live.profilePic || `https://picsum.photos/seed/${live.user_id}/100/100`} className="w-full h-full rounded-full object-cover" />
                    </div>
                    <div>
                      <p className="font-black uppercase italic text-sm">@{live.username}</p>
                      <p className="text-[10px] font-bold opacity-50 uppercase">{live.group_id ? 'Live en Grupo' : 'Live Individual'}</p>
                    </div>
                  </div>
                  <div className="bg-red-600 text-white px-3 py-1 rounded font-black text-[10px] animate-pulse">VER</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const isParticipant = participants.some(p => p.id === user.id);
  const isCreator = activeLive.user_id === user.id || user?.is_owner;

  return (
    <div className="h-screen bg-black flex flex-col relative overflow-hidden">
      <canvas ref={canvasRef} className="hidden" />
      <div className={`flex-1 grid ${participants.length > 4 ? 'grid-cols-3' : participants.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} gap-1 bg-chrome-900`}>
        {participants.map((p) => (
          <div key={p.id} className="relative bg-black overflow-hidden border border-white/10">
            {p.id === user.id ? (
              <div className="w-full h-full relative">
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                {cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-4 text-center">
                    <AlertTriangle className="text-yellow-500 mb-2" size={32} />
                    <p className="text-white text-[10px] font-black uppercase">Error de Cámara</p>
                    <p className="text-white/50 text-[8px] uppercase mb-4">{cameraError}</p>
                    <button 
                      onClick={() => window.location.reload()} 
                      className="bg-white text-black px-4 py-2 rounded font-black text-[10px] uppercase"
                    >
                      Reintentar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full h-full relative">
                {remoteFrames[p.id] ? (
                  <img src={remoteFrames[p.id]} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-chrome-800">
                    <div className="text-center space-y-2">
                      <div className="w-20 h-20 rounded-full bg-chrome-700 mx-auto flex items-center justify-center font-black text-2xl">
                        {p.username[0].toUpperCase()}
                      </div>
                      <p className="text-white/50 font-black uppercase text-xs">{p.username}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="absolute bottom-2 left-2 bg-black/50 px-2 py-1 rounded text-[8px] font-black text-white uppercase">
              {p.username}
            </div>
          </div>
        ))}
      </div>

      <div className="absolute inset-0 pointer-events-none flex flex-col p-4">
        <div className="flex justify-between items-start pointer-events-auto">
          <div className="flex items-center space-x-3 bg-black/40 backdrop-blur-md p-2 rounded-full border border-white/10">
            <div className="w-10 h-10 rounded-full bg-chrome-400 border-2 border-white overflow-hidden">
              <img src={activeLive.profilePic || `https://picsum.photos/seed/${activeLive.user_id || 'default'}/100/100`} alt={activeLive.username || 'Live'} referrerPolicy="no-referrer" />
            </div>
            <div>
              <p className="text-white font-black uppercase text-xs italic">@{activeLive.username}</p>
              <div className="flex items-center space-x-2">
                <span className="bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded animate-pulse">LIVE</span>
                <span className="text-white/70 text-[8px] font-bold flex items-center"><Users size={10} className="mr-1" /> {stats.viewers}</span>
              </div>
            </div>
          </div>
          <div className="flex space-x-2">
            {!isParticipant && activeLive.group_id && participants.length < 10 && (
              <button onClick={joinLive} className="bg-emerald-600 text-white px-4 py-2 rounded-full font-black text-[10px] uppercase shadow-lg">Unirse</button>
            )}
            {isCreator ? (
              <button onClick={endLive} className="bg-red-600 text-white px-4 py-2 rounded-full font-black text-[10px] uppercase shadow-lg">Finalizar live</button>
            ) : (
              <button onClick={leaveLive} className="bg-white/20 text-white px-4 py-2 rounded-full font-black text-[10px] uppercase backdrop-blur-md">Salir</button>
            )}
          </div>
        </div>

        <div className="flex-1" />

        <div className="space-y-4 pointer-events-auto">
          <div className="h-48 overflow-y-auto space-y-2 mask-linear-b">
            {comments.map((c, i) => (
              <div key={i} className="flex items-start space-x-2 animate-in slide-in-from-left-4">
                <p className="text-white/60 font-black text-[10px] uppercase italic">@{c.username}</p>
                <p className="text-white text-xs font-bold">{c.content}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center space-x-2">
            <input 
              className="flex-1 bg-white/10 border border-white/20 rounded-full px-4 py-3 text-white text-xs font-bold placeholder-white/30 backdrop-blur-md pointer-events-auto"
              placeholder="COMENTAR..."
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && postComment()}
            />
            <button onClick={handleReaction} className="p-3 bg-red-600 rounded-full text-white shadow-lg active:scale-90 transition-transform pointer-events-auto">
              <Heart size={20} fill="currentColor" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveView;
