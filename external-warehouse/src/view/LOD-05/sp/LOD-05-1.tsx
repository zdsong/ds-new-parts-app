import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import FormInput from '../../../compontent/FormInput';
import SpPagination from '../../../compontent/SpPagination';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSx } from '../../../styles/spSx';
import { formatIssuedPalletNo, formatPalletSubNo, fromApiPallet, normalizeChoiceValue } from '../../../utils/palletData';
import type { ApiPallet, OptionItem, PalletDetailItem, PalletRow } from '../../../utils/palletData';

/**
 * パレット番号一覧画面（SP304）
 *
 * 設計書：①パレット番号管理 3.4 パレット番号一覧
 *   検索条件でパレットを絞り込み、パレット番号をタップすると情報詳細（SP305）へ遷移する。
 *   主情報はカードに出し、支番は折りたたむ。番号の横の －／＋ で、その支番を主カードの中の別カードとして開閉する。
 *   支番の番号をタップすると詳細（SP305）へ進み、その支番だけを出す。主番号は全部の支番を出す。
 *   一覧は GET /api/pallet/list から取得する（ページングはサーバ側で行う）。
 *   番号表の印刷はパレット情報詳細（SP305）で行うため、この画面には印刷ボタンを置かない。
 *
 * 検索条件：パレット番号／区分／入庫日／保管場所／ロケ番／パレット状態
 * （保管期間は bss_gr_pallet に無いため出さない）
 * パレット状態は辞書 bss_pallet_status をチェックボックスで複数指定できる。
 */
interface SearchCondition {
    palletNo: string;
    category: string;
    inboundDate: string;
    storageLocation: string;
    locationNo: string;
    /** パレット状態（辞書コード。未選択は全件） */
    palletStatuses: string[];
}

const INITIAL_CONDITION: SearchCondition = {
    palletNo: '',
    category: '',
    inboundDate: '',
    storageLocation: '',
    locationNo: '',
    palletStatuses: [],
};

/**
 * 日付項目を API に渡せる文字列（YYYY-MM-DD）へ変換する
 * 日付入力コンポーネントは「yyyy/MM/dd」の文字列を返すため、区切り文字を揃える。
 */
const toDateText = (value: unknown): string => {
    if (!value) return '';
    if (value instanceof Date) {
        const year = value.getFullYear();
        const month = String(value.getMonth() + 1).padStart(2, '0');
        const day = String(value.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    if (typeof value === 'object' && value !== null && 'key' in value) {
        return String((value as { key?: unknown }).key ?? '').replace(/\//g, '-');
    }
    return String(value).replace(/\//g, '-');
};

// 1 ページあたりの表示件数（スマートフォンで見やすい件数にする）
const PAGE_SIZE = 5;

const LOD_05_1: React.FC = () => {
    const navigate = useNavigate();
    const { request } = useApiRequest();

    // 検索条件（確定値）
    const [condition, setCondition] = useState<SearchCondition>(INITIAL_CONDITION);
    // フォーム再描画用の世代番号（クリア時に使用）
    const [formKey, setFormKey] = useState(0);
    // 現在のページ
    const [page, setPage] = useState(1);

    // 一覧（API から取得する）
    const [rows, setRows] = useState<PalletRow[]>([]);
    // 開いている支番。キーは「パレット番号:明細ID」
    const [expandedSubKeys, setExpandedSubKeys] = useState<string[]>([]);
    // 総件数
    const [total, setTotal] = useState(0);

    // 倉庫・ロケ番の選択肢
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [palletStatusOptions, setPalletStatusOptions] = useState<OptionItem[]>([]);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [locationOptions, setLocationOptions] = useState<OptionItem[]>([]);
    // 検索条件で選択中の倉庫（ロケ番の選択肢の絞り込みに使用する）
    const [formWhCd, setFormWhCd] = useState('');

    /** 区分・パレット状態（辞書）と保管倉庫の選択肢を取得する */
    useEffect(() => {
        const fetchOptions = async () => {
            try {
                const [classification, palletStatus, warehouse] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_pallet_status' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                ]);
                setClassificationOptions(classification?.data || []);
                setPalletStatusOptions(palletStatus?.data || []);
                setWarehouseOptions(warehouse?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        fetchOptions();
    }, []);

    /** 保管倉庫に紐づくロケ番の選択肢を取得する */
    useEffect(() => {
        const fetchLocations = async () => {
            if (!formWhCd) {
                setLocationOptions([]);
                return;
            }
            try {
                const result = await request(
                    'get',
                    `api/common/${formWhCd}/location/options`,
                    {},
                    {},
                    false,
                    false
                );
                setLocationOptions(result?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        fetchLocations();
    }, [formWhCd]);

    /** 検索条件に一致するパレット一覧を取得する */
    useEffect(() => {
        const fetchPallets = async () => {
            try {
                const result = await request(
                    'get',
                    'api/pallet/list',
                    {
                        palletNo: condition.palletNo,
                        classification: condition.category,
                        inboundDate: condition.inboundDate,
                        whCd: condition.storageLocation,
                        locCd: condition.locationNo,
                        palletStatus: (condition.palletStatuses || []).join(','),
                    },
                    { current: page, pageSize: PAGE_SIZE },
                    false,
                    false
                );
                const apiRows: ApiPallet[] = result?.rows || [];
                setRows(apiRows.map((row) => fromApiPallet(row).row));
                setTotal(result?.total || 0);
                // 検索やページを変えたら、開いていた支番は閉じる
                setExpandedSubKeys([]);
            } catch (error) {
                console.error(error);
            }
        };
        fetchPallets();
    }, [condition, page]);

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        const palletStatuses = Array.isArray(values?.palletStatuses)
            ? values.palletStatuses.map((value: unknown) => normalizeChoiceValue(value)).filter(Boolean)
            : [];
        setCondition({
            palletNo: values?.palletNo || '',
            category: normalizeChoiceValue(values?.category),
            inboundDate: toDateText(values?.inboundDate),
            storageLocation: normalizeChoiceValue(values?.storageLocation),
            locationNo: normalizeChoiceValue(values?.locationNo),
            palletStatuses,
        });
        setPage(1);
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setCondition(INITIAL_CONDITION);
        setFormKey((key) => key + 1);
        setFormWhCd('');
        setPage(1);
    };

    /** 主番号から詳細へ進む。支番はすべて表示する */
    const handleOpenDetail = (pallet: PalletRow) => {
        navigate('/SP305', { state: { palletNo: pallet.palletNo } });
    };

    /** 支番の番号から詳細へ進む。その支番だけ表示する */
    const handleOpenSubDetail = (pallet: PalletRow, detail: PalletDetailItem) => {
        navigate('/SP305', {
            state: {
                palletNo: pallet.palletNo,
                palletSubNo: formatPalletSubNo(detail.palletSubNo),
            },
        });
    };

    /** 支番カードの開閉キー */
    const subKeyOf = (palletNo: string, detail: PalletDetailItem) => `${palletNo}:${detail.id}`;

    /** 番号の横の －／＋ で、その支番カードだけ開閉する */
    const toggleSubPallet = (key: string) => {
        setExpandedSubKeys((current) =>
            current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
        );
    };

    /** 辞書の表示名。無いときはコード、空ならダッシュ */
    const optionLabel = (options: OptionItem[], code: string) =>
        options.find((option) => option.key === code)?.value || code || '－';

    const totalPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const startNo = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const endNo = Math.min(page * PAGE_SIZE, total);

    return (
        <Box sx={spSx.page}>
            {/* タイトルバー */}
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>パレット番号一覧</label>
            </Box>

            {/* 検索条件 */}
            <Box sx={spSx.sectionTitle}>■検索条件</Box>
            <Box sx={spSx.card}>
                <SimpleForm
                    key={formKey}
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    onSubmit={handleSearch}
                    toolbar={false}
                    defaultValues={INITIAL_CONDITION}
                >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                        <FormInput
                            type={'text'}
                            source="palletNo"
                            label="パレット番号"
                            structure="top-bottom"
                            sx={spFormInputSx}
                        />
                        <FormInput
                            type={'filter-select'}
                            source="category"
                            label="区分"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={classificationOptions}
                        />
                        <FormInput
                            type={'input-date'}
                            source="inboundDate"
                            label="入庫日"
                            structure="top-bottom"
                            sx={spFormInputSx}
                        />
                        <FormInput
                            type={'filter-select'}
                            source="storageLocation"
                            label="保管場所"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={warehouseOptions}
                            onChange={(value) => setFormWhCd(normalizeChoiceValue(value))}
                        />
                        <FormInput
                            type={'filter-select'}
                            source="locationNo"
                            label="ロケ番"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={locationOptions}
                        />
                        <FormInput
                            type={'multiple-choice'}
                            source="palletStatuses"
                            label="パレット状態"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={palletStatusOptions}
                        />
                    </div>
                    <div style={spSx.buttonBar}>
                        <button style={spSx.secondaryButton} type="button" onClick={handleClear}>
                            クリア
                        </button>
                        <button style={spSx.primaryButton} type="submit">
                            検索
                        </button>
                    </div>
                </SimpleForm>
            </Box>

            {/* 検索結果 */}
            <Box sx={{ ...spSx.sectionTitle, justifyContent: 'space-between' }}>
                <span>{`■検索結果：${total}件`}</span>
                <span style={{ color: '#5f5f5f', fontSize: '12px' }}>
                    {`${startNo} - ${endNo} 件を表示`}
                </span>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {rows.length === 0 ? (
                    <div style={spSx.empty}>該当するパレットがありません。</div>
                ) : (
                    rows.map((pallet) => (
                        <div key={pallet.palletNo} style={spSx.itemCard}>
                            <div style={spSx.itemHeader}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                                    <span
                                        style={{
                                            ...spSx.itemTitle,
                                            color: 'var(--mui-page-header-color)',
                                            cursor: 'pointer',
                                            textDecoration: 'underline',
                                        }}
                                        onClick={() => handleOpenDetail(pallet)}
                                    >
                                        {pallet.palletNo}
                                    </span>
                                </Box>
                                <span style={{ ...spSx.link, color: '#5f5f5f', cursor: 'default' }}>
                                    {optionLabel(classificationOptions, pallet.category)}
                                </span>
                            </div>

                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>保管場所</span>
                                <span style={spSx.fieldValue}>{pallet.storageLocationName || '－'}</span>
                            </div>
                            <div style={spSx.field}>
                                <span style={spSx.fieldLabel}>担当者</span>
                                <span style={spSx.fieldValue}>{pallet.assigneeName || '－'}</span>
                            </div>

                            {/* 支番は折りたたみ。－／＋ で開き、番号は詳細画面へ進む */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <span style={spSx.fieldLabel}>{`支番（${pallet.details.length}）`}</span>
                                {pallet.details.length === 0 ? (
                                    <span style={spSx.fieldValue}>支番はありません。</span>
                                ) : (
                                    pallet.details.map((detail) => {
                                        const subKey = subKeyOf(pallet.palletNo, detail);
                                        const opened = expandedSubKeys.includes(subKey);
                                        const subNoLabel = formatIssuedPalletNo(pallet.palletNo, detail.palletSubNo);
                                        return (
                                            <div key={detail.id}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <button
                                                        type="button"
                                                        aria-label={opened ? '支番を閉じる' : '支番を開く'}
                                                        onClick={() => toggleSubPallet(subKey)}
                                                        style={{
                                                            width: '22px',
                                                            height: '22px',
                                                            padding: 0,
                                                            border: '1px solid #bdbdbd',
                                                            borderRadius: '4px',
                                                            background: '#ffffff',
                                                            color: '#212121',
                                                            fontSize: '16px',
                                                            lineHeight: '20px',
                                                            cursor: 'pointer',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        {opened ? '－' : '＋'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenSubDetail(pallet, detail)}
                                                        style={{
                                                            border: 'none',
                                                            background: 'transparent',
                                                            padding: 0,
                                                            cursor: 'pointer',
                                                            color: 'var(--mui-page-header-color)',
                                                            fontSize: '14px',
                                                            fontWeight: 600,
                                                            textAlign: 'left',
                                                            textDecoration: 'underline',
                                                        }}
                                                    >
                                                        {subNoLabel}
                                                    </button>
                                                </div>
                                                {opened && (
                                                    <div style={{ ...spSx.itemCard, backgroundColor: '#ffffff', marginTop: '6px' }}>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>ロケ番</span>
                                                            <span style={spSx.fieldValue}>{detail.locCd || '－'}</span>
                                                        </div>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>品目コード</span>
                                                            <span style={spSx.fieldValue}>{detail.itemCode || '－'}</span>
                                                        </div>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>品目名</span>
                                                            <span style={spSx.fieldValue}>
                                                                {detail.itemName
                                                                    ? `${detail.itemName}（${detail.quantity}）`
                                                                    : '－'}
                                                            </span>
                                                        </div>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>バーコード</span>
                                                            <span style={spSx.fieldValue}>{detail.barcode || '－'}</span>
                                                        </div>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>入庫日</span>
                                                            <span style={spSx.fieldValue}>{detail.inboundDate || '－'}</span>
                                                        </div>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>初物フラグ</span>
                                                            <span style={spSx.fieldValue}>
                                                                {detail.firstOfSeasonFlg === '1' ? '初物' : '通常'}
                                                            </span>
                                                        </div>
                                                        <div style={spSx.field}>
                                                            <span style={spSx.fieldLabel}>パレット状態</span>
                                                            <span style={spSx.fieldValue}>
                                                                {optionLabel(palletStatusOptions, detail.palletStatus)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    ))
                )}
            </Box>

            {/* ページ送り（設計書 3.1 のページ番号の枠） */}
            <SpPagination page={page} totalPage={totalPage} onChange={setPage} />
        </Box>
    );
};

export default LOD_05_1;
