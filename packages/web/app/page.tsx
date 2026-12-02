'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers } from 'lucide-react';
import CinematicIntro from '../components/cinematic-intro';
import UniverseMap from '../components/universe-map';
import PlatformPreferences, { usePlatformPreferences } from '../components/platform-safety';
import CommandPalette from '../components/command-palette';
import { useLastWorkspace } from '../lib/last-workspace';
import { isWorkspaceId, repo } from '../lib/workspace-navigation';
export default function Home() {
  const router = useRouter();
  const { ready, still } = usePlatformPreferences();
  const lastArea = useLastWorkspace();
  const main = useRef<HTMLElement>(null);
  const [introReplay, setIntroReplay] = useState(0);
  const [introActive, setIntroActive] = useState(false);
  const replayIntro = () => setIntroReplay((value) => value + 1);
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const redirectLegacy = () => {
      const id = window.location.hash.slice(1);
      if (isWorkspaceId(id)) router.replace('/' + id);
    };
    redirectLegacy();
    window.addEventListener('hashchange', redirectLegacy);
    return () => window.removeEventListener('hashchange', redirectLegacy);
  }, [router]);
  return (
    <div className="app-shell space-shell is-spatial is-universe" id="se-lab-content">
      {ready && (!lastArea || introReplay > 0) && (
        <CinematicIntro replayToken={introReplay} onActiveChange={setIntroActive} still={still} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <Link className="universe-brand-link" href="/" aria-label="SE Lab 创作空间">
            <Layers size={23} />
            <span>SE LAB.</span>
            <small>创作空间</small>
          </Link>
          <div className="topbar-end">
            <a
              className="universe-github-link"
              href={repo}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub 项目仓库"
              title="GitHub 项目仓库"
            >
              <Image src="/github-mark.svg" alt="" width={21} height={21} unoptimized />
            </a>
            <CommandPalette onReplayIntro={replayIntro} />
            <PlatformPreferences onReplayIntro={replayIntro} />
          </div>
        </header>
        <main className="workspace" ref={main} tabIndex={-1} aria-label="SE Lab 创作空间">
          <UniverseMap
            lastArea={lastArea}
            onNavigate={(id) => router.push('/' + id)}
            introActive={introActive}
          />
        </main>
      </div>
    </div>
  );
}
