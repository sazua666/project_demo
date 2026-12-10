// Chart pieces shared by the food log, Trends and Cycle pages.
export const MACROS = { carbs: "Carbs", protein: "Protein", fat: "Fat" };
export const SVG = "http://www.w3.org/2000/svg";
export const HEIGHT = 210;
export const EDGE = { left: 44, right: 14, top: 18, bottom: 26 };
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

export function svg(tag, attributes = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function ticks(low, high) {
  const rough = (high - low) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 5, 10].find(factor => factor * power >= rough);
  const first = Math.floor(low / step) * step;
  const count = Math.ceil((high - first) / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, index) => Number((first + index * step).toFixed(4)));
}

// Axes and gridlines, drawn at the real width of `body`. Returns the SVG and a value-to-pixel function.
export function frame(body, label, low, high, edge = {}) {
  const { left, right, top: head, bottom: foot } = { ...EDGE, ...edge };
  const width = Math.max(body.clientWidth, 240);
  const marks = ticks(low, high);
  const [bottom, top] = [marks[0], marks.at(-1)];
  const y = value => head + (HEIGHT - head - foot) * (1 - (value - bottom) / (top - bottom));
  const chart = svg("svg", { class: "trend-chart", viewBox: `0 0 ${width} ${HEIGHT}`, height: HEIGHT, role: "img", "aria-label": label });
  for (const mark of marks) {
    chart.append(
      svg("line", { class: "gridline", x1: left, x2: width - right, y1: y(mark), y2: y(mark) }),
      svg("text", { x: left - 6, y: y(mark) + 4, "text-anchor": "end" }, number.format(mark)),
    );
  }
  body.replaceChildren(chart);
  return { chart, y, width, inner: width - left - right };
}

// `donut` is an <svg viewBox="0 0 120 120"> holding the track circle. `grams` is optional.
export function renderDonut(donut, legend, share, grams) {
  donut.querySelectorAll(".donut-slice").forEach(slice => slice.remove());
  const shown = Object.keys(MACROS).filter(name => share[name] > 0);
  const gap = shown.length > 1 ? 0.7 : 0;
  let start = 0;
  for (const name of shown) {
    const length = Math.max(share[name] - gap, 0.3);
    const slice = svg("circle", {
      class: `donut-slice ${name}`, cx: 60, cy: 60, r: 48, pathLength: 100,
      // Centring the gap also keeps a dash from starting exactly on a quarter of the circle,
      // where browsers draw a notch.
      "stroke-dasharray": `${length} ${100 - length}`, "stroke-dashoffset": -(start + gap / 2),
    });
    const detail = grams ? `, ${number.format(grams[`${name}_g`])} g` : "";
    slice.append(svg("title", {}, `${MACROS[name]}: ${share[name]}% of energy${detail}`));
    donut.append(slice);
    start += share[name];
  }
  donut.setAttribute("aria-label", shown.length
    ? `Share of energy: ${Object.keys(MACROS).map(name => `${MACROS[name].toLowerCase()} ${share[name]}%`).join(", ")}`
    : "No foods logged yet");

  legend.replaceChildren(...Object.entries(MACROS).map(([name, label]) => {
    const item = document.createElement("li");
    const cells = [`swatch ${name}`, label, `${share[name]}%`, grams ? `${number.format(grams[`${name}_g`])} g` : ""]
      .map((content, index) => {
        const cell = document.createElement(index === 2 ? "strong" : "span");
        if (index) cell.textContent = content;
        else { cell.className = content; cell.setAttribute("aria-hidden", "true"); }
        return cell;
      });
    item.append(...cells);
    return item;
  }));
}
