import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import { useNavigate } from 'react-router-dom';

import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';
import { loadSavedMovePallets, nowText, saveSavedMovePallets, SavedMovePallet } from '../internalMoveData';

/**
 * 移動パレット情報読取画面（LOD-08-1）
 *
 * 画面イメージ：WF LOD_倉庫内移動 の移動パレット情報読取。
 * パレット番号を読み取り、一時保存または保存リストへ進む。
 */

/** 読取ボタン。文言が長いので、外部ロケ入庫と同じ幅にする */
const scanButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: 'auto',
    minWidth: '210px',
    padding: '0 18px',
    borderRadius: '8px',
    alignSelf: 'flex-start',
};

const EMPTY_FORM: SavedMovePallet = {
    id: '',
    palletNo: '',
    itemCode: '',
    itemName: '',
    categoryLabel: '',
    quantity: 0,
    operatorName: '',
    firstArticle: '',
    systemRemark: '',
    warehouseName: '',
    remark1: '',
    remark2: '',
    savedAt: '',
};

const LOD_08_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const classificationRef = useRef<OptionItem[]>([]);
    const warehouseRef = useRef<OptionItem[]>([]);
    const [scanOpen, setScanOpen] = useState(false);
    const [form, setForm] = useState<SavedMovePallet>(EMPTY_FORM);

    useEffect(() => {
        const load = async () => {
            const [classification, warehouses] = await Promise.all([
                request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                request('get', 'api/common/wh/options', {}, {}, false, false),
            ]);
            classificationRef.current = classification?.data || [];
            warehouseRef.current = warehouses?.data || [];
        };
        void load();
    }, [request]);

    /** 読み取ったパレットの在庫を画面へ出す */
    const applyScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        setScanOpen(false);
        if (!trimmed) {
            notify('notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        const result = await request('get', 'api/inventory/pallet/scan', { palletNo: trimmed }, {}, true, false);
        const stock = result?.data;
        if (!result || result.code !== 200 || !stock) {
            setForm(EMPTY_FORM);
            return;
        }
        const categoryLabel =
            classificationRef.current.find((option) => option.key === stock.classification)?.value
            || stock.classification
            || '';
        const warehouseName =
            warehouseRef.current.find((option) => option.key === stock.whCd)?.value
            || stock.whCd
            || '';
        setForm({
            id: stock.palletNo || trimmed,
            palletNo: stock.palletNo || trimmed,
            itemCode: stock.itemCode || '',
            itemName: stock.itemName || '',
            categoryLabel,
            quantity: Number(stock.qty ?? 0),
            operatorName: stock.createBy || '',
            firstArticle: stock.firstOfSeasonFlg === '1' ? 'あり' : 'なし',
            systemRemark: stock.remarks || '',
            warehouseName,
            remark1: stock.memo1 || '',
            remark2: stock.memo2 || '',
            savedAt: '',
        });
    }, [notify, request]);

    /** 読み取ったパレットを一時保存する */
    const handleSave = () => {
        if (!form.palletNo) {
            notify('notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        const rows = loadSavedMovePallets().filter((row) => row.palletNo !== form.palletNo);
        rows.unshift({ ...form, id: form.palletNo, savedAt: nowText() });
        saveSavedMovePallets(rows);
        navigate('/LOD-08-2');
    };

    const fields: Array<[string, string]> = [
        ['パレット番号', form.palletNo || '-'],
        ['品目CD', form.itemCode || '-'],
        ['品目名', form.itemName || '-'],
        ['品目区分', form.categoryLabel || '-'],
        ['数量', form.quantity ? `${form.quantity.toLocaleString('ja-JP')}個` : '-'],
        ['担当者', form.operatorName || '-'],
        ['初期フラグ', form.firstArticle || '-'],
        ['システム備考', form.systemRemark || '-'],
        ['移動先倉庫', form.warehouseName || '-'],
        ['備考1', form.remark1 || '-'],
        ['備考2', form.remark2 || '-'],
    ];

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>移動パレット情報読取</label>
            </Box>
            <div style={spSx.sectionTitle}>■パレット情報</div>
            <Box sx={spSx.card}>
                <button type="button" style={scanButtonStyle} onClick={() => setScanOpen(true)}>
                    パレット番号を読み取る
                </button>
                {fields.map(([label, value]) => (
                    <div key={label} style={spSx.field}>
                        <span style={spSx.fieldLabel}>{label}</span>
                        <span style={spSx.fieldValue}>{value}</span>
                    </div>
                ))}
            </Box>
            <div style={spSx.buttonBar}>
                <button type="button" style={spSx.secondaryButton} onClick={() => navigate('/LOD-08-2')}>
                    保存リスト
                </button>
                <button type="button" style={spSx.primaryButton} onClick={handleSave}>
                    一時保存
                </button>
            </div>
            <LOD_99_4 open={scanOpen} onClose={() => setScanOpen(false)} onScan={(value) => void applyScan(value)} />
        </Box>
    );
};

export default LOD_08_1;
