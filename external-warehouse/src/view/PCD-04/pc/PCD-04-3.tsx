import React, { useCallback, useEffect, useMemo, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { CellValueChangedEvent, ColDef } from 'ag-grid-community';
import { useLocation, useNavigate } from 'react-router-dom';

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
 * 移動依頼(入庫)詳細／編集画面（PCD-04-3）
 *
 * 画面イメージ：WF PCD_移動依頼 の移動依頼(入庫)詳細/編集。
 * 同じファイルで参照モードと編集モードを切り替える。
 * パレット番号が発番された依頼は編集できない。
 */

interface InboundDetailItem {
    id: string;
    detailNo?: number;
    itemCode: string;
    itemName: string;
    quantity: number;
    remark: string;
    palletNo: string;
    version?: number;
}

interface DetailState {
    requestNo?: string;
    mode?: 'edit';
}

const PCD_04_3: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();
    const state = (location.state || {}) as DetailState;
    const requestNo = state.requestNo || '';

    const [editing, setEditing] = useState(state.mode === 'edit');
    const [statusCode, setStatusCode] = useState('');
    const [headerVersion, setHeaderVersion] = useState<number | null>(null);
    const [sourceWhCd, setSourceWhCd] = useState('10');
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [formData, setFormData] = useState({
        requestNo,
        status: '',
        sourceWarehouse: '',
        destWarehouse: '',
        desiredDate: '',
        requester: '',
        remark: '',
        registeredAt: '',
        updatedAt: '',
    });
    const [formVersion, setFormVersion] = useState(0);
    const [details, setDetails] = useState<InboundDetailItem[]>([]);
    const [itemModalOpen, setItemModalOpen] = useState(false);

    const editable = statusCode === 'TF';

    const applyDetail = useCallback((detail: any) => {
        setStatusCode(detail.status || '');
        setHeaderVersion(detail.version ?? null);
        setSourceWhCd(detail.sourceWhCd || '10');
        setFormData({
            requestNo: detail.requestNo || requestNo,
            status: detail.statusLabel || detail.status || '',
            sourceWarehouse: detail.sourceWhCd || '',
            destWarehouse: detail.destWhCd || '',
            desiredDate: detail.desiredDate || '',
            requester: detail.requester || '',
            remark: detail.memo || '',
            registeredAt: detail.registeredDate || detail.requestDate || '',
            updatedAt: detail.updatedAt || '',
        });
        const lines = Array.isArray(detail.details) ? detail.details : [];
        setDetails(
            lines.map((line: any, index: number) => ({
                id: String(line.detailNo ?? `line-${index + 1}`),
                detailNo: line.detailNo,
                itemCode: line.itemCode || '',
                itemName: line.itemName || '',
                quantity: Number(line.usedQty ?? 0),
                remark: '',
                palletNo: line.palletNo || '',
                version: line.version,
            }))
        );
        setFormVersion((version) => version + 1);
    }, [requestNo]);

    useEffect(() => {
        const load = async () => {
            const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
            setWarehouseOptions(Array.isArray(warehouse?.data) ? warehouse.data : []);
            if (!requestNo) {
                notify('notify.transfer.request_no_missing', { type: 'warning' });
                return;
            }
            const result = await request('get', 'api/transfer/detail', {}, { requestNo }, true, false);
            if (result?.data) {
                applyDetail(result.data);
            }
        };
        void load();
    }, [applyDetail, request, requestNo]);

    /** 品目検索で選んだ品目を一覧へ足す */
    const handleAddItems = (selected: ItemMaster[]) => {
        setDetails((current) => {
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
                    palletNo: '',
                });
            });
            return next;
        });
        setItemModalOpen(false);
    };

    const handleCellValueChanged = (event: CellValueChangedEvent<InboundDetailItem>) => {
        if (!event.data) {
            return;
        }
        setDetails((current) => current.map((row) => (row.id === event.data?.id ? { ...event.data } : row)));
    };

    /** 編集内容を更新する */
    const handleUpdate = async (values: any) => {
        if (!editable) {
            notify('notify.transfer.status_not_editable', { type: 'warning' });
            return;
        }
        const destWarehouse = values?.destWarehouse && typeof values.destWarehouse === 'object'
            ? values.destWarehouse.key
            : values?.destWarehouse;
        const response = await request(
            'post',
            'api/transfer/update',
            {
                requestNo,
                version: headerVersion,
                sourceWhCd,
                destWhCd: destWarehouse || formData.destWarehouse,
                desiredDate: values?.desiredDate || '',
                requester: values?.requester || '',
                memo: values?.remark || '',
                details: details.map((detail) => ({
                    detailNo: detail.detailNo ?? null,
                    itemCode: detail.itemCode,
                    itemName: detail.itemName,
                    storageQty: detail.quantity,
                    usedQty: detail.quantity,
                    lostDamagedQty: 0,
                    disposalQty: 0,
                    palletNo: detail.palletNo,
                    barcode: '',
                    version: detail.version ?? null,
                })),
            },
            {},
            true,
            false
        );
        if (response?.code >= 200 && response?.code < 300) {
            notify('notify.transfer.updated', { type: 'success' });
            const refreshed = await request('get', 'api/transfer/detail', {}, { requestNo }, false, false);
            if (refreshed?.data) {
                applyDetail(refreshed.data);
            }
            setEditing(false);
            return;
        }
        if (!response?.message && !response?.msg) {
            notify('notify.transfer.update_failed', { type: 'error' });
        }
    };

    const columns = useMemo<ColDef<InboundDetailItem>[]>(
        () => [
            { headerName: '#', valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1, width: 50, cellStyle: { justifyContent: 'center' } },
            { headerName: '品目CD', field: 'itemCode', width: 180 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            { headerName: '入庫数', field: 'quantity', width: 110, editable: editing },
            { headerName: '備考', field: 'remark', width: 180, editable: editing },
            ...(editing
                ? [
                    {
                        headerName: '複製',
                        width: 90,
                        cellRenderer: (params: { data?: InboundDetailItem }) => (
                            <span
                                style={tableSx.linkFontColumn as React.CSSProperties}
                                onClick={() => {
                                    if (!params.data) return;
                                    setDetails((current) => [
                                        ...current,
                                        { ...params.data!, id: `${params.data!.itemCode}-${Date.now()}`, detailNo: undefined },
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
                        cellRenderer: (params: { data?: InboundDetailItem }) => (
                            <span
                                style={tableSx.linkFontColumn as React.CSSProperties}
                                onClick={() => params.data && setDetails((current) => current.filter((row) => row.id !== params.data?.id))}
                            >
                                削除
                            </span>
                        ),
                    },
                ]
                : []),
        ],
        [editing]
    );

    return (
        <PageContainer title={editing ? '移動依頼(入庫)編集' : '移動依頼(入庫)詳細'} titleUnderline bottomSpace>
            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="基本情報" border={false}>
                <SimpleForm
                    key={formVersion}
                    id="pcd-04-3-form"
                    sx={formSx.formContainer}
                    onSubmit={handleUpdate}
                    toolbar={false}
                    defaultValues={formData}
                >
                    <div style={formSx.form2}>
                        <FormInput type={'text'} source="requestNo" label="移動依頼番号" readOnly />
                        <FormInput type={'text'} source="status" label="ステータス" readOnly />
                        <FormInput type={'filter-select'} source="sourceWarehouse" label="移動元" choices={warehouseOptions} readOnly />
                        <FormInput type={'filter-select'} source="destWarehouse" label="移動先" choices={warehouseOptions} readOnly={!editing} />
                        <FormInput type={'input-date'} source="desiredDate" label="移動希望日" readOnly={!editing} />
                        <FormInput type={'text'} source="requester" label="依頼者" readOnly={!editing} />
                        <div style={{ gridColumn: '1 / -1' }}>
                            <FormInput type={'text'} source="remark" label="備考" multiline inputHeight={80} readOnly={!editing} />
                        </div>
                        <FormInput type={'text'} source="registeredAt" label="登録日時" readOnly />
                        <FormInput type={'text'} source="updatedAt" label="更新日時" readOnly />
                    </div>
                </SimpleForm>
            </CustomCard>

            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="品目一覧" border={false}>
                {editing && (
                    <div style={{ display: 'flex', justifyContent: 'flex-start', margin: '5px 0' }}>
                        <button style={buttonSx.button} type="button" onClick={() => setItemModalOpen(true)}>
                            品目検索
                        </button>
                    </div>
                )}
                <ResultGrid<InboundDetailItem>
                    columnDefs={columns}
                    rowData={details}
                    page={1}
                    pageSize={Math.max(details.length, 1)}
                    onPageChange={() => undefined}
                    selectionMode="none"
                    editing={editing}
                    onCellValueChanged={handleCellValueChanged}
                    noRowsShow="品目がありません。"
                />
            </CustomCard>

            <div style={buttonSx.formActionBar}>
                <button style={buttonSx.backButton} type="button" onClick={() => navigate('/PCD-04-1')}>
                    戻る
                </button>
                {editing ? (
                    <button style={buttonSx.button} type="submit" form="pcd-04-3-form">
                        更新
                    </button>
                ) : (
                    <button
                        style={buttonSx.button}
                        type="button"
                        disabled={!editable}
                        onClick={() => setEditing(true)}
                    >
                        編集
                    </button>
                )}
            </div>

            <PCD_99_2 open={itemModalOpen} onClose={() => setItemModalOpen(false)} onAdd={handleAddItems} />
        </PageContainer>
    );
};

export default PCD_04_3;
