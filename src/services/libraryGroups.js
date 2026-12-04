export const LANGUAGES = ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam', 'English'];
export const PERFORMANCE_CATEGORIES = ['Solo', 'Duet', 'Mashup'];
export const CATEGORY_OPTIONS = [...LANGUAGES, ...PERFORMANCE_CATEGORIES];

export function normalizeCategories(values) {
  const labels = new Map();
  for (const value of values) {
    const trimmed = value.trim().slice(0, 40);
    if (!trimmed) continue;
    const canonical = trimmed.toLowerCase() === 'mashups' ? 'Mashup'
      : CATEGORY_OPTIONS.find(option => option.toLowerCase() === trimmed.toLowerCase()) ?? trimmed;
    labels.set(canonical.toLowerCase(), canonical);
  }
  return [...labels.values()].slice(0, 24);
}

export function resolveTrackTags(masterTags, personal) {
  if (personal && !Array.isArray(personal) && Array.isArray(personal.tags)) {
    return normalizeCategories(personal.tags);
  }
  return normalizeCategories([...masterTags, ...(personal ?? [])]);
}

export function groupRecordings(media, kind) {
  const groups = new Map(kind === 'category' ? PERFORMANCE_CATEGORIES.map(label => [label, []]) : []);
  for (const track of media) {
    let labels;
    if (kind === 'album') labels = [track.album?.trim() || 'Unknown album'];
    else if (kind === 'language') {
      labels = normalizeCategories(track.categories ?? []).filter(label => LANGUAGES.includes(label));
      if (!labels.length) labels = [track.language || 'Unclassified'];
    }
    else {
      labels = normalizeCategories(track.categories ?? []).filter(label => PERFORMANCE_CATEGORIES.includes(label));
    }
    for (const label of new Set(labels)) {
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(track);
    }
  }
  return [...groups].map(([title, items]) => ({ title, items }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
