# Timers and cooking mode

The timers and the cooking mode belong to the recipes (`src/components/Recipes/`). Where the timers are kept is a separate part, the `TimerStore` in [`timers.ts`](../src/components/Recipes/timers.ts):

- The New Year's dinner shares them between phones, through [`live.ts`](../src/pages/events/2026-nye/_components/Live/live.ts) and the database.
- The public recipes have no store yet, so there `<Timer>` shows only its text. They need a store that keeps the timers on the visitor's phone, a call to `provideTimerStore()`, and a `<TimerBar>`.

The colours of these parts are the `--recipe-*` variables in [`theme.css`](../src/components/Recipes/theme.css). A page can set its own on the root. A button gets its hover and active colour from the class `pressable` in the same file.

## Decisions

- A timer has a unique label per recipe. This stops two cooks from starting the same step twice. Starting it again after its end replaces the finished one.
- A tap on a time in a step starts the timer, and the next tap pauses it. For a time of the clock ("Begin om 18:45"), the next tap stops it: after a pause, it would end later than that time.
- `stopTimer` has `onlyFinished`: a phone can still ring for some seconds after another cook added a minute, and its "Stop" must not remove the timer.
- A hidden page does not ring and sends no requests. When it is shown, it waits for the newest timers before it rings, because somebody may have stopped the alarm.
- The dinner sends the label of a timer as "Verrassing" to guests who may not see its dish yet. A timer without a dish keeps the label that somebody typed.
- A request stops after 10 seconds. After a phone wakes up, an old request can otherwise stay open for minutes.

## Sound

- The alarm is an `<audio>` element, not Web Audio, which the silent switch of an iPhone mutes. The rules for the first tap are in [Songs](songs.md).
- The sound is inside the script as a `data:` URL, so that it also plays without a network. Keep it small. A Content Security Policy then needs `media-src data:`.
- iOS has no vibration, and a locked phone does not ring. Keep one device in the kitchen in cooking mode.
- `alarm.m4a` has three notes between 1.3 and 2.1 kHz with overtones, which small speakers play loudly. The second of silence at its end hides the gap of `loop`. It was made with:

```sh
ffmpeg -f lavfi -i "aevalsrc='(lt(t,1)*lt(mod(t,0.5),0.42))*min(1,mod(mod(t,0.5),0.14)/0.004)*exp(-9*mod(mod(t,0.5),0.14))*0.9*(0.55*sin(2*PI*st(0,1319*pow(2,floor(mod(t,0.5)/0.14)*4/12))*t)+0.35*sin(4*PI*ld(0)*t)+0.2*sin(6*PI*ld(0)*t))':s=24000:d=1.9" -af "alimiter=limit=0.95:level=true" -ac 1 -c:a aac -b:a 40k -movflags +faststart alarm.m4a
```

## Pitfalls

- `<Timer>` must stay on one line in its component, with `prettier-ignore`. Otherwise a space comes before the comma after it.
- Old global styles have a class `.toggle`, and set the margin of list items with `!important`.
- The Screen Wake Lock API is Baseline since March 2025, so it becomes widely available in September 2027. Until then the text about the screen has to stay.
