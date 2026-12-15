import React, { useEffect, useRef, useState } from 'react';
import useApiRequest from '../adapters/apiUtil';
import { spSx } from '../styles/spSx';

interface FrameBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

interface DeliveryNoteScanProps {
    onClose: () => void;
    onAdd: (text: string) => void;
}

/**
 * 納品書の1行を枠で切り、サーバーへ送って読む。
 * 辞書はサーバー側にあり、この画面では画像だけを送る。
 */
const DeliveryNoteScan: React.FC<DeliveryNoteScanProps> = ({ onClose, onAdd }) => {
    const { request } = useApiRequest();
    const videoRef = useRef<HTMLVideoElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    const viewRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const dragRef = useRef<{ mode: string; x: number; y: number; origin: FrameBox } | null>(null);
    const [ready, setReady] = useState(false);
    const [reading, setReading] = useState(false);
    const [cameraError, setCameraError] = useState('');
    const [result, setResult] = useState('');
    const [stillUrl, setStillUrl] = useState('');
    const [frame, setFrame] = useState<FrameBox>({ left: 4, top: 36, width: 92, height: 16 });

    useEffect(() => {
        let stopped = false;
        const start = async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setCameraError('カメラを開けません。写真を選んでください。');
                return;
            }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: 'environment' } },
                    audio: false,
                });
                if (stopped) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                streamRef.current = stream;
                const video = videoRef.current;
                if (video) {
                    video.srcObject = stream;
                    await video.play();
                    setReady(true);
                }
            } catch (error) {
                console.error(error);
                setCameraError('カメラを開けません。写真を選んでください。');
            }
        };
        start();
        return () => {
            stopped = true;
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        };
    }, []);

    useEffect(() => () => {
        if (stillUrl) URL.revokeObjectURL(stillUrl);
    }, [stillUrl]);

    /** 枠の位置を、表示されている画像の上の切り出し範囲に換算する */
    const cropFrame = (source: CanvasImageSource, sourceWidth: number, sourceHeight: number) => {
        const view = viewRef.current;
        const frameBox = frameRef.current;
        if (!view || !frameBox || sourceWidth < 1 || sourceHeight < 1) return null;
        const viewRect = view.getBoundingClientRect();
        const frameRect = frameBox.getBoundingClientRect();
        const scaleX = sourceWidth / viewRect.width;
        const scaleY = sourceHeight / viewRect.height;
        const sx = Math.max(0, (frameRect.left - viewRect.left) * scaleX);
        const sy = Math.max(0, (frameRect.top - viewRect.top) * scaleY);
        const sw = Math.min(sourceWidth - sx, frameRect.width * scaleX);
        const sh = Math.min(sourceHeight - sy, frameRect.height * scaleY);
        if (sw < 8 || sh < 8) return null;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(sw);
        canvas.height = Math.round(sh);
        const context = canvas.getContext('2d');
        if (!context) return null;
        context.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        return canvas;
    };

    /** 細長い1行は拡大し、広すぎる写真は縮める */
    const shrink = (source: HTMLCanvasElement) => {
        let current = source;
        if (current.height > 0 && current.height < 140) {
            const scale = 140 / current.height;
            const taller = document.createElement('canvas');
            taller.width = Math.round(current.width * scale);
            taller.height = 140;
            taller.getContext('2d')?.drawImage(current, 0, 0, taller.width, taller.height);
            current = taller;
        }
        const maxWidth = 1600;
        if (current.width <= maxWidth) return current;
        const scale = maxWidth / current.width;
        const canvas = document.createElement('canvas');
        canvas.width = maxWidth;
        canvas.height = Math.max(1, Math.round(current.height * scale));
        canvas.getContext('2d')?.drawImage(current, 0, 0, canvas.width, canvas.height);
        return canvas;
    };

    const beginDrag = (mode: 'move' | 'nw' | 'ne' | 'sw' | 'se', event: React.PointerEvent) => {
        event.preventDefault();
        event.stopPropagation();
        dragRef.current = { mode, x: event.clientX, y: event.clientY, origin: frame };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const moveDrag = (event: React.PointerEvent) => {
        const drag = dragRef.current;
        const view = viewRef.current;
        if (!drag || !view) return;
        const rect = view.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return;
        const dx = ((event.clientX - drag.x) / rect.width) * 100;
        const dy = ((event.clientY - drag.y) / rect.height) * 100;
        const origin = drag.origin;
        if (drag.mode === 'move') {
            const left = Math.min(100 - origin.width, Math.max(0, origin.left + dx));
            const top = Math.min(100 - origin.height, Math.max(0, origin.top + dy));
            setFrame({ ...origin, left, top });
            return;
        }
        let left = origin.left;
        let top = origin.top;
        let width = origin.width;
        let height = origin.height;
        if (drag.mode.includes('e')) width = origin.width + dx;
        if (drag.mode.includes('s')) height = origin.height + dy;
        if (drag.mode.includes('w')) {
            width = origin.width - dx;
            left = origin.left + dx;
        }
        if (drag.mode.includes('n')) {
            height = origin.height - dy;
            top = origin.top + dy;
        }
        width = Math.max(20, width);
        height = Math.max(8, height);
        if (left < 0) {
            width += left;
            left = 0;
        }
        if (top < 0) {
            height += top;
            top = 0;
        }
        if (left + width > 100) width = 100 - left;
        if (top + height > 100) height = 100 - top;
        setFrame({ left, top, width, height });
    };

    const endDrag = () => {
        dragRef.current = null;
    };

    /** 枠の中だけをサーバーへ送る */
    const readCanvas = async (canvas: HTMLCanvasElement) => {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
        if (!blob) {
            setCameraError('画像を送れませんでした。もう一度読み取ってください。');
            return;
        }
        setReading(true);
        setCameraError('');
        try {
            const form = new FormData();
            form.append('file', blob, 'note.jpg');
            const response = await request('post', 'api/item/delivery-note', form, {}, true, false);
            const text = typeof response?.data === 'string' ? response.data.trim() : '';
            setResult(text);
            if (!text) {
                setCameraError('読み取れませんでした。枠を1行に合わせて、もう一度読み取ってください。');
            }
        } catch (error) {
            console.error(error);
            setCameraError('読み取れませんでした。通信を確認して、もう一度読み取ってください。');
        } finally {
            setReading(false);
        }
    };

    const readFromVideo = async () => {
        const still = imageRef.current;
        if (still && still.naturalWidth > 0) {
            const canvas = cropFrame(still, still.naturalWidth, still.naturalHeight);
            if (canvas) await readCanvas(shrink(canvas));
            return;
        }
        const video = videoRef.current;
        if (!video || video.videoWidth < 1) {
            fileRef.current?.click();
            return;
        }
        const canvas = cropFrame(video, video.videoWidth, video.videoHeight);
        if (canvas) await readCanvas(shrink(canvas));
    };

    /** 写真は表示するだけ。読むのは枠を合わせてから */
    const readFromFile = (file: File) => {
        if (stillUrl) URL.revokeObjectURL(stillUrl);
        setStillUrl(URL.createObjectURL(file));
        setResult('');
        setCameraError('');
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
            <div
                ref={viewRef}
                style={{
                    position: 'relative',
                    width: '100%',
                    height: 'min(68vh, 460px)',
                    minHeight: '280px',
                    overflow: 'hidden',
                    background: '#111',
                    touchAction: 'none',
                }}
            >
                {stillUrl ? (
                    <img
                        ref={imageRef}
                        src={stillUrl}
                        alt=""
                        style={{ width: '100%', height: '100%', objectFit: 'fill', background: '#111' }}
                    />
                ) : (
                    <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        style={{ width: '100%', height: '100%', objectFit: 'fill', background: '#111' }}
                    />
                )}
                <div
                    ref={frameRef}
                    onPointerDown={(event) => beginDrag('move', event)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    style={{
                        position: 'absolute',
                        left: `${frame.left}%`,
                        top: `${frame.top}%`,
                        width: `${frame.width}%`,
                        height: `${frame.height}%`,
                        border: '2px solid #ffffff',
                        boxShadow: '0 0 0 2000px rgba(0, 0, 0, 0.35)',
                        boxSizing: 'border-box',
                        touchAction: 'none',
                    }}
                >
                    {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                        <span
                            key={corner}
                            onPointerDown={(event) => beginDrag(corner, event)}
                            style={{
                                position: 'absolute',
                                width: '28px',
                                height: '28px',
                                background: '#ffffff',
                                border: '1px solid #212121',
                                boxSizing: 'border-box',
                                left: corner.includes('w') ? '-8px' : undefined,
                                right: corner.includes('e') ? '-8px' : undefined,
                                top: corner.includes('n') ? '-8px' : undefined,
                                bottom: corner.includes('s') ? '-8px' : undefined,
                            }}
                        />
                    ))}
                </div>
            </div>
            <div style={{ color: '#5f5f5f', fontSize: '12px' }}>
                読みたい1行に枠を合わせる。行が折れていたら、白い角を引いて枠を高くする。枠の中だけ読みます。
            </div>
            {cameraError && (
                <div style={{ color: '#c62828', fontSize: '13px' }}>{cameraError}</div>
            )}
            {!ready && !stillUrl && !cameraError && (
                <button type="button" style={{ ...spSx.secondaryButton, maxWidth: 'none', width: '100%' }} onClick={() => fileRef.current?.click()}>
                    写真を選ぶ
                </button>
            )}
            <button
                type="button"
                style={{ ...spSx.primaryButton, maxWidth: 'none', width: '100%' }}
                disabled={reading}
                onClick={readFromVideo}
            >
                {reading ? '読み取り中…' : '納品書を読み取る'}
            </button>
            <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) readFromFile(file);
                }}
            />
            <div style={spSx.field}>
                <span style={spSx.fieldLabel}>読み取り結果</span>
                <textarea
                    value={result}
                    onChange={(event) => setResult(event.target.value)}
                    style={{ width: '100%', height: '64px', resize: 'vertical', fontSize: '16px', boxSizing: 'border-box' }}
                />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" style={{ ...spSx.secondaryButton, flex: 1, maxWidth: 'none' }} onClick={onClose}>
                    閉じる
                </button>
                <button
                    type="button"
                    style={{ ...spSx.primaryButton, flex: 1, maxWidth: 'none' }}
                    disabled={reading || !result.trim()}
                    onClick={() => onAdd(result.trim())}
                >
                    追加
                </button>
            </div>
        </div>
    );
};

export default DeliveryNoteScan;
