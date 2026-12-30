/**
 * 受入管理の仮データ。
 * 受入履歴の保存先テーブルがまだ無いため、ブラウザの sessionStorage に保持する。
 */

export interface ReceivingHistory {
    id: string;
    receiptNo: string;
    itemCode: string;
    itemName: string;
    /** 品目区分コード（1:製品 / それ以外:部品） */
    itemCategory: string;
    itemCategoryLabel: string;
    quantity: number;
    lotNo: string;
    operatorName: string;
    firstArticle: boolean;
    systemRemark: string;
    remark1: string;
    remark2: string;
    warehouseCode: string;
    warehouseName: string;
    receivedAt: string;
    /** パレット番号が発番済みなら編集できない */
    palletIssued: boolean;
    palletNo: string;
}

export interface ReceivingSearchCondition {
    warehouseCode: string;
    receivedFrom: string;
    receivedTo: string;
    itemCategories: string[];
    itemCode: string;
}

const STORAGE_KEY = 'ewReceivingHistories';

/** 製品かどうか。ロット番号は製品のときだけ入力できる */
export const isProductCategory = (category: string, label?: string) =>
    category === '1' || label === '製品';

/** 保管先が外部倉庫かどうか。パレット番号発番は外部倉庫の受入だけ出す */
export const isExternalWarehouse = (warehouseName: string) => warehouseName.includes('外部');

const INITIAL_ROWS: ReceivingHistory[] = [
    {
        id: 'rcv-1',
        receiptNo: 'U261124-001',
        itemCode: 'TL07-P-2L-SK',
        itemName: 'Nasta Box FRONT ポスト(2戸用)',
        itemCategory: '1',
        itemCategoryLabel: '製品',
        quantity: 20,
        lotNo: 'LOT-261124',
        operatorName: '佐藤　太郎',
        firstArticle: false,
        systemRemark: '',
        remark1: '',
        remark2: '',
        warehouseCode: '20',
        warehouseName: '外部倉庫A',
        receivedAt: '2026/11/24 10:30',
        palletIssued: false,
        palletNo: '',
    },
    {
        id: 'rcv-2',
        receiptNo: 'U261124-002',
        itemCode: 'MB805S-101-00',
        itemName: '名札パネル',
        itemCategory: '3',
        itemCategoryLabel: '部品',
        quantity: 100,
        lotNo: '',
        operatorName: '佐藤　太郎',
        firstArticle: true,
        systemRemark: '旧仕様の確認あり',
        remark1: '',
        remark2: '',
        warehouseCode: '10',
        warehouseName: '行田倉庫',
        receivedAt: '2026/11/24 11:10',
        palletIssued: false,
        palletNo: '',
    },
];

/** 受入履歴を読み込む */
export const loadReceivingHistories = (): ReceivingHistory[] => {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ROWS));
            return INITIAL_ROWS.map((row) => ({ ...row }));
        }
        const parsed = JSON.parse(raw) as ReceivingHistory[];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return INITIAL_ROWS.map((row) => ({ ...row }));
    }
};

/** 受入履歴を保存する */
export const saveReceivingHistories = (rows: ReceivingHistory[]) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
};

/** 受入番号を採番する */
export const nextReceiptNo = (rows: ReceivingHistory[]) => {
    const now = new Date();
    const stamp = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const prefix = `U${stamp}-`;
    const seq = rows
        .filter((row) => row.receiptNo.startsWith(prefix))
        .map((row) => Number(row.receiptNo.slice(prefix.length)) || 0)
        .reduce((max, value) => Math.max(max, value), 0);
    return `${prefix}${String(seq + 1).padStart(3, '0')}`;
};

/** 受入日時の表示文字列 */
export const nowText = () => {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

/** 日付比較用に数字だけにする */
export const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, 8);

/** 検索条件で受入履歴を絞り込む */
export const filterReceivingHistories = (rows: ReceivingHistory[], condition: ReceivingSearchCondition) => {
    const from = digitsOnly(condition.receivedFrom);
    const to = digitsOnly(condition.receivedTo);
    const itemCode = condition.itemCode.trim();
    return rows.filter((row) => {
        if (condition.warehouseCode && row.warehouseCode !== condition.warehouseCode && row.warehouseName !== condition.warehouseCode) {
            return false;
        }
        if (condition.itemCategories.length > 0 && !condition.itemCategories.includes(row.itemCategory)) {
            return false;
        }
        if (itemCode && !row.itemCode.includes(itemCode)) {
            return false;
        }
        const received = digitsOnly(row.receivedAt);
        if (from && received < from) {
            return false;
        }
        if (to && received > to) {
            return false;
        }
        return true;
    });
};

/** 受入番号から 1 件取得する */
export const findReceivingHistory = (receiptNo: string) =>
    loadReceivingHistories().find((row) => row.receiptNo === receiptNo);
