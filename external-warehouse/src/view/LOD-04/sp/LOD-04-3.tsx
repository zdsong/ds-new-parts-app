import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm, useNotify } from 'react-admin';
import { useNavigate } from 'react-router-dom';

import FormInput from '../../../compontent/FormInput';
import SpQuantityInput from '../../../compontent/SpQuantityInput';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import { normalizeChoiceValue } from '../../../utils/palletData';
import type { OptionItem } from '../../../utils/palletData';
import LOD_99_1 from '../../LOD-99/sp/LOD-99-1';
import LOD_99_2 from '../../LOD-99/sp/LOD-99-2';
import { LOD_99_3_Popup, SearchedItem } from '../../LOD-99/sp/LOD-99-3';
import LOD_04_4 from './LOD-04-4';
import {
    isProductCategory,
    loadReceivingHistories,
    nextReceiptNo,
    nowText,
    ReceivingHistory,
    saveReceivingHistories,
} from '../receivingHistoryData';

/**
 * 受入登録画面（LOD-04-3）
 *
 * 画面イメージ：DS ②受入登録。
 * 品目検索は複数選択でき、選んだ品目は品目CDのプルダウンに出す。
 * 確定すると、いま表示している品目を受入確定一覧へ 1 件追加する。
 */

interface PendingItem {
    itemCode: string;
    itemName: string;
    itemCategory: string;
    itemCategoryLabel: string;
    quantity: number;
    lotNo: string;
    firstArticle: boolean;
    systemRemark: string;
    remark1: string;
    remark2: string;
}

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

/** ログインユーザーのニックネーム（担当者） */
const readOperatorName = (): string => {
    try {
        const user = JSON.parse(sessionStorage.getItem('user') || '{}');
        return user.nickName || user.nick_name || '';
    } catch {
        return '';
    }
};

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number) => value.toLocaleString('ja-JP');

const LOD_04_3: React.FC = () => {
    const navigate = useNavigate();
    const notify = useNotify();
    const { request } = useApiRequest();

    const [formKey, setFormKey] = useState(0);
    const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
    const [selectedCode, setSelectedCode] = useState('');
    const [confirmedRows, setConfirmedRows] = useState<ReceivingHistory[]>([]);
    const [operatorName, setOperatorName] = useState(readOperatorName);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [warehouseCode, setWarehouseCode] = useState('');
    const [targetOpen, setTargetOpen] = useState(false);
    const [productScanOpen, setProductScanOpen] = useState(false);
    const [partScanOpen, setPartScanOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);

    const current = pendingItems.find((item) => item.itemCode === selectedCode);
    const product = isProductCategory(current?.itemCategory || '', current?.itemCategoryLabel);
    const itemChoices = pendingItems.map((item) => ({ key: item.itemCode, value: item.itemCode }));

    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [classification, userInfo, warehouse] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/auth/userInfo', {}, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                ]);
                setClassificationOptions(classification?.data || []);
                setWarehouseOptions(warehouse?.data || []);
                const nickName = userInfo?.data?.nickName || userInfo?.data?.nick_name || '';
                if (nickName) {
                    setOperatorName(nickName);
                }
            } catch (error) {
                console.error(error);
            }
        };
        void loadOptions();
    }, [request]);

    /** 品目区分の表示名 */
    const categoryLabelOf = (item: SearchedItem) => {
        const category = String(item.prhnmx || item.itemCategory || '');
        return {
            category,
            label:
                classificationOptions.find((option) => option.key === category)?.value ||
                (category === '1' ? '製品' : category === '3' ? '部品' : ''),
        };
    };

    /** 追加した品目をプルダウンへ入れる */
    const addPendingItems = (items: SearchedItem[]) => {
        setPendingItems((prev) => {
            const next = [...prev];
            items.forEach((item) => {
                if (next.some((row) => row.itemCode === item.itemCode)) {
                    return;
                }
                const { category, label } = categoryLabelOf(item);
                next.push({
                    itemCode: item.itemCode,
                    itemName: item.itemName,
                    itemCategory: category,
                    itemCategoryLabel: label,
                    quantity: 1,
                    lotNo: '',
                    firstArticle: false,
                    systemRemark: '',
                    remark1: '',
                    remark2: '',
                });
            });
            return next;
        });
        const firstNew = items.find((item) => item.itemCode);
        if (firstNew) {
            setSelectedCode((currentCode) => currentCode || firstNew.itemCode);
        }
        setFormKey((key) => key + 1);
        setSearchOpen(false);
        setProductScanOpen(false);
        setPartScanOpen(false);
        setTargetOpen(false);
    };

    /** いま表示している追加品目の入力値を更新する */
    const updateCurrent = (patch: Partial<PendingItem>) => {
        if (!selectedCode) {
            return;
        }
        setPendingItems((prev) =>
            prev.map((item) => (item.itemCode === selectedCode ? { ...item, ...patch } : item))
        );
    };

    /** いま表示している追加品目を外す */
    const clearEntry = () => {
        if (!selectedCode) {
            return;
        }
        const next = pendingItems.filter((item) => item.itemCode !== selectedCode);
        setPendingItems(next);
        setSelectedCode(next[0]?.itemCode || '');
        setFormKey((key) => key + 1);
    };

    /** いま表示している品目CDの内容で、受入確定一覧へ 1 件追加する */
    const handleConfirm = () => {
        if (!current?.itemCode) {
            notify('notify.receiving.item_required', { type: 'warning' });
            return;
        }
        const quantity = Number.isFinite(current.quantity) && current.quantity >= 1 ? current.quantity : 1;
        const warehouseName = warehouseOptions.find((option) => option.key === warehouseCode)?.value || '';
        const rows = loadReceivingHistories();
        const receiptNo = nextReceiptNo([...confirmedRows, ...rows]);
        const saved: ReceivingHistory = {
            id: `rcv-${Date.now()}`,
            receiptNo,
            itemCode: current.itemCode,
            itemName: current.itemName,
            itemCategory: current.itemCategory,
            itemCategoryLabel: current.itemCategoryLabel,
            quantity,
            lotNo: product ? current.lotNo : '',
            operatorName,
            firstArticle: current.firstArticle,
            systemRemark: current.systemRemark,
            remark1: current.remark1,
            remark2: current.remark2,
            warehouseCode,
            warehouseName,
            receivedAt: nowText(),
            palletIssued: false,
            palletNo: '',
        };
        saveReceivingHistories([saved, ...rows]);
        setConfirmedRows((prev) => [...prev, saved]);
        notify('notify.receiving.history_registered', { type: 'success', messageArgs: { receiptNo } });
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>受入登録</label>
            </Box>
            <Box sx={spSx.card}>
                <SimpleForm
                    key={`${formKey}-${selectedCode}`}
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    toolbar={false}
                    onSubmit={handleConfirm}
                    defaultValues={{
                        itemCode: selectedCode,
                        itemName: current?.itemName || '',
                        itemCategoryLabel: current?.itemCategoryLabel || '',
                        lotNo: current?.lotNo || '',
                        operatorName,
                        systemRemark: current?.systemRemark || '',
                        remark1: current?.remark1 || '',
                        remark2: current?.remark2 || '',
                        warehouseCode,
                    }}
                >
                    <div style={formColumn}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', width: '100%' }}>
                            <button
                                type="button"
                                style={spSx.primaryButton}
                                onClick={() => setTargetOpen(true)}
                            >
                                読取
                            </button>
                            <button
                                type="button"
                                style={spSx.primaryButton}
                                onClick={() => setSearchOpen(true)}
                            >
                                品目検索
                            </button>
                        </div>
                        <div style={spSx.field}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                <span style={spSx.fieldLabel}>品目CD</span>
                                <span style={{ color: '#e67e22', fontSize: '12px', fontWeight: 600 }}>
                                    {`追加品目（${pendingItems.length}件）`}
                                </span>
                            </div>
                            <FormInput
                                type={'select'}
                                source="itemCode"
                                label={false}
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={itemChoices}
                                onChange={(value) => {
                                    const next = normalizeChoiceValue(value);
                                    if (next && next !== selectedCode) {
                                        setSelectedCode(next);
                                    }
                                }}
                            />
                        </div>
                        <FormInput
                            type={'text'}
                            source="itemName"
                            label="品目名"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled
                        />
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
                                <SpQuantityInput
                                    value={current?.quantity || 0}
                                    onChange={(value) => updateCurrent({ quantity: value })}
                                    min={0}
                                    disabled={!current}
                                />
                                <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                            </div>
                        </div>
                        <FormInput
                            type={'text'}
                            source="lotNo"
                            label="ロット番号"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled={!product}
                            onChange={(value) => updateCurrent({ lotNo: value ?? '' })}
                        />
                        <FormInput
                            type={'filter-select'}
                            source="warehouseCode"
                            label="保管先倉庫"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={warehouseOptions}
                            disabled={!current}
                            onChange={(value) => setWarehouseCode(normalizeChoiceValue(value))}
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
                                    checked={Boolean(current?.firstArticle)}
                                    disabled={!current}
                                    onChange={(event) => updateCurrent({ firstArticle: event.target.checked })}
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
                            placeholder="「旧仕様／使用禁止」などの情報を記載)"
                            disabled={!current}
                            onChange={(value) => updateCurrent({ systemRemark: value ?? '' })}
                        />
                        <FormInput
                            type={'text'}
                            source="remark1"
                            label="備考1"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            disabled={!current}
                            onChange={(value) => updateCurrent({ remark1: value ?? '' })}
                        />
                        <FormInput
                            type={'text'}
                            source="remark2"
                            label="備考2"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            disabled={!current}
                            onChange={(value) => updateCurrent({ remark2: value ?? '' })}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                                type="button"
                                style={{ ...spSx.link, border: 'none', background: 'transparent' }}
                                onClick={clearEntry}
                            >
                                削除
                            </button>
                        </div>
                    </div>
                </SimpleForm>

                {confirmedRows.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                        <div style={{ ...spSx.sectionTitle, color: '#2e7d32' }}>
                            {`受入確定（${confirmedRows.length}件）`}
                        </div>
                        {confirmedRows.map((row) => (
                            <div key={row.id} style={spSx.itemCard}>
                                <div style={spSx.itemHeader}>
                                    <span
                                        style={{
                                            ...spSx.smallButton,
                                            marginLeft: 0,
                                            backgroundColor: '#e8f5e9',
                                            color: '#2e7d32',
                                            cursor: 'default',
                                        }}
                                    >
                                        受入確定
                                    </span>
                                    <span style={spSx.itemTitle}>{row.receiptNo}</span>
                                </div>
                                <div style={spSx.fieldValue}>
                                    {`${row.itemCode} / ${row.itemName}、${formatQuantity(row.quantity)}個`}
                                </div>
                                <div style={{ color: '#5f5f5f', fontSize: '12px' }}>{`登録：${row.receivedAt}`}</div>
                            </div>
                        ))}
                    </div>
                )}
            </Box>
            <Box sx={{ ...spSx.bottomActionBar, justifyContent: 'space-between' }}>
                <button
                    type="button"
                    style={spSx.secondaryButton}
                    onClick={() => navigate('/Top')}
                >
                    TOPへ戻る
                </button>
                <button
                    type="button"
                    style={current ? spSx.primaryButton : { ...spSx.primaryButton, ...spSx.buttonDisabled }}
                    disabled={!current}
                    onClick={handleConfirm}
                >
                    確定
                </button>
            </Box>

            <LOD_04_4
                open={targetOpen}
                onClose={() => setTargetOpen(false)}
                onSelect={(target) => {
                    setTargetOpen(false);
                    if (target === 'product') {
                        setProductScanOpen(true);
                    } else {
                        setPartScanOpen(true);
                    }
                }}
            />
            <LOD_99_2
                open={productScanOpen}
                onClose={() => setProductScanOpen(false)}
                onAdd={(item) => addPendingItems([item])}
            />
            <LOD_99_1
                open={partScanOpen}
                multiple
                actionLabel="品目コードを読み取る"
                onClose={() => setPartScanOpen(false)}
                onAdd={(item) => addPendingItems([item])}
            />
            <LOD_99_3_Popup open={searchOpen} onClose={() => setSearchOpen(false)} onAdd={addPendingItems} />
        </Box>
    );
};

export default LOD_04_3;
