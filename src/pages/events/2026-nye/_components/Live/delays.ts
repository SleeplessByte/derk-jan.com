import { navigate } from "astro:transitions/client";
import { dinner } from "./live";

/** Load the page again when a host delays a course whose times it shows. */
export function setupDelays() {
  const page = document.querySelector<HTMLElement>("[data-shifts]");

  if (!page) {
    return;
  }

  const shown = Object.entries(
    JSON.parse(page.dataset.shifts!) as Record<string, number>,
  );
  const loaded = Date.now();
  let isLoading = false;

  const unsubscribe = dinner.subscribe(({ shifts, requestedAt }) => {
    // The answer to an earlier request can be older than this page.
    if (isLoading || requestedAt === undefined || requestedAt < loaded) {
      return;
    }

    // The next answer comes soon, and loading now would remove the text.
    if (document.activeElement?.matches("input:not([type=checkbox])")) {
      return;
    }

    if (shown.some(([course, shift]) => shifts[course] !== shift)) {
      isLoading = true;
      void reload();
    }
  });

  document.addEventListener("astro:before-swap", unsubscribe, { once: true });
}

async function reload() {
  const { scrollY } = window;
  const id = document.activeElement?.id;

  await navigate(location.pathname, { history: "replace" });
  scrollTo({ top: scrollY, behavior: "instant" });

  if (id) {
    document.getElementById(id)?.focus({ preventScroll: true });
  }

  const announcement = document.querySelector(".announcement");

  if (announcement) {
    announcement.textContent = "De tijden zijn aangepast.";
  }
}
