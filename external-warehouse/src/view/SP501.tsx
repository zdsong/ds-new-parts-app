import React, { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import type { DecodeHintType, MultiFormatReader } from '@zxing/library';

import { spSquareReadonlyStyle, spSx } from '../styles/spSx';

/** 読み取りライブラリ（ZXing）のモジュール型 */
type ZxingModule = typeof import('@zxing/library');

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

/** 画面上部の説明 */
const guideStyle: React.CSSProperties = {
    color: '#212121',
    fontSize: '12px',
    lineHeight: 1.5,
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

/** 本日の出庫 1 件。表示順はロケーションの昇順 */
interface OutboundItem {
    location: string;
    palletNo: string;
    itemCode: string;
    itemName: string;
    categoryLabel: string;
    quantity: number;
    operatorName: string;
    firstArticle: boolean;
    systemRemark: string;
    warehouseName: string;
    memo1: string;
    memo2: string;
}

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '';
    return value.toLocaleString('ja-JP');
};

/** ロケーション昇順。空のロケーションは末尾 */
const byLocation = (left: OutboundItem, right: OutboundItem): number =>
    left.location.localeCompare(right.location, 'ja');

/**
 * ロケ出庫登録画面（SP501）
 *
 * 本日の出庫が残っているあいだ、ロケーション昇順で 1 件ずつ表示する。
 * パレット番号を読み、表示中の番号と一致したときだけ確定できる。
 * 違う番号を読んだ場合はエラーにし、確定しない。
 */
const SP501: React.FC = () => {
    const notify = useNotify();
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const frameRef = useRef<number | null>(null);
    const scanningRef = useRef(false);
    const lastScanAtRef = useRef(0);
    const zxingRef = useRef<ZxingModule | null>(null);
    const readerRef = useRef<MultiFormatReader | null>(null);
    const lastCameraCodeRef = useRef('');
    const onCodeRef = useRef<(value: string) => void>(() => undefined);

    const [cameraOpen, setCameraOpen] = useState(false);
    const [cameraError, setCameraError] = useState('');
    // 本日の出庫。0 件になるまで、先頭（ロケーション昇順）を表示する
    const [items, setItems] = useState<OutboundItem[]>([]);
    const [scannedPalletNo, setScannedPalletNo] = useState('');
    const [matchError, setMatchError] = useState('');

    const current = items[0];
    const matched = Boolean(current && scannedPalletNo && scannedPalletNo === current.palletNo);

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

    /** 読み取ったパレット番号を、表示中の番号と照合する */
    const applyPalletScan = (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) return;
        stopCamera();
        setCameraOpen(false);
        if (!current) {
            setScannedPalletNo('');
            setMatchError('本日の出庫データはありません。');
            return;
        }
        setScannedPalletNo(trimmed);
        if (trimmed !== current.palletNo) {
            setMatchError('パレット番号が一致しません。');
            return;
        }
        setMatchError('');
    };

    onCodeRef.current = (value: string) => {
        if (lastCameraCodeRef.current === value) return;
        lastCameraCodeRef.current = value;
        applyPalletScan(value);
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
                setCameraError(getCameraErrorMessage());
                setCameraOpen(false);
                return;
            }

            let zxing: ZxingModule;
            try {
                zxing = await loadZxing();
            } catch {
                if (!cancelled) {
                    setCameraError('バーコード読取機能の読み込みに失敗しました。通信環境を確認して、もう一度お試しください。');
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
                    setCameraError(getCameraErrorMessage(error));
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

    const handleStartScan = () => {
        setCameraError('');
        lastCameraCodeRef.current = '';
        setCameraOpen(true);
    };

    /** 照合できた出庫を確定し、残りをロケーション昇順で表示する */
    const handleConfirm = () => {
        if (!current || !matched) {
            setMatchError(current ? 'パレット番号が一致しません。' : '本日の出庫データはありません。');
            return;
        }
        setItems((prev) => prev.slice(1).sort(byLocation));
        setScannedPalletNo('');
        setMatchError('');
        notify('確定しました。', { type: 'success' });
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>ロケ出庫登録</label>
            </Box>
            <div style={guideStyle}>※本日出庫のデータが0件になるまで表示される。表示順はロケ昇順。</div>

            <div style={formColumn}>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>ロケーション</span>
                    <div style={valueBoxStyle}>{current?.location || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>パレット番号</span>
                    <div style={valueBoxStyle}>{current?.palletNo || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目CD</span>
                    <div style={valueBoxStyle}>{current?.itemCode || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目名</span>
                    <div style={valueBoxStyle}>{current?.itemName || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目区分</span>
                    <div style={{ ...valueBoxStyle, width: '46%' }}>{current?.categoryLabel || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>数量</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ ...valueBoxStyle, width: '58%', textAlign: 'right' }}>
                            {formatQuantity(current?.quantity || 0)}
                        </div>
                        <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                    </div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    <div style={{ ...valueBoxStyle, width: '46%' }}>{current?.operatorName || ''}</div>
                </div>
                <div>
                    <div style={spSx.fieldLabel}>初物フラグ</div>
                    <label style={{ display: 'inline-flex', marginLeft: '12px', marginTop: '4px' }}>
                        <input type="checkbox" checked={Boolean(current?.firstArticle)} disabled />
                    </label>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>システム備考</span>
                    <div style={valueBoxStyle}>{current?.systemRemark || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動先倉庫</span>
                    <div style={valueBoxStyle}>{current?.warehouseName || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考1</span>
                    <div style={{ ...valueBoxStyle, minHeight: '72px' }}>{current?.memo1 || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考2</span>
                    <div style={{ ...valueBoxStyle, minHeight: '72px' }}>{current?.memo2 || ''}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" style={actionButtonStyle} onClick={handleStartScan}>
                        パレット番号読取
                    </button>
                    <span style={hintStyle}>※出庫のためのスキャン</span>
                </div>
                <div style={spSx.field}>
                    <div style={spSx.fieldLabel}>
                        パレット番号
                        <span style={hintStyle}> ※照合（違うパレット番号読んだらエラー）</span>
                    </div>
                    <div style={valueBoxStyle}>{scannedPalletNo}</div>
                    {matchError ? <span style={hintStyle}>{matchError}</span> : null}
                </div>

                <div>
                    <button
                        type="button"
                        style={matched ? actionButtonStyle : { ...actionButtonStyle, ...spSx.buttonDisabled }}
                        onClick={handleConfirm}
                        disabled={!matched}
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
                            パレット番号読取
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
                        {cameraError ? (
                            <Box component="span" sx={{ color: '#ff8a80' }}>
                                {cameraError}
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

export default SP501;
