import {
  DataSet,
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
  pattern,
} from "obscenity";

/**
 * Display-name filter for live rooms. Runs on the server (authoritative) and can run in the
 * browser for instant feedback. Handles l33tspeak, repeated letters and spacing tricks via
 * obscenity's English dataset, plus Hindi/Marathi slang common on campus.
 *
 * Short or name-like words use |word| (whole word only) so real names aren't blocked
 * (e.g. "Gandhi", "Chodankar", "Randi", "Laudable"). Add new terms here when coordinators report one.
 * No filter is perfect — the host should still be able to remove a player.
 */

/** Matched anywhere in the name (distinctive enough to never appear inside a real name). */
const SUBSTRING_TERMS = [
  "chutiya", "chutia", "chootiya", "chutiye", "chutye",
  "madarchod", "maderchod", "madarjaat",
  "behenchod", "bhenchod", "bhanchod", "bahenchod", "behnchod",
  "bhosdike", "bhosdika", "bhosadi", "bhosda", "bhosdi",
  "gandu", "gaandu", "gaand",
  "lavda", "lawda", "lavde", "lawde", "lavdya", "lodu",
  "harami", "haramkhor", "haraamzaade", "haramzade",
  "jhaatu", "jhaat",
  "zavadya", "zhavadya", "zavnya", "zhavnya",
  "bhadwa", "bhadva", "bhadve", "bhadvya", "bhikarchot",
];

/** Matched only as whole words (too short or collide with real names inside longer words). */
const WHOLE_WORD_TERMS = [
  "bc", "mc", "bsdk", "mkc", "bkl", "bkc", "mkb",
  "chod", "chodu", "lund", "gand", "gandya", "randi", "raand", "lauda", "loda", "tatti", "kutiya",
];

/** Real names that contain a blocked English substring. */
const ALLOWED_NAMES = ["dickson", "dickens", "dickinson", "dickey", "hancock", "babcock", "cockburn"];

const dataset = new DataSet<{ originalWord: string }>().addAll(englishDataset);
for (const term of SUBSTRING_TERMS) {
  dataset.addPhrase((p) => p.setMetadata({ originalWord: term }).addPattern(pattern`${term}`));
}
for (const term of WHOLE_WORD_TERMS) {
  dataset.addPhrase((p) => p.setMetadata({ originalWord: term }).addPattern(pattern`|${term}|`));
}
dataset.addPhrase((p) => {
  const phrase = p.setMetadata({ originalWord: "allowed-names" });
  for (const name of ALLOWED_NAMES) phrase.addWhitelistedTerm(name);
  return phrase;
});

const matcher = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });

export function isNameAllowed(name: string): boolean {
  // Also check with separators removed, to catch "b h o s d i k e" and "ch.utiya".
  const squashed = name.replace(/[\s._\-*]+/g, "");
  return !matcher.hasMatch(name) && !matcher.hasMatch(squashed);
}
