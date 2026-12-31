import {
  formatTimeLeft,
  isFinished,
  watchTimers,
  type TimerData,
} from "../../../../../components/Recipes/timers";
import { dinner } from "../Live/live";

// This stays when the page loads again after a delay or for the next course.
let isOpen = false;

/** Show the hosts which work in the kitchen began, and which is next. */
export function setupKitchenNow() {
  const panel = document.querySelector<HTMLElement>(
    '[data-component="kitchen-now"]',
  );

  if (!panel) {
    return;
  }

  const button = document.querySelector(`[aria-controls="${panel.id}"]`)!;
  const parts = panel.querySelectorAll<HTMLElement>(".part");
  const rows = panel.querySelectorAll<HTMLElement>(
    "[data-show-from], [data-show-until]",
  );
  const list = panel.querySelector(".timers")!;
  const template = panel.querySelector("template")!;
  const boxes = [...panel.querySelectorAll("input")];
  const problem = panel.querySelector(".problem")!;
  const loaded = Date.now();
  let shown = "";
  let prepared = boxes
    .filter(({ defaultChecked }) => defaultChecked)
    .map(({ value }) => value);
  let saving = 0;

  function createRow({ label, dish, dishName }: TimerData) {
    const row = document.importNode(template.content, true).firstElementChild!;
    row.querySelector(".label")!.textContent = label;

    if (dish !== null && dishName !== null) {
      const link = document.createElement("a");
      link.href = `${panel!.dataset.recipes}${dish}`;
      link.textContent = dishName;
      row.append(", ", link);
    }

    return row;
  }

  function renderTimers(timers: TimerData[], now: number) {
    const ids = timers.map(({ id }) => id).join();

    // New rows every time would take the focus from a link.
    if (ids !== shown) {
      shown = ids;
      list.replaceChildren(...timers.map(createRow));
    }

    for (const [index, timer] of timers.entries()) {
      const left = list.children[index].querySelector(".left")!;
      let text = formatTimeLeft(timer, now);

      if (isFinished(timer, now)) {
        text = "Klaar";
      } else if (timer.endsAt === null) {
        text += " (pauze)";
      }

      if (left.textContent !== text) {
        left.textContent = text;
      }
    }
  }

  function renderPrepared() {
    // An answer from before the last tap would undo it for a moment.
    if (saving > 0) {
      return;
    }

    for (const box of boxes) {
      box.checked = prepared.includes(box.value);
    }
  }

  async function save({ value, checked }: HTMLInputElement) {
    problem.textContent = "";
    saving += 1;
    const isDone = await dinner.setPrepared(value, checked);
    saving -= 1;
    renderPrepared();

    if (!isDone) {
      problem.textContent = "Dat is niet gelukt. Probeer het nog een keer.";
    }
  }

  function setOpen(value: boolean) {
    isOpen = value;
    panel!.hidden = !value;
    button.setAttribute("aria-expanded", String(value));
  }

  watchTimers(dinner, ({ timers }) => {
    const now = dinner.now();

    for (const row of rows) {
      const { showFrom = 0, showUntil = Infinity } = row.dataset;
      row.hidden = now < Number(showFrom) || now >= Number(showUntil);
    }

    renderTimers(timers, now);

    for (const part of parts) {
      part.hidden = !part.querySelector("li:not([hidden])");
    }
  });

  const unsubscribe = dinner.subscribe((snapshot) => {
    // The answer to an earlier request can be older than this page.
    if ((snapshot.requestedAt ?? 0) >= loaded) {
      prepared = snapshot.prepared;
      renderPrepared();
    }
  });
  document.addEventListener("astro:before-swap", unsubscribe, { once: true });

  for (const box of boxes) {
    box.addEventListener("change", () => {
      void save(box);
    });
  }

  // Some browsers restore the boxes of an earlier visit.
  renderPrepared();
  setOpen(isOpen);
  button.addEventListener("click", () => {
    setOpen(!isOpen);
  });
}
