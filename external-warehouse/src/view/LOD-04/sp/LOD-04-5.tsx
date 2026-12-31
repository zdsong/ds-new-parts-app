import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm, useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';

import FormInput from '../../../compontent/FormInput';
import SpQuantityInput from '../../../compontent/SpQuantityInput';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import { normalizeChoiceValue } from '../../../utils/palletData';
import type { OptionItem } from '../../../utils/palletData';
import {
    findReceivingHistory,
    isProductCategory,
    loadReceivingHistories,
    ReceivingHistory,
    saveReceivingHistories,
} from '../receivingHistoryData';

/**
 * 受入詳細／編集画面（LOD-04-5 / SP）
 *
 * 画面イメージ：WF LOD_受入管理 の受入詳細/編集。
 * 同じファイルで参照モードと編集モードを切り替える。
 * パレット番号が発番済みの受入は編集できない。
 * 未発番の受入詳細では、見出しの下にパレット番号発番を出す。
 */

const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

const noteStyle: React.CSSProperties = {
    marginLeft: '8px',
    color: '#5f5f5f',
    fontSize: '12px',
    fontWeight: 400,
};

const LOD_04_5: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();
    const receiptNo = ((location.state || {}) as { receiptNo?: string }).receiptNo || '';
    const editing = ((location.state || {}) as { mode?: string }).mode === 'edit';

    const [row, setRow] = useState<ReceivingHistory | undefined>(() => findReceivingHistory(receiptNo));
    const [formKey, setFormKey] = useState(0);
    const [quantity, setQuantity] = useState(row?.quantity || 0);
    const [firstArticle, setFirstArticle] = useState(Boolean(row?.firstArticle));
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);

    useEffect(() => {
        const loaded = findReceivingHistory(receiptNo);
        setRow(loaded);
        setQuantity(loaded?.quantity || 0);
        setFirstArticle(Boolean(loaded?.firstArticle));
        setFormKey((key) => key + 1);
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

    /** パレット番号発番へ進む */
    const openPalletIssue = () => {
        if (!row) {
            return;
        }
        navigate('/SP301', {
            state: {
                category: row.itemCategory,
                details: [{ itemCode: row.itemCode, itemName: row.itemName, quantity: row.quantity }],
                pallet: {
                    quantity: row.quantity,
                    storageLocation: row.warehouseCode,
                    firstArticle: row.firstArticle,
                    systemRemark: row.systemRemark,
                    remark: row.remark1,
                    memo2: row.remark2,
                },
            },
        });
    };

    if (!row) {
        return (
            <Box sx={spSx.page}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>{editing ? '受入編集' : '受入詳細'}</label>
                </Box>
                <div style={spSx.empty}>受入履歴が見つかりません。</div>
                <Box sx={spSx.bottomActionBar}>
                    <button type="button" style={spSx.secondaryButton} onClick={() => navigate('/Top')}>
                        TOPへ戻る
                    </button>
                </Box>
            </Box>
        );
    }

    const product = isProductCategory(row.itemCategory, row.itemCategoryLabel);
    // 受入詳細の見出し下に出す。発番済みと編集中は出さない
    const showPalletIssue = !editing && !row.palletIssued;

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>{editing ? '受入編集' : '受入詳細'}</label>
            </Box>
            {showPalletIssue && (
                <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 8px' }}>
                    <button
                        type="button"
                        style={{
                            ...spSx.primaryButton,
                            width: 'min(280px, 78%)',
                            minWidth: 0,
                            borderRadius: '8px',
                        }}
                        onClick={openPalletIssue}
                    >
                        パレット番号発番
                    </button>
                </div>
            )}
            <Box sx={spSx.card}>
                <SimpleForm
                    key={formKey}
                    id="lod-04-5-sp-form"
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    toolbar={false}
                    onSubmit={handleSubmit}
                    defaultValues={row}
                >
                    <div style={formColumn}>
                        <FormInput type={'text'} source="itemCode" label="品目CD" structure="top-bottom" sx={spFormInputSx} disabled />
                        <FormInput type={'text'} source="itemName" label="品目名" structure="top-bottom" sx={spFormInputSx} disabled />
                        <FormInput
                            type={'text'}
                            source="itemCategoryLabel"
                            label="品目区分"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled
                        />
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>数量</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <SpQuantityInput value={quantity} onChange={setQuantity} min={0} disabled={!editing} />
                                <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                            </div>
                        </div>
                        <FormInput
                            type={'text'}
                            source="lotNo"
                            label="ロット番号"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled={!editing || !product}
                        />
                        <FormInput
                            type={'select'}
                            source="warehouseCode"
                            label="保管先倉庫"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={warehouseOptions}
                            disabled={!editing}
                        />
                        <FormInput
                            type={'text'}
                            source="operatorName"
                            label="担当者"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled
                        />
                        <div>
                            <div style={spSx.fieldLabel}>
                                初物フラグ
                                <span style={noteStyle}>※この日以降の入庫は新仕様</span>
                            </div>
                            <label style={{ display: 'inline-flex', marginLeft: '12px', marginTop: '4px' }}>
                                <input
                                    type="checkbox"
                                    checked={firstArticle}
                                    disabled={!editing}
                                    onChange={(event) => setFirstArticle(event.target.checked)}
                                />
                            </label>
                        </div>
                        <FormInput
                            type={'text'}
                            source="systemRemark"
                            label="システム備考"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            disabled={!editing}
                        />
                        <FormInput
                            type={'text'}
                            source="remark1"
                            label="備考1"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            disabled={!editing}
                        />
                        <FormInput
                            type={'text'}
                            source="remark2"
                            label="備考2"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            disabled={!editing}
                        />
                    </div>
                </SimpleForm>
            </Box>
            <Box sx={{ ...spSx.bottomActionBar, justifyContent: 'space-between' }}>
                <button type="button" style={spSx.secondaryButton} onClick={() => navigate('/Top')}>
                    TOPへ戻る
                </button>
                {!editing && (
                    <button
                        type="button"
                        style={row.palletIssued ? { ...spSx.primaryButton, ...spSx.buttonDisabled } : spSx.primaryButton}
                        disabled={row.palletIssued}
                        onClick={handleEdit}
                    >
                        編集
                    </button>
                )}
                {editing && (
                    <button type="submit" form="lod-04-5-sp-form" style={spSx.primaryButton}>
                        更新
                    </button>
                )}
            </Box>
        </Box>
    );
};

export default LOD_04_5;
