import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { IntroAnimation, shouldPlayIntro } from '../components/IntroAnimation';
import { LogoMark } from '../components/Logo';
import { Reveal } from '../components/Reveal';
import * as api from '../lib/api';
import { timeAgo } from '../lib/dates';

const explore: { label: string; to: string; icon: IconName; tile: string; shape: string }[] = [
  { label: 'Causes, diagnosis and symptoms', to: '/lifestyle#understanding', icon: 'search', tile: 'from-lavender to-[#e3d2ee]', shape: 'bg-lilac/50' },
  { label: 'Periods and cycles', to: '/lifestyle#cycles', icon: 'drop', tile: 'from-rose-soft to-[#f0c9d3]', shape: 'bg-rose/25' },
  { label: 'Skin and hair', to: '/lifestyle#skin-hair', icon: 'sparkles', tile: 'from-peach-soft to-[#f8d6c1]', shape: 'bg-peach/60' },
  { label: 'Food and the Indian plate', to: '/lifestyle#plate', icon: 'plate', tile: 'from-sage to-[#cfe0c8]', shape: 'bg-[#a9c79c]/45' },
  { label: 'Movement that fits you', to: '/lifestyle#movement', icon: 'activity', tile: 'from-[#e5ecf6] to-[#cfdcef]', shape: 'bg-[#9db6dc]/45' },
  { label: 'Sleep, stress and mood', to: '/lifestyle#mind', icon: 'moon', tile: 'from-lavender to-[#d9c8ea]', shape: 'bg-plum/15' },
  { label: 'Weight, without stigma', to: '/lifestyle#weight', icon: 'heart', tile: 'from-rose-soft to-peach-soft', shape: 'bg-rose/20' },
  { label: 'Long-term health', to: '/lifestyle#long-term', icon: 'shield', tile: 'from-[#f1ece4] to-[#e6dccd]', shape: 'bg-[#c8b59a]/45' },
];

const doctorQuestions = [
  'Do my symptoms fit PMOS, and what else could explain them?',
  'Which tests would help, and what do the results mean for me?',
  'What can I do about irregular periods, skin or hair changes?',
  'How often should my blood pressure, blood sugar and cholesterol be checked?',
  'Who else could help me, such as a dietitian or a counsellor?',
  'What should I know before planning a pregnancy?',
];

function Hero({ delayed }: { delayed: boolean }) {
  const letter = 'text-peach';
  return (
    <section className="hero-band relative overflow-hidden text-paper" aria-labelledby="hero-title">
      <div className="hero-band-art absolute inset-0 opacity-90" aria-hidden="true" />
      <div className={`relative mx-auto max-w-6xl px-5 pb-20 pt-16 md:pb-28 md:pt-24 ${delayed ? 'page-enter-late' : 'page-enter'}`}>
        <p className="eyebrow inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-peach ring-1 ring-white/15">
          <Icon name="sparkles" size={14} /> PCOS has a new name
        </p>
        <h1 id="hero-title" className="mt-6 max-w-3xl font-serif text-[46px] leading-[.98] tracking-tight sm:text-[64px] md:text-[78px]">
          <span className={letter}>P</span>olyendocrine <span className={letter}>M</span>etabolic <span className={letter}>O</span>varian <span className={letter}>S</span>yndrome
        </h1>
        <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-paper/85">
          In May 2026 a global consensus renamed PCOS to <strong className="text-white">PMOS</strong>, because the condition is about hormones and metabolism, not cysts. PMOSathi is a gentle companion to help you understand it and live well with it.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-peach px-6 py-3.5 text-[15px] font-bold text-plum-deep shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#f9cfb6]">
            <Icon name="user" size={18} /> Open my dashboard
          </Link>
          <Link to="/bloom-circle" className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-bold text-paper ring-1 ring-white/40 transition hover:bg-white/10">
            <Icon name="flower" size={18} /> Visit Bloom Circle
          </Link>
        </div>
      </div>
    </section>
  );
}

function Welcome() {
  const chips: { icon: IconName; label: string; place: string }[] = [
    { icon: 'calendar', label: 'Cycle tracker', place: 'left-2 top-10 sm:left-0' },
    { icon: 'clipboard', label: 'Daily check-in', place: 'right-0 top-4' },
    { icon: 'chat', label: 'Ask Sakhi', place: 'left-6 bottom-8 sm:left-2' },
    { icon: 'flower', label: 'Bloom Circle', place: 'right-2 bottom-14' },
  ];
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-2" aria-labelledby="welcome-title">
      <Reveal>
        <p className="text-[15px] text-muted"><strong className="text-plum">PMOSathi</strong> is your personal companion for PMOS.</p>
        <h2 id="welcome-title" className="mt-3 font-serif text-[46px] leading-none text-plum md:text-[58px]">Welcome to PMOSathi.</h2>
        <p className="mt-6 text-[16px] leading-relaxed text-ink/85">Polyendocrine Metabolic Ovarian Syndrome (PMOS), formerly known as Polycystic Ovary Syndrome (PCOS), is one of the most common hormonal conditions in women of reproductive age. It can affect periods, skin and hair, weight, mood and long-term health.</p>
        <p className="mt-4 text-[16px] leading-relaxed text-ink/85"><em className="font-serif text-[20px] text-rose">Sathi</em> means companion. Log a one-minute check-in, see your patterns over time, get clear signs for when to see a doctor, and find people who understand in Bloom Circle.</p>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">The guidance is informed by the 2023 International Evidence-based Guideline. PMOSathi never diagnoses: only a clinician can.</p>
      </Reveal>
      <Reveal delay={1}>
        <div className="relative mx-auto aspect-square w-full max-w-[440px]">
          <div className="absolute inset-6 rounded-full bg-gradient-to-br from-lavender via-rose-soft to-peach-soft" />
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="spin-slow" cx="50" cy="50" r="46" fill="none" stroke="#c9a9d6" strokeWidth=".5" strokeDasharray="1.5 3" />
          </svg>
          <div className="float-slow absolute inset-0 grid place-items-center">
            <div className="grid h-44 w-44 place-items-center rounded-full bg-paper shadow-xl shadow-plum/10"><LogoMark size={120} /></div>
          </div>
          {chips.map(chip => (
            <span key={chip.label} className={`absolute ${chip.place} inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2.5 text-[14px] font-semibold text-plum shadow-md shadow-plum/10 ring-1 ring-line`}>
              <span className="grid h-7 w-7 place-items-center rounded-full bg-lavender"><Icon name={chip.icon} size={15} /></span>{chip.label}
            </span>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

function Explore() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20" aria-labelledby="explore-title">
      <Reveal><h2 id="explore-title" className="font-serif text-[44px] text-plum">Explore</h2>
        <p className="mt-2 max-w-2xl text-[16px] text-muted">Plain-language guides to living with PMOS, written from the international guideline.</p></Reveal>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {explore.map((item, index) => (
          <Reveal as="li" key={item.label} delay={(index % 4) as 0 | 1 | 2 | 3}>
            <Link to={item.to} className="group block overflow-hidden rounded-[22px] bg-paper shadow-sm ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lg hover:shadow-plum/10">
              <div className={`relative h-40 overflow-hidden bg-gradient-to-br ${item.tile}`} aria-hidden="true">
                <span className={`absolute -right-6 -top-8 h-32 w-32 rounded-full ${item.shape}`} />
                <span className={`absolute -bottom-10 left-4 h-24 w-24 rounded-full ${item.shape}`} />
                <span className="absolute inset-0 grid place-items-center text-plum/80 transition group-hover:scale-110"><Icon name={item.icon} size={54} strokeWidth={1.2} /></span>
              </div>
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <span className="text-[15px] font-semibold leading-snug text-ink">{item.label}</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lavender text-plum transition group-hover:bg-plum group-hover:text-paper"><Icon name="arrow-right" size={15} /></span>
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

function CircleBand() {
  const [posts, setPosts] = useState<api.Post[]>([]);
  useEffect(() => {
    let live = true;
    api.communityPosts('').then(result => { if (live) setPosts(result.posts.slice(0, 2)); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return (
    <section className="px-5 pb-20" aria-labelledby="circle-title">
      <Reveal className="circle-band relative mx-auto max-w-6xl overflow-hidden rounded-[30px] px-7 py-12 text-paper md:px-14 md:py-16">
        <LogoMark size={260} tone="light" className="pointer-events-none absolute -right-14 -top-16 opacity-[.07]" />
        <div className="relative grid items-center gap-10 md:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="eyebrow text-peach">Bloom Circle</p>
            <h2 id="circle-title" className="mt-3 font-serif text-[42px] leading-[1.02] md:text-[52px]">Speak with people who understand</h2>
            <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-paper/80">An anonymous, kind space to ask questions, share small wins and cheer each other on. You post under a random nickname, the community guidelines keep it gentle, and anything unkind can be reported.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-[13px] font-semibold">
              {['Random nickname', 'Be kind', 'Moderated'].map(chip => <span key={chip} className="rounded-full bg-white/10 px-3.5 py-1.5 ring-1 ring-white/15">{chip}</span>)}
            </div>
            <Link to="/bloom-circle" className="mt-8 inline-flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 text-[15px] font-bold text-plum transition hover:-translate-y-0.5">Go to Bloom Circle <Icon name="arrow-right" size={17} /></Link>
          </div>
          <div className="space-y-4">
            {posts.length ? posts.map(post => (
              <Link key={post.id} to={`/bloom-circle/${post.id}`} className="block rounded-2xl bg-paper p-5 text-ink shadow-lg shadow-black/10 transition hover:-translate-y-0.5">
                <p className="text-[12px] font-semibold text-muted">{post.nickname} · {timeAgo(post.created_at)}</p>
                <p className="mt-1.5 font-semibold text-plum">{post.title}</p>
                <p className="clamp-2 mt-1 text-[14px] text-ink/75">{post.body}</p>
                <p className="mt-3 flex items-center gap-4 text-[13px] text-muted"><span className="inline-flex items-center gap-1.5"><Icon name="heart" size={14} /> {post.hearts}</span><span className="inline-flex items-center gap-1.5"><Icon name="reply" size={14} /> {post.replies ? `${post.replies} ${post.replies === 1 ? 'reply' : 'replies'}` : 'Reply first'}</span></p>
              </Link>
            )) : (
              <div className="rounded-2xl bg-white/10 p-6 ring-1 ring-white/15">
                <p className="font-semibold">“Does anyone else feel tired even after a full night’s sleep?”</p>
                <p className="mt-2 text-[14px] text-paper/75">Questions like this are welcome. Start the first conversation.</p>
              </div>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Ask() {
  const [open, setOpen] = useState(false);
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20" aria-labelledby="ask-title">
      <Reveal><h2 id="ask-title" className="font-serif text-[44px] text-plum">Ask</h2></Reveal>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <Reveal className="flex flex-col rounded-[22px] bg-paper p-7 shadow-sm ring-1 ring-line">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sage text-[#3e6a33]"><Icon name="leaf" size={23} /></span>
          <h3 className="mt-5 text-[20px] font-bold text-ink">Lifestyle</h3>
          <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">Food you enjoy, movement that fits your day, sleep and stress. The guideline puts healthy habits first, for everyone with PMOS.</p>
          <Link to="/lifestyle" className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-[14px] font-semibold text-paper hover:bg-plum-soft"><Icon name="heart" size={16} /> Manage lifestyle</Link>
        </Reveal>
        <Reveal delay={1} className="flex flex-col rounded-[22px] bg-paper p-7 shadow-sm ring-1 ring-line">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lavender text-plum"><Icon name="chat" size={23} /></span>
          <h3 className="mt-5 text-[20px] font-bold text-ink">Questions to ask your doctor</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">A short list to take to your next appointment, so nothing important is forgotten.</p>
          {open && (
            <ul id="doctor-questions" className="mt-4 space-y-2 text-[14px] text-ink/85">
              {doctorQuestions.map(question => <li key={question} className="flex gap-2"><span className="mt-1 text-rose"><Icon name="check" size={14} /></span>{question}</li>)}
            </ul>
          )}
          <div className="flex-1" />
          <button type="button" aria-expanded={open} aria-controls="doctor-questions" onClick={() => setOpen(value => !value)}
            className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-[14px] font-semibold text-paper hover:bg-plum-soft">
            <Icon name="clipboard" size={16} /> {open ? 'Hide questions' : 'Explore questions'}
          </button>
        </Reveal>
        <Reveal delay={2} className="flex flex-col rounded-[22px] bg-paper p-7 shadow-sm ring-1 ring-line">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-peach-soft text-[#9a4e2a]"><Icon name="clipboard" size={23} /></span>
          <h3 className="mt-5 text-[20px] font-bold text-ink">Daily check-in</h3>
          <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">Answer a few simple questions about sleep, stress, your cycle and symptoms. You will see guidance, and clear signs for when to see a doctor.</p>
          <Link to="/dashboard" className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-[14px] font-semibold text-paper hover:bg-plum-soft"><Icon name="plus" size={16} /> Start a check-in</Link>
        </Reveal>
      </div>
    </section>
  );
}

function Journey() {
  const steps: { icon: IconName; title: string; text: string }[] = [
    { icon: 'clipboard', title: 'Log', text: 'A one-minute check-in, whenever you like.' },
    { icon: 'chart', title: 'Notice', text: 'Trends show how sleep, stress and symptoms change.' },
    { icon: 'heart', title: 'Talk', text: 'Take a clear summary to your doctor.' },
  ];
  const days = Array.from({ length: 28 }, (_, index) => index);
  return (
    <section className="bg-gradient-to-b from-canvas to-lavender/60 px-5 py-20" aria-labelledby="journey-title">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <Reveal>
          <h2 id="journey-title" className="font-serif text-[46px] leading-none text-plum md:text-[56px]">Every cycle tells a story</h2>
          <p className="mt-5 text-[16px] leading-relaxed text-ink/85">Irregular periods, acne, hair changes, tiredness: they are easier to talk about when you can see the pattern. PMOSathi helps you notice it, and helps you get to the right care sooner.</p>
          <ol className="mt-8 space-y-4">
            {steps.map((step, index) => (
              <li key={step.title} className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-plum text-paper"><Icon name={step.icon} size={19} /></span>
                <div><p className="font-bold text-ink">{index + 1}. {step.title}</p><p className="text-[15px] text-muted">{step.text}</p></div>
              </li>
            ))}
          </ol>
        </Reveal>
        <Reveal delay={1}>
          <div className="rounded-[26px] bg-paper p-7 shadow-xl shadow-plum/10 ring-1 ring-line">
            <div className="flex items-center justify-between"><p className="font-serif text-[28px] text-plum">A month at a glance</p><span className="rounded-full bg-lavender px-3 py-1 text-[12px] font-semibold text-plum">Example</span></div>
            <div className="mt-5 grid grid-cols-7 gap-2" aria-hidden="true">
              {days.map(day => {
                const period = day < 5;
                const logged = [7, 8, 10, 13, 14, 16, 19, 20, 22, 24, 26].includes(day);
                return <span key={day} className={`grid aspect-square place-items-center rounded-xl text-[12px] font-semibold ${period ? 'bg-rose text-paper' : logged ? 'bg-lavender text-plum' : 'bg-canvas text-muted'}`}>{day + 1}</span>;
              })}
            </div>
            <div className="mt-5 flex flex-wrap gap-4 text-[13px] text-muted">
              <span className="inline-flex items-center gap-2"><i className="h-3 w-3 rounded bg-rose" /> Period recorded</span>
              <span className="inline-flex items-center gap-2"><i className="h-3 w-3 rounded bg-lavender" /> Check-in</span>
            </div>
            <p className="mt-5 rounded-2xl bg-peach-soft p-4 text-[14px] text-ink/85"><strong className="text-plum">Gentle nudge:</strong> your last two cycles were longer than 35 days. Bring your dates to a clinician visit.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Landing() {
  const [intro, setIntro] = useState(shouldPlayIntro);
  const [delayed] = useState(intro);
  const done = useCallback(() => setIntro(false), []);
  useEffect(() => { document.title = 'PMOSathi · Your PMOS companion'; }, []);
  return (
    <>
      {intro && <IntroAnimation onDone={done} />}
      <Hero delayed={delayed} />
      <Welcome />
      <Explore />
      <CircleBand />
      <Ask />
      <Journey />
    </>
  );
}
