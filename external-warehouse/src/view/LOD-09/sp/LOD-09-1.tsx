import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';

import SpPagination from '../../../compontent/SpPagination';
import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import {
    filterLocationStatusRows,
    loadLocationStatusRows,
    LocationStatusCondition,
    LocationStatusRow,
    occupancyText,
    toLocationSummaries,
} from '../locationStatusData';
import LOD_09_2 from './LOD-09-2';
import LOD_09_3 from './LOD-09-3';

/**
 * 保管状況確認画面（LOD-09-1 / SP）
 *
 * 画面イメージ：WF LOD_ロケーション管理 の保管状況確認。
 * 条件変更は検索 popup、ロケの詳細は詳細 popup で出す。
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

const PAGE_SIZE = 8;

const LOD_09_1: React.FC = () => {
    const { request } = useApiRequest();
    const [condition, setCondition] = useState<LocationStatusCondition>(INITIAL_CONDITION);
    const [page, setPage] = useState(1);
    const [searchOpen, setSearchOpen] = useState(false);
    const [detailLoc, setDetailLoc] = useState('');
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [allRows, setAllRows] = useState<LocationStatusRow[]>([]);

    useEffect(() => {
        const load = async () => {
            const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
            setWarehouseOptions(Array.isArray(warehouse?.data) ? warehouse.data : []);
            setAllRows(await loadLocationStatusRows(request, ''));
        };
        void load();
    }, [request]);

    const rows = useMemo(() => filterLocationStatusRows(allRows, condition), [allRows, condition]);
    const summaries = useMemo(() => toLocationSummaries(rows), [rows]);
    const totalPage = Math.max(1, Math.ceil(summaries.length / PAGE_SIZE));
    const pageRows = summaries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>保管状況確認</label>
            </Box>
            <Box sx={{ ...spSx.titleActionBar, justifyContent: 'flex-end' }}>
                <button type="button" style={spSx.primaryButton} onClick={() => setSearchOpen(true)}>
                    条件を変更
                </button>
            </Box>
            <div style={spSx.sectionTitle}>■占有率</div>
            <div style={{ fontSize: '13px' }}>{`倉庫内面積：　5,225㎡`}</div>
            <div style={{ fontSize: '13px' }}>{`占有率：${occupancyText(rows)}`}</div>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                {pageRows.length === 0 ? (
                    <div style={spSx.empty}>該当するロケーションがありません。</div>
                ) : (
                    pageRows.map((row) => (
                        <div
                            key={row.id}
                            style={spSx.itemCard}
                            onClick={() => row.itemCount > 0 && setDetailLoc(row.locCd)}
                        >
                            <div style={spSx.itemHeader}>
                                <span style={spSx.itemTitle}>{row.locCd}</span>
                                <span style={{ ...spSx.link, color: '#5f5f5f', cursor: 'default' }}>{row.status}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目数</span>
                                <span style={spSx.fieldValue}>{row.itemCount > 0 ? `${row.itemCount} ＞` : '－'}</span>
                            </div>
                        </div>
                    ))
                )}
            </Box>

            <SpPagination page={page} totalPage={totalPage} onChange={setPage} />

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
