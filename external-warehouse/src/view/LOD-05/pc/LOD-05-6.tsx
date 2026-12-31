import React, { useMemo, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { useNotify } from 'react-admin';
import { ColDef } from 'ag-grid-community';
import { useLocation, useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import ResultGrid from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, resultSectionTitleStyle } from '../../../styles/commonSX';
import { toApiDetail } from '../../../utils/palletData';
import type { PalletDetailItem } from '../../../utils/palletData';
import { loadReceivingHistories, ReceivingHistory, saveReceivingHistories } from '../../LOD-04/receivingHistoryData';

/**
 * パレット番号発番確認画面（LOD-05-6 / PC）
 *
 * 画面イメージ：発番画面で選んだ受入を確認し、発番確定でパレット番号を採番する。
 * 受入 1 件ごとにパレットを 1 つ発番する。
 */

interface IssueState {
    receiptNos?: string[];
}

/** 受入日は日付だけ出す */
const dateOnly = (value: string) => (value || '').split(' ')[0] || value;

/** 受入履歴から積載明細を作る */
const toIssueDetail = (row: ReceivingHistory): PalletDetailItem => ({
    id: row.id,
    palletSubNo: '',
    zoneCd: '',
    locCd: '',
    itemCode: row.itemCode,
    itemName: row.itemName,
    storageCapacity: '',
    quantity: row.quantity,
    remark: '',
    palletStatus: 'create',
    usableFlag: '0',
    printedFlg: '0',
    firstOfSeasonFlg: row.firstArticle ? '1' : '0',
    sysMemo: row.systemRemark,
    memo1: row.remark1,
    memo2: row.remark2,
    inboundDate: dateOnly(row.receivedAt),
    barcode: '',
    createdAt: '',
    createdBy: '',
    updatedAt: '',
    updatedBy: '',
});

const LOD_05_6: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();
    const state = (location.state || {}) as IssueState;
    const receiptNos = state.receiptNos || [];
    const [issuing, setIssuing] = useState(false);

    const rows = useMemo(() => {
        const selected = new Set(receiptNos);
        return loadReceivingHistories().filter((row) => selected.has(row.receiptNo) && !row.palletIssued);
    }, [receiptNos]);

    const columnDefs = useMemo<ColDef<ReceivingHistory>[]>(
        () => [
            { headerName: '受入番号', field: 'receiptNo', width: 150 },
            { headerName: '品目区分', field: 'itemCategoryLabel', width: 110 },
            { headerName: '倉庫', field: 'warehouseName', width: 140 },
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
            {
                headerName: '受入日',
                field: 'receivedAt',
                width: 140,
                valueFormatter: (params: { value?: string }) => dateOnly(params.value || ''),
            },
        ],
        []
    );

    /** 対象の受入ごとにパレット番号を発番する */
    const handleConfirm = async () => {
        if (rows.length === 0) {
            notify('notify.pallet.issue_targets_missing', { type: 'warning' });
            navigate('/LOD-05-3');
            return;
        }
        setIssuing(true);
        const issued = new Map<string, string>();
        try {
            for (const row of rows) {
                const result = await request(
                    'post',
                    'api/pallet',
                    {
                        classification: row.itemCategory,
                        whCd: row.warehouseCode,
                        details: [toApiDetail(toIssueDetail(row))],
                    },
                    {},
                    true,
                    false
                );
                if (result?.code !== 200 || !result?.palletNo) {
                    if (!result?.message && !result?.msg) {
                        notify('notify.pallet.issue_failed', { type: 'error' });
                    }
                    break;
                }
                issued.set(row.receiptNo, String(result.palletNo));
            }
        } finally {
            if (issued.size > 0) {
                const next = loadReceivingHistories().map((row) =>
                    issued.has(row.receiptNo)
                        ? { ...row, palletIssued: true, palletNo: issued.get(row.receiptNo) || row.palletNo }
                        : row
                );
                saveReceivingHistories(next);
            }
            setIssuing(false);
        }
        if (issued.size === 0) {
            return;
        }
        notify('notify.pallet.issued_count', { type: 'success', messageArgs: { count: issued.size } });
        if (issued.size === rows.length) {
            navigate('/LOD-05-3');
        }
    };

    return (
        <PageContainer title={'パレット番号発番確認'} titleUnderline bottomSpace>
            <div style={resultSectionTitleStyle}>■対象品目</div>
            <div style={countStyle}>{`対象品目（${rows.length}件）`}</div>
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
                <button style={buttonSx.backButton} type="button" onClick={() => navigate('/LOD-05-3')}>
                    戻る
                </button>
                <button
                    style={rows.length === 0 || issuing ? buttonSx.disabledButton : buttonSx.button}
                    type="button"
                    onClick={() => void handleConfirm()}
                    disabled={rows.length === 0 || issuing}
                >
                    発番確定
                </button>
            </div>
        </PageContainer>
    );
};

const countStyle: React.CSSProperties = {
    margin: '0 0 8px',
    fontSize: '14px',
};

export default LOD_05_6;
