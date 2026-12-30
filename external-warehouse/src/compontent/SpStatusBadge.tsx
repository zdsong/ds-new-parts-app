import React from 'react';

/**
 * SP 一覧カードのステータス表示
 *
 * WF の受入依頼一覧では、未対応を薄い橙の丸いラベルで出す。
 * 受入完了は同じ形で、色だけ緑にする。
 */
interface SpStatusBadgeProps {
    status: string;
}

const SpStatusBadge: React.FC<SpStatusBadgeProps> = ({ status }) => {
    const pending = status === '未対応';
    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '2px 10px',
                borderRadius: '999px',
                backgroundColor: pending ? '#f8e6cc' : '#dcefdc',
                color: pending ? '#c47b2b' : '#2f7a3e',
                fontSize: '12px',
                fontWeight: 600,
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
            }}
        >
            {status}
        </span>
    );
};

export default SpStatusBadge;
