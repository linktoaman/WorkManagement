import { useEffect, useRef, useState } from 'react';

function Icon({ name }) {
  const paths = {
    layers: <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />,
    moon: <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </>
    ),
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export default function WorkspaceShell({
  title, navigation = [], activePath, onNavigate, identity, signOut, pilotZone, children,
}) {
  const [isDark, setIsDark] = useState(false);
  const mainRef = useRef(null);
  const headingRef = useRef(null);
  const previousPath = useRef(activePath);

  useEffect(() => {
    if (previousPath.current !== activePath) {
      previousPath.current = activePath;
      headingRef.current.focus();
    }
  }, [activePath]);

  function handleNavigation(event, href) {
    if (event.defaultPrevented || event.button !== 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    if (href === activePath) {
      event.preventDefault();
      headingRef.current.focus();
    } else if (onNavigate) {
      event.preventDefault();
      onNavigate(href);
    }
  }

  function skipToMain(event) {
    event.preventDefault();
    mainRef.current.focus();
  }

  return (
    <div className="workspace-shell" data-theme={isDark ? 'dark' : 'light'}>
      <a className="skip-link" href="#workspace-main" onClick={skipToMain}>Skip to main content</a>
      <header className="masthead">
        <div className="masthead-inner content-width">
          <div className="brand">
            <span className="brand-mark"><Icon name="layers" /></span>
            <div>
              <p className="brand-title">Work Management</p>
              <p className="brand-subtitle">APAC Advisory · Pilot workspace</p>
            </div>
          </div>
          <div className="masthead-actions">
            {identity}
            {signOut}
            <button className="button icon-button" type="button" aria-label="Dark theme"
              aria-pressed={isDark} onClick={() => setIsDark((current) => !current)}
            >
              <Icon name={isDark ? 'sun' : 'moon'} />
            </button>
          </div>
        </div>
        <nav className="workspace-nav" aria-label="Workspace">
          <ul className="nav-list content-width">
            {navigation.map(({ href, label }) => (
              <li key={href}>
                <a href={href} aria-current={href === activePath ? 'page' : undefined}
                  onClick={(event) => handleNavigation(event, href)}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="workspace-main" className="workspace-main content-width" ref={mainRef} tabIndex={-1}>
        <h1 tabIndex={-1} ref={headingRef}>{title}</h1>
        {children}
      </main>
      <footer className="workspace-footer">
        <div className="footer-inner content-width">
          <span>Work Management · APAC Advisory</span>
          <span>Pilot time zone: {pilotZone || 'Not configured'}</span>
        </div>
      </footer>
    </div>
  );
}
