import { useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Route, Search } from 'lucide-react';

export default function Header() {
  const menu = useRef<HTMLDetailsElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const { key, pathname } = useLocation();
  function close() {
    if (menu.current) menu.current.open = false;
  }
  useEffect(close, [key]);
  useEffect(() => {
    // WebKit can blur the summary with no related target during an anchor press.
    // Wait for a real destination for the pointer or keyboard focus.
    function closeOutside(event: Event) {
      const target = event.target;
      if (menu.current?.open && target instanceof Node &&
          !menu.current.contains(target) && !links.current?.contains(target)) close();
    }
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('focusin', closeOutside);
    };
  }, []);

  return <header className="site-head">
    <div className="page-width">
      <Link to="/" className="brand" aria-label="HaryanaBus">
        <svg viewBox="0 0 36 36" width="34" height="34" fill="none" aria-hidden="true">
          <rect width="36" height="36" rx="10" fill="currentColor" />
          <path fill="white" fillRule="evenodd" d="M7 11Q7 6 18 6T29 11V25Q29 27 27 27V29Q27 30 26 30H24Q23 30 23 29V27H13V29Q13 30 12 30H10Q9 30 9 29V27Q7 27 7 25ZM10 12V19H26V12Z" />
          <path stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M15 9h6M11 23h2m10 0h2" />
        </svg>
        <span>Haryana<b>Bus</b></span>
      </Link>
      <nav aria-label="Main navigation"
        onKeyDown={event => {
          if (event.key !== 'Escape' || !menu.current?.open) return;
          close();
          menu.current.querySelector('summary')?.focus();
        }}>
        {/* Explicit tab stops keep the disclosure and links in the keyboard sequence in WebKit. */}
        <NavLink to="/" end tabIndex={0} className={pathname === '/search' ? 'active' : undefined} aria-label="Timetable search">
          <Search aria-hidden="true" />Search
        </NavLink>
        <NavLink to="/routes" tabIndex={0}><Route aria-hidden="true" />Routes</NavLink>
        <details className="nav-switch" ref={menu}>
          <summary tabIndex={0} aria-controls="other-pages" aria-label="More pages"><Menu aria-hidden="true" /></summary>
        </details>
        <div id="other-pages" ref={links}>
          <NavLink to="/about" tabIndex={0}>About</NavLink>
          <NavLink to="/privacy" tabIndex={0}>Privacy</NavLink>
        </div>
      </nav>
    </div>
  </header>;
}
