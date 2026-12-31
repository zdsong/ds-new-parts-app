import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import SpPageNav, { useFittedSpList } from '../../../compontent/SpPageNav';
import SpPageSize, { SP_PAGE_SIZE_CHOICES } from '../../../compontent/SpPageSize';
import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import { formatPalletSubNo, fromApiPallet, printPalletLabels } from '../../../utils/palletData';
import type { ApiPallet, OptionItem, PalletRow } from '../../../utils/palletData';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';
import LOD_05_2, { type PalletSearchCondition } from './LOD-05-2';

/**
 * パレット番号一覧画面（LOD-05-1 / SP）
 *
 * 画面イメージ：上にパレット番号読取とパレット番号発番、その下に検索条件と条件を変更。
 * 一覧カードは受入履歴一覧（SP）と同じ並びにする。
 * 検索条件は PC のパレット番号表印刷と同じ項目で絞り込む。
 * パレット番号をタップすると情報詳細へ遷移する。
 * カードには支番を出さない。パレット番号出力で、そのパレットの番号表を印刷する。
 */
const INITIAL_CONDITION: PalletSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
    printStatuses: [],
    csvStatuses: [],
};

const DEFAULT_CATEGORY_OPTIONS: OptionItem[] = [
    { key: '1', value: '製品' },
    { key: '3', value: '部品' },
];

const PRINT_OPTIONS: OptionItem[] = [
    { key: '0', value: '未印刷' },
    { key: '1', value: '印刷済' },
];

const CSV_OPTIONS: OptionItem[] = [
    { key: '0', value: '未出力' },
    { key: '1', value: '出力済' },
];

const CSV_STORAGE_KEY = 'ewPalletCsvExported';

const cardStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '12px',
    border: '1px solid #e4e4e4',
    borderRadius: '10px',
    backgroundColor: '#ffffff',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.06)',
    width: '100%',
    boxSizing: 'border-box',
};

const fullButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: '100%',
    minWidth: 0,
};

/** カード内のパレット番号出力。文字が長いので幅を広げる */
const outputButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: 'auto',
    minWidth: '168px',
    padding: '0 16px',
};

/** 日付比較用に数字だけにする */
const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, 8);

/** CSV 出力済みのパレット番号を読む */
const loadCsvExported = (): Set<string> => {
    try {
        const parsed = JSON.parse(sessionStorage.getItem(CSV_STORAGE_KEY) || '[]') as string[];
        return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
        return new Set();
    }
};

/** 検索条件で一覧を絞り込む。判定は PC のパレット番号表印刷と同じ */
const filterPalletRows = (rows: PalletRow[], condition: PalletSearchCondition, csvExported: Set<string>) => {
    const from = digitsOnly(condition.receivedFrom);
    const to = digitsOnly(condition.receivedTo);
    const itemCode = condition.itemCode.trim();
    return rows.filter((row) => {
        if (condition.warehouseCode && row.storageLocation !== condition.warehouseCode) {
            return false;
        }
        if (condition.itemCategories.length === 1 && row.category !== condition.itemCategories[0]) {
            return false;
        }
        if (itemCode && !row.details.some((detail) => detail.itemCode.includes(itemCode))) {
            return false;
        }
        const received = digitsOnly(row.inboundDate);
        if (from && received && received < from) {
            return false;
        }
        if (to && received && received > to) {
            return false;
        }
        if (condition.printStatuses.length === 1) {
            const printed = row.details.length > 0 && row.details.every((detail) => detail.printedFlg === '1') ? '1' : '0';
            if (printed !== condition.printStatuses[0]) {
                return false;
            }
        }
        if (condition.csvStatuses.length === 1) {
            const exported = csvExported.has(row.palletNo) ? '1' : '0';
            if (exported !== condition.csvStatuses[0]) {
                return false;
            }
        }
        return true;
    });
};

const LOD_05_1: React.FC = () => {
    const navigate = useNavigate();
    const notify = useNotify();
    const { request } = useApiRequest();

    // 検索条件（確定値）
    const [condition, setCondition] = useState<PalletSearchCondition>(INITIAL_CONDITION);
    // 現在のページ
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(SP_PAGE_SIZE_CHOICES[0]);

    // 一覧（API から取得する）
    const [allRows, setAllRows] = useState<PalletRow[]>([]);
    // 番号表の印刷中。二重に押さない
    const [printing, setPrinting] = useState(false);

    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>(DEFAULT_CATEGORY_OPTIONS);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    // 検索 popup の開閉
    const [searchOpen, setSearchOpen] = useState(false);
    // パレット番号読取の開閉
    const [scanOpen, setScanOpen] = useState(false);

    const csvExported = loadCsvExported();
    const filteredRows = useMemo(
        () => filterPalletRows(allRows, condition, csvExported),
        [allRows, condition, csvExported]
    );
    const total = filteredRows.length;
    const totalPage = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(page, totalPage);
    const rows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const startNo = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endNo = Math.min(currentPage * pageSize, total);
    const { listRef, listSx } = useFittedSpList(rows.length);

    /** パレット一覧を取得する */
    const loadRows = async () => {
        const result = await request('get', 'api/pallet/list', {}, { current: 1, pageSize: 1000 }, true, false);
        const apiRows: ApiPallet[] = result?.rows || [];
        setAllRows(apiRows.map((row) => fromApiPallet(row).row));
    };

    /** 区分と保管倉庫の選択肢を取得し、一覧を読む */
    useEffect(() => {
        const fetchOptions = async () => {
            try {
                const [classification, warehouse] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                ]);
                const options: OptionItem[] = classification?.data || [];
                // PC と同じく、製品を先、部品を後にする
                const nextOptions = (options.length > 0 ? options : DEFAULT_CATEGORY_OPTIONS)
                    .filter((option) => option.key === '1' || option.key === '3')
                    .sort((left, right) => Number(left.key) - Number(right.key));
                setClassificationOptions(nextOptions);
                setWarehouseOptions(warehouse?.data || []);
                await loadRows();
            } catch (error) {
                console.error(error);
            }
        };
        void fetchOptions();
    }, [request]);

    /** 主番号から詳細へ進む。支番はすべて表示する */
    const handleOpenDetail = (pallet: PalletRow) => {
        navigate('/LOD-05-5', { state: { palletNo: pallet.palletNo } });
    };

    /** そのパレットの番号表を印刷し、未印刷の明細を印刷済みにする */
    const handlePrint = async (pallet: PalletRow) => {
        if (printing) {
            return;
        }
        if (pallet.details.length === 0) {
            notify('notify.pallet.no_print_details', { type: 'warning' });
            return;
        }
        if (pallet.details.some((detail) => !detail.barcode)) {
            notify('バーコードが取得できません', { type: 'warning' });
            return;
        }
        setPrinting(true);
        try {
            const count = printPalletLabels([
                {
                    palletNo: pallet.palletNo,
                    category: pallet.category,
                    storageLocation: pallet.storageLocation,
                    storageLocationName: pallet.storageLocationName,
                    details: pallet.details,
                },
            ]);
            if (count === 0) {
                notify('notify.pallet.print_start_failed', { type: 'warning' });
                return;
            }
            // 印刷した未印刷の明細を、印刷済みへ更新する
            await Promise.all(
                pallet.details
                    .filter((detail) => detail.printedFlg !== '1' && detail.palletSubNo)
                    .map((detail) =>
                        request(
                            'put',
                            `api/pallet/${pallet.palletNo}/printed`,
                            {},
                            { palletSubNo: formatPalletSubNo(detail.palletSubNo) },
                            false,
                            false
                        )
                    )
            );
            notify('notify.pallet.print_sheet_count', { type: 'success', messageArgs: { count } });
            await loadRows();
        } catch (error) {
            console.error(error);
        } finally {
            setPrinting(false);
        }
    };

    /** 辞書の表示名。無いときはコード、空ならダッシュ */
    const optionLabel = (options: OptionItem[], code: string) =>
        options.find((option) => option.key === code)?.value || code || '－';

    /** 読み取った番号で詳細を開く。支番付きならその支番だけ出す */
    const handleScan = (value: string) => {
        const text = value.trim();
        setScanOpen(false);
        if (!text) {
            return;
        }
        const matched = text.match(/^(.*)-(\d+)$/);
        if (matched) {
            navigate('/LOD-05-5', {
                state: { palletNo: matched[1], palletSubNo: formatPalletSubNo(matched[2]) },
            });
            return;
        }
        navigate('/LOD-05-5', { state: { palletNo: text } });
    };

    /** いまの検索条件を、受入履歴一覧と同じく指定があるものだけ出す */
    const conditionLines = () => {
        const warehouse = warehouseOptions.find((option) => option.key === condition.warehouseCode)?.value || '';
        const received = [condition.receivedFrom, condition.receivedTo].filter(Boolean).join('～');
        const categories = condition.itemCategories
            .map((code) => classificationOptions.find((option) => option.key === code)?.value || code)
            .join('・');
        const prints = condition.printStatuses
            .map((code) => PRINT_OPTIONS.find((option) => option.key === code)?.value || code)
            .join('・');
        const csvs = condition.csvStatuses
            .map((code) => CSV_OPTIONS.find((option) => option.key === code)?.value || code)
            .join('・');
        const lines = [warehouse, received, categories, condition.itemCode, prints, csvs].filter(Boolean);
        // 画面イメージどおり、条件は最大3行まで出す
        return lines.length > 0 ? lines.slice(0, 3) : ['条件なし'];
    };

    /** 検索条件を受け取り、日付の前後が逆なら知らせる */
    const handleSearch = (next: PalletSearchCondition) => {
        if (next.receivedFrom && next.receivedTo && digitsOnly(next.receivedFrom) > digitsOnly(next.receivedTo)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        setCondition(next);
        setPage(1);
        setSearchOpen(false);
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>パレット番号一覧</label>
            </Box>
            {/* 読取と発番は画面幅いっぱいに出す */}
            <button type="button" style={fullButtonStyle} onClick={() => setScanOpen(true)}>
                パレット番号読取
            </button>
            <button type="button" style={fullButtonStyle} onClick={() => navigate('/LOD-05-3')}>
                パレット番号発番
            </button>
            {/* 左に検索条件、右に条件変更のリンクを置く */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }}>
                    {conditionLines().map((line, index) => (
                        <span key={`${index}-${line}`} style={{ fontSize: '13px', lineHeight: 1.5, color: '#212121', wordBreak: 'break-all' }}>
                            {line}
                        </span>
                    ))}
                </Box>
                <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        color: 'var(--mui-page-header-color)',
                        fontSize: '13px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                    }}
                >
                    条件を変更
                </button>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '2px 0' }}>
                <span style={{ color: '#212121', fontSize: '13px', fontWeight: 600 }}>{`検索結果：${total}件`}</span>
                <span style={{ color: '#9e9e9e', fontSize: '12px' }}>{`${startNo} - ${endNo}件を表示`}</span>
            </Box>

            <Box ref={listRef} sx={{ display: 'flex', flexDirection: 'column', gap: '10px', ...listSx }}>
                {rows.length === 0 ? (
                    <div style={spSx.empty}>該当するパレットがありません。</div>
                ) : (
                    rows.map((pallet) => {
                        const first = pallet.details[0];
                        const quantity = pallet.details.reduce((sum, detail) => sum + (Number(detail.quantity) || 0), 0);
                        return (
                            <div key={pallet.palletNo} style={cardStyle}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                    <button
                                        type="button"
                                        onClick={() => handleOpenDetail(pallet)}
                                        style={{
                                            border: 'none',
                                            background: 'transparent',
                                            padding: 0,
                                            color: 'var(--mui-page-header-color)',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            textDecoration: 'underline',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {pallet.palletNo}
                                    </button>
                                    <span style={{ color: '#757575', fontSize: '12px' }}>
                                        {optionLabel(classificationOptions, pallet.category)}
                                    </span>
                                </div>
                                <div style={{ color: '#212121', fontSize: '16px', fontWeight: 700 }}>
                                    {first?.itemName || '－'}
                                </div>
                                {/* 品目CD・入庫日・数量は、担当者と同じく1行ずつ出す */}
                                <div style={{ color: '#616161', fontSize: '13px' }}>{`品目CD：${first?.itemCode || '－'}`}</div>
                                <div style={{ color: '#616161', fontSize: '13px' }}>{`入庫日：${pallet.inboundDate || first?.inboundDate || '－'}`}</div>
                                <div style={{ color: '#616161', fontSize: '13px' }}>{`数量：${quantity.toLocaleString('ja-JP')}`}</div>
                                <div style={{ color: '#616161', fontSize: '13px' }}>{`担当者：${pallet.assigneeName || '－'}`}</div>
                                <div style={{ color: '#616161', fontSize: '13px' }}>{`保管場所：${pallet.storageLocationName || '－'}`}</div>
                                {/* パレット番号出力はカードの右端に置く */}
                                <div style={{ ...spSx.buttonBar, justifyContent: 'flex-end' }}>
                                    <button
                                        type="button"
                                        style={printing ? { ...outputButtonStyle, ...spSx.buttonDisabled } : outputButtonStyle}
                                        disabled={printing}
                                        onClick={() => { void handlePrint(pallet); }}
                                    >
                                        パレット番号出力
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </Box>

            <SpPageNav page={currentPage} totalPage={totalPage} onChange={setPage} />
            <SpPageSize
                value={pageSize}
                onChange={(next) => {
                    setPageSize(next);
                    setPage(1);
                }}
            />

            <LOD_99_4 open={scanOpen} onClose={() => setScanOpen(false)} onScan={handleScan} />

            <LOD_05_2
                open={searchOpen}
                condition={condition}
                classificationOptions={classificationOptions}
                warehouseOptions={warehouseOptions}
                onClose={() => setSearchOpen(false)}
                onSearch={handleSearch}
            />
        </Box>
    );
};

export default LOD_05_1;
