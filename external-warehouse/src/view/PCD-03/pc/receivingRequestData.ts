/**
 * 受入依頼画面の仮データ。
 * バックエンド未接続のため、ブラウザの sessionStorage に保持する。
 */

export interface ReceivingItem {
    id: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    remark: string;
}

export interface ReceivingRequest {
    id: string;
    requestNo: string;
    warehouse: string;
    plannedDate: string;
    status: '未対応' | '受入完了';
    requester: string;
    deliveryNote: string;
    remark: string;
    registeredAt: string;
    updatedAt: string;
    items: ReceivingItem[];
}

export interface ItemMaster {
    id: string;
    itemCode: string;
    itemName: string;
}

const STORAGE_KEY = 'ewReceivingRequests';

/** 詳細・編集を直接開いたときに表示する仮の受入依頼番号 */
export const DEMO_RECEIVING_REQUEST_NO = 'I261001-001';

/** 倉庫の仮選択肢 */
export const WAREHOUSE_OPTIONS = [
    { key: '行田倉庫', value: '行田倉庫' },
    { key: '外部倉庫A', value: '外部倉庫A' },
    { key: '外部倉庫B', value: '外部倉庫B' },
];

/** ステータスの仮選択肢 */
export const STATUS_OPTIONS = [
    { key: '未対応', value: '未対応' },
    { key: '受入完了', value: '受入完了' },
];

/** 品目検索 popup 用の仮マスタ */
export const ITEM_MASTER: ItemMaster[] = [
    { id: 'item-1', itemCode: 'MB805S-101-00', itemName: '名札パネル' },
    { id: 'item-2', itemCode: 'MB1AMN-113-02', itemName: '名札用紙' },
    { id: 'item-3', itemCode: 'NPC760S-P-007-00', itemName: 'インターホン養生カバー' },
    { id: 'item-4', itemCode: 'AKAZA0031A', itemName: '内外2Aベース 成形' },
    { id: 'item-5', itemCode: 'B1213-04-3x30-S', itemName: '薄平リベット' },
    { id: 'item-6', itemCode: 'DA-AP-LBR-013-00', itemName: 'ポールキャップ（下）' },
    { id: 'item-7', itemCode: 'DA-AP-007-03', itemName: 'ストッパー' },
    { id: 'item-8', itemCode: 'FEF405-200-00', itemName: 'プレートASSY' },
    { id: 'item-9', itemCode: 'HC35-000-01', itemName: 'フレキシブルブラケット' },
    { id: 'item-10', itemCode: 'HN-6-001', itemName: '滑り止め(HN-6床板用)' },
    { id: 'item-11', itemCode: 'SRV3G-108-00', itemName: 'フィルター' },
    { id: 'item-12', itemCode: 'TLG-701-01', itemName: 'ダイヤル錠' },
];

const sampleItems = (): ReceivingItem[] => [
    { id: 'line-1', itemCode: 'MB805S-101-00', itemName: '名札パネル', quantity: 1000, remark: '' },
    { id: 'line-2', itemCode: 'MB1AMN-113-02', itemName: '名札用紙', quantity: 1000, remark: '' },
    { id: 'line-3', itemCode: 'NPC760S-P-007-00', itemName: 'インターホン養生カバー', quantity: 500, remark: '' },
];

/** 初期の受入依頼一覧 */
const INITIAL_ROWS: ReceivingRequest[] = [
    {
        id: 'req-1',
        requestNo: 'I261001-001',
        warehouse: '行田倉庫',
        plannedDate: '2026/10/01',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '1～6は行田、7以降は外部倉庫',
        registeredAt: '2026/10/01 10:00',
        updatedAt: '2026/10/01 10:00',
        items: sampleItems(),
    },
    {
        id: 'req-2',
        requestNo: 'I261002-001',
        warehouse: '外部倉庫A',
        plannedDate: '2026/10/02',
        status: '受入完了',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '受入済み',
        registeredAt: '2026/10/01 11:00',
        updatedAt: '2026/10/02 09:00',
        items: sampleItems(),
    },
    {
        id: 'req-3',
        requestNo: 'I261003-001',
        warehouse: '外部倉庫B',
        plannedDate: '2026/10/03',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '',
        remark: '',
        registeredAt: '2026/10/02 15:20',
        updatedAt: '2026/10/02 15:20',
        items: sampleItems().slice(0, 2),
    },
    {
        id: 'req-4',
        requestNo: 'I261004-001',
        warehouse: '行田倉庫',
        plannedDate: '2026/10/05',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '午前納品',
        registeredAt: '2026/10/03 09:10',
        updatedAt: '2026/10/03 09:10',
        items: sampleItems(),
    },
    {
        id: 'req-5',
        requestNo: 'I261005-001',
        warehouse: '外部倉庫A',
        plannedDate: '2026/10/06',
        status: '受入完了',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '',
        registeredAt: '2026/10/03 13:00',
        updatedAt: '2026/10/06 16:40',
        items: sampleItems().slice(0, 1),
    },
    {
        id: 'req-6',
        requestNo: 'I261006-001',
        warehouse: '行田倉庫',
        plannedDate: '2026/10/08',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '',
        remark: '連絡事項なし',
        registeredAt: '2026/10/04 10:00',
        updatedAt: '2026/10/04 10:00',
        items: sampleItems(),
    },
    {
        id: 'req-7',
        requestNo: 'I261007-001',
        warehouse: '外部倉庫B',
        plannedDate: '2026/10/09',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '',
        registeredAt: '2026/10/05 08:30',
        updatedAt: '2026/10/05 08:30',
        items: sampleItems().slice(1),
    },
    {
        id: 'req-8',
        requestNo: 'I261008-001',
        warehouse: '外部倉庫A',
        plannedDate: '2026/10/10',
        status: '受入完了',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '検品済み',
        registeredAt: '2026/10/06 14:00',
        updatedAt: '2026/10/10 17:00',
        items: sampleItems(),
    },
    {
        id: 'req-9',
        requestNo: 'I261009-001',
        warehouse: '行田倉庫',
        plannedDate: '2026/10/12',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '',
        remark: '',
        registeredAt: '2026/10/07 09:45',
        updatedAt: '2026/10/07 09:45',
        items: sampleItems(),
    },
    {
        id: 'req-10',
        requestNo: 'I261010-001',
        warehouse: '外部倉庫B',
        plannedDate: '2026/10/13',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '午後指定',
        registeredAt: '2026/10/08 11:15',
        updatedAt: '2026/10/08 11:15',
        items: sampleItems().slice(0, 2),
    },
    {
        id: 'req-11',
        requestNo: 'I261011-001',
        warehouse: '行田倉庫',
        plannedDate: '2026/10/15',
        status: '未対応',
        requester: '佐藤　太郎',
        deliveryNote: '納品書.pdf',
        remark: '',
        registeredAt: '2026/10/09 10:05',
        updatedAt: '2026/10/09 10:05',
        items: sampleItems(),
    },
    {
        id: 'req-12',
        requestNo: 'I261012-001',
        warehouse: '外部倉庫A',
        plannedDate: '2026/10/16',
        status: '受入完了',
        requester: '佐藤　太郎',
        deliveryNote: '',
        remark: '',
        registeredAt: '2026/10/10 16:00',
        updatedAt: '2026/10/16 12:00',
        items: sampleItems().slice(0, 1),
    },
];

const cloneRows = (rows: ReceivingRequest[]): ReceivingRequest[] =>
    rows.map((row) => ({
        ...row,
        items: row.items.map((item) => ({ ...item })),
    }));

/** 保存済みの受入依頼を読む。未保存または空なら初期データを使う */
export const loadReceivingRequests = (): ReceivingRequest[] => {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) {
            const initial = cloneRows(INITIAL_ROWS);
            saveReceivingRequests(initial);
            return initial;
        }
        const parsed = JSON.parse(raw) as ReceivingRequest[];
        if (!Array.isArray(parsed) || parsed.length === 0) {
            const initial = cloneRows(INITIAL_ROWS);
            saveReceivingRequests(initial);
            return initial;
        }
        return parsed;
    } catch {
        const initial = cloneRows(INITIAL_ROWS);
        saveReceivingRequests(initial);
        return initial;
    }
};

/** 受入依頼一覧を保存する */
export const saveReceivingRequests = (rows: ReceivingRequest[]) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
};

/** 受入依頼番号で 1 件取得する */
export const findReceivingRequest = (requestNo: string): ReceivingRequest | undefined =>
    loadReceivingRequests().find((row) => row.requestNo === requestNo);

/**
 * 画面表示用の受入依頼を返す。
 * 番号が無いときは WF の見本と同じ仮データを使う。
 */
export const resolveReceivingRequest = (requestNo?: string): ReceivingRequest | undefined => {
    const rows = loadReceivingRequests();
    if (requestNo) {
        return rows.find((row) => row.requestNo === requestNo);
    }
    return rows.find((row) => row.requestNo === DEMO_RECEIVING_REQUEST_NO) || rows[0];
};

/** 次の受入依頼番号を採番する */
export const nextRequestNo = (rows: ReceivingRequest[]): string => {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const prefix = `I${yy}${mm}${dd}-`;
    const seq = rows
        .map((row) => row.requestNo)
        .filter((requestNo) => requestNo.startsWith(prefix))
        .map((requestNo) => Number(requestNo.slice(prefix.length)) || 0)
        .reduce((max, value) => Math.max(max, value), 0);
    return `${prefix}${String(seq + 1).padStart(3, '0')}`;
};

/** 画面表示用の現在日時 */
export const nowText = (): string => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mi = String(now.getMinutes()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
};

/** 日付文字列から数字だけを取り出す */
export const digitsOnly = (value: string): string => (value || '').replace(/[^0-9]/g, '');
