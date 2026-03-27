import React, { useState, useEffect, useRef } from 'react';
import { Plus, Camera, Upload, RotateCcw } from 'lucide-react';
import { UserData, View } from '../types';
import { API_URL } from '../constants';

interface CreateContentViewProps {
  user: UserData;
  fetchPosts: () => void;
  setView: (view: View) => void;
  setIsCapturing: (mode: 'photo' | 'video' | null) => void;
  isCapturing: 'photo' | 'video' | null;
  initialType?: 'post' | 'short' | 'state';
  setInitialType?: (type: 'post' | 'short' | 'state') => void;
  setTargetPostId: (id: number | null) => void;
}

const CreateContentView = ({ user, fetchPosts, setView, setIsCapturing, isCapturing, initialType, setInitialType, setTargetPostId }: CreateContentViewProps) => {
  if (!user) return null;
  const [type, setType] = useState<'post' | 'short' | 'state'>(initialType === 'short' ? 'short' : (initialType === 'post' ? 'post' : (initialType === 'state' ? 'state' : 'post')));
  const [content, setContent] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaFiles, setMediaFiles] = useState<string[]>([]);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'carousel'>('image');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialType) {
      setType(initialType);
    }
  }, [initialType]);

  useEffect(() => {
    if (!isCapturing && (window as any).capturedMedia) {
      const { url, type: mType } = (window as any).capturedMedia;
      setMediaUrl(url);
      setMediaType(mType);
      delete (window as any).capturedMedia;
    }
  }, [isCapturing]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      if (files.length > 1) {
        setMediaType('carousel');
        const promises = Array.from(files as FileList).map((file: File) => {
          return new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          });
        });
        Promise.all(promises).then(results => {
          setMediaFiles(results);
          setMediaUrl(results[0]);
        });
      } else {
        const file = files[0];
        const reader = new FileReader();
        reader.onloadend = () => {
          setMediaUrl(reader.result as string);
          setMediaType(file.type.startsWith('video') ? 'video' : 'image');
        };
        reader.readAsDataURL(file);
      }
    }
  };

  return (
    <div className="h-screen bg-black text-white flex flex-col relative overflow-hidden">
      {/* Header */}
      <div className="absolute top-8 left-8 right-8 flex justify-between items-center z-50">
        <button onClick={() => setView('feed')} className="p-3 bg-white/10 rounded-full backdrop-blur-md">
          <Plus className="rotate-45" size={28} />
        </button>
        <div className="flex space-x-4 bg-white/10 backdrop-blur-md p-1.5 rounded-full border border-white/20">
          <button onClick={() => { setType('post'); setInitialType?.('post'); }} className={`px-6 py-2 rounded-full text-xs font-black uppercase transition-all ${type === 'post' ? 'bg-white text-black' : 'text-white/50'}`}>Post</button>
          <button onClick={() => { setType('short'); setInitialType?.('short'); }} className={`px-6 py-2 rounded-full text-xs font-black uppercase transition-all ${type === 'short' ? 'bg-white text-black' : 'text-white/50'}`}>Short</button>
          <button onClick={() => { setType('state'); setInitialType?.('state'); }} className={`px-6 py-2 rounded-full text-xs font-black uppercase transition-all ${type === 'state' ? 'bg-white text-black' : 'text-white/50'}`}>Estado</button>
        </div>
        <div className="w-10" />
      </div>

      {/* Main Content Area - Scrollable */}
      <div className="flex-1 overflow-y-auto scrollbar-hide pt-24 pb-32">
        <div className="flex flex-col items-center p-6">
          <div className="w-full max-w-md space-y-6 animate-in slide-in-from-bottom-10 duration-500">
              <div 
                className={`w-full ${type === 'short' || type === 'state' ? 'aspect-[9/16]' : 'aspect-square'} bg-white/5 border-2 border-white/10 rounded-[2rem] flex flex-col items-center justify-center cursor-pointer hover:bg-white/10 transition-all overflow-hidden relative group shadow-2xl`}
              >
                {mediaUrl ? (
                  <div className="w-full h-full relative" onClick={() => setMediaUrl(null)}>
                    {mediaType === 'video' ? (
                      <video src={mediaUrl} className="w-full h-full object-cover" autoPlay muted loop />
                    ) : (
                      <img src={mediaUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <RotateCcw className="text-white" size={32} />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-6">
                    <div className="flex space-x-6">
                      <button 
                        onClick={() => setIsCapturing('photo')}
                        className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center border border-white/20 hover:scale-110 transition-transform"
                      >
                        <Camera size={32} className="text-white" />
                      </button>
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center border border-white/20 hover:scale-110 transition-transform"
                      >
                        <Upload size={32} className="text-white" />
                      </button>
                    </div>
                    <div className="text-center">
                      <p className="font-black uppercase text-base">Crear Contenido</p>
                      <p className="text-xs font-bold opacity-50 uppercase">Cámara o Galería</p>
                    </div>
                  </div>
                )}
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/*" multiple onChange={handleFileSelect} />
              </div>

              <div className="space-y-6">
                <div className="relative">
                  <textarea 
                    className="w-full bg-white/5 border-2 border-white/10 rounded-2xl p-6 pt-8 font-bold text-white placeholder-white/30 focus:border-white/40 transition-all h-32 resize-none"
                    placeholder={type === 'post' ? "¿Qué está pasando?" : type === 'state' ? "Escribe tu estado..." : "Describe tu Matu-Short..."}
                    value={content}
                    onChange={e => setContent(e.target.value)}
                  />
                  <div className="absolute top-3 left-6 text-[10px] font-black uppercase opacity-30">Descripción</div>
                </div>

                {type !== 'state' && (
                  <div className="relative">
                    <input 
                      className="w-full bg-white/5 border-2 border-white/10 rounded-2xl p-6 pt-8 font-bold text-white placeholder-white/30 focus:border-white/40 transition-all"
                      placeholder="#hashtags"
                      value={hashtags}
                      onChange={e => setHashtags(e.target.value)}
                    />
                    <div className="absolute top-3 left-6 text-[10px] font-black uppercase opacity-30">Hashtags</div>
                  </div>
                )}

                <button 
                  onClick={async () => {
                    setUploading(true);
                    try {
                      const res = await fetch(`${API_URL}/posts`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          type: type === 'post' ? 'x' : (type === 'state' ? 'state' : 'short'),
                          user_id: user.id,
                          content,
                          hashtags,
                          media_url: mediaUrl,
                          media_files: mediaFiles,
                          media_type: mediaType,
                          is_live: 0
                        })
                      });
                      const data = await res.json();
                      fetchPosts();
                      if (type === 'short') {
                        setTargetPostId(data.id);
                        setView('shorts');
                      } else {
                        setView('feed');
                      }
                    } catch (err) {
                      console.error(err);
                    } finally {
                      setUploading(false);
                    }
                  }}
                  disabled={uploading || (!content && !mediaUrl)}
                  className="w-full bg-white text-black rounded-2xl py-5 text-xl font-black italic uppercase shadow-xl active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
                >
                  {uploading ? 'PUBLICANDO...' : 'PUBLICAR'}
                </button>
              </div>
            </div>
          </div>
        </div>

      {/* Footer Hint */}
      <div className="absolute bottom-10 left-0 right-0 text-center pointer-events-none">
        <p className="text-[10px] font-black uppercase opacity-30 tracking-widest">MatuChat Content Studio</p>
      </div>
    </div>
  );
};

export default CreateContentView;
