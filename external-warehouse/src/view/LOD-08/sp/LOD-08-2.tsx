import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import { spSx } from '../../../styles/spSx';
import { loadSavedMovePallets, saveSavedMovePallets, SavedMovePallet } from '../internalMoveData';

/**
 * 保存リスト一覧画面（LOD-08-2）
 *
 * 画面イメージ：WF LOD_倉庫内移動 の保存リスト一覧。
 * 一時保存したパレットを確認し、移動登録または削除する。
 */
const LOD_08_2: React.FC = () => {
    const navigate = useNavigate();
    const [rows, setRows] = useState<SavedMovePallet[]>(() => loadSavedMovePallets());

    /** 保存リストから 1 件外す */
    const handleDelete = (id: string) => {
        const next = rows.filter((row) => row.id !== id);
        saveSavedMovePallets(next);
        setRows(next);
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>保存リスト一覧</label>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {rows.length === 0 ? (
                    <div style={spSx.empty}>一時保存中のパレットはありません。</div>
                ) : (
                    rows.map((row) => (
                        <div key={row.id} style={spSx.itemCard}>
                            <div style={spSx.itemHeader}>
                                <span style={spSx.itemTitle}>一時保存</span>
                                <span style={spSx.itemTitle}>{row.palletNo}</span>
                            </div>
                            <div style={spSx.fieldValue}>{`${row.itemCode}／${row.itemName}　${row.quantity.toLocaleString('ja-JP')}個`}</div>
                            <div style={spSx.fieldValue}>{`保存：${row.savedAt}`}</div>
                            <div style={spSx.buttonBar}>
                                <button type="button" style={spSx.secondaryButton} onClick={() => handleDelete(row.id)}>
                                    削除
                                </button>
                                <button
                                    type="button"
                                    style={spSx.primaryButton}
                                    onClick={() => navigate('/LOD-08-3', { state: { savedId: row.id } })}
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
            </div>
        </Box>
    );
};

export default LOD_08_2;
