export function createListenTracker(onQualified) {
  let previous;
  let seconds = 0;
  let covered = 0;
  let counted = false;
  return {
    sample(sample) {
      if (previous?.active && !sample.seeking) {
        const elapsed = Math.max(0, (sample.now - previous.now) / 1000);
        const delta = sample.position - previous.position;
        const rate = previous.rate || 1;
        if (delta >= 0 && delta <= elapsed * rate + 0.5) {
          seconds += Math.min(elapsed, delta / rate);
          covered += delta;
        }
      }
      previous = sample;
      const shortCompletion = sample.ended && sample.duration > 0 && sample.duration < 30
        && covered >= sample.duration - 0.25;
      if (!counted && (seconds >= 30 || shortCompletion)) {
        counted = true;
        onQualified();
      }
    },
  };
}
