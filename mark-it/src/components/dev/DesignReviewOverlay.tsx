import React, { useEffect, useState } from 'react';

interface ReviewNote {
  id: string;
  route: string;
  selector: string;
  label: string;
  comment: string;
  xPct: number;
  yPx: number;
}

const STORAGE_KEY = 'markit_design_review_notes_v1';

function buildSelector(el: HTMLElement): string {
  if (el.id) return `#${el.id}`;
  const parts: string[] = [];
  let cur: HTMLElement | null = el;
  for (let i = 0; i < 3 && cur && cur.tagName !== 'BODY'; i++) {
    let seg = cur.tagName.toLowerCase();
    if (cur.id) {
      parts.unshift(`#${cur.id}`);
      break;
    }
    const cls = typeof cur.className === 'string'
      ? cur.className
          .split(/\s+/)
          .filter((c) => c && !c.includes('[') && !c.includes(':'))
          .slice(0, 2)
      : [];
    if (cls.length) seg += `.${cls.join('.')}`;
    parts.unshift(seg);
    cur = cur.parentElement;
  }
  return parts.join(' > ');
}

function summarizeElement(el: HTMLElement): string {
  const txt = (el.innerText || el.getAttribute('aria-label') || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  const tag = el.tagName.toLowerCase();
  return txt ? `${tag}: "${txt}"` : tag;
}

export const DesignReviewOverlay: React.FC = () => {
  const [active, setActive] = useState(false);
  const [hoverRect, setHoverRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    label: string;
  } | null>(null);
  const [draft, setDraft] = useState<{
    selector: string;
    label: string;
    xPct: number;
    yPx: number;
    top: number;
    left: number;
  } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [notes, setNotes] = useState<ReviewNote[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage errors
    }
  }, [notes]);

  useEffect(() => {
    if (!active) {
      setHoverRect(null);
      return;
    }

    const isOverlayEl = (target: EventTarget | null): boolean =>
      target instanceof HTMLElement &&
      Boolean(target.closest('[data-design-review-ui]'));

    const onMouseMove = (e: MouseEvent) => {
      if (draft || isOverlayEl(e.target)) {
        setHoverRect(null);
        return;
      }
      const el = e.target as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setHoverRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        label: summarizeElement(el),
      });
    };

    const onClick = (e: MouseEvent) => {
      if (isOverlayEl(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.target as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setDraft({
        selector: buildSelector(el),
        label: summarizeElement(el),
        xPct: Math.round(((r.left + r.width / 2) / window.innerWidth) * 100),
        yPx: Math.round(r.top + window.scrollY),
        top: Math.min(Math.max(r.bottom + 8, 16), window.innerHeight - 200),
        left: Math.min(Math.max(r.left, 16), window.innerWidth - 340),
      });
      setDraftText('');
    };

    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('mousemove', onMouseMove, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [active, draft]);

  const route =
    typeof window !== 'undefined' ? window.location.pathname : '/facility';
  const routeNotes = notes.filter((n) => n.route === route);

  const saveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !draftText.trim()) return;
    setNotes((prev) => [
      ...prev,
      {
        id: `n-${Date.now()}`,
        route,
        selector: draft.selector,
        label: draft.label,
        comment: draftText.trim(),
        xPct: draft.xPct,
        yPx: draft.yPx,
      },
    ]);
    setDraft(null);
    setDraftText('');
  };

  const copyAllNotes = async () => {
    const md = [
      '## UI Review Notes',
      ...notes.map(
        (n, idx) =>
          `${idx + 1}. **[${n.route}]** (${n.label} | \`${n.selector}\`):\n   > ${n.comment}`,
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your UI review notes:', md);
    }
  };

  return (
    <>
      {hoverRect && (
        <div
          data-design-review-ui="true"
          className="fixed pointer-events-none z-[9990] border-2 border-brand-primary bg-brand-primary/10 rounded-md transition-all duration-75"
          style={{
            top: hoverRect.top,
            left: hoverRect.left,
            width: hoverRect.width,
            height: hoverRect.height,
          }}
        >
          <div className="absolute -top-6 left-0 px-2 py-0.5 rounded bg-brand-primary text-white text-[10px] font-mono font-bold whitespace-nowrap shadow">
            {hoverRect.label}
          </div>
        </div>
      )}

      {/* Numbered pins on current route */}
      {routeNotes.map((n, idx) => (
        <button
          key={n.id}
          type="button"
          data-design-review-ui="true"
          onClick={() => setDrawerOpen(true)}
          title={`${n.label}: ${n.comment}`}
          className="absolute z-[9985] w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-primary text-white text-[11px] font-black shadow-lg border-2 border-white flex items-center justify-center cursor-pointer"
          style={{ top: n.yPx, left: `${n.xPct}%` }}
        >
          {idx + 1}
        </button>
      ))}

      {/* Comment Composer Popover */}
      {draft && (
        <form
          data-design-review-ui="true"
          onSubmit={saveDraft}
          className="fixed z-[9998] w-80 bg-surface border-2 border-brand-primary rounded-2xl p-3.5 shadow-2xl space-y-2.5"
          style={{ top: draft.top, left: draft.left }}
        >
          <div className="text-[11px] font-mono font-bold text-brand-primary truncate">
            {draft.label}
          </div>
          <textarea
            autoFocus
            rows={3}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Describe what you want changed on this element..."
            className="w-full p-2.5 rounded-xl bg-surface-subtle border border-border text-xs text-primary"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="px-2.5 py-1 rounded-lg border border-border text-xs font-semibold text-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-action-primary text-on-action-primary text-xs font-semibold cursor-pointer"
            >
              Save Pin
            </button>
          </div>
        </form>
      )}

      {/* Notes Drawer */}
      {drawerOpen && (
        <div
          data-design-review-ui="true"
          className="fixed bottom-16 right-4 z-[9997] w-80 max-h-80 overflow-y-auto bg-surface border border-border rounded-2xl p-3.5 shadow-2xl space-y-2"
        >
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-bold text-primary">
              Saved UI Notes ({notes.length})
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="text-xs text-secondary hover:text-primary cursor-pointer"
            >
              Close
            </button>
          </div>
          {notes.length === 0 ? (
            <p className="text-xs text-secondary">
              Turn on Comment Mode and click any element to add a note.
            </p>
          ) : (
            notes.map((n, i) => (
              <div
                key={n.id}
                className="p-2 rounded-xl bg-surface-subtle border border-border text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-brand-primary truncate">
                    #{i + 1} [{n.route}] {n.label}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNotes((prev) => prev.filter((x) => x.id !== n.id))
                    }
                    className="text-[10px] text-danger cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="text-primary">{n.comment}</div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Floating Toolbar */}
      <div
        data-design-review-ui="true"
        className="fixed bottom-4 right-4 z-[9999] flex items-center gap-1.5 bg-surface border border-border rounded-full p-1.5 shadow-xl"
      >
        <button
          type="button"
          onClick={() => {
            setDraft(null);
            setActive((v) => !v);
          }}
          className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
            active
              ? 'bg-action-primary text-on-action-primary'
              : 'bg-surface-subtle text-primary hover:bg-surface-brand'
          }`}
        >
          {active ? '🎯 Click Any Element (ON)' : '💬 UI Review'}
        </button>

        {notes.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-full bg-surface-subtle text-xs font-semibold text-primary cursor-pointer"
            >
              {notes.length} pins
            </button>
            <button
              type="button"
              onClick={copyAllNotes}
              className="px-3 py-1.5 rounded-full bg-success text-white text-xs font-bold cursor-pointer"
            >
              {copied ? '✓ Copied!' : '📋 Copy Notes'}
            </button>
            <button
              type="button"
              onClick={() => setNotes([])}
              title="Clear all review notes"
              className="px-2 py-1.5 rounded-full text-xs text-danger hover:bg-danger-background cursor-pointer"
            >
              Clear
            </button>
          </>
        )}
      </div>
    </>
  );
};
