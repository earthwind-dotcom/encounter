'use client';

import { useState } from 'react';
import { AlertTriangle, Check, CloudOff, Copy, HardDrive, Loader2, LogIn, RotateCcw, UserX } from 'lucide-react';
import { fill, type AutosaveLabels } from '@/lib/autosave-copy';
import { MAX_ENTRY } from '@/lib/autosave';
import type { AutosaveStatus } from './use-autosave';
import { lhref } from '@/lib/lang-url';
import { useBarePath } from '@/components/lang-context';

/** A hover word for the problem icons. */
const SHORT: Partial<Record<AutosaveStatus, 'errorShort' | 'offlineShort' | 'signedOutShort' | 'tooLongShort'>> = {
  error: 'errorShort',
  offline: 'offlineShort',
  signed_out: 'signedOutShort',
  too_long: 'tooLongShort',
};

/** The counter appears once an answer passes this share of the limit. */
const COUNT_FROM = 0.9;

/**
 * The quiet word beside a field's label. Visual only: screen readers hear the shared live region
 * (src/lib/announce.ts) instead, once per visit to the box, not at every pause in typing.
 */
export function AutosaveChip({ status, labels }: { status: AutosaveStatus; labels: AutosaveLabels }) {
  const tone = status === 'offline' ? 'text-[var(--gold)]' : 'text-[var(--danger)]';
  return (
    <span className="autosave-chip sans inline-flex shrink-0 items-center gap-1.5 text-micro text-[var(--ink-soft)]" aria-hidden="true" data-status={status} title={SHORT[status] ? labels[SHORT[status]] : undefined}>
      {status === 'saving' && <><Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> {labels.saving}</>}
      {status === 'saved' && <><Check size={12} className="text-[var(--ok)]" /> {labels.saved}</>}
      {/* Problems show only their icon here: the sentence under the field says what to do, and a
          long word here would squeeze the question beside it on a phone. */}
      {status === 'error' && <CloudOff size={13} className={tone} />}
      {status === 'offline' && <HardDrive size={13} className={tone} />}
      {status === 'signed_out' && <UserX size={13} className={tone} />}
      {status === 'too_long' && <AlertTriangle size={13} className={tone} />}
    </span>
  );
}

/**
 * The sentence under a field when something needs the person: offline, not saved, signed out or
 * too long, with the one thing to do about it. Also the character count near the limit and the
 * "restored from this device" line. Renders nothing in the ordinary case.
 */
export function AutosaveNotice({
  status,
  labels,
  restored,
  length,
  over,
  text,
  onRetry,
}: {
  status: AutosaveStatus;
  labels: AutosaveLabels;
  restored: boolean;
  length: number;
  over: number;
  text: string;
  onRetry: () => void;
}) {
  const path = useBarePath();
  const [copied, setCopied] = useState(false);
  const lang = labels.lang;
  const counting = length >= MAX_ENTRY * COUNT_FROM;

  let message: string | null = null;
  let kind: 'warn' | 'danger' | 'quiet' = 'quiet';
  let Icon = HardDrive;
  if (status === 'too_long') {
    message = fill(labels.tooLong, lang, { n: over, max: MAX_ENTRY });
    kind = 'danger';
    Icon = AlertTriangle;
  } else if (status === 'signed_out') {
    message = labels.signedOut;
    kind = 'danger';
    Icon = UserX;
  } else if (status === 'offline') {
    message = labels.offline;
    kind = 'warn';
  } else if (status === 'error') {
    message = labels.error;
    kind = 'danger';
    Icon = CloudOff;
  } else if (restored) {
    message = labels.restored;
  }
  if (!message && !counting) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  return (
    <div className="autosave-notice sans mt-2 text-small" data-kind={kind}>
      {message && (
        <div className="autosave-notice-row">
          <Icon size={15} className="autosave-notice-icon" aria-hidden="true" />
          <p className="m-0 min-w-0 flex-1">{message}</p>
          {(status === 'error' || status === 'offline') && (
            <button type="button" onClick={onRetry} className="btn btn-ghost btn-sm min-h-11">
              <RotateCcw size={14} aria-hidden="true" /> {labels.retry}
            </button>
          )}
          {status === 'signed_out' && (
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void copy()} className="btn btn-ghost btn-sm min-h-11">
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? labels.copied : labels.copy}
              </button>
              <a href={lhref(lang, `/signin?next=${encodeURIComponent(path ?? '/')}`)} target="_blank" rel="noopener" className="btn btn-sm min-h-11">
                <LogIn size={14} aria-hidden="true" /> {labels.signIn}
              </a>
            </span>
          )}
        </div>
      )}
      {counting && (
        <p className={`autosave-count m-0 ${over > 0 ? 'text-[var(--danger)]' : 'text-[var(--faint)]'}`} aria-hidden={status === 'too_long' || undefined}>
          {fill(labels.count, lang, { n: length, max: MAX_ENTRY })}
        </p>
      )}
    </div>
  );
}
