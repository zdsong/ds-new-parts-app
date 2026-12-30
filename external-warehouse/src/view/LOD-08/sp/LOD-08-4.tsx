import React from 'react';
import { Box } from '@mui/material';

import { spSx } from '../../../styles/spSx';

interface MoveTypePopupProps {
    open: boolean;
    onClose: () => void;
    onSelect: (moveType: 'location' | 'pallet') => void;
}

/**
 * 倉庫内移動種別選択 popup（LOD-08-4）
 *
 * 移動登録で、ロケ移動かパレット番号統合かを選ぶ。
 */
const LOD_08_4: React.FC<MoveTypePopupProps> = ({ open, onClose, onSelect }) => {
    if (!open) {
        return null;
    }

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1800, backgroundColor: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Box sx={{ width: 'min(360px, 92%)', backgroundColor: '#fff', borderRadius: '8px', padding: '16px' }}>
                <div style={spSx.sectionTitle}>移動種別選択</div>
                <div style={{ margin: '8px 0 16px', fontSize: '14px' }}>移動種別を選択してください</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <button type="button" style={{ ...spSx.choiceButton, width: '100%' }} onClick={() => onSelect('location')}>
                        ロケ移動
                    </button>
                    <button type="button" style={{ ...spSx.choiceButton, width: '100%' }} onClick={() => onSelect('pallet')}>
                        パレット番号統合
                    </button>
                    <button type="button" style={spSx.secondaryButton} onClick={onClose}>
                        閉じる
                    </button>
                </div>
            </Box>
        </Box>
    );
};

export default LOD_08_4;
