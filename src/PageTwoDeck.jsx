import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  FolderInput,
  FolderOutput,
  LayoutGrid,
  MoreVertical,
  PencilLine,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import gameLogo from './assets/game-logo.png';
import { CARD_LIBRARY_CONFIG } from './cardLibraryState';
import {
  PAGE_TWO_CARDS_PER_PAGE,
  PAGE_TWO_MAX_ACTIVE_CARDS,
  SOUL_SEA_CATEGORIES,
  buildPageTwoDeckData,
} from './pageTwoDeckState';
import './pageTwoDeck.css';

const SOUL_SEA_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'daoMethods', label: '功法' },
  { id: 'spells', label: '神通' },
  { id: 'insights', label: '感悟' },
  { id: 'arts', label: '秘法' },
  { id: 'originInsights', label: '本源感悟' },
];

const ADDABLE_CATEGORIES = [
  { id: 'daoMethods', label: '功法', vault: '魂海' },
  { id: 'spells', label: '神通', vault: '魂海' },
  { id: 'insights', label: '感悟', vault: '魂海' },
  { id: 'arts', label: '秘法', vault: '魂海' },
  { id: 'originInsights', label: '本源感悟', vault: '魂海' },
  { id: 'treasures', label: '灵宝', vault: '储物袋' },
];

export function PageTwoPrintCard({ card, index, renderText, renderCornerMark }) {
  if (!card) {
    return <div className="pageTwoPrintCard pageTwoPrintCardEmpty" aria-hidden="true" />;
  }

  const isAttack = card.category === 'attack';

  return (
    <article
      className={`pageTwoPrintCard tone-${card.tone}`}
      data-print-card-category={card.category}
    >
      <header className="pageTwoPrintCardHeader">
        <span className={`pageTwoPrintBadge tone-${card.tone}`}>{card.badge}</span>
        {renderCornerMark ? renderCornerMark(card, index) : null}
      </header>

      {isAttack ? (
        <div className="pageTwoPrintAttackBody">
          <div className="pageTwoPrintAttackBox">
            <h3 className="pageTwoPrintCardTitle">普通攻击</h3>
            <p className="pageTwoPrintAttackBase">{card.attackBase}</p>
          </div>
          <div className="pageTwoPrintAttackBuffBox">
            <div className="pageTwoPrintAttackBuffTitle">法门普攻增益</div>
            {card.attackBuffs?.length ? (
              <div className="pageTwoPrintAttackBuffList">
                {card.attackBuffs.map((buff, buffIndex) => (
                  <div key={buffIndex} className="pageTwoPrintAttackBuffItem">
                    <strong>增益{buffIndex === 0 ? '一' : '二'}</strong>
                    <div>{renderText ? renderText(buff, 'pageTwoPrintBuffText') : buff}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pageTwoPrintAttackEmpty">选择法门后自动显示法门普攻增益</p>
            )}
          </div>
        </div>
      ) : (
        <div className="pageTwoPrintCardBody">
          <h3 className="pageTwoPrintCardTitle">{card.name}</h3>
          <div className="pageTwoPrintCardTextWrap">
            {renderText ? renderText(card.text, 'pageTwoPrintCardText') : (
              <div className="pageTwoPrintCardText">{card.text}</div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function PageTwoPrintSheet({
  cards = [],
  pageIndex = 0,
  totalPages = 1,
  characterName = '',
  renderText,
  renderCornerMark,
  className = '',
}) {
  const paddedCards = Array.from(
    { length: PAGE_TWO_CARDS_PER_PAGE },
    (_, index) => cards[index] || null,
  );

  return (
    <div className={`sheet pdfSheet sheetPageTwoPrint ${className}`.trim()}>
      <header className="pageTwoPrintHeader">
        <div className="pageTwoPrintHeaderLeft">
          <img src={gameLogo} alt="逆命仙途" className="pageTwoPrintLogo" />
          <h1>角色卡 - 角色资源</h1>
          {characterName ? <span className="pageTwoPrintCharName">{characterName}</span> : null}
        </div>
        <div className="pageTwoPrintPageNum">
          第 {pageIndex + 1} / {totalPages} 页 · 竖版卡组
        </div>
      </header>
      <main className="pageTwoPrintGrid" aria-label={`角色资源第 ${pageIndex + 1} 页`}>
        {paddedCards.map((card, index) => (
          <PageTwoPrintCard
            key={card?.id || `empty-${pageIndex}-${index}`}
            card={card}
            index={pageIndex * PAGE_TWO_CARDS_PER_PAGE + index}
            renderText={renderText}
            renderCornerMark={renderCornerMark}
          />
        ))}
      </main>
    </div>
  );
}

export default function PageTwoDeck({
  current,
  texts,
  setText,
  libraryViews,
  attackBuffs,
  onMove,
  onExchange,
  onAdd,
  onDelete,
  renderText,
  renderCornerMark,
}) {
  const [activeTab, setActiveTab] = useState('deck'); // 'deck' | 'soulSea' | 'storageBag'
  const [viewMode, setViewMode] = useState('deck'); // 'deck' | 'preview'
  const [soulSeaFilter, setSoulSeaFilter] = useState('all');
  const [detailCard, setDetailCard] = useState(null);
  const [goldenCoreModalOpen, setGoldenCoreModalOpen] = useState(false);
  const [addCategoryMenuOpen, setAddCategoryMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null); // { card, x, y }
  const addMenuRef = useRef(null);
  const contextMenuRef = useRef(null);

  const deckData = useMemo(() => buildPageTwoDeckData({
    current,
    texts,
    libraryViews,
    attackBuffs,
  }), [current, texts, libraryViews, attackBuffs]);

  const {
    activeCards,
    printPages,
    soulSeaCards,
    storageBagCards,
    categoryCounts,
    goldenCoreEffectText,
  } = deckData;

  const filteredSoulSeaCards = useMemo(() => (
    soulSeaFilter === 'all'
      ? soulSeaCards
      : soulSeaCards.filter((card) => card.category === soulSeaFilter)
  ), [soulSeaCards, soulSeaFilter]);

  useEffect(() => {
    if (!contextMenu && !addCategoryMenuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (contextMenu && !contextMenuRef.current?.contains(event.target)) {
        setContextMenu(null);
      }
      if (addCategoryMenuOpen && !addMenuRef.current?.contains(event.target)) {
        setAddCategoryMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setContextMenu(null);
        setAddCategoryMenuOpen(false);
        setDetailCard(null);
        setGoldenCoreModalOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu, addCategoryMenuOpen]);

  const getCardActions = (card) => {
    if (!card) return [];
    if (card.editableTextField === 'goldenCoreSourceEffect') {
      return [
        {
          label: '编辑金丹道源效果',
          icon: PencilLine,
          onSelect: () => setGoldenCoreModalOpen(true),
        },
      ];
    }
    const config = CARD_LIBRARY_CONFIG[card.category];
    const view = libraryViews?.[card.category];
    if (!config || !view) return [];

    const actions = [];
    if (card.location === 'slot') {
      if (!view.libraryFull) {
        actions.push({
          label: `存入${config.libraryTitle}`,
          icon: FolderInput,
          onSelect: () => onMove(card.category, card.key, 'library'),
        });
      }
      if (view.library.length) {
        actions.push({
          label: `与${config.libraryTitle}交换`,
          icon: ArrowLeftRight,
          onSelect: () => onExchange(card.category, card.raw, 'slot'),
        });
      }
      if (card.manual) {
        actions.push({
          label: '删除卡片',
          icon: Trash2,
          destructive: true,
          onSelect: () => onDelete(card.category, card.key),
        });
      }
    } else if (card.location === 'library') {
      if (!view.slotFull) {
        actions.push({
          label: '移入配置卡组',
          icon: FolderOutput,
          onSelect: () => onMove(card.category, card.key, 'slot'),
        });
      }
      if (view.slots.length) {
        actions.push({
          label: '与配置卡组交换',
          icon: ArrowLeftRight,
          onSelect: () => onExchange(card.category, card.raw, 'library'),
        });
      }
      actions.push({
        label: '删除卡片',
        icon: Trash2,
        destructive: true,
        onSelect: () => onDelete(card.category, card.key),
      });
    }
    return actions;
  };

  const openCardContextMenu = (event, card) => {
    event.preventDefault();
    event.stopPropagation();
    const x = Math.min(event.clientX, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 210);
    const y = Math.min(event.clientY, (typeof window !== 'undefined' ? window.innerHeight : 800) - 220);
    setContextMenu({ card, x: Math.max(12, x), y: Math.max(12, y) });
  };

  const handleTileClick = (card) => {
    setContextMenu(null);
    if (card.editableTextField === 'goldenCoreSourceEffect') {
      setGoldenCoreModalOpen(true);
      return;
    }
    setDetailCard(card);
  };

  const renderCardTile = (card) => {
    const actions = getCardActions(card);
    const isAttack = card.category === 'attack';

    return (
      <article
        key={card.id}
        className={`deckCardTile tone-${card.tone}`}
        role="button"
        tabIndex={0}
        onClick={() => handleTileClick(card)}
        onContextMenu={(event) => openCardContextMenu(event, card)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleTileClick(card);
          }
        }}
        data-deck-card={card.category}
      >
        <span className={`deckCardBadge tone-${card.tone}`}>{card.badge}</span>
        <div className="deckCardTileHead">
          <h3 className="deckCardTitle">{card.name}</h3>
          {actions.length ? (
            <button
              type="button"
              className="deckCardMoreBtn"
              aria-label={`打开${card.name}操作菜单`}
              onClick={(event) => openCardContextMenu(event, card)}
            >
              <MoreVertical size={15} />
            </button>
          ) : null}
        </div>
        <p className="deckCardPreview">
          {isAttack
            ? `${card.attackBase}${card.attackBuffs?.length ? ` · 已解锁 ${card.attackBuffs.length} 项法门增益` : ''}`
            : card.text}
        </p>
        <footer className="deckCardMeta">
          <span>
            {card.location === 'library'
              ? card.vaultLabel
              : card.system
                ? '固有卡'
                : card.editableTextField
                  ? '可编辑'
                  : '已配置'}
          </span>
          {card.manual ? <span className="deckCardTag">手动</span> : null}
        </footer>
      </article>
    );
  };

  const visibleCards = activeTab === 'deck'
    ? activeCards
    : activeTab === 'soulSea'
      ? filteredSoulSeaCards
      : storageBagCards;

  return (
    <div className="sheet pdfSheet sheetPageTwo sheetPageTwoDeck">
      <header className="pageTwoDeckHeader">
        <div className="pageTwoDeckBrand">
          <img src={gameLogo} alt="逆命仙途" className="pageTwoDeckLogo" />
          <div>
            <h1>角色资源 · 卡组与卡库</h1>
            <p className="pageTwoDeckSubtitle">
              最多配置 {PAGE_TWO_MAX_ACTIVE_CARDS} 张卡（打印自动竖版 9 张/页，至多 2 页并自动向上补齐）
            </p>
          </div>
        </div>
        <div className="pageTwoDeckTopActions">
          <div className="pageTwoViewSwitch" role="group" aria-label="第二页视图切换">
            <button
              type="button"
              className={viewMode === 'deck' ? 'active' : ''}
              onClick={() => setViewMode('deck')}
            >
              <LayoutGrid size={15} />
              <span>卡组管理</span>
            </button>
            <button
              type="button"
              className={viewMode === 'preview' ? 'active' : ''}
              onClick={() => setViewMode('preview')}
            >
              <Eye size={15} />
              <span>竖版打印预览 ({printPages.length}页)</span>
            </button>
          </div>

          <div className="pageTwoAddWrap" ref={addMenuRef}>
            <button
              type="button"
              className="pageTwoAddBtn"
              onClick={() => setAddCategoryMenuOpen((open) => !open)}
              aria-expanded={addCategoryMenuOpen}
            >
              <Plus size={15} />
              <span>添加卡片</span>
            </button>
            {addCategoryMenuOpen ? (
              <div className="pageTwoAddMenu" role="menu" aria-label="选择要添加的卡片类别">
                {ADDABLE_CATEGORIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAddCategoryMenuOpen(false);
                      onAdd(item.id);
                    }}
                  >
                    <span>添加{item.label}</span>
                    <small>溢出存{item.vault}</small>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {viewMode === 'deck' ? (
        <main className="pageTwoDeckMain">
          <div className="pageTwoDeckTabBar">
            <div className="pageTwoDeckTabs" role="tablist" aria-label="卡组与卡库切换">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'deck'}
                className={`pageTwoDeckTab${activeTab === 'deck' ? ' active' : ''}`}
                onClick={() => setActiveTab('deck')}
              >
                配置卡组 ({activeCards.length}/{PAGE_TWO_MAX_ACTIVE_CARDS})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'soulSea'}
                className={`pageTwoDeckTab${activeTab === 'soulSea' ? ' active' : ''}`}
                onClick={() => setActiveTab('soulSea')}
              >
                魂海 ({soulSeaCards.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'storageBag'}
                className={`pageTwoDeckTab${activeTab === 'storageBag' ? ' active' : ''}`}
                onClick={() => setActiveTab('storageBag')}
              >
                储物袋 ({storageBagCards.length})
              </button>
            </div>
            <span className="pageTwoDeckHint">
              左键查看卡牌，右键打开卡牌操作
            </span>
          </div>

          {activeTab === 'deck' ? (
            <div className="pageTwoQuotaStrip" aria-label="卡组各类上限">
              <span className="quotaChip tone-daoMethod">功法 {categoryCounts.daoMethods.used}/{categoryCounts.daoMethods.max}</span>
              <span className="quotaChip tone-spell">神通 {categoryCounts.spells.used}/{categoryCounts.spells.max}</span>
              <span className="quotaChip tone-insight">感悟 {categoryCounts.insights.used}/{categoryCounts.insights.max}</span>
              <span className="quotaChip tone-art">秘法 {categoryCounts.arts.used}/{categoryCounts.arts.max}</span>
              <span className="quotaChip tone-originInsight">本源感悟 {categoryCounts.originInsights.used}/{categoryCounts.originInsights.max}</span>
              <span className="quotaChip tone-treasure">灵宝 {categoryCounts.treasures.used}/{categoryCounts.treasures.max}</span>
              <span className="quotaChip tone-sourceEffect">道源/金丹/大道 {categoryCounts.effects.used}/{categoryCounts.effects.max}</span>
              <button
                type="button"
                className="quotaActionBtn"
                onClick={() => setGoldenCoreModalOpen(true)}
              >
                <Sparkles size={13} />
                <span>{goldenCoreEffectText ? '编辑金丹道源效果' : '填写金丹道源效果'}</span>
              </button>
            </div>
          ) : null}

          {activeTab === 'soulSea' ? (
            <div className="pageTwoSubBar">
              <div className="pageTwoFilterPills" role="group" aria-label="魂海分类筛选">
                {SOUL_SEA_FILTERS.map((filter) => {
                  const count = filter.id === 'all'
                    ? soulSeaCards.length
                    : soulSeaCards.filter((card) => card.category === filter.id).length;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      className={soulSeaFilter === filter.id ? 'active' : ''}
                      onClick={() => setSoulSeaFilter(filter.id)}
                    >
                      {filter.label} ({count})
                    </button>
                  );
                })}
              </div>
              <span className="pageTwoVaultDesc">魂海（宝库）存放功法、神通、感悟、秘法、本源感悟</span>
            </div>
          ) : null}

          {activeTab === 'storageBag' ? (
            <div className="pageTwoSubBar">
              <span className="pageTwoVaultDesc">储物袋存放未出战的灵宝卡</span>
              <button
                type="button"
                className="quotaActionBtn"
                onClick={() => onAdd('treasures')}
              >
                <Plus size={13} />
                <span>添加灵宝</span>
              </button>
            </div>
          ) : null}

          <section className="pageTwoDeckGridWrap">
            {visibleCards.length ? (
              <div className="pageTwoDeckGrid">
                {visibleCards.map(renderCardTile)}
              </div>
            ) : (
              <div className="pageTwoEmptyState">
                {activeTab === 'soulSea'
                  ? '魂海暂无存入卡片。右键配置卡组中的功法、神通、感悟、秘法或本源感悟可存入魂海，超出配置上限的卡片也会自动收纳于此。'
                  : activeTab === 'storageBag'
                    ? '储物袋暂无存入灵宝。右键配置卡组中的灵宝可存入储物袋，超出 2 张上限的灵宝会自动收纳于此。'
                    : '暂无已配置卡片。'}
              </div>
            )}
          </section>
        </main>
      ) : (
        <main className="pageTwoPreviewStage" aria-label="竖版9卡打印预览">
          <div className="pageTwoPreviewNotice">
            当前共 <strong>{activeCards.length}</strong> 张已配置卡片，打印 / 导出 PDF 时将自动按竖版 A4（9 张/页）输出
            <strong> {printPages.length} </strong>页，空位自动向上补齐。
          </div>
          <div className="pageTwoPreviewSheets">
            {printPages.map((pageCards, pageIndex) => (
              <div key={pageIndex} className="pageTwoPreviewFrame">
                <div className="pageTwoPreviewScaler">
                  <PageTwoPrintSheet
                    cards={pageCards}
                    pageIndex={pageIndex}
                    totalPages={printPages.length}
                    characterName={texts?.name || ''}
                    renderText={renderText}
                    renderCornerMark={renderCornerMark}
                  />
                </div>
              </div>
            ))}
          </div>
        </main>
      )}

      {contextMenu ? (
        <div
          ref={contextMenuRef}
          className="deckContextMenu"
          role="menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = contextMenu.card;
              setContextMenu(null);
              handleTileClick(target);
            }}
          >
            <Eye size={14} />
            <span>查看详情</span>
          </button>
          {getCardActions(contextMenu.card).map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                className={action.destructive ? 'destructive' : ''}
                onClick={() => {
                  setContextMenu(null);
                  action.onSelect();
                }}
              >
                {Icon ? <Icon size={14} /> : null}
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {detailCard ? (
        <div
          className="libraryOverlay deckDetailOverlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailCard(null);
          }}
        >
          <section
            className="libraryModal deckDetailModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-detail-title"
          >
            <header className="libraryHeader">
              <div>
                <span className={`deckDetailBadge tone-${detailCard.tone}`}>{detailCard.badge}</span>
                <h2 id="deck-detail-title">{detailCard.name}</h2>
              </div>
              <button
                type="button"
                className="libraryClose"
                onClick={() => setDetailCard(null)}
                aria-label="关闭卡牌详情"
              >
                <X size={20} />
              </button>
            </header>
            <div className="deckDetailBody">
              {detailCard.category === 'attack' ? (
                <div className="deckDetailAttack">
                  <div className="deckDetailSection">
                    <h4>普通攻击</h4>
                    <p>{detailCard.attackBase}</p>
                  </div>
                  <div className="deckDetailSection">
                    <h4>法门普攻增益</h4>
                    {detailCard.attackBuffs?.length ? (
                      detailCard.attackBuffs.map((buff, idx) => (
                        <p key={idx}><strong>增益{idx === 0 ? '一' : '二'}：</strong>{buff}</p>
                      ))
                    ) : (
                      <p className="deckDetailMuted">选择法门后将自动显示已解锁的法门普攻增益。</p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="deckDetailText">{detailCard.text}</p>
              )}
            </div>
            {getCardActions(detailCard).length ? (
              <footer className="deckDetailActions">
                {getCardActions(detailCard).map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.label}
                      type="button"
                      className={action.destructive ? 'destructive' : ''}
                      onClick={() => {
                        setDetailCard(null);
                        action.onSelect();
                      }}
                    >
                      {Icon ? <Icon size={15} /> : null}
                      <span>{action.label}</span>
                    </button>
                  );
                })}
              </footer>
            ) : null}
          </section>
        </div>
      ) : null}

      {goldenCoreModalOpen ? (
        <div
          className="libraryOverlay deckDetailOverlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setGoldenCoreModalOpen(false);
          }}
        >
          <section
            className="libraryModal deckDetailModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="golden-core-effect-title"
          >
            <header className="libraryHeader">
              <div>
                <span className="deckDetailBadge tone-goldenCoreEffect">金丹道源效果</span>
                <h2 id="golden-core-effect-title">编辑金丹道源效果卡</h2>
              </div>
              <button
                type="button"
                className="libraryClose"
                onClick={() => setGoldenCoreModalOpen(false)}
                aria-label="关闭金丹道源效果编辑"
              >
                <X size={20} />
              </button>
            </header>
            <div className="deckDetailBody">
              <p className="deckDetailMuted">
                填写后会自动作为【金丹道源效果卡】加入配置卡组与竖版打印页；留空时会自动折叠并向上补齐其他卡片。
              </p>
              <textarea
                className="deckGoldenCoreInput"
                rows={5}
                value={texts?.goldenCoreSourceEffect || ''}
                onChange={(event) => setText('goldenCoreSourceEffect', event.target.value)}
                placeholder="输入金丹期解锁的道源效果描述..."
              />
            </div>
            <footer className="deckDetailActions">
              <button
                type="button"
                className="primary"
                onClick={() => setGoldenCoreModalOpen(false)}
              >
                完成
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
}
