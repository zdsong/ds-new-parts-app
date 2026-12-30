import React from 'react';
import { Box } from '@mui/material';

import { spSx } from '../../../styles/spSx';
import type { LocationStatusRow } from '../locationStatusData';

interface LocationDetailPopupProps {
    open: boolean;
    locCd: string;
    rows: LocationStatusRow[];
    onClose: () => void;
}

/**
 * 保管状況詳細 popup（LOD-09-3）
 *
 * ロケーションに保管されている製品／部品の詳細を表示する。
 */
const LOD_09_3: React.FC<LocationDetailPopupProps> = ({ open, locCd, rows, onClose }) => {
    if (!open) {
        return null;
    }

    const items = rows.filter((row) => row.locCd === locCd && !row.empty);

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1800, backgroundColor: '#fff', overflow: 'auto' }}>
            <Box sx={spSx.page}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>{locCd || '保管状況詳細'}</label>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {items.length === 0 ? (
                        <div style={spSx.empty}>保管されている品目はありません。</div>
                    ) : (
                        items.map((row) => (
                            <div key={row.id} style={spSx.itemCard}>
                                <div style={spSx.field}>
                                    <span style={spSx.fieldLabel}>品目CD</span>
                                    <span style={spSx.fieldValue}>{row.itemCode}</span>
                                </div>
                                <div style={spSx.field}>
                                    <span style={spSx.fieldLabel}>品目名</span>
                                    <span style={spSx.fieldValue}>{row.itemName}</span>
                                </div>
                                <div style={spSx.field}>
                                    <span style={spSx.fieldLabel}>パレット番号</span>
                                    <span style={spSx.fieldValue}>{row.palletNo || '－'}</span>
                                </div>
                                <div style={spSx.field}>
                                    <span style={spSx.fieldLabel}>在庫数</span>
                                    <span style={spSx.fieldValue}>{row.quantity.toLocaleString('ja-JP')}</span>
                                </div>
                                <div style={spSx.field}>
                                    <span style={spSx.fieldLabel}>入庫日</span>
                                    <span style={spSx.fieldValue}>{row.inboundDate || '－'}</span>
                                </div>
                            </div>
                        ))
                    )}
                </Box>
                <div style={spSx.buttonBar}>
                    <button type="button" style={spSx.secondaryButton} onClick={onClose}>
                        閉じる
                    </button>
                </div>
            </Box>
        </Box>
    );
};

export default LOD_09_3;
