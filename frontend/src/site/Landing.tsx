import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { IntroAnimation, shouldPlayIntro } from '../components/IntroAnimation';
import { LogoMark } from '../components/Logo';
import { Reveal } from '../components/Reveal';

const explore: { label: string; to: string; image: string }[] = [
  { label: 'Causes, diagnosis and symptoms', to: '/lifestyle#understanding', image: '/assets/photos/explore/diagnosis.webp' },
  { label: 'Periods and cycles', to: '/lifestyle#cycles', image: '/assets/photos/explore/cycles.webp' },
  { label: 'Skin and hair', to: '/lifestyle#skin-hair', image: '/assets/photos/explore/skin-hair.webp' },
  { label: 'Food and the Indian plate', to: '/lifestyle#plate', image: '/assets/photos/explore/indian-plate.webp' },
  { label: 'Movement that fits you', to: '/lifestyle#movement', image: '/assets/photos/explore/movement.webp' },
  { label: 'Sleep, stress and mood', to: '/lifestyle#mind', image: '/assets/photos/explore/sleep.webp' },
  { label: 'Weight, without stigma', to: '/lifestyle#weight', image: '/assets/photos/explore/weight.webp' },
  { label: 'Long-term health', to: '/lifestyle#long-term', image: '/assets/photos/explore/long-term.webp' },
];

const features: { title: string; text: string; to: string; icon: IconName; tone: string }[] = [
  { title: 'Track your cycle', text: 'Know your body better', to: '/dashboard/cycle', icon: 'calendar', tone: 'bg-rose-soft text-rose' },
  { title: 'Nutrition guide', text: 'Indian meals and recipes', to: '/dashboard/food', icon: 'apple', tone: 'bg-lavender text-plum' },
  { title: 'Get insights', text: 'Discover your patterns', to: '/dashboard/insights', icon: 'bars', tone: 'bg-sage text-[#4c7440]' },
  { title: 'Bloom Circle', text: 'Share and support', to: '/dashboard/bloom-circle', icon: 'users', tone: 'bg-rose-soft text-rose' },
  { title: 'Ask Petal', text: 'Answers from your own logs', to: '/dashboard/chat', icon: 'chat', tone: 'bg-lavender text-plum' },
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
  const enter = delayed ? 'page-enter-late' : 'page-enter';
  return (
    <section className="hero-light relative overflow-hidden" aria-labelledby="hero-title">
      <div className="mx-auto grid max-w-6xl items-center gap-4 px-5 pt-6 md:grid-cols-[1.05fr_1fr] md:gap-2 md:pt-12">
        <div className={`relative z-10 pb-10 md:pb-20 ${enter}`}>
          <p className="inline-flex items-center gap-2 rounded-full bg-[#f6dfe9] px-4 py-2 text-[14px] font-semibold text-plum">
            <Icon name="sparkles" size={15} /> Your wellness companion
          </p>
          <h1 id="hero-title" className="mt-6 font-serif text-[42px] leading-[1.02] tracking-tight text-plum-deep sm:text-[56px] lg:text-[68px]">
            Polyendocrine <span className="text-plum-soft">Metabolic</span> <span className="hero-swash text-rose">Ovarian</span> Syndrome
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink/85">
            In May 2026 a global consensus renamed PCOS to <strong className="text-plum">PMOS</strong>, because the condition is about hormones and metabolism, not cysts. PMOSathi is a gentle companion to help you understand it and live well with it.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-3.5 text-[15px] font-bold text-paper shadow-lg shadow-plum/20 transition hover:-translate-y-0.5 hover:bg-plum-soft">
              <Icon name="home" size={18} /> Open my dashboard <Icon name="arrow-right" size={17} />
            </Link>
            <Link to="/dashboard/bloom-circle" className="inline-flex items-center gap-2 rounded-full bg-paper/60 px-6 py-3.5 text-[15px] font-bold text-plum ring-1 ring-plum/35 transition hover:bg-paper">
              <Icon name="flower" size={18} /> Visit Bloom Circle
            </Link>
          </div>
        </div>
        <div className={`order-first -mx-5 md:order-none md:mx-0 ${enter}`}>
          <img className="hero-woman h-auto w-full" src="/assets/art/hero-woman-flowers.webp" width={834} height={458}
            alt="Illustration of a smiling woman with her eyes closed, surrounded by purple flowers." />
        </div>
      </div>
    </section>
  );
}

function Features() {
  return (
    <nav className="relative z-10 mx-auto -mt-6 max-w-6xl px-5 md:-mt-10" aria-label="What you can do in PMOSathi">
      <ul className="grid grid-cols-1 gap-1 rounded-[26px] bg-paper p-2.5 shadow-xl shadow-plum/10 ring-1 ring-line min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {features.map(item => (
          <li key={item.title}>
            <Link to={item.to} className="flex h-full items-center gap-3 rounded-[18px] p-3 transition hover:bg-lavender/60">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${item.tone}`}><Icon name={item.icon} size={22} /></span>
              <span className="min-w-0"><span className="block text-[15px] font-bold text-ink">{item.title}</span><span className="block text-[13px] text-muted">{item.text}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// An illustrative dashboard card, labelled as an example.
function ExampleOverview() {
  const tiles: { icon: IconName; label: string; value: string; note: string; tone: string }[] = [
    { icon: 'moon', label: 'Sleep', value: '7h 20m', note: '+30 min', tone: 'bg-lavender text-plum' },
    { icon: 'droplet', label: 'Water', value: '5/8', note: 'glasses', tone: 'bg-[#e2f0f8] text-[#2f79ad]' },
    { icon: 'walk', label: 'Movement', value: '32 min', note: 'walking', tone: 'bg-sage text-[#4c7440]' },
    { icon: 'smile', label: 'Mood', value: 'Calm', note: 'stress 2 of 5', tone: 'bg-peach-soft text-[#b8653a]' },
  ];
  const line = [32, 26, 22, 18, 14, 16, 22];
  return (
    <div className="rounded-[26px] bg-paper p-5 shadow-xl shadow-plum/10 ring-1 ring-line sm:p-6" role="img"
      aria-label="Example of the dashboard: cycle day 12, 7 hours 20 minutes of sleep, 5 of 8 glasses of water, 32 minutes of movement and a calm mood.">
      <div aria-hidden="true">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-bold text-ink"><span className="text-rose"><Icon name="sparkles" size={17} /></span> Your wellness overview</p>
          <span className="rounded-full bg-lavender px-3 py-1 text-[12px] font-semibold text-plum">Example</span>
        </div>
        <div className="mt-5 grid items-center gap-4 sm:grid-cols-[auto_1fr]">
          <div className="relative mx-auto h-36 w-36">
            <svg viewBox="0 0 120 120" className="h-full w-full"><circle cx="60" cy="60" r="50" fill="none" stroke="#f6e3ea" strokeWidth="11" /><circle cx="60" cy="60" r="50" fill="none" stroke="#d67a96" strokeWidth="11" strokeLinecap="round" pathLength={100} strokeDasharray="43 100" transform="rotate(-90 60 60)" /></svg>
            <p className="absolute inset-0 grid place-content-center text-center text-plum"><span className="font-serif text-[18px]">Cycle day</span><span className="font-serif text-[44px] leading-none">12</span></p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {tiles.map(tile => (
              <div key={tile.label} className="rounded-2xl bg-canvas p-3 ring-1 ring-line">
                <p className="flex items-center gap-2 text-[13px] font-semibold text-muted"><span className={`grid h-7 w-7 place-items-center rounded-full ${tile.tone}`}><Icon name={tile.icon} size={15} /></span>{tile.label}</p>
                <p className="mt-1.5 font-serif text-[24px] leading-none text-ink">{tile.value}</p>
                <p className="mt-1 text-[12px] text-muted">{tile.note}</p>
              </div>
            ))}
          </div>
        </div>
        <svg viewBox="0 0 300 50" className="mt-4 h-14 w-full" preserveAspectRatio="none">
          <path d={`M0 ${line[0]} ${line.map((y, index) => `L ${index * 50} ${y}`).join(' ')} L300 50 L0 50 Z`} fill="#efe5f4" />
          <path d={line.map((y, index) => `${index ? 'L' : 'M'} ${index * 50} ${y}`).join(' ')} fill="none" stroke="#6b3a63" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  );
}

function Welcome() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-2" aria-labelledby="welcome-title">
      <Reveal>
        <p className="text-[15px] text-muted"><strong className="text-plum">PMOSathi</strong> is your personal companion for PMOS.</p>
        <h2 id="welcome-title" className="mt-3 font-serif text-[46px] leading-none text-plum md:text-[58px]">Welcome to PMOSathi.</h2>
        <p className="mt-6 text-[16px] leading-relaxed text-ink/85">Polyendocrine Metabolic Ovarian Syndrome (PMOS), formerly known as Polycystic Ovary Syndrome (PCOS), is one of the most common hormonal conditions in women of reproductive age. It can affect periods, skin and hair, weight, mood and long-term health.</p>
        <p className="mt-4 text-[16px] leading-relaxed text-ink/85"><em className="font-serif text-[20px] text-rose">Sathi</em> means companion. Log a one-minute check-in, see your patterns over time, get clear signs for when to see a doctor, and find people who understand in Bloom Circle.</p>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-semibold text-ink">
          {['Cycle tracking', 'Wellness insights', 'Supportive community'].map(item => <li key={item} className="flex items-center gap-2"><span className="grid h-5 w-5 place-items-center rounded-full bg-plum text-paper"><Icon name="check" size={12} strokeWidth={2.4} /></span>{item}</li>)}
        </ul>
        <p className="mt-6 text-[14px] leading-relaxed text-muted">The guidance is informed by the 2023 International Evidence-based Guideline. PMOSathi never diagnoses: only a clinician can.</p>
        <Link to="/dashboard" className="mt-7 inline-flex items-center gap-2 rounded-full bg-plum px-6 py-3.5 text-[15px] font-bold text-paper transition hover:-translate-y-0.5 hover:bg-plum-soft">Start your wellness journey <Icon name="arrow-right" size={17} /></Link>
      </Reveal>
      <Reveal delay={1}><ExampleOverview /></Reveal>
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
            <Link to={item.to} className="group block h-full overflow-hidden rounded-[22px] bg-paper shadow-sm ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lg hover:shadow-plum/10">
              <div className="aspect-[4/3] overflow-hidden bg-lavender">
                <img src={item.image} alt="" width={800} height={600} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              </div>
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <span className="text-[15px] font-semibold leading-snug text-ink">{item.label}</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lavender text-plum transition group-hover:bg-plum group-hover:text-paper"><Icon name="arrow-right" size={15} /></span>
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
      <p className="mt-4 text-[13px] text-muted">Photos are openly licensed. <Link to="/credits" className="underline underline-offset-2 hover:text-plum">See photo credits</Link>.</p>
    </section>
  );
}

// Made-up posts that show what Bloom Circle is like. Members' posts are only shown inside the dashboard.
const examplePosts = [
  { nickname: 'Calm Lotus 27', time: '2h ago', title: 'Does anyone else feel tired after a full night’s sleep?', body: 'Some days I sleep eight hours and still wake up exhausted. What has helped you?', hearts: 9, replies: 3 },
  { nickname: 'Gentle River 19', time: '1d ago', title: 'Small win: a short walk every evening this week', body: 'Only fifteen minutes, but it has lifted my mood. Sharing in case it encourages someone.', hearts: 14, replies: 5 },
];

function CircleBand() {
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
            <Link to="/dashboard/bloom-circle" className="mt-8 inline-flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 text-[15px] font-bold text-plum transition hover:-translate-y-0.5">Go to Bloom Circle <Icon name="arrow-right" size={17} /></Link>
            <p className="mt-3 text-[13px] text-paper/70">Sign in to read and join the conversations.</p>
          </div>
          <div className="space-y-4">
            {examplePosts.map(post => (
              <Link key={post.title} to="/dashboard/bloom-circle" className="block rounded-2xl bg-paper p-5 text-ink shadow-lg shadow-black/10 transition hover:-translate-y-0.5">
                <p className="flex items-center justify-between gap-3 text-[12px] font-semibold text-muted">{post.nickname} · {post.time}<span className="rounded-full bg-lavender px-2.5 py-0.5 text-plum">Example</span></p>
                <p className="mt-1.5 font-semibold text-plum">{post.title}</p>
                <p className="clamp-2 mt-1 text-[14px] text-ink/75">{post.body}</p>
                <p className="mt-3 flex items-center gap-4 text-[13px] text-muted"><span className="inline-flex items-center gap-1.5"><Icon name="heart" size={14} /> {post.hearts}</span><span className="inline-flex items-center gap-1.5"><Icon name="reply" size={14} /> {post.replies} replies</span></p>
              </Link>
            ))}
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
  const location = useLocation();
  const requested = (location.state as { intro?: boolean } | null)?.intro === true;
  const [intro, setIntro] = useState(() => shouldPlayIntro(requested));
  const [delayed] = useState(intro);
  const done = useCallback(() => setIntro(false), []);
  useEffect(() => { document.title = 'PMOSathi · Your PMOS companion'; }, []);
  // A click on the logo while already on this page plays the intro again.
  useEffect(() => { if (requested && shouldPlayIntro(true)) setIntro(true); }, [location.key, requested]);
  return (
    <>
      {intro && <IntroAnimation onDone={done} />}
      <Hero delayed={delayed} />
      <Features />
      <Welcome />
      <Explore />
      <CircleBand />
      <Ask />
      <Journey />
    </>
  );
}
