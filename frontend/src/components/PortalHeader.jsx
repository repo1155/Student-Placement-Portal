import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Brand from './Brand';
import Button from './Button';
import { initials } from '../utils/presentation';

export default function PortalHeader({ user, activePath, onNavigate, onLogin, onRegister, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => window.localStorage.getItem('pathway-theme') || 'light');
  const menuToggleRef = useRef(null);
  const navigate = (path) => {
    setMenuOpen(false);
    onNavigate(path);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('pathway-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  return <header className="topbar">
    <div className="topbar-inner">
      <Brand onClick={() => navigate('/')} />
      <button ref={menuToggleRef} className="mobile-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen((open) => !open)}>
        {menuOpen ? <X size={19} /> : <Menu size={19} />}
      </button>
      <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} id="primary-navigation" aria-label="Main navigation">
        <button className={activePath === '/' || activePath.startsWith('/jobs/') ? 'active' : ''} aria-current={activePath === '/' || activePath.startsWith('/jobs/') ? 'page' : undefined} onClick={() => navigate('/')}>Find an opportunity</button>
        {user?.role === 'student' && <>
          <button className={activePath.startsWith('/practice') ? 'active' : ''} aria-current={activePath.startsWith('/practice') ? 'page' : undefined} onClick={() => navigate('/practice')}>Practice</button>
          <button className={activePath === '/saved' ? 'active' : ''} aria-current={activePath === '/saved' ? 'page' : undefined} onClick={() => navigate('/saved')}>Saved roles</button>
          <button className={activePath === '/applications' ? 'active' : ''} aria-current={activePath === '/applications' ? 'page' : undefined} onClick={() => navigate('/applications')}>My applications</button>
          <button className={activePath === '/profile' ? 'active' : ''} aria-current={activePath === '/profile' ? 'page' : undefined} onClick={() => navigate('/profile')}>Profile</button>
        </>}
        {user?.role === 'employer' && <>
          <button className={activePath === '/employer/listings' ? 'active' : ''} aria-current={activePath === '/employer/listings' ? 'page' : undefined} onClick={() => navigate('/employer/listings')}>My listings</button>
          <button className={activePath === '/profile' ? 'active' : ''} aria-current={activePath === '/profile' ? 'page' : undefined} onClick={() => navigate('/profile')}>Company profile</button>
        </>}
      </nav>
      <div className="topbar-actions">
        <button
          className="theme-toggle"
          type="button"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        {user ? <div className="account-menu">
          <div className="avatar">{initials(user.name)}</div>
          <span className="account-name">{user.name.split(' ')[0]}</span>
          <button className="sign-out" onClick={onSignOut}>Sign out</button>
        </div> : <>
          <button className="text-button" onClick={onLogin}>Log in</button>
          <Button className="join-button" onClick={onRegister}>Get started <ArrowUpRight size={15} /></Button>
        </>}
      </div>
    </div>
  </header>;
}
