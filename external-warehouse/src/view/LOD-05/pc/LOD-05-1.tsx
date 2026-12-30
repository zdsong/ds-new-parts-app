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
import { fromApiPallet, printPalletLabels } from '../../../utils/palletData';
import type { ApiPallet, OptionItem, PalletRow } from '../../../utils/palletData';

/**
 * パレット番号一覧画面（LOD-05-1 / PC）
 *
 * 画面イメージ：WF LOD_パレット番号管理 のパレット番号一覧。
 * 一括出力用のチェックボックスでパレット番号を出力する。
 */

interface SearchCondition {
    palletNo: string;
    category: string;
    inboundDate: string;
    storageLocation: string;
    locationNo: string;
    palletStatuses: string[];
}

const INITIAL_CONDITION: SearchCondition = {
    palletNo: '',
    category: '',
    inboundDate: '',
    storageLocation: '',
    locationNo: '',
    palletStatuses: [],
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const LOD_05_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const gridRef = useRef<ResultGridRef<PalletRow>>(null);
    const [formValues, setFormValues] = useState<SearchCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [rows, setRows] = useState<PalletRow[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [palletStatusOptions, setPalletStatusOptions] = useState<OptionItem[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);

    /** 一覧を取得する */
    const loadRows = async (condition: SearchCondition) => {
        const result = await request(
            'get',
            'api/pallet/list',
            {
                palletNo: condition.palletNo,
                classification: condition.category,
                inboundDate: condition.inboundDate,
                whCd: condition.storageLocation,
                locCd: condition.locationNo,
                palletStatus: (condition.palletStatuses || []).join(','),
            },
            { current: 1, pageSize: 1000 },
            true,
            false
        );
        const apiRows: ApiPallet[] = result?.rows || [];
        setRows(apiRows.map((row) => fromApiPallet(row).row));
    };

    useEffect(() => {
        const load = async () => {
            const [classification, palletStatus, warehouse] = await Promise.all([
                request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                request('post', 'api/common/options', { cmdOptionName: 'bss_pallet_status' }, {}, false, false),
                request('get', 'api/common/wh/options', {}, {}, false, false),
            ]);
            setClassificationOptions(classification?.data || []);
            setPalletStatusOptions(palletStatus?.data || []);
            setWarehouseOptions(warehouse?.data || []);
            await loadRows(INITIAL_CONDITION);
        };
        void load();
    }, [request]);

    /** 選択したパレット番号を出力する */
    const handlePrint = () => {
        const selected = gridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.pallet.select_pallets_to_print', { type: 'warning' });
            return;
        }
        printPalletLabels(
            selected.map((row) => ({
                palletNo: row.palletNo,
                category: row.category,
                storageLocation: row.storageLocation,
                storageLocationName: row.storageLocationName,
                details: row.details,
            }))
        );
    };

    const columnDefs = useMemo<ColDef<PalletRow>[]>(
        () => [
            {
                headerName: 'パレット番号',
                field: 'palletNo',
                width: 180,
                cellRenderer: (params: { data?: PalletRow; value?: string }) => (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => params.data && navigate('/LOD-05-5', { state: { palletNo: params.data.palletNo } })}
                    >
                        {params.value}
                    </span>
                ),
            },
            { headerName: '区分', field: 'category', width: 100 },
            { headerName: '保管場所', field: 'storageLocationName', width: 140 },
            { headerName: 'ロケ番', field: 'locationNo', width: 120 },
            { headerName: '入庫日', field: 'inboundDate', width: 130 },
            { headerName: '担当者', field: 'assigneeName', width: 140 },
            { headerName: '備考', field: 'remark', flex: 1, minWidth: 160 },
        ],
        [navigate]
    );

    return (
        <PageContainer title={'パレット番号一覧'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>検索条件</div>
            <SimpleForm
                key={formVersion}
                sx={formSx.formContainer}
                toolbar={false}
                defaultValues={formValues}
                onSubmit={(values: any) => {
                    const next: SearchCondition = {
                        palletNo: String(values?.palletNo || '').trim(),
                        category: normalizeChoiceValue(values?.category),
                        inboundDate: String(values?.inboundDate || ''),
                        storageLocation: normalizeChoiceValue(values?.storageLocation),
                        locationNo: String(values?.locationNo || '').trim(),
                        palletStatuses: Array.isArray(values?.palletStatuses)
                            ? values.palletStatuses.map((value: any) => normalizeChoiceValue(value)).filter(Boolean)
                            : [],
                    };
                    setFormValues(next);
                    setPage(1);
                    void loadRows(next);
                }}
            >
                <div style={formSx.form2}>
                    <FormInput type={'text'} source="palletNo" label="パレット番号" />
                    <FormInput type={'filter-select'} source="category" label="区分" choices={classificationOptions} />
                    <FormInput type={'input-date'} source="inboundDate" label="入庫日" />
                    <FormInput type={'filter-select'} source="storageLocation" label="保管場所" choices={warehouseOptions} />
                    <FormInput type={'text'} source="locationNo" label="ロケ番" />
                    <FormInput type={'multiple-choice'} source="palletStatuses" label="パレット状態" choices={palletStatusOptions} />
                </div>
                <div style={searchButtonBarStyle}>
                    <button
                        style={outlineButtonStyle}
                        type="button"
                        onClick={() => {
                            setFormValues(INITIAL_CONDITION);
                            setFormVersion((version) => version + 1);
                            setPage(1);
                            void loadRows(INITIAL_CONDITION);
                        }}
                    >
                        クリア
                    </button>
                    <button style={buttonSx.button} type="submit">
                        検索
                    </button>
                </div>
            </SimpleForm>

            <div style={resultSectionTitleStyle}>検索結果一覧</div>
            <ResultGrid<PalletRow>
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
                noRowsShow="該当するパレットがありません。"
                bottomLeft={
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                            戻る
                        </button>
                        <button style={buttonSx.button} type="button" onClick={handlePrint}>
                            パレット番号出力
                        </button>
                    </div>
                }
            />
        </PageContainer>
    );
};

export default LOD_05_1;
