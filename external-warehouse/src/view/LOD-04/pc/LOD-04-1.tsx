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
} from '../receivingHistoryData';

/**
 * 受入履歴一覧画面（LOD-04-1 / PC）
 *
 * 画面イメージ：WF LOD_受入管理 の受入履歴一覧。
 * 検索条件は倉庫・受入日・品目CD・品目区分。
 * 受入番号から詳細を開く。
 * チェックした受入と保管倉庫を選び、一括振分から品目振分確認へ進む。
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

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const LOD_04_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const dateRef = useRef<any>(null);
    const gridRef = useRef<ResultGridRef<ReceivingHistory>>(null);

    const [formValues, setFormValues] = useState<ReceivingSearchCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
    const [rows, setRows] = useState<ReceivingHistory[]>(() => loadReceivingHistories());
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>(DEFAULT_CATEGORY_OPTIONS);
    const [allocateWarehouse, setAllocateWarehouse] = useState('');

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
                setClassificationOptions(options.length > 0 ? options : DEFAULT_CATEGORY_OPTIONS);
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
        setPage(1);
        setRows(filterReceivingHistories(loadReceivingHistories(), next));
        gridRef.current?.clearSelection();
    };

    /** 検索条件をクリアし、履歴をすべて表示する */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setPage(1);
        setRows(loadReceivingHistories());
        gridRef.current?.clearSelection();
    };

    /** 受入番号から詳細を開く */
    const handleOpenDetail = (row: ReceivingHistory) => {
        navigate('/LOD-04-5', { state: { receiptNo: row.receiptNo } });
    };

    /** 選択した受入と保管倉庫を、品目振分確認へ渡す */
    const handleAllocate = () => {
        const selected = gridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.receiving.select_allocate_rows', { type: 'warning' });
            return;
        }
        if (!allocateWarehouse) {
            notify('notify.receiving.allocate_warehouse_required', { type: 'warning' });
            return;
        }
        const warehouseName =
            warehouseOptions.find((option) => option.key === allocateWarehouse)?.value || allocateWarehouse;
        navigate('/LOD-04-1-5', {
            state: {
                warehouseCode: allocateWarehouse,
                warehouseName,
                receiptNos: selected.map((row) => row.receiptNo),
            },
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
            { headerName: '品目CD', field: 'itemCode', width: 160 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            { headerName: '品目区分', field: 'itemCategoryLabel', width: 110 },
            {
                headerName: '数量',
                field: 'quantity',
                width: 90,
                cellStyle: { justifyContent: 'flex-end' },
                valueFormatter: (params: { value?: number }) =>
                    params.value == null ? '' : Number(params.value).toLocaleString('ja-JP'),
            },
            { headerName: '受入日', field: 'receivedAt', width: 160 },
            { headerName: '担当者', field: 'operatorName', width: 140 },
            { headerName: '倉庫', field: 'warehouseName', width: 140 },
            { headerName: 'パレット番号', field: 'palletNo', width: 140 },
        ],
        [navigate]
    );

    return (
        <PageContainer title={'受入履歴一覧'} titleUnderline bottomSpace>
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
                    <FormInput type={'text'} source="itemCode" label="品目CD" />
                    <FormInput
                        type={'multiple-choice'}
                        source="itemCategories"
                        label="品目区分"
                        choices={classificationOptions}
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
            <ResultGrid<ReceivingHistory>
                ref={gridRef}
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
                selectionMode="multiple"
                selectOnRowClick={false}
                noRowsShow="該当する受入履歴がありません。"
                bottomLeft={
                    <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                        戻る
                    </button>
                }
                footerRight={
                    // 検索結果の右端に、保管倉庫と一括振分を寄せる
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
                        <span style={{ fontSize: '14px', whiteSpace: 'nowrap' }}>保管倉庫</span>
                        <select
                            value={allocateWarehouse}
                            onChange={(event) => setAllocateWarehouse(event.target.value)}
                            style={{
                                height: '32px',
                                minWidth: '220px',
                                padding: '0 8px',
                                border: '1px solid #c4c4c4',
                                borderRadius: '4px',
                                backgroundColor: '#ffffff',
                                fontSize: '14px',
                            }}
                        >
                            <option value="">選択してください</option>
                            {warehouseOptions.map((option) => (
                                <option key={option.key} value={option.key}>
                                    {option.value}
                                </option>
                            ))}
                        </select>
                        <button type="button" style={buttonSx.button} onClick={handleAllocate}>
                            一括振分
                        </button>
                    </div>
                }
            />
        </PageContainer>
    );
};

const linkStyle: React.CSSProperties = {
    ...(tableSx.linkFontColumn as React.CSSProperties),
    color: 'var(--mui-page-header-color)',
};

export default LOD_04_1;
