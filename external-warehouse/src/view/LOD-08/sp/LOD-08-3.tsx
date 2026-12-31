import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';

import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';
import LOD_99_5 from '../../LOD-99/sp/LOD-99-5';
import { loadSavedMovePallets, saveSavedMovePallets, SavedMovePallet } from '../internalMoveData';
import LOD_08_4 from './LOD-08-4';

/**
 * 移動登録画面（LOD-08-3）
 *
 * 画面イメージ：WF LOD_倉庫内移動 の移動登録。
 * 移動種別を選び、移動先ロケまたは統合先パレットを読み取って確定する。
 */

/** 読取ボタン。文言が長いので、外部ロケ入庫と同じ幅にする */
const scanButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: 'auto',
    minWidth: '240px',
    padding: '0 18px',
    borderRadius: '8px',
    alignSelf: 'flex-start',
};

const LOD_08_3: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();
    const savedId = ((location.state || {}) as { savedId?: string }).savedId || '';
    // 確定後に保存リストから外しても、この画面のパレット情報は残す
    const [pallet] = useState<SavedMovePallet | undefined>(() =>
        loadSavedMovePallets().find((row) => row.id === savedId)
    );

    const [typeOpen, setTypeOpen] = useState(true);
    const [moveType, setMoveType] = useState<'location' | 'pallet' | ''>('');
    const [locationScanOpen, setLocationScanOpen] = useState(false);
    const [palletScanOpen, setPalletScanOpen] = useState(false);
    const [destLocation, setDestLocation] = useState('');
    const [destPalletNo, setDestPalletNo] = useState('');

    /** 移動先ロケを確認する */
    const applyLocation = async (value: string) => {
        setLocationScanOpen(false);
        if (!pallet) {
            return;
        }
        const result = await request(
            'get',
            'api/inventory/pallet/location/scan',
            { palletNo: pallet.palletNo, locCd: value.trim() },
            {},
            true,
            false
        );
        if (result?.code === 200) {
            setDestLocation(value.trim());
        }
    };

    /** 統合先パレットを確認する */
    const applyDestPallet = async (value: string) => {
        setPalletScanOpen(false);
        const result = await request('get', 'api/inventory/pallet/scan', { palletNo: value.trim() }, {}, true, false);
        if (result?.code === 200 && result.data) {
            setDestPalletNo(result.data.palletNo || value.trim());
            setDestLocation(result.data.locCd || '');
        }
    };

    /** 倉庫内移動を確定する。成功したら移動先だけ消して、この画面に留まる */
    const handleConfirm = async () => {
        if (!pallet) {
            notify('notify.pallet.number_not_specified_from_list', { type: 'warning' });
            return;
        }
        if (!destLocation) {
            notify('notify.transfer.select_dest_location', { type: 'warning' });
            return;
        }
        const response = await request(
            'post',
            'api/inventory/pallet/move',
            { palletNo: pallet.palletNo, locCd: destLocation },
            {},
            true,
            false
        );
        if (response?.code >= 200 && response?.code < 300) {
            saveSavedMovePallets(loadSavedMovePallets().filter((row) => row.id !== pallet.id));
            setDestLocation('');
            setDestPalletNo('');
            notify('notify.pallet.internal_moved', { type: 'success' });
        }
    };

    if (!pallet) {
        return (
            <Box sx={spSx.page}>
                <div style={spSx.empty}>移動するパレットが指定されていません。</div>
                <button type="button" style={spSx.backButton} onClick={() => navigate('/LOD-08-2')}>
                    戻る
                </button>
            </Box>
        );
    }

    const fields: Array<[string, string]> = [
        ['パレット番号', pallet.palletNo],
        ['品目CD', pallet.itemCode],
        ['品目名', pallet.itemName],
        ['品目区分', pallet.categoryLabel],
        ['数量', `${pallet.quantity.toLocaleString('ja-JP')}個`],
        ['担当者', pallet.operatorName || '-'],
        ['初期フラグ', pallet.firstArticle || '-'],
        ['システム備考', pallet.systemRemark || '-'],
        ['移動先倉庫', pallet.warehouseName || '-'],
        ['備考1', pallet.remark1 || '-'],
        ['備考2', pallet.remark2 || '-'],
    ];

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>倉庫内移動</label>
            </Box>
            <div style={spSx.sectionTitle}>■パレット情報</div>
            <Box sx={spSx.card}>
                {fields.map(([label, value]) => (
                    <div key={label} style={spSx.field}>
                        <span style={spSx.fieldLabel}>{label}</span>
                        <span style={spSx.fieldValue}>{value}</span>
                    </div>
                ))}
            </Box>
            <div style={spSx.sectionTitle}>■移動情報</div>
            <Box sx={spSx.card}>
                <button
                    type="button"
                    style={scanButtonStyle}
                    onClick={() => {
                        if (moveType === 'pallet') {
                            setPalletScanOpen(true);
                            return;
                        }
                        setLocationScanOpen(true);
                    }}
                >
                    移動先を選択して読み取る
                </button>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動先ロケ番号</span>
                    <span style={spSx.fieldValue}>{destLocation || '-'}</span>
                </div>
                {moveType === 'pallet' && (
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>パレット番号</span>
                        <span style={spSx.fieldValue}>{destPalletNo || '-'}</span>
                    </div>
                )}
            </Box>
            <div style={spSx.buttonBar}>
                <button type="button" style={spSx.backButton} onClick={() => navigate('/Top')}>
                    TOPへ戻る
                </button>
                <button type="button" style={spSx.primaryButton} onClick={() => void handleConfirm()}>
                    確定
                </button>
            </div>
            <LOD_08_4
                open={typeOpen}
                onClose={() => {
                    setTypeOpen(false);
                    if (!moveType) {
                        navigate('/LOD-08-2');
                    }
                }}
                onSelect={(next) => {
                    setMoveType(next);
                    setTypeOpen(false);
                }}
            />
            <LOD_99_5 open={locationScanOpen} onClose={() => setLocationScanOpen(false)} onScan={(value) => void applyLocation(value)} />
            <LOD_99_4 open={palletScanOpen} onClose={() => setPalletScanOpen(false)} onScan={(value) => void applyDestPallet(value)} />
        </Box>
    );
};

export default LOD_08_3;
