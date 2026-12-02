import { createCardJson } from './cardJsonTransfer.js';
import { getCapacityBonusUnlockIndexes, getSourceCapacityBonusForLabel, getSourceCapacityBonuses } from './sourceCapacityBonuses.js';

const selections = {
  source: ['道源', { sourceAbility: 'abilityOptions', sourceEffect: 'effectOptions', sourceSkill: 'initialSkillOptions', sourceArt: 'initialArtOptions' }],
  method: ['法门', { methodAttackBuff: 'initialAttackBuffOptions', methodTechnique: 'initialTechniqueOptions' }],
  dao: ['大道', { daoEffect: 'effectOptions' }],
};

export const ROOM_TRACK_LAYOUT = {
  正常血量: [6, 4],
  险境血量: [6, 4],
  灵气: [8, 7],
  储物格: [6, 5],
};

function displayCard(card) {
  return { name: card.name, text: card.text || '' };
}

function validateSelection(snapshot, current, key, label, choiceFields) {
  const option = current[key];
  if (snapshot.selections[key] != null && !option) {
    throw new Error(`当前${label}已不可用，请重新选择后投递。`);
  }
  // A saved index can now point to a different pack. An exact resource ID
  // also permits add-on cards offered by the current parent from another pack.
  for (const [choiceKey, optionsKey] of Object.entries(choiceFields)) {
    const choice = snapshot.initialResourceChoices?.[choiceKey];
    const available = option?.[optionsKey]?.some(({ _resourceId }) => _resourceId === choice?._resourceId);
    if (choice?._resourceId && !available) {
      throw new Error(`当前${label}与已选初始资源不匹配，请在车卡器重新选择后投递。`);
    }
  }
}

// The editable archive remains unchanged. Room delivery freezes the values
// already resolved by the sheet, never the option indices or the full catalogs.
export function createRoomDeliveryCard(snapshot, { current, libraryViews, daoMethods, attackBuffs }) {
  const card = JSON.parse(createCardJson(snapshot));
  const pickText = (option, keys) => Object.fromEntries(keys.map((key) => [key, option[key] ?? '']));
  const source = current.source;
  for (const [key, [label, fields]] of Object.entries(selections)) validateSelection(snapshot, current, key, label, fields);
  const tracks = Object.fromEntries(Object.entries(ROOM_TRACK_LAYOUT).map(([label, [solid, ghost]]) => {
    const unlocked = getCapacityBonusUnlockIndexes(snapshot.markStates, `p1-stat-${label}-ghost`, ghost, getSourceCapacityBonusForLabel(source, label));
    const slots = [
      ...Array.from({ length: solid }, (_, i) => !snapshot.markStates?.[`p1-stat-${label}-solid:${i}`]?.ghost),
      ...Array.from({ length: ghost }, (_, i) => unlocked.includes(i) || snapshot.markStates?.[`p1-stat-${label}-ghost:${i}`]?.ghost === false),
    ];
    return [label, slots];
  }));
  const cards = Object.fromEntries(Object.entries(libraryViews).map(([key, view]) => [key, view.slots.map(displayCard)]));
  cards.daoMethods = daoMethods.map(displayCard);
  card.selections = {
    ...card.selections,
    source: source ? {
      ...pickText(source, ['name', 'desc', 'buff', 'ability', 'effect']),
      capacityBonuses: getSourceCapacityBonuses(source),
      skills: source._selectedInitialSkill ? [displayCard(source._selectedInitialSkill)] : [],
      arts: source._selectedInitialArt ? [displayCard(source._selectedInitialArt)] : [],
    } : null,
    method: current.method ? {
      ...pickText(current.method, ['name', 'desc']),
      attackBuffs,
      insights: [],
      qiUpgradeInsights: [],
    } : null,
    dao: current.dao ? {
      ...pickText(current.dao, ['name', 'desc', 'effect', 'effectName', 'keywords', 'resourceTendency']),
      qiMethods: [],
      foundationMethods: [],
    } : null,
  };
  card.roomView = { version: 1, cards, tracks };
  return card;
}
