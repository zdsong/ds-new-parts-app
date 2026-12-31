import React, { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import { useNavigate } from 'react-router-dom';

import SpPageNav, { useFittedSpList } from '../../../compontent/SpPageNav';
import SpPageSize, { SP_PAGE_SIZE_CHOICES } from '../../../compontent/SpPageSize';
import SpStatusBadge from '../../../compontent/SpStatusBadge';
import TabBar from '../../../compontent/TabBar';
import { spSx } from '../../../styles/spSx';
import LOD_03_2 from './LOD-03-2';
import {
    filterReceivingTaskRows,
    loadReceivingTaskRows,
    receivingConditionSummary,
    ReceivingTaskCondition,
    TASK_TABS,
} from '../taskData';

/**
 * 受入依頼一覧画面（LOD-03-1 / SP）
 *
 * 画面イメージ：WF LOD_タスク管理 の受入依頼一覧。
 * 条件変更は受入依頼検索 popup で行い、受入登録から LOD-04-3 へ進む。
 */

const INITIAL_CONDITION: ReceivingTaskCondition = {
    warehouse: '',
    plannedFrom: '',
    plannedTo: '',
    statuses: [],
};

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

const metaLabelStyle: React.CSSProperties = {
    color: '#9e9e9e',
    fontSize: '11px',
    lineHeight: 1.3,
};

const metaValueStyle: React.CSSProperties = {
    color: '#212121',
    fontSize: '13px',
    lineHeight: 1.4,
    wordBreak: 'break-all',
};

const LOD_03_1: React.FC = () => {
    const navigate = useNavigate();
    const [condition, setCondition] = useState<ReceivingTaskCondition>(INITIAL_CONDITION);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(SP_PAGE_SIZE_CHOICES[0]);
    const [searchOpen, setSearchOpen] = useState(false);
    const [allRows] = useState(() => loadReceivingTaskRows());

    const rows = useMemo(() => filterReceivingTaskRows(allRows, condition), [allRows, condition]);
    const totalPage = Math.max(1, Math.ceil(rows.length / pageSize));
    const currentPage = Math.min(page, totalPage);
    const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const startNo = rows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endNo = Math.min(currentPage * pageSize, rows.length);
    const { listRef, listSx } = useFittedSpList(pageRows.length);

    return (
        <Box sx={spSx.page}>
            <TabBar
                items={TASK_TABS.map((tab) => ({ key: tab.path, label: tab.label }))}
                value="/LOD-03-1"
                onChange={(path) => navigate(path)}
            />
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>受入依頼一覧</label>
            </Box>
            <Box sx={{ ...spSx.titleActionBar, justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px' }}>{receivingConditionSummary(condition)}</span>
                <button type="button" style={spSx.primaryButton} onClick={() => setSearchOpen(true)}>
                    条件を変更
                </button>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '2px 0' }}>
                <span style={{ color: '#212121', fontSize: '13px', fontWeight: 600 }}>{`検索結果：${rows.length}件`}</span>
                <span style={{ color: '#9e9e9e', fontSize: '12px' }}>{`${startNo} - ${endNo}件を表示`}</span>
            </Box>

            <Box ref={listRef} sx={{ display: 'flex', flexDirection: 'column', gap: '10px', ...listSx }}>
                {pageRows.length === 0 ? (
                    <div style={spSx.empty}>該当する受入依頼がありません。</div>
                ) : (
                    pageRows.map((row) => (
                        <div key={row.id} style={cardStyle}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                <span style={{ color: '#757575', fontSize: '12px' }}>{row.requestNo}</span>
                                <SpStatusBadge status={row.status} />
                            </div>
                            <div style={{ color: '#212121', fontSize: '16px', fontWeight: 700 }}>{row.itemName}</div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                                <div>
                                    <div style={metaLabelStyle}>品目CD</div>
                                    <div style={metaValueStyle}>{row.itemCode}</div>
                                </div>
                                <div>
                                    <div style={metaLabelStyle}>納品予定日</div>
                                    <div style={metaValueStyle}>{row.plannedDate}</div>
                                </div>
                                <div>
                                    <div style={metaLabelStyle}>入庫数</div>
                                    <div style={metaValueStyle}>{row.quantity.toLocaleString('ja-JP')}</div>
                                </div>
                            </div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`受入倉庫：${row.warehouse}`}</div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`備考：${row.remark || '－'}`}</div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                {row.attachment ? (
                                    <span
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            color: 'var(--mui-page-header-color)',
                                            fontSize: '13px',
                                            textDecoration: 'underline',
                                        }}
                                    >
                                        <AttachFileIcon sx={{ fontSize: 16 }} />
                                        {`添付ファイル：${row.attachment}`}
                                    </span>
                                ) : (
                                    <span style={{ color: '#9e9e9e', fontSize: '13px' }}>添付ファイル：－</span>
                                )}
                                <button
                                    type="button"
                                    style={{ ...spSx.primaryButton, width: 'auto', minWidth: '96px', height: '36px', padding: '0 12px' }}
                                    onClick={() => navigate('/LOD-04-3')}
                                >
                                    受入登録
                                </button>
                            </div>
                        </div>
                    ))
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

            <LOD_03_2
                open={searchOpen}
                condition={condition}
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

export default LOD_03_1;
