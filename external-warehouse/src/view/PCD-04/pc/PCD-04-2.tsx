import React, { useEffect, useMemo, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { CellValueChangedEvent, ColDef } from 'ag-grid-community';
import { useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx, tableSx } from '../../../styles/commonSX';
import type { OptionItem } from '../../../utils/palletData';
import PCD_99_2 from '../../PCD-99/pc/PCD-99-2';
import type { ItemMaster } from '../../PCD-03/pc/receivingRequestData';

/**
 * 移動依頼(入庫)登録画面（PCD-04-2）
 *
 * 画面イメージ：WF PCD_移動依頼 の移動依頼(入庫)登録。
 * 行田倉庫から外部倉庫への移動依頼を登録する。品目は品目検索 popup から追加する。
 */

interface InboundItem {
    id: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    remark: string;
}

const SOURCE_WH_CD = '10';

const INITIAL_FORM = {
    requestNo: '',
    sourceWarehouse: SOURCE_WH_CD,
    destWarehouse: '',
    desiredDate: '',
    requester: '',
    remark: '',
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const PCD_04_2: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [items, setItems] = useState<InboundItem[]>([]);
    const [itemModalOpen, setItemModalOpen] = useState(false);
    const [formVersion, setFormVersion] = useState(0);

    useEffect(() => {
        const load = async () => {
            const result = await request('get', 'api/common/wh/options', {}, {}, false, false);
            setWarehouseOptions(Array.isArray(result?.data) ? result.data : []);
        };
        void load();
    }, [request]);

    /** 品目検索で選んだ品目を一覧へ足す */
    const handleAddItems = (selected: ItemMaster[]) => {
        setItems((current) => {
            const next = [...current];
            selected.forEach((item) => {
                if (next.some((row) => row.itemCode === item.itemCode)) {
                    return;
                }
                next.push({
                    id: `${item.itemCode}-${next.length + 1}`,
                    itemCode: item.itemCode,
                    itemName: item.itemName,
                    quantity: 1,
                    remark: '',
                });
            });
            return next;
        });
        setItemModalOpen(false);
    };

    /** 入庫数と備考の編集を反映する */
    const handleCellValueChanged = (event: CellValueChangedEvent<InboundItem>) => {
        if (!event.data) {
            return;
        }
        setItems((current) => current.map((row) => (row.id === event.data?.id ? { ...event.data } : row)));
    };

    /** 移動依頼を登録する */
    const handleSubmit = async (values: any) => {
        const destWarehouse = normalizeChoiceValue(values?.destWarehouse);
        if (!destWarehouse) {
            notify('notify.transfer.select_destination', { type: 'warning' });
            return;
        }
        if (items.length === 0) {
            notify('notify.transfer.add_move_items', { type: 'warning' });
            return;
        }
        if (items.some((item) => Number(item.quantity) <= 0)) {
            notify('notify.transfer.move_qty_min', { type: 'warning' });
            return;
        }
        const response = await request(
            'post',
            'api/transfer/request',
            {
                sourceWhCd: SOURCE_WH_CD,
                destWhCd: destWarehouse,
                desiredDate: values?.desiredDate || '',
                requester: values?.requester || '',
                memo: values?.remark || '',
                details: items.map((item) => ({
                    itemCode: item.itemCode,
                    itemName: item.itemName,
                    storageQty: item.quantity,
                    usedQty: item.quantity,
                    lostDamagedQty: 0,
                    disposalQty: 0,
                    palletNo: '',
                    barcode: '',
                })),
            },
            {},
            true,
            false
        );
        if (response?.code >= 200 && response?.code < 300) {
            notify('notify.transfer.registered', { type: 'success', messageArgs: { requestNo: response?.data || '' } });
            setItems([]);
            setFormVersion((version) => version + 1);
            return;
        }
        if (!response?.message && !response?.msg) {
            notify('notify.transfer.register_failed', { type: 'error' });
        }
    };

    const columns = useMemo<ColDef<InboundItem>[]>(
        () => [
            { headerName: '#', valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1, width: 50, cellStyle: { justifyContent: 'center' } },
            { headerName: '品目CD', field: 'itemCode', width: 180 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            { headerName: '入庫数', field: 'quantity', width: 110, editable: true },
            { headerName: '備考', field: 'remark', width: 180, editable: true },
            {
                headerName: '複製',
                width: 90,
                cellRenderer: (params: { data?: InboundItem }) => (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => {
                            if (!params.data) return;
                            setItems((current) => [
                                ...current,
                                { ...params.data!, id: `${params.data!.itemCode}-${Date.now()}` },
                            ]);
                        }}
                    >
                        複製
                    </span>
                ),
            },
            {
                headerName: '削除',
                width: 90,
                cellRenderer: (params: { data?: InboundItem }) => (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => params.data && setItems((current) => current.filter((row) => row.id !== params.data?.id))}
                    >
                        削除
                    </span>
                ),
            },
        ],
        []
    );

    return (
        <PageContainer title={'移動依頼(入庫)登録'} titleUnderline bottomSpace>
            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="基本情報" border={false}>
                <SimpleForm
                    key={formVersion}
                    id="pcd-04-2-form"
                    sx={formSx.formContainer}
                    onSubmit={handleSubmit}
                    toolbar={false}
                    defaultValues={INITIAL_FORM}
                >
                    <div style={formSx.form2}>
                        <FormInput type={'text'} source="requestNo" label="移動依頼番号" readOnly placeholder="未採番" />
                        <FormInput type={'input-date'} source="desiredDate" label="移動希望日" />
                        <FormInput type={'filter-select'} source="sourceWarehouse" label="移動元" choices={warehouseOptions} readOnly />
                        <FormInput type={'filter-select'} source="destWarehouse" label="移動先" choices={warehouseOptions} />
                        <FormInput type={'text'} source="requester" label="依頼者" />
                        <div style={{ gridColumn: '1 / -1' }}>
                            <FormInput type={'text'} source="remark" label="備考" multiline inputHeight={80} />
                        </div>
                    </div>
                </SimpleForm>
            </CustomCard>

            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="品目一覧" border={false}>
                <div style={{ display: 'flex', justifyContent: 'flex-start', margin: '5px 0' }}>
                    <button style={buttonSx.button} type="button" onClick={() => setItemModalOpen(true)}>
                        品目検索
                    </button>
                </div>
                <ResultGrid<InboundItem>
                    columnDefs={columns}
                    rowData={items}
                    page={1}
                    pageSize={Math.max(items.length, 1)}
                    onPageChange={() => undefined}
                    selectionMode="none"
                    editing
                    onCellValueChanged={handleCellValueChanged}
                    noRowsShow="品目が登録されていません。「品目検索」から選択してください。"
                />
            </CustomCard>

            <div style={buttonSx.formActionBar}>
                <button style={buttonSx.backButton} type="button" onClick={() => navigate('/PCD-04-1')}>
                    戻る
                </button>
                <button style={buttonSx.button} type="submit" form="pcd-04-2-form">
                    登録
                </button>
            </div>

            <PCD_99_2 open={itemModalOpen} onClose={() => setItemModalOpen(false)} onAdd={handleAddItems} />
        </PageContainer>
    );
};

export default PCD_04_2;
