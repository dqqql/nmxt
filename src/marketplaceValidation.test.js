import { describe, expect, it } from 'vitest';
import { validateMarketplaceDraft } from './marketplaceValidation';

describe('marketplace resource validation', () => {
  it('counts newly selectable methods and daos in a card pack', () => {
    expect(validateMarketplaceDraft({
      source: 'third-party',
      resourceType: 'card-pack',
      version: '1.0.0',
      author: '作者',
      description: '新增选项',
      payload: {
        schemaVersion: 1,
        id: 'tests.marketplace-options',
        name: '新选项',
        methods: [{
          name: '示例法门',
          desc: '说明',
          attackBuffs: ['增益'],
          insights: [{ name: '练气·初悟', text: '内容' }],
        }],
        daos: [{ name: '示例大道', desc: '说明', effect: '效果' }],
      },
    })).toMatchObject({ itemCount: 2 });
  });

  it('derives community package metadata and item count from JSON', () => {
    expect(validateMarketplaceDraft({
      source: 'third-party',
      resourceType: 'community',
      version: '1.2',
      author: '手动作者',
      description: '玩家内容',
      payload: {
        name: '散修手札',
        cards: [{ type: '神通', name: '流云指', text: '造成轻度伤害。' }],
      },
    })).toMatchObject({
      name: '散修手札',
      author: '手动作者',
      packageKey: '散修手札',
      version: '1.2',
      itemCount: 1,
      payload: {
        author: '手动作者',
      },
    });
  });

  it('rejects missing versions and invalid catalog metadata', () => {
    expect(() => validateMarketplaceDraft({
      source: 'unknown',
      resourceType: 'community',
      version: '',
      author: '',
      description: '',
      payload: { name: '包', author: '作者', cards: [{ type: '神通', name: '卡', text: '内容' }] },
    })).toThrow(/格式无效/);
  });

  it('uses manually entered version and author instead of card-pack JSON metadata', () => {
    expect(validateMarketplaceDraft({
      source: 'official',
      resourceType: 'card-pack',
      version: '2.5.0',
      author: '后台填写作者',
      description: '',
      payload: {
        schemaVersion: 1,
        id: 'tests.manual-metadata',
        name: '手动元数据测试包',
        resources: [],
      },
    })).toMatchObject({
      status: 'published',
      version: '2.5.0',
      author: '后台填写作者',
      payload: {
        version: '2.5.0',
        author: '后台填写作者',
      },
    });
  });
});
