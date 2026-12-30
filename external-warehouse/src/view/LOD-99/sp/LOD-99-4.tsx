import React, { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import type { DecodeHintType, MultiFormatReader } from '@zxing/library';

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

export interface BarcodeScanPopupProps {
    open: boolean;
    title?: string;
    onClose: () => void;
    /** 読み取ったバーコードを表示元画面へ渡す */
    onScan: (value: string) => void;
}

/**
 * パレット番号スキャン popup（LOD-99-4）
 *
 * パレット番号を読み取り、表示元画面へ返す。
 * ロケーション番号スキャンと品目スキャンも、同じカメラ操作を使う。
 */
const LOD_99_4: React.FC<BarcodeScanPopupProps> = ({ open, title = 'パレット番号読取', onClose, onScan }) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const frameRef = useRef<number | null>(null);
    const scanningRef = useRef(false);
    const lastScanAtRef = useRef(0);
    const zxingRef = useRef<ZxingModule | null>(null);
    const readerRef = useRef<MultiFormatReader | null>(null);
    const lastCameraCodeRef = useRef('');
    const onScanRef = useRef(onScan);
    const onCloseRef = useRef(onClose);
    const [cameraError, setCameraError] = useState('');

    onScanRef.current = onScan;
    onCloseRef.current = onClose;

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
        if (!value || lastCameraCodeRef.current === value) return;
        lastCameraCodeRef.current = value;
        onScanRef.current(value);
    };

    useEffect(() => {
        if (!open) return;
        let cancelled = false;
        setCameraError('');
        lastCameraCodeRef.current = '';

        const startCamera = async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setCameraError(getCameraErrorMessage());
                onCloseRef.current();
                return;
            }

            let zxing: ZxingModule;
            try {
                zxing = await loadZxing();
            } catch {
                if (!cancelled) {
                    setCameraError('バーコード読取機能の読み込みに失敗しました。通信環境を確認して、もう一度お試しください。');
                    onCloseRef.current();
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
                    onCloseRef.current();
                }
            }
        };

        startCamera();
        return () => {
            cancelled = true;
            stopCamera();
        };
        // 開閉だけでカメラを起動・停止する
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const handleVisibilityChange = () => {
            if (document.hidden) {
                stopCamera();
                onCloseRef.current();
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
    }, [open]);

    if (!open) {
        return null;
    }

    return (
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
                    {title}
                </Box>
                <button
                    type="button"
                    onClick={onClose}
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
    );
};

export default LOD_99_4;
