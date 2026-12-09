/**
 * パレット番号管理（SP301〜SP305）共通のデータ定義と処理
 *
 * 設計書：①パレット番号管理
 *   3.1 製品・部品選択 / 3.2 品目検索 / 3.3 パレット番号発番 /
 *   3.4 パレット番号一覧 / 3.5 パレット情報詳細
 *
 * 画面で扱うデータ形式と、API（/api/pallet、/api/item）のデータ形式の変換をまとめる。
 */
import { printPalletNumberSheet } from './palletNumberSheet';
import type { PalletNumberSheetLabel } from './palletNumberSheet';

/** 積載明細（パレットに積載する部品／製品） */
export interface PalletDetailItem {
    id: string;
    /** 支番 */
    palletSubNo: string;
    /** 支番の庫区 */
    zoneCd: string;
    /** 支番のロケ番 */
    locCd: string;
    itemCode: string;
    itemName: string;
    storageCapacity: string;
    quantity: number;
    remark: string;
    /** パレット状態（create:作成 / pa:入庫 / cancel:キャンセル） */
    palletStatus: string;
    /** 使用可否（0:使用可 / 1:使用不可） */
    usableFlag: string;
    /** 印刷フラグ（0:未印刷 / 1:印刷済み） */
    printedFlg: string;
    /** 初物フラグ（0:通常 / 1:初物） */
    firstOfSeasonFlg: string;
    /** システム備考 */
    sysMemo: string;
    /** 備考1 */
    memo1: string;
    /** 備考2 */
    memo2: string;
    /** 入庫日 */
    inboundDate: string;
    /** 13桁バーコード */
    barcode: string;
    createdAt: string;
    createdBy: string;
    updatedAt: string;
    updatedBy: string;
}

/** 品目マスタ（品目検索の結果 1 件） */
export interface ItemMaster {
    itemCode: string;
    itemName: string;
    itemNameKana?: string;
    spec?: string;
    /** 品目区分（1:製品 / 3:部品） */
    itemCategory?: string;
}

/** パレットの基本情報 */
export interface PalletFormData {
    palletNo: string;
    /** 区分（1:製品 / 3:部品） */
    category: string;
    /** 保管場所（倉庫コード） */
    storageLocation: string;
    /** 保管エリア（ロケ番） */
    locationNo: string;
    /** 備考1 */
    remark: string;
    /** 備考2 */
    memo2: string;
    /** システム備考 */
    sysMemo: string;
    /** 初物フラグ（0:通常 / 1:初物） */
    firstOfSeasonFlg: string;
    /** 担当者コード */
    assigneeBy: string;
    /** 担当者名 */
    assigneeName: string;
}

/** 一覧の 1 行分（＝パレット 1 枚と、その積載明細） */
export interface PalletRow {
    id: string;
    palletNo: string;
    category: string;
    storageLocation: string;
    /** 倉庫名（API の whNm） */
    storageLocationName: string;
    locationNo: string;
    inboundDate: string;
    remark: string;
    /** 初物フラグ（0:通常 / 1:初物） */
    firstOfSeasonFlg: string;
    /** 担当者名 */
    assigneeName: string;
    version: number | null;
    details: PalletDetailItem[];
}

/** コンボボックスの選択肢（API の key-value） */
export interface OptionItem {
    key: string;
    value: string;
}

/** API の積載明細 */
export interface ApiPalletDetail {
    id?: string;
    palletSubNo?: string;
    /** 支番の庫区 */
    zoneCd?: string;
    /** 支番のロケ番 */
    locCd?: string;
    itemCode: string;
    itemName?: string;
    storageQty?: number;
    storageCapacity?: number | null;
    palletStatus?: string;
    usableFlag?: string;
    /** 印刷フラグ（0:未印刷 / 1:印刷済み） */
    printedFlg?: string;
    firstOfSeasonFlg?: string;
    sysMemo?: string;
    memo1?: string;
    memo2?: string;
    inboundDate?: string;
    /** 13桁バーコード */
    barcode?: string;
    createTime?: string;
    createBy?: string;
    updateTime?: string;
    updateBy?: string;
}

/** API のパレット情報 */
export interface ApiPallet {
    id?: string;
    palletNo: string;
    classification: string;
    whCd: string;
    whNm?: string;
    zoneCd?: string;
    locCd: string;
    assigneeBy?: string;
    assigneeNm?: string;
    version?: number;
    createTime?: string;
    createBy?: string;
    updateTime?: string;
    updateBy?: string;
    details?: ApiPalletDetail[];
}

/** 検索結果の数量入力の初期値（設計書の画面イメージに合わせて 10） */
export const DEFAULT_QUANTITY = 10;

/** 日時を「YYYY/MM/DD HH:mm」形式に整形する */
export const formatDateTime = (date: Date): string => {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** ログインユーザーの表示名を取得する（追加者・最終更新者の表示用） */
export const getLoginUserLabel = (): string => {
    try {
        const user = JSON.parse(sessionStorage.getItem('user') || '{}');
        const name = user.userName || user.username || user.name || '';
        if (!name) return '－';
        return user.id ? `${name}（${user.id}）` : name;
    } catch {
        return '－';
    }
};

/** 選択値を取り出す（選択肢オブジェクトを key に正規化する） */
export const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 品目マスタから積載明細を作る（数量は既定値 10） */
export const createDetailFromItem = (item: ItemMaster): PalletDetailItem => {
    const now = formatDateTime(new Date());
    const loginUser = getLoginUserLabel();
    return {
        id: `${item.itemCode}-${Date.now()}`,
        palletSubNo: '',
        zoneCd: '',
        locCd: '',
        itemCode: item.itemCode,
        itemName: item.itemName,
        storageCapacity: '',
        quantity: DEFAULT_QUANTITY,
        remark: '',
        palletStatus: 'create',
        usableFlag: '0',
        printedFlg: '0',
        firstOfSeasonFlg: '0',
        sysMemo: '',
        memo1: '',
        memo2: '',
        inboundDate: '',
        barcode: '',
        createdAt: now,
        createdBy: loginUser,
        updatedAt: now,
        updatedBy: loginUser,
    };
};

/**
 * 数量が 0 以下、または数値でない明細があるか
 *
 * @param details 積載明細
 * @return 不正な数量がある場合は true
 */
export const hasNonPositiveQuantity = (details: { quantity: number }[]): boolean =>
    details.some((detail) => !Number.isFinite(Number(detail.quantity)) || Number(detail.quantity) <= 0);

/** 画面の積載明細を API の形式に変換する */
export const toApiDetail = (detail: PalletDetailItem) => ({
    palletSubNo: detail.palletSubNo || null,
    itemCode: detail.itemCode,
    itemName: detail.itemName,
    storageQty: detail.quantity,
    storageCapacity: detail.storageCapacity === '' ? null : Number(detail.storageCapacity),
    palletStatus: detail.palletStatus || 'create',
    usableFlag: detail.usableFlag || '0',
    printedFlg: detail.printedFlg || '0',
    firstOfSeasonFlg: detail.firstOfSeasonFlg || '0',
    sysMemo: detail.sysMemo || null,
    memo1: detail.memo1 || null,
    memo2: detail.memo2 || null,
    inboundDate: detail.inboundDate || null,
    barcode: detail.barcode || null,
});

/** API の積載明細を画面の形式に変換する */
export const fromApiDetail = (detail: ApiPalletDetail, index: number): PalletDetailItem => ({
    id: detail.id || `${detail.itemCode}-${index}`,
    palletSubNo: detail.palletSubNo || '',
    zoneCd: detail.zoneCd || '',
    locCd: detail.locCd || '',
    itemCode: detail.itemCode,
    itemName: detail.itemName || '',
    storageCapacity:
        detail.storageCapacity === null || detail.storageCapacity === undefined
            ? ''
            : String(detail.storageCapacity),
    quantity: detail.storageQty ?? 0,
    remark: '',
    palletStatus: detail.palletStatus || 'create',
    usableFlag: detail.usableFlag || '0',
    printedFlg: detail.printedFlg || '0',
    firstOfSeasonFlg: detail.firstOfSeasonFlg || '0',
    sysMemo: detail.sysMemo || '',
    memo1: detail.memo1 || '',
    memo2: detail.memo2 || '',
    inboundDate: detail.inboundDate || '',
    barcode: detail.barcode || '',
    createdAt: detail.createTime || '',
    createdBy: detail.createBy || '',
    updatedAt: detail.updateTime || '',
    updatedBy: detail.updateBy || '',
});

/** API のパレット情報を画面の形式に変換する */
export const fromApiPallet = (pallet: ApiPallet): {
    form: PalletFormData;
    details: PalletDetailItem[];
    row: PalletRow;
} => {
    const details = (pallet.details || []).map(fromApiDetail);
    const firstDetail = details[0];
    const locationNo = details.find((detail) => detail.locCd)?.locCd || pallet.locCd || '';
    const form: PalletFormData = {
        palletNo: pallet.palletNo || '',
        category: pallet.classification || '',
        storageLocation: pallet.whCd || '',
        locationNo,
        remark: firstDetail?.memo1 || '',
        memo2: firstDetail?.memo2 || '',
        sysMemo: firstDetail?.sysMemo || '',
        firstOfSeasonFlg: firstDetail?.firstOfSeasonFlg || '0',
        assigneeBy: pallet.assigneeBy || '',
        assigneeName: pallet.assigneeNm || '',
    };
    const row: PalletRow = {
        id: pallet.id || pallet.palletNo,
        palletNo: pallet.palletNo || '',
        category: pallet.classification || '',
        storageLocation: pallet.whCd || '',
        storageLocationName: pallet.whNm || '',
        locationNo,
        inboundDate: details.find((detail) => detail.inboundDate)?.inboundDate || '',
        remark: firstDetail?.memo1 || '',
        firstOfSeasonFlg: firstDetail?.firstOfSeasonFlg || '0',
        assigneeName: pallet.assigneeNm || '',
        version: pallet.version ?? null,
        details,
    };
    return { form, details, row };
};

/** 支番を 2 桁にする（01） */
export const formatPalletSubNo = (subNo: string): string => {
    const digits = String(subNo || '').replace(/\D/g, '');
    if (!digits) return '01';
    return String(parseInt(digits, 10)).padStart(2, '0');
};

/** 番号表に印字するパレット番号。支番はハイフンの後ろに付ける */
export const formatIssuedPalletNo = (palletNo: string, subNo: string): string =>
    `${palletNo}-${formatPalletSubNo(subNo)}`;

/**
 * パレット番号表の印刷ラベルを組み立てる
 *
 * 支番 1 件につき 1 枚（A4）を出力する。番号表の大きな文字は「パレット番号-支番」、
 * バーコードは支番の13桁を使う。
 */
export const buildPalletLabels = (
    pallets: {
        palletNo: string;
        category: string;
        storageLocation?: string;
        storageLocationName?: string;
        details: PalletDetailItem[];
    }[]
): PalletNumberSheetLabel[] =>
    pallets.flatMap((pallet) => {
        const details = pallet.details ?? [];
        if (details.length === 0) {
            return [];
        }
        // 支番ごとに 1 枚。大きな文字はパレット番号-支番、バーコードは明細の barcode
        return details.map((detail) => ({
            category: pallet.category,
            palletNo: formatIssuedPalletNo(pallet.palletNo, detail.palletSubNo),
            barcodeValue: detail.barcode || '',
            itemCode: detail.itemCode || '',
            itemName: detail.itemName || '',
            quantity: detail.quantity,
            remark1: detail.memo1 || '',
            remark2: detail.memo2 || '',
        }));
    });

/**
 * パレット番号表を印刷する（印刷した枚数を返す。開けなかった場合は 0）
 *
 * @param pallets 印刷対象のパレット
 * @param targetWindow 呼び出し側で開いておいた印刷用ウィンドウ（省略時は内部で開く）
 * @param onUnsupported 印刷できなかった場合の通知（スマホの確認表示では使わない）
 * @param onPrinted スマホで「印刷する」のあと、確認を閉じたときに呼ぶ
 */
export const printPalletLabels = (
    pallets: {
        palletNo: string;
        category: string;
        storageLocation?: string;
        storageLocationName?: string;
        details: PalletDetailItem[];
    }[],
    targetWindow?: Window | null,
    onUnsupported?: () => void,
    onPrinted?: () => void
): number => {
    const labels = buildPalletLabels(pallets);
    if (labels.length === 0) {
        targetWindow?.close();
        return 0;
    }
    const printed = printPalletNumberSheet(labels, targetWindow, onUnsupported, onPrinted);
    return printed ? labels.length : 0;
};
