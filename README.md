# Sax Studio 3.6

Song Key combines microphone-based key estimation and the manual Key Finder. Beat is now inside Tuner. The main PWA entry is index.html. The old sax-studio-standalone.html is a separate historical version.

## Connected playback

Walk in Fingerings and Range, Play scale in Scales, and Song Key scale playback use a legato phrase. The first note has a natural attack. Later notes use the sustained sound of the selected instrument, with a 44 ms crossfade centered on the beat and a gradual release on the final note. The player preloads each required sample once and uses the Web Audio clock for note changes and diagram cues. Stop cancels pending playback and fades out active notes. Single-note references, the tuner, metronome and graded practice exercises keep their own timing. The sample library and licenses are unchanged.

Run `node tests/legato.cjs` to exercise the sample assignments, timing, directions and cancellation with a simulated audio clock. Listen on a real device to check the result.

## Keep the screen on

Tap the sun beside the instrument in any section. Gold means the browser granted a screen wake lock. Tap again to allow normal sleep. The preference is saved locally for this site and browser under `sax.keep-awake.v1` and is off initially. Sax Studio releases the lock in the background and asks for it again on return. A visible interruption or denial turns the control off and displays a retry message. The browser or device can refuse the request to conserve power. This does not change system Auto-Lock settings.

Use HTTPS or localhost. For a Home Screen web app on iPhone or iPad, use iOS or iPadOS 18.4 or newer ([WebKit release notes](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)). Run `node tests/screen-awake.cjs` for lifecycle checks. For a physical test, leave a scale visible past the normal idle timeout, switch apps and return, then check the gold sun and turn it off.

## Song Key

Open [Song Key](http://127.0.0.1:4173/sax-studio/#song-key) on the computer running the preview. Choose Try demo for a silent G major progression. For real music, choose Listen, allow microphone access and play music aloud nearby. Keep Sax Studio visible. A separate speaker or second device is useful. The app receives only microphone input and does not read a YouTube stream, link or another app’s audio.

- Start with 20 seconds of a clear verse or chorus. Try 8 seconds to follow changes or Whole song to accumulate evidence since starting. Changing windows starts a new analysis. Stop freezes the display. Reset clears it.
- The outer wheel shows major keys and the inner wheel shows relative minors. Tap a segment or a match to choose it. The piano shows concert notes. The chart below shows written saxophone fingerings. For example, concert G major becomes A major on B♭ tenor. Listen to a note or scale, open Scales, try pentatonic or send the written scale to Practice. Reference notes reuse the existing instrument samples.
- Manual offers a concert key, a written key signature or possible keys from known concert notes. Save song stores a name and concert key in this browser’s localStorage under `sax.song-keys.v1`. Changing instrument recalculates written notes. Clearing website data clears saved songs. No audio is stored or sent.
- The detector in song-analysis.js estimates tuning offset, reduces noise and overtones and weighs pitch classes, bass, chord tones and chord changes across all 24 major and minor keys. Whole song uses fixed-size counters. The confidence and scale-fit indicators are heuristic scores. They cannot establish the true key. Relative keys, modal music, percussion, key changes and short excerpts can be ambiguous. Compare alternatives by ear.

Run `node tests/song-key.cjs`, `node tests/song-accuracy.cjs` and `node tests/song-accuracy.cjs --inversions` from the repository. The two deterministic 432-case stress suites simulate clean, detuned, overtone-rich and noisy chord sequences. The second varies bass and chord order. Results describe synthetic fixtures only. Test live playback on physical devices before drawing conclusions about real recordings.

## Beat

Expand Beat in Tuner for tap tempo, 30–240 BPM, 2–7 beats per bar and subdivisions. The visual pulse can run during tuning. Clicks are optional and may be picked up by the microphone. Practice keeps its own timing controls.

## Try the app

Serve the folder over HTTPS or a loopback web server. The review ZIP includes a Mac launcher and a Python 3 server. With the ZIP extracted, run the launcher in the parent directory or run `python3 local_server.py` there. Open [Practice](http://127.0.0.1:4173/sax-studio/#practice). The server binds only to the current machine. For GitHub Pages, the static files in this folder use relative paths. No build, remote API or account is needed. The service worker needs to finish installing online before offline use.

## Responsive layout review

The phone layout pairs the fingering chart with the written note, concert pitch and staff. The diagram, legend and playback controls come before the longer finger descriptions. On tablets the coach sits alongside the exercise. Song Key → Manual centers the current tile in its scrollable list and offers separate Major and Minor buttons. The short label “Melodic minor ↑” keeps the ascending scale name visible. Song Key places the wheel beside the chart on tablets and stacks them on narrow screens.

When checking a layout change, try the lowest note, the alternate B♭ fingering, a 13-note chromatic scale and a long scale name. Rotate the screen with scale settings open. Check the bottom navigation, the last item of each scrollable row, keyboard focus in Manual, and Stop during a practice count-in. Small screens may need vertical scrolling for settings and explanations.

## Visual tuner

Open Tuner or use the `#tuner` link. Tap a wheel segment to hear a written reference note using the selected saxophone samples. The − and + buttons beside the note change it one semitone at a time. The concert A buttons adjust the tuner from 430 to 450 Hz. Practice remains at A4 = 440 Hz. Settings last until the page reloads.

Start microphone listens for one note at a time. The middle of the dial shows written and concert pitch. The face smiles inside the selected range and a ring fills over two seconds on the same note. Choose ±20 cents for a wider target, ±10 for the default or ±5 for a tighter target. The graph shows the last eight seconds relative to the nearest note. Time in tune is the share of detected playing time inside the target. Best hold is the longest continuous in-tune stretch on one note. Silence and note changes break a hold. Starting again or changing the target resets these statistics.

The free tuner does not log rounds or record audio. Try demo uses a silent simulated pitch, with no microphone access or practice credit. Playing a reference ends listening so the app cannot grade its own sound. Outside the standard written range the tuner can display pitch without a fingering chart.

Run `node tests/tuner.cjs` to check pitch calibration, transposition, note selection and hold measurements.

## Practice

- Today offers 5, 10, 15, 30 and 45 minute routines. The default is 15 minutes. One complete round checks off an exercise. Times are suggested practice allocations. Enable repeat rounds for a playing exercise to fill its remaining allocation. The last round finishes in full. The count-in is extra. The quiz runs for ten questions. A completed exercise can be repeated at any time.
- Today looks at the last eight microphone rounds in eligible routine exercises from previous days. It uses the latest take per exercise and brings the lowest in-tune result under 80% to the front. This simple rule is a suggestion. All exercises remain available.
- Exercises includes long tones, register changes, a fingering quiz, echoes, scales and short phrases. Scales → Practice scale sends the selected written sequence, spelling, direction and tempo to the coach. Practice tempo runs from 30 to 180 bpm.
- Wait for me advances after a sustained match. A wrong pitch shows the detected note and waits. Skip note leaves the target ungraded. The report measures the final hold. In time advances on the beat after a four-click count-in. Play along demonstrates each note and then gives you a turn with the mic off. Headphones reduce sound leaking into the mic in listening exercises.
- Tap a result for the expected fingering, note changes, sound and pitch graph. Practice this part reopens the note with its neighbors at a slower tempo. Progress shows per-note in-tune counts over up to 20 live rounds. Tap a note there for a long-tone drill.

## Measurements and privacy

The tuner and coach share a local time-domain pitch estimator in listening.js. It uses a normalized difference function, a local minimum and fractional-lag interpolation. The app requests audio input only after a microphone action. Stop, navigation, instrument changes and hiding the page release the stream. Late permission grants are discarded. Free tuning is ungraded.

- Play one note at a time. The estimator assumes A4 = 440 Hz and transposes concert pitch into written notes for the selected instrument. For B♭ tenor, written G4 sounds concert F3.
- In time evaluates the longest stable pitch run in each note window. At least three readings over 60 ms are needed. Unknown notes are excluded from accuracy, and an entirely unclear take is discarded. Partial results do not finish a routine item.
- A correct note matches the nearest written semitone. In tune also requires the median offset within 20 cents. The shaded band in the graph marks this tolerance. The report trace is relative to the detected note. Hold and pitch variation summarize correct pitches only. Variation measures deviation around each note’s median in cents.
- The time to first stable pitch includes device latency, analysis and a short guard interval. It cannot establish an exact attack time or distinguish early starts. The app does not infer finger placement, breath pressure or embouchure from audio.
- This is a practice aid. Results can vary with room noise, strong harmonics, microphone processing and vibrato. Validate on a physical sax before relying on the numbers.
- No recordings are saved or uploaded. The last 300 round summaries per instrument and the chosen routine length are kept in localStorage for this browser and origin. Clearing browser data clears history. Ungraded play-alongs log guided time separately from microphone accuracy. Count-ins are excluded. Listening and rest intervals count toward guided time. Wait mode credits up to the written length for each turn. Quiz time covers the questions. Interrupted rounds do not count.

## Maintenance

Keep index.html, song-key.css, song-key.js, song-analysis.js, practice.css, practice.js, listening.js, tuner.js, tuner.css, sw.js, manifest.webmanifest, icons and audio together. Update the cache name in sw.js for each release. Shell installation is mandatory. A failed audio fetch does not prevent installation. A later successful playback fetch restores that sample. No new runtime dependencies were added.

Run `node tests/practice.cjs` for the signal and scoring checks. For release testing, try a direct mic start and a denied permission, Stop before granting, and switching instruments while listening. Check low notes on tenor and baritone, octave crossings, and the highest soprano notes. Compare an installed home-screen launch on iPhone with Safari on iPad and Mac. Reopen offline after one online installation and test each instrument. Simulated audio and desktop browser tests do not replace those physical checks.

## Audio credits

The existing 46 saxophone MP3s and the TimGM6mb.sf2 SoundFont are unchanged. The included [upstream notice](audio/NOTICE.txt) credits Tim Brechbill and David Bolton and lists GPL version 2 for the SoundFont. The [license text](audio/LICENSE.txt) and the [SoundFont](audio/TimGM6mb.sf2) remain in the source package. The project describes the samples as TimGM6mb-derived. The original MP3 rendering recipe is unavailable. Playback uses the selected horn's samples, pitch-shifted to the desired concert note. Oscillators are used only for metronome clicks.
