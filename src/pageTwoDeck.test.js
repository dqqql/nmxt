import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARD_LIBRARY_CONFIG, getCardLibraryView } from './cardLibraryState';
import {
  PAGE_TWO_CARDS_PER_PAGE,
  PAGE_TWO_MAX_ACTIVE_CARDS,
  buildPageTwoDeckData,
} from './pageTwoDeckState';

const deckComponentSource = readFileSync(new URL('./PageTwoDeck.jsx', import.meta.url), 'utf8');
const deckCssSource = readFileSync(new URL('./pageTwoDeck.css', import.meta.url), 'utf8');
const styleCssSource = readFileSync(new URL('./style.css', import.meta.url), 'utf8');

const makeCards = (prefix, count) => Array.from({ length: count }, (_, index) => ({
  name: `${prefix}${index + 1}`,
  text: `${prefix}效果${index + 1}`,
}));

function buildViews(pools) {
  return Object.fromEntries(
    Object.keys(CARD_LIBRARY_CONFIG).map((category) => [
      category,
      getCardLibraryView(category, pools[category] || [], {}),
    ]),
  );
}

describe('page two deck and vertical 9-card layout', () => {
  it('enforces the requested slot limits and vault assignments', () => {
    expect(CARD_LIBRARY_CONFIG.daoMethods).toMatchObject({ slotCapacity: 2, libraryTitle: '魂海', vault: 'soulSea' });
    expect(CARD_LIBRARY_CONFIG.spells).toMatchObject({ slotCapacity: 3, libraryTitle: '魂海', vault: 'soulSea' });
    expect(CARD_LIBRARY_CONFIG.insights).toMatchObject({ slotCapacity: 3, libraryTitle: '魂海', vault: 'soulSea' });
    expect(CARD_LIBRARY_CONFIG.arts).toMatchObject({ slotCapacity: 2, libraryTitle: '魂海', vault: 'soulSea' });
    expect(CARD_LIBRARY_CONFIG.originInsights).toMatchObject({ slotCapacity: 2, libraryTitle: '魂海', vault: 'soulSea' });
    expect(CARD_LIBRARY_CONFIG.treasures).toMatchObject({ slotCapacity: 2, libraryTitle: '储物袋', vault: 'storageBag' });
  });

  it('lays out all 18 full cards into two 9-card pages matching the reference diagram', () => {
    const libraryViews = buildViews({
      daoMethods: makeCards('功法', 3),
      spells: makeCards('神通', 4),
      insights: makeCards('感悟', 4),
      arts: makeCards('秘法', 3),
      originInsights: makeCards('本源感悟', 3),
      treasures: makeCards('灵宝', 3),
    });

    const data = buildPageTwoDeckData({
      current: {
        source: { name: '金道源', effect: '道源效果文本' },
        method: { name: '剑修' },
        dao: { name: '杀伐道', effect: '大道效果文本' },
      },
      texts: {
        goldenCoreSourceEffect: '金丹道源效果文本',
      },
      libraryViews,
      attackBuffs: ['增益一文本', '增益二文本'],
    });

    expect(data.activeCards).toHaveLength(PAGE_TWO_MAX_ACTIVE_CARDS);
    expect(data.printPages).toHaveLength(2);
    expect(data.printPages[0]).toHaveLength(PAGE_TWO_CARDS_PER_PAGE);
    expect(data.printPages[1]).toHaveLength(PAGE_TWO_CARDS_PER_PAGE);

    expect(data.printPages[0].map((card) => card.badge)).toEqual([
      '普攻', '功法', '功法',
      '神通', '神通', '神通',
      '感悟', '感悟', '感悟',
    ]);

    expect(data.printPages[1].map((card) => card.badge)).toEqual([
      '道源效果', '金丹道源效果', '大道效果',
      '秘法', '秘法', '灵宝',
      '本源感悟', '本源感悟', '灵宝',
    ]);

    // Overflow cards go to 魂海 (daoMethods, spells, insights, arts, originInsights) and 储物袋 (treasures)
    expect(data.soulSeaCards.map((card) => card.name)).toEqual([
      '功法3', '神通4', '感悟4', '秘法3', '本源感悟3',
    ]);
    expect(data.storageBagCards.map((card) => card.name)).toEqual(['灵宝3']);
  });

  it('auto-compacts cards upwards into a single page when 9 or fewer cards are active', () => {
    const libraryViews = buildViews({
      daoMethods: makeCards('功法', 1),
      spells: makeCards('神通', 2),
      insights: makeCards('感悟', 1),
      arts: makeCards('秘法', 1),
      originInsights: [],
      treasures: makeCards('灵宝', 1),
    });

    const data = buildPageTwoDeckData({
      current: {
        source: { name: '风道源', effect: '风道源效果' },
        dao: { name: '逍遥道', effect: '大道效果' },
      },
      texts: { goldenCoreSourceEffect: '' },
      libraryViews,
      attackBuffs: ['普攻增益一'],
    });

    // 1 attack + 1 daoMethod + 2 spells + 1 insight + 1 sourceEffect + 1 daoEffect + 1 art + 1 treasure = 9 cards
    expect(data.activeCards).toHaveLength(9);
    expect(data.printPages).toHaveLength(1);
    expect(data.printPages[0].map((card) => card.badge)).toEqual([
      '普攻', '功法', '神通', '神通', '感悟', '道源效果', '大道效果', '秘法', '灵宝',
    ]);
  });

  it('uses native sheet styling, two 9-card spreads, and blank-area right-click add menu without top-right buttons', () => {
    expect(deckComponentSource).toContain('className="pdfSheetHeader"');
    expect(deckComponentSource).toContain('配置卡组 (');
    expect(deckComponentSource).toContain('魂海 (');
    expect(deckComponentSource).toContain('储物袋 (');
    expect(deckComponentSource).toContain('openBlankContextMenu');
    expect(deckComponentSource).toContain('选择类型并添加卡片');
    expect(deckComponentSource).toContain('编辑金丹道源效果');
    expect(deckComponentSource).toContain('pageTwoTwoPageSpread');
    expect(deckComponentSource).toContain('pageTwoSpreadGrid');
    expect(deckComponentSource).not.toContain('竖版打印预览');
    expect(deckComponentSource).not.toContain('pageTwoDeckTopActions');
    expect(deckComponentSource).not.toContain('pageTwoAddBtn');

    expect(deckCssSource).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    expect(deckCssSource).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(deckCssSource).toContain('grid-template-rows: repeat(3, minmax(0, 1fr))');
    expect(deckCssSource).toContain('width: 1245px !important');
    expect(deckCssSource).toContain('height: 1760px !important');

    expect(styleCssSource).toContain('@page portrait-cards');
    expect(styleCssSource).toContain('size: A4 portrait');
    expect(styleCssSource).toContain('.printPage.printPage-portrait');
  });
});
