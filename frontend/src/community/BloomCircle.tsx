// Bloom Circle: an anonymous, kind space to ask, share and cheer each other on.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../components/Icon';
import * as api from '../lib/api';
import { useSession } from '../lib/session';
import { PageHeader } from '../workspace/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../workspace/ui/States';
import { Avatar, HelpNotice, PostCard, TOPICS, signInLink } from './shared';

function Composer({ open, setOpen, nickname, onPosted }: { open: boolean; setOpen: (open: boolean) => void; nickname: string; onPosted: (post: api.Post, care?: string) => void }) {
  const session = useSession();
  const navigate = useNavigate();
  const signedIn = session.info?.authenticated === true;
  const [topic, setTopic] = useState('general');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [held, setHeld] = useState('');
  const [busy, setBusy] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) titleInput.current?.focus(); }, [open]);

  function start() {
    if (!signedIn) {
      navigate(signInLink('/dashboard/bloom-circle'));
      return;
    }
    setHeld('');
    setOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!event.currentTarget.reportValidity() || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api.createPost(topic, title, body);
      if (result.held) {
        setHeld(result.message);
        setOpen(false);
      } else {
        onPosted(result.post, (result as { care?: string }).care);
        setTitle('');
        setBody('');
        setOpen(false);
      }
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="composer" aria-label="Share with Bloom Circle" className="glass scroll-mt-28 p-4 sm:p-5">
      {!open ? (
        <div className="flex items-center gap-3">
          <span className="icon-tile"><Icon name="flower" size={22} /></span>
          <button type="button" onClick={start} className="min-h-[44px] min-w-0 flex-1 text-left">
            <span className="block text-[16px] font-bold text-ink">What’s on your mind?</span>
            <span className="block truncate text-[14px] text-muted">{signedIn ? 'Ask a question or share a small win' : 'Sign in to ask a question or share a small win'}</span>
          </button>
          <button type="button" onClick={start} className="button button-primary">Post</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-3"><Avatar nickname={nickname || 'You'} /><p className="text-[14px] text-muted">Posting as <strong className="text-ink">{nickname || 'your nickname'}</strong>. Nobody sees your name or email.</p></div>
          <fieldset>
            <legend className="mb-2 text-[14px] font-semibold text-ink">Topic</legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map(item => (
                <label key={item.id} className="chip">
                  <input type="radio" className="sr-only" name="topic" value={item.id} checked={topic === item.id} onChange={() => setTopic(item.id)} />{item.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block"><span className="mb-1.5 block text-[14px] font-semibold">Title</span>
            <input ref={titleInput} className="field" value={title} onChange={event => setTitle(event.target.value)} required minLength={4} maxLength={120} placeholder="e.g. Anyone else tired after a full night’s sleep?" /></label>
          <label className="block"><span className="mb-1.5 flex justify-between text-[14px] font-semibold">Your post <span className="font-normal text-muted">{body.length}/2000</span></span>
            <textarea className="field min-h-[130px]" value={body} onChange={event => setBody(event.target.value)} required maxLength={2000} placeholder="Share what you’re going through, ask a question, or celebrate a small win." /></label>
          <p className="text-[13px] text-muted">Please be kind, keep personal details out, and share experiences rather than medicine doses.</p>
          {error && <p role="alert" className="text-[14px] font-semibold text-(--danger)">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="button button-quiet">Cancel</button>
            <button type="submit" disabled={busy} className="button button-primary"><Icon name="send" size={16} /> {busy ? 'Sharing…' : 'Share'}</button>
          </div>
        </form>
      )}
      {held && <div className="mt-4"><HelpNotice message={held} /></div>}
    </section>
  );
}

export function BloomCircle() {
  const session = useSession();
  const navigate = useNavigate();
  const signedIn = session.info?.authenticated === true;
  const [topic, setTopic] = useState('');
  const [posts, setPosts] = useState<api.Post[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [composing, setComposing] = useState(false);
  const [nickname, setNickname] = useState('');
  const [notice, setNotice] = useState<{ message: string; tone: 'care' } | null>(null);

  useEffect(() => { document.title = 'Bloom Circle · PMOSathi'; }, []);

  const load = useCallback(async (chosen: string, before?: number) => {
    if (!before) setState('loading');
    try {
      const result = await api.communityPosts(chosen, before);
      setPosts(current => (before ? [...current, ...result.posts] : result.posts));
      setNextBefore(result.next_before);
      setState('ready');
    } catch (problem) {
      setError((problem as Error).message);
      setState('error');
    }
  }, []);

  // Posts know whether you wrote or hearted them, so reload when the sign-in changes.
  useEffect(() => { if (session.info !== null) load(topic); }, [topic, load, session.info]);

  useEffect(() => {
    if (!signedIn) { setNickname(''); return; }
    api.communityMe().then(result => setNickname(result.nickname)).catch(() => {});
  }, [signedIn]);

  const needSignIn = () => navigate(signInLink('/dashboard/bloom-circle'));
  const update = (next: api.Post) => setPosts(current => current.map(post => (post.id === next.id ? next : post)));

  function openComposer() {
    if (!signedIn) return needSignIn();
    setComposing(true);
    document.getElementById('composer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="community">
      <PageHeader title="Bloom Circle" intro="You’re not alone. A safe, anonymous space to ask, share and support each other through PCOD, PCOS and PMOS." />

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <Composer open={composing} setOpen={setComposing} nickname={nickname} onPosted={(post, care) => {
            setTopic('');
            setPosts(current => [post, ...current.filter(item => item.id !== post.id)]);
            setNotice(care ? { message: care, tone: 'care' } : null);
          }} />
          {notice && <HelpNotice message={notice.message} tone={notice.tone} />}

          <div role="group" aria-label="Filter by topic" className="chip-row">
            {[{ id: '', label: 'All' }, ...TOPICS].map(item => (
              <button key={item.id || 'all'} type="button" aria-pressed={topic === item.id} onClick={() => setTopic(item.id)} className="chip">
                {item.label}
              </button>
            ))}
          </div>

          {state === 'loading' && <div className="glass"><LoadingState label="Loading conversations…" /></div>}
          {state === 'error' && <div className="glass"><ErrorState message={error} onRetry={() => load(topic)} /></div>}
          {state === 'ready' && posts.length === 0 && (
            <div className="glass"><EmptyState icon="flower" title="No posts here yet" action="Write a post" onAction={openComposer}>Be the first to start a kind conversation.</EmptyState></div>
          )}
          <div className="space-y-5">
            {posts.map(post => <PostCard key={post.id} post={post} signedIn={signedIn} onUpdate={update} onNeedSignIn={needSignIn} />)}
          </div>
          {nextBefore && <button type="button" onClick={() => load(topic, nextBefore)} className="button button-outline mx-auto flex">Show older posts</button>}
        </div>

        <aside className="space-y-5" aria-label="About Bloom Circle">
          <section className="glass p-6">
            <p className="eyebrow text-rose">Your nickname</p>
            <div className="mt-3 flex items-center gap-3"><Avatar nickname={nickname || 'You'} /><p className="text-[17px] font-bold text-ink">{nickname || '…'}</p></div>
            <p className="mt-3 text-[14px] text-muted">Others only ever see this name. Delete your posts any time, or delete your account in Data &amp; privacy.</p>
          </section>
          <section className="glass p-6" aria-labelledby="guidelines-title">
            <h2 id="guidelines-title" className="section-title">Circle guidelines</h2>
            <ul className="mt-3 space-y-2.5 text-[14px] text-ink/85">
              <li className="flex gap-2"><span className="text-rose"><Icon name="heart" size={15} /></span>Be kind. Support, don’t judge.</li>
              <li className="flex gap-2"><span className="text-rose"><Icon name="lock" size={15} /></span>Keep names, phone numbers and addresses out.</li>
              <li className="flex gap-2"><span className="text-rose"><Icon name="chat" size={15} /></span>Share experiences, not medicine doses. A doctor decides treatment.</li>
              <li className="flex gap-2"><span className="text-rose"><Icon name="flag" size={15} /></span>Report anything unkind. Posts reported by three people are hidden.</li>
            </ul>
          </section>
          <section className="glass tone-danger bloom-help p-6">
            <p className="font-bold text-(--danger)">Need help right now?</p>
            <p className="mt-2 text-[14px] text-ink/85">Call <strong>112</strong> in an emergency. For mental health support, call Tele-MANAS on <strong>14416</strong>.</p>
          </section>
          <p className="px-1 text-[13px] text-muted">Peer support, not medical advice.</p>
        </aside>
      </div>

      <button type="button" onClick={openComposer} className="button button-primary fixed bottom-6 right-6 z-4 shadow-xl">
        <Icon name="edit" size={17} /> New post
      </button>
    </div>
  );
}
