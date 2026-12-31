import React, { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';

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
 *   ・検索結果（件数と表示範囲）。表の上の左端に出す
 *   ・表示件数。表の上の右端に出す
 *   ・ページ切替。表の下に出す
 * ページ切替か表示件数を付けたときだけ、渡された行をページ単位に切る。
 * 表の高さは画面の残りに合わせ、本体はちょうど n 行分にする。最大でも 10 行まで。はみ出した行は表の中でスクロールする。
 */

/** 表示件数の選択肢。画面側では渡さず、特別な画面だけ pageSizeChoices で上書きする */
export const PAGE_SIZE_CHOICES = [10, 20, 50];

/** 表示件数の初期値 */
export const DEFAULT_PAGE_SIZE = PAGE_SIZE_CHOICES[0];

/** 一覧の見出し高さ。gridSx の headerHeight と同じ */
const GRID_HEADER_HEIGHT = 40;

/** 一覧に一度に見せる最大行数 */
const MAX_VISIBLE_ROWS = 10;

/** 残り高さから、見出しを除いた本体をちょうど n 行分にする */
export const snapListHeight = (
    available: number,
    headerHeight: number,
    rowHeight: number,
    maxRows: number,
    extraBody = 0,
): number => {
    const bodyAvailable = available - headerHeight - extraBody;
    const rowsBySpace = rowHeight > 0 ? Math.floor(bodyAvailable / rowHeight) : 1;
    const visibleRows = Math.max(1, Math.min(maxRows, rowsBySpace));
    return headerHeight + visibleRows * rowHeight + extraBody;
};

/** 実際の行の下端までを測り、収まる件数分の高さにする */
export const measureSnappedContainerHeight = (
    container: HTMLElement,
    available: number,
    maxRows: number,
    itemSelector: string,
): number | null => {
    const items = Array.from(container.querySelectorAll(itemSelector)) as HTMLElement[];
    if (items.length === 0) {
        return null;
    }
    const containerTop = container.getBoundingClientRect().top;
    const scrollTop = container.scrollTop;
    const ordered = items
        .map((item) => {
            const rect = item.getBoundingClientRect();
            return {
                top: rect.top - containerTop + scrollTop,
                bottom: rect.bottom - containerTop + scrollTop,
            };
        })
        .sort((left, right) => left.top - right.top);
    let height = 0;
    let visible = 0;
    for (let index = 0; index < ordered.length && visible < maxRows; index += 1) {
        const next = ordered[index].bottom;
        if (next <= available + 0.5) {
            visible += 1;
            height = next;
        } else {
            break;
        }
    }
    if (visible === 0) {
        return Math.ceil(Math.min(available, Math.max(ordered[0].bottom, 1)));
    }
    // 小数点の切り捨てで最終行の下線が欠けないよう、切り上げる
    return Math.ceil(height);
};

/** カード一覧の高さを、収まる件数分だけにする */
export const snapCardListHeight = (
    available: number,
    itemHeight: number,
    gap: number,
    maxItems: number,
): number => {
    let visible = 1;
    for (let count = 1; count <= maxItems; count += 1) {
        const height = count * itemHeight + Math.max(count - 1, 0) * gap;
        if (height <= available) {
            visible = count;
        } else {
            break;
        }
    }
    return visible * itemHeight + Math.max(visible - 1, 0) * gap;
};

/** 一覧を載せた画面では、ページ側の縦スクロールを止める */
let listFitCount = 0;

export const lockPageScroll = (from: HTMLElement): (() => void) => {
    if (from.closest('.MuiDialog-root')) {
        return () => undefined;
    }
    const main = from.closest('main');
    if (!(main instanceof HTMLElement)) {
        return () => undefined;
    }
    listFitCount += 1;
    main.style.overflow = 'hidden';
    return () => {
        listFitCount -= 1;
        if (listFitCount <= 0) {
            listFitCount = 0;
            main.style.overflow = '';
        }
    };
};

const outerHeight = (element: Element): number => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.height + (parseFloat(style.marginTop) || 0) + (parseFloat(style.marginBottom) || 0);
};

/** 一覧より下にある操作と余白の高さを足す */
export const reservedBelow = (from: HTMLElement, clip: HTMLElement): number => {
    let total = 0;
    let node: HTMLElement | null = from;
    while (node && node !== clip) {
        let sibling = node.nextElementSibling;
        while (sibling) {
            total += outerHeight(sibling);
            sibling = sibling.nextElementSibling;
        }
        const parent: HTMLElement | null = node.parentElement;
        if (parent) {
            total += parseFloat(window.getComputedStyle(parent).paddingBottom) || 0;
        }
        node = parent;
    }
    return total;
};

export const findClip = (from: HTMLElement): HTMLElement => {
    const dialog = from.closest('.MuiDialog-paper');
    if (dialog instanceof HTMLElement) {
        let node: HTMLElement | null = from.parentElement;
        while (node && node !== dialog) {
            const style = window.getComputedStyle(node);
            if (style.overflowY === 'auto' || style.overflowY === 'scroll' || style.maxHeight !== 'none') {
                return node;
            }
            node = node.parentElement;
        }
        return dialog;
    }
    const main = from.closest('main');
    if (main instanceof HTMLElement) {
        return main;
    }
    return document.documentElement;
};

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
    /** 互換のため残す。ページ切替は表の下に出す */
    showTopPagination?: boolean;
    /** 表の下にページ切替を出す */
    showBottomPagination?: boolean;
    /** ページ切替の下（戻るボタンなど） */
    bottomLeft?: React.ReactNode;
    /** 表の上の右端。一括操作などを置く */
    footerRight?: React.ReactNode;
    /** 互換のため残す。表示件数は表の上の右端に出す */
    pageSizePlacement?: 'below' | 'summaryRight';
    /** 互換のため残す。ページ切替は表の下に出す */
    showBottomPageLinks?: boolean;
    /** 互換のため残す。検索結果は表の上の左端に出す */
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
                borderRadius: '5px',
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
        showBottomPageLinks = false,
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
    const rootRef = useRef<HTMLDivElement>(null);
    const gridBoxRef = useRef<HTMLDivElement>(null);
    const paging = showPageSize || showTopPagination || showBottomPagination || showBottomPageLinks;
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
    const contentHeight = GRID_HEADER_HEIGHT + MAX_VISIBLE_ROWS * rowHeight;
    const [gridHeight, setGridHeight] = useState(contentHeight);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return undefined;
        return lockPageScroll(root);
    }, []);

    useLayoutEffect(() => {
        const gridBox = gridBoxRef.current;
        if (!gridBox) return undefined;

        const updateHeight = () => {
            const clip = findClip(gridBox);
            const available = clip.getBoundingClientRect().bottom - gridBox.getBoundingClientRect().top - reservedBelow(gridBox, clip);
            const horizontalScroll = gridBox.querySelector('.ag-body-horizontal-scroll');
            const extraBody = horizontalScroll instanceof HTMLElement && horizontalScroll.offsetHeight > 0
                ? horizontalScroll.offsetHeight
                : 0;
            const header = gridBox.querySelector('.ag-header');
            const row = gridBox.querySelector('.ag-row');
            const headerHeight = header?.getBoundingClientRect().height || GRID_HEADER_HEIGHT;
            const measuredRowHeight = row?.getBoundingClientRect().height || rowHeight;
            const next = snapListHeight(available, headerHeight, measuredRowHeight, MAX_VISIBLE_ROWS, extraBody);
            setGridHeight((current) => (Math.abs(current - next) < 1 ? current : next));
        };

        updateHeight();
        const clip = findClip(gridBox);
        const observer = new ResizeObserver(updateHeight);
        observer.observe(clip);
        observer.observe(gridBox);
        if (rootRef.current?.parentElement) {
            observer.observe(rootRef.current.parentElement);
        }
        window.addEventListener('resize', updateHeight);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateHeight);
        };
    }, [contentHeight, rowHeight, pageRows.length, showResultSummary, showPageSize, paging]);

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

    const showPagination = paging;
    const showHeader = showResultSummary || showPageSize || footerRight != null;

    const pageSizeControl = showPageSize && (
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
    );

    return (
        <div ref={rootRef}>
            {showHeader && (
                <div style={{ ...resultFooterStyle, marginTop: 0, marginBottom: '8px' }}>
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
                        {/* 検索結果の右端に、画面側の操作を寄せる */}
                        {footerRight}
                        {pageSizeControl}
                    </div>
                </div>
            )}
            <div
                ref={gridBoxRef}
                className="ag-theme-alpine result-grid"
                style={{ ...tableSx.tableContainer, marginTop: 0, height: gridHeight, width: '100%' }}
            >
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
                    height={gridHeight}
                    noRowsShow={noRowsShow}
                    editing={editing}
                    editType={editType}
                    onCellValueChanged={onCellValueChanged}
                    onCellClicked={onCellClicked}
                />
            </div>
            {/* 行が無いときも見出しの下に1行分の高さを残す */}
            <style>{`
                .result-grid .ag-root-wrapper,
                .result-grid .ag-root-wrapper-body,
                .result-grid .ag-root {
                    height: 100%;
                }
                .result-grid .ag-center-cols-viewport,
                .result-grid .ag-center-cols-container,
                .result-grid .ag-center-cols-clipper,
                .result-grid .ag-body-viewport {
                    min-height: 0 !important;
                }
                .result-grid .ag-overlay-no-rows-center > div {
                    padding: 0 !important;
                    line-height: ${rowHeight}px;
                }
            `}</style>

            {/* ページ切替は表の下に出す */}
            {showPagination && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', marginTop: '8px' }}>
                    <PageLinks page={currentPage} totalPages={total === 0 ? 0 : totalPages} onChange={changePage} />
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
