import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import { spSx } from '../../../styles/spSx';
import { loadSavedMovePallets, saveSavedMovePallets, SavedMovePallet } from '../internalMoveData';

/**
 * 保存リスト一覧画面（LOD-08-2）
 *
 * 画面イメージ：WF LOD_倉庫内移動 の保存リスト一覧。
 * 一時保存したパレットをカードで出し、削除または移動登録する。
 */

/** 画面イメージの保存リスト。一時保存が無いときに同じ並びで出す */
const SAMPLE_ROWS: SavedMovePallet[] = [
    {
        id: 'B261010-001',
        palletNo: 'B261010-001',
        itemCode: 'MB8055-101-00',
        itemName: '名札パネル',
        categoryLabel: '',
        quantity: 1000,
        operatorName: '',
        firstArticle: '',
        systemRemark: '',
        warehouseName: '',
        remark1: '',
        remark2: '',
        savedAt: '2026/12/14 10:30',
    },
    {
        id: 'B261010-002',
        palletNo: 'B261010-002',
        itemCode: 'MB8055-102-00',
        itemName: '表札プレート',
        categoryLabel: '',
        quantity: 500,
        operatorName: '',
        firstArticle: '',
        systemRemark: '',
        warehouseName: '',
        remark1: '',
        remark2: '',
        savedAt: '2026/12/14 09:15',
    },
];

const cardStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '12px',
    border: '1px solid #d0d0d0',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    width: '100%',
    boxSizing: 'border-box',
};

/** 一時保存の印。画面イメージどおり橙色の枠にする */
const badgeStyle: React.CSSProperties = {
    color: '#e67e22',
    backgroundColor: '#fff7ee',
    border: '1px solid #f0b27a',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 700,
    lineHeight: 1.4,
    padding: '1px 6px',
    whiteSpace: 'nowrap',
};

const palletNoStyle: React.CSSProperties = {
    color: '#212121',
    fontSize: '15px',
    fontWeight: 700,
    minWidth: 0,
};

const itemLineStyle: React.CSSProperties = {
    color: '#757575',
    fontSize: '13px',
    lineHeight: 1.5,
};

const savedAtStyle: React.CSSProperties = {
    color: '#9e9e9e',
    fontSize: '12px',
    lineHeight: 1.4,
};

const deleteLinkStyle: React.CSSProperties = {
    ...spSx.link,
    border: 'none',
    background: 'none',
    padding: 0,
    fontFamily: 'inherit',
};

const moveButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: 'auto',
    minWidth: '96px',
    height: '36px',
    padding: '0 14px',
    borderRadius: '6px',
    fontSize: '14px',
};

/** 保存リストを読む。空のときは画面イメージの 2 件を出す */
const loadRows = (): SavedMovePallet[] => {
    const saved = loadSavedMovePallets();
    return saved.length > 0 ? saved : SAMPLE_ROWS;
};

const LOD_08_2: React.FC = () => {
    const navigate = useNavigate();
    const [rows, setRows] = useState<SavedMovePallet[]>(() => loadRows());

    /** 保存リストから 1 件外す */
    const handleDelete = (id: string) => {
        const next = rows.filter((row) => row.id !== id);
        saveSavedMovePallets(next);
        setRows(next);
    };

    /** 移動登録へ進む前に、いま出している保存リストを残す */
    const handleMove = (id: string) => {
        saveSavedMovePallets(rows);
        navigate('/LOD-08-3', { state: { savedId: id } });
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>保存リスト一覧</label>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {rows.length === 0 ? (
                    <div style={spSx.empty}>一時保存中のパレットはありません。</div>
                ) : (
                    rows.map((row) => (
                        <div key={row.id} style={cardStyle}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={badgeStyle}>一時保存</span>
                                <span style={palletNoStyle}>{row.palletNo}</span>
                                <button
                                    type="button"
                                    style={{ ...deleteLinkStyle, marginLeft: 'auto' }}
                                    onClick={() => handleDelete(row.id)}
                                >
                                    削除
                                </button>
                            </div>
                            <div style={itemLineStyle}>
                                {`${row.itemCode}／${row.itemName}　${row.quantity.toLocaleString('ja-JP')}個`}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px' }}>
                                <span style={savedAtStyle}>{`保存：${row.savedAt}`}</span>
                                <button
                                    type="button"
                                    style={moveButtonStyle}
                                    onClick={() => handleMove(row.id)}
                                >
                                    移動登録
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </Box>
            <div style={spSx.buttonBar}>
                <button type="button" style={spSx.backButton} onClick={() => navigate('/Top')}>
                    TOPへ戻る
                </button>
                {/* 保存リストを閉じて、移動パレット情報読取へ戻る */}
                <button type="button" style={spSx.secondaryButton} onClick={() => navigate('/LOD-08-1')}>
                    閉じる
                </button>
            </div>
        </Box>
    );
};

export default LOD_08_2;
