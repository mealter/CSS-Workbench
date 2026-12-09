// Read-only view of the elements account.js manages. React observes them with one MutationObserver and never writes
// to them, so the engine stays the single writer of #app, #auth, #sync, #pending, #who, #resolve and #recovered.
import { useSyncExternalStore } from 'react';
import type { SyncStatus } from '../state/stores';

export interface AccountView { signedIn: boolean; user: string; name: string; status: SyncStatus; text: string; pending: boolean; percent: string }

const SAVED = 'Barcha o‘zgarishlar saqlandi';
function statusOf(text: string, conflict: boolean, pending: boolean): SyncStatus {
  if (conflict || text === 'Nusxani tanlang.') return 'conflict';
  if (text.startsWith('Saqlanmoqda')) return 'saving';
  if (text === 'Internet aloqasi mavjud emas') return 'offline';
  if (text === SAVED) return pending ? 'unsaved' : 'saved';
  if (text === 'Sinxronlash kutilmoqda') return 'unsaved';
  return text ? 'error' : 'saved';   // failed save, storage full, rejected state, draft open elsewhere
}

const $ = (id: string) => document.getElementById(id);
let view: AccountView = { signedIn: false, user: '', name: '', status: 'saved', text: '', pending: false, percent: '' };
function read(): AccountView {
  const text = $('sync')?.textContent ?? '', pending = !$('pending')?.hidden, conflict = !$('resolve')?.hidden;
  const next: AccountView = {
    signedIn: !$('app')?.hidden, user: $('who')?.dataset.studentId ?? '', name: $('who')?.textContent ?? '',
    status: statusOf(text, conflict, pending), text, pending, percent: $('percent')?.textContent ?? '',
  };
  return (Object.keys(next) as Array<keyof AccountView>).every(k => next[k] === view[k]) ? view : (view = next);
}

const listeners = new Set<() => void>();
let observer: MutationObserver | null = null;
function subscribe(f: () => void) {
  listeners.add(f);
  if (!observer) {
    observer = new MutationObserver(() => { const before = view; if (read() !== before) listeners.forEach(l => l()); });
    for (const id of ['app', 'who', 'sync', 'pending', 'resolve', 'percent']) {
      const node = $(id);
      if (node) observer.observe(node, { attributes: true, attributeFilter: ['hidden', 'data-student-id'], childList: true, characterData: true, subtree: true });
    }
    read();
  }
  return () => { listeners.delete(f); };
}

export const useAccountView = () => useSyncExternalStore(subscribe, read);
