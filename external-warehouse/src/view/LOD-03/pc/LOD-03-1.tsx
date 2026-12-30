import React, { useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { ColDef } from 'ag-grid-community';
import { useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid from '../../../compontent/ResultGrid';
import {
    buttonSx,
    formSx,
    outlineButtonStyle,
    resultSectionTitleStyle,
    searchButtonBarStyle,
    sectionTitleStyle,
} from '../../../styles/commonSX';
import { STATUS_OPTIONS, WAREHOUSE_OPTIONS } from '../../PCD-03/pc/receivingRequestData';
import {
    digitsOnly,
    filterReceivingTaskRows,
    loadReceivingTaskRows,
    ReceivingTaskCondition,
    ReceivingTaskRow,
    TASK_TABS,
} from '../taskData';

/**
 * 受入依頼一覧画面（LOD-03-1 / PC）
 *
 * 画面イメージ：WF LOD_タスク管理 の受入依頼一覧。
 * タスク種別はタブで切り替え、一覧は品目単位で出す。
 */

interface OptionItem {
    key: string;
    value: string;
}

const INITIAL_CONDITION: ReceivingTaskCondition = {
    warehouse: '',
    plannedFrom: '',
    plannedTo: '',
    statuses: [],
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const LOD_03_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const dateRef = useRef<any>(null);

    const [formValues, setFormValues] = useState<ReceivingTaskCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
    const [rows, setRows] = useState<ReceivingTaskRow[]>(() => loadReceivingTaskRows());

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const statuses = Array.isArray(values?.statuses)
            ? values.statuses.map((value: any) => normalizeChoiceValue(value)).filter((value: string) => value !== '')
            : [];
        const next: ReceivingTaskCondition = {
            warehouse: normalizeChoiceValue(values?.warehouse),
            plannedFrom: dateRange.startDate,
            plannedTo: dateRange.endDate,
            statuses,
        };
        setFormValues(next);
        setPage(1);
        setRows(filterReceivingTaskRows(loadReceivingTaskRows(), next));
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setPage(1);
        setRows(loadReceivingTaskRows());
    };

    const columnDefs = useMemo<ColDef<ReceivingTaskRow>[]>(
        () => [
            { headerName: '受入依頼番号', field: 'requestNo', width: 160 },
            { headerName: 'ステータス', field: 'status', width: 120 },
            { headerName: '納品予定日', field: 'plannedDate', width: 130 },
            { headerName: '品目CD', field: 'itemCode', width: 160 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            {
                headerName: '入庫数',
                field: 'quantity',
                width: 100,
                cellStyle: { justifyContent: 'flex-end' },
                valueFormatter: (params: { value?: number }) =>
                    params.value == null ? '' : Number(params.value).toLocaleString('ja-JP'),
            },
            { headerName: '受入倉庫', field: 'warehouse', width: 140 },
            { headerName: '備考', field: 'remark', width: 180 },
            { headerName: '添付ファイル', field: 'attachment', width: 150 },
        ],
        []
    );

    return (
        <PageContainer title={'受入依頼一覧'} titleUnderline bottomSpace>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                {TASK_TABS.map((tab) => (
                    <button
                        key={tab.path}
                        type="button"
                        style={tab.path === '/LOD-03-1' ? buttonSx.button : outlineButtonStyle}
                        onClick={() => navigate(tab.path)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            <div style={sectionTitleStyle}>検索条件</div>
            <SimpleForm
                key={formVersion}
                sx={formSx.formContainer}
                onSubmit={handleSearch}
                toolbar={false}
                defaultValues={formValues}
            >
                <div style={formSx.form2}>
                    <FormInput
                        type={'filter-select'}
                        source="warehouse"
                        label="受入倉庫"
                        choices={WAREHOUSE_OPTIONS as OptionItem[]}
                    />
                    <FormInput
                        ref={dateRef}
                        type={'input-daterange'}
                        source="plannedDate"
                        label="納品予定日"
                        onChange={(value: any) =>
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
                        choices={STATUS_OPTIONS as OptionItem[]}
                    />
                </div>
                <div style={searchButtonBarStyle}>
                    <button style={outlineButtonStyle} type="button" onClick={handleClear}>
                        クリア
                    </button>
                    <button style={buttonSx.button} type="submit">
                        検索
                    </button>
                </div>
            </SimpleForm>

            <div style={resultSectionTitleStyle}>検索結果一覧</div>
            <ResultGrid<ReceivingTaskRow>
                columnDefs={columnDefs}
                rowData={rows}
                showResultSummary
                showPageSize
                showTopPagination
                showBottomPagination
                page={page}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={(value) => {
                    setPageSize(value);
                    setPage(1);
                }}
                noRowsShow="該当する受入依頼がありません。"
                bottomLeft={
                    <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                        戻る
                    </button>
                }
            />
        </PageContainer>
    );
};

export default LOD_03_1;
