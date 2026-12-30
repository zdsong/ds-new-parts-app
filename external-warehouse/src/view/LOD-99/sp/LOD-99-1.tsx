import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';

import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import type { ItemMaster } from '../../../utils/palletData';
import LOD_99_4 from './LOD-99-4';

export interface ScannedItem extends ItemMaster {
    prhnmx?: string;
}

export interface ItemScanPopupProps {
    open: boolean;
    title?: string;
    guide?: string;
    onClose: () => void;
    onAdd: (item: ScannedItem) => void;
}

/**
 * 部品(品目コード)スキャン popup（LOD-99-1）
 *
 * 品目コードを読み取り、部品情報を表示元画面へ返す。
 * 製品(JANコード)スキャンも、同じ読み取り結果の出し方を使う。
 */
const LOD_99_1: React.FC<ItemScanPopupProps> = ({
    open,
    title = '部品(品目コード)スキャン',
    guide = '部品(品目コード)をスキャンしてください。',
    onClose,
    onAdd,
}) => {
    const notify = useNotify();
    const { request } = useApiRequest();
    const [cameraOpen, setCameraOpen] = useState(false);
    const [result, setResult] = useState<ScannedItem | null>(null);

    /** 読み取ったコードで品目を探す */
    const lookupItem = async (code: string) => {
        setCameraOpen(false);
        const trimmed = code.trim();
        if (!trimmed) {
            return;
        }
        try {
            const response = await request(
                'get',
                'api/item/list',
                { itemCode: trimmed },
                { current: 1, pageSize: 20 },
                true,
                false
            );
            const rows: ScannedItem[] = response?.rows || [];
            const matched = rows.find((row) => row.itemCode === trimmed) || rows[0];
            if (!matched) {
                setResult(null);
                notify('notify.receiving.item_not_found', { type: 'warning' });
                return;
            }
            setResult(matched);
        } catch (error) {
            console.error(error);
            setResult(null);
        }
    };

    if (!open) {
        return null;
    }

    return (
        <Box
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: 1900,
                backgroundColor: 'rgba(0,0,0,0.35)',
                display: 'flex',
                alignItems: 'flex-end',
            }}
        >
            <Box sx={{ ...spSx.page, width: '100%', maxHeight: '92%', overflow: 'auto', backgroundColor: '#fff' }}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>{title}</label>
                </Box>
                <div style={{ padding: '12px' }}>
                    <div style={{ marginBottom: '12px', fontSize: '14px' }}>{guide}</div>
                    <div style={spSx.buttonBar}>
                        <button
                            type="button"
                            style={spSx.primaryButton}
                            onClick={() => {
                                setResult(null);
                                setCameraOpen(true);
                            }}
                        >
                            読取
                        </button>
                    </div>
                    <div style={{ ...spSx.sectionTitle, marginTop: '12px' }}>■読み取り結果</div>
                    {result ? (
                        <div style={spSx.itemCard}>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目CD</span>
                                <span style={spSx.fieldValue}>{result.itemCode}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目名</span>
                                <span style={spSx.fieldValue}>{result.itemName}</span>
                            </div>
                        </div>
                    ) : (
                        <div style={spSx.empty}>読み取り結果はありません。</div>
                    )}
                    <div style={{ ...spSx.buttonBar, marginTop: '16px' }}>
                        <button type="button" style={spSx.secondaryButton} onClick={onClose}>
                            閉じる
                        </button>
                        <button
                            type="button"
                            style={result ? spSx.primaryButton : { ...spSx.primaryButton, ...spSx.buttonDisabled }}
                            disabled={!result}
                            onClick={() => result && onAdd(result)}
                        >
                            追加
                        </button>
                    </div>
                </div>
            </Box>
            <LOD_99_4
                open={cameraOpen}
                title={title}
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void lookupItem(value); }}
            />
        </Box>
    );
};

export default LOD_99_1;
