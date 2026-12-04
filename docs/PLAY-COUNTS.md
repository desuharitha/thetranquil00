# Public play totals

Everyone can read the totals. Only verified Google accounts can increment them. Guest playback is available, and guest plays do not count.

The player qualifies a play after 30 seconds of actual playback time, or full playback of a recording shorter than 30 seconds. Pause, buffering and seek jumps earn no listening time. Each selected playback or repeat cycle gets a unique event ID.

Each qualifying event runs one Firestore transaction that reads an immutable event receipt, the listener's last-count marker for the track, and the public counter. It creates the receipt, updates the marker and increments the total together. Repeating the same event is a no-op. Rules enforce an increment of one, matching receipts, server timestamps, and a minimum 30-second window per listener and track. Public documents contain a total, an opaque event ID and update time. Listener IDs and receipts are private.

Initial UI subscription reads existing counter documents and then receives changes. Each counted event normally uses three transaction reads and three writes, plus rule evaluation reads and listener deliveries. Transaction retries can add reads. These consume existing Firestore allowances on the project's Blaze plan. Event receipts accumulate over time.

Qualification happens in the browser. These totals are approximate engagement statistics and a modified client can submit fabricated listening events within the rules' limits. A trusted server would be required for stronger verification.

Publish the updated firestore.rules before testing. Sign in, note a total, play for 30 seconds, and confirm the total increases by one in another browser. Seeking to the end, pausing and reloading should not add counts. Verify anonymous writes and counter edits without matching receipts are denied using the Firebase Rules simulator. Automated listening tests do not validate deployed Firestore rules.
