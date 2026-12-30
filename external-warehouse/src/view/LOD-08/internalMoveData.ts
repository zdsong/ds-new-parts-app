/**
 * 倉庫内移動の一時保存。
 * バックエンドに保存リストが無いため、ブラウザの sessionStorage に保持する。
 */

export interface SavedMovePallet {
    id: string;
    palletNo: string;
    itemCode: string;
    itemName: string;
    categoryLabel: string;
    quantity: number;
    operatorName: string;
    firstArticle: string;
    systemRemark: string;
    warehouseName: string;
    remark1: string;
    remark2: string;
    savedAt: string;
}

const STORAGE_KEY = 'ewInternalMoveSaved';

/** 保存リストを読む */
export const loadSavedMovePallets = (): SavedMovePallet[] => {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return [];
        }
        const parsed = JSON.parse(raw) as SavedMovePallet[];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

/** 保存リストを書き込む */
export const saveSavedMovePallets = (rows: SavedMovePallet[]) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
};

/** 現在日時を表示用にする */
export const nowText = (): string => {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};
