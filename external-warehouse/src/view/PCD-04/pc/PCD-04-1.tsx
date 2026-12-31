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
    loadTransferListRows,
    OptionItem,
    REQUEST_TYPE_OPTIONS,
    STATUS_OPTIONS,
    TransferListRow,
    WAREHOUSE_OPTIONS,
} from './transferRequestListData';

/**
 * 移動依頼一覧画面（PCD-04-1）
 *
 * 画面イメージ：WF PCD_移動依頼 の移動依頼一覧。
 * 検索条件で絞り込み、入庫依頼登録・出庫依頼登録へ進む。
 * 移動依頼番号から、入庫は PCD-04-3、出庫は PCD-04-5 を開く。
 */

/** 検索条件 */
interface SearchCondition {
    moveNo: string;
    itemCode: string;
    itemName: string;
    sourceWarehouse: string;
    destWarehouse: string;
    requestTypes: string[];
    statuses: string[];
}

const INITIAL_CONDITION: SearchCondition = {
    moveNo: '',
    itemCode: '',
    itemName: '',
    sourceWarehouse: '',
    destWarehouse: '',
    requestTypes: [],
    statuses: [],
};

/** 選択値を取り出す（選択コンポーネントは選択肢オブジェクトを返すため key に正規化する） */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** チェックボックスの選択値を文字列の配列にする */
const normalizeChoices = (value: any): string[] => {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map((item) => normalizeChoiceValue(item)).filter((item) => item !== '');
};

/** 数字だけを取り出す（日付は「2026/10/01」と「2026-10-01」が混在するため比較用に使う） */
const digitsOnly = (value: string): string => (value || '').replace(/[^0-9]/g, '');

const PCD_04_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const desiredDateRef = useRef<any>(null);

    const [formValues, setFormValues] = useState<SearchCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    // 日付範囲はフォーム値に載らないため個別に保持する
    const [desiredRange, setDesiredRange] = useState<{ startDate: string; endDate: string }>({
        startDate: '',
        endDate: '',
    });
    const [rows, setRows] = useState<TransferListRow[]>(() => loadTransferListRows());

    /** 検索条件で一覧を絞り込む */
    const filterRows = (condition: SearchCondition, range: { startDate: string; endDate: string }) => {
        const moveNo = condition.moveNo.trim();
        const itemCode = condition.itemCode.trim();
        const itemName = condition.itemName.trim();
        const start = digitsOnly(range.startDate);
        const end = digitsOnly(range.endDate);

        return loadTransferListRows().filter((row) => {
            if (moveNo && !row.requestNo.includes(moveNo)) {
                return false;
            }
            if (itemCode && !row.itemCode.includes(itemCode)) {
                return false;
            }
            if (itemName && !row.itemName.includes(itemName)) {
                return false;
            }
            if (condition.sourceWarehouse && row.sourceWarehouse !== condition.sourceWarehouse) {
                return false;
            }
            if (condition.destWarehouse && row.destWarehouse !== condition.destWarehouse) {
                return false;
            }
            if (condition.requestTypes.length > 0 && !condition.requestTypes.includes(row.moveType)) {
                return false;
            }
            if (condition.statuses.length > 0 && !condition.statuses.includes(row.statusKey)) {
                return false;
            }
            const desired = digitsOnly(row.desiredDate);
            if (start && desired < start) {
                return false;
            }
            if (end && desired > end) {
                return false;
            }
            return true;
        });
    };

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        if (
            desiredRange.startDate &&
            desiredRange.endDate &&
            digitsOnly(desiredRange.startDate) > digitsOnly(desiredRange.endDate)
        ) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }

        const next: SearchCondition = {
            moveNo: values?.moveNo || '',
            itemCode: values?.itemCode || '',
            itemName: values?.itemName || '',
            sourceWarehouse: normalizeChoiceValue(values?.sourceWarehouse),
            destWarehouse: normalizeChoiceValue(values?.destWarehouse),
            requestTypes: normalizeChoices(values?.requestTypes),
            statuses: normalizeChoices(values?.statuses),
        };
        setFormValues(next);
        setPage(1);
        setRows(filterRows(next, desiredRange));
    };

    /** 検索条件をクリアする（一覧も全件に戻す） */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDesiredRange({ startDate: '', endDate: '' });
        desiredDateRef.current?.clear?.();
        setPage(1);
        setRows(loadTransferListRows());
    };

    /** 移動依頼番号をクリックしたら、入庫は PCD-04-3、出庫は PCD-04-5 を開く */
    const handleOpenDetail = (row: TransferListRow) => {
        const inbound = row.moveType === '入庫' || row.requestNo.startsWith('I');
        navigate(inbound ? '/PCD-04-3' : '/PCD-04-5', {
            state: {
                requestNo: row.requestNo,
            },
        });
    };

    const columnDefs = useMemo<ColDef<TransferListRow>[]>(
        () => [
            {
                headerName: '移動依頼番号',
                field: 'requestNo',
                width: 150,
                cellRenderer: (params: { data?: TransferListRow; value?: string }) => (
                    <span style={linkStyle} onClick={() => params.data && handleOpenDetail(params.data)}>
                        {params.value}
                    </span>
                ),
            },
            { headerName: '移動種別', field: 'moveType', width: 100 },
            { headerName: 'ステータス', field: 'statusLabel', width: 110 },
            { headerName: '移動元', field: 'sourceWarehouse', width: 130 },
            { headerName: '移動先', field: 'destWarehouse', width: 130 },
            { headerName: '移動希望日', field: 'desiredDate', width: 120 },
            { headerName: '品目CD', field: 'itemCode', width: 120 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 120 },
            { headerName: '移動数', field: 'moveQty', width: 90 },
        ],
        [navigate]
    );

    return (
        <PageContainer title={'移動依頼一覧'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■検索条件</div>
            <SimpleForm
                key={formVersion}
                sx={formSx.formContainer}
                onSubmit={handleSearch}
                toolbar={false}
                defaultValues={formValues}
            >
                <div style={formSx.form2}>
                    <FormInput type={'text'} source="moveNo" label="移動依頼番号" />
                    <FormInput
                        type={'multiple-choice'}
                        source="requestTypes"
                        label="依頼種別"
                        choices={REQUEST_TYPE_OPTIONS as OptionItem[]}
                        sx={{ input: { '& .MuiFormGroup-root': { flexDirection: 'row', flexWrap: 'nowrap' } } }}
                    />
                    <FormInput type={'text'} source="itemCode" label="品目CD" />
                    <FormInput type={'text'} source="itemName" label="品目名" />
                    <FormInput
                        ref={desiredDateRef}
                        type={'input-daterange'}
                        source="desiredDate"
                        label="移動希望日"
                        onChange={(value: any) =>
                            setDesiredRange({
                                startDate: value?.startDate || '',
                                endDate: value?.endDate || '',
                            })
                        }
                    />
                    {/* 移動希望日の右は空け、倉庫の行を画面イメージの位置に揃える */}
                    <div />
                    <FormInput
                        type={'filter-select'}
                        source="sourceWarehouse"
                        label="移動元倉庫"
                        choices={WAREHOUSE_OPTIONS}
                    />
                    <FormInput
                        type={'filter-select'}
                        source="destWarehouse"
                        label="移動先倉庫"
                        choices={WAREHOUSE_OPTIONS}
                    />
                    <FormInput
                        type={'multiple-choice'}
                        source="statuses"
                        label="ステータス"
                        choices={STATUS_OPTIONS as OptionItem[]}
                        sx={{ input: { '& .MuiFormGroup-root': { flexDirection: 'row', flexWrap: 'nowrap' } } }}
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
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', margin: '0 0 8px 0' }}>
                <button style={buttonSx.button} type="button" onClick={() => navigate('/PCD-04-2')}>
                    入庫依頼登録
                </button>
                <button style={buttonSx.button} type="button" onClick={() => navigate('/PCD-04-4')}>
                    出庫依頼登録
                </button>
            </div>
            <ResultGrid<TransferListRow>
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
                noRowsShow="該当する移動依頼がありません。"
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
    textDecoration: 'underline',
};

export default PCD_04_1;
