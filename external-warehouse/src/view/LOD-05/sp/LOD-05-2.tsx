import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';

import FormInput from '../../../compontent/FormInput';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';

export interface PalletSearchCondition {
    palletNo: string;
    category: string;
    inboundDate: string;
    storageLocation: string;
    locationNo: string;
    palletStatuses: string[];
}

interface PalletSearchPopupProps {
    open: boolean;
    condition: PalletSearchCondition;
    classificationOptions: OptionItem[];
    palletStatusOptions: OptionItem[];
    warehouseOptions: OptionItem[];
    locationOptions: OptionItem[];
    onWarehouseChange: (whCd: string) => void;
    onClose: () => void;
    onSearch: (condition: PalletSearchCondition) => void;
}

const EMPTY_CONDITION: PalletSearchCondition = {
    palletNo: '',
    category: '',
    inboundDate: '',
    storageLocation: '',
    locationNo: '',
    palletStatuses: [],
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: unknown): string => {
    const normalized = value && typeof value === 'object' && 'key' in value ? (value as { key?: unknown }).key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/**
 * パレット番号検索 popup（LOD-05-2）
 *
 * スマホのパレット番号一覧で、絞り込み条件を指定する。
 */
const LOD_05_2: React.FC<PalletSearchPopupProps> = ({
    open,
    condition,
    classificationOptions,
    palletStatusOptions,
    warehouseOptions,
    locationOptions,
    onWarehouseChange,
    onClose,
    onSearch,
}) => {
    const [formKey, setFormKey] = useState(0);

    useEffect(() => {
        if (!open) {
            return;
        }
        setFormKey((key) => key + 1);
        onWarehouseChange(condition.storageLocation);
    }, [open, condition, onWarehouseChange]);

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
                            const palletStatuses = Array.isArray(values?.palletStatuses)
                                ? values.palletStatuses.map((value) => normalizeChoiceValue(value)).filter(Boolean)
                                : [];
                            onSearch({
                                palletNo: String(values?.palletNo || '').trim(),
                                category: normalizeChoiceValue(values?.category),
                                inboundDate: String(values?.inboundDate || ''),
                                storageLocation: normalizeChoiceValue(values?.storageLocation),
                                locationNo: normalizeChoiceValue(values?.locationNo),
                                palletStatuses,
                            });
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <FormInput type={'text'} source="palletNo" label="パレット番号" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput type={'filter-select'} source="category" label="区分" structure="top-bottom" sx={spFormInputSx} choices={classificationOptions} />
                            <FormInput type={'input-date'} source="inboundDate" label="入庫日" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput
                                type={'filter-select'}
                                source="storageLocation"
                                label="保管場所"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={warehouseOptions}
                                onChange={(value) => onWarehouseChange(normalizeChoiceValue(value))}
                            />
                            <FormInput type={'filter-select'} source="locationNo" label="ロケ番" structure="top-bottom" sx={spFormInputSx} choices={locationOptions} />
                            <FormInput type={'multiple-choice'} source="palletStatuses" label="パレット状態" structure="top-bottom" sx={spFormInputSx} choices={palletStatusOptions} />
                            <div style={spSx.buttonBar}>
                                <button
                                    type="button"
                                    style={spSx.secondaryButton}
                                    onClick={() => {
                                        setFormKey((key) => key + 1);
                                        onWarehouseChange('');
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
