import React, { useCallback, useEffect, useMemo, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { Box, Typography } from '@mui/material';
import { CellValueChangedEvent, ColDef } from 'ag-grid-community';
import { useLocation, useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid from '../../../compontent/ResultGrid';
import CustomModal from '../../../compontent/CustomModal';
import { useConfirmDialog } from '../../../compontent/ConfirmDialog';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx, tableSx } from '../../../styles/commonSX';

/**
 * 移動依頼（出庫）詳細画面（P404）
 *
 * 画面イメージ：②移動依頼管理 2. 移動依頼を確認する（生産管理）
 *   移動依頼一覧（P403）で移動依頼番号（O-）をクリックしたときに表示する。
 *
 * | 行 | 左 | 右 |
 * | --- | --- | --- |
 * | 1 行目 | 移動依頼番号 | 依頼状況 |
 * | 2 行目 | 移動先 | 移動希望日 |
 * | 3 行目 | 依頼者 | （空欄） |
 * | 4 行目 | 備考（全幅） | — |
 *
 * 品目一覧は「出庫数・紛失／破損数・破棄数」を画面内で編集できる。
 * 一覧で移動依頼番号をクリックしたとき、GET /api/transfer/detail で内容を取得する。
 * 更新は POST /api/transfer/update、品目追加の検索は GET /api/transfer/candidates を使う。
 */

/** 一覧（P403）から受け取る移動依頼の内容 */
export interface MoveRequestDetailState {
    /** 移動依頼番号（出庫：O-／入庫：I-） */
    requestNo: string;
    /** 移動状況（1:移動依頼 / 2:移動予定 / 3:移動完了） */
    status?: string;
    /** 移動先（1:行田工場 / 2:外部倉庫） */
    destWarehouse?: string;
    /** 移動希望日（yyyy/mm/dd） */
    desiredDate?: string;
    /** 依頼者氏名 */
    requester?: string;
    /** 明細の品目（品目コード・品目名） */
    items?: { itemCode: string; itemName: string }[];
}

/** 品目明細の型（出庫：出庫数・紛失／破損数・破棄数を編集する） */
interface DetailRow {
    id: string;
    itemCode: string;
    itemName: string;
    /** 保管数（移動元の在庫数） */
    stockQty: number;
    /** 出庫数 */
    useQty: number;
    /** 紛失／破損数 */
    lostQty: number;
    /** 破棄数 */
    discardQty: number;
    palletNo: string;
    /** 支番のバーコード */
    barcode: string;
    /** 登録済み明細の明細番号。画面で追加した行は未採番 */
    detailNo?: number;
    /** 排他用バージョン。登録済み明細だけ持つ */
    version?: number;
}

/** 品目検索の検索結果行 */
interface SearchItem {
    id: string;
    itemCode: string;
    itemName: string;
    /** 製品／部品 */
    itemType: string;
    storageLocation: string;
    palletNo: string;
    /** 支番のバーコード */
    barcode: string;
    /** 在庫のある倉庫コード */
    whCd: string;
    quantity: number;
}

interface OptionItem {
    key: string;
    value: string;
}

/** 移動依頼詳細 API の明細 */
interface ApiDetailLine {
    detailNo?: number;
    itemCode?: string;
    itemName?: string;
    storageQty?: number | string;
    usedQty?: number | string;
    lostDamagedQty?: number | string;
    disposalQty?: number | string;
    palletNo?: string;
    barcode?: string;
    version?: number;
}

/** 移動依頼詳細 API の応答 */
interface ApiDetail {
    requestNo?: string;
    status?: string;
    statusLabel?: string;
    sourceWhCd?: string;
    destWhCd?: string;
    desiredDate?: string;
    requester?: string;
    memo?: string;
    version?: number;
    details?: ApiDetailLine[];
}

/** 品目検索 API の 1 行 */
interface ApiCandidateRow {
    id?: string | number;
    itemCode?: string;
    itemName?: string;
    classificationLabel?: string;
    whCd?: string;
    whName?: string;
    palletNo?: string;
    barcode?: string;
    qty?: number | string;
}

/** 選択値を取り出す（選択コンポーネントは選択肢オブジェクトを返すため key に正規化する） */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 数値に正規化する（未入力は 0） */
const normalizeNumber = (value: any): number => {
    const normalized = Number(normalizeChoiceValue(value));
    return Number.isFinite(normalized) ? normalized : 0;
};

/** 日付を入力欄の形式（yyyy-mm-dd）に揃える */
const normalizeDate = (value?: string): string => (value || '').replace(/\//g, '-');

/** 基本情報が未取得のときの空の値 */
const emptyForm = (requestNo = '') => ({
    requestNo,
    status: '',
    destWarehouse: '',
    desiredDate: '',
    requester: '',
    remark: '',
});

/** API のヘッダを基本情報の入力値にする */
const toFormData = (detail: ApiDetail) => ({
    requestNo: detail.requestNo || '',
    status: detail.statusLabel || detail.status || '',
    destWarehouse: detail.destWhCd || '',
    desiredDate: normalizeDate(detail.desiredDate),
    requester: detail.requester || '',
    remark: detail.memo || '',
});

/** API の明細を画面の行にする */
const toDetailRows = (lines: ApiDetailLine[] = []): DetailRow[] =>
    lines.map((line, index) => ({
        id: String(line.detailNo ?? `line-${index + 1}`),
        detailNo: line.detailNo,
        itemCode: line.itemCode || '',
        itemName: line.itemName || '',
        stockQty: Number(line.storageQty ?? 0),
        useQty: Number(line.usedQty ?? 0),
        lostQty: Number(line.lostDamagedQty ?? 0),
        discardQty: Number(line.disposalQty ?? 0),
        palletNo: line.palletNo || '',
        barcode: line.barcode || '',
        version: line.version,
    }));

/** 品目検索 API の結果を画面の行に変換する */
const toSearchItem = (row: ApiCandidateRow): SearchItem => ({
    id: String(row.id ?? ''),
    itemCode: row.itemCode || '',
    itemName: row.itemName || '',
    itemType: row.classificationLabel || '',
    storageLocation: row.whName || '',
    whCd: row.whCd || '',
    palletNo: row.palletNo || '',
    barcode: row.barcode || '',
    quantity: Number(row.qty ?? 0),
});

const PCD_04_5: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();

    /** 一覧（P403）から渡された移動依頼番号 */
    const state = (location.state || {}) as Partial<MoveRequestDetailState>;
    const requestNo = state.requestNo || '';

    // 画面固有の値
    const title = '移動依頼（出庫）詳細';
    const itemModalTitle = '移動（出庫）品目検索';
    const formId = 'p404-form';
    const { request } = useApiRequest();
    const { confirm, confirmDialog } = useConfirmDialog();
    // 品目検索の保管倉庫。詳細取得後は移動元倉庫に合わせる
    const [sourceWhCd, setSourceWhCd] = useState('10');
    // 移動状況のコード。更新と削除は移動依頼（TF）のときだけできる
    const [statusCode, setStatusCode] = useState('');
    // ヘッダの排他用バージョン。更新時に画面表示時の値を送る
    const [headerVersion, setHeaderVersion] = useState<number | null>(null);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    // いま選んでいる移動先。品目検索の保管倉庫から除外する
    const [destWhCd, setDestWhCd] = useState('');
    const [statusOptions, setStatusOptions] = useState<OptionItem[]>([]);

    // 基本情報の初期値（クリア時に戻す先。取得後に更新する）
    const [initialForm, setInitialForm] = useState(() => emptyForm(requestNo));
    // 明細の初期値（クリア時に戻す先）
    const [initialDetails, setInitialDetails] = useState<DetailRow[]>([]);

    const [formData, setFormData] = useState(() => emptyForm(requestNo));
    // フォームを初期値で再描画するための世代番号
    const [formVersion, setFormVersion] = useState(0);
    // 品目明細
    // AG Grid はセル編集時に渡した行オブジェクトを直接書き換えるため、クリア用の初期値は
    // 別オブジェクトとして保持する（同じオブジェクトを共有すると初期値まで編集後の値になる）。
    const [details, setDetails] = useState<DetailRow[]>([]);

    // 品目検索モーダル
    const [itemModalOpen, setItemModalOpen] = useState(false);
    const [searchFormVersion, setSearchFormVersion] = useState(0);
    const [candidates, setCandidates] = useState<SearchItem[]>([]);

    /** 移動状況・区分は辞書、移動先は倉庫マスタから取得する */
    useEffect(() => {
        const fetchOptions = async () => {
            try {
                const [status, classification, warehouse] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_transfer_status' }, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                ]);
                setStatusOptions(status?.data || []);
                setClassificationOptions(classification?.data || []);
                setWarehouseOptions(warehouse?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        fetchOptions();
    }, []);

    /** 移動依頼番号の詳細を取得して画面へ出す */
    const applyDetail = useCallback((detail: ApiDetail) => {
        const nextForm = toFormData(detail);
        const nextDetails = toDetailRows(detail.details);
        setSourceWhCd(detail.sourceWhCd || '10');
        setStatusCode(detail.status || '');
        setHeaderVersion(detail.version ?? null);
        setInitialForm(nextForm);
        setInitialDetails(nextDetails);
        setFormData(nextForm);
        setDestWhCd(nextForm.destWarehouse);
        setFormVersion((version) => version + 1);
        setDetails(nextDetails.map((row) => ({ ...row })));
    }, []);

    useEffect(() => {
        if (!requestNo) {
            notify('notify.transfer.request_no_missing', { type: 'warning' });
            return;
        }
        let cancelled = false;
        const loadDetail = async () => {
            try {
                const result = await request(
                    'get',
                    'api/transfer/detail',
                    {},
                    { requestNo },
                    true,
                    false
                );
                if (cancelled) return;
                const detail = result?.data as ApiDetail | null;
                if (!result || result.code !== 200 || !detail) {
                    if (!result?.message && !result?.msg) {
                        notify('notify.transfer.fetch_failed', { type: 'error' });
                    }
                    return;
                }
                applyDetail(detail);
            } catch (error) {
                console.error(error);
            }
        };
        loadDetail();
        return () => {
            cancelled = true;
        };
    }, [requestNo]);

    useEffect(() => {
        if (statusOptions.length === 0) return;
        setFormData((prev) => {
            const found = statusOptions.find((option) => option.key === prev.status || option.value === prev.status);
            if (!found || prev.status === found.value) return prev;
            return { ...prev, status: found.value };
        });
        setFormVersion((version) => version + 1);
    }, [statusOptions]);

    /** 明細に追加済みのパレット番号 */
    const addedPalletNos = useMemo(() => details.map((detail) => detail.palletNo), [details]);

    /** 品目検索を実行して結果を取得する */
    const fetchCandidates = useCallback(
        async (condition: { storageLocation: string; itemTypes: string[]; itemCode: string; itemName: string }) => {
            try {
                const response = await request(
                    'get',
                    'api/transfer/candidates',
                    {},
                    {
                        whCd: condition.storageLocation,
                        classificationCodes: condition.itemTypes.join(','),
                        itemCode: condition.itemCode,
                        itemName: condition.itemName,
                    },
                    false,
                    false
                );
                const rows: ApiCandidateRow[] = response?.data || [];
                setCandidates(rows.map(toSearchItem));
            } catch (error) {
                console.error(error);
                setCandidates([]);
            }
        },
        [request]
    );

    /** 明細 1 行分の入力チェック結果（移動する数量が保管数を超えていないか） */
    const isOverStock = useCallback(
        (detail: DetailRow) => detail.useQty + detail.lostQty + detail.discardQty > detail.stockQty,
        []
    );

    /** 明細を削除する（列定義より先に定義する：参照時に未初期化にならないようにする） */
    const handleRemoveDetail = useCallback((id: string) => {
        setDetails((prev) => prev.filter((detail) => detail.id !== id));
    }, []);

    /** 明細の列定義（出庫数・紛失／破損数・破棄数は画面内で編集できる） */
    const detailColumnDefs = useMemo<ColDef<DetailRow>[]>(
        () => [
            {
                headerName: 'No',
                width: 60,
                valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
                cellStyle: { justifyContent: 'center' },
            },
            { headerName: '品目コード', field: 'itemCode', width: 210 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
            {
                headerName: '保管数',
                field: 'stockQty',
                width: 110,
                valueFormatter: (params) => `${params.value ?? 0} 個`,
                cellStyle: { justifyContent: 'flex-end' },
            },
            {
                headerName: '出庫数',
                field: 'useQty',
                width: 110,
                editable: true,
                singleClickEdit: true,
                cellEditor: 'agNumberCellEditor',
                cellEditorParams: { min: 0 },
                cellStyle: { justifyContent: 'flex-end' },
            },
            {
                headerName: '紛失／破損数',
                field: 'lostQty',
                width: 140,
                editable: true,
                singleClickEdit: true,
                cellEditor: 'agNumberCellEditor',
                cellEditorParams: { min: 0 },
                cellStyle: { justifyContent: 'flex-end' },
            },
            {
                headerName: '破棄数',
                field: 'discardQty',
                width: 110,
                editable: true,
                singleClickEdit: true,
                cellEditor: 'agNumberCellEditor',
                cellEditorParams: { min: 0 },
                cellStyle: { justifyContent: 'flex-end' },
            },
            { headerName: 'パレット番号', field: 'palletNo', width: 150 },
            {
                headerName: '',
                width: 90,
                cellStyle: { justifyContent: 'center' },
                cellRenderer: (params: any) => (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => handleRemoveDetail(params.data.id)}
                    >
                        削除
                    </span>
                ),
            },
        ],
        [handleRemoveDetail]
    );

    /** セル編集の確定処理（明細の値を更新する） */
    const handleCellValueChanged = useCallback(
        (event: CellValueChangedEvent<DetailRow>) => {
            const field = event.colDef.field as keyof DetailRow | undefined;
            if (!field || !event.data) return;

            const nextValue = normalizeNumber(event.newValue);
            setDetails((prev) =>
                prev.map((detail) =>
                    detail.id === event.data!.id ? { ...detail, [field]: nextValue } : detail
                )
            );

            if (nextValue < 0) {
                notify('notify.common.non_negative_number', { type: 'warning' });
            }
        },
        [notify]
    );

    /** 移動先の候補。移動元（transfer_fm_wh_cd）は選べない */
    const destWarehouseOptions = useMemo(
        () => warehouseOptions.filter((option) => option.key !== sourceWhCd),
        [warehouseOptions, sourceWhCd]
    );

    /** 品目検索の保管倉庫。この依頼の移動元以外は追加できない */
    const searchWarehouseOptions = useMemo(() => {
        if (sourceWhCd) {
            const current = warehouseOptions.filter((option) => option.key === sourceWhCd);
            return current.length > 0 ? current : [{ key: sourceWhCd, value: sourceWhCd }];
        }
        return warehouseOptions.filter((option) => option.key !== destWhCd);
    }, [warehouseOptions, sourceWhCd, destWhCd]);

    /** 検索倉庫。移動元が決まっていればその倉庫に固定する */
    const resolveSearchWhCd = useCallback(
        (preferred: string) => {
            if (sourceWhCd) {
                return sourceWhCd;
            }
            if (searchWarehouseOptions.some((option) => option.key === preferred)) {
                return preferred;
            }
            return searchWarehouseOptions[0]?.key || '';
        },
        [sourceWhCd, searchWarehouseOptions]
    );

    /** 品目検索モーダルを開く */
    const handleOpenItemModal = () => {
        const condition = {
            storageLocation: resolveSearchWhCd(sourceWhCd),
            itemTypes: [] as string[],
            itemCode: '',
            itemName: '',
        };
        setSearchFormVersion((version) => version + 1);
        setItemModalOpen(true);
        fetchCandidates(condition);
    };

    /** 品目検索モーダルを閉じる */
    const handleCloseItemModal = () => setItemModalOpen(false);

    /** 品目検索を実行する */
    const handleSearch = (values: any) => {
        const itemTypes = Array.isArray(values?.itemTypes)
            ? values.itemTypes.map((value: any) => normalizeChoiceValue(value))
            : [];
        fetchCandidates({
            storageLocation: sourceWhCd || normalizeChoiceValue(values?.storageLocation) || resolveSearchWhCd(sourceWhCd),
            itemTypes,
            itemCode: values?.itemCode || '',
            itemName: values?.itemName || '',
        });
    };

    /** 検索条件をクリアする */
    const handleSearchClear = () => {
        const condition = {
            storageLocation: resolveSearchWhCd(sourceWhCd),
            itemTypes: [] as string[],
            itemCode: '',
            itemName: '',
        };
        setSearchFormVersion((version) => version + 1);
        fetchCandidates(condition);
    };

    /** 検索結果から明細を追加する */
    const handleAddDetail = (item: SearchItem) => {
        if (addedPalletNos.includes(item.palletNo)) {
            notify('notify.transfer.already_added', { type: 'warning' });
            return;
        }
        // この依頼の移動元と違う倉庫の在庫は追加しない
        if (sourceWhCd && item.whCd && item.whCd !== sourceWhCd) {
            notify('notify.transfer.other_warehouse', { type: 'warning' });
            return;
        }
        setDetails((prev) => [
            ...prev,
            {
                id: `detail-${item.id}-${Date.now()}`,
                itemCode: item.itemCode,
                itemName: item.itemName,
                stockQty: item.quantity,
                // 検索画面の数量を、明細の出庫数（出庫数）にする
                useQty: item.quantity,
                lostQty: 0,
                discardQty: 0,
                palletNo: item.palletNo,
                barcode: item.barcode,
            },
        ]);
    };

    /**
     * 編集内容を初期状態に戻す
     * 詳細画面は登録済みの内容を確認する画面のため、クリアは「読み込み直後」に戻す動作とする。
     * 明細は同じ配列をそのまま戻すと AG Grid が行データの変更を検知しないため、複製して渡す。
     */
    const handleClear = () => {
        setFormData({ ...initialForm });
        setDestWhCd(initialForm.destWarehouse);
        setFormVersion((version) => version + 1);
        setDetails(initialDetails.map((detail) => ({ ...detail })));
        notify('notify.common.edit_cleared', { type: 'warning' });
    };

    /** 画面の入力が読み込み直後と同じか。数量は文字列になることがあるため数値で比べる */
    const isSameAsLoaded = (values: any) => {
        const sameNumber = (left: number, right: number) => Number(left) === Number(right);
        const headerSame =
            normalizeChoiceValue(values?.destWarehouse) === (initialForm.destWarehouse || '') &&
            (values?.desiredDate || '') === (initialForm.desiredDate || '') &&
            (values?.requester || '') === (initialForm.requester || '') &&
            (values?.remark || '') === (initialForm.remark || '');
        if (!headerSame || details.length !== initialDetails.length) {
            return false;
        }
        return details.every((row, index) => {
            const base = initialDetails[index];
            return row.detailNo === base.detailNo
                && row.itemCode === base.itemCode
                && row.palletNo === base.palletNo
                && sameNumber(row.useQty, base.useQty)
                && sameNumber(row.lostQty, base.lostQty)
                && sameNumber(row.discardQty, base.discardQty);
        });
    };

    /** 移動依頼を更新する */
    const handleUpdate = async (values: any) => {
        const currentRequestNo = values?.requestNo || requestNo;
        const destWarehouse = normalizeChoiceValue(values?.destWarehouse);
        if (!currentRequestNo) {
            notify('notify.transfer.request_no_missing', { type: 'warning' });
            return;
        }
        // 移動依頼（TF）以外は更新しない
        if (statusCode !== 'TF') {
            notify('notify.transfer.status_not_editable', { type: 'warning' });
            return;
        }
        // 読み込み時から変わっていなければ更新しない
        if (isSameAsLoaded(values)) {
            notify('notify.transfer.no_changes', { type: 'warning' });
            return;
        }
        if (details.length === 0) {
            notify('notify.transfer.outbound_items_empty', { type: 'warning' });
            return;
        }
        if (!destWarehouse) {
            notify('notify.transfer.select_destination', { type: 'warning' });
            return;
        }
        if (details.some(isOverStock)) {
            notify('notify.transfer.move_qty_over_stock', { type: 'warning' });
            return;
        }
        try {
            const response = await request(
                'post',
                'api/transfer/update',
                {
                    requestNo: currentRequestNo,
                    version: headerVersion,
                    sourceWhCd,
                    destWhCd: destWarehouse,
                    desiredDate: values?.desiredDate || '',
                    requester: values?.requester || '',
                    memo: values?.remark || '',
                    details: details.map((detail) => ({
                        detailNo: detail.detailNo ?? null,
                        itemCode: detail.itemCode,
                        itemName: detail.itemName,
                        storageQty: detail.stockQty,
                        usedQty: detail.useQty,
                        lostDamagedQty: detail.lostQty,
                        disposalQty: detail.discardQty,
                        palletNo: detail.palletNo,
                        barcode: detail.barcode,
                        version: detail.version ?? null,
                    })),
                },
                {},
                true,
                false
            );
            if (response?.code >= 200 && response?.code < 300) {
                notify('notify.transfer.updated', { type: 'success' });
                const refreshed = await request(
                    'get',
                    'api/transfer/detail',
                    {},
                    { requestNo: currentRequestNo },
                    false,
                    false
                );
                if (refreshed?.data) {
                    applyDetail(refreshed.data as ApiDetail);
                }
            } else if (!response?.message && !response?.msg) {
                notify('notify.transfer.update_failed', { type: 'error' });
            }
        } catch (error) {
            console.error(error);
        }
    };

    /** 前画面（移動依頼一覧）へ戻る */
    const handleBack = () => navigate(-1);

    /** 移動依頼を削除する。確認後、移動依頼（TF）のときだけ削除する */
    const handleDelete = async () => {
        const currentRequestNo = formData.requestNo || requestNo;
        if (!currentRequestNo) {
            notify('notify.transfer.request_no_missing', { type: 'warning' });
            return;
        }
        if (statusCode !== 'TF') {
            notify('notify.transfer.status_not_editable', { type: 'warning' });
            return;
        }
        const accepted = await confirm({
            title: '削除の確認',
            message: 'この移動依頼を削除しますか？',
            confirmLabel: '削除',
            confirmColor: 'error',
        });
        if (!accepted) {
            return;
        }
        try {
            const response = await request(
                'post',
                'api/transfer/request/delete',
                { requestNo: currentRequestNo },
                {},
                true,
                false
            );
            if (response?.code >= 200 && response?.code < 300) {
                notify('notify.transfer.request_deleted', { type: 'success' });
                navigate('/P403');
            } else if (!response?.message && !response?.msg) {
                notify('notify.transfer.request_delete_failed', { type: 'error' });
            }
        } catch (error) {
            console.error(error);
        }
    };

    /** 保管数を超えて入力されている明細 */
    const overStockRows = details.filter(isOverStock);

    // 品目検索結果の列定義（追加のみ。検索結果側は編集しない）
    const searchColumnDefs: ColDef<SearchItem>[] = [
        { headerName: '品目コード', field: 'itemCode', flex: 1, minWidth: 200 },
        { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 160 },
        { headerName: '製品／部品', field: 'itemType', width: 120 },
        { headerName: '保管場所', field: 'storageLocation', width: 120 },
        { headerName: 'パレット番号', field: 'palletNo', width: 140 },
        { headerName: '数量', field: 'quantity', width: 90, cellStyle: { justifyContent: 'flex-end' } },
        {
            headerName: '追加',
            width: 90,
            cellStyle: { justifyContent: 'center' },
            cellRenderer: (params: any) => {
                const added = addedPalletNos.includes(params.data.palletNo);
                return added ? (
                    <span style={{ color: '#888888' }}>追加済</span>
                ) : (
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => handleAddDetail(params.data)}
                    >
                        追加
                    </span>
                );
            },
        },
    ];

    return (
        <PageContainer title={title} titleUnderline bottomSpace>
            {confirmDialog}
            {/* 基本情報 */}
            <CustomCard plain
                sx={{ width: '100%' }}
                titleVariant={'body1'}
                title="基本情報"
                border={false}
                action={
                    <div style={{ marginRight: '20px', marginTop: '10px' }}>
                        <span
                            style={tableSx.linkFontColumn as React.CSSProperties}
                            onClick={handleDelete}
                        >
                            削除
                        </span>
                    </div>
                }
            >
                <SimpleForm
                    key={formVersion}
                    id={formId}
                    sx={formSx.formContainer}
                    onSubmit={handleUpdate}
                    toolbar={false}
                    defaultValues={formData}
                >
                    <div style={formSx.form2}>
                        <FormInput type={'text'} source="requestNo" label="移動依頼番号" readOnly />
                        <FormInput type={'text'} source="status" label="依頼状況" readOnly />
                        <FormInput
                            type={'filter-select'}
                            source="destWarehouse"
                            label="移動先"
                            choices={destWarehouseOptions}
                            onChange={(value) => setDestWhCd(normalizeChoiceValue(value))}
                        />
                        <FormInput type={'input-date'} source="desiredDate" label="移動希望日" />
                        <FormInput type={'text'} source="requester" label="依頼者" />
                        {/* 設計書では依頼者の右側は空欄 */}
                        <div />
                        <div style={{ gridColumn: '1 / -1' }}>
                            <FormInput type={'text'} source="remark" label="備考" multiline inputHeight={80} />
                        </div>
                    </div>
                </SimpleForm>
            </CustomCard>

            {/* 品目一覧 */}
            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="品目一覧" border={false}>
                {/* 明細グリッドは行数に合わせて高さを詰める（一覧画面向けの min-height:350px を解除する） */}
                <style>{`
                    .move-detail-grid .ag-center-cols-viewport,
                    .move-detail-grid .ag-center-cols-clipper,
                    .move-search-grid .ag-center-cols-viewport,
                    .move-search-grid .ag-center-cols-clipper {
                        min-height: 0 !important;
                    }
                `}</style>
                <div style={{ display: 'flex', justifyContent: 'flex-start', margin: '5px 0' }}>
                    <button style={buttonSx.button} type="button" onClick={handleOpenItemModal}>
                        品目追加
                    </button>
                </div>

                {details.length === 0 ? (
                    <Typography variant={'body2'}>
                        移動する品目が登録されていません。「品目追加」から選択してください。
                    </Typography>
                ) : (
                    <>
                        <div className="ag-theme-alpine move-detail-grid" style={tableSx.tableContainer}>
                            <ResultGrid<DetailRow>
                                columnDefs={detailColumnDefs}
                                rowData={details}
                                page={1}
                                pageSize={details.length}
                                onPageChange={() => undefined}
                                rowUniqueKey="id"
                                selectionMode="none"
                                rowHeight={38}
                                editing
                                onCellValueChanged={handleCellValueChanged}
                            />
                        </div>
                        {overStockRows.length > 0 && (
                            <Typography variant={'body2'} sx={{ fontSize: 12, color: '#c62828', mt: 1 }}>
                                保管数を超えている明細が {overStockRows.length} 件あります。数量を確認してください。
                            </Typography>
                        )}
                    </>
                )}
            </CustomCard>

            {/* 操作ボタン（左：戻る・クリア／右：更新） */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '5px' }}>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button style={buttonSx.backButton} type="button" onClick={handleBack}>
                        戻る
                    </button>
                    <button style={buttonSx.button} type="button" onClick={handleClear}>
                        クリア
                    </button>
                </div>
                <button style={buttonSx.button} type="submit" form={formId}>
                    更新
                </button>
            </div>

            {/* 移動（出庫／入庫）品目検索モーダル */}
            <CustomModal
                open={itemModalOpen}
                onClose={handleCloseItemModal}
                title={itemModalTitle}
                maxWidth="lg"
                actions={[
                    {
                        label: '閉じる',
                        onClick: handleCloseItemModal,
                        variant: 'outlined',
                    },
                ]}
            >
                {/* モーダルの共通スタイルは余白 0 のため、ここで左右の余白を補う */}
                <Box sx={{ px: 2, pb: 1 }}>
                    <SimpleForm
                        key={searchFormVersion}
                        sx={formSx.formContainer}
                        onSubmit={handleSearch}
                        toolbar={false}
                        defaultValues={{
                            storageLocation: resolveSearchWhCd(sourceWhCd),
                            itemTypes: [],
                            itemCode: '',
                            itemName: '',
                        }}
                    >
                        <div style={formSx.form1}>
                            <FormInput
                                type={'filter-select'}
                                source="storageLocation"
                                label="保管倉庫"
                                choices={searchWarehouseOptions}
                                disabled={Boolean(sourceWhCd)}
                            />
                            <FormInput
                                type={'multiple-choice'}
                                source="itemTypes"
                                label="製品／部品"
                                choices={classificationOptions}
                            />
                            <FormInput type={'text'} source="itemCode" label="品目コード" />
                            <FormInput type={'text'} source="itemName" label="品目名" />
                            <div style={buttonSx.buttonBar}>
                                <button style={buttonSx.button} type="button" onClick={handleSearchClear}>
                                    クリア
                                </button>
                                <button style={buttonSx.button} type="submit">
                                    検索
                                </button>
                            </div>
                        </div>
                    </SimpleForm>

                    <Typography variant={'body2'} sx={{ mt: 1, mb: 0.5, fontSize: 13 }}>
                        検索結果 {candidates.length} 件
                    </Typography>
                    <div className="ag-theme-alpine move-search-grid" style={tableSx.tableContainer}>
                        <ResultGrid<SearchItem>
                            columnDefs={searchColumnDefs}
                            rowData={candidates}
                            page={1}
                            onPageChange={() => undefined}
                            rowUniqueKey="id"
                            selectionMode="none"
                            rowHeight={36}
                            noRowsShow="該当する品目がありません。"
                        />
                    </div>
                </Box>
            </CustomModal>
        </PageContainer>
    );
};

export default PCD_04_5;
