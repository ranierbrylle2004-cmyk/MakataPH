import { useState, useEffect } from 'react';
import { LoginPage } from './components/LoginPage';
import { SignupPage } from './components/SignupPage';
import { Dashboard } from './components/Dashboard';

interface User {
  id: string;
  name: string;
  email: string;
  examType: string;
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<'login' | 'signup' | 'dashboard'>('login');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const savedToken = localStorage.getItem('makataPH_token');
    const savedUser = localStorage.getItem('makataPH_user');
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        setCurrentPage('dashboard');
      } catch {
        localStorage.removeItem('makataPH_token');
        localStorage.removeItem('makataPH_user');
      }
    }
  }, []);

  const handleLogin = (u: User, t: string) => {
    localStorage.setItem('makataPH_token', t);
    localStorage.setItem('makataPH_user', JSON.stringify(u));
    setUser(u);
    setToken(t);
    setCurrentPage('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('makataPH_token');
    localStorage.removeItem('makataPH_user');
    setUser(null);
    setToken(null);
    setCurrentPage('login');
  };

  return (
    <div className="size-full min-h-screen bg-[#0a0e1a] text-slate-100">
      {currentPage === 'login' && (
        <LoginPage
          onLogin={handleLogin}
          onSwitchToSignup={() => setCurrentPage('signup')}
        />
      )}
      {currentPage === 'signup' && (
        <SignupPage
          onSignup={handleLogin}
          onSwitchToLogin={() => setCurrentPage('login')}
        />
      )}
      {currentPage === 'dashboard' && user && token && (
        <Dashboard user={user} token={token} onLogout={handleLogout} />
      )}
    </div>
  );
}
