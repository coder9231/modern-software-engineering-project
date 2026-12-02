'use client';
import {
  Component,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import './platform-safety.css';

export class PlatformBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SE Lab render error', error.name, info.componentStack);
  }
  render() {
    if (this.state.failed)
      return (
        <main className="platform-fallback" role="alert">
          <h1>这个工作空间遇到了一点问题。</h1>
          <p>刷新后可以重试。已保存在当前浏览器中的练习记录不会被此操作删除。</p>
          <button onClick={() => location.reload()}>重新打开页面</button>
        </main>
      );
    return this.props.children;
  }
}

const Preferences = createContext<{
  ready: boolean;
  contrast: boolean;
  still: boolean;
  update: (kind: 'contrast' | 'motion') => void;
} | null>(null);
export function usePlatformPreferences() {
  const preferences = useContext(Preferences);
  if (!preferences) throw new Error('Platform preferences provider is missing');
  return preferences;
}
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [contrast, setContrast] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let storedContrast = false;
      let storedMotion: string | null = null;
      try {
        storedContrast = localStorage.getItem('se-lab-contrast') === 'high';
        storedMotion = localStorage.getItem('se-lab-motion');
      } catch {
        /* Optional settings storage. */
      }
      const device = navigator as Navigator & { deviceMemory?: number };
      const limited =
        (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2) ||
        (device.deviceMemory !== undefined && device.deviceMemory <= 2);
      const pause = storedMotion === 'still' || (storedMotion !== 'full' && limited);
      setReady(true);
      setContrast(storedContrast);
      setStill(pause);
      document.documentElement.dataset.contrast = storedContrast ? 'high' : 'normal';
      document.documentElement.dataset.motion = pause ? 'still' : 'full';
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function update(kind: 'contrast' | 'motion') {
    if (kind === 'contrast') {
      setContrast(!contrast);
      document.documentElement.dataset.contrast = !contrast ? 'high' : 'normal';
      try {
        localStorage.setItem('se-lab-contrast', !contrast ? 'high' : 'normal');
      } catch {
        /* Optional storage. */
      }
    } else {
      setStill(!still);
      document.documentElement.dataset.motion = !still ? 'still' : 'full';
      try {
        localStorage.setItem('se-lab-motion', !still ? 'still' : 'full');
      } catch {
        /* Optional storage. */
      }
    }
  }
  return <Preferences.Provider value={{ ready, contrast, still, update }}>{children}</Preferences.Provider>;
}

export default function PlatformPreferences({ onReplayIntro }: { onReplayIntro?: () => void }) {
  const { contrast, still, update } = usePlatformPreferences();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const panelId = useId();
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const details = detailsRef.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target))
        details.open = false;
    }
    function closeOnEscape(event: KeyboardEvent) {
      const details = detailsRef.current;
      if (event.key !== 'Escape' || !details?.open) return;
      event.preventDefault();
      event.stopPropagation();
      details.open = false;
      summaryRef.current?.focus();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);
  return (
    <aside className="platform-preferences" aria-label="显示设置">
      <details ref={detailsRef}>
        <summary ref={summaryRef} aria-label="显示设置" title="显示设置" aria-controls={panelId}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="m9.4 3-.5 2a7.3 7.3 0 0 0-1.6.9l-2-.6-2.1 3.6 1.5 1.4a8.3 8.3 0 0 0 0 1.8l-1.5 1.4 2.1 3.6 2-.6a7.3 7.3 0 0 0 1.6.9l.5 2h4.2l.5-2a7.3 7.3 0 0 0 1.6-.9l2 .6 2.1-3.6-1.5-1.4a8.3 8.3 0 0 0 0-1.8l1.5-1.4-2.1-3.6-2 .6a7.3 7.3 0 0 0-1.6-.9l-.5-2H9.4Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              transform="translate(.5 1)"
            />
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </summary>
        <div id={panelId} className="platform-preferences-panel" role="group" aria-label="外观与体验">
          <h2>外观与体验</h2>
          <button type="button" aria-pressed={contrast} onClick={() => update('contrast')}>
            高对比度{contrast ? '：开' : '：关'}
          </button>
          <button type="button" aria-pressed={still} onClick={() => update('motion')}>
            静态画面{still ? '：开' : '：关'}
          </button>
          <p>系统减少动态效果设置始终优先。低性能设备默认使用静态画面。</p>
          {onReplayIntro && (
            <button
              type="button"
              className="platform-preferences-replay"
              onClick={() => {
                if (detailsRef.current) detailsRef.current.open = false;
                summaryRef.current?.focus({ preventScroll: true });
                onReplayIntro();
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m9 6 9 6-9 6V6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              重播开场
            </button>
          )}
        </div>
      </details>
    </aside>
  );
}
