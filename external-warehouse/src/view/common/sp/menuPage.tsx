import React from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import { tableSx } from '../../../styles/commonSX';
import { spSx } from '../../../styles/spSx';

/**
 * SP メニュー画面（menuPage）
 *
 * ログイン後の初期表示。件数はバックエンド未接続のため仮の値を出す。
 * 遷移先がまだ無い項目は、表示だけして画面遷移しない。
 */

interface MenuLink {
    text: string;
    path?: string;
}

interface MenuButton {
    label: string;
    path?: string;
}

const LOGISTICS_LINKS: MenuLink[] = [
    { text: '本日受入予定の入庫依頼が3件あります', path: '/LOD-03-1' },
    { text: '期日が過ぎた入庫依頼が1件あります', path: '/LOD-03-1' },
    { text: '本日移動希望の移動(入庫)依頼が2件あります', path: '/LOD-03-3' },
    { text: '期日が過ぎた移動(入庫)依頼が1件あります', path: '/LOD-03-3' },
    { text: '本日出庫予定の移動(出庫)依頼が2件あります', path: '/LOD-03-5' },
    { text: '期日を過ぎた移動(出庫)依頼が1件あります', path: '/LOD-03-5' },
];

const WAREHOUSE_LINKS: MenuLink[] = [
    { text: '入庫予定の品目が4件あります', path: '/SP304' },
    { text: '本日出庫予定の出庫依頼が2件あります', path: '/LOD-07-1' },
    { text: '期日を過ぎた出庫依頼が1件あります', path: '/LOD-07-1' },
];

const LOGISTICS_BUTTONS: MenuButton[] = [
    { label: '受入登録', path: '/LOD-04-3' },
];

const WAREHOUSE_BUTTONS: MenuButton[] = [
    { label: '外部ロケ入庫', path: '/LOD-06-1' },
    { label: '倉庫内移動', path: '/LOD-08-1' },
    { label: '保管状況確認', path: '/LOD-09-1' },
];

const COMMON_BUTTONS: MenuButton[] = [
    { label: 'パレット番号一覧', path: '/LOD-05-1' },
    { label: 'パレット番号発番', path: '/LOD-05-3' },
    { label: '外部ロケ出庫', path: '/LOD-07-1' },
];

/**
 * メニューの主ボタン。
 * 画面イメージどおり、横幅いっぱいで角を丸めた青いボタンにする。
 */
const menuButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: '100%',
    minWidth: 0,
    height: '52px',
    borderRadius: '8px',
    fontSize: '16px',
};

const menuPage: React.FC = () => {
    const navigate = useNavigate();

    /** 遷移先がある項目だけ画面を開く */
    const openPath = (path?: string) => {
        if (path) {
            navigate(path);
        }
    };

    const renderLinks = (links: MenuLink[]) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
            {links.map((link) => (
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
    );

    const renderButtons = (buttons: MenuButton[]) => (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '16px', width: '100%' }}>
            {buttons.map((button) => (
                <button
                    key={button.label}
                    style={menuButtonStyle}
                    type="button"
                    onClick={() => openPath(button.path)}
                >
                    {button.label}
                </button>
            ))}
        </div>
    );

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>メニュー</label>
            </Box>

            <div style={spSx.sectionTitle}>■物流（受入G）</div>
            {renderLinks(LOGISTICS_LINKS)}
            {renderButtons(LOGISTICS_BUTTONS)}

            <div style={{ ...spSx.sectionTitle, marginTop: '16px' }}>■外部倉庫</div>
            {renderLinks(WAREHOUSE_LINKS)}
            {renderButtons(WAREHOUSE_BUTTONS)}

            <div style={{ ...spSx.sectionTitle, marginTop: '16px' }}>■共通</div>
            {renderButtons(COMMON_BUTTONS)}
        </Box>
    );
};

export default menuPage;
