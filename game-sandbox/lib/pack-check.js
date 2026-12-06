// Checks a game-pack manifest the way lib/expand checks a story concept: every reference
// must resolve (layers, states, starts, zones, sounds, reactions, stage goals), and with a
// pack directory given, every file the manifest names must exist on disk. Returns a list of
// problems; an empty list means the pack is sound.
const fs = require('node:fs');
const path = require('node:path');

const CROPS = ['phone', 'tablet'];
const BANDS = ['1-2', '2-4', '4+'];
const MOVES = ['bob', 'turn', 'hum', 'nod', 'cheer'];

function fileProblems(manifest, dir, problems) {
  const files = new Set([manifest.cover]);
  for (const crop of CROPS) {
    for (const layer of manifest.art?.[crop]?.layers ?? []) files.add(layer.file);
  }
  for (const sound of Object.values(manifest.sounds ?? {})) files.add(sound.file);
  for (const file of files) {
    if (typeof file !== 'string' || !fs.existsSync(path.join(dir, file))) problems.push(`file missing on disk: ${file}`);
  }
}

function packProblems(manifest, dir) {
  const problems = [];
  const objects = manifest.objects ?? [];
  const byId = new Map(objects.map((object) => [object.id, object]));
  const zones = manifest.zones ?? [];
  const zoneIds = new Set(zones.map((zone) => zone.id));
  const sounds = new Set(Object.keys(manifest.sounds ?? {}));
  const reactions = manifest.host?.reactions ?? {};

  for (const crop of CROPS) {
    const art = manifest.art?.[crop];
    if (!art) {
      problems.push(`no ${crop} art`);
      continue;
    }
    const layerIds = new Set(art.layers.map((layer) => layer.id));
    for (const object of objects) {
      for (const [state, layerId] of Object.entries(object.layerByState ?? {})) {
        if (!layerIds.has(layerId)) problems.push(`${crop}: ${object.id} state "${state}" points at no layer: ${layerId}`);
      }
      if (object.placeable && !art.starts?.[object.id]) problems.push(`${crop}: placeable ${object.id} has no start frame`);
    }
    for (const zone of zones) {
      if (!art.zones?.[zone.id]) problems.push(`${crop}: zone ${zone.id} has no frame in the art`);
    }
  }

  for (const object of objects) {
    if (!(object.initial in (object.layerByState ?? {}))) problems.push(`${object.id} starts in a state it has not got: ${object.initial}`);
    for (const zoneId of object.placeable?.zones ?? []) {
      if (!zoneIds.has(zoneId)) problems.push(`${object.id} is placeable into an unknown zone: ${zoneId}`);
    }
  }

  if (!byId.has(manifest.host?.objectId)) problems.push(`the host is not an object: ${manifest.host?.objectId}`);
  for (const [name, reaction] of Object.entries(reactions)) {
    if (!MOVES.includes(reaction.move)) problems.push(`reaction ${name} uses an unknown move: ${reaction.move}`);
    if (reaction.sound !== undefined && !sounds.has(reaction.sound)) problems.push(`reaction ${name} plays an unknown sound: ${reaction.sound}`);
  }

  const checkRules = (rules, where) => {
    for (const rule of rules ?? []) {
      const trigger = rule.when ?? {};
      const subject = trigger.tap ?? trigger.hold;
      if (subject !== undefined && !byId.has(subject)) problems.push(`${where}: a rule touches an unknown object: ${subject}`);
      const zone = trigger.dropInto?.zone ?? trigger.countEquals?.zone;
      if (zone !== undefined && !zoneIds.has(zone)) problems.push(`${where}: a rule watches an unknown zone: ${zone}`);
      for (const effect of rule.then ?? []) {
        if ('play' in effect && !sounds.has(effect.play)) problems.push(`${where}: a rule plays an unknown sound: ${effect.play}`);
        if ('react' in effect && !(effect.react in reactions)) problems.push(`${where}: a rule asks for an unknown reaction: ${effect.react}`);
        if ('set' in effect) {
          const target = byId.get(effect.set);
          if (!target) problems.push(`${where}: a rule sets an unknown object: ${effect.set}`);
          else if (!(effect.state in (target.layerByState ?? {}))) problems.push(`${where}: ${effect.set} has no state "${effect.state}"`);
        }
      }
    }
  };
  checkRules(manifest.rules, 'pack rules');

  const placeableKinds = new Map();
  for (const object of objects) {
    if (object.placeable && object.kind) placeableKinds.set(object.kind, (placeableKinds.get(object.kind) ?? 0) + 1);
  }
  for (const mission of manifest.missions ?? []) {
    checkRules(mission.rules, `mission ${mission.id}`);
    for (const band of BANDS) {
      const aged = mission.byAge?.[band];
      if (!aged) {
        problems.push(`mission ${mission.id} has no ${band} band`);
        continue;
      }
      let previous = 0;
      for (const stage of aged.stages ?? []) {
        let total = 0;
        for (const [kind, wanted] of Object.entries(stage.goal ?? {})) {
          const have = placeableKinds.get(kind) ?? 0;
          if (have === 0) problems.push(`mission ${mission.id} (${band}): a stage asks for an unknown kind: ${kind}`);
          else if (wanted > have) problems.push(`mission ${mission.id} (${band}): a stage asks for ${wanted} ${kind} but only ${have} exist`);
          total += wanted;
        }
        if (total < previous) problems.push(`mission ${mission.id} (${band}): stage goals go backwards (${total} after ${previous})`);
        previous = total;
      }
    }
  }

  if (dir) fileProblems(manifest, dir, problems);

  return problems;
}

module.exports = { packProblems };
