# Songs

Song pages are in `src/pages/prototypes/songs/`. They are shared by link only: `noindex`, and not in the sitemap. The lyrics components in `src/components/Lyrics/` are shared with [Gay Café 2026](gay-cafe-2026.md).

## Lyrics

- The components find the audio by `data-target="song"`, so a page has one song.
- The overlay is a visual copy with `aria-hidden`. The transcript is the text alternative (WCAG 1.2.1).
- The page sets the colours `--lyrics-accent`, `--lyrics-ring` and `--lyrics-scrim`. Keep the scrim at 17% lightness or darker, so the dim rows keep 4.5:1 over a white photo.
- Browsers do not show the captions track of an audio element. It is there for the lint rule `media-has-caption`.
- Call `playSong(song)`, not `song.play()`: only the caller of `play()` gets its error, and `playSong` passes it on to the problem report.

## Cover player

- The song downloads at the first play, so a visit without play costs no data. The song then starts after the whole download.
- The tap itself must call `play()` on the `<audio>` element, because Safari gives permission per element. The script removes the sources first, so that `play()` waits for the download.
- The downloaded song is a `<source>`, not `src`: some versions of Safari cannot play a `blob:` URL in `src`. When a source does not play, the browser tries the next one.
- An error on a `<source>` does not bubble, and the `play()` promise then stays pending. Listen for it with a capturing listener.
- `canPlayType` does not promise playback: an iPhone answered `maybe` for an MP3 that it could not play.
- The loading comet must stay inside the card. Clip `.loading`, not `.stage`, or the focus outline of the play button is cut off.

## When a song does not play

An iPhone with iOS 27.2 could not play a song (media error 4). Two changes fixed it, and it is not known which one did, so keep both:

- The AAC is the first source, and the MP3 the second.
- The song's track has `srclang="und"`. On some iPhones with iOS 27.2, media does not load with a captions track in English ([reproduction](https://github.com/t-kigi/video-issue-for-new-iphone-and-iOS27), [video.js issue #9648](https://github.com/videojs/video.js/issues/9648)).

The cover player shows a problem report when a song does not start. Read the iOS version from `Version/` in the user agent, because the number after `iPhone OS` can be an older one.

## Making the AAC version

```sh
ffmpeg -i <song>.mp3 -vn -c:a aac -b:a 160k -movflags +faststart <song>.m4a
```

- `-vn` leaves out the cover image, and `+faststart` lets a stream start at once.
- Keep the MP3 with its ID3 tag, which holds the lyrics and the C2PA manifest (the record of how the song was made).
- Import the file with `?url`, because Astro has no type for `*.m4a`.
- Check that the lyrics still match the sound.

## Making the lyrics

The scripts are in [`src/tools/lyrics/`](../src/tools/lyrics/). They need Docker and an NVIDIA GPU. The image of the `whisper` service is not in this repository: use any image with Python and `faster-whisper`. Run the commands from WSL in that folder, with `LYRICS_WORK=<scratch folder>`.

1. Get the written lyrics. Suno puts them in the ID3 tag: `ffprobe -v error -show_entries format_tags=lyrics-eng -of default=nw=1 <song>.mp3`.
2. Get the rough timing: `docker compose run --rm whisper python3 /tools/transcribe.py /audio/<song>.mp3 /work/song.json large-v3 "<prompt>"`. Whisper often misses the first lines. Transcribe that part as a separate clip, with its written lines as the prompt.
3. Copy a `build-<song>.mjs` script, and give each written line the range of its heard words. Follow what is sung, including repeats. Leave out heard words with a probability near 0.
4. Get the exact timing, because Whisper's words start about 0.3 s early:
   - `ffmpeg -i <song>.mp3 -ar 44100 -ac 2 <scratch>/song.wav`
   - `docker compose run --rm align python3 /tools/align.py /work/song.wav /audio/<song>.lyrics.json`
   - The window of a line must end shortly after the line, or its last word drifts into the next one.
5. Format the JSON with Prettier, and make the captions: `node src/tools/lyrics/build-vtt.mjs <song>.lyrics.json <song>.vtt "<title>"`, from the root of the repository.
6. Clean up with `docker compose down`.

Words are split on spaces, so never join two words with punctuation alone.
