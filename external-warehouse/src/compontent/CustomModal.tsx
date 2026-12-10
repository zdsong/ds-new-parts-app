import React, { ReactNode } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    IconButton,
    Typography,
    Box,
    useTheme,
    useMediaQuery
} from '@mui/material';
import { Close, Cancel } from '@mui/icons-material';

import { modalStyles } from '../styles/modalSx'

// モーダルアクションボタン型定義
interface ModalAction {
    label: string;
    onClick: () => void;
    color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
    variant?: 'text' | 'outlined' | 'contained';
    icon?: ReactNode;
    disabled?: boolean;
    keepOpen?: boolean;
    sx?: object;
}

// カスタムモーダルプロップス型定義
interface CustomModalProps {
    open?: boolean;
    onClose?: () => void;
    title?: string;
    children?: ReactNode | ((props: { onClose: () => void; onConfirm: () => void }) => ReactNode);
    actions?: ModalAction[];
    maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    fullScreen?: boolean;
    /** 確認用。本文は2行程度で、大きな最小高さを付けない */
    compact?: boolean;
    showCloseButton?: boolean;
    backdropClose?: boolean;
    dividers?: boolean;
    loading?: boolean;
    onConfirm?: () => void;
    contentProps?: object;
    titleProps?: object;
    actionsProps?: object;
}

// ボタンカラー型定義
type ButtonColor = 'inherit' | 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';

// カスタムモーダルコンポーネント
const CustomModal: React.FC<CustomModalProps> = ({
    open = false,
    onClose = () => {},
    title = '',
    children = null,
    actions = [],
    maxWidth = 'md',
    fullScreen = false,
    compact = false,
    showCloseButton = false,
    backdropClose = true,
    dividers = false,
    loading = false,
    onConfirm = () => {},
    contentProps = {},
    titleProps = {},
    actionsProps = {}
}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    // 背景クリック時の処理（バックドロップクローズ有効時）
    const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
        if (backdropClose && event.target === event.currentTarget) {
            onClose();
        }
    };

    // アクションボタンクリック処理
    const handleActionClick = (action: ModalAction) => {
        action.onClick();
        if (!action.keepOpen) {
            onClose();
        }
    };

    // ボタンカラーのバリデーション
    const getButtonColor = (color: string | undefined): ButtonColor => {
        if (!color) return 'primary';
        const validColors: ButtonColor[] = ['inherit', 'primary', 'secondary', 'error', 'warning', 'info', 'success'];
        return validColors.includes(color as ButtonColor) ? color as ButtonColor : 'primary';
    };

    // デフォルトアクションボタン（キャンセル）
    const defaultActions: ModalAction[] = [
        {
            label: 'キャンセル',
            onClick: onClose,
            color: 'primary',
            variant: 'outlined',
            icon: <Cancel />
        },
    ];

    // 表示するアクションボタンの決定
    const displayActions = actions.length > 0 ?  actions : showCloseButton? defaultActions : [];

    // 子要素のレンダリング処理（関数型/要素型対応）
    const renderChildren = () => {
        if (children === null || children === undefined) {
            return ( 
                <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography variant="body1" color="text.secondary">
                    しばらく内容がない 
                    </Typography>
                </Box>
            );
        }

        if (typeof children === 'function') {
            const functionChildren = children as (props: { onClose: () => void; onConfirm: () => void }) => ReactNode;
            return functionChildren({ onClose, onConfirm });
        }

        return children;
    };

    return (
        <Dialog 
            open={open}
            onClose={handleBackdropClick}
            maxWidth={maxWidth}
            fullWidth
            fullScreen={compact ? false : (fullScreen || isMobile)}
            // 確認框は画面のスクロールバーを消さない。消すと一覧の幅が変わり、表の下に空行が出る
            disableScrollLock={compact}
            hideBackdrop={compact}
            slotProps={{
                paper: {
                    sx: compact
                        ? {
                            minHeight: 'auto',
                            maxHeight: 'none',
                            backgroundColor: '#ffffff',
                            color: '#333333',
                        }
                        : {
                            // モバイルは --app-vh（dvh）基準。100vh だと下部ツールバー分はみ出す
                            maxHeight: isMobile ? 'calc(var(--app-vh) * 0.9)' : '80vh',
                            minHeight: isMobile ? '300px' : '30vh'
                        }
                }
            }}
        >
            {/* モーダルタイトル */}
            <DialogTitle 
                sx={{
                    ...modalStyles.modalTitle,
                    ...(compact && { backgroundColor: '#ffffff' }),
                    ...(dividers && { borderBottom: '1px solid var(--divider-color)' })
                }}
                {...titleProps}
            >
                <div style = {{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                }}>
                    <label style = {{color: 'black', fontSize: '22px',fontWeight: '600',}}>
                        {title}
                    </label>
                </div>
                <IconButton
                    sx={modalStyles.modalCloseButton}
                    onClick={onClose}
                >
                    <Close />
                </IconButton>
            </DialogTitle>

            {/* モーダルコンテンツ */}
            <DialogContent 
                sx={{
                    ...modalStyles.modalContent,
                    ...(compact && { backgroundColor: '#ffffff' }),
                    ...(dividers && { borderBottom: '1px solid var(--divider-color)' })
                }}
                {...contentProps}
            >
                
                <Box 
                    sx={compact
                        ? { minHeight: 'auto', padding: '4px 8px' }
                        : {
                            ...modalStyles.modalContainer,
                            ...modalStyles.modalContentInner,
                        }}
                >
                    {renderChildren()}
                </Box>
            </DialogContent>

            {/* アクションボタン領域 */}
            {displayActions.length > 0 && (
                <DialogActions 
                    sx={{
                        ...modalStyles.modalActions,
                        ...(compact && { backgroundColor: '#ffffff' }),
                    }}
                    {...actionsProps}
                >
                    {displayActions.map((action, index) => (
                        <Button
                            key={index}
                            onClick={() => handleActionClick(action)}
                            variant={action.variant || 'contained'}
                            color={getButtonColor(action.color)}
                            disabled={loading || action.disabled}
                            startIcon={action.icon}
                            sx={{
                                ...modalStyles.modalActionButton,
                                ...action.sx
                            }}
                        >
                            {action.label}
                        </Button>
                    ))}
                </DialogActions>
            )}
        </Dialog>
    );
};

export default CustomModal;