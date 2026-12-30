/**
 * タスク管理画面のデータ。
 * 受入依頼は受入依頼画面と同じ仮データを品目単位に展開する。
 * 移動依頼は移動依頼一覧 API と詳細 API から品目単位で組み立てる。
 */

import {
    digitsOnly,
    loadReceivingRequests,
    ReceivingRequest,
} from '../PCD-03/pc/receivingRequestData';

export { digitsOnly };

/** タスク種別の切替先 */
export const TASK_TABS = [
    { label: '受入依頼', path: '/LOD-03-1' },
    { label: '移動依頼(入庫)', path: '/LOD-03-3' },
    { label: '移動依頼(出庫)', path: '/LOD-03-5' },
] as const;

/** 行田工場の倉庫コード。物流から見た入庫は行田から外部倉庫へ向かう */
export const GYODA_WH_CD = '10';

/** 一覧に出すステータス */
export const TASK_STATUS_OPTIONS = [
    { key: '未対応', value: '未対応' },
    { key: '受入完了', value: '受入完了' },
];

export type TaskStatus = '未対応' | '受入完了';

/** 受入依頼の品目行 */
export interface ReceivingTaskRow {
    id: string;
    requestNo: string;
    status: TaskStatus;
    plannedDate: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    warehouse: string;
    remark: string;
    attachment: string;
}

/** 受入依頼一覧の検索条件 */
export interface ReceivingTaskCondition {
    warehouse: string;
    plannedFrom: string;
    plannedTo: string;
    statuses: string[];
}

/** 移動依頼の品目行 */
export interface MoveTaskRow {
    id: string;
    requestNo: string;
    status: TaskStatus;
    desiredDate: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    sourceWhCd: string;
    destWhCd: string;
    sourceWarehouse: string;
    destWarehouse: string;
    remark: string;
}

/** 移動依頼一覧の検索条件 */
export interface MoveTaskCondition {
    sourceWhCd: string;
    destWhCd: string;
    plannedFrom: string;
    plannedTo: string;
    statuses: string[];
}

export type MoveDirection = 'inbound' | 'outbound';

type ApiRequest = (
    type: string,
    url: string,
    options?: any,
    queryParams?: any,
    loadingShow?: boolean,
    notifyShow?: boolean
) => Promise<any>;

interface TransferListItem {
    itemCode?: string;
    itemName?: string;
}

interface TransferListRow {
    id?: string;
    requestNo?: string;
    status?: string;
    sourceWhCd?: string;
    destWhCd?: string;
    sourceWarehouse?: string;
    destWarehouse?: string;
    desiredDate?: string;
    memo?: string;
    items?: TransferListItem[];
}

interface TransferDetailLine {
    detailNo?: number;
    itemCode?: string;
    itemName?: string;
    usedQty?: number;
}

/** 移動状況を WF のステータスへ寄せる */
export const toTaskStatus = (status?: string): TaskStatus => (status === 'TF_F' ? '受入完了' : '未対応');

/** 受入依頼を品目単位の行にする */
export const loadReceivingTaskRows = (): ReceivingTaskRow[] => {
    const rows: ReceivingTaskRow[] = [];
    loadReceivingRequests().forEach((request: ReceivingRequest) => {
        request.items.forEach((item) => {
            rows.push({
                id: `${request.requestNo}-${item.id}`,
                requestNo: request.requestNo,
                status: request.status,
                plannedDate: request.plannedDate,
                itemCode: item.itemCode,
                itemName: item.itemName,
                quantity: item.quantity,
                warehouse: request.warehouse,
                remark: item.remark || request.remark,
                attachment: request.deliveryNote,
            });
        });
    });
    return rows;
};

/** 受入依頼の品目行を絞り込む */
export const filterReceivingTaskRows = (
    rows: ReceivingTaskRow[],
    condition: ReceivingTaskCondition
): ReceivingTaskRow[] => {
    const start = digitsOnly(condition.plannedFrom);
    const end = digitsOnly(condition.plannedTo);
    return rows.filter((row) => {
        if (condition.warehouse && row.warehouse !== condition.warehouse) {
            return false;
        }
        if (condition.statuses.length > 0 && !condition.statuses.includes(row.status)) {
            return false;
        }
        const planned = digitsOnly(row.plannedDate);
        if (start && planned < start) {
            return false;
        }
        if (end && planned > end) {
            return false;
        }
        return true;
    });
};

/** 物流から見た入庫か出庫かを判定する */
const matchesDirection = (row: TransferListRow, direction: MoveDirection): boolean => {
    const source = row.sourceWhCd || '';
    const dest = row.destWhCd || '';
    if (direction === 'inbound') {
        return source === GYODA_WH_CD && dest !== GYODA_WH_CD;
    }
    return source !== GYODA_WH_CD && dest === GYODA_WH_CD;
};

/** 移動依頼を品目単位で取得する */
export const loadMoveTaskRows = async (
    request: ApiRequest,
    direction: MoveDirection
): Promise<MoveTaskRow[]> => {
    const result = await request('get', 'api/transfer/list', {}, {}, true, false);
    const headers: TransferListRow[] = Array.isArray(result?.data) ? result.data : [];
    const targets = headers.filter((row) => matchesDirection(row, direction));
    const rows: MoveTaskRow[] = [];

    for (const header of targets) {
        const requestNo = header.requestNo || '';
        let lines: TransferDetailLine[] = [];
        if (requestNo) {
            try {
                const detail = await request('get', 'api/transfer/detail', {}, { requestNo }, false, false);
                lines = Array.isArray(detail?.data?.details) ? detail.data.details : [];
            } catch (error) {
                console.error(error);
            }
        }
        if (lines.length === 0) {
            lines = (header.items || []).map((item, index) => ({
                detailNo: index + 1,
                itemCode: item.itemCode,
                itemName: item.itemName,
                usedQty: 0,
            }));
        }
        lines.forEach((line, index) => {
            rows.push({
                id: `${requestNo}-${line.detailNo ?? index + 1}`,
                requestNo,
                status: toTaskStatus(header.status),
                desiredDate: header.desiredDate || '',
                itemCode: line.itemCode || '',
                itemName: line.itemName || '',
                quantity: Number(line.usedQty ?? 0),
                sourceWhCd: header.sourceWhCd || '',
                destWhCd: header.destWhCd || '',
                sourceWarehouse: header.sourceWarehouse || '',
                destWarehouse: header.destWarehouse || '',
                remark: header.memo || '',
            });
        });
    }
    return rows;
};

/** 移動依頼の品目行を絞り込む */
export const filterMoveTaskRows = (rows: MoveTaskRow[], condition: MoveTaskCondition): MoveTaskRow[] => {
    const start = digitsOnly(condition.plannedFrom);
    const end = digitsOnly(condition.plannedTo);
    return rows.filter((row) => {
        if (condition.sourceWhCd && row.sourceWhCd !== condition.sourceWhCd) {
            return false;
        }
        if (condition.destWhCd && row.destWhCd !== condition.destWhCd) {
            return false;
        }
        if (condition.statuses.length > 0 && !condition.statuses.includes(row.status)) {
            return false;
        }
        const planned = digitsOnly(row.desiredDate);
        if (start && planned < start) {
            return false;
        }
        if (end && planned > end) {
            return false;
        }
        return true;
    });
};

/** SP の検索条件要約を組み立てる */
export const receivingConditionSummary = (condition: ReceivingTaskCondition): string => {
    const parts = [
        condition.warehouse,
        condition.plannedFrom || condition.plannedTo,
        condition.statuses.length > 0 ? `ステータス：${condition.statuses.join('・')}` : '',
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' ') : '条件なし';
};

/** SP の移動依頼検索条件要約を組み立てる */
export const moveConditionSummary = (
    condition: MoveTaskCondition,
    warehouseName: (code: string) => string
): string => {
    const route = [warehouseName(condition.sourceWhCd), warehouseName(condition.destWhCd)].filter(Boolean).join(' → ');
    const parts = [
        route,
        condition.plannedFrom || condition.plannedTo,
        condition.statuses.length > 0 ? `ステータス：${condition.statuses.join('・')}` : '',
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' ') : '条件なし';
};
