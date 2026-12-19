# Sax Studio roadmap

**3.8 release plan.** This update includes the Key Finder name, button feedback and expanded scale practice. The items below are in proposed priority order. Backup and restore is the next requested feature. Later milestones have no committed dates.

## Where things stand

| Area | Available now | Still missing or unverified |
| --- | --- | --- |
| Practice | Guided routines, quizzes, Live Coach, play-along and progress per saxophone | Portable history, longer-term trends and reopening detailed reports |
| Fingerings | Standard written B♭3–F♯6, B♭ alternative, key guide and interactive reverse lookup in Range | Instrument-specific high F♯ setting, optional diagram labels and more verified alternatives |
| Scales and Range | Written and concert keys, scale diagrams, notation, accidentals, range scrubber and connected playback | Independent note length and looping in Range Walker |
| Key Finder | Major and minor estimates, alternative matches, relative-key comparison, saved songs and manual key finding | Broader tests with real recordings, room noise and changing keys |
| Tuner and Beat | Pitch, cents, holds, a live trace and optional visual or audible beat | More checks against a reference tuner with real saxophones |
| Offline use | Installable app, cached instrument samples and a screen-awake control | A clear offline readiness check and recovery for missing samples |

## 1. Review and release 3.8

- [x] Add visible press feedback and persistent selection and playback states.
- [x] Make all 12 written roots and 10 scale types available in Practice. Connect previews, fingerings, three directions and coach rounds.
- [x] Check scale generation and sample availability for all four saxophones. Test browser layouts, stopping playback and saving a completed play-along.
- [ ] Check the installed app on a physical iPhone and iPad. Test rotation, screen timeout, a microphone interruption, a cold offline launch and an upgrade that preserves prior history.
- [x] Obtain approval for 3.8.

## 2. Protect practice history first

### Backup and restore · requested, unbuilt

**Goal** — A player can change browsers or replace a phone without losing the rounds they have backed up. This should work offline without an account.

- [ ] Put **Export backup** and **Restore backup** under Practice → Progress. Show when the last export was created and explain where local data lives.
- [ ] Export a versioned file containing the available round summaries, per-note results, routine lengths for all four instruments, saved songs and their keys and preferences. Exclude microphone audio.
- [ ] Validate the entire file before writing anything. Preview the date range, instruments, record counts and duplicates. Default to merging. Require confirmation before replacing anything.
- [ ] Give rounds stable identifiers. Importing the same file twice must not duplicate practice time. Protect existing records if a file is damaged, unsupported or too large.
- [ ] Define what happens above 300 rounds per instrument before allowing a merge. Never silently discard older sessions. Provide an archive or expand local storage first.

**Acceptance test** — Finish a microphone round, quiz and play-along on different instruments. Export, restore into a fresh browser, close it and reopen it the next day. Compare history, note results and saved songs. Repeat the import, then try a corrupt file. Confirm no duplicates or losses.

**Current limits** — The browser keeps the latest 300 round summaries per instrument for this site. Today resets daily. Progress retains history in the same browser profile and site while storage is intact. The local preview and GitHub Pages have separate histories. Raw audio and the full pitch graphs from the results screen are not saved. A backup cannot reconstruct information that was never retained.

### Optional device sync · proposed separately

- [ ] After restore works, design an opt-in way to share progress between iPhone, iPad and Mac. Decide on a provider, privacy controls and deletion behavior before implementation.
- [ ] Keep offline practice working. Test simultaneous offline rounds on two devices, reconnect in either order, and verify that each round appears once.

## 3. Make each practice session more useful

- [x] **Daily summary.** Track microphone sessions by instrument, show seven days of mic practice, compare scales and review individual pitches. Separate Key Finder listening from personal scores.
- [ ] **Progress over time.** Add 30-day trends and identify notes that repeatedly need work. Include tracked sessions in backup and restore.
- [ ] **Session review.** Open a saved round, see the target and heard notes, and retry the hardest passage. If detailed graphs are saved later, explain the storage cost and include them in backups.
- [ ] **Range Walker.** Add loop boundaries, adjustable note length and rest time. Keep the active note, staff, fingering and sound together on every repeat.
- [ ] **Fingering accuracy.** Add a high F♯ availability setting per instrument, optional key labels and more verified alternate fingerings. Use one tested fingering source across Explorer, reverse lookup, Scales, Tuner and Practice.

## 4. Verify accuracy and offline reliability

- [ ] **Key Finder.** Repeat the classical and Ilaiyaraaja comparisons using the same excerpts and independently checked reference keys where available. Log correct keys, relative-key misses, other misses and uncertain results separately. Keep ambiguous passages unscored. The 804 correct first choices in 864 simulated progressions are a regression baseline only.
- [ ] **Tuner and Live Coach.** Compare real low, middle and high notes against a reference tuner on soprano, alto, tenor and baritone. Check octave errors, quiet attacks, vibrato and background sound.
- [ ] **Offline audio.** Show how many of the 46 samples are ready, retry missing files and verify playback after a failed download, an app update and an offline restart.

## 5. Advanced learning and deferred ideas

- [ ] **Overtones first.** Explain the harmonic series visually. Keep a low-note fingering fixed while guiding voicing and tongue position toward the next pitch.
- [ ] **Altissimo later.** Show multiple instrument-dependent fingerings separately from the standard range, with listening examples and guided exercises.
- **Parked by request** — Carnatic raga recognition and reference material remain outside the active plan.
