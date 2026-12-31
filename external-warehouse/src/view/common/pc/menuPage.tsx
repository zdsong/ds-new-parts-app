import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import PageContainer from '../../../compontent/PageContainer';
import { sectionTitleStyle, tableSx } from '../../../styles/commonSX';

/**
 * PC メニュー画面（menuPage）
 *
 * ログイン後の初期表示。件数はバックエンド未接続のため仮の値を出す。
 * 遷移先がまだ無い項目は、表示だけして画面遷移しない。
 */

interface MenuCard {
    title: string;
    path?: string;
}

interface MenuLink {
    text: string;
    path?: string;
}

/** カード内の仮表示 */
const CARD_PLACEHOLDER = 'xxxxxxxxxx';

const PRODUCTION_CARDS: MenuCard[] = [
    { title: '入庫依頼', path: '/PCD-03-1' },
    { title: '移動依頼管理', path: '/PCD-04-1' },
];

const LOGISTICS_LINKS: MenuLink[] = [
    // 品目区分画面はまだ無い
    { text: '未振分けの品目区分が3件あります' },
    // パレット番号発番は SP 画面 SP301
    { text: '未発番の品目が2件あります', path: '/LOD-05-3' },
    // パレット発行表印刷画面はまだ無い
    { text: '未印刷のパレット番号表が1件あります' },
];

const LOGISTICS_CARDS: MenuCard[] = [
    { title: 'タスク管理', path: '/LOD-03-1' },
    { title: '受入管理', path: '/LOD-04-1' },
    { title: 'パレット番号管理', path: '/LOD-05-1' },
    { title: '倉庫内移動', path: '/LOD-08-1' },
    { title: 'ロケーション管理', path: '/LOD-09-1' },
    { title: 'マスタ管理', path: '/LOD-90-1' },
];

const SYSTEM_CARDS: MenuCard[] = [
    { title: 'ロケ番マスタ管理', path: '/LOD-90-1' },
];

/** 1 枚あたりの基準幅。画面幅をこの幅で割った数が、横に並ぶ枚数になる */
const CARD_BASIS_WIDTH = 350;

/** 画面幅から横並びの枚数を求める。1400px は 4 枚、1749px は 4 枚、1750px は 5 枚 */
const columnCountOf = (screenWidth: number) => Math.max(1, Math.floor(screenWidth / CARD_BASIS_WIDTH));

const cardRowStyle = (columns: number): React.CSSProperties => ({
    display: 'grid',
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    gap: '1rem',
});

/** メニューカードの見た目。左の色帯と影で、白い枠だけの単調さを避ける */
const menuCardSx = (clickable: boolean) => ({
    cursor: clickable ? 'pointer' : 'default',
    minHeight: '112px',
    backgroundColor: '#ffffff',
    border: '1px solid #d7e3ef',
    borderLeft: '4px solid var(--mui-page-header-color)',
    borderRadius: '10px',
    boxShadow: '0 1px 4px rgba(33, 70, 110, 0.08)',
    transition: 'box-shadow 0.2s ease, transform 0.2s ease, border-color 0.2s ease',
    '&:hover': clickable
        ? {
              borderColor: 'var(--mui-page-header-color)',
              boxShadow: '0 6px 16px rgba(33, 70, 110, 0.14)',
              transform: 'translateY(-2px)',
          }
        : undefined,
});

const menuPage: React.FC = () => {
    const navigate = useNavigate();
    const [columns, setColumns] = useState(() => columnCountOf(window.innerWidth));

    /** 画面幅が変わったら、横に並ぶ枚数を取り直す */
    useEffect(() => {
        const updateColumns = () => setColumns(columnCountOf(window.innerWidth));
        updateColumns();
        window.addEventListener('resize', updateColumns);
        return () => window.removeEventListener('resize', updateColumns);
    }, []);

    /** 遷移先がある項目だけ画面を開く */
    const openPath = (path?: string) => {
        if (path) {
            navigate(path);
        }
    };

    const renderCard = (card: MenuCard) => (
        <CustomCard
            key={card.title}
            border={false}
            cardProps={{
                onClick: () => openPath(card.path),
                sx: menuCardSx(Boolean(card.path)),
            }}
        >
            <div style={{ padding: '16px 18px 18px' }}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '10px',
                    }}
                >
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#1f3b57' }}>{card.title}</div>
                    {card.path && (
                        <span style={{ color: 'var(--mui-page-header-color)', fontSize: '18px', lineHeight: 1 }}>›</span>
                    )}
                </div>
                <div
                    style={{
                        height: '1px',
                        backgroundColor: '#e6eef5',
                        marginBottom: '10px',
                    }}
                />
                <div style={{ fontSize: '13px', color: '#6b7c8d', letterSpacing: '0.04em' }}>{CARD_PLACEHOLDER}</div>
            </div>
        </CustomCard>
    );

    return (
        <PageContainer title={'メニュー'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■生産管理</div>
            <div style={cardRowStyle(columns)}>{PRODUCTION_CARDS.map(renderCard)}</div>

            <div style={{ ...sectionTitleStyle, marginTop: '22px' }}>■物流</div>
            <div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {LOGISTICS_LINKS.map((link) => (
                        <span
                            key={link.text}
                            style={{
                                ...(tableSx.linkFontColumn as React.CSSProperties),
                                cursor: link.path ? 'pointer' : 'default',
                            }}
                            onClick={() => openPath(link.path)}
                        >
                            {link.text}
                        </span>
                    ))}
                </div>
            </div>
            <div style={{ ...cardRowStyle(columns), marginTop: '12px' }}>{LOGISTICS_CARDS.map(renderCard)}</div>

            <div style={{ ...sectionTitleStyle, marginTop: '22px' }}>■システム管理</div>
            <div style={cardRowStyle(columns)}>{SYSTEM_CARDS.map(renderCard)}</div>
        </PageContainer>
    );
};

export default menuPage;
