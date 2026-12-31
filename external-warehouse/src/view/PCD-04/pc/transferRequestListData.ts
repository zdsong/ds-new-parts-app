/**
 * 移動依頼一覧（PCD-04-1）の仮データ。
 * 品目単位の一覧データがまだ揃っていないため、画面確認用の行を返す。
 */

export interface TransferListRow {
    id: string;
    /** 移動依頼番号 */
    requestNo: string;
    /** 移動種別。画面イメージの仮行は XXXX のまま出す */
    moveType: string;
    /** 一覧に出すステータス */
    statusLabel: string;
    /** 検索条件のステータス。依頼済・移動中・移動完了 */
    statusKey: string;
    sourceWarehouse: string;
    destWarehouse: string;
    /** 移動希望日（yyyy/MM/dd） */
    desiredDate: string;
    itemCode: string;
    itemName: string;
    moveQty: number;
}

export interface OptionItem {
    key: string;
    value: string;
}

/** 依頼種別 */
export const REQUEST_TYPE_OPTIONS: OptionItem[] = [
    { key: '出庫', value: '出庫依頼' },
    { key: '入庫', value: '入庫依頼' },
];

/** ステータス */
export const STATUS_OPTIONS: OptionItem[] = [
    { key: '依頼済', value: '依頼済' },
    { key: '移動中', value: '移動中' },
    { key: '移動完了', value: '移動完了' },
];

/** 画面イメージに合わせた倉庫の選択肢 */
export const WAREHOUSE_OPTIONS: OptionItem[] = [
    { key: '新群流倉庫', value: '新群流倉庫' },
    { key: '行田倉庫', value: '行田倉庫' },
    { key: 'テスコ', value: 'テスコ' },
];

/** 画面イメージの先頭行。以降は同じ並びで件数を足す */
const IMAGE_ROWS: Omit<TransferListRow, 'id'>[] = [
    {
        requestNo: 'O261001-001',
        moveType: '出庫',
        statusLabel: '移動依頼',
        statusKey: '依頼済',
        sourceWarehouse: '新群流倉庫',
        destWarehouse: '行田倉庫',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 120,
    },
    {
        requestNo: 'O261000-001',
        moveType: '出庫',
        statusLabel: '移動完了',
        statusKey: '移動完了',
        sourceWarehouse: '新群流倉庫',
        destWarehouse: '行田倉庫',
        desiredDate: '2026/10/02',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 120,
    },
    {
        requestNo: 'O269030-001',
        moveType: '出庫',
        statusLabel: '移動完了',
        statusKey: '移動完了',
        sourceWarehouse: '新群流倉庫',
        destWarehouse: '行田倉庫',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 120,
    },
    {
        requestNo: 'I260930-001',
        moveType: '入庫',
        statusLabel: 'XXXX',
        statusKey: '依頼済',
        sourceWarehouse: '行田倉庫',
        destWarehouse: '',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 30,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: '出庫',
        statusLabel: 'XXXX',
        statusKey: '移動中',
        sourceWarehouse: '新群流倉庫',
        destWarehouse: '行田倉庫',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 15,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: '出庫',
        statusLabel: 'XXXX',
        statusKey: '移動中',
        sourceWarehouse: 'テスコ',
        destWarehouse: '行田倉庫',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 240,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: 'XXXX',
        statusLabel: 'XXXX',
        statusKey: '依頼済',
        sourceWarehouse: 'XXXXXXX',
        destWarehouse: 'XXXXXX',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 240,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: 'XXXX',
        statusLabel: 'XXXX',
        statusKey: '依頼済',
        sourceWarehouse: 'XXXXXXX',
        destWarehouse: 'XXXXXX',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 240,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: 'XXXX',
        statusLabel: 'XXXX',
        statusKey: '依頼済',
        sourceWarehouse: 'XXXXXXX',
        destWarehouse: 'XXXXXX',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 96,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: 'XXXX',
        statusLabel: 'XXXX',
        statusKey: '依頼済',
        sourceWarehouse: 'XXXXXXX',
        destWarehouse: 'XXXXXX',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 24,
    },
    {
        requestNo: 'XXXXXXXX',
        moveType: 'XXXX',
        statusLabel: 'XXXX',
        statusKey: '依頼済',
        sourceWarehouse: 'XXXXXXX',
        destWarehouse: 'XXXXXX',
        desiredDate: '2026/10/10',
        itemCode: 'XXXXXX',
        itemName: 'XXXXXX',
        moveQty: 12,
    },
];

const EXTRA_QTY = [12, 48, 60, 80, 100, 150];
const EXTRA_STATUS: Array<{ statusLabel: string; statusKey: string }> = [
    { statusLabel: '移動依頼', statusKey: '依頼済' },
    { statusLabel: '移動中', statusKey: '移動中' },
    { statusLabel: '移動完了', statusKey: '移動完了' },
];

/** 一覧確認用に 120 件を返す */
export const loadTransferListRows = (): TransferListRow[] => {
    const rows: TransferListRow[] = IMAGE_ROWS.map((row, index) => ({
        ...row,
        id: String(index + 1),
    }));

    // 画面イメージは 120 件。先頭 10 件のあとを同じ列構成で埋める
    for (let index = rows.length; index < 120; index += 1) {
        const inbound = index % 3 === 0;
        const status = EXTRA_STATUS[index % EXTRA_STATUS.length];
        const day = String((index % 28) + 1).padStart(2, '0');
        rows.push({
            id: String(index + 1),
            requestNo: `${inbound ? 'I' : 'O'}2610${day}-${String(index + 1).padStart(3, '0')}`,
            moveType: inbound ? '入庫' : '出庫',
            statusLabel: status.statusLabel,
            statusKey: status.statusKey,
            sourceWarehouse: inbound ? '行田倉庫' : index % 2 === 0 ? '新群流倉庫' : 'テスコ',
            destWarehouse: inbound ? '新群流倉庫' : '行田倉庫',
            desiredDate: `2026/10/${day}`,
            itemCode: `ITEM${String((index % 20) + 1).padStart(3, '0')}`,
            itemName: `品目${(index % 20) + 1}`,
            moveQty: EXTRA_QTY[index % EXTRA_QTY.length],
        });
    }
    return rows;
};
