import React, { useEffect, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { ColDef } from 'ag-grid-community';
import { useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid, { ResultGridRef } from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import {
    buttonSx,
    formSx,
    outlineButtonStyle,
    resultSectionTitleStyle,
    searchButtonBarStyle,
    sectionTitleStyle,
    tableSx,
} from '../../../styles/commonSX';
import type { OptionItem } from '../../../utils/palletData';
import {
    digitsOnly,
    filterReceivingHistories,
    loadReceivingHistories,
    ReceivingHistory,
    ReceivingSearchCondition,
} from '../../LOD-04/receivingHistoryData';

/**
 * パレット番号発番画面（LOD-05-3 / PC）
 *
 * 画面イメージ：検索条件で未発番の受入を探し、チェックした行を発番確認へ渡す。
 * 初期表示では検索結果を出さず、検索ボタンを押してから一覧を出す。
 * パレット番号表印刷はパレット番号一覧へ進む。
 */

const INITIAL_CONDITION: ReceivingSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
};

/** 品目区分の既定選択肢。辞書が取れないときに使う */
const DEFAULT_CATEGORY_OPTIONS: OptionItem[] = [
    { key: '1', value: '製品' },
    { key: '3', value: '部品' },
];

const SEARCH_STORAGE_KEY = 'ewPalletIssueSearch';

interface SavedSearch {
    searched: boolean;
    condition: ReceivingSearchCondition;
}

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 受入日は日付だけ出す */
const dateOnly = (value: string) => (value || '').split(' ')[0] || value;

/** 未発番の受入だけを残す */
const unissuedRows = (rows: ReceivingHistory[]) => rows.filter((row) => !row.palletIssued);

/** 前回の検索条件を読む。確認画面から戻ったときに一覧を戻す */
const loadSavedSearch = (): SavedSearch => {
    try {
        const raw = sessionStorage.getItem(SEARCH_STORAGE_KEY);
        if (!raw) {
            return { searched: false, condition: INITIAL_CONDITION };
        }
        const parsed = JSON.parse(raw) as SavedSearch;
        return {
            searched: Boolean(parsed?.searched),
            condition: { ...INITIAL_CONDITION, ...(parsed?.condition || {}) },
        };
    } catch {
        return { searched: false, condition: INITIAL_CONDITION };
    }
};

/** 検索条件を残す */
const saveSearch = (saved: SavedSearch) => {
    sessionStorage.setItem(SEARCH_STORAGE_KEY, JSON.stringify(saved));
};

const LOD_05_3: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const dateRef = useRef<any>(null);
    const gridRef = useRef<ResultGridRef<ReceivingHistory>>(null);
    const saved = loadSavedSearch();

    const [formValues, setFormValues] = useState<ReceivingSearchCondition>(saved.condition);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState({
        startDate: saved.condition.receivedFrom,
        endDate: saved.condition.receivedTo,
    });
    const [searched, setSearched] = useState(saved.searched);
    const [rows, setRows] = useState<ReceivingHistory[]>(() =>
        saved.searched ? filterReceivingHistories(unissuedRows(loadReceivingHistories()), saved.condition) : []
    );
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>(DEFAULT_CATEGORY_OPTIONS);

    /** 倉庫と品目区分の選択肢を取得する */
    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [warehouse, classification] = await Promise.all([
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                ]);
                setWarehouseOptions(warehouse?.data || []);
                const options: OptionItem[] = classification?.data || [];
                // 画面イメージどおり、製品を先、部品を後にする
                const nextOptions = (options.length > 0 ? options : DEFAULT_CATEGORY_OPTIONS)
                    .filter((option) => option.key === '1' || option.key === '3')
                    .sort((left, right) => Number(left.key) - Number(right.key));
                setClassificationOptions(nextOptions);
            } catch (error) {
                console.error(error);
            }
        };
        void loadOptions();
    }, [request]);

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const itemCategories = Array.isArray(values?.itemCategories)
            ? values.itemCategories.map((value: any) => normalizeChoiceValue(value)).filter((value: string) => value !== '')
            : [];
        const next: ReceivingSearchCondition = {
            warehouseCode: normalizeChoiceValue(values?.warehouseCode),
            receivedFrom: dateRange.startDate,
            receivedTo: dateRange.endDate,
            itemCategories,
            itemCode: String(values?.itemCode || '').trim(),
        };
        setFormValues(next);
        setSearched(true);
        setPage(1);
        setRows(filterReceivingHistories(unissuedRows(loadReceivingHistories()), next));
        saveSearch({ searched: true, condition: next });
        gridRef.current?.clearSelection();
    };

    /** 検索条件をクリアし、検索前の表示へ戻す */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setSearched(false);
        setPage(1);
        setRows([]);
        saveSearch({ searched: false, condition: INITIAL_CONDITION });
        gridRef.current?.clearSelection();
    };

    /** 受入番号から詳細を開く */
    const handleOpenDetail = (row: ReceivingHistory) => {
        navigate('/LOD-04-5', { state: { receiptNo: row.receiptNo } });
    };

    /** 選択した受入を発番確認へ渡す */
    const handleIssue = () => {
        const selected = gridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.pallet.select_issue_rows', { type: 'warning' });
            return;
        }
        navigate('/LOD-05-6', {
            state: { receiptNos: selected.map((row) => row.receiptNo) },
        });
    };

    const columnDefs = useMemo<ColDef<ReceivingHistory>[]>(
        () => [
            {
                headerName: '受入番号',
                field: 'receiptNo',
                width: 150,
                cellRenderer: (params: { data?: ReceivingHistory; value?: string }) => (
                    <span style={linkStyle} onClick={() => params.data && handleOpenDetail(params.data)}>
                        {params.value}
                    </span>
                ),
            },
            { headerName: '品目区分', field: 'itemCategoryLabel', width: 110 },
            { headerName: '倉庫', field: 'warehouseName', width: 140 },
            { headerName: '品目CD', field: 'itemCode', width: 160 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            {
                headerName: '数量',
                field: 'quantity',
                width: 90,
                cellStyle: { justifyContent: 'flex-end' },
                valueFormatter: (params: { value?: number }) =>
                    params.value == null ? '' : Number(params.value).toLocaleString('ja-JP'),
            },
            {
                headerName: '受入日',
                field: 'receivedAt',
                width: 140,
                valueFormatter: (params: { value?: string }) => dateOnly(params.value || ''),
            },
        ],
        [navigate]
    );

    return (
        <PageContainer
            title={'パレット番号発番'}
            titleUnderline
            bottomSpace
            action={
                <button
                    type="button"
                    style={{ ...buttonSx.button, width: 'auto', minWidth: '170px', whiteSpace: 'nowrap' }}
                    onClick={() => navigate('/LOD-05-1')}
                >
                    パレット番号表印刷
                </button>
            }
        >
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
                        source="warehouseCode"
                        label="倉庫"
                        choices={warehouseOptions}
                    />
                    <FormInput
                        ref={dateRef}
                        type={'input-daterange'}
                        source="receivedDate"
                        label="受入日"
                        onChange={(value: any) =>
                            setDateRange({
                                startDate: value?.startDate || '',
                                endDate: value?.endDate || '',
                            })
                        }
                    />
                    <FormInput
                        type={'multiple-choice'}
                        source="itemCategories"
                        label="品目CD"
                        choices={classificationOptions}
                    />
                    <FormInput type={'text'} source="itemCode" label="品目CD" />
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

            <div style={resultSectionTitleStyle}>■検索結果</div>
            {!searched ? (
                <div style={emptyMessageStyle}>検索条件を入力して、検索ボタンを押してください。</div>
            ) : (
                <ResultGrid<ReceivingHistory>
                    ref={gridRef}
                    columnDefs={columnDefs}
                    rowData={rows}
                    showResultSummary
                    showPageSize
                    showBottomPagination
                    page={page}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    onPageSizeChange={(value) => {
                        setPageSize(value);
                        setPage(1);
                    }}
                    selectionMode="multiple"
                    selectOnRowClick={false}
                    noRowsShow="該当する受入がありません。"
                    bottomLeft={
                        <div style={actionBarStyle}>
                            <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                                戻る
                            </button>
                            <button type="button" style={buttonSx.button} onClick={handleIssue}>
                                発番
                            </button>
                        </div>
                    }
                />
            )}
        </PageContainer>
    );
};

const linkStyle: React.CSSProperties = {
    ...(tableSx.linkFontColumn as React.CSSProperties),
    color: 'var(--mui-page-header-color)',
};

const emptyMessageStyle: React.CSSProperties = {
    margin: '8px 0 0',
    fontSize: '14px',
};

const actionBarStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
};

export default LOD_05_3;
