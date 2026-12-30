import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';

import FormInput from '../../../compontent/FormInput';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import { TASK_STATUS_OPTIONS, type MoveTaskCondition } from '../taskData';

interface MoveTaskSearchPopupProps {
    open: boolean;
    condition: MoveTaskCondition;
    warehouseOptions: OptionItem[];
    onClose: () => void;
    onSearch: (condition: MoveTaskCondition) => void;
}

const EMPTY_CONDITION: MoveTaskCondition = {
    sourceWhCd: '',
    destWhCd: '',
    plannedFrom: '',
    plannedTo: '',
    statuses: [],
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: unknown): string => {
    const normalized = value && typeof value === 'object' && 'key' in value ? (value as { key?: unknown }).key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/**
 * 移動依頼(出庫)検索 popup（LOD-03-6）
 *
 * スマホの移動依頼(出庫)一覧で、絞り込み条件を指定する。
 */
const LOD_03_6: React.FC<MoveTaskSearchPopupProps> = ({
    open,
    condition,
    warehouseOptions,
    onClose,
    onSearch,
}) => {
    const [formKey, setFormKey] = useState(0);
    const [dateRange, setDateRange] = useState({ startDate: condition.plannedFrom, endDate: condition.plannedTo });

    useEffect(() => {
        if (!open) {
            return;
        }
        setFormKey((key) => key + 1);
        setDateRange({ startDate: condition.plannedFrom, endDate: condition.plannedTo });
    }, [open, condition]);

    if (!open) {
        return null;
    }

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1800, backgroundColor: '#fff', overflow: 'auto' }}>
            <Box sx={spSx.page}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>移動依頼(出庫)検索</label>
                </Box>
                <Box sx={spSx.card}>
                    <SimpleForm
                        key={formKey}
                        sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                        toolbar={false}
                        defaultValues={{
                            sourceWhCd: condition.sourceWhCd,
                            destWhCd: condition.destWhCd,
                            plannedDate: { startDate: condition.plannedFrom, endDate: condition.plannedTo },
                            statuses: condition.statuses,
                        }}
                        onSubmit={(values: Record<string, unknown>) => {
                            const statuses = Array.isArray(values?.statuses)
                                ? values.statuses.map((value) => normalizeChoiceValue(value)).filter(Boolean)
                                : [];
                            onSearch({
                                sourceWhCd: normalizeChoiceValue(values?.sourceWhCd),
                                destWhCd: normalizeChoiceValue(values?.destWhCd),
                                plannedFrom: dateRange.startDate,
                                plannedTo: dateRange.endDate,
                                statuses,
                            });
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <FormInput
                                type={'filter-select'}
                                source="sourceWhCd"
                                label="移動元"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={warehouseOptions}
                            />
                            <FormInput
                                type={'filter-select'}
                                source="destWhCd"
                                label="移動先"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={warehouseOptions}
                            />
                            <FormInput
                                type={'input-daterange'}
                                source="plannedDate"
                                label="納品予定日"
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
                                source="statuses"
                                label="ステータス"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={TASK_STATUS_OPTIONS}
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

export default LOD_03_6;
