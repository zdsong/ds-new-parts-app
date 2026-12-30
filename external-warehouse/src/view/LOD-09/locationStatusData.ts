/**
 * 保管状況確認のデータ組み立て。
 * ロケーションマスタと在庫一覧、ロケ詳細を合わせて品目単位の行にする。
 */

export interface LocationStatusRow {
    id: string;
    whCd: string;
    warehouse: string;
    locCd: string;
    itemCode: string;
    itemName: string;
    palletNo: string;
    quantity: number;
    inboundDate: string;
    lotNo: string;
    firstArticle: string;
    systemRemark: string;
    storageType: string;
    empty: boolean;
}

export interface LocationStatusCondition {
    warehouse: string;
    storageTypes: string[];
    locCd: string;
    palletNo: string;
    itemCode: string;
    itemName: string;
    inboundFrom: string;
    inboundTo: string;
    firstArticle: string;
}

export interface LocationSummaryRow {
    id: string;
    whCd: string;
    locCd: string;
    status: string;
    itemCount: number;
}

type ApiRequest = (
    type: string,
    url: string,
    options?: any,
    queryParams?: any,
    loadingShow?: boolean,
    notifyShow?: boolean
) => Promise<any>;

/** 数字だけを取り出す */
export const digitsOnly = (value: string): string => (value || '').replace(/[^0-9]/g, '');

/** 保管状況の行を取得する */
export const loadLocationStatusRows = async (request: ApiRequest, warehouse: string): Promise<LocationStatusRow[]> => {
    const locationResult = await request(
        'get',
        'api/master/location/list',
        { whCd: warehouse, pageNum: 1, pageSize: 100000 },
        {},
        true,
        false
    );
    const locations = Array.isArray(locationResult?.rows) ? locationResult.rows : [];
    const inventoryResult = await request(
        'get',
        'api/inventory/list',
        {},
        { whCd: warehouse, locCd: '', itemCode: '', itemName: '' },
        false,
        false
    );
    const inventory = Array.isArray(inventoryResult?.data) ? inventoryResult.data : [];
    const occupied = new Set(
        inventory.map((row: { whCd?: string; location?: string }) => `${row.whCd || ''}|${row.location || ''}`)
    );

    const rows: LocationStatusRow[] = [];
    for (const location of locations) {
        const whCd = location.whCd || '';
        const locCd = location.locCd || '';
        const key = `${whCd}|${locCd}`;
        if (!occupied.has(key)) {
            rows.push({
                id: `empty-${whCd}-${locCd}`,
                whCd,
                warehouse: location.whNm || whCd,
                locCd,
                itemCode: '',
                itemName: '（空きロケ）',
                palletNo: '',
                quantity: 0,
                inboundDate: '',
                lotNo: '',
                firstArticle: '',
                systemRemark: '',
                storageType: location.locType || '',
                empty: true,
            });
            continue;
        }
        const detail = await request('get', 'api/inventory/location', {}, { whCd, locCd }, false, false);
        const pallets = Array.isArray(detail?.data?.pallets) ? detail.data.pallets : [];
        pallets.forEach((pallet: { palletNo?: string; storagePeriod?: string; items?: any[] }) => {
            (pallet.items || []).forEach((item: any, index: number) => {
                rows.push({
                    id: `${whCd}-${locCd}-${pallet.palletNo || ''}-${item.itemCode || index}`,
                    whCd,
                    warehouse: location.whNm || whCd,
                    locCd,
                    itemCode: item.itemCode || '',
                    itemName: item.itemName || '',
                    palletNo: pallet.palletNo || '',
                    quantity: Number(item.quantity ?? 0),
                    inboundDate: pallet.storagePeriod || '',
                    lotNo: '',
                    firstArticle: '',
                    systemRemark: '',
                    storageType: item.storageType || location.locType || '',
                    empty: false,
                });
            });
        });
    }
    return rows;
};

/** 保管状況の行を絞り込む */
export const filterLocationStatusRows = (
    rows: LocationStatusRow[],
    condition: LocationStatusCondition
): LocationStatusRow[] => {
    const start = digitsOnly(condition.inboundFrom);
    const end = digitsOnly(condition.inboundTo);
    return rows.filter((row) => {
        if (condition.warehouse && row.whCd !== condition.warehouse) return false;
        if (condition.locCd && !row.locCd.includes(condition.locCd)) return false;
        if (condition.palletNo && !row.palletNo.includes(condition.palletNo)) return false;
        if (condition.itemCode && !row.itemCode.includes(condition.itemCode)) return false;
        if (condition.itemName && !row.itemName.includes(condition.itemName)) return false;
        if (condition.storageTypes.length > 0 && !condition.storageTypes.includes(row.storageType)) return false;
        if (condition.firstArticle === '1' && row.firstArticle !== 'あり') return false;
        if (condition.firstArticle === '0' && row.firstArticle === 'あり') return false;
        const inbound = digitsOnly(row.inboundDate);
        if (start && inbound && inbound < start) return false;
        if (end && inbound && inbound > end) return false;
        return true;
    });
};

/** SP 用にロケ単位へまとめる */
export const toLocationSummaries = (rows: LocationStatusRow[]): LocationSummaryRow[] => {
    const map = new Map<string, LocationSummaryRow>();
    rows.forEach((row) => {
        const key = `${row.whCd}|${row.locCd}`;
        const current = map.get(key) || {
            id: key,
            whCd: row.whCd,
            locCd: row.locCd,
            status: '空き',
            itemCount: 0,
        };
        if (!row.empty) {
            current.status = '使用中';
            current.itemCount += 1;
        }
        map.set(key, current);
    });
    return Array.from(map.values());
};

/** 占有率を計算する */
export const occupancyText = (rows: LocationStatusRow[]): string => {
    const locations = toLocationSummaries(rows);
    if (locations.length === 0) {
        return '0%';
    }
    const used = locations.filter((row) => row.status === '使用中').length;
    return `${((used / locations.length) * 100).toFixed(1)}%`;
};
