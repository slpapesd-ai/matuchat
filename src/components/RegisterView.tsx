import React, { useState } from 'react';
import { UserData, View } from '../types';
import { API_URL } from '../constants';

interface RegisterViewProps {
  setView: (view: View) => void;
  setUser: (user: UserData | null) => void;
}

const RegisterView = ({ setView, setUser }: RegisterViewProps) => {
  const [authData, setAuthData] = useState({ username: '', password: '', email: '', phone: '', affiliateCode: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAffiliateMode, setIsAffiliateMode] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authData)
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        setView('feed');
      } else {
        setError(data.error || 'Error al registrarse');
      }
    } catch (err) {
      setError('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const onRegister = (e: any) => {
    e.preventDefault();
    handleRegister(e);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-8 space-y-10">
      <h1 className="matu-title text-center text-5xl sm:text-6xl">MatuChat!</h1>
      <div className="chrome-card p-8 sm:p-10 w-full max-w-md space-y-8">
        <h2 className="text-3xl font-black uppercase italic border-b-4 border-chrome-900 pb-2">
          {isAffiliateMode ? 'Affiliate Registro' : 'Registro'}
        </h2>
        {isAffiliateMode && (
          <p className="text-[10px] font-black uppercase text-yellow-600 bg-yellow-50 p-2 border-2 border-yellow-500 animate-pulse">
            ✨ Los registros con código de afiliado reciben verificación automática y corona de owner.
          </p>
        )}
        
        <form onSubmit={onRegister} className="flex flex-col space-y-4">
          <input 
            type="text" 
            placeholder="USUARIO" 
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
          <input 
            type="email" 
            placeholder="EMAIL (OPCIONAL)" 
            className="chrome-input"
            value={authData.email}
            onChange={e => setAuthData({...authData, email: e.target.value})}
          />
          <input 
            type="tel" 
            placeholder="TELÉFONO (OPCIONAL)" 
            className="chrome-input"
            value={authData.phone}
            onChange={e => setAuthData({...authData, phone: e.target.value})}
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
            {loading ? 'REGISTRANDO...' : 'REGISTRARSE'}
          </button>
        </form>
        
        <div className="flex flex-col space-y-2 text-center">
          <button onClick={() => setView('login')} className="font-bold uppercase hover:underline">Ya tengo cuenta</button>
          <button 
            onClick={() => setIsAffiliateMode(!isAffiliateMode)} 
            className="text-xs font-black uppercase opacity-70 hover:opacity-100 transition-opacity"
          >
            {isAffiliateMode ? 'Volver al registro normal' : 'Codigo de afiliados:'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RegisterView;
