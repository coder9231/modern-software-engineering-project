'use client';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Code2, Layers, Menu } from 'lucide-react';
import PlatformPreferences, { usePlatformPreferences } from '../../components/platform-safety';
import { WorkspaceServiceProvider, useWorkspaceService } from '../../components/workspace-service';
import CommandPalette from '../../components/command-palette';
import { rememberWorkspace } from '../../lib/last-workspace';
import { navGroups, navItems } from '../../lib/workspace-navigation';
const ReplayIntro = dynamic(() => import('../../components/cinematic-intro'), { ssr: false });
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceServiceProvider>
      <WorkspaceFrame>{children}</WorkspaceFrame>
    </WorkspaceServiceProvider>
  );
}
function WorkspaceFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const segment = pathname?.split('/')[1] ?? '';
  const currentArea = navItems.find((item) => item.id === segment);
  const { config, configError } = useWorkspaceService();
  const { ready, still } = usePlatformPreferences();
  const [introReplay, setIntroReplay] = useState(0);
  const [mobileNav, setMobileNav] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const workspaceRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const updateVisibility = () => setPageVisible(document.visibilityState !== 'hidden');
    const frame = requestAnimationFrame(updateVisibility);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const frame = requestAnimationFrame(() => {
      setMobileNav(false);
      const main = workspaceRef.current;
      if (main && !main.contains(document.activeElement) && !document.querySelector('dialog[open]')) {
        main.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, ready]);
  useEffect(() => {
    if (currentArea) rememberWorkspace(currentArea);
  }, [currentArea]);
  const replayIntro = () => setIntroReplay((value) => value + 1);
  if (!currentArea) return children;
  const section = currentArea.id;
  const ArrivalIcon = currentArea.icon;
  return (
    <>
      {introReplay > 0 && <ReplayIntro replayToken={introReplay} still={still} />}
      <div
        className={`app-shell space-shell is-spatial in-workspace ${section === 'counter' ? 'is-counter' : ''}`}
        id="se-lab-content"
        data-page-visible={pageVisible}
      >
        {mobileNav && (
          <button className="nav-scrim" aria-label="关闭导航" onClick={() => setMobileNav(false)} />
        )}
        <aside id="workspace-navigation" className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
          <Link className="brand" href="/" aria-label="返回 SE Lab 创作空间">
            <span className="brand-mark">
              <Code2 size={25} strokeWidth={2} />
            </span>
            <span>
              <strong>
                SE Lab<span className="brand-dot">.</span>
              </strong>
              <small>软件工程 · 创作空间</small>
            </span>
          </Link>
          <nav aria-label="主导航">
            <Link className="nav-item sidebar-home" href="/">
              <Layers size={19} />
              <span>
                创作空间<small>OPEN SPACE</small>
              </span>
            </Link>
            {navGroups.map((group) => (
              <div className="nav-group" role="group" aria-labelledby={group.id} key={group.id}>
                <h2 className="nav-group-label" id={group.id}>
                  {group.name}
                  <span>{group.caption}</span>
                </h2>
                <div className="nav-group-items">
                  {navItems
                    .filter((item) => group.sections.includes(item.id))
                    .map(({ id, label, caption, icon: Icon }) => (
                      <Link
                        key={id}
                        className={`nav-item ${section === id ? 'active' : ''}`}
                        href={`/${id}`}
                        onClick={() => setMobileNav(false)}
                        aria-current={section === id ? 'page' : undefined}
                      >
                        <Icon size={19} />
                        <span>
                          {label}
                          <small>{caption}</small>
                        </span>
                      </Link>
                    ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="sidebar-footer">
            <span className="avatar">
              <Code2 size={17} />
            </span>
            <div>
              <strong>现代软件工程</strong>
              <small>课程团队项目</small>
            </div>
            <span className="footer-dot" />
          </div>
        </aside>

        <div className="main-shell">
          <header className="topbar">
            <div className="nav-controls">
              <button
                className="mobile-menu icon-button"
                onClick={() => setMobileNav(!mobileNav)}
                aria-label={mobileNav ? '关闭导航' : '打开导航'}
                aria-expanded={mobileNav}
                aria-controls="workspace-navigation"
              >
                <Menu size={20} />
              </button>
              <Link className="icon-button" href="/" aria-label="返回空间">
                <Layers size={18} />
              </Link>
            </div>

            <div className="topbar-end">
              <CommandPalette key={pathname} onReplayIntro={replayIntro} />
              <PlatformPreferences onReplayIntro={replayIntro} />
              <span className={`service-status ${configError ? 'offline' : ''}`}>
                <i />
                {config ? '工作空间已就绪' : configError ? '统计服务暂不可用' : '正在连接工作空间'}
              </span>
              <span className="course-tag">现代软件工程 · 实践</span>
            </div>
          </header>

          <main
            className="workspace"
            ref={workspaceRef}
            inert={!ready && (section === 'counter' || section === 'math')}
            tabIndex={-1}
            aria-label={`${currentArea.name} · ${currentArea.label}`}
          >
            <div className="planet-arrival">
              <span className="arrival-symbol">
                <ArrivalIcon size={21} />
              </span>
              <div>
                <strong>{currentArea.name}</strong>
                <span>{currentArea.sector}</span>
              </div>
              <Link className="planet-return" href="/">
                <ArrowLeft size={14} />
                返回空间
              </Link>
            </div>
            {children}
            <footer className="workspace-footer">
              <span>
                <span className="footer-brand">SE Lab.</span> 让软件工程，从实践开始。
              </span>
              <span>现代软件工程 · 团队课程项目</span>
            </footer>
          </main>
        </div>
      </div>
    </>
  );
}
