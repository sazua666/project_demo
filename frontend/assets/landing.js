const intro = document.querySelector("#intro");
const skip = document.querySelector("#skip-intro");
const start = intro.querySelector(".primary");

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let letter = 0;
  for (const text of intro.querySelectorAll("[data-reveal]")) {
    const fragment = document.createDocumentFragment();
    for (const word of text.textContent.split(" ")) {
      if (fragment.childNodes.length) fragment.append(" ");
      const chunk = document.createElement("span");
      chunk.className = "intro-word";
      for (const character of word) {
        const glyph = document.createElement("span");
        glyph.className = "intro-letter";
        glyph.style.setProperty("--delay", `${220 + letter++ * 58}ms`);
        glyph.textContent = character;
        chunk.append(glyph);
      }
      fragment.append(chunk);
    }
    text.replaceChildren(fragment);
  }

  intro.querySelectorAll(".hero-flower i").forEach((petal, index) => petal.style.setProperty("--i", index));

  function completeIntro() {
    if (document.activeElement === skip) start.focus();
    intro.classList.remove("is-revealing");
    skip.hidden = true;
  }

  intro.classList.add("is-revealing");
  skip.hidden = false;
  skip.addEventListener("click", completeIntro);
  start.addEventListener("focus", completeIntro);
  window.setTimeout(completeIntro, 2700);
}
