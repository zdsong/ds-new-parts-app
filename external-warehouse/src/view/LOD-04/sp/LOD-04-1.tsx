import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import SpPagination from '../../../compontent/SpPagination';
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
 * 受入番号から詳細、編集から編集画面へ進む。
 */

const INITIAL_CONDITION: ReceivingSearchCondition = {
    warehouseCode: '',
    receivedFrom: '',
    receivedTo: '',
    itemCategories: [],
    itemCode: '',
};

const PAGE_SIZE = 5;

const LOD_04_1: React.FC = () => {
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const [condition, setCondition] = useState<ReceivingSearchCondition>(INITIAL_CONDITION);
    const [page, setPage] = useState(1);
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
    const totalPage = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const startNo = rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const endNo = Math.min(page * PAGE_SIZE, rows.length);

    /** 詳細を開く */
    const openDetail = (row: ReceivingHistory, mode?: 'edit') => {
        navigate('/LOD-04-5', { state: { receiptNo: row.receiptNo, mode } });
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>受入履歴一覧</label>
            </Box>
            <Box sx={{ ...spSx.titleActionBar, justifyContent: 'space-between' }}>
                <button type="button" style={spSx.primaryButton} onClick={() => navigate('/LOD-04-3')}>
                    受入登録
                </button>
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
                    <div style={spSx.empty}>該当する受入履歴がありません。</div>
                ) : (
                    pageRows.map((row) => (
                        <div key={row.id} style={spSx.itemCard}>
                            <div style={spSx.itemHeader}>
                                <span
                                    style={{
                                        ...spSx.itemTitle,
                                        color: 'var(--mui-page-header-color)',
                                        cursor: 'pointer',
                                        textDecoration: 'underline',
                                    }}
                                    onClick={() => openDetail(row)}
                                >
                                    {row.receiptNo}
                                </span>
                                <span style={{ ...spSx.link, color: '#5f5f5f', cursor: 'default' }}>
                                    {row.itemCategoryLabel}
                                </span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目CD</span>
                                <span style={spSx.fieldValue}>{row.itemCode}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>品目名</span>
                                <span style={spSx.fieldValue}>{row.itemName}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>数量</span>
                                <span style={spSx.fieldValue}>{`${row.quantity}個`}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>受入日</span>
                                <span style={spSx.fieldValue}>{row.receivedAt}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>担当者</span>
                                <span style={spSx.fieldValue}>{row.operatorName || '－'}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>保管先倉庫</span>
                                <span style={spSx.fieldValue}>{row.warehouseName || '－'}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>パレット番号</span>
                                <span style={spSx.fieldValue}>{row.palletNo || '－'}</span>
                            </div>
                            <div style={spSx.buttonBar}>
                                {isExternalWarehouse(row.warehouseName) && !row.palletIssued && (
                                    <button
                                        type="button"
                                        style={{ ...spSx.secondaryButton, width: 'auto', padding: '0 12px' }}
                                        onClick={() =>
                                            navigate('/SP301', {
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
                                <button
                                    type="button"
                                    style={row.palletIssued ? { ...spSx.primaryButton, ...spSx.buttonDisabled } : spSx.primaryButton}
                                    disabled={row.palletIssued}
                                    onClick={() => openDetail(row, 'edit')}
                                >
                                    編集
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </Box>

            <SpPagination page={page} totalPage={totalPage} onChange={setPage} />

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
