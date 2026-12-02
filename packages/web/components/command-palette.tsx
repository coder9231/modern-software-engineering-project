'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Contrast, ExternalLink, Layers, Pause, RotateCcw, X } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from './ui/command';
import { usePlatformPreferences } from './platform-safety';
import { navGroups, navItems, repo } from '../lib/workspace-navigation';
import './command-palette.css';

export default function CommandPalette({ onReplayIntro }: { onReplayIntro: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { contrast, still, update } = usePlatformPreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);

  function show() {
    if (!dialog.current || dialog.current.open) return;
    const origin = document.activeElement;
    returnFocus.current = origin instanceof HTMLElement && origin !== document.body ? origin : null;
    dialog.current.showModal();
    setOpen(true);
  }
  function close() {
    dialog.current?.close();
    setOpen(false);
    const origin = returnFocus.current;
    const target =
      origin?.isConnected && !origin.closest('dialog:not([open])')
        ? origin
        : document.querySelector<HTMLElement>('main.workspace');
    target?.focus({ preventScroll: true });
  }
  useEffect(() => {
    function shortcutKey(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 'k' ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing
      )
        return;
      event.preventDefault();
      if (event.repeat) return;
      if (dialog.current?.open) close();
      else show();
    }
    window.addEventListener('keydown', shortcutKey);
    return () => window.removeEventListener('keydown', shortcutKey);
  }, []);

  function navigate(path: string) {
    close();
    if (pathname !== path) router.push(path);
    else document.querySelector<HTMLElement>('main.workspace')?.focus({ preventScroll: true });
  }
  function run(action: () => void) {
    close();
    action();
  }

  return (
    <dialog
      ref={dialog}
      className="command-dialog"
      aria-label="命令面板"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Tab') event.stopPropagation();
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      {open && (
        <Command label="搜索命令" loop>
          <div className="command-search">
            <CommandInput autoFocus placeholder="搜索工作区或快捷动作…" />
            <button type="button" aria-label="关闭命令面板" onClick={close}>
              <X size={18} />
            </button>
          </div>
          <CommandList>
            <CommandEmpty>没有匹配的命令</CommandEmpty>
            <CommandGroup heading="导航">
              <CommandItem
                value="创作空间"
                keywords={['home', 'overview', '星图', '首页']}
                onSelect={() => navigate('/')}
              >
                <Layers />
                创作空间<CommandShortcut>HOME</CommandShortcut>
              </CommandItem>
            </CommandGroup>
            {navGroups.map((group) => (
              <CommandGroup key={group.id} heading={group.name}>
                {navItems
                  .filter((item) => group.sections.includes(item.id))
                  .map(({ id, label, name, caption, icon: Icon }) => (
                    <CommandItem
                      key={id}
                      value={label}
                      keywords={[id, name, caption, group.caption]}
                      onSelect={() => navigate('/' + id)}
                    >
                      <Icon />
                      {label}
                      <CommandShortcut>{caption}</CommandShortcut>
                    </CommandItem>
                  ))}
              </CommandGroup>
            ))}
            <CommandGroup heading="快捷动作">
              <CommandItem
                value="重播开场动画"
                keywords={['intro', 'replay']}
                onSelect={() => run(onReplayIntro)}
              >
                <RotateCcw />
                重播开场动画
              </CommandItem>
              <CommandItem
                value="打开项目仓库"
                keywords={['github', 'repo']}
                onSelect={() => run(() => window.open(repo, '_blank', 'noopener,noreferrer'))}
              >
                <ExternalLink />
                打开项目仓库
              </CommandItem>
              <CommandItem
                value="高对比度"
                keywords={['contrast']}
                onSelect={() => run(() => update('contrast'))}
              >
                <Contrast />
                高对比度<CommandShortcut>{contrast ? '开' : '关'}</CommandShortcut>
              </CommandItem>
              <CommandItem
                value="静态画面"
                keywords={['still', 'motion', '静止画面', '减少动态效果']}
                onSelect={() => run(() => update('motion'))}
              >
                <Pause />
                静态画面<CommandShortcut>{still ? '开' : '关'}</CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      )}
    </dialog>
  );
}
