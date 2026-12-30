import React, { useMemo } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { useNotify } from 'react-admin';
import { ColDef } from 'ag-grid-community';
import { useLocation, useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import PageContainer from '../../../compontent/PageContainer';
import FormTicket from '../../../compontent/FormTicket';
import ResultGrid from '../../../compontent/ResultGrid';
import { buttonSx, formSx } from '../../../styles/commonSX';
import { ReceivingItem, resolveReceivingRequest } from './receivingRequestData';

/** 表示項目を FormInput のラベル幅・間隔に合わせる */
const ticketSx = {
    gap: '1rem',
    marginTop: '5px',
    alignItems: 'center',
    label: { width: '150px', paddingTop: '5px', marginBottom: 0, flexShrink: 0 },
    input: { marginBottom: 0 },
};

/**
 * 受入依頼詳細画面（PCD-03-3-1）
 *
 * 画面イメージ：WF PCD_受入依頼 の受入依頼詳細（参照モード）。
 * 受入完了の依頼は編集画面へ進めない。
 */

const PCD_03_3_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const requestNo = ((location.state || {}) as { requestNo?: string }).requestNo || '';
    // 一覧から番号が渡されないときは、表示確認用の仮データを出す
    const request = resolveReceivingRequest(requestNo);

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
                valueFormatter: (params) => Number(params.value || 0).toLocaleString(),
                cellStyle: { justifyContent: 'flex-end' },
            },
            { headerName: '備考', field: 'remark', flex: 1, minWidth: 140 },
        ],
        []
    );

    /** 編集画面へ進む。受入完了は編集できない */
    const handleEdit = () => {
        if (!request) {
            return;
        }
        if (request.status === '受入完了') {
            notify('notify.receiving.not_editable', { type: 'warning' });
            return;
        }
        navigate('/PCD-03-3-2', { state: { requestNo: request.requestNo } });
    };

    if (!request) {
        return (
            <PageContainer title={'受入依頼詳細'} titleUnderline bottomSpace>
                <div>受入依頼が見つかりません。</div>
                <div style={buttonSx.formActionBar}>
                    <button style={buttonSx.backButton} type="button" onClick={() => navigate('/PCD-03-1')}>
                        戻る
                    </button>
                </div>
            </PageContainer>
        );
    }

    return (
        <PageContainer title={'受入依頼詳細'} titleUnderline bottomSpace>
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
                    columnDefs={itemColumns}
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
};

export default PCD_03_3_1;
