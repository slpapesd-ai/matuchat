import React, { useState, useEffect } from 'react';
import { ArrowLeft, HandMetal, MoreVertical, Plus, Send } from 'lucide-react';
import { UserData, View, Post, Comment } from '../types';
import { API_URL } from '../constants';

interface ThreadsViewProps {
  selectedPost: Post | null;
  user: UserData;
  setView: (view: View) => void;
  addReaction: (x: number, y: number) => void;
  likePost: (id: number) => void;
  setMenuPost: (post: Post | null) => void;
  setViewingUserId: (id: number | null) => void;
}

const ThreadsView = ({ selectedPost, user, setView, addReaction, likePost, setMenuPost, setViewingUserId }: ThreadsViewProps) => {
  if (!user) return null;
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [localLikes, setLocalLikes] = useState(selectedPost?.likes || 0);

  useEffect(() => {
    if (selectedPost) {
      fetch(`${API_URL}/posts/${selectedPost.id}/comments`)
        .then(res => res.json())
        .then(data => {
          const commentsData = Array.isArray(data) ? data : (data.comments || []);
          setComments(commentsData);
        })
        .catch(err => console.error("Fetch comments failed", err));
      setLocalLikes(selectedPost.likes);
    }
  }, [selectedPost, setComments]);

  const postComment = async () => {
    if (!newComment || !selectedPost) return;
    await fetch(`${API_URL}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        post_id: selectedPost.id,
        user_id: user?.id,
        content: newComment
      })
    });
    setNewComment('');
    // Refresh
    fetch(`${API_URL}/posts/${selectedPost.id}/comments`)
      .then(res => res.json())
      .then(data => {
        const commentsData = Array.isArray(data) ? data : (data.comments || []);
        setComments(commentsData);
      })
      .catch(err => console.error("Refresh comments failed", err));
  };

  const deleteComment = async (id: number) => {
    if (!confirm('¿Eliminar comentario?')) return;
    await fetch(`${API_URL}/comments/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.id })
    });
    if (selectedPost) {
      fetch(`${API_URL}/posts/${selectedPost.id}/comments`)
        .then(res => res.json())
        .then(data => {
          const commentsData = Array.isArray(data) ? data : (data.comments || []);
          setComments(commentsData);
        })
        .catch(err => console.error("Refresh comments failed", err));
    }
  };

  if (!selectedPost) return null;

  return (
    <div className="p-6 sm:p-8 space-y-8 pb-32">
      <div className="flex items-center space-x-6">
        <button onClick={() => setView('feed')} className="p-2 bg-chrome-100 rounded-full border-2 border-chrome-900"><ArrowLeft size={28} /></button>
        <h1 className="matu-title text-3xl sm:text-4xl">Hilos</h1>
      </div>

      <div className="chrome-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div 
              className="w-10 h-10 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black text-sm overflow-hidden cursor-pointer"
              onClick={() => { setViewingUserId(selectedPost.user_id); setView('profile'); }}
            >
              {selectedPost.profilePic ? <img src={selectedPost.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : selectedPost.username[0].toUpperCase()}
            </div>
            <p 
              className="font-black uppercase text-sm cursor-pointer hover:underline"
              onClick={() => { setViewingUserId(selectedPost.user_id); setView('profile'); }}
            >
              {selectedPost.username}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button 
              onClick={(e) => {
                likePost(selectedPost.id);
                addReaction(e.clientX, e.clientY);
                setLocalLikes((prev: number) => prev + 1);
              }}
              className="flex items-center space-x-2 font-black text-base"
            >
              <HandMetal size={22} /> <span>{localLikes}</span>
            </button>
            <button onClick={() => setMenuPost(selectedPost)} className="p-2">
              <MoreVertical size={24} />
            </button>
          </div>
        </div>
        <p className="font-bold text-lg leading-tight">{selectedPost.content}</p>
        {selectedPost.media_url && (
          <div className="border-2 border-chrome-900 bg-black aspect-video flex items-center justify-center overflow-hidden">
            {selectedPost.media_url.startsWith('data:video') || selectedPost.media_url.endsWith('.mp4') ? (
              <video src={selectedPost.media_url} controls className="w-full h-full object-contain" />
            ) : (
              <img src={selectedPost.media_url} className="max-h-full" referrerPolicy="no-referrer" />
            )}
          </div>
        )}
      </div>

      <div className="space-y-6 pl-6 border-l-4 border-chrome-900">
        {comments.map(comment => (
          <div key={comment.id} className="chrome-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-chrome-400 border-2 border-chrome-900 flex items-center justify-center font-black text-[10px] overflow-hidden">
                  {comment.profilePic ? <img src={comment.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : comment.username[0].toUpperCase()}
                </div>
                <p className="font-black uppercase text-xs">{comment.username}</p>
              </div>
              <div className="flex items-center space-x-3">
                {(comment.user_id === user.id || user?.is_owner) && (
                  <button 
                    onClick={() => deleteComment(comment.id)}
                    className="text-red-600 hover:scale-110 transition-transform"
                  >
                    <Plus className="rotate-45" size={18} />
                  </button>
                )}
                <div className="flex items-center space-x-1 font-black text-xs">
                  <HandMetal size={14} /> <span>{comment.likes}</span>
                </div>
              </div>
            </div>
            <p className="text-base font-bold">{comment.content}</p>
            <div className="flex space-x-6 pt-3">
              <button 
                onClick={(e) => {
                  addReaction(e.clientX, e.clientY);
                  setNewComment(`@${comment.username} `);
                  const input = document.querySelector('input[placeholder="AÑADIR COMENTARIO..."]') as HTMLInputElement;
                  if (input) input.focus();
                }}
                className="text-xs font-black uppercase bg-chrome-100 px-3 py-1 border-2 border-chrome-900"
              >
                RESPONDER
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-20 left-0 right-0 p-4 bg-chrome-200 border-t-4 border-chrome-900 flex space-x-2">
        <input 
          className="chrome-input flex-1" 
          placeholder="AÑADIR COMENTARIO..." 
          value={newComment}
          onChange={e => setNewComment(e.target.value)}
        />
        <button onClick={postComment} className="chrome-button p-3"><Send size={24} /></button>
      </div>
    </div>
  );
};

export default ThreadsView;
