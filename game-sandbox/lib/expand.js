// Expands a short sandbox concept.json into the full Story shape the app's reader mounts,
// so a mock picture and a few authored lines play through the real learning-challenge
// engines. Every default here satisfies scripts/lib/learning-challenges.js; anything the
// concept states explicitly wins over a default.
const { learningChallenges } = require('./colearn');

const TEXT_GROUPS = ['1-2', '2-4', '4-6'];
const BANDS = ['1-2', '2-4', '4+'];
const EVERY_ITEM_ADAPTERS = ['multi_tap_count', 'difference_find'];

function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function ageText(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'object') return value;
  const text = String(value);
  return Object.fromEntries(TEXT_GROUPS.map((group) => [group, { en: text }]));
}

function localized(value) {
  if (value === undefined || value === null) return undefined;
  return typeof value === 'object' ? value : { en: String(value) };
}

function rewriteImage(value, baseUrl, version) {
  if (typeof value !== 'string' || /^https?:\/\//.test(value)) return value;
  return `${baseUrl}/${value.replace(/^\/+/, '')}?v=${version}`;
}

function expandOutcome(outcome, baseUrl, version) {
  if (!outcome) return undefined;
  const expanded = { ...outcome };
  if (outcome.successLine !== undefined) expanded.successLine = ageText(outcome.successLine);
  if (outcome.storyText !== undefined) expanded.storyText = ageText(outcome.storyText);
  if (outcome.tips !== undefined) expanded.tips = outcome.tips.map(ageText);
  if (outcome.stateAfter) expanded.stateAfter = { ...outcome.stateAfter, image: rewriteImage(outcome.stateAfter.image, baseUrl, version) };
  return expanded;
}

function expandItem(item, baseUrl, version) {
  const expanded = { ...item, label: localized(item.label) ?? { en: item.id } };
  if (item.image !== undefined) expanded.image = rewriteImage(item.image, baseUrl, version);
  if (item.outcome) expanded.outcome = expandOutcome(item.outcome, baseUrl, version);
  return expanded;
}

function defaultCopy(challenge) {
  const instruction = challenge.instruction ?? 'Have a try.';
  return {
    title: instruction,
    setupLine: instruction,
    instruction,
    successLine: 'There it is. Lovely.',
    onSkip: 'A friend finished this one together.',
    parentPrompt: instruction,
    hints: [instruction],
  };
}

function expandCopy(challenge) {
  const authored = typeof challenge.copy === 'object' && challenge.copy !== null ? challenge.copy : {};
  const flat = { ...defaultCopy(challenge), ...authored };
  const copy = {};
  for (const field of ['title', 'setupLine', 'instruction', 'successLine', 'onSkip', 'parentPrompt']) copy[field] = ageText(flat[field]);
  copy.hints = (flat.hints ?? []).map(ageText);
  return copy;
}

function expandByAge(challenge, itemIds) {
  const whole = { gesture: challenge.gesture ?? 'tap', items: itemIds };
  const authored = challenge.byAge ?? {};
  return Object.fromEntries(BANDS.map((band) => [band, authored[band] ? { ...whole, ...authored[band] } : { ...whole }]));
}

function expandChallenge(challenge, storyId, pageNumber, { baseUrl, version, catalogue }) {
  const mechanic = catalogue?.mechanics?.[challenge.mechanicId];
  const items = (challenge.items ?? []).map((item) => expandItem(item, baseUrl, version));
  const adapter = challenge.adapter ?? mechanic?.adapter ?? 'find_object';
  const assessmentMode = challenge.assessmentMode ?? mechanic?.assessment_mode ?? 'guided_observable';
  const expanded = {
    challengeId: `${storyId}-${pageNumber}-challenge`,
    briefInteractionId: `SBX-${storyId}-I${pageNumber}`,
    mechanicId: challenge.mechanicId ?? 'SBX',
    family: challenge.family ?? mechanic?.family ?? 'tap_scene',
    adapter,
    assessmentMode,
    audioDependent: challenge.audioDependent ?? mechanic?.audio_dependent ?? false,
    domain: challenge.domain ?? mechanic?.domain ?? 'creative',
    skillId: challenge.skillId ?? '',
    copy: expandCopy(challenge),
    items,
    target: challenge.target ?? (EVERY_ITEM_ADAPTERS.includes(adapter) || assessmentMode !== 'guided_observable' ? '' : items[0]?.id ?? ''),
    byAge: expandByAge(challenge, items.map((item) => item.id)),
    allowSkip: challenge.allowSkip ?? true,
    isMusicGate: challenge.isMusicGate ?? false,
  };
  for (const passthrough of ['advanceOnComplete', 'fallbackElementId']) {
    if (challenge[passthrough] !== undefined) expanded[passthrough] = challenge[passthrough];
  }
  if (challenge.stateAfter) expanded.stateAfter = { ...challenge.stateAfter, image: rewriteImage(challenge.stateAfter.image, baseUrl, version) };
  return expanded;
}

function expandPage(page, storyId, pageNumber, options) {
  const expanded = {
    id: `${storyId}-${pageNumber}`,
    pageNumber,
    type: 'story',
    backgroundImage: rewriteImage(page.image, options.baseUrl, options.version),
    text: page.text ?? '',
    localizedText: ageText(page.text ?? ''),
  };
  if (page.challenge) {
    expanded.interactionType = 'learning_challenge';
    expanded.learningChallenge = expandChallenge(page.challenge, storyId, pageNumber, options);
  }
  return expanded;
}

// The reader's page model counts pages[0] as the cover (reading-progress.ts
// readablePages), so a concept's page N sits at index N behind a cover entry,
// exactly as every real story-data.json is laid out.
function coverPage(concept, storyId, options) {
  const image = concept.cover ?? concept.pages?.[0]?.image;
  return {
    id: `${storyId}-cover`,
    pageNumber: 0,
    type: 'cover',
    backgroundImage: rewriteImage(image, options.baseUrl, options.version),
    text: concept.title ?? storyId,
    localizedText: ageText(concept.title ?? storyId),
  };
}

function expandConcept(concept, options) {
  const storyId = concept.id ?? slugify(concept.title ?? 'sandbox-concept');
  const pages = [
    coverPage(concept, storyId, options),
    ...(concept.pages ?? []).map((page, index) => expandPage(page, storyId, index + 1, options)),
  ];
  const story = {
    id: storyId,
    title: concept.title ?? storyId,
    localizedTitle: { en: concept.title ?? storyId },
    category: concept.category ?? 'learning',
    coverImage: pages[0].backgroundImage,
    isAvailable: true,
    displayFit: 'cover',
    pageCount: pages.length,
    pages,
  };
  return { story };
}

// Advisory only: the sandbox plays whatever it is given; problems come back as messages.
// The cadence rules are for finished books, so a story without an ageRange keeps that
// check quiet apart from one known notice, dropped here.
function conceptWarnings(story, catalogue) {
  const { errors, warnings } = learningChallenges().validateLearningChallenges(story, catalogue, { languages: ['en'] });
  return [...errors, ...warnings].filter((message) => !message.includes('ageRange'));
}

module.exports = { expandConcept, conceptWarnings, rewriteImage, slugify };
