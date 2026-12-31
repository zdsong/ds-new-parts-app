import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';

import FormInput from '../../../compontent/FormInput';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';

export interface PalletSearchCondition {
    warehouseCode: string;
    receivedFrom: string;
    receivedTo: string;
    itemCategories: string[];
    itemCode: string;
    printStatuses: string[];
    csvStatuses: string[];
}

interface PalletSearchPopupProps {
    open: boolean;
    condition: PalletSearchCondition;
    classificationOptions: OptionItem[];
    warehouseOptions: OptionItem[];
    onClose: () => void;
    onSearch: (condition: PalletSearchCondition) => void;
}

const EMPTY_CONDITION: PalletSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
    printStatuses: [],
    csvStatuses: [],
};

const PRINT_OPTIONS: OptionItem[] = [
    { key: '0', value: '未印刷' },
    { key: '1', value: '印刷済' },
];

const CSV_OPTIONS: OptionItem[] = [
    { key: '0', value: '未出力' },
    { key: '1', value: '出力済' },
];

/** 選択値を取り出す */
const normalizeChoiceValue = (value: unknown): string => {
    const normalized = value && typeof value === 'object' && 'key' in value ? (value as { key?: unknown }).key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 複数選択の値をコードの配列にする */
const normalizeChoiceList = (value: unknown): string[] =>
    Array.isArray(value) ? value.map((item) => normalizeChoiceValue(item)).filter(Boolean) : [];

/**
 * パレット番号検索 popup（LOD-05-2）
 *
 * スマホのパレット番号一覧で、絞り込み条件を指定する。
 * 条件項目は PC のパレット番号表印刷と同じにする。
 */
const LOD_05_2: React.FC<PalletSearchPopupProps> = ({
    open,
    condition,
    classificationOptions,
    warehouseOptions,
    onClose,
    onSearch,
}) => {
    const [formKey, setFormKey] = useState(0);
    const [dateRange, setDateRange] = useState({ startDate: condition.receivedFrom, endDate: condition.receivedTo });

    useEffect(() => {
        if (!open) {
            return;
        }
        setFormKey((key) => key + 1);
        setDateRange({ startDate: condition.receivedFrom, endDate: condition.receivedTo });
    }, [open, condition]);

    if (!open) {
        return null;
    }

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1800, backgroundColor: '#fff', overflow: 'auto' }}>
            <Box sx={spSx.page}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>パレット番号検索</label>
                </Box>
                <Box sx={spSx.card}>
                    <SimpleForm
                        key={formKey}
                        sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                        toolbar={false}
                        defaultValues={condition}
                        onSubmit={(values: Record<string, unknown>) => {
                            onSearch({
                                warehouseCode: normalizeChoiceValue(values?.warehouseCode),
                                receivedFrom: dateRange.startDate,
                                receivedTo: dateRange.endDate,
                                itemCategories: normalizeChoiceList(values?.itemCategories),
                                itemCode: String(values?.itemCode || '').trim(),
                                printStatuses: normalizeChoiceList(values?.printStatuses),
                                csvStatuses: normalizeChoiceList(values?.csvStatuses),
                            });
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <FormInput
                                type={'filter-select'}
                                source="warehouseCode"
                                label="倉庫"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={warehouseOptions}
                            />
                            <FormInput
                                type={'input-daterange'}
                                source="receivedDate"
                                label="受入日"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                onChange={(value: { startDate?: string; endDate?: string }) =>
                                    setDateRange({ startDate: value?.startDate || '', endDate: value?.endDate || '' })
                                }
                            />
                            <FormInput
                                type={'multiple-choice'}
                                source="itemCategories"
                                label="品目CD"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={classificationOptions}
                            />
                            <FormInput type={'text'} source="itemCode" label="品目CD" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput
                                type={'multiple-choice'}
                                source="printStatuses"
                                label="印刷"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={PRINT_OPTIONS}
                            />
                            <FormInput
                                type={'multiple-choice'}
                                source="csvStatuses"
                                label="CSV出力"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={CSV_OPTIONS}
                            />
                            <div style={spSx.buttonBar}>
                                <button
                                    type="button"
                                    style={spSx.secondaryButton}
                                    onClick={() => {
                                        setFormKey((key) => key + 1);
                                        setDateRange({ startDate: '', endDate: '' });
                                        onSearch(EMPTY_CONDITION);
                                    }}
                                >
                                    クリア
                                </button>
                                <button type="submit" style={spSx.primaryButton}>
                                    検索
                                </button>
                            </div>
                        </div>
                    </SimpleForm>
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

export default LOD_05_2;
