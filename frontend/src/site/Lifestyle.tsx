import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { Reveal } from '../components/Reveal';
import { signInLink } from '../community/shared';

type Topic = { id: string; title: string; icon: IconName; tone: string; action?: { to: string; label: string }; body: ReactNode };

const topics: Topic[] = [
  {
    id: 'understanding', title: 'What PMOS is, and how it is diagnosed', icon: 'search', tone: 'bg-lavender text-plum',
    action: { to: signInLink('/dashboard/evidence'), label: 'Open the evidence library' },
    body: (
      <>
        <p>PMOS is a common, lifelong condition that affects hormones, metabolism and the ovaries. It used to be called polycystic ovary syndrome (PCOS). In 2026 a global consensus chose the new name because “polycystic” wrongly suggested cysts and hid the hormonal and metabolic side.</p>
        <p>In adults, a clinician looks for at least two of these three, after ruling out other causes:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Irregular or absent ovulation, usually noticed as irregular cycles</li>
          <li>Higher androgen levels, shown by coarse hair growth, acne or hair thinning, or by a blood test</li>
          <li>Polycystic ovaries on ultrasound, or a raised anti-Müllerian hormone (AMH) level</li>
        </ul>
        <p>Teenagers need both irregular cycles and signs of higher androgens; ultrasound and AMH are not used for them. Only a clinician can diagnose PMOS. PMOSathi does not.</p>
      </>
    ),
  },
  {
    id: 'cycles', title: 'Periods and cycles', icon: 'drop', tone: 'bg-rose-soft text-rose',
    action: { to: signInLink('/dashboard/cycle'), label: 'Open the cycle tracker' },
    body: (
      <>
        <p>Irregular, infrequent or missing periods are common with PMOS, because ovulation may not happen every month.</p>
        <p>For adults, cycles that are usually shorter than 21 days or longer than 35 days, or fewer than eight periods a year, are worth discussing with a clinician. Going more than 90 days without a period is a reason to book a visit.</p>
        <p>Writing down the first day of each period is the most useful thing you can track. It turns “my periods are irregular” into dates a doctor can work with.</p>
      </>
    ),
  },
  {
    id: 'skin-hair', title: 'Skin and hair', icon: 'sparkles', tone: 'bg-peach-soft text-[#9a4e2a]',
    action: { to: signInLink('/dashboard/check-in'), label: 'Log skin and hair changes' },
    body: (
      <>
        <p>Higher androgen levels can show up as coarse hair on the face or body, acne, or thinning hair on the scalp. These changes can affect how you feel about yourself, and that matters.</p>
        <p>Effective options exist. Note where the changes are and when they started, and talk to a clinician or dermatologist. New hair growth that appears very quickly, or a deepening voice, needs a prompt visit.</p>
      </>
    ),
  },
  {
    id: 'plate', title: 'Food and the Indian plate', icon: 'plate', tone: 'bg-sage text-[#3e6a33]',
    action: { to: signInLink('/dashboard/food'), label: 'See meal ideas for you' },
    body: (
      <>
        <p>No single eating plan is proven best for PMOS. The guideline recommends a balanced, healthy way of eating that suits your culture, budget and taste, and that you can keep up.</p>
        <p>A simple plate: half vegetables, a quarter dal, legumes, paneer, eggs, fish or tofu, and a quarter whole grains such as millets, brown rice or whole-wheat roti. Eat at regular times, and keep sugary drinks and heavily processed snacks for now and then.</p>
        <p>A dietitian can help you plan around allergies, budget and family meals.</p>
      </>
    ),
  },
  {
    id: 'movement', title: 'Movement that fits you', icon: 'activity', tone: 'bg-[#e5ecf6] text-[#2f5b96]',
    action: { to: signInLink('/dashboard/trends'), label: 'See your weekly exercise' },
    body: (
      <>
        <p>For adults, the guideline follows the WHO: aim for 150 to 300 minutes of moderate activity a week, or 75 to 150 minutes of vigorous activity, plus muscle-strengthening on two days.</p>
        <p>Start where you are. Any movement counts, and short sessions add up: a brisk walk after dinner, yoga, dancing, cycling or climbing stairs. Choose what you enjoy, because that is what lasts.</p>
      </>
    ),
  },
  {
    id: 'mind', title: 'Sleep, stress and mood', icon: 'moon', tone: 'bg-lavender text-plum',
    action: { to: signInLink('/dashboard/check-in'), label: 'Log sleep and stress' },
    body: (
      <>
        <p>Anxiety, low mood and worries about body image are more common with PMOS. You deserve support: talk to a clinician, and remember that Bloom Circle is there for company.</p>
        <p>Most adults need at least seven hours of sleep. A steady wake-up time and a few minutes of slow breathing can help. Loud snoring or feeling sleepy all day is worth mentioning to a doctor.</p>
        <p className="font-semibold text-plum">If you are thinking of harming yourself, call Tele-MANAS on 14416, or 112 in an emergency.</p>
      </>
    ),
  },
  {
    id: 'weight', title: 'Weight, without stigma', icon: 'heart', tone: 'bg-rose-soft text-rose',
    body: (
      <>
        <p>PMOS happens at every body size. Weight stigma, from others or from yourself, is harmful and makes care harder; the guideline asks health professionals to avoid it.</p>
        <p>Focus on habits and on how you feel, not only on the scale. If you do track weight, do it at a pace that feels okay for you, or not at all.</p>
      </>
    ),
  },
  {
    id: 'long-term', title: 'Long-term health', icon: 'shield', tone: 'bg-[#f1ece4] text-[#7a5d33]',
    body: (
      <>
        <p>PMOS is linked with a higher chance of type 2 diabetes, high blood pressure and cholesterol changes. Long gaps between periods can also affect the lining of the womb.</p>
        <p>Regular check-ups of blood pressure, blood sugar and cholesterol help catch changes early. Many people with PMOS have children; talk to a clinician when you are planning a pregnancy.</p>
      </>
    ),
  },
];

const references = [
  { text: 'Teede et al. International evidence-based guideline for the assessment and management of polycystic ovary syndrome, 2023.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/' },
  { text: 'Teede et al. Polyendocrine metabolic ovarian syndrome, the new name for polycystic ovary syndrome. The Lancet, 2026.', url: 'https://pubmed.ncbi.nlm.nih.gov/42119588/' },
  { text: 'Bull et al. WHO guidelines on physical activity and sedentary behaviour, 2020.', url: 'https://bjsm.bmj.com/content/54/24/1451' },
];

export function Lifestyle() {
  useEffect(() => { document.title = 'Lifestyle · PMOSathi'; }, []);
  return (
    <>
      <section className="bloom-band" aria-labelledby="lifestyle-title">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <p className="eyebrow text-plum/70">Lifestyle guide</p>
          <h1 id="lifestyle-title" className="mt-3 max-w-3xl font-serif text-[50px] leading-[.98] text-plum md:text-[68px]">Living well with PMOS</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink/85">Small, steady habits make a real difference. This guide is informed by the international guideline and written in plain language. It supports self-care; it does not replace your doctor.</p>
          <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-2">
            {topics.map(topic => <a key={topic.id} href={`#${topic.id}`} className="rounded-full bg-paper/80 px-4 py-2 text-[14px] font-semibold text-plum ring-1 ring-white transition hover:bg-paper">{topic.title}</a>)}
          </nav>
        </div>
      </section>
      <div className="mx-auto max-w-4xl space-y-6 px-5 py-14">
        {topics.map(topic => (
          <Reveal as="section" key={topic.id} className="scroll-mt-24 rounded-[24px] bg-paper p-7 shadow-sm ring-1 ring-line md:p-9">
            <div id={topic.id} className="scroll-mt-28" />
            <div className="flex items-start gap-4">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${topic.tone}`}><Icon name={topic.icon} size={23} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-[32px] leading-tight text-plum">{topic.title}</h2>
                <div className="mt-3 space-y-3 text-[16px] leading-relaxed text-ink/85">{topic.body}</div>
                {topic.action && <Link to={topic.action.to} className="mt-5 inline-flex items-center gap-2 text-[15px] font-bold text-rose hover:text-plum">{topic.action.label} <Icon name="arrow-right" size={15} /></Link>}
              </div>
            </div>
          </Reveal>
        ))}
        <section className="rounded-[24px] bg-lavender/60 p-7 md:p-9" aria-labelledby="sources-title">
          <h2 id="sources-title" className="font-serif text-[28px] text-plum">Where this comes from</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-[14px] text-ink/80">
            {references.map(reference => <li key={reference.url}>{reference.text} <a className="font-semibold text-rose underline underline-offset-2" href={reference.url} target="_blank" rel="noopener noreferrer">Read</a></li>)}
          </ol>
          <p className="mt-4 text-[13px] text-muted">Educational information only. If something worries you, talk to a doctor.</p>
        </section>
      </div>
    </>
  );
}
