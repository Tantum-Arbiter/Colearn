// The game picker's half of the sandbox: every catalogue game shelved by subject, whether it
// can be played with what a page already has, and the page's own cards or tap spots recast as
// another game. Works on concept.json's shape, so a recast can be expanded like any other
// challenge and kept in the file as written.

const EVERY_ITEM_ADAPTERS = ['multi_tap_count', 'difference_find'];
const NEEDS = { choose: 'cards', tap_scene: 'spots', sequence: 'cards' };
const NAMES = { cards: 'cards', spots: 'tap spots' };
const SLOT_ROW = { left: 0.28, right: 0.72, y: 0.42, width: 0.11, height: 0.14 };

function pageContent(challenge) {
  const items = challenge?.items ?? [];
  const spots = items.filter((item) => item.hotspot).length;
  const cards = items.filter((item) => item.image).length;
  const kind = spots > 0 && spots >= cards ? 'spots' : cards > 0 ? 'cards' : 'none';
  return { kind, count: kind === 'spots' ? spots : cards, spots, cards };
}

function fit(mechanic, content) {
  const need = NEEDS[mechanic.family];
  if (!need) return { fits: false, reason: 'Cannot be built from cards or tap spots', note: null };
  if (content.kind === 'none') return { fits: false, reason: 'This page has no cards or tap spots yet. Mark spots with Measure', note: null };
  const have = need === 'cards' ? content.cards : content.spots;
  if (have === 0 && need === 'cards') return { fits: false, reason: 'Needs picture cards; this page has tap spots', note: null };
  if (have === 0) return { fits: false, reason: 'Needs tap spots on the painting; this page has cards. Mark spots with Measure', note: null };
  if (have < mechanic.items.min) return { fits: false, reason: `Needs at least ${mechanic.items.min}; this page has ${have}`, note: null };
  const note = have > mechanic.items.max ? `Uses ${mechanic.items.max} of this page's ${have} ${NAMES[need]}` : null;
  return { fits: true, reason: null, note };
}

function slotAt(index, count) {
  const span = SLOT_ROW.right - SLOT_ROW.left - SLOT_ROW.width;
  const x = SLOT_ROW.left + (count === 1 ? span / 2 : (span * index) / (count - 1));
  return { position: { x, y: SLOT_ROW.y }, size: { width: SLOT_ROW.width, height: SLOT_ROW.height } };
}

function gamesForPage(challenge, catalogue) {
  const content = pageContent(challenge);
  const entries = Object.entries(catalogue.mechanics).sort(([a], [b]) => a.localeCompare(b));
  const subjects = Object.entries(catalogue.domains).map(([id, domain]) => ({
    id,
    label: domain.label,
    games: entries
      .filter(([, mechanic]) => mechanic.domain === id)
      .map(([gameId, mechanic]) => ({ id: gameId, name: mechanic.name, family: mechanic.family, feel: mechanic.feel, ...fit(mechanic, content) })),
  }));
  return { current: challenge?.mechanicId ?? null, subjects };
}

function keptItems(items, target, max) {
  const others = items.filter((item) => item.id !== target).slice(0, Math.max(0, max - (items.some((item) => item.id === target) ? 1 : 0)));
  return items.filter((item) => item.id === target || others.includes(item));
}

function keptRungs(byAge, ids) {
  if (!byAge) return undefined;
  const rungs = {};
  for (const [band, rung] of Object.entries(byAge)) {
    if (!Array.isArray(rung.items)) {
      rungs[band] = rung;
      continue;
    }
    const items = rung.items.filter((id) => ids.includes(id));
    if (items.length > 0) rungs[band] = { ...rung, items };
  }
  return rungs;
}

function recast(challenge, mechanicId, catalogue) {
  const mechanic = catalogue.mechanics[mechanicId];
  if (!mechanic) throw new Error(`No game ${mechanicId} in the catalogue`);
  if (challenge?.mechanicId === mechanicId) return challenge;
  const { fits, reason } = fit(mechanic, pageContent(challenge));
  if (!fits) throw new Error(reason);

  const everyItem = EVERY_ITEM_ADAPTERS.includes(mechanic.adapter);
  const guided = mechanic.assessment_mode === 'guided_observable' && !everyItem;
  const all = challenge.items.filter((item) => (NEEDS[mechanic.family] === 'cards' ? item.image : item.hotspot));
  const wanted = all.some((item) => item.id === challenge.target) ? challenge.target : all[0].id;
  const kept = keptItems(all, guided ? wanted : null, mechanic.items.max);
  const items = mechanic.family === 'sequence' ? kept.map((item, index) => (item.hotspot ? item : { ...item, hotspot: slotAt(index, kept.length) })) : kept;
  const ids = items.map((item) => item.id);

  const recastChallenge = {
    mechanicId,
    copy: {
      title: mechanic.name,
      setupLine: mechanic.name,
      instruction: mechanic.name,
      successLine: "That's it.",
      parentPrompt: mechanic.feel,
      hints: [mechanic.name],
    },
    target: guided ? wanted : '',
    items,
  };
  if (mechanic.skills?.[0]) recastChallenge.skillId = mechanic.skills[0];
  if (mechanic.family === 'sequence') {
    recastChallenge.byAge = { '1-2': { gesture: 'tap', items: [ids[0]] }, '2-4': { gesture: 'tap-place', items: ids }, '4+': { gesture: 'tap-place', items: ids } };
  } else {
    const rungs = keptRungs(challenge.byAge, ids);
    if (rungs) recastChallenge.byAge = rungs;
  }
  if (challenge.advanceOnComplete === true && everyItem) recastChallenge.advanceOnComplete = true;
  else if (challenge.stateAfter) recastChallenge.stateAfter = challenge.stateAfter;
  return recastChallenge;
}

function applyTrials(concept, trials, catalogue) {
  const copy = structuredClone(concept);
  for (const [page, mechanicId] of Object.entries(trials)) {
    const target = copy.pages?.[Number(page) - 1];
    if (!target) continue;
    try {
      target.challenge = recast(target.challenge, mechanicId, catalogue);
    } catch {
      // A page edited since the trial began may no longer fit it; the written game stands.
    }
  }
  return copy;
}

module.exports = { gamesForPage, recast, applyTrials, pageContent, slotAt };
