import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';

import FormInput from '../../../compontent/FormInput';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import type { ReceivingSearchCondition } from '../receivingHistoryData';

interface ReceivingSearchPopupProps {
    open: boolean;
    condition: ReceivingSearchCondition;
    warehouseOptions: OptionItem[];
    classificationOptions: OptionItem[];
    onClose: () => void;
    onSearch: (condition: ReceivingSearchCondition) => void;
}

const EMPTY_CONDITION: ReceivingSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: unknown): string => {
    const normalized = value && typeof value === 'object' && 'key' in value ? (value as { key?: unknown }).key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/**
 * 受入履歴検索 popup（LOD-04-2）
 *
 * スマホの受入履歴一覧で、絞り込み条件を指定する。
 */
const LOD_04_2: React.FC<ReceivingSearchPopupProps> = ({
    open,
    condition,
    warehouseOptions,
    classificationOptions,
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
                    <label style={spSx.title}>受入履歴検索</label>
                </Box>
                <Box sx={spSx.card}>
                    <SimpleForm
                        key={formKey}
                        sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                        toolbar={false}
                        defaultValues={condition}
                        onSubmit={(values: Record<string, unknown>) => {
                            const itemCategories = Array.isArray(values?.itemCategories)
                                ? values.itemCategories.map((value) => normalizeChoiceValue(value)).filter(Boolean)
                                : [];
                            onSearch({
                                warehouseCode: normalizeChoiceValue(values?.warehouseCode),
                                receivedFrom: dateRange.startDate,
                                receivedTo: dateRange.endDate,
                                itemCategories,
                                itemCode: String(values?.itemCode || '').trim(),
                            });
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <FormInput
                                type={'filter-select'}
                                source="warehouseCode"
                                label="保管先倉庫"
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
                                    setDateRange({
                                        startDate: value?.startDate || '',
                                        endDate: value?.endDate || '',
                                    })
                                }
                            />
                            <FormInput
                                type={'multiple-choice'}
                                source="itemCategories"
                                label="品目区分"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={classificationOptions}
                            />
                            <FormInput
                                type={'text'}
                                source="itemCode"
                                label="品目CD"
                                structure="top-bottom"
                                sx={spFormInputSx}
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

export default LOD_04_2;
