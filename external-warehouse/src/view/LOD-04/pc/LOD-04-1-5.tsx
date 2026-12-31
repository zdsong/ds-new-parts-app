import React, { useMemo } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { useNotify } from 'react-admin';
import { ColDef } from 'ag-grid-community';
import { useLocation, useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormTicket from '../../../compontent/FormTicket';
import ResultGrid from '../../../compontent/ResultGrid';
import { buttonSx, resultSectionTitleStyle, sectionTitleStyle } from '../../../styles/commonSX';
import { loadReceivingHistories, ReceivingHistory, saveReceivingHistories } from '../receivingHistoryData';

/**
 * 品目振分確認画面（LOD-04-1-5 / PC）
 *
 * 画面イメージ：受入履歴一覧で選んだ受入と保管倉庫を確認する。
 * 振り分け確定で、対象の保管先倉庫を選んだ倉庫へ変える。
 */

interface AllocateState {
    warehouseCode?: string;
    warehouseName?: string;
    receiptNos?: string[];
}

const ticketSx = {
    gap: '1rem',
    marginTop: '5px',
    alignItems: 'center',
    label: { width: '150px', paddingTop: '5px', marginBottom: 0, flexShrink: 0 },
    input: { marginBottom: 0 },
};

/** 受入日は日付だけ出す */
const dateOnly = (value: string) => (value || '').split(' ')[0] || value;

const LOD_04_1_5: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const state = (location.state || {}) as AllocateState;
    const warehouseCode = state.warehouseCode || '';
    const warehouseName = state.warehouseName || '';
    const receiptNos = state.receiptNos || [];

    const rows = useMemo(() => {
        const selected = new Set(receiptNos);
        return loadReceivingHistories().filter((row) => selected.has(row.receiptNo));
    }, [receiptNos]);

    const columnDefs = useMemo<ColDef<ReceivingHistory>[]>(
        () => [
            { headerName: '受入番号', field: 'receiptNo', width: 150 },
            { headerName: '品目CD', field: 'itemCode', width: 180 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            {
                headerName: '数量',
                field: 'quantity',
                width: 90,
                cellStyle: { justifyContent: 'flex-end' },
                valueFormatter: (params: { value?: number }) =>
                    params.value == null ? '' : Number(params.value).toLocaleString('ja-JP'),
            },
            {
                headerName: '受入日',
                field: 'receivedAt',
                width: 140,
                valueFormatter: (params: { value?: string }) => dateOnly(params.value || ''),
            },
        ],
        []
    );

    /** 対象の保管先倉庫を、選んだ倉庫へ変える */
    const handleConfirm = () => {
        if (!warehouseCode || rows.length === 0) {
            notify('notify.receiving.history_missing', { type: 'warning' });
            navigate('/LOD-04-1');
            return;
        }
        const selected = new Set(rows.map((row) => row.receiptNo));
        const next = loadReceivingHistories().map((row) =>
            selected.has(row.receiptNo)
                ? { ...row, warehouseCode, warehouseName: warehouseName || row.warehouseName }
                : row
        );
        saveReceivingHistories(next);
        notify('notify.receiving.allocated', { type: 'success' });
        navigate('/LOD-04-1');
    };

    return (
        <PageContainer title={'品目振分確認'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■保管場所</div>
            <FormTicket structure="left-right" label="保管場所" value={warehouseName || '-'} sx={ticketSx} />

            <div style={resultSectionTitleStyle}>■対象品目</div>
            <div style={{ margin: '0 0 8px', fontSize: '14px' }}>{`対象品目（${rows.length}件）`}</div>
            <ResultGrid<ReceivingHistory>
                columnDefs={columnDefs}
                rowData={rows}
                page={1}
                pageSize={Math.max(rows.length, 1)}
                onPageChange={() => undefined}
                selectionMode="none"
                noRowsShow="対象の受入がありません。"
            />

            <div style={buttonSx.formActionBar}>
                <button style={buttonSx.backButton} type="button" onClick={() => navigate('/LOD-04-1')}>
                    戻る
                </button>
                <button
                    style={rows.length === 0 || !warehouseCode ? buttonSx.disabledButton : buttonSx.button}
                    type="button"
                    onClick={handleConfirm}
                    disabled={rows.length === 0 || !warehouseCode}
                >
                    振り分け確定
                </button>
            </div>
        </PageContainer>
    );
};

export default LOD_04_1_5;
