import { CARD_LIBRARY_CONFIG } from './cardLibraryState.js';

export const PAGE_TWO_CARDS_PER_PAGE = 9;
export const PAGE_TWO_MAX_PAGES = 2;
export const PAGE_TWO_MAX_ACTIVE_CARDS = PAGE_TWO_CARDS_PER_PAGE * PAGE_TWO_MAX_PAGES;

export const SOUL_SEA_CATEGORIES = [
  'daoMethods',
  'spells',
  'insights',
  'arts',
  'originInsights',
];

export const STORAGE_BAG_CATEGORIES = ['treasures'];

export const PAGE_TWO_CARD_META = {
  attack: {
    id: 'attack',
    label: '普攻',
    badge: '普攻',
    tone: 'attack',
    maxCount: 1,
    vault: null,
    system: true,
  },
  daoMethods: {
    id: 'daoMethods',
    label: '功法',
    badge: '功法',
    tone: 'daoMethod',
    maxCount: CARD_LIBRARY_CONFIG.daoMethods.slotCapacity,
    vault: 'soulSea',
    vaultLabel: '魂海',
  },
  spells: {
    id: 'spells',
    label: '神通',
    badge: '神通',
    tone: 'spell',
    maxCount: CARD_LIBRARY_CONFIG.spells.slotCapacity,
    vault: 'soulSea',
    vaultLabel: '魂海',
  },
  insights: {
    id: 'insights',
    label: '感悟',
    badge: '感悟',
    tone: 'insight',
    maxCount: CARD_LIBRARY_CONFIG.insights.slotCapacity,
    vault: 'soulSea',
    vaultLabel: '魂海',
  },
  sourceEffect: {
    id: 'sourceEffect',
    label: '道源效果',
    badge: '道源效果',
    tone: 'sourceEffect',
    maxCount: 1,
    vault: null,
    system: true,
  },
  goldenCoreSourceEffect: {
    id: 'goldenCoreSourceEffect',
    label: '金丹道源效果',
    badge: '金丹道源效果',
    tone: 'goldenCoreEffect',
    maxCount: 1,
    vault: null,
    editableTextField: 'goldenCoreSourceEffect',
  },
  daoEffect: {
    id: 'daoEffect',
    label: '大道效果',
    badge: '大道效果',
    tone: 'daoEffect',
    maxCount: 1,
    vault: null,
    system: true,
  },
  arts: {
    id: 'arts',
    label: '秘法',
    badge: '秘法',
    tone: 'art',
    maxCount: CARD_LIBRARY_CONFIG.arts.slotCapacity,
    vault: 'soulSea',
    vaultLabel: '魂海',
  },
  originInsights: {
    id: 'originInsights',
    label: '本源感悟',
    badge: '本源感悟',
    tone: 'originInsight',
    maxCount: CARD_LIBRARY_CONFIG.originInsights.slotCapacity,
    vault: 'soulSea',
    vaultLabel: '魂海',
  },
  treasures: {
    id: 'treasures',
    label: '灵宝',
    badge: '灵宝',
    tone: 'treasure',
    maxCount: CARD_LIBRARY_CONFIG.treasures.slotCapacity,
    vault: 'storageBag',
    vaultLabel: '储物袋',
  },
};

export const BASE_ATTACK_TEXT = '轻巧动作，对近距离 1 名目标造成【核心属性】点伤害';

function mapLibraryEntry(category, card, location) {
  const meta = PAGE_TWO_CARD_META[category];
  return {
    id: card.key || `${category}:${card.name}`,
    key: card.key,
    category,
    badge: meta.badge,
    tone: meta.tone,
    name: card.name || '未命名',
    text: card.text || '',
    manual: Boolean(card.manual),
    location,
    vault: meta.vault,
    vaultLabel: meta.vaultLabel,
    raw: card,
  };
}

export function buildAttackCard(attackBuffs = [], methodName = '') {
  const buffs = (attackBuffs || []).filter((item) => String(item || '').trim());
  const summaryParts = [
    BASE_ATTACK_TEXT,
    ...buffs.map((buff, index) => `法门普攻增益${index === 0 ? '一' : '二'}：${buff}`),
  ];

  return {
    id: 'system:attack',
    key: 'system:attack',
    category: 'attack',
    badge: PAGE_TWO_CARD_META.attack.badge,
    tone: PAGE_TWO_CARD_META.attack.tone,
    name: methodName ? `普通攻击 · ${methodName}` : '普通攻击',
    shortName: '普攻',
    text: summaryParts.join('\n'),
    attackBase: BASE_ATTACK_TEXT,
    attackBuffs: buffs,
    system: true,
    location: 'slot',
  };
}

export function buildPageTwoDeckData({
  current = {},
  texts = {},
  libraryViews = {},
  attackBuffs = [],
} = {}) {
  const slotsOf = (category) => (libraryViews[category]?.slots || [])
    .slice(0, CARD_LIBRARY_CONFIG[category].slotCapacity)
    .map((card) => mapLibraryEntry(category, card, 'slot'));

  const libraryOf = (category) => (libraryViews[category]?.library || [])
    .map((card) => mapLibraryEntry(category, card, 'library'));

  const attackCard = buildAttackCard(attackBuffs, current?.method?.name || '');
  const daoMethods = slotsOf('daoMethods');
  const spells = slotsOf('spells');
  const insights = slotsOf('insights');
  const arts = slotsOf('arts');
  const originInsights = slotsOf('originInsights');
  const treasures = slotsOf('treasures');

  const sourceEffectText = String(current?.source?.effect || '').trim();
  const goldenCoreEffectText = String(
    texts?.goldenCoreSourceEffect || current?.source?.goldenCoreEffect || '',
  ).trim();
  const daoEffectText = String(current?.dao?.effect || '').trim();

  const sourceEffectCard = sourceEffectText ? {
    id: 'system:sourceEffect',
    key: 'system:sourceEffect',
    category: 'sourceEffect',
    badge: '道源效果',
    tone: PAGE_TWO_CARD_META.sourceEffect.tone,
    name: current?.source?.name ? `${current.source.name} · 道源效果` : '道源效果',
    text: sourceEffectText,
    system: true,
    location: 'slot',
  } : null;

  const goldenCoreEffectCard = goldenCoreEffectText ? {
    id: 'system:goldenCoreSourceEffect',
    key: 'system:goldenCoreSourceEffect',
    category: 'goldenCoreSourceEffect',
    badge: '金丹道源效果',
    tone: PAGE_TWO_CARD_META.goldenCoreSourceEffect.tone,
    name: current?.source?.name ? `${current.source.name} · 金丹道源效果` : '金丹道源效果',
    text: goldenCoreEffectText,
    editableTextField: 'goldenCoreSourceEffect',
    location: 'slot',
  } : null;

  const daoEffectCard = daoEffectText ? {
    id: 'system:daoEffect',
    key: 'system:daoEffect',
    category: 'daoEffect',
    badge: '大道效果',
    tone: PAGE_TWO_CARD_META.daoEffect.tone,
    name: current?.dao?.name ? `${current.dao.name} · 大道效果` : '大道效果',
    text: daoEffectText,
    system: true,
    location: 'slot',
  } : null;

  const leadingCards = [
    attackCard,
    ...daoMethods,
    ...spells,
    ...insights,
    ...(sourceEffectCard ? [sourceEffectCard] : []),
    ...(goldenCoreEffectCard ? [goldenCoreEffectCard] : []),
    ...(daoEffectCard ? [daoEffectCard] : []),
  ];

  // When the lower 6 slots (2 秘法, 2 本源感悟, 2 灵宝) are all filled and aligned to
  // the 2nd page's 2nd and 3rd rows, interleave 灵宝 into column 3 to match the reference grid:
  //   Row 2: 秘法1 | 秘法2 | 灵宝1
  //   Row 3: 本源感悟1 | 本源感悟2 | 灵宝2
  const useFullInterleavedTail = (
    leadingCards.length === 12
    && arts.length === 2
    && originInsights.length === 2
    && treasures.length === 2
  );

  const trailingCards = useFullInterleavedTail
    ? [arts[0], arts[1], treasures[0], originInsights[0], originInsights[1], treasures[1]]
    : [...arts, ...originInsights, ...treasures];

  const activeCards = [...leadingCards, ...trailingCards].slice(0, PAGE_TWO_MAX_ACTIVE_CARDS);

  const printPages = [];
  for (let offset = 0; offset < activeCards.length; offset += PAGE_TWO_CARDS_PER_PAGE) {
    printPages.push(activeCards.slice(offset, offset + PAGE_TWO_CARDS_PER_PAGE));
  }
  if (!printPages.length) {
    printPages.push([attackCard]);
  }

  const soulSeaCards = SOUL_SEA_CATEGORIES.flatMap((category) => libraryOf(category));
  const storageBagCards = STORAGE_BAG_CATEGORIES.flatMap((category) => libraryOf(category));

  const categoryCounts = {
    daoMethods: { used: daoMethods.length, max: CARD_LIBRARY_CONFIG.daoMethods.slotCapacity },
    spells: { used: spells.length, max: CARD_LIBRARY_CONFIG.spells.slotCapacity },
    insights: { used: insights.length, max: CARD_LIBRARY_CONFIG.insights.slotCapacity },
    arts: { used: arts.length, max: CARD_LIBRARY_CONFIG.arts.slotCapacity },
    originInsights: { used: originInsights.length, max: CARD_LIBRARY_CONFIG.originInsights.slotCapacity },
    treasures: { used: treasures.length, max: CARD_LIBRARY_CONFIG.treasures.slotCapacity },
    effects: {
      used: [sourceEffectCard, goldenCoreEffectCard, daoEffectCard].filter(Boolean).length,
      max: 3,
    },
  };

  return {
    activeCards,
    printPages,
    soulSeaCards,
    storageBagCards,
    categoryCounts,
    goldenCoreEffectText,
  };
}
