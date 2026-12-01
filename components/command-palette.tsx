'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pushBackHandler } from '@/lib/capacitor';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Command, Plus, Users, Sparkles, Home, Sun, Moon, MoonStar, Receipt, Wallet, ChartPie, History, Link2, Search, Vote, Keyboard,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Action = {
  id: string;
  label: string;
  hint?: string;
  icon: typeof Command;
  run: () => void;
};

/**
 * ⌘K / Ctrl+K command palette + global keyboard shortcuts.
 * On a group page it also exposes group actions via CustomEvents that
 * expense-splitter-app listens for:
 *   xs:add-expense · xs:copy-link · xs:tab (detail: tab id) · xs:focus-search
 * Shortcuts (when not typing): n = add expense, 1-5 = tabs, / = search (group page).
 */
export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isGroupPage = /^\/groups\/[0-9a-f-]{36}/i.test(pathname ?? '');

  const cycleTheme = () => {
    const el = document.documentElement;
    const cur = el.classList.contains('amoled') ? 'amoled' : el.classList.contains('dark') ? 'dark' : 'light';
    const next = cur === 'light' ? 'dark' : cur === 'dark' ? 'amoled' : 'light';
    el.classList.toggle('dark', next !== 'light');
    el.classList.toggle('amoled', next === 'amoled');
    try { localStorage.setItem('theme', next); } catch { /* ignore */ }
    window.dispatchEvent(new Event('xsplitter:theme'));
  };

  const themeIcon = () => {
    if (typeof document === 'undefined') return Sun;
    const el = document.documentElement;
    return el.classList.contains('amoled') ? MoonStar : el.classList.contains('dark') ? Moon : Sun;
  };

  const actions = useMemo<Action[]>(() => {
    const list: Action[] = [
      { id: 'home', label: 'Go home', hint: 'landing', icon: Home, run: () => router.push('/') },
      { id: 'groups', label: 'My groups', hint: '/groups', icon: Users, run: () => router.push('/groups') },
      { id: 'new-group', label: 'New group', hint: '/create-group', icon: Plus, run: () => router.push('/create-group') },
      { id: 'wrapped', label: 'My Wrapped', hint: '/wrapped', icon: Sparkles, run: () => router.push('/wrapped') },
      { id: 'theme', label: 'Cycle theme (light → dark → AMOLED)', icon: themeIcon(), run: cycleTheme },
    ];
    if (isGroupPage) {
      list.push(
        { id: 'add', label: 'Add expense', hint: 'n', icon: Plus, run: () => window.dispatchEvent(new CustomEvent('xs:add-expense')) },
        { id: 'copy', label: 'Copy invite link', hint: 'group page', icon: Link2, run: () => window.dispatchEvent(new CustomEvent('xs:copy-link')) },
        { id: 'search', label: 'Focus expense search', hint: '/', icon: Search, run: () => window.dispatchEvent(new CustomEvent('xs:focus-search')) },
        { id: 'tab-expenses', label: 'Tab: Expenses', hint: '1', icon: Receipt, run: () => window.dispatchEvent(new CustomEvent('xs:tab', { detail: 'expenses' })) },
        { id: 'tab-balances', label: 'Tab: Balances', hint: '2', icon: Wallet, run: () => window.dispatchEvent(new CustomEvent('xs:tab', { detail: 'balances' })) },
        { id: 'tab-charts', label: 'Tab: Charts', hint: '3', icon: ChartPie, run: () => window.dispatchEvent(new CustomEvent('xs:tab', { detail: 'analytics' })) },
        { id: 'tab-members', label: 'Tab: Members', hint: '4', icon: Users, run: () => window.dispatchEvent(new CustomEvent('xs:tab', { detail: 'members' })) },
        { id: 'tab-activity', label: 'Tab: Activity', hint: '5', icon: History, run: () => window.dispatchEvent(new CustomEvent('xs:tab', { detail: 'activity' })) },
        { id: 'tab-polls', label: 'Tab: Polls', hint: '6', icon: Vote, run: () => window.dispatchEvent(new CustomEvent('xs:tab', { detail: 'polls' })) },
      );
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pathname/isGroupPage drive the list
  }, [pathname, isGroupPage, router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  const runAction = useCallback((a: Action) => {
    setOpen(false);
    setQuery('');
    a.run();
  }, []);

  // global key handling
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCursor(0);
        setOpen((o) => !o);
        return;
      }
      if (open) {
        if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(c + 1, filtered.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
        else if (e.key === 'Enter' && filtered[cursor]) { e.preventDefault(); runAction(filtered[cursor]); }
        return;
      }
      if (helpOpen) {
        if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); setHelpOpen(false); }
        return;
      }
      if (typing) return;
      if (e.key === '?') { e.preventDefault(); setHelpOpen(true); return; }
      if (!isGroupPage) return;
      if (e.key === 'n') { e.preventDefault(); window.dispatchEvent(new CustomEvent('xs:add-expense')); }
      else if (e.key === '/') { e.preventDefault(); window.dispatchEvent(new CustomEvent('xs:focus-search')); }
      else if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const tabs = ['expenses', 'balances', 'analytics', 'members', 'polls', 'activity'];
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('xs:tab', { detail: tabs[Number(e.key) - 1] }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, helpOpen, filtered, cursor, runAction, isGroupPage]);

  useEffect(() => {
    if (open) queueMicrotask(() => inputRef.current?.focus());
  }, [open]);

  // Android hardware back closes the palette / shortcut help first
  useEffect(() => {
    if (!open && !helpOpen) return;
    return pushBackHandler(() => {
      if (open) setOpen(false);
      else setHelpOpen(false);
      return true;
    });
  }, [open, helpOpen]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 px-4 pt-[18dvh] backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-md overflow-hidden rounded-3xl shadow-ios-lg"
            role="dialog"
            aria-label="Command palette"
          >
            <div className="flex items-center gap-2.5 border-b border-foreground/[0.07] px-4 py-3.5">
              <Command className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
                placeholder="Type a command…"
                className="w-full bg-transparent text-[15px] font-medium outline-none placeholder:text-foreground/40"
              />
              <kbd className="shrink-0 rounded-md bg-foreground/[0.07] px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">esc</kbd>
            </div>
            <div className="max-h-[46dvh] overflow-y-auto p-1.5">
              {filtered.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">No commands match.</p>
              )}
              {filtered.map((a, i) => (
                <button
                  key={a.id}
                  onClick={() => runAction(a)}
                  onMouseEnter={() => setCursor(i)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[14px] font-semibold transition-colors',
                    i === cursor ? 'bg-primary/12 text-foreground' : 'text-foreground/70'
                  )}
                >
                  <a.icon className={cn('h-4 w-4 shrink-0', i === cursor ? 'text-primary' : 'text-muted-foreground')} />
                  <span className="min-w-0 flex-1 truncate">{a.label}</span>
                  {a.hint && <kbd className="shrink-0 rounded-md bg-foreground/[0.07] px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">{a.hint}</kbd>}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}

      {helpOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 px-4 pt-[18dvh] backdrop-blur-sm"
          onClick={() => setHelpOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-sm rounded-3xl p-5 shadow-ios-lg"
            role="dialog"
            aria-label="Keyboard shortcuts"
          >
            <div className="mb-3 flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-primary" />
              <h2 className="text-[15px] font-bold">Keyboard shortcuts</h2>
            </div>
            <ul className="space-y-2 text-[13px]">
              {[['⌘K / Ctrl+K', 'Command palette'], ['?', 'This help'], ['n', 'Add expense (group page)'], ['/', 'Focus expense search (group page)'], ['1–6', 'Switch tabs (group page)'], ['Esc', 'Close dialogs']].map(([k, label]) => (
                <li key={k} className="flex items-center justify-between gap-3">
                  <span className="text-foreground/70">{label}</span>
                  <kbd className="shrink-0 rounded-md bg-foreground/[0.07] px-2 py-0.5 text-[11px] font-bold tabular-nums">{k}</kbd>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
