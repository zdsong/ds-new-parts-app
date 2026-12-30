import React from 'react';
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
    { title: '在庫管理', path: '/P501' },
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

const cardRowStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '1rem',
};

const menuPage: React.FC = () => {
    const navigate = useNavigate();

    /** 遷移先がある項目だけ画面を開く */
    const openPath = (path?: string) => {
        if (path) {
            navigate(path);
        }
    };

    const renderCard = (card: MenuCard) => (
        <CustomCard
            key={card.title}
            border
            cardProps={{
                onClick: () => openPath(card.path),
                sx: { cursor: card.path ? 'pointer' : 'default', minHeight: '96px' },
            }}
        >
            <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '8px' }}>{card.title}</div>
            <div style={{ fontSize: '14px', color: '#666666' }}>{CARD_PLACEHOLDER}</div>
        </CustomCard>
    );

    return (
        <PageContainer title={'メニュー'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■生産管理</div>
            <div style={cardRowStyle}>{PRODUCTION_CARDS.map(renderCard)}</div>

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
            <div style={{ ...cardRowStyle, marginTop: '12px' }}>{LOGISTICS_CARDS.map(renderCard)}</div>

            <div style={{ ...sectionTitleStyle, marginTop: '22px' }}>■システム管理</div>
            <div style={{ ...cardRowStyle, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)' }}>
                {SYSTEM_CARDS.map(renderCard)}
            </div>
        </PageContainer>
    );
};

export default menuPage;
