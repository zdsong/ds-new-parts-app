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
    tableSx,
} from '../../../styles/commonSX';
import {
    digitsOnly,
    loadReceivingRequests,
    ReceivingRequest,
    STATUS_OPTIONS,
    WAREHOUSE_OPTIONS,
} from './receivingRequestData';

/**
 * 受入依頼一覧画面（PCD-03-1）
 *
 * 画面イメージ：WF PCD_受入依頼 の受入依頼一覧。
 * 受入依頼登録へ進み、受入依頼番号から詳細を開く。
 */

interface OptionItem {
    key: string;
    value: string;
}

interface SearchCondition {
    warehouse: string;
    statuses: string[];
}

const INITIAL_CONDITION: SearchCondition = {
    warehouse: '',
    statuses: [],
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const PCD_03_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const dateRef = useRef<any>(null);

    const [formValues, setFormValues] = useState<SearchCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState<{ startDate: string; endDate: string }>({
        startDate: '',
        endDate: '',
    });
    const [rows, setRows] = useState<ReceivingRequest[]>(() => loadReceivingRequests());

    /** 検索条件で一覧を絞り込む */
    const filterRows = (condition: SearchCondition, range: { startDate: string; endDate: string }) => {
        const start = digitsOnly(range.startDate);
        const end = digitsOnly(range.endDate);
        return loadReceivingRequests().filter((row) => {
            if (condition.warehouse && row.warehouse !== condition.warehouse) {
                return false;
            }
            if (condition.statuses.length > 0 && !condition.statuses.includes(row.status)) {
                return false;
            }
            const planned = digitsOnly(row.plannedDate);
            if (start && planned < start) {
                return false;
            }
            if (end && planned > end) {
                return false;
            }
            return true;
        });
    };

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const statuses = Array.isArray(values?.statuses)
            ? values.statuses.map((value: any) => normalizeChoiceValue(value)).filter((value: string) => value !== '')
            : [];
        const next: SearchCondition = {
            warehouse: normalizeChoiceValue(values?.warehouse),
            statuses,
        };
        setFormValues(next);
        setPage(1);
        setRows(filterRows(next, dateRange));
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setPage(1);
        setRows(loadReceivingRequests());
    };

    /** 受入依頼番号から詳細を開く */
    const handleOpenDetail = (row: ReceivingRequest) => {
        navigate('/PCD-03-3', { state: { requestNo: row.requestNo } });
    };

    const columnDefs = useMemo<ColDef<ReceivingRequest>[]>(
        () => [
            {
                headerName: '受入依頼番号',
                field: 'requestNo',
                width: 160,
                cellRenderer: (params: { data?: ReceivingRequest; value?: string }) => (
                    <span style={linkStyle} onClick={() => params.data && handleOpenDetail(params.data)}>
                        {params.value}
                    </span>
                ),
            },
            { headerName: '受入倉庫', field: 'warehouse', width: 140 },
            { headerName: '納品予定日', field: 'plannedDate', width: 130 },
            { headerName: 'ステータス', field: 'status', width: 120 },
            { headerName: '連絡事項', field: 'remark', flex: 1, minWidth: 180 },
            { headerName: '添付ファイル', field: 'deliveryNote', width: 150 },
        ],
        [navigate]
    );

    return (
        <PageContainer title={'受入依頼一覧'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■検索条件</div>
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

            <div style={resultSectionTitleStyle}>■検索結果一覧</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '0 0 8px 0' }}>
                <button style={buttonSx.button} type="button" onClick={() => navigate('/PCD-03-2')}>
                    受入依頼登録
                </button>
            </div>
            <ResultGrid<ReceivingRequest>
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

const linkStyle: React.CSSProperties = {
    ...(tableSx.linkFontColumn as React.CSSProperties),
    color: 'var(--mui-page-header-color)',
};

export default PCD_03_1;
