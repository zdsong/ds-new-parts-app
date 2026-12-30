import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';

import FormInput from '../../../compontent/FormInput';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import { STATUS_OPTIONS, WAREHOUSE_OPTIONS } from '../../PCD-03/pc/receivingRequestData';
import type { ReceivingTaskCondition } from '../taskData';

interface ReceivingTaskSearchPopupProps {
    open: boolean;
    condition: ReceivingTaskCondition;
    onClose: () => void;
    onSearch: (condition: ReceivingTaskCondition) => void;
}

const EMPTY_CONDITION: ReceivingTaskCondition = {
    warehouse: '',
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
 * 受入依頼検索 popup（LOD-03-2）
 *
 * スマホの受入依頼一覧で、絞り込み条件を指定する。
 */
const LOD_03_2: React.FC<ReceivingTaskSearchPopupProps> = ({ open, condition, onClose, onSearch }) => {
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
                    <label style={spSx.title}>受入依頼検索</label>
                </Box>
                <Box sx={spSx.card}>
                    <SimpleForm
                        key={formKey}
                        sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                        toolbar={false}
                        defaultValues={{
                            warehouse: condition.warehouse,
                            plannedDate: { startDate: condition.plannedFrom, endDate: condition.plannedTo },
                            statuses: condition.statuses,
                        }}
                        onSubmit={(values: Record<string, unknown>) => {
                            const statuses = Array.isArray(values?.statuses)
                                ? values.statuses.map((value) => normalizeChoiceValue(value)).filter(Boolean)
                                : [];
                            onSearch({
                                warehouse: normalizeChoiceValue(values?.warehouse),
                                plannedFrom: dateRange.startDate,
                                plannedTo: dateRange.endDate,
                                statuses,
                            });
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <FormInput
                                type={'filter-select'}
                                source="warehouse"
                                label="受入倉庫"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={WAREHOUSE_OPTIONS}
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
                                choices={STATUS_OPTIONS}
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

export default LOD_03_2;
