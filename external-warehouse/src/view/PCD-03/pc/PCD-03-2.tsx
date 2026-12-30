import React, { useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { Box } from '@mui/material';
import { CellValueChangedEvent, ColDef } from 'ag-grid-community';
import { useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import CustomModal from '../../../compontent/CustomModal';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid, { ResultGridRef } from '../../../compontent/ResultGrid';
import { buttonSx, formSx, outlineButtonStyle, searchButtonBarStyle, sectionTitleStyle, tableSx } from '../../../styles/commonSX';
import {
    ITEM_MASTER,
    ItemMaster,
    loadReceivingRequests,
    nextRequestNo,
    nowText,
    ReceivingItem,
    saveReceivingRequests,
    WAREHOUSE_OPTIONS,
} from './receivingRequestData';

/**
 * 受入依頼登録画面（PCD-03-2）
 *
 * 画面イメージ：WF PCD_受入依頼 の受入依頼登録。
 * 品目検索 popup で選んだ品目を一覧へ追加する。
 */

interface RegisterForm {
    requestNo: string;
    warehouse: string;
    plannedDate: string;
    requester: string;
    remark: string;
}

const INITIAL_FORM: RegisterForm = {
    requestNo: '',
    warehouse: '',
    plannedDate: '',
    requester: '佐藤　太郎',
    remark: '',
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const PCD_03_2: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const itemGridRef = useRef<ResultGridRef<ItemMaster>>(null);

    const [deliveryNote, setDeliveryNote] = useState('');
    const [items, setItems] = useState<ReceivingItem[]>([]);
    const [itemModalOpen, setItemModalOpen] = useState(false);
    const [searchVersion, setSearchVersion] = useState(0);
    const [candidates, setCandidates] = useState<ItemMaster[]>(ITEM_MASTER);
    const [searchPage, setSearchPage] = useState(1);

    /** 品目検索を実行する */
    const handleItemSearch = (values: any) => {
        const itemCode = String(values?.itemCode || '').trim();
        const itemName = String(values?.itemName || '').trim();
        setCandidates(
            ITEM_MASTER.filter((item) => {
                if (itemCode && !item.itemCode.includes(itemCode)) {
                    return false;
                }
                if (itemName && !item.itemName.includes(itemName)) {
                    return false;
                }
                return true;
            })
        );
        setSearchPage(1);
    };

    /** 選択した品目を明細へ追加する */
    const handleAddSelectedItems = () => {
        const selected = itemGridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.receiving.select_items', { type: 'warning' });
            return;
        }
        setItems((prev) => {
            const next = [...prev];
            selected.forEach((item) => {
                if (next.some((row) => row.itemCode === item.itemCode)) {
                    return;
                }
                next.push({
                    id: `line-${item.id}-${Date.now()}-${next.length}`,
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

    /** 明細を複製する */
    const handleCopyItem = (row: ReceivingItem) => {
        setItems((prev) => [
            ...prev,
            { ...row, id: `line-copy-${Date.now()}-${prev.length}` },
        ]);
    };

    /** 明細を削除する */
    const handleRemoveItem = (id: string) => {
        setItems((prev) => prev.filter((item) => item.id !== id));
    };

    /** 明細の数量・備考を更新する */
    const handleCellValueChanged = (event: CellValueChangedEvent<ReceivingItem>) => {
        const field = event.colDef.field as keyof ReceivingItem | undefined;
        if (!field || !event.data) {
            return;
        }
        const nextValue = field === 'quantity' ? Number(event.newValue) || 0 : String(event.newValue ?? '');
        setItems((prev) => prev.map((item) => (item.id === event.data!.id ? { ...item, [field]: nextValue } : item)));
        if (field === 'quantity' && Number(nextValue) < 0) {
            notify('notify.common.non_negative_number', { type: 'warning' });
        }
    };

    /** 受入依頼を仮登録する */
    const handleSubmit = (values: any) => {
        const warehouse = normalizeChoiceValue(values?.warehouse);
        const plannedDate = String(values?.plannedDate || '').trim();
        if (!warehouse) {
            notify('notify.receiving.warehouse_required', { type: 'warning' });
            return;
        }
        if (!plannedDate) {
            notify('notify.receiving.date_required', { type: 'warning' });
            return;
        }
        if (items.length === 0) {
            notify('notify.receiving.items_required', { type: 'warning' });
            return;
        }
        if (items.some((item) => item.quantity < 1)) {
            notify('notify.receiving.quantity_required', { type: 'warning' });
            return;
        }

        const rows = loadReceivingRequests();
        const requestNo = nextRequestNo(rows);
        const stamp = nowText();
        rows.unshift({
            id: `req-${Date.now()}`,
            requestNo,
            warehouse,
            plannedDate,
            status: '未対応',
            requester: INITIAL_FORM.requester,
            deliveryNote,
            remark: String(values?.remark || ''),
            registeredAt: stamp,
            updatedAt: stamp,
            items: items.map((item) => ({ ...item })),
        });
        saveReceivingRequests(rows);
        notify('notify.receiving.registered', { type: 'success', messageArgs: { requestNo } });
        navigate('/PCD-03-1');
    };

    const itemColumns = useMemo<ColDef<ReceivingItem>[]>(
        () => [
            {
                headerName: 'No',
                width: 70,
                valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
                cellStyle: { justifyContent: 'center' },
            },
            { headerName: '品目CD', field: 'itemCode', width: 180 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 160 },
            {
                headerName: '入庫数',
                field: 'quantity',
                width: 110,
                editable: true,
                singleClickEdit: true,
                cellEditor: 'agNumberCellEditor',
                cellEditorParams: { min: 0 },
                cellStyle: { justifyContent: 'flex-end' },
            },
            { headerName: '備考', field: 'remark', flex: 1, minWidth: 140, editable: true, singleClickEdit: true },
            {
                headerName: '複製',
                width: 80,
                cellStyle: { justifyContent: 'center' },
                cellRenderer: (params: { data?: ReceivingItem }) => (
                    <span style={tableSx.linkFontColumn as React.CSSProperties} onClick={() => params.data && handleCopyItem(params.data)}>
                        複製
                    </span>
                ),
            },
            {
                headerName: '削除',
                width: 80,
                cellStyle: { justifyContent: 'center' },
                cellRenderer: (params: { data?: ReceivingItem }) => (
                    <span style={tableSx.linkFontColumn as React.CSSProperties} onClick={() => params.data && handleRemoveItem(params.data.id)}>
                        削除
                    </span>
                ),
            },
        ],
        []
    );

    const searchColumns = useMemo<ColDef<ItemMaster>[]>(
        () => [
            { headerName: '品目CD', field: 'itemCode', width: 200 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
        ],
        []
    );

    return (
        <PageContainer title={'受入依頼登録'} titleUnderline bottomSpace>
            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="受入依頼情報" border={false}>
                <SimpleForm
                    id="pcd-03-2-form"
                    sx={formSx.formContainer}
                    onSubmit={handleSubmit}
                    toolbar={false}
                    defaultValues={INITIAL_FORM}
                >
                    <div style={formSx.form2}>
                        <FormInput type={'text'} source="requestNo" label="受入依頼番号" readOnly placeholder="未採番" />
                        <div />
                        <FormInput
                            type={'filter-select'}
                            source="warehouse"
                            label="受入倉庫"
                            choices={WAREHOUSE_OPTIONS}
                            placeholder="選択してください"
                        />
                        <FormInput type={'input-date'} source="plannedDate" label="納品予定日" />
                        <FormInput type={'text'} source="requester" label="依頼者" readOnly />
                        <div />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span>納品書(PDF)</span>
                            <span>{deliveryNote || '未添付'}</span>
                            <button style={buttonSx.button} type="button" onClick={() => fileInputRef.current?.click()}>
                                ファイル選択
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".pdf"
                                style={{ display: 'none' }}
                                onChange={(event) => setDeliveryNote(event.target.files?.[0]?.name || '')}
                            />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <FormInput type={'text'} source="remark" label="連絡事項" multiline inputHeight={80} />
                        </div>
                    </div>
                </SimpleForm>
            </CustomCard>

            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="品目一覧" border={false}>
                <div style={{ display: 'flex', justifyContent: 'flex-start', margin: '5px 0' }}>
                    <button
                        style={buttonSx.button}
                        type="button"
                        onClick={() => {
                            setSearchVersion((version) => version + 1);
                            setCandidates(ITEM_MASTER);
                            setSearchPage(1);
                            setItemModalOpen(true);
                        }}
                    >
                        品目検索
                    </button>
                </div>
                <ResultGrid<ReceivingItem>
                    columnDefs={itemColumns}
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
                <button style={buttonSx.backButton} type="button" onClick={() => navigate('/PCD-03-1')}>
                    戻る
                </button>
                <button style={buttonSx.button} type="submit" form="pcd-03-2-form">
                    登録
                </button>
            </div>

            <CustomModal
                open={itemModalOpen}
                onClose={() => setItemModalOpen(false)}
                title="品目検索"
                maxWidth="lg"
                actions={[
                    { label: '閉じる', onClick: () => setItemModalOpen(false), variant: 'outlined' },
                    { label: '選択した品目を追加', onClick: handleAddSelectedItems, variant: 'contained' },
                ]}
            >
                <Box sx={{ px: 2, pb: 1 }}>
                    <div style={sectionTitleStyle}>検索条件</div>
                    <SimpleForm
                        key={searchVersion}
                        sx={formSx.formContainer}
                        onSubmit={handleItemSearch}
                        toolbar={false}
                        defaultValues={{ itemCode: '', itemName: '' }}
                    >
                        <div style={formSx.form2}>
                            <FormInput type={'text'} source="itemCode" label="品目CD" />
                            <FormInput type={'text'} source="itemName" label="品目名" />
                        </div>
                        <div style={searchButtonBarStyle}>
                            <button
                                style={outlineButtonStyle}
                                type="button"
                                onClick={() => {
                                    setSearchVersion((version) => version + 1);
                                    setCandidates(ITEM_MASTER);
                                    setSearchPage(1);
                                }}
                            >
                                クリア
                            </button>
                            <button style={buttonSx.button} type="submit">
                                検索
                            </button>
                        </div>
                    </SimpleForm>
                    <ResultGrid<ItemMaster>
                        ref={itemGridRef}
                        columnDefs={searchColumns}
                        rowData={candidates}
                        page={searchPage}
                        pageSize={10}
                        onPageChange={setSearchPage}
                        showResultSummary
                        showBottomPagination
                        selectionMode="multiple"
                        noRowsShow="該当する品目がありません。"
                    />
                </Box>
            </CustomModal>
        </PageContainer>
    );
};

export default PCD_03_2;
