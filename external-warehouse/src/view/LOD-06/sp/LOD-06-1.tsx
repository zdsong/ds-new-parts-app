import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import useApiRequest from '../../../adapters/apiUtil';
import { spSquareInputStyle, spSquareReadonlyStyle, spSx } from '../../../styles/spSx';
import { formatIssuedPalletNo } from '../../../utils/palletData';
import type { ApiPallet, OptionItem } from '../../../utils/palletData';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';
import LOD_99_5 from '../../LOD-99/sp/LOD-99-5';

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

/** テスト用に手入力できる読取欄 */
const scanInputStyle: React.CSSProperties = {
    ...spSquareInputStyle,
    width: '100%',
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
interface InboundForm {
    palletNo: string;
    /** 入庫する支番。同じパレットの他の支番は入庫しない */
    palletSubNo: string;
    itemCode: string;
    itemName: string;
    categoryLabel: string;
    quantity: number;
    operatorName: string;
    systemRemark: string;
    warehouseName: string;
    memo1: string;
    memo2: string;
    /** 初物フラグ */
    firstOfSeason: boolean;
    /** 予定倉庫（パレットの保管場所） */
    destinationWhCd: string;
}

const EMPTY_FORM: InboundForm = {
    palletNo: '',
    palletSubNo: '',
    itemCode: '',
    itemName: '',
    categoryLabel: '',
    quantity: 0,
    operatorName: '',
    systemRemark: '',
    warehouseName: '',
    memo1: '',
    memo2: '',
    firstOfSeason: false,
    destinationWhCd: '',
};

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '';
    return value.toLocaleString('ja-JP');
};

/**
 * ロケ入庫登録画面（SP401）
 *
 * パレット番号は、パレット状態が作成のものだけ読み取れる。
 * 入庫ロケは、ロケーションマスタに存在し、移動先倉庫のロケだけ読み取れる。
 * 確定でパレット状態を入庫にし、在庫情報詳細と在庫履歴を登録する。
 */
const LOD_06_1: React.FC = () => {
    const notify = useNotify();
    const { request } = useApiRequest();
    const [scanKind, setScanKind] = useState<ScanKind>('pallet');
    const classificationRef = useRef<OptionItem[]>([]);
    const warehouseRef = useRef<OptionItem[]>([]);
    const palletStatusRef = useRef<OptionItem[]>([]);

    const [cameraOpen, setCameraOpen] = useState(false);
    const [form, setForm] = useState<InboundForm>(EMPTY_FORM);
    const [locationCode, setLocationCode] = useState('');
    const [palletNoInput, setPalletNoInput] = useState('');
    const [processing, setProcessing] = useState(false);

    /** 入力欄で Enter を押したときは、読取ボタンと同じ処理にする */
    const submitOnEnter = (event: React.KeyboardEvent<HTMLInputElement>, action: () => void) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        action();
    };

    /** 区分名と倉庫名の一覧を、読取結果の表示に使う */
    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [classification, warehouses, palletStatus] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_pallet_status' }, {}, false, false),
                ]);
                classificationRef.current = classification?.data || [];
                warehouseRef.current = warehouses?.data || [];
                palletStatusRef.current = palletStatus?.data || [];
            } catch (error) {
                console.error(error);
            }
        };
        loadOptions();
    }, [request]);

    /**
     * 読み取った、またはテスト入力したパレット番号を画面へ出す。
     * 状態が作成のものだけ入庫できる。
     */
    const applyPalletScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) {
            notify('notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        setCameraOpen(false);
        try {
            const palletResult = await request(
                'get',
                `api/pallet/${encodeURIComponent(trimmed)}`,
                {},
                {},
                true,
                false
            );
            const pallet = (palletResult?.data || null) as ApiPallet | null;
            if (!palletResult || palletResult.code !== 200 || !pallet) {
                notify(palletResult?.message || palletResult?.msg || 'notify.pallet.fetch_failed', { type: 'error' });
                return;
            }
            const details = pallet.details || [];
            const matchedByBarcode = details.find((line) => line.barcode && line.barcode === trimmed);
            const detail = matchedByBarcode || details[0];
            // 画面に出る支番が作成のときだけ入庫できる。他の支番が済んでいても、この支番は入庫できる
            if (!detail || detail.palletStatus !== 'create') {
                const statusCode = detail?.palletStatus || '';
                const statusLabel =
                    palletStatusRef.current.find((option) => option.key === statusCode)?.value
                    || statusCode;
                notify('notify.pallet.status_not_create', {
                    type: 'warning',
                    messageArgs: { status: statusLabel },
                });
                return;
            }
            const categoryLabel =
                classificationRef.current.find((option) => option.key === pallet.classification)?.value
                || (pallet.classification === '1' ? '製品' : pallet.classification === '3' ? '部品' : pallet.classification || '');
            const warehouseName =
                pallet.whNm
                || warehouseRef.current.find((option) => option.key === pallet.whCd)?.value
                || '';
            const headerNo = pallet.palletNo || trimmed;
            // バーコードを読んだときは、その支番の全パレット番号（パレット番号-支番）を表示する
            const displayNo = matchedByBarcode
                ? formatIssuedPalletNo(headerNo, matchedByBarcode.palletSubNo || '')
                : headerNo;
            setPalletNoInput(displayNo);
            setForm({
                palletNo: headerNo,
                palletSubNo: detail.palletSubNo || '',
                itemCode: detail?.itemCode || '',
                itemName: detail?.itemName || '',
                categoryLabel,
                quantity: Number(detail?.storageQty ?? 0),
                operatorName: pallet.assigneeNm || pallet.assigneeBy || '',
                systemRemark: detail?.sysMemo || '',
                warehouseName,
                memo1: detail?.memo1 || '',
                memo2: detail?.memo2 || '',
                firstOfSeason: detail?.firstOfSeasonFlg === '1',
                destinationWhCd: pallet.whCd || '',
            });
            setLocationCode('');
        } catch (error) {
            console.error(error);
        }
    }, [notify, request]);

    /** 入庫ロケがマスタに存在し、予定倉庫のロケか確認してから表示する */
    const applyLocationScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) {
            notify('notify.pallet.enter_location', { type: 'warning' });
            return;
        }
        setCameraOpen(false);
        if (!form.palletNo || !form.destinationWhCd) {
            notify('notify.pallet.scan_pallet_first', { type: 'warning' });
            return;
        }
        try {
            const result = await request(
                'get',
                'api/pallet/inbound/location/scan',
                {},
                { whCd: form.destinationWhCd, locCd: trimmed },
                true,
                false
            );
            if (!result || result.code !== 200) {
                // サーバーメッセージは共通リクエストが既に表示する。無いときだけ画面側で補う
                if (!result?.message && !result?.msg) {
                    notify('notify.pallet.location_not_in_warehouse', { type: 'warning' });
                }
                return;
            }
            setLocationCode(result.data?.locCd || trimmed);
        } catch (error) {
            console.error(error);
        }
    }, [form.destinationWhCd, form.palletNo, notify, request]);

    /** パレット番号、または入庫ロケのカメラを開く */
    const handleStartScan = (kind: ScanKind) => {
        setScanKind(kind);
        setCameraOpen(true);
    };

    /** パレット状態を入庫にし、在庫情報詳細と在庫履歴を登録する */
    const handleConfirm = async () => {
        if (processing) return;
        if (!form.palletNo) {
            notify('notify.pallet.scan_pallet_first', { type: 'warning' });
            return;
        }
        if (!locationCode) {
            notify('notify.common.select_location', { type: 'warning' });
            return;
        }
        setProcessing(true);
        try {
            const result = await request(
                'post',
                'api/pallet/inbound',
                {
                    palletNo: form.palletNo,
                    palletSubNo: form.palletSubNo,
                    locCd: locationCode,
                },
                {},
                true,
                false
            );
            if (!result || result.code !== 200) {
                if (!result?.message && !result?.msg) {
                    notify('notify.pallet.status_not_create', { type: 'error', messageArgs: { status: '' } });
                }
                return;
            }
            setForm(EMPTY_FORM);
            setPalletNoInput('');
            setLocationCode('');
            notify('notify.pallet.inbound_registered', { type: 'success' });
        } finally {
            setProcessing(false);
        }
    };

    const canConfirm = Boolean(form.palletNo && locationCode) && !processing;

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>ロケ入庫登録</label>
            </Box>

            <div style={formColumn}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" style={actionButtonStyle} onClick={() => handleStartScan('pallet')}>
                        パレット番号読取
                    </button>
                    <span style={hintStyle}>※パレ番バーコード読むと下記情報が表示</span>
                </div>

                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>パレット番号</span>
                    <input
                        style={scanInputStyle}
                        value={palletNoInput}
                        placeholder="パレット番号を入力"
                        onChange={(event) => setPalletNoInput(event.target.value)}
                        onKeyDown={(event) => submitOnEnter(event, () => { void applyPalletScan(palletNoInput); })}
                    />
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
                <div>
                    <div style={spSx.fieldLabel}>初物フラグ</div>
                    <label style={{ display: 'inline-flex', marginLeft: '12px', marginTop: '4px' }}>
                            <input type="checkbox" checked={form.firstOfSeason} disabled />
                    </label>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>システム備考</span>
                    <div style={valueBoxStyle}>{form.systemRemark}</div>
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
                        入庫ロケ読取
                    </button>
                    <span style={hintStyle}>
                        入庫ロケ読取 ※ロケバーコードを読み取ると出てくる（ロケにバーコードが貼ってある前提）
                    </span>
                </div>
                <input
                    style={scanInputStyle}
                    value={locationCode}
                    placeholder="入庫ロケを入力"
                    onChange={(event) => setLocationCode(event.target.value)}
                    onKeyDown={(event) => submitOnEnter(event, () => { void applyLocationScan(locationCode); })}
                />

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
                title="入庫ロケ読取"
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyLocationScan(value); }}
            />
        </Box>
    );
};

export default LOD_06_1;
