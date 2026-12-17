// Photo credits: the attribution each openly licensed photo needs, in one place.
import { useEffect } from 'react';
import { licenceUrl, photoCredits, type PhotoCredit } from '../lib/credits';

function CreditList({ title, items }: { title: string; items: PhotoCredit[] }) {
  return (
    <section className="mt-12" aria-labelledby={`credits-${title}`}>
      <h2 id={`credits-${title}`} className="font-serif text-[34px] text-plum">{title}</h2>
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {items.map(item => {
          const deed = licenceUrl(item.licence);
          return (
            <li key={item.file} className="flex gap-4 rounded-2xl bg-paper p-3 ring-1 ring-line">
              <img src={item.file} alt="" width={800} height={600} loading="lazy" className="h-[84px] w-[112px] shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 text-[14px] leading-relaxed">
                <p className="font-semibold text-ink">{item.shows}</p>
                <p className="break-words text-muted">“{item.title}” by {item.creator}</p>
                <p className="mt-1 flex flex-wrap gap-x-3">
                  {deed ? <a className="font-semibold text-rose underline underline-offset-2" href={deed} target="_blank" rel="noopener noreferrer">{item.licence}</a> : <span>{item.licence}</span>}
                  <a className="font-semibold text-plum underline underline-offset-2" href={item.link} target="_blank" rel="noopener noreferrer">Original photo</a>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Credits() {
  useEffect(() => { document.title = 'Photo credits · PMOSathi'; }, []);
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <h1 className="font-serif text-[48px] leading-none text-plum md:text-[60px]">Photo credits</h1>
      <p className="mt-5 max-w-3xl text-[16px] leading-relaxed text-ink/85">
        The food and topic photos in PMOSathi are openly licensed (Creative Commons or public domain) and come from Wikimedia Commons and Flickr.
        Each one was cropped to 4:3 and resized for the web. Photos under a CC BY-SA licence are shared under the same licence.
      </p>
      <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-ink/85">
        The illustrations of a woman with flowers, on the home page and the dashboard, come from the PMOSathi team’s own design mock-ups.
      </p>
      <CreditList title="Food guide" items={photoCredits.filter(item => item.file.includes('/food/'))} />
      <CreditList title="Explore" items={photoCredits.filter(item => item.file.includes('/explore/'))} />
    </div>
  );
}
