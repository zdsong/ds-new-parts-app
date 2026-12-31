import React, { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm, useNotify } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import FormInput from '../../../compontent/FormInput';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSquareInputStyle, spSx } from '../../../styles/spSx';
import {
    createDetailFromItem,
    formatIssuedPalletNo,
    formatPalletSubNo,
    normalizeChoiceValue,
    printPalletLabels,
} from '../../../utils/palletData';
import type { ItemMaster, OptionItem, PalletDetailItem } from '../../../utils/palletData';
import { isProductCategory, nowText } from '../../LOD-04/receivingHistoryData';
import { loadMoveTaskRows, MoveTaskRow } from '../../LOD-03/taskData';
import LOD_99_1, { ScannedItem } from '../../LOD-99/sp/LOD-99-1';
import LOD_99_2 from '../../LOD-99/sp/LOD-99-2';
import { LOD_99_3_Popup, SearchedItem } from '../../LOD-99/sp/LOD-99-3';
import LOD_05_4 from './LOD-05-4';

/**
 * パレット番号発番画面（SP301）
 *
 * 画面イメージ：見出しの下に読取と品目検索、その下に移動依頼（入庫）と品目。
 * 読取は受入登録と同じく、製品か部品かを選んでからスキャンする。部品は複数件の読み取り結果を出す。
 * 初期表示では担当者以外を空にする。
 * 読取・品目検索で選んだ品目が、いまの製品／部品と違うときは品目を入れ替え、同じ区分ならプルダウンへ足す。
 * 発番は画面上の仮データで行い、印刷は発番済みのパレットをまとめて出す。
 */

/** 発番対象の品目 */
interface IssueItem {
    itemCode: string;
    itemName: string;
    itemCategory: string;
    quantity: number;
    lotNo: string;
}

/** 入庫の移動依頼と、その品目 */
interface InboundRequest {
    requestNo: string;
    destWhCd: string;
    items: IssueItem[];
}

/** 発番済み一覧の 1 件 */
interface IssuedRow {
    id: string;
    palletNo: string;
    palletSubNo: string;
    palletLabel: string;
    itemCode: string;
    itemName: string;
    itemCategory: string;
    quantity: number;
    barcode: string;
    savedAt: string;
}

/** カード内の縦積み */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

/** 項目名の横に置く補足 */
const noteStyle: React.CSSProperties = {
    marginLeft: '8px',
    color: '#5f5f5f',
    fontSize: '12px',
    fontWeight: 400,
};

/** 件数の表示（移動依頼（3件）） */
const countStyle: React.CSSProperties = {
    color: '#e67e22',
    fontSize: '12px',
    fontWeight: 600,
};

/** 品目区分・数量・移動先倉庫は画面幅の半分にする */
const halfInputSx = {
    ...spFormInputSx,
    input: {
        ...spFormInputSx.input,
        width: '46%',
        maxWidth: '180px',
    },
};

/** 画面下の TOP へ戻る */
const topButtonStyle: React.CSSProperties = {
    width: '100%',
    height: '44px',
    border: '1px solid var(--mui-page-header-color)',
    borderRadius: '5px',
    backgroundColor: '#ffffff',
    color: 'var(--mui-page-header-color)',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
};

/**
 * 移動依頼が取れないときの画面確認用。
 * イメージの入庫依頼 I261001-001 を先頭にする。
 */
const SAMPLE_INBOUND_REQUESTS: InboundRequest[] = [
    {
        requestNo: 'I261001-001',
        destWhCd: '',
        items: [
            { itemCode: 'MB805S-101-00', itemName: '名札パネル', itemCategory: '3', quantity: 100, lotNo: '' },
        ],
    },
    {
        requestNo: 'I261001-002',
        destWhCd: '',
        items: [
            { itemCode: 'MB1AMN-113-02', itemName: '名札用紙', itemCategory: '3', quantity: 50, lotNo: '' },
        ],
    },
    {
        requestNo: 'I261001-003',
        destWhCd: '',
        items: [
            {
                itemCode: 'NPC760S-P-007-00',
                itemName: 'インターホン養生カバー',
                itemCategory: '3',
                quantity: 20,
                lotNo: '',
            },
        ],
    },
];

/** ログインユーザーのニックネーム（担当者）。ユーザーIDは出さない */
const readOperatorName = (): string => {
    try {
        const user = JSON.parse(sessionStorage.getItem('user') || '{}');
        return user.nickName || user.nick_name || '';
    } catch {
        return '';
    }
};

/** 移動依頼一覧を、依頼番号ごとの品目にまとめる */
const groupInboundRequests = (rows: MoveTaskRow[]): InboundRequest[] => {
    const grouped = new Map<string, InboundRequest>();
    rows.forEach((row) => {
        if (!row.requestNo) {
            return;
        }
        let request = grouped.get(row.requestNo);
        if (!request) {
            request = { requestNo: row.requestNo, destWhCd: row.destWhCd || '', items: [] };
            grouped.set(row.requestNo, request);
        }
        if (!row.itemCode || request.items.some((item) => item.itemCode === row.itemCode)) {
            return;
        }
        request.items.push({
            itemCode: row.itemCode,
            itemName: row.itemName,
            itemCategory: '3',
            quantity: row.quantity > 0 ? row.quantity : 1,
            lotNo: '',
        });
    });
    return Array.from(grouped.values());
};

const LOD_05_3: React.FC = () => {
    const navigate = useNavigate();
    const notify = useNotify();
    const { request } = useApiRequest();
    const loadedRef = useRef(false);

    // 初期表示は担当者以外を空にする
    const [pendingItems, setPendingItems] = useState<IssueItem[]>([]);
    const [selectedCode, setSelectedCode] = useState('');
    const [inboundRequests, setInboundRequests] = useState<InboundRequest[]>([]);
    const [selectedRequestNo, setSelectedRequestNo] = useState('');
    const [formKey, setFormKey] = useState(0);
    const [operatorName, setOperatorName] = useState(readOperatorName);
    const [printing, setPrinting] = useState(false);
    const [firstArticle, setFirstArticle] = useState(false);
    const [systemRemark, setSystemRemark] = useState('');
    const [warehouseCode, setWarehouseCode] = useState('');
    const [palletNo, setPalletNo] = useState('');
    const [palletSubNo, setPalletSubNo] = useState('');
    const [issuedCategory, setIssuedCategory] = useState('');
    const [memo1, setMemo1] = useState('');
    const [memo2, setMemo2] = useState('');
    const [detail, setDetail] = useState<PalletDetailItem | undefined>(undefined);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [targetOpen, setTargetOpen] = useState(false);
    const [productScanOpen, setProductScanOpen] = useState(false);
    const [partScanOpen, setPartScanOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [issuedRows, setIssuedRows] = useState<IssuedRow[]>([]);

    const current = pendingItems.find((item) => item.itemCode === selectedCode);
    const categoryLabel =
        classificationOptions.find((option) => option.key === current?.itemCategory)?.value ||
        (current?.itemCategory === '1' ? '製品' : current?.itemCategory === '3' ? '部品' : '');
    const product = isProductCategory(current?.itemCategory || '', categoryLabel);
    const warehouseLabel = warehouseOptions.find((option) => option.key === warehouseCode)?.value || '';
    const requestChoices = inboundRequests.map((row) => ({ key: row.requestNo, value: row.requestNo }));
    const itemChoices = pendingItems.map((item) => ({ key: item.itemCode, value: item.itemCode }));

    /**
     * 読取・品目検索で選んだ品目を画面へ出す。
     * いまの品目と同じ製品、または同じ部品ならプルダウンへ足す。
     * 区分が違うときは、いまの品目を消して選択後の品目だけにする。
     */
    const applyChosenItems = (items: Array<ItemMaster & { prhnmx?: string; quantity?: number }>) => {
        const incoming = items
            .filter((item) => item.itemCode)
            .map((item) => ({
                itemCode: item.itemCode,
                itemName: item.itemName,
                itemCategory: String(item.itemCategory || item.prhnmx || '3'),
                quantity: item.quantity && item.quantity > 0 ? item.quantity : 1,
                lotNo: '',
            }));
        if (incoming.length === 0) {
            return;
        }
        const incomingCategories = Array.from(new Set(incoming.map((item) => item.itemCategory).filter(Boolean)));
        setPendingItems((prev) => {
            const currentCategories = Array.from(new Set(prev.map((item) => item.itemCategory).filter(Boolean)));
            const sameCategory =
                prev.length > 0 &&
                currentCategories.length === 1 &&
                incomingCategories.length === 1 &&
                currentCategories[0] === incomingCategories[0];
            if (!sameCategory) {
                // 製品と部品が入れ替わったので、選択後の品目だけを残す
                return incoming;
            }
            const next = [...prev];
            incoming.forEach((item) => {
                if (next.some((row) => row.itemCode === item.itemCode)) {
                    return;
                }
                next.push(item);
            });
            return next;
        });
        setSelectedCode((currentCode) => {
            const currentItem = pendingItems.find((item) => item.itemCode === currentCode);
            const currentCategories = Array.from(new Set(pendingItems.map((item) => item.itemCategory).filter(Boolean)));
            const sameCategory =
                pendingItems.length > 0 &&
                currentCategories.length === 1 &&
                incomingCategories.length === 1 &&
                currentCategories[0] === incomingCategories[0];
            if (!sameCategory || !currentItem) {
                return incoming[0].itemCode;
            }
            return currentCode;
        });
        const currentCategories = Array.from(new Set(pendingItems.map((item) => item.itemCategory).filter(Boolean)));
        const sameCategory =
            pendingItems.length > 0 &&
            currentCategories.length === 1 &&
            incomingCategories.length === 1 &&
            currentCategories[0] === incomingCategories[0];
        if (!sameCategory) {
            // 区分が変わったので、前の品目に付いていた初物フラグも外す
            setFirstArticle(false);
        }
        setFormKey((key) => key + 1);
        setSearchOpen(false);
        setProductScanOpen(false);
        setPartScanOpen(false);
        setTargetOpen(false);
    };

    /** 移動依頼を選んだとき、その品目と移動先倉庫を画面へ出す */
    const applyRequest = (inbound: InboundRequest) => {
        setSelectedRequestNo(inbound.requestNo);
        setPendingItems(inbound.items);
        setSelectedCode(inbound.items[0]?.itemCode || '');
        if (inbound.destWhCd) {
            setWarehouseCode(inbound.destWhCd);
        }
        const first = inbound.items[0];
        setDetail(
            first
                ? createDetailFromItem({
                      itemCode: first.itemCode,
                      itemName: first.itemName,
                      itemCategory: first.itemCategory,
                  })
                : undefined
        );
        setFormKey((key) => key + 1);
    };

    /** いま表示している品目の数量・ロットを更新する */
    const updateCurrent = (patch: Partial<IssueItem>) => {
        if (!selectedCode) {
            return;
        }
        setPendingItems((prev) =>
            prev.map((item) => (item.itemCode === selectedCode ? { ...item, ...patch } : item))
        );
    };

    /** 担当者・倉庫・入庫の移動依頼を取得する。依頼が無いときは画面イメージの仮データを出す */
    useEffect(() => {
        if (loadedRef.current) {
            return;
        }
        loadedRef.current = true;
        const loadOptions = async () => {
            try {
                const [classification, warehouses, userInfo, moveRows] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('get', 'api/auth/userInfo', {}, {}, false, false),
                    loadMoveTaskRows(request, 'inbound').catch(() => [] as MoveTaskRow[]),
                ]);
                const classificationRows: OptionItem[] = classification?.data || [];
                const warehouseRows: OptionItem[] = warehouses?.data || [];
                setClassificationOptions(classificationRows);
                setWarehouseOptions(warehouseRows);
                const nickName = userInfo?.data?.nickName || userInfo?.data?.nick_name || '';
                if (nickName) {
                    setOperatorName(nickName);
                }
                const external = warehouseRows.find((option) => String(option.value).includes('外部'));
                const fallbackDest = external?.key || warehouseRows[0]?.key || '';
                const grouped = groupInboundRequests(moveRows);
                const requests =
                    grouped.length > 0
                        ? grouped
                        : SAMPLE_INBOUND_REQUESTS.map((row) => ({
                              ...row,
                              destWhCd: row.destWhCd || fallbackDest,
                          }));
                // 移動依頼の明細には区分が無いので、品目マスタから製品か部品かを取る
                const codes = Array.from(new Set(requests.flatMap((row) => row.items.map((item) => item.itemCode))));
                const categoryByCode = new Map<string, string>();
                await Promise.all(
                    codes.map(async (itemCode) => {
                        try {
                            const result = await request(
                                'get',
                                'api/item/list',
                                { itemCode },
                                { current: 1, pageSize: 5 },
                                false,
                                false
                            );
                            const rows: Array<ItemMaster & { prhnmx?: string }> = result?.rows || [];
                            const matched = rows.find((row) => row.itemCode === itemCode) || rows[0];
                            const category = String(matched?.itemCategory || matched?.prhnmx || '');
                            if (category) {
                                categoryByCode.set(itemCode, category);
                            }
                        } catch (error) {
                            console.error(error);
                        }
                    })
                );
                requests.forEach((row) => {
                    row.items.forEach((item) => {
                        item.itemCategory = categoryByCode.get(item.itemCode) || item.itemCategory;
                    });
                });
                // 依頼の選択肢だけ用意し、初期表示では選ばない
                setInboundRequests(requests);
                setFormKey((key) => key + 1);
            } catch (error) {
                console.error(error);
            }
        };
        void loadOptions();
    }, [request]);

    /** 発番済みのパレットをまとめて印刷する。番号は画面上の仮データだけを使う */
    const handlePrint = () => {
        if (printing) {
            return;
        }
        if (issuedRows.length === 0) {
            notify('先に発番してください', { type: 'warning' });
            return;
        }
        setPrinting(true);
        try {
            const count = printPalletLabels(
                issuedRows.map((row) => ({
                    palletNo: row.palletNo,
                    category: row.itemCategory,
                    storageLocation: warehouseCode,
                    storageLocationName: warehouseLabel,
                    details: [{
                        ...createDetailFromItem({
                            itemCode: row.itemCode,
                            itemName: row.itemName,
                            itemCategory: row.itemCategory,
                        }),
                        itemCode: row.itemCode,
                        itemName: row.itemName,
                        quantity: row.quantity,
                        remark: systemRemark,
                        sysMemo: systemRemark,
                        memo1,
                        memo2,
                        firstOfSeasonFlg: firstArticle ? '1' : '0',
                        palletSubNo: formatPalletSubNo(row.palletSubNo),
                        barcode: row.barcode,
                    }],
                }))
            );
            if (count === 0) {
                notify('notify.pallet.print_start_failed', { type: 'warning' });
                return;
            }
            notify('notify.pallet.print_sheet_count', { type: 'success', messageArgs: { count } });
        } catch (error) {
            console.error(error);
        } finally {
            setPrinting(false);
        }
    };

    /** 発番：必須項目を確認してから、画面上でパレット番号を採番する */
    const handleConfirm = () => {
        if (!current?.itemCode) {
            notify('品目CDを入力してください', { type: 'warning' });
            return;
        }
        if (!Number.isFinite(current.quantity) || current.quantity <= 0) {
            notify('数量を入力してください', { type: 'warning' });
            return;
        }
        if (!warehouseCode) {
            notify('移動先倉庫を選択してください', { type: 'warning' });
            return;
        }
        if (!current.itemCategory) {
            notify('品目区分が取得できません', { type: 'warning' });
            return;
        }

        // 画面確認用の仮番号。日付と、この画面で発番した件数から作る
        const now = new Date();
        const pad = (value: number) => String(value).padStart(2, '0');
        const issued = `B${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
        const subNo = String(issuedRows.length + 1).padStart(2, '0');
        const barcode = `${issued.replace(/\D/g, '')}${subNo}`.padEnd(13, '0').slice(0, 13);
        const palletLabel = formatIssuedPalletNo(issued, subNo);
        setPalletNo(issued);
        setPalletSubNo(subNo);
        setIssuedCategory(current.itemCategory);
        setIssuedRows((prev) => [
            ...prev,
            {
                id: `${issued}-${subNo}-${Date.now()}`,
                palletNo: issued,
                palletSubNo: subNo,
                palletLabel,
                itemCode: current.itemCode,
                itemName: current.itemName,
                itemCategory: current.itemCategory,
                quantity: current.quantity,
                barcode,
                savedAt: nowText(),
            },
        ]);
        notify('notify.pallet.issued', {
            type: 'success',
            messageArgs: { palletNo: palletLabel },
        });
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>パレット番号発番</label>
            </Box>
            <Box sx={spSx.card}>
                <SimpleForm
                    key={`${formKey}-${selectedCode}-${categoryLabel}`}
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    toolbar={false}
                    onSubmit={handleConfirm}
                    defaultValues={{
                        requestNo: selectedRequestNo,
                        itemCode: selectedCode,
                        itemName: current?.itemName || '',
                        categoryLabel,
                        quantity: current ? current.quantity : '',
                        lotNo: current?.lotNo || '',
                        operatorName,
                        systemRemark,
                        warehouseCode,
                        memo1,
                        memo2,
                    }}
                >
                    <div style={formColumn}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', width: '100%' }}>
                            <button type="button" style={spSx.primaryButton} onClick={() => setTargetOpen(true)}>
                                読取
                            </button>
                            <button type="button" style={spSx.primaryButton} onClick={() => setSearchOpen(true)}>
                                品目検索
                            </button>
                        </div>
                        <div style={spSx.field}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                <span style={spSx.fieldLabel}>移動依頼（入庫）</span>
                                <span style={countStyle}>{`移動依頼（${inboundRequests.length}件）`}</span>
                            </div>
                            <FormInput
                                type={'select'}
                                source="requestNo"
                                label={false}
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={requestChoices}
                                onChange={(value) => {
                                    const next = normalizeChoiceValue(value);
                                    if (!next || next === selectedRequestNo) {
                                        return;
                                    }
                                    const inbound = inboundRequests.find((row) => row.requestNo === next);
                                    if (inbound) {
                                        applyRequest(inbound);
                                    }
                                }}
                            />
                        </div>
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>品目CD</span>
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
                            source="categoryLabel"
                            label="品目区分"
                            structure="top-bottom"
                            sx={halfInputSx}
                            disabled
                        />
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>数量</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                                <div style={{ width: '46%', maxWidth: '180px' }}>
                                    <FormInput
                                        type={'number'}
                                        source="quantity"
                                        label={false}
                                        structure="top-bottom"
                                        sx={spFormInputSx}
                                        onChange={(value) => {
                                            const next = Math.max(0, Math.floor(Number(value) || 0));
                                            updateCurrent({ quantity: next });
                                        }}
                                    />
                                </div>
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
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>担当者</span>
                            <input
                                style={{ ...spSquareInputStyle, marginLeft: '12px', width: 'calc(100% - 12px)' }}
                                value={operatorName}
                                readOnly
                            />
                        </div>
                        <div>
                            <div style={spSx.fieldLabel}>初物フラグ</div>
                            <label style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '12px', marginTop: '4px', gap: '8px' }}>
                                <input
                                    type="checkbox"
                                    checked={firstArticle}
                                    onChange={(event) => setFirstArticle(event.target.checked)}
                                />
                                <span style={noteStyle}>※この日以降の入庫は新仕様</span>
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
                            onChange={(value) => setSystemRemark(value ?? '')}
                        />
                        <FormInput
                            type={'select'}
                            source="warehouseCode"
                            label="移動先倉庫"
                            structure="top-bottom"
                            sx={halfInputSx}
                            choices={warehouseOptions}
                            onChange={(value) => setWarehouseCode(normalizeChoiceValue(value))}
                        />
                        <FormInput
                            type={'text'}
                            source="memo1"
                            label="備考1"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            onChange={(value) => setMemo1(value ?? '')}
                        />
                        <FormInput
                            type={'text'}
                            source="memo2"
                            label="備考2"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            multiline
                            inputHeight={80}
                            onChange={(value) => setMemo2(value ?? '')}
                        />
                    </div>
                </SimpleForm>
            </Box>
            {issuedRows.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
                    <div style={{ ...spSx.sectionTitle, color: '#2e7d32' }}>
                        {`発番済みのパレット（${issuedRows.length}件）`}
                    </div>
                    {issuedRows.map((row) => (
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
                                    発番済
                                </span>
                                <span style={spSx.itemTitle}>{row.palletLabel}</span>
                            </div>
                            <div style={spSx.fieldValue}>
                                {`${row.itemCode} / ${row.itemName}　${row.quantity.toLocaleString('ja-JP')}個`}
                            </div>
                            <div style={{ color: '#5f5f5f', fontSize: '12px' }}>{`保存：${row.savedAt}`}</div>
                        </div>
                    ))}
                </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', width: '100%' }}>
                    <button
                        type="button"
                        style={{
                            ...spSx.primaryButton,
                            opacity: submitting ? 0.6 : 1,
                            cursor: submitting ? 'not-allowed' : 'pointer',
                        }}
                        disabled={submitting}
                        onClick={handleConfirm}
                    >
                        発番
                    </button>
                    <button
                        type="button"
                        style={{
                            ...spSx.primaryButton,
                            opacity: printing ? 0.6 : 1,
                            cursor: printing ? 'not-allowed' : 'pointer',
                        }}
                        disabled={printing}
                        onClick={handlePrint}
                    >
                        {printing ? '印刷中…' : '印刷'}
                    </button>
                </div>
                <button type="button" style={topButtonStyle} onClick={() => navigate('/Top')}>
                    TOPへ戻る
                </button>
            </div>
            <LOD_05_4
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
                onAdd={(item: ScannedItem) => applyChosenItems([item])}
            />
            <LOD_99_1
                open={partScanOpen}
                multiple
                actionLabel="品目コードを読み取る"
                onClose={() => setPartScanOpen(false)}
                onAdd={(item: ScannedItem) => applyChosenItems([item])}
                onAddItems={applyChosenItems}
            />
            <LOD_99_3_Popup
                open={searchOpen}
                onClose={() => setSearchOpen(false)}
                onAdd={(items: SearchedItem[]) => applyChosenItems(items)}
            />
        </Box>
    );
};

export default LOD_05_3;
