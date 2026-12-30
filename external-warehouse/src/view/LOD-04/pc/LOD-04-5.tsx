import React, { useEffect, useState } from 'react';
import { SimpleForm, useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import FormTicket from '../../../compontent/FormTicket';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx } from '../../../styles/commonSX';
import type { OptionItem } from '../../../utils/palletData';
import {
    findReceivingHistory,
    isProductCategory,
    loadReceivingHistories,
    ReceivingHistory,
    saveReceivingHistories,
} from '../receivingHistoryData';

/**
 * 受入詳細／編集画面（LOD-04-5 / PC）
 *
 * 画面イメージ：WF LOD_受入管理 の受入詳細/編集。
 * 同じファイルで参照モードと編集モードを切り替える。
 * パレット番号が発番済みの受入は編集できない。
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

const LOD_04_5: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();
    const receiptNo = ((location.state || {}) as { receiptNo?: string }).receiptNo || '';
    const editing = ((location.state || {}) as { mode?: string }).mode === 'edit';

    const [row, setRow] = useState<ReceivingHistory | undefined>(() => findReceivingHistory(receiptNo));
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [firstArticle, setFirstArticle] = useState(Boolean(row?.firstArticle));

    useEffect(() => {
        const loaded = findReceivingHistory(receiptNo);
        setRow(loaded);
        setFirstArticle(Boolean(loaded?.firstArticle));
        if (editing && loaded?.palletIssued) {
            notify('notify.receiving.history_not_editable', { type: 'warning' });
            navigate('/LOD-04-5', { state: { receiptNo: loaded.receiptNo }, replace: true });
        }
    }, [editing, navigate, notify, receiptNo]);

    useEffect(() => {
        const loadWarehouses = async () => {
            try {
                const result = await request('get', 'api/common/wh/options', {}, {}, false, false);
                setWarehouseOptions(result?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        void loadWarehouses();
    }, [request]);

    const openDetail = (nextReceiptNo: string) => {
        navigate('/LOD-04-5', { state: { receiptNo: nextReceiptNo } });
    };

    const handleEdit = () => {
        if (!row) {
            return;
        }
        if (row.palletIssued) {
            notify('notify.receiving.history_not_editable', { type: 'warning' });
            return;
        }
        navigate('/LOD-04-5', { state: { receiptNo: row.receiptNo, mode: 'edit' } });
    };

    /** 編集内容を保存する */
    const handleSubmit = (values: any) => {
        if (!row) {
            return;
        }
        const quantity = Number(values?.quantity);
        if (!Number.isFinite(quantity) || quantity < 1) {
            notify('notify.receiving.history_quantity_required', { type: 'warning' });
            return;
        }
        const warehouseCode = normalizeChoiceValue(values?.warehouseCode) || row.warehouseCode;
        const warehouseName = warehouseOptions.find((option) => option.key === warehouseCode)?.value || row.warehouseName;
        const product = isProductCategory(row.itemCategory, row.itemCategoryLabel);
        const next = loadReceivingHistories().map((item) =>
            item.receiptNo === row.receiptNo
                ? {
                      ...item,
                      quantity,
                      lotNo: product ? String(values?.lotNo || '') : '',
                      firstArticle,
                      systemRemark: String(values?.systemRemark || ''),
                      remark1: String(values?.remark1 || ''),
                      remark2: String(values?.remark2 || ''),
                      warehouseCode,
                      warehouseName,
                  }
                : item
        );
        saveReceivingHistories(next);
        notify('notify.receiving.history_updated', { type: 'success' });
        openDetail(row.receiptNo);
    };

    /** 受入を削除する */
    const handleDelete = () => {
        if (!row) {
            return;
        }
        saveReceivingHistories(loadReceivingHistories().filter((item) => item.receiptNo !== row.receiptNo));
        notify('notify.receiving.history_deleted', { type: 'success' });
        navigate('/LOD-04-1');
    };

    const pageTitle = editing ? '受入編集' : '受入詳細';

    if (!row) {
        return (
            <PageContainer title={pageTitle} titleUnderline bottomSpace>
                <div>受入履歴が見つかりません。</div>
                <div style={buttonSx.formActionBar}>
                    <button style={buttonSx.backButton} type="button" onClick={() => navigate('/LOD-04-1')}>
                        戻る
                    </button>
                </div>
            </PageContainer>
        );
    }

    if (!editing) {
        return (
            <PageContainer title={pageTitle} titleUnderline bottomSpace>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <FormTicket structure="left-right" label="受入番号" value={row.receiptNo || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="品目CD" value={row.itemCode || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="品目名" value={row.itemName || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="品目区分" value={row.itemCategoryLabel || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="数量" value={`${row.quantity}個`} sx={ticketSx} />
                    <FormTicket structure="left-right" label="ロット番号" value={row.lotNo || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="受入担当者" value={row.operatorName || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="初物フラグ" value={row.firstArticle ? '初物' : '通常'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="システム備考" value={row.systemRemark || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="備考1" value={row.remark1 || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="備考2" value={row.remark2 || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="保管先倉庫" value={row.warehouseName || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="パレット番号" value={row.palletNo || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="受入日" value={row.receivedAt || '-'} sx={ticketSx} />
                </div>
                <div style={buttonSx.formActionBar}>
                    <button style={buttonSx.backButton} type="button" onClick={() => navigate('/LOD-04-1')}>
                        戻る
                    </button>
                    <button
                        style={row.palletIssued ? buttonSx.disabledButton : buttonSx.button}
                        type="button"
                        onClick={handleEdit}
                        disabled={row.palletIssued}
                    >
                        編集
                    </button>
                </div>
            </PageContainer>
        );
    }

    return (
        <PageContainer title={pageTitle} titleUnderline bottomSpace>
            <SimpleForm
                id="lod-04-5-form"
                sx={formSx.formContainer}
                onSubmit={handleSubmit}
                toolbar={false}
                defaultValues={row}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
                    <FormTicket structure="left-right" label="受入番号" value={row.receiptNo || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="品目CD" value={row.itemCode || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="品目名" value={row.itemName || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="品目区分" value={row.itemCategoryLabel || '-'} sx={ticketSx} />
                    <FormInput type={'number'} source="quantity" label="数量" />
                    <FormInput
                        type={'text'}
                        source="lotNo"
                        label="ロット番号"
                        disabled={!isProductCategory(row.itemCategory, row.itemCategoryLabel)}
                    />
                    <FormTicket structure="left-right" label="受入担当者" value={row.operatorName || '-'} sx={ticketSx} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <FormTicket structure="left-right" label="初物フラグ" value="" sx={ticketSx} />
                        <input
                            type="checkbox"
                            checked={firstArticle}
                            onChange={(event) => setFirstArticle(event.target.checked)}
                        />
                    </div>
                    <FormInput type={'text'} source="systemRemark" label="システム備考" multiline inputHeight={80} />
                    <FormInput type={'text'} source="remark1" label="備考1" multiline inputHeight={80} />
                    <FormInput type={'text'} source="remark2" label="備考2" multiline inputHeight={80} />
                    <FormInput
                        type={'filter-select'}
                        source="warehouseCode"
                        label="保管先倉庫"
                        choices={warehouseOptions}
                    />
                </div>
            </SimpleForm>
            <div style={buttonSx.formActionBar}>
                <button style={buttonSx.backButton} type="button" onClick={() => openDetail(row.receiptNo)}>
                    戻る
                </button>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button style={buttonSx.button} type="button" onClick={handleDelete}>
                        削除
                    </button>
                    <button style={buttonSx.button} type="submit" form="lod-04-5-form">
                        更新
                    </button>
                </div>
            </div>
        </PageContainer>
    );
};

export default LOD_04_5;
