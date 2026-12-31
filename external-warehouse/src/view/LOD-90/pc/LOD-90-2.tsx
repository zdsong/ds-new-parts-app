import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

import { SimpleForm, useNotify } from 'react-admin';
import {
    Box,
    Modal,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    useMediaQuery
} from '@mui/material';
import { ColDef } from 'ag-grid-community';
import { useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import { useConfirmDialog } from '../../../compontent/ConfirmDialog';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import ResultGrid, { DEFAULT_PAGE_SIZE } from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import { bulkImportBarStyle, buttonSx, formSx, outlineButtonStyle, searchButtonBarStyle, sectionTitleStyle, tableSx } from '../../../styles/commonSX';
import deleteIcon from '../../../assets/icons/delete-icon.png';

/**
 * ロケ番一覧画面（P601）
 *
 * 画面イメージ：⑤ロケ番マスタ 1. ロケーション番号を検索する
 * 倉庫・ロケ番を条件にロケーションマスタを検索し、一覧表示する。
 */

/** ロケーションマスタの一覧行 */
interface LocationRow {
    id: string;
    whCd: string;
    whNm: string;
    locCd: string;
    memo: string;
    version: number;
}

/** 検索条件 */
interface SearchForm {
    whCd: string;
    locCd: string;
}

/** コンボボックスの選択肢 */
interface OptionItem {
    key: string;
    value: string;
}

/**
 * 選択値を文字列に正規化する
 * （選択コンポーネントは選択肢オブジェクトを返す場合があるため）
 */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

// 編集画面から戻った直後は、取得前の空一覧で表の下に空行が出ないよう前回の行を出す
let locationListCache: LocationRow[] | null = null;

const LOD_90_2: React.FC = () => {
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const isNarrow = useMediaQuery('(max-width: 900px)');

    // 検索結果。戻る直後は前回の行を使い、空の1行を出さない
    const [rows, setRows] = useState<LocationRow[]>(locationListCache ?? []);
    const [listReady, setListReady] = useState(locationListCache != null);
    // ページング（一覧の切り分けは ResultGrid が行う）
    const [pageNum, setPageNum] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
    // 検索条件とフォーム再描画用の世代番号
    const [searchForm, setSearchForm] = useState<SearchForm>({ whCd: '', locCd: '' });
    const [formVersion, setFormVersion] = useState<number>(0);
    // 再検索用のキー
    const [refreshKey, setRefreshKey] = useState<number>(0);
    // 倉庫コンボボックス
    const [warehouseChoices, setWarehouseChoices] = useState<OptionItem[]>([]);
    // インポート関連
    const [importFile, setImportFile] = useState<File | null>(null);
    const [filePath, setFilePath] = useState<string>('');
    const [importErrorList, setImportErrorList] = useState<any[]>([]);
    const [importErrorOpen, setImportErrorOpen] = useState<boolean>(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const notify = useNotify();
    const { confirm, confirmDialog } = useConfirmDialog();

    /** 倉庫コンボボックスを取得する */
    useEffect(() => {
        const fetchWarehouses = async () => {
            try {
                const response = await request('get', 'api/common/wh/options', {}, {}, false, false);
                setWarehouseChoices(response?.data || []);
            } catch (error) {
                setWarehouseChoices([]);
            }
        };
        fetchWarehouses();
    }, []);

    /** ロケーションマスタ一覧を取得する */
    useEffect(() => {
        const fetchList = async () => {
            try {
                const response = await request('get', 'api/master/location/list', {
                    ...searchForm,
                    pageNum: 1,
                    pageSize: 100000,
                });
                if (response?.code === 200) {
                    const list: LocationRow[] = (response.rows || []).map((item: any) => ({
                        ...item,
                        id: String(item.id),
                        whNm: item.whNm || '',
                        locCd: item.locCd || '',
                        memo: item.memo || '',
                        version: item.version,
                    }));
                    locationListCache = list;
                    setRows(list);
                }
                setListReady(true);
            } catch (error) {
                locationListCache = [];
                setRows([]);
                setListReady(true);
            }
        };
        fetchList();
    }, [searchForm, refreshKey]);

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        setSearchForm({
            whCd: normalizeChoiceValue(values?.whCd),
            locCd: (values?.locCd || '').trim(),
        });
        setPageNum(1);
        setRefreshKey((key) => key + 1);
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setSearchForm({ whCd: '', locCd: '' });
        setPageNum(1);
        setFormVersion((version) => version + 1);
        setRefreshKey((key) => key + 1);
    };

    /** 削除確認のあと、ロケ番を削除する */
    const handleDelete = useCallback(async (row: LocationRow) => {
        const accepted = await confirm({
            title: '削除の確認',
            message: `ロケ番「${row.locCd || ''}」を削除しますか？`,
            confirmLabel: '削除',
            confirmColor: 'error',
        });
        if (!accepted) {
            return;
        }
        try {
            const response = await request('post', 'api/master/location/delete', {
                id: row.id,
                version: row.version,
            });
            if (response?.code >= 200 && response?.code < 300) {
                setRefreshKey((key) => key + 1);
            }
        } catch (error) {
            // エラー通知は API 呼び出し側で表示する
        }
    }, [confirm, request]);

    /** インポート対象ファイルを選択する */
    const handleSelectImportFile = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }
        if (!file.name.toLowerCase().endsWith('.csv')) {
            notify('notify.csv.not_select', { type: 'error' });
            event.target.value = '';
            setImportFile(null);
            setFilePath('');
            return;
        }
        setImportFile(file);
        setFilePath(file.name);
    };

    /** インポートを実行する */
    const handleImport = async () => {
        if (!importFile) {
            notify('notify.csv.not_select', { type: 'error' });
            return;
        }
        try {
            const formData = new FormData();
            formData.append('file', importFile);
            const result = await request('post', 'api/master/location/import', formData, {}, true, false);

            if (result?.errorList && result.errorList.length > 0) {
                setImportErrorList(result.errorList);
                setImportErrorOpen(true);
                notify('notify.csv.import_failed', { type: 'error' });
                return;
            }

            if (result?.code >= 200 && result?.code < 300) {
                setImportFile(null);
                setFilePath('');
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
                setRefreshKey((key) => key + 1);
            }
        } catch (error) {
            // エラー通知は API 呼び出し側で表示する
        }
    };

    // 確認框を開いても列定義を作り直さない。作り直すと表の高さが1行分伸びる
    const columnDefs = useMemo<ColDef<LocationRow>[]>(() => [
        { headerName: '倉庫', field: 'whNm', flex: 1, minWidth: 140 },
        {
            headerName: 'ロケ番',
            field: 'locCd',
            flex: 1,
            minWidth: 160,
            // 一覧のロケ番リンクから詳細画面へ遷移する
            cellRenderer: (params: any) => (
                <span
                    style={tableSx.linkFontColumn as React.CSSProperties}
                    onClick={() => navigate('/LOD-90-4', { state: { id: params.data.id } })}
                >
                    {params.value}
                </span>
            ),
        },
        { headerName: 'コメント', field: 'memo', flex: 2, minWidth: 200 },
        {
            headerName: '操作',
            width: 150,
            cellStyle: { justifyContent: 'center' },
            cellRenderer: (params: any) => (
                <div style={{ display: 'flex', gap: '14px' }}>
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => navigate('/LOD-90-4', { state: { id: params.data.id, mode: 'edit' } })}
                    >
                        編集
                    </span>
                    <span
                        style={tableSx.linkFontColumn as React.CSSProperties}
                        onClick={() => handleDelete(params.data)}
                    >
                        削除
                    </span>
                </div>
            ),
        },
    ], [handleDelete, navigate]);

    return (
        <PageContainer title={'ロケ番一覧'} titleUnderline>
            {confirmDialog}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                <div style={{ ...sectionTitleStyle, margin: '4px 0' }}>検索条件</div>
                <button
                    style={buttonSx.button}
                    type="button"
                    onClick={() => navigate('/LOD-90-3')}
                >
                    新規追加
                </button>
            </div>
                <SimpleForm
                    key={formVersion}
                    sx={formSx.formContainer}
                    onSubmit={handleSearch}
                    toolbar={false}
                    defaultValues={searchForm}
                >
                    <div
                        style={{
                            ...formSx.form2,
                            gridTemplateColumns: isNarrow ? '1fr' : '5fr 5fr',
                        }}
                    >
                        <FormInput
                            type={'filter-select'}
                            source="whCd"
                            label="倉庫"
                            choices={warehouseChoices}
                            placeholder="選択してください"
                        />
                        <FormInput
                            type={'text'}
                            source="locCd"
                            label="ロケ番"
                        />
                    </div>
                    <div style={searchButtonBarStyle}>
                        <button style={outlineButtonStyle} type="button" onClick={handleClear}>
                            クリア
                        </button>
                        <button style={buttonSx.button} type="submit">
                            検索
                        </button>
                    </div>
                </SimpleForm>

            {/* 一括登録。上下の余白を詰め、画面全体のスクロールを出さない */}
            <div style={{ ...bulkImportBarStyle, marginTop: '8px', marginBottom: '4px' }}>
                <span style={{ fontWeight: 'bold' }}>一括登録</span>
                <input
                    type="text"
                    placeholder="ファイルパス"
                    value={filePath}
                    readOnly
                    style={{ padding: '10px', border: '1px solid #ccc', borderRadius: '4px', width: '25%' }}
                />
                <button
                    style={buttonSx.button}
                    onClick={() => fileInputRef.current?.click()}
                >
                    ファイル選択
                </button>
                <button
                    style={{
                        padding: '5px',
                        border: 'none',
                        backgroundColor: 'transparent',
                        cursor: filePath ? 'pointer' : 'not-allowed',
                    }}
                    disabled={!filePath}
                    onClick={() => {
                        setFilePath('');
                        setImportFile(null);
                        // ファイル入力をリセット
                        if (fileInputRef.current) {
                            fileInputRef.current.value = '';
                        }
                    }}
                >
                    <img src={deleteIcon} alt="deleteIcon" style={{ height: '20px', marginRight: '3px' }} />
                </button>
                <button style={{ ...buttonSx.button, width: '150px' }} type="button" onClick={() => handleImport()}>
                    インポート実行
                </button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    style={{ display: 'none' }}
                    onChange={handleSelectImportFile}
                />
            </div>

            {/* 検索結果一覧。品目マスタと同じく行数で表を伸ばす */}
            <CustomCard
                plain
                sx={{ width: '100%' }}
                titleVariant={'body1'}
                title="検索結果一覧"
                border={false}
                titleProps={{ sx: { margin: '4px 0 2px', padding: '0' } }}
            >
                {listReady && <ResultGrid<LocationRow>
                    columnDefs={columnDefs}
                    rowData={rows}
                    rowUniqueKey="id"
                    showResultSummary
                    showPageSize
                    showBottomPagination
                    page={pageNum}
                    pageSize={pageSize}
                    onPageChange={setPageNum}
                    onPageSizeChange={(next) => {
                        setPageSize(next);
                        setPageNum(1);
                    }}
                    noRowsShow="該当するロケ番がありません。"
                />}
            </CustomCard>

            {/* 操作ボタン */}
            <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '4px' }}>
                <button style={buttonSx.backButton} type="button" onClick={() => navigate(-1)}>
                    戻る
                </button>
            </div>

            {/* インポートエラー情報（P008と同じ表示） */}
            <Modal
                open={importErrorOpen}
                onClose={() => setImportErrorOpen(false)}
                aria-labelledby="error-modal-title"
                aria-describedby="error-modal-description"
            >
                <Box
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: 1000,
                        maxHeight: '80vh',
                        overflow: 'auto',
                        bgcolor: 'background.paper',
                        border: '2px solid #000',
                        boxShadow: 24,
                        p: 4,
                    }}
                >
                    <Typography id="error-modal-title" variant="h6" component="h2" sx={{ mb: 2, textAlign: 'center' }}>
                        {'インポートエラー情報（' + importErrorList.length + '）'}
                    </Typography>
                    <TableContainer component={Paper}>
                        <Table
                            sx={{
                                minWidth: 650,
                                '& .MuiTableCell-root': {
                                    borderRight: '1px solid rgba(224, 224, 224, 1)',
                                    '&:last-child': {
                                        borderRight: 0,
                                    },
                                },
                            }}
                            aria-label="error table"
                        >
                            <TableHead>
                                <TableRow sx={{ backgroundColor: 'var(--mui-page-header-color)' }}>
                                    <TableCell align="center" sx={{ color: 'white', fontWeight: 'bold', width: '28px', minWidth: '28px', maxWidth: '28px', padding: '6px 2px' }}>#</TableCell>
                                    <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>ファイル</TableCell>
                                    <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '170px' }}>
                                        行目（ヘッダ含め）
                                    </TableCell>
                                    <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>エラーメッセージ</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {importErrorList.map((error, index) => (
                                    <TableRow
                                        key={index}
                                        sx={{
                                            '&:last-child td, &:last-child th': { borderBottom: 0 },
                                            backgroundColor: index % 2 === 0 ? '#f5f5f5' : 'white',
                                        }}
                                    >
                                        <TableCell align="center" sx={{ width: '28px', minWidth: '28px', maxWidth: '28px', padding: '6px 2px' }}>{index + 1}</TableCell>
                                        <TableCell component="th" scope="row">
                                            {error.objectName}
                                        </TableCell>
                                        <TableCell>{error.rowLine}</TableCell>
                                        <TableCell>{error.message}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            </Modal>
        </PageContainer>
    );
};

export default LOD_90_2;
