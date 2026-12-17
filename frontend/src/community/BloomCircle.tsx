// Bloom Circle: an anonymous, kind space to ask, share and cheer each other on.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../components/Icon';
import { LogoMark } from '../components/Logo';
import * as api from '../lib/api';
import { useSession } from '../lib/session';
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
      navigate(signInLink('/bloom-circle'));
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
    <section id="composer" aria-label="Share with Bloom Circle" className="scroll-mt-28 rounded-[22px] bg-paper p-4 shadow-sm ring-1 ring-line sm:p-5">
      {!open ? (
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f6c9d4] to-[#cdb9ee] text-plum"><Icon name="flower" size={21} /></span>
          <button type="button" onClick={start} className="min-w-0 flex-1 text-left">
            <span className="block text-[16px] font-bold text-ink">What’s on your mind?</span>
            <span className="block truncate text-[14px] text-muted">{signedIn ? 'Ask a question or share a small win' : 'Sign in to ask a question or share a small win'}</span>
          </button>
          <button type="button" onClick={start} className="shrink-0 rounded-full bg-[#d0607d] px-5 py-2.5 text-[15px] font-bold text-white shadow-sm hover:bg-[#bb4f6c]">Post</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-3"><Avatar nickname={nickname || 'You'} /><p className="text-[14px] text-muted">Posting as <strong className="text-ink">{nickname || 'your nickname'}</strong>. Nobody sees your name or email.</p></div>
          <fieldset>
            <legend className="mb-2 text-[14px] font-semibold text-ink">Topic</legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map(item => (
                <label key={item.id} className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 transition ${topic === item.id ? 'bg-plum text-paper ring-plum' : 'bg-canvas text-ink ring-line hover:bg-lavender'}`}>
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
          {error && <p role="alert" className="text-[14px] font-semibold text-[#8c2949]">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-muted hover:text-plum">Cancel</button>
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-[15px] font-bold text-paper hover:bg-plum-soft"><Icon name="send" size={16} /> {busy ? 'Sharing…' : 'Share'}</button>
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

  const needSignIn = () => navigate(signInLink('/bloom-circle'));
  const update = (next: api.Post) => setPosts(current => current.map(post => (post.id === next.id ? next : post)));

  function openComposer() {
    if (!signedIn) return needSignIn();
    setComposing(true);
    document.getElementById('composer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <section className="bloom-band relative overflow-hidden" aria-labelledby="circle-title">
        <LogoMark size={300} className="pointer-events-none absolute -right-16 -top-20 opacity-[.12]" />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-12 md:pb-16 md:pt-16">
          <p className="eyebrow inline-block rounded-full bg-paper/80 px-4 py-1.5 text-[#c34d72]">Community</p>
          <h1 id="circle-title" className="mt-4 font-serif text-[52px] leading-none text-plum md:text-[68px]">Bloom Circle</h1>
          <p className="mt-3 font-serif text-[26px] italic text-plum/80">You’re not alone.</p>
          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-ink/80">A safe, anonymous space to ask, share and support each other through PCOD, PCOS and PMOS.</p>
          <ul className="mt-6 flex flex-wrap gap-2 text-[14px] font-semibold text-plum">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-paper/75 px-3.5 py-1.5"><Icon name="user" size={15} /> Random nickname</li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-paper/75 px-3.5 py-1.5"><Icon name="heart" size={15} /> Be kind</li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-paper/75 px-3.5 py-1.5"><Icon name="shield" size={15} /> Moderated</li>
          </ul>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <Composer open={composing} setOpen={setComposing} nickname={nickname} onPosted={(post, care) => {
            setTopic('');
            setPosts(current => [post, ...current.filter(item => item.id !== post.id)]);
            setNotice(care ? { message: care, tone: 'care' } : null);
          }} />
          {notice && <HelpNotice message={notice.message} tone={notice.tone} />}

          <div role="group" aria-label="Filter by topic" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [scrollbar-width:none]">
            {[{ id: '', label: 'All' }, ...TOPICS].map(item => (
              <button key={item.id || 'all'} type="button" aria-pressed={topic === item.id} onClick={() => setTopic(item.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold ring-1 transition ${topic === item.id ? 'bg-[#d0607d] text-white ring-[#d0607d]' : 'bg-paper text-ink ring-line hover:bg-lavender'}`}>
                {item.id === '' && <span aria-hidden="true">✦ </span>}{item.label}
              </button>
            ))}
          </div>

          {state === 'loading' && <p role="status" className="rounded-2xl bg-paper p-6 text-muted ring-1 ring-line">Loading conversations…</p>}
          {state === 'error' && <p role="alert" className="rounded-2xl bg-paper p-6 text-[#8c2949] ring-1 ring-line">{error}</p>}
          {state === 'ready' && posts.length === 0 && (
            <div className="rounded-[22px] bg-paper p-8 text-center ring-1 ring-line">
              <p className="font-serif text-[28px] text-plum">No posts here yet</p>
              <p className="mt-2 text-muted">Be the first to start a kind conversation.</p>
            </div>
          )}
          <div className="space-y-5">
            {posts.map(post => <PostCard key={post.id} post={post} signedIn={signedIn} onUpdate={update} onNeedSignIn={needSignIn} />)}
          </div>
          {nextBefore && <button type="button" onClick={() => load(topic, nextBefore)} className="mx-auto block rounded-full bg-paper px-6 py-3 font-semibold text-plum ring-1 ring-line hover:bg-lavender">Show older posts</button>}
        </div>

        <aside className="space-y-5" aria-label="About Bloom Circle">
          <section className="rounded-[22px] bg-paper p-6 ring-1 ring-line">
            {signedIn ? (
              <>
                <p className="eyebrow text-rose">Your nickname</p>
                <div className="mt-3 flex items-center gap-3"><Avatar nickname={nickname || 'You'} /><p className="text-[17px] font-bold text-ink">{nickname || '…'}</p></div>
                <p className="mt-3 text-[14px] text-muted">Others only ever see this name. Delete your posts any time, or delete your account from My Dashboard.</p>
              </>
            ) : (
              <>
                <p className="font-bold text-ink">Join the conversation</p>
                <p className="mt-2 text-[14px] text-muted">Anyone can read. Sign in to post, reply and send hearts under a random nickname.</p>
                <Link to={signInLink('/bloom-circle')} className="mt-4 inline-flex items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-[14px] font-semibold text-paper hover:bg-plum-soft"><Icon name="user" size={16} /> Sign in to post</Link>
              </>
            )}
          </section>
          <section className="rounded-[22px] bg-lavender/60 p-6" aria-labelledby="guidelines-title">
            <h2 id="guidelines-title" className="font-serif text-[26px] text-plum">Circle guidelines</h2>
            <ul className="mt-3 space-y-2.5 text-[14px] text-ink/85">
              <li className="flex gap-2"><span className="text-rose"><Icon name="heart" size={15} /></span>Be kind. Support, don’t judge.</li>
              <li className="flex gap-2"><span className="text-rose"><Icon name="lock" size={15} /></span>Keep names, phone numbers and addresses out.</li>
              <li className="flex gap-2"><span className="text-rose"><Icon name="chat" size={15} /></span>Share experiences, not medicine doses. A doctor decides treatment.</li>
              <li className="flex gap-2"><span className="text-rose"><Icon name="flag" size={15} /></span>Report anything unkind. Posts reported by three people are hidden.</li>
            </ul>
          </section>
          <section className="rounded-[22px] bg-[#fbe9ee] p-6 ring-1 ring-[#efc2cf]">
            <p className="font-bold text-[#8c2949]">Need help right now?</p>
            <p className="mt-2 text-[14px] text-ink/85">Call <strong>112</strong> in an emergency. For mental health support, call Tele-MANAS on <strong>14416</strong>.</p>
          </section>
          <p className="px-1 text-[13px] text-muted">Peer support, not medical advice.</p>
        </aside>
      </div>

      <button type="button" onClick={openComposer} className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-[#d0607d] px-5 py-3.5 text-[15px] font-bold text-white shadow-xl shadow-[#d0607d]/30 transition hover:-translate-y-0.5 hover:bg-[#bb4f6c]">
        <Icon name="edit" size={17} /> New post
      </button>
    </>
  );
}
