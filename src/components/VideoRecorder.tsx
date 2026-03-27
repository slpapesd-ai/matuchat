import React, { useState, useEffect, useRef } from 'react';
import { Camera, RotateCcw, Check, Plus, AlertTriangle } from 'lucide-react';

interface VideoRecorderProps {
  onComplete: (blob: Blob | string, type: 'video' | 'image') => void;
  onCancel: () => void;
}

const VideoRecorder = ({ onComplete, onCancel }: VideoRecorderProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [recording, setRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [chunks, setChunks] = useState<Blob[]>([]);
  const [timer, setTimer] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<'video' | 'image' | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    startCamera();
    return () => {
      stream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  const startCamera = async () => {
    try {
      setError(null);
      console.log("Starting camera...");
      const constraints = { 
        video: { 
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }, 
        audio: true 
      };
      
      let s;
      try {
        s = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (audioErr: any) {
        console.warn("Could not access microphone, trying video only", audioErr);
        try {
          s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        } catch (videoErr: any) {
          throw videoErr;
        }
      }
      
      if (s) {
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch(e => console.error("Error playing video:", e));
          };
        }
      }
    } catch (err: any) {
      console.error("Error accessing camera:", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError("Permiso denegado. Por favor, permite el acceso a la cámara en tu navegador.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError("No se encontró ninguna cámara conectada.");
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setError("La cámara ya está en uso por otra aplicación.");
      } else {
        setError("Error al acceder a la cámara: " + err.message);
      }
    }
  };

  const takePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      console.warn("Video dimensions not ready yet");
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      setPreviewUrl(dataUrl);
      setPreviewType('image');
    }
  };

  const startRecording = () => {
    if (!stream) return;
    const recorder = new MediaRecorder(stream);
    const localChunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) localChunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(localChunks, { type: 'video/mp4' });
      setChunks(localChunks);
      setPreviewUrl(URL.createObjectURL(blob));
      setPreviewType('video');
    };
    setChunks([]);
    recorder.start();
    setMediaRecorder(recorder);
    setRecording(true);
    setTimer(0);
    
    const interval = setInterval(() => {
      setTimer(prev => {
        if (prev >= 599) {
          if (recorder.state === 'recording') {
            recorder.stop();
            setRecording(false);
          }
          clearInterval(interval);
          return 600;
        }
        return prev + 1;
      });
    }, 1000);
    (recorder as any)._timerInterval = interval;
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      if (timer < 1) {
        alert("El video debe durar al menos 1 segundo");
        mediaRecorder.stop();
        setRecording(false);
        if ((mediaRecorder as any)._timerInterval) clearInterval((mediaRecorder as any)._timerInterval);
        handleReset();
        return;
      }
      mediaRecorder.stop();
      setRecording(false);
      if ((mediaRecorder as any)._timerInterval) clearInterval((mediaRecorder as any)._timerInterval);
    }
  };

  const toggleRecording = () => {
    if (recording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleConfirm = () => {
    if (previewType === 'image' && previewUrl) {
      onComplete(previewUrl, 'image');
    } else if (previewType === 'video' && chunks.length > 0) {
      const blob = new Blob(chunks, { type: 'video/mp4' });
      onComplete(blob, 'video');
    }
  };

  const handleReset = () => {
    setPreviewUrl(null);
    setPreviewType(null);
    setChunks([]);
    setTimer(0);
  };

  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black flex flex-col items-center justify-center">
      {error ? (
        <div className="flex flex-col items-center space-y-4 p-6 text-center">
          <AlertTriangle size={64} className="text-yellow-500" />
          <p className="text-white font-black uppercase">{error}</p>
          <button onClick={onCancel} className="chrome-button bg-white text-black border-white">VOLVER</button>
        </div>
      ) : !previewUrl ? (
        <>
          <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute top-10 left-0 right-0 flex justify-center">
            <div className="bg-black/50 px-4 py-2 rounded-full text-white font-black flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${recording ? 'bg-red-600 animate-pulse' : 'bg-white'}`} />
              <span>{formatTime(timer)} / 10:00</span>
            </div>
          </div>
          <div className="absolute bottom-10 left-0 right-0 flex justify-around items-center px-10">
            <button onClick={onCancel} className="p-4 bg-white/10 rounded-full text-white"><Plus className="rotate-45" size={32} /></button>
            <div className="flex flex-col items-center space-y-4">
              <button 
                onClick={toggleRecording}
                className={`w-20 h-20 rounded-full border-4 ${recording ? 'border-red-600 bg-red-600/50 scale-125' : 'border-white bg-white/20'} transition-all flex items-center justify-center`}
              >
                <div className={`w-16 h-16 rounded-full ${recording ? 'bg-red-600' : 'bg-white'}`} />
              </button>
              <p className="text-white text-[10px] font-black uppercase tracking-widest opacity-50">{recording ? 'Toca para parar' : 'Toca para video'}</p>
            </div>
            <button onClick={takePhoto} className="p-4 bg-white/10 rounded-full text-white"><Camera size={32} /></button>
          </div>
        </>
      ) : (
        <>
          {previewType === 'video' ? (
            <video src={previewUrl} autoPlay loop muted className="w-full h-full object-cover" />
          ) : (
            <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          )}
          <div className="absolute bottom-10 left-0 right-0 flex justify-around items-center px-10">
            <button onClick={handleReset} className="flex flex-col items-center text-white space-y-2">
              <div className="p-4 bg-white/20 rounded-full"><RotateCcw size={32} /></div>
              <span className="text-xs font-black uppercase">Repetir</span>
            </button>
            <button onClick={handleConfirm} className="flex flex-col items-center text-white space-y-2">
              <div className="p-4 bg-emerald-600 rounded-full"><Check size={32} /></div>
              <span className="text-xs font-black uppercase">Confirmar</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default VideoRecorder;
