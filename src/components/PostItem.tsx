import React from 'react';
import { Check, Store, Star, MoreVertical, Heart, MessageCircle, Share2 } from 'lucide-react';
import { UserData, Post, View } from '../types';

interface PostItemProps {
  post: Post;
  user: UserData;
  likePost: (id: number) => void;
  setSelectedPost: (post: Post | null) => void;
  setView: (view: View) => void;
  addReaction?: (x: number, y: number) => void;
  setViewingUserId: (id: number | null) => void;
  setSharingPost: (post: Post | null) => void;
  setMenuPost: (post: Post | null) => void;
}

const PostItem = ({ post, user, likePost, setSelectedPost, setView, addReaction, setViewingUserId, setSharingPost, setMenuPost }: PostItemProps) => {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => { setViewingUserId(post.user_id); setView('profile'); }}>
          <div className="w-10 h-10 rounded-full border-2 border-chrome-900 overflow-hidden">
            <img src={post.profilePic || `https://picsum.photos/seed/${post.user_id}/100/100`} className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="flex items-center space-x-1">
              <p className="font-black uppercase italic text-sm">{post.username}</p>
              {post.is_verified && <Check size={10} className="bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full p-0.5" />}
              {post.is_food_local && <Store size={10} className="bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-full p-0.5" />}
              {post.is_matustar && <Star size={10} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-white rounded-full p-0.5" />}
              {post.is_owner && <span className="text-[10px]">👑</span>}
            </div>
            {post.group_id && (
              <p className="text-[8px] font-black uppercase text-chrome-600">En {post.group_name}</p>
            )}
          </div>
        </div>
        <button onClick={() => setMenuPost(post)} className="p-2 hover:bg-chrome-100 rounded-full transition-colors">
          <MoreVertical size={20} />
        </button>
      </div>

      <p className="font-medium whitespace-pre-wrap">{post.content}</p>

      {post.media_url && (
        <div className="rounded-2xl overflow-hidden border-2 border-chrome-900 shadow-lg bg-chrome-50">
          {post.media_type === 'video' ? (
            <video src={post.media_url} controls className="w-full" />
          ) : (
            <img src={post.media_url} className="w-full" referrerPolicy="no-referrer" />
          )}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center space-x-6">
          <button onClick={() => likePost(post.id)} className="flex items-center space-x-2 group">
            <Heart size={24} className={`transition-all ${post.is_liked ? 'fill-red-600 text-red-600 scale-125' : 'group-hover:scale-110'}`} />
            <span className="font-black italic">{post.likes}</span>
          </button>
          <button onClick={() => setSelectedPost(post)} className="flex items-center space-x-2 group">
            <MessageCircle size={24} className="group-hover:scale-110 transition-transform" />
            <span className="font-black italic">Chat</span>
          </button>
        </div>
        <button onClick={() => setSharingPost(post)} className="p-2 hover:bg-chrome-100 rounded-full transition-colors">
          <Share2 size={24} />
        </button>
      </div>
    </div>
  );
};

export default PostItem;
