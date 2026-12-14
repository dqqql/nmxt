import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import resources from './data/resources.json';

const mainSource = readFileSync(new URL('./main.jsx', import.meta.url), 'utf8');
const cssSource = readFileSync(new URL('./style.css', import.meta.url), 'utf8');

function functionBody(name) {
  const start = mainSource.indexOf(`function ${name}(`);
  const end = mainSource.indexOf('\nfunction ', start + 1);
  return mainSource.slice(start, end < 0 ? undefined : end);
}

function ruleBody(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Array.from(cssSource.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'g')))
    .map((match) => match[1])
    .join('\n');
}

describe('front page layout redesign', () => {
  it('defines all six spirit stone tiers with 0/20 counters and five circular 20-unit tokens', () => {
    expect(resources).toHaveLength(6);
    expect(resources.map((entry) => entry.label)).toEqual([
      '颗下品灵石',
      '袋下品灵石',
      '颗中品灵石',
      '颗上品灵石',
      '颗极品灵石',
      '颗仙品灵石',
    ]);
    expect(resources.map((entry) => entry.unit)).toEqual(['颗', '袋', '颗', '颗', '颗', '颗']);
    resources.forEach((entry) => {
      expect(entry.maxCount).toBe(20);
      expect(entry.tokenCount).toBe(5);
      expect(entry.tokenStep).toBe(20);
      expect(entry.shape).toBe('circle');
      expect(mainSource).toContain(`${entry.countField}: '0'`);
    });

    const resourceStrip = functionBody('ResourceStrip');
    expect(resourceStrip).toContain('className="resourceGrid"');
    expect(resourceStrip).toContain('resourceCountInput');
    expect(resourceStrip).toContain('1○ = {tokenStep}{unit}');
    expect(resourceStrip).toContain("resourceMarks(tokenCount, shape || 'circle', `p1-resource-${id}`)");
    expect(ruleBody('.resourceGrid')).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(ruleBody('.resourceGrid')).toContain('grid-template-rows: repeat(2, minmax(0, 1fr))');
  });

  it('places origin effect inside the left pane, removes source ability from page one, and keeps resource strip below selectors', () => {
    const pageOne = functionBody('PageOne');
    const leftPaneStart = pageOne.indexOf('<section className="leftPane">');
    const middlePaneStart = pageOne.indexOf('<section className="middlePane">');
    const triplePanelsStart = pageOne.indexOf('<section className="triplePanels">');
    const resourceStripStart = pageOne.indexOf('<ResourceStrip />');

    const leftPane = pageOne.slice(leftPaneStart, middlePaneStart);
    expect(leftPane).toContain('className="originEffectPanel"');
    expect(leftPane).toContain('title="出身效果"');
    expect(pageOne).not.toContain('道源能力');
    expect(pageOne).not.toContain('doublePanels');
    expect(triplePanelsStart).toBeGreaterThan(middlePaneStart);
    expect(resourceStripStart).toBeGreaterThan(triplePanelsStart);
    expect(ruleBody('.leftPane .originEffectPanel')).toContain('grid-template-columns: 86px minmax(0, 1fr)');
  });

  it('stacks stats and thresholds beside quick reference and expands stat ghost slots cleanly', () => {
    const pageOne = functionBody('PageOne');
    const statusRow = pageOne.slice(
      pageOne.indexOf('<section className="pageOneStatusRow">'),
      pageOne.indexOf('<TalentBoard />'),
    );

    expect(statusRow).toContain('<div className="pageOneStatusColumn">');
    expect(statusRow.indexOf('className="panel statsPanel"')).toBeLessThan(
      statusRow.indexOf('className="panel thresholdPanel"'),
    );
    expect(statusRow.indexOf('className="panel thresholdPanel"')).toBeLessThan(
      statusRow.indexOf('className="panel quickReferencePanel"'),
    );

    expect(mainSource).toContain('const NORMAL_HEALTH_GHOST_COUNT = 6;');
    expect(mainSource).toContain('const DANGER_HEALTH_GHOST_COUNT = 6;');
    expect(mainSource).toContain('const STORAGE_GHOST_COUNT = 6;');
    expect(statusRow).toContain('label="正常血量"');
    expect(statusRow).toContain('filled={5}');
    expect(statusRow).toContain('ghost={NORMAL_HEALTH_GHOST_COUNT}');
    expect(statusRow).toContain('label="险境血量"');
    expect(statusRow).toContain('note="先扣除正常血量格，再扣除险境血量格"');
    expect(statusRow).toContain('ghost={DANGER_HEALTH_GHOST_COUNT}');
    expect(statusRow).toContain('label="灵气" filled={8} ghost={7}');
    expect(statusRow).toContain('label="储物格" filled={6} ghost={STORAGE_GHOST_COUNT}');
    expect(mainSource).toContain("applyGhostCapacityDelta(store, 'p1-stat-正常血量-ghost', NORMAL_HEALTH_GHOST_COUNT, amount)");
    expect(mainSource).toContain("applyGhostCapacityDelta(store, 'p1-stat-险境血量-ghost', DANGER_HEALTH_GHOST_COUNT, amount)");
    expect(mainSource).toContain("applyGhostCapacityDelta(store, 'p1-stat-储物格-ghost', STORAGE_GHOST_COUNT, amount)");
  });

  it('caps talents and punishments to two slots in a single-row two-card board', () => {
    expect(mainSource).toContain('const MAX_TALENT_SLOTS = 2;');
    expect(functionBody('normalizeDrawnTalents')).toContain('entries.slice(0, MAX_TALENT_SLOTS)');
    expect(mainSource).toContain("{ name: '凶兽封印', label: '天阶天谴', image: '/talent-cards/beast-seal.png' }");
    expect(mainSource).toContain("{ name: '先天蕴灵', label: '人阶天赋', image: '/talent-cards/innate-spirit.png' }");
    expect(functionBody('TalentBoard')).toContain('FEATURED_TALENT_CARDS.map((card, index)');
    expect(ruleBody('.rightPane > .talentBoard')).toContain('grid-template-rows: 34px minmax(0, 1fr)');
  });
});
