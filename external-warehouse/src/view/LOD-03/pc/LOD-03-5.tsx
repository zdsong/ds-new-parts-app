import React, { useEffect, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { ColDef } from 'ag-grid-community';
import { useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import {
    buttonSx,
    formSx,
    outlineButtonStyle,
    resultSectionTitleStyle,
    searchButtonBarStyle,
    sectionTitleStyle,
} from '../../../styles/commonSX';
import type { OptionItem } from '../../../utils/palletData';
import {
    digitsOnly,
    filterMoveTaskRows,
    loadMoveTaskRows,
    MoveTaskCondition,
    MoveTaskRow,
    TASK_STATUS_OPTIONS,
    TASK_TABS,
} from '../taskData';

/**
 * 移動依頼(出庫)一覧画面（LOD-03-5 / PC）
 *
 * 画面イメージ：WF LOD_タスク管理 の移動依頼(出庫)一覧。
 * 外部倉庫から行田工場へ向かう移動依頼を品目単位で出す。
 */

const INITIAL_CONDITION: MoveTaskCondition = {
    sourceWhCd: '',
    destWhCd: '',
    plannedFrom: '',
    plannedTo: '',
    statuses: [],
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const LOD_03_5: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const dateRef = useRef<any>(null);

    const [formValues, setFormValues] = useState<MoveTaskCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
    const [allRows, setAllRows] = useState<MoveTaskRow[]>([]);
    const [rows, setRows] = useState<MoveTaskRow[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);

    /** 倉庫選択肢と出庫の移動依頼を取得する */
    useEffect(() => {
        const load = async () => {
            try {
                const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
                setWarehouseOptions(Array.isArray(warehouse?.data) ? warehouse.data : []);
                const loaded = await loadMoveTaskRows(request, 'outbound');
                setAllRows(loaded);
                setRows(loaded);
            } catch (error) {
                console.error(error);
            }
        };
        void load();
    }, [request]);

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const statuses = Array.isArray(values?.statuses)
            ? values.statuses.map((value: any) => normalizeChoiceValue(value)).filter((value: string) => value !== '')
            : [];
        const next: MoveTaskCondition = {
            sourceWhCd: normalizeChoiceValue(values?.sourceWhCd),
            destWhCd: normalizeChoiceValue(values?.destWhCd),
            plannedFrom: dateRange.startDate,
            plannedTo: dateRange.endDate,
            statuses,
        };
        setFormValues(next);
        setPage(1);
        setRows(filterMoveTaskRows(allRows, next));
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setFormValues(INITIAL_CONDITION);
        setFormVersion((version) => version + 1);
        setDateRange({ startDate: '', endDate: '' });
        dateRef.current?.clear?.();
        setPage(1);
        setRows(allRows);
    };

    const columnDefs = useMemo<ColDef<MoveTaskRow>[]>(
        () => [
            { headerName: '移動依頼番号', field: 'requestNo', width: 160 },
            { headerName: 'ステータス', field: 'status', width: 120 },
            { headerName: '移動希望日', field: 'desiredDate', width: 130 },
            { headerName: '品目CD', field: 'itemCode', width: 160 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            {
                headerName: '移動数',
                field: 'quantity',
                width: 100,
                cellStyle: { justifyContent: 'flex-end' },
                valueFormatter: (params: { value?: number }) =>
                    params.value == null ? '' : Number(params.value).toLocaleString('ja-JP'),
            },
            { headerName: '移動元', field: 'sourceWarehouse', width: 140 },
            { headerName: '移動先', field: 'destWarehouse', width: 140 },
            { headerName: '備考', field: 'remark', width: 180 },
        ],
        []
    );

    return (
        <PageContainer title={'移動依頼(出庫)一覧'} titleUnderline bottomSpace>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                {TASK_TABS.map((tab) => (
                    <button
                        key={tab.path}
                        type="button"
                        style={tab.path === '/LOD-03-5' ? buttonSx.button : outlineButtonStyle}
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
                        source="sourceWhCd"
                        label="移動元"
                        choices={warehouseOptions}
                    />
                    <FormInput
                        type={'filter-select'}
                        source="destWhCd"
                        label="移動先"
                        choices={warehouseOptions}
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
                        choices={TASK_STATUS_OPTIONS}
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
            <ResultGrid<MoveTaskRow>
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

export default LOD_03_5;
