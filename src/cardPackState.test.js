import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { daoOptions, methodOptions, punishmentPool, sourceOptions, talentPool } from './data';
import {
  CardPackValidationError,
  buildRuntimeOptions,
  parseCardPackJson,
  removeCardPack,
  upsertCardPack,
} from './cardPackState';

const baseOptions = {
  source: sourceOptions,
  method: methodOptions,
  dao: daoOptions,
  talentPool,
  punishmentPool,
};
const validPack = {
  schemaVersion: 1,
  id: 'tests.fire-pack',
  name: '火焰扩展',
  version: '1.0.0',
  resources: [{
    id: 'fire-skill',
    parent: { kind: 'source', name: '火道源' },
    type: 'skill',
    realm: 'qi-middle',
    acquisition: 'realm-choice',
    name: '流火术',
    text: '测试效果',
  }],
};

describe('card pack state', () => {
  it('imports a new source as a selectable option with its initial cards', () => {
    const pack = parseCardPackJson(JSON.stringify({
      schemaVersion: 1,
      id: 'tests.wind-source',
      name: '风道源',
      version: '1.0.0',
      sources: [{
        name: '风道源',
        desc: '风过留痕，轻灵飘逸。',
        buff: '正常与险境血量格+1',
        capacityBonuses: { normalHealth: 1, dangerHealth: 1 },
        ability: '操控风元素气流。',
        effect: '朔风返身：闪避具有优势。',
        skills: [{ name: '疾风弹', text: '对目标造成伤害。' }],
        arts: [{ name: '罡风破路', text: '对多个目标造成伤害。' }],
      }],
    }), { baseOptions });

    const runtime = buildRuntimeOptions(baseOptions, [pack]);
    const source = runtime.source.find((entry) => entry.name === '风道源');
    expect(pack.sources).toHaveLength(1);
    expect(source).toMatchObject({ _packId: 'tests.wind-source', capacityBonuses: { normalHealth: 1, dangerHealth: 1 } });
    expect(source.initialSkillOptions[0]).toMatchObject({ name: '疾风弹', _packId: 'tests.wind-source' });
    expect(source.initialArtOptions[0]).toMatchObject({ name: '罡风破路', _packId: 'tests.wind-source' });
  });

  it('imports new methods and daos with the same progression pools as built-in options', () => {
    const pack = parseCardPackJson(JSON.stringify({
      schemaVersion: 1,
      id: 'tests.new-paths',
      name: '新法门大道',
      version: '1.0.0',
      methods: [{
        name: '风行法',
        desc: '借风修行。',
        attackBuffs: ['风刃增益', '风势增益'],
        insights: [
          { name: '练气·御风', text: '练气感悟。' },
          { name: '筑基·驭空', text: '筑基感悟。' },
        ],
        originInsights: [{ name: '练气本源·听风', text: '本源感悟。' }],
        techniques: { qi: { name: '轻身术', text: '练气技艺。' } },
      }],
      daos: [{
        name: '长风之道',
        desc: '随风而行。',
        effectName: '长风不息',
        effect: '大道效果。',
        qiMethods: [{ name: '乘风诀', text: '练气功法。' }],
        foundationMethods: [{ name: '御空诀', text: '筑基功法。' }],
      }],
      resources: [{
        id: 'extra-insight',
        parent: { kind: 'method', name: '风行法' },
        type: 'insight',
        realm: 'qi-late',
        acquisition: 'realm-choice',
        name: '练气·逐风',
        text: '额外感悟。',
      }],
    }), { baseOptions });
    const runtime = buildRuntimeOptions(baseOptions, [pack]);
    const method = runtime.method.find((entry) => entry.name === '风行法');
    const dao = runtime.dao.find((entry) => entry.name === '长风之道');

    expect(pack.methods).toHaveLength(1);
    expect(pack.daos).toHaveLength(1);
    expect(method.initialAttackBuffOptions[0]).toMatchObject({ text: '风刃增益', _packId: pack.id });
    expect(method.foundationAttackBuffOptions[0]).toMatchObject({ text: '风势增益', _packId: pack.id });
    expect(method.initialTechniqueOptions[0]).toMatchObject({ name: '轻身术', _packId: pack.id });
    expect(method.techniques.qi).toMatchObject({ name: '轻身术', _packId: pack.id });
    expect(method.insights[0]).toMatchObject({ name: '练气·御风', _packId: pack.id });
    expect(method.originInsights[0]).toMatchObject({ name: '练气本源·听风', _packId: pack.id });
    expect(method.packQiInsights[0]).toMatchObject({ name: '练气·逐风', _packId: pack.id });
    expect(dao.effectOptions[0]).toMatchObject({ name: '长风不息', _packId: pack.id });
    expect(dao.qiMethods[0]).toMatchObject({ name: '乘风诀', _packId: pack.id });
    expect(dao.foundationMethods[0]).toMatchObject({ name: '御空诀', _packId: pack.id });
  });

  it('rejects new method and dao names that conflict with built-in options', () => {
    const method = { name: methodOptions[0].name, desc: '重名', attackBuffs: ['增益'], insights: [{ name: '练气·初悟', text: '内容' }] };
    const dao = { name: daoOptions[0].name, desc: '重名', effect: '内容' };
    expect(() => parseCardPackJson(JSON.stringify({ ...validPack, methods: [method], daos: [dao] }), { baseOptions })).toThrow(CardPackValidationError);
  });

  it('rejects duplicate new options from other installed packs but permits replacing the same pack', () => {
    const definition = {
      schemaVersion: 1,
      id: 'tests.stable-options',
      name: '自定义',
      version: '1.0.0',
      methods: [{ name: '风行法', desc: '说明', attackBuffs: ['增益'], insights: [{ name: '练气·初悟', text: '内容' }] }],
      daos: [{ name: '长风之道', desc: '说明', effect: '效果' }],
    };
    const installed = parseCardPackJson(JSON.stringify(definition), { baseOptions });
    expect(() => parseCardPackJson(JSON.stringify({ ...definition, id: 'tests.other-options' }), {
      baseOptions,
      installedPacks: [installed],
    })).toThrow(CardPackValidationError);
    expect(() => parseCardPackJson(JSON.stringify({ ...definition, version: '2.0.0' }), {
      baseOptions,
      installedPacks: [installed],
      replacingId: definition.id,
    })).not.toThrow();
  });

  it('reports invalid new method and dao fields without crashing', () => {
    let error;
    try {
      parseCardPackJson(JSON.stringify({
        ...validPack,
        methods: [{ name: '坏法门', desc: '描述', attackBuffs: ['增益'], insights: [{ name: 7, text: '内容' }] }],
        daos: [{ name: '坏大道', desc: '描述', effect: '效果', qiMethods: [{ name: '无内容' }] }],
      }), { baseOptions });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(CardPackValidationError);
    expect(error.errors.map((entry) => entry.path)).toContain('methods[0].insights[0]');
    expect(error.errors.map((entry) => entry.path)).toContain('daos[0].qiMethods[0]');
  });

  it('parses and merges a valid pack into its parent candidate pool', () => {
    const pack = parseCardPackJson(JSON.stringify(validPack), { baseOptions });
    const runtime = buildRuntimeOptions(baseOptions, [pack]);
    expect(runtime.source.find((entry) => entry.name === '火道源').qiUpgradeSkills.at(-1)).toMatchObject({
      name: '流火术',
      _resourceId: 'tests.fire-pack:fire-skill',
      _packName: '火焰扩展',
    });
  });

  it('reports all schema errors with paths and resource indexes', () => {
    let error;
    try {
      parseCardPackJson(JSON.stringify({
        schemaVersion: 1,
        id: 'Bad ID',
        name: '坏包',
        version: '1',
        resources: [{
          id: 'x',
          parent: { kind: 'source', name: '不存在道源' },
          type: 'skill',
          realm: 'qi-late',
          acquisition: 'initial',
          name: '错误资源',
          text: 'x',
        }],
      }), { baseOptions });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(CardPackValidationError);
    expect(error.errors.some((entry) => entry.path === 'id')).toBe(true);
    expect(error.errors.some((entry) => entry.path === 'resources[0].parent.name')).toBe(true);
    expect(error.errors.some((entry) => entry.resourceIndex === 0 && entry.message.includes('组合'))).toBe(true);
  });

  it('rejects duplicate ids and same-slot names atomically', () => {
    const duplicated = {
      ...validPack,
      resources: [validPack.resources[0], { ...validPack.resources[0] }],
    };
    expect(() => parseCardPackJson(JSON.stringify(duplicated), { baseOptions })).toThrow(CardPackValidationError);
  });

  it('rejects a resource name that conflicts with a core candidate in the same slot', () => {
    const coreName = sourceOptions.find((entry) => entry.name === '火道源').qiUpgradeSkills[0].name;
    const conflict = {
      ...validPack,
      resources: [{ ...validPack.resources[0], name: coreName }],
    };
    expect(() => parseCardPackJson(JSON.stringify(conflict), { baseOptions })).toThrow(CardPackValidationError);
  });

  it('builds multiple initial candidates for abilities, skills, buffs, and dao effects', () => {
    const multiPack = {
      ...validPack,
      resources: [
        {
          id: 'ability',
          parent: { kind: 'source', name: '火道源' },
          type: 'source-ability',
          realm: 'qi-early',
          acquisition: 'initial',
          name: '炎心',
          text: '能力',
          buff: '增益',
        },
        {
          id: 'initial-skill',
          parent: { kind: 'source', name: '火道源' },
          type: 'skill',
          realm: 'qi-early',
          acquisition: 'initial',
          name: '火星',
          text: '神通',
        },
        {
          id: 'method-buff',
          parent: { kind: 'method', name: '剑修' },
          type: 'attack-buff',
          realm: 'qi-early',
          acquisition: 'initial',
          name: '剑意',
          text: '增益',
        },
        {
          id: 'dao-effect',
          parent: { kind: 'dao', name: '修罗之道' },
          type: 'dao-effect',
          realm: 'qi-early',
          acquisition: 'initial',
          name: '战魂',
          text: '效果',
        },
      ],
    };
    const pack = parseCardPackJson(JSON.stringify(multiPack), { baseOptions });
    const runtime = buildRuntimeOptions(baseOptions, [pack]);
    expect(runtime.source.find((entry) => entry.name === '火道源').abilityOptions).toHaveLength(2);
    expect(runtime.source.find((entry) => entry.name === '火道源').initialSkillOptions).toHaveLength(2);
    expect(runtime.method.find((entry) => entry.name === '剑修').initialAttackBuffOptions).toHaveLength(2);
    expect(runtime.dao.find((entry) => entry.name === '修罗之道').effectOptions).toHaveLength(2);
  });

  it('parses and merges packaged talents and punishments into their matching tiers', () => {
    const pack = parseCardPackJson(JSON.stringify({
      ...validPack,
      talents: [
        {
          id: 'ember-heart',
          kind: 'talent',
          tier: '人',
          name: '烬心不灭',
          effect: '你在火焰与意志相关检定中具有优势。',
        },
        {
          id: 'cold-calamity',
          kind: 'punishment',
          tier: '地',
          name: '寒煞入骨',
          effect: '你受到寒冷伤害时，主持人获得 1 点历练。',
        },
      ],
    }), { baseOptions });
    const runtime = buildRuntimeOptions(baseOptions, [pack]);

    expect(runtime.talentPool['人'].at(-1)).toMatchObject({
      name: '烬心不灭',
      _resourceId: 'tests.fire-pack:ember-heart',
    });
    expect(runtime.punishmentPool['地'].at(-1)).toMatchObject({
      name: '寒煞入骨',
      _resourceId: 'tests.fire-pack:cold-calamity',
    });
  });

  it('reports invalid packaged talent fields without importing the pack', () => {
    expect(() => parseCardPackJson(JSON.stringify({
      ...validPack,
      talents: [{ id: 'bad-talent', kind: 'gift', tier: '玄', name: '', effect: '' }],
    }), { baseOptions })).toThrow(CardPackValidationError);
  });

  it('keeps the published custom-ability and fate sample importable', () => {
    const sample = readFileSync(
      new URL('../public/示例-自写能力与天赋天谴卡包.json', import.meta.url),
      'utf8',
    );
    const pack = parseCardPackJson(sample, { baseOptions });

    expect(pack.resources).toHaveLength(20);
    expect(pack.talents).toHaveLength(2);
    expect(pack.treasures).toHaveLength(1);
  });

  it('parses packaged treasures and exposes them to realm-choice pools', () => {
    const pack = parseCardPackJson(JSON.stringify({
      ...validPack,
      treasures: [{
        id: 'ember-lantern',
        name: '余烬照夜灯',
        text: '【气尽】驱散一处普通黑暗。',
      }],
    }), { baseOptions });
    const runtime = buildRuntimeOptions(baseOptions, [pack]);

    expect(runtime.treasures).toEqual([expect.objectContaining({
      name: '余烬照夜灯',
      text: '【气尽】驱散一处普通黑暗。',
      _resourceId: 'tests.fire-pack:ember-lantern',
      _packName: '火焰扩展',
    })]);
  });

  it('upserts by stable pack id and removes without mutating other packs', () => {
    const oldPack = { ...validPack, version: '1.0.0' };
    const newPack = { ...validPack, version: '2.0.0' };
    expect(upsertCardPack([oldPack], newPack)).toHaveLength(1);
    expect(upsertCardPack([oldPack], newPack)[0].version).toBe('2.0.0');
    expect(removeCardPack([oldPack, { ...oldPack, id: 'other' }], oldPack.id).map((entry) => entry.id)).toEqual(['other']);
  });
});
