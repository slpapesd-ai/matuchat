import React, { useState, useEffect, useRef } from 'react';
import { Plus, Upload, ArrowLeft, ShoppingBag, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserData, View } from '../types';
import { API_URL } from '../constants';

interface ShopViewProps {
  user: UserData;
  setView: (view: View) => void;
  setViewingUserId: (id: number | null) => void;
  setSelectedChat: (chat: any) => void;
  setContacts: (c: any[]) => void;
}

const ShopView = ({ user, setView, setViewingUserId, setSelectedChat, setContacts }: ShopViewProps) => {
  if (!user) return null;
  const [products, setProducts] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [newProduct, setNewProduct] = useState({ title: '', description: '', price: '', image_url: '', category: 'General', media_type: 'image' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProducts = async () => {
    const res = await fetch(`${API_URL}/products`);
    const data = await res.json();
    setProducts(data);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleCreate = async () => {
    if (!newProduct.title || !newProduct.price) return;
    await fetch(`${API_URL}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newProduct,
        user_id: user.id,
        price: parseFloat(newProduct.price)
      })
    });
    setIsCreating(false);
    setNewProduct({ title: '', description: '', price: '', image_url: '', category: 'General', media_type: 'image' });
    fetchProducts();
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewProduct({ 
          ...newProduct, 
          image_url: reader.result as string,
          media_type: file.type.startsWith('video') ? 'video' : 'image'
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAsk = async (product: any) => {
    const initialMessage = `Hola @${product.username}, estoy interesado en tu producto: "${product.title}" ($${product.price})`;
    
    // Send message to initialize chat
    const res = await fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender_id: user.id,
        receiver_id: product.user_id,
        content: initialMessage,
        is_group: false
      })
    });
    
    if (res.ok) {
      setSelectedChat({
        id: product.user_id,
        username: product.username,
        profilePic: product.profilePic,
        userID: product.userID,
        is_verified: product.is_verified,
        is_food_local: product.is_food_local,
        is_matustar: product.is_matustar
      });
      setView('chat');
      // Refresh contacts
      fetch(`${API_URL}/users/${user.id}/contacts`).then(r => r.json()).then(setContacts);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-8 pb-32">
      <div className="flex justify-between items-center">
        <h1 className="matu-title text-3xl sm:text-4xl italic">MatuShop</h1>
        <button onClick={() => setIsCreating(true)} className="chrome-button p-3"><Plus size={28} /></button>
      </div>

      <AnimatePresence>
        {isCreating && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-[100] bg-chrome-900/90 backdrop-blur-xl flex items-center justify-center p-6"
          >
            <div className="chrome-card p-6 w-full max-w-md space-y-4 bg-white">
              <h2 className="text-2xl font-black italic uppercase">Vender Artículo</h2>
              <input className="chrome-input w-full" placeholder="TÍTULO DEL ARTÍCULO" value={newProduct.title} onChange={e => setNewProduct({...newProduct, title: e.target.value})} />
              <input className="chrome-input w-full" placeholder="PRECIO ($)" type="number" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} />
              <textarea className="chrome-input w-full h-24" placeholder="DESCRIPCIÓN" value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} />
              
              <div 
                className="aspect-square bg-chrome-100 border-2 border-dashed border-chrome-900 flex flex-col items-center justify-center cursor-pointer overflow-hidden"
                onClick={() => fileInputRef.current?.click()}
              >
                {newProduct.image_url ? (
                  newProduct.media_type === 'video' ? (
                    <video src={newProduct.image_url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={newProduct.image_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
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
                <button onClick={handleCreate} className="chrome-button flex-1">PUBLICAR</button>
                <button onClick={() => setIsCreating(false)} className="chrome-button flex-1 bg-red-100 border-red-900 text-red-900">CANCELAR</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProduct && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-white flex flex-col"
          >
            <div className="p-4 flex items-center space-x-4 border-b-4 border-chrome-900">
              <button onClick={() => setSelectedProduct(null)} className="p-2 bg-chrome-100 rounded-full border-2 border-chrome-900"><ArrowLeft size={28} /></button>
              <h2 className="text-xl sm:text-2xl font-black uppercase italic truncate">{selectedProduct.title}</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
              <div className="aspect-square bg-chrome-100 border-4 border-chrome-900 rounded-2xl overflow-hidden">
                {selectedProduct.image_url ? (
                  selectedProduct.media_type === 'video' ? (
                    <video src={selectedProduct.image_url} controls className="w-full h-full object-cover" />
                  ) : (
                    <img src={selectedProduct.image_url} alt="Product" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )
                ) : (
                  <div className="w-full h-full flex items-center justify-center opacity-20"><ShoppingBag size={128} /></div>
                )}
              </div>
              <div className="space-y-3">
                <p className="text-4xl font-black text-chrome-900">${selectedProduct.price}</p>
                <p className="font-bold text-chrome-600 uppercase italic text-sm">{selectedProduct.category}</p>
                <p className="text-base font-medium leading-relaxed">{selectedProduct.description}</p>
              </div>
              <div className="p-5 bg-chrome-100 border-2 border-chrome-900 rounded-xl flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 rounded-full border-2 border-chrome-900 overflow-hidden">
                    <img src={selectedProduct.profilePic || `https://picsum.photos/seed/${selectedProduct.user_id}/100/100`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <p className="font-black uppercase text-base">@{selectedProduct.username}</p>
                    <p className="text-xs font-bold opacity-50">Vendedor</p>
                  </div>
                </div>
                <button onClick={() => handleAsk(selectedProduct)} className="chrome-button bg-emerald-600 text-white border-emerald-900 px-6 py-3 text-sm">PREGUNTAR</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="grid grid-cols-2 gap-4">
        {products.map(product => (
          <div key={product.id} className="chrome-card overflow-hidden flex flex-col cursor-pointer" onClick={() => setSelectedProduct(product)}>
            <div className="aspect-square bg-chrome-200 border-b-2 border-chrome-900 overflow-hidden">
              {product.image_url ? (
                product.media_type === 'video' ? (
                  <video src={product.image_url} className="w-full h-full object-cover" />
                ) : (
                  <img src={product.image_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center opacity-20"><ShoppingBag size={48} /></div>
              )}
            </div>
            <div className="p-4 space-y-2 flex-1 flex flex-col">
              <p className="font-black uppercase text-sm truncate">{product.title}</p>
              <p className="text-chrome-900 font-black text-xl">${product.price}</p>
              <div className="flex items-center space-x-2 mt-auto pt-3">
                <div className="w-6 h-6 rounded-full bg-chrome-400 border border-chrome-900 overflow-hidden">
                  {product.profilePic ? <img src={product.profilePic} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <div className="w-full h-full flex items-center justify-center text-[8px] font-black">{product.username[0]}</div>}
                </div>
                <p className="text-[10px] font-bold uppercase opacity-50 truncate">{product.username}</p>
              </div>
            </div>
          </div>
        ))}
        {products.length === 0 && (
          <div className="col-span-2 py-20 text-center space-y-4">
            <ShoppingBag size={64} className="mx-auto opacity-20" />
            <p className="font-black uppercase opacity-50">No hay artículos en venta</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ShopView;
