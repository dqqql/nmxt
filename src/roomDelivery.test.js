import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { daoOptions, methodOptions, sourceOptions, talentPool, punishmentPool } from './data';
import { buildRuntimeOptions, parseCardPackJson } from './cardPackState';
import { getCardLibraryView, createManualCard, createCardKey } from './cardLibraryState';
import { createCardJson } from './cardJsonTransfer';
import { createRoomDeliveryCard } from './roomDelivery';

const fixture = readFileSync(new URL('../public/风道源卡包.json', import.meta.url), 'utf8');
const runtime = buildRuntimeOptions({ source: sourceOptions, method: methodOptions, dao: daoOptions, talentPool, punishmentPool }, [parseCardPackJson(fixture)]);
const source = runtime.source.at(-1);
const windSkill = source.initialSkillOptions[0];
const windArt = source.initialArtOptions[0];
const manual = createManualCard({ name: windSkill.name, text: '手填内容', id: () => 'manual-1' });
const snapshot = {
  selections: { source: 12, method: 10, dao: 10 },
  texts: { name: '试投递' }, attributes: {}, portrait: 'do not send',
  markStates: { 'p1-stat-正常血量-ghost:1': { ghost: false, filled: true } },
  initialResourceChoices: { sourceSkill: windSkill },
};
const current = {
  source: { ...source, effect: '最终选择的道源效果', _selectedInitialSkill: windSkill, _selectedInitialArt: windArt },
  method: { name: '自定义法门', attackBuffs: ['已解锁', '未解锁'] },
  dao: { name: '自定义大道', effect: '最终选择的大道效果' },
};
const views = {
  spells: getCardLibraryView('spells', [windSkill, manual], { locations: { [createCardKey('spells', windSkill)]: 'library' } }),
  arts: getCardLibraryView('arts', [windArt]),
  insights: getCardLibraryView('insights'),
  originInsights: getCardLibraryView('originInsights'),
  treasures: getCardLibraryView('treasures'),
};
const display = { current, libraryViews: views, daoMethods: [], attackBuffs: ['已解锁'] };

it('freezes the actual displayed slots, source effects, unlocked buffs, and health capacity', () => {
  const card = createRoomDeliveryCard(snapshot, display);
  expect(card).not.toHaveProperty('portrait');
  expect(card.selections.source).toMatchObject({
    name: '风道源', effect: '最终选择的道源效果', capacityBonuses: { normalHealth: 1, dangerHealth: 1 },
    skills: [{ name: '疾风弹' }], arts: [{ name: '罡风破路' }],
  });
  expect(card.selections.method).toMatchObject({ name: '自定义法门', attackBuffs: ['已解锁'] });
  expect(card.selections.dao).toMatchObject({ name: '自定义大道', effect: '最终选择的大道效果' });
  expect(card.roomView.cards.spells).toEqual([{ name: '疾风弹', text: '手填内容' }]);
  expect(card.roomView.cards.arts).toMatchObject([{ name: '罡风破路' }]);
  expect(card.roomView.tracks.正常血量).toEqual([true, true, true, true, true, true, true, true, false, false]);
  expect(card.roomView.tracks.险境血量.filter(Boolean)).toHaveLength(7);
  expect(JSON.parse(createCardJson(snapshot)).selections).toEqual({ source: 12, method: 10, dao: 10 });
  expect(snapshot).not.toHaveProperty('roomView');
});

it('serializes official and custom options through the same fields', () => {
  const card = createRoomDeliveryCard({ ...snapshot, selections: { source: 0, method: 0, dao: 0 }, initialResourceChoices: {} }, {
    ...display, current: { source: runtime.source[0], method: runtime.method[0], dao: runtime.dao[0] },
  });
  expect(card.selections.source.name).toBe('金道源');
  expect(card.selections.method.name).toBe('剑修');
  expect(card.selections.dao.name).toBe('修罗之道');
  expect(card.roomView.cards.spells).toEqual([{ name: '疾风弹', text: '手填内容' }]);
});

it('does not send a wrong option when a stored resource no longer matches its parent', () => {
  expect(() => createRoomDeliveryCard(snapshot, { ...display, current: { ...current, source: runtime.source[0] } }))
    .toThrow(/道源与已选初始资源不匹配/);
});
