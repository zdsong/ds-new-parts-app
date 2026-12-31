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

const cardStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '12px',
    border: '1px solid #e4e4e4',
    borderRadius: '10px',
    backgroundColor: '#ffffff',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.06)',
    width: '100%',
    boxSizing: 'border-box',
};

const metaLabelStyle: React.CSSProperties = {
    color: '#9e9e9e',
    fontSize: '12px',
};

const metaValueStyle: React.CSSProperties = {
    color: '#212121',
    fontSize: '13px',
    minHeight: '18px',
};

/** 初物のときだけ、品目名の横に印を出す */
const isFirstArticle = (value: string): boolean => value === '○' || value === 'あり';

/**
 * 保管状況詳細 popup（LOD-09-3）
 *
 * ロケーションに保管されている品目を、画面イメージのカードで出す。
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
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {items.length === 0 ? (
                        <div style={spSx.empty}>保管されている品目はありません。</div>
                    ) : (
                        items.map((row) => (
                            <div key={row.id} style={cardStyle}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
                                        <span style={{ color: '#212121', fontSize: '16px', fontWeight: 700 }}>{row.itemName}</span>
                                        {isFirstArticle(row.firstArticle) && (
                                            <span
                                                style={{
                                                    color: '#e67e22',
                                                    fontSize: '12px',
                                                    fontWeight: 700,
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                初物
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                        <div style={metaLabelStyle}>在庫数</div>
                                        <div style={{ color: '#212121', fontSize: '16px', fontWeight: 700 }}>
                                            {row.quantity.toLocaleString('ja-JP')}
                                        </div>
                                    </div>
                                </div>
                                <div style={{ color: '#9e9e9e', fontSize: '12px' }}>{row.itemCode}</div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '8px' }}>
                                    <div>
                                        <div style={metaLabelStyle}>パレット番号</div>
                                        <div style={{ ...metaValueStyle, color: 'var(--mui-page-header-color)' }}>{row.palletNo}</div>
                                    </div>
                                    <div>
                                        <div style={metaLabelStyle}>入庫日</div>
                                        <div style={metaValueStyle}>{row.inboundDate}</div>
                                    </div>
                                    <div>
                                        <div style={metaLabelStyle}>ロット番号</div>
                                        <div style={metaValueStyle}>{row.lotNo}</div>
                                    </div>
                                </div>
                                <div style={{ color: '#616161', fontSize: '13px' }}>{`システム備考：${row.systemRemark}`}</div>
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
