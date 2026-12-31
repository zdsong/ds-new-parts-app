import React from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm } from 'react-admin';
import { Box, Typography } from '@mui/material';
import { ColDef } from 'ag-grid-community';

import CustomModal from '../../../compontent/CustomModal';
import FormInput from '../../../compontent/FormInput';
import ResultGrid from '../../../compontent/ResultGrid';
import { buttonSx, formSx, outlineButtonStyle, tableSx } from '../../../styles/commonSX';

/** 在庫検索の選択肢 */
export interface StockSearchOption {
    key: string;
    value: string;
}

interface StockSearchPopupProps<T> {
    open: boolean;
    onClose: () => void;
    /** 検索フォームを初期値で描き直すための世代番号 */
    formVersion: number;
    defaultWarehouse: string;
    warehouseDisabled: boolean;
    warehouseOptions: StockSearchOption[];
    classificationOptions: StockSearchOption[];
    columnDefs: ColDef<T>[];
    rowData: T[];
    page?: number;
    pageSize?: number;
    rowTotal?: number;
    onPageChange?: (page: number) => void;
    onSearch: (values: Record<string, unknown>) => void;
    onClear: () => void;
    gridClassName: string;
}

/**
 * 在庫検索 popup（PCD-99-1）
 *
 * 外部倉庫の在庫を検索し、表示元画面が選んだ在庫を明細へ追加する。
 * 移動依頼（出庫）登録・移動依頼（出庫）詳細/編集の品目追加から開く。
 */
const PCD_99_1 = <T extends { id: string | number },>({
    open,
    onClose,
    formVersion,
    defaultWarehouse,
    warehouseDisabled,
    warehouseOptions,
    classificationOptions,
    columnDefs,
    rowData,
    page,
    pageSize,
    rowTotal,
    onPageChange,
    onSearch,
    onClear,
    gridClassName,
}: StockSearchPopupProps<T>) => {
    const paged = page !== undefined && pageSize !== undefined && onPageChange !== undefined;

    return (
        <CustomModal
            open={open}
            onClose={onClose}
            title="在庫検索"
            maxWidth="lg"
            actions={[
                {
                    label: '閉じる',
                    onClick: onClose,
                    variant: 'outlined',
                },
            ]}
        >
            {/* モーダルの共通スタイルは余白 0 のため、ここで左右の余白を補う */}
            <Box sx={{ px: 2, pb: 1 }}>
                <style>{`
                    .${gridClassName} .ag-center-cols-viewport,
                    .${gridClassName} .ag-center-cols-clipper {
                        min-height: 0 !important;
                    }
                `}</style>
                <SimpleForm
                    key={formVersion}
                    sx={formSx.formContainer}
                    onSubmit={onSearch}
                    toolbar={false}
                    defaultValues={{
                        storageLocation: defaultWarehouse,
                        itemTypes: [],
                        itemCode: '',
                        itemName: '',
                    }}
                >
                    <div style={formSx.form1}>
                        <FormInput
                            type={'filter-select'}
                            source="storageLocation"
                            label="保管倉庫"
                            choices={warehouseOptions}
                            disabled={warehouseDisabled}
                        />
                        <FormInput
                            type={'multiple-choice'}
                            source="itemTypes"
                            label="製品／部品"
                            choices={classificationOptions}
                        />
                        <FormInput type={'text'} source="itemCode" label="品目コード" />
                        <FormInput type={'text'} source="itemName" label="品目名" />
                        <div style={buttonSx.buttonBar}>
                            <button style={outlineButtonStyle} type="button" onClick={onClear}>
                                クリア
                            </button>
                            <button style={buttonSx.button} type="submit">
                                検索
                            </button>
                        </div>
                    </div>
                </SimpleForm>

                <Typography variant={'body2'} sx={{ mt: 1, mb: 0.5, fontSize: 13 }}>
                    検索結果 {rowTotal ?? rowData.length} 件
                </Typography>
                <div className={`ag-theme-alpine ${gridClassName}`} style={tableSx.tableContainer}>
                    <ResultGrid<T>
                        columnDefs={columnDefs}
                        rowData={rowData}
                        page={paged ? page : 1}
                        pageSize={paged ? pageSize : undefined}
                        rowTotal={paged ? rowTotal : undefined}
                        onPageChange={paged ? onPageChange : () => undefined}
                        showBottomPagination={paged}
                        rowUniqueKey="id"
                        selectionMode="none"
                        rowHeight={36}
                        noRowsShow="該当する品目がありません。"
                    />
                </div>
            </Box>
        </CustomModal>
    );
};

export default PCD_99_1;
