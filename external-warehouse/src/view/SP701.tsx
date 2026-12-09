import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import type { DecodeHintType, MultiFormatReader } from '@zxing/library';

import useApiRequest from '../adapters/apiUtil';
import { spSquareInputStyle, spSquareReadonlyStyle, spSx } from '../styles/spSx';
import type { OptionItem } from '../utils/palletData';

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

    const [cameraOpen, setCameraOpen] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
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
        stopCamera();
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
        stopCamera();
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

    /** パレット番号、または先ロケのカメラを開く */
    const handleStartScan = (kind: ScanKind) => {
        scanKindRef.current = kind;
        setErrorMessage('');
        lastCameraCodeRef.current = '';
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
                            {scanKindRef.current === 'location' ? '先ロケ読取' : 'パレット番号読取'}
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

export default SP701;
