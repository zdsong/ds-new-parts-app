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

/** 保管区分の選択肢。画面イメージの文言に合わせる */
export const STORAGE_TYPE_OPTIONS = [
    { key: 'ACTIVE', value: '稼働' },
    { key: 'INACTIVE', value: '不稼働' },
    { key: 'DISPOSAL_CANDIDATE', value: '廃棄予定' },
    { key: 'SP', value: 'SP' },
];

/** 保管区分が、選んだコードまたは表示名と一致するか */
const matchesStorageType = (storageType: string, selected: string[]): boolean => {
    if (selected.length === 0) return true;
    return selected.some((value) => {
        if (storageType === value) return true;
        const option = STORAGE_TYPE_OPTIONS.find((item) => item.key === value || item.value === value);
        return Boolean(option && (storageType === option.key || storageType === option.value));
    });
};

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
        if (!matchesStorageType(row.storageType, condition.storageTypes)) return false;
        const firstArticle = row.firstArticle === 'あり' || row.firstArticle === '○';
        if (condition.firstArticle === '1' && !firstArticle) return false;
        if (condition.firstArticle === '0' && firstArticle) return false;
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

/** PC 保管状況確認の画面イメージ用データ。ロケ単位で並べる */
export const PC_SAMPLE_LOCATION_ROWS: LocationStatusRow[] = [
    {
        id: 'pc-1',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-1-1-1',
        itemCode: 'AKAZA0031A',
        itemName: '内外2Aベース1成形',
        palletNo: 'B261213-001',
        quantity: 120,
        inboundDate: '2026/12/13',
        lotNo: '',
        firstArticle: '○',
        systemRemark: 'XXXXXXXXXX',
        storageType: 'ACTIVE',
        empty: false,
    },
    {
        id: 'pc-2',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-1-1-2',
        itemCode: 'B1213-04-3x30-S',
        itemName: '薄平リベット',
        palletNo: 'B261214-001',
        quantity: 120,
        inboundDate: '2026/12/14',
        lotNo: '',
        firstArticle: '○',
        systemRemark: 'XXXXXXXXXX',
        storageType: 'ACTIVE',
        empty: false,
    },
    {
        id: 'pc-3',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-1-1-2',
        itemCode: 'DA-AP-LBR-013-00',
        itemName: 'ボールキャップ（下）',
        palletNo: 'B261214-002',
        quantity: 120,
        inboundDate: '2026/12/14',
        lotNo: '',
        firstArticle: '○',
        systemRemark: 'XXXXXXXXXX',
        storageType: 'ACTIVE',
        empty: false,
    },
    {
        id: 'pc-4',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-1-1-3',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-5',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-2-1',
        itemCode: 'DA-AP-007-03',
        itemName: 'ストッパー',
        palletNo: 'B261214-003',
        quantity: 30,
        inboundDate: '2026/12/14',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: 'INACTIVE',
        empty: false,
    },
    {
        id: 'pc-6',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-2-1',
        itemCode: 'FEF405-200-00',
        itemName: 'プレートASSY',
        palletNo: 'B251030-001',
        quantity: 15,
        inboundDate: '2026/10/30',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: 'INACTIVE',
        empty: false,
    },
    {
        id: 'pc-7',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-2-2',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-8',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-2-3',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-9',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-3-1',
        itemCode: 'HC35-000-01',
        itemName: 'フレキシブルブラケット',
        palletNo: 'B261215-001',
        quantity: 240,
        inboundDate: '2026/12/15',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: 'DISPOSAL_CANDIDATE',
        empty: false,
    },
    {
        id: 'pc-10',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-3-1',
        itemCode: 'HN-6-001',
        itemName: '滑り止め(HN-6床板用)',
        palletNo: 'B261215-002',
        quantity: 240,
        inboundDate: '2026/12/15',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: 'DISPOSAL_CANDIDATE',
        empty: false,
    },
    {
        id: 'pc-11',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-3-1',
        itemCode: 'SRV3G-108-00',
        itemName: 'フィルター',
        palletNo: 'B261215-003',
        quantity: 240,
        inboundDate: '2026/12/15',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: 'SP',
        empty: false,
    },
    {
        id: 'pc-12',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-3-2',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-13',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-3-3',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-14',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-4-1',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-15',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-4-2',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
    {
        id: 'pc-16',
        whCd: '',
        warehouse: '',
        locCd: 'A-1-4-3',
        itemCode: '',
        itemName: '（空きロケ）',
        palletNo: '',
        quantity: 0,
        inboundDate: '',
        lotNo: '',
        firstArticle: '',
        systemRemark: '',
        storageType: '',
        empty: true,
    },
];

/** SP 画面イメージのロケ番。PC の4段ロケ番を3段へ合わせる */
const toSpLocCd = (locCd: string): string => {
    const mapped: Record<string, string> = {
        'A-1-1-1-1': 'A-1-1-1',
        'A-1-1-1-2': 'A-1-1-2',
        'A-1-1-1-3': 'A-1-1-3',
    };
    return mapped[locCd] || locCd;
};

/** SP 保管状況確認の画面イメージ用データ。品目は PC と同じ内容を使う */
export const SP_SAMPLE_LOCATION_ROWS: LocationStatusRow[] = PC_SAMPLE_LOCATION_ROWS.filter(
    // 画面イメージの A-1-3-1 は品目数 2 なので、3件目は出さない
    (row) => !(row.locCd === 'A-1-3-1' && row.itemCode === 'SRV3G-108-00')
).map((row) => ({
    ...row,
    id: row.id.replace('pc-', 'sp-'),
    locCd: toSpLocCd(row.locCd),
}));

/** 占有率を計算する */
export const occupancyText = (rows: LocationStatusRow[]): string => {
    const locations = toLocationSummaries(rows);
    if (locations.length === 0) {
        return '0%';
    }
    const used = locations.filter((row) => row.status === '使用中').length;
    return `${((used / locations.length) * 100).toFixed(1)}%`;
};
