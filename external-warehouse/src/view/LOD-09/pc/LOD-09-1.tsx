import React, { useEffect, useMemo, useState } from 'react';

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
    filterLocationStatusRows,
    loadLocationStatusRows,
    LocationStatusCondition,
    LocationStatusRow,
    occupancyText,
} from '../locationStatusData';

/**
 * 保管状況確認画面（LOD-09-1 / PC）
 *
 * 画面イメージ：WF LOD_ロケーション管理 の保管状況確認。
 * ロケごとの保管品目を一覧し、占有率を表示する。
 */

const INITIAL_CONDITION: LocationStatusCondition = {
    warehouse: '',
    storageTypes: [],
    locCd: '',
    palletNo: '',
    itemCode: '',
    itemName: '',
    inboundFrom: '',
    inboundTo: '',
    firstArticle: '',
};

const FIRST_ARTICLE_OPTIONS = [
    { key: '', value: 'すべて' },
    { key: '1', value: 'あり' },
    { key: '0', value: 'なし' },
];

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const LOD_09_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const [formValues, setFormValues] = useState<LocationStatusCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
    const [allRows, setAllRows] = useState<LocationStatusRow[]>([]);
    const [rows, setRows] = useState<LocationStatusRow[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);

    useEffect(() => {
        const load = async () => {
            const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
            setWarehouseOptions(Array.isArray(warehouse?.data) ? warehouse.data : []);
            const loaded = await loadLocationStatusRows(request, '');
            setAllRows(loaded);
            setRows(loaded);
        };
        void load();
    }, [request]);

    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const next: LocationStatusCondition = {
            warehouse: normalizeChoiceValue(values?.warehouse),
            storageTypes: Array.isArray(values?.storageTypes)
                ? values.storageTypes.map((value: any) => normalizeChoiceValue(value)).filter(Boolean)
                : [],
            locCd: String(values?.locCd || '').trim(),
            palletNo: String(values?.palletNo || '').trim(),
            itemCode: String(values?.itemCode || '').trim(),
            itemName: String(values?.itemName || '').trim(),
            inboundFrom: dateRange.startDate,
            inboundTo: dateRange.endDate,
            firstArticle: normalizeChoiceValue(values?.firstArticle),
        };
        setFormValues(next);
        setPage(1);
        setRows(filterLocationStatusRows(allRows, next));
    };

    const columnDefs = useMemo<ColDef<LocationStatusRow>[]>(
        () => [
            { headerName: 'ロケ番', field: 'locCd', width: 120 },
            { headerName: '品目CD', field: 'itemCode', width: 160 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            { headerName: 'パレット番号', field: 'palletNo', width: 150 },
            {
                headerName: '在庫数',
                field: 'quantity',
                width: 100,
                valueFormatter: (params: { data?: LocationStatusRow; value?: number }) =>
                    params.data?.empty ? '' : Number(params.value ?? 0).toLocaleString('ja-JP'),
            },
            { headerName: '入庫日', field: 'inboundDate', width: 130 },
            { headerName: 'ロット番号', field: 'lotNo', width: 120 },
            { headerName: '初物', field: 'firstArticle', width: 90 },
            { headerName: 'システム備考', field: 'systemRemark', width: 160 },
        ],
        []
    );

    return (
        <PageContainer title={'保管状況確認'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>検索条件</div>
            <SimpleForm
                key={formVersion}
                sx={formSx.formContainer}
                toolbar={false}
                defaultValues={formValues}
                onSubmit={handleSearch}
            >
                <div style={formSx.form2}>
                    <FormInput type={'filter-select'} source="warehouse" label="倉庫" choices={warehouseOptions} />
                    <FormInput type={'text'} source="locCd" label="ロケ番" />
                    <FormInput type={'text'} source="palletNo" label="パレット番号" />
                    <FormInput type={'text'} source="itemCode" label="品目CD" />
                    <FormInput type={'text'} source="itemName" label="品目名" />
                    <FormInput
                        type={'input-daterange'}
                        source="inboundDate"
                        label="入庫日"
                        onChange={(value: any) =>
                            setDateRange({ startDate: value?.startDate || '', endDate: value?.endDate || '' })
                        }
                    />
                    <FormInput type={'filter-select'} source="firstArticle" label="初物フラグ" choices={FIRST_ARTICLE_OPTIONS} />
                </div>
                <div style={searchButtonBarStyle}>
                    <button
                        style={outlineButtonStyle}
                        type="button"
                        onClick={() => {
                            setFormValues(INITIAL_CONDITION);
                            setFormVersion((version) => version + 1);
                            setDateRange({ startDate: '', endDate: '' });
                            setPage(1);
                            setRows(allRows);
                        }}
                    >
                        クリア
                    </button>
                    <button style={buttonSx.button} type="submit">
                        検索
                    </button>
                </div>
            </SimpleForm>

            <div style={sectionTitleStyle}>占有率</div>
            <div>{`倉庫内面積：　5,225㎡　　占有率：${occupancyText(rows)}`}</div>

            <div style={resultSectionTitleStyle}>検索結果一覧</div>
            <ResultGrid<LocationStatusRow>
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
                noRowsShow="該当する保管状況がありません。"
                bottomLeft={
                    <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                        戻る
                    </button>
                }
            />
        </PageContainer>
    );
};

export default LOD_09_1;
