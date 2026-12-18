import { useState } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import * as api from '../lib/api';
import { timeAgo } from '../lib/dates';

export const TOPICS: { id: string; label: string; icon: IconName }[] = [
  { id: 'general', label: 'General discussion', icon: 'chat' },
  { id: 'diet-nutrition', label: 'Diet & nutrition', icon: 'plate' },
  { id: 'fertility-ttc', label: 'Fertility & TTC', icon: 'heart' },
  { id: 'mind-wellbeing', label: 'Mind & well-being', icon: 'moon' },
  { id: 'skin-hair', label: 'Skin & hair', icon: 'sparkles' },
  { id: 'movement', label: 'Movement', icon: 'activity' },
  { id: 'small-wins', label: 'Small wins', icon: 'flower' },
];

export const topicOf = (id: string) => TOPICS.find(topic => topic.id === id) ?? TOPICS[0];

const tones = ['bg-[#e9d8f2] text-[#5b2e6e]', 'bg-[#f8d9e2] text-[#8a3450]', 'bg-[#fde3d3] text-[#8f4a22]', 'bg-[#dbe8f7] text-[#2c5687]', 'bg-[#dcecd5] text-[#3c6a30]', 'bg-[#f3e7c9] text-[#7a5b12]'];
const stripes = ['from-[#b48ad0] to-[#e7a2bc]', 'from-[#e7a2bc] to-[#f4b994]', 'from-[#8fb0df] to-[#b48ad0]', 'from-[#9cc98c] to-[#8fb0df]'];

function hash(text: string): number {
  let value = 0;
  for (const character of text) value = (value * 31 + character.charCodeAt(0)) >>> 0;
  return value;
}

export function Avatar({ nickname, size = 'h-10 w-10 text-[15px]' }: { nickname: string; size?: string }) {
  const initials = nickname.split(' ').slice(0, 2).map(part => part[0]).join('');
  return <span className={`grid shrink-0 place-items-center rounded-full font-bold ${size} ${tones[hash(nickname) % tones.length]}`} aria-hidden="true">{initials}</span>;
}

export function Stripe({ seed }: { seed: number }) {
  return <span className={`block h-1 bg-gradient-to-r ${stripes[seed % stripes.length]}`} aria-hidden="true" />;
}

export function Meta({ nickname, createdAt, topic }: { nickname: string; createdAt: string; topic?: string }) {
  const found = topic ? topicOf(topic) : null;
  return (
    <div className="min-w-0">
      <p className="truncate text-[15px] font-bold text-ink">{nickname}</p>
      <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <span>{timeAgo(createdAt)}</span>
        {found && <><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1"><Icon name={found.icon} size={13} /> {found.label}</span></>}
      </p>
    </div>
  );
}

export function HeartButton({ post, signedIn, onChange, onNeedSignIn }: { post: api.Post; signedIn: boolean; onChange: (hearts: number, hearted: boolean) => void; onNeedSignIn: () => void }) {
  const [busy, setBusy] = useState(false);
  async function toggle() {
    if (!signedIn) return onNeedSignIn();
    if (busy) return;
    setBusy(true);
    try {
      const result = await api.heart(post.id, !post.hearted);
      onChange(result.hearts, result.hearted);
    } catch {
      /* the count simply stays as it was */
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" onClick={toggle} aria-pressed={post.hearted} aria-label={`${post.hearted ? 'Remove your heart' : 'Send a heart'}, ${post.hearts} ${post.hearts === 1 ? 'heart' : 'hearts'}`}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-semibold ring-1 transition ${post.hearted ? 'bg-rose-soft text-rose ring-rose/30' : 'text-muted ring-line hover:bg-rose-soft/60 hover:text-rose'}`}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill={post.hearted ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 5.7a4.9 4.9 0 0 0-6.9 0L12 7.6l-1.9-1.9a4.9 4.9 0 1 0-6.9 6.9l1.9 1.9L12 21.4l8.8-8.8a4.9 4.9 0 0 0 0-6.9Z" /></svg>
      {post.hearts}
    </button>
  );
}

export function PostCard({ post, signedIn, onUpdate, onNeedSignIn }: { post: api.Post; signedIn: boolean; onUpdate: (post: api.Post) => void; onNeedSignIn: () => void }) {
  return (
    <article className="overflow-hidden rounded-[22px] bg-paper shadow-sm ring-1 ring-line transition hover:shadow-md hover:shadow-plum/5" aria-labelledby={`post-${post.id}-title`}>
      <Stripe seed={post.id} />
      <div className="p-5 sm:p-6">
        <div className="flex items-center gap-3"><Avatar nickname={post.nickname} /><Meta nickname={post.nickname} createdAt={post.created_at} topic={post.topic} />
          {post.mine && <span className="ml-auto shrink-0 rounded-full bg-lavender px-2.5 py-1 text-[12px] font-semibold text-plum">You</span>}</div>
        <h2 id={`post-${post.id}-title`} className="mt-4 text-[19px] font-bold leading-snug text-ink">
          <Link to={`/dashboard/bloom-circle/${post.id}`} className="hover:text-plum">{post.title}</Link>
        </h2>
        <p className="clamp-2 mt-1.5 text-[15px] leading-relaxed text-ink/75">{post.body}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <HeartButton post={post} signedIn={signedIn} onNeedSignIn={onNeedSignIn} onChange={(hearts, hearted) => onUpdate({ ...post, hearts, hearted })} />
          <Link to={`/dashboard/bloom-circle/${post.id}`} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-semibold text-plum ring-1 ring-line hover:bg-lavender">
            <Icon name="reply" size={15} /> {post.replies ? `${post.replies} ${post.replies === 1 ? 'reply' : 'replies'}` : 'Reply first'}
          </Link>
          <Link to={`/dashboard/bloom-circle/${post.id}`} className="ml-auto inline-flex min-h-[44px] items-center gap-1 text-[14px] font-semibold text-muted hover:text-plum" aria-label={`Open ${post.title}`}>Open <Icon name="chevron-right" size={15} /></Link>
        </div>
      </div>
    </article>
  );
}

const reasons = [['unkind', 'Unkind or hurtful'], ['unsafe', 'Unsafe advice'], ['spam', 'Spam'], ['other', 'Something else']] as const;

export function ReportButton({ target, signedIn, onNeedSignIn, label = 'Report' }: { target: { post_id: number } | { reply_id: number }; signedIn: boolean; onNeedSignIn: () => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>('unkind');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');
  const id = 'post_id' in target ? `p${target.post_id}` : `r${target.reply_id}`;
  if (state === 'done') return <p className="text-[13px] font-semibold text-muted" role="status">Thank you. Posts reported by several people are hidden.</p>;
  async function send() {
    setState('busy');
    setError('');
    try {
      await api.report(target, reason);
      setState('done');
    } catch (problem) {
      setError((problem as Error).message);
      setState('idle');
    }
  }
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={`report-${id}`} onClick={() => (signedIn ? setOpen(value => !value) : onNeedSignIn())}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-rose"><Icon name="flag" size={14} /> {label}</button>
      {open && (
        <fieldset id={`report-${id}`} className="mt-3 rounded-2xl bg-canvas p-4 ring-1 ring-line">
          <legend className="sr-only">Why are you reporting this?</legend>
          <p className="text-[14px] font-semibold text-ink">Why are you reporting this?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {reasons.map(([value, text]) => (
              <label key={value} className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 ${reason === value ? 'bg-plum text-paper ring-plum' : 'bg-paper text-ink ring-line'}`}>
                <input type="radio" className="sr-only" name={`reason-${id}`} value={value} checked={reason === value} onChange={() => setReason(value)} />{text}
              </label>
            ))}
          </div>
          {error && <p className="mt-2 text-[13px] font-semibold text-[#8c2949]" role="alert">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={send} disabled={state === 'busy'} className="min-h-[44px] rounded-full bg-plum px-4 py-2 text-[13px] font-semibold text-paper">Send report</button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] rounded-full px-4 py-2 text-[13px] font-semibold text-muted">Cancel</button>
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function HelpNotice({ message, tone = 'urgent' }: { message: string; tone?: 'urgent' | 'care' }) {
  return (
    <div role="alert" className={`flex gap-3 rounded-2xl p-5 ring-1 ${tone === 'urgent' ? 'bg-[#fbe9ee] ring-[#efc2cf]' : 'bg-peach-soft ring-peach/50'}`}>
      <span className={`mt-0.5 shrink-0 ${tone === 'urgent' ? 'text-[#8c2949]' : 'text-[#9a4e2a]'}`}><Icon name="alert" size={20} /></span>
      <div className="text-[15px] leading-relaxed text-ink">
        <p className="font-bold">{tone === 'urgent' ? 'You deserve support right now' : 'A note for you'}</p>
        <p className="mt-1">{message}</p>
      </div>
    </div>
  );
}

export function signInLink(next: string) {
  return `/dashboard?next=${encodeURIComponent(next)}`;
}
