import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  FolderInput,
  FolderOutput,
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

export function PageTwoPrintCard({
  card,
  index,
  renderText,
  renderCornerMark,
  interactive = false,
  hasActions = false,
  onClick,
  onContextMenu,
  onMoreClick,
  onEmptyContextMenu,
  showEmptyPlaceholder = false,
}) {
  if (!card) {
    if (showEmptyPlaceholder) {
      return (
        <div
          className="pageTwoPrintCard pageTwoPrintCardSlotEmpty"
          data-print-card-empty={index}
          onContextMenu={onEmptyContextMenu}
        >
          <span>空卡位 {index + 1}</span>
          <small>右键添加卡片</small>
        </div>
      );
    }
    return <div className="pageTwoPrintCard pageTwoPrintCardEmpty" aria-hidden="true" />;
  }

  const isAttack = card.category === 'attack';

  return (
    <article
      className={`pageTwoPrintCard tone-${card.tone}${interactive ? ' is-interactive' : ''}`}
      data-print-card-category={card.category}
      data-deck-card={interactive ? card.category : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? onClick : undefined}
      onContextMenu={interactive ? onContextMenu : undefined}
      onKeyDown={interactive ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick?.(event);
        }
      } : undefined}
    >
      <header className="pageTwoPrintCardHeader">
        <span className="pageTwoPrintBadge">{card.badge}</span>
        <div className="pageTwoPrintCardHeaderRight">
          {renderCornerMark ? renderCornerMark(card, index) : null}
          {interactive && hasActions ? (
            <button
              type="button"
              className="deckCardMoreBtn"
              aria-label={`打开${card.name}操作菜单`}
              onClick={(event) => {
                event.stopPropagation();
                onMoreClick?.(event);
              }}
            >
              <MoreVertical size={14} />
            </button>
          ) : null}
        </div>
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
          <h3 className="pageTwoPrintCardTitle">
            <span>{card.name}</span>
            {interactive && card.manual ? <em className="deckCardTag">手动</em> : null}
          </h3>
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
      <header className="pdfSheetHeader pageTwoPrintHeader">
        <img src={gameLogo} alt="逆命仙途" className="pdfLogo" />
        <div className="pageTwoPrintHeaderRight">
          {characterName ? <span className="pageTwoPrintCharName">{characterName}</span> : null}
          <h1>角色卡 - 角色资源（{pageIndex + 1}/{totalPages}）</h1>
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
  const [soulSeaFilter, setSoulSeaFilter] = useState('all');
  const [detailCard, setDetailCard] = useState(null);
  const [goldenCoreModalOpen, setGoldenCoreModalOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null); // { type: 'card' | 'blank', card?, tab?, x, y }
  const contextMenuRef = useRef(null);

  const deckData = useMemo(() => buildPageTwoDeckData({
    current,
    texts,
    libraryViews,
    attackBuffs,
  }), [current, texts, libraryViews, attackBuffs]);

  const {
    activeCards,
    soulSeaCards,
    storageBagCards,
    categoryCounts,
    goldenCoreEffectText,
  } = deckData;

  const leftPageCards = useMemo(
    () => Array.from({ length: PAGE_TWO_CARDS_PER_PAGE }, (_, i) => activeCards[i] || null),
    [activeCards],
  );
  const rightPageCards = useMemo(
    () => Array.from(
      { length: PAGE_TWO_CARDS_PER_PAGE },
      (_, i) => activeCards[PAGE_TWO_CARDS_PER_PAGE + i] || null,
    ),
    [activeCards],
  );

  const filteredSoulSeaCards = useMemo(() => (
    soulSeaFilter === 'all'
      ? soulSeaCards
      : soulSeaCards.filter((card) => card.category === soulSeaFilter)
  ), [soulSeaCards, soulSeaFilter]);

  useEffect(() => {
    if (!contextMenu && !detailCard && !goldenCoreModalOpen) return undefined;
    const handlePointerDown = (event) => {
      if (contextMenu && !contextMenuRef.current?.contains(event.target)) {
        setContextMenu(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setContextMenu(null);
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
  }, [contextMenu, detailCard, goldenCoreModalOpen]);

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

  const clampMenuPosition = (event, estimatedHeight = 240) => {
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
    return {
      x: Math.max(12, Math.min(event.clientX, winW - 220)),
      y: Math.max(12, Math.min(event.clientY, winH - estimatedHeight)),
    };
  };

  const openCardContextMenu = (event, card) => {
    event.preventDefault();
    event.stopPropagation();
    const { x, y } = clampMenuPosition(event, 220);
    setContextMenu({ type: 'card', card, x, y });
  };

  const openBlankContextMenu = (event) => {
    if (event.target?.closest?.('[data-deck-card]')) return;
    event.preventDefault();
    event.stopPropagation();
    const { x, y } = clampMenuPosition(event, 310);
    setContextMenu({ type: 'blank', tab: activeTab, x, y });
  };

  const handleTileClick = (card) => {
    setContextMenu(null);
    if (card.editableTextField === 'goldenCoreSourceEffect') {
      setGoldenCoreModalOpen(true);
      return;
    }
    setDetailCard(card);
  };

  const renderVaultCardTile = (card) => {
    const actions = getCardActions(card);
    return (
      <article
        key={card.id}
        className="deckCardTile"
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
        <header className="deckCardTileHeader">
          <span className="deckCardBadge">{card.badge}</span>
          {actions.length ? (
            <button
              type="button"
              className="deckCardMoreBtn"
              aria-label={`打开${card.name}操作菜单`}
              onClick={(event) => openCardContextMenu(event, card)}
            >
              <MoreVertical size={14} />
            </button>
          ) : null}
        </header>
        <div className="deckCardTileBody">
          <h3 className="deckCardTitle">
            <span>{card.name}</span>
            {card.manual ? <em className="deckCardTag">手动</em> : null}
          </h3>
          <p className="deckCardPreview">{card.text}</p>
        </div>
      </article>
    );
  };

  const renderSpreadHalf = (cards, pageNumber, offset) => {
    const filledCount = cards.filter(Boolean).length;
    return (
      <section
        className="pageTwoSpreadPage"
        aria-label={`角色资源第 ${pageNumber} 页`}
        data-spread-page={pageNumber}
        onContextMenu={openBlankContextMenu}
      >
        <header className="pdfTableTitle pageTwoSpreadPageHead">
          <span>第 {pageNumber} 页</span>
          <small>{filledCount} / {PAGE_TWO_CARDS_PER_PAGE}</small>
        </header>
        <div className="pageTwoSpreadGrid">
          {cards.map((card, slotIndex) => {
            const globalIndex = offset + slotIndex;
            const actions = card ? getCardActions(card) : [];
            return (
              <PageTwoPrintCard
                key={card?.id || `spread-empty-${globalIndex}`}
                card={card}
                index={globalIndex}
                renderText={renderText}
                renderCornerMark={renderCornerMark}
                interactive={Boolean(card)}
                hasActions={actions.length > 0}
                showEmptyPlaceholder
                onClick={card ? () => handleTileClick(card) : undefined}
                onContextMenu={card ? (event) => openCardContextMenu(event, card) : undefined}
                onMoreClick={card ? (event) => openCardContextMenu(event, card) : undefined}
                onEmptyContextMenu={openBlankContextMenu}
              />
            );
          })}
        </div>
      </section>
    );
  };

  const blankMenuCategories = contextMenu?.tab === 'storageBag'
    ? ADDABLE_CATEGORIES.filter((item) => item.id === 'treasures')
    : contextMenu?.tab === 'soulSea'
      ? ADDABLE_CATEGORIES.filter((item) => item.id !== 'treasures')
      : ADDABLE_CATEGORIES;

  return (
    <div className="sheet pdfSheet sheetPageTwo sheetPageTwoDeck">
      <header className="pdfSheetHeader">
        <img src={gameLogo} alt="逆命仙途" className="pdfLogo" />
        <h1>角色卡 - 角色资源</h1>
      </header>

      <div className="pageTwoDeckBody">
        <div className="pageTwoToolbar">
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

          {activeTab === 'deck' ? (
            <div className="pageTwoQuotaStrip" aria-label="卡组各类上限">
              <span className="quotaChip">功法 {categoryCounts.daoMethods.used}/{categoryCounts.daoMethods.max}</span>
              <span className="quotaChip">神通 {categoryCounts.spells.used}/{categoryCounts.spells.max}</span>
              <span className="quotaChip">感悟 {categoryCounts.insights.used}/{categoryCounts.insights.max}</span>
              <span className="quotaChip">秘法 {categoryCounts.arts.used}/{categoryCounts.arts.max}</span>
              <span className="quotaChip">本源感悟 {categoryCounts.originInsights.used}/{categoryCounts.originInsights.max}</span>
              <span className="quotaChip">灵宝 {categoryCounts.treasures.used}/{categoryCounts.treasures.max}</span>
              <span className="quotaChip">固有效果 {categoryCounts.effects.used}/{categoryCounts.effects.max}</span>
            </div>
          ) : null}

          <span className="pageTwoDeckHint">左键查看卡牌 · 右键空白处添加卡片 · 右键卡牌操作</span>
        </div>

        {activeTab === 'deck' ? (
          <main className="pageTwoSpreadMain" onContextMenu={openBlankContextMenu}>
            <div className="pageTwoTwoPageSpread">
              {renderSpreadHalf(leftPageCards, 1, 0)}
              {renderSpreadHalf(rightPageCards, 2, PAGE_TWO_CARDS_PER_PAGE)}
            </div>
          </main>
        ) : (
          <main className="pageTwoDeckMain" onContextMenu={openBlankContextMenu}>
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
                <span className="pageTwoVaultDesc">魂海存放功法、神通、感悟、秘法、本源感悟（右键空白处添加）</span>
              </div>
            ) : (
              <div className="pageTwoSubBar">
                <span className="pageTwoVaultDesc">储物袋存放未出战的灵宝卡（右键空白处添加灵宝）</span>
              </div>
            )}

            <section className="pageTwoDeckGridWrap" onContextMenu={openBlankContextMenu}>
              {(activeTab === 'soulSea' ? filteredSoulSeaCards : storageBagCards).length ? (
                <div className="pageTwoDeckGrid">
                  {(activeTab === 'soulSea' ? filteredSoulSeaCards : storageBagCards).map(renderVaultCardTile)}
                </div>
              ) : (
                <div className="pageTwoEmptyState" onContextMenu={openBlankContextMenu}>
                  {activeTab === 'soulSea'
                    ? '魂海暂无存入卡片。右键空白处可添加卡片，右键配置卡组中的功法、神通、感悟、秘法或本源感悟可存入魂海。'
                    : '储物袋暂无存入灵宝。右键空白处可添加灵宝，右键配置卡组中的灵宝可存入储物袋。'}
                </div>
              )}
            </section>
          </main>
        )}
      </div>

      {contextMenu ? (
        <div
          ref={contextMenuRef}
          className="deckContextMenu"
          role="menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
        >
          {contextMenu.type === 'card' ? (
            <>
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
            </>
          ) : (
            <>
              <div className="deckContextMenuHeader">选择类型并添加卡片</div>
              {blankMenuCategories.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setContextMenu(null);
                    onAdd(item.id);
                  }}
                >
                  <Plus size={14} />
                  <span>添加{item.label}</span>
                  <small>存{item.vault}</small>
                </button>
              ))}
              {contextMenu.tab === 'deck' ? (
                <>
                  <div className="deckContextMenuDivider" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContextMenu(null);
                      setGoldenCoreModalOpen(true);
                    }}
                  >
                    <Sparkles size={14} />
                    <span>{goldenCoreEffectText ? '编辑金丹道源效果' : '填写金丹道源效果'}</span>
                  </button>
                </>
              ) : null}
            </>
          )}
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
                <span className="deckDetailBadge">{detailCard.badge}</span>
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
                <span className="deckDetailBadge">金丹道源效果</span>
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
