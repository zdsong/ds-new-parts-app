import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';

import SpPageNav, { useFittedSpList } from '../../../compontent/SpPageNav';
import SpPageSize, { SP_PAGE_SIZE_CHOICES } from '../../../compontent/SpPageSize';
import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import {
    filterLocationStatusRows,
    LocationStatusCondition,
    LocationStatusRow,
    SP_SAMPLE_LOCATION_ROWS,
    STORAGE_TYPE_OPTIONS,
    toLocationSummaries,
} from '../locationStatusData';
import LOD_09_2 from './LOD-09-2';
import LOD_09_3 from './LOD-09-3';

/**
 * 保管状況確認画面（LOD-09-1 / SP）
 *
 * 画面イメージ：WF LOD_ロケーション管理 の保管状況確認。
 * 条件変更は検索 popup、ロケの詳細は詳細 popup で出す。
 * 条件表示と条件変更リンクは、受入履歴一覧など他の SP 画面と同じ並びにする。
 */

const INITIAL_CONDITION: LocationStatusCondition = {
    warehouse: '',
    storageTypes: [],
    locCd: '',
    palletNo: '',
    itemCode: '',
    itemName: '',
    inboundFrom: '',
    inboundTo: '',
    firstArticle: '',
};

const tableStyle: React.CSSProperties = {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
};

const headerCellStyle: React.CSSProperties = {
    backgroundColor: '#d9d9d9',
    color: '#212121',
    fontWeight: 600,
    textAlign: 'center',
    padding: '8px 6px',
    border: '1px solid #bdbdbd',
    position: 'sticky',
    top: 0,
    zIndex: 1,
};

const bodyCellStyle: React.CSSProperties = {
    border: '1px solid #bdbdbd',
    padding: '8px 6px',
    color: '#212121',
    verticalAlign: 'middle',
};

const LOD_09_1: React.FC = () => {
    const { request } = useApiRequest();
    const [condition, setCondition] = useState<LocationStatusCondition>(INITIAL_CONDITION);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(SP_PAGE_SIZE_CHOICES[0]);
    const [searchOpen, setSearchOpen] = useState(false);
    const [detailLoc, setDetailLoc] = useState('');
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [allRows, setAllRows] = useState<LocationStatusRow[]>(SP_SAMPLE_LOCATION_ROWS);

    useEffect(() => {
        const load = async () => {
            const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
            const options = Array.isArray(warehouse?.data) ? warehouse.data : [];
            setWarehouseOptions(options);
            // 倉庫未選択でも一覧を出せるよう、先頭倉庫を行へ付ける
            const firstWarehouse = options[0]?.key || '';
            setAllRows(SP_SAMPLE_LOCATION_ROWS.map((row) => ({ ...row, whCd: firstWarehouse })));
        };
        void load();
    }, [request]);

    const rows = useMemo(() => filterLocationStatusRows(allRows, condition), [allRows, condition]);
    const summaries = useMemo(() => toLocationSummaries(rows), [rows]);
    const totalPage = Math.max(1, Math.ceil(summaries.length / pageSize));
    const currentPage = Math.min(page, totalPage);
    const pageRows = summaries.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const startNo = summaries.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endNo = Math.min(currentPage * pageSize, summaries.length);

    /** いまの検索条件を、他の SP 一覧と同じく最大3行で出す */
    const conditionLines = () => {
        const warehouse = warehouseOptions.find((option) => option.key === condition.warehouse)?.value || '';
        const storage = condition.storageTypes
            .map((code) => STORAGE_TYPE_OPTIONS.find((option) => option.key === code)?.value || code)
            .join('・');
        const inbound = [condition.inboundFrom, condition.inboundTo].filter(Boolean).join('～');
        const firstArticle = condition.firstArticle === '1' ? '初物あり' : condition.firstArticle === '0' ? '初物なし' : '';
        const lines = [
            warehouse,
            storage,
            condition.locCd,
            condition.palletNo,
            condition.itemCode,
            condition.itemName,
            inbound,
            firstArticle,
        ].filter(Boolean);
        return lines.length > 0 ? lines.slice(0, 3) : ['条件なし'];
    };

    const { listRef, listSx } = useFittedSpList(pageRows.length, 'table');

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>保管状況確認</label>
            </Box>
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

            <div style={{ border: '1px solid #7F7F7F', padding: '10px 12px', marginTop: '8px' }}>
                <div style={spSx.sectionTitle}>■占有率</div>
                <div style={{ fontSize: '13px' }}>倉庫内面積：5,225㎡</div>
                <div style={{ fontSize: '13px' }}>占有率：4.6%</div>
            </div>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0 2px' }}>
                <span style={{ color: '#212121', fontSize: '13px', fontWeight: 600 }}>{`検索結果：${summaries.length}件`}</span>
                <span style={{ color: '#9e9e9e', fontSize: '12px' }}>{`${startNo} - ${endNo}件を表示`}</span>
            </Box>

            <div ref={listRef} style={{ width: '100%', ...listSx }}>
            <table style={tableStyle}>
                <thead>
                    <tr>
                        <th style={headerCellStyle}>ロケ番</th>
                        <th style={headerCellStyle}>使用状況</th>
                        <th style={headerCellStyle}>品目数</th>
                    </tr>
                </thead>
                <tbody>
                    {pageRows.length === 0 ? (
                        <tr>
                            <td colSpan={3} style={{ ...bodyCellStyle, textAlign: 'center' }}>
                                該当するロケーションがありません。
                            </td>
                        </tr>
                    ) : (
                        pageRows.map((row) => {
                            const used = row.itemCount > 0;
                            const rowStyle = { backgroundColor: used ? '#d6e6f5' : '#ffffff' };
                            return (
                                <tr key={row.id} style={rowStyle}>
                                    <td style={bodyCellStyle}>{row.locCd}</td>
                                    <td style={{ ...bodyCellStyle, textAlign: 'center' }}>{row.status}</td>
                                    <td style={{ ...bodyCellStyle, textAlign: 'center' }}>
                                        {used ? (
                                            <button
                                                type="button"
                                                onClick={() => setDetailLoc(row.locCd)}
                                                style={{
                                                    border: 'none',
                                                    background: 'transparent',
                                                    padding: 0,
                                                    color: '#212121',
                                                    fontSize: '13px',
                                                    cursor: 'pointer',
                                                    width: '100%',
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                }}
                                            >
                                                <span>{row.itemCount}</span>
                                                <span>＞</span>
                                            </button>
                                        ) : (
                                            ''
                                        )}
                                    </td>
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
            </div>

            <SpPageNav page={currentPage} totalPage={totalPage} onChange={setPage} />
            <SpPageSize
                value={pageSize}
                onChange={(next) => {
                    setPageSize(next);
                    setPage(1);
                }}
            />

            <LOD_09_2
                open={searchOpen}
                condition={condition}
                warehouseOptions={warehouseOptions}
                onClose={() => setSearchOpen(false)}
                onSearch={(next) => {
                    setCondition(next);
                    setPage(1);
                    setSearchOpen(false);
                }}
            />
            <LOD_09_3 open={Boolean(detailLoc)} locCd={detailLoc} rows={rows} onClose={() => setDetailLoc('')} />
        </Box>
    );
};

export default LOD_09_1;
