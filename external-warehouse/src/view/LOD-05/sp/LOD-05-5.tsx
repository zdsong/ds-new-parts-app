import React, { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm, useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';
import FormInput from '../../../compontent/FormInput';
import SpQuantityInput from '../../../compontent/SpQuantityInput';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import {
    formatPalletSubNo,
    fromApiPallet,
    hasNonPositiveQuantity,
    normalizeChoiceValue,
    printPalletLabels,
    toApiDetail,
} from '../../../utils/palletData';
import type {
    ApiPallet,
    OptionItem,
    PalletDetailItem,
    PalletFormData,
} from '../../../utils/palletData';

/**
 * パレット情報詳細画面（SP305）
 *
 * 設計書：①パレット番号管理 2.3／3.3 発番後（パレット情報詳細）
 *   発番済みパレットの内容を確認・修正し、パレット番号表を印刷する。
 *   パレット番号発番（SP301）／パレット番号一覧（SP304）からパレット番号を受け取り、
 *   GET /api/pallet/{palletNo} で内容を取得する。
 *   支番が指定されているときは、その支番の明細だけ表示する。保存する明細は全部残す。
 *   更新は PUT /api/pallet（version による楽観ロック）、削除は DELETE /api/pallet/{palletNo}。
 *   番号表印刷は、クリックと同じ処理の流れで印刷ダイアログを開く。
 *   ダイアログを閉じたあと、未印刷なら更新（PUT /api/pallet）と印刷済み
 *   （PUT /api/pallet/{palletNo}/printed）を行う。
 *   ダイアログ表示中に画面を描き換えると、端末によってはダイアログが閉じ、直接印刷される。
 *   印刷では在庫情報詳細と在庫履歴は登録しない。
 *   印刷済みは明細の支番ごとに判断する。印刷済みの支番は変更せず、未印刷の支番は変更できる。
 *   パレット状態は変更できない。明細の追加・明細ごとの削除もしない。
 */
interface Sp305State {
    /** 表示するパレット番号 */
    palletNo?: string;
    /** 一覧の支番から来たとき、その支番だけ表示する。未指定なら全部 */
    palletSubNo?: string;
    /** 品目検索（SP302）から戻った場合の編集途中の積載明細 */
    details?: PalletDetailItem[];
    /** 品目検索（SP302）から戻った場合の編集途中の基本情報 */
    pallet?: PalletFormData;
}

/** カード内の縦積みレイアウト（SP302／SP301 と同じ並びに揃える） */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

/** パレット番号が指定されていない場合の初期値 */
const EMPTY_PALLET: PalletFormData = {
    palletNo: '',
    category: '',
    storageLocation: '',
    locationNo: '',
    remark: '',
    memo2: '',
    sysMemo: '',
    firstOfSeasonFlg: '0',
    assigneeBy: '',
    assigneeName: '',
};

const LOD_05_5: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const notify = useNotify();
    const { request } = useApiRequest();

    const state = (location.state || {}) as Sp305State;
    // 表示するパレット番号（遷移元から受け取る）
    const palletNo = state.palletNo || state.pallet?.palletNo || '';
    // 支番指定があるとき、画面に出す明細だけを絞る。保存する明細は全部残す
    const focusSubNo = state.palletSubNo ? formatPalletSubNo(state.palletSubNo) : '';

    // 基本情報
    const [pallet, setPallet] = useState<PalletFormData>(state.pallet || EMPTY_PALLET);
    // 積載明細（数量・パレット状態・使用可否を編集できる）
    const [details, setDetails] = useState<PalletDetailItem[]>(state.details || []);
    // 更新ボタンはフォームの submit から呼ばれるため、描画時点の明細ではなく最新の明細を送る
    const detailsRef = useRef<PalletDetailItem[]>(details);
    detailsRef.current = details;
    // 利用者が明細を編集したあとに、取得中の応答で明細を戻さない
    const detailsEditedRef = useRef(false);
    // フォームを初期値で再描画するための世代番号
    const [formKey, setFormKey] = useState(0);
    // 楽観ロック用のバージョン
    const [version, setVersion] = useState<number | null>(null);
    // 更新処理中フラグ（更新ボタン・番号表印刷の二重起動を防止する）
    const [printing, setPrinting] = useState(false);
    // 印刷済みは明細の支番で判断する。ヘッダの印刷フラグでは画面をロックしない
    // 入庫日は発番画面では入力しない。取得した値を更新時に戻す

    // 登録・更新の実行者と日時（画面下部に表示する）
    const [registered, setRegistered] = useState({ at: '', by: '' });
    const [updated, setUpdated] = useState({ at: '', by: '' });

    // 保管倉庫・辞書の選択肢
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [palletStatusOptions, setPalletStatusOptions] = useState<OptionItem[]>([]);
    const [usableFlagOptions, setUsableFlagOptions] = useState<OptionItem[]>([]);

    /** 選択肢（倉庫・辞書）を取得する */
    useEffect(() => {
        const fetchOptions = async () => {
            try {
                const [classification, warehouse, palletStatus, usableFlag] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_pallet_status' }, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'sys_usable_flag' }, {}, false, false),
                ]);
                setClassificationOptions(classification?.data || []);
                setWarehouseOptions(warehouse?.data || []);
                setPalletStatusOptions(palletStatus?.data || []);
                setUsableFlagOptions(usableFlag?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        fetchOptions();
    }, []);

    /**
     * API から取得したパレット情報を画面に反映する
     *
     * @param apiPallet パレット情報
     * @param keepDetails true の場合、画面で編集中の積載明細を保持する（品目検索から戻ったとき）
     */
    const applyApiPallet = (apiPallet: ApiPallet | null, keepDetails = false) => {
        if (!apiPallet) return;
        const converted = fromApiPallet(apiPallet);
        setPallet(converted.form);
        setVersion(apiPallet.version ?? null);
        if (!keepDetails) {
            setDetails(converted.details);
        }
        setRegistered({
            at: apiPallet.createTime || '',
            by: apiPallet.createBy || '',
        });
        setUpdated({
            at: apiPallet.updateTime || '',
            by: apiPallet.updateBy || '',
        });
        setFormKey((key) => key + 1);
    };

    /** パレット情報を取得する */
    useEffect(() => {
        if (!palletNo) {
            notify('notify.pallet.number_not_specified_from_list', {
                type: 'warning',
            });
            return;
        }
        let cancelled = false;
        const fetchPallet = async () => {
            try {
                const result = await request(
                    'get',
                    `api/pallet/${palletNo}`,
                    {},
                    {},
                    false,
                    false
                );
                if (cancelled) return;
                const apiPallet: ApiPallet | null = result?.data || null;
                if (!apiPallet) {
                    notify('notify.pallet.fetch_failed', { type: 'error' });
                    return;
                }
                // 品目検索から戻った明細、または画面で削除・変更した明細をサーバの古い応答で上書きしない
                applyApiPallet(
                    apiPallet,
                    (state.details?.length ?? 0) > 0 || detailsEditedRef.current
                );
            } catch (error) {
                console.error(error);
            }
        };
        fetchPallet();
        return () => {
            cancelled = true;
        };
    }, [palletNo]);

    const anyPrinted = details.some((detail) => detail.printedFlg === '1');
    const allPrinted = details.length > 0 && details.every((detail) => detail.printedFlg === '1');
    // 支番から開いたときはその支番だけ。主番号から開いたときは全部
    const visibleDetails = focusSubNo
        ? details.filter((detail) => formatPalletSubNo(detail.palletSubNo) === focusSubNo)
        : details;

    /** 倉庫コードから倉庫名を取得する */
    const getWarehouseName = (whCd: string) =>
        warehouseOptions.find((option) => option.key === whCd)?.value || '';

    /** 保管倉庫の変更を画面の状態に反映する */
    const handleWarehouseChange = (value: unknown) => {
        if (anyPrinted) return;
        const next = normalizeChoiceValue(value);
        if (next === pallet.storageLocation) return;
        setPallet((prev) => ({ ...prev, storageLocation: next }));
    };

    /** 数量を更新する（± の増減・直接入力のどちらもここに集約する） */
    const handleQuantityChange = (id: string, value: number) => {
        detailsEditedRef.current = true;
        setDetails((prev) => {
            const next = prev.map((detail) =>
                detail.id === id && detail.printedFlg !== '1' ? { ...detail, quantity: value } : detail
            );
            detailsRef.current = next;
            return next;
        });
    };

    /** 支番ごとの初物フラグと備考を更新する。印刷済みの支番は変えない */
    const handleDetailField = (
        id: string,
        field: 'firstOfSeasonFlg' | 'sysMemo' | 'memo1' | 'memo2',
        value: string
    ) => {
        detailsEditedRef.current = true;
        setDetails((prev) => {
            const nextDetails = prev.map((detail) =>
                detail.id === id && detail.printedFlg !== '1' ? { ...detail, [field]: value } : detail
            );
            detailsRef.current = nextDetails;
            return nextDetails;
        });
    };

    /** 使用可否を更新する。パレット状態は変更しない */
    const handleDetailSelect = (
        id: string,
        field: 'usableFlag',
        value: unknown
    ) => {
        detailsEditedRef.current = true;
        const next = typeof value === 'string' ? value : String(value ?? '');
        setDetails((prev) => {
            const nextDetails = prev.map((detail) =>
                detail.id === id && detail.printedFlg !== '1' ? { ...detail, [field]: next } : detail
            );
            detailsRef.current = nextDetails;
            return nextDetails;
        });
    };

    /**
     * 更新処理の本体（更新ボタン・番号表印刷の両方から呼ぶ）
     *
     * @param values フォームの値（省略時は画面の状態を使う）
     * @param options.silent true の場合、更新成功の通知を出さない（印刷時の二重通知を避ける）
     */
    const submitPallet = async (values?: any, options?: { silent?: boolean }): Promise<ApiPallet | null> => {
        if (!palletNo) {
            notify('notify.pallet.number_not_specified', { type: 'warning' });
            return null;
        }
        if (allPrinted) {
            notify('notify.pallet.printed_cannot_change', { type: 'warning' });
            return null;
        }
        if (version === null) {
            notify('notify.pallet.not_loaded_cannot_update', { type: 'error' });
            return null;
        }

        const classification = normalizeChoiceValue(values?.category) || pallet.category;
        const whCd = normalizeChoiceValue(values?.storageLocation) || pallet.storageLocation;

        if (!classification) {
            notify('notify.pallet.category_required', { type: 'warning' });
            return null;
        }
        if (!whCd) {
            notify('notify.pallet.warehouse_required', { type: 'warning' });
            return null;
        }
        // 削除した明細を含めず、いま画面にある明細だけを保存する
        const currentDetails = detailsRef.current;
        if (hasNonPositiveQuantity(currentDetails)) {
            notify('notify.pallet.quantity_must_be_positive', { type: 'warning' });
            return null;
        }

        try {
            const result = await request(
                'put',
                'api/pallet',
                {
                    palletNo,
                    version,
                    classification,
                    whCd,
                    // 画面ではロケを編集しない。取得済みの値をそのまま戻す
                    locCd: pallet.locationNo || '',
                    assigneeBy: pallet.assigneeBy || null,
                    details: currentDetails.map(toApiDetail),
                },
                {},
                false,
                false
            );

            if (result?.code !== 200) {
                notify(result?.message || 'notify.pallet.update_failed', { type: 'error' });
                return null;
            }

            if (!options?.silent) {
                notify('notify.pallet.updated', { type: 'success' });
            }
            // 更新後のバージョン・日時を取得し直す
            const refreshed = await request('get', `api/pallet/${palletNo}`, {}, {}, false, false);
            const apiPallet: ApiPallet | null = refreshed?.data || null;
            detailsEditedRef.current = false;
            applyApiPallet(apiPallet);
            return apiPallet;
        } catch (error) {
            console.error(error);
            return null;
        }
    };

    /** 更新処理（サーバのパレット情報を更新する） */
    const handleUpdate = async (values: any) => {
        await submitPallet(values);
    };

    /** 未印刷の支番だけ印刷済みにする。印刷済みの支番は変えない */
    const markUnprinted = async (targets: PalletDetailItem[]): Promise<ApiPallet | null> => {
        for (const detail of targets) {
            const result = await request(
                'put',
                `api/pallet/${palletNo}/printed`,
                {},
                { palletSubNo: formatPalletSubNo(detail.palletSubNo) },
                false,
                false
            );
            if (result?.code !== 200) {
                notify(result?.message || 'notify.pallet.print_flag_failed', { type: 'error' });
                return null;
            }
        }
        const refreshed = await request('get', `api/pallet/${palletNo}`, {}, {}, false, false);
        const apiPallet: ApiPallet | null = refreshed?.data || null;
        applyApiPallet(apiPallet);
        return apiPallet;
    };

    /**
     * 番号表を印刷する
     *
     * 印刷の前に、パレット情報の更新と印刷済みへの更新を行う。在庫は登録しない。
     * 保存に失敗した場合は印刷しない（印刷済みにしてから更新できなくなるのを防ぐ）。
     * 印刷済みの場合はデータを変更できないため、そのまま印刷する。
     */
    const handlePrint = async () => {
        if (printing) return;
        if (!palletNo) {
            notify('notify.pallet.number_not_specified_from_list', {
                type: 'warning',
            });
            return;
        }
        if (version === null) {
            notify('notify.pallet.not_loaded_cannot_print', { type: 'error' });
            return;
        }
        // 未印刷の支番があるときは、その数量を確認してから保存する
        // 支番指定で開いているときは、その支番だけ印刷する。保存する明細は全部
        const inView = (detail: PalletDetailItem) =>
            !focusSubNo || formatPalletSubNo(detail.palletSubNo) === focusSubNo;
        const unprinted = detailsRef.current.filter((detail) => detail.printedFlg !== '1' && inView(detail));
        if (unprinted.length > 0 && hasNonPositiveQuantity(unprinted)) {
            notify('notify.pallet.quantity_must_be_positive', { type: 'warning' });
            return;
        }

        // 印刷対象は未印刷の支番。全部印刷済みなら、支番ごとに刷り直す
        let printTargets = unprinted.length > 0
            ? unprinted
            : detailsRef.current.filter(inView);
        if (unprinted.length > 0) {
            setPrinting(true);
            try {
                const apiPallet = await submitPallet(undefined, { silent: true });
                if (!apiPallet) {
                    notify('notify.pallet.save_before_print_failed', { type: 'error' });
                    return;
                }
                // 保存後の明細から barcode と支番を取り、番号表に使う
                const refreshed = await markUnprinted(unprinted);
                if (!refreshed) {
                    notify('notify.pallet.print_flag_failed', { type: 'error' });
                    return;
                }
                const wanted = new Set(unprinted.map((detail) => formatPalletSubNo(detail.palletSubNo)));
                printTargets = fromApiPallet(refreshed).details.filter((detail) =>
                    wanted.has(formatPalletSubNo(detail.palletSubNo))
                );
            } catch (error) {
                console.error(error);
                notify('notify.pallet.save_before_print_generic_failed', { type: 'error' });
                return;
            } finally {
                setPrinting(false);
            }
        }

        if (printTargets.some((detail) => !detail.barcode)) {
            notify('バーコードが取得できません', { type: 'warning' });
            return;
        }
        const count = printPalletLabels([
            {
                palletNo: pallet.palletNo,
                category: pallet.category,
                storageLocation: pallet.storageLocation,
                storageLocationName: getWarehouseName(pallet.storageLocation),
                details: printTargets,
            },
        ]);
        if (count === 0) {
            notify('notify.pallet.print_start_failed', {
                type: 'warning',
            });
            return;
        }
        notify('notify.pallet.print_one_sheet', { type: 'success' });
    };

    /** パレット情報を削除して一覧へ戻る */
    const handleDelete = async () => {
        if (!palletNo) {
            notify('notify.pallet.number_not_specified', { type: 'warning' });
            return;
        }
        if (anyPrinted) {
            notify('notify.pallet.printed_cannot_delete', { type: 'warning' });
            return;
        }
        if (!window.confirm('このパレット情報を削除してもよろしいですか？')) return;

        try {
            const result = await request('delete', `api/pallet/${palletNo}`, {}, {}, false, false);
            if (result?.code !== 200) {
                notify(result?.message || 'notify.pallet.delete_failed', { type: 'error' });
                return;
            }
            notify('notify.pallet.deleted', { type: 'success' });
            navigate('/LOD-05-1');
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <Box sx={spSx.page}>
            {/* タイトルバー（画面名のみ） */}
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>パレット情報詳細</label>
            </Box>

            {/* タイトル直下の操作行（番号表印刷。印刷の前に自動で更新する） */}
            <Box sx={spSx.titleActionBar}>
                <Box
                    component="button"
                    type="button"
                    sx={{ ...spSx.actionButton, width: 'auto' }}
                    disabled={printing}
                    onClick={handlePrint}
                >
                    {printing ? '印刷中…' : '番号表印刷'}
                </Box>
            </Box>

            {/* 印刷済みの場合は変更できないことを明示する */}
            {anyPrinted && (
                <div style={spSx.printedNotice}>
                    {allPrinted
                        ? '番号表を印刷済みのため、印刷以外の操作はできません。'
                        : '印刷済みの支番は変更できません。未印刷の支番は変更できます。'}
                </div>
            )}

            {/* 基本情報（見出しもカード内に置き、項目はすべて入力枠にする） */}
            <Box sx={spSx.card}>
                <SimpleForm
                    key={formKey}
                    id="sp305-form"
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    onSubmit={handleUpdate}
                    toolbar={false}
                    defaultValues={pallet}
                >
                    <div style={formColumn}>
                        <div style={spSx.sectionTitle}>■基本情報</div>
                        <FormInput
                            type={'text'}
                            source="palletNo"
                            label="パレット番号"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            readOnly
                            placeholder="未発番"
                            defaultValue={pallet.palletNo || '未発番'}
                        />
                        <FormInput
                            type={'filter-select'}
                            source="category"
                            label="製品／部品"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={classificationOptions}
                            disabled={anyPrinted}
                            onChange={(value) =>
                                setPallet((prev) => ({
                                    ...prev,
                                    category: normalizeChoiceValue(value),
                                }))
                            }
                        />
                        <FormInput
                            type={'filter-select'}
                            source="storageLocation"
                            label="保管倉庫"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={warehouseOptions}
                            disabled={anyPrinted}
                            onChange={handleWarehouseChange}
                        />
                        <FormInput
                            type={'text'}
                            source="assigneeName"
                            label="担当者"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            disabled
                        />
                    </div>
                </SimpleForm>
            </Box>

            {/* 追加品目 */}
            <Box sx={spSx.sectionTitle}>
                <span>{`■追加品目：${visibleDetails.length}件`}</span>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {visibleDetails.length === 0 ? (
                    <div style={spSx.empty}>積載する品目が登録されていません。</div>
                ) : (
                    visibleDetails.map((detail, index) => {
                        const linePrinted = detail.printedFlg === '1';
                        const palletStatusLabel =
                            palletStatusOptions.find((option) => option.key === detail.palletStatus)?.value
                            || detail.palletStatus;
                        return (
                        <div key={`${detail.id}-${formKey}`} style={spSx.itemCard}>
                            {/* 入力項目は FormInput を使うため、カードごとにフォームを持つ */}
                            <SimpleForm
                                id={`sp305-item-${detail.id}`}
                                sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                                onSubmit={() => {}}
                                toolbar={false}
                                defaultValues={detail}
                            >
                                <div style={{ ...formColumn, gap: '6px' }}>
                                    <div style={spSx.itemHeader}>
                                        <span style={spSx.itemTitle}>{`No.${index + 1}`}</span>
                                    </div>
                                    <div style={spSx.field}>
                                        <span style={spSx.fieldLabel}>支番</span>
                                        <span style={spSx.fieldValue}>{formatPalletSubNo(detail.palletSubNo)}</span>
                                    </div>
                                    <div style={spSx.field}>
                                        <span style={spSx.fieldLabel}>品目コード</span>
                                        <span style={spSx.fieldValue}>{detail.itemCode}</span>
                                    </div>
                                    <div style={spSx.field}>
                                        <span style={spSx.fieldLabel}>品目名</span>
                                        <span style={spSx.fieldValue}>{detail.itemName}</span>
                                    </div>
                                    {/* 数量：ラベルを上、「－ 入力 ＋」を下に置く */}
                                    <div style={spSx.field}>
                                        <span style={spSx.fieldLabel}>数量</span>
                                        <SpQuantityInput
                                            disabled={linePrinted}
                                            value={detail.quantity}
                                            onChange={(value) =>
                                                handleQuantityChange(detail.id, value)
                                            }
                                        />
                                    </div>
                                    {/* パレット状態は変更できない。ラベルの下は無効の入力枠にする */}
                                    <FormInput
                                        key={palletStatusLabel || 'pallet-status'}
                                        type={'text'}
                                        source="palletStatusLabel"
                                        label="パレット状態"
                                        structure="top-bottom"
                                        sx={spFormInputSx}
                                        disabled
                                        defaultValue={palletStatusLabel}
                                    />
                                    <div style={spSx.field}>
                                        <span style={spSx.fieldLabel}>バーコード</span>
                                        <span style={spSx.fieldValue}>{detail.barcode || '－'}</span>
                                    </div>
                                    <div style={spSx.field}>
                                        <span style={spSx.fieldLabel}>入庫日</span>
                                        <span style={spSx.fieldValue}>{detail.inboundDate || '－'}</span>
                                    </div>
                                    <div>
                                        <div style={spSx.fieldLabel}>初物フラグ</div>
                                        <label style={{ display: 'inline-flex', marginLeft: '12px', marginTop: '4px' }}>
                                            <input
                                                type="checkbox"
                                                checked={detail.firstOfSeasonFlg === '1'}
                                                disabled={linePrinted}
                                                onChange={(event) =>
                                                    handleDetailField(
                                                        detail.id,
                                                        'firstOfSeasonFlg',
                                                        event.target.checked ? '1' : '0'
                                                    )
                                                }
                                            />
                                        </label>
                                    </div>
                                    <FormInput
                                        type={'text'}
                                        source="sysMemo"
                                        label="システム備考"
                                        structure="top-bottom"
                                        sx={spFormInputSx}
                                        multiline
                                        inputHeight={80}
                                        disabled={linePrinted}
                                        onChange={(value) => handleDetailField(detail.id, 'sysMemo', value ?? '')}
                                    />
                                    <FormInput
                                        type={'text'}
                                        source="memo1"
                                        label="備考1"
                                        structure="top-bottom"
                                        sx={spFormInputSx}
                                        multiline
                                        inputHeight={80}
                                        disabled={linePrinted}
                                        onChange={(value) => handleDetailField(detail.id, 'memo1', value ?? '')}
                                    />
                                    <FormInput
                                        type={'text'}
                                        source="memo2"
                                        label="備考2"
                                        structure="top-bottom"
                                        sx={spFormInputSx}
                                        multiline
                                        inputHeight={80}
                                        disabled={linePrinted}
                                        onChange={(value) => handleDetailField(detail.id, 'memo2', value ?? '')}
                                    />
                                    <FormInput
                                        type={'select'}
                                        source="usableFlag"
                                        label="使用可否"
                                        choices={usableFlagOptions}
                                        disabled={linePrinted}
                                        structure="top-bottom"
                                        sx={spFormInputSx}
                                        onChange={(value) =>
                                            handleDetailSelect(detail.id, 'usableFlag', value)
                                        }
                                    />
                                </div>
                            </SimpleForm>
                        </div>
                        );
                    })
                )}
            </Box>

            {/* 登録・更新の実行者（明細一覧の下に置く。画面には固定しない） */}
            <Box sx={spSx.footer}>
                <div style={spSx.footerRow}>
                    <span style={spSx.footerLabel}>登録</span>
                    <span style={spSx.footerValue}>{registered.at || '－'}</span>
                    <span style={{ ...spSx.footerValue, marginLeft: 'auto' }}>{registered.by || '－'}</span>
                </div>
                <div style={spSx.footerRow}>
                    <span style={spSx.footerLabel}>更新</span>
                    <span style={spSx.footerValue}>{updated.at || '－'}</span>
                    <span style={{ ...spSx.footerValue, marginLeft: 'auto' }}>{updated.by || '－'}</span>
                </div>
            </Box>

            {/* 操作ボタン（左：削除、右：更新） */}
            <Box sx={{ ...spSx.buttonBar, justifyContent: 'space-between' }}>
                <button
                    style={anyPrinted ? { ...spSx.secondaryButton, ...spSx.buttonDisabled } : spSx.secondaryButton}
                    type="button"
                    onClick={handleDelete}
                    disabled={!palletNo || anyPrinted}
                >
                    削除
                </button>
                <button
                    style={allPrinted ? { ...spSx.primaryButton, ...spSx.buttonDisabled } : spSx.primaryButton}
                    type="submit"
                    form="sp305-form"
                    disabled={printing || allPrinted}
                >
                    更新
                </button>
            </Box>
        </Box>
    );
};

export default LOD_05_5;
