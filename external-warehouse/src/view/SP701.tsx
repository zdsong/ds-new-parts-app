import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import useApiRequest from '../adapters/apiUtil';
import { spSquareInputStyle, spSquareReadonlyStyle, spSx } from '../styles/spSx';
import type { OptionItem } from '../utils/palletData';
import LOD_99_4 from './LOD-99/sp/LOD-99-4';
import LOD_99_5 from './LOD-99/sp/LOD-99-5';

/** どちらのバーコードを読んでいるか */
type ScanKind = 'pallet' | 'location';

/** 画面の縦積み */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

/** 読取ボタン横の赤字注記 */
const hintStyle: React.CSSProperties = {
    color: '#e00000',
    fontSize: '12px',
    fontWeight: 700,
    lineHeight: 1.4,
};

/** 読み取り結果の表示欄 */
const valueBoxStyle: React.CSSProperties = {
    ...spSquareReadonlyStyle,
    width: '100%',
    height: 'auto',
    minHeight: '25.56px',
    lineHeight: 1.5,
    whiteSpace: 'pre-wrap',
};

/** テスト用に手入力できる欄 */
const scanInputStyle: React.CSSProperties = {
    ...spSquareInputStyle,
    width: '100%',
};

/** 読取・確定ボタン（画面左に置く） */
const actionButtonStyle: React.CSSProperties = {
    flex: 'none',
    height: '40px',
    padding: '0 18px',
    border: 'none',
    borderRadius: '4px',
    backgroundColor: 'var(--mui-page-header-color)',
    color: 'white',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
};

/** パレット読取で画面に出す内容 */
interface InternalMoveForm {
    sourceLocation: string;
    palletNo: string;
    itemCode: string;
    itemName: string;
    categoryLabel: string;
    quantity: number;
    operatorName: string;
    warehouseName: string;
    memo1: string;
    memo2: string;
}

const EMPTY_FORM: InternalMoveForm = {
    sourceLocation: '',
    palletNo: '',
    itemCode: '',
    itemName: '',
    categoryLabel: '',
    quantity: 0,
    operatorName: '',
    warehouseName: '',
    memo1: '',
    memo2: '',
};

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '';
    return value.toLocaleString('ja-JP');
};

/**
 * 倉庫内移動画面（SP701）
 *
 * パレットは在庫情報詳細にあるものだけ表示する。
 * 読み取ったロケ番は、ロケーションマスタに存在し、パレットの倉庫に属し、在庫ロケと違うときだけ表示する。
 * 読取ボタンはカメラ、テキストの Enter はテスト用。
 * 確定で在庫とパレットのロケを移動先へ変え、在庫履歴（庫内移動）を登録する。
 */
const SP701: React.FC = () => {
    const notify = useNotify();
    const { request } = useApiRequest();
    const [scanKind, setScanKind] = useState<ScanKind>('pallet');
    const classificationRef = useRef<OptionItem[]>([]);
    const warehouseRef = useRef<OptionItem[]>([]);

    const [cameraOpen, setCameraOpen] = useState(false);
    const [form, setForm] = useState<InternalMoveForm>(EMPTY_FORM);
    const [palletNoInput, setPalletNoInput] = useState('');
    const [locationInput, setLocationInput] = useState('');
    const [locationCode, setLocationCode] = useState('');
    const [processing, setProcessing] = useState(false);

    /** 入力欄で Enter を押したときは、読取と同じ照合にする */
    const submitOnEnter = (event: React.KeyboardEvent<HTMLInputElement>, action: () => void) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        action();
    };

    /** 区分名と倉庫名の一覧を、読取結果の表示に使う */
    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [classification, warehouses] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                ]);
                classificationRef.current = classification?.data || [];
                warehouseRef.current = warehouses?.data || [];
            } catch (error) {
                console.error(error);
            }
        };
        loadOptions();
    }, [request]);

    /** 在庫情報詳細のパレットを画面へ出す */
    const applyPalletScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        setCameraOpen(false);
        if (!trimmed) {
            notify('notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        setPalletNoInput(trimmed);
        try {
            const result = await request('get', 'api/inventory/pallet/scan', { palletNo: trimmed }, {}, true, false);
            const stock = (result?.data || null) as {
                palletNo?: string;
                locCd?: string;
                itemCode?: string;
                itemName?: string;
                classification?: string;
                qty?: number;
                createBy?: string;
                whCd?: string;
                remarks?: string;
            } | null;
            if (!result || result.code !== 200 || !stock) {
                setForm(EMPTY_FORM);
                setLocationCode('');
                // サーバーメッセージは共通リクエストが既に表示する
                if (!result?.message && !result?.msg) {
                    notify('notify.pallet.stock_not_found', { type: 'error' });
                }
                return;
            }
            const categoryLabel =
                classificationRef.current.find((option) => option.key === stock.classification)?.value
                || (stock.classification === '1' ? '製品' : stock.classification === '3' ? '部品' : stock.classification || '');
            const warehouseName =
                warehouseRef.current.find((option) => option.key === stock.whCd)?.value
                || stock.whCd
                || '';
            const fullNo = stock.palletNo || trimmed;
            // バーコードを読んだときも、入力欄と表示欄はパレット全番号にする
            setPalletNoInput(fullNo);
            setForm({
                sourceLocation: stock.locCd || '',
                palletNo: fullNo,
                itemCode: stock.itemCode || '',
                itemName: stock.itemName || '',
                categoryLabel,
                quantity: Number(stock.qty ?? 0),
                operatorName: stock.createBy || '',
                warehouseName,
                memo1: stock.remarks || '',
                memo2: '',
            });
            setLocationCode('');
            setLocationInput('');
        } catch (error) {
            console.error(error);
            setForm(EMPTY_FORM);
            setLocationCode('');
        }
    }, [notify, request]);

    /** 読み取ったロケ番がマスタに存在し、現在の倉庫の別ロケか確認する */
    const applyLocationScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        setCameraOpen(false);
        if (!trimmed) {
            notify('notify.pallet.enter_location', { type: 'warning' });
            return;
        }
        if (!form.palletNo) {
            notify('notify.pallet.scan_pallet_first', { type: 'warning' });
            return;
        }
        setLocationInput(trimmed);
        try {
            const result = await request(
                'get',
                'api/inventory/pallet/location/scan',
                { palletNo: form.palletNo, locCd: trimmed },
                {},
                true,
                false
            );
            if (!result || result.code !== 200 || !result.data) {
                setLocationCode('');
                if (!result?.message && !result?.msg) {
                    // サーバーメッセージが無いときだけ、画面側で同じ内容を出す
                    if (trimmed === form.sourceLocation) {
                        notify('notify.pallet.location_same_as_pallet', { type: 'warning' });
                    } else {
                        notify('notify.pallet.location_not_pallet', {
                            type: 'warning',
                            messageArgs: { warehouse: form.warehouseName },
                        });
                    }
                }
                return;
            }
            const stock = result.data as { locCd?: string };
            setLocationCode(stock.locCd || trimmed);
        } catch (error) {
            console.error(error);
            setLocationCode('');
        }
    }, [form.palletNo, form.sourceLocation, form.warehouseName, notify, request]);

    /** パレット番号、または先ロケのカメラを開く */
    const handleStartScan = (kind: ScanKind) => {
        setScanKind(kind);
        setCameraOpen(true);
    };

    /**
     * パレットと先ロケが揃っていることを確認し、倉庫内移動を登録する。
     */
    const handleConfirm = async () => {
        if (processing) return;
        if (!form.palletNo) {
            notify('notify.pallet.scan_pallet_first', { type: 'warning' });
            return;
        }
        if (!locationCode) {
            notify('notify.pallet.enter_location', { type: 'warning' });
            return;
        }
        setProcessing(true);
        try {
            const result = await request(
                'post',
                'api/inventory/pallet/move',
                {
                    palletNo: form.palletNo,
                    locCd: locationCode,
                },
                {},
                true,
                false
            );
            if (!result || result.code !== 200) {
                return;
            }
            setForm(EMPTY_FORM);
            setPalletNoInput('');
            setLocationInput('');
            setLocationCode('');
            notify('notify.pallet.internal_moved', { type: 'success' });
        } finally {
            setProcessing(false);
        }
    };

    const canConfirm = Boolean(form.palletNo && locationCode) && !processing;

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>倉庫内移動</label>
            </Box>

            <div style={formColumn}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" style={actionButtonStyle} onClick={() => handleStartScan('pallet')}>
                        パレット番号読取
                    </button>
                    <span style={hintStyle}>※パレ番を読むと下記が表示</span>
                </div>
                <input
                    style={scanInputStyle}
                    value={palletNoInput}
                    placeholder="パレット番号を入力"
                    onChange={(event) => setPalletNoInput(event.target.value)}
                    onKeyDown={(event) => submitOnEnter(event, () => { void applyPalletScan(palletNoInput); })}
                />

                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>元ロケーション</span>
                    <div style={valueBoxStyle}>{form.sourceLocation}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>パレット番号</span>
                    <div style={valueBoxStyle}>{form.palletNo}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目CD</span>
                    <div style={valueBoxStyle}>{form.itemCode}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目名</span>
                    <div style={valueBoxStyle}>{form.itemName}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目区分</span>
                    <div style={{ ...valueBoxStyle, width: '46%' }}>{form.categoryLabel}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>数量</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ ...valueBoxStyle, width: '58%', textAlign: 'right' }}>
                            {formatQuantity(form.quantity)}
                        </div>
                        <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                    </div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    <div style={{ ...valueBoxStyle, width: '46%' }}>{form.operatorName}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動先倉庫</span>
                    <div style={valueBoxStyle}>{form.warehouseName}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考1</span>
                    <div style={{ ...valueBoxStyle, minHeight: '72px' }}>{form.memo1}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考2</span>
                    <div style={{ ...valueBoxStyle, minHeight: '72px' }}>{form.memo2}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" style={actionButtonStyle} onClick={() => handleStartScan('location')}>
                        先ロケ読取
                    </button>
                </div>
                <input
                    style={scanInputStyle}
                    value={locationInput}
                    placeholder="先ロケを入力"
                    onChange={(event) => setLocationInput(event.target.value)}
                    onKeyDown={(event) => submitOnEnter(event, () => { void applyLocationScan(locationInput); })}
                />
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>先ロケーション</span>
                    <span style={hintStyle}>※先ロケに設置してあるバーコードを読み取り</span>
                    <div style={valueBoxStyle}>{locationCode}</div>
                </div>

                <div>
                    <button
                        type="button"
                        style={canConfirm ? actionButtonStyle : { ...actionButtonStyle, ...spSx.buttonDisabled }}
                        onClick={handleConfirm}
                        disabled={!canConfirm}
                    >
                        確定
                    </button>
                </div>
            </div>

            <LOD_99_4
                open={cameraOpen && scanKind === 'pallet'}
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyPalletScan(value); }}
            />
            <LOD_99_5
                open={cameraOpen && scanKind === 'location'}
                title="先ロケ読取"
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyLocationScan(value); }}
            />
        </Box>
    );
};

export default SP701;
