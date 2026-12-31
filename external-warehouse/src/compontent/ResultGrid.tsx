import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { MenuItem, Select, Typography } from '@mui/material';
import { CellClickedEvent, CellValueChangedEvent, ColDef } from 'ag-grid-community';

import DataGrid, { DataGridRef } from './DataGrid';
import { tableSx } from '../styles/commonSX';

/**
 * 一覧テーブル
 *
 * 既定では表だけを出す。次の表示はそれぞれ独立して付けられる。
 *   ・検索結果（件数と表示範囲）。表の下に出す
 *   ・表示件数。検索結果の下に出す
 *   ・ページ切替。検索結果と同じ行の右に出す
 * ページ切替か表示件数を付けたときだけ、渡された行をページ単位に切る。
 */

/** 表示件数の選択肢。画面側では渡さず、特別な画面だけ pageSizeChoices で上書きする */
export const PAGE_SIZE_CHOICES = [10, 20, 50];

/** 表示件数の初期値 */
export const DEFAULT_PAGE_SIZE = PAGE_SIZE_CHOICES[0];

export interface ResultGridRef<T extends { id: string | number }> {
    getSelectedRows: () => T[];
    clearSelection: () => void;
    getPageSize: () => number;
}

export interface ResultGridProps<T extends { id: string | number }> {
    columnDefs: ColDef<T>[];
    /**
     * 行データ。
     * rowTotal を渡さないときは全行で、ページ分割はコンポーネント側で行う。
     * rowTotal を渡したときは、いま表示するページの行（サーバ側で切った結果）。
     */
    rowData: T[];
    /** サーバ側の総件数。渡したときは rowData を再分割しない */
    rowTotal?: number;
    rowUniqueKey?: keyof T;
    rowHeight?: number;
    noRowsShow?: string;
    /** 検索結果：N件 と 表示範囲 */
    showResultSummary?: boolean;
    /** 表示件数 */
    showPageSize?: boolean;
    /** 互換のため残す。一覧の操作ボタンは画面側で検索結果一覧の下に置く */
    headerActions?: React.ReactNode;
    /** 未指定時は PAGE_SIZE_CHOICES。特別な画面だけ渡す */
    pageSizeChoices?: number[];
    /** 互換のため残す。ページ切替は表の下の検索結果行に出す */
    showTopPagination?: boolean;
    /** 表の下の検索結果行にページ切替を出す */
    showBottomPagination?: boolean;
    /** 表示件数の下（戻るボタンなど） */
    bottomLeft?: React.ReactNode;
    /** 検索結果と同じ行の右端。一括操作などを置く */
    footerRight?: React.ReactNode;
    /** 表示件数の位置。summaryRight は検索結果と同じ行の右端 */
    pageSizePlacement?: 'below' | 'summaryRight';
    /** 表の下にページ切替を出す */
    showBottomPageLinks?: boolean;
    /** 検索結果行の位置。above は表の上 */
    summaryPlacement?: 'below' | 'above';
    page?: number;
    pageSize?: number;
    defaultPageSize?: number;
    onPageChange?: (page: number, pageSize: number) => void;
    onPageSizeChange?: (pageSize: number) => void;
    selectionMode?: 'single' | 'multiple' | 'none';
    /** false のとき、行のクリックでは選択しない */
    selectOnRowClick?: boolean;
    onSelectionChange?: (selectedRows: T[]) => void;
    editing?: boolean;
    editType?: 'singleCell' | 'fullRow';
    onCellValueChanged?: (event: CellValueChangedEvent<T>) => void;
    onCellClicked?: (event: CellClickedEvent<T>) => void;
}

const resultFooterStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    margin: '12px 0 0 0',
    gap: '1rem',
};

const resultSummaryStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '1.5rem',
};

const pageSizeStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginTop: '8px',
};

/** 設計書の << 1 2 3 4 5 ... 20 >> */
const PageLinks: React.FC<{
    page: number;
    totalPages: number;
    onChange: (page: number) => void;
}> = ({ page, totalPages, onChange }) => {
    const items = useMemo(() => {
        if (totalPages <= 0) return [];
        if (totalPages <= 7) {
            return Array.from({ length: totalPages }, (_, index) => index + 1);
        }
        const tokens: Array<number | '...'> = [];
        const push = (value: number | '...') => {
            if (tokens[tokens.length - 1] !== value) tokens.push(value);
        };
        push(1);
        const start = Math.max(2, page - 2);
        const end = Math.min(totalPages - 1, page + 2);
        if (start > 2) push('...');
        for (let current = start; current <= end; current += 1) push(current);
        if (end < totalPages - 1) push('...');
        push(totalPages);
        return tokens;
    }, [page, totalPages]);

    if (totalPages <= 1) return null;

    const link = (label: string, target: number, disabled: boolean, current = false): React.ReactNode => (
        <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(target)}
            style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--mui-page-header-color)',
                fontWeight: current ? 700 : 500,
                cursor: disabled ? 'default' : 'pointer',
                padding: '0 4px',
                fontSize: '14px',
            }}
        >
            {label}
        </button>
    );

    return (
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '2px' }}>
            {link('<<', 1, page <= 1)}
            {items.map((item, index) =>
                item === '...' ? (
                    <span key={`ellipsis-${index}`} style={{ color: 'var(--mui-page-header-color)', padding: '0 4px' }}>
                        ...
                    </span>
                ) : (
                    <span key={item}>{link(String(item), item, false, item === page)}</span>
                )
            )}
            {link('>>', totalPages, page >= totalPages)}
        </div>
    );
};

function ResultGridInner<T extends { id: string | number }>(
    {
        columnDefs,
        rowData,
        rowTotal,
        rowUniqueKey = 'id' as keyof T,
        rowHeight = 38,
        noRowsShow = '該当するデータがありません。',
        showResultSummary = false,
        showPageSize = false,
        pageSizeChoices = PAGE_SIZE_CHOICES,
        showTopPagination = false,
        showBottomPagination = false,
        bottomLeft,
        footerRight,
        pageSizePlacement = 'below',
        showBottomPageLinks = false,
        summaryPlacement = 'below',
        page,
        pageSize,
        defaultPageSize = DEFAULT_PAGE_SIZE,
        onPageChange,
        onPageSizeChange,
        selectionMode = 'none',
        selectOnRowClick,
        onSelectionChange,
        editing = false,
        editType = 'singleCell',
        onCellValueChanged,
        onCellClicked,
    }: ResultGridProps<T>,
    ref: React.Ref<ResultGridRef<T>>
): React.ReactElement {
    const gridRef = useRef<DataGridRef<T>>(null);
    const paging = showPageSize || showTopPagination || showBottomPagination;
    const serverPaging = rowTotal !== undefined;
    const [innerPage, setInnerPage] = useState(1);
    const [innerPageSize, setInnerPageSize] = useState(defaultPageSize);

    const currentSize = pageSize ?? innerPageSize;
    const total = serverPaging ? rowTotal : rowData.length;
    const totalPages = paging ? Math.max(1, Math.ceil(total / currentSize) || 1) : 1;
    const requestedPage = page ?? innerPage;
    const currentPage = Math.min(Math.max(requestedPage, 1), totalPages);

    const pageRows = paging && !serverPaging
        ? rowData.slice((currentPage - 1) * currentSize, currentPage * currentSize)
        : rowData;

    useImperativeHandle(ref, () => ({
        getSelectedRows: () => gridRef.current?.getSelectedRows() ?? [],
        clearSelection: () => gridRef.current?.clearSelection(),
        getPageSize: () => currentSize,
    }), [currentSize]);
    const rangeStart = total === 0 ? 0 : paging ? (currentPage - 1) * currentSize + 1 : 1;
    const rangeEnd = paging ? Math.min(currentPage * currentSize, total) : total;

    const changePage = (next: number) => {
        const clamped = Math.min(Math.max(next, 1), totalPages);
        if (page === undefined) setInnerPage(clamped);
        onPageChange?.(clamped, currentSize);
    };

    const changePageSize = (next: number) => {
        if (pageSize === undefined) setInnerPageSize(next);
        if (page === undefined) setInnerPage(1);
        onPageSizeChange?.(next);
        onPageChange?.(1, next);
    };

    const showPagination = showTopPagination || showBottomPagination;
    const showResultFooter = showResultSummary || showPagination;

    const summaryBlock = (showResultFooter || footerRight != null || (showPageSize && pageSizePlacement === 'summaryRight')) && (
                <div style={{ ...resultFooterStyle, marginTop: summaryPlacement === 'above' ? 0 : '12px', marginBottom: summaryPlacement === 'above' ? '8px' : 0 }}>
                    {showResultSummary ? (
                        <div style={resultSummaryStyle}>
                            <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                                検索結果：{total}件
                            </Typography>
                            <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                                {rangeStart} - {rangeEnd}件を表示
                            </Typography>
                        </div>
                    ) : (
                        <span />
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '1rem', marginLeft: 'auto' }}>
                        {showPagination && pageSizePlacement !== 'summaryRight' && (
                            <PageLinks page={currentPage} totalPages={total === 0 ? 0 : totalPages} onChange={changePage} />
                        )}
                        {/* 検索結果の右端に、画面側の操作を寄せる */}
                        {footerRight}
                        {showPageSize && pageSizePlacement === 'summaryRight' && (
                            <div style={{ ...pageSizeStyle, marginTop: 0 }}>
                                <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                                    表示件数
                                </Typography>
                                <Select
                                    size="small"
                                    value={currentSize}
                                    onChange={(event) => changePageSize(Number(event.target.value))}
                                    sx={{ height: 28, minWidth: 64, fontSize: 13, backgroundColor: '#ffffff' }}
                                >
                                    {pageSizeChoices.map((size) => (
                                        <MenuItem key={size} value={size} sx={{ fontSize: 13 }}>
                                            {size}
                                        </MenuItem>
                                    ))}
                                </Select>
                                <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                                    件
                                </Typography>
                            </div>
                        )}
                    </div>
                </div>
            );

    const topPageLinks = showTopPagination && pageSizePlacement === 'summaryRight' && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', margin: '4px 0 8px' }}>
                    <PageLinks page={currentPage} totalPages={total === 0 ? 0 : totalPages} onChange={changePage} />
                </div>
            );

    return (
        <div>
            {summaryPlacement === 'above' && summaryBlock}
            {summaryPlacement === 'above' && topPageLinks}
            <div className="ag-theme-alpine result-grid" style={{ ...tableSx.tableContainer, marginTop: 0 }}>
                <DataGrid<T>
                    ref={gridRef}
                    columnDefs={columnDefs}
                    rowData={pageRows}
                    page={currentPage}
                    pageSize={currentSize}
                    rowTotal={total}
                    onPageChange={(current) => changePage(current)}
                    rowUniqueKey={rowUniqueKey}
                    selectionMode={selectionMode}
                    selectOnRowClick={selectOnRowClick}
                    onSelectionChange={onSelectionChange}
                    rowHeight={rowHeight}
                    noRowsShow={noRowsShow}
                    editing={editing}
                    editType={editType}
                    onCellValueChanged={onCellValueChanged}
                    onCellClicked={onCellClicked}
                />
            </div>
            {/* 行があるときは余白を足さない。行が無いときだけ1行分の高さを残す */}
            <style>{`
                .result-grid .ag-layout-auto-height .ag-center-cols-viewport,
                .result-grid .ag-layout-auto-height .ag-center-cols-container,
                .result-grid .ag-layout-auto-height .ag-center-cols-clipper,
                .result-grid .ag-layout-auto-height .ag-body-viewport {
                    min-height: ${pageRows.length === 0 ? rowHeight : 0}px !important;
                }
                .result-grid .ag-overlay-no-rows-center > div {
                    padding: 0 !important;
                    line-height: ${rowHeight}px;
                }
            `}</style>

            {summaryPlacement !== 'above' && summaryBlock}
            {summaryPlacement !== 'above' && topPageLinks}

            {/* 表の下のページ切替 */}
            {showBottomPageLinks && (
                <div style={{ display: 'flex', justifyContent: 'center', width: '100%', marginTop: '8px' }}>
                    <PageLinks page={currentPage} totalPages={total === 0 ? 0 : totalPages} onChange={changePage} />
                </div>
            )}

            {showPageSize && pageSizePlacement !== 'summaryRight' && (
                <div style={pageSizeStyle}>
                    <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                        表示件数
                    </Typography>
                    <Select
                        size="small"
                        value={currentSize}
                        onChange={(event) => changePageSize(Number(event.target.value))}
                        sx={{ height: 28, minWidth: 64, fontSize: 13, backgroundColor: '#ffffff' }}
                    >
                        {pageSizeChoices.map((size) => (
                            <MenuItem key={size} value={size} sx={{ fontSize: 13 }}>
                                {size}
                            </MenuItem>
                        ))}
                    </Select>
                    <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                        件
                    </Typography>
                </div>
            )}

            {bottomLeft != null && (
                <div style={{ display: 'flex', justifyContent: 'flex-start', width: '100%', marginTop: '12px' }}>
                    {bottomLeft}
                </div>
            )}
        </div>
    );
}

const ResultGrid = forwardRef(ResultGridInner) as <T extends { id: string | number }>(
    props: ResultGridProps<T> & React.RefAttributes<ResultGridRef<T>>
) => React.ReactElement;

export default ResultGrid;
