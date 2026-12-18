'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Check, Edit3, Eye, LoaderCircle, Pencil } from 'lucide-react';
import { getAuthHeaders, getStoredUser } from '@/lib/clientAuth';

type EditableItem = { key: string; label: string; value: string; persistent: boolean };
const getPageKey = (pathname: string) => pathname.replace(/^\/(fa|en)(?=\/|$)/, '') || '/';

export function useInlineContent(pageKey: string, items: Record<string, string>, enabled: boolean) {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const itemSignature = JSON.stringify(items);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch('/api/settings', { cache: 'no-store' })
      .then((response) => response.json())
      .then((result) => {
        if (!alive) return;
        const settings = (result?.data?.settings || {}) as Record<string, unknown>;
        const saved = ((settings.inline_content_overrides || {}) as Record<string, Record<string, string>>)[pageKey] || {};
        let local: Record<string, string> = {};
        try { local = JSON.parse(localStorage.getItem(`inline-content:${pageKey}`) || '{}'); } catch { local = {}; }
        setOverrides({ ...JSON.parse(itemSignature), ...local, ...saved });
      }).catch(() => undefined);
    return () => { alive = false; };
  }, [enabled, itemSignature, pageKey]);

  return overrides;
}

export function useEditablePageContent(pageKey: string, locale: 'fa' | 'en', defaults: Record<string, string>) {
  const [values, setValues] = useState(defaults);
  const signature = JSON.stringify(defaults);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => fetch('/api/settings', { cache: 'no-store' })
      .then((response) => response.json())
      .then((result) => {
        if (!alive) return;
        const settings = (result?.data?.settings || {}) as Record<string, unknown>;
        const overrides = (settings.inline_content_overrides || {}) as Record<string, Record<string, string>>;
        const saved = overrides[pageKey] || {};
        const base = JSON.parse(signature) as Record<string, string>;
        setValues(Object.fromEntries(Object.entries(base).map(([key, fallback]) => [key, saved[`${locale}.${key}`] ?? fallback])));
      }).catch(() => undefined), 350);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [pageKey, locale, signature]);

  useEffect(() => {
    const handleSaved = (event: Event) => {
      const detail = (event as CustomEvent<{ pageKey: string; locale: string; key: string; value: string }>).detail;
      if (detail.pageKey !== pageKey || detail.locale !== locale || !detail.key.startsWith(`${locale}.`)) return;
      const key = detail.key.slice(locale.length + 1);
      setValues((current) => ({ ...current, [key]: detail.value }));
    };
    window.addEventListener('inline-content-saved', handleSaved);
    return () => window.removeEventListener('inline-content-saved', handleSaved);
  }, [pageKey, locale]);

  return values;
}

export function InlineContentEditor({ locale }: { locale: 'fa' | 'en' }) {
  const pathname = usePathname();
  const pageKey = getPageKey(pathname || '/');
  const [isAdmin, setIsAdmin] = useState(false);
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<EditableItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const labels = useMemo(() => locale === 'fa' ? {
    toggle: active ? 'پایان ویرایش' : 'ویرایش صفحه',
    title: 'ویرایش مستقیم صفحه',
    hint: 'روی متن‌های مشخص‌شده کلیک کنید و پس از پایان، ذخیره را بزنید.',
    save: 'ذخیره تغییرات', cancel: 'لغو', saved: 'تغییرات ذخیره شد.',
    failed: 'ذخیره انجام نشد. دوباره تلاش کنید.', loading: 'در حال ذخیره…',
    restore: 'بازگردانی مقدار اصلی',
  } : {
    toggle: active ? 'Finish editing' : 'Edit this page',
    title: 'Edit page content',
    hint: 'Click highlighted text, then save your changes.',
    save: 'Save changes', cancel: 'Cancel', saved: 'Changes saved.',
    failed: 'Could not save. Please try again.', loading: 'Saving…',
    restore: 'Restore original',
  }, [active, locale]);

  useEffect(() => {
    const check = () => {
      setIsAdmin(Boolean(getStoredUser()?.isAdmin && getAuthHeaders().Authorization));
    };
    check();
    window.addEventListener('auth-changed', check);
    return () => window.removeEventListener('auth-changed', check);
  }, []);

  useEffect(() => {
    const handleRegister = (event: Event) => {
      const detail = (event as CustomEvent<{ pageKey: string; locale: string; key: string; label: string; value: string }>).detail;
      if (detail.pageKey !== pageKey || detail.locale !== locale) return;
      const key = `${locale}.${detail.key}`;
      const saved = ((window as Window & { __inlineSaved?: Record<string, string> }).__inlineSaved || {})[`${pageKey}:${key}`];
      const value = saved ?? detail.value;
      setItems((current) => current.some((item) => item.key === key) ? current.map((item) => item.key === key ? { ...item, value, label: detail.label } : item) : [...current, { key, label: detail.label, value, persistent: true }]);
      setDrafts((current) => ({ ...current, [key]: value }));
    };
    window.addEventListener('inline-content-register', handleRegister);
    return () => window.removeEventListener('inline-content-register', handleRegister);
  }, [pageKey, locale]);

  useEffect(() => {
    if (pageKey.startsWith('/admin')) return;
    let alive = true;
    let unregister: (() => void) | undefined;
    const timer = window.setTimeout(() => fetch('/api/settings', { cache: 'no-store' })
      .then((response) => response.json())
      .then((result) => {
        if (!alive) return;
        const settings = (result?.data?.settings || {}) as Record<string, unknown>;
        const stored = (settings.inline_content_overrides || {}) as Record<string, Record<string, string>>;
        const saved = stored[pageKey] || {};
        const locale = pathname?.match(/^\/(fa|en)(?:\/|$)/)?.[1] || 'fa';
        let local: Record<string, string> = {};
        try { local = JSON.parse(localStorage.getItem(`inline-content:${pageKey}`) || '{}'); } catch { local = {}; }
        // Register visible, static text across every public page. Dynamic values,
        // form controls, links and button labels remain owned by their components.
        const roots = [document.body];
        for (const [rootIndex, root] of roots.entries()) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          const leaves: HTMLElement[] = [];
          while (walker.nextNode()) {
            const textNode = walker.currentNode as Text;
            const text = textNode.textContent?.trim();
            const parent = textNode.parentElement;
            if (!text || !parent || parent.closest('a,button,input,textarea,select,option,script,style,noscript,svg,[aria-live],[data-inline-ignore]')) continue;
            if (parent.dataset.inlineEdit) continue;
            leaves.push(parent);
          }
          const occurrences = new Map<string, number>();
          leaves.forEach((node) => {
            if (!node.dataset.inlineEdit) {
              const fullText = (node.textContent || '').trim().replace(/\s+/g, ' ');
              let hash = 2166136261;
              for (let i = 0; i < fullText.length; i += 1) hash = Math.imul(hash ^ fullText.charCodeAt(i), 16777619);
              const baseKey = `text-${rootIndex}-${(hash >>> 0).toString(36)}`;
              const occurrence = occurrences.get(baseKey) || 0;
              occurrences.set(baseKey, occurrence + 1);
              const stableText = fullText.slice(0, 48);
              node.dataset.inlineEdit = `${baseKey}-${occurrence}`;
              node.dataset.inlineLabel = stableText;
              node.dataset.inlineOriginal = node.textContent || '';
              node.dataset.inlinePersistent = 'true';
            }
          });
        }
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-inline-edit]'));
        const next = nodes.map((node, index) => {
          const key = node.dataset.inlineEdit || `item-${index}`;
          const original = node.dataset.inlineOriginal ?? node.textContent ?? '';
          const value = saved[`${locale}.${key}`] ?? saved[key] ?? local[key] ?? original;
          const label = node.dataset.inlineLabel || value.slice(0, 38) || `${labels.title} ${index + 1}`;
          if (node.dataset.inlineDynamic === 'true') return { key: `${locale}.${key}`, label, value, persistent: true };
          node.textContent = value;
          return { key, label, value, persistent: node.dataset.inlinePersistent === 'true' };
        });
        setItems(next);
        setDrafts(Object.fromEntries(next.map((item) => [item.key, item.value])));
        unregister = () => {
          for (const node of Array.from(document.querySelectorAll<HTMLElement>('[data-inline-edit]'))) {
            if (node.dataset.inlineDynamic !== 'true') continue;
            const rawKey = node.dataset.inlineEdit || '';
            const key = `${locale}.${rawKey}`;
            const value = saved[`${locale}.${rawKey}`] ?? saved[rawKey] ?? local[rawKey] ?? node.dataset.inlineOriginal ?? node.textContent ?? '';
            node.textContent = value;
            const label = node.dataset.inlineLabel || value.slice(0, 38) || labels.title;
            setItems((current) => current.some((item) => item.key === key) ? current : [...current, { key, label, value, persistent: true }]);
            setDrafts((current) => current[key] === undefined ? { ...current, [key]: value } : current);
          }
        };
        window.dispatchEvent(new Event('inline-content-ready'));
      }).catch(() => undefined), 350);
    return () => { alive = false; window.clearTimeout(timer); unregister?.(); };
  }, [pageKey, labels.title, pathname]);

  useEffect(() => {
    if (!isAdmin) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-inline-edit]'));
    const originals = nodes.map((node) => [node, node.dataset.inlineOriginal] as const);
    for (const node of nodes) node.dataset.inlineEditing = String(active);
    const handleClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-inline-edit]');
      if (!target || target.closest('a,button,input,textarea,select,option')) return;
      event.stopPropagation();
      const index = nodes.indexOf(target);
      const rawKey = target.dataset.inlineEdit || `item-${index}`;
      const key = `${locale}.${rawKey}`;
      const value = window.prompt(target.dataset.inlineLabel || labels.title, drafts[key] ?? target.textContent ?? '');
      if (value === null) return;
      const next = value.trim();
      setItems((current) => current.some((item) => item.key === key) ? current : [...current, { key, label: target.dataset.inlineLabel || labels.title, value: target.dataset.inlineOriginal ?? target.textContent ?? '', persistent: true }]);
      setDrafts((current) => ({ ...current, [key]: next }));
    };
    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      for (const [node, original] of originals) {
        node.dataset.inlineEditing = 'false';
        if (original === undefined) delete node.dataset.inlineOriginal;
        else node.dataset.inlineOriginal = original;
      }
    };
  }, [isAdmin, active, labels.title]);

  if (!isAdmin || pageKey.startsWith('/admin')) return null;

  const cancel = () => {
    for (const node of Array.from(document.querySelectorAll<HTMLElement>('[data-inline-edit]'))) {
      const key = node.dataset.inlineDynamic === 'true' ? `${locale}.${node.dataset.inlineEdit || ''}` : (node.dataset.inlineEdit || '');
      const item = items.find((entry) => entry.key === key);
      if (item) node.textContent = item.value;
    }
    setDrafts(Object.fromEntries(items.map((item) => [item.key, item.value])));
    setActive(false);
    setMessage('');
  };

  const save = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/content', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          pageKey,
          values: Object.fromEntries(items.filter((item) => item.persistent).map((item) => [item.key.startsWith(`${locale}.`) ? item.key : `${locale}.${item.key}`, drafts[item.key] ?? item.value])),
        }),
      });
      if (!response.ok) throw new Error('save failed');
      for (const node of Array.from(document.querySelectorAll<HTMLElement>('[data-inline-edit]'))) {
        const rawKey = node.dataset.inlineEdit || '';
        const key = node.dataset.inlineDynamic === 'true' ? `${locale}.${rawKey}` : rawKey;
        const value = drafts[key];
        if (value !== undefined) {
          node.textContent = value;
          node.dataset.inlineOriginal = value;
          if (node.dataset.inlineDynamic === 'true') {
            const registeredKey = key;
            const overrides = (window as Window & { __inlineSaved?: Record<string, string> }).__inlineSaved || {};
            overrides[`${pageKey}:${registeredKey}`] = value;
            (window as Window & { __inlineSaved?: Record<string, string> }).__inlineSaved = overrides;
            window.dispatchEvent(new CustomEvent('inline-content-saved', { detail: { pageKey, locale, key: registeredKey, value } }));
          }
        }
      }
      setItems((current) => current.map((item) => ({ ...item, value: drafts[item.key] ?? item.value })));
      setMessage(labels.saved);
      setActive(false);
    } catch {
      setMessage(labels.failed);
    } finally { setLoading(false); }
  };

  return <>
    <style>{`[data-inline-edit][data-inline-editing="true"]{outline:2px dashed #a855f7!important;outline-offset:5px;border-radius:5px;cursor:pointer!important}[data-inline-edit][data-inline-editing="true"]:hover{outline-color:#f0abfc!important;background:rgba(168,85,247,.13)!important}`}</style>
    <div className="fixed bottom-5 left-5 z-[100] flex items-center gap-2" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      {active && <div className="flex items-center gap-2 rounded-2xl border border-violet-200 bg-white p-2 text-slate-900 shadow-2xl">
        <button type="button" disabled={loading} onClick={save} className="flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{loading ? labels.loading : labels.save}
        </button>
        <button type="button" onClick={cancel} className="rounded-xl px-3 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100">{labels.cancel}</button>
      </div>}
      <button type="button" onClick={() => { setActive((value) => !value); setMessage(''); }} className="flex items-center gap-2 rounded-full border border-violet-300 bg-violet-700 px-5 py-3 text-sm font-black text-white shadow-xl shadow-violet-950/30 transition hover:bg-violet-600">
        {active ? <Eye className="h-4 w-4" /> : <Edit3 className="h-4 w-4" />}{labels.toggle}
      </button>
    </div>
    {(active || message) && <div className="fixed bottom-[5.2rem] left-5 z-[99] max-w-sm rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xl" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      {message || <><Pencil className="ml-1 inline h-4 w-4 text-violet-700" />{labels.hint}</>}
    </div>}
  </>;
}
