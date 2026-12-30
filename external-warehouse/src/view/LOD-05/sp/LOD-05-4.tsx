import React from 'react';
import { Box } from '@mui/material';

import { spSx } from '../../../styles/spSx';

interface TargetSelectPopupProps {
    open: boolean;
    onClose: () => void;
    /** product: 製品(JAN) / part: 部品(品目コード) */
    onSelect: (target: 'product' | 'part') => void;
}

/**
 * 対象選択 popup（LOD-05-4）
 *
 * パレット番号発番の読取で、製品か部品かを選ぶ。
 */
const LOD_05_4: React.FC<TargetSelectPopupProps> = ({ open, onClose, onSelect }) => {
    if (!open) {
        return null;
    }

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1800, backgroundColor: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Box sx={{ width: 'min(360px, 92%)', backgroundColor: '#fff', borderRadius: '8px', padding: '16px' }}>
                <div style={spSx.sectionTitle}>読取先選択</div>
                <div style={{ margin: '8px 0 16px', fontSize: '14px' }}>読み取るものを選択してください</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <button type="button" style={{ ...spSx.choiceButton, width: '100%' }} onClick={() => onSelect('product')}>
                        製品（JANコード）
                    </button>
                    <button type="button" style={{ ...spSx.choiceButton, width: '100%' }} onClick={() => onSelect('part')}>
                        部品（品目コード）
                    </button>
                    <button type="button" style={spSx.secondaryButton} onClick={onClose}>
                        閉じる
                    </button>
                </div>
            </Box>
        </Box>
    );
};

export default LOD_05_4;
