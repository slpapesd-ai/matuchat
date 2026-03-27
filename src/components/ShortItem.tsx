import React, { useState, useEffect, useRef } from 'react';
import { Check, Store, Video, ChevronLeft, ChevronRight, Eye, HandMetal, MessageSquare, Share2, MoreVertical } from 'lucide-react';
import { motion } from 'motion/react';
import { UserData, Post, View } from '../types';
import { API_URL } from '../constants';

interface ShortItemProps {
  post: Post;
  user: UserData;
  likePost: (id: number) => void;
  setSelectedPost: (post: Post | null) => void;
  setView: (view: View) => void;
  addReaction: (x: number, y: number) => void;
  onShare: (post: Post) => void;
  setViewingUserId: (id: number | null) => void;
  setMenuPost: (post: Post | null) => void;
  onView?: () => void;
  fetchPosts: () => void;
  isAffiliateMode: boolean;
}

const ShortItem = ({ post, user, likePost, setSelectedPost, setView, addReaction, onShare, setViewingUserId, setMenuPost, onView, fetchPosts, isAffiliateMode }: ShortItemProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const mediaFiles = post.media_files ? JSON.parse(post.media_files) : [];

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoRef.current?.play();
          setIsPlaying(true);
          onView?.();
          // Increment view
          fetch(`${API_URL}/posts/${post.id}/view`, { method: 'POST' });
        } else {
          videoRef.current?.pause();
          setIsPlaying(false);
        }
      },
      { threshold: 0.6 }
    );

    if (videoRef.current) observer.observe(videoRef.current);
    return () => observer.disconnect();
  }, [post.id]);

  const handleLike = async (e: React.MouseEvent) => {
    addReaction(e.clientX, e.clientY);
    likePost(post.id);
  };

  return (
    <div className="h-full w-full relative flex items-center justify-center bg-chrome-900">
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-10" />
      
      {post.media_type === 'video' && post.media_url ? (
        <video 
          ref={videoRef}
          src={post.media_url} 
          className="h-full w-full object-cover" 
          loop 
          controls
          playsInline
        />
      ) : post.media_type === 'video' ? (
        <div className="h-full w-full flex items-center justify-center bg-black text-white/20">
          <Video size={64} />
        </div>
      ) : post.media_type === 'carousel' ? (
        <div className="w-full h-full relative overflow-hidden flex items-center">
          <motion.div 
            animate={{ x: `-${carouselIndex * 100}%` }}
            className="flex h-full w-full"
          >
            {mediaFiles.map((src: string, i: number) => (
              <img key={i} src={src} className="w-full h-full object-cover flex-shrink-0" />
            ))}
          </motion.div>
          {carouselIndex > 0 && (
            <button onClick={() => setCarouselIndex(carouselIndex - 1)} className="absolute left-4 z-20 bg-black/30 p-2 rounded-full text-white">
              <ChevronLeft size={24} />
            </button>
          )}
          {carouselIndex < mediaFiles.length - 1 && (
            <button onClick={() => setCarouselIndex(carouselIndex + 1)} className="absolute right-4 z-20 bg-black/30 p-2 rounded-full text-white">
              <ChevronRight size={24} />
            </button>
          )}
          <div className="absolute top-20 left-0 right-0 flex justify-center space-x-1 z-20">
            {mediaFiles.map((_: any, i: number) => (
              <div key={i} className={`h-1 rounded-full transition-all ${i === carouselIndex ? 'w-4 bg-white' : 'w-2 bg-white/50'}`} />
            ))}
          </div>
        </div>
      ) : (
        <img 
          src={post.media_url || `https://picsum.photos/seed/${post.id}/1080/1920`} 
          alt={post.content}
          className="h-full w-full object-cover" 
          referrerPolicy="no-referrer"
        />
      )}
      
      <div className="absolute bottom-24 left-4 right-16 z-20 text-white space-y-2">
        <div className="flex items-center space-x-2">
          <div 
            className="w-8 h-8 rounded-full bg-chrome-200 border-2 border-white overflow-hidden cursor-pointer"
            onClick={() => { setViewingUserId(post.user_id); setView('profile'); }}
          >
            <img src={post.profilePic || `https://picsum.photos/seed/u${post.user_id}/100/100`} referrerPolicy="no-referrer" />
          </div>
          <p 
            className="font-black uppercase cursor-pointer hover:underline"
            onClick={() => { setViewingUserId(post.user_id); setView('profile'); }}
          >
            @{post.username}
          </p>
          {post.is_owner && (
            <div className="flex items-center justify-center bg-yellow-400 rounded-full p-1 shadow-[0_0_10px_rgba(250,204,21,0.5)] border border-yellow-600" title="Owner">
              <span className="text-[8px]">👑</span>
            </div>
          )}
          {post.is_verified && (
            <Check size={10} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />
          )}
          {post.is_food_local && (
            <Store size={10} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />
          )}
        </div>
        <p className="font-bold text-sm">{post.content}</p>
        <p className="text-xs opacity-70 italic">{post.hashtags}</p>
        <div className="flex items-center space-x-2 text-[10px] font-black opacity-50 uppercase">
          <Eye size={12} /> <span>{post.views || 0} vistas</span>
        </div>
      </div>

      <div className="absolute bottom-24 right-4 z-20 flex flex-col space-y-6 items-center">
        <button onClick={handleLike} className="flex flex-col items-center">
          <div className="p-3 bg-white/20 backdrop-blur-md rounded-full border-2 border-white">
            <HandMetal size={24} fill={post.likes > 0 ? "white" : "none"} />
          </div>
          <span className="text-white font-black text-xs mt-1">{post.likes}</span>
        </button>
        <button onClick={() => { setSelectedPost(post); setView('threads'); }} className="flex flex-col items-center">
          <div className="p-3 bg-white/20 backdrop-blur-md rounded-full border-2 border-white">
            <MessageSquare size={24} />
          </div>
          <span className="text-white font-black text-xs mt-1">0</span>
        </button>
        <button onClick={() => onShare(post)} className="flex flex-col items-center">
          <div className="p-3 bg-white/20 backdrop-blur-md rounded-full border-2 border-white">
            <Share2 size={24} />
          </div>
        </button>
        <button onClick={() => setMenuPost(post)} className="flex flex-col items-center">
          <div className="p-3 bg-white/20 backdrop-blur-md rounded-full border-2 border-white">
            <MoreVertical size={24} />
          </div>
        </button>
      </div>
    </div>
  );
};

export default ShortItem;
