import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { SimpleForm, useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';
import FormInput from '../../../compontent/FormInput';
import SpQuantityInput from '../../../compontent/SpQuantityInput';
import SpPagination from '../../../compontent/SpPagination';
import useApiRequest from '../../../adapters/apiUtil';
import { spFormInputSx, spSx, SP_VALUE_INDENT, spSquareReadonlyStyle } from '../../../styles/spSx';
import {
    DEFAULT_QUANTITY,
    createDetailFromItem,
    normalizeChoiceValue,
} from '../../../utils/palletData';
import type { ItemMaster, OptionItem, PalletDetailItem, PalletFormData } from '../../../utils/palletData';

/**
 * 品目検索画面（SP302）
 *
 * 設計書：①パレット番号管理 3.1 積載製品の登録／積載部品の登録
 *   パレットに積載する製品（部品）を検索して登録する。
 *   - 基本情報はパレット番号と、追加した品目の件数を表示する。件数は入力しない。
 *   - SP305 から来たときは「製品／部品」を固定し、検索結果の「追加」で明細を足す。
 *   - SP301 から来たときは「製品／部品」を変更でき、検索結果の「選択」でその品目を SP301 へ戻す。
 *   - 検索結果は 品目コード・品目名・数量 の 3 項目のみ。数量は入力欄で直接変更できる。
 *   右上の「確認」は、追加した明細をまとめて戻り先へ渡す（SP301 の選択では使わない）。
 *   ページ番号の下の「戻る」で、遷移元（SP301／SP305）または直前の画面へ戻る。
 */
interface Sp302State {
    /** 区分（1:製品 / 3:部品） */
    category?: string;
    /** 既に追加済みの積載明細 */
    details?: PalletDetailItem[];
    /** 戻り先のパレット情報（SP301／SP305 から遷移した場合） */
    pallet?: PalletFormData;
    /** 確認後の戻り先（'/SP301' または '/SP305'）。未指定なら SP301 へ */
    returnTo?: string;
    /** true のとき製品／部品は変更できず、渡された区分だけで検索する */
    categoryLocked?: boolean;
}

/**
 * 追加した品目の件数表示（入力・選択はしない）
 */
const addedCountStyle: React.CSSProperties = {
    ...spSquareReadonlyStyle,
    marginLeft: SP_VALUE_INDENT,
    width: `calc(100% - ${SP_VALUE_INDENT})`,
};

/** 1 ページあたりの検索結果件数（スマートフォンで見やすい件数にする） */
const PAGE_SIZE = 5;

/** カード内の縦積みレイアウト */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

const LOD_99_3: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const notify = useNotify();
    const { request } = useApiRequest();

    const state = (location.state || {}) as Sp302State;

    // SP301 から来たときは 1 件を選んで戻す。それ以外は従来どおり明細へ追加する
    const selectMode = state.returnTo === '/SP301';
    // 続けて発番のときは、SP301 で選ばれている区分のまま検索する
    const categoryLocked = Boolean(state.categoryLocked);
    // 区分（前画面から引き継ぐ。未指定時は製品）。SP301 から来たときだけ変更できる
    const [category, setCategory] = useState<string>(state.category || '1');
    // 積載明細（前画面から引き継いだ内容に、検索結果から追加していく）
    const [details, setDetails] = useState<PalletDetailItem[]>(state.details || []);
    // 検索条件（確定値）
    const [condition, setCondition] = useState({ itemCode: '', itemName: '' });
    // 検索条件フォームの初期値（クリア時に再描画する）
    const [formKey, setFormKey] = useState(0);
    // 検索結果ごとの数量（品目コード → 入力値）
    const [quantities, setQuantities] = useState<Record<string, number>>({});

    // 検索結果（API から取得する）
    const [results, setResults] = useState<ItemMaster[]>([]);
    // 検索結果の総件数
    const [total, setTotal] = useState(0);
    // 現在のページ
    const [page, setPage] = useState(1);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);

    // 既に追加済みの品目コード
    const addedItemCodes = useMemo(() => details.map((detail) => detail.itemCode), [details]);

    /** 区分の選択肢を辞書から取得する */
    useEffect(() => {
        const fetchClassification = async () => {
            try {
                const result = await request(
                    'post',
                    'api/common/options',
                    { cmdOptionName: 'bss_classification' },
                    {},
                    false,
                    false
                );
                setClassificationOptions(result?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        fetchClassification();
    }, []);

    /** 品目を検索する（区分は品目区分 1:製品 / 3:部品 で絞り込む） */
    useEffect(() => {
        const fetchItems = async () => {
            try {
                const result = await request(
                    'get',
                    'api/item/list',
                    {
                        itemCode: condition.itemCode,
                        itemName: condition.itemName,
                        // 品目区分（1:製品 / 3:部品）で絞り込む
                        prhnmx: category,
                    },
                    { current: page, pageSize: PAGE_SIZE },
                    false,
                    false
                );
                setResults(result?.rows || []);
                setTotal(result?.total || 0);
            } catch (error) {
                console.error(error);
            }
        };
        fetchItems();
    }, [category, condition, page]);

    /** 検索を実行する */
    const handleSearch = (values: any) => {
        setPage(1);
        setCondition({
            itemCode: values?.itemCode || '',
            itemName: values?.itemName || '',
        });
    };

    /** 検索条件をクリアする */
    const handleClear = () => {
        setCondition({ itemCode: '', itemName: '' });
        setPage(1);
        setFormKey((key) => key + 1);
    };

    /** 検索結果の数量（未入力なら既定値） */
    const getQuantity = (itemCode: string) => quantities[itemCode] ?? DEFAULT_QUANTITY;

    /** 数量の入力値を保持する */
    const handleQuantityChange = (itemCode: string, value: number) => {
        setQuantities((prev) => ({ ...prev, [itemCode]: value }));
    };

    /** 検索結果から積載明細を追加する（数量は入力値を使う） */
    const handleAdd = (item: ItemMaster) => {
        if (addedItemCodes.includes(item.itemCode)) return;
        const quantity = Math.max(1, getQuantity(item.itemCode));
        setDetails((prev) => [...prev, { ...createDetailFromItem(item), quantity }]);
    };

    /**
     * 選択：この 1 件の品目・数量・区分を SP301 へ戻す
     * 区分は品目マスタの prhnmx を優先し、無いときは検索条件の製品／部品を使う。
     */
    const handleSelect = (item: ItemMaster & { prhnmx?: string }) => {
        const quantity = Math.max(1, getQuantity(item.itemCode));
        const categoryCode = categoryLocked
            ? category
            : String(item.prhnmx || item.itemCategory || category);
        const line = { ...createDetailFromItem(item), quantity };
        // 検索画面を履歴に残さない。確認後の「戻る」が品目検索に戻らないようにする
        navigate(state.returnTo || '/SP301', {
            replace: true,
            state: {
                category: categoryCode,
                details: [line],
                pallet: { ...(state.pallet || {}), quantity },
            },
        });
    };

    /** 確認：積載明細を引き継いで次の画面へ進む */
    const handleConfirm = () => {
        if (details.length === 0) {
            notify('notify.pallet.add_items', { type: 'warning' });
            return;
        }
        const nextState = { category, details, pallet: state.pallet };
        navigate(state.returnTo || '/SP301', { state: nextState });
    };

    /**
     * 戻る：ひとつ前の画面へ戻る
     *
     * SP301／SP305 から「品目追加」で来た場合は、その画面へ編集途中の内容を
     * 引き継いで戻る（戻り先は遷移元が渡す returnTo）。それ以外は直前の画面へ戻る。
     */
    const handleBack = () => {
        if (state.returnTo) {
            // 品目検索を履歴から外し、開く前の入力画面へ戻す
            navigate(state.returnTo, {
                replace: true,
                state: { category, details, pallet: state.pallet },
            });
            return;
        }
        navigate(-1);
    };

    const totalPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const startNo = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const endNo = Math.min(page * PAGE_SIZE, total);

    return (
        <Box sx={spSx.page}>
            {/* タイトルバー（画面名のみ） */}
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>品目検索</label>
            </Box>

            {/* タイトル直下の操作行（確認）。SP301 の選択では 1 件ずつ戻るため出さない */}
            {!selectMode && (
                <Box sx={spSx.titleActionBar}>
                    <Box
                        component="button"
                        type="button"
                        sx={spSx.actionButton}
                        onClick={handleConfirm}
                    >
                        確認
                    </Box>
                </Box>
            )}

            {/* 基本情報と検索条件を 1 枚のカードにまとめる */}
            <Box sx={spSx.card}>
                <SimpleForm
                    key={formKey}
                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                    onSubmit={handleSearch}
                    toolbar={false}
                    defaultValues={{
                        palletNo: state.pallet?.palletNo || '',
                        itemCode: '',
                        itemName: '',
                        category,
                    }}
                >
                    <div style={formColumn}>
                        {/* 基本情報 */}
                        <div style={spSx.sectionTitle}>■基本情報</div>
                        <FormInput
                            type={'text'}
                            source="palletNo"
                            label="パレット番号"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            placeholder="未発番"
                            disabled
                        />
                        {!selectMode && (
                            <div style={addedCountStyle}>{`追加した品目（${details.length}件）`}</div>
                        )}

                        {/* 検索条件（SP301 から来たときだけ製品／部品を変更できる） */}
                        <div style={{ ...spSx.sectionTitle, marginTop: '4px' }}>■検索条件</div>
                        <FormInput
                            type={'text'}
                            source="itemCode"
                            label="品目コード"
                            structure="top-bottom"
                            sx={spFormInputSx}
                        />
                        <FormInput
                            type={'text'}
                            source="itemName"
                            label="品目名"
                            structure="top-bottom"
                            sx={spFormInputSx}
                        />
                        <FormInput
                            type={'select'}
                            source="category"
                            label="製品／部品"
                            structure="top-bottom"
                            sx={spFormInputSx}
                            choices={classificationOptions}
                            defaultValue={category}
                            disabled={categoryLocked || !selectMode}
                            onChange={(value) => {
                                if (categoryLocked) return;
                                setCategory(normalizeChoiceValue(value) || '1');
                                setPage(1);
                            }}
                        />
                        <div style={spSx.buttonBar}>
                            <button style={spSx.secondaryButton} type="button" onClick={handleClear}>
                                クリア
                            </button>
                            <button style={spSx.primaryButton} type="submit">
                                検索
                            </button>
                        </div>
                    </div>
                </SimpleForm>
            </Box>

            {/* 検索結果（品目コード・品目名・数量の 3 項目のみ） */}
            <Box sx={{ ...spSx.sectionTitle, justifyContent: 'space-between' }}>
                <span>{`■検索結果：${total}件`}</span>
                <span style={{ color: '#5f5f5f', fontSize: '12px' }}>
                    {`${startNo} - ${endNo} 件を表示`}
                </span>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {results.length === 0 ? (
                    <div style={spSx.empty}>該当する品目がありません。</div>
                ) : (
                    results.map((item) => {
                        const added = addedItemCodes.includes(item.itemCode);
                        return (
                            <div key={item.itemCode} style={spSx.itemCard}>
                                {/* 数量は FormInput を使うため、カードごとにフォームを持つ */}
                                <SimpleForm
                                    id={`sp302-item-${item.itemCode}`}
                                    sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                                    onSubmit={() => {}}
                                    toolbar={false}
                                    defaultValues={{
                                        quantity: getQuantity(item.itemCode),
                                    }}
                                >
                                    <div style={{ ...formColumn, gap: '6px' }}>
                                        <div style={spSx.field}>
                                            <span style={spSx.fieldLabel}>品目コード</span>
                                            <span style={spSx.fieldValue}>{item.itemCode}</span>
                                        </div>
                                        <div style={spSx.field}>
                                            <span style={spSx.fieldLabel}>品目名</span>
                                            <span style={spSx.fieldValue}>{item.itemName}</span>
                                        </div>
                                        {/* ラベルは上、数量入力と「追加」または「選択」は下に並べる */}
                                        <div style={spSx.field}>
                                            <span style={spSx.fieldLabel}>数量</span>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '8px',
                                                    flexWrap: 'wrap',
                                                }}
                                            >
                                            {/* 数量は SP305 の明細カードと同じ入力枠（－ 入力 ＋） */}
                                            <SpQuantityInput
                                                value={getQuantity(item.itemCode)}
                                                onChange={(value) =>
                                                    handleQuantityChange(item.itemCode, value)
                                                }
                                                min={1}
                                                disabled={added}
                                                style={{ flex: '1 1 140px' }}
                                            />
                                            {selectMode ? (
                                                <button
                                                    type="button"
                                                    style={spSx.smallButton}
                                                    onClick={() => handleSelect(item)}
                                                >
                                                    選択
                                                </button>
                                            ) : added ? (
                                                <span
                                                    style={{
                                                        ...spSx.link,
                                                        marginLeft: 'auto',
                                                        color: '#9e9e9e',
                                                        cursor: 'default',
                                                    }}
                                                >
                                                    追加済
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    style={spSx.smallButton}
                                                    onClick={() => handleAdd(item)}
                                                >
                                                    追加
                                                </button>
                                            )}
                                            </div>
                                        </div>
                                    </div>
                                </SimpleForm>
                            </div>
                        );
                    })
                )}
            </Box>

            {/* ページ送り（設計書 3.1 のページ番号の枠） */}
            <SpPagination page={page} totalPage={totalPage} onChange={setPage} />

            {/* ページ送りの下に置く戻るボタン（設計書 ①パレット番号管理 の画面下部） */}
            <Box sx={spSx.bottomActionBar}>
                <Box component="button" type="button" sx={spSx.backButton} onClick={handleBack}>
                    戻る
                </Box>
            </Box>
        </Box>
    );
};

export interface SearchedItem extends ItemMaster {
    prhnmx?: string;
}

interface ItemSearchPopupProps {
    open: boolean;
    onClose: () => void;
    /** 選択した品目を表示元画面へ渡す */
    onAdd: (items: SearchedItem[]) => void;
}

const POPUP_PAGE_SIZE = 5;

/**
 * 品目検索 popup（LOD-99-3）
 *
 * 製品／部品を検索し、複数選択した品目を表示元画面へ返す。
 * パレット発番の既存画面（SP302）とは別に、受入登録などから popup として開く。
 */
export const LOD_99_3_Popup: React.FC<ItemSearchPopupProps> = ({ open, onClose, onAdd }) => {
    const notify = useNotify();
    const { request } = useApiRequest();
    const [formKey, setFormKey] = useState(0);
    const [condition, setCondition] = useState({ itemCode: '', itemName: '', category: '' });
    const [rows, setRows] = useState<SearchedItem[]>([]);
    const [selectedItems, setSelectedItems] = useState<SearchedItem[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);
    const [page, setPage] = useState(1);

    useEffect(() => {
        if (!open) {
            return;
        }
        setFormKey((key) => key + 1);
        setCondition({ itemCode: '', itemName: '', category: '' });
        setSelectedItems([]);
        setPage(1);
        const load = async () => {
            try {
                const result = await request(
                    'post',
                    'api/common/options',
                    { cmdOptionName: 'bss_classification' },
                    {},
                    false,
                    false
                );
                setClassificationOptions(result?.data || []);
            } catch (error) {
                console.error(error);
            }
        };
        void load();
    }, [open, request]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const fetchItems = async () => {
            try {
                const result = await request(
                    'get',
                    'api/item/list',
                    {
                        itemCode: condition.itemCode,
                        itemName: condition.itemName,
                        prhnmx: condition.category,
                    },
                    { current: page, pageSize: POPUP_PAGE_SIZE },
                    true,
                    false
                );
                setRows(result?.rows || []);
            } catch (error) {
                console.error(error);
                setRows([]);
            }
        };
        void fetchItems();
    }, [open, condition, page, request]);

    /** 品目の選択状態を切り替える。ページを替えても選択は残す */
    const toggleItem = (item: SearchedItem) => {
        setSelectedItems((current) =>
            current.some((row) => row.itemCode === item.itemCode)
                ? current.filter((row) => row.itemCode !== item.itemCode)
                : [...current, item]
        );
    };

    /** 選択した品目を表示元へ渡す */
    const handleAddSelected = () => {
        if (selectedItems.length === 0) {
            notify('notify.receiving.select_items', { type: 'warning' });
            return;
        }
        onAdd(selectedItems);
    };

    if (!open) {
        return null;
    }

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1900, backgroundColor: '#fff', overflow: 'auto' }}>
            <Box sx={spSx.page}>
                <Box sx={spSx.titleBar}>
                    <label style={spSx.title}>品目検索</label>
                </Box>
                <Box sx={spSx.card}>
                    <SimpleForm
                        key={formKey}
                        sx={{ width: '100%', padding: '0', paddingBottom: '0 !important' }}
                        toolbar={false}
                        defaultValues={condition}
                        onSubmit={(values: { itemCode?: string; itemName?: string; category?: unknown }) => {
                            setCondition({
                                itemCode: String(values?.itemCode || '').trim(),
                                itemName: String(values?.itemName || '').trim(),
                                category: normalizeChoiceValue(values?.category),
                            });
                            setPage(1);
                        }}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                            <div style={spSx.sectionTitle}>■検索条件</div>
                            <FormInput type={'text'} source="itemCode" label="品目CD" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput type={'text'} source="itemName" label="品目名" structure="top-bottom" sx={spFormInputSx} />
                            <FormInput
                                type={'filter-select'}
                                source="category"
                                label="製品／部品"
                                structure="top-bottom"
                                sx={spFormInputSx}
                                choices={classificationOptions}
                            />
                            <div style={spSx.buttonBar}>
                                <button
                                    type="button"
                                    style={spSx.secondaryButton}
                                    onClick={() => {
                                        setFormKey((key) => key + 1);
                                        setCondition({ itemCode: '', itemName: '', category: '' });
                                        setPage(1);
                                    }}
                                >
                                    クリア
                                </button>
                                <button type="submit" style={spSx.primaryButton}>
                                    検索
                                </button>
                            </div>
                        </div>
                    </SimpleForm>
                </Box>
                <Box sx={{ ...spSx.sectionTitle, marginTop: '8px' }}>■検索結果一覧</Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {rows.length === 0 ? (
                        <div style={spSx.empty}>該当する品目がありません。</div>
                    ) : (
                        rows.map((item) => {
                            const checked = selectedItems.some((row) => row.itemCode === item.itemCode);
                            return (
                                <div key={item.itemCode} style={spSx.itemCard}>
                                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleItem(item)}
                                        />
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
                                            <div style={spSx.field}>
                                                <span style={spSx.fieldLabel}>品目CD</span>
                                                <span style={spSx.fieldValue}>{item.itemCode}</span>
                                            </div>
                                            <div style={spSx.field}>
                                                <span style={spSx.fieldLabel}>品目名</span>
                                                <span style={spSx.fieldValue}>{item.itemName}</span>
                                            </div>
                                        </div>
                                    </label>
                                </div>
                            );
                        })
                    )}
                </Box>
                <div style={{ ...spSx.buttonBar, marginTop: '12px' }}>
                    <button type="button" style={spSx.secondaryButton} onClick={onClose}>
                        閉じる
                    </button>
                    <button type="button" style={{ ...spSx.primaryButton, width: 'auto', padding: '0 12px' }} onClick={handleAddSelected}>
                        選択した品目を追加
                    </button>
                </div>
            </Box>
        </Box>
    );
};

export default LOD_99_3;
