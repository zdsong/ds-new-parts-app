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
    isProductCategory,
    loadReceivingHistories,
    ReceivingHistory,
    ReceivingSearchCondition,
    saveReceivingHistories,
} from '../receivingHistoryData';

/**
 * 受入履歴一覧画面（LOD-04-1 / PC）
 *
 * 画面イメージ：WF LOD_受入管理 の受入履歴一覧。
 * 検索条件と一覧の部品は、入庫依頼一覧（PCD-03-1）と同じものを使う。
 * 受入番号から詳細を開き、製品の行は保存先倉庫をまとめて変えられる。
 */

const INITIAL_CONDITION: ReceivingSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
};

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
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [nextWarehouse, setNextWarehouse] = useState('');

    /** 倉庫と品目区分の選択肢を取得する */
    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [warehouse, classification] = await Promise.all([
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                ]);
                setWarehouseOptions(warehouse?.data || []);
                setClassificationOptions(classification?.data || []);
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
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setPage(1);
        setRows(loadReceivingHistories());
    };

    /** 受入番号から詳細を開く */
    const handleOpenDetail = (row: ReceivingHistory) => {
        navigate('/LOD-04-5', { state: { receiptNo: row.receiptNo } });
    };

    /** 選択した製品の保存先倉庫をまとめて変える */
    const handleChangeWarehouse = () => {
        const selected = gridRef.current?.getSelectedRows() || [];
        const products = selected.filter((row) => isProductCategory(row.itemCategory, row.itemCategoryLabel));
        if (products.length === 0) {
            notify('notify.receiving.select_product_rows', { type: 'warning' });
            return;
        }
        if (!nextWarehouse) {
            notify('notify.receiving.warehouse_select_required', { type: 'warning' });
            return;
        }
        const warehouseName = warehouseOptions.find((option) => option.key === nextWarehouse)?.value || nextWarehouse;
        const selectedIds = products.map((row) => row.id);
        const stored = loadReceivingHistories().map((row) =>
            selectedIds.includes(row.id) ? { ...row, warehouseCode: nextWarehouse, warehouseName } : row
        );
        saveReceivingHistories(stored);
        setRows(filterReceivingHistories(stored, formValues));
        notify('notify.receiving.warehouse_changed', { type: 'success' });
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
            { headerName: '数量', field: 'quantity', width: 90, cellStyle: { justifyContent: 'flex-end' } },
            { headerName: '受入日', field: 'receivedAt', width: 160 },
            { headerName: '担当者', field: 'operatorName', width: 120 },
            { headerName: '保管先倉庫', field: 'warehouseName', width: 140 },
            { headerName: 'パレット番号', field: 'palletNo', width: 140 },
        ],
        [navigate]
    );

    return (
        <PageContainer title={'受入履歴一覧'} titleUnderline bottomSpace>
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
                        source="warehouseCode"
                        label="保管先倉庫"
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
                        label="品目区分"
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

            <div style={resultSectionTitleStyle}>検索結果一覧</div>
            <SimpleForm sx={formSx.formContainer} toolbar={false} onSubmit={handleChangeWarehouse}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '8px' }}>
                    <FormInput
                        type={'filter-select'}
                        source="nextWarehouse"
                        label="保存先倉庫"
                        choices={warehouseOptions}
                        onChange={(value: any) => setNextWarehouse(normalizeChoiceValue(value))}
                    />
                    <button style={buttonSx.button} type="submit">
                        保存先倉庫変更
                    </button>
                </div>
            </SimpleForm>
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
                noRowsShow="該当する受入履歴がありません。"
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

export default LOD_04_1;
