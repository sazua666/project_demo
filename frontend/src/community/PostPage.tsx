import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import * as api from '../lib/api';
import { useSession } from '../lib/session';
import { Avatar, HeartButton, HelpNotice, Meta, ReportButton, Stripe, signInLink } from './shared';

export function PostPage() {
  const { postId = '' } = useParams();
  const id = Number(postId);
  const session = useSession();
  const navigate = useNavigate();
  const signedIn = session.info?.authenticated === true;
  const [post, setPost] = useState<api.Post | null>(null);
  const [replies, setReplies] = useState<api.Reply[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ message: string; tone: 'urgent' | 'care' } | null>(null);
  const here = `/bloom-circle/${id}`;

  useEffect(() => {
    if (session.info === null) return;
    let live = true;
    api.communityPost(id)
      .then(result => {
        if (!live) return;
        setPost(result.post);
        setReplies(result.replies);
        setState('ready');
        document.title = `${result.post.title} · Bloom Circle`;
      })
      .catch(() => { if (live) setState('missing'); });
    return () => { live = false; };
  }, [id, session.info]);

  const needSignIn = () => navigate(signInLink(here));

  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!event.currentTarget.reportValidity() || busy || !post) return;
    setBusy(true);
    setError('');
    setNotice(null);
    try {
      const result = await api.createReply(post.id, text);
      if (result.held) {
        setNotice({ message: result.message, tone: 'urgent' });
      } else {
        setReplies(current => [...current, result.reply]);
        setPost(current => (current ? { ...current, replies: current.replies + 1 } : current));
        setText('');
        const care = (result as { care?: string }).care;
        if (care) setNotice({ message: care, tone: 'care' });
      }
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removePost() {
    if (!post || !window.confirm('Delete your post and its replies? This cannot be undone.')) return;
    try {
      await api.deletePost(post.id);
      navigate('/bloom-circle', { replace: true });
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  async function removeReply(replyId: number) {
    if (!window.confirm('Delete your reply?')) return;
    try {
      await api.deleteReply(replyId);
      setReplies(current => current.filter(item => item.id !== replyId));
      setPost(current => (current ? { ...current, replies: Math.max(0, current.replies - 1) } : current));
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <div className="bg-gradient-to-b from-[#f7e8f0] to-canvas">
      <div className="mx-auto max-w-3xl px-5 py-10">
        <Link to="/bloom-circle" className="inline-flex items-center gap-2 text-[15px] font-semibold text-plum hover:text-rose"><Icon name="arrow-left" size={16} /> Bloom Circle</Link>

        {state === 'loading' && <p role="status" className="mt-6 rounded-2xl bg-paper p-6 text-muted ring-1 ring-line">Loading the conversation…</p>}
        {state === 'missing' && (
          <div className="mt-6 rounded-[22px] bg-paper p-8 ring-1 ring-line">
            <p className="font-serif text-[30px] text-plum">This post is not available</p>
            <p className="mt-2 text-muted">It may have been deleted by its author or hidden after reports.</p>
          </div>
        )}

        {state === 'ready' && post && (
          <>
            <article className="mt-6 overflow-hidden rounded-[24px] bg-paper shadow-sm ring-1 ring-line" aria-labelledby="post-title">
              <Stripe seed={post.id} />
              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3"><Avatar nickname={post.nickname} size="h-12 w-12 text-[16px]" /><Meta nickname={post.nickname} createdAt={post.created_at} topic={post.topic} /></div>
                <h1 id="post-title" className="mt-5 font-serif text-[36px] leading-tight text-plum">{post.title}</h1>
                <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed text-ink/85">{post.body}</p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <HeartButton post={post} signedIn={signedIn} onNeedSignIn={needSignIn} onChange={(hearts, hearted) => setPost({ ...post, hearts, hearted })} />
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted"><Icon name="reply" size={15} /> {post.replies} {post.replies === 1 ? 'reply' : 'replies'}</span>
                  <span className="ml-auto flex items-center gap-4">
                    {post.mine
                      ? <button type="button" onClick={removePost} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-[#8c2949]"><Icon name="trash" size={14} /> Delete post</button>
                      : <ReportButton target={{ post_id: post.id }} signedIn={signedIn} onNeedSignIn={needSignIn} />}
                  </span>
                </div>
              </div>
            </article>

            <section className="mt-8" aria-labelledby="replies-title">
              <h2 id="replies-title" className="font-serif text-[30px] text-plum">Replies</h2>
              {replies.length === 0 && <p className="mt-3 text-muted">No replies yet. A few kind words can mean a lot.</p>}
              <ol className="mt-4 space-y-4">
                {replies.map(item => (
                  <li key={item.id} className="rounded-[20px] bg-paper p-5 ring-1 ring-line">
                    <div className="flex items-center gap-3"><Avatar nickname={item.nickname} size="h-9 w-9 text-[13px]" /><Meta nickname={item.nickname} createdAt={item.created_at} />
                      {item.mine && <span className="ml-auto rounded-full bg-lavender px-2.5 py-1 text-[12px] font-semibold text-plum">You</span>}</div>
                    <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink/85">{item.body}</p>
                    <div className="mt-3">
                      {item.mine
                        ? <button type="button" onClick={() => removeReply(item.id)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-[#8c2949]"><Icon name="trash" size={14} /> Delete reply</button>
                        : <ReportButton target={{ reply_id: item.id }} signedIn={signedIn} onNeedSignIn={needSignIn} />}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="mt-8 rounded-[22px] bg-paper p-6 ring-1 ring-line" aria-label="Write a reply">
              {notice && <div className="mb-4"><HelpNotice message={notice.message} tone={notice.tone} /></div>}
              {signedIn ? (
                <form onSubmit={reply} className="space-y-3">
                  <label className="block"><span className="mb-1.5 flex justify-between text-[15px] font-bold text-ink">Write a kind reply <span className="text-[13px] font-normal text-muted">{text.length}/1000</span></span>
                    <textarea className="field min-h-[110px]" value={text} onChange={event => setText(event.target.value)} required maxLength={1000} placeholder="Share what helped you, or simply let them know they are not alone." /></label>
                  {error && <p role="alert" className="text-[14px] font-semibold text-[#8c2949]">{error}</p>}
                  <div className="flex justify-end"><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-[15px] font-bold text-paper hover:bg-plum-soft"><Icon name="send" size={16} /> {busy ? 'Sending…' : 'Reply'}</button></div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[15px] text-ink/80">Sign in to reply under your nickname.</p>
                  <Link to={signInLink(here)} className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-[14px] font-semibold text-paper hover:bg-plum-soft"><Icon name="user" size={16} /> Sign in to reply</Link>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
