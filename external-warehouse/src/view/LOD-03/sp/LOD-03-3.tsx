import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import SpPagination from '../../../compontent/SpPagination';
import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import LOD_03_4 from './LOD-03-4';
import {
    filterMoveTaskRows,
    loadMoveTaskRows,
    moveConditionSummary,
    MoveTaskCondition,
    MoveTaskRow,
    TASK_TABS,
} from '../taskData';

/**
 * 移動依頼(入庫)一覧画面（LOD-03-3 / SP）
 *
 * 画面イメージ：WF LOD_タスク管理 の移動依頼(入庫)一覧。
 * 条件変更は検索 popup で行い、パレット番号発番から SP301 へ進む。
 */

const INITIAL_CONDITION: MoveTaskCondition = {
    sourceWhCd: '',
    destWhCd: '',
    plannedFrom: '',
    plannedTo: '',
    statuses: [],
};

const PAGE_SIZE = 5;

const LOD_03_3: React.FC = () => {
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const [condition, setCondition] = useState<MoveTaskCondition>(INITIAL_CONDITION);
    const [page, setPage] = useState(1);
    const [searchOpen, setSearchOpen] = useState(false);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [allRows, setAllRows] = useState<MoveTaskRow[]>([]);

    useEffect(() => {
        const load = async () => {
            try {
                const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
                setWarehouseOptions(Array.isArray(warehouse?.data) ? warehouse.data : []);
                setAllRows(await loadMoveTaskRows(request, 'inbound'));
            } catch (error) {
                console.error(error);
            }
        };
        void load();
    }, [request]);

    const rows = useMemo(() => filterMoveTaskRows(allRows, condition), [allRows, condition]);
    const totalPage = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const startNo = rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const endNo = Math.min(page * PAGE_SIZE, rows.length);

    /** 倉庫コードから名称を取る */
    const warehouseName = (code: string) => warehouseOptions.find((option) => option.key === code)?.value || '';

    return (
        <Box sx={spSx.page}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {TASK_TABS.map((tab) => (
                    <button
                        key={tab.path}
                        type="button"
                        style={tab.path === '/LOD-03-3' ? spSx.primaryButton : spSx.secondaryButton}
                        onClick={() => navigate(tab.path)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>移動依頼(入庫)一覧</label>
            </Box>
            <Box sx={{ ...spSx.titleActionBar, justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px' }}>{moveConditionSummary(condition, warehouseName)}</span>
                <button type="button" style={spSx.primaryButton} onClick={() => setSearchOpen(true)}>
                    条件を変更
                </button>
            </Box>

            <Box sx={{ ...spSx.sectionTitle, justifyContent: 'space-between' }}>
                <span>{`■検索結果：${rows.length}件`}</span>
                <span style={{ color: '#5f5f5f', fontSize: '12px' }}>
                    {`${startNo} - ${endNo} 件を表示`}
                </span>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pageRows.length === 0 ? (
                    <div style={spSx.empty}>該当する移動依頼がありません。</div>
                ) : (
                    pageRows.map((row) => (
                        <div key={row.id} style={spSx.itemCard}>
                            <div style={spSx.itemHeader}>
                                <span style={spSx.itemTitle}>{row.requestNo}</span>
                                <span style={{ ...spSx.link, color: '#5f5f5f', cursor: 'default' }}>{row.status}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>移動</span>
                                <span style={spSx.fieldValue}>{`${row.sourceWarehouse} → ${row.destWarehouse}`}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目名</span>
                                <span style={spSx.fieldValue}>{row.itemName}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目CD</span>
                                <span style={spSx.fieldValue}>{row.itemCode}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>移動希望日</span>
                                <span style={spSx.fieldValue}>{row.desiredDate || '－'}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>移動数</span>
                                <span style={spSx.fieldValue}>{`${row.quantity.toLocaleString('ja-JP')}個`}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>備考</span>
                                <span style={spSx.fieldValue}>{row.remark || '－'}</span>
                            </div>
                            <div style={spSx.buttonBar}>
                                <button
                                    type="button"
                                    style={spSx.primaryButton}
                                    onClick={() =>
                                        navigate('/SP301', {
                                            state: {
                                                details: [
                                                    {
                                                        itemCode: row.itemCode,
                                                        itemName: row.itemName,
                                                        quantity: row.quantity,
                                                    },
                                                ],
                                            },
                                        })
                                    }
                                >
                                    パレット番号発番
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </Box>

            <SpPagination page={page} totalPage={totalPage} onChange={setPage} />

            <LOD_03_4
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
        </Box>
    );
};

export default LOD_03_3;
