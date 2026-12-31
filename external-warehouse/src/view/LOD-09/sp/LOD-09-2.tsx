import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';

import FormInput from '../../../compontent/FormInput';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import { STORAGE_TYPE_OPTIONS, type LocationStatusCondition } from '../locationStatusData';

interface LocationSearchPopupProps {
    open: boolean;
    condition: LocationStatusCondition;
    warehouseOptions: OptionItem[];
    onClose: () => void;
    onSearch: (condition: LocationStatusCondition) => void;
}

const EMPTY_CONDITION: LocationStatusCondition = {
    warehouse: '',
    storageTypes: [],
    locCd: '',
    palletNo: '',
    itemCode: '',
    itemName: '',
    inboundFrom: '',
    inboundTo: '',
    // 初物フラグの初期値は「すべて」
    firstArticle: '',
};

const FIRST_ARTICLE_OPTIONS = [
    { key: '', value: 'すべて' },
    { key: '1', value: 'あり' },
    { key: '0', value: 'なし' },
];

/** 選択値を取り出す */
const normalizeChoiceValue = (value: unknown): string => {
    const normalized = value && typeof value === 'object' && 'key' in value ? (value as { key?: unknown }).key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/**
 * 保管状況検索 popup（LOD-09-2）
 *
 * スマホの保管状況確認で、絞り込み条件を指定する。
 * 条件項目は PC の保管状況確認と同じにする。
 */
const LOD_09_2: React.FC<LocationSearchPopupProps> = ({ open, condition, warehouseOptions, onClose, onSearch }) => {
    const [formKey, setFormKey] = useState(0);
    const [dateRange, setDateRange] = useState({ startDate: condition.inboundFrom, endDate: condition.inboundTo });

    useEffect(() => {
        if (!open) {
            return;
        }
        setFormKey((key) => key + 1);
        setDateRange({ startDate: condition.inboundFrom, endDate: condition.inboundTo });
    }, [open, condition]);

    if (!open) {
        return null;
    }

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1800, backgroundColor: '#fff', overflow: 'auto' }}>
            <Box sx={spSx.page}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>保管状況検索</label>
                </Box>
                <Box sx={spSx.card}>
                    <SimpleForm
                        key={formKey}
                        sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                        toolbar={false}
                        defaultValues={condition}
                        onSubmit={(values: Record<string, unknown>) => {
                            const storageTypes = Array.isArray(values?.storageTypes)
                                ? values.storageTypes.map((value) => normalizeChoiceValue(value)).filter(Boolean)
                                : [];
                            onSearch({
                                warehouse: normalizeChoiceValue(values?.warehouse),
                                storageTypes,
                                locCd: String(values?.locCd || '').trim(),
                                palletNo: String(values?.palletNo || '').trim(),
                                itemCode: String(values?.itemCode || '').trim(),
                                itemName: String(values?.itemName || '').trim(),
                                inboundFrom: dateRange.startDate,
                                inboundTo: dateRange.endDate,
                                firstArticle: normalizeChoiceValue(values?.firstArticle),
                            });
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <FormInput type={'filter-select'} source="warehouse" label="倉庫" structure="top-bottom" sx={spFormInputSx} choices={warehouseOptions} />
                            <FormInput
                                type={'multiple-choice'}
                                source="storageTypes"
                                label="保管区分"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={STORAGE_TYPE_OPTIONS}
                            />
                            <FormInput type={'text'} source="locCd" label="ロケ番" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput type={'text'} source="palletNo" label="パレット番号" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput type={'text'} source="itemCode" label="品目CD" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput type={'text'} source="itemName" label="品目名" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput
                                type={'input-daterange'}
                                source="inboundDate"
                                label="入庫日"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                onChange={(value: { startDate?: string; endDate?: string }) =>
                                    setDateRange({ startDate: value?.startDate || '', endDate: value?.endDate || '' })
                                }
                            />
                            <FormInput
                                type={'radio'}
                                source="firstArticle"
                                label="初物フラグ"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={FIRST_ARTICLE_OPTIONS}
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

export default LOD_09_2;
