import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm, useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';
import DeliveryNoteScan from '../../../compontent/DeliveryNoteScan';
import FormInput from '../../../compontent/FormInput';
import SpQuantityInput from '../../../compontent/SpQuantityInput';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSquareReadonlyStyle, spSx } from '../../../styles/spSx';
import {
    createDetailFromItem,
    formatIssuedPalletNo,
    formatPalletSubNo,
    normalizeChoiceValue,
    printPalletLabels,
} from '../../../utils/palletData';
import type { ItemMaster, OptionItem, PalletDetailItem } from '../../../utils/palletData';
import LOD_99_1, { ScannedItem } from '../../LOD-99/sp/LOD-99-1';
import LOD_99_2 from '../../LOD-99/sp/LOD-99-2';
import { LOD_99_3_Popup, SearchedItem } from '../../LOD-99/sp/LOD-99-3';
import LOD_05_4 from './LOD-05-4';

/**
 * パレット番号管理画面（SP301）
 *
 * 品目 CD の読取または品目検索で品目を決め、数量・移動先倉庫を入れて確定する。
 * 確定前に品目CD・数量・移動先倉庫を確認し、登録できたら同じ画面を確認表示にする。
 * 確認表示では入力を止め、パレット番号は使えない入力欄に出す。
 * ボタンは品目検索（SP302）と同じものを使う。
 * 読取・品目検索は選択ボタン、確定・印刷は主ボタン、クリアは副ボタン、戻るは戻るボタン。
 */
interface Sp303State {
    category?: string;
    details?: PalletDetailItem[];
    pallet?: {
        palletNo?: string;
        storageLocation?: string;
        locationNo?: string;
        remark?: string;
        memo2?: string;
        systemRemark?: string;
        firstArticle?: boolean;
        quantity?: number;
        issuedCategory?: string;
    };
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

/** 確認表示の読み取り専用欄 */
const issuedBoxStyle: React.CSSProperties = {
    ...spSquareReadonlyStyle,
    width: '100%',
    height: 'auto',
    minHeight: '25.56px',
    lineHeight: 1.5,
    whiteSpace: 'pre-wrap',
};

/** ログインユーザーのニックネーム（担当者）。ユーザーIDは出さない */
const readOperatorName = (): string => {
    try {
        const user = JSON.parse(sessionStorage.getItem('user') || '{}');
        return user.nickName || user.nick_name || '';
    } catch {
        return '';
    }
};

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '';
    return value.toLocaleString('ja-JP');
};

/**
 * この画面を再読込して開いた直後だけ true。
 * 一度使ったら false に戻し、その後の品目検索からの遷移は引き継げるようにする。
 */
let skipRestoredInput =
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload' &&
    /#\/(?:SP301|LOD-05-3)(?:[/?#]|$)/.test(window.location.hash);

const consumeSkipRestoredInput = (): boolean => {
    const skip = skipRestoredInput;
    skipRestoredInput = false;
    return skip;
};

const LOD_05_3: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const notify = useNotify();
    const { request } = useApiRequest();
    // 再読込の初回だけ履歴の品目を捨てる。品目検索から戻ったときは引き継ぐ
    const [keepNavigationState] = useState(() => !consumeSkipRestoredInput());
    const state = (keepNavigationState ? location.state || {} : {}) as Sp303State;

    // 品目検索から戻ったときは、最後に追加した品目をこの画面の対象にする
    const returnedDetail =
        state.details && state.details.length > 0
            ? state.details[state.details.length - 1]
            : undefined;

    const [itemCode, setItemCode] = useState(returnedDetail?.itemCode || '');
    const [itemName, setItemName] = useState(returnedDetail?.itemName || '');
    const [itemCategory, setItemCategory] = useState(state.category || '');
    const [quantity, setQuantity] = useState(
        state.pallet?.quantity || returnedDetail?.quantity || 0
    );
    // 読取・選択で品目が変わったとき、表示専用の入力欄を描き直す
    const [formKey, setFormKey] = useState(0);
    const [operatorName, setOperatorName] = useState(readOperatorName);
    // 確定後は同じ画面を確認表示にする
    const [confirmed, setConfirmed] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [firstArticle, setFirstArticle] = useState(Boolean(state.pallet?.firstArticle));
    const [systemRemark, setSystemRemark] = useState(state.pallet?.systemRemark || '');
    const [warehouseCode, setWarehouseCode] = useState(state.pallet?.storageLocation || '');
    const [palletNo, setPalletNo] = useState(state.pallet?.palletNo || '');
    // いま確定した支番。確認画面と印刷はこれだけを対象にする
    const [palletSubNo, setPalletSubNo] = useState('');
    // 最初に発番した区分。続けて発番する品目も同じ区分にする
    const [issuedCategory, setIssuedCategory] = useState(state.pallet?.issuedCategory || '');
    const [memo1, setMemo1] = useState(state.pallet?.remark || '');
    const [memo2, setMemo2] = useState(state.pallet?.memo2 || '');
    const [detail, setDetail] = useState<PalletDetailItem | undefined>(returnedDetail);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [scanOpen, setScanOpen] = useState(false);
    const [targetOpen, setTargetOpen] = useState(false);
    const [productScanOpen, setProductScanOpen] = useState(false);
    const [partScanOpen, setPartScanOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    /** 閉じたあとも残すのは読み取り文字だけ。写真は残さない */
    const [scanResult, setScanResult] = useState('');

    /** 品目区分の表示名 */
    const categoryLabel =
        classificationOptions.find((option) => option.key === itemCategory)?.value ||
        (itemCategory === '1' ? '製品' : itemCategory === '3' ? '部品' : '');
    const warehouseLabel =
        warehouseOptions.find((option) => option.key === warehouseCode)?.value || '';

    /** 担当者はログインユーザーのニックネームを表示する */
    useEffect(() => {
        const loadOperator = async () => {
            try {
                const result = await request('get', 'api/auth/userInfo', {}, {}, false, false);
                const nickName = result?.data?.nickName || result?.data?.nick_name || '';
                if (!nickName) return;
                setOperatorName(nickName);
                setFormKey((key) => key + 1);
            } catch (error) {
                console.error(error);
            }
        };
        loadOperator();
    }, []);

    /** 区分の名称と移動先倉庫の一覧を取得する */
    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [classification, warehouses] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                ]);
                setClassificationOptions(classification?.data || []);
                setWarehouseOptions(warehouses?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        loadOptions();
    }, []);

    /** 品目マスタの 1 件を画面へ反映する（区分は prhnmx。1:製品 / 3:部品） */
    const applyItem = (item: ItemMaster & { prhnmx?: string }, nextQuantity?: number) => {
        const next = createDetailFromItem(item);
        const resolved =
            nextQuantity && nextQuantity > 0 ? nextQuantity : quantity > 0 ? quantity : next.quantity;
        next.quantity = resolved;
        const category = item.itemCategory || item.prhnmx || '';
        // 続けて発番中は、最初の区分と違う品目は載せない
        if (palletNo && issuedCategory && category && String(category) !== issuedCategory) {
            notify('同じ区分の品目だけ追加できます', { type: 'warning' });
            return;
        }
        setDetail(next);
        setItemCode(next.itemCode);
        setItemName(next.itemName);
        setQuantity(resolved);
        if (category) {
            setItemCategory(String(category));
        }
        setFormKey((key) => key + 1);
    };

    /** 品目 CD で品目を読む。納品書の読み取り結果を渡したときも同じ */
    const lookupItem = async (codeValue?: string) => {
        const code = (codeValue ?? itemCode).trim();
        if (!code) {
            notify('品目CDを入力してください', { type: 'warning' });
            return;
        }
        if (codeValue !== undefined) {
            setItemCode(code);
            setFormKey((key) => key + 1);
        }
        try {
            const result = await request(
                'get',
                'api/item/list',
                { itemCode: code },
                { current: 1, pageSize: 20 },
                false,
                false
            );
            const rows: ItemMaster[] = result?.rows || [];
            const matched = rows.find((row) => row.itemCode === code) || rows[0];
            if (!matched) {
                setItemName('');
                setDetail(undefined);
                notify('品目が見つかりません。品目CDを確認してください', { type: 'warning' });
                return;
            }
            applyItem(matched);
        } catch (error) {
            console.error(error);
        }
    };

    /** 品目検索 popup を開く */
    const handleSearchItem = () => {
        setSearchOpen(true);
    };

    /**
     * 入力を空にする。再読込と同じく品目・数量・倉庫・備考を消し、担当者だけ残す。
     * 履歴の入力内容も消すので、このあと再読込しても復元されない。品目検索には戻さない。
     */
    const clearEntry = () => {
        setConfirmed(false);
        setItemCode('');
        setItemName('');
        setItemCategory('');
        setQuantity(0);
        setDetail(undefined);
        setFirstArticle(false);
        setSystemRemark('');
        setWarehouseCode('');
        setPalletNo('');
        setPalletSubNo('');
        setIssuedCategory('');
        setMemo1('');
        setMemo2('');
        setFormKey((key) => key + 1);
        navigate('/LOD-05-3', { replace: true, state: null });
    };

    /** 確認表示の印刷（番号表の印刷。在庫と在庫履歴は登録しない） */
    const handlePrint = async () => {
        if (printing || !palletNo || !detail) return;
        setPrinting(true);
        try {
            // 印刷済みにする。在庫情報詳細と在庫履歴は登録しない
            // 印刷済みにするのは、いま画面に出ている支番だけ
            const marked = await request(
                'put',
                `api/pallet/${palletNo}/printed`,
                {},
                { palletSubNo: formatPalletSubNo(palletSubNo) },
                false,
                false
            );
            if (marked?.code !== 200) {
                notify(marked?.message || 'notify.pallet.print_flag_failed', { type: 'error' });
                return;
            }
            if (!detail.barcode) {
                notify('バーコードが取得できません', { type: 'warning' });
                return;
            }
            const count = printPalletLabels([
                {
                    palletNo,
                    category: itemCategory,
                    storageLocation: warehouseCode,
                    storageLocationName: warehouseLabel,
                    details: [{
                        ...detail,
                        quantity,
                        remark: systemRemark,
                        sysMemo: systemRemark,
                        memo1,
                        memo2,
                        firstOfSeasonFlg: firstArticle ? '1' : '0',
                        palletSubNo: formatPalletSubNo(palletSubNo || detail.palletSubNo),
                        barcode: detail.barcode,
                    }],
                },
            ]);
            if (count === 0) {
                notify('notify.pallet.print_start_failed', { type: 'warning' });
                return;
            }
            notify('notify.pallet.print_one_sheet', { type: 'success' });
        } catch (error) {
            console.error(error);
        } finally {
            setPrinting(false);
        }
    };

    /** 確定：必須項目を確認してからパレット番号を採番し、確認表示へ切り替える */
    const handleConfirm = async () => {
        if (!itemCode.trim() || !detail || detail.itemCode !== itemCode.trim()) {
            notify('品目CDを入力してください', { type: 'warning' });
            return;
        }
        if (!Number.isFinite(quantity) || quantity <= 0) {
            notify('数量を入力してください', { type: 'warning' });
            return;
        }
        if (!warehouseCode) {
            notify('移動先倉庫を選択してください', { type: 'warning' });
            return;
        }
        if (!itemCategory) {
            notify('品目区分が取得できません', { type: 'warning' });
            return;
        }
        // 続けて発番するときは、最初の区分と違う品目は同じパレットに載せない
        if (palletNo && issuedCategory && itemCategory !== issuedCategory) {
            notify('同じ区分の品目だけ追加できます', { type: 'warning' });
            return;
        }

        const line: PalletDetailItem = {
            ...detail,
            itemCode: itemCode.trim(),
            itemName,
            quantity,
            palletStatus: 'create',
            remark: '',
        };

        setSubmitting(true);
        try {
            // すでにパレット番号があるときは採番せず、次の支番だけ追加する
            if (palletNo) {
                const appended = await request(
                    'post',
                    `api/pallet/${encodeURIComponent(palletNo)}/detail`,
                    {
                        details: [
                            {
                                itemCode: line.itemCode,
                                itemName: line.itemName,
                                storageQty: line.quantity,
                                palletStatus: 'create',
                                firstOfSeasonFlg: firstArticle ? '1' : '0',
                                sysMemo: systemRemark || null,
                                memo1: memo1 || null,
                                memo2: memo2 || null,
                            },
                        ],
                    },
                    {},
                    // 確定中は画面を覆い、ほかの操作を受け付けない
                    true,
                    false
                );
                if (appended?.code !== 200) {
                    notify(appended?.message || 'notify.pallet.issue_failed', { type: 'error' });
                    return;
                }
                const subNo = String(appended?.palletSubNo || '');
                setPalletSubNo(subNo);
                setDetail({
                    ...line,
                    palletSubNo: subNo,
                    barcode: String(appended?.barcode || ''),
                    firstOfSeasonFlg: firstArticle ? '1' : '0',
                    sysMemo: systemRemark,
                    memo1,
                    memo2,
                });
                setConfirmed(true);
                notify('notify.pallet.issued', {
                    type: 'success',
                    messageArgs: { palletNo: formatIssuedPalletNo(palletNo, subNo) },
                });
                return;
            }

            const result = await request(
                'post',
                'api/pallet',
                {
                    classification: itemCategory,
                    whCd: warehouseCode,
                    // ロケ番は発番画面に無いので送らない。担当者はサーバがログインユーザーを入れる
                    // 初物フラグと備考は支番の明細へ保存する
                    details: [
                        {
                            itemCode: line.itemCode,
                            itemName: line.itemName,
                            storageQty: line.quantity,
                            palletStatus: 'create',
                            firstOfSeasonFlg: firstArticle ? '1' : '0',
                            sysMemo: systemRemark || null,
                            memo1: memo1 || null,
                            memo2: memo2 || null,
                        },
                    ],
                },
                {},
                // 確定中は画面を覆い、ほかの操作を受け付けない
                true,
                false
            );
            if (result?.code !== 200) {
                notify(result?.message || 'notify.pallet.issue_failed', { type: 'error' });
                return;
            }
            const issued = String(result?.palletNo || result?.data || '');
            const subNo = String(result?.palletSubNo || '01');
            setPalletNo(issued);
            setPalletSubNo(subNo);
            setIssuedCategory(itemCategory);
            setDetail({
                ...line,
                palletSubNo: subNo,
                barcode: String(result?.barcode || ''),
                firstOfSeasonFlg: firstArticle ? '1' : '0',
                sysMemo: systemRemark,
                memo1,
                memo2,
            });
            setConfirmed(true);
            notify('notify.pallet.issued', {
                type: 'success',
                messageArgs: { palletNo: formatIssuedPalletNo(issued, subNo) },
            });
        } catch (error) {
            console.error(error);
        } finally {
            setSubmitting(false);
        }
    };

    /** 同じパレット番号のまま、次の支番を発番する入力に戻る */
    const handleContinue = () => {
        setConfirmed(false);
        setItemCode('');
        setItemName('');
        setQuantity(0);
        setDetail(undefined);
        setPalletSubNo('');
        // 移動先倉庫と区分はそのまま。初物フラグと備考は入れ直す
        if (issuedCategory) {
            setItemCategory(issuedCategory);
        }
        setFirstArticle(false);
        setSystemRemark('');
        setMemo1('');
        setMemo2('');
        setFormKey((key) => key + 1);
    };

    const issuedLabel = palletNo ? formatIssuedPalletNo(palletNo, palletSubNo || '01') : '';

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>{scanOpen ? '部品納品書スキャン' : 'パレット番号管理'}</label>
            </Box>
            {confirmed && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>品目CD</span>
                        <div style={issuedBoxStyle}>{itemCode}</div>
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>品目名</span>
                        <div style={issuedBoxStyle}>{itemName}</div>
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>品目区分</span>
                        <div style={{ ...issuedBoxStyle, width: '46%' }}>{categoryLabel}</div>
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>数量</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ ...issuedBoxStyle, width: '58%', textAlign: 'right' }}>
                                {formatQuantity(quantity)}
                            </div>
                            <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                        </div>
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>担当者</span>
                        <div style={{ ...issuedBoxStyle, width: '46%' }}>{operatorName}</div>
                    </div>
                    <div>
                        <div style={spSx.fieldLabel}>
                            初物フラグ
                            <span style={noteStyle}>※この日以降の入庫は新仕様</span>
                        </div>
                        <label style={{ display: 'inline-flex', marginLeft: '12px', marginTop: '4px' }}>
                            <input type="checkbox" checked={firstArticle} disabled />
                        </label>
                    </div>
                    <div style={spSx.field}>
                        <div style={spSx.fieldLabel}>
                            システム備考
                            <span style={noteStyle}>※初物フラグとこの備考でランチェンの管理も見える化</span>
                        </div>
                        <div style={{ ...issuedBoxStyle, minHeight: '72px' }}>{systemRemark}</div>
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>移動先倉庫</span>
                        <div style={issuedBoxStyle}>{warehouseLabel}</div>
                    </div>
                    <div style={spSx.field}>
                        <div style={spSx.fieldLabel}>
                            パレット番号
                            <span style={{ ...noteStyle, color: '#e00000', fontWeight: 700 }}>※自動採番</span>
                        </div>
                        <input style={issuedBoxStyle} value={issuedLabel} disabled readOnly />
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>バーコード</span>
                        <input style={issuedBoxStyle} value={detail?.barcode || ''} disabled readOnly />
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>備考1</span>
                        <div style={{ ...issuedBoxStyle, minHeight: '72px' }}>{memo1}</div>
                    </div>
                    <div style={spSx.field}>
                        <span style={spSx.fieldLabel}>備考2</span>
                        <div style={{ ...issuedBoxStyle, minHeight: '72px' }}>{memo2}</div>
                    </div>
                    <Box sx={{ ...spSx.bottomActionBar, justifyContent: 'space-between' }}>
                        <Box component="button" type="button" sx={spSx.backButton} onClick={clearEntry}>
                            戻る
                        </Box>
                        <button
                            type="button"
                            style={spSx.secondaryButton}
                            onClick={handleContinue}
                        >
                            続けて発番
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
                    </Box>
                </Box>
            )}

            {!confirmed && scanOpen && (
                <DeliveryNoteScan
                    result={scanResult}
                    onResultChange={setScanResult}
                    onClose={() => setScanOpen(false)}
                    onAdd={(code) => {
                        setScanOpen(false);
                        lookupItem(code);
                    }}
                />
            )}

            {!confirmed && !scanOpen && (
            <Box sx={spSx.card}>
                <SimpleForm
                    key={`${formKey}-${categoryLabel}`}
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    toolbar={false}
                    onSubmit={handleConfirm}
                    defaultValues={{
                        itemCode,
                        itemName,
                        categoryLabel,
                        operatorName,
                        // 初物フラグなど他項目の変更でフォームが初期値に戻る。
                        // 数量を入れておかないと、±で変えた数が元の値に戻る。
                        quantity,
                        firstArticle,
                        systemRemark,
                        warehouseCode,
                        palletNo,
                        memo1,
                        memo2,
                    }}
                >
                    <div style={formColumn}>
                        <div style={spSx.field}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', width: '100%', flexWrap: 'wrap' }}>
                                <span style={spSx.fieldLabel}>品目CD</span>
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
                                    onClick={() => setScanOpen(true)}
                                >
                                    納品書
                                </button>
                                <button type="button" style={spSx.primaryButton} onClick={handleSearchItem}>
                                    品目検索
                                </button>
                            </div>
                            <FormInput
                                type={'text'}
                                source="itemCode"
                                label={false}
                                structure="top-bottom"
                                sx={spFormInputSx}
                                onChange={(value) => setItemCode(value ?? '')}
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
                            sx={spFormInputSx}
                            disabled
                        />
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>数量</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <SpQuantityInput value={quantity} onChange={setQuantity} min={0} />
                                <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                            </div>
                        </div>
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
                                    onChange={(event) => setFirstArticle(event.target.checked)}
                                />
                            </label>
                        </div>
                        <div>
                            <div style={spSx.fieldLabel}>
                                システム備考
                                <span style={noteStyle}>※初物フラグとこの備考でランチェンの管理も見える化</span>
                            </div>
                            <FormInput
                                type={'text'}
                                source="systemRemark"
                                label={false}
                                structure="top-bottom"
                                sx={spFormInputSx}
                                multiline
                                inputHeight={80}
                                placeholder="「旧仕様／使用禁止」などの情報を記載)"
                                onChange={(value) => setSystemRemark(value ?? '')}
                            />
                        </div>
                        <FormInput
                            type={'select'}
                            source="warehouseCode"
                            label="移動先倉庫"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={warehouseOptions}
                            disabled={Boolean(palletNo)}
                            onChange={(value) => setWarehouseCode(normalizeChoiceValue(value))}
                        />
                        <FormInput
                            type={'text'}
                            source="palletNo"
                            label="パレット番号"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled
                            placeholder="自動採番"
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
                        <div style={{ ...spSx.buttonBar, justifyContent: 'flex-start' }}>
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
                                確定
                            </button>
                            <button
                                type="button"
                                style={spSx.secondaryButton}
                                disabled={submitting}
                                onClick={clearEntry}
                            >
                                クリア
                            </button>
                        </div>
                    </div>
                </SimpleForm>
            </Box>
            )}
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
                onAdd={(item: ScannedItem) => {
                    setProductScanOpen(false);
                    void lookupItem(item.itemCode);
                }}
            />
            <LOD_99_1
                open={partScanOpen}
                onClose={() => setPartScanOpen(false)}
                onAdd={(item: ScannedItem) => {
                    setPartScanOpen(false);
                    void lookupItem(item.itemCode);
                }}
            />
            <LOD_99_3_Popup
                open={searchOpen}
                onClose={() => setSearchOpen(false)}
                onAdd={(items: SearchedItem[]) => {
                    setSearchOpen(false);
                    const item = items[items.length - 1];
                    if (item) {
                        applyItem(item);
                    }
                }}
            />
        </Box>
    );
};

export default LOD_05_3;
