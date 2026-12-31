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
import { formatPalletSubNo, fromApiPallet, printPalletLabels } from '../../../utils/palletData';
import type { ApiPallet, OptionItem, PalletRow } from '../../../utils/palletData';

/**
 * パレット番号表印刷画面（LOD-05-1 / PC）
 *
 * 画面イメージ：倉庫・受入日・品目・印刷・CSV出力で絞り込み、
 * 選んだパレットの番号表印刷と CSV 出力を行う。
 */

interface SearchCondition {
    warehouseCode: string;
    receivedFrom: string;
    receivedTo: string;
    itemCategories: string[];
    itemCode: string;
    printStatuses: string[];
    csvStatuses: string[];
}

/** 一覧の表示用。印刷と CSV の状態、先頭明細の品目を持つ */
interface PrintRow extends PalletRow {
    printLabel: string;
    csvLabel: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    categoryLabel: string;
}

const INITIAL_CONDITION: SearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
    printStatuses: [],
    csvStatuses: [],
};

const DEFAULT_CATEGORY_OPTIONS: OptionItem[] = [
    { key: '1', value: '製品' },
    { key: '3', value: '部品' },
];

const PRINT_OPTIONS: OptionItem[] = [
    { key: '0', value: '未印刷' },
    { key: '1', value: '印刷済' },
];

const CSV_OPTIONS: OptionItem[] = [
    { key: '0', value: '未出力' },
    { key: '1', value: '出力済' },
];

const CSV_STORAGE_KEY = 'ewPalletCsvExported';

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 日付比較用に数字だけにする */
const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, 8);

/** CSV 出力済みのパレット番号を読む */
const loadCsvExported = (): Set<string> => {
    try {
        const parsed = JSON.parse(sessionStorage.getItem(CSV_STORAGE_KEY) || '[]') as string[];
        return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
        return new Set();
    }
};

/** CSV 出力済みのパレット番号を保存する */
const saveCsvExported = (palletNos: Set<string>) => {
    sessionStorage.setItem(CSV_STORAGE_KEY, JSON.stringify(Array.from(palletNos)));
};

/** 区分コードを画面の名称にする */
const categoryLabelOf = (category: string, options: OptionItem[]) =>
    options.find((option) => option.key === category)?.value ||
    (category === '1' ? '製品' : category === '3' ? '部品' : category);

/** パレットを一覧の 1 行にする */
const toPrintRow = (row: PalletRow, csvExported: Set<string>, categoryOptions: OptionItem[]): PrintRow => {
    const first = row.details[0];
    const printed = row.details.length > 0 && row.details.every((detail) => detail.printedFlg === '1');
    return {
        ...row,
        printLabel: printed ? '済' : '未',
        csvLabel: csvExported.has(row.palletNo) ? '済' : '未',
        itemCode: first?.itemCode || '',
        itemName: first?.itemName || '',
        quantity: row.details.reduce((sum, detail) => sum + (Number(detail.quantity) || 0), 0),
        categoryLabel: categoryLabelOf(row.category, categoryOptions),
    };
};

/** 検索条件で一覧を絞り込む */
const filterPrintRows = (rows: PrintRow[], condition: SearchCondition) => {
    const from = digitsOnly(condition.receivedFrom);
    const to = digitsOnly(condition.receivedTo);
    const itemCode = condition.itemCode.trim();
    return rows.filter((row) => {
        if (condition.warehouseCode && row.storageLocation !== condition.warehouseCode) {
            return false;
        }
        if (condition.itemCategories.length === 1 && row.category !== condition.itemCategories[0]) {
            return false;
        }
        if (itemCode && !row.details.some((detail) => detail.itemCode.includes(itemCode))) {
            return false;
        }
        const received = digitsOnly(row.inboundDate);
        if (from && received && received < from) {
            return false;
        }
        if (to && received && received > to) {
            return false;
        }
        if (condition.printStatuses.length === 1) {
            const printed = row.printLabel === '済' ? '1' : '0';
            if (printed !== condition.printStatuses[0]) {
                return false;
            }
        }
        if (condition.csvStatuses.length === 1) {
            const exported = row.csvLabel === '済' ? '1' : '0';
            if (exported !== condition.csvStatuses[0]) {
                return false;
            }
        }
        return true;
    });
};

/** CSV の 1 セルを囲む */
const csvCell = (value: string | number) => `"${String(value ?? '').replace(/"/g, '""')}"`;

const LOD_05_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const gridRef = useRef<ResultGridRef<PrintRow>>(null);
    const dateRef = useRef<any>(null);
    const [formValues, setFormValues] = useState<SearchCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
    const [allRows, setAllRows] = useState<PrintRow[]>([]);
    const [condition, setCondition] = useState<SearchCondition>(INITIAL_CONDITION);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>(DEFAULT_CATEGORY_OPTIONS);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);

    const rows = useMemo(() => filterPrintRows(allRows, condition), [allRows, condition]);

    /** パレット一覧を取得し、印刷と CSV の状態を付ける */
    const loadRows = async (categoryOptions: OptionItem[]) => {
        const result = await request('get', 'api/pallet/list', {}, { current: 1, pageSize: 1000 }, true, false);
        const apiRows: ApiPallet[] = result?.rows || [];
        const csvExported = loadCsvExported();
        setAllRows(apiRows.map((row) => toPrintRow(fromApiPallet(row).row, csvExported, categoryOptions)));
    };

    useEffect(() => {
        const load = async () => {
            const [classification, warehouse] = await Promise.all([
                request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                request('get', 'api/common/wh/options', {}, {}, false, false),
            ]);
            const options: OptionItem[] = classification?.data || [];
            // 画面イメージどおり、製品を先、部品を後にする
            const nextOptions = (options.length > 0 ? options : DEFAULT_CATEGORY_OPTIONS)
                .filter((option) => option.key === '1' || option.key === '3')
                .sort((left, right) => Number(left.key) - Number(right.key));
            setClassificationOptions(nextOptions);
            setWarehouseOptions(warehouse?.data || []);
            await loadRows(nextOptions);
        };
        void load();
    }, [request]);

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const next: SearchCondition = {
            warehouseCode: normalizeChoiceValue(values?.warehouseCode),
            receivedFrom: dateRange.startDate,
            receivedTo: dateRange.endDate,
            itemCategories: Array.isArray(values?.itemCategories)
                ? values.itemCategories.map((value: any) => normalizeChoiceValue(value)).filter(Boolean)
                : [],
            itemCode: String(values?.itemCode || '').trim(),
            printStatuses: Array.isArray(values?.printStatuses)
                ? values.printStatuses.map((value: any) => normalizeChoiceValue(value)).filter(Boolean)
                : [],
            csvStatuses: Array.isArray(values?.csvStatuses)
                ? values.csvStatuses.map((value: any) => normalizeChoiceValue(value)).filter(Boolean)
                : [],
        };
        setFormValues(next);
        setCondition(next);
        setPage(1);
        gridRef.current?.clearSelection();
    };

    /** 検索条件をクリアし、全件を表示する */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setCondition(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setPage(1);
        gridRef.current?.clearSelection();
    };

    /** 選択したパレットの番号表を印刷し、未印刷の支番を印刷済みにする */
    const handlePrint = async () => {
        const selected = gridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.pallet.select_pallets_to_print', { type: 'warning' });
            return;
        }
        const count = printPalletLabels(
            selected.map((row) => ({
                palletNo: row.palletNo,
                category: row.category,
                storageLocation: row.storageLocation,
                storageLocationName: row.storageLocationName,
                details: row.details,
            }))
        );
        if (count === 0) {
            notify('notify.pallet.print_start_failed', { type: 'warning' });
            return;
        }
        // 印刷した未印刷の支番を、印刷済みへ更新する
        await Promise.all(
            selected.flatMap((row) =>
                row.details
                    .filter((detail) => detail.printedFlg !== '1' && detail.palletSubNo)
                    .map((detail) =>
                        request(
                            'put',
                            `api/pallet/${row.palletNo}/printed`,
                            {},
                            { palletSubNo: formatPalletSubNo(detail.palletSubNo) },
                            false,
                            false
                        )
                    )
            )
        );
        notify('notify.pallet.print_sheet_count', { type: 'success', messageArgs: { count } });
        await loadRows(classificationOptions);
        gridRef.current?.clearSelection();
    };

    /** 選択したパレットを CSV で出す */
    const handleCsv = () => {
        const selected = gridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.pallet.select_pallets_to_csv', { type: 'warning' });
            return;
        }
        const lines = [
            ['パレット番号', '印刷', 'CSV', '品目区分', '倉庫', '品目CD', '品目名', '数量'].map(csvCell).join(','),
            ...selected.map((row) =>
                [row.palletNo, row.printLabel, '済', row.categoryLabel, row.storageLocationName, row.itemCode, row.itemName, row.quantity]
                    .map(csvCell)
                    .join(',')
            ),
        ];
        const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'pallet-number.csv';
        link.click();
        URL.revokeObjectURL(url);
        const exported = loadCsvExported();
        selected.forEach((row) => exported.add(row.palletNo));
        saveCsvExported(exported);
        setAllRows((current) =>
            current.map((row) => (exported.has(row.palletNo) ? { ...row, csvLabel: '済' } : row))
        );
        notify('notify.pallet.csv_exported', { type: 'success' });
        gridRef.current?.clearSelection();
    };

    const columnDefs = useMemo<ColDef<PrintRow>[]>(
        () => [
            {
                headerName: 'パレット番号',
                field: 'palletNo',
                width: 150,
                cellRenderer: (params: { data?: PrintRow; value?: string }) => (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => params.data && navigate('/LOD-05-5', { state: { palletNo: params.data.palletNo } })}
                    >
                        {params.value}
                    </span>
                ),
            },
            { headerName: '印刷', field: 'printLabel', width: 80 },
            { headerName: 'CSV', field: 'csvLabel', width: 80 },
            { headerName: '品目区分', field: 'categoryLabel', width: 100 },
            { headerName: '倉庫', field: 'storageLocationName', width: 140 },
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
        ],
        [navigate]
    );

    return (
        <PageContainer title={'パレット番号表印刷'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■検索条件</div>
            <SimpleForm
                key={formVersion}
                sx={formSx.formContainer}
                toolbar={false}
                defaultValues={formValues}
                onSubmit={handleSearch}
            >
                <div style={formSx.form2}>
                    <FormInput type={'filter-select'} source="warehouseCode" label="倉庫" choices={warehouseOptions} />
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
                    <FormInput type={'multiple-choice'} source="printStatuses" label="印刷" choices={PRINT_OPTIONS} />
                    <FormInput type={'multiple-choice'} source="csvStatuses" label="CSV出力" choices={CSV_OPTIONS} />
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
            <ResultGrid<PrintRow>
                ref={gridRef}
                columnDefs={columnDefs}
                rowData={rows}
                showResultSummary
                showPageSize
                showTopPagination
                showBottomPageLinks
                summaryPlacement="above"
                pageSizePlacement="summaryRight"
                page={page}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={(value) => {
                    setPageSize(value);
                    setPage(1);
                }}
                selectionMode="multiple"
                selectOnRowClick={false}
                noRowsShow="該当するパレットがありません。"
                bottomLeft={
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                            戻る
                        </button>
                        {/* CSV出力とパレット番号表印刷は右端に寄せる */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
                            <button type="button" style={buttonSx.button} onClick={handleCsv}>
                                CSV出力
                            </button>
                            <button
                                type="button"
                                style={{ ...buttonSx.button, width: 'auto', minWidth: '170px', whiteSpace: 'nowrap' }}
                                onClick={() => void handlePrint()}
                            >
                                パレット番号表印刷
                            </button>
                        </div>
                    </div>
                }
            />
        </PageContainer>
    );
};

export default LOD_05_1;
