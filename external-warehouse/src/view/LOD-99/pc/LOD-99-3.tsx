import React, { useEffect, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { Box } from '@mui/material';
import { ColDef } from 'ag-grid-community';

import CustomModal from '../../../compontent/CustomModal';
import FormInput from '../../../compontent/FormInput';
import ResultGrid, { ResultGridRef } from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx, outlineButtonStyle, searchButtonBarStyle, sectionTitleStyle } from '../../../styles/commonSX';

export interface PcSearchedItem {
    id: string;
    itemCode: string;
    itemName: string;
}

interface ItemSearchPopupProps {
    open: boolean;
    onClose: () => void;
    onAdd: (items: PcSearchedItem[]) => void;
}

/**
 * 品目検索 popup（LOD-99-3 / PC）
 *
 * 画面イメージ：WF LOD_popup の品目検索。
 * 品目CDと品目名で検索し、選択した品目を表示元画面へ返す。
 */
const LOD_99_3: React.FC<ItemSearchPopupProps> = ({ open, onClose, onAdd }) => {
    const notify = useNotify();
    const { request } = useApiRequest();
    const itemGridRef = useRef<ResultGridRef<PcSearchedItem>>(null);
    const [searchVersion, setSearchVersion] = useState(0);
    const [candidates, setCandidates] = useState<PcSearchedItem[]>([]);
    const [searchPage, setSearchPage] = useState(1);

    /** 品目を検索する */
    const loadItems = async (itemCode: string, itemName: string) => {
        const result = await request(
            'get',
            'api/item/list',
            { itemCode, itemName },
            { current: 1, pageSize: 1000 },
            true,
            false
        );
        const rows = Array.isArray(result?.rows) ? result.rows : [];
        setCandidates(
            rows.map((row: { itemCode?: string; itemName?: string }, index: number) => ({
                id: row.itemCode || String(index),
                itemCode: row.itemCode || '',
                itemName: row.itemName || '',
            }))
        );
        setSearchPage(1);
    };

    useEffect(() => {
        if (!open) {
            return;
        }
        setSearchVersion((version) => version + 1);
        void loadItems('', '');
    }, [open]);

    const searchColumns = useMemo<ColDef<PcSearchedItem>[]>(
        () => [
            { headerName: '品目CD', field: 'itemCode', width: 200 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
        ],
        []
    );

    /** 選択した品目を表示元へ渡す */
    const handleAddSelectedItems = () => {
        const selected = itemGridRef.current?.getSelectedRows() || [];
        if (selected.length === 0) {
            notify('notify.receiving.select_items', { type: 'warning' });
            return;
        }
        onAdd(selected);
    };

    return (
        <CustomModal
            open={open}
            onClose={onClose}
            title="品目検索"
            maxWidth="lg"
            actions={[
                { label: '閉じる', onClick: onClose, variant: 'outlined' },
                { label: '選択した品目を追加', onClick: handleAddSelectedItems, variant: 'contained' },
            ]}
        >
            <Box sx={{ px: 2, pb: 1 }}>
                <div style={sectionTitleStyle}>検索条件</div>
                <SimpleForm
                    key={searchVersion}
                    sx={formSx.formContainer}
                    onSubmit={(values: { itemCode?: string; itemName?: string }) => {
                        void loadItems(String(values?.itemCode || '').trim(), String(values?.itemName || '').trim());
                    }}
                    toolbar={false}
                    defaultValues={{ itemCode: '', itemName: '' }}
                >
                    <div style={formSx.form2}>
                        <FormInput type={'text'} source="itemCode" label="品目CD" />
                        <FormInput type={'text'} source="itemName" label="品目名" />
                    </div>
                    <div style={searchButtonBarStyle}>
                        <button
                            style={outlineButtonStyle}
                            type="button"
                            onClick={() => {
                                setSearchVersion((version) => version + 1);
                                void loadItems('', '');
                            }}
                        >
                            クリア
                        </button>
                        <button style={buttonSx.button} type="submit">
                            検索
                        </button>
                    </div>
                </SimpleForm>
                <ResultGrid<PcSearchedItem>
                    ref={itemGridRef}
                    columnDefs={searchColumns}
                    rowData={candidates}
                    page={searchPage}
                    pageSize={10}
                    onPageChange={setSearchPage}
                    showResultSummary
                    showBottomPagination
                    selectionMode="multiple"
                    noRowsShow="該当する品目がありません。"
                />
            </Box>
        </CustomModal>
    );
};

export default LOD_99_3;
