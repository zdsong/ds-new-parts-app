import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import SpPageNav, { useFittedSpList } from '../../../compontent/SpPageNav';
import SpPageSize, { SP_PAGE_SIZE_CHOICES } from '../../../compontent/SpPageSize';
import useApiRequest from '../../../adapters/apiUtil';
import { spSx } from '../../../styles/spSx';
import type { OptionItem } from '../../../utils/palletData';
import LOD_04_2 from './LOD-04-2';
import {
    filterReceivingHistories,
    isExternalWarehouse,
    loadReceivingHistories,
    ReceivingHistory,
    ReceivingSearchCondition,
} from '../receivingHistoryData';

/**
 * 受入履歴一覧画面（LOD-04-1 / SP）
 *
 * 画面イメージ：WF LOD_受入管理 の受入履歴一覧。
 * 条件変更は受入履歴検索 popup で行い、一覧はカードで出す。
 * 受入番号から詳細、編集から編集画面、パレット番号発番から LOD-05-3 へ進む。
 */

const INITIAL_CONDITION: ReceivingSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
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

const LOD_04_1: React.FC = () => {
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const [condition, setCondition] = useState<ReceivingSearchCondition>(INITIAL_CONDITION);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(SP_PAGE_SIZE_CHOICES[0]);
    const [searchOpen, setSearchOpen] = useState(false);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [allRows, setAllRows] = useState<ReceivingHistory[]>(() => loadReceivingHistories());

    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [warehouse, classification] = await Promise.all([
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                ]);
                setWarehouseOptions(warehouse?.data || []);
                setClassificationOptions(classification?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        void loadOptions();
    }, [request]);

    const rows = useMemo(() => filterReceivingHistories(allRows, condition), [allRows, condition]);
    const totalPage = Math.max(1, Math.ceil(rows.length / pageSize));
    const currentPage = Math.min(page, totalPage);
    const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const startNo = rows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endNo = Math.min(currentPage * pageSize, rows.length);

    /** 詳細を開く */
    const openDetail = (row: ReceivingHistory, mode?: 'edit') => {
        navigate('/LOD-04-5', { state: { receiptNo: row.receiptNo, mode } });
    };

    /** いまの検索条件を、画面イメージどおり最大3行で出す */
    const conditionLines = () => {
        const warehouse = warehouseOptions.find((option) => option.key === condition.warehouseCode)?.value || '';
        const received = [condition.receivedFrom, condition.receivedTo].filter(Boolean).join('～');
        const categories = condition.itemCategories
            .map((code) => classificationOptions.find((option) => option.key === code)?.value || code)
            .join('・');
        // 倉庫・受入日・品目CD・品目区分を、指定があるものだけ1行ずつ出す
        const lines = [warehouse, received, condition.itemCode, categories].filter(Boolean);
        return lines.length > 0 ? lines : ['条件なし'];
    };

    const { listRef, listSx } = useFittedSpList(pageRows.length);

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>受入履歴一覧</label>
            </Box>
            {/* 受入登録は画面幅いっぱいに出す */}
            <button
                type="button"
                style={{ ...spSx.primaryButton, width: '100%', minWidth: 0 }}
                onClick={() => navigate('/LOD-04-3')}
            >
                受入登録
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
                <span style={{ color: '#212121', fontSize: '13px', fontWeight: 600 }}>{`検索結果：${rows.length}件`}</span>
                <span style={{ color: '#9e9e9e', fontSize: '12px' }}>{`${startNo} - ${endNo}件を表示`}</span>
            </Box>

            <Box ref={listRef} sx={{ display: 'flex', flexDirection: 'column', gap: '10px', ...listSx }}>
                {pageRows.length === 0 ? (
                    <div style={spSx.empty}>該当する受入履歴がありません。</div>
                ) : (
                    pageRows.map((row) => (
                        <div key={row.id} style={cardStyle}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                <button
                                    type="button"
                                    onClick={() => openDetail(row)}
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
                                    {row.receiptNo}
                                </button>
                                <span style={{ color: '#757575', fontSize: '12px' }}>{row.itemCategoryLabel}</span>
                            </div>
                            <div style={{ color: '#212121', fontSize: '16px', fontWeight: 700 }}>{row.itemName}</div>
                            {/* 品目CD・受入日・数量は、担当者と同じく1行ずつ出す */}
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`品目CD：${row.itemCode || '－'}`}</div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`受入日：${row.receivedAt || '－'}`}</div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`数量：${row.quantity.toLocaleString('ja-JP')}`}</div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`担当者：${row.operatorName || '－'}`}</div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`保管先倉庫：${row.warehouseName || '－'}`}</div>
                            <div style={{ color: '#616161', fontSize: '13px' }}>{`パレット番号：${row.palletNo || '－'}`}</div>
                            <div style={spSx.buttonBar}>
                                <button
                                    type="button"
                                    style={row.palletIssued ? { ...spSx.primaryButton, ...spSx.buttonDisabled } : spSx.primaryButton}
                                    disabled={row.palletIssued}
                                    onClick={() => openDetail(row, 'edit')}
                                >
                                    編集
                                </button>
                                {isExternalWarehouse(row.warehouseName) && !row.palletIssued && (
                                    <button
                                        type="button"
                                        style={spSx.secondaryButton}
                                        onClick={() =>
                                            navigate('/LOD-05-3', {
                                                state: {
                                                    category: row.itemCategory,
                                                    details: [
                                                        {
                                                            itemCode: row.itemCode,
                                                            itemName: row.itemName,
                                                            quantity: row.quantity,
                                                        },
                                                    ],
                                                    pallet: {
                                                        quantity: row.quantity,
                                                        storageLocation: row.warehouseCode,
                                                        firstArticle: row.firstArticle,
                                                        systemRemark: row.systemRemark,
                                                        remark: row.remark1,
                                                        memo2: row.remark2,
                                                    },
                                                },
                                            })
                                        }
                                    >
                                        パレット番号発番
                                    </button>
                                )}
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

            <LOD_04_2
                open={searchOpen}
                condition={condition}
                warehouseOptions={warehouseOptions}
                classificationOptions={classificationOptions}
                onClose={() => setSearchOpen(false)}
                onSearch={(next) => {
                    setCondition(next);
                    setPage(1);
                    setAllRows(loadReceivingHistories());
                    setSearchOpen(false);
                }}
            />
        </Box>
    );
};

export default LOD_04_1;
