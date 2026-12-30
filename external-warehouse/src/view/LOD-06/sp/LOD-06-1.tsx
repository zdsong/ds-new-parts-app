import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import type { DecodeHintType, MultiFormatReader } from '@zxing/library';

import useApiRequest from '../../../adapters/apiUtil';
import { spSquareInputStyle, spSquareReadonlyStyle, spSx } from '../../../styles/spSx';
import { formatIssuedPalletNo } from '../../../utils/palletData';
import type { ApiPallet, OptionItem } from '../../../utils/palletData';

/** 読み取りライブラリ（ZXing）のモジュール型 */
type ZxingModule = typeof import('@zxing/library');

/** どちらのバーコードを読んでいるか */
type ScanKind = 'pallet' | 'location';

/**
 * ZXing はサイズが大きいため、画面を開いた時点では読み込まず
 * 読取ボタンを押したときに遅延読み込みする。
 */
let zxingPromise: Promise<ZxingModule> | null = null;
const loadZxing = (): Promise<ZxingModule> => {
    if (!zxingPromise) {
        zxingPromise = import('@zxing/library').catch((error) => {
            zxingPromise = null;
            throw error;
        });
    }
    return zxingPromise;
};

/** 読み取りを試す間隔（ミリ秒） */
const SCAN_INTERVAL_MS = 150;
/** 解析に使う画像の最大幅（ピクセル） */
const MAX_DECODE_WIDTH = 1024;
/** ガイド枠（画面に対する割合） */
const CROP_WIDTH_RATIO = 0.86;
const CROP_HEIGHT_RATIO = 0.26;

/** カメラを利用できない理由を、利用者に分かる言葉で返す */
const getCameraErrorMessage = (error?: unknown): string => {
    const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
    const isInAppBrowser = /MicroMessenger|Line\/|FBAN|FBAV|Instagram/i.test(ua);

    if (typeof window !== 'undefined' && !window.isSecureContext) {
        return 'HTTPS でないためカメラを利用できません。https:// または localhost で開いてください。';
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return isInAppBrowser
            ? 'このアプリ内ブラウザではカメラを利用できません。Safari または Chrome で開いてください。'
            : 'このブラウザではカメラを利用できません。Safari または Chrome で開いてください。';
    }

    const name = (error as { name?: string } | undefined)?.name ?? '';
    switch (name) {
        case 'NotAllowedError':
        case 'SecurityError':
            return 'カメラの使用が許可されていません。ブラウザの設定でカメラを許可してください。';
        case 'NotFoundError':
        case 'OverconstrainedError':
            return '利用できるカメラが見つかりませんでした。';
        case 'NotReadableError':
            return 'カメラが他のアプリで使用中です。他のアプリを閉じてから再度お試しください。';
        default:
            return 'カメラを起動できませんでした。カメラの使用を許可してください。';
    }
};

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
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const frameRef = useRef<number | null>(null);
    const scanningRef = useRef(false);
    const lastScanAtRef = useRef(0);
    const zxingRef = useRef<ZxingModule | null>(null);
    const readerRef = useRef<MultiFormatReader | null>(null);
    const lastCameraCodeRef = useRef('');
    const scanKindRef = useRef<ScanKind>('pallet');
    const onCodeRef = useRef<(value: string) => void>(() => undefined);
    const classificationRef = useRef<OptionItem[]>([]);
    const warehouseRef = useRef<OptionItem[]>([]);
    const palletStatusRef = useRef<OptionItem[]>([]);

    const [cameraOpen, setCameraOpen] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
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

    const stopCamera = () => {
        scanningRef.current = false;
        if (frameRef.current !== null) {
            cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.srcObject = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
    };

    const handleCloseCamera = () => {
        stopCamera();
        setCameraOpen(false);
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
        stopCamera();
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
        stopCamera();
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

    onCodeRef.current = (value: string) => {
        if (lastCameraCodeRef.current === value) return;
        lastCameraCodeRef.current = value;
        if (scanKindRef.current === 'location') {
            applyLocationScan(value);
            return;
        }
        void applyPalletScan(value);
    };

    const decodeCanvas = (
        zxing: ZxingModule,
        reader: MultiFormatReader,
        canvas: HTMLCanvasElement,
        context: CanvasRenderingContext2D
    ): string => {
        const { width, height } = canvas;
        if (!width || !height) return '';

        let imageData: ImageData;
        try {
            imageData = context.getImageData(0, 0, width, height);
        } catch {
            return '';
        }

        const luminances = new Uint8ClampedArray(width * height);
        const { data } = imageData;
        for (let src = 0, dst = 0; dst < luminances.length; src += 4, dst += 1) {
            luminances[dst] = (data[src] * 0.299 + data[src + 1] * 0.587 + data[src + 2] * 0.114) | 0;
        }

        try {
            const source = new zxing.RGBLuminanceSource(luminances, width, height);
            const bitmap = new zxing.BinaryBitmap(new zxing.HybridBinarizer(source));
            return reader.decodeWithState(bitmap)?.getText() ?? '';
        } catch {
            return '';
        }
    };

    const scanOnce = (): string => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const zxing = zxingRef.current;
        const reader = readerRef.current;
        if (!video || !canvas || !zxing || !reader || video.readyState < 2) return '';

        const videoWidth = video.videoWidth;
        const videoHeight = video.videoHeight;
        if (!videoWidth || !videoHeight) return '';

        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return '';

        const fullScale = Math.min(1, MAX_DECODE_WIDTH / videoWidth);
        canvas.width = Math.max(1, Math.round(videoWidth * fullScale));
        canvas.height = Math.max(1, Math.round(videoHeight * fullScale));
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const fullResult = decodeCanvas(zxing, reader, canvas, context);
        if (fullResult) return fullResult;

        const cropWidth = Math.round(videoWidth * CROP_WIDTH_RATIO);
        const cropHeight = Math.round(videoHeight * CROP_HEIGHT_RATIO);
        const cropScale = Math.min(1, MAX_DECODE_WIDTH / cropWidth);
        canvas.width = Math.max(1, Math.round(cropWidth * cropScale));
        canvas.height = Math.max(1, Math.round(cropHeight * cropScale));
        context.drawImage(
            video,
            Math.round((videoWidth - cropWidth) / 2),
            Math.round((videoHeight - cropHeight) / 2),
            cropWidth,
            cropHeight,
            0,
            0,
            canvas.width,
            canvas.height
        );
        return decodeCanvas(zxing, reader, canvas, context);
    };

    const scanFrame = () => {
        if (!scanningRef.current) return;
        frameRef.current = requestAnimationFrame(scanFrame);

        const now = Date.now();
        if (now - lastScanAtRef.current < SCAN_INTERVAL_MS) return;
        lastScanAtRef.current = now;

        const value = scanOnce();
        if (value) onCodeRef.current(value);
    };

    useEffect(() => {
        if (!cameraOpen) return;
        let cancelled = false;

        const startCamera = async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setErrorMessage(getCameraErrorMessage());
                setCameraOpen(false);
                return;
            }

            let zxing: ZxingModule;
            try {
                zxing = await loadZxing();
            } catch {
                if (!cancelled) {
                    setErrorMessage('バーコード読取機能の読み込みに失敗しました。通信環境を確認して、もう一度お試しください。');
                    setCameraOpen(false);
                }
                return;
            }
            if (cancelled) return;

            const reader = new zxing.MultiFormatReader();
            const hints = new Map<DecodeHintType, unknown>();
            hints.set(zxing.DecodeHintType.POSSIBLE_FORMATS, [
                zxing.BarcodeFormat.CODE_128,
                zxing.BarcodeFormat.EAN_13,
                zxing.BarcodeFormat.CODE_39,
                zxing.BarcodeFormat.ITF,
                zxing.BarcodeFormat.EAN_8,
            ]);
            hints.set(zxing.DecodeHintType.TRY_HARDER, true);
            reader.setHints(hints);
            zxingRef.current = zxing;
            readerRef.current = reader;

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: 'environment' } },
                    audio: false,
                });
                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    try {
                        await videoRef.current.play();
                    } catch {
                        // iOS では自動再生が拒否されることがある
                    }
                }

                lastScanAtRef.current = 0;
                lastCameraCodeRef.current = '';
                scanningRef.current = true;
                scanFrame();
            } catch (error) {
                if (!cancelled) {
                    setErrorMessage(getCameraErrorMessage(error));
                    setCameraOpen(false);
                }
            }
        };

        startCamera();
        return () => {
            cancelled = true;
            stopCamera();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cameraOpen]);

    useEffect(() => {
        return () => stopCamera();
    }, []);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) {
                stopCamera();
                setCameraOpen(false);
            }
        };
        const handlePageHide = () => {
            stopCamera();
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('pagehide', handlePageHide);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('pagehide', handlePageHide);
        };
    }, []);

    /** パレット番号、または入庫ロケのカメラを開く */
    const handleStartScan = (kind: ScanKind) => {
        scanKindRef.current = kind;
        setErrorMessage('');
        lastCameraCodeRef.current = '';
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

            {cameraOpen ? (
                <Box
                    sx={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 'var(--app-vh)',
                        zIndex: 2000,
                        display: 'flex',
                        flexDirection: 'column',
                        backgroundColor: 'black',
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            height: '48px',
                            padding: '0 14px',
                            color: 'white',
                            backgroundColor: '#333333',
                        }}
                    >
                        <Box component="span" sx={{ fontSize: '15px', fontWeight: 600 }}>
                            {scanKindRef.current === 'location' ? '入庫ロケ読取' : 'パレット番号読取'}
                        </Box>
                        <button
                            type="button"
                            onClick={handleCloseCamera}
                            style={{
                                border: 'none',
                                backgroundColor: 'transparent',
                                color: 'white',
                                fontSize: '14px',
                                cursor: 'pointer',
                            }}
                        >
                            閉じる
                        </button>
                    </Box>
                    <Box sx={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <video
                            ref={videoRef}
                            playsInline
                            muted
                            autoPlay
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <Box
                            sx={{
                                position: 'absolute',
                                width: `${CROP_WIDTH_RATIO * 100}%`,
                                height: `${CROP_HEIGHT_RATIO * 100}%`,
                                maxWidth: '420px',
                                maxHeight: '150px',
                                border: '3px solid white',
                                borderRadius: '8px',
                                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)',
                                pointerEvents: 'none',
                            }}
                        />
                        <canvas ref={canvasRef} style={{ display: 'none' }} />
                    </Box>
                    <Box sx={{ padding: '14px', color: 'white', textAlign: 'center', fontSize: '13px' }}>
                        {errorMessage ? (
                            <Box component="span" sx={{ color: '#ff8a80' }}>
                                {errorMessage}
                            </Box>
                        ) : (
                            '枠内にバーコードを横に合わせてください'
                        )}
                    </Box>
                </Box>
            ) : null}
        </Box>
    );
};

export default LOD_06_1;
