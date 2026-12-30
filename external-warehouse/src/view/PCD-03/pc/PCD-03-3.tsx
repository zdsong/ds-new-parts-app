import React, { useEffect, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { Box } from '@mui/material';
import { CellValueChangedEvent, ColDef } from 'ag-grid-community';
import { useLocation, useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import CustomModal from '../../../compontent/CustomModal';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import FormTicket from '../../../compontent/FormTicket';
import ResultGrid, { ResultGridRef } from '../../../compontent/ResultGrid';
import { buttonSx, formSx, outlineButtonStyle, searchButtonBarStyle, sectionTitleStyle, tableSx } from '../../../styles/commonSX';
import {
    resolveReceivingRequest,
    ITEM_MASTER,
    ItemMaster,
    loadReceivingRequests,
    nowText,
    ReceivingItem,
    ReceivingRequest,
    saveReceivingRequests,
    WAREHOUSE_OPTIONS,
} from './receivingRequestData';

/**
 * 受入依頼詳細／編集画面（PCD-03-3）
 *
 * 画面イメージ：WF PCD_受入依頼 の受入依頼詳細/編集。
 * 同じファイルで参照モードと編集モードを切り替える。
 * 受入完了の依頼は編集できない。
 */

/**
 * 表示項目を FormInput のラベル幅・間隔に合わせる。
 * FormTicket 既定の間隔（2rem）だと、入力欄の開始位置とずれる。
 */
const ticketSx = {
    gap: '1rem',
    marginTop: '5px',
    alignItems: 'center',
    label: { width: '150px', paddingTop: '5px', marginBottom: 0, flexShrink: 0 },
    input: { marginBottom: 0 },
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

const PCD_03_3: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const requestNo = ((location.state || {}) as { requestNo?: string }).requestNo || '';
    // 同じルートのまま、画面内の指定で編集モードにする
    const editing = ((location.state || {}) as { mode?: string }).mode === 'edit';
    const fileInputRef = useRef<HTMLInputElement>(null);
    const itemGridRef = useRef<ResultGridRef<ItemMaster>>(null);

    // 一覧から番号が渡されないときは、表示確認用の仮データを出す
    const [request, setRequest] = useState<ReceivingRequest | undefined>(() => resolveReceivingRequest(requestNo));
    const [deliveryNote, setDeliveryNote] = useState(request?.deliveryNote || '');
    const [items, setItems] = useState<ReceivingItem[]>(request?.items.map((item) => ({ ...item })) || []);
    const [itemModalOpen, setItemModalOpen] = useState(false);
    const [searchVersion, setSearchVersion] = useState(0);
    const [candidates, setCandidates] = useState<ItemMaster[]>(ITEM_MASTER);
    const [searchPage, setSearchPage] = useState(1);

    useEffect(() => {
        const loaded = resolveReceivingRequest(requestNo);
        setRequest(loaded);
        setDeliveryNote(loaded?.deliveryNote || '');
        setItems(loaded?.items.map((item) => ({ ...item })) || []);
        if (editing && loaded?.status === '受入完了') {
            notify('notify.receiving.not_editable', { type: 'warning' });
            navigate('/PCD-03-3', { state: { requestNo: loaded.requestNo }, replace: true });
        }
    }, [editing, navigate, notify, requestNo]);

    /** 詳細画面へ戻す */
    const openDetail = (nextRequestNo: string) => {
        navigate('/PCD-03-3', { state: { requestNo: nextRequestNo } });
    };

    /** 編集モードへ進む。受入完了は編集できない */
    const handleEdit = () => {
        if (!request) {
            return;
        }
        if (request.status === '受入完了') {
            notify('notify.receiving.not_editable', { type: 'warning' });
            return;
        }
        navigate('/PCD-03-3', { state: { requestNo: request.requestNo, mode: 'edit' } });
    };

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

    /** 明細の数量・備考を更新する */
    const handleCellValueChanged = (event: CellValueChangedEvent<ReceivingItem>) => {
        const field = event.colDef.field as keyof ReceivingItem | undefined;
        if (!field || !event.data) {
            return;
        }
        const nextValue = field === 'quantity' ? Number(event.newValue) || 0 : String(event.newValue ?? '');
        setItems((prev) => prev.map((item) => (item.id === event.data!.id ? { ...item, [field]: nextValue } : item)));
    };

    /** 受入依頼を仮更新する */
    const handleSubmit = (values: any) => {
        if (!request) {
            return;
        }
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

        const rows = loadReceivingRequests().map((row) =>
            row.requestNo === request.requestNo
                ? {
                      ...row,
                      warehouse,
                      plannedDate,
                      deliveryNote,
                      remark: String(values?.remark || ''),
                      updatedAt: nowText(),
                      items: items.map((item) => ({ ...item })),
                  }
                : row
        );
        saveReceivingRequests(rows);
        notify('notify.receiving.updated', { type: 'success' });
        openDetail(request.requestNo);
    };

    const detailColumns = useMemo<ColDef<ReceivingItem>[]>(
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
                valueFormatter: (params) => Number(params.value || 0).toLocaleString(),
                cellStyle: { justifyContent: 'flex-end' },
            },
            { headerName: '備考', field: 'remark', flex: 1, minWidth: 140 },
        ],
        []
    );

    const editColumns = useMemo<ColDef<ReceivingItem>[]>(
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
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() =>
                            params.data &&
                            setItems((prev) => [...prev, { ...params.data!, id: `line-copy-${Date.now()}-${prev.length}` }])
                        }
                    >
                        複製
                    </span>
                ),
            },
            {
                headerName: '削除',
                width: 80,
                cellStyle: { justifyContent: 'center' },
                cellRenderer: (params: { data?: ReceivingItem }) => (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => params.data && setItems((prev) => prev.filter((item) => item.id !== params.data!.id))}
                    >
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

    const pageTitle = editing ? '受入依頼編集' : '受入依頼詳細';

    if (!request) {
        return (
            <PageContainer title={pageTitle} titleUnderline bottomSpace>
                <div>受入依頼が見つかりません。</div>
                <div style={buttonSx.formActionBar}>
                    <button style={buttonSx.backButton} type="button" onClick={() => navigate('/PCD-03-1')}>
                        戻る
                    </button>
                </div>
            </PageContainer>
        );
    }

    if (!editing) {
        return (
            <PageContainer title={pageTitle} titleUnderline bottomSpace>
                {/* 上段は WF の受入依頼詳細と同じ並び。表示だけの項目は FormTicket を使う */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <FormTicket structure="left-right" label="受入依頼番号" value={request.requestNo || '-'} sx={ticketSx} />
                    <div style={formSx.form2}>
                        <FormTicket structure="left-right" label="受入倉庫" value={request.warehouse || '-'} sx={ticketSx} />
                        <FormTicket structure="left-right" label="納品予定日" value={request.plannedDate || '-'} sx={ticketSx} />
                    </div>
                    <FormTicket structure="left-right" label="ステータス" value={request.status || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="依頼者" value={request.requester || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="納品書(PDF)" value={request.deliveryNote || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="連絡事項" value={request.remark || '-'} sx={ticketSx} />
                </div>

                <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="品目一覧" border={false}>
                    <ResultGrid<ReceivingItem>
                        columnDefs={detailColumns}
                        rowData={request.items}
                        page={1}
                        pageSize={Math.max(request.items.length, 1)}
                        onPageChange={() => undefined}
                        selectionMode="none"
                        noRowsShow="品目が登録されていません。"
                    />
                </CustomCard>

                {/* 登録日時・更新日時は品目一覧の下、右寄せで出す */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
                    <div style={{ width: '360px' }}>
                        <FormTicket structure="left-right" label="登録日時" value={request.registeredAt || '-'} sx={ticketSx} />
                    </div>
                    <div style={{ width: '360px' }}>
                        <FormTicket structure="left-right" label="更新日時" value={request.updatedAt || '-'} sx={ticketSx} />
                    </div>
                </div>

                <div style={buttonSx.formActionBar}>
                    <button style={buttonSx.backButton} type="button" onClick={() => navigate('/PCD-03-1')}>
                        戻る
                    </button>
                    <button
                        style={request.status === '受入完了' ? buttonSx.disabledButton : buttonSx.button}
                        type="button"
                        onClick={handleEdit}
                        disabled={request.status === '受入完了'}
                    >
                        編集
                    </button>
                </div>
            </PageContainer>
        );
    }

    return (
        <PageContainer title={pageTitle} titleUnderline bottomSpace>
            {/* 上段は WF の編集画面と同じ並び。入力欄が無い項目は FormTicket を使う */}
            <SimpleForm
                id="pcd-03-3-form"
                sx={formSx.formContainer}
                onSubmit={handleSubmit}
                toolbar={false}
                defaultValues={request}
            >
                <div style={{ ...formSx.form2, width: '100%' }}>
                    <FormTicket structure="left-right" label="受入依頼番号" value={request.requestNo || '-'} sx={ticketSx} />
                    <div />
                    <FormInput
                        type={'filter-select'}
                        source="warehouse"
                        label="受入倉庫"
                        choices={WAREHOUSE_OPTIONS}
                        placeholder="選択してください"
                    />
                    <FormInput type={'input-date'} source="plannedDate" label="納品予定日" />
                    <FormTicket structure="left-right" label="依頼者" value={request.requester || '-'} sx={ticketSx} />
                    <div />
                    <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <FormTicket
                            structure="left-right"
                            label="納品書(PDF)"
                            value={deliveryNote || '-'}
                            sx={{ ...ticketSx, width: 'max-content', input: { ...ticketSx.input, flex: 'none' } }}
                        />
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
                        <FormInput
                            type={'text'}
                            source="remark"
                            label="連絡事項"
                            multiline
                            inputHeight={80}
                            sx={{ width: '100%', input: { width: '100%' } }}
                        />
                    </div>
                </div>
            </SimpleForm>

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
                    columnDefs={editColumns}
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
                <button
                    style={buttonSx.backButton}
                    type="button"
                    onClick={() => openDetail(request.requestNo)}
                >
                    戻る
                </button>
                <button style={buttonSx.button} type="submit" form="pcd-03-3-form">
                    更新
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

export default PCD_03_3;
