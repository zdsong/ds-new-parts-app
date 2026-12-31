import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { SimpleForm, useNotify } from 'react-admin';
import { MenuItem, Select, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_CHOICES, findClip, lockPageScroll, measureSnappedContainerHeight, reservedBelow, snapListHeight } from '../../../compontent/ResultGrid';
import useApiRequest from '../../../adapters/apiUtil';
import {
    buttonSx,
    formSx,
    outlineButtonStyle,
    resultSectionTitleStyle,
    searchButtonBarStyle,
    sectionTitleStyle,
    tableSx,
} from '../../../styles/commonSX';
import type { OptionItem } from '../../../utils/palletData';
import {
    digitsOnly,
    filterLocationStatusRows,
    LocationStatusCondition,
    LocationStatusRow,
    PC_SAMPLE_LOCATION_ROWS,
    STORAGE_TYPE_OPTIONS,
} from '../locationStatusData';

/**
 * 保管状況確認画面（LOD-09-1 / PC）
 *
 * 画面イメージ：WF LOD_ロケーション管理 の保管状況確認。
 * 検索条件と占有率、ロケ単位の一覧を画面イメージどおりに出す。
 */

const INITIAL_CONDITION: LocationStatusCondition = {
    warehouse: '',
    storageTypes: [],
    locCd: '',
    palletNo: '',
    itemCode: '',
    itemName: '',
    inboundFrom: '',
    inboundTo: '',
    // 初物フラグの初期値は「すべて」
    firstArticle: '',
};

/** 占有率の枠。画面イメージどおり見出しと数値を囲む */
const occupancyBoxStyle: React.CSSProperties = {
    border: '1px solid #7F7F7F',
    padding: '10px 12px 12px',
    marginTop: '8px',
};

const FIRST_ARTICLE_OPTIONS = [
    { key: '', value: 'すべて' },
    { key: '1', value: 'あり' },
    { key: '0', value: 'なし' },
];

const TABLE_HEADERS = ['#', 'ロケ番', '品目CD', '品目名', 'パレット番号', '在庫数', '入庫日', 'ロット番号', '初物', 'システム備考'];

const tableStyle: React.CSSProperties = {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '14px',
};

const headerCellStyle: React.CSSProperties = {
    backgroundColor: 'var(--mui-page-header-color)',
    color: '#ffffff',
    fontWeight: 700,
    textAlign: 'center',
    padding: '8px 6px',
    border: '1px solid #ffffff',
    position: 'sticky',
    top: 0,
    zIndex: 1,
};

const bodyCellStyle: React.CSSProperties = {
    border: '1px solid #C6C6C6',
    padding: '6px 8px',
    color: '#333333',
    verticalAlign: 'middle',
    whiteSpace: 'nowrap',
};

/** 選択値を取り出す */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 他画面と同じページ番号。<< 1 2 >> の形で出す */
const renderPageLinks = (page: number, totalPages: number, onChange: (page: number) => void): React.ReactNode => {
    if (totalPages <= 1) return null;
    const items = Array.from({ length: totalPages }, (_, index) => index + 1);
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
            {items.map((item) => (
                <span key={item}>{link(String(item), item, false, item === page)}</span>
            ))}
            {link('>>', totalPages, page >= totalPages)}
        </div>
    );
};

/** 同じロケ番の行をまとめる */
const groupRowsByLocation = (rows: LocationStatusRow[]): LocationStatusRow[][] => {
    const groups: LocationStatusRow[][] = [];
    rows.forEach((row) => {
        const last = groups[groups.length - 1];
        if (last && last[0].locCd === row.locCd) {
            last.push(row);
            return;
        }
        groups.push([row]);
    });
    return groups;
};

const LOD_09_1: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const { request } = useApiRequest();
    const [formValues, setFormValues] = useState<LocationStatusCondition>(INITIAL_CONDITION);
    const [formVersion, setFormVersion] = useState(0);
    const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
    const [allRows, setAllRows] = useState<LocationStatusRow[]>(PC_SAMPLE_LOCATION_ROWS);
    const [rows, setRows] = useState<LocationStatusRow[]>(PC_SAMPLE_LOCATION_ROWS);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
    const tableBoxRef = useRef<HTMLDivElement>(null);
    const [tableHeight, setTableHeight] = useState(40 + 10 * 36);

    useEffect(() => {
        const load = async () => {
            const warehouse = await request('get', 'api/common/wh/options', {}, {}, false, false);
            const options = Array.isArray(warehouse?.data) ? warehouse.data : [];
            setWarehouseOptions(options);
            // 画面イメージの一覧は倉庫未選択でも出せるよう、先頭倉庫を行へ付ける
            const firstWarehouse = options[0]?.key || '';
            const stamped = PC_SAMPLE_LOCATION_ROWS.map((row) => ({ ...row, whCd: firstWarehouse }));
            setAllRows(stamped);
            setRows(stamped);
        };
        void load();
    }, [request]);

    const handleSearch = (values: any) => {
        if (dateRange.startDate && dateRange.endDate && digitsOnly(dateRange.startDate) > digitsOnly(dateRange.endDate)) {
            notify('notify.common.error_date_range', { type: 'warning' });
            return;
        }
        const next: LocationStatusCondition = {
            warehouse: normalizeChoiceValue(values?.warehouse),
            storageTypes: Array.isArray(values?.storageTypes)
                ? values.storageTypes.map((value: any) => normalizeChoiceValue(value)).filter(Boolean)
                : [],
            locCd: String(values?.locCd || '').trim(),
            palletNo: String(values?.palletNo || '').trim(),
            itemCode: String(values?.itemCode || '').trim(),
            itemName: String(values?.itemName || '').trim(),
            inboundFrom: dateRange.startDate,
            inboundTo: dateRange.endDate,
            firstArticle: normalizeChoiceValue(values?.firstArticle),
        };
        setFormValues(next);
        setPage(1);
        setRows(filterLocationStatusRows(allRows, next));
    };

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
    const currentPage = Math.min(Math.max(page, 1), totalPages);
    const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const groupedRows = useMemo(() => groupRowsByLocation(pageRows), [pageRows]);
    // 表示中の行を上から 1, 2, 3 と振る
    const rowNumbers = useMemo(() => {
        const numbers = new Map<string, number>();
        pageRows.forEach((row, index) => numbers.set(row.id, index + 1));
        return numbers;
    }, [pageRows]);

    useEffect(() => {
        const tableBox = tableBoxRef.current;
        if (!tableBox) return undefined;
        return lockPageScroll(tableBox);
    }, []);

    useLayoutEffect(() => {
        const tableBox = tableBoxRef.current;
        if (!tableBox) return undefined;

        const updateHeight = () => {
            const clip = findClip(tableBox);
            const available = clip.getBoundingClientRect().bottom - tableBox.getBoundingClientRect().top - reservedBelow(tableBox, clip);
            const header = tableBox.querySelector('thead');
            const bodyRow = tableBox.querySelector('tbody tr');
            const headerHeight = header?.getBoundingClientRect().height || 40;
            const rowHeight = bodyRow?.getBoundingClientRect().height || 36;
            const next = measureSnappedContainerHeight(tableBox, available, 10, 'tbody tr')
                ?? snapListHeight(available, headerHeight, rowHeight, 10);
            setTableHeight((current) => (Math.abs(current - next) < 1 ? current : next));
        };

        updateHeight();
        const clip = findClip(tableBox);
        const observer = new ResizeObserver(updateHeight);
        observer.observe(clip);
        observer.observe(tableBox);
        if (tableBox.parentElement) observer.observe(tableBox.parentElement);
        window.addEventListener('resize', updateHeight);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateHeight);
        };
    }, [pageRows.length, pageSize]);
    const rangeStart = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const rangeEnd = Math.min(currentPage * pageSize, total);

    return (
        <PageContainer title={'保管状況確認'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>■検索条件</div>
            <SimpleForm
                key={formVersion}
                sx={formSx.formContainer}
                toolbar={false}
                defaultValues={formValues}
                onSubmit={handleSearch}
            >
                {/* 画像どおり左列と右列に分けて並べる */}
                <div style={formSx.form2}>
                    <FormInput type={'filter-select'} source="warehouse" label="倉庫" choices={warehouseOptions} />
                    <FormInput
                        type={'multiple-choice'}
                        source="storageTypes"
                        label="保管区分"
                        choices={STORAGE_TYPE_OPTIONS}
                        sx={{ input: { '& .MuiFormGroup-root': { flexWrap: 'nowrap' } } }}
                    />
                    <FormInput type={'text'} source="locCd" label="ロケ番" />
                    <FormInput type={'text'} source="palletNo" label="パレット番号" />
                    <FormInput type={'text'} source="itemCode" label="品目CD" />
                    <FormInput type={'text'} source="itemName" label="品目名" />
                    <FormInput
                        type={'input-daterange'}
                        source="inboundDate"
                        label="入庫日"
                        onChange={(value: any) =>
                            setDateRange({ startDate: value?.startDate || '', endDate: value?.endDate || '' })
                        }
                    />
                    <FormInput type={'radio'} source="firstArticle" label="初物フラグ" choices={FIRST_ARTICLE_OPTIONS} />
                </div>
                <div style={searchButtonBarStyle}>
                    <button
                        style={outlineButtonStyle}
                        type="button"
                        onClick={() => {
                            setFormValues(INITIAL_CONDITION);
                            setFormVersion((version) => version + 1);
                            setDateRange({ startDate: '', endDate: '' });
                            setPage(1);
                            setRows(allRows);
                        }}
                    >
                        クリア
                    </button>
                    <button style={buttonSx.button} type="submit">
                        検索
                    </button>
                </div>
            </SimpleForm>

            <div style={occupancyBoxStyle}>
                <div style={{ ...sectionTitleStyle, margin: '0 0 8px' }}>■占有率</div>
                <div>倉庫内面積：5,225㎡　　占有率：4.6%</div>
            </div>

            <div style={resultSectionTitleStyle}>検索結果一覧</div>
            {/* 検索結果は左上、表示件数は右上 */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 0 8px 0', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                    <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                        {`検索結果：${total}件`}
                    </Typography>
                    <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                        {`${rangeStart} - ${rangeEnd}件を表示`}
                    </Typography>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                        表示件数
                    </Typography>
                    <Select
                        size="small"
                        value={pageSize}
                        onChange={(event) => {
                            setPageSize(Number(event.target.value));
                            setPage(1);
                        }}
                        sx={{ height: 28, minWidth: 64, fontSize: 13, backgroundColor: '#ffffff' }}
                    >
                        {PAGE_SIZE_CHOICES.map((size) => (
                            <MenuItem key={size} value={size} sx={{ fontSize: 13 }}>
                                {size}
                            </MenuItem>
                        ))}
                    </Select>
                    <Typography variant={'body2'} sx={{ fontSize: 13 }}>
                        件
                    </Typography>
                </div>
            </div>
            <div ref={tableBoxRef} style={{ height: tableHeight, overflow: 'auto', width: '100%' }}>
            <table style={tableStyle}>
                <thead>
                    <tr>
                        {TABLE_HEADERS.map((header) => (
                            <th
                                key={header}
                                style={header === '#' ? { ...headerCellStyle, width: '28px', minWidth: '28px', maxWidth: '28px', padding: '8px 2px' } : headerCellStyle}
                            >
                                {header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {groupedRows.length === 0 ? (
                        <tr>
                            <td colSpan={TABLE_HEADERS.length} style={{ ...bodyCellStyle, textAlign: 'center' }}>
                                該当する保管状況がありません。
                            </td>
                        </tr>
                    ) : (
                        groupedRows.map((group) =>
                            group.map((row, index) => (
                                <tr key={row.id}>
                                    <td style={{ ...bodyCellStyle, textAlign: 'center', width: '28px', minWidth: '28px', maxWidth: '28px', padding: '6px 2px' }}>{rowNumbers.get(row.id)}</td>
                                    {index === 0 && (
                                        <td rowSpan={group.length} style={bodyCellStyle}>
                                            {row.locCd}
                                        </td>
                                    )}
                                    <td style={bodyCellStyle}>{row.itemCode}</td>
                                    <td style={bodyCellStyle}>{row.itemName}</td>
                                    <td style={bodyCellStyle}>
                                        {row.palletNo ? (
                                            <span
                                                style={{
                                                    ...(tableSx.linkFontColumn as React.CSSProperties),
                                                    color: 'var(--mui-page-header-color)',
                                                    cursor: 'pointer',
                                                }}
                                                onClick={() => navigate('/LOD-05-5', { state: { palletNo: row.palletNo } })}
                                            >
                                                {row.palletNo}
                                            </span>
                                        ) : (
                                            ''
                                        )}
                                    </td>
                                    <td style={{ ...bodyCellStyle, textAlign: 'right' }}>
                                        {row.empty ? '' : Number(row.quantity).toLocaleString('ja-JP')}
                                    </td>
                                    <td style={bodyCellStyle}>{row.inboundDate}</td>
                                    <td style={bodyCellStyle}>{row.lotNo}</td>
                                    <td style={{ ...bodyCellStyle, textAlign: 'center' }}>{row.firstArticle}</td>
                                    <td style={bodyCellStyle}>{row.systemRemark}</td>
                                </tr>
                            ))
                        )
                    )}
                </tbody>
            </table>
            </div>
            {/* ページ番号は表の下に出す */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', marginTop: '8px' }}>
                {renderPageLinks(currentPage, total === 0 ? 0 : totalPages, setPage)}
            </div>
            <div style={{ marginTop: '12px' }}>
                <button type="button" style={buttonSx.backButton} onClick={() => navigate(-1)}>
                    戻る
                </button>
            </div>
        </PageContainer>
    );
};

export default LOD_09_1;
