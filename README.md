# Sax Studio 3.8

Key Finder estimates the key of nearby music and lets you explore keys manually. Beat is now inside Tuner. The main PWA entry is index.html. The old sax-studio-standalone.html is a separate historical version.

## Hum a melody

Open Key Finder → Melody. Set 50–150 BPM and tap Record melody. Wait for four clicks, then hum a single line in 4/4. Beat adds optional clicks during the take. Headphones help keep clicks out of the mic. Use a short gap to articulate repeated notes. Tap Stop to see a draft with written pitches, beat counts, rests and fingerings. The first version rounds to eighth notes, trims trailing silence and full empty opening bars, and stops at ten minutes. Slides, background music and loose timing can cause mistakes.

Tap any note or rest to edit it. Play at 100%, 75% or 50%, or loop a range of bars. Possible scales use the existing key profiles and are suggestions for improvising. Save stores concert pitches and rhythm in this browser under Key Finder → Saved. Unsaved takes are replaced on the next successful recording. No voice audio is retained. Export MusicXML downloads the written score for the current sax with its transposition. If needed the melody moves by octaves into standard range. The app reports these changes.

The recording wheel highlights the written pitch, with concert pitch in teal. The trail shows the last 16 accepted notes. Hold a steady note for one entry, or pause briefly to repeat it. After Stop, compare up to three possible written scales and their concert equivalents. Gold highlights notes from the take that fit the selected scale. Short phrases can fit multiple keys. Tap a note and use Trim before or Trim after to keep it as an endpoint. Undo is available immediately after trimming or discarding. Discard never deletes a saved copy. Try again starts a new count-in.

Melody reuses the existing licensed sax samples and offline cache. Run `node tests/melody.cjs` for the transcription, transposition and score checks.

## Import or write sheet music

In **Key Finder → Melody** choose one of these paths.

- **Import MusicXML** reads a local partwise .musicxml, .xml or compressed .mxl file on the device. Files are never sent to a server. The uncompressed score and archive must each fit within 8 MiB. Compressed MXL needs a browser with raw DEFLATE support.
- **Browse scores** opens the [MuseTrainer library](https://musetrainer.github.io/library/) or the [OpenScore Lieder catalogue](https://fourscoreandmore.org/openscore/lieder/). Search for “Ode to Joy” or “Wiegenlied”. Only the selected catalogue and chosen scores are requested over the network. These third-party catalogues may change. OpenScore uses its [published conversion index](https://github.com/OpenScore/Lieder/blob/main/data/corpus_conversion.json). Scores remain with the providers. Check the source edition for reuse terms.
- **New melody** starts on written C4. Pick a pitch or rest and a length, then use **+ Note** to continue. Save to the local library or export a written MusicXML score.

In the preview, select one part, staff and voice. For piano try staff 1. The preview shows the first concert pitch and the note to finger on the current sax. The importer reads the [MusicXML transposition](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/transpose/) before generating written notes. When the file omits transposition it assumes concert pitch. Check **Already written for my sax** only for an unmarked part written for your selected horn. A range warning means the app shifted octaves to make the line playable. Open melody replaces the draft and offers immediate Undo. Save the melody to reopen it offline.

The editor follows one staff and voice, takes the highest note of a chord, and merges ties. MusicXML imports preserve changing meters, pickups and tuplet timing on a grid of 10,080 divisions per quarter. The player uses numeric tempo changes from the selected part, including changes during held notes. Imported tempo is supported from 10 to 360 quarter notes per minute, with 80 BPM as the default. Use the speed selector to scale the entire performance. The recording controls for humming still use 50–150 BPM.

Full playback follows conventional forward and backward repeats, with up to eight passes, and numbered endings. A practice loop plays the chosen bars straight through. Trimming removes repeat routing. Da capo, dal segno and coda jumps are unsupported. Free meter follows the original measure boundaries. The first sounding bar is shown for pieces that open with silent bars.

The sheet shows written key signatures, expression directions, rehearsal marks and playing cues. Chords and Lyrics appear as optional controls when supplied. Chord roots and bass notes transpose for the current sax. Words are reading cues. Tempo changes require numeric markings. Imported piano pedaling, detailed page engraving, instrumental fingering marks and accompaniment are outside the single-line practice view. Octave lines use the encoded note pitches.

The player interprets slurs, staccato, tenuto, accents, sudden dynamics, crescendos and diminuendos. Grace notes borrow time from adjacent notes. Trills, turns and mordents use approximate scale neighbors. Breaths and pauses take time from their marked note. A fermata extends a note or rest to 1.5 times its duration by default. The Holds selector also offers 1× and 2×. This preference stays in the saved melody. Export keeps the fermata symbol, leaving the exact hold length to the receiving player.

Reimport older scores to recover previously discarded notes and markings. Saved drafts remain readable. For a test, open OpenScore Lieder and search for Schubert 839. The vocal line starts in bar 3 at 44 BPM. Bar 6 ends with two groups of three evenly spaced notes. The MuseTrainer piano arrangement starts at 40 BPM and includes later tempo changes.

### Returning to a score

When Safari backgrounds Sax Studio or the audio clock stops, tap **Resume** in Melody to restart from the interrupted note. The next tap can reopen the playback connection without reopening the microphone. If another app still owns audio, pause that app and try again.

The open sheet and playback settings have a temporary recovery copy in this tab’s session storage, when available. Reloading can restore the draft without starting playback. Discard removes that copy. Use **Save** for longer-term storage. Recovery does not store microphone recordings or the original file.

Run `node tests/audio-recovery.mjs` against a local server on port 4173 at /sax-studio/ or pass the base URL as the first argument. The tests simulate browser interruptions. Also check physical devices by switching to another media tab during a phrase, then returning and tapping Resume.

With Playwright, Chrome and WebKit installed, run `node tests/musicxml.mjs` for browser import and round-trip checks.

## Reading while playing

Note names, concert pitches, finger instructions and playback controls scale with the available screen space. On portrait tablets the active Practice round gives the largest text to the target note and the Listen or Play cue. Eight-note exercises display the fingerings in two rows of four during the round. For a microphone-free check, choose Scale practice, Play along and Start play-along.

## Tablet portrait layout

Portrait tablets use bottom navigation across all seven tabs. Above 1100 CSS pixels, the portrait layout stays active when the device reports a coarse pointer such as a touchscreen. This covers wider iPad display settings and zoomed-out Safari pages. Fingerings and Scales pair a larger diagram with written and concert pitch. Range puts the staff beside the scrubber. Key Finder shows the selected scale across one row below the wheel and piano. Tuner pairs the dial with the meter, and Practice places the routine beside its exercise list.

Check Practice on both sides of 1100 CSS pixels, including 1138 × 1464 with touch enabled. The navigation should stay at the bottom and the exercise rows should fill the available height. To check rotation, open Scales, tap Change, rotate to landscape and back, and verify that the key, tempo and direction remain available. Try a complete walk in Range and use Try demo in Key Finder to check positioning with live results. Longer exercises, key guides and additional settings can scroll.

## Sax sound

Open **Sound** (the sliders icon beside the sun) in the top bar. Choose a resonance profile and drag **Reverb** from 0% to 100% while a phrase plays. **Hear A4** previews a written A4 when playback and the mic are idle outside Tuner. Changes apply immediately to all four instruments and are saved in this browser under `sax.sound.v1`. **Reset** restores Studio at 19%.

- **Studio** keeps the original short stereo room. Its reflections begin after 21 ms and fade in about a second.
- **Warm Hall** adds gentle saturation, low-mid warmth, early reflections and a longer fade of about 1.75 seconds.
- **Warm Hall + Resonance** also lets a little of each note ring after release. The sample excites three narrow filters tuned to the sounding pitch and its next two harmonics.

The reverb percentage controls the level of reflections. At 0% the room is silent and the chosen tone and resonance remain. For completely dry notes, choose Studio at 0%. High settings leave extra headroom. Tuner, microphone input and beat clicks bypass the effects. All effects work offline using the same licensed recordings.

## Connected playback

Walk in Fingerings and Range, Play scale in Scales, and Key Finder scale playback use a legato phrase. The first note has a natural attack. Later notes use the sustained sound of the selected instrument, with a 44 ms crossfade centered on the beat and a gradual release on the final note. The player preloads each required sample once and uses the Web Audio clock for note changes and diagram cues. Stop cancels pending playback and fades out active notes. Single-note references, the tuner, metronome and graded practice exercises keep their own timing. Melody adapts transition lengths for fast notes and slurs.

Run `node tests/legato.cjs` to exercise the sample assignments, timing, directions and cancellation with a simulated audio clock. Listen on a real device to check the result.

## Keep the screen on

Tap the sun beside the instrument in any section. Gold means the browser granted a screen wake lock. Tap again to allow normal sleep. The preference is saved locally for this site and browser under `sax.keep-awake.v1` and is off initially. Sax Studio releases the lock in the background and asks for it again on return. A visible interruption or denial turns the control off and displays a retry message. The browser or device can refuse the request to conserve power. This does not change system Auto-Lock settings.

Use HTTPS or localhost. For a Home Screen web app on iPhone or iPad, use iOS or iPadOS 18.4 or newer ([WebKit release notes](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)). Run `node tests/screen-awake.cjs` for lifecycle checks. For a physical test, leave a scale visible past the normal idle timeout, switch apps and return, then check the gold sun and turn it off.

## Microphone input in Tuner, Key Finder and Live Coach

Each microphone start opens a fresh connection using the browser’s default input settings. Tuner and Key Finder show input volume as a soft green fill inside **Stop**. Live Coach uses a separate **Mic level** bar. Both show sound before pitch and key detection. **Quiet** means a weak signal is reaching the app. **Active** can include room noise. **Retry mic** appears only if the microphone fails to start, disconnects or is interrupted. It hides when input resumes. **No signal** can mean a quiet pause. It does not trigger Retry. Retrying starts a fresh scan or tuning session. In Live Coach, Retry mic repeats the current target after a count-in and keeps the earlier notes in the round. During a rest it repeats the rest. Play along leaves the microphone off. If permission was denied, allow microphone access in site settings first.

In Key Finder, a teal **Note heard** shows a prominent concert note while the app listens for a key. When the signal drops or pitches conflict, **Last note** and coral underlines on the piano show the most recent accepted notes. The moving dot follows the current sound. Retained notes do not count toward a key estimate. Reset or begin a new scan to clear them. One sustained note can move the meter without establishing a major or minor key. Play a few chords or a clear melody to see a key estimate in gold.

Run `node tests/microphone.cjs` for simulated input and recovery checks. On iPhone and iPad, check Safari and the installed app separately. Start with a quiet room, hum a steady note in Tuner, try Wait for me and In time in Practice, then use music from a nearby speaker in Key Finder. Check Retry, Stop and switching tabs. No microphone audio is saved.

## Key Finder

Open [Key Finder](http://127.0.0.1:4173/sax-studio/#key-finder) on the computer running the preview. Choose Try demo for a silent G major progression. For real music, choose Listen, allow microphone access and play music aloud nearby. Keep Sax Studio visible. A separate speaker or second device is useful. The app receives only microphone input and does not read a YouTube stream, link or another app’s audio.

- Start with 20 seconds of a clear verse or chorus. Try 8 seconds to follow changes or Whole song to accumulate evidence since starting. Changing windows starts a new analysis. During a scan, **Last match** keeps the previous scale and fingerings visible through gaps or uncertain readings. A different key replaces them after three consecutive matching estimates. Stop freezes the display. Reset clears it.
- The outer wheel shows major keys and the inner wheel shows relative minors. Tap a segment or a match to choose it. The piano shows concert notes. The chart below shows written saxophone fingerings. For example, concert G major becomes A major on B♭ tenor. Listen to a note or scale, open Scales, try pentatonic or send the written scale to Practice. Reference notes reuse the existing instrument samples.
- Manual offers a concert key, a written key signature or possible keys from known concert notes. Save song stores a name and concert key in this browser’s localStorage under `sax.song-keys.v1`. Changing instrument recalculates written notes. Clearing website data clears saved songs. No audio is stored or sent.
- After choosing a key, use **Try** to compare its relative major or minor. For example, C major and A natural minor have the same notes. Tap the first fingering of each scale and listen for which note sounds like a resting place. Choosing a key stops the microphone and leaves recent matches available.
- Key Finder checks for sustained frequencies, isolated spikes and harmonic hum before counting notes. It combines pitch, bass, chords, chord changes and sustained notes before pauses to rank all 24 major and minor keys. A possible home note appears when repeated melodic emphasis stands out. The live filter applies only to Key Finder. Tuner and Practice retain their own pitch detection.
- Whole song keeps aggregate counters and at most 64 recent melody events. The shorter windows discard old evidence. Confidence and scale fit are listening guides, not measured probabilities. Close matches and crowded pitch sets limit confidence. Short notes, quiet or noisy passages, key changes and modal music can still produce ambiguous or incorrect results.

### Checking Key Finder

Run these from the repository with Node.js.

```sh
node tests/song-key.cjs
node tests/song-noise.cjs
node tests/song-accuracy.cjs
node tests/song-accuracy.cjs --inversions
node tests/song-accuracy.cjs --stream
node tests/song-accuracy.cjs --stream --inversions
```

The noise tests cover eight simulated backgrounds, 24 quiet melodies and a pair of relative keys with identical note counts and different phrase endings. Each stress suite uses 432 synthetic chord sequences with clean, detuned, overtone-rich and noisy input. The inversions option varies bass and chord order. The stream option also applies the live filter. Results describe these fixtures only.

For a listening check, select the 8-second window. Play a G major progression, then an A minor progression, each for at least eight seconds. Check the concert and written results at the end of each passage. Repeat with each instrument selected and listen to the first fingering. Test on real devices in the intended space before drawing conclusions about recordings.

| Saxophone | Concert G major | Concert A minor |
| --- | --- | --- |
| B♭ soprano or tenor | A major | B minor |
| E♭ alto or baritone | E major | F♯ minor |

## Beat

Expand Beat in Tuner for tap tempo, 30–240 BPM, 2–7 beats per bar and subdivisions. The visual pulse can run during tuning. Clicks are optional and may be picked up by the microphone. Practice keeps its own timing controls.

## Try the app

Serve the folder over HTTPS or a loopback web server. The review ZIP includes a Mac launcher and a Python 3 server. With the ZIP extracted, run the launcher in the parent directory or run `python3 local_server.py` there. Open [Practice](http://127.0.0.1:4173/sax-studio/#practice). The server binds only to the current machine. For GitHub Pages, the static files in this folder use relative paths. No build, remote API or account is needed. The service worker needs to finish installing online before offline use.

## Responsive layout review

The phone layout pairs the fingering chart with the written note, concert pitch and staff. The diagram, legend and playback controls come before the longer finger descriptions. On tablets the coach sits alongside the exercise. Key Finder → Manual centers the current tile in its scrollable list and offers separate Major and Minor buttons. The short label “Melodic minor ↑” keeps the ascending scale name visible. Key Finder places the wheel beside the chart on tablets and stacks them on narrow screens.

When checking a layout change, try the lowest note, the alternate B♭ fingering, a 13-note chromatic scale and a long scale name. Rotate the screen with scale settings open. Check the bottom navigation, the last item of each scrollable row, keyboard focus in Manual, and Stop during a practice count-in. Small screens may need vertical scrolling for settings and explanations.

## Track practice and daily summary

Turn on **Track practice** in the header. The switch is off by default and remembered in this browser. It never starts the microphone. Green indicates a connected session. Start listening in Tuner, Key Finder or Live Coach. Scales → Practice scale and Range → Practice range open Live Coach with the selected notes. In Tuner, choose a written scale before starting or leave Free play selected.

Open **Dashboard** from the main navigation or use `#dashboard` to move between days and see the last seven days, notes, intonation, holds and the next suggested exercise. Practice → Progress still shows completed exercises and quiz scores. The ring uses your current Today routine length as the goal. Expand Notes played for the pitch and duration of each detected note. Switching horns shows separate histories. A Key Finder entry shows listening time and the last confirmed concert key when available. It never adds personal practice minutes or scores.

- A session requires at least 15 seconds of connected, unmuted mic time. This includes breaths, count-ins and rests. Personal sessions need at least one detected written note between B♭3 and F♯6. The clock starts on connection or when you opt in during a session. Stop, leaving the screen, disconnection or switching tracking off ends the session. Retry starts another interval. The day is the local date the interval began.
- A note needs at least three readings over 120 ms. Same-note gaps up to 160 ms can merge. Each entry contains written pitch, mean cents, duration, pitch spread and any coach target. Count-ins, rests and reference cues do not feed the note list. Pitch by note shows the median offset across events. Steady notes have an average within 10 cents and standard deviation up to 5 cents. The daily report uses fixed limits so changing Tuner sensitivity does not shift the comparison.
- Scale progress compares the selected day's played notes with the latest session for the same written scale before that day. A hit means within 10 cents and matching the prompted note in Coach or belonging to the selected scale in Tuner. This measures played notes, not scale completion. Free play does not infer a scale. Live Coach keeps its own finished-round scoring and saves completed rounds even when tracking is off.
- Storage is local to this browser and site. The preference uses `sax.track.v1`. Sessions use `sax.sessions.v1.<horn>` and retain the latest 300 sessions per instrument or about 18,000 notes, whichever fills first. The newest session stays whole. Clearing site data removes results. Nothing is uploaded. No raw audio is retained.

Run `node tests/tracking.cjs` for session boundaries, note grouping, persistence and daily totals.

## Visual tuner

Open Tuner or use the `#tuner` link. Tap a wheel segment to hear a written reference note using the selected saxophone samples. The − and + buttons beside the note change it one semitone at a time. Sax Studio starts at A4 = 440 Hz. The concert A buttons set 430–450 Hz across all reference playback, Tuner, Live Coach scoring and Key Finder’s live analysis. The setting lasts until the page reloads.

**Match my pitch** keeps the chosen written note and fingering fixed. Allow microphone access, hear the sample, then play when the prompt changes. The audio analyser and session tracking start 250 ms after the playback ends. The center shows the note heard and the target above it. Signed cents show the distance from the target even when you play a different note or octave. The needle and history stop at ±50 cents. Tap **Hear** to restart the comparison or **Stop** to finish. To tune freely, use **Start microphone** instead.

Start microphone listens for one note at a time. In Tuner, both Start microphone and Retry mic open a fresh audio connection using the browser’s default input settings. The middle of the dial shows written and concert pitch. The needle follows pitch immediately. After the initial reading, the label changes between Flat, In tune and Sharp only after 300 ms of consistent feedback. Brief gaps under 400 ms keep the display steady without adding time to your in-tune score. The face smiles inside the selected range and a ring fills over two seconds on the same note. Choose ±20 cents for a wider target, ±10 for the default or ±5 for a tighter target. The graph shows the last eight seconds relative to the nearest note. Time in tune is the share of detected playing time inside the target. Best hold is the longest continuous in-tune stretch on one note. Silence and note changes break a hold. Starting again or changing the target resets these statistics.

The free tuner does not log rounds or record audio. Try demo uses a silent simulated pitch, with no microphone access or practice credit. Tapping the wheel ends listening before playing a reference. Outside the standard written range the tuner can display pitch without a fingering chart.

Run `node tests/tuner.cjs` to check pitch calibration, transposition, note selection and hold measurements.

## Practice

### Guided programs

Go to **Practice → Today**, choose a level, then tap a numbered lesson. Each lesson has its own written notes, suggested tempo and musical goal. The five-minute version uses three exercises. Longer routines include up to eight. All lessons are available from the start.

Each local day brings a fresh routine for your instrument, level and lesson. The first three exercises cover the lesson goal. A note or exercise that needs review can come first. The list and generated phrases stay the same when you leave and return that day. Increasing the time adds exercises to the same list.

Choose **Shuffle** beside **Today’s routine** for a different mix of unfinished exercises. Completed rows keep their places. The button appears when at least two unfinished exercises can be rearranged. Your choice is saved in this browser for the day. Use **New phrase** inside a melody or arpeggio to change just that exercise.

| Program | Lessons | Starting tempos |
| --- | --- | --- |
| Beginner | Steady sound, Your first phrases, Across the octave, Build a chord | 60–68 bpm |
| Intermediate | Wider melodies, A minor by ear, Moving in thirds, Minor pentatonic | 72–84 bpm |
| Advanced | Major sevenths, Minor colors, Dominant sound, Chord changes | 88–104 bpm |

Beginner and Intermediate start in **Wait for me**. Advanced starts in **In time**. Change the tempo or coaching mode on the exercise screen. **Next** carries the selected mode through the routine. **Play along** works without the microphone.

Finish a round of each assigned exercise to mark the lesson complete. This records participation, including ungraded play-alongs. Lesson checkmarks stay when daily exercise counts reset. The app remembers the last lesson in each program, separately for each saxophone in the current browser. Tap **Next lesson** to advance or select any lesson to repeat it. Use **Progress** to see the program and lesson for each guided round. Independent exercises stay in history and do not check off a program. Prior daily results carry over to Beginner lesson 1.

Run `node tests/programs.cjs` to check all 60 lesson and duration combinations, instrument samples and review suggestions.

### Exercises

Choose **Practice → Exercises → Random melody** or **Random arpeggio** for an eight-note phrase. A melody answers a short idea and returns to the home note. Easy uses the first five scale notes and Octave allows a wider melody. Arpeggios use major or minor triads, with an optional major or minor seventh. Each dot below a fingering represents one beat.

Use **Hear phrase** to listen at your tempo. Change the written key or switch between major and natural minor to keep the same pattern and rhythm. **New phrase** gives you a different pattern. Practice it in any Live Coach mode, or reopen a completed phrase from **Progress → History → Play again** on the same device and browser. Tracked sessions contribute to note feedback separately from scale scores.

Run `node tests/phrases.cjs` for patterns, spelling, transposition, shuffle and replay checks. Run `node tests/legato.cjs` to check the timing of one- and two-beat notes.

Choose **Practice → Exercises → Scale practice** for a written scale on the selected saxophone. The same picker is available in the daily scale drill, Scale echo and Scale walk. Choose one of twelve roots, then Major, Minor (natural minor), or More scales for the other eight patterns. The concert root is shown in teal. Up, Down and Up & down set the order for both the preview and Live Coach. Down reverses the displayed pattern, including the ascending melodic minor pattern.

Tap a fingering to hear its note, or choose **Hear scale** for a connected preview at the selected tempo. Stop ends the preview. Only finished rounds enter the exercise log. History records the scale title. A scale opened from Today counts toward the assigned exercise. Run `node tests/practice-scales.cjs` to check the generated notes, spelling, order and sample availability.

Walk stays recessed in Fingerings and Range until playback finishes or stops. Navigation labels keep their selection and keyboard focus indicators without a flash on tap. Reduced motion keeps the inset shading and skips the movement.

- Today offers 5, 10, 15, 30 and 45 minute routines. The default is 15 minutes. One complete round checks off an exercise. Times are suggested practice allocations. Enable repeat rounds for a playing exercise to fill its remaining allocation. The last round finishes in full. The count-in is extra. The quiz runs for ten questions. A completed exercise can be repeated at any time.
- Today looks at the last eight eligible microphone rounds from previous days in the selected lesson. It uses the latest take per exercise and brings the lowest in-tune result under 80% to the front. This simple rule is a suggestion. All exercises remain available.
- Exercises includes long tones, register changes, a fingering quiz, echoes, scales and short phrases. Scales → Practice scale sends the selected written sequence, spelling, direction and tempo to the coach. Practice tempo runs from 30 to 180 bpm.
- Wait for me advances after a sustained match. A wrong pitch shows the detected note and waits. Skip note leaves the target ungraded. The report measures the final hold. In time advances on the beat after a four-click count-in. Play along demonstrates each note and then gives you a turn with the mic off. Headphones reduce sound leaking into the mic in listening exercises.
- Tap a result for the expected fingering, note changes, sound and pitch graph. Practice this part reopens the note with its neighbors at a slower tempo. Progress shows per-note in-tune counts over up to 20 live rounds. Tap a note there for a long-tone drill.

## Measurements and privacy

The tuner and coach share a local time-domain pitch estimator in listening.js. It uses a normalized difference function, a local minimum and fractional-lag interpolation. The app requests audio input only after a microphone action. Stop, navigation, instrument changes and hiding the page release the stream. Late permission grants are discarded. Free tuning can contribute to the daily pitch summary when tracking is enabled.

- Play one note at a time. The estimator measures pitch relative to A440. Tuner and Live Coach adjust for the selected concert A and transpose into written notes for the selected instrument. For B♭ tenor, written G4 sounds concert F3.
- In time evaluates the longest stable pitch run in each note window. At least three readings over 60 ms are needed. Unknown notes are excluded from accuracy, and an entirely unclear take is discarded. Partial results do not finish a routine item.
- A correct note matches the nearest written semitone. In tune also requires the median offset within 20 cents. The shaded band in the graph marks this tolerance. The report trace is relative to the detected note. Hold and pitch variation summarize correct pitches only. Variation measures deviation around each note’s median in cents.
- The time to first stable pitch includes device latency, analysis and a short guard interval. It cannot establish an exact attack time or distinguish early starts. The app does not infer finger placement, breath pressure or embouchure from audio.
- This is a practice aid. Results can vary with room noise, strong harmonics, microphone processing and vibrato. Validate on a physical sax before relying on the numbers.
- No recordings are saved or uploaded. The last 300 round summaries per instrument and the chosen routine length are kept in localStorage for this browser and origin. Clearing browser data clears history. Ungraded play-alongs log guided time separately from microphone accuracy. Count-ins are excluded. Listening and rest intervals count toward guided time. Wait mode credits up to the written length for each turn. Quiz time covers the questions. Interrupted rounds do not count.

## Maintenance

Keep index.html, song-key.css, song-key.js, song-analysis.js, practice.css, practice.js, tracking.css, tracking.js, dashboard.js, listening.js, tuner.js, tuner.css, sw.js, manifest.webmanifest, icons and audio together. Update the cache name in sw.js for each release. Shell installation is mandatory. A failed audio fetch does not prevent installation. A later successful playback fetch restores that sample. No new runtime dependencies were added.

Run `node tests/practice.cjs` for the signal and scoring checks. For release testing, try a direct mic start and a denied permission, Stop before granting, and switching instruments while listening. Check low notes on tenor and baritone, octave crossings, and the highest soprano notes. Compare an installed home-screen launch on iPhone with Safari on iPad and Mac. Reopen offline after one online installation and test each instrument. Simulated audio and desktop browser tests do not replace those physical checks.

## Sample tuning

All playing screens share [MTG Solo Sax](audio/MTG-NOTICE.txt) banks with soft and strong recordings for each saxophone. Each MP3 holds 17 tuned samples every two semitones from written B♭3 through F♯6. Slots last 1.5 seconds, with a sustain loop inside each sample. The current concert A setting applies to every instrument. Melody selects the stronger layer for loud or accented soprano, alto and baritone notes. Reference tones use the soft layer.

Tenor phrases use [Versilian’s recorded vibrato](audio/MTG-NOTICE.txt) throughout. A change in loudness, articulation or tempo keeps the same tenor voice. The player shapes the volume and duration of each note, starting short notes in the sustained part of the recording so the slow attack does not swallow them. Fourteen recordings span concert MIDI 46–76. Pitch shifts of up to two semitones cover the standard written tenor range. Each 3.5 second slot has its own sustain loop. The player falls back to the soft MTG tenor bank if the vibrato bank is unavailable. The service worker caches all nine banks for offline playback.

All four saxophones use a soft entrance, a slight swell and a tapered ending on longer phrases. Individual notes and phrases in Fingerings, Scales, Range, Key Finder (including Melody) and Practice share the selected sound profile and reverb level. The app generates the room response locally, including offline. Tuner references, pitch matching and beat clicks stay dry. The timing of graded exercises is unchanged.

If a bank fails to load, the player falls back to the original audio. For these older samples the player corrects pitch at playback using the signed offsets in `sampleOffsets` in index.html. For each of the 46 original files, measure harmonics 1–9 from 0.15–1.20 s with a Hann window, interpolate spectral peaks near their expected frequencies, then average the cents offsets weighted by peak power. Subtract the offset from the required pitch shift before applying the concert A setting. The two highest alto notes use the more stable 78 sample because the 81 sample drifts during long notes.

Run `node tests/legato.cjs`, `node tests/tuner.cjs` and `node tests/microphone.cjs` for playback rates, target comparison, reference isolation and cancellation. To check the audio itself, render written MIDI 58–90 through the app’s sample player for each saxophone and compare the steady pitches to the expected sounding frequencies. Attacks and vibrato can still vary within a note.

## Audio credits

The existing 46 saxophone MP3s and the TimGM6mb.sf2 SoundFont are unchanged. The included [upstream notice](audio/NOTICE.txt) credits Tim Brechbill and David Bolton and lists GPL version 2 for the SoundFont. The [license text](audio/LICENSE.txt) and the [SoundFont](audio/TimGM6mb.sf2) remain in the source package. The project describes the samples as TimGM6mb-derived. The original MP3 rendering recipe is unavailable. Playback uses the selected horn's samples, pitch-shifted to the desired concert note. Oscillators are used only for metronome clicks.
