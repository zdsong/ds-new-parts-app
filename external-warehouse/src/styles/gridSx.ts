import { CSSProperties } from 'react';
import { BaseItemColumn } from '../compontent/DataGrid';
import { ColDef, GridOptions } from 'ag-grid-community';

export const gridStyles = `
  .ag-theme-alpine {
    --ag-border-color: transparent !important;
    --ag-row-border-color: transparent !important;
    --ag-header-border-color: transparent !important;
    --ag-selected-row-border-color: transparent !important;
    border: none !important;
    font-family: "Meiryo", sans-serif;
  }

  .ag-theme-alpine .ag-header-container {
    background-color: var(--mui-page-header-color);
    font-weight: bold !important;
    font-size: 14px !important;
  }
  .ag-theme-alpine .ag-header-row {
    color: #ffffff !important;
  }

  /* 行数で高さが決まる一覧は、テーマの 150px や 350px の下限を使わない。下限があると表の下に空行が残る */
  .ag-layout-auto-height .ag-center-cols-viewport,
  .ag-layout-auto-height .ag-center-cols-container,
  .ag-layout-auto-height .ag-center-cols-clipper,
  .ag-layout-auto-height .ag-body-viewport {
    min-height: 0 !important;
  }

  .ag-theme-alpine .ag-header-cell {
    border-right: 1px solid #ffffff !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
  }

  .ag-theme-alpine .ag-cell {
    font-size: 14px !important;
    color: #333333 !important;
    padding: 4px 8px !important;
    display: flex !important;
    align-items: center !important;
    border-right: 1px solid #C6C6C6;
  }

  /* 通し番号は幅が狭いので、左右の余白だけ詰める */
  .ag-theme-alpine .ag-header-cell.ew-seq-header,
  .ag-theme-alpine .ag-cell.ew-seq-cell {
    padding-left: 2px !important;
    padding-right: 2px !important;
  }

  /* 通し番号の見出しと数字だけ中央に揃える。他列の左寄せは変えない */
  .ag-theme-alpine .ag-header-cell.ew-seq-header .ag-header-cell-label {
    justify-content: center !important;
  }
  .ag-theme-alpine .ag-cell.ew-seq-cell {
    justify-content: center !important;
  }

  .ag-theme-alpine .ag-cell[style*="text-align: right"] {
    justify-content: flex-end !important;
  }
  .ag-theme-alpine .ag-cell[style*="text-align: center"] {
    justify-content: center !important;
  }
  .ag-theme-alpine .ag-cell[style*="text-align: left"] {
    justify-content: flex-start !important;
  }

  .ag-theme-alpine .ag-row-even {
    background-color: #f9f9f9 !important;
  }

  .ag-theme-alpine .ag-row-hover {
    background-color: transparent !important;
    border: 1px solid #00b441 !important;
  }
  /* 選択してもセルを灰色にしない。行の縞はロケ番一覧と同じ */
  .ag-theme-alpine .ag-row-selected .ag-cell {
    background-color: transparent !important;
  }
  .ag-theme-alpine .ag-cell.ew-cell-has-input {
    padding: 3px 6px !important;
  }
  .ag-theme-alpine .ew-cell-editor {
    width: 100%;
    height: 26px;
    box-sizing: border-box;
    border: 1px solid #9e9e9e;
    border-radius: 0;
    background: #ffffff;
    padding: 0 6px;
    font-size: 14px;
    color: #333333;
    font-family: "Meiryo", sans-serif;
    outline: none;
  }
  .ag-theme-alpine .ew-cell-editor:focus {
    border-color: #00b441;
  }
  .ag-theme-alpine .ew-cell-editor-number {
    text-align: right;
  }

  /* 編集テーブルは一覧と区別する。列の縦線を外し、ヘッダーは白地に濃い文字にする */
  .ew-editing-grid .ag-header,
  .ew-editing-grid .ag-header-viewport,
  .ew-editing-grid .ag-header-container,
  .ew-editing-grid .ag-header-row {
    background-color: #ffffff !important;
    color: #333333 !important;
    border-bottom: 1px solid #d0d0d0;
  }
  .ew-editing-grid .ag-header-cell,
  .ew-editing-grid .ag-header-cell-label,
  .ew-editing-grid .ag-header-cell-text {
    background-color: #ffffff !important;
    color: #333333 !important;
    border-right: none !important;
  }
  .ew-editing-grid .ag-cell {
    border-right: none !important;
  }

  .ag-theme-alpine .ag-cell-focus,
  .ag-theme-alpine .ag-cell-focus-outline {
    outline: none !important;
    border: 1px solid #00b441 !important; 
  }

  /* 編集テーブルは選択時の緑枠と、表の上・左・右の外枠を出さない */
  .ew-editing-grid .ag-root-wrapper,
  .ew-editing-grid .ag-root,
  .ew-editing-grid .ag-header {
    border-top: none !important;
    border-left: none !important;
    border-right: none !important;
  }
  .ew-editing-grid .ag-cell-focus,
  .ew-editing-grid .ag-cell-focus-outline,
  .ew-editing-grid .ag-cell-range-selected {
    border: none !important;
    outline: none !important;
    box-shadow: none !important;
  }
  /* 編集テーブルは縞模様にせず、行の下線はホバーでも残す */
  .ew-editing-grid .ag-row,
  .ew-editing-grid .ag-row-odd,
  .ew-editing-grid .ag-row-even {
    background-color: #ffffff !important;
    border-bottom: 1px solid #d0d0d0 !important;
  }
  .ew-editing-grid .ag-row-hover,
  .ew-editing-grid .ag-row-hover .ag-cell {
    background-color: #f9f9f9 !important;
  }
  .ew-editing-grid .ag-row-hover {
    border-bottom: 1px solid #d0d0d0 !important;
  }
  .ag-theme-alpine .ew-editing-grid .ew-cell-editor:focus {
    border-color: #9e9e9e;
  }
`;


export const AG_GRID_THEME = 'ag-theme-alpine';

export const gridContainerBaseStyle: CSSProperties = {
  height: '100%',
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
};

export const paginationContainerStyle: CSSProperties = {
  padding: '5px',
  display: 'flex',
  justifyContent: 'right',
};

export const radioWrapperStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  height: '100%',
};

export const getSelectionColumnStyles = (
    selectionMode: 'single' | 'multiple' | 'none',
  ): Pick<ColDef, 'width' | 'maxWidth'> => {
    if (selectionMode === 'none') {
      return { width: 0, maxWidth: 0 };
    }
    return { width: 80, maxWidth: 80 };
  };

export const getGridBaseOptions = <T extends BaseItemColumn>(
    rowHeight: number,
    selectionMode: 'single' | 'multiple' | 'none',
  ): Pick<GridOptions<T>, 'rowHeight' | 'suppressRowClickSelection' | 'rowSelection' | 'rowMultiSelectWithClick' | 'headerHeight'> => ({
    rowHeight,
    suppressRowClickSelection: selectionMode !== 'multiple',
    rowSelection: selectionMode === 'multiple' ? 'multiple' : 'single',
    // 複数選択では、行をクリックしても他の選択を外さない
    rowMultiSelectWithClick: selectionMode === 'multiple',
    headerHeight: 40,
  });

export const columnBaseStyle = {
  suppressMovable: true,
  suppressSorting: true,
  suppressFilter: true,
};