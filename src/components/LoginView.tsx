import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { UserData, View } from '../types';
import { API_URL } from '../constants';

interface LoginViewProps {
  setUser: React.Dispatch<React.SetStateAction<UserData | null>>;
  setView: (view: View) => void;
  socketRef: React.MutableRefObject<any>;
}

const LoginView = ({ setUser, setView, socketRef }: LoginViewProps) => {
  const [authData, setAuthData] = useState({ username: '', password: '', affiliateCode: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAffiliateMode, setIsAffiliateMode] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState<UserData[]>(() => {
    const saved = localStorage.getItem('matu_saved_accounts');
    return saved ? JSON.parse(saved) : [];
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authData)
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        // Save to saved accounts if not already there
        const updated = [data.user, ...savedAccounts.filter((a: any) => a.id !== data.user.id)].slice(0, 5);
        setSavedAccounts(updated);
        localStorage.setItem('matu_saved_accounts', JSON.stringify(updated));
        setView('feed');
      } else {
        setError(data.error || 'Error al iniciar sesión');
      }
    } catch (err) {
      setError('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const removeAccount = (id: number) => {
    const updated = savedAccounts.filter((a: any) => a.id !== id);
    setSavedAccounts(updated);
    localStorage.setItem('matu_saved_accounts', JSON.stringify(updated));
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-8 space-y-10">
      <h1 className="matu-title text-center text-5xl sm:text-6xl">MatuChat!</h1>
      
      {savedAccounts.length > 0 && !isAffiliateMode && (
        <div className="w-full max-w-md space-y-4">
          <p className="text-center font-black uppercase text-xs opacity-50 italic">Cuentas Guardadas</p>
          <div className="flex space-x-4 overflow-x-auto pb-4 scrollbar-hide">
            {savedAccounts.map((acc: any) => (
              <div key={acc.id} className="flex-shrink-0 flex flex-col items-center space-y-2 relative group">
                <div 
                  onClick={async () => {
                    setUser(acc);
                    setView('feed');
                    // Refresh data in background
                    try {
                      const res = await fetch(`${API_URL}/users/${acc.id}`);
                      if (res.ok) {
                        const data = await res.json();
                        if (data.user) {
                          setUser(prev => prev ? { ...prev, ...data.user } : data.user);
                        }
                      } else if (res.status === 404) {
                        console.warn(`Saved account ${acc.id} no longer exists.`);
                        removeAccount(acc.id);
                      }
                    } catch (e) {
                      if (e instanceof Error && e.message.includes('Failed to fetch')) {
                        console.warn("Network error during quick login refresh");
                      } else {
                        console.error("Quick login refresh failed", e);
                      }
                    }
                  }}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-chrome-200 border-2 border-chrome-900 overflow-hidden cursor-pointer hover:scale-110 transition-transform shadow-lg"
                >
                  <img src={acc.profilePic || `https://picsum.photos/seed/u${acc.id}/100/100`} alt={acc.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                <p className="text-[10px] font-black uppercase truncate max-w-[64px]">@{acc.username}</p>
                <button 
                  onClick={() => removeAccount(acc.id)}
                  className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <LogOut size={10} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="chrome-card p-8 sm:p-10 w-full max-w-md space-y-8">
        <h2 className="text-3xl font-black uppercase italic border-b-4 border-chrome-900 pb-2">
          {isAffiliateMode ? 'Affiliate Login' : 'Login'}
        </h2>
        {isAffiliateMode && (
          <p className="text-[10px] font-black uppercase text-yellow-600 bg-yellow-50 p-2 border-2 border-yellow-500 animate-pulse">
            ✨ Ingresa con tu código de afiliado para reclamar o mantener tus beneficios de Owner y Verificación.
          </p>
        )}
        <form onSubmit={handleLogin} className="flex flex-col space-y-4">
          <input 
            type="text" 
            placeholder="USUARIO O TELÉFONO" 
            className="chrome-input"
            value={authData.username}
            onChange={e => setAuthData({...authData, username: e.target.value})}
            required
          />
          <input 
            type="password" 
            placeholder="CONTRASEÑA" 
            className="chrome-input"
            value={authData.password}
            onChange={e => setAuthData({...authData, password: e.target.value})}
            required
          />
          {isAffiliateMode && (
            <input 
              type="text" 
              placeholder="CÓDIGO DE AFILIADO" 
              className="chrome-input border-yellow-500"
              value={authData.affiliateCode}
              onChange={e => setAuthData({...authData, affiliateCode: e.target.value})}
              required
            />
          )}
          {error && <p className="text-red-600 font-bold uppercase text-sm">{error}</p>}
          <button type="submit" className="chrome-button text-xl py-4" disabled={loading}>
            {loading ? 'CARGANDO...' : 'ENTRAR'}
          </button>
        </form>
        <div className="flex flex-col space-y-2 text-center">
          <button onClick={() => setView('register')} className="font-bold uppercase hover:underline">¿No tienes cuenta? Regístrate</button>
          <button 
            onClick={() => setIsAffiliateMode(!isAffiliateMode)} 
            className="text-xs font-black uppercase opacity-70 hover:opacity-100 transition-opacity"
          >
            {isAffiliateMode ? 'Volver al login normal' : 'Codigo de afiliados:'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginView;
