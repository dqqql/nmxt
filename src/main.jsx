import React, { useState, useContext, createContext, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { ChevronRight, CircleAlert, Minus, Plus, Shuffle, Star, Trash2, Upload, X } from 'lucide-react';
import {
  realmOptions,
  originOptions,
  sourceOptions as baseSourceOptions,
  methodOptions as baseMethodOptions,
  daoOptions as baseDaoOptions,
  talentPool,
  punishmentPool,
  tierMeta,
  fateCards,
  diceLabels,
  diceEffectCycle,
  baseDiceEffects,
  fateProgression,
  fateDraws,
  drawByPlan,
  attributeDefs,
  spellGroups,
  resourceGroups,
  questionnaireConfig,
} from './data';
import gameLogo from './assets/game-logo.png';
import PageTwoDeck, { PageTwoPrintSheet } from './PageTwoDeck';
import { buildPageTwoDeckData } from './pageTwoDeckState';
import PageSix from './PageSix';
import CardActionMenu from './CardActionMenu';
import ToolRail from './ToolRail';
import SendToRoomDialog from './SendToRoomDialog';
import CardPackManager from './CardPackManager';
import CommunityResourceManager from './CommunityResourceManager';
import ResourceMarketplace from './ResourceMarketplace';
import AdminPage from './AdminPage';
import {
  buildRuntimeOptions,
  readStoredCardPacks,
  upsertCardPack,
  validateCardPack,
  writeStoredCardPacks,
} from './cardPackState';
import {
  CARD_LIBRARY_CONFIG,
  createCardKey,
  createManualCard,
  deleteLibraryCard,
  exchangeCards,
  getCardLibraryView,
  moveCard,
  normalizeCardLibraryState,
  normalizeManualCards,
} from './cardLibraryState';
import {
  readStoredCommunityResources,
  upsertCommunityResourcePack,
  validateCommunityResourcePack,
  writeStoredCommunityResources,
} from './communityResourceState';
import {
  readMarketplaceInstalls,
  registerMarketplaceInstall,
  removeMarketplaceInstall,
  writeMarketplaceInstalls,
} from './marketplaceState';
import { attachPrintLifecycle, getExportFileName, printSheetsWithBrowser } from './exportPdf';
import {
  createMarkState,
  toggleMarkFilled,
  toggleMarkGhost,
  updateKeyedMarkState,
} from './interactiveState';
import {
  getCapacityBonusUnlockIndexes,
  getSourceCapacityBonusForLabel,
} from './sourceCapacityBonuses';
import { createRandomCardState, fateValueToTitle } from './randomCardState';
import {
  createManualFateEntry,
  formatManualFatePlanLabel,
  getFatePlanSlots,
  getPoolForFateSlot,
} from './fateSelectionState';
import {
  formatCardDisplayName,
  getMethodResourceSections,
  getMethodTechniqueProgression,
  getUnlockedMethodAttackBuffs,
  getUnlockedMethodTechniques,
} from './methodProgression';
import {
  getBloodlineSelectionText,
  hydrateBloodlineSpellSnapshot,
} from './beastBloodlineSpells';
import {
  aggregateUpgradeChoices,
  applyAttributeIncrease,
  createUpgradeStep,
  getDefaultRealmIndex,
  getInitialSourceArts,
  getInitialSourceSkills,
  getMaxReachedRealmAfterSelection,
  getNextRealmIndex,
  getNonCoreAttributeChoices,
  getReachableRealmOptions,
  getTreasureOptions,
  pruneUpgradeChoicesForRealm,
} from './realmUpgrade';
import { buildInitialMethodInsightPrompt, getDisplayedInsightCards, getDisplayedOriginInsightCards } from './methodSelectionFlow';
import { appendUpgradeChoices, removeMethodInsightChoices } from './upgradeChoiceState';
import {
  QUESTIONNAIRE_DRAFT_KEY,
  QUESTIONNAIRE_RESULT_KEY,
  createEmptyAnswers,
  createQuestionnaireCardState,
  resolveQuestionnaireResult,
  validateQuestionnaireAnswers,
} from './questionnaireState';
import {
  GUIDE_STEPS,
  GUIDED_DRAFTS_KEY,
  GUIDED_RESULT_KEY,
  applyGuideAttributeValue,
  clearGuideDraft,
  clampGuideStep,
  createGuidedCardResult,
  getGuideDraft,
  setGuideDraft,
  validateGuideValues,
} from './guidedCardState';
import {
  createEmptySpecialQuestionnaireAnswers,
  getSpecialQuestionnaireAnswersForOption,
  normalizeSpecialQuestionnaireAnswers,
  updateSpecialQuestionnaireAnswer,
} from './specialQuestionnaireState';
import {
  applyFoundationBreakthroughMarkEffects,
  applyGoldenCoreBreakthroughMarkEffects,
  applyQiCapacityDelta,
  lockPreviousUnlockedGhostMark,
  revertFoundationBreakthroughMarkEffects,
  revertGoldenCoreBreakthroughMarkEffects,
  unlockNextGhostMark,
} from './realmBreakthroughEffects';
import {
  createBreakthroughChoiceState,
  getBreakthroughChoiceOptions,
  toggleBreakthroughChoice,
} from './breakthroughChoiceState';
import {
  deleteSaveSlot,
  ensureInitialSaveSlot,
  normalizeSaveSlots,
  renameSaveSlot,
  saveSlot,
  startNewSaveSlot,
  updateSaveSlotSnapshot,
} from './saveArchive';
import { createCardJson, getCardJsonFileName, parseCardJson } from './cardJsonTransfer';
import { createRoomDeliveryCard } from './roomDelivery';
import './style.css';

const BASE_RESOURCE_OPTIONS = {
  source: baseSourceOptions,
  method: baseMethodOptions,
  dao: baseDaoOptions,
  talentPool,
  punishmentPool,
};
const initialCardPacks = readStoredCardPacks();
const initialCommunityResourcePacks = readStoredCommunityResources();
const initialMarketplaceInstalls = readMarketplaceInstalls();
const initialRuntimeOptions = buildRuntimeOptions(BASE_RESOURCE_OPTIONS, initialCardPacks);
let sourceOptions = initialRuntimeOptions.source;
let methodOptions = initialRuntimeOptions.method;
let daoOptions = initialRuntimeOptions.dao;

function getFateState(title) {
  const next = [...baseDiceEffects];
  const state = {
    diceEffects: next,
    fortuneLimit: 2,
    trainingSupply: 0,
    inheritedEffects: [],
  };
  const progression = title?.startsWith('逆命') ? fateProgression.reverse : title?.startsWith('天命') ? fateProgression.forward : null;
  const selectedIndex = progression?.findIndex((step) => step.title === title) ?? -1;

  if (!progression || selectedIndex < 0) return state;

  progression.slice(0, selectedIndex + 1).forEach((step) => {
    if (step.trainingSupply) {
      state.trainingSupply += step.trainingSupply;
      state.inheritedEffects.push(`历练点补充 +${step.trainingSupply}`);
    }
    if (step.fortuneLimit) {
      state.fortuneLimit += step.fortuneLimit;
      state.inheritedEffects.push(`福缘点上限 +${step.fortuneLimit}`);
    }
    Object.entries(step.dice || {}).forEach(([index, effect]) => {
      state.diceEffects[Number(index)] = effect;
      state.inheritedEffects.push(`${diceLabels[Number(index)]}：${effect}`);
    });
  });

  return state;
}

function getFateDisplayDetails(title) {
  const [, main = '', talentRule = '', tone = 'neutral'] =
    fateCards.find(([cardTitle]) => cardTitle === title) || [];
  const inheritedEffects = getFateState(title).inheritedEffects;
  return {
    title,
    tone,
    numericEffects: inheritedEffects.length ? inheritedEffects : main ? [main] : [],
    talentRule: talentRule || '无',
  };
}

const pdfSpellGroups = [
  { title: '功法', rows: 2, className: 'pdfShort' },
  { title: '神通', rows: 3, className: 'pdfTall' },
  { title: '感悟', rows: 3, className: 'pdfMid' },
  { title: '秘法', rows: 2, className: 'pdfMid' },
  { title: '本源感悟', rows: 2, className: 'pdfTall' },
  { title: '灵宝', rows: 2, className: 'pdfShort' },
];

const pageTabs = [
  { id: 'p1', label: '第一页' },
  { id: 'p2', label: '第二页' },
  { id: 'p3', label: '第三页' },
  { id: 'p4', label: '第四页' },
  { id: 'p5', label: '第五页' },
  { id: 'p6', label: '第六页' },
  { id: 'background', label: '角色背景' },
];

const selectorPanelHints = {
  source: '修仙者的“力量源泉”',
  method: '修仙者使用力量的方式',
  dao: '修仙者们性格与倾向产生的特殊风格',
};

const specialQuestionnaireLabels = {
  source: '道源',
  method: '法门',
  dao: '大道',
};

const CARD_AUTOSAVE_KEY = 'nmxt.card.autosave.v1';
const CARD_SAVE_SLOTS_KEY = 'nmxt.card.saveSlots.v1';
const CARD_ACTIVE_SAVE_SLOT_KEY = 'nmxt.card.activeSaveSlot.v1';
const EXTRA_PAGES_ENABLED_KEY = 'nmxt.ui.extraPagesEnabled.v1';
const MAX_TALENT_SLOTS = 2;
const NORMAL_HEALTH_GHOST_COUNT = 6;
const DANGER_HEALTH_GHOST_COUNT = 6;
const STORAGE_GHOST_COUNT = 6;

const defaultTexts = {
  name: '',
  race: '',
  belong: '',
  daoHeart: '',
  identity: '',
  goldenCoreSourceEffect: '',
  spiritStoneLowPiece: '0',
  spiritStoneLowBag: '0',
  spiritStoneMidPiece: '0',
  spiritStoneHighPiece: '0',
  spiritStoneSupremePiece: '0',
  spiritStoneImmortalPiece: '0',
  formationName: '',
  formationBonus: '',
  formationGuardDifficulty: '',
  formationBreakDifficulty: '',
  formationFeatureName0: '阵攻',
  formationFeatureEffect0: '【初始特征】轻巧动作，对场景内 2 个敌人进行攻击，造成少量伤害',
  followerName: '',
  followerBonus: '',
  characterIntroduction: '',
  characterAppearance: '',
  immortalJourneyNotes: '',
  followerMoveEffect0: '轻巧动作，【核心属性】点伤害，本回合中主人对这个目标的下一次检定具有优势',
  followerMoveEffect1: '轻巧动作，【核心属性 +2】点伤害，命中未拆招成功目标，施加【脆弱】（二选一）',
  bagItem0: '',
  bagItem1: '',
  bagItem2: '',
  craftName0: '',
  craftName1: '',
  craftName2: '',
  craftName3: '',
  craftEffect0: '',
  craftEffect1: '',
  craftEffect2: '',
  craftEffect3: '',
  craftProgress0: '0',
  craftProgress1: '0',
  craftProgress2: '0',
  craftProgress3: '0',
  craftProgressMax0: '6',
  craftProgressMax1: '6',
  craftProgressMax2: '6',
  craftProgressMax3: '6',
};

const defaultAttributes = { '仙躯': '', '身法': '', '神魂': '', '灵蕴': '' };
const defaultThresholdBonuses = {
  all: 0,
  bodyMedium: 0,
  soulMedium: 0,
  bodyHeavy: 0,
  soulHeavy: 0,
};

function createEmptyBreakthroughChoices() {
  return {
    'foundation-early': createBreakthroughChoiceState('foundation-early'),
    'golden-core': createBreakthroughChoiceState('golden-core'),
  };
}

function createEmptyCardSnapshot(defaultRealmIndex) {
  return {
    version: 3,
    selections: { realm: defaultRealmIndex, origin: null, source: null, method: null, dao: null },
    texts: { ...defaultTexts },
    attributes: { ...defaultAttributes },
    coreAttribute: null,
    specialQuestionnaires: createEmptySpecialQuestionnaireAnswers(),
    drawnTalents: [],
    portrait: null,
    selectedFateTitle: null,
    diceEffects: [...baseDiceEffects],
    fortuneOverflow: 0,
    markStates: {},
    thresholdBonuses: { ...defaultThresholdBonuses },
    upgradeChoices: [],
    breakthroughChoices: createEmptyBreakthroughChoices(),
    breakthroughChoiceDetails: {},
    maxRealmIndexReached: defaultRealmIndex,
    cardLibraries: normalizeCardLibraryState(),
    manualCards: normalizeManualCards(),
    initialResourceChoices: {},
  };
}

function normalizeDrawnTalents(entries) {
  if (!Array.isArray(entries)) return [];

  return entries.slice(0, MAX_TALENT_SLOTS).flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    const effect = typeof entry.effect === 'string' ? entry.effect.trim() : '';
    if (!name || !effect || !tierMeta[entry.tier]) return [];

    return [{
      ...entry,
      name,
      effect,
      kind: entry.kind === 'punishment' ? 'punishment' : 'talent',
      tier: entry.tier,
    }];
  });
}

function normalizeCardSnapshot(snapshot, defaultRealmIndex) {
  const empty = createEmptyCardSnapshot(defaultRealmIndex);
  if (!snapshot) return empty;
  const markStates = snapshot.markStates || empty.markStates;
  const mergedTexts = { ...empty.texts, ...(snapshot.texts || {}) };
  const texts = (snapshot.version ?? 0) < 3
    ? hydrateBloodlineSpellSnapshot(mergedTexts, markStates, defaultTexts.followerMoveEffect1)
    : mergedTexts;

  return {
    ...empty,
    ...snapshot,
    selections: { ...empty.selections, ...(snapshot.selections || {}) },
    texts,
    attributes: { ...empty.attributes, ...(snapshot.attributes || {}) },
    diceEffects: snapshot.diceEffects || empty.diceEffects,
    thresholdBonuses: { ...empty.thresholdBonuses, ...(snapshot.thresholdBonuses || {}) },
    specialQuestionnaires: normalizeSpecialQuestionnaireAnswers(snapshot.specialQuestionnaires),
    markStates,
    upgradeChoices: snapshot.upgradeChoices || empty.upgradeChoices,
    breakthroughChoices: {
      ...empty.breakthroughChoices,
      ...(snapshot.breakthroughChoices || {}),
    },
    breakthroughChoiceDetails: snapshot.breakthroughChoiceDetails || empty.breakthroughChoiceDetails,
    drawnTalents: normalizeDrawnTalents(snapshot.drawnTalents),
    maxRealmIndexReached: snapshot.maxRealmIndexReached ?? defaultRealmIndex,
    cardLibraries: normalizeCardLibraryState(snapshot.cardLibraries),
    manualCards: normalizeManualCards(snapshot.manualCards),
    initialResourceChoices: snapshot.initialResourceChoices || empty.initialResourceChoices,
  };
}

const LIBRARY = {
  realm: { label: '境界', placeholder: '点击选择境界', options: realmOptions },
  origin: { label: '出身', placeholder: '点击选择出身', options: originOptions },
  source: { label: '道源', placeholder: '点击选择道源', options: sourceOptions },
  method: { label: '法门', placeholder: '点击选择法门', options: methodOptions },
  dao: { label: '大道', placeholder: '点击选择大道', options: daoOptions },
};

const SheetContext = createContext(null);

function useSheet() {
  return useContext(SheetContext);
}

function ClickableMark({
  id,
  initialState = 'solid',
  ariaLabel = '方格',
  allowGhost = true,
  forceUnlocked = false,
  className = '',
  onToggle,
}) {
  const { markStates, setMarkStates } = useSheet();
  const [localState, setLocalState] = useState(createMarkState(initialState));
  const storedState = id ? (markStates[id] || createMarkState(initialState)) : localState;
  const state = forceUnlocked ? { ...storedState, ghost: false } : storedState;

  const toggleFilled = () => {
    const nextFilled = !state.filled;
    if (id) {
      setMarkStates((store) => updateKeyedMarkState(store, id, initialState, toggleMarkFilled));
      onToggle?.(nextFilled);
      return;
    }
    setLocalState(toggleMarkFilled);
    onToggle?.(nextFilled);
  };

  const toggleGhost = (event) => {
    event.preventDefault();
    if (!allowGhost) return;
    if (id) {
      setMarkStates((store) => updateKeyedMarkState(
        store,
        id,
        initialState,
        (value) => toggleMarkGhost(value, allowGhost),
      ));
      return;
    }
    setLocalState((value) => toggleMarkGhost(value, allowGhost));
  };

  return (
    <button
      type="button"
      className={`mark ${state.filled ? 'filled' : ''} ${state.ghost ? 'ghost' : ''} ${className}`.trim()}
      onClick={toggleFilled}
      onContextMenu={toggleGhost}
      aria-label={ariaLabel}
      aria-pressed={state.filled}
    />
  );
}

function CornerMark({ id, ariaLabel }) {
  return (
    <ClickableMark
      id={id}
      ariaLabel={ariaLabel}
      allowGhost={false}
      className="gridCornerMark"
    />
  );
}

function ResourceMark({ id, shape, ariaLabel }) {
  const { markStates, setMarkStates } = useSheet();
  const [localFilled, setLocalFilled] = useState(false);
  const filled = id ? Boolean(markStates[id]?.filled) : localFilled;

  const toggleFilled = () => {
    if (id) {
      setMarkStates((store) => updateKeyedMarkState(store, id, 'solid', toggleMarkFilled));
      return;
    }
    setLocalFilled((value) => !value);
  };

  return (
    <button
      type="button"
      className={`resourceMark ${shape}${filled ? ' resourceFilled' : ''}`}
      onClick={toggleFilled}
      aria-label={ariaLabel}
      aria-pressed={filled}
    >
      <ResourceIcon shape={shape} filled={filled} />
    </button>
  );
}

function DefenseMark({ round, index }) {
  const { markStates, setMarkStates } = useSheet();
  const id = `p1-defense-round-${round}:${index}`;
  const initialState = index === 0 ? 'solid' : 'ghost';
  const state = markStates[id] || createMarkState(initialState);
  const isReal = !state.ghost;

  return (
    <button
      type="button"
      className={`defenseMark${isReal ? ' real' : ' virtual'}${state.filled ? ' used' : ''}`}
      onClick={() => setMarkStates((store) => updateKeyedMarkState(store, id, initialState, toggleMarkFilled))}
      onContextMenu={(event) => {
        event.preventDefault();
        setMarkStates((store) => updateKeyedMarkState(store, id, initialState, toggleMarkGhost));
      }}
      aria-label={`第${round}轮拆招第${index + 1}格，${isReal ? '实' : '虚'}，${state.filled ? '已用' : '未用'}`}
      aria-pressed={state.filled}
      title="点击记录已用；右键切换实格与虚格"
    >
      {isReal ? '实' : '虚'}
    </button>
  );
}

function ResourceIcon({ shape, filled }) {
  const fill = filled ? '#202020' : '#fff';
  const stroke = '#202020';
  const common = {
    fill,
    stroke,
    strokeWidth: 0.75,
    vectorEffect: 'non-scaling-stroke',
  };

  if (shape === 'bag') {
    return (
      <svg viewBox="0 0 16 18" aria-hidden="true" focusable="false">
        <path
          {...common}
          d="M13.24,5.83c0,3.24-3.12,5.86-6.96,5.86S-.68,9.07-.68,5.83C-.68,3.72,.64,.82,2.63-.95c.18-.16,.43-.25,.68-.25h5.94c.25,0,.49,.09,.68,.25,1.99,1.76,3.32,4.66,3.32,6.77Z"
          transform="translate(1.72 5.8)"
        />
        <path
          {...common}
          d="M7.86,1.14c0,.36-.22,.92-.49,1.48-.14,.3-.5,.49-.89,.49H1.67c-.4,0-.76-.2-.9-.51-.22-.47-.39-.98-.39-1.43,0-.41,.38-.77,.88-.79,.4-.02,.74,.16,.9,.43,.04,.06,.14,.06,.18,0,.15-.25,.47-.43,.85-.43s.69,.17,.85,.43c.04,.06,.14,.06,.18,0,.15-.25,.47-.43,.85-.43s.69,.17,.85,.43c.04,.06,.14,.06,.18,0,.15-.25,.47-.43,.85-.43,.52,0,.94,.34,.94,.76Z"
          transform="translate(3.9 1.1)"
        />
      </svg>
    );
  }

  if (shape === 'square') {
    return (
      <svg viewBox="0 0 15.92 15.91" aria-hidden="true" focusable="false">
        <path {...common} d="M3.21,.38h9.5c1.56,0,2.83,1.27,2.83,2.83v9.5c0,1.56-1.27,2.84-2.84,2.84H3.21c-1.56,0-2.84-1.27-2.84-2.84V3.21C.38,1.65,1.65,.38,3.21,.38Z" />
      </svg>
    );
  }

  if (shape === 'triangle') {
    return (
      <svg viewBox="0 0 15.92 15.91" aria-hidden="true" focusable="false">
        <polygon {...common} points="3.21 .38 3.21 3.21 .38 3.21 .38 12.71 3.21 12.71 3.21 15.54 12.71 15.54 12.71 12.71 15.54 12.71 15.54 3.21 12.71 3.21 12.71 .38 3.21 .38" />
      </svg>
    );
  }

  if (shape === 'star') {
    return (
      <svg viewBox="0 0 15.91 15.91" aria-hidden="true" focusable="false">
        <polygon {...common} points="6.04 .38 6.04 4.16 2.26 4.16 2.26 2.27 4.15 2.27 4.15 6.04 .38 6.04 .38 9.87 4.15 9.87 4.15 13.65 2.26 13.65 2.26 11.76 6.04 11.76 6.04 15.54 9.87 15.54 9.87 11.76 13.65 11.76 13.65 13.65 11.76 13.65 11.76 9.87 15.54 9.87 15.54 6.04 11.76 6.04 11.76 2.27 13.65 2.27 13.65 4.16 9.87 4.16 9.87 .38 6.04 .38" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 14.92 14.92" aria-hidden="true" focusable="false">
      <path {...common} d="M7.46,14.55c3.91,0,7.09-3.17,7.09-7.09S11.38,.38,7.46,.38,.38,3.55,.38,7.46s3.17,7.09,7.09,7.09Z" />
    </svg>
  );
}

const marks = (count, className = '', options = {}) => {
  const {
    initialFilled = 0,
    allowGhost = true,
    groupId = '',
    forceUnlockedIndexes = [],
  } = options;
  return (
  Array.from({ length: count }, (_, index) => (
    <ClickableMark
      key={`${groupId || className || 'solid'}-${initialFilled}-${allowGhost}-${index}`}
      id={groupId ? `${groupId}:${index}` : undefined}
      initialState={index < initialFilled ? 'filled' : className.includes('ghost') ? 'ghost' : 'solid'}
      ariaLabel={`方格 ${index + 1}`}
      allowGhost={allowGhost}
      forceUnlocked={forceUnlockedIndexes.includes(index)}
    />
  ))
  );
};

const resourceMarks = (count, shape, groupId = '') =>
  Array.from({ length: count }, (_, index) => (
    <ResourceMark key={index} id={groupId ? `${groupId}:${index}` : undefined} shape={shape} ariaLabel={`灵石 ${index + 1}`} />
  ));

function getRealmMultiplier(realm) {
  if (!realm?.name) return 0;
  if (realm.name.startsWith('金丹')) return 3;
  if (realm.name.startsWith('筑基')) return 2;
  if (realm.name.startsWith('练气')) return 1;
  return 0;
}

function uniqueCards(cards) {
  const seen = new Set();
  return (cards || []).filter((card) => {
    if (!card?.name || seen.has(card.name)) return false;
    seen.add(card.name);
    return true;
  });
}

function markRemovedPackResource(card, packs = []) {
  if (!card?._packId || packs.some((pack) => pack.id === card._packId)) return card;
  return {
    ...card,
    name: card.name?.includes('来源已移除') ? card.name : `${card.name}（来源已移除）`,
    text: card.text?.includes('【来源卡包已移除】') ? card.text : `${card.text || ''}\n【来源卡包已移除】`,
    _sourceRemoved: true,
  };
}

function getLibraryCardPools(current, upgradeCards, manualCards = {}) {
  return {
    daoMethods: [...uniqueCards(upgradeCards.daoMethods), ...(manualCards.daoMethods || [])],
    spells: [...uniqueCards([
      ...(current.source?._selectedInitialSkill ? [current.source._selectedInitialSkill] : getInitialSourceSkills(current.source)),
      ...upgradeCards.skills,
    ]), ...(manualCards.spells || [])],
    arts: [...uniqueCards([
      ...(current.source?._selectedInitialArt ? [current.source._selectedInitialArt] : getInitialSourceArts(current.source)),
      ...upgradeCards.arts,
    ]), ...(manualCards.arts || [])],
    insights: [...uniqueCards(getDisplayedInsightCards(upgradeCards)), ...(manualCards.insights || [])],
    originInsights: [...uniqueCards(getDisplayedOriginInsightCards(upgradeCards)), ...(manualCards.originInsights || [])],
    treasures: [...uniqueCards(upgradeCards.treasures), ...(manualCards.treasures || [])],
  };
}

function getLearnedMethodNames(current, upgradeCards = {}) {
  return [
    current?.method?.name,
    ...(upgradeCards?.extraMethods || []).map((method) => method?.name),
  ].filter(Boolean);
}

function incrementTextNumber(value, amount = 1) {
  const current = String(value || '').match(/[+-]?\d+/)?.[0];
  return String((current ? Number(current) : 0) + amount);
}

function applyGhostCapacityDelta(store, groupId, count, amount) {
  let next = { ...store };
  const operation = amount >= 0 ? unlockNextGhostMark : lockPreviousUnlockedGhostMark;
  for (let index = 0; index < Math.abs(amount); index += 1) {
    next = operation(next, groupId, count);
  }
  return next;
}

function getFoundationTechniqueStorageBonus(method) {
  return getMethodTechniqueProgression(method)
    .find((technique) => technique.stage === 'foundation')?.storageCapacityBonus || 0;
}

function getBreakthroughRealmIndex(breakthroughId) {
  const realmName = breakthroughId === 'foundation-early' ? '筑基前期' : '金丹前期';
  return realmOptions.findIndex((realm) => realm.name === realmName);
}

function InfoHint({ text, label = '说明' }) {
  if (!text) return null;

  return (
    <span className="infoHint">
      <button type="button" className="infoHintButton" aria-label={label}>
        <CircleAlert size={13} strokeWidth={2.4} aria-hidden="true" />
      </button>
      <span className="infoBubble" role="tooltip">{text}</span>
    </span>
  );
}

function SheetHeader({ title }) {
  return (
    <header className="sheetHeader">
      <img src={gameLogo} alt="逆命仙途" className="sheetLogo" />
      <h1>{title}</h1>
    </header>
  );
}

function PrintValue({ value, placeholder = '', className = '' }) {
  const text = String(value || '').trim();
  return (
    <span className={`printOnly printTextValue${text ? '' : ' is-placeholder'} ${className}`.trim()}>
      {text || placeholder}
    </span>
  );
}

// 可填写的横线输入框（名称 / 种族 / 归属）。状态提升到 SheetContext，切页不丢失。
function FillInput({ field, label }) {
  const { texts, setText } = useSheet();
  return (
    <>
      <input
        className="fillInput printControl"
        type="text"
        value={texts[field]}
        onChange={(event) => setText(field, event.target.value)}
        aria-label={label}
      />
      <PrintValue value={texts[field]} className="fillInput" />
    </>
  );
}

function FillTextarea({ field, label, placeholder = '', className = '' }) {
  const { texts, setText } = useSheet();
  return (
    <>
      <textarea
        className={`fillTextarea printControl ${className}`.trim()}
        value={texts[field]}
        onChange={(event) => setText(field, event.target.value)}
        aria-label={label}
        placeholder={placeholder}
      />
      <PrintValue value={texts[field]} placeholder={placeholder} className={`fillTextarea ${className}`.trim()} />
    </>
  );
}

function formatNoteLine(line) {
  return line
    .trim()
    .replace(/^（(.+)）$/, '$1')
    .replace(/^\((.+)\)$/, '$1')
    .replace(/[（(]\s*([^（）()]+?)\s*[）)]/g, ' $1')
    .replace(/\s+/g, ' ');
}

function InlineNote({
  text,
  className = '',
  stacked = false,
  lineBreak = false,
  autoFit = false,
  fitOptions,
  separator = ' / ',
}) {
  if (!text) return null;
  const lines = text.split('\n').map(formatNoteLine).filter(Boolean);
  const content = stacked || lineBreak ? lines.map((line) => <span key={line}>{line}</span>) : lines.join(separator);

  if (autoFit) {
    return (
      <AutoFitText as="span" className={`inlineNote ${className}`.trim()} fitOptions={fitOptions}>
        {content}
      </AutoFitText>
    );
  }

  return (
    <span className={`inlineNote ${className}`.trim()}>
      {content}
    </span>
  );
}

// 文本自适应：当内容超出其固定大小的框（被裁切）时，逐步缩小字号直到完全显示；
// 设有下限（默认基准字号的 70%，且不低于 10px）以保证可读性。
// 未溢出的文本保持原字号不变。
function useAutoFitFont(deps, { minRatio = 0.7, minPx = 10 } = {}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const overflowing = () => (
      el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
    );

    const fit = () => {
      // 先还原到 CSS 基准字号再判断，确保能放大回去
      el.style.fontSize = '';
      if (!overflowing()) return;
      const base = parseFloat(getComputedStyle(el).fontSize) || 14;
      const floor = Math.max(base * minRatio, minPx);
      let size = base;
      while (size > floor && overflowing()) {
        size = Math.max(floor, size - 0.5);
        el.style.fontSize = `${size}px`;
      }
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

// 自适应字号的纯文本块：内容超框时自动缩小字号。
// 统一加上 autoFit 类（height:100% + overflow:hidden），使其撑满所在固定框，
// 从而能正确检测溢出；框本身不固定高度时则不会触发缩放。
function AutoFitText({ children, className = '', as = 'div', fitOptions }) {
  const ref = useAutoFitFont([children], fitOptions);
  const Tag = as;
  return <Tag ref={ref} className={`autoFit ${className}`.trim()}>{children}</Tag>;
}

// 自动填充的纯文本（由资源库选择联动而来）。空选择时显示淡色占位提示。
function FilledText({ value, placeholder = '——', className = '' }) {
  return (
    <AutoFitText className={`fillText${value ? '' : ' empty'} ${className}`.trim()}>
      {value || placeholder}
    </AutoFitText>
  );
}

// 资源库触发方块：显示已选名称，点击打开对应分类的资源库。
function SelectorBox({ category }) {
  const { selections, openLibrary, upgradeCards } = useSheet();
  const { placeholder, options } = LIBRARY[category];
  const index = selections[category];
  const option = index != null ? options[index] : null;
  const extraMethodNames = category === 'method'
    ? (upgradeCards?.extraMethods || []).map((method) => method?.name).filter(Boolean)
    : [];
  const displayValue = [option?.name, ...extraMethodNames].filter(Boolean).join(' / ');

  return (
    <>
      <button
        type="button"
        className={`selectorBox printControl${displayValue ? ' filled' : ''}`}
        onClick={() => openLibrary(category)}
      >
        {displayValue || <span className="selectorPlaceholder">{placeholder}</span>}
      </button>
      <PrintValue value={displayValue} placeholder={placeholder} className={`selectorBox${displayValue ? ' filled' : ''}`} />
    </>
  );
}

function FieldRow({ label, aside, filled = 0, ghost = 0, wide = false }) {
  const groupId = `field-${label}`;
  return (
    <div className={`fieldRow${wide ? ' wide' : ''}`}>
      <div className="fieldLabel">{label}</div>
      <div className="fieldLine" />
      {aside ? <div className="fieldAside">{aside}</div> : null}
      {filled || ghost ? (
        <div className="fieldMarks">
          {marks(filled, '', { groupId: `${groupId}:solid` })}
          {marks(ghost, 'ghost', { groupId: `${groupId}:ghost` })}
        </div>
      ) : null}
    </div>
  );
}

function InfoPanel() {
  const {
    current,
    canSelectReachedRealm,
    openRealmHistory,
    upgradeRealm,
  } = useSheet();
  const realm = current.realm;
  const realmMultiplier = getRealmMultiplier(realm);

  return (
    <section className="panel infoPanel">
      <div className="profileGrid">
        <div className="nameRow">
          <div className="pairField lineField">
            <span className="fieldLabel">名称</span>
            <FillInput field="name" label="名称" />
          </div>
          <div className="pairField lineField">
            <span className="fieldLabel">种族</span>
            <FillInput field="race" label="种族" />
          </div>
        </div>

        <div className="singleField lineField">
          <span className="fieldLabel">归属</span>
          <FillInput field="belong" label="归属" />
        </div>

        <div className="singleField selectorField">
          <span className="fieldLabel">出身</span>
          <SelectorBox category="origin" />
        </div>

        <div className="splitFieldRow">
          <div className="splitFieldMain realmUpgradeField">
            <span className="fieldLabel">境界</span>
            <div className="realmUpgradeControl">
              {canSelectReachedRealm ? (
                <button type="button" className="realmDisplayButton printControl" onClick={openRealmHistory}>
                  {realm ? realm.name : '练气前期'}
                </button>
              ) : (
                <FilledText value={realm ? realm.name : '练气前期'} placeholder="练气前期" />
              )}
              <button type="button" className="realmUpgradeButton printControl" onClick={upgradeRealm}>
                <ChevronRight size={14} strokeWidth={2.6} aria-hidden="true" />
                <span>升级</span>
              </button>
              <PrintValue value={realm ? realm.name : '练气前期'} placeholder="练气前期" className="realmPrintValue" />
            </div>
          </div>
          <div className="splitFieldSide">
            <span className="fieldAside">境界乘值</span>
            <div className="fieldMarks">{marks(5, '', { initialFilled: realmMultiplier, allowGhost: false })}</div>
          </div>
        </div>

        <div className="splitFieldRow">
          <div className="splitFieldMain">
            <span className="fieldLabel">境界能力</span>
            <FilledText value={realm ? realm.ability : ''} placeholder="选择境界后自动填充" />
          </div>
          <div className="splitFieldSide">
            <span className="fieldAside">真元</span>
            <div className="fieldMarks">
              {marks(1, '', { groupId: 'p1-zhenyuan-solid' })}
              {marks(4, 'ghost', { groupId: 'p1-zhenyuan-ghost' })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SideTextPanel({ title, field }) {
  return (
    <section className="panel bannerField">
      <div className="bannerTitle">{title}</div>
      <div className="bannerBody">
        <FillTextarea field={field} label={title} />
      </div>
    </section>
  );
}

function AttributePanel({ title, hint }) {
  const { attributes, setAttributeValue, coreAttribute, toggleCoreAttribute } = useSheet();
  const isCore = coreAttribute === title;

  return (
    <section className={`panel attributePanel${isCore ? ' core' : ''}`}>
      <div className="panelTitle">
        <span>{title}</span>
        <button
          type="button"
          className={`coreToggle${isCore ? ' on' : ''}`}
          onClick={() => toggleCoreAttribute(title)}
          aria-pressed={isCore}
          aria-label={`${isCore ? '取消' : '标记'}${title}为核心属性`}
          title={`${isCore ? '取消' : '标记'}核心属性`}
        >
          <Star size={13} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="attributeBody">
        <label className="attributeValueField">
          <span>加值</span>
          <input
            className="printControl"
            type="text"
            value={attributes[title] || ''}
            onChange={(event) => setAttributeValue(title, event.target.value)}
            placeholder="+0"
            aria-label={`${title}加值`}
          />
          <PrintValue value={attributes[title] || ''} className="attributePrintValue" />
        </label>
      </div>
      <div className="panelHint">{hint}</div>
    </section>
  );
}

function TextPanel({ title, hint, content, vertical = false, className = '' }) {
  return (
    <section className={`panel textPanel${vertical ? ' vertical' : ''} ${className}`.trim()}>
      <div className="panelTitle">{title}</div>
      <div className="textPanelBody">
        {content != null ? content : hint ? <span>{hint}</span> : null}
      </div>
    </section>
  );
}

function getSpecialQuestionnaireQuestions(option) {
  return Array.isArray(option?.questions) ? option.questions : [];
}

function SpecialQuestionnaireFields({
  category,
  option,
  answers,
  onAnswerChange,
  compact = false,
  showHeader = true,
}) {
  const questions = getSpecialQuestionnaireQuestions(option);

  if (!option || questions.length === 0) {
    return <div className={`specialQuestionnaireEmpty${compact ? ' compact' : ''}`} aria-hidden="true" />;
  }

  return (
    <section className={`specialQuestionnairePanel${compact ? ' compact' : ''}`}>
      {showHeader ? (
        <header className="specialQuestionnaireHeader">
          <span>{specialQuestionnaireLabels[category] || category}</span>
          <strong>{option.name}</strong>
        </header>
      ) : null}
      <div className="specialQuestionnaireFields">
        {questions.map((question, index) => (
          <label key={`${option.name}-${index}`} className="specialQuestionnaireField">
            <span>{index + 1}. {question}</span>
            <textarea
              value={answers[index] || ''}
              onChange={(event) => onAnswerChange(index, event.target.value)}
              rows={compact ? 2 : 3}
              placeholder="填写你的回答"
            />
          </label>
        ))}
      </div>
    </section>
  );
}

// 竖排的资源库选择面板（道源 / 法门 / 大道）。
function SelectorPanel({ title, category, vertical = false }) {
  const hint = selectorPanelHints[category];

  return (
    <section className={`panel textPanel selectorPanel${vertical ? ' vertical' : ''}`}>
      <div className="panelTitle selectorPanelTitleBar">
        <div className="selectorPanelTitleText">
          <span>{title}</span>
          {hint ? <small>{hint}</small> : null}
        </div>
      </div>
      <div className="textPanelBody">
        <SelectorBox category={category} />
      </div>
    </section>
  );
}

function FateRibbon() {
  const { openFateDraw, selectedFateTitle, setSelectedFateTitle, setDiceEffects } = useSheet();
  const selectedIndex = fateCards.findIndex(([title]) => title === selectedFateTitle);

  const handleSelect = (index, title) => {
    setSelectedFateTitle(title);
    setDiceEffects(getFateState(title).diceEffects);
    // 选中带「天赋 / 天谴」的因果卡时弹出抽卡弹窗；否则仅高亮当前因果值。
    if (fateDraws[title]) {
      openFateDraw(title);
    }
  };

  return (
    <section className="fateSection">
      <div className="fateHeader">
        <span>逆命因果</span>
        <strong>因果值</strong>
        <span>天命因果</span>
      </div>
      <div className="fateRibbon">
        {fateCards.map(([title, main, sub, tone], index) => {
          const inherited = getFateState(title).inheritedEffects;
          return (
            <button
              key={title}
              type="button"
              className={`fateStep ${tone}${selectedFateTitle === title ? ' selected' : ''}${index === selectedIndex - 1 ? ' before-selected' : ''}${fateDraws[title] ? ' drawable' : ''}`}
              onClick={() => handleSelect(index, title)}
              aria-pressed={selectedFateTitle === title}
              aria-label={`因果值：${title}`}
            >
              <div className="fateHover fateHoverTop">
                <b>效果</b>
                <span>{inherited.length ? inherited.join('\n') : main}</span>
              </div>
              <div className="fateCardTitle">{title}</div>
              <div className="fateHover fateHoverBottom">
                <b>天赋 / 天谴</b>
                <span>{sub || '无'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function TalentBoard() {
  const { drawnTalents, openTalentEditor, deleteTalentEntry } = useSheet();

  return (
    <section className="panel talentBoard">
      <div className="panelTitle panelTitleCentered">天赋 / 天谴</div>
      {Array.from({ length: MAX_TALENT_SLOTS }, (_, index) => index).map((index) => {
        const entry = drawnTalents[index];
        if (!entry) {
          return (
            <button
              key={index}
              type="button"
              className="talentBox talentBoxButton empty"
              onClick={() => openTalentEditor(index)}
              aria-label="添加天赋或天谴"
              title="点击添加天赋或天谴"
            >
              <span className="talentEmptyRune" aria-hidden="true">命</span>
              <div className="talentMeta"><span>名称</span><div className="lineFill" /></div>
              <div className="talentMeta"><span>品阶</span><div className="lineFill" /></div>
              <div className="talentEffect">
                <span>效果</span>
                <div className="effectFill">
                  <span className="talentEmptyHint">✦ 点击添加天赋 / 天谴</span>
                </div>
              </div>
            </button>
          );
        }
        const meta = tierMeta[entry.tier] || tierMeta['凡'];
        const kindLabel = entry.kind === 'talent' ? '天赋' : '天谴';
        return (
          <article
            key={index}
            className={`talentBox filled interactiveCardSurface tier-${meta.tone} kind-${entry.kind}`}
          >
            <div className="talentMeta">
              <span>名称</span>
              <div className="lineFill text">{entry.name}</div>
            </div>
            <div className="talentMeta">
              <span>品阶</span>
              <div className="lineFill text">
                <span className={`tierBadge tier-${meta.tone}`}>
                  <span>{kindLabel}</span>
                  <span>{meta.label}</span>
                </span>
              </div>
            </div>
            <div className="talentEffect">
              <span>效果</span>
              <AutoFitText className="effectFill text">{entry.effect}</AutoFitText>
            </div>
            <CardActionMenu
              cardName={`${meta.label}${kindLabel}「${entry.name}」`}
              actions={[{
                label: '删除',
                destructive: true,
                onSelect: () => deleteTalentEntry(index),
              }]}
            />
          </article>
        );
      })}
    </section>
  );
}

function OverflowCounter({ value, setValue, label }) {
  const change = (delta) => {
    setValue((current) => Math.max(0, current + delta));
  };

  return (
    <div className="overflowCounter" aria-label={label}>
      <button
        type="button"
        className="overflowCounterBtn"
        onClick={() => change(-1)}
        aria-label={`${label}减少`}
      >
        <Minus size={12} strokeWidth={2.6} aria-hidden="true" />
      </button>
      <output className="overflowCounterValue" aria-live="polite">{value}</output>
      <button
        type="button"
        className="overflowCounterBtn"
        onClick={() => change(1)}
        aria-label={`${label}增加`}
      >
        <Plus size={12} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  );
}

function CounterBox({ title, filled, ghost, note, locked = false, overflowCounter = null, className = '' }) {
  return (
    <section className={`panel counterBox ${className}`.trim()}>
      <div className="panelTitle panelTitleCentered counterTitle">
        <span>{title}</span>
        <InlineNote text={note} className="counterNote" />
      </div>
      <div className={`counterBody${overflowCounter ? ' withOverflow' : ''}`}>
        <div className="counterMarks">
          {locked ? marks(filled, '', { allowGhost: false }) : (
            <>
              {marks(filled)}
              {marks(ghost, 'ghost')}
            </>
          )}
        </div>
        {overflowCounter ? (
          <OverflowCounter
            value={overflowCounter.value}
            setValue={overflowCounter.setValue}
            label={overflowCounter.label}
          />
        ) : null}
      </div>
    </section>
  );
}

function StatRow({
  label,
  filled,
  ghost,
  note,
  noteLineBreak = false,
  noteClassName = '',
  capacityHint = '',
  capacityBonus = 0,
}) {
  const { markStates } = useSheet();
  const groupId = `p1-stat-${label}`;
  const ghostGroupId = `${groupId}-ghost`;
  const forceUnlockedIndexes = getCapacityBonusUnlockIndexes(
    markStates,
    ghostGroupId,
    ghost,
    capacityBonus,
  );
  return (
    <div className={`statRow${note ? ' hasNote' : ''}${capacityHint ? ' hasCapacityHint' : ''}`}>
      <span className="statLabel">
        <span>{label}</span>
      </span>
      <div className="statMarks">
        {marks(filled, '', { groupId: `${groupId}-solid` })}
        {marks(ghost, 'ghost', { groupId: ghostGroupId, forceUnlockedIndexes })}
      </div>
      <InlineNote
        text={note}
        className={`statNote ${noteClassName}`.trim()}
        autoFit
        lineBreak={noteLineBreak}
        separator="，"
        fitOptions={{ minRatio: 0.78, minPx: 10.5 }}
      />
      {capacityHint ? (
        <span className="capacityEditHint printControl" aria-hidden="true">{capacityHint}</span>
      ) : null}
    </div>
  );
}

function DamageThreshold({ title, value, allBonus = 0, mediumBonus = 0, heavyBonus = 0 }) {
  const [light = '', medium = '', heavy = ''] = value ? value.match(/\d+/g) || [] : [];
  const adjusted = [
    light ? String(Number(light) + allBonus) : '',
    medium ? String(Number(medium) + allBonus + mediumBonus) : '',
    heavy ? String(Number(heavy) + allBonus + heavyBonus) : '',
  ];
  const [thresholdValues, setThresholdValues] = useState(adjusted);
  useEffect(() => {
    setThresholdValues(adjusted);
  }, [adjusted[0], adjusted[1], adjusted[2]]);

  const updateThreshold = (index, nextValue) => {
    setThresholdValues((current) => current.map((entry, currentIndex) => (
      currentIndex === index ? nextValue : entry
    )));
  };

  const thresholds = [
    { label: '轻伤', value: thresholdValues[0] },
    { label: '中伤', value: thresholdValues[1] },
    { label: '重伤', value: thresholdValues[2] },
  ];

  return (
    <div className="damageThreshold">
      <h4>{title}</h4>
      <div className="damageScale">
        <span className="fill">无伤害</span>
        <span className="thresholdStep" title={value || ''}>
          <b>{thresholds[0].label}</b>
          <input
            type="text"
            value={thresholds[0].value}
            onChange={(event) => updateThreshold(0, event.target.value)}
            aria-label={`${title}${thresholds[0].label}阈值`}
          />
        </span>
        <span className="fill">1 血量格</span>
        <span className="thresholdStep" title={value || ''}>
          <b>{thresholds[1].label}</b>
          <input
            type="text"
            value={thresholds[1].value}
            onChange={(event) => updateThreshold(1, event.target.value)}
            aria-label={`${title}${thresholds[1].label}阈值`}
          />
        </span>
        <span className="fill">2 血量格</span>
        <span className="thresholdStep" title={value || ''}>
          <b>{thresholds[2].label}</b>
          <input
            type="text"
            value={thresholds[2].value}
            onChange={(event) => updateThreshold(2, event.target.value)}
            aria-label={`${title}${thresholds[2].label}阈值`}
          />
        </span>
        <span className="fill">3 血量格</span>
      </div>
    </div>
  );
}

function ResourceStrip() {
  const { texts, setText } = useSheet();

  const parseCount = (raw, maxCount) => {
    const digits = String(raw ?? '').replace(/[^\d]/g, '');
    if (!digits) return 0;
    return Math.min(maxCount, Math.max(0, Number(digits)));
  };

  const stepCount = (field, maxCount, delta) => {
    const currentValue = parseCount(texts[field], maxCount);
    const nextValue = Math.min(maxCount, Math.max(0, currentValue + delta));
    setText(field, String(nextValue));
  };

  const handleCountChange = (field, maxCount, rawValue) => {
    const trimmed = rawValue.trim();
    if (trimmed === '') {
      setText(field, '');
      return;
    }
    const digits = trimmed.replace(/[^\d]/g, '');
    if (!digits) return;
    setText(field, String(Math.min(maxCount, Number(digits))));
  };

  const handleCountBlur = (field, maxCount) => {
    setText(field, String(parseCount(texts[field], maxCount)));
  };

  return (
    <section className="panel resourceStrip" aria-label="灵石">
      <div className="panelTitle panelTitleCentered resourceHeader">灵石</div>
      <div className="resourceGrid">
        {resourceGroups.map(({ id, label, unit, countField, maxCount, tokenCount, tokenStep, shape }) => {
          const rawValue = texts[countField] ?? '0';
          const displayValue = String(parseCount(rawValue, maxCount));
          return (
            <div key={id} className="resourceGroup">
              <strong className="resourceGroupTitle">{label}</strong>
              <div className="resourceCountRow">
                <div className="resourceCountControl printControl">
                  <button
                    type="button"
                    className="resourceCountBtn"
                    onClick={() => stepCount(countField, maxCount, -1)}
                    aria-label={`${label}减少`}
                  >
                    <Minus size={11} strokeWidth={2.6} aria-hidden="true" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="resourceCountInput"
                    value={rawValue}
                    onChange={(event) => handleCountChange(countField, maxCount, event.target.value)}
                    onBlur={() => handleCountBlur(countField, maxCount)}
                    aria-label={`${label}数量`}
                  />
                  <button
                    type="button"
                    className="resourceCountBtn"
                    onClick={() => stepCount(countField, maxCount, 1)}
                    aria-label={`${label}增加`}
                  >
                    <Plus size={11} strokeWidth={2.6} aria-hidden="true" />
                  </button>
                  <span className="resourceCountSuffix">/ {maxCount}{unit}</span>
                </div>
                <span className="printOnly resourceCountPrint">{displayValue}/{maxCount}{unit}</span>
              </div>
              <div className="resourceTokenRow">
                <span className="resourceTokenLabel">1○ = {tokenStep}{unit}</span>
                <div className="resourceMarks" style={{ '--resource-columns': tokenCount }}>
                  {resourceMarks(tokenCount, shape || 'circle', `p1-resource-${id}`)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ConflictContent() {
  return (
    <div className="conflictContent">
      <p className="conflictActionNote">冲突场景中你的回合：1轻巧动作<br />战斗时：2轻巧动作/1全力动作</p>
      <p className="conflictDefenseNote">拆招次数记录表，更多轮次可自行记录</p>
      <div className="defenseRounds" aria-label="拆招次数记录表">
        {[1, 2, 3].map((round) => (
          <div className="defenseRound" key={round}>
            <span>第{['一', '二', '三'][round - 1]}轮</span>
            {[0, 1, 2].map((index) => <DefenseMark key={index} round={round} index={index} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function CombatPanel() {
  const { current, upgradeCards } = useSheet();
  const method = current.method;
  const buffs = getUnlockedMethodAttackBuffs(method, current.realm, upgradeCards);

  return (
    <section className="combatPanel">
      <div className="combatSkills">
        <div className="combatSkill primary">
          <b>普通攻击</b>
          <div>
            轻巧动作，对近距离 1 名目标
            <br />
            造成【核心属性】点伤害
          </div>
        </div>
        <div className="combatSkill">
          <b>法门普攻增益一</b>
          <AutoFitText className="combatBoostText" fitOptions={{ minRatio: 0.42, minPx: 6 }}>
            {buffs[0] || ''}
          </AutoFitText>
        </div>
        <div className="combatSkill">
          <b>法门普攻增益二</b>
          <AutoFitText className="combatBoostText" fitOptions={{ minRatio: 0.42, minPx: 6 }}>
            {buffs[1] || ''}
          </AutoFitText>
        </div>
      </div>
    </section>
  );
}

// 立绘面板：点击画布上传图片，支持更换 / 移除。
function DiceEffectStrip() {
  const { diceEffects, cycleDiceEffect } = useSheet();

  return (
    <div className="diceEffectStrip" aria-label="双骰结果">
      {diceLabels.map((label, index) => {
        const effect = diceEffects[index] || '无效果';
        return (
          <button
            key={label}
            type="button"
            className={`diceEffectItem state-${effect === '大失败' ? 'fail' : effect === '大成功' ? 'success' : 'none'}`}
            onClick={() => cycleDiceEffect(index)}
            aria-label={`${label}：${effect}，点击修改`}
          >
            <span>{label}</span>
            <strong>{effect}</strong>
          </button>
        );
      })}
    </div>
  );
}

function PortraitPanel() {
  const { portrait, setPortrait } = useSheet();
  const inputRef = useRef(null);

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPortrait(reader.result);
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <section className="panel portraitPanel">
      <div className="portraitBody">
        <button
          type="button"
          className={`portraitCanvas${portrait ? ' hasImage' : ''}`}
          onClick={() => inputRef.current?.click()}
          aria-label={portrait ? '更换立绘' : '上传立绘'}
        >
          {portrait ? (
            <>
              <img src={portrait} alt="角色立绘" className="portraitImage" />
              <span className="portraitReplace">更换立绘</span>
            </>
          ) : (
            <span className="portraitPlaceholder">
              <b>立绘</b>
              <small>点击上传图片</small>
            </span>
          )}
        </button>
        <DiceEffectStrip />
      </div>
      {portrait ? (
        <button
          type="button"
          className="portraitRemove"
          onClick={() => setPortrait(null)}
          aria-label="移除立绘"
          title="移除立绘"
        >
          <X size={14} strokeWidth={2.6} aria-hidden="true" />
        </button>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="portraitInput"
        onChange={handleFile}
      />
    </section>
  );
}

function PageOne() {
  const { current, fateState, fortuneOverflow, setFortuneOverflow, thresholdBonuses } = useSheet();
  const source = current.source;
  const origin = current.origin;
  const sourceCapacityBonus = (label) => getSourceCapacityBonusForLabel(source, label);

  return (
    <div className="sheet sheetPageOne">
      <SheetHeader title="角色卡 - 基础信息" />
      <main className="pageOneLayout">
        <section className="leftBlock">
          <section className="leftTop">
            <section className="leftPane">
              <InfoPanel />

              <SideTextPanel title="道心" field="daoHeart" />
              <SideTextPanel title="身份" field="identity" />

              <section className="attributeGrid">
                {attributeDefs.map(({ title, hint }) => (
                  <AttributePanel key={title} title={title} hint={hint} />
                ))}
              </section>

              <TextPanel
                title="出身效果"
                className="originEffectPanel"
                content={<FilledText value={origin ? origin.effect : ''} placeholder="选择出身后自动填充" />}
              />
            </section>

            <section className="middlePane">
              <PortraitPanel />
              <CounterBox
                title="历练点补充"
                filled={fateState.trainingSupply}
                ghost={0}
                locked
                note="GM 会使用历练点为故事带来转折与挑战"
                className="trainingCounterBox"
              />
              <CounterBox
                title="福缘点补充上限"
                filled={fateState.fortuneLimit}
                ghost={0}
                locked
                overflowCounter={{
                  value: fortuneOverflow,
                  setValue: setFortuneOverflow,
                  label: '溢出福缘点',
                }}
                note={'消耗 1 点 / 重骰 1-2 个骰子 / 此次检定值 +2 / 为故事增添一笔'}
                className="fortuneCounterBox"
              />
            </section>
          </section>

          <section className="triplePanels">
            <SelectorPanel title="道源" category="source" vertical />
            <SelectorPanel title="法门" category="method" vertical />
            <SelectorPanel title="大道" category="dao" vertical />
          </section>

          <ResourceStrip />
        </section>

        <section className="rightPane">
          <FateRibbon />
          <section className="pageOneStatusRow">
            <div className="pageOneStatusColumn">
              <section className="panel statsPanel">
                <StatRow
                  label="正常血量"
                  filled={5}
                  ghost={NORMAL_HEALTH_GHOST_COUNT}
                  capacityBonus={sourceCapacityBonus('正常血量')}
                  capacityHint="可右键切换虚实格以调整上限"
                />
                <StatRow
                  label="险境血量"
                  filled={5}
                  ghost={DANGER_HEALTH_GHOST_COUNT}
                  capacityBonus={sourceCapacityBonus('险境血量')}
                  note="先扣除正常血量格，再扣除险境血量格"
                />
                <StatRow label="灵气" filled={8} ghost={7} capacityBonus={sourceCapacityBonus('灵气')} />
                <StatRow label="储物格" filled={6} ghost={STORAGE_GHOST_COUNT} capacityBonus={sourceCapacityBonus('储物格')} />
                <StatRow
                  label="损伤"
                  filled={3}
                  ghost={0}
                  note={'受到1次重伤\n或每次进入险境血量时扣除1格'}
                  noteLineBreak
                  noteClassName="damageNote"
                />
                <StatRow
                  label="调息"
                  filled={1}
                  ghost={0}
                  note={'【轻巧动作】恢复等同于上限四分之一的灵气格，并【回气】2个【气尽】资源'}
                />
              </section>
              <section className="panel thresholdPanel" aria-label="伤害阈值">
                <div className="panelTitle panelTitleCentered">伤害阈值</div>
                <div className="thresholdPanelBody">
                  <DamageThreshold
                    title="肉体伤害阈值"
                    value={source ? source.bodyThreshold : null}
                    allBonus={thresholdBonuses.all}
                    mediumBonus={thresholdBonuses.bodyMedium}
                    heavyBonus={thresholdBonuses.bodyHeavy}
                  />
                  <DamageThreshold
                    title="神魂伤害阈值"
                    value={source ? source.soulThreshold : null}
                    allBonus={thresholdBonuses.all}
                    mediumBonus={thresholdBonuses.soulMedium}
                    heavyBonus={thresholdBonuses.soulHeavy}
                  />
                </div>
              </section>
            </div>
            <section className="panel quickReferencePanel" aria-label="动作与拆招速查">
              <div className="panelTitle panelTitleCentered">动作 / 拆招速查</div>
              <ConflictContent />
            </section>
          </section>
          <TalentBoard />
        </section>
      </main>
    </div>
  );
}

function SpellTable({ title, rows, tall = false, variant = '', prefill = [] }) {
  return (
    <section className={`panel spellTable${tall ? ' tall' : ''}${variant ? ` ${variant}` : ''}`} style={{ '--rows': rows }}>
      <div className="panelTitle panelTitleCentered">{title}</div>
      <div className="spellHead">
        <span>名称</span>
        <span>效果</span>
      </div>
      {Array.from({ length: rows }, (_, index) => {
        const entry = prefill[index];
        return (
          <div key={index} className="spellRow">
            <AutoFitText className="spellName">{entry ? entry.name : ''}</AutoFitText>
            <AutoFitText className="spellText">{entry ? entry.text : ''}</AutoFitText>
          </div>
        );
      })}
    </section>
  );
}

function PdfSheetHeader({ title = '角色卡 - 基础信息' }) {
  return (
    <header className="pdfSheetHeader">
      <img src={gameLogo} alt="逆命仙途" className="pdfLogo" />
      <h1>{title}</h1>
    </header>
  );
}

function PdfTable({ title, rows, prefill = [], className = '', children }) {
  return (
    <section className={`pdfTable ${className}`.trim()} style={{ '--rows': rows }}>
      <div className="pdfTableTitle">{title}</div>
      {children || (
        <>
          <div className="pdfTableHead">
            <span>名称</span>
            <span>效果</span>
          </div>
          {Array.from({ length: rows }, (_, index) => {
            const entry = prefill[index];
            return (
              <div key={index} className="pdfTableRow">
                <div>{entry?.name || ''}</div>
                <div>{entry?.text || ''}</div>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

function PageTwoCardGroup({
  title,
  category,
  rows,
  cards = [],
  libraryView,
  onMove,
  onExchange,
  onAdd,
  onDelete,
  className = '',
}) {
  const libraryTitle = CARD_LIBRARY_CONFIG[category]?.libraryTitle;
  return (
    <section className={`pageTwoCardGroup ${className}`.trim()} style={{ '--card-count': rows }}>
      <h2 className="pdfTableTitle">{title}</h2>
      <div className="pageTwoCardGrid">
        {Array.from({ length: rows }, (_, index) => {
          const card = cards[index];
          return (
            <article
              key={card?.key || `${title}-${index}`}
              className={`pageTwoCard${card ? ' filled' : ' empty'}${libraryView ? ' interactiveCardSurface' : ''}`}
              data-grid-cell="p2-card"
              data-grid-location={category || title}
            >
              <CornerMark
                id={`p2-${category || title}-${index}-corner`}
                ariaLabel={`${title}第 ${index + 1} 格左上角标记`}
              />
              <h3>{card?.name || '名称'}</h3>
              <AutoFitText className="pageTwoCardText" fitOptions={{ minRatio: 0.48, minPx: 8 }}>
                {card?.text || ''}
              </AutoFitText>
              {card && libraryView ? (
                <CardActionMenu
                  cardName={card.name}
                  actions={[
                    ...(!libraryView.libraryFull ? [{
                      label: `存入${libraryTitle}`,
                      onSelect: () => onMove(category, card.key, 'library'),
                    }] : []),
                    ...(libraryView.library.length ? [{
                      label: '交换',
                      onSelect: () => onExchange(category, card, 'slot'),
                    }] : []),
                    ...(card.manual ? [{
                      label: '删除',
                      destructive: true,
                      onSelect: () => onDelete(category, card.key),
                    }] : []),
                  ]}
                />
              ) : libraryView ? (
                <CardActionMenu
                  cardName={`空白${title}卡片`}
                  actions={[{
                    label: '添加',
                    onSelect: () => onAdd(category),
                  }]}
                />
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function PdfCheck({ label, double = false }) {
  return (
    <span className="pdfCheckLine">
      <span className="pdfCheck" />
      {double ? <span className="pdfCheck" /> : null}
      {label ? <span>{label}</span> : null}
    </span>
  );
}

function PdfClickableCheck({ id, label, ariaLabel = '', double = false, exclusiveGroup = '', onToggle }) {
  const groupId = id || `pdf-check-${label || 'blank'}`;
  const { setMarkStates } = useSheet();
  const handleToggle = (filled) => {
    if (exclusiveGroup && filled) {
      setMarkStates((store) => Object.fromEntries(Object.entries(store).map(([key, value]) => (
        key.startsWith(`${exclusiveGroup}-`) && key !== `${groupId}:0`
          ? [key, { ...value, filled: false }]
          : [key, value]
      ))));
    }
    onToggle?.(filled);
  };
  return (
    <span className="pdfCheckLine interactive">
      <ClickableMark id={`${groupId}:0`} ariaLabel={ariaLabel || (label ? `${label} 标记 1` : '标记')} onToggle={handleToggle} />
      {double ? <ClickableMark id={`${groupId}:1`} ariaLabel={label ? `${label} 标记 2` : '标记 2'} onToggle={handleToggle} /> : null}
      {label ? <span>{label}</span> : null}
    </span>
  );
}

function PdfActionCheck({ label, action, breakthroughId }) {
  const { breakthroughChoices, breakthroughAvailability, triggerBreakthroughOption } = useSheet();
  const selected = breakthroughChoices[breakthroughId]?.selectedOptionIds?.includes(action) || false;
  const available = breakthroughAvailability[breakthroughId] || false;

  return (
    <span className="pdfCheckLine interactive">
      <button
        type="button"
        className={`mark ${selected ? 'filled' : ''}`.trim()}
        onClick={() => triggerBreakthroughOption(breakthroughId, action)}
        disabled={!available}
        aria-label={`${label} 标记`}
        aria-pressed={selected}
      />
      <span>{label}</span>
    </span>
  );
}

function PdfMarks({ solid = 3, ghost = 3 }) {
  return (
    <span className="pdfMarks">
      {Array.from({ length: solid }, (_, index) => <span key={`s-${index}`} />)}
      {Array.from({ length: ghost }, (_, index) => <span key={`g-${index}`} className="ghost" />)}
    </span>
  );
}

function PdfClickableMarks({ solid = 3, ghost = 3, label = '方格', groupId = label }) {
  return (
    <span className="pdfMarks interactive">
      {Array.from({ length: solid }, (_, index) => (
        <ClickableMark key={`s-${index}`} id={`${groupId}:solid:${index}`} ariaLabel={`${label} ${index + 1}`} />
      ))}
      {Array.from({ length: ghost }, (_, index) => (
        <ClickableMark
          key={`g-${index}`}
          id={`${groupId}:ghost:${index}`}
          initialState="ghost"
          ariaLabel={`${label} 虚线 ${index + 1}`}
        />
      ))}
    </span>
  );
}

function FormulaCell({ value }) {
  return <span className="formulaCell">{value}</span>;
}

function EditableFormulaCell({ prefix, field, ariaLabel }) {
  const { texts, setText } = useSheet();
  return (
    <span className="formulaCell editable">
      <span>{prefix}</span>
      <input
        className="printControl"
        type="text"
        value={texts[field] || ''}
        onChange={(event) => setText(field, event.target.value)}
        aria-label={ariaLabel}
      />
      <PrintValue value={texts[field] || ''} className="formulaPrintValue" />
      <span>】</span>
    </span>
  );
}

function PdfTextInput({ field, label }) {
  const { texts, setText } = useSheet();
  return (
    <>
      <input
        className="pdfTextInput printControl"
        type="text"
        value={texts[field] || ''}
        onChange={(event) => setText(field, event.target.value)}
        aria-label={label}
      />
      <PrintValue value={texts[field] || ''} className="pdfTextInput" />
    </>
  );
}

function EditableFeatureTable({ rows, namePrefix, effectPrefix, className = '' }) {
  const { texts, setText } = useSheet();
  const isBeastSpellEditor = className.split(/\s+/).includes('followerMoves');
  return (
    <div
      className={`featureRows editableFeatureTable ${className}`.trim()}
      data-editable-region={isBeastSpellEditor ? 'beast-spell-editor' : undefined}
    >
      <div className="featureTableHead">
        <span />
        <span>名称</span>
        <span>效果</span>
      </div>
      {rows.map((label, index) => {
        const nameField = `${namePrefix}${index}`;
        const effectField = `${effectPrefix}${index}`;
        return (
          <div key={label} className="featureRow">
            <span>{label}</span>
            <input
              className="printControl"
              type="text"
              value={texts[nameField] || ''}
              onChange={(event) => setText(nameField, event.target.value)}
              aria-label={`${label}名称`}
              data-editable-field={isBeastSpellEditor ? 'beast-spell-name' : undefined}
            />
            <PrintValue value={texts[nameField] || ''} className="featurePrintValue" />
            <textarea
              className="printControl"
              value={texts[effectField] || ''}
              onChange={(event) => setText(effectField, event.target.value)}
              aria-label={`${label}效果`}
              data-editable-field={isBeastSpellEditor ? 'beast-spell-effect' : undefined}
            />
            <PrintValue value={texts[effectField] || ''} className="featurePrintValue" />
          </div>
        );
      })}
    </div>
  );
}

function PageTwo() {
  const {
    current,
    texts,
    setText,
    upgradeCards,
    libraryViews,
    moveLibraryCard,
    beginLibraryExchange,
    openManualCardPrompt,
    deleteCardFromLibrary,
  } = useSheet();
  const attackBuffs = getUnlockedMethodAttackBuffs(current.method, current.realm, upgradeCards);

  return (
    <PageTwoDeck
      current={current}
      texts={texts}
      setText={setText}
      libraryViews={libraryViews}
      attackBuffs={attackBuffs}
      onMove={moveLibraryCard}
      onExchange={beginLibraryExchange}
      onAdd={openManualCardPrompt}
      onDelete={deleteCardFromLibrary}
      renderText={(text, className) => (
        <AutoFitText className={className} fitOptions={{ minRatio: 0.48, minPx: 8 }}>
          {text || ''}
        </AutoFitText>
      )}
    />
  );
}

function PageThree() {
  const { current, upgradeCards, markStates, texts, setText } = useSheet();
  const formationFeatureRows = ['固定特征壹', '固定特征贰', '临时特征壹', '临时特征贰', '临时特征叁', '临时特征肆'];
  const followerMoveRows = ['普攻', '初始神通', '神通壹', '神通贰', '神通叁', '秘法壹'];
  const learnedMethodNames = getLearnedMethodNames(current, upgradeCards);
  const hasFormationMethod = learnedMethodNames.includes('阵修');
  const hasPuppetMethod = learnedMethodNames.includes('傀修');
  const hasBeastMethod = learnedMethodNames.includes('兽修');
  const showsFollowerPanel = hasFormationMethod || hasPuppetMethod || hasBeastMethod;
  const hasSelectedBeastFollower = Boolean(markStates['p3-follower-kind-beast:0']?.filled);
  const fillBeastBloodlineSpell = (bloodlineId, selected) => {
    const currentSpell = {
      name: texts.followerMoveName1 || '',
      text: texts.followerMoveEffect1 || '',
    };
    const nextSpell = getBloodlineSelectionText(currentSpell, bloodlineId, selected);
    if (nextSpell.name !== currentSpell.name) setText('followerMoveName1', nextSpell.name);
    if (nextSpell.text !== currentSpell.text) setText('followerMoveEffect1', nextSpell.text);
  };

  return (
    <div className="sheet pdfSheet">
      <PdfSheetHeader />
      <main className="pdfPageBody pdfThreeGrid">
        {hasFormationMethod ? (
          <>
            <section className="pdfBlock formationBasics">
              <div className="pdfTableTitle">阵法·基础信息</div>
              <div className="formLine"><span>阵法名称</span><PdfTextInput field="formationName" label="阵法名称" /></div>
              <div className="formLine"><span>检定加值</span><PdfTextInput field="formationBonus" label="阵法检定加值" /></div>
              <div className="formLine split">
                <span>护阵难度</span><EditableFormulaCell prefix="9+【" field="formationGuardDifficulty" ariaLabel="护阵难度加值" />
                <span>破阵难度</span><EditableFormulaCell prefix="10+【" field="formationBreakDifficulty" ariaLabel="破阵难度加值" />
              </div>
              <div className="formationLife">
                <span>破阵命盘</span>
                <div>
                  <PdfClickableMarks solid={4} ghost={2} label="破阵命盘" groupId="p3-formation-break-track" />
                  <p>当破阵命盘被对方推进后，所有的临时特征会暂时失效</p>
                  <p>你可以通过推进动作将破阵命盘独立刻度擦除，并重新将所有临时特征激活</p>
                </div>
              </div>
              <EditableFeatureTable
                rows={formationFeatureRows}
                namePrefix="formationFeatureName"
                effectPrefix="formationFeatureEffect"
              />
            </section>

            <PdfTable title="特征库" rows={1} className="plainBlock traitLibrary">
              <div className="emptyLarge" />
            </PdfTable>

            <section className="pdfBlock upgradeBlock">
              <div className="pdfTableTitle">阵法升级</div>
              <div className="upgradeIntro">当你拥有阵法后<br />你每次境界提升时<br />都可以标记一项进行升级</div>
              <div className="upgradeChecks">
                <PdfClickableCheck id="p3-formation-upgrade-reinforce" label="加固阵法 - 破阵命盘刻度 +1" double />
                <PdfClickableCheck id="p3-formation-upgrade-trap" label="增加机关 - 破阵难度 +1" />
                <PdfClickableCheck id="p3-formation-upgrade-study" label="修习阵法 - 护阵难度 +1" />
                <PdfClickableCheck id="p3-formation-upgrade-backlash" label="阵法反噬 - 当对方破阵命盘未推进成功时，可对其触发一个临时特征（需标记 2 次进行升级）" double />
                <PdfClickableCheck id="p3-formation-upgrade-repair" label="阵法修复 - 轮次结束时，破阵命盘会自动擦除 1 格（需标记 2 次进行升级）" double />
              </div>
            </section>
          </>
        ) : (
          <section className="pdfBlock methodExclusiveBlank methodExclusiveBlankFormation">
            <div>
              <strong>阵修专属页面</strong>
            </div>
          </section>
        )}

        {showsFollowerPanel ? (
          <>
            <section className="pdfBlock followerBasics">
              <div className="pdfTableTitle">随从·基础信息</div>
              <div className="formLine"><span>随从名称</span><PdfTextInput field="followerName" label="随从名称" /></div>
              <div className="formLine"><span>检定加值</span><EditableFormulaCell prefix="2+【" field="followerBonus" ariaLabel="随从检定加值" /></div>
              <div className="formLine split wide">
                <span>种类</span>
                <PdfClickableCheck id="p3-follower-kind-beast" label="灵兽（血量格扣除完后会对主人造成一次中度伤害）" />
                <PdfClickableCheck id="p3-follower-kind-puppet" label="傀儡（血量格扣除完时会扣除主人 1 灵气格）" />
              </div>
              <div className="formLine"><span>正常血量</span><PdfClickableMarks label="正常血量" groupId="p3-follower-normal-hp" /></div>
              <div className="formLine"><span>险境血量</span><PdfClickableMarks label="险境血量" groupId="p3-follower-danger-hp" /></div>
              <div className="thresholdBand">
                {['肉体伤害阈值', '神魂伤害阈值'].map((label) => (
                  <div key={label}>
                    <span>{label}</span>
                    <b>无伤害</b><em>轻伤 <FormulaCell value="5+【 】" /></em><b>1 血量格</b>
                    <em>中伤 <FormulaCell value="7+【 】" /></em><b>2 血量格</b>
                    <em>重伤 <FormulaCell value="11+【 】" /></em><b>3 血量格</b>
                  </div>
                ))}
              </div>
              <EditableFeatureTable
                rows={followerMoveRows}
                namePrefix="followerMoveName"
                effectPrefix="followerMoveEffect"
                className="followerMoves"
              />
            </section>

            <section className="pdfBlock followerUpgrade">
              <div className="pdfTableTitle">随从升级</div>
              <div className="upgradeIntro">当你拥有随从后<br />你每次境界提升时<br />都可以标记一项进行升级</div>
              <div className="upgradeChecks twoCol">
                <PdfClickableCheck id="p3-follower-upgrade-hp" label="正常血量格 +1" double />
                <PdfClickableCheck id="p3-follower-upgrade-danger-hp" label="险境血量格 +1" double />
                <PdfClickableCheck id="p3-follower-upgrade-counter" label="获得 1 拆招次数（无需消耗灵气）" />
                <PdfClickableCheck id="p3-follower-upgrade-body" label="肉体中伤与重伤阈值 +1" />
                <PdfClickableCheck id="p3-follower-upgrade-guard" label="护主 - 当你首次血量归零时，如果随从没有退场，随从会保护你，让你以 1 血量格保留下来" />
                <PdfClickableCheck id="p3-follower-upgrade-soul" label="神魂中伤与重伤阈值 +1" />
                <PdfClickableCheck id="p3-follower-upgrade-rest" label="长休时，额外奖励 - 与你的随从互动，获得 1 福缘点" />
                <PdfClickableCheck id="p3-follower-upgrade-bonus" label="检定值 +1" />
              </div>
            </section>
          </>
        ) : (
          <section className="pdfBlock methodExclusiveBlank methodExclusiveBlankPuppet">
            <div>
              <strong>随从专属页面</strong>
            </div>
          </section>
        )}

        {showsFollowerPanel && hasSelectedBeastFollower ? (
          <>
            <section className="pdfBlock bloodlineBlock">
              <div className="pdfTableTitle">灵兽血脉</div>
              <div className="bloodlineNote">你的兽修精进时<br />灵兽的血脉就会进行一次血脉升级<br />创建你的本命灵兽时<br />选择血脉并获取增益</div>
              <div className="bloodlineTable" role="group" aria-label="灵兽血脉（单选）">
                <div><span /><b>名称</b><b>初始能力</b><b>进阶能力</b></div>
                {['凶杀血脉', '灵法血脉', '铁骨血脉', '愈灵血脉', '缚影血脉', '追风血脉'].map((name, index) => (
                  <div key={name}>
                    <PdfClickableCheck
                      id={`p3-bloodline-${index}`}
                      label=""
                      ariaLabel={`${name}选择`}
                      exclusiveGroup="p3-bloodline"
                      onToggle={(selected) => fillBeastBloodlineSpell(`p3-bloodline-${index}`, selected)}
                    />
                    <span>{name}</span>
                    <span>{['所有伤害 +1', '首次使用神通不扣除主人灵气格', '血量格 +1', '习得神通 - 疗愈', '习得神通 - 缚身', '在一个场景中一次，可携带主人进行一次远距离移动'][index]}</span>
                    <span>{['具有优势时，破置值 -1', '可以从道源神通中学习一个', '首次受到的中度伤害无效', '退场时主人不会受到伤害', '对具有异常状态的敌人检定具有优势', '不受缓速影响'][index]}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : !showsFollowerPanel ? (
          <section className="pdfBlock methodExclusiveBlank methodExclusiveBlankBeast">
            <div>
              <strong>灵兽专属页面</strong>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function PageBackground() {
  const { current, specialQuestionnaires, setSpecialQuestionnaireValue } = useSheet();
  const selectionSections = ['source', 'method', 'dao'].map((category) => {
    const option = current[category];
    const questions = getSpecialQuestionnaireQuestions(option);
    return {
      category,
      label: specialQuestionnaireLabels[category],
      option,
      questions,
      answers: getSpecialQuestionnaireAnswersForOption(
        specialQuestionnaires,
        category,
        option?.name,
        questions.length,
      ),
    };
  });
  const profileFields = [
    {
      field: 'characterIntroduction',
      title: '角色简介',
      placeholder: '写下对您的角色的概括性介绍，包括他们的过去、经历和个性特征。请注意，角色真正的性格和背景特质应当在游戏中体现出来，这里只是简短的概括和提示。',
    },
    {
      field: 'characterAppearance',
      title: '角色形象',
      placeholder: '写下您的角色的性别、年龄、外貌和服装等外观特征。如果您的角色有什么特征或者与众不同之处，也可以记录在这里。',
    },
    {
      field: 'immortalJourneyNotes',
      title: '仙途小记',
      placeholder: '写下您角色经历的重大事件，值得注意的线索，目前的角色的状态和思考，或者其他值得记录的重要信息。',
    },
  ];

  return (
    <div className="sheet pdfSheet sheetBackgroundPage">
      <PdfSheetHeader />
      <main className="pdfPageBody backgroundPrintGrid">
        {selectionSections.map(({ category, label, option, questions, answers }) => (
          <section
            key={category}
            className="backgroundQuestionnaireBlock"
          >
            <header>
              <span>{label}</span>
              <strong>{option?.name || '未选择'}</strong>
            </header>
            {option && questions.length ? (
              <div className="backgroundQuestionList">
                {questions.map((question, index) => (
                  <article key={`${category}-${index}`} className="backgroundQuestionItem">
                    <div className="backgroundQuestionText">
                      <b>{index + 1}</b>
                      <span>{question}</span>
                    </div>
                    <textarea
                      className="backgroundAnswerText"
                      value={answers[index] || ''}
                      onChange={(event) => setSpecialQuestionnaireValue(
                        category,
                        option.name,
                        questions.length,
                        index,
                        event.target.value,
                      )}
                      aria-label={`${option.name}：${question}`}
                      placeholder="填写你的回答"
                    />
                  </article>
                ))}
              </div>
            ) : (
              <div className="backgroundEmptyState">选择{label}后，这里会显示对应问卷与答案。</div>
            )}
          </section>
        ))}
        <section className="backgroundProfileFields" aria-label="角色背景补充记录">
          {profileFields.map(({ field, title, placeholder }) => (
            <article key={field} className="backgroundProfileField">
              <h2>{title}</h2>
              <div className="backgroundProfileInput">
                <FillTextarea
                  field={field}
                  label={title}
                  placeholder={placeholder}
                  className="backgroundProfileTextarea"
                />
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

function BreakthroughPanel({ breakthroughId, title, stages }) {
  const options = getBreakthroughChoiceOptions(breakthroughId);
  const isFoundation = breakthroughId === 'foundation-early';
  return (
    <section className="breakthroughPanel">
      <div className="breakthroughStage">
        <strong>{title}</strong>
        {stages.map((stage) => (
          <div key={stage.label} className="stageStep">
            <b>{stage.label.split('').map((char) => <span key={char}>{char}</span>)}</b>
            {stage.checked ? (
              <span className="stageTaskList">
                {stage.text.split('\n').map((line) => (
                  <span key={line} className="stageTask">
                    <span className="pdfCheck" />
                    <span>{line}</span>
                  </span>
                ))}
              </span>
            ) : (
              <span>{stage.text}</span>
            )}
          </div>
        ))}
      </div>
      <div className="breakthroughSeal">突破</div>
      <div className="breakthroughResult">
        <div className="resultPrimary">
          境界提升至{isFoundation ? '筑基前期' : '金丹前期'}，境界乘值 +1<br />
          {isFoundation ? <><span>将真元上限增加 1 格</span><br /></> : null}
          根据已修习的法门选择 1 张本源感悟卡<br />
          {isFoundation ? <><span>核心属性 +1</span><br /></> : null}
          所有阈值 +3<br />
          灵气格 +2{isFoundation ? <><br /><span>升级你的法门至进阶</span></> : null}
        </div>
        <div className="breakthroughOptionHint">
          在以下升级选项中标记至多 2 格<br />
          每标记 1 格获取一次对应提升
        </div>
        <div className="resultChecks">
          {options.map((option) => (
            <PdfActionCheck
              key={`${breakthroughId}-${option.id}`}
              breakthroughId={breakthroughId}
              action={option.id}
              label={option.label}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function PageFour() {
  return (
    <div className="sheet pdfSheet">
      <PdfSheetHeader />
      <main className="pdfPageBody pdfFourGrid">
        <div className="breakthroughStack">
          <BreakthroughPanel
            breakthroughId="foundation-early"
            title="练气期"
            stages={[
              { label: '前期', text: '根据道源选取初始神通与秘法\n根据法门选择 1 张练气期感悟卡', checked: true },
              { label: '中期', text: '根据道源选取自选神通 1 个\n并选择 1 个练气期凡阶灵宝' },
              { label: '后期', text: '根据法门选择 1 张练气期感悟卡\n根据大道选择 1 个功法' },
            ]}
          />
          <BreakthroughPanel
            breakthroughId="golden-core"
            title="筑基期"
            stages={[
              { label: '前期', text: '根据法门选择 1 张筑基期感悟卡\n并选择 1 个灵宝' },
              { label: '中期', text: '根据道源选取自选神通与秘法各 1 个' },
              { label: '后期', text: '根据法门选择 1 张筑基期感悟卡\n根据大道选择 1 个筑基期功法' },
            ]}
          />
        </div>
        <div className="pdfBlankHalf" />
      </main>
    </div>
  );
}

function EditablePdfField({ field, label, multiline = false, className = '' }) {
  const { texts, setText } = useSheet();
  const Control = multiline ? 'textarea' : 'input';
  return (
    <>
      <Control
        className={`pdfEditable printControl ${className}`.trim()}
        type={multiline ? undefined : 'text'}
        value={texts[field] || ''}
        onChange={(event) => setText(field, event.target.value)}
        aria-label={label}
      />
      <PrintValue value={texts[field]} className={`pdfEditable ${className}`.trim()} />
    </>
  );
}

function CraftProgress({ index }) {
  const { texts, setText } = useSheet();
  const maxField = `craftProgressMax${index}`;
  const progressField = `craftProgress${index}`;
  const max = Math.min(12, Math.max(1, Number.parseInt(texts[maxField], 10) || 1));
  const progress = Math.min(max, Math.max(0, Number.parseInt(texts[progressField], 10) || 0));
  const setMax = (value) => {
    const nextMax = Math.min(12, Math.max(1, Number.parseInt(value, 10) || 1));
    setText(maxField, String(nextMax));
    if (progress > nextMax) setText(progressField, String(nextMax));
  };
  const setProgress = (value) => setText(progressField, String(value === progress ? value - 1 : value));

  return (
    <div className="craftProgressControl">
      <div className="craftProgressTrack" style={{ '--progress-count': max }} aria-label={`造物 ${index + 1} 当前进度 ${progress}/${max}`}>
        {Array.from({ length: max }, (_, step) => {
          const value = step + 1;
          return (
            <button
              key={value}
              type="button"
              className={value <= progress ? 'filled' : ''}
              onClick={() => setProgress(value)}
              aria-label={`将造物 ${index + 1} 进度设为 ${value}`}
              aria-pressed={value <= progress}
            />
          );
        })}
      </div>
      <label className="craftProgressMax">
        <span>上限</span>
        <input
          className="printControl"
          type="number"
          min="1"
          max="12"
          value={max}
          onChange={(event) => setMax(event.target.value)}
          aria-label={`造物 ${index + 1} 进度上限`}
        />
        <PrintValue value={max} />
      </label>
    </div>
  );
}

function CraftCard({ index }) {
  return (
    <section className="craftCard">
      <div><span>名称</span><EditablePdfField field={`craftName${index}`} label={`造物 ${index + 1} 名称`} /></div>
      <div><span>效果</span><EditablePdfField field={`craftEffect${index}`} label={`造物 ${index + 1} 效果`} multiline /></div>
      <div className="craftProgressRow"><span>进度</span><CraftProgress index={index} /></div>
    </section>
  );
}

function TreasureLibrary() {
  const { libraryViews, moveLibraryCard, beginLibraryExchange, deleteCardFromLibrary } = useSheet();
  const view = libraryViews.treasures;
  return (
    <section className="pdfTable treasureTable interactiveTreasureLibrary" style={{ '--rows': 4 }}>
      <div className="pdfTableTitle">
        灵宝库
        <span>{view.library.length}/4</span>
      </div>
      <div className="pdfTableHead">
        <span>名称</span>
        <span>效果</span>
      </div>
      {Array.from({ length: 4 }, (_, index) => {
        const card = view.library[index];
        return (
          <article key={card?.key || index} className={`pdfTableRow${card ? ' filled interactiveCardSurface' : ' empty'}`}>
            <div>{card?.name || ''}</div>
            <div className="treasureLibraryEffect">
              <span>{card?.text || ''}</span>
              {card ? (
                <CardActionMenu
                  cardName={card.name}
                  actions={[
                    ...(!view.slotFull ? [{
                      label: '移出',
                      onSelect: () => moveLibraryCard('treasures', card.key, 'slot'),
                    }] : []),
                    ...(view.slots.length ? [{
                      label: '交换',
                      onSelect: () => beginLibraryExchange('treasures', card, 'library'),
                    }] : []),
                    {
                      label: '删除',
                      destructive: true,
                      onSelect: () => deleteCardFromLibrary('treasures', card.key),
                    },
                  ]}
                />
              ) : null}
            </div>
          </article>
        );
      })}
    </section>
  );
}

function PageFive() {
  const { current, upgradeCards } = useSheet();
  const techniques = getUnlockedMethodTechniques(current.method, current.realm, upgradeCards);
  return (
    <div className="sheet pdfSheet">
      <PdfSheetHeader />
      <main className="pdfPageBody pdfFiveGrid">
        <TreasureLibrary />
        <PdfTable title="已学习技艺列表" rows={2} className="learnedSkills">
          <div className="learnedSkillRows">
            {Array.from({ length: 2 }, (_, index) => {
              const technique = techniques[index];
              return (
                <article key={index} className={`learnedSkill${technique ? ' filled' : ' empty'}`}>
                  <h3>{technique?.name || ''}</h3>
                  <AutoFitText className="learnedSkillText" fitOptions={{ minRatio: 0.48, minPx: 8 }}>
                    {technique?.text || ''}
                  </AutoFitText>
                </article>
              );
            })}
          </div>
        </PdfTable>
        <PdfTable title="储物袋" rows={3} className="bagTable">
          <div className="bagRows">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index}>
                <EditablePdfField field={`bagItem${index}`} label={`储物袋第 ${index + 1} 格`} multiline />
              </div>
            ))}
          </div>
        </PdfTable>
        <section className="craftsPanel">
          <div className="craftsTitle">技艺造物</div>
          <div className="craftList">
            {Array.from({ length: 4 }, (_, index) => <CraftCard key={index} index={index} />)}
          </div>
        </section>
      </main>
    </div>
  );
}

function PageSixConnected() {
  const {
    libraryViews,
    moveLibraryCard,
    beginLibraryExchange,
    deleteCardFromLibrary,
    texts,
    setText,
  } = useSheet();
  const recordValues = {
    storage: Array.from({ length: 4 }, (_, index) => texts[`pageSixStorage${index}`] || ''),
    soulSea: Array.from({ length: 4 }, (_, index) => texts[`pageSixSoulSea${index}`] || ''),
  };
  return (
    <PageSix
      libraryViews={libraryViews}
      onMove={moveLibraryCard}
      onExchange={beginLibraryExchange}
      onDelete={deleteCardFromLibrary}
      records={recordValues}
      onRecordChange={(area, index, value) => setText(
        area === 'storage' ? `pageSixStorage${index}` : `pageSixSoulSea${index}`,
        value,
      )}
    />
  );
}

function renderSheetPage(pageId) {
  if (pageId === 'p1') return <PageOne />;
  if (pageId === 'p2') return <PageTwo />;
  if (pageId === 'p3') return <PageThree />;
  if (pageId === 'p4') return <PageFour />;
  if (pageId === 'p5') return <PageFive />;
  if (pageId === 'p6') return <PageSixConnected />;
  return <PageBackground />;
}

function PrintPageRenderer({ pages }) {
  const { current, texts, upgradeCards, libraryViews } = useSheet();
  const attackBuffs = getUnlockedMethodAttackBuffs(current.method, current.realm, upgradeCards);
  const { printPages } = buildPageTwoDeckData({
    current,
    texts,
    libraryViews,
    attackBuffs,
  });

  const expandedPages = pages.flatMap((page) => {
    if (page.id === 'p2') {
      return printPages.map((cards, pageIndex) => ({
        key: `p2-${pageIndex}`,
        id: 'p2',
        portrait: true,
        render: () => (
          <PageTwoPrintSheet
            cards={cards}
            pageIndex={pageIndex}
            totalPages={printPages.length}
            characterName={texts.name || ''}
            renderText={(text, className) => (
              <AutoFitText className={className} fitOptions={{ minRatio: 0.48, minPx: 8 }}>
                {text || ''}
              </AutoFitText>
            )}
          />
        ),
      }));
    }
    return [{
      key: page.id,
      id: page.id,
      portrait: false,
      render: () => renderSheetPage(page.id),
    }];
  });

  const lastPageIndex = expandedPages.length - 1;
  return (
    <div className="printPageStack" aria-hidden="true" inert={true}>
      {expandedPages.map((page, index) => (
        <section
          key={page.key}
          className={`printPage printPage-${page.id}${page.portrait ? ' printPage-portrait' : ''}${index === lastPageIndex ? ' lastPrintPage' : ''}`}
        >
          {page.render()}
        </section>
      ))}
    </div>
  );
}

// 资源库弹窗：以卡片形式展示某一分类的全部条目及详细说明。
function ResourceLibrary() {
  const {
    library,
    openLibrary,
    selections,
    select,
  } = useSheet();
  if (!library) return null;

  const { label, options } = LIBRARY[library];
  const selectedIndex = selections[library];

  const choose = (index) => {
    select(library, index);
    openLibrary(null);
  };

  return (
    <div className="libraryOverlay" onClick={() => openLibrary(null)} role="presentation">
      <div className="libraryModal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={`资源库 ${label}`}>
        <header className="libraryHeader">
          <h2>资源库<span className="librarySep">·</span>{label}</h2>
          <button type="button" className="libraryClose" onClick={() => openLibrary(null)} aria-label="关闭">
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>
        <div className="libraryGrid">
          <button
            type="button"
            className={`libraryCard blank${selectedIndex == null ? ' selected' : ''}`}
            onClick={() => choose(null)}
          >
            <div className="libraryCardTitle">留空</div>
            <div className="libraryCardBody">不选择任何{label}，相关栏目保持空白。</div>
          </button>
          {options.map((option, index) => (
            <button
              key={option.name}
              type="button"
              className={`libraryCard${selectedIndex === index ? ' selected' : ''}`}
              onClick={() => choose(index)}
            >
              <div className="libraryCardTitle">{option.name}</div>
              <div className="libraryCardBody">{option.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function UpgradeSelectionModal() {
  const {
    upgradePrompt,
    setUpgradePrompt,
    commitPromptSelections,
  } = useSheet();
  const [selected, setSelected] = useState({});

  useEffect(() => {
    setSelected({});
  }, [upgradePrompt]);

  if (!upgradePrompt) return null;

  const sections = upgradePrompt.sections || [];
  const selectCard = (section, card) => {
    setSelected((prev) => ({ ...prev, [section.key]: card }));
  };
  const ready = sections.every((section) => selected[section.key]);
  const confirm = () => {
    const selectedSections = sections.map((section) => ({
      key: section.key,
      target: section.target,
      sourceKind: section.sourceKind,
      cards: selected[section.key] ? [selected[section.key]] : [],
    }));
    commitPromptSelections(selectedSections);
    setUpgradePrompt(null);
  };

  return (
    <div className="libraryOverlay" onClick={() => setUpgradePrompt(null)} role="presentation">
      <div className="libraryModal methodInsightModal upgradeModal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={upgradePrompt.title}>
        <header className="libraryHeader">
          <h2>{upgradePrompt.kind === 'initial-resources' ? '资源选择' : '升级选择'}<span className="librarySep">·</span>{upgradePrompt.title}</h2>
          <button type="button" className="libraryClose" onClick={() => setUpgradePrompt(null)} aria-label="关闭">
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>
        <div className="libraryToolbar">
          <button type="button" className="libraryBack" onClick={() => setUpgradePrompt(null)}>稍后再选</button>
          <div className="libraryChoiceSummary">
            {sections.map((section) => (
              <span key={section.key}>{section.title}：{selected[section.key] ? formatCardDisplayName(selected[section.key]) : '未选择'}</span>
            ))}
          </div>
          <button type="button" className="libraryDone" onClick={confirm} disabled={!ready}>填入卡面</button>
        </div>
        <div className="libraryInsightScroll">
          {sections.map((section) => (
            <section key={section.key} className="libraryChoiceSection">
              <div className="librarySectionTitle">
                <h3>{section.title}</h3>
                <span>{section.hint}</span>
              </div>
              <div className="libraryGrid libraryInsightGrid">
                {section.options.length ? section.options.map((option) => (
                  <button
                    key={option.name}
                    type="button"
                    className={`libraryCard${selected[section.key]?.name === option.name ? ' selected' : ''}`}
                    onClick={() => selectCard(section, option)}
                  >
                    <div className="libraryCardTitle">{formatCardDisplayName(option)}</div>
                    <div className="libraryCardBody">{option.text || option.desc || option.effect || ''}</div>
                  </button>
                )) : (
                  <div className="libraryEmptyState">{section.hint || '当前没有可选资源，请先补全前置选择。'}</div>
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function RealmHistoryModal() {
  const {
    current,
    realmHistoryOpen,
    reachableRealms,
    selectReachedRealm,
    setRealmHistoryOpen,
  } = useSheet();

  if (!realmHistoryOpen) return null;

  return (
    <div className="libraryOverlay" onClick={() => setRealmHistoryOpen(false)} role="presentation">
      <div className="libraryModal realmHistoryModal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="选择已到达境界">
        <header className="libraryHeader">
          <h2>境界<span className="librarySep">·</span>已到达</h2>
          <button type="button" className="libraryClose" onClick={() => setRealmHistoryOpen(false)} aria-label="关闭">
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>
        <div className="realmHistoryGrid">
          {reachableRealms.map((realm, index) => (
            <button
              key={realm.name}
              type="button"
              className={`realmHistoryCard${current.realm?.name === realm.name ? ' selected' : ''}`}
              onClick={() => selectReachedRealm(index)}
            >
              <span>{realm.name}</span>
              <small>{realm.ability}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function AttributeChoiceModal() {
  const {
    attributeChoicePrompt,
    setAttributeChoicePrompt,
    confirmAttributeChoices,
  } = useSheet();
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    setSelected([]);
  }, [attributeChoicePrompt]);

  if (!attributeChoicePrompt) return null;

  const toggle = (title) => {
    setSelected((prev) => {
      if (prev.includes(title)) return prev.filter((entry) => entry !== title);
      if (prev.length >= 2) return prev;
      return [...prev, title];
    });
  };

  return (
    <div className="libraryOverlay" onClick={() => setAttributeChoicePrompt(null)} role="presentation">
      <div className="libraryModal attributeChoiceModal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="选择非核心属性">
        <header className="libraryHeader">
          <h2>属性分配<span className="librarySep">·</span>两个非核心属性 +1</h2>
          <button type="button" className="libraryClose" onClick={() => setAttributeChoicePrompt(null)} aria-label="关闭">
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>
        <div className="attributeChoiceGrid">
          {attributeChoicePrompt.choices.map((choice) => (
            <button
              key={choice.title}
              type="button"
              className={`attributeChoiceCard${selected.includes(choice.title) ? ' selected' : ''}`}
              onClick={() => toggle(choice.title)}
            >
              <span>{choice.title}</span>
              <strong>当前 {choice.value || '0'}</strong>
            </button>
          ))}
        </div>
        <footer className="attributeChoiceFooter">
          <span>已选择 {selected.length}/2</span>
          <button type="button" className="libraryDone" onClick={() => confirmAttributeChoices(selected)} disabled={selected.length !== 2}>
            确认分配
          </button>
        </footer>
      </div>
    </div>
  );
}

function SaveArchiveModal({ onJsonImport }) {
  const {
    saveOpen,
    setSaveOpen,
    saveSlots,
    activeSaveSlotId,
    handleSaveCurrent,
    loadSaveSlot,
    renameSlot,
    removeSaveSlot,
  } = useSheet();
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [draftName, setDraftName] = useState('');
  const importInputRef = useRef(null);

  useEffect(() => {
    if (!saveOpen) {
      setEditingSlotId(null);
      setDraftName('');
    }
  }, [saveOpen]);

  if (!saveOpen) return null;

  const full = saveSlots.length >= 10;
  const startEditing = (slot) => {
    setEditingSlotId(slot.id);
    setDraftName(slot.name);
  };
  const cancelEditing = () => {
    setEditingSlotId(null);
    setDraftName('');
  };
  const confirmEditing = () => {
    const nextName = draftName.trim();
    if (!editingSlotId || !nextName) return;
    renameSlot(editingSlotId, nextName);
    cancelEditing();
  };

  return (
    <div className="libraryOverlay" onClick={() => setSaveOpen(false)} role="presentation">
      <div className="libraryModal saveArchiveModal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="存档管理">
        <header className="libraryHeader">
          <h2>存档<span className="librarySep">·</span>{saveSlots.length}/10</h2>
          <button type="button" className="libraryClose" onClick={() => setSaveOpen(false)} aria-label="关闭">
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>
        <div className="saveArchiveToolbar">
          <button type="button" className="libraryDone" onClick={() => handleSaveCurrent()}>
            保存当前
          </button>
          <button type="button" className="libraryBack" onClick={() => handleSaveCurrent({ forceNew: true })} disabled={full}>
            新建存档
          </button>
          <button type="button" className="libraryBack saveImportButton" onClick={() => importInputRef.current?.click()}>
            <Upload size={15} strokeWidth={2.3} aria-hidden="true" />
            导入 JSON
          </button>
          <span>当前工作区会自动缓存；手动存档最多 10 个。</span>
          <input
            ref={importInputRef}
            className="settingsFileInput"
            type="file"
            accept=".json,application/json"
            onChange={onJsonImport}
            tabIndex={-1}
          />
        </div>
        <div className="saveSlotList">
          {saveSlots.length ? saveSlots.map((slot) => (
            <section key={slot.id} className={`saveSlotCard${slot.id === activeSaveSlotId ? ' active' : ''}`}>
              <div className="saveSlotMain">
                {editingSlotId === slot.id ? (
                  <input
                    type="text"
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') confirmEditing();
                      if (event.key === 'Escape') cancelEditing();
                    }}
                    aria-label={`编辑 ${slot.name} 名称`}
                    autoFocus
                  />
                ) : (
                  <strong className="saveSlotName">{slot.name}</strong>
                )}
                <small>
                  {slot.id === activeSaveSlotId ? '当前存档 · ' : ''}
                  更新于 {new Date(slot.updatedAt).toLocaleString('zh-CN')}
                </small>
              </div>
              <div className="saveSlotActions">
                {editingSlotId === slot.id ? (
                  <>
                    <button type="button" className="libraryDone" onClick={confirmEditing} disabled={!draftName.trim()}>
                      保存名称
                    </button>
                    <button type="button" className="libraryBack" onClick={cancelEditing}>
                      取消
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="libraryDone" onClick={() => loadSaveSlot(slot.id)}>
                      切换
                    </button>
                    <button type="button" className="libraryBack" onClick={() => startEditing(slot)}>
                      编辑
                    </button>
                    <button type="button" className="saveDeleteButton" onClick={() => removeSaveSlot(slot.id)} aria-label={`删除 ${slot.name}`}>
                      <Trash2 size={15} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </section>
          )) : (
            <div className="saveEmptyState">还没有手动存档。点击“保存当前”创建第一个存档。</div>
          )}
        </div>
      </div>
    </div>
  );
}

// 因果抽卡弹窗：洗牌 → 翻牌揭示 → 填入卡面。
function getFateChoices(fateDraw) {
  if (!fateDraw) return [];
  if (fateDraw.plans.length === 1) {
    const [onlyPlan] = fateDraw.plans;
    return [
      { type: 'draw', label: '抽取', detail: onlyPlan.label, plan: onlyPlan },
      {
        type: 'manual',
        label: '自选',
        detail: formatManualFatePlanLabel(onlyPlan, fateDraw.title, tierMeta),
        plans: [onlyPlan],
      },
    ];
  }

  return [
    ...fateDraw.plans.map((option) => ({
      type: 'draw',
      label: '抽取',
      detail: option.label,
      plan: option,
    })),
    { type: 'manual', label: '自选', detail: '从平平无奇的两条命途里自行挑选', plans: fateDraw.plans },
  ];
}

function drawFatePlan(plan, availableTalentPool, availablePunishmentPool) {
  if (!plan?.items) return [];
  return plan.items.flatMap(({ kind, tier, count }) => {
    const pool = kind === 'talent' ? availableTalentPool[tier] : availablePunishmentPool[tier];
    const candidates = [...(pool || [])];
    return Array.from({ length: count }, () => {
      if (!candidates.length) return null;
      const index = Math.floor(Math.random() * candidates.length);
      return { kind, tier, ...candidates.splice(index, 1)[0] };
    }).filter(Boolean);
  });
}

function FateDrawDialog({
  fateDraw,
  closeFateDraw,
  setDrawnTalents,
  availableTalentPool = talentPool,
  availablePunishmentPool = punishmentPool,
}) {
  const [plan, setPlan] = useState(null);
  const [phase, setPhase] = useState('choose'); // choose | manual | shuffle | reveal
  const [results, setResults] = useState([]);
  const [manualPlans, setManualPlans] = useState([]);
  const [manualSelections, setManualSelections] = useState([]);
  const timerRef = useRef(null);

  const startDraw = (selectedPlan) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPlan(selectedPlan);
    setManualPlans([]);
    setManualSelections([]);
    setResults(drawFatePlan(selectedPlan, availableTalentPool, availablePunishmentPool));
    setPhase('shuffle');
    timerRef.current = setTimeout(() => setPhase('reveal'), 1250);
  };

  const startManual = (plans) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setManualPlans(plans);
    setPlan(plans[0]);
    setResults([]);
    setManualSelections([]);
    setPhase('manual');
  };

  const chooseManualPlan = (selectedPlan) => {
    setPlan(selectedPlan);
    setManualSelections([]);
  };

  const selectManualEntry = (slotIndex, slot, poolIndex) => {
    const pool = getPoolForFateSlot(slot, {
      talentPool: availableTalentPool,
      punishmentPool: availablePunishmentPool,
    });
    const entry = pool[poolIndex];
    setManualSelections((prev) => {
      const next = [...prev];
      next[slotIndex] = createManualFateEntry(slot, entry);
      return next;
    });
  };

  useEffect(() => {
    if (!fateDraw) return undefined;
    setPlan(null);
    setResults([]);
    setManualPlans([]);
    setManualSelections([]);
    setPhase('choose');
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [fateDraw]);

  if (!fateDraw) return null;

  const confirm = () => {
    setDrawnTalents(phase === 'manual' ? manualSelections.filter(Boolean) : results);
    closeFateDraw();
  };
  const choices = getFateChoices(fateDraw);
  const manualSlots = getFatePlanSlots(plan, {
    fateTitle: fateDraw.title,
    manual: true,
    tierMeta,
  });
  const manualReady = manualSlots.length > 0 && manualSlots.every((_, index) => manualSelections[index]);

  return (
    <div className="fateDrawOverlay" role="dialog" aria-modal="true" aria-label="因果抽取">
      <div className="fateDrawSky" aria-hidden="true" />
      <div className="fateDrawModal" onClick={(event) => event.stopPropagation()}>
        <header className="fateDrawHeader">
          <div className="fateDrawTitleGroup">
            <span className="fateDrawKicker">因 果 天 定</span>
            <h2>{fateDraw.title}</h2>
          </div>
          <button type="button" className="fateDrawClose" onClick={closeFateDraw} aria-label="关闭">
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>

        {phase === 'choose' ? (
          <div className="fateChoose">
            <p className="fateChooseHint">选择本次因果的处理方式：</p>
            <div className="fateChooseList">
              {choices.map((option) => (
                <button
                  key={`${option.type}-${option.detail}`}
                  type="button"
                  className="fateChooseBtn"
                  onClick={() => (option.type === 'draw' ? startDraw(option.plan) : startManual(option.plans))}
                >
                  <span>
                    {option.label}
                    <em>{option.detail}</em>
                  </span>
                  <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        ) : phase === 'manual' ? (
          <div className="fateManual">
            {manualPlans.length > 1 ? (
              <div className="manualPlanTabs" aria-label="自选命途">
                {manualPlans.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    className={plan === option ? 'on' : ''}
                    onClick={() => chooseManualPlan(option)}
                  >
                    {formatManualFatePlanLabel(option, fateDraw.title, tierMeta)}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="manualSlotList">
              {manualSlots.map((slot, slotIndex) => {
                const pool = getPoolForFateSlot(slot, {
                  talentPool: availableTalentPool,
                  punishmentPool: availablePunishmentPool,
                });
                const selected = manualSelections[slotIndex];
                return (
                  <section key={slot.key} className="manualSlot">
                    <header>
                      <span>{slot.label}</span>
                      <small>{selected ? `已选择：${selected.name}` : '请选择一张卡'}</small>
                    </header>
                    <div className="manualCardGrid">
                      {pool.map((entry, poolIndex) => (
                        <button
                          key={entry.name}
                          type="button"
                          className={`manualCard${selected?.name === entry.name ? ' selected' : ''}`}
                          onClick={() => selectManualEntry(slotIndex, slot, poolIndex)}
                        >
                          <div className="manualCardTitle">{entry.name}</div>
                          <div className="manualCardBody">{entry.effect}</div>
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
            <div className="fateActions manual">
              <button type="button" className="fateRedraw" onClick={() => setPhase('choose')}>
                返回
              </button>
              <button type="button" className="fateConfirm" onClick={confirm} disabled={!manualReady}>
                填入卡面
              </button>
            </div>
          </div>
        ) : (
          <div className={`fateStage phase-${phase}`}>
            {phase === 'shuffle' ? (
              <div className="fateShuffle">
                <div className="shuffleDeck">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} className="shuffleCard" style={{ '--i': i }} />
                  ))}
                </div>
                <p className="shuffleText">天机演算中……</p>
              </div>
            ) : (
              <>
                <div className={`fateResults count-${results.length}`}>
                  {results.map((entry, i) => {
                    const meta = tierMeta[entry.tier];
                    const kindLabel = entry.kind === 'talent' ? '天赋' : '天谴';
                    return (
                      <div
                        key={`${entry.kind}-${entry.name}`}
                        className={`drawCard tier-${meta.tone} kind-${entry.kind}`}
                        style={{ '--i': i }}
                      >
                        <div className="drawCardInner">
                          <div className="drawCardFace drawCardBack">
                            <span className="drawCardRune">命</span>
                          </div>
                          <div className="drawCardFace drawCardFront">
                            <div className="drawCardTop">
                              <span className="drawCardTier">{meta.label}</span>
                              <span className="drawCardKind">{kindLabel}</span>
                            </div>
                            <div className="drawCardName">{entry.name}</div>
                            <AutoFitText className="drawCardEffect">{entry.effect}</AutoFitText>
                            <span className="drawCardGlow" aria-hidden="true" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="fateActions">
                  <button type="button" className="fateRedraw" onClick={() => startDraw(plan)}>
                    重新抽取
                  </button>
                  <button type="button" className="fateConfirm" onClick={confirm}>
                    填入卡面
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function FateDrawModal() {
  const {
    fateDraw,
    closeFateDraw,
    setDrawnTalents,
    runtimeTalentPool,
    runtimePunishmentPool,
  } = useSheet();
  return (
    <FateDrawDialog
      fateDraw={fateDraw}
      closeFateDraw={closeFateDraw}
      setDrawnTalents={setDrawnTalents}
      availableTalentPool={runtimeTalentPool}
      availablePunishmentPool={runtimePunishmentPool}
    />
  );
}

function TalentEditorModal() {
  const { talentEditorSlot, setTalentEditorSlot, addCustomTalent } = useSheet();
  const [kind, setKind] = useState('talent');
  const [tier, setTier] = useState('凡');
  const [name, setName] = useState('');
  const [effect, setEffect] = useState('');

  useEffect(() => {
    setKind('talent');
    setTier('凡');
    setName('');
    setEffect('');
  }, [talentEditorSlot]);

  if (talentEditorSlot == null) return null;
  const ready = Boolean(name.trim() && effect.trim());
  const kindLabel = kind === 'punishment' ? '天谴' : '天赋';

  return (
    <div
      className="libraryOverlay talentEditorOverlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setTalentEditorSlot(null);
      }}
    >
      <form
        className="libraryModal manualCardModal talentEditorModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="talent-editor-title"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) addCustomTalent(talentEditorSlot, { kind, tier, name, effect });
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setTalentEditorSlot(null);
        }}
      >
        <header className="libraryHeader">
          <div>
            <span className="cardExchangeKicker">手动填写 · 会随角色卡 JSON 保存</span>
            <h2 id="talent-editor-title">添加天赋 / 天谴</h2>
          </div>
          <button type="button" className="libraryClose" onClick={() => setTalentEditorSlot(null)} aria-label="关闭添加天赋天谴窗口">
            <X size={22} />
          </button>
        </header>
        <div className="manualCardFields talentEditorFields">
          <div className="talentEditorSelectors">
            <label>
              <span>类型</span>
              <select value={kind} onChange={(event) => setKind(event.target.value)}>
                <option value="talent">天赋</option>
                <option value="punishment">天谴</option>
              </select>
            </label>
            <label>
              <span>品阶</span>
              <select value={tier} onChange={(event) => setTier(event.target.value)}>
                {Object.entries(tierMeta).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            <span>{kindLabel}名称</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
              maxLength={80}
              placeholder={`输入${kindLabel}名称`}
            />
          </label>
          <label>
            <span>具体内容</span>
            <textarea
              value={effect}
              onChange={(event) => setEffect(event.target.value)}
              maxLength={1200}
              placeholder={`输入${kindLabel}效果或说明`}
            />
          </label>
        </div>
        <footer className="manualCardActions">
          <button type="button" className="libraryBack" onClick={() => setTalentEditorSlot(null)}>取消</button>
          <button type="submit" className="libraryDone" disabled={!ready}>确认添加</button>
        </footer>
      </form>
    </div>
  );
}

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage may be unavailable in private or restricted contexts.
  }
}

function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // localStorage may be unavailable in private or restricted contexts.
  }
}

function getQuestionnaireLibraries() {
  return {
    realm: realmOptions.map((option) => option.name),
    origin: originOptions.map((option) => option.name),
    source: sourceOptions.map((option) => option.name),
    method: methodOptions.map((option) => option.name),
    dao: daoOptions.map((option) => option.name),
    fate: Object.keys(fateDraws),
  };
}

function getQuestionnaireResultCards(result) {
  const selections = result?.selections || {};
  const selected = {
    realm: realmOptions.find((option) => option.name === selections.realm),
    origin: originOptions.find((option) => option.name === selections.origin),
    source: sourceOptions.find((option) => option.name === selections.source),
    method: methodOptions.find((option) => option.name === selections.method),
    dao: daoOptions.find((option) => option.name === selections.dao),
  };
  const fateDetails = getFateDisplayDetails(selections.fate || '平平无奇');
  const attributes = result?.attributeSet?.attributes || result?.attributeSet || {};
  const coreAttribute = result?.attributeSet?.coreAttribute
    || guideAttributeTitles.find((title) => String(attributes[title]) === '3')
    || '';

  return [
    {
      title: '境界',
      heading: selected.realm?.name || selections.realm || '未得出结果',
      items: [
        { label: '描述', value: selected.realm?.desc },
        { label: '效果', value: selected.realm?.effect },
      ],
    },
    {
      title: '出身',
      heading: selected.origin?.name || selections.origin || '未得出结果',
      items: [
        { label: '描述', value: selected.origin?.desc },
        { label: '效果', value: selected.origin?.effect },
      ],
    },
    {
      title: '四维属性',
      heading: coreAttribute ? `${coreAttribute}为核心属性` : '问卷属性分配',
      items: guideAttributeTitles.map((title) => ({ label: title, value: String(attributes[title] ?? '0') })),
    },
    {
      title: '道源',
      heading: selected.source?.name || selections.source || '未得出结果',
      items: [
        { label: '描述', value: selected.source?.desc },
        { label: '能力', value: selected.source?.ability },
      ],
    },
    {
      title: '法门',
      heading: selected.method?.name || selections.method || '未得出结果',
      items: [
        { label: '描述', value: selected.method?.desc },
        { label: '攻击增益', value: getUnlockedMethodAttackBuffs(selected.method, null).join('；') },
      ],
    },
    {
      title: '大道',
      heading: selected.dao?.name || selections.dao || '未得出结果',
      items: [
        { label: '描述', value: selected.dao?.desc },
        { label: '效果', value: selected.dao?.effect },
      ],
    },
    {
      kind: 'fate',
      title: '因果',
      heading: fateDetails.title || '平平无奇',
      items: [
        {
          label: '数值效果',
          value: fateDetails.numericEffects.map((effect) => effect.replace(/\s*\n\s*/g, ' ')).join('；') || '无',
        },
        { label: '天赋 / 天谴', value: fateDetails.talentRule.replace(/\s*\n\s*/g, ' ') },
      ],
    },
  ];
}

function QuestionnaireResultCards({ result }) {
  const cards = getQuestionnaireResultCards(result);

  return (
    <div className="questionnaireResultMasonry">
      {cards.map((card) => (
        <article
          key={card.title}
          className={`guidePreviewCard questionnaireResultCard${card.kind ? ` questionnaireResultCard-${card.kind}` : ''}`}
        >
          <header>
            <span>{card.title}</span>
            <h3>{card.heading}</h3>
          </header>
          <div className="guidePreviewFields">
            {card.items.filter((item) => item.value).map((item) => (
              <div key={item.label} className="guidePreviewField">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function QuestionnairePage() {
  const [answers, setAnswers] = useState(() => ({
    ...createEmptyAnswers(questionnaireConfig),
    ...readJsonStorage(QUESTIONNAIRE_DRAFT_KEY, {}),
  }));
  const [errors, setErrors] = useState([]);
  const firstErrorRef = useRef(null);

  useEffect(() => {
    writeJsonStorage(QUESTIONNAIRE_DRAFT_KEY, answers);
  }, [answers]);

  useEffect(() => {
    if (errors.length > 0 && firstErrorRef.current) {
      firstErrorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [errors]);

  const updateSingle = (questionId, optionId) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    setErrors((prev) => prev.filter((id) => id !== questionId));
  };

  const updateMultiple = (questionId, optionId) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [questionId]: next };
    });
    setErrors((prev) => prev.filter((id) => id !== questionId));
  };

  const provisionalResult = useMemo(() => {
    const unresolved = validateQuestionnaireAnswers(questionnaireConfig, answers);
    if (unresolved.length > 0) return null;
    return resolveQuestionnaireResult({
      questionnaire: questionnaireConfig,
      answers,
      libraries: getQuestionnaireLibraries(),
    });
  }, [answers]);

  const submit = (event) => {
    event.preventDefault();
    const nextErrors = validateQuestionnaireAnswers(questionnaireConfig, answers);
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;

    const result = resolveQuestionnaireResult({
      questionnaire: questionnaireConfig,
      answers,
      libraries: getQuestionnaireLibraries(),
    });
    writeJsonStorage(QUESTIONNAIRE_RESULT_KEY, result);
    removeStorage(QUESTIONNAIRE_DRAFT_KEY);
    window.location.href = '/';
  };

  const goHome = () => {
    window.location.href = '/';
  };

  return (
    <main className="questionnaireShell">
      <form className="questionnairePaper" onSubmit={submit}>
        <header className="questionnaireHeader">
          <div>
            <span className="questionnaireKicker">逆命仙途</span>
            <h1>{questionnaireConfig.title}</h1>
            <p>{questionnaireConfig.description}</p>
          </div>
          <button type="button" className="questionnaireBack" onClick={goHome}>
            返回主界面
          </button>
        </header>

        <div className="questionnaireList">
          {questionnaireConfig.questions.map((question, index) => {
            const value = answers[question.id];
            const isMultiple = question.type === 'multiple';
            const hasError = errors.includes(question.id);
            return (
              <section
                key={question.id}
                ref={hasError && errors[0] === question.id ? firstErrorRef : null}
                className={`questionnaireQuestion${hasError ? ' hasError' : ''}`}
              >
                <header className="questionHeader">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h2>{question.title}</h2>
                    <small>{isMultiple ? '可多选' : '单选'}{question.required === false ? ' / 可跳过' : ' / 必答'}</small>
                  </div>
                </header>
                <div className="questionOptions">
                  {question.options.map((option) => {
                    const checked = isMultiple
                      ? Array.isArray(value) && value.includes(option.id)
                      : value === option.id;
                    return (
                      <label key={option.id} className={`questionnaireOption${checked ? ' selected' : ''}`}>
                        <input
                          type={isMultiple ? 'checkbox' : 'radio'}
                          name={question.id}
                          value={option.id}
                          checked={checked}
                          onChange={() => (isMultiple
                            ? updateMultiple(question.id, option.id)
                            : updateSingle(question.id, option.id))}
                        />
                        <span className="optionMark" aria-hidden="true" />
                        <span>{option.label}</span>
                      </label>
                    );
                  })}
                </div>
                {hasError ? <p className="questionError">请选择至少一项。</p> : null}
              </section>
            );
          })}
        </div>

        {provisionalResult ? (
          <section className="questionnaireResultSection" aria-live="polite">
            <header className="questionnaireResultHeader">
              <div>
                <h2>你的角色</h2>
                <p>以下结果会随你的选择即时更新，生成角色卡后仍可在主界面调整。</p>
              </div>
            </header>
            <QuestionnaireResultCards result={provisionalResult} />
          </section>
        ) : null}

        <footer className="questionnaireFooter">
          <span>填写记录会自动保存在本机，提交后清除。</span>
          <button type="submit" className="questionnaireSubmit">生成角色卡</button>
        </footer>
      </form>
    </main>
  );
}

const guideAttributeTitles = ['仙躯', '身法', '神魂', '灵蕴'];

function GuideStepNav({ step, onStep }) {
  return (
    <nav className="guideStepNav" aria-label="引导车卡步骤">
      {GUIDE_STEPS.map((item, index) => (
        <button
          key={item.id}
          type="button"
          className={`${index === step ? 'active' : ''} ${index < step ? 'past' : ''}`.trim()}
          onClick={() => onStep(index)}
          aria-current={index === step ? 'step' : undefined}
        >
          <span>{String(index + 1).padStart(2, '0')}</span>
          <b>{item.label}</b>
        </button>
      ))}
    </nav>
  );
}

function GuideInfoStep({ values, onChange }) {
  const fields = [
    { field: 'name', label: '名称', placeholder: '输入角色名称' },
    { field: 'race', label: '种族', placeholder: '如：人族、妖族' },
    { field: 'belong', label: '归属', placeholder: '宗门、家族、势力或地域' },
    { field: 'daoHeart', label: '道心', placeholder: '一句话描述修行执念' },
    { field: 'identity', label: '身份', placeholder: '一句话描述当前身份' },
  ];

  return (
    <section className="guideStepSection guideInfoStep">
      <header className="guideSectionHeader">
        <span>01</span>
        <div>
          <h2>角色基本信息</h2>
        </div>
      </header>

      <div className="guideInfoGrid">
        {fields.map((item) => (
          <label key={item.field} className="guideField">
            <span>{item.label}</span>
            <input
              type="text"
              value={values[item.field] || ''}
              placeholder={item.placeholder}
              onChange={(event) => onChange(item.field, event.target.value)}
            />
          </label>
        ))}
      </div>
    </section>
  );
}

function GuideOptionStep({
  title,
  category,
  options,
  value,
  onChange,
}) {
  const hasSelection = value !== null && value !== undefined && value !== '';
  const detail = hasSelection ? options[Number(value)] || null : null;
  const detailRows = detail ? [
    { label: '描述', value: detail.desc },
    { label: '效果', value: detail.effect },
    { label: '能力', value: detail.ability },
    { label: '增益', value: detail.buff },
    { label: '肉身阈值', value: detail.bodyThreshold },
    { label: '神魂阈值', value: detail.soulThreshold },
  ].filter((item) => item.value) : [];
  const methodResourceSections = category === 'method' ? getMethodResourceSections(detail) : [];

  return (
    <section className={`guideStepSection guideOptionStep guideOptionStep-${category}`}>
      <header className="guideSectionHeader">
        <span>{String(GUIDE_STEPS.findIndex((item) => item.id === category) + 1).padStart(2, '0')}</span>
        <div>
          <h2>选择{title}</h2>
        </div>
      </header>

      <div className="guideOptionLayout">
        <label className="guideOptionDropdown">
          <span>{title}</span>
          <select
            className="guideOptionSelect"
            value={value ?? ''}
            onChange={(event) => onChange(Number(event.target.value))}
          >
            <option value="" disabled>-- 请选择 --</option>
            {options.map((option, index) => (
              <option key={`${category}-${option.name}`} value={index}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <aside className="guideDetailCard">
          {detail ? (
            <>
              <header>
                <span>{title}</span>
                <h3>{detail.name}</h3>
              </header>
              <div className="guideDetailContent">
                {detailRows.map((item) => (
                  <section key={item.label} className="guideDetailSection">
                    <h4>{item.label}</h4>
                    <p>{item.value}</p>
                  </section>
                ))}

                {methodResourceSections.map((section) => (
                  <section key={section.title} className="guideDetailSection">
                    <h4>{section.title}</h4>
                    <ul>
                      {section.items.map((entry) => (
                        typeof entry === 'string' ? (
                          <li key={entry}>{entry}</li>
                        ) : (
                          <li key={entry.name || entry.text}>
                            <strong>{entry.name}</strong>
                            <span>{entry.text}</span>
                          </li>
                        )
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          ) : null}
        </aside>
      </div>

    </section>
  );
}

function GuideAttributeStep({ values, coreAttribute, onAttributeChange, onCoreChange }) {
  const attributeValueChips = ['0', '1', '2', '3'];
  const assignedValues = new Set(guideAttributeTitles.map((title) => String(values[title] ?? '').trim()).filter(Boolean));
  const availableValues = attributeValueChips.filter((value) => !assignedValues.has(value));

  const beginDragAttributeValue = (event, value, sourceTitle = '') => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', value);
    event.dataTransfer.setData('application/x-guide-attribute-value', JSON.stringify({ value, sourceTitle }));
  };

  const dropAttributeValue = (event, targetTitle) => {
    event.preventDefault();
    const payload = event.dataTransfer.getData('application/x-guide-attribute-value');
    const fallbackValue = event.dataTransfer.getData('text/plain');
    let parsed = {};
    try {
      parsed = payload ? JSON.parse(payload) : {};
    } catch {
      parsed = {};
    }
    const draggedValue = String(parsed.value ?? fallbackValue ?? '').trim();
    const sourceTitle = parsed.sourceTitle || '';
    if (!attributeValueChips.includes(draggedValue)) return;
    if (sourceTitle === targetTitle) return;

    const targetValue = String(values[targetTitle] ?? '').trim();
    if (sourceTitle) onAttributeChange(sourceTitle, targetValue);
    onAttributeChange(targetTitle, draggedValue);
  };

  return (
    <section className="guideStepSection guideAttributeStep">
      <header className="guideSectionHeader">
        <span>03</span>
        <div>
          <h2>分配四维属性</h2>
        </div>
      </header>

      <div className="guideAttributeChipBank" aria-label="可拖拽属性数值">
        {availableValues.map((value) => (
          <button
            key={value}
            type="button"
            className="guideAttributeChip"
            draggable
            onDragStart={(event) => beginDragAttributeValue(event, value)}
            aria-label={`拖拽数值 ${value}`}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="guideAttributeList">
        {guideAttributeTitles.map((title) => {
          const hint = attributeDefs.find((item) => item.title === title)?.hint;
          const selected = coreAttribute === title;
          const assignedValue = String(values[title] ?? '').trim();
          return (
            <div
              key={title}
              className={`guideAttributeRow${selected ? ' isCore' : ''}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => dropAttributeValue(event, title)}
            >
              <div className="guideAttributeMeta">
                <div className="guideAttributePanelTitle">
                  <strong>{title}</strong>
                  <button
                    type="button"
                    className={`guideCoreToggle${selected ? ' selected' : ''}`}
                    onClick={() => onCoreChange(selected ? null : title)}
                    aria-pressed={selected}
                    aria-label={`${title}${selected ? '已设为核心属性' : '设为核心属性'}`}
                  >
                    <Star size={15} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </div>
                {hint ? <span>{hint}</span> : null}
              </div>

              <div className="guideAttributeControls">
                <div className={`guideAttributeDropZone${assignedValue ? ' filled' : ''}`}>
                  {assignedValue ? (
                    <button
                      type="button"
                      className="guideAttributeChip placed"
                      draggable
                      onDragStart={(event) => beginDragAttributeValue(event, assignedValue, title)}
                      aria-label={`拖拽${title}数值 ${assignedValue}`}
                    >
                      {assignedValue}
                    </button>
                  ) : (
                    <span>拖入数值</span>
                  )}
                  <input
                    type="hidden"
                    value={assignedValue}
                    onChange={(event) => onAttributeChange(title, event.target.value)}
                    aria-label={`${title}数值`}
                  />
                </div>
                {assignedValue ? (
                  <button
                    type="button"
                    className="guideAttributeClear"
                    onClick={() => onAttributeChange(title, '')}
                    aria-label={`清除${title}数值`}
                  >
                    清除
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function GuideFateStep({ value, drawnTalents, onChange }) {
  const selectedTitle = fateValueToTitle(value);
  const details = getFateDisplayDetails(selectedTitle);
  const requiresTalentChoice = Boolean(fateDraws[selectedTitle]);

  return (
    <section className="guideStepSection guideFateStep">
      <header className="guideSectionHeader">
        <span>07</span>
        <div>
          <h2>选择因果值</h2>
        </div>
      </header>

      <div className="guideFateGrid">
        {[-3, -2, -1, 0, 1, 2, 3].map((entry) => {
          const selected = value === entry;
          return (
            <button
              key={entry}
              type="button"
              className={`guideFateCard${selected ? ' selected' : ''}`}
              onClick={() => onChange(entry)}
              aria-pressed={selected}
            >
              <strong>{entry > 0 ? `+${entry}` : String(entry)}</strong>
              <span>{fateValueToTitle(entry)}</span>
            </button>
          );
        })}
      </div>

      <article className="guideFateSummary" aria-live="polite">
        <header className={`guideFateSummaryHeader ${details.tone}`}>
          <span>{value > 0 ? `+${value}` : String(value)}</span>
          <strong>{details.title}</strong>
        </header>
        <div className="guideFateSummaryBody">
          <section>
            <h3>数值效果</h3>
            <ul>
              {details.numericEffects.map((effect, index) => <li key={`${effect}-${index}`}>{effect}</li>)}
            </ul>
          </section>
          <section>
            <h3>天赋 / 天谴</h3>
            <p>{details.talentRule}</p>
            {drawnTalents.length > 0 ? (
              <div className="guideFateChosen" aria-live="polite">
                <span>已确认</span>
                <strong>{drawnTalents.map((entry) => entry.name).join('、')}</strong>
                <button type="button" onClick={() => onChange(value)}>重新选择</button>
              </div>
            ) : requiresTalentChoice ? (
              <button type="button" className="guideFateChoose" onClick={() => onChange(value)}>
                选择自选或抽取
              </button>
            ) : null}
          </section>
        </div>
      </article>
    </section>
  );
}

function getGuidePreviewCards(values) {
  const selected = {
    origin: values.origin != null ? originOptions[values.origin] : null,
    source: values.source != null ? sourceOptions[values.source] : null,
    method: values.method != null ? methodOptions[values.method] : null,
    dao: values.dao != null ? daoOptions[values.dao] : null,
    fateTitle: fateValueToTitle(values.fateValue),
  };
  const fateDetails = getFateDisplayDetails(selected.fateTitle);
  const drawnTalentSummary = (values.drawnTalents || []).map((entry) => {
    const kindLabel = entry.kind === 'punishment' ? '天谴' : '天赋';
    const tierLabel = tierMeta[entry.tier]?.label || entry.tier || '';
    return `${tierLabel}${kindLabel}·${entry.name}`;
  }).join('；');
  const drawnTalentDetails = (values.drawnTalents || []).map((entry) => {
    const kindLabel = entry.kind === 'punishment' ? '天谴' : '天赋';
    const tierLabel = tierMeta[entry.tier]?.label || entry.tier || '';
    const label = `${tierLabel}${kindLabel}·${entry.name}`;
    return `${label}：${entry.effect || '暂无说明'}`;
  }).join('\n');
  const previewGroups = [
    { label: '名称', value: values.name || '未填写' },
    { label: '种族', value: values.race || '未填写' },
    { label: '归属', value: values.belong || '未填写' },
    { label: '道心', value: values.daoHeart || '未填写' },
    { label: '身份', value: values.identity || '未填写' },
  ];
  const selectedSummaries = [
    {
      title: '02 出身',
      heading: selected.origin?.name || '未选择',
      items: [
        { label: '描述', value: selected.origin?.desc },
        { label: '效果', value: selected.origin?.effect },
      ],
    },
    {
      title: '04 道源',
      heading: selected.source?.name || '未选择',
      items: [
        { label: '描述', value: selected.source?.desc },
        { label: '能力', value: selected.source?.ability },
      ],
    },
    {
      title: '05 法门',
      heading: selected.method?.name || '未选择',
      items: [
        { label: '描述', value: selected.method?.desc },
        { label: '攻击增益', value: getUnlockedMethodAttackBuffs(selected.method, null).join('；') },
      ],
    },
    {
      title: '06 大道',
      heading: selected.dao?.name || '未选择',
      items: [
        { label: '描述', value: selected.dao?.desc },
        { label: '效果', value: selected.dao?.effect },
      ],
    },
  ];
  return [
    {
      title: '01 信息',
      heading: values.name || '未命名角色',
      items: previewGroups,
    },
    selectedSummaries[0],
    {
      title: '03 分配属性',
      heading: values.coreAttribute || '未设置核心属性',
      items: [
        ...guideAttributeTitles.map((title) => ({ label: title, value: values.attributes?.[title] || '未填写' })),
        { label: '核心属性', value: values.coreAttribute || '未设置' },
      ],
    },
    ...selectedSummaries.slice(1),
    {
      title: '07 因果值',
      heading: selected.fateTitle || '未选择命格',
      items: [
        { label: '因果值', value: values.fateValue > 0 ? `+${values.fateValue}` : String(values.fateValue) },
        { label: '命格', value: selected.fateTitle || '未选择' },
        { label: '数值效果', value: fateDetails.numericEffects.join('；') },
        { label: '天赋 / 天谴', value: fateDetails.talentRule },
        { label: '抽取结果', value: drawnTalentSummary },
        { label: '抽取详情', value: drawnTalentDetails },
      ],
    },
  ];
}

function GuidePreviewCards({ values }) {
  const previewCards = getGuidePreviewCards(values);

  return (
    <div className="guidePreviewMasonry">
      {previewCards.map((card) => (
        <article key={card.title} className="guidePreviewCard">
          <header>
            <span>{card.title}</span>
            <h3>{card.heading}</h3>
          </header>
          <div className="guidePreviewFields">
            {card.items.filter((item) => item.value).map((item) => (
              <div key={item.label} className="guidePreviewField">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function GuidePreviewStep({ values, errors, onErrorStep, onConfirm }) {

  return (
    <section className="guideStepSection guidePreviewStep">
      <header className="guideSectionHeader">
        <span>08</span>
        <div>
          <h2>预览与确认</h2>
        </div>
      </header>

      <GuidePreviewCards values={values} />

      {errors.length > 0 ? (
        <div className="guidePreviewErrors" role="alert">
          <h4>还有这些地方需要补完</h4>
          <ul>
            {errors.map((item, index) => (
              <li key={`${item.field}-${index}`}>
                <button type="button" onClick={() => onErrorStep(item.step)}>
                  {GUIDE_STEPS[item.step]?.label || '对应步骤'}：{item.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="guidePreviewActions">
        <button type="button" className="guidePreviewConfirm" onClick={onConfirm}>
          确认
        </button>
      </div>
    </section>
  );
}

function GuidedCardPage() {
  const defaultRealmIndex = getDefaultRealmIndex(realmOptions);
  const activeSlotId = readJsonStorage(CARD_ACTIVE_SAVE_SLOT_KEY, null);
  const [drafts, setDrafts] = useState(() => readJsonStorage(GUIDED_DRAFTS_KEY, {}));
  const [draft, setDraft] = useState(() => getGuideDraft(readJsonStorage(GUIDED_DRAFTS_KEY, {}), activeSlotId));
  const [errors, setErrors] = useState([]);
  const [guideFateDraw, setGuideFateDraw] = useState(null);
  const step = clampGuideStep(draft.step);
  const values = draft.values;

  const persistDraft = (updater) => {
    setDraft((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      setDrafts((currentDrafts) => {
        const nextDrafts = setGuideDraft(currentDrafts, activeSlotId, next);
        writeJsonStorage(GUIDED_DRAFTS_KEY, nextDrafts);
        return nextDrafts;
      });
      return next;
    });
  };

  const setStep = (nextStep) => persistDraft((current) => ({ ...current, step: clampGuideStep(nextStep) }));
  const updateValue = (field, value) => persistDraft((current) => ({
    ...current,
    values: { ...current.values, [field]: value },
  }));
  const updateAttribute = (field, value) => persistDraft((current) => ({
    ...current,
    values: applyGuideAttributeValue(current.values, field, value),
  }));
  const chooseGuideFateValue = (fateValue) => {
    const title = fateValueToTitle(fateValue);
    const plans = fateDraws[title] || null;
    persistDraft((current) => ({
      ...current,
      values: {
        ...current.values,
        fateValue,
        drawnTalents: current.values.drawnTalentsFateValue === fateValue
          ? current.values.drawnTalents
          : [],
        drawnTalentsFateValue: current.values.drawnTalentsFateValue === fateValue
          ? fateValue
          : null,
      },
    }));
    if (plans) setGuideFateDraw({ title, plans, fateValue });
  };
  const confirmGuideFateTalents = (drawnTalents) => {
    const fateValue = guideFateDraw?.fateValue;
    if (fateValue == null) return;
    persistDraft((current) => ({
      ...current,
      values: {
        ...current.values,
        fateValue,
        drawnTalents,
        drawnTalentsFateValue: fateValue,
      },
    }));
    setGuideFateDraw(null);
  };

  const handleConfirmGuide = () => {
    const nextErrors = validateGuideValues(values, { fateDraws });
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;

    const result = createGuidedCardResult({
      draft,
      options: {
        realm: realmOptions,
        origin: originOptions,
        source: sourceOptions,
        method: methodOptions,
        dao: daoOptions,
      },
      fateDraws,
      drawPlan: drawByPlan,
      defaultRealmIndex,
      getFateState,
      now: () => new Date(),
    });
    writeJsonStorage(GUIDED_RESULT_KEY, result);
    const nextDrafts = clearGuideDraft(drafts, activeSlotId);
    writeJsonStorage(GUIDED_DRAFTS_KEY, nextDrafts);
    window.location.href = '/';
  };

  const renderGuideStep = () => {
    if (step === 0) return <GuideInfoStep values={values} onChange={updateValue} />;
    if (step === 1) return <GuideOptionStep title="出身" category="origin" options={originOptions} value={values.origin} onChange={(value) => updateValue('origin', value)} />;
    if (step === 2) return <GuideAttributeStep values={values.attributes} coreAttribute={values.coreAttribute} onAttributeChange={updateAttribute} onCoreChange={(value) => updateValue('coreAttribute', value)} />;
    if (step === 3) return <GuideOptionStep title="道源" category="source" options={sourceOptions} value={values.source} onChange={(value) => updateValue('source', value)} />;
    if (step === 4) return <GuideOptionStep title="法门" category="method" options={methodOptions} value={values.method} onChange={(value) => updateValue('method', value)} />;
    if (step === 5) return <GuideOptionStep title="大道" category="dao" options={daoOptions} value={values.dao} onChange={(value) => updateValue('dao', value)} />;
    if (step === 6) return (
      <GuideFateStep
        value={values.fateValue}
        drawnTalents={values.drawnTalents}
        onChange={chooseGuideFateValue}
      />
    );
    return <GuidePreviewStep values={values} errors={errors} onErrorStep={setStep} onConfirm={handleConfirmGuide} />;
  };

  return (
    <main className="guideShell">
      <section className="guidePaper">
        <header className="guideHeader">
          <div>
            <span className="guideKicker">逆命仙途</span>
            <h1>引导车卡</h1>
          </div>
          <button type="button" className="questionnaireBack" onClick={() => { window.location.href = '/'; }}>
            返回主界面
          </button>
        </header>
        <GuideStepNav step={step} onStep={setStep} />
        <div className="guideBody">{renderGuideStep()}</div>
      </section>
      <footer className="guideFooter">
        <button type="button" onClick={() => setStep(step - 1)} disabled={step === 0}>上一步</button>
        <span>{step + 1} / {GUIDE_STEPS.length}</span>
        {step < GUIDE_STEPS.length - 1 ? (
          <button type="button" onClick={() => setStep(step + 1)}>下一步</button>
        ) : null}
      </footer>
      <FateDrawDialog
        fateDraw={guideFateDraw}
        closeFateDraw={() => setGuideFateDraw(null)}
        setDrawnTalents={confirmGuideFateTalents}
      />
    </main>
  );
}

function RandomCardModal({ values, onCancel, onRedraw, onConfirm }) {
  const modalRef = useRef(null);
  const cancelButtonRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    const previousFocus = document.activeElement;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancelRef.current();
      if (event.key === 'Tab') {
        const focusable = modalRef.current?.querySelectorAll('button:not(:disabled)');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    cancelButtonRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className="randomCardOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="random-card-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section ref={modalRef} className="randomCardModal">
        <header className="randomCardHeader">
          <div>
            <span>逆命仙途</span>
            <h2 id="random-card-title">随机车卡预览</h2>
          </div>
          <p>确认后将把以下随机结果填入当前卡面。</p>
        </header>
        <div className="randomCardPreview" aria-live="polite">
          <GuidePreviewCards values={values} />
        </div>
        <footer className="randomCardActions">
          <button ref={cancelButtonRef} type="button" className="randomCardCancel" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="randomCardRedraw" onClick={onRedraw}>
            <Shuffle size={16} strokeWidth={2.2} aria-hidden="true" />
            重新抽取
          </button>
          <button type="button" className="randomCardConfirm" onClick={onConfirm}>
            确认
          </button>
        </footer>
      </section>
    </div>
  );
}

function CardLibraryExchangeModal() {
  const {
    libraryExchange,
    setLibraryExchange,
    confirmLibraryExchange,
    libraryViews,
  } = useSheet();
  if (!libraryExchange) return null;

  const config = CARD_LIBRARY_CONFIG[libraryExchange.category];
  const targets = libraryExchange.location === 'slot'
    ? libraryViews[libraryExchange.category].library
    : libraryViews[libraryExchange.category].slots;
  return (
    <div className="libraryOverlay cardExchangeOverlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setLibraryExchange(null);
    }}>
      <section className="libraryModal cardExchangeModal" role="dialog" aria-modal="true" aria-labelledby="card-exchange-title">
        <header className="libraryHeader">
          <div>
            <span className="cardExchangeKicker">一换一 · 容量不变</span>
            <h2 id="card-exchange-title">交换{config.title}</h2>
          </div>
          <button type="button" className="libraryClose" onClick={() => setLibraryExchange(null)} aria-label="关闭交换窗口">
            <X size={22} />
          </button>
        </header>
        <div className="cardExchangeSource">
          <span>将要换出</span>
          <strong>{libraryExchange.card.name}</strong>
        </div>
        <p className="cardExchangeHint">
          选择一张{libraryExchange.location === 'slot' ? config.libraryTitle : '槽位内卡片'}完成交换。
        </p>
        <div className="cardExchangeChoices">
          {targets.map((card) => (
            <button type="button" key={card.key} onClick={() => confirmLibraryExchange(card)}>
              <strong>{card.name}</strong>
              <span>{card.text}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function ManualCardModal() {
  const { manualCardPrompt, setManualCardPrompt, addManualCard } = useSheet();
  const [name, setName] = useState('');
  const [text, setText] = useState('');

  useEffect(() => {
    setName('');
    setText('');
  }, [manualCardPrompt?.category]);

  if (!manualCardPrompt) return null;
  const config = CARD_LIBRARY_CONFIG[manualCardPrompt.category];
  const ready = Boolean(name.trim() && text.trim());
  return (
    <div
      className="libraryOverlay manualCardOverlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setManualCardPrompt(null);
      }}
    >
      <form
        className="libraryModal manualCardModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-card-title"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) addManualCard(manualCardPrompt.category, { name, text });
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setManualCardPrompt(null);
        }}
      >
        <header className="libraryHeader">
          <div>
            <span className="cardExchangeKicker">手动卡 · 不参与自动生成</span>
            <h2 id="manual-card-title">添加{config.title}</h2>
          </div>
          <button type="button" className="libraryClose" onClick={() => setManualCardPrompt(null)} aria-label="关闭添加卡片窗口">
            <X size={22} />
          </button>
        </header>
        <div className="manualCardFields">
          <label>
            <span>标题</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
              maxLength={80}
              placeholder={`输入${config.title}标题`}
            />
          </label>
          <label>
            <span>内容</span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1200}
              placeholder={`输入${config.title}效果或说明`}
            />
          </label>
        </div>
        <footer className="manualCardActions">
          <button type="button" className="libraryBack" onClick={() => setManualCardPrompt(null)}>取消</button>
          <button type="submit" className="libraryDone" disabled={!ready}>确认添加</button>
        </footer>
      </form>
    </div>
  );
}

function App() {
  const defaultRealmIndex = getDefaultRealmIndex(realmOptions);
  const autosavedCard = readJsonStorage(CARD_AUTOSAVE_KEY, null);
  const emptyCardSnapshot = createEmptyCardSnapshot(defaultRealmIndex);
  const initialStateRef = useRef(null);
  if (!initialStateRef.current) {
    const storedSaveSlots = normalizeSaveSlots(readJsonStorage(CARD_SAVE_SLOTS_KEY, []));
    const storedActiveSaveSlotId = readJsonStorage(CARD_ACTIVE_SAVE_SLOT_KEY, null);
    const initialArchive = ensureInitialSaveSlot(storedSaveSlots, {
      activeSlotId: storedActiveSaveSlotId,
      snapshot: autosavedCard || emptyCardSnapshot,
    });
    const activeSlotSnapshot = initialArchive.slots.find((slot) => slot.id === initialArchive.activeSlotId)?.snapshot;
    const initialSnapshot = storedActiveSaveSlotId && autosavedCard
      ? autosavedCard
      : activeSlotSnapshot || autosavedCard || emptyCardSnapshot;
    initialStateRef.current = {
      saveSlots: initialArchive.slots,
      activeSaveSlotId: initialArchive.activeSlotId,
      snapshot: normalizeCardSnapshot(initialSnapshot, defaultRealmIndex),
    };
  }
  const initialState = initialStateRef.current;
  const [tab, setTab] = useState('p1');
  const [extraPagesEnabled, setExtraPagesEnabled] = useState(() => (
    readJsonStorage(EXTRA_PAGES_ENABLED_KEY, false) === true
  ));
  const [cardPacks, setCardPacks] = useState(() => initialCardPacks);
  const [communityResourcePacks, setCommunityResourcePacks] = useState(() => initialCommunityResourcePacks);
  const [marketplaceInstalls, setMarketplaceInstalls] = useState(() => initialMarketplaceInstalls);
  const runtimeOptions = useMemo(
    () => buildRuntimeOptions(BASE_RESOURCE_OPTIONS, cardPacks),
    [cardPacks],
  );
  sourceOptions = runtimeOptions.source;
  methodOptions = runtimeOptions.method;
  daoOptions = runtimeOptions.dao;
  const runtimeTalentPool = runtimeOptions.talentPool || talentPool;
  const runtimePunishmentPool = runtimeOptions.punishmentPool || punishmentPool;
  const runtimeTreasureOptions = runtimeOptions.treasures || [];
  LIBRARY.source.options = sourceOptions;
  LIBRARY.method.options = methodOptions;
  LIBRARY.dao.options = daoOptions;
  const [cardPackManagerOpen, setCardPackManagerOpen] = useState(false);
  const [communityResourceManagerOpen, setCommunityResourceManagerOpen] = useState(false);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [sendToRoomOpen, setSendToRoomOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [library, setLibrary] = useState(null);
  const [saveSlots, setSaveSlots] = useState(() => initialState.saveSlots);
  const [activeSaveSlotId, setActiveSaveSlotId] = useState(() => initialState.activeSaveSlotId);
  const [selections, setSelections] = useState(() => initialState.snapshot.selections);
  const [texts, setTexts] = useState(() => initialState.snapshot.texts);
  const [attributes, setAttributes] = useState(() => initialState.snapshot.attributes);
  const [coreAttribute, setCoreAttribute] = useState(() => initialState.snapshot.coreAttribute);
  const [specialQuestionnaires, setSpecialQuestionnaires] = useState(() => initialState.snapshot.specialQuestionnaires);
  // 抽卡弹窗目标：{ title, plans } 或 null。drawnTalents 为已填入卡面的天赋 / 天谴。
  const [fateDraw, setFateDraw] = useState(null);
  const [drawnTalents, setDrawnTalents] = useState(() => initialState.snapshot.drawnTalents);
  const [talentEditorSlot, setTalentEditorSlot] = useState(null);
  // 立绘图片（data URL），切页不丢失。
  const [portrait, setPortrait] = useState(() => initialState.snapshot.portrait);
  const [selectedFateTitle, setSelectedFateTitle] = useState(() => initialState.snapshot.selectedFateTitle);
  const [diceEffects, setDiceEffects] = useState(() => initialState.snapshot.diceEffects);
  const [fortuneOverflow, setFortuneOverflow] = useState(() => initialState.snapshot.fortuneOverflow);
  const [markStates, setMarkStates] = useState(() => initialState.snapshot.markStates);
  const [thresholdBonuses, setThresholdBonuses] = useState(() => initialState.snapshot.thresholdBonuses);
  const [upgradeChoices, setUpgradeChoices] = useState(() => initialState.snapshot.upgradeChoices);
  const [breakthroughChoices, setBreakthroughChoices] = useState(() => initialState.snapshot.breakthroughChoices);
  const [breakthroughChoiceDetails, setBreakthroughChoiceDetails] = useState(() => initialState.snapshot.breakthroughChoiceDetails);
  const [maxRealmIndexReached, setMaxRealmIndexReached] = useState(() => initialState.snapshot.maxRealmIndexReached);
  const [realmHistoryOpen, setRealmHistoryOpen] = useState(false);
  const [upgradePrompt, setUpgradePromptState] = useState(null);
  const upgradePromptQueue = useRef([]);
  const setUpgradePrompt = useCallback((prompt) => {
    if (!prompt) {
      setUpgradePromptState(upgradePromptQueue.current.shift() || null);
      return;
    }
    setUpgradePromptState((currentPrompt) => {
      if (!currentPrompt) return prompt;
      const signature = `${prompt.title}:${prompt.realmIndex}:${(prompt.sections || []).map((section) => section.key).join(',')}`;
      const queued = upgradePromptQueue.current.some((entry) => (
        `${entry.title}:${entry.realmIndex}:${(entry.sections || []).map((section) => section.key).join(',')}` === signature
      ));
      if (!queued) upgradePromptQueue.current.push(prompt);
      return currentPrompt;
    });
  }, []);
  const [attributeChoicePrompt, setAttributeChoicePrompt] = useState(null);
  const [cardLibraries, setCardLibraries] = useState(() => initialState.snapshot.cardLibraries);
  const [manualCards, setManualCards] = useState(() => initialState.snapshot.manualCards);
  const [initialResourceChoices, setInitialResourceChoices] = useState(
    () => initialState.snapshot.initialResourceChoices,
  );
  const [libraryExchange, setLibraryExchange] = useState(null);
  const [manualCardPrompt, setManualCardPrompt] = useState(null);
  const [randomPreview, setRandomPreview] = useState(null);
  const randomNoticeTimer = useRef(null);
  const promptedInitialMethodName = useRef(null);
  const promptedInitialResourceSignatures = useRef(new Set());
  const currentRealmIndex = selections.realm ?? defaultRealmIndex;
  const upgradeCards = useMemo(() => {
    const aggregated = aggregateUpgradeChoices(upgradeChoices, currentRealmIndex);
    return Object.fromEntries(Object.entries(aggregated).map(([key, cards]) => [
      key,
      cards.map((card) => markRemovedPackResource(card, cardPacks)),
    ]));
  }, [upgradeChoices, currentRealmIndex, cardPacks]);
  const visiblePageTabs = useMemo(() => pageTabs.filter((page) => (
    page.id === 'background'
    || ['p1', 'p2', 'p3', 'p4'].includes(page.id)
    || (extraPagesEnabled && ['p5', 'p6'].includes(page.id))
  )), [extraPagesEnabled]);
  const printablePageTabs = useMemo(() => pageTabs.filter((page) => (
    page.id === 'background'
    || ['p1', 'p2', 'p3', 'p4'].includes(page.id)
    || (extraPagesEnabled && ['p5', 'p6'].includes(page.id))
  )), [extraPagesEnabled]);

  useEffect(() => {
    writeJsonStorage(EXTRA_PAGES_ENABLED_KEY, extraPagesEnabled);
    if (!visiblePageTabs.some((page) => page.id === tab)) setTab('p1');
  }, [extraPagesEnabled, tab, visiblePageTabs]);

  const updateCardPacks = (nextPacks) => {
    const nextIds = new Set(nextPacks.map((pack) => pack.id));
    const removedIds = cardPacks.filter((pack) => !nextIds.has(pack.id)).map((pack) => pack.id);
    if (removedIds.length) {
      const nextInstalls = removedIds.reduce(
        (entries, id) => removeMarketplaceInstall(entries, 'card-pack', id),
        marketplaceInstalls,
      );
      writeMarketplaceInstalls(nextInstalls);
      setMarketplaceInstalls(nextInstalls);
    }
    writeStoredCardPacks(nextPacks);
    setCardPacks(nextPacks);
  };
  const updateCommunityResourcePacks = (nextPacks) => {
    const nextNames = new Set(nextPacks.map((pack) => pack.name));
    const removedNames = communityResourcePacks
      .filter((pack) => !nextNames.has(pack.name))
      .map((pack) => pack.name);
    if (removedNames.length) {
      const nextInstalls = removedNames.reduce(
        (entries, name) => removeMarketplaceInstall(entries, 'community', name),
        marketplaceInstalls,
      );
      writeMarketplaceInstalls(nextInstalls);
      setMarketplaceInstalls(nextInstalls);
    }
    writeStoredCommunityResources(nextPacks);
    setCommunityResourcePacks(nextPacks);
  };
  const installMarketplaceResource = async (listing) => {
    if (listing.resourceType === 'card-pack') {
      const pack = validateCardPack(listing.payload, {
        baseOptions: BASE_RESOURCE_OPTIONS,
        installedPacks: cardPacks,
        replacingId: listing.packageKey,
      });
      updateCardPacks(upsertCardPack(cardPacks, pack));
    } else if (listing.resourceType === 'community') {
      const otherPacks = communityResourcePacks.filter((pack) => pack.name !== listing.packageKey);
      const pack = validateCommunityResourcePack(listing.payload, otherPacks);
      updateCommunityResourcePacks(upsertCommunityResourcePack(communityResourcePacks, pack));
    } else {
      throw new Error('商城返回了未知的资源类型。');
    }
    const nextInstalls = registerMarketplaceInstall(marketplaceInstalls, listing);
    writeMarketplaceInstalls(nextInstalls);
    setMarketplaceInstalls(nextInstalls);
  };

  const openFateDraw = (title) => {
    const plans = fateDraws[title];
    if (plans) setFateDraw({ title, plans });
  };
  const closeFateDraw = () => setFateDraw(null);
  const openTalentEditor = (slotIndex) => setTalentEditorSlot(slotIndex);
  const addCustomTalent = (slotIndex, entry, { silent = false } = {}) => {
    setDrawnTalents((currentTalents) => {
      const next = [...currentTalents];
      next[slotIndex] = {
        kind: entry.kind === 'punishment' ? 'punishment' : 'talent',
        tier: tierMeta[entry.tier] ? entry.tier : '凡',
        name: entry.name.trim(),
        effect: entry.effect.trim(),
      };
      return next;
    });
    setTalentEditorSlot(null);
    if (!silent) showNotice('已添加手动天赋 / 天谴。');
  };
  const deleteTalentEntry = (slotIndex) => {
    setDrawnTalents((currentTalents) => currentTalents.filter((_, index) => index !== slotIndex));
    showNotice('已删除天赋 / 天谴。');
  };
  const showNotice = (message, duration = 2400) => {
    setNoticeMessage(message);
    if (randomNoticeTimer.current) clearTimeout(randomNoticeTimer.current);
    randomNoticeTimer.current = setTimeout(() => setNoticeMessage(''), duration);
  };

  const openLibrary = (category) => {
    setLibrary(category);
  };
  const select = (category, index) => {
    if (category === 'method') {
      if (selections.method === index) return;
      const nextMethod = methodOptions[index] || null;
      const nextPrompt = buildInitialMethodInsightPrompt(nextMethod, defaultRealmIndex);
      if (nextPrompt) promptedInitialMethodName.current = nextMethod?.name || null;
      setSelections((prev) => ({ ...prev, method: index }));
      setUpgradeChoices((prev) => removeMethodInsightChoices(prev));
      setInitialResourceChoices((prev) => {
        const next = { ...prev };
        delete next.methodAttackBuff;
        delete next.methodTechnique;
        return next;
      });
      setUpgradePrompt(nextPrompt);
      return;
    }
    if (category === 'source') {
      setUpgradeChoices((prev) => prev.filter((choice) => choice.sourceKind !== 'source'));
      setInitialResourceChoices((prev) => {
        const next = { ...prev };
        ['sourceAbility', 'sourceEffect', 'sourceSkill', 'sourceArt'].forEach((key) => delete next[key]);
        return next;
      });
    } else if (category === 'dao') {
      setUpgradeChoices((prev) => prev.filter((choice) => choice.sourceKind !== 'dao'));
      setInitialResourceChoices((prev) => {
        const next = { ...prev };
        delete next.daoEffect;
        return next;
      });
    }
    setSelections((prev) => ({ ...prev, [category]: index }));
  };
  const setText = (field, value) => setTexts((prev) => ({ ...prev, [field]: value }));
  const setAttributeValue = (field, value) => setAttributes((prev) => ({ ...prev, [field]: value }));
  const setSpecialQuestionnaireValue = (category, optionName, questionCount, index, value) => {
    setSpecialQuestionnaires((prev) => updateSpecialQuestionnaireAnswer(prev, {
      category,
      optionName,
      index,
      value,
      questionCount,
    }));
  };
  const toggleCoreAttribute = (field) => setCoreAttribute((current) => (current === field ? null : field));
  const getStoredBreakthroughState = (breakthroughId) => createBreakthroughChoiceState(
    breakthroughId,
    breakthroughChoices[breakthroughId]?.selectedOptionIds,
  );
  const getBreakthroughOptionDetails = (breakthroughId, optionId) => (
    breakthroughChoiceDetails[breakthroughId]?.options?.[optionId] || {}
  );
  const setBreakthroughOptionDetails = (breakthroughId, optionId, details) => {
    setBreakthroughChoiceDetails((prev) => {
      const breakthrough = prev[breakthroughId] || {};
      const options = { ...(breakthrough.options || {}) };
      if (details) options[optionId] = details;
      else delete options[optionId];
      return { ...prev, [breakthroughId]: { ...breakthrough, options } };
    });
  };
  const applyBreakthroughChoiceEffect = (breakthroughId, optionId, amount, details = {}) => {
    if (optionId === 'normal-health') {
      setMarkStates((store) => applyGhostCapacityDelta(store, 'p1-stat-正常血量-ghost', NORMAL_HEALTH_GHOST_COUNT, amount));
      setThresholdBonuses((prev) => ({
        ...prev,
        bodyMedium: prev.bodyMedium + amount,
        soulMedium: prev.soulMedium + amount,
      }));
    } else if (optionId === 'danger-health') {
      setMarkStates((store) => applyGhostCapacityDelta(store, 'p1-stat-险境血量-ghost', DANGER_HEALTH_GHOST_COUNT, amount));
      setThresholdBonuses((prev) => ({
        ...prev,
        bodyHeavy: prev.bodyHeavy + amount,
        soulHeavy: prev.soulHeavy + amount,
      }));
    } else if (optionId === 'spirit') {
      setMarkStates((store) => applyQiCapacityDelta(store, amount));
    } else if (optionId === 'storage') {
      setMarkStates((store) => applyGhostCapacityDelta(store, 'p1-stat-储物格-ghost', STORAGE_GHOST_COUNT, amount));
    } else if (optionId === 'non-core-attributes') {
      const titles = details.attributeTitles || [];
      if (titles.length) {
        setAttributes((prev) => Object.fromEntries(Object.entries(prev).map(([title, value]) => [
          title,
          titles.includes(title) ? incrementTextNumber(value, amount) : value,
        ])));
      }
    } else if (optionId === 'extra-method') {
      const storageBonus = breakthroughChoiceDetails[breakthroughId]?.fixed?.techniqueStorageBonus
        ?? getFoundationTechniqueStorageBonus(current.method);
      if (storageBonus) {
        setMarkStates((store) => applyGhostCapacityDelta(
          store,
          'p1-stat-储物格-ghost',
          STORAGE_GHOST_COUNT,
          -amount * storageBonus,
        ));
      }
    }
  };
  const commitBreakthroughChoice = (breakthroughId, optionId, details = {}) => {
    const previous = getStoredBreakthroughState(breakthroughId);
    const next = toggleBreakthroughChoice(previous, optionId);
    if (!next.validation.valid) {
      showNotice(next.validation.reason === 'choice-limit' ? '每次突破最多选择 2 项提升。' : '该突破没有这个选项。');
      return false;
    }
    const selecting = !previous.selectedOptionIds.includes(optionId);
    const storedDetails = selecting ? details : getBreakthroughOptionDetails(breakthroughId, optionId);
    setBreakthroughChoices((prev) => ({ ...prev, [breakthroughId]: next }));
    applyBreakthroughChoiceEffect(breakthroughId, optionId, selecting ? 1 : -1, storedDetails);
    setBreakthroughOptionDetails(breakthroughId, optionId, selecting ? storedDetails : null);
    if (!selecting && ['qi-treasure', 'foundation-treasure', 'extra-method'].includes(optionId)) {
      const realmIndex = getBreakthroughRealmIndex(breakthroughId);
      setUpgradeChoices((prev) => prev.filter((choice) => !(
        choice.realmIndex === realmIndex && choice.promptKey === optionId
      )));
    }
    return true;
  };
  const commitPromptSelections = (cardsBySection) => {
    if (upgradePrompt?.kind === 'initial-resources') {
      setInitialResourceChoices((prev) => ({
        ...prev,
        ...Object.fromEntries(cardsBySection.flatMap((section) => (
          section.cards?.[0]
            ? [[section.target.replace(/^initial:/, ''), {
              ...section.cards[0],
              _choiceMode: 'explicit',
              _parentKind: section.sourceKind,
            }]]
            : []
        ))),
      }));
      return;
    }
    const realmIndex = upgradePrompt?.realmIndex ?? currentRealmIndex;
    const selectedTechnique = cardsBySection.find((section) => section.target === 'methodTechniques')?.cards?.[0];
    if (selectedTechnique && upgradePrompt?.title === '筑基前期突破选项') {
      const previousBonus = getFoundationTechniqueStorageBonus(current.method);
      const nextBonus = selectedTechnique.storageCapacityBonus || 0;
      const delta = nextBonus - previousBonus;
      if (delta) {
        setMarkStates((store) => applyGhostCapacityDelta(store, 'p1-stat-储物格-ghost', STORAGE_GHOST_COUNT, delta));
      }
      setBreakthroughChoiceDetails((prev) => ({
        ...prev,
        'foundation-early': {
          ...(prev['foundation-early'] || {}),
          fixed: {
            ...(prev['foundation-early']?.fixed || {}),
            techniqueStorageBonus: nextBonus,
          },
        },
      }));
    }
    setUpgradeChoices((prev) => appendUpgradeChoices(prev, {
      realmIndex,
      cardsBySection,
    }));
    const pending = upgradePrompt?.breakthroughOption;
    if (pending) commitBreakthroughChoice(pending.breakthroughId, pending.optionId);
  };
  const applyRealmBreakthroughEffects = (step) => {
    const effects = step.automaticEffects || {};
    setThresholdBonuses((prev) => ({ ...prev, all: prev.all + (effects.allThresholds || 0) }));
    if (step.id === 'foundation-early') {
      const techniqueStorageBonus = getFoundationTechniqueStorageBonus(current.method);
      setMarkStates((store) => {
        let next = applyFoundationBreakthroughMarkEffects(store);
        if (techniqueStorageBonus) {
          next = applyGhostCapacityDelta(next, 'p1-stat-储物格-ghost', STORAGE_GHOST_COUNT, techniqueStorageBonus);
        }
        return next;
      });
      if (coreAttribute) {
        setAttributes((prev) => ({
          ...prev,
          [coreAttribute]: incrementTextNumber(prev[coreAttribute], effects.coreAttribute || 0),
        }));
      }
      setBreakthroughChoiceDetails((prev) => ({
        ...prev,
        [step.id]: {
          ...(prev[step.id] || {}),
          fixed: { coreAttribute, techniqueStorageBonus },
        },
      }));
    } else if (step.id === 'golden-core') {
      setMarkStates((store) => applyGoldenCoreBreakthroughMarkEffects(store));
    }
  };
  const revertRealmBreakthroughEffects = (breakthroughId) => {
    const state = getStoredBreakthroughState(breakthroughId);
    state.selectedOptionIds.forEach((optionId) => {
      applyBreakthroughChoiceEffect(
        breakthroughId,
        optionId,
        -1,
        getBreakthroughOptionDetails(breakthroughId, optionId),
      );
    });
    const realmIndex = getBreakthroughRealmIndex(breakthroughId);
    const optionIds = new Set(getBreakthroughChoiceOptions(breakthroughId).map((option) => option.id));
    setUpgradeChoices((prev) => prev.filter((choice) => !(
      choice.realmIndex === realmIndex && optionIds.has(choice.promptKey)
    )));
    setBreakthroughChoices((prev) => ({
      ...prev,
      [breakthroughId]: createBreakthroughChoiceState(breakthroughId),
    }));
    setThresholdBonuses((prev) => ({ ...prev, all: Math.max(0, prev.all - 3) }));
    if (breakthroughId === 'foundation-early') {
      const fixed = breakthroughChoiceDetails[breakthroughId]?.fixed || {};
      setMarkStates((store) => {
        let next = revertFoundationBreakthroughMarkEffects(store);
        if (fixed.techniqueStorageBonus) {
          next = applyGhostCapacityDelta(next, 'p1-stat-储物格-ghost', STORAGE_GHOST_COUNT, -fixed.techniqueStorageBonus);
        }
        return next;
      });
      if (fixed.coreAttribute) {
        setAttributes((prev) => ({
          ...prev,
          [fixed.coreAttribute]: incrementTextNumber(prev[fixed.coreAttribute], -1),
        }));
      }
    } else {
      setMarkStates((store) => revertGoldenCoreBreakthroughMarkEffects(store));
    }
    setBreakthroughChoiceDetails((prev) => {
      const next = { ...prev };
      delete next[breakthroughId];
      return next;
    });
  };
  const upgradeRealm = () => {
    const currentIndex = selections.realm ?? defaultRealmIndex;
    const nextIndex = getNextRealmIndex(realmOptions, currentIndex);
    if (nextIndex == null || nextIndex === currentIndex) {
      showNotice('已是当前版本最高境界。');
      return;
    }

    const fromRealmName = realmOptions[currentIndex]?.name;
    const nextRealmName = realmOptions[nextIndex]?.name;
    const step = createUpgradeStep({
      fromRealmName,
      nextRealmName,
      source: current.source,
      method: current.method,
      dao: current.dao,
      upgradeCards,
      treasureOptions: runtimeTreasureOptions,
    });

    setSelections((prev) => ({ ...prev, realm: nextIndex }));
    setMaxRealmIndexReached((value) => Math.max(value, nextIndex));
    if (step.autoEffects.includes('realm-breakthrough')) {
      applyRealmBreakthroughEffects(step);
    }
    if (step.automaticSelections?.length) {
      setUpgradeChoices((prev) => appendUpgradeChoices(prev, {
        realmIndex: nextIndex,
        cardsBySection: step.automaticSelections,
      }));
      const automaticTechnique = step.automaticSelections
        .find((section) => section.target === 'methodTechniques')?.cards?.[0];
      if (automaticTechnique) {
        const previousBonus = getFoundationTechniqueStorageBonus(current.method);
        const nextBonus = automaticTechnique.storageCapacityBonus || 0;
        const delta = nextBonus - previousBonus;
        if (delta) {
          setMarkStates((store) => applyGhostCapacityDelta(store, 'p1-stat-储物格-ghost', STORAGE_GHOST_COUNT, delta));
        }
        setBreakthroughChoiceDetails((prev) => ({
          ...prev,
          [step.id]: {
            ...(prev[step.id] || {}),
            fixed: {
              ...(prev[step.id]?.fixed || {}),
              techniqueStorageBonus: nextBonus,
            },
          },
        }));
      }
    }
    if (step.selectionPrompt?.sections?.length) {
      setUpgradePrompt({ ...step.selectionPrompt, realmIndex: nextIndex });
    }
    const techniqueStorageBonus = step.id === 'foundation-early'
      ? getFoundationTechniqueStorageBonus(current.method)
      : 0;
    showNotice(techniqueStorageBonus
      ? `${step.toast} ${current.method.name}的技艺升至中阶，储物格上限 +${techniqueStorageBonus}。`
      : step.toast);
  };
  const openRealmHistory = () => setRealmHistoryOpen(true);
  const selectReachedRealm = (realmIndex) => {
    setSelections((prev) => ({ ...prev, realm: realmIndex }));
    upgradePromptQueue.current = [];
    setUpgradePromptState(null);
    setRealmHistoryOpen(false);
    if (realmIndex < currentRealmIndex) {
      const foundationIndex = getBreakthroughRealmIndex('foundation-early');
      const goldenCoreIndex = getBreakthroughRealmIndex('golden-core');
      if (currentRealmIndex >= goldenCoreIndex && realmIndex < goldenCoreIndex) {
        revertRealmBreakthroughEffects('golden-core');
      }
      if (currentRealmIndex >= foundationIndex && realmIndex < foundationIndex) {
        revertRealmBreakthroughEffects('foundation-early');
      }
      setUpgradeChoices((prev) => pruneUpgradeChoicesForRealm(prev, realmIndex));
      setMaxRealmIndexReached((value) => getMaxReachedRealmAfterSelection(value, realmIndex));
      showNotice(`已回退至${realmOptions[realmIndex]?.name || '所选境界'}，高境界选择已清除。`);
      return;
    }
    showNotice(`已切换至${realmOptions[realmIndex]?.name || '所选境界'}。`);
  };
  const openTreasurePrompt = (stage, breakthroughOption = null) => {
    setUpgradePrompt({
        title: `${stage === 'foundation' ? '筑基' : '练气'}凡阶灵宝`,
        realmIndex: breakthroughOption
          ? getBreakthroughRealmIndex(breakthroughOption.breakthroughId)
          : currentRealmIndex,
        breakthroughOption,
        sections: [{
          key: `${stage}-treasure`,
          title: `${stage === 'foundation' ? '筑基' : '练气'}凡阶灵宝`,
          hint: '临时占位池，稍后可替换为正式灵宝数据',
          limit: 1,
          target: 'treasures',
          sourceKind: 'treasure',
          options: [...getTreasureOptions(stage), ...runtimeTreasureOptions],
        }],
      });
  };
  const triggerBreakthroughOption = (breakthroughId, action) => {
    const currentState = getStoredBreakthroughState(breakthroughId);
    if (currentState.selectedOptionIds.includes(action)) {
      if (commitBreakthroughChoice(breakthroughId, action)) showNotice('已取消该突破提升。');
      return;
    }
    const preview = toggleBreakthroughChoice(currentState, action);
    if (!preview.validation.valid) {
      showNotice(preview.validation.reason === 'choice-limit' ? '每次突破最多选择 2 项提升。' : '该突破没有这个选项。');
      return;
    }
    if (action === 'non-core-attributes') {
      const choices = getNonCoreAttributeChoices(attributes, coreAttribute);
      if (choices.length < 2) {
        showNotice('请先完成属性分配并标记核心属性。');
        return;
      }
      setAttributeChoicePrompt({ choices, breakthroughOption: { breakthroughId, optionId: action } });
      return;
    }
    if (action === 'qi-treasure') {
      openTreasurePrompt('qi', { breakthroughId, optionId: action });
      return;
    }
    if (action === 'foundation-treasure') {
      openTreasurePrompt('foundation', { breakthroughId, optionId: action });
      return;
    }
    if (action === 'extra-method') {
      setUpgradePrompt({
        title: '额外修习法门',
        realmIndex: getBreakthroughRealmIndex(breakthroughId),
        breakthroughOption: { breakthroughId, optionId: action },
        sections: [{
          key: 'extra-method',
          title: '额外法门',
          hint: '选择一个额外修习的法门作为记录',
          limit: 1,
          target: 'extraMethods',
          sourceKind: 'method',
          options: methodOptions,
        }],
      });
      return;
    }
    if (commitBreakthroughChoice(breakthroughId, action)) showNotice('已应用该突破提升。');
  };
  const confirmAttributeChoices = (titles) => {
    const pending = attributeChoicePrompt?.breakthroughOption;
    if (pending) {
      commitBreakthroughChoice(pending.breakthroughId, pending.optionId, { attributeTitles: titles });
    } else {
      setAttributes((prev) => applyAttributeIncrease(prev, titles));
    }
    setAttributeChoicePrompt(null);
    showNotice(`已将 ${titles.join('、')} 各 +1。`);
  };
  const cycleDiceEffect = (index) => {
    setDiceEffects((prev) => prev.map((effect, currentIndex) => {
      if (currentIndex !== index) return effect;
      const currentEffectIndex = diceEffectCycle.indexOf(effect);
      return diceEffectCycle[(currentEffectIndex + 1) % diceEffectCycle.length];
    }));
  };

  const baseCurrent = {
    realm: selections.realm != null ? realmOptions[selections.realm] : null,
    origin: selections.origin != null ? originOptions[selections.origin] : null,
    source: selections.source != null ? sourceOptions[selections.source] : null,
    method: selections.method != null ? methodOptions[selections.method] : null,
    dao: selections.dao != null ? daoOptions[selections.dao] : null,
  };
  const choiceFor = (key, options = []) => {
    const stored = initialResourceChoices[key];
    if (stored) return markRemovedPackResource(stored, cardPacks);
    return options[0] ? { ...options[0], _choiceMode: 'auto' } : null;
  };
  const selectedSourceAbility = choiceFor('sourceAbility', baseCurrent.source?.abilityOptions);
  const selectedSourceEffect = choiceFor('sourceEffect', baseCurrent.source?.effectOptions);
  const selectedSourceSkill = choiceFor('sourceSkill', baseCurrent.source?.initialSkillOptions);
  const selectedSourceArt = choiceFor('sourceArt', baseCurrent.source?.initialArtOptions);
  const selectedMethodAttackBuff = choiceFor('methodAttackBuff', baseCurrent.method?.initialAttackBuffOptions);
  const selectedMethodTechnique = choiceFor('methodTechnique', baseCurrent.method?.initialTechniqueOptions);
  const selectedDaoEffect = choiceFor('daoEffect', baseCurrent.dao?.effectOptions);
  const current = {
    ...baseCurrent,
    source: baseCurrent.source ? {
      ...baseCurrent.source,
      ability: selectedSourceAbility?.text || '',
      buff: selectedSourceAbility?.buff || '',
      effect: selectedSourceEffect?.text || '',
      _selectedInitialSkill: selectedSourceSkill,
      _selectedInitialArt: selectedSourceArt,
    } : null,
    method: baseCurrent.method ? {
      ...baseCurrent.method,
      attackBuffs: [
        selectedMethodAttackBuff?.text || baseCurrent.method.attackBuffs?.[0],
        upgradeCards.methodAttackBuffs.at(-1)?.text || baseCurrent.method.attackBuffs?.[1],
      ].filter(Boolean),
      techniques: baseCurrent.method.techniques || selectedMethodTechnique ? {
        ...(baseCurrent.method.techniques || {}),
        qi: selectedMethodTechnique || baseCurrent.method.techniques?.qi,
        foundation: upgradeCards.methodTechniques.at(-1) || baseCurrent.method.techniques?.foundation,
      } : undefined,
    } : null,
    dao: baseCurrent.dao ? {
      ...baseCurrent.dao,
      effect: selectedDaoEffect?.text || '',
    } : null,
  };
  const libraryCardPools = getLibraryCardPools(current, upgradeCards, manualCards);
  const libraryViews = Object.fromEntries(
    Object.entries(libraryCardPools).map(([category, cards]) => [
      category,
      getCardLibraryView(category, cards, cardLibraries),
    ]),
  );
  const loadCommunityResource = (resource) => {
    if (resource.type === 'talent' || resource.type === 'punishment') {
      const emptySlot = Array.from({ length: MAX_TALENT_SLOTS }, (_, index) => index)
        .find((index) => !drawnTalents[index]);
      if (emptySlot == null) {
        const message = '已满，无法载入';
        showNotice(message);
        return { ok: false, message };
      }
      addCustomTalent(emptySlot, {
        kind: resource.type,
        tier: resource.tier,
        name: resource.name,
        effect: resource.text,
      }, { silent: true });
      const message = `已载入：${resource.name}`;
      showNotice(message);
      return { ok: true, message };
    }

    const config = CARD_LIBRARY_CONFIG[resource.type];
    const view = libraryViews[resource.type];
    if (!config || !view) {
      const message = '无法载入';
      showNotice(message);
      return { ok: false, message };
    }
    if (view.slotFull && view.libraryFull) {
      const message = '已满，无法载入';
      showNotice(message);
      return { ok: false, message };
    }

    const card = createManualCard({ name: resource.name, text: resource.text });
    setManualCards((state) => ({
      ...state,
      [resource.type]: [...(state[resource.type] || []), card],
    }));
    if (view.slotFull) {
      setCardLibraries((state) => moveCard(state, createCardKey(resource.type, card), 'library'));
    }
    const message = `已载入：${resource.name}`;
    showNotice(message);
    return { ok: true, message };
  };
  const moveLibraryCard = (category, key, location) => {
    const view = libraryViews[category];
    const destinationFull = location === 'library' ? view?.libraryFull : view?.slotFull;
    if (destinationFull) {
      showNotice(`目标${location === 'library' ? '库' : '槽位'}已满，请使用交换。`);
      return;
    }
    setCardLibraries((state) => moveCard(state, key, location));
    showNotice(location === 'library' ? `已存入${CARD_LIBRARY_CONFIG[category].libraryTitle}。` : '已移出并放回卡片槽位。');
  };
  const beginLibraryExchange = (category, card, location) => {
    const oppositeCards = location === 'slot' ? libraryViews[category]?.library : libraryViews[category]?.slots;
    if (!oppositeCards?.length) {
      showNotice('对侧没有可交换的卡片。');
      return;
    }
    setLibraryExchange({ category, card, location });
  };
  const confirmLibraryExchange = (targetCard) => {
    if (!libraryExchange) return;
    const slotKey = libraryExchange.location === 'slot' ? libraryExchange.card.key : targetCard.key;
    const libraryKey = libraryExchange.location === 'library' ? libraryExchange.card.key : targetCard.key;
    setCardLibraries((state) => exchangeCards(state, slotKey, libraryKey));
    setLibraryExchange(null);
    showNotice('卡片已交换。');
  };
  const deleteCardFromLibrary = (category, key) => {
    setCardLibraries((state) => deleteLibraryCard(state, key));
    showNotice(`已删除${CARD_LIBRARY_CONFIG[category].title}卡。`);
  };
  const openManualCardPrompt = (category) => setManualCardPrompt({ category });
  const addManualCard = (category, values) => {
    const card = createManualCard(values);
    setManualCards((state) => ({
      ...state,
      [category]: [...(state[category] || []), card],
    }));
    setManualCardPrompt(null);
    showNotice(`已添加手动${CARD_LIBRARY_CONFIG[category].title}卡。`);
  };
  useEffect(() => {
    const definitions = [
      { key: 'sourceAbility', title: '道源能力', options: baseCurrent.source?.abilityOptions || [], sourceKind: 'source' },
      { key: 'sourceEffect', title: '道源效果', options: baseCurrent.source?.effectOptions || [], sourceKind: 'source' },
      { key: 'sourceSkill', title: '初始神通', options: baseCurrent.source?.initialSkillOptions || [], sourceKind: 'source' },
      { key: 'sourceArt', title: '初始秘法', options: baseCurrent.source?.initialArtOptions || [], sourceKind: 'source' },
      { key: 'methodAttackBuff', title: '入门攻击增益', options: baseCurrent.method?.initialAttackBuffOptions || [], sourceKind: 'method' },
      { key: 'methodTechnique', title: '初始技艺', options: baseCurrent.method?.initialTechniqueOptions || [], sourceKind: 'method' },
      { key: 'daoEffect', title: '大道效果', options: baseCurrent.dao?.effectOptions || [], sourceKind: 'dao' },
    ];
    const automatic = {};
    definitions.forEach((definition) => {
      if (definition.options.length === 1 && !initialResourceChoices[definition.key]) {
        automatic[definition.key] = {
          ...definition.options[0],
          _choiceMode: 'auto',
          _parentKind: definition.sourceKind,
        };
      }
    });
    if (Object.keys(automatic).length) {
      setInitialResourceChoices((prev) => ({ ...prev, ...automatic }));
      return;
    }
    if (upgradePrompt) return;
    const sections = definitions.flatMap((definition) => {
      if (definition.options.length <= 1) return [];
      const stored = initialResourceChoices[definition.key];
      if (stored?._choiceMode === 'explicit') return [];
      const signature = `${definition.key}:${definition.options.map((option) => option._resourceId || option.name).join(',')}`;
      if (promptedInitialResourceSignatures.current.has(signature)) return [];
      promptedInitialResourceSignatures.current.add(signature);
      return [{
        key: `initial-${definition.key}`,
        title: definition.title,
        hint: '导入卡包后该资源有多个候选，请选择 1 项',
        limit: 1,
        target: `initial:${definition.key}`,
        sourceKind: definition.sourceKind,
        options: definition.options,
      }];
    });
    if (sections.length) {
      setUpgradePrompt({
        kind: 'initial-resources',
        title: '初始资源选择',
        realmIndex: defaultRealmIndex,
        sections,
      });
    }
  }, [
    baseCurrent.source,
    baseCurrent.method,
    baseCurrent.dao,
    cardPacks,
    defaultRealmIndex,
    initialResourceChoices,
    upgradePrompt,
  ]);
  useEffect(() => {
    const methodName = current.method?.name || null;
    if (!methodName) {
      promptedInitialMethodName.current = null;
      return;
    }
    if (upgradeCards.initialInsights.length) {
      promptedInitialMethodName.current = methodName;
      return;
    }
    if (upgradePrompt || promptedInitialMethodName.current === methodName) return;
    const prompt = buildInitialMethodInsightPrompt(current.method, defaultRealmIndex);
    if (!prompt) return;
    promptedInitialMethodName.current = methodName;
    setUpgradePrompt(prompt);
  }, [current.method, defaultRealmIndex, upgradeCards.initialInsights.length, upgradePrompt]);
  const fateState = getFateState(selectedFateTitle);
  const createCardSnapshot = () => ({
    version: 3,
    selections,
    texts,
    attributes,
    coreAttribute,
    specialQuestionnaires,
    drawnTalents,
    portrait,
    selectedFateTitle,
    diceEffects,
    fortuneOverflow,
    markStates,
    thresholdBonuses,
    upgradeChoices,
    breakthroughChoices,
    breakthroughChoiceDetails,
    maxRealmIndexReached,
    cardLibraries,
    manualCards,
    initialResourceChoices,
  });
  const restoreCardSnapshot = (snapshot) => {
    const next = normalizeCardSnapshot(snapshot, defaultRealmIndex);
    promptedInitialMethodName.current = null;
    setSelections(next.selections);
    setTexts(next.texts);
    setAttributes(next.attributes);
    setCoreAttribute(next.coreAttribute);
    setSpecialQuestionnaires(next.specialQuestionnaires);
    setDrawnTalents(next.drawnTalents);
    setPortrait(next.portrait);
    setSelectedFateTitle(next.selectedFateTitle);
    setDiceEffects(next.diceEffects);
    setFortuneOverflow(next.fortuneOverflow);
    setMarkStates(next.markStates);
    setThresholdBonuses(next.thresholdBonuses);
    setUpgradeChoices(next.upgradeChoices);
    setBreakthroughChoices(next.breakthroughChoices);
    setBreakthroughChoiceDetails(next.breakthroughChoiceDetails);
    setMaxRealmIndexReached(next.maxRealmIndexReached);
    setCardLibraries(next.cardLibraries);
    setManualCards(next.manualCards);
    setInitialResourceChoices(next.initialResourceChoices);
    setFateDraw(null);
    setTalentEditorSlot(null);
    setLibrary(null);
    upgradePromptQueue.current = [];
    setUpgradePromptState(null);
    setAttributeChoicePrompt(null);
    setRealmHistoryOpen(false);
    setLibraryExchange(null);
    setManualCardPrompt(null);
  };
  const persistSaveSlots = (nextSlots) => {
    setSaveSlots(nextSlots);
    writeJsonStorage(CARD_SAVE_SLOTS_KEY, nextSlots);
  };
  const setActiveSlot = (slotId) => {
    setActiveSaveSlotId(slotId);
    writeJsonStorage(CARD_ACTIVE_SAVE_SLOT_KEY, slotId);
  };
  const handleSaveCurrent = ({ forceNew = false } = {}) => {
    try {
      const snapshot = createCardSnapshot();
      if (forceNew) {
        const emptySnapshot = createEmptyCardSnapshot(defaultRealmIndex);
        const nextArchive = startNewSaveSlot(saveSlots, {
          activeSlotId: activeSaveSlotId,
          currentSnapshot: snapshot,
          emptySnapshot,
        });
        persistSaveSlots(nextArchive.slots);
        setActiveSlot(nextArchive.activeSlotId);
        restoreCardSnapshot(emptySnapshot);
        showNotice('已创建新存档。');
        return;
      }

      const nextSlots = saveSlot(saveSlots, {
        activeSlotId: activeSaveSlotId,
        snapshot,
      });
      persistSaveSlots(nextSlots);
      setActiveSlot(!activeSaveSlotId ? nextSlots[0]?.id : activeSaveSlotId);
      showNotice(!activeSaveSlotId ? '已创建新存档。' : '当前存档已更新。');
    } catch (error) {
      showNotice(error?.message || '存档失败。', 2600);
    }
  };
  const loadSaveSlot = (slotId) => {
    const nextSlots = updateSaveSlotSnapshot(saveSlots, {
      slotId: activeSaveSlotId,
      snapshot: createCardSnapshot(),
    });
    const slot = nextSlots.find((entry) => entry.id === slotId);
    if (!slot) return;
    persistSaveSlots(nextSlots);
    restoreCardSnapshot(slot.snapshot);
    setActiveSlot(slot.id);
    setSaveOpen(false);
    showNotice(`已切换至「${slot.name}」。`);
  };
  const renameSlot = (slotId, name) => {
    persistSaveSlots(renameSaveSlot(saveSlots, slotId, name));
  };
  const removeSaveSlot = (slotId) => {
    persistSaveSlots(deleteSaveSlot(saveSlots, slotId));
    if (activeSaveSlotId === slotId) setActiveSlot(null);
    showNotice('存档已删除。');
  };

  const contextValue = {
    selections,
    current,
    select,
    texts,
    setText,
    attributes,
    setAttributeValue,
    coreAttribute,
    toggleCoreAttribute,
    specialQuestionnaires,
    setSpecialQuestionnaireValue,
    library,
    openLibrary,
    fateDraw,
    openFateDraw,
    closeFateDraw,
    drawnTalents,
    setDrawnTalents,
    runtimeTalentPool,
    runtimePunishmentPool,
    talentEditorSlot,
    setTalentEditorSlot,
    openTalentEditor,
    addCustomTalent,
    deleteTalentEntry,
    portrait,
    setPortrait,
    selectedFateTitle,
    setSelectedFateTitle,
    fateState,
    diceEffects,
    setDiceEffects,
    cycleDiceEffect,
    fortuneOverflow,
    setFortuneOverflow,
    markStates,
    setMarkStates,
    thresholdBonuses,
    breakthroughChoices,
    breakthroughAvailability: {
      'foundation-early': currentRealmIndex >= getBreakthroughRealmIndex('foundation-early'),
      'golden-core': currentRealmIndex >= getBreakthroughRealmIndex('golden-core'),
    },
    saveOpen,
    setSaveOpen,
    saveSlots,
    activeSaveSlotId,
    handleSaveCurrent,
    loadSaveSlot,
    renameSlot,
    removeSaveSlot,
    upgradeCards,
    upgradeRealm,
    canSelectReachedRealm: maxRealmIndexReached > defaultRealmIndex,
    openRealmHistory,
    realmHistoryOpen,
    setRealmHistoryOpen,
    reachableRealms: getReachableRealmOptions(realmOptions, maxRealmIndexReached),
    selectReachedRealm,
    upgradePrompt,
    setUpgradePrompt,
    commitPromptSelections,
    attributeChoicePrompt,
    setAttributeChoicePrompt,
    confirmAttributeChoices,
    triggerBreakthroughOption,
    libraryViews,
    moveLibraryCard,
    beginLibraryExchange,
    deleteCardFromLibrary,
    libraryExchange,
    setLibraryExchange,
    confirmLibraryExchange,
    manualCardPrompt,
    setManualCardPrompt,
    openManualCardPrompt,
    addManualCard,
  };

  useEffect(() => {
    writeJsonStorage(CARD_SAVE_SLOTS_KEY, saveSlots);
    writeJsonStorage(CARD_ACTIVE_SAVE_SLOT_KEY, activeSaveSlotId);
  }, []);

  useEffect(() => {
    const printRoot = document.querySelector('.printPageStack') || document;
    return attachPrintLifecycle(printRoot);
  }, []);

  useEffect(() => {
    writeJsonStorage(CARD_AUTOSAVE_KEY, createCardSnapshot());
  }, [
    selections,
    texts,
    attributes,
    coreAttribute,
    specialQuestionnaires,
    drawnTalents,
    portrait,
    selectedFateTitle,
    diceEffects,
    fortuneOverflow,
    markStates,
    thresholdBonuses,
    upgradeChoices,
    breakthroughChoices,
    breakthroughChoiceDetails,
    maxRealmIndexReached,
    cardLibraries,
    manualCards,
    initialResourceChoices,
  ]);

  useEffect(() => () => {
    if (randomNoticeTimer.current) clearTimeout(randomNoticeTimer.current);
  }, []);

  useEffect(() => {
    const result = readJsonStorage(QUESTIONNAIRE_RESULT_KEY, null);
    if (!result) return;

    const cardState = createQuestionnaireCardState({
      result,
      options: {
        realm: realmOptions,
        origin: originOptions,
        source: sourceOptions,
        method: methodOptions,
        dao: daoOptions,
      },
      fateDraws,
      drawPlan: drawByPlan,
    });

    promptedInitialMethodName.current = null;
    setSelections({ ...cardState.selections, realm: defaultRealmIndex });
    setAttributes(cardState.attributes);
    setCoreAttribute(cardState.coreAttribute || null);
    setThresholdBonuses({ all: 0, bodyMedium: 0, soulMedium: 0, bodyHeavy: 0, soulHeavy: 0 });
    setUpgradeChoices([]);
    setCardLibraries(normalizeCardLibraryState());
    setManualCards(normalizeManualCards());
    setInitialResourceChoices({});
    setBreakthroughChoices(createEmptyBreakthroughChoices());
    setBreakthroughChoiceDetails({});
    setMarkStates({});
    setMaxRealmIndexReached(defaultRealmIndex);
    setRealmHistoryOpen(false);
    setActiveSlot(null);
    setSpecialQuestionnaires(normalizeSpecialQuestionnaireAnswers(cardState.specialQuestionnaires));
    setSelectedFateTitle(cardState.selectedFateTitle);
    setDiceEffects(getFateState(cardState.selectedFateTitle).diceEffects);
    setDrawnTalents(cardState.drawnTalents);
    setFateDraw(null);
    setTalentEditorSlot(null);
    setLibrary(null);
    removeStorage(QUESTIONNAIRE_RESULT_KEY);
    showNotice('问卷车卡完成！', 2200);
  }, []);

  useEffect(() => {
    const result = readJsonStorage(GUIDED_RESULT_KEY, null);
    const snapshot = result?.snapshot;
    if (!snapshot) return;

    promptedInitialMethodName.current = null;
    setSelections({ ...snapshot.selections, realm: defaultRealmIndex });
    setTexts({ ...defaultTexts, ...(snapshot.texts || {}) });
    setAttributes({ ...defaultAttributes, ...(snapshot.attributes || {}) });
    setCoreAttribute(snapshot.coreAttribute || null);
    setSpecialQuestionnaires(normalizeSpecialQuestionnaireAnswers(snapshot.specialQuestionnaires));
    setThresholdBonuses({ ...defaultThresholdBonuses, ...(snapshot.thresholdBonuses || {}) });
    setUpgradeChoices(snapshot.upgradeChoices || []);
    setCardLibraries(normalizeCardLibraryState(snapshot.cardLibraries));
    setManualCards(normalizeManualCards(snapshot.manualCards));
    setInitialResourceChoices(snapshot.initialResourceChoices || {});
    setBreakthroughChoices(createEmptyBreakthroughChoices());
    setBreakthroughChoiceDetails({});
    setMaxRealmIndexReached(snapshot.maxRealmIndexReached ?? defaultRealmIndex);
    setRealmHistoryOpen(false);
    upgradePromptQueue.current = [];
    setUpgradePromptState(null);
    setAttributeChoicePrompt(null);
    setSelectedFateTitle(snapshot.selectedFateTitle || null);
    setDiceEffects(snapshot.diceEffects || baseDiceEffects);
    setDrawnTalents(snapshot.drawnTalents || []);
    setPortrait(null);
    setFortuneOverflow(0);
    setMarkStates({});
    setFateDraw(null);
    setTalentEditorSlot(null);
    setLibrary(null);
    removeStorage(GUIDED_RESULT_KEY);
    showNotice('引导车卡完成！', 2200);
  }, []);

  const switchTab = (nextTab) => {
    setTab(nextTab);
  };

  const renderPage = () => {
    return renderSheetPage(tab);
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError('');

    try {
      const printRoot = document.querySelector('.printPageStack');
      await printSheetsWithBrowser({
        root: printRoot || document,
        fileName: getExportFileName(texts.name),
      });
    } catch (error) {
      console.error('打印导出失败', error);
      setExportError(error?.message || '打印导出失败，请查看控制台错误。');
    } finally {
      setExporting(false);
    }
  };

  const handleJsonExport = () => {
    try {
      const blob = new Blob([createCardJson(createCardSnapshot())], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = getCardJsonFileName(texts.name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showNotice('角色卡 JSON 已导出。');
    } catch (error) {
      showNotice(error?.message || '导出 JSON 失败。', 2800);
    }
  };

  const handleSendToRoom = async (code) => {
    const base = import.meta.env.VITE_HZT_API_BASE;
    if (!base) throw new Error('尚未配置壶中天房间服务地址。');
    const card = createRoomDeliveryCard(createCardSnapshot(), {
      current,
      libraryViews,
      daoMethods: libraryViews.daoMethods.slots,
      attackBuffs: getUnlockedMethodAttackBuffs(current.method, current.realm, upgradeCards),
    });
    const response = await fetch(`${base.replace(/\/$/, '')}/api/deliver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ code, card }),
    });
    if (response.status === 404) throw new Error('邀请码无效。');
    if (!response.ok) throw new Error('房间服务未能接收角色，请稍后重试。');
    showNotice('角色已保存到房间，同名角色直接覆盖，无需 GM 在线或手动收取。', 4500);
  };

  const handleJsonImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const importedSnapshot = parseCardJson(await file.text());
      const nextSnapshot = { ...importedSnapshot, portrait };
      const nextArchive = startNewSaveSlot(saveSlots, {
        activeSlotId: activeSaveSlotId,
        currentSnapshot: createCardSnapshot(),
        emptySnapshot: nextSnapshot,
        name: importedSnapshot.texts?.name,
      });
      persistSaveSlots(nextArchive.slots);
      setActiveSlot(nextArchive.activeSlotId);
      restoreCardSnapshot(nextSnapshot);
      setSaveOpen(false);
      showNotice('角色卡导入。');
    } catch (error) {
      showNotice(error?.message || '导入 JSON 失败。', 3200);
    }
  };

  const drawRandomCard = () => createRandomCardState({
    options: {
      realm: realmOptions,
      origin: originOptions,
      source: sourceOptions,
      method: methodOptions,
      dao: daoOptions,
    },
    fateDraws,
    drawPlan: (plan) => drawFatePlan(plan, runtimeTalentPool, runtimePunishmentPool),
  });

  const openRandomPreview = () => {
    setRandomPreview(drawRandomCard());
  };

  const applyRandomCard = (result) => {
    promptedInitialMethodName.current = null;
    setSelections({ ...result.selections, realm: defaultRealmIndex });
    setAttributes(result.attributes);
    setCoreAttribute(result.coreAttribute);
    setThresholdBonuses({ all: 0, bodyMedium: 0, soulMedium: 0, bodyHeavy: 0, soulHeavy: 0 });
    setUpgradeChoices([]);
    setCardLibraries(normalizeCardLibraryState());
    setManualCards(normalizeManualCards());
    setInitialResourceChoices({});
    setBreakthroughChoices(createEmptyBreakthroughChoices());
    setBreakthroughChoiceDetails({});
    setMarkStates({});
    setMaxRealmIndexReached(defaultRealmIndex);
    setRealmHistoryOpen(false);
    setActiveSlot(null);
    upgradePromptQueue.current = [];
    setUpgradePromptState(null);
    setAttributeChoicePrompt(null);
    setSpecialQuestionnaires(createEmptySpecialQuestionnaireAnswers());
    setSelectedFateTitle(result.selectedFateTitle);
    setDiceEffects(getFateState(result.selectedFateTitle).diceEffects);
    setDrawnTalents(result.drawnTalents);
    setFateDraw(null);
    setTalentEditorSlot(null);
    setLibrary(null);
  };

  const confirmRandomPreview = () => {
    if (!randomPreview) return;
    applyRandomCard(randomPreview);
    setRandomPreview(null);
    showNotice('随机生成完成！', 1800);
  };

  const randomPreviewValues = randomPreview ? {
    ...texts,
    origin: randomPreview.selections.origin,
    attributes: randomPreview.attributes,
    coreAttribute: randomPreview.coreAttribute,
    source: randomPreview.selections.source,
    method: randomPreview.selections.method,
    dao: randomPreview.selections.dao,
    fateValue: randomPreview.fateValue,
    drawnTalents: randomPreview.drawnTalents,
  } : null;

  return (
    <SheetContext.Provider value={contextValue}>
      <div className="appShell">
        <nav className="pageTabs" aria-label="页面">
          {visiblePageTabs.map((page) => (
            <button
              key={page.id}
              type="button"
              onClick={() => switchTab(page.id)}
              className={tab === page.id ? 'on' : ''}
              aria-current={tab === page.id ? 'page' : undefined}
            >
              {page.label}
            </button>
          ))}
        </nav>

        <div className="stage">
          <div className="sheetScaler">
            {renderPage()}
          </div>
        </div>

        <ToolRail
          exporting={exporting}
          exportError={exportError}
          onPdfExport={handleExport}
          onJsonExport={handleJsonExport}
          onSendToRoom={() => setSendToRoomOpen(true)}
          onQuestionnaire={() => { window.location.href = '/wj'; }}
          onGuided={() => { window.location.href = '/guide'; }}
          onRandom={openRandomPreview}
          onOpenSave={() => setSaveOpen(true)}
          onOpenMarketplace={() => setMarketplaceOpen(true)}
          onOpenCardPacks={() => setCardPackManagerOpen(true)}
          onOpenCommunityResources={() => setCommunityResourceManagerOpen(true)}
          extraPagesEnabled={extraPagesEnabled}
          onExtraPagesChange={setExtraPagesEnabled}
        />
      </div>

      <PrintPageRenderer pages={printablePageTabs} />

      <ResourceLibrary />
      <UpgradeSelectionModal />
      <RealmHistoryModal />
      <AttributeChoiceModal />
      <SaveArchiveModal onJsonImport={handleJsonImport} />
      <SendToRoomDialog open={sendToRoomOpen} onClose={() => setSendToRoomOpen(false)} onSend={handleSendToRoom} />
      <FateDrawModal />
      <TalentEditorModal />
      <CardLibraryExchangeModal />
      <ManualCardModal />
      <ResourceMarketplace
        open={marketplaceOpen}
        cardPacks={cardPacks}
        communityPacks={communityResourcePacks}
        installs={marketplaceInstalls}
        onInstall={installMarketplaceResource}
        onClose={() => {
          setMarketplaceOpen(false);
          requestAnimationFrame(() => document.querySelector('[aria-label="资源"]')?.focus());
        }}
      />
      <CardPackManager
        open={cardPackManagerOpen}
        packs={cardPacks}
        baseOptions={BASE_RESOURCE_OPTIONS}
        snapshots={[
          createCardSnapshot(),
          ...saveSlots.map((slot) => slot.snapshot),
        ]}
        onChange={updateCardPacks}
        onClose={() => {
          setCardPackManagerOpen(false);
          requestAnimationFrame(() => document.querySelector('[aria-label="资源"]')?.focus());
        }}
      />
      <CommunityResourceManager
        open={communityResourceManagerOpen}
        packs={communityResourcePacks}
        onChange={updateCommunityResourcePacks}
        onLoad={loadCommunityResource}
        onClose={() => {
          setCommunityResourceManagerOpen(false);
          requestAnimationFrame(() => document.querySelector('[aria-label="资源"]')?.focus());
        }}
      />
      {randomPreviewValues ? (
        <RandomCardModal
          values={randomPreviewValues}
          onCancel={() => setRandomPreview(null)}
          onRedraw={() => setRandomPreview(drawRandomCard())}
          onConfirm={confirmRandomPreview}
        />
      ) : null}
      {noticeMessage ? (
        <aside className="randomToast" role="status" aria-live="polite">
          {noticeMessage}
        </aside>
      ) : null}
    </SheetContext.Provider>
  );
}

const path = window.location.pathname;

createRoot(document.getElementById('root')).render(
  path === '/wj' ? <QuestionnairePage />
    : path === '/guide' ? <GuidedCardPage />
      : path === '/admin' || path === '/admin/' ? <AdminPage />
        : <App />,
);
