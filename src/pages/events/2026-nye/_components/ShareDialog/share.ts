import { actions } from "astro:actions";

const FAILED =
  "Dat is niet gelukt. Sluit dit venster en probeer het nog een keer.";
const STOP = "Toegang nu intrekken";
const CONFIRM_STOP = "Zeker weten? Trek de toegang voor alle gasten in";

const formatMoment = (moment: number) =>
  new Date(moment).toLocaleString("nl-NL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Amsterdam",
  });

/**
 * Set up the dialog in which the owner shares the event.
 *
 * Runs after every navigation, and only the owner has the dialog.
 */
export function setupShareDialog() {
  const dialog = document.querySelector<HTMLDialogElement>(
    "[data-component='share-dialog']",
  );
  if (!dialog) {
    return;
  }

  const find = <Found extends HTMLElement>(selector: string) =>
    dialog.querySelector<Found>(selector)!;
  const withoutLink = find(".without-link");
  const withLink = find(".with-link");
  const address = find<HTMLInputElement>(".address");
  const message = find(".message");
  const start = find(".start");
  const copy = find(".copy");
  const stop = find(".stop");

  /**
   * Run an action, and show a message when it fails.
   *
   * @param run what to do
   */
  async function attempt(run: () => Promise<void>) {
    message.textContent = "";
    stop.textContent = STOP;
    try {
      await run();
    } catch {
      message.textContent = FAILED;
    }
  }

  async function show(request: ReturnType<typeof actions.dinner.readShare>) {
    const { data, error } = await request;
    if (error) {
      throw error;
    }

    withoutLink.hidden = data !== null;
    withLink.hidden = data === null;

    if (data) {
      find<HTMLImageElement>(".code").src = data.code;
      address.value = data.link;
      find(".end").textContent =
        `De toegang stopt op ${formatMoment(data.expiresAt)}.`;
    }
  }

  function open() {
    withoutLink.hidden = true;
    withLink.hidden = true;
    dialog!.showModal();
    void attempt(() => show(actions.dinner.readShare()));
  }

  start.onclick = () => {
    void attempt(async () => {
      await show(actions.dinner.startShare());
      // The pressed button is gone, and the focus with it.
      copy.focus();
    });
  };

  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(address.value);
      message.textContent = "Gekopieerd.";
    } catch {
      // Some browsers do not allow it, and then the owner can copy it.
      address.select();
      message.textContent = "Kopieer de geselecteerde link.";
    }
  };

  stop.onclick = () => {
    if (stop.textContent !== CONFIRM_STOP) {
      stop.textContent = CONFIRM_STOP;
      return;
    }

    void attempt(async () => {
      const { error } = await actions.dinner.endShare();
      if (error) {
        throw error;
      }
      withLink.hidden = true;
      withoutLink.hidden = false;
      start.focus();
      message.textContent =
        "De link werkt niet meer en de gasten hebben geen toegang meer.";
    });
  };

  find(".close").onclick = () => dialog.close();
  dialog.onclick = ({ target }) => {
    if (target === dialog) {
      dialog.close();
    }
  };

  for (const button of document.querySelectorAll<HTMLElement>(
    "[data-open-share]",
  )) {
    button.onclick = open;
  }
}
