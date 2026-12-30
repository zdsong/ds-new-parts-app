import React, { useEffect, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import { Box } from '@mui/material';
import { ColDef } from 'ag-grid-community';

import CustomModal from '../../../compontent/CustomModal';
import FormInput from '../../../compontent/FormInput';
import ResultGrid, { ResultGridRef } from '../../../compontent/ResultGrid';
import { buttonSx, formSx, outlineButtonStyle, searchButtonBarStyle, sectionTitleStyle } from '../../../styles/commonSX';
import { ITEM_MASTER, ItemMaster } from '../../PCD-03/pc/receivingRequestData';

interface ItemSearchPopupProps {
    open: boolean;
    onClose: () => void;
    /** 選択した品目を表示元画面へ渡す */
    onAdd: (items: ItemMaster[]) => void;
}

/**
 * 品目検索 popup（PCD-99-2）
 *
 * 製品／部品の一覧を検索し、選択した品目を表示元画面へ返す。
 * 受入依頼登録・受入依頼詳細/編集の「品目検索」から開く。
 */
const PCD_99_2: React.FC<ItemSearchPopupProps> = ({ open, onClose, onAdd }) => {
    const notify = useNotify();
    const itemGridRef = useRef<ResultGridRef<ItemMaster>>(null);
    const [searchVersion, setSearchVersion] = useState(0);
    const [candidates, setCandidates] = useState<ItemMaster[]>(ITEM_MASTER);
    const [searchPage, setSearchPage] = useState(1);

    // 開くたびに検索条件と結果を初期状態へ戻す
    useEffect(() => {
        if (!open) {
            return;
        }
        setSearchVersion((version) => version + 1);
        setCandidates(ITEM_MASTER);
        setSearchPage(1);
    }, [open]);

    const searchColumns = useMemo<ColDef<ItemMaster>[]>(
        () => [
            { headerName: '品目CD', field: 'itemCode', width: 200 },
            { headerName: '品目名', field: 'itemName', flex: 1, minWidth: 180 },
        ],
        []
    );

    /** 品目検索を実行する */
    const handleItemSearch = (values: { itemCode?: string; itemName?: string }) => {
        const itemCode = String(values?.itemCode || '').trim();
        const itemName = String(values?.itemName || '').trim();
        setCandidates(
            ITEM_MASTER.filter((item) => {
                if (itemCode && !item.itemCode.includes(itemCode)) {
                    return false;
                }
                if (itemName && !item.itemName.includes(itemName)) {
                    return false;
                }
                return true;
            })
        );
        setSearchPage(1);
    };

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
                    onSubmit={handleItemSearch}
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
                                setCandidates(ITEM_MASTER);
                                setSearchPage(1);
                            }}
                        >
                            クリア
                        </button>
                        <button style={buttonSx.button} type="submit">
                            検索
                        </button>
                    </div>
                </SimpleForm>
                <ResultGrid<ItemMaster>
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

export default PCD_99_2;
